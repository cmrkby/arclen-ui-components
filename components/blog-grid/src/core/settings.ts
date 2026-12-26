import manifest from '../../component.json';

export type Settings = {
  slides: string[];
  label: string;
  heading: string;
  archive: string;
  archiveLabel: string;
  back: string;
  next: string;
  font: 'geist'|'system'|'serif'|'inherit';
  googleFont: string;
  headingSize: number;
  titleSize: number;
  weight: number;
  view: 'cards'|'list';
  switcher: boolean;
  width: number;
  gap: number;
  radius: number;
  inset: number;
  ratio: 'classic'|'wide'|'square'|'tall';
  padding: number;
  frame: boolean;
  rails: boolean;
  meta: boolean;
  eyebrow: boolean;
  eyebrowStyle: 'bell'|'horizon'|'pearl'|'original';
  eyebrowIdle: boolean;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  readerSide: 'left'|'right';
  hoverMode: 'inspect'|'follow'|'zoom'|'off';
  hoverArea: 'card'|'cover';
  panAxis: 'both'|'horizontal'|'vertical';
  sensitivity: number;
  release: number;
  layerLag: number;
  openEffect: 'shared'|'reveal'|'fade'|'instant';
  openEase: 'balanced'|'smooth'|'quick';
  returnStagger: number;
  textEffect: 'mask'|'rise'|'fade'|'instant';
  textDelay: number;
  textStagger: number;
  textLift: number;
  textPace: number;
  nextEffect: 'right'|'left'|'up'|'down'|'fade'|'instant';
  nextTime: number;
  nextZoom: number;
  nextEase: 'balanced'|'smooth'|'quick';
  animate: boolean;
  enter: boolean;
  duration: number;
  stagger: number;
  zoom: number;
  drift: number;
  depth: number;
  follow: number;
  closeTime: number;
  settle: number;
  light: boolean;
  reach: number;
  strength: number;
  openTime: number;
};
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;
// These values are read at interaction time. Edits shouldn't replace an open
// article, reload its media, or disturb the reader's keyboard focus.
export const liveMotion=new Set(manifest.settings.filter(f=>f.group==='Motion'&&
  !['light','reach','strength'].includes(f.key)).map(f=>f.key));
export type Post={
  title:string;image?:string;alt?:string;href?:string;category?:string;date?:string;body?:string;
  x?:number;y?:number;zoom?:number;phoneX?:number;phoneY?:number;phoneZoom?:number;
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
  if(['dawn','crane','lake'].includes(input))return input;
  if(/^data:image\/(webp|jpeg|png|avif|gif);base64,[a-zA-Z0-9+/]+={0,2}$/.test(input))return input;
  if(/^(?:[\w-]+\/)*[\w-]+\.(webp|jpe?g|png|avif|gif)$/i.test(input))return input;
  return url(input);
}
export function post(raw:string){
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
  return {title:clip(r.title,112)||'Untitled',category:clip(r.category,40),date:clip(r.date,38),
    body:clip(r.body,2400),href:url(r.href),src:source(r.image),alt:clip(r.alt,190),crop,phone:frame('phone',crop)};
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
      v.every(row=>typeof row==='string'&&row.length<=f.maxItemLength!&&post(row)))next.slides=v.slice();
    else if(typeof v==='string'){
      if(f.kind==='select'&&f.options?.some(option=>option.value===v))Object.assign(next,{[k]:v});
      if(f.kind==='color'&&/^#[\da-f]{6}$/i.test(v)){
        Object.assign(next,{[k]:v});
        if(typeof data.followTheme!=='boolean')next.followTheme=false;
      }
      if(f.kind==='text'){
        const t=clip(v,f.maxLength!);
        if(k==='archive')next.archive=url(t);
        else if(k==='googleFont')next.googleFont=/^[\p{L}\p{N} .-]+$/u.test(t)?t:'';
        else Object.assign(next,{[k]:t||f.default});
      }
    }
  }
  return next;
}
