import manifest from '../../component.json';

export type Settings = {
  slides: string[];
  label: string;
  badge: string;
  heading: string;
  second: string;
  body: string;
  eyebrow: 'badge'|'kicker';
  placement: 'below'|'above';
  copy: boolean;
  description: boolean;
  width: number;
  padding: number;
  spacing: number;
  size: number;
  gap: number;
  radius: number;
  iconSize: number;
  fade: number;
  depth: number;
  rim: number;
  glow: number;
  logoFinish: 'white'|'satin'|'ember';
  idleInk: number;
  focusGlow: number;
  beamWidth: number;
  glint: number;
  font: 'geist'|'system'|'serif'|'inherit';
  googleFont: string;
  headingSize: number;
  weight: number;
  bodySize: number;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  twoTone: boolean;
  secondAccent: string;
  animate: boolean;
  speed: number;
  bottomSpeed: number;
  reverse: boolean;
  direction: 'opposite'|'same';
  offset: number;
  lightPath: 'relay'|'sweep'|'center'|'manual';
  passEase: 'smooth'|'silk'|'linear';
  reach: number;
  curve: number;
  pull: number;
  holdTime: number;
  passTime: number;
  followTime: number;
  spill: number;
  pointerTravel: number;
  returnTime: number;
  grace: number;
  hover: boolean;
  braking: 'smooth'|'glide'|'quick'|'linear';
  hoverSpeed: number;
  otherSpeed: number;
  brake: number;
  resumeTime: number;
  lift: number;
  drag: boolean;
  glide: number;
  enter: boolean;
  duration: number;
  stagger: number;
};
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;

export type LogoMode='original'|'alpha'|'dark'|'light';
export type Integration={
  logoMode?:LogoMode;fit?:'contain'|'cover';
  title:string; mark?:string; image?:string; alt?:string; detail?:string;
  row?:'top'|'bottom';
  x?:number; y?:number; zoom?:number; phoneX?:number; phoneY?:number; phoneZoom?:number;
};
const clip=(s:unknown,n:number)=>typeof s==='string'?Array.from(s.trim()).slice(0,n).join(''):'';
function source(input:unknown){
  if(typeof input!=='string'||input.length>145000)return '';
  if(/^data:image\/(webp|jpeg|png|avif|gif);base64,[a-zA-Z0-9+/]+={0,2}$/.test(input))return input;
  if(/^(?:[\w-]+\/)*[\w-]+\.(webp|jpe?g|png|avif|gif|svg)$/i.test(input))return input;
  if(input.length>1024||/[\s\\<>"\u0000-\u001f]/u.test(input))return '';
  if(/^\/(?!\/)|^\.\//.test(input))return input;
  if(!/^https:\/\//i.test(input))return '';
  try{
    const u=new URL(input);
    return u.username||u.password?'':u.href;
  }catch{return '';}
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
    row:r.row==='bottom'?'bottom':'top',src:source(r.image),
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
