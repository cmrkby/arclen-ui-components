import {advance,aim,createStroke} from './pointer';
import {createLight} from './light';
import {resolveSettings,type Settings} from './settings';
import {foreground,photo,render,variables} from './view';
export {defaults,resolveSettings,type Settings} from './settings';
export {render} from './view';

export function drawingSize(w:number,h:number,dpr:number,s:Settings,factor=1,software=false){
 // Keep the same aspect ratio on wide monitors and high-density phones.
 // CPU rasterization can queue several full-size frames before slow-frame feedback arrives.
 const pixels=s.adaptive&&software?64_000:1_350_000;
 const ratio=Math.min(Math.min(dpr,s.dpr)*s.resolution/100,Math.sqrt(pixels/(w*h)),3060/Math.max(w,h))*factor;
 return [Math.max(1,Math.floor(w*ratio)),Math.max(1,Math.floor(h*ratio))];
}
export function cue(s:Settings,elapsed:number){
 const t=elapsed%(s.inTime+s.outTime),inside=t<s.inTime;
 const progress=inside?t/s.inTime:1-(t-s.inTime)/s.outTime;
 return {text:inside?s.inhale||'Breathe in.':s.exhale||'Breathe out.',amplitude:.5-.5*Math.cos(Math.PI*progress)};
}
export function mount(host:HTMLElement,input:unknown={}){
 const doc=host.ownerDocument,win=doc.defaultView!;
 const events=new win.AbortController(),opts={signal:events.signal},passive={...opts,passive:true};
 const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)'),forced=win.matchMedia?.('(forced-colors: active)');
 let s=resolveSettings(input);
 if(!host.querySelector(':scope > .aui-plasma'))host.innerHTML=render(s);
 const root=host.querySelector<HTMLElement>(':scope > .aui-plasma')!;
 const canvas=root.querySelector('canvas')!,stage=root.querySelector<HTMLElement>('.pl-stage')!;
 const back=root.querySelector<HTMLElement>('.pl-back')!;
 let font:HTMLLinkElement|undefined,mark:SVGElement|null=null;
 let gpu:ReturnType<typeof createLight>=null,attempted=false,lost=false,dead=false,paused=false,visible=!win.IntersectionObserver;
 let raf=0,alarm=0,previous=0,due=0,t=s.phase*.2,turn=0,slow=0,factor=1;
 let w=0,h=0,dirty=true;
 const stroke=createStroke();
 let bounds:DOMRect|undefined;
 let length=Number(s.minutes),session=false,elapsed=0,stamp=0,breath=0;
 const active=()=>!dead&&visible&&!paused&&!doc.hidden;
 const motion=()=>!reduced?.matches&&!forced?.matches;
 const canPoint=()=>s.interactive&&s.strength!==0&&s.opacity!==0&&w>0&&h>0&&motion()&&!!gpu&&active();
 const show=(node:Element,text:string)=>{
  if(node.textContent===text)return;
  node.textContent=text;
  if(node.tagName==='H2'&&motion()){
   node.getAnimations?.().forEach(a=>a.cancel());
   node.animate?.([{opacity:.34,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:480,easing:'cubic-bezier(.17,.76,.25,1)'});
  }
 };
 function sessionUI(){
  const btn=stage.querySelector('button');
  if(!btn)return;
  const time=stage.querySelector('time')!,label=stage.querySelector('label')!,input=stage.querySelector('select')!;
  btn.disabled=input.disabled=false;
  btn.toggleAttribute('data-active',session);
  label.hidden=session;time.hidden=!session;
  input.value=String(length);show(label.querySelector('span')!,length+' min');
  show(btn.querySelector('span')!,session?s.end||'Finish':s.begin||'Begin');
  if(!session)show(stage.querySelector('h2')!,s.heading);
 }
 function sessionTick(now:number){
  const dt=stamp?Math.max(0,(now-stamp)/1000):0;
  stamp=now;
  elapsed+=dt;
  const left=Math.ceil(length*60-elapsed);
  if(left<=0){
   session=false;sessionUI();return;
  }
  const step=cue(s,elapsed);
  show(stage.querySelector('h2')!,step.text);
  show(stage.querySelector('time')!,Math.floor(left/60)+':'+String(left%60).padStart(2,'0'));
  breath=motion()?step.amplitude:0;
 }
 function toggle(){
  session=!session;elapsed=0;stamp=0;
  sessionUI();sync();
 }
 function resetPointer(){
  if(stroke.inside||stroke.moving)Object.assign(stroke,createStroke());
  bounds=undefined;
 }
 function stop(){
  win.cancelAnimationFrame(raf);win.clearTimeout(alarm);
  raf=alarm=previous=due=stamp=0;
 }
 function request(){
  if(!raf&&active())raf=win.requestAnimationFrame(tick);
 }
 function configure(){
  if(!gpu)return;
  const size=drawingSize(w,h,win.devicePixelRatio||1,s,factor,gpu.software);
  if(canvas.width!==size[0])canvas.width=size[0];
  if(canvas.height!==size[1])canvas.height=size[1];
  gpu.configure(s,w,h);
  dirty=false;
 }
 function tick(now:number){
  raf=0;
  if(!active())return;
  bounds=undefined;
  if(now+.6<due){request();return}
  const fps=stroke.moving?s.activeFps:s.fps;
  const limit=s.adaptive&&gpu?.software?Math.min(fps,stroke.moving?30:24):fps;
  const interval=1000/limit;
  const span=previous?Math.max(0,now-previous):0,dt=Math.min(Math.max(interval,64),span);
  previous=now;due=(due&&now-due<interval?due:now)+interval;
  if(session)sessionTick(now);
  if(!session)breath*=Math.exp(-dt/190);
  if(!motion()||breath<.001)breath=0;
  if(mark){
   const swell=breath*s.swell/100;
   if(swell||mark.style.length){
    mark.style.setProperty('--pl-expand',String(1+swell*.46));
    mark.style.setProperty('--pl-turn',swell*32+'deg');
    if(!swell)mark.removeAttribute('style');
   }
  }
  const flowing=gpu&&w>0&&h>0&&motion()&&s.animate&&s.speed>0&&s.opacity>0;
  if(gpu&&w&&h&&!forced?.matches){
   if(s.adaptive&&span>0&&factor>.56){
    slow=span>Math.max(27,interval*1.52)?slow+1:Math.max(0,slow-1);
    if(slow>=6){slow=0;factor*=.82;dirty=true}
   }
   if(dirty)configure();
   if(flowing){
    const shift=dt*s.speed*.000005;
    if(s.direction==='alternate'){
     turn+=dt*.001*Math.PI/s.period;
     t+=shift*Math.cos(turn);
    }else t+=s.direction==='reverse'?-shift:shift;
   }
   advance(stroke,s,dt||1000/60,w/h);
   if(span===0||motion())gpu.draw(s,t,stroke,breath);
   if(!root.hasAttribute('data-lit'))root.setAttribute('data-lit','');
  }
  if(flowing||stroke.moving||(motion()&&(session||breath>0)&&s.swell&&(mark||gpu)))request();
  else{
   previous=due=0;
   if(session)alarm=win.setTimeout(request,Math.max(20,1000-(elapsed%1)*1000));
  }
 }
 function sync(){
  const last=stamp;stop();
  if(!active()){resetPointer();return}
  if(session)stamp=last;
  if(!canPoint())resetPointer();
  if(!forced?.matches&&!lost&&!attempted&&w&&h){
   attempted=true;
   if(win.WebGLRenderingContext)gpu=createLight(canvas);
   dirty=true;
  }
  if((gpu&&!forced?.matches)||session||breath)request();
 }
 function measure(){
  const width=root.clientWidth,height=root.clientHeight;
  if(width===w&&height===h)return;
  w=width;h=height;
  factor=1;slow=0;dirty=true;resetPointer();sync();
 }
 function pointer(e:PointerEvent){
  if(!e.isPrimary||!canPoint()||(e.pointerType==='touch'&&!s.touch))return;
  const box=bounds??=root.getBoundingClientRect();
  if(!box.width||!box.height)return;
  if(!stroke.moving)due=0;
  aim(stroke,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height,e.type==='pointerdown');
  request();
 }
 function leave(){
  if(!stroke.inside)return;
  stroke.inside=false;stroke.moving=true;bounds=undefined;due=0;request();
 }
 function apply(){
  root.style.cssText=variables(s);
  root.toggleAttribute('data-stretch',s.fill==='stretch');
  if((font?.dataset.family||'')!==s.googleFont){
   font?.remove();font=undefined;
   if(s.googleFont){
    font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=s.googleFont;
    font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
    doc.head.append(font);
   }
  }
  mark=stage.querySelector('.pl-mark');
  sessionUI();dirty=true;sync();
 }
 const io=win.IntersectionObserver?new win.IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible)resetPointer();sync()}):null;
 const ro=win.ResizeObserver?new win.ResizeObserver(measure):null;
 root.addEventListener('click',e=>{if((e.target as Element).closest('.pl-start'))toggle()},opts);
 root.addEventListener('change',e=>{if(e.target instanceof win.HTMLSelectElement){length=Number(e.target.value);sessionUI()}},opts);
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&session){e.stopPropagation();toggle()}},opts);
 root.addEventListener('pointermove',pointer,passive);
 root.addEventListener('pointerdown',pointer,passive);
 root.addEventListener('pointerup',e=>{if(e.isPrimary&&e.pointerType!=='mouse')leave()},passive);
 root.addEventListener('pointercancel',e=>{if(e.isPrimary)leave()},passive);
 root.addEventListener('pointerleave',e=>{if(e.isPrimary)leave()},passive);
 win.addEventListener('blur',leave,opts);
 win.addEventListener('resize',measure,passive);
 doc.addEventListener('visibilitychange',sync,opts);
 reduced?.addEventListener?.('change',sync,opts);forced?.addEventListener?.('change',sync,opts);
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost=true;gpu=null;root.removeAttribute('data-lit');resetPointer();sync();
 },opts);
 canvas.addEventListener('webglcontextrestored',()=>{lost=attempted=false;sync()},opts);
 back.addEventListener('error',e=>{if(e.target instanceof win.HTMLImageElement)e.target.hidden=true},{...opts,capture:true});
 root.setAttribute('data-live','');io?.observe(root);ro?.observe(root);
 apply();measure();
 return {
  update(value:unknown){
   if(dead)return;
   const prev=s;s=resolveSettings(value,s);
   const changed=(...keys:(keyof Settings)[])=>keys.some(k=>s[k]!==prev[k]);
   if(!changed(...Object.keys(s) as (keyof Settings)[]))return;
   if(changed('phase'))t=s.phase*.2;
   if(changed('direction','period','phase'))turn=0;
   if(changed('touch'))resetPointer();
   if(changed('resolution','adaptive','dpr','fps','activeFps')){factor=1;slow=0}
   if(changed('mode','minutes')){session=false;length=Number(s.minutes);elapsed=breath=0}
   if(changed('mode','mark','heading','intro','action','href','second','secondHref')){
    stage.innerHTML=foreground(s);
   }
   if(changed('image','surface','alt'))back.innerHTML=photo(s);
   apply();
  },
  pause(){paused=true;resetPointer();stop()},
  resume(){if(paused&&!dead){paused=false;sync()}},
  destroy(){
   if(dead)return;
   dead=true;stop();events.abort();io?.disconnect();ro?.disconnect();font?.remove();
   gpu?.destroy();gpu=null;root.remove();
  }
 };
}
