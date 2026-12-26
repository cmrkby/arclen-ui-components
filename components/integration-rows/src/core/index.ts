import {item,resolveSettings,type Settings} from './settings';
import {render,tools,graphic} from './view';
import {matrix} from './display';
import {stepLane,scrollPhase,rowMotion} from './rows';
export {render,resolveSettings,item};
export {defaults,type Settings,type Integration} from './settings';

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function scrollPosition(top:number,h:number,vh:number){
  return clamp(2*(vh-top)/(vh+h)-1,-1,1);
}
function start(host:HTMLElement,s:Settings,paused:boolean,initial:number){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const events=new win.AbortController(),opt={signal:events.signal};
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)'),light=win.matchMedia('(prefers-color-scheme: light)');
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail');
  const all=tools(s),display=s.view==='display',first=clamp(s.opening-1,0,all.length-1);
  const preview=!thumbnail&&host.closest('#catalogue-content')!==null;
  const cycle=display&&all.length>1&&(thumbnail||s.cycle);
  let current=initial<0?first:clamp(initial,0,all.length-1),pinned=current,visible=true,inside=false,focused=false;
  let timer=0,intent=0,frame=0,last=0,prevScroll=0,demo=0,blockClick=false;
  let hoverIndex=-1,lastX=NaN,lastY=NaN;
  let held:{pointer:number;index:number;x:number;y:number;origin:number;last:number;time:number;speed:number;active:boolean}|null=null;
  let font:HTMLLinkElement|undefined;
  if(s.googleFont){
    font=doc.createElement('link');font.rel='stylesheet';
    font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
    doc.head.append(font);
  }
  host.innerHTML=render(s);
  const root=host.firstElementChild as HTMLElement,screen=matrix(root,s,all,events.signal);
  const caption=root.querySelector<HTMLElement>('.ir-caption');
  // Keep the target under the pointer when captions wrap differently.
  if(caption){
    const reserve=doc.createElement('div');
    reserve.className='ir-reserve';reserve.setAttribute('aria-hidden','true');
    for(const tool of all){
      const line=doc.createElement('div');
      line.className='ir-measure';
      const title=doc.createElement('span');title.textContent=tool.title;line.append(title);
      if(s.description){
        const body=doc.createElement('span');body.textContent=tool.detail;line.append(body);
      }
      reserve.append(line);
    }
    caption.before(reserve);
  }
  const pills=Array.from(root.querySelectorAll<HTMLElement>('.ir-pill'));
  const tracks=Array.from(root.querySelectorAll<HTMLElement>('.ir-track'));
  const lanes=tracks.map(track=>{
    const bottom=track.parentElement!.dataset.row==='bottom';
    return {track,sign:bottom?-1:1,motion:rowMotion(s,bottom,tracks.length>1),
      offset:0,target:0,limit:0,travel:0,bias:0,velocity:0};
  });
  function position(lane:typeof lanes[number],progress:number){
    return lane.motion.origin+progress*lane.motion.travel;
  }
  const effects=new Set<Animation>();
  const moving=()=>!paused&&visible&&!doc.hidden&&s.animate&&!reduced.matches;
  let outgoing:HTMLElement|undefined;
  function animate(el:HTMLElement,from:Keyframe,to:Keyframe,ms:number,delay=0,easing='cubic-bezier(.17,.77,.21,1)'){
    if(!moving()||!el.animate)return;
    const a=el.animate([from,to],{duration:ms,delay,easing,fill:el===outgoing?'both':'backwards'});
    effects.add(a);
    a.onfinish=()=>{
      effects.delete(a);
      if(el===outgoing){el.remove();outgoing=undefined;}
    };
  }
  function stopElement(el:HTMLElement){
    for(const a of el.getAnimations()){effects.delete(a);a.cancel();}
  }
  function cancel(){
    for(const effect of effects)effect.cancel();
    effects.clear();outgoing?.remove();outgoing=undefined;
  }
  function changeCopy(title:HTMLElement,line:HTMLElement|null,duration:number){
    if(!caption||!title.animate)return;
    const opacity=duration?Number(win.getComputedStyle(title).opacity):0;
    if(outgoing&&(!duration||opacity>.42)){
      stopElement(outgoing);outgoing.remove();outgoing=undefined;
    }
    if(duration&&opacity>.42){
      const copy=doc.createElement('div');
      copy.className='ir-caption ir-measure ir-out';copy.setAttribute('aria-hidden','true');
      for(const el of [title,line]){
        if(!el)continue;
        const span=doc.createElement('span');
        span.textContent=el.textContent;
        const style=win.getComputedStyle(el);
        span.style.opacity=style.opacity;span.style.transform=style.transform;
        copy.append(span);
      }
      outgoing=copy;caption.before(copy);
      animate(copy,{opacity:1,transform:'none',filter:'blur(0px)'},
        {opacity:0,transform:'translateY(-7px)',filter:'blur(2px)'},duration*.26,0,'cubic-bezier(.35,0,.65,1)');
    }
    for(const el of [title,line]){
      if(!el)continue;
      stopElement(el);
      if(duration)animate(el,{opacity:0,transform:'translateY(9px)',filter:'blur(2px)'},
        {opacity:1,transform:'none',filter:'blur(0px)'},duration*.61,
        duration*((outgoing ? .16 : 0)+(el===line ? .07 : 0)),'cubic-bezier(.2,.7,.18,1)');
    }
  }
  function show(i:number,ms=s.transition,reset=false){
    if(!caption)return;
    current=i;
    const tool=all[i];
    const duration=moving()?ms:0;
    for(const pill of pills){
      const index=Number(pill.dataset.index),active=index===i;
      pill.toggleAttribute('data-current',active);
      if(pill.tagName==='BUTTON')pill.setAttribute('aria-pressed',String(index===pinned));
    }
    const title=caption.querySelector('h2')!,line=caption.querySelector('p');
    changeCopy(title,line,reset?0:Math.min(700,duration));
    title.textContent=tool.title;
    if(line)line.textContent=tool.detail;
    screen.show(tool,duration,reset);
    const solid=root.querySelector<HTMLElement>('.ir-solid:not([hidden])');
    if(solid?.animate)stopElement(solid);
    if(duration){
      for(const el of [reset?title:null,reset?line:null,solid]){
        if(el)animate(el,{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'},Math.min(380,duration*.67),el===line?46:0);
      }
    }
  }
  function theme(){
    const env=doc.documentElement.dataset,mode=env.previewTheme||env.dsTheme||env.theme;
    const paper=mode==='light'||(mode!=='dark'&&light.matches);
    root.toggleAttribute('data-light',s.followTheme?paper:parseInt(s.ground.slice(1,3),16)>160);
    if(s.followTheme){
      root.style.setProperty('--ir-ground',paper?'#fff':'#000');
      root.style.setProperty('--ir-ink',paper?'#111':'#fff');
      root.style.setProperty('--ir-accent',paper?'#ee4900':'#ff6329');
    }
    if(display)screen.show(all[current],0);
  }
  function tick(now:number){
    const dt=last?Math.min(56,now-last):16;
    last=now;frame=0;
    for(const lane of lanes){
      const time=lane.travel||lane.motion.easing;
      if(stepLane(lane,dt,moving()?time:0))schedule();
      else lane.travel=0;
      lane.track.style.transform='translate3d('+lane.offset+'px,0,0)';
    }
    if(!frame)last=0;
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(tick);}
  function jump(lane:typeof lanes[number],value:number,instant=false,ms=0){
    lane.target=clamp(value,-lane.limit,lane.limit);
    lane.travel=ms;
    if(instant||!moving()){
      lane.offset=lane.target;lane.velocity=0;lane.travel=0;
      lane.track.style.transform='translate3d('+lane.offset+'px,0,0)';
    }else schedule();
  }
  function progress(){
    if(!moving()||!s.scroll)return 0;
    const phone=root.clientWidth<=700;
    if(root.hasAttribute('data-scrub')){
      const range=host.scrollHeight-host.clientHeight;
      return range?scrollPhase(host.scrollTop*2/range-1,s,phone):0;
    }
    const rect=root.getBoundingClientRect();
    return scrollPhase(scrollPosition(rect.top,rect.height,win.innerHeight),s,phone);
  }
  function measure(){
    screen.resize();
    if(preview){
      const scrub=s.scroll&&s.animate&&!reduced.matches&&lanes.some(l=>l.motion.travel)&&(root.clientWidth>700||s.phoneTravel>0)&&root.scrollHeight<=host.clientHeight+1;
      const was=root.hasAttribute('data-scrub');
      root.toggleAttribute('data-scrub',scrub);
      if(scrub&&!was)host.scrollTop=Math.round((host.scrollHeight-host.clientHeight)/2);
    }
    prevScroll=progress();
    for(const lane of lanes){
      const inner=lane.track.parentElement!.clientWidth,w=lane.track.offsetWidth;
      const edge=Math.min(inner*.32,Math.max(0,(inner-w)*.5+inner*.12));
      lane.limit=s.drag?Math.max(edge,(w-inner)*.5+inner*s.fade/100+12):Math.min(inner*.07,28);
      lane.bias=0;
      jump(lane,position(lane,prevScroll),true);
    }
    const active=focused?doc.activeElement:pills.find(p=>Number(p.dataset.index)===current);
    if(active instanceof win.HTMLElement&&(display||focused))reveal(active,true);
  }
  function reveal(el:HTMLElement,instant=false){
    const lane=lanes.find(l=>l.track.contains(el));
    if(!lane)return;
    const w=lane.track.offsetWidth,inner=lane.track.parentElement!.clientWidth;
    if(!s.drag||w<inner*(1-s.fade/50)-10)return;
    // Measure the resting layout, independent of pill entrance transforms.
    const center=(w-el.offsetWidth)/2-el.offsetLeft;
    const room=Math.max(0,(inner-el.offsetWidth)/2-inner*s.fade/100-5);
    const delta=inner<480?center-lane.offset:clamp(lane.offset,center-room,center+room)-lane.offset;
    if(Math.abs(delta)>.5){
      jump(lane,lane.offset+delta,instant||!s.revealTime,s.revealTime);
      lane.bias=lane.target-position(lane,prevScroll);
    }
  }
  function scroll(){
    const value=progress(),change=value-prevScroll;
    prevScroll=value;
    if(held||focused||!change||!moving())return;
    if(hoverIndex!==-1)clearIntent();
    root.querySelector('[data-pointed]')?.removeAttribute('data-pointed');
    // Calculate from absolute page progress so reversing after a clamp never accumulates drift.
    for(const lane of lanes)jump(lane,lane.bias+position(lane,value));
  }
  function clearIntent(){win.clearTimeout(intent);intent=0;hoverIndex=-1;}
  function loop(){
    win.clearTimeout(timer);
    if(!cycle||inside||focused||held||!moving())return;
    timer=win.setTimeout(()=>{
      const i=(current+1)%all.length;
      show(i);
      if(thumbnail){
        demo=demo<=0?1:-1;
        for(const lane of lanes)jump(lane,demo*lane.sign*37,false,1200);
      }
      const el=pills.find(p=>Number(p.dataset.index)===i);
      if(el)reveal(el);
      loop();
    },thumbnail?2150:s.interval*1000);
  }
  function select(i:number,instant=false){
    clearIntent();
    if(i!==current)show(i,instant?0:s.transition);
    loop();
  }
  function choose(i:number){
    if(i===hoverIndex)return;
    if(i===current){clearIntent();return;}
    if(!s.intent)select(i);
    else {clearIntent();hoverIndex=i;intent=win.setTimeout(()=>select(i),s.intent);}
  }
  function replay(){
    cancel();clearIntent();pinned=first;
    show(first,s.enter?s.duration:0,true);measure();
    if(s.enter&&moving()){
      for(const lane of lanes) {
        const cells=Array.from(lane.track.children) as HTMLElement[];
        cells.forEach((el,i)=>animate(el,{opacity:0,transform:'translate3d('+(-lane.sign*34)+'px,9px,0) scale(.96)'},
          {opacity:1,transform:'none'},s.duration*.77,s.stagger*(lane.sign===1?i:cells.length-i)));
      }
    }
    loop();
  }
  function sync(){
    root.toggleAttribute('data-moving',moving());
    if(!moving()){
      cancel();clearIntent();screen.show(all[current],0);
      win.cancelAnimationFrame(frame);frame=last=0;
      for(const lane of lanes)jump(lane,lane.offset,true);
    }
    if(moving())measure();
    loop();
  }
  root.dataset.ready='';
  root.toggleAttribute('data-drag',s.drag);
  for(const pill of pills){
    pill.removeAttribute('disabled');
    const i=Number(pill.dataset.index);
    pill.addEventListener('pointerleave',()=>{
      pill.removeAttribute('data-pointed');
      if(hoverIndex===i)clearIntent();
    },opt);
    pill.addEventListener('click',e=>{
      if(blockClick||doc.documentElement.hasAttribute('data-thumbnail')){e.preventDefault();return;}
      if(pill.tagName==='A'&&preview)e.preventDefault();
      pinned=i;clearIntent();
      if(i!==current)show(i);
      for(const cell of pills)if(cell.tagName==='BUTTON')cell.setAttribute('aria-pressed',String(Number(cell.dataset.index)===i));
      reveal(pill);loop();
    },opt);
    pill.addEventListener('focus',()=>{
      if(!pill.matches(':focus-visible'))return;
      focused=true;select(i,true);reveal(pill,true);
    },opt);
  }
  host.addEventListener('focusout',e=>{
    if(e.relatedTarget instanceof win.Node&&host.contains(e.relatedTarget))return;
    focused=false;if(!inside)select(pinned);
  },opt);
  host.addEventListener('keydown',e=>{
    blockClick=false;
    const i=pills.indexOf(e.target as HTMLElement);
    if(i<0)return;
    if(e.key==='Escape'){select(pinned,true);return;}
    const keys:Record<string,number>={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:pills.length-1};
    if(!Object.hasOwn(keys,e.key))return;
    e.preventDefault();pills[(keys[e.key]+pills.length)%pills.length].focus({preventScroll:true});
  },opt);
  host.addEventListener('pointermove',e=>{
    if(!inside&&e.pointerType!=='touch'){inside=true;clearIntent();loop();}
    // Layout shifts and scrolling can fire pointerenter on a stationary mouse.
    // Only a real change in pointer coordinates should preview a new tool.
    if(e.pointerType==='mouse'&&!thumbnail&&!held&&
      (e.clientX!==lastX||e.clientY!==lastY)){
      lastX=e.clientX;lastY=e.clientY;
      const pill=e.target instanceof win.Element?e.target.closest<HTMLElement>('.ir-pill'):null;
      if(pill){
        pill.dataset.pointed='';
        if(s.hover&&display&&!focused)choose(Number(pill.dataset.index));
      }
    }
    if(thumbnail){
      const r=host.getBoundingClientRect();
      const nearest=pills.reduce((a,b)=>{
        function dist(el:HTMLElement){
          const rect=el.getBoundingClientRect();
          return Math.hypot(rect.left+rect.width/2-e.clientX,rect.top+rect.height/2-e.clientY);
        }
        return dist(a)<dist(b)?a:b;
      });
      if(r.width&&Number(nearest.dataset.index)!==current)select(Number(nearest.dataset.index));
    }
    if(!held||held.pointer!==e.pointerId)return;
    const dx=e.clientX-held.x,dy=e.clientY-held.y;
    const lane=lanes[held.index];
    if(!held.active){
      if(Math.abs(dx)<(e.pointerType==='touch'?10:5))return;
      if(Math.abs(dx)<Math.abs(dy)){held=null;loop();return;}
      held.active=blockClick=true;
      if(host.hasPointerCapture(e.pointerId)===false&&e.isTrusted)host.setPointerCapture(e.pointerId);
      root.dataset.grab='';
    }
    held.speed=(e.clientX-held.last)*s.dragSpeed/100/Math.max(8,e.timeStamp-held.time);
    held.last=e.clientX;held.time=e.timeStamp;
    jump(lane,held.origin+dx*s.dragSpeed/100,true);
  },opt);
  host.addEventListener('pointerleave',()=>{
    inside=false;lastX=lastY=NaN;clearIntent();
    if(!focused&&!held&&current!==pinned)intent=win.setTimeout(()=>select(pinned),s.returnDelay);
    loop();
  },opt);
  host.addEventListener('pointerdown',e=>{
    blockClick=false;clearIntent();
    if(!s.drag||e.button!==0||!e.isPrimary||held)return;
    const index=lanes.findIndex(l=>l.track.parentElement!.contains(e.target as Node));
    if(index<0)return;
    jump(lanes[index],lanes[index].offset,true);
    held={pointer:e.pointerId,index,x:e.clientX,y:e.clientY,origin:lanes[index].offset,active:false,last:e.clientX,time:e.timeStamp,speed:0};
    loop();
  },opt);
  host.addEventListener('dragstart',e=>{if(s.drag)e.preventDefault();},opt);
  function release(e:PointerEvent){
    // Touch first captures the label. Its loss during transfer to the host is not a release.
    if(e.type==='lostpointercapture'&&e.target!==host)return;
    if(!held||held.pointer!==e.pointerId)return;
    const lane=lanes[held.index];
    if(held.active&&e.type==='pointerup'&&s.glide&&moving()&&e.timeStamp-held.time<100){
      lane.velocity=clamp(held.speed,-2,2);
      jump(lane,lane.offset+lane.velocity*s.glide*.25,false,s.glide);
    }
    if(held.active)lane.bias=lane.target-position(lane,prevScroll);
    held=null;root.removeAttribute('data-grab');loop();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)win.addEventListener(name,release,opt);
  root.addEventListener('error',e=>{
    const img=e.target;
    if(!(img instanceof win.HTMLImageElement))return;
    const i=img.closest<HTMLElement>('.ir-pill')?.dataset.index;
    const tool=all[i===undefined?current:Number(i)];
    if(tool)img.outerHTML=graphic({...tool,src:''});
  },{...opt,capture:true});
  const themes=new win.MutationObserver(theme);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-preview-theme','data-ds-theme','data-theme']});
  const resize=new win.ResizeObserver(measure);
  for(const lane of lanes)resize.observe(lane.track);
  resize.observe(root);if(preview)resize.observe(host);
  const observer=new win.IntersectionObserver(entries=>{
    const next=entries[0].isIntersecting;
    if(visible!==next){visible=next;sync();}
  });
  observer.observe(root);
  light.addEventListener('change',theme,opt);
  reduced.addEventListener('change',()=>{sync();measure();},opt);
  doc.addEventListener('visibilitychange',sync,opt);
  win.addEventListener('scroll',scroll,{...opt,capture:true,passive:true});
  theme();sync();
  if(initial<0)replay();else{show(current,0);measure();}
  return {
    selected:()=>current, replay,
    pause(value:boolean){if(paused!==value){paused=value;sync();}},
    destroy(){
      events.abort();cancel();resize.disconnect();observer.disconnect();themes.disconnect();
      clearIntent();win.clearTimeout(timer);win.cancelAnimationFrame(frame);screen.stop();font?.remove();
    },
  };
}
export function mount(host:HTMLElement,input:unknown={}){
  let settings=resolveSettings(input),paused=false,dead=false;
  let instance=start(host,settings,paused,-1);
  return {
    update(patch:unknown){
      const next=resolveSettings(patch,settings);
      if(dead||JSON.stringify(next)===JSON.stringify(settings))return;
      const selected=settings.opening!==next.opening?-1:instance.selected();
      instance.destroy();settings=next;instance=start(host,settings,paused,selected);
    },
    pause(){paused=true;if(!dead)instance.pause(true);},
    resume(){paused=false;if(!dead)instance.pause(false);},
    replay(){if(!dead)instance.replay();},
    destroy(){dead=true;instance.destroy();host.replaceChildren();},
  };
}
