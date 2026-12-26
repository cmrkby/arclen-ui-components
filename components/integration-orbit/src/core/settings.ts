import manifest from '../../component.json';

export type Settings={
  slides: string[];
  label: string;
  badge: string;
  heading: string;
  body: string;
  title1: string;
  note1: string;
  title2: string;
  note2: string;
  title3: string;
  note3: string;
  title4: string;
  note4: string;
  intro: boolean;
  eyebrow: boolean;
  steps: boolean;
  icons: boolean;
  illustrated: boolean;
  figureSize: number;
  figureMotion: boolean;
  ticks: boolean;
  rays: boolean;
  width: number;
  padding: number;
  span: number;
  size: number;
  iconSize: number;
  hub: number;
  hubLogo: string;
  hubMode: LogoMode;
  hubMark: number;
  separation: number;
  lines: number;
  dim: number;
  lift: number;
  glow: number;
  reach: number;
  pulse: number;
  font: 'geist'|'system'|'serif'|'inherit';
  googleFont: string;
  headingSize: number;
  weight: number;
  bodySize: number;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  animate: boolean;
  speed: number;
  innerSpeed: number;
  reverse: boolean;
  offset: number;
  innerOffset: number;
  align: number;
  arrival: 'smooth'|'glide'|'spring';
  innerTime: number;
  lead: 'together'|'outer'|'inner';
  lag: number;
  spread: number;
  tilt: number;
  brake: number;
  resumeTime: number;
  follow: number;
  transfer: 'blend'|'sweep';
  sweepTime: number;
  fadeTime: number;
  pool: number;
  lightAngle: number;
  period: number;
  direction: 'inward'|'outward'|'relay'|'reverse';
  pulseLength: number;
  phaseGap: number;
  hover: boolean;
  grace: number;
  drag: boolean;
  glide: number;
};
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;

export type LogoMode='original'|'alpha'|'dark'|'light';
export type Integration={
  logoMode?:LogoMode;fit?:'contain'|'cover';
  title:string; mark?:string; image?:string; alt?:string; detail?:string;
  stage?:number;row?:'top'|'bottom';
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
  const stage=typeof r.stage==='string'||typeof r.stage==='number'?Number(r.stage):0;
  return {stage:[1,2,3,4].includes(stage)?stage:0,logoMode,fit,title:clip(r.title,38)||'Untitled',mark:clip(r.mark,22).toLowerCase(),detail:clip(r.detail,130),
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
      if(k==='hubLogo'&&v.length<=f.maxLength!)next.hubLogo=source(v);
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
