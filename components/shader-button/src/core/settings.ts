import manifest from '../../component.json';

export type Settings = {
  label: string;
  icon: 'arrow' | 'diagonal' | 'chevron' | 'plus' | 'download' | 'play' | 'none';
  position: 'left' | 'right';
  disabled: boolean;
  height: number; padding: number; radius: number; gap: number; iconSize: number; stroke: number;
  font: 'geist' | 'system' | 'serif' | 'mono' | 'inherit';
  googleFont: string; size: number; weight: number; tracking: number;
  followTheme: boolean; ground: string; base: string; ink: string; accent: string; flare: string;
  mesh: 'offset' | 'grid' | 'slant' | 'none';
  pitch: number; diameter: number; contrast: number;
  light: number; sculpted: boolean; flow: number; edge: number; bloom: number;
  direction: 'rise' | 'fall' | 'side' | 'bottom';
  animate: boolean; breath: boolean; period: number; depth: number;
  pointer: boolean; power: number; reach: number; response: number; refraction: number;
  travel: number; compression: number; rebound: number; nudge: number;
  wave: boolean; duration: number; pressure: number; echo: number;
};

export const defaults = Object.fromEntries(manifest.settings.map(s => [s.key,s.default])) as Settings;
export function resolveSettings(value: unknown = {}, previous = defaults): Settings {
  const result = {...previous};
  if (!value || typeof value !== 'object') return result;
  for (const field of manifest.settings) {
    const key = field.key as keyof Settings;
    if (!Object.hasOwn(value,key)) continue;
    const v = (value as Record<string,unknown>)[key];
    if (field.kind === 'number' && typeof v === 'number' && Number.isFinite(v)) {
      const min = field.min!, step = field.step!;
      const n = min + Math.round((v-min)/step)*step;
      Object.assign(result,{[key]: +Math.max(min,Math.min(field.max!,n)).toFixed(3)});
    } else if (field.kind === 'boolean' && typeof v === 'boolean') {
      Object.assign(result,{[key]:v});
    } else if (typeof v === 'string') {
      if (key === 'label') result.label = Array.from(v.trim()).slice(0,field.maxLength).join('') || defaults.label;
      if (key === 'googleFont') result.googleFont = /^[\p{L}\p{N} .-]{1,70}$/u.test(v) ? v.trim() : '';
      if ((field.kind === 'color' && /^#[0-9a-f]{6}$/i.test(v)) || field.options?.some(o=>o.value===v))
        Object.assign(result,{[key]:v});
    }
  }
  return result;
}
