import manifest from '../../component.json';

export type Settings={
 ground:string;color:string;core:string;ink:string;
 single:boolean;opacity:number;exposure:number;glow:number;
 grain:number;shade:number;followTheme:boolean;scale:number;
 x:number;y:number;angle:number;sweep:number;
 width:number;swirl:number;softness:number;detail:number;
 depth:number;lace:number;haze:number;heat:number;
 mirror:boolean;fill:'fixed'|'stretch';height:number;phoneHeight:number;
 surface:'solid'|'photo'|'transparent';image:string;alt:string;cropX:number;
 cropY:number;veil:number;mobile:boolean;phoneX:number;
 phoneY:number;phoneScale:number;phoneCrop:number;mode:'breath'|'hero'|'none';
 heading:string;intro:string;mark:boolean;markSize:number;
 align:'left'|'center'|'right';anchor:number;measure:number;spacing:number;
 action:string;href:string;second:string;secondHref:string;
 radius:number;minutes:'1'|'2'|'3'|'5'|'10';begin:string;inhale:string;
 exhale:string;end:string;inTime:number;outTime:number;
 swell:number;font:'geist'|'system'|'mono'|'serif'|'inherit';googleFont:string;size:number;
 phoneSize:number;weight:number;tracking:number;body:number;
 animate:boolean;direction:'forward'|'reverse'|'alternate';speed:number;phase:number;
 period:number;interactive:boolean;touch:boolean;reach:number;
 strength:number;response:number;release:number;fps:number;
 parallax:number;wake:number;trail:number;ignite:number;press:number;activeFps:number;
 resolution:number;dpr:number;adaptive:boolean;
};
export const defaults=Object.fromEntries(manifest.settings.map(f=>[f.key,f.default])) as Settings;
function link(value:string){
 if(!value||/[\\\s<>"`]|%(?:0a|0d)/i.test(value)||Array.from(value).some(c=>c.charCodeAt(0)<32))return '';
 if(/^(?:mailto:|tel:|#|\/(?!\/)|\.{1,2}\/)/i.test(value))return value;
 try{const url=new URL(value);return /^https?:$/.test(url.protocol)&&!url.username&&!url.password?value:''}
 catch{return ''}
}
export function resolveSettings(input:unknown={},base=defaults):Settings{
 const out={...base};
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
    value=(f.key==='href'||f.key==='secondHref')?link(t):f.key==='googleFont'&&!/^[\p{L}\p{N} .-]+$/u.test(t)?'':t;
   }
   if(f.kind==='color'&&/^#[a-f0-9]{6}$/i.test(v))value=v;
   if(f.kind==='select'&&f.options?.some(o=>o.value===v))value=v;
  }
  if(f.kind==='image'&&typeof v==='string'&&v.length<=f.maxLength!&&(!v||/^data:image\/(?:jpeg|png|webp|avif);base64,[A-Za-z0-9+/]+=*$/.test(v)))value=v;
  if(value!==undefined)Object.assign(out,{[f.key]:value});
 }

 return out;
}
