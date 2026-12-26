import manifest from '../../component.json';

export type Settings = {
  slides: string[];
  heading: string;
  intro: string;
  outtakes: string;
  portraits: string;
  width: number;
  columns: number;
  gap: number;
  radius: number;
  ratio: 'classic' | 'tall' | 'square' | 'film';
  showCount: boolean;
  switcher: boolean;
  profiles: boolean;
  shade: number;
  inset: number;
  font: 'geist' | 'system' | 'serif' | 'inherit';
  googleFont: string;
  headingSize: number;
  nameSize: number;
  roleSize: number;
  weight: number;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  animate: boolean;
  enter: boolean;
  hover: boolean;
  playClips: boolean;
  clipSpeed: number;
  start: 'portrait' | 'outtake';
  reveal: 'down' | 'up' | 'fade';
  ease: 'film' | 'snappy' | 'linear';
  duration: number;
  stagger: number;
  settle: number;
  exit: number;
  panel: number;
  lift: number;
};

export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;
export const portraits=['rae','luca','mei'];
export type Member = {
  name:string; role?:string; bio?:string; image?:string; alternate?:string; alt?:string; secondAlt?:string;
  site?:string; linkedin?:string; video?:string;
  clipSpeed?:number; trimStart?:number; trimEnd?:number;
  x?:number; y?:number; zoom?:number; phoneX?:number; phoneY?:number; phoneZoom?:number;
  secondX?:number; secondY?:number; secondZoom?:number;
  mobileX?:number; mobileY?:number; mobileZoom?:number;
};
const clip=(s:unknown,n:number)=>typeof s==='string'?Array.from(s.trim()).slice(0,n).join(''):'';
function url(input:unknown){
  if(typeof input!=='string'||input.length>1024||/[\s\\<>"\u0000-\u001f]/u.test(input))return '';
  if(/^\/(?!\/)|^\.\//.test(input))return input;
  if(!/^https:\/\//i.test(input))return '';
  try{
    const u=new URL(input);
    return u.username||u.password?'':u.href;
  }catch{return '';}
}
function source(input:unknown){
  if(typeof input!=='string'||input.length>120000)return '';
  if(portraits.some(id=>input===id||input===id+'-outtake'))return input;
  if(/^data:image\/(webp|jpeg|png|avif|gif);base64,[a-zA-Z0-9+/]+={0,2}$/.test(input))return input;
  if(/^(?:[\w-]+\/)*[\w-]+\.(webp|jpe?g|png|avif|gif)$/i.test(input))return input;
  return url(input);
}
export const videoLimit=5*1024*1024;
function videoSource(value:string){
  if(value.length<=4*Math.ceil(videoLimit/3)+32&&/^data:video\/(?:mp4|webm);base64,[a-zA-Z0-9+/]+={0,2}$/.test(value))return value;
  if(value.length<=1024&&/^(?:[\w-]+\/)*[\w-]+\.(?:mp4|webm)$/i.test(value))return value;
  return url(value);
}
// Times are source seconds. An omitted end follows the full duration.
export function clipWindow(duration:number,start=0,end=0){
  const length=Number.isFinite(duration)?Math.max(0,duration):0;
  const from=Math.min(Math.max(0,start),Math.max(0,length-.05));
  return {from,to:end>from?Math.min(length,Math.max(from+.05,end)):length};
}
export function person(raw:string){
  let r:Record<string,unknown>;
  try{r=JSON.parse(raw);}catch{return null;}
  if(!r||typeof r!=='object'||typeof r.name!=='string')return null;
  function frame(prefix:string,base={x:50,y:50,zoom:100}){
    const value=(axis:string,fallback:number,min=0,max=100)=>{
      const k=prefix?prefix+axis:axis.toLowerCase(),input=r[k];
      const v=typeof input==='number'||(typeof input==='string'&&input!=='')?Number(input):NaN;
      return Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
    };
    return {x:value('X',base.x),y:value('Y',base.y),zoom:value('Zoom',base.zoom,100,200)};
  }
  const primary=frame(''),alternate=frame('second');
  const matched=portraits.find(id=>r.image===id&&r.alternate===id+'-outtake');
  const video=typeof r.video==='string'?r.video.trim():'';
  const number=(key:string)=>{
    const v=r[key];
    const n=typeof v==='number'||typeof v==='string'?Number(v):0;
    return Number.isFinite(n)&&n>0?n:0;
  };
  const speed=number('clipSpeed'),trimStart=number('trimStart'),trimEnd=number('trimEnd');
  return {
    name:clip(r.name,50)||'Untitled',role:clip(r.role,70),bio:clip(r.bio,220),
    site:url(r.site),linkedin:url(r.linkedin),
    video:video?videoSource(video):matched??'',
    clipSpeed:speed?Math.min(200,Math.max(50,speed)):0,
    trimStart,trimEnd:trimEnd>trimStart?trimEnd:0,
    portrait:{src:source(r.image),alt:clip(r.alt,190),crop:primary,phone:frame('phone',primary)},
    outtake:{src:source(r.alternate),alt:clip(r.secondAlt,190),crop:alternate,phone:frame('mobile',alternate)},
  };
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
      v.every(row=>typeof row==='string'&&row.length<=f.maxItemLength!&&person(row)))next.slides=v.slice();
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
