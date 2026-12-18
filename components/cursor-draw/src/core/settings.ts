import manifest from '../../component.json';

export type Settings = {
  eyebrow: string;
  heading: string;
  secondLine: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  font: 'geist' | 'system' | 'serif';
  googleFont: string;
  size: number;
  weight: number;
  tracking: number;
  minHeight: number;
  padding: number;
  grid: number;
  stroke: number;
  handles: boolean;
  interactive: boolean;
  dimensions: boolean;
  cursor: boolean;
  animate: boolean;
  duration: number;
  expand: number;
  repeat: boolean;
};

export const defaults = Object.fromEntries(manifest.settings.map((s) => [s.key, s.default])) as Settings;

export function resolveSettings(input: unknown = {}, base = defaults): Settings {
  const patch =
    input && typeof input === 'object' && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const next = { ...base };
  for (const field of manifest.settings) {
    const key = field.key;
    if (!Object.hasOwn(patch, key)) continue;
    const value = patch[key];
    if (field.kind === 'number' && typeof value === 'number' && Number.isFinite(value)) {
      const step = field.step ?? 1;
      Object.assign(next, {
        [key]: Math.max(field.min!, Math.min(field.max!, Math.round(value / step) * step)),
      });
    } else if (field.kind === 'boolean' && typeof value === 'boolean') {
      Object.assign(next, { [key]: value });
    } else if (typeof value === 'string') {
      if (field.kind === 'color' && /^#[\da-f]{6}$/i.test(value)) {
        Object.assign(next, { [key]: value });
        if (typeof patch.followTheme !== 'boolean') next.followTheme = false;
      } else if (key === 'font' && field.options?.some((o) => o.value === value)) {
        next.font = value as Settings['font'];
      } else if (key === 'googleFont') {
        next.googleFont = /^[\p{L}\p{N} .-]{1,68}$/u.test(value.trim()) ? value.trim() : '';
      } else if (field.kind === 'text') {
        const text = Array.from(value).slice(0, field.maxLength).join('').trim();
        Object.assign(next, { [key]: key === 'heading' && !text ? defaults.heading : text });
      }
    }
  }
  return next;
}

export function link(value: string) {
  if (/[\s\\<>"'\u0000-\u001f]/u.test(value)) return '';
  if (/^(?:#[^#]|\/(?!\/)|\.{1,2}\/)/.test(value)) return value;
  if (!/^https:\/\//i.test(value)) return '';
  try {
    const url = new URL(value);
    return url.username || url.password ? '' : url.href;
  } catch {
    return '';
  }
}
