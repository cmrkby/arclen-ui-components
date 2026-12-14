import manifest from '../../component.json';

export interface Settings {
  ground: string;
  ink: string;
  signal: string;
  characterSet: 'classic' | 'binary' | 'symbols' | 'custom';
  characters: string;
  spacing: number;
  rowHeight: number;
  glyphSize: number;
  intensity: number;
  heading: string;
  hint: string;
  typeface: 'inter' | 'sans' | 'serif' | 'mono';
  googleFont: string;
  fontWeight: number;
  italic: boolean;
  fontSize: number;
  tracking: number;
  leading: number;
  hintTypeface: 'inter' | 'sans' | 'serif' | 'mono';
  hintGoogleFont: string;
  hintFontWeight: number;
  hintItalic: boolean;
  hintFontSize: number;
  hintTracking: number;
  hintLeading: number;
  align: 'left' | 'center' | 'right';
  gap: number;
  hintOpacity: number;
  phoneScale: number;
  playing: boolean;
  strength: number;
  spread: number;
  decay: number;
  radius: number;
  sensitivity: number;
  dragBoost: number;
  pressStrength: number;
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
    if (rule.key === 'googleFont' || rule.key === 'hintGoogleFont') {
      const family = (typeof value === 'string' ? value : String(rule.default)).trim();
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
