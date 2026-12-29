import manifest from '../../component.json';

export type Settings={
 titles:string[];descriptions:string[];initialOpen:number;theme:'dark'|'light';maxWidth:number;motionScale:number;
 heading:string;multiple:boolean;numbered:boolean;indicator:'minus'|'cross'|'chevron';edges:boolean;
 inset:number;pad:number;row:number;gap:number;measure:number;symbol:number;
 font:'geist'|'system'|'mono'|'serif'|'inherit';size:number;question:number;phoneSize:number;
 weight:number;tracking:number;body:number;leading:number;
 followTheme:boolean;transparent:boolean;ground:string;ink:string;accent:string;muted:number;inactive:number;border:number;
 animate:boolean;ease:'smooth'|'swift'|'soft';duration:number;close:number;turn:number;lift:number;hover:number;
};
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;
const validList=(list:unknown,limit:number):list is string[]=>Array.isArray(list)&&list.length>0&&list.length<=12&&
 Array.from(list).every(item=>typeof item==='string'&&item.length<=limit&&item.trim());

export function resolveSettings(input:unknown={}):Settings{
 const props=input&&typeof input==='object'&&!Array.isArray(input)?input as Record<string,unknown>:{};
 const s={...defaults};
 const titles=props.titles??defaults.titles,answers=props.descriptions??defaults.descriptions;
 const paired=validList(titles,80)&&validList(answers,500)&&titles.length===answers.length;
 s.titles=paired?[...titles]:[...defaults.titles];
 s.descriptions=paired?[...answers]:[...defaults.descriptions];
 for(const f of manifest.settings){
  if(!Object.hasOwn(props,f.key))continue;
  const v=props[f.key];
  let value:unknown;
  if(f.kind==='number'&&typeof v==='number'&&Number.isFinite(v)){
   const min=f.min!,step=f.step!;
   value=Math.min(f.max!,Math.max(min,Number((min+Math.round((v-min)/step)*step).toFixed(4))));
   if(f.key==='initialOpen')value=Number.isInteger(v)&&v>=-1&&v<s.titles.length?v:-1;
   if(f.key==='maxWidth'&&v>0)value=Math.max(240,Number(value));
  }
  if(f.kind==='boolean'&&typeof v==='boolean')value=v;
  if(typeof v==='string'){
   if(f.kind==='text')value=Array.from(v.trim()).slice(0,f.maxLength!).join('');
   if(f.kind==='color'&&/^#[a-f\d]{6}$/i.test(v))value=v;
   if(f.kind==='select'&&f.options?.some(o=>(typeof o==='string'?o:o.value)===v))value=v;
  }
  if(value!==undefined)Object.assign(s,{[f.key]:value});
 }
 // Only apply the legacy theme switch to a dark install. A configured light
 // install already has its selected swatches in the manifest.
 if(s.theme==='light'&&defaults.theme!=='light'){
  const light={ground:'#faf9f7',ink:'#202020',accent:'#202020'};
  for(const key of ['ground','ink','accent'] as const){
   if(!Object.hasOwn(props,key)||(s.followTheme&&s[key]===defaults[key]))s[key]=light[key];
  }
 }
 return s;
}
