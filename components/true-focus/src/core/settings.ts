import manifest from '../../component.json';

export type Settings = {
  sentence: string;
  start: number;
  blur: number;
  opacity: number;
  tint: number;
  feather: number;
  frame: boolean;
  frameStyle: 'corners' | 'aperture' | 'gate' | 'register';
  frameOpacity: number;
  padding: number;
  extraHeight: number;
  frameOffset: number;
  corner: number;
  radius: number;
  stroke: number;
  glow: number;
  scale: boolean;
  markPosition: 'bottom' | 'top' | 'both';
  markWidth: number;
  divisions: number;
  markOpacity: number;
  font: 'geist' | 'system' | 'serif' | 'inherit';
  googleFont: string;
  size: number;
  weight: number;
  tracking: number;
  gap: number;
  align: 'center' | 'start' | 'end';
  lineHeight: number;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  transparent: boolean;
  mode: 'auto' | 'manual' | 'static';
  direction: 'forward' | 'reverse';
  ending: 'repeat' | 'bounce' | 'reveal' | 'last';
  cadence: 'even' | 'natural';
  hold: number;
  read: number;
  travel: number;
  easing: 'glide' | 'balanced' | 'quick';
  focusShift: number;
  lead: number;
  lift: number;
  wave: number;
  interactive: boolean;
  trigger: 'hover' | 'click';
  response: number;
};

export const defaults = Object.fromEntries(manifest.settings.map(s => [s.key, s.default])) as Settings;

export function resolveSettings(input: unknown = {}, base = defaults): Settings {
  const patch = input && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown> : {};
  const next = { ...base };
  for (const field of manifest.settings) {
    const key = field.key;
    if (!Object.hasOwn(patch, key)) continue;
    const value = patch[key];
    if (field.kind === 'number' && typeof value === 'number' && Number.isFinite(value)) {
      const step = field.step ?? 1;
      Object.assign(next, { [key]: Math.max(field.min!, Math.min(field.max!, Math.round(value / step) * step)) });
    } else if (field.kind === 'boolean' && typeof value === 'boolean') {
      Object.assign(next, { [key]: value });
    } else if (typeof value === 'string') {
      if (field.kind === 'color' && /^#[\da-f]{6}$/i.test(value)) {
        Object.assign(next, { [key]: value });
        if (typeof patch.followTheme !== 'boolean') next.followTheme = false;
      } else if (field.kind === 'select' && field.options?.some(o => o.value === value)) {
        Object.assign(next, { [key]: value });
      } else if (key === 'googleFont') {
        next.googleFont = /^[\p{L}\p{N} .-]{1,68}$/u.test(value.trim()) ? value.trim() : '';
      } else if (key === 'sentence') {
        next.sentence = Array.from(value).slice(0, field.maxLength).join('').trim().replace(/\s+/gu, ' ') || defaults.sentence;
      }
    }
  }
  return next;
}
