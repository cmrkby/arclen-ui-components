import manifest from '../../component.json';
export interface Settings{
  hoverMode:'wake'|'push'|'pull'|'rings'|'off';dotShape:'round'|'square'|'diamond';
  variation:number;pulseInk:string;pulseTint:number;trailInterval:number;tapEnabled:boolean;
  band:number;duration:number;echoes:number;touchEchoes:number;echoDelay:number;spring:number;damping:number;
  rowPitch:number;stagger:number;mobileOverride:boolean;mobileSpacing:number;mobileSize:number;
  noiseContrast:number;fineDetail:number;fadeX:number;fadeY:number;fadeWidth:number;fadeHeight:number;
  trailPower:number;rippleDecay:number;buttonRadius:number;buttonInset:number;buttonCorner:'br'|'bl'|'tr'|'tl';buttonBg:string;buttonInk:string;
  background:string;ink:string;spacing:number;dotSize:number;opacity:number;seed:number;
  terrain:number;edgeFade:number;drift:number;pointerRadius:number;pointerStrength:number;
  waveSpeed:number;waveStrength:number;interactive:boolean;badge:boolean;badgeLabel:string;
}
export const defaults=Object.fromEntries(manifest.settings.map(s=>[s.key,s.default])) as unknown as Settings;
export function resolveSettings(input:unknown={}):Settings{
  const source=(input&&typeof input==='object'?input:{}) as Record<string,unknown>,result:Record<string,unknown>={};
  for(const spec of manifest.settings){
    const v=source[spec.key];let normalized=spec.default;
    if(spec.kind==='select'&&typeof v==='string'&&spec.options?.some(option=>option.value===v))normalized=v;
    if(spec.kind==='number'&&typeof v==='number'&&Number.isFinite(v))normalized=Math.max(spec.min!,Math.min(spec.max!,Math.round(v)));
    if(spec.kind==='boolean'&&typeof v==='boolean')normalized=v;
    if(spec.kind==='color'&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v))normalized=v;
    if(spec.kind==='text'&&typeof v==='string'&&v.trim())normalized=v.trim().slice(0,spec.maxLength);
    result[spec.key]=normalized;
  }
  return result as unknown as Settings;
}
