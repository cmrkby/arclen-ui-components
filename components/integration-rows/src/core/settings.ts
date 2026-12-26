import manifest from '../../component.json';

export type Settings = {
  slides: string[];
  label: string;
  view: 'display'|'compact';
  opening: number;
  description: boolean;
  tags: boolean;
  width: number;
  padding: number;
  spacing: number;
  height: number;
  inset: number;
  gap: number;
  radius: number;
  iconSize: number;
  pillLight: number;
  pillRim: number;
  offset: number;
  fade: number;
  styleMark: 'dots'|'solid';
  size: number;
  density: number;
  fill: number;
  glow: number;
  grid: number;
  font: 'geist'|'system'|'serif'|'inherit';
  googleFont: string;
  headingSize: number;
  bodySize: number;
  titleSize: number;
  weight: number;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  animate: boolean;
  enter: boolean;
  duration: number;
  stagger: number;
  scroll: boolean;
  travel: number;
  depth: number;
  reverse: boolean;
  smoothing: number;
  scrollCurve: 'linear'|'center'|'edges';
  scrollRange: number;
  phoneTravel: number;
  independent: boolean;
  bottomTravel: number;
  bottomSmoothing: number;
  bottomDirection: 'opposite'|'same';
  bottomOffset: number;
  drag: boolean;
  glide: number;
  dragSpeed: number;
  revealTime: number;
  hover: boolean;
  intent: number;
  lift: number;
  returnDelay: number;
  transition: number;
  morph: 'flow'|'scan'|'scatter';
  dotEase: 'smooth'|'soft'|'snap'|'linear';
  sweep: 'right'|'left'|'up'|'down'|'diagonal'|'radial'|'inward';
  bend: number;
  spread: number;
  scanSpread: number;
  reach: number;
  disperse: number;
  spark: number;
  pulse: number;
  cycle: boolean;
  interval: number;
};
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;

export type LogoMode='original'|'alpha'|'dark'|'light';
export type Integration={
  logoMode?:LogoMode;fit?:'contain'|'cover';
  title:string; mark?:string; image?:string; alt?:string; detail?:string; tag?:string;
  row?:'top'|'bottom'; href?:string;
  x?:number; y?:number; zoom?:number; phoneX?:number; phoneY?:number; phoneZoom?:number;
};
const clip=(s:unknown,n:number)=>typeof s==='string'?Array.from(s.trim()).slice(0,n).join(''):'';
export function url(input:unknown){
  if(typeof input!=='string'||input.length>1024||/[\s\\<>"\u0000-\u001f]/u.test(input))return '';
  if(/^\/(?!\/)|^\.\//.test(input))return input;
  if(!/^https:\/\//i.test(input))return '';
  try{
    const u=new URL(input);
    return u.username||u.password?'':u.href;
  }catch{return '';}
}
function source(input:unknown){
  if(typeof input!=='string'||input.length>145000)return '';
  if(/^data:image\/(webp|jpeg|png|avif|gif);base64,[a-zA-Z0-9+/]+={0,2}$/.test(input))return input;
  if(/^(?:[\w-]+\/)*[\w-]+\.(webp|jpe?g|png|avif|gif|svg)$/i.test(input))return input;
  return url(input);
}
export function item(raw:string){
  let r:Record<string,unknown>;
  try{r=JSON.parse(raw);}catch{return null;}
  if(!r||typeof r!=='object'||typeof r.title!=='string')return null;
  function frame(prefix:string,base={x:50,y:50,zoom:100}){
    const value=(axis:string,fallback:number,min=0,max=100)=>{
      const k=prefix?prefix+axis:axis.toLowerCase(),input=r[k];
      const v=typeof input==='number'||(typeof input==='string'&&input!=='')?Number(input):NaN;
      return Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
    };
    return {x:value('X',base.x),y:value('Y',base.y),zoom:value('Zoom',base.zoom,100,200)};
  }
  const crop=frame('');

  const logoMode:LogoMode=r.logoMode==='alpha'||r.logoMode==='dark'||r.logoMode==='light'?r.logoMode:'original';
  const fit:NonNullable<Integration['fit']>=r.fit==='contain'?'contain':'cover';
  return {logoMode,fit,title:clip(r.title,38)||'Untitled',mark:clip(r.mark,22).toLowerCase(),detail:clip(r.detail,130),
    tag:clip(r.tag,28),href:url(r.href),row:r.row==='bottom'?'bottom':'top',src:source(r.image),
    alt:clip(r.alt,140),crop,phone:frame('phone',crop)};
}
export function resolveSettings(input:unknown={},base=defaults):Settings{
  const next={...base};
  if(!input||typeof input!=='object')return next;
  const data=input as Record<string,unknown>;
  for(const f of manifest.settings){
    const k=f.key;
    if(!Object.hasOwn(data,k))continue;
    const v=data[k];
    if(f.kind==='number'&&typeof v==='number'&&Number.isFinite(v)){
      const step=f.step??1;
      Object.assign(next,{[k]:Math.min(f.max!,Math.max(f.min!,Math.round(v/step)*step))});
    }else if(f.kind==='boolean'&&typeof v==='boolean')Object.assign(next,{[k]:v});
    else if(k==='slides'&&Array.isArray(v)&&v.length>=f.minItems!&&v.length<=f.maxItems!&&
      v.every(row=>typeof row==='string'&&row.length<=f.maxItemLength!&&item(row)))next.slides=v.slice();
    else if(typeof v==='string'){
      if(f.kind==='select'&&f.options?.some(option=>option.value===v))Object.assign(next,{[k]:v});
      if(f.kind==='color'&&/^#[\da-f]{6}$/i.test(v)){
        Object.assign(next,{[k]:v});
        if(typeof data.followTheme!=='boolean')next.followTheme=false;
      }
      if(f.kind==='text'){
        const t=clip(v,f.maxLength!);
        if(k==='googleFont')next.googleFont=/^[\p{L}\p{N} .-]+$/u.test(t)?t:'';
        else Object.assign(next,{[k]:t||f.default});
      }
    }
  }
  return next;
}
