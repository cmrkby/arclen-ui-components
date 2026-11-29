import {resolveSettings,type Settings} from './settings';
import {createField} from './field';
export {defaults,resolveSettings,type Settings} from './settings';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const vars=(s:Settings)=>`--rg-bg:${s.background};--rg-ink:${s.ink};--rg-solid:${100-s.edgeFade}%;--rg-space:${s.spacing}px;--rg-fade:${s.fadeWidth}% ${s.fadeHeight}% at ${s.fadeX}% ${s.fadeY}%;--rg-btn-bg:${s.buttonBg};--rg-btn-ink:${s.buttonInk};--rg-btn-radius:${s.buttonRadius}px;--rg-btn-inset:${s.buttonInset}px`;
export function render(input:unknown={},_id=''){
  const s=resolveSettings(input);
  return `<section data-ripple-grid data-corner="${s.buttonCorner}" aria-label="Ripple Grid" style="${vars(s)}"><canvas aria-hidden="true"></canvas><button class="rg-badge" type="button" ${s.badge?'':'hidden'} ${s.interactive&&s.tapEnabled?'':'disabled'}><i aria-hidden="true"></i><span>${escape(s.badgeLabel)}</span></button></section>`;
}
export function mount(host:HTMLElement,input:unknown={},id=''){
  let settings=resolveSettings(input);
  host.innerHTML=render(settings,id);
  const root=host.firstElementChild as HTMLElement,canvas=root.querySelector('canvas')!,button=root.querySelector('button')!;
  const doc=root.ownerDocument,win=doc.defaultView!,media=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const events=new win.AbortController(),options={signal:events.signal};
  let ctx:CanvasRenderingContext2D|null=null;
  try{ctx=canvas.getContext('2d');}catch{/* CSS provides the initial print when canvas is unavailable. */}
  let w=0,h=0,ratio=1,field:ReturnType<typeof createField>|null=null;
  let frame=0,last=0,noiseTime=0,nextTone=0,remaining=0,paused=false,shown=true,dead=false;
  let lastTrail=-Infinity;
  let previous:{x:number;y:number;time:number}|null=null;
  function still(){return !!media?.matches||paused;}
  function setAccess(){
    const enabled=settings.interactive&&settings.tapEnabled&&!still()&&!!ctx;
    button.disabled=!enabled;button.hidden=!settings.badge;
    if(enabled&&!settings.badge){root.tabIndex=0;root.setAttribute('role','button');root.setAttribute('aria-label','Send a ripple');}
    else{root.removeAttribute('tabindex');root.removeAttribute('role');root.setAttribute('aria-label','Ripple Grid');}
  }
  function draw(now:number){
    frame=0;
    if(!ctx||!field||!w||!h||!shown||doc.hidden||dead)return;
    const dt=last?Math.min((now-last)/1000,.05):0;last=now;
    const wasMoving=field.moving;
    if(!still()){
      noiseTime+=dt*.07*settings.drift/100;
      if(field.moving){
        remaining+=dt;
        while(remaining>=1/120){field.step(1/120,settings);remaining-=1/120;}
      }
    }
    const needsPaint=wasMoving||field.moving||nextTone<=0||(!still()&&settings.drift>0&&now>=nextTone)||still();
    if(nextTone<=0||(!still()&&settings.drift>0&&now>=nextTone)){
      field.retone(noiseTime,settings);nextTone=now+48;
    }
    if(needsPaint){field.draw(ctx,ratio,settings);root.setAttribute('data-drawn','');}
    if(!still()&&(field.moving||settings.drift>0))schedule();else last=0;
  }
  function schedule(){if(ctx&&!frame&&!dead&&shown&&!doc.hidden)frame=win.requestAnimationFrame(draw);}
  function sync(){
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;last=0;remaining=0;previous=null;
    if(still())field?.reset();
    setAccess();schedule();
  }
  function resize(force=false){
    const b=root.getBoundingClientRect(),nw=Math.round(b.width),nh=Math.round(b.height);
    const dpr=Math.min(2,win.devicePixelRatio||1,3600/Math.max(1,nw,nh));
    if(!force&&nw===w&&nh===h&&ratio===dpr)return;
    w=nw;h=nh;ratio=dpr;
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    field=w&&h?createField(w,h,settings):null;remaining=0;nextTone=0;schedule();
  }
  function point(e:PointerEvent){const b=root.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top,time:e.timeStamp};}
  function pulse(x:number,y:number,touch=false){if(settings.interactive&&settings.tapEnabled&&!still()){field?.ring(x,y,touch?settings.touchEchoes:settings.echoes,settings.echoDelay);schedule();}}
  root.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||button.contains(e.target as Node))return;const p=point(e);previous=p;pulse(p.x,p.y,e.pointerType==='touch');},options);
  root.addEventListener('pointermove',e=>{
    if(!e.isPrimary||e.pointerType==='touch'||settings.hoverMode==='off'||button.contains(e.target as Node)||!settings.interactive||still()){previous=null;return;}
    const p=point(e);
    if(settings.hoverMode==='rings'){
      if(p.time-lastTrail>=settings.trailInterval){field?.ring(p.x,p.y,1,0,settings.trailPower/100);lastTrail=p.time;schedule();}
    }else if(previous){field?.sweep(p.x,p.y,previous.x,previous.y,(p.time-previous.time)/1000,settings);schedule();}
    previous=p;
  },options);
  for(const event of ['pointerleave','pointercancel'])root.addEventListener(event,()=>{previous=null;},options);
  button.addEventListener('click',e=>pulse(w/2,h/2,'pointerType' in e&&e.pointerType==='touch'),options);
  root.addEventListener('keydown',e=>{if(e.target===root&&(e.key==='Enter'||e.key===' ')){e.preventDefault();pulse(w/2,h/2);}},options);
  const io=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{shown=!!entries[0]?.isIntersecting;sync();});
  if(io)shown=false;io?.observe(root);
  const ro=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>resize());ro?.observe(root);
  win.addEventListener('resize',()=>resize(),options);doc.addEventListener('visibilitychange',sync,options);media?.addEventListener('change',sync);
  resize();setAccess();
  return {
    update(input:unknown){
      if(dead)return;const before=settings;settings=resolveSettings(input);
      root.dataset.corner=settings.buttonCorner;root.setAttribute('style',vars(settings));button.querySelector('span')!.textContent=settings.badgeLabel;
      if(before.spacing!==settings.spacing||before.rowPitch!==settings.rowPitch||before.stagger!==settings.stagger||before.mobileOverride!==settings.mobileOverride||before.mobileSpacing!==settings.mobileSpacing)resize(true);
      if(before.interactive!==settings.interactive){field?.reset();previous=null;}
      nextTone=0;setAccess();schedule();
    },
    pause(){paused=true;sync();},resume(){paused=false;sync();},
    destroy(){dead=true;if(frame)win.cancelAnimationFrame(frame);events.abort();io?.disconnect();ro?.disconnect();media?.removeEventListener('change',sync);field=null;root.remove();}
  };
}
