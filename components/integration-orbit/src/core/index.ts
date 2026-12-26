import {resolveSettings,type Settings} from './settings';
import {render,tools,graphic,pairs,captions} from './view';
import {setTheme} from './theme';
import {advance,clamp,cruise,damp,ease,pulsePhase,seek,trip,wrap,type Trip} from './motion';
import {arclenSymbol} from './artwork';
import {stencil,tint} from './logo';
export {render,resolveSettings};
export {defaults,type Settings,type Integration} from './settings';

type State={phase:number[];stopped:boolean;clock:number;pin:number};
function start(host:HTMLElement,s:Settings,paused:boolean,restore?:State){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const events=new win.AbortController(),opt={signal:events.signal};
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)'),light=win.matchMedia('(prefers-color-scheme: light)');
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail'),all=tools(s);
  const groups=pairs(all),messages=captions(s,all,groups);
  let font:HTMLLinkElement|undefined;
  if(s.googleFont){
    font=doc.createElement('link');font.rel='stylesheet';
    font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
    doc.head.append(font);
  }
  host.innerHTML=render(s);
  const root=host.firstElementChild as HTMLElement;
  const get=(sel:string)=>root.querySelector<HTMLElement>(sel)!;
  const sky=get('.io-sky'),hub=get('.io-hub') as HTMLButtonElement,shine=get('.io-shine');
  const summary=get('.io-summary'),message=get('.io-message'),status=get('.io-status');
  const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('.io-step'));
  function prepare(img:HTMLImageElement|null,mode:Settings['hubMode'],fallback:string){
    if(!img)return;
    const decode=()=>{
      if(!img.isConnected||img.hidden)return;
      if(!img.naturalWidth){img.parentElement!.innerHTML=fallback;return;}
      const mask=stencil(img,mode);
      if(mask)tint(img,mask);
    };
    if(img.complete)decode();else{
      img.addEventListener('load',decode,opt);img.addEventListener('error',decode,opt);
    }
  }
  prepare(hub.querySelector('img'),s.hubMode,arclenSymbol);
  const rings=Array.from(root.querySelectorAll<HTMLElement>('.io-track'),el=>{
    const ring=Number(el.dataset.ring);
    const cells=Array.from(el.querySelectorAll<HTMLElement>('.io-arm')).map((arm,k,list)=>{
      const id=Number(arm.dataset.index),btn=arm.querySelector('button')!;
      const img=btn.querySelector('img');
      if(img)prepare(img,all[id].logoMode,graphic({...all[id],src:''}));
      btn.disabled=false;
      return {arm,id,heat:0,base:k*360/list.length};
    });
    const origin=cells.length===1?0:ring?s.innerOffset:s.offset;
    const speed=cells.length===1?0:(ring?1:-1)*(s.reverse?-1:1)*.36/(ring?s.innerSpeed:s.speed);
    el.tabIndex=0;
    return {el,cells,ring,radius:ring?.44*s.separation/100:.44,origin,speed,
      angle:restore?.phase[ring]??origin,velocity:0,coast:false,
      trip:undefined as Trip|undefined,
      sweep:undefined as {start:number;end:number;elapsed:number;angle:number}|undefined};
  });
  type Ring=typeof rings[number];
  const auto=s.animate&&rings.some(r=>r.speed);
  let visible=false,stopped=restore?.stopped??false,last=0,frame=0,clock=restore?.clock??0;
  let hover=0,pin=0,key=0,active=0,block=false,releaseTimer=0,animation:Animation|undefined;
  let focusArm:HTMLElement|undefined;
  // A positive selection is a workflow step. A negative one inspects a logo.
  let selected:number[]=[];
  let drag:{ring:Ring;id:number;x:number;y:number;width:number;t:number;v:number;started:boolean}|undefined;
  const pointer={on:false,x:0,y:0,tx:0,ty:0,strength:0};
  const running=()=>!paused&&!doc.hidden&&visible&&!reduced.matches;
  const free=()=>auto&&!stopped&&!active&&!drag&&!focusArm;
  function schedule(){
    if(!frame&&running())frame=win.requestAnimationFrame(tick);
  }
  function paint(dt:number,snap=false){
    const ms=snap?0:s.follow;
    const to=pointer.on&&!active?1:0;
    pointer.strength=damp(pointer.strength,to,dt,ms);
    pointer.x=damp(pointer.x,pointer.tx,dt,ms);pointer.y=damp(pointer.y,pointer.ty,dt,ms);
    let pending=pointer.strength!==to||pointer.x!==pointer.tx||pointer.y!==pointer.ty;
    let peak=0,sourceX=0,sourceY=0,total=0;
    for(const r of rings){
      const sweep=r.sweep;
      if(!sweep)continue;
      sweep.elapsed+=dt;
      if(snap||sweep.elapsed>=s.sweepTime){r.sweep=undefined;continue;}
      const p=ease(sweep.elapsed/s.sweepTime);
      // Keep the reflection on the visible arc while a logo comes around the back.
      const destination=Math.max(-90,Math.min(90,wrap(r.angle+sweep.end)));
      sweep.angle=sweep.start+(destination-sweep.start)*p;
      const rad=sweep.angle*Math.PI/180,energy=4*p*(1-p);
      sourceX+=energy*(.5+Math.sin(rad)*r.radius);
      sourceY+=energy*(1-2*Math.cos(rad)*r.radius);
      total+=energy;peak=Math.max(peak,energy);
      pending=true;
    }
    for(const r of rings)for(const cell of r.cells){
      const angle=wrap(r.angle+cell.base),d=Math.abs(angle),arm=cell.arm;
      if(d>102){if(!arm.hasAttribute('data-away'))arm.setAttribute('data-away','');cell.heat=0;continue;}
      arm.toggleAttribute('data-edge',d>77);
      arm.removeAttribute('data-away');
      arm.style.setProperty('--a',angle.toFixed(4)+'deg');
      const x=Math.sin(angle*Math.PI/180)*r.radius,y=-Math.cos(angle*Math.PI/180)*r.radius;
      const proximity=ease(clamp(1-Math.hypot(pointer.x-x,pointer.y-y)*100/s.reach));
      const focus=selected.includes(cell.id);
      const idle=ease(clamp(1-Math.abs(angle-s.lightAngle)/s.pool))*(r.ring?.67:.94);
      let aim=active?(focus?1:0):idle*(1-pointer.strength)+proximity*pointer.strength;
      if(r.sweep){
        const p=r.sweep.elapsed/s.sweepTime;
        const passing=ease(clamp(1-Math.abs(angle-r.sweep.angle)/s.pool));
        aim=passing*(1-ease(p))+aim*ease(p);
      }
      cell.heat=damp(cell.heat,aim,dt,!snap&&aim<cell.heat?s.fadeTime:ms);
      if(Math.abs(cell.heat-aim)>.0005)pending=true;
      const heat=cell.heat.toFixed(3);
      arm.style.setProperty('--heat',heat);
      // Average the light positions so crossing rings never swap the reflection abruptly.
      const energy=cell.heat**3;
      sourceX+=energy*(x+.5);sourceY+=energy*(1+y*2);total+=energy;
      peak=Math.max(peak,cell.heat);
      if(auto&&s.rays&&s.pulse&&cell.heat>.02&&!reduced.matches){
        const phase=pulsePhase(clock,!!r.ring,s);
        arm.style.setProperty('--beam',(phase*10000/s.pulseLength-48).toFixed(2)+'%');
        arm.style.setProperty('--flash',(cell.heat*s.pulse*.01*Math.sin(Math.PI*phase)**2).toFixed(3));
      }else arm.style.setProperty('--flash','0');
    }
    const weight=pointer.strength;
    sourceX=total?sourceX/total:.5;sourceY=total?sourceY/total:.2;
    shine.style.setProperty('--x',(100*(sourceX*(1-weight)+(.5+pointer.x)*weight)).toFixed(2)+'%');
    shine.style.setProperty('--y',(100*(sourceY*(1-weight)+(1+pointer.y*2)*weight)).toFixed(2)+'%');
    shine.style.setProperty('--illum',String(Math.max(weight,peak*.54)*s.glow/100));
    return pending;
  }
  function tick(now:number){
    frame=0;if(!running())return;
    const dt=last?Math.min(now-last,50):0;
    last=now;
    let moving=free();
    if(free()||active&&!stopped&&auto&&s.pulse&&s.rays){clock+=dt;moving=true;}
    for(const r of rings){
      if(drag?.ring===r)continue;
      if(r.trip){
        if(advance(r,r.trip,dt,s))moving=true;
        else r.trip=undefined;
      }else{
        const goal=free()?r.speed:0;
        cruise(r,goal,dt,r.coast?s.glide:goal?s.resumeTime:s.brake);
        if(r.velocity!==goal)moving=true;else r.coast=false;
      }
    }
    if(paint(dt)||moving)schedule();else last=0;
  }
  function sync(){
    root.toggleAttribute('data-operating',running()&&s.figureMotion);
    hub.disabled=!auto||reduced.matches;
    hub.toggleAttribute('data-paused',stopped&&!hub.disabled);
    hub.setAttribute('aria-label',hub.disabled?'Studio':stopped?'Play orbit':'Pause orbit');
    if(!running()){
      win.cancelAnimationFrame(frame);frame=last=0;
      if(reduced.matches){
        for(const r of rings){r.velocity=0;r.angle=r.trip?.target??r.angle;r.trip=undefined;}
        paint(0,true);animation?.cancel();
      }
      return;
    }
    schedule();
  }
  function choose(instant=false){
    const choice=key||hover||pin;
    for(const b of buttons){
      b.setAttribute('aria-pressed',String(pin===Number(b.dataset.step)));
      b.toggleAttribute('data-on',choice===Number(b.dataset.step));
    }
    if(choice===active&&!instant)return;
    // Catch a passing mark even when the pointer interrupts a long pairing move.
    if(active>0&&choice<=0)for(const r of rings)r.velocity=Math.min(.022,Math.max(-.022,r.velocity));
    active=choice;
    selected=active>0?groups[active-1]:active<0?[-active-1]:[];
    const copy=messages.get(active)??'';
    if(message){
      summary.toggleAttribute('data-active',!!copy);
      message.textContent=copy;
      animation?.cancel();
      if(running()&&!instant)animation=(copy?message:summary.firstElementChild!).animate(
        [{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:255,easing:'cubic-bezier(.21,.82,.29,1)'});
    }
    status.textContent=key||pin?copy:'';
    const snap=instant||reduced.matches||!s.animate||stopped;
    const paired=active>0&&selected.length>1;
    for(const r of rings){
      r.coast=false;r.trip=undefined;
      const target=r.cells.find(cell=>selected.includes(cell.id));
      if(target&&!snap&&s.transfer==='sweep'){
        const lit=r.cells.reduce((best,cell)=>cell.heat>best.heat?cell:best);
        const start=r.sweep?.angle??(lit.heat>.01?wrap(r.angle+lit.base):s.lightAngle);
        r.sweep={start,end:target.base,elapsed:0,angle:start};
      }else r.sweep=undefined;
      if(!target||active<0&&!key)continue;
      const offset=active<0?0:s.tilt+(paired?(r.ring?1:-1)*s.spread:0);
      const angle=wrap(offset-target.base);
      if(snap)seek(r,angle,0,0);
      else r.trip=trip(r,angle,!!r.ring,paired,s);
    }
    if(instant||!s.animate||!running()||stopped)paint(0,true);
    sync();
  }
  function cancelLeave(){win.clearTimeout(releaseTimer);releaseTimer=0;}
  function inspect(value:number){
    cancelLeave();
    if(value===hover)return;
    hover=value;choose();
  }
  function leave(){
    pointer.on=false;cancelLeave();
    releaseTimer=win.setTimeout(()=>{releaseTimer=0;hover=0;choose();},s.grace);
    schedule();
  }
  function clear(){
    cancelLeave();key=pin=hover=0;pointer.on=false;choose();
  }
  function select(value:number){
    pin=pin===value?0:value;hover=key=0;cancelLeave();choose();
  }
  const hoverable=(e:PointerEvent)=>s.hover&&e.pointerType!=='touch'&&!drag&&!e.buttons;
  const input=thumbnail?host:sky;
  input.addEventListener('pointermove',e=>{
    if(!hoverable(e)||reduced.matches&&thumbnail)return;
    const box=sky.getBoundingClientRect();
    if(!box.width)return;
    const x=(e.clientX-box.left)/box.width-.5,y=(e.clientY-box.bottom)/box.width;
    pointer.tx=x;pointer.ty=y;
    if(!pointer.on){pointer.x=x;pointer.y=y;}
    pointer.on=true;
    const node=(e.target as Element).closest<HTMLElement>('.io-arm');
    if(node)inspect(-1-Number(node.dataset.index));
    else if(hover<0){
      if(!releaseTimer)releaseTimer=win.setTimeout(()=>{releaseTimer=0;hover=0;choose();},s.grace);
    }else if(hover>0)inspect(0);
    if(!reduced.matches)schedule();
  },opt);
  input.addEventListener('pointerleave',leave,opt);
  for(const b of buttons){
    const value=Number(b.dataset.step);
    b.disabled=false;
    b.addEventListener('pointerenter',e=>{if(hoverable(e)){pointer.on=false;inspect(value);}},opt);
    b.addEventListener('pointerleave',leave,opt);
    b.addEventListener('focus',()=>{if(b.matches(':focus-visible')){key=value;choose(true);}},opt);
    b.addEventListener('blur',()=>{key=0;choose();},opt);
    b.addEventListener('click',()=>select(value),opt);
  }
  for(const r of rings){
    // A keyboard cursor stays visible and stationary even after a pin is released.
    let cursor=0;
    const focus=(k:number)=>{
      cursor=k;
      focusArm?.removeAttribute('data-key');
      focusArm=r.cells[k].arm;
      focusArm.setAttribute('data-key','');
      key=-1-r.cells[k].id;
      choose(true);
    };
    r.el.addEventListener('focus',()=>{
      if(!r.el.matches(':focus-visible'))return;
      const angles=r.cells.map(c=>Math.abs(wrap(r.angle+c.base)));
      focus(angles.indexOf(Math.min(...angles)));
    },opt);
    r.el.addEventListener('blur',()=>{
      focusArm?.removeAttribute('data-key');
      focusArm=undefined;key=0;choose();schedule();
    },opt);
    r.el.addEventListener('keydown',e=>{
      if(e.target!==r.el)return;
      const n=r.cells.length,i=cursor;
      if(e.key==='Home')focus(0);
      else if(e.key==='End')focus(n-1);
      else if(e.key==='ArrowLeft')focus((i+n-1)%n);
      else if(e.key==='ArrowRight')focus((i+1)%n);
      else if(e.key===' '||e.key==='Enter')select(-1-r.cells[i].id);
      else return;
      e.preventDefault();
    },opt);
    for(const cell of r.cells)cell.arm.querySelector('button')!.addEventListener('click',()=>{
      if(!block)select(-1-cell.id);
    },opt);
  }
  hub.addEventListener('click',()=>{
    stopped=!stopped;clear();
    if(stopped)for(const r of rings)r.velocity=0;
    sync();
  },opt);
  sky.addEventListener('pointerdown',e=>{
    if(e.button||drag||!e.isPrimary)return;
    block=false;
    if(!s.drag)return;
    const rect=sky.getBoundingClientRect();
    const d=Math.hypot(e.clientX-rect.left-rect.width*.5,e.clientY-rect.bottom)/rect.width;
    const ring=rings.find(r=>r.el.contains(e.target as Node))??rings.reduce((a,b)=>Math.abs(a.radius-d)<Math.abs(b.radius-d)?a:b);
    if(ring.cells.length===1)return;
    drag={ring,id:e.pointerId,x:e.clientX,y:e.clientY,width:ring.radius*rect.width,t:e.timeStamp,v:0,started:false};
  },opt);
  win.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x;
    if(!drag.started){
      if(Math.abs(dx)<5||Math.abs(dx)<Math.abs(e.clientY-drag.y))return;
      drag.started=block=true;sky.setPointerCapture(e.pointerId);
      root.setAttribute('data-grab','');clear();
    }
    const distance=dx*180/Math.PI/Math.max(1,drag.width);
    drag.ring.angle=wrap(drag.ring.angle+distance);drag.ring.velocity=0;
    drag.v=.36*drag.v+.64*distance/Math.max(8,e.timeStamp-drag.t);
    drag.t=e.timeStamp;drag.x=e.clientX;
    paint(0,true);schedule();
  },opt);
  function release(e:PointerEvent){
    if(!drag||e.pointerId!==drag.id)return;
    if(drag.started&&s.glide&&!stopped&&!reduced.matches&&e.timeStamp-drag.t<85&&e.type==='pointerup'){
      drag.ring.velocity=Math.max(-.22,Math.min(.22,drag.v));drag.ring.coast=true;
    }
    drag=undefined;root.removeAttribute('data-grab');schedule();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)win.addEventListener(event,release,opt);
  doc.addEventListener('pointerdown',e=>{if(!root.contains(e.target as Node)||!(e.target as Element).closest('button'))clear();},opt);
  doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&active)clear();},opt);
  const theme=()=>setTheme(root,s,light);
  const themes=new win.MutationObserver(theme);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-preview-theme','data-ds-theme','data-theme']});
  const observer=new win.IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
  observer.observe(root);
  light.addEventListener('change',theme,opt);reduced.addEventListener('change',sync,opt);
  doc.addEventListener('visibilitychange',sync,opt);
  root.setAttribute('data-ready','');root.toggleAttribute('data-drag',s.drag);
  theme();
  if(restore?.pin){pin=restore.pin;choose(true);}
  else {paint(0,true);sync();}
  return {
    state:()=>({phase:[0,1].map(i=>rings.find(r=>r.ring===i)?.angle??0),stopped,clock,pin}),
    replay(){
      drag=undefined;clear();stopped=false;clock=0;
      for(const r of rings){r.angle=r.origin;r.velocity=0;r.coast=false;}
      paint(0,true);sync();
    },
    pause(value:boolean){if(paused!==value){paused=value;sync();}},
    destroy(){
      cancelLeave();events.abort();observer.disconnect();themes.disconnect();
      win.cancelAnimationFrame(frame);animation?.cancel();font?.remove();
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
      if(next.offset!==settings.offset||next.innerOffset!==settings.innerOffset||next.slides.join()!==settings.slides.join()){
        state.phase=[];state.pin=0;
      }
      if(!next.steps&&state.pin>0)state.pin=0;
      instance.destroy();settings=next;instance=start(host,settings,paused,state);
    },
    pause(){paused=true;if(!dead)instance.pause(true);},
    resume(){paused=false;if(!dead)instance.pause(false);},
    replay(){if(!dead)instance.replay();},
    destroy(){dead=true;instance.destroy();host.replaceChildren();},
  };
}
