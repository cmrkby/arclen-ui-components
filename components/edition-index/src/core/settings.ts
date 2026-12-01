import manifest from '../../component.json';
import one from '../../assets/edition-1.webp';
import two from '../../assets/edition-2.webp';
import three from '../../assets/edition-3.webp';
import four from '../../assets/edition-4.webp';
import five from '../../assets/edition-5.webp';
import six from '../../assets/edition-6.webp';

export interface Settings {
  milestones:string[]; openingItem:number; ground:string; ink:string; muted:string; rule:string; marker:string;
  cardWidth:number; cardHeight:number; stripWidth:number; gap:number; radius:number; rulerSpacing:number;
  copyPosition:'top'|'bottom'; rulerPosition:'above'|'below'; showYear:boolean; showTitle:boolean; brightness:number;
  textAlign:'left'|'center'|'right'; yearSize:number; titleSize:number; captionSize:number; copyInset:number;
  saturation:number; contrast:number; gradientCoverage:number; rulerGap:number; tickSubdivisions:number;
  entranceTravel:number; transitionSqueeze:number;
  showRuler:boolean; showCaption:boolean; scrim:number; veil:number; duration:number; entrance:number; stagger:number; parallax:number;
}
export const defaults = Object.fromEntries(manifest.settings.map(s=>[s.key,s.default])) as unknown as Settings;
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max));
const artworks:Record<string,string|{src:string}>={'edition-1':one,'edition-2':two,'edition-3':three,'edition-4':four,'edition-5':five,'edition-6':six};
const asText=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
const number=(v:unknown,fallback:number,min:number,max:number)=>{
  const parsed=typeof v==='string'&&v.trim()!==''?Number(v):v;
  return typeof parsed==='number'&&Number.isFinite(parsed)?clamp(parsed,min,max):fallback;
};

function safeImage(v:unknown) {
  if(typeof v!=='string'||v.length>180000||/[\s"'<>\\]/.test(v))return '';
  if(/^data:image\/(?:png|jpeg|webp|avif|gif);base64,[\w+/]+=*$/i.test(v))return v;
  if(/^https:\/\//i.test(v)){
    try{const u=new URL(v);return !u.username&&!u.password&&u.hostname?v:'';}catch{return '';}
  }
  return /^(?:\.\/|\.\.\/|\/(?!\/))[\w./%-]+\.(?:webp|png|jpe?g|avif|gif)$/i.test(v)?v:'';
}
export function readItem(raw:string,index:number){
  let row:Record<string,unknown>={};
  try{const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))row=parsed;}catch{/* Imported text can be repaired in the editor. */}
  const named=asText(row.artwork,32);
  const asset=artworks[Object.hasOwn(artworks,named)?named:'edition-'+(index%6+1)];
  const zoom=number(row.zoom,100,100,250),x=number(row.frameX,50,0,100),y=number(row.frameY,50,0,100);
  return {
    year:asText(row.year,24)||String(index+1),title:asText(row.title,120)||'Untitled milestone',
    caption:asText(row.caption,360),alt:asText(row.alt,200),
    image:safeImage(row.image)||(typeof asset==='string'?asset:asset.src),
    zoom,x,y,mz:number(row.mobileZoom,zoom,100,250),mx:number(row.mobileX,x,0,100),my:number(row.mobileY,y,0,100),
  };
}
export function resolveSettings(input:unknown={}):Settings{
  const data=input&&typeof input==='object'?input as Record<string,unknown>:{};
  const result=Object.fromEntries(manifest.settings.map(s=>{
    const value=data[s.key];
    if(s.kind==='number')return [s.key,Math.round(number(value,Number(s.default),s.min!,s.max!))];
    if(s.kind==='boolean')return [s.key,typeof value==='boolean'?value:s.default];
    if(s.kind==='select')return [s.key,s.options?.some(option=>option.value===value)?value:s.default];
    if(s.kind==='color')return [s.key,typeof value==='string'&&/^#[\da-f]{6}$/i.test(value)?value:s.default];
    const rows=Array.isArray(value)?value.slice(0,s.maxItems).filter((v):v is string=>typeof v==='string'&&v.length<=s.maxItemLength!):[];
    return [s.key,rows.length?rows:[...defaults.milestones]];
  })) as unknown as Settings;
  result.openingItem=Math.min(result.milestones.length,result.openingItem);
  return result;
}
