import manifest from '../../component.json';

export type Settings={
 ground:string;page:string;ink:string;accent:string;glint:string;followTheme:boolean;
 spacing:number;size:number;offset:number;base:number;exposure:number;spread:number;
 profile:'drape'|'swell'|'ribbon'|'arc';
 height:number;curve:number;margin:number;fade:number;quiet:number;
 shadeX:number;shadeY:number;shadeWidth:number;shadeHeight:number;
 portrait:boolean;portraitShade:number;portraitX:number;portraitY:number;portraitWidth:number;portraitHeight:number;
 phase:number;speed:number;flow:number;sway:number;interactive:boolean;
 radius:number;strength:number;response:number;trail:number;
 growth:number;tilt:number;sharpness:number;layers:number;
 bloom:number;upper:boolean;bandWidth:number;bandHeight:number;
 reverse:boolean;rollRate:number;sheen:number;sheenRate:number;sheenWidth:number;
 touch:boolean;coreWidth:number;halo:number;boost:number;rise:number;release:number;
};
export const defaults=Object.fromEntries(manifest.settings.map(s=>[s.key,s.default])) as Settings;
export function resolveSettings(input:unknown={},previous:Settings=defaults):Settings{
 const result:Record<string,unknown>={...previous};
 if(!input||typeof input!=='object')return {...previous};
 for(const rule of manifest.settings){
  if(!Object.hasOwn(input,rule.key))continue;
  const v=(input as Record<string,unknown>)[rule.key];
  if(rule.kind==='select'&&rule.options?.some(o=>o.value===v))result[rule.key]=v;
  if(rule.kind==='boolean'&&typeof v==='boolean')result[rule.key]=v;
  if(rule.kind==='color'&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)){
   result[rule.key]=v;
   if(!Object.hasOwn(input,'followTheme'))result.followTheme=false;
  }
  if(rule.kind==='number'&&typeof v==='number'&&Number.isFinite(v)){
   result[rule.key]=Math.min(rule.max!,Math.max(rule.min!,Math.round(v)));
  }
 }
 return result as Settings;
}
