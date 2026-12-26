import {item,resolveSettings,type Settings} from './settings';
import {render,tools,graphic} from './view';
import {setTheme} from './theme';
import {drive,falloff,follow,path,progress,step,wrap} from './motion';
import {stencil,tint} from './logo';
export {render,resolveSettings,item};
export {defaults,type Settings,type Integration} from './settings';

let serial=0;
type State={phase:number[];stopped:boolean;clock:number;levels:number[]};
function start(host:HTMLElement,s:Settings,paused:boolean,restore?:State){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const events=new win.AbortController(),opt={signal:events.signal};
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)'),light=win.matchMedia('(prefers-color-scheme: light)');
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail'),all=tools(s),id='it-'+ ++serial+'-';
  let font:HTMLLinkElement|undefined;
  if(s.googleFont){
    font=doc.createElement('link');font.rel='stylesheet';
    font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
    doc.head.append(font);
  }
  host.innerHTML=render(s);
  const root=host.firstElementChild as HTMLElement;
  const badge=root.querySelector<HTMLButtonElement>('.it-badge')!;
  const name=root.querySelector<HTMLElement>('.it-name')!;
  const body=root.querySelector('p');
  // Keep the tiles under the pointer even when a description wraps onto another line.
  if(body){
    const notes=doc.createElement('div');notes.className='it-notes';
    body.before(notes);notes.append(body);
    for(const text of [s.body,...all.map(t=>t.detail)]){
      if(!text)continue;
      const reserve=doc.createElement('span');
      reserve.setAttribute('aria-hidden','true');reserve.textContent=text;
      notes.append(reserve);
    }
  }
  const tracks=Array.from(root.querySelectorAll<HTMLElement>('.it-track'));
  const lanes=tracks.map((track,index)=>{
    const bottom=track.dataset.row==='bottom';
    const tiles=Array.from(track.querySelectorAll<HTMLElement>('.it-tile'));
    track.tabIndex=0;track.role='listbox';
    track.setAttribute('aria-label',(bottom?'Bottom':'Top')+' row of '+s.label+'. Use the left and right arrow keys.');
    tiles.forEach(tile=>{
      tile.id=id+tile.dataset.index;tile.role='option';
      const t=all[Number(tile.dataset.index)];
      tile.setAttribute('aria-label',[t.title,t.alt,t.detail].filter(Boolean).join('. '));
    });
    const sign=(bottom&&s.direction==='opposite'?-1:1)*(s.reverse?-1:1);
    const speed=tiles.length>1?(bottom?s.bottomSpeed:s.speed)*sign/1000:0;
    const origin=tiles.length===1?0:(bottom?s.offset/100:0)-Math.floor(tiles.length/2);
    const phase=tiles.length===1?0:restore?.phase[index]??origin;
    return {track,tiles,cells:[...tiles],phase,origin,speed,level:restore?.levels[index]??1,velocity:0,width:0,pitch:1,coast:0,snap:0};
  });
  type Lane=typeof lanes[number];
  let visible=false,shown=!!restore,stopped=restore?.stopped??false,frame=0,last=0;
  let hovered:HTMLElement|null=null,pinned:HTMLElement|null=null,focused:HTMLElement|null=null;
  let clock=restore?.clock??0,leaveTimer=0,aim=0,pointerX=0;
  const beam={x:{value:0,velocity:0},y:{value:0,velocity:0},power:{value:0,velocity:0},glint:{value:0,velocity:0}};
  let active:HTMLElement|null=null,block=false;
  let drag:{lane:Lane;pointer:number;x:number;y:number;start:number;prev:number;time:number;v:number;moving:boolean}|null=null;
  const animations=new Set<Animation>();
  const motion=()=>s.animate&&!reduced.matches;
  const running=()=>motion()&&visible&&!doc.hidden&&!paused;
  const automatic=lanes.some(l=>l.speed)||((s.lightPath==='sweep'||(s.lightPath==='relay'&&lanes.length>1))&&s.glow>0);
  const hold=()=>!!(active||drag||stopped);
  function syncBadge(){
    badge.disabled=!motion()||!automatic;
    const action=stopped?'Play':'Pause';
    badge.title=badge.disabled?'':action+' ticker';
    if(badge.disabled)badge.removeAttribute('aria-label');
    else badge.setAttribute('aria-label',action+' ticker');
    root.toggleAttribute('data-stop',stopped&&!badge.disabled);
    root.toggleAttribute('data-motion',motion()&&!paused);
  }
  function animate(el:Element,ms:number,y:number,delay=0){
    if(!running()||!el.animate)return;
    for(const effect of el.getAnimations())if(animations.delete(effect))effect.cancel();
    const a=el.animate([{opacity:0,transform:'translateY('+y+'px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:ms,delay,easing:'cubic-bezier(.19,.81,.17,1)',fill:'backwards'});
    animations.add(a);a.onfinish=()=>animations.delete(a);
  }
  let outgoing:HTMLElement|undefined;
  function updateDescription(el:HTMLElement,line:string){
    if(el.textContent===line)return;
    outgoing?.remove();
    if(!focused&&running()&&typeof el.animate==='function'){
      const ghost=doc.createElement('span');
      ghost.className='it-outgoing';ghost.setAttribute('aria-hidden','true');
      ghost.textContent=el.textContent;outgoing=ghost;
      el.after(ghost);
      const exit=ghost.animate([{opacity:Number(win.getComputedStyle(el).opacity)},{opacity:0,transform:'translateY(-3px)'}],
        {duration:135,easing:'ease-out',fill:'forwards'});
      animations.add(exit);
      exit.onfinish=exit.oncancel=()=>{animations.delete(exit);ghost.remove();};
    }
    el.textContent=line;
    if(!focused)animate(el,235,4,45);
  }
  function inspect(){
    const next=drag?.moving?null:focused||hovered||pinned;
    if(active===next)return;
    active?.removeAttribute('data-lit');
    active=next;active?.setAttribute('data-lit','');
    const tool=active?all[Number(active.dataset.index)]:null;
    name.textContent=tool?.title||s.badge;
    if(!focused)animate(name,190,3);
    if(body)updateDescription(body,tool?.detail||s.body);
    for(const lane of lanes){
      const chosen=lane.tiles.find(t=>t.dataset.index===active?.dataset.index);
      if(chosen)lane.track.setAttribute('aria-activedescendant',chosen.id);
      else lane.track.removeAttribute('aria-activedescendant');
      for(const tile of lane.tiles)tile.setAttribute('aria-selected',String(tile===chosen));
    }
    if(!running()||focused)illuminate(0,true);
    schedule();
  }
  // Position a single light in row / tile coordinates. Its position and
  // velocity survive reversals, gaps, cross-row moves and interrupted drags.
  function illuminate(dt:number,instant=false){
    const top=lanes[0],bottom=lanes[1];
    const reach=Math.max(0,(top.width/top.pitch-1)*.37);
    let {x,y}=path(s,clock,reach,top.phase,bottom?.phase);
    const row=active&&lanes.find(l=>l.track===active?.parentElement);
    if(row&&active){
      y=lanes.indexOf(row);
      x=wrap(row.cells.indexOf(active)+row.phase,row.cells.length);
    }
    const power=active?s.focusGlow/100:s.lightPath==='manual'?0:s.glow/100;
    const time=instant||focused||!running()?0:active?s.followTime:s.returnTime;
    const dx=follow(beam.x,x,dt,time);
    const dy=follow(beam.y,y,dt,time);
    const fade=follow(beam.power,power,dt,time);
    const shine=follow(beam.glint,active&&hovered===active?aim:0,dt,time*.8);
    const moving=dx||dy||fade||shine;
    for(const lane of lanes)paint(lane);
    return moving;
  }
  function paint(lane:Lane){
    const {width,cells,pitch,phase}=lane;
    if(!width)return;
    const dy=beam.y.value-lanes.indexOf(lane);
    const band=falloff(dy),power=beam.power.value;
    for(let i=0;i<cells.length;i++){
      const tile=cells[i],x=wrap(i+phase,cells.length)*pitch;
      const hide=Math.abs(x)>(width+pitch)*.5+4;
      if(hide&&!tile.hasAttribute('data-away'))tile.style.transform='translateX(-2000px)';
      if(hide!==tile.hasAttribute('data-away'))tile.toggleAttribute('data-away',hide);
      if(hide)continue;
      const u=x*2/width,bend=s.depth*.01*u*u;
      tile.style.transform='translate3d('+x.toFixed(3)+'px,0,0) scale('+(1-.16*bend).toFixed(4)+','+(1-.1*bend).toFixed(4)+')';
      const dx=beam.x.value-x/pitch;
      const core=falloff(dx*100/s.beamWidth)*band;
      const bounce=falloff(Math.hypot(dx,dy)/1.9)*s.spill/100;
      const energy=Math.min(1,(core**.8+bounce*(1-core))*power);
      const value=energy.toFixed(3);
      const old=tile.style.getPropertyValue('--heat');
      if(old!==value)tile.style.setProperty('--heat',value);
      if(energy>.001){
        const offset=Math.max(-.61,Math.min(.61,dx*.76+beam.glint.value));
        const shift=(offset*100).toFixed(1)+'%';
        if(tile.style.getPropertyValue('--ray')!==shift)tile.style.setProperty('--ray',shift);
      }
    }
  }
  // Reuse the same masked finish on built-in marks and uploaded silhouettes.
  // Keep the inline SVG as the no-script and forced-colors fallback.
  function finishMark(tile:HTMLElement){
    if(s.logoFinish!=='satin')return;
    const icon=tile.querySelector<HTMLElement>('.it-icon')!;
    const svg=icon.querySelector('svg');
    if(!svg||!('maskImage' in icon.style))return;
    const source=new win.XMLSerializer().serializeToString(svg);
    icon.style.maskImage='url("data:image/svg+xml,'+encodeURIComponent(source)+'")';
    icon.classList.add('it-metal');
  }
  function wireImage(tile:HTMLElement){
    const img=tile.querySelector('img');
    if(!img){finishMark(tile);return;}
    const tool=all[Number(tile.dataset.index)];
    function decode(){
      if(!img||!img.isConnected||img.hidden)return;
      if(!img.naturalWidth){img.outerHTML=graphic({...tool,src:''});finishMark(tile);return;}
      const mask=stencil(img,tool.logoMode);
      if(mask)tint(img,mask);
    }
    if(img.complete)decode();
    else{
      img.addEventListener('load',decode,{once:true,...opt});
      img.addEventListener('error',decode,{once:true,...opt});
    }
  }
  function measure(){
    for(const lane of lanes){
      const {tiles,cells,track}=lane;
      lane.width=track.clientWidth;
      lane.pitch=parseFloat(win.getComputedStyle(track).height)+parseFloat(win.getComputedStyle(track).columnGap);
      if(!lane.pitch)continue;
      const want=tiles.length===1?1:Math.ceil((lane.width/lane.pitch+2)/tiles.length)*tiles.length;
      while(cells.length<want){
        const tile=tiles[cells.length%tiles.length].cloneNode(true) as HTMLElement;
        tile.removeAttribute('id');tile.removeAttribute('role');tile.removeAttribute('aria-selected');
        tile.removeAttribute('data-lit');tile.setAttribute('aria-hidden','true');track.append(tile);
        cells.push(tile);wireImage(tile);
      }
      while(cells.length>want){
        const tile=cells.pop()!;
        if(hovered===tile)hovered=null;
        if(pinned===tile)pinned=null;
        if(focused===tile)focused=tiles[0];
        tile.remove();
      }
    }
    inspect();illuminate(0,true);
  }
  function schedule(){
    if(!frame&&running())frame=win.requestAnimationFrame(tick);
  }
  function tick(time:number){
    frame=0;
    const dt=last?Math.min(50,time-last):0;
    last=time;
    const held=hold();
    const inspecting=!!(hovered&&!drag&&!stopped&&!pinned&&!focused);
    let moving=!held&&automatic;
    for(const lane of lanes){
      if(drag?.lane===lane){lane.level=0;continue;}
      const underPointer=hovered?.parentElement===lane.track;
      const speed=inspecting?(underPointer?s.hoverSpeed:s.otherSpeed)/100:held?0:1;
      const slowing=progress(speed,s.braking)<lane.level;
      const throttle=drive(lane.level,speed,dt,slowing?s.brake:s.resumeTime,s.braking);
      lane.level=throttle.level;
      if(!held&&lane===lanes[0])clock+=throttle.travel;
      if(!throttle.settled||speed*lane.speed)moving=true;
      if(lane.snap){
        const delta=Math.abs(lane.snap)<.001?lane.snap:lane.snap*(1-Math.exp(-dt/72));
        lane.phase+=delta;lane.snap-=delta;moving=true;
      }else{
        const fling=step(lane.velocity,0,dt,lane.coast);
        lane.velocity=fling.velocity;
        const travel=lane.speed*throttle.travel+fling.travel;
        if(!travel){if(lane.velocity)moving=true;continue;}
        lane.phase=wrap(lane.phase+travel/lane.pitch,lane.cells.length);
        moving=true;
      }
    }
    // With a nonzero hover speed the next mark can arrive beneath a
    // stationary pointer. Resolve it from the track position, without layout.
    if(inspecting&&s.hoverSpeed&&!leaveTimer){
      const lane=lanes.find(l=>l.track===hovered?.parentElement);
      if(lane){
        const unit=pointerX*lane.width/lane.pitch-lane.phase;
        const i=Math.round(unit),n=lane.cells.length;
        aim=(unit-i)*s.pointerTravel/100;
        const tile=lane.cells[(i%n+n)%n];
        if(tile!==hovered){hovered=tile;inspect();}
      }
    }
    if(illuminate(dt)||moving)schedule();else last=0;
  }
  function sync(){
    syncBadge();
    win.cancelAnimationFrame(frame);frame=last=0;
    for(const effect of animations){
      if(!motion()){effect.cancel();animations.delete(effect);}
      else if(running())effect.play();else effect.pause();
    }
    if(!running()){
      if(!motion())for(const lane of lanes){lane.phase+=lane.snap;lane.snap=lane.velocity=lane.coast=0;}
      if(!motion())illuminate(0,true);
      return;
    }
    if(!shown){
      shown=true;
      if(s.enter&&!thumbnail){
        lanes.forEach((lane,i)=>animate(lane.track,s.duration,16,i*s.stagger));
        root.querySelectorAll('.it-badge,h2 span,p').forEach((el,i)=>animate(el,s.duration,15,(i+1.5)*s.stagger));
      }
    }
    schedule();
  }
  function cancelLeave(){
    win.clearTimeout(leaveTimer);leaveTimer=0;
  }
  function leave(){
    if(!hovered||leaveTimer)return;
    const release=()=>{hovered=null;aim=leaveTimer=0;inspect();schedule();};
    if(!running()||!s.grace)release();
    else leaveTimer=win.setTimeout(release,s.grace);
  }
  function clear(){
    cancelLeave();aim=0;
    hovered=pinned=focused=null;inspect();
  }
  badge.addEventListener('click',()=>{
    stopped=!stopped;clear();
    if(stopped)for(const lane of lanes)lane.level=lane.velocity=lane.coast=lane.snap=0;
    sync();
  },opt);
  function center(lane:Lane,index:number){
    const n=lane.cells.length,tile=lane.cells[(index%n+n)%n];
    cancelLeave();focused=tile;hovered=pinned=null;
    lane.velocity=lane.coast=0;
    const d=-wrap(lane.cells.indexOf(tile)+lane.phase,n);
    if(!running()||Math.abs(d)>1.5){lane.phase+=d;lane.snap=0;}
    else lane.snap=d;
    inspect();illuminate(0,true);schedule();
  }
  for(const lane of lanes){
    const {track}=lane;
    track.addEventListener('focus',()=>{if(!drag&&track.matches(':focus-visible'))center(lane,Math.round(-lane.phase));},opt);
    track.addEventListener('blur',()=>{focused=null;inspect();},opt);
    track.addEventListener('keydown',e=>{
      if(e.key==='Escape'){clear();track.blur();return;}
      const index=focused?lane.cells.indexOf(focused):Math.round(-lane.phase);
      const keys:Record<string,number>={Home:0,End:lane.tiles.length-1,ArrowLeft:index-1,ArrowRight:index+1};
      if(!Object.hasOwn(keys,e.key))return;
      e.preventDefault();center(lane,keys[e.key]);
    },opt);
    const target=(e:Event)=>(e.target as Element).closest<HTMLElement>('.it-tile');
    track.addEventListener('pointermove',e=>{
      if(drag||!s.hover||e.pointerType==='touch')return;
      const tile=target(e);
      if(!tile){leave();return;}
      cancelLeave();
      const rect=track.getBoundingClientRect();
      pointerX=rect.width?(e.clientX-rect.left)/rect.width-.5:0;
      const x=wrap(lane.cells.indexOf(tile)+lane.phase,lane.cells.length);
      aim=Math.max(-.5,Math.min(.5,pointerX*lane.width/lane.pitch-x))*s.pointerTravel/100;
      hovered=tile;inspect();schedule();
    },opt);
    track.addEventListener('pointerleave',leave,opt);
    track.addEventListener('click',e=>{
      if(block){block=false;return;}
      const tile=target(e);
      pinned=pinned===tile?null:tile;focused=null;inspect();
    },opt);
    track.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      block=false;focused=null;
      if(e.pointerType==='mouse')e.preventDefault();
      if(!s.drag||lane.tiles.length===1){inspect();return;}
      lane.coast=lane.snap=lane.velocity=0;
      drag={lane,pointer:e.pointerId,x:e.clientX,y:e.clientY,start:lane.phase,prev:e.clientX,time:e.timeStamp,v:0,moving:false};
    },opt);
  }
  win.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moving){
      if(Math.max(Math.abs(dx),Math.abs(dy))<5)return;
      if(Math.abs(dy)>Math.abs(dx)){drag=null;schedule();return;}
      drag.moving=block=true;root.setAttribute('data-grab','');
      clear();host.setPointerCapture(e.pointerId);
    }
    const {lane}=drag;
    lane.phase=drag.start+dx/lane.pitch;
    drag.v=.6*drag.v+.4*(e.clientX-drag.prev)/Math.max(4,e.timeStamp-drag.time);
    drag.prev=e.clientX;drag.time=e.timeStamp;paint(lane);
  },opt);
  function release(e:PointerEvent){
    if(e.type==='lostpointercapture'&&e.target!==host)return;
    if(!drag||drag.pointer!==e.pointerId)return;
    if(drag.moving&&running()&&!stopped&&s.glide&&e.type==='pointerup'&&e.timeStamp-drag.time<100){
      drag.lane.velocity=Math.max(-1.5,Math.min(1.5,drag.v));drag.lane.coast=s.glide;
    }
    drag=null;root.removeAttribute('data-grab');schedule();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)win.addEventListener(name,release,opt);
  doc.addEventListener('pointerdown',e=>{if(!root.contains(e.target as Node)||!(e.target as Element).closest('.it-track'))clear();},opt);
  doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&pinned)clear();},opt);
  const theme=()=>setTheme(root,s,light);
  const themes=new win.MutationObserver(theme);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-preview-theme','data-ds-theme','data-theme']});
  const resize=new win.ResizeObserver(measure);
  for(const lane of lanes){resize.observe(lane.track);lane.tiles.forEach(wireImage);}
  const observer=new win.IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();});
  observer.observe(root);
  light.addEventListener('change',theme,opt);reduced.addEventListener('change',sync,opt);
  doc.addEventListener('visibilitychange',sync,opt);
  theme();root.setAttribute('data-ready','');root.toggleAttribute('data-drag',s.drag);
  measure();sync();
  return {
    state:()=>({phase:lanes.map(l=>l.phase),stopped,clock,levels:lanes.map(l=>l.level)}),
    replay(){
      for(const effect of animations)effect.cancel();
      animations.clear();clear();shown=stopped=false;clock=0;
      for(const lane of lanes){lane.phase=lane.origin;lane.level=1;lane.velocity=lane.coast=lane.snap=0;}
      illuminate(0,true);
      sync();
    },
    pause(value:boolean){if(paused!==value){paused=value;sync();}},
    destroy(){
      cancelLeave();events.abort();resize.disconnect();observer.disconnect();themes.disconnect();
      win.cancelAnimationFrame(frame);for(const effect of animations)effect.cancel();font?.remove();
    },
  };
}
export function mount(host:HTMLElement,input:unknown={}){
  let settings=resolveSettings(input),paused=false,dead=false;
  let instance=start(host,settings,paused);
  return {
    update(patch:unknown){
      const next=resolveSettings(patch,settings);
      if(dead||JSON.stringify(next)===JSON.stringify(settings))return;
      const state=instance.state();
      if(next.offset!==settings.offset||next.slides.join()!==settings.slides.join())state.phase=[];
      instance.destroy();settings=next;instance=start(host,settings,paused,state);
    },
    pause(){paused=true;if(!dead)instance.pause(true);},
    resume(){paused=false;if(!dead)instance.pause(false);},
    replay(){if(!dead)instance.replay();},
    destroy(){dead=true;instance.destroy();host.replaceChildren();},
  };
}
