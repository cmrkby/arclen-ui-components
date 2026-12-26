import manifest from '../../component.json';

export type Settings = {
  variant: 'wake' | 'inline';
  width: number;
  height: number;
  scale: boolean;
  icon: 'speaker' | 'sun' | 'none';
  bars: number;
  rest: number;
  weight: number;
  round: number;
  heat: number;
  inlineHeight: number;
  inlineThumb: number;
  radius: number;
  fill: number;
  thumb: number;
  ticks: boolean;
  font: 'geist' | 'system' | 'serif' | 'inherit';
  googleFont: string;
  size: number;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  transparent: boolean;
  label: string;
  unit: string;
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  snap: 'auto' | 'always' | 'never';
  stops: number;
  disabled: boolean;
  sensitivity: number;
  span: number;
  tail: number;
  decay: number;
  glide: number;
  scaleDetail: 'full' | 'middle' | 'ends';
  quiet: number;
  inset: number;
  rail: number;
  shade: boolean;
  wakeLength: number;
  wakeOpacity: number;
  wakeRound: number;
  wakeTone: 'auto' | 'ink' | 'accent';
  inlineLength: number;
  inlineOpacity: number;
  inlineRound: number;
  inlineTone: 'auto' | 'ink' | 'accent';
  typeWeight: number;
  valueSize: number;
  showLabel: boolean;
  showValue: boolean;
  format: 'number' | 'signed' | 'words';
  digits: 'auto' | 'one' | 'two';
  lowLabel: string;
  middleLabel: string;
  highLabel: string;
  rise: number;
  smoothing: number;
  lift: number;
  hoverReach: number;
  dragReach: number;
  expandTime: number;
  splitLead: number;
  splitGap: number;
  tickWidth: number;
  tickHeight: number;
  tickOpacity: number;
  midpoint: boolean;
};

export const defaults = Object.fromEntries(manifest.settings.map(s => [s.key, s.default])) as Settings;
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const cents = (v: number) => Math.round(v * 100);

export function resolveSettings(input: unknown = {}, base = defaults): Settings {
  const patch = input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : {};
  const next = { ...base };
  for (const field of manifest.settings) {
    const key = field.key;
    if (!Object.hasOwn(patch, key)) continue;
    const v = patch[key];
    if (field.kind === 'number' && typeof v === 'number' && Number.isFinite(v)) {
      const delta = cents(field.step!);
      const x = cents(clamp(v, field.min!, field.max!));
      Object.assign(next, { [key]: Math.round(x / delta) * delta / 100 });
    } else if (field.kind === 'boolean' && typeof v === 'boolean') {
      Object.assign(next, { [key]: v });
    } else if (typeof v === 'string') {
      if (field.kind === 'select' && field.options?.some(o => o.value === v)) {
        Object.assign(next, { [key]: v });
      } else if (field.kind === 'text') {
        let text = Array.from(v.trim().replace(/\s+/gu, ' ')).slice(0, field.maxLength).join('');
        if (key === 'googleFont' && !/^[\p{L}\p{N} .-]+$/u.test(text)) text = '';
        Object.assign(next, { [key]: key==='unit' ? text : text || field.default });
      } else if (field.kind === 'color' && /^#[0-9a-f]{6}$/i.test(v)) {
        Object.assign(next, { [key]: v });
        if (typeof patch.followTheme !== 'boolean') next.followTheme = false;
      }
    }
  }
  // Honor shared dimensions passed by existing Inline hosts.
  if (next.variant==='inline') {
    if (Number.isFinite(patch.height) && !Object.hasOwn(patch,'inlineHeight')) next.inlineHeight=next.height;
    if (Number.isFinite(patch.thumb) && !Object.hasOwn(patch,'inlineThumb')) next.inlineThumb=next.thumb;
  }
  if (next.min >= next.max) next.max = next.min + 1;
  next.value = quantize(next, next.value);
  return next;
}

// Keep arithmetic on an integer grid. The upper limit remains reachable
// even when the last interval is shorter than a full step.
export function quantize(s: Settings, raw: number) {
  const a = cents(s.min), b = cents(s.max), step = cents(s.step);
  const v = clamp(raw * 100, a, b);
  const grid = Math.min(b, a + Math.round((v - a) / step + 1e-9) * step);
  return (b - v <= Math.abs(grid - v) ? b : grid) / 100;
}

export function at(s: Settings, t: number) {
  return quantize(s, s.min + clamp(t) * (s.max - s.min));
}

export function position(s: Settings, v: number) {
  return clamp((v - s.min) / (s.max - s.min));
}

// Formatting never rounds the submitted number or hides a fractional step.
export function displayValue(s: Settings, value: number) {
  if (s.format==='words') {
    const t=position(s,value);
    return t<1/3 ? s.lowLabel : t>2/3 ? s.highLabel : s.middleLabel;
  }
  const sign=s.format==='signed' && value>0 ? '+' : '';
  const places=s.digits==='two' ? 2 : s.digits==='one' ? 1 : 0;
  return sign+(places && Number.isInteger(value*10) ? value.toFixed(places) : String(value));
}

export function valueText(s: Settings, value: number) {
  const label=displayValue(s,value);
  if (s.format==='words') return label+', '+value;
  return label+(!s.unit||s.unit==='%'?'':' ')+s.unit;
}

export function marks(s: Settings) {
  return Array.from(new Set(Array.from({ length: s.stops }, (_, i) => at(s, i / (s.stops - 1)))));
}

export function release(s: Settings, t: number) {
  if (s.snap === 'never' || (s.snap === 'auto' && s.variant === 'wake')) return at(s, t);
  return marks(s).reduce((a, b) => Math.abs(position(s, b) - t) <= Math.abs(position(s, a) - t) ? b : a);
}

export function keyValue(s: Settings, current: number, key: string) {
  if (key === 'Home') return s.min;
  if (key === 'End') return s.max;
  const steps: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };
  if (!Object.hasOwn(steps, key)) return null;
  const index = (cents(current) - cents(s.min)) / cents(s.step);
  const n = steps[key] + (steps[key] < 0 ? Math.ceil(index) : Math.floor(index));
  return quantize(s, s.min + n * s.step);
}
