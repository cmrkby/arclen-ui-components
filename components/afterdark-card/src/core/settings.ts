import manifest from '../../component.json';

export interface Settings {
  coal: string;
  flame: string;
  light: string;
  ink: string;
  shape: 'classic' | 'wide' | 'square' | 'portrait';
  maxWidth: number;
  fill: number;
  radius: number;
  showCaption: boolean;
  caption: string;
  textCase: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  balance: boolean;
  captionOpacity: number;
  shadow: number;
  align: 'left' | 'center' | 'right';
  captionWidth: number;
  typeface: 'geist-serif' | 'asul' | 'serif' | 'sans' | 'mono';
  googleFont: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  leading: number;
  tracking: number;
  wordSpacing: number;
  horizontal: 'right' | 'center' | 'left';
  vertical: 'bottom' | 'center' | 'top';
  insetX: number;
  insetY: number;
  phoneScale: number;
  blur: number;
  scale: number;
  shiftX: number;
  shiftY: number;
  opacity: number;
  contrast: number;
  brightness: number;
  saturation: number;
  grain: number;
  grainSize: number;
  animateGrain: boolean;
  grainRate: number;
  playing: boolean;
  period: number;
  start: number;
  reverse: boolean;
  path: 'wave' | 'orbit' | 'drift';
  travelX: number;
  travelY: number;
  ease: number;
  coalTravel: number;
  flameTravel: number;
  lightTravel: number;
}
export const defaults = Object.fromEntries(
  manifest.settings.map((s) => [s.key, s.default]),
) as unknown as Settings;
type Rule = {
  key: string;
  kind: string;
  default: unknown;
  min?: number;
  max?: number;
  step?: number;
  maxLength?: number;
  options?: { value: string }[];
};
export function resolveSettings(input: unknown = {}): Settings {
  const values = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const entries = (manifest.settings as Rule[]).map((rule) => {
    const value = values[rule.key];
    if (rule.key === 'googleFont') {
      // Configured installs store their chosen family in the manifest default.
      const family = typeof value === 'string' ? value.trim() : String(rule.default).trim();
      return [rule.key, /^[\p{L}\p{N} .-]{1,90}$/u.test(family) ? family : ''];
    }
    if (rule.kind === 'color' && typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value))
      return [rule.key, value];
    if (rule.kind === 'number' && typeof value === 'number' && Number.isFinite(value)) {
      const step = rule.step || 1,
        min = rule.min ?? 0;
      return [
        rule.key,
        Math.max(min, Math.min(rule.max ?? value, min + Math.round((value - min) / step) * step)),
      ];
    }
    if (rule.kind === 'text' && typeof value === 'string') return [rule.key, value.slice(0, rule.maxLength)];
    if (rule.kind === 'select' && rule.options?.some((o) => o.value === value)) return [rule.key, value];
    if (rule.kind === 'boolean' && typeof value === 'boolean') return [rule.key, value];
    return [rule.key, rule.default];
  });
  return Object.fromEntries(entries) as unknown as Settings;
}
export const escapeText = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
