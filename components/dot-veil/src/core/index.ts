import {defaults,resolveSettings,type Settings} from './settings';
import {advance,createBeam} from './beam';
import {painter} from './light';
export {defaults,resolveSettings,type Settings} from './settings';
export {scenes,lightPresets,cursorPresets} from './presets';

function variables(s:Settings){
 const bloom=s.bloom?'--dv-bloom:'+s.glint+';--dv-opacity:'+s.bloom/100+';':'';
 return bloom+'--dv-bg:'+s.ground+';--dv-page:'+s.page+';--dv-dot:'+s.accent+';--dv-step:'+s.spacing+'px;--dv-shift:'+s.spacing*s.offset/100+'px;--dv-radius:'+s.spacing*s.size/260+'px;--dv-fade:'+s.fade+'%';
}
export function render(input:unknown={},_id=''){
 const s=resolveSettings(input);
 return '<div class="aui-dot-veil" aria-hidden="true"'+(s.bloom?' data-bloom=""':'')+' style="'+variables(s)+'"><canvas></canvas></div>';
}
export function mount(host:HTMLElement,input:unknown={}){
 const doc=host.ownerDocument,w=doc.defaultView!;
 const events=new w.AbortController(),signal=events.signal;
 const reduced=w.matchMedia?.('(prefers-reduced-motion: reduce)');
 const forced=w.matchMedia?.('(forced-colors: active)');
 const light=w.matchMedia?.('(prefers-color-scheme: light)');
 function themed(value:Settings){
  if(!value.followTheme)return value;
  const env=doc.documentElement.dataset,mode=env.previewTheme||env.dsTheme||env.theme;
  const paper=mode==='light'||(mode!=='dark'&&light?.matches);
  const colors=paper?{ground:'#faf9f6',page:'#faf9f6',ink:'#b3a696',accent:'#d87844',glint:'#40140b'}:defaults;
  return {...value,ground:colors.ground,page:colors.page,ink:colors.ink,accent:colors.accent,glint:colors.glint};
 }
 let s=themed(resolveSettings(input));
 host.innerHTML=render(s);
 const root=host.firstElementChild as HTMLElement;
 const canvas=root.querySelector('canvas')!;
 const ctx=canvas.getContext('2d');
 const cursor=createBeam();
 let x=0,y=0,inside=false,touching=false,tap=false,dead=false,paused=false,visible=!w.IntersectionObserver;
 let frame=0,prev=0,phase=0,reflection=0;
 let draw:ReturnType<typeof painter>|undefined;
 const runs=()=>visible&&!paused&&!dead&&!doc.hidden&&!reduced?.matches&&!forced?.matches;
 const moving=()=>s.speed>0&&s.sway>0&&s.exposure>0&&(s.rollRate>0||(s.sheen>0&&s.sheenRate!==0));
 function stop(){
  w.cancelAnimationFrame(frame);frame=prev=0;
 }
 function request(){
  if(!frame&&runs()&&draw)frame=w.requestAnimationFrame(step);
 }
 function step(now:number){
  frame=0;
  if(!runs()||!draw)return;
  const dt=prev?Math.max(0,Math.min(50,now-prev)):16;
  prev=now;
  if(moving()){
   const tick=dt*s.speed*.0000058*(s.reverse?-1:1);
   phase+=tick*(s.rollRate/100);
   reflection+=tick*(s.sheenRate/100);
  }
  const following=advance(cursor,x,y,inside,dt,s.response,s.trail,s.rise,s.release);
  // A quick touch can start and finish between two frames.
  if(tap)cursor.power=.74;
  const fading=draw(phase,cursor,reflection);
  if(moving()||following||fading||tap)request();
  else prev=0;
  tap=false;
 }
 function resetPointer(){inside=tap=false;Object.assign(cursor,createBeam())}
 function sync(){
  stop();
  if(!runs())resetPointer();
  if(reduced?.matches)phase=reflection=0;
  if(!dead&&!doc.hidden&&!forced?.matches&&draw){
   draw(phase,cursor,reflection);
   root.dataset.painted='';
   if(moving()||inside||tap||cursor.power>0)request();
  }
 }
 function resize(){
  if(!ctx||dead)return;
  const width=root.clientWidth,height=root.clientHeight;
  if(!width||!height){draw=undefined;stop();return}
  draw=painter(ctx,s,width,height);
  sync();
 }
 function point(e:PointerEvent){
  if(!runs()||!s.interactive||!s.strength||!e.isPrimary||(!s.touch&&e.pointerType==='touch'))return;
  const r=root.getBoundingClientRect();
  if(!r.width||!r.height)return;
  x=(e.clientX-r.left)*root.clientWidth/r.width;
  y=(e.clientY-r.top)*root.clientHeight/r.height;
  if(x<0||x>root.clientWidth||y<0||y>root.clientHeight){leave();return}
  if(!inside){
   cursor.x=cursor.fromX=x;cursor.y=cursor.fromY=y;
   cursor.vx=cursor.vy=cursor.motion=0;
  }
  touching=e.pointerType==='touch';tap=false;inside=true;request();
 }
 function leave(){inside=false;request()}
 // Listen above the decorative layer so foreground links still receive clicks.
 const surface=host.parentElement?.hasAttribute('data-veil-host')?host.parentElement:host;
 const options={passive:true,signal};
 canvas.addEventListener('contextrestored',resize,{signal});
 for(const kind of ['pointermove','pointerdown','pointerenter'] as const)surface.addEventListener(kind,point,options);
 surface.addEventListener('pointerup',e=>{
  if(e.isPrimary&&e.pointerType!=='mouse'&&inside){
   tap=cursor.power<.74;
   leave();
  }
 },options);
 surface.addEventListener('pointercancel',leave,options);
 surface.addEventListener('pointerleave',leave,options);
 doc.addEventListener('visibilitychange',sync,{signal});
 reduced?.addEventListener?.('change',sync,{signal});
 forced?.addEventListener?.('change',sync,{signal});
 function changeTheme(){
  if(dead||!s.followTheme)return;
  const next=themed(s);
  if(next.ground===s.ground)return;
  s=next;root.style.cssText=variables(s);resize();
 }
 light?.addEventListener?.('change',changeTheme,{signal});
 const themes=new w.MutationObserver(changeTheme);
 themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-ds-theme','data-preview-theme']});
 const io=w.IntersectionObserver?new w.IntersectionObserver(entries=>{
  visible=entries[entries.length-1].isIntersecting;
  if(visible)sync();else{stop();resetPointer()}
 }):null;
 const ro=w.ResizeObserver?new w.ResizeObserver(resize):null;
 if(!ro)w.addEventListener('resize',resize,{signal});
 resize();ro?.observe(root);io?.observe(root);
 return {
  update(patch:unknown){
   if(dead)return;
   const next=themed(resolveSettings(patch,s));
   if(Object.keys(s).every(key=>s[key as keyof Settings]===next[key as keyof Settings]))return;
   if(s.phase!==next.phase)phase=reflection=0;
   s=next;
   if(!s.interactive||!s.strength||(touching&&!s.touch))resetPointer();
   root.style.cssText=variables(s);
   root.toggleAttribute('data-bloom',s.bloom>0);
   resize();
  },
  pause(){if(!dead&&!paused){paused=true;sync()}},
  resume(){if(!dead&&paused){paused=false;sync()}},
  replay(){if(!dead){phase=reflection=0;resetPointer();sync()}},
  destroy(){if(dead)return;dead=true;stop();events.abort();themes.disconnect();ro?.disconnect();io?.disconnect();draw=undefined;root.remove()}
 };
}
