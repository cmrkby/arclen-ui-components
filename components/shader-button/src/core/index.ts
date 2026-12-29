import {resolveSettings} from './settings';
import {content,render,style} from './view';
import {surface} from './light';
import {advance,createLight,emit} from './motion';
export {defaults,resolveSettings,type Settings} from './settings';
export {render} from './view';

export function mount(host:HTMLElement, input:unknown={}) {
  const doc=host.ownerDocument,win=doc.defaultView!;
  let settings=resolveSettings(input);
  if(!host.querySelector(':scope > .aui-shader-button'))host.innerHTML=render(settings);
  const button=host.querySelector<HTMLButtonElement>('.aui-shader-button')!;
  const label=button.querySelector<HTMLElement>('.sb-label')!;
  const face=button.querySelector<HTMLElement>('.sb-face')!;
  const canvas=button.querySelector('canvas')!;
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const contrast=win.matchMedia?.('(forced-colors: active)');
  const abort=new win.AbortController();
  const options={signal:abort.signal};
  const p=createLight();
  let moving=false;
  let width=0,height=0,dpr=0,draw:ReturnType<typeof surface>,font:HTMLLinkElement|undefined;
  let frame=0,last=0,visible=true,paused=false,dead=false;
  let targetX=0,targetY=0,inside=false,pointer:number|null=null,key='';
  const active=()=>!dead && !paused && visible && !doc.hidden && !settings.disabled &&
    settings.animate && !reduced?.matches && !contrast?.matches;
  const breathing=()=>settings.breath && settings.depth>0;
  function stop(){
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;last=0;
  }
  function clear(){
    stop();key='';pointer=null;inside=false;
    p.hover=p.hold=p.depth=p.speed=0;p.waves.length=0;moving=false;
    face.style.removeProperty('transform');
    button.removeAttribute('data-held');
  }
  function wake(){
    if(!frame && draw && active())frame=win.requestAnimationFrame(tick);
  }
  function pose(){
    const travel=settings.travel*p.depth;
    const value=draw && travel?'translateY('+travel*.42+'px) scale('+(1-travel/100)+')':'';
    if(value || face.style.transform)face.style.transform=value;
  }
  function tick(now:number){
    frame=0;
    if(!draw||!active())return;
    if(!moving && last && now-last<32){wake();return}
    const dt=last?Math.min(64,now-last):16;
    last=now;
    if(breathing())p.phase=(p.phase+dt*.002*Math.PI/settings.period)%(2*Math.PI);
    moving=advance(p,settings,dt,targetX,targetY,inside,pointer!==null||!!key);
    pose();draw(p);
    if(breathing() || moving)wake();
    else last=0;
  }
  function interact(){
    if(!moving)last=0;
    moving=true;wake();
  }
  function measure(force=false){
    if(dead)return;
    const w=button.offsetWidth,h=button.offsetHeight;
    if(!force && w===width && h===height && win.devicePixelRatio===dpr)return;
    width=w;height=h;dpr=win.devicePixelRatio;
    if(!inside){targetX=p.tailX=p.x=w/2;targetY=p.tailY=p.y=h/2}
    draw=undefined;
    if(w && h && win.CanvasRenderingContext2D && !contrast?.matches){
      try{draw=surface(canvas,w,h,settings);draw?.(p)}catch{draw=undefined}
    }
    button.toggleAttribute('data-painted',!!draw);
    pose();
    if(breathing() || moving)wake();
  }
  function sync(){
    if(dead)return;
    if(!active()){
      clear();
      if(reduced?.matches||!settings.animate||settings.disabled)p.phase=0;
      draw?.(p);
    }else if(breathing() || moving)wake();
  }
  function configure(){
    button.style.cssText=style(settings);
    button.disabled=settings.disabled;
    button.toggleAttribute('data-sculpted',settings.sculpted);
    const markup=content(settings);
    if(label.innerHTML!==markup)label.innerHTML=markup;
    if(font?.dataset.family!==settings.googleFont){
      font?.remove();font=undefined;
      if(settings.googleFont){
        font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=settings.googleFont;
        font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(settings.googleFont)+'&display=swap';
        doc.head.append(font);
      }
    }
    if(!settings.wave || !settings.pressure)p.waves.length=0;
    if(!settings.pointer)p.hover=0;
    else if(inside)moving=true;
    if(!breathing())p.phase=0;
    measure(true);sync();
  }
  function aim(event:PointerEvent){
    const r=button.getBoundingClientRect();
    if(!r.width||!r.height)return false;
    targetX=Math.min(width,Math.max(0,(event.clientX-r.left)*width/r.width));
    targetY=Math.min(height,Math.max(0,(event.clientY-r.top)*height/r.height));
    if(!p.hover){p.x=p.tailX=targetX;p.y=p.tailY=targetY}
    const within=event.clientX>=r.left && event.clientX<=r.right &&
      event.clientY>=r.top && event.clientY<=r.bottom;
    inside=event.pointerType!=='touch' && within;
    if(settings.pointer)interact();
    return within;
  }
  function begin(x:number,y:number){
    p.originX=x;p.originY=y;
    if(!settings.sculpted)p.waves.length=0;
    p.hold=Math.max(.18,settings.sculpted?p.hold*.4:p.hold);
    button.setAttribute('data-held','');interact();
  }
  function release(ripple:boolean){
    pointer=null;key='';
    button.removeAttribute('data-held');
    if(ripple)emit(p,settings);
    interact();
  }
  button.addEventListener('pointermove',e=>{
    if(!active()||(pointer!==null && e.pointerId!==pointer))return;
    if(e.pointerId===pointer && !e.buttons && e.pointerType==='mouse')release(false);
    aim(e);
  },options);
  button.addEventListener('pointerenter',e=>{if(active() && pointer===null)aim(e)},options);
  button.addEventListener('pointerleave',e=>{
    if(pointer!==null && e.pointerId!==pointer)return;
    inside=false;if(p.hover)interact();
  },options);
  button.addEventListener('pointerdown',e=>{
    if(e.button!==0||!active()||pointer!==null||key)return;
    aim(e);pointer=e.pointerId;begin(targetX,targetY);
  },options);
  win.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointer)return;
    release(aim(e));
  },{...options,capture:true});
  win.addEventListener('pointercancel',e=>{
    if(e.pointerId===pointer){inside=false;release(false)}
  },options);
  button.addEventListener('keydown',e=>{
    if(!active()||e.repeat||pointer!==null||key||!['Enter',' '].includes(e.key))return;
    key=e.key;begin(width/2,height/2);
  },options);
  button.addEventListener('keyup',e=>{if(key && e.key===key)release(true)},options);
  button.addEventListener('blur',()=>{if(key)release(false)},options);
  win.addEventListener('blur',()=>{inside=false;release(false)},options);
  doc.addEventListener('visibilitychange',sync,options);
  reduced?.addEventListener('change',sync,options);
  contrast?.addEventListener('change',()=>{measure(true);sync()},options);
  const resize=win.ResizeObserver && new win.ResizeObserver(()=>measure());
  resize?.observe(button);
  win.addEventListener('resize',()=>measure(),options);
  const observer=win.IntersectionObserver && new win.IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;sync();
  });
  observer?.observe(button);
  configure();
  return {
    update(value:unknown){
      if(dead)return;
      const next=resolveSettings(value,settings);
      if(JSON.stringify(settings)===JSON.stringify(next))return;
      if(settings.sculpted!==next.sculpted){
        p.depth=p.speed=0;p.waves.length=0;
        p.tailX=p.x;p.tailY=p.y;
      }
      settings=next;configure();
    },
    replay(){if(!active()||key||pointer!==null)return;begin(width*.45,height*.5);release(true)},
    pause(){paused=true;sync()},
    resume(){paused=false;sync()},
    destroy(){
      if(dead)return;
      dead=true;clear();abort.abort();observer?.disconnect();resize?.disconnect();font?.remove();
      draw=undefined;
    }
  };
}
