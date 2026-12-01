import manifest from '../../component.json';

export interface Settings {
  copy:string; ground:string; dim:string; ink:string; size:number; mobileSize:number;
  weight:number; leading:number; tracking:number; measure:number; alignment:string;
  inset:number; angle:number; spread:number; floor:number; fontFamily:string; textCase:string;
  wordSpacing:number; placement:string; gutter:number; mobileGutter:number; mobileInset:number;
  inkStyle:string; inkEnd:string; gradientAngle:number; revealOrder:string; easing:string;
  startAnchor:number; endAnchor:number;
}
export const defaults=Object.fromEntries(manifest.settings.map(s=>[s.key,s.default])) as unknown as Settings;
const clamp=(value:number,low=0,high=1)=>Math.max(low,Math.min(high,value));
const escape=(text:string)=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function resolveSettings(input:unknown={}):Settings {
  const data=input&&typeof input==='object'?input as Record<string,unknown>:{};
  return Object.fromEntries(manifest.settings.map(setting=>{
    const value=data[setting.key];
    let resolved=setting.default;
    if(setting.kind==='number' && (typeof value==='number'||typeof value==='string'&&value.trim()) && Number.isFinite(Number(value))){
      resolved=clamp(Number(value),setting.min!,setting.max!);
    } else if(typeof value==='string'){
      if(setting.kind==='color'&&/^#[0-9a-f]{6}$/i.test(value))resolved=value;
      if(setting.kind==='select'&&setting.options?.some(option=>option.value===value))resolved=value;
      if(setting.kind==='text')resolved=value.trim().slice(0,8000);
    }
    return [setting.key,resolved];
  })) as unknown as Settings;
}
function variables(s:Settings){
  const fonts:Record<string,string>={geist:"'Oblique Geist',Arial,sans-serif",serif:"Georgia,'Times New Roman',serif",mono:"ui-monospace,Menlo,monospace"};
  const gutter=(px:number)=>px ? px+'px' : 'clamp(16px,4cqw,52px)';
  const values={
    ground:s.ground,ink:s.ink,dim:s.dim,floor:s.floor/100,'ink-end':s.inkEnd,'gradient-angle':(s.gradientAngle+90)+'deg',
    size:s.size+'px','mobile-size':s.mobileSize+'px',weight:s.weight,leading:s.leading/100,tracking:s.tracking/1000+'em',
    width:s.measure+'px',align:s.alignment,inset:s.inset+'cqh','mobile-inset':(s.mobileInset<0?s.inset:s.mobileInset)+'cqh',
    font:fonts[s.fontFamily],case:s.textCase==='original'?'none':s.textCase,'word-space':s.wordSpacing/100+'em',
    gutter:gutter(s.gutter),'mobile-gutter':gutter(s.mobileGutter),'run-out':(100-s.endAnchor)+'cqh',
    'margin-left':s.placement==='left'?'0':'auto','margin-right':s.placement==='right'?'0':'auto'
  };
  return Object.entries(values).map(([key,value])=>'--ot-'+key+':'+value).join(';');
}
function words(copy:string){
  return copy.split(/\r\n|[\r\n]/u).map(line=>line.split(/\s+/u).filter(Boolean).map(w=>'<span class="ot-word">'+escape(w)+'</span>').join('')).join('<br>');
}
export function render(input:unknown={}){
  const s=resolveSettings(input);
  return '<section class="ot-scroll" data-ink="'+s.inkStyle+'" tabindex="0" aria-label="Scrolling paragraph" style="'+variables(s)+'"><div class="ot-flow"><p class="ot-reader">'+escape(s.copy)+'</p><p class="ot-copy" aria-hidden="true">'+words(s.copy)+'</p></div></section>';
}
export function wordPosition(x:number,y:number,degrees:number){
  const angle=degrees*Math.PI/180,dx=Math.cos(angle),dy=Math.sin(angle);
  return (x*dx+y*dy-Math.min(0,dx)-Math.min(0,dy))/(Math.abs(dx)+Math.abs(dy));
}
export function fadeProgress(q:number,easing:string){
  if(easing==='ease-in')return q*q;
  if(easing==='ease-out')return 1-(1-q)*(1-q);
  if(easing==='smooth')return q*q*(3-2*q);
  return q;
}
function sample(a:number[],b:number[],t:number){
  return a.map((c,j)=>Math.round(Math.sqrt(c*c+(b[j]*b[j]-c*c)*t)));
}
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
export function mount(host:HTMLElement,input:unknown={}){
  let settings=resolveSettings(input);
  host.innerHTML=render(settings);
  const scroll=host.querySelector<HTMLElement>('.ot-scroll')!;
  const paragraph=scroll.querySelector<HTMLParagraphElement>('.ot-copy')!;
  const reader=scroll.querySelector<HTMLParagraphElement>('.ot-reader')!;
  const preference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let spans:HTMLElement[]=[],positions:number[]=[],top=0,height=0;
  let frame=0,dirty=true,destroyed=false,paused=false,visible=true;
  let unlit=rgb(settings.dim),targets:number[][]=[];
  function paint(){
    frame=0;
    if(destroyed||paused||!visible||document.hidden)return;
    if(dirty){
      const box=paragraph.getBoundingClientRect();
      top=box.top-scroll.getBoundingClientRect().top+scroll.scrollTop;
      height=box.height;
      spans=Array.from(paragraph.querySelectorAll<HTMLElement>('.ot-word'));
      const ink=rgb(settings.ink),end=rgb(settings.inkEnd);
      targets=[];
      positions=spans.map((span,i)=>{
        const r=span.getBoundingClientRect();
        const x=(r.left-box.left+r.width/2)/(box.width||1),y=(r.top-box.top+r.height/2)/(height||1);
        const lit=settings.inkStyle==='gradient'?sample(ink,end,clamp(wordPosition(x,y,settings.gradientAngle))):ink;
        targets.push(lit);
        span.style.setProperty('--ot-word-ink','rgb('+lit.join(',')+')');
        if(settings.revealOrder==='directional')return wordPosition(x,y,settings.angle);
        const index=settings.revealOrder==='reverse'?spans.length-1-i:i;
        return index/Math.max(1,spans.length-1);
      });
      scroll.dataset.measured='';
      dirty=false;
    }
    const viewport=scroll.clientHeight;
    const start=settings.startAnchor/100,end=settings.endAnchor/100;
    const progress=clamp((scroll.scrollTop-top+start*viewport)/(height+(start-end)*viewport||1));
    scroll.dataset.progress=progress.toFixed(4);
    const spread=settings.spread/100,floor=settings.floor/100;
    spans.forEach((span,i)=>{
      const q=preference?.matches?1:fadeProgress(clamp((progress-(1-spread)*positions[i])/spread),settings.easing);
      span.style.opacity=String(floor+(1-floor)*q);
      span.style.color='rgb('+sample(unlit,targets[i],q).join(',')+')';
    });
  }
  function schedule(){if(!frame&&!destroyed&&!paused&&visible&&!document.hidden)frame=requestAnimationFrame(paint);}
  function measure(){dirty=true;schedule();}
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
  observer?.observe(scroll);observer?.observe(paragraph);
  if(!observer)window.addEventListener('resize',measure);
  const intersection=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(visible)measure();}):null;
  intersection?.observe(scroll);
  scroll.addEventListener('scroll',schedule,{passive:true});
  document.fonts?.ready.then(()=>{if(!destroyed)measure();});
  document.fonts?.addEventListener?.('loadingdone',measure);
  document.addEventListener('visibilitychange',schedule);
  preference?.addEventListener?.('change',schedule);
  paint();
  return {
    update(value:unknown){
      const next=resolveSettings(value);
      if(JSON.stringify(next)===JSON.stringify(settings))return;
      if(next.copy!==settings.copy){paragraph.innerHTML=words(next.copy);reader.textContent=next.copy;}
      settings=next;unlit=rgb(next.dim);scroll.dataset.ink=next.inkStyle;scroll.style.cssText=variables(next);measure();
    },
    replay(){scroll.scrollTop=0;schedule();},
    pause(){paused=true;cancelAnimationFrame(frame);frame=0;},
    resume(){paused=false;schedule();},
    destroy(){destroyed=true;cancelAnimationFrame(frame);observer?.disconnect();intersection?.disconnect();
      window.removeEventListener('resize',measure);document.fonts?.removeEventListener?.('loadingdone',measure);
      preference?.removeEventListener?.('change',schedule);document.removeEventListener('visibilitychange',schedule);
      scroll.removeEventListener('scroll',schedule);scroll.remove();}
  };
}
