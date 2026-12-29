import manifest from '../../component.json';

export type Topic={id:string;label:string;icon:string;items:{id:string;q:string;a:string}[]};
export type Settings={
 eyebrow:string;heading:string;intro:string;search:boolean;highlight:boolean;placeholder:string;empty:string;
 support:boolean;help:string;note:string;contact:string;href:string;topics:string[];
 start:number;first:boolean;multiple:boolean;remember:boolean;icons:boolean;counts:boolean;art:boolean;rails:boolean;
 indicator:'plus'|'chevron'|'arrow';surface:'cards'|'lines';width:number;inset:number;pad:number;
 sidebar:number;gutter:number;space:number;gap:number;radius:number;row:number;
 font:'geist'|'system'|'mono'|'serif'|'inherit';googleFont:string;size:number;phoneSize:number;
 weight:number;tracking:number;question:number;body:number;followTheme:boolean;
 ground:string;tile:string;ink:string;accent:string;muted:number;border:number;
 wash:number;spot:boolean;reach:number;light:number;tint:number;animate:boolean;duration:number;switchTime:number;stagger:number;lift:number;
};
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;
export const unpack=(s:Settings)=>s.topics.map(raw=>JSON.parse(raw) as Topic);
const id=(s:unknown)=>typeof s==='string'&&/^[a-z0-9_-]{1,30}$/i.test(s);
const text=(s:unknown,max:number)=>typeof s==='string'&&s.length<=max;
function validTopics(values:unknown[],max:number){
 const groups=new Set<string>(),rows=new Set<string>();
 return Array.from(values).every(raw=>{
  if(typeof raw!=='string'||raw.length>max)return false;
  try{
   const t=JSON.parse(raw);
   if(!id(t.id)||groups.has(t.id)||!text(t.label,60)||!['compass','audio','team','wallet','book','lock','settings','chat'].includes(t.icon))return false;
   groups.add(t.id);
   return Array.isArray(t.items)&&t.items.length>0&&t.items.length<=10&&t.items.every((item:Topic['items'][number])=>{
    if(!id(item.id)||rows.has(item.id)||!text(item.q,180)||!text(item.a,1000))return false;
    rows.add(item.id);return true;
   });
  }catch{return false}
 });
}
function link(value:string){
 if(!value||/[\\\s<>"`]|%(?:0a|0d)/i.test(value)||Array.from(value).some(c=>c.charCodeAt(0)<32))return '';
 if(/^(?:mailto:|tel:|#|\/(?!\/)|\.{1,2}\/)/i.test(value))return value;
 try{const url=new URL(value);return /^https?:$/.test(url.protocol)&&!url.username&&!url.password?value:''}
 catch{return ''}
}
export function resolveSettings(input:unknown={},base=defaults):Settings{
 const out={...base,topics:[...base.topics]};
 if(!input||typeof input!=='object')return out;
 for(const f of manifest.settings){
  if(!Object.hasOwn(input,f.key))continue;
  const v=(input as Record<string,unknown>)[f.key];
  let value:unknown;
  if(f.kind==='boolean'&&typeof v==='boolean')value=v;
  if(f.kind==='number'&&typeof v==='number'&&Number.isFinite(v)){
   const min=f.min!,step=f.step!;
   value=Math.min(f.max!,Math.max(min,min+Math.round((v-min)/step)*step));
  }
  if(typeof v==='string'){
   if(f.kind==='text'){
    const t=Array.from(v.trim()).slice(0,f.maxLength!).join('');
    value=f.key==='href'?link(t):f.key==='googleFont'&&!/^[\p{L}\p{N} .-]+$/u.test(t)?'':t;
   }
   if(f.kind==='color'&&/^#[a-f0-9]{6}$/i.test(v))value=v;
   if(f.kind==='select'&&f.options?.some(o=>o.value===v))value=v;
  }
  if(f.kind==='string-list'&&Array.isArray(v)&&v.length>=f.minItems!&&v.length<=f.maxItems!&&validTopics(v,f.maxItemLength!))value=v.slice();
  if(value!==undefined)Object.assign(out,{[f.key]:value});
 }
 out.start=Math.min(out.start,out.topics.length);
 return out;
}
