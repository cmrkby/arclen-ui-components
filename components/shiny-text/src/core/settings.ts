import manifest from '../../component.json';

export type Settings = {
  text: string;
  variant: 'status' | 'display' | 'inline';
  font: 'geist' | 'system' | 'serif' | 'inherit';
  googleFont: string;
  size: number;
  displaySize: number;
  weight: number;
  tracking: number;
  leading: number;
  finish: 'satin' | 'glass' | 'soft';
  width: number;
  angle: number;
  intensity: number;
  tint: number;
  mark: 'iris' | 'ray' | 'none';
  markSize: number;
  gap: number;
  blades: number;
  tone: 'accent' | 'silver';
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  transparent: boolean;
  base: number;
  relief: number;
  focus: number;
  feather: number;
  edgeFade: number;
  mode: 'loop' | 'once' | 'hover' | 'still';
  direction: 'right' | 'left' | 'bounce';
  duration: number;
  rest: number;
  ease: number;
  curve: 'balanced' | 'early' | 'late' | 'glide' | 'linear';
  bias: number;
  runup: number;
  spread: number;
  swing: number;
  echo: number;
  offset: number;
  echoWidth: number;
  echoAngle: number;
  echoSwing: number;
  spin: 'clockwise' | 'counter' | 'follow';
  turn: number;
  spinCurve: 'launch' | 'coast' | 'even' | 'linear';
  impulse: number;
  startAngle: number;
  pulse: number;
  peak: number;
  opening: number;
  dwell: number;
  closing: number;
  sheen: number;
  glint: number;
  lightAngle: number;
  lightSwing: number;
  shade: number;
  pointer: 'follow' | 'pause' | 'ignore';
  response: number;
  resumeTime: number;
};

export const defaults=Object.fromEntries(manifest.settings.map(field=>[field.key,field.default])) as Settings;

export function resolveSettings(input:unknown={},base=defaults):Settings {
  const patch=input && typeof input==='object' ? input as Record<string,unknown> : {};
  const next={...base};
  for(const field of manifest.settings) {
    const k=field.key;
    if(!Object.hasOwn(patch,k)) continue;
    const v=patch[k];
    if(field.kind==='number' && typeof v==='number' && Number.isFinite(v)){
      const step=field.step!;
      Object.assign(next,{[k]:Math.min(field.max!,Math.max(field.min!,Math.round(v/step)*step))});
    } else if(field.kind==='boolean' && typeof v==='boolean') Object.assign(next,{[k]:v});
    else if(typeof v==='string') {
      if(field.kind==='select' && field.options?.some(o=>o.value===v)) Object.assign(next,{[k]:v});
      if(field.kind==='color' && /^#[\da-f]{6}$/i.test(v)){
        Object.assign(next,{[k]:v});
        if(typeof patch.followTheme!=='boolean')next.followTheme=false;
      }
      if(field.kind==='text'){
        const text=Array.from(v.trim().replace(/\s+/g,' ')).slice(0,field.maxLength).join('');
        if(k==='googleFont')next.googleFont=/^[\p{L}\p{N} .-]+$/u.test(text)?text:'';

        else Object.assign(next,{[k]:text||field.default});
      }
    }
  }
  return next;
}
