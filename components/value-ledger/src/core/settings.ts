import manifest from '../../component.json';
type Slot = 1 | 2 | 3 | 4;
export type Settings = {
  heading: string;
  eyebrow: string;
  principles: number;
  milestones: number;
  columns: number;
  maxWidth: number;
  font: 'geist' | 'system' | 'serif';
  googleFont: string;
  typeScale: number;
  spacing: number;
  animate: boolean;
  duration: number;
  stagger: number;
  parallax: number;
  drawings: boolean;
  photo1: string;
  alt: string;
  focusX: number;
  focusY: number;
  phoneX: number;
  phoneY: number;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
} & Record<`${'title' | 'body' | 'value' | 'label' | 'suffix'}${Slot}`, string>;

export const slots: Slot[] = [1, 2, 3, 4];
export const defaults = Object.fromEntries(
  manifest.settings.map((s) => [s.key, s.default]),
) as Settings;
export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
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
      Object.assign(next, { [key]: clamp(Math.round(value / step) * step, field.min!, field.max!) });
    } else if (field.kind === 'boolean' && typeof value === 'boolean')
      Object.assign(next, { [key]: value });
    else if (typeof value === 'string') {
      if (field.kind === 'color' && /^#[0-9a-f]{6}$/i.test(value)) {
        Object.assign(next, { [key]: value });
        if (typeof patch.followTheme !== 'boolean') next.followTheme = false;
      } else if (key === 'font' && field.options?.some((o) => o.value === value))
        next.font = value as Settings['font'];
      else if (key === 'googleFont')
        next.googleFont = /^[\p{L}\p{N} .-]{1,68}$/u.test(value.trim()) ? value.trim() : '';
      else if (
        key === 'photo1' &&
        value.length <= field.maxLength! &&
        (!value ||
          /^(?:https:\/\/[^\s<>"']+|data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+|(?:\.{0,2}\/)?[\w-][\w./-]*)$/i.test(
            value,
          ))
      )
        next.photo1 = value;
      else if (field.kind === 'text') Object.assign(next, { [key]: value.slice(0, field.maxLength) });
    }
  }
  return next;
}

// Preserve the author's final formatting. Words and dates stay still.
export function count(value: string, progress: number) {
  if (progress >= 1 || !/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value)) return value;
  const num = Number(value.replaceAll(',', ''));
  const decimals = value.split('.')[1]?.length ?? 0;
  const text = (Math.abs(num) * (1 - (1 - clamp(progress)) ** 3)).toFixed(decimals);
  const [whole, tail] = text.split('.');
  return (
    (value.match(/^[+-]/)?.[0] ?? '') +
    (value.includes(',') ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : whole) +
    (tail ? '.' + tail : '')
  );
}
