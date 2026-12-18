import manifest from '../../component.json';

export interface Settings {
  example: 'button' | 'card' | 'field';
  label: string;
  savedLabel: string;
  title: string;
  subtitle: string;
  placeholder: string;
  font: 'geist' | 'system' | 'mono' | 'inherit';
  googleFont: string;
  mode: 'travel' | 'line' | 'inner' | 'outer';
  radius: number;
  length: number;
  width: number;
  underlineWidth: number;
  falloff: number;
  strength: number;
  reflection: boolean;
  followTheme: boolean;
  ground: string;
  surface: string;
  ink: string;
  tip: string;
  middle: string;
  tail: string;
  echo: string;
  trigger: 'always' | 'hover' | 'focus' | 'press';
  speed: number;
  reverse: boolean;
  track: boolean;
  playing: boolean;
}

export const strokeWidth = (s: Settings) => (s.mode === 'line' ? s.underlineWidth : s.width);

export const defaults = Object.fromEntries(
  manifest.settings.map((r) => [r.key, r.default]),
) as unknown as Settings;

export function resolveSettings(input: unknown = {}, base = defaults): Settings {
  const patch = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const next = { ...base };
  for (const rule of manifest.settings) {
    const key = rule.key as keyof Settings;
    if (!Object.hasOwn(patch, key)) continue;
    const v = patch[key];
    let value: string | number | boolean;
    if (rule.kind === 'select' && typeof v === 'string' && rule.options?.some((o) => o.value === v))
      value = v;
    else if (rule.kind === 'boolean' && typeof v === 'boolean') value = v;
    else if (rule.kind === 'number' && typeof v === 'number' && Number.isFinite(v)) {
      const min = rule.min!,
        step = rule.step!;
      value = Math.min(rule.max!, Math.max(min, min + Math.round((v - min) / step) * step));
    } else if (rule.kind === 'color' && typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) {
      value = v;
      if (['ground', 'surface', 'ink'].includes(key) && typeof patch.followTheme !== 'boolean')
        next.followTheme = false;
    } else if (rule.kind === 'text' && typeof v === 'string') {
      if (key === 'googleFont') value = /^[\p{L}\p{N} .-]{1,90}$/u.test(v.trim()) ? v.trim() : '';
      else value = Array.from(v.trim()).slice(0, rule.maxLength).join('') || defaults[key];
    } else continue;
    Object.assign(next, { [key]: value });
  }
  return next;
}
