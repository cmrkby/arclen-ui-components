import manifest from '../../component.json';
export interface Settings {
  items:string[];openingItem:number;ground:string;belly:string;frame:string;highlight:string;bezel:string;
  shellFinish:string;shellImage:string;deviceSize:number;bezelWidth:number;glare:boolean;island:boolean;homeBar:boolean;cardWidth:number;cardHeight:number;
  radius:number;span:number;overlap:number;depth:number;shade:number;edgeFade:boolean;grid:boolean;halo:number;
  autoplay:boolean;interval:number;pauseOnHover:boolean;sideVideos:boolean;entrance:boolean;entranceTime:number;
  stagger:number;stiffness:number;lean:number;wipe:string;wheel:string;showControls:boolean;
}
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as unknown as Settings;
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const bounded=(v:unknown,fallback:number,min:number,max:number)=>{
  const n=typeof v==='string'&&v.trim()?Number(v):v;
  return typeof n==='number'&&Number.isFinite(n)?clamp(n,min,max):fallback;
};
function safeMedia(v:unknown,video:boolean){
  if(typeof v!=='string'||!v||v.length>3145728||/[\s"'<>\\]/.test(v))return '';
  if((video?/^data:video\/(?:mp4|webm);base64,[a-z\d+/]+=*$/i:/^data:image\/(?:png|webp|jpeg|avif|gif);base64,[a-z\d+/]+=*$/i).test(v))return v;
  if(/^https:\/\//i.test(v)){
    try{const url=new URL(v);return url.hostname&&!url.username&&!url.password?v:'';}catch{return '';}
  }
  const extension=video?/\.(mp4|webm)$/i:/\.(webp|jpeg|jpg|png|avif|gif)$/i;
  return /^(?:\.{0,2}\/)?[\w%-]+(?:\/[\w.%-]+)*$/.test(v)&&extension.test(v)?v:'';
}
export function decodeSlide(raw:string){
  try{
    const row=JSON.parse(raw);
    if(!row||typeof row!=='object'||Array.isArray(row))return null;
    const id=/^slide-[1-8]$/.test(row.artwork)?String(row.artwork):'slide-1';
    const title=typeof row.title==='string'?row.title.trim().slice(0,160):'';
    const alt=typeof row.alt==='string'?row.alt.trim().slice(0,300):title;
    const video=row.type==='video',src=safeMedia(row.src,video);
    const zoom=bounded(row.zoom,100,100,250),x=bounded(row.frameX,50,0,100),y=bounded(row.frameY,50,0,100);
    return {id,src,video,title,alt,zoom,x,y,mz:bounded(row.mobileZoom,zoom,100,250),mx:bounded(row.mobileX,x,0,100),my:bounded(row.mobileY,y,0,100)};
  }catch{return null;}
}
export function resolveSettings(input:unknown={}):Settings{
  const data=input&&typeof input==='object'?input as Record<string,unknown>:{};
  const result=Object.fromEntries(manifest.settings.map(f=>{
    const v=data[f.key];let value=f.default;
    if(f.kind==='image')value=safeMedia(v,false);
    if(f.kind==='number')value=bounded(v,Number(value),f.min!,f.max!);
    if(f.kind==='color'&&typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))value=v;
    if(f.kind==='boolean'&&typeof v==='boolean')value=v;
    if(f.kind==='select'&&f.options?.some(o=>o.value===v))value=String(v);
    if(f.kind==='string-list'&&Array.isArray(v)){
      const rows=v.slice(0,f.maxItems).filter((row):row is string=>typeof row==='string'&&row.length<=f.maxItemLength!&&!!decodeSlide(row));
      value=rows.length?rows:[...defaults.items];
    }
    return [f.key,value];
  })) as unknown as Settings;
  result.openingItem=clamp(Math.round(result.openingItem),1,result.items.length);
  return result;
}
