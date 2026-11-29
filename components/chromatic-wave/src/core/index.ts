import manifest from '../../component.json';
import {createWave,type WaveSettings} from './wave';

export type Settings=WaveSettings & {speed:number;reverse:boolean;phase:number;frozen:boolean};
export const defaults=Object.fromEntries(manifest.settings.map(s=>[s.key,s.default])) as unknown as Settings;
export function resolveSettings(input:unknown={}):Settings{
 const source=input&&typeof input==='object'?input as Record<string,unknown>:{};
 return Object.fromEntries(manifest.settings.map(spec=>{
  const v=source[spec.key];
  if(spec.kind==='color'&&typeof v==='string'&&/^#[\da-f]{6}$/i.test(v))return [spec.key,v];
  if(spec.kind==='number'&&typeof v==='number'&&Number.isFinite(v))return [spec.key,Math.max(spec.min!,Math.min(spec.max!,v))];
  if(spec.kind==='boolean'&&typeof v==='boolean')return [spec.key,v];
  return [spec.key,spec.default];
 })) as unknown as Settings;
}
function surfaceStyle(s:Settings){
 return Object.entries({base:s.base,wave:s.wave,tint:s.highlight,mix:s.highlightMix+'%',angle:(90-s.tintAngle)+'deg',start:(s.tintCentre-s.tintWidth/2)+'%',end:(s.tintCentre+s.tintWidth/2)+'%',x:s.lightX+'%',y:s.lightY+'%',radius:s.softness*s.scale*.0065+'%',strength:s.intensity/100}).map(([k,v])=>'--cw-'+k+':'+v).join(';');
}
export function render(input:unknown={}){
 return '<div class="cw-field" aria-hidden="true" style="'+surfaceStyle(resolveSettings(input))+'"><canvas></canvas></div>';
}
export function mount(host:HTMLElement,input:unknown={}){
 let s=resolveSettings(input),time=s.phase,last=0,raf=0,paused=false,visible=true,dead=false;
 host.innerHTML=render(s);
 const el=host.firstElementChild as HTMLElement,canvas=el.querySelector('canvas')!;
 Object.defineProperty(el,'waveTime',{get:()=>time});
 const doc=host.ownerDocument,win=doc.defaultView!,media=win.matchMedia('(prefers-reduced-motion: reduce)');
 let renderer=createWave(canvas);
 function draw(now:number){
  raf=0;if(dead||!visible||doc.hidden)return;
  const running=!paused&&!s.frozen&&!media.matches&&s.speed>0;
  if(running&&last)time+=Math.min(100,now-last)*.001*s.speed/100*(s.reverse?-1:1);
  last=running?now:0;
  if(renderer)renderer.draw(s,time);
  else{
   el.style.setProperty('--cw-dx',8*s.amplitude/100*Math.sin(time*.82)+'%');
   el.style.setProperty('--cw-dy',12*s.amplitude/100*Math.sin(time*1.12)+'%');
  }
  if(running)raf=win.requestAnimationFrame(draw);
 }
 function sync(){win.cancelAnimationFrame(raf);last=0;el.toggleAttribute('data-live',Boolean(renderer));draw(win.performance.now());}
 function lost(e:Event){e.preventDefault();renderer?.destroy();renderer=null;sync();}
 function restored(){renderer=createWave(canvas);sync();}
 const ro=new ResizeObserver(sync);ro.observe(el);
 const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()});io.observe(el);
 canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
 media.addEventListener('change',sync);doc.addEventListener('visibilitychange',sync);sync();
 return {update(input:unknown){const next=resolveSettings(input);if(next.phase!==s.phase)time=next.phase;s=next;el.style.cssText=surfaceStyle(s);sync();},
 pause(){paused=true;sync()},resume(){paused=false;sync()},destroy(){dead=true;win.cancelAnimationFrame(raf);ro.disconnect();io.disconnect();media.removeEventListener('change',sync);doc.removeEventListener('visibilitychange',sync);canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);renderer?.destroy();host.replaceChildren()}};
}
