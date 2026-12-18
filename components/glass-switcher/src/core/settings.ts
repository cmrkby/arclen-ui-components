import manifest from '../../component.json';

export interface Settings {
  display: 'icons' | 'text' | 'both';
  count: number;
  initial: 'auto' | '1' | '2' | '3' | '4' | '5';
  accessibleName: string;
  label1: string;
  label2: string;
  label3: string;
  label4: string;
  label5: string;
  font: 'geist' | 'system' | 'mono' | 'inherit';
  googleFont: string;
  disabled: boolean;
  material: 'liquid' | 'crystal' | 'frosted';
  optionWidth: number;
  height: number;
  inset: number;
  refraction: number;
  blur: number;
  tintStrength: number;
  shine: number;
  followTheme: boolean;
  tint: string;
  ink: string;
  accent: string;
  duration: number;
  stretch: number;
  drag: boolean;
  animate: boolean;
}
export const defaults = Object.fromEntries(
  manifest.settings.map((r) => [r.key, r.default]),
) as unknown as Settings;

export function resolveSettings(input: unknown = {}, base = defaults): Settings {
  const next = { ...base },
    patch = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  for (const r of manifest.settings) {
    if (!Object.hasOwn(patch, r.key)) continue;
    const v = patch[r.key];
    let value: string | number | boolean;
    if (r.kind === 'number' && typeof v === 'number' && Number.isFinite(v)) {
      const lo = r.min!,
        step = r.step!;
      value = Math.max(lo, Math.min(r.max!, lo + Math.round((v - lo) / step) * step));
    } else if (r.kind === 'boolean' && typeof v === 'boolean') value = v;
    else if (r.kind === 'select' && typeof v === 'string' && r.options?.some((o) => o.value === v))
      value = v;
    else if (r.kind === 'color' && typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v)) {
      value = v;
      if (typeof patch.followTheme !== 'boolean') next.followTheme = false;
    } else if (r.kind === 'text' && typeof v === 'string') {
      const str = v.trim();
      value =
        r.key === 'googleFont'
          ? /^[\p{L}\p{N} .-]{1,90}$/u.test(str)
            ? str
            : ''
          : Array.from(str).slice(0, r.maxLength).join('') || r.default;
    } else continue;
    Object.assign(next, { [r.key]: value });
  }
  if (Number(next.initial) > next.count) next.initial = '1';
  return next;
}
export const labels = (s: Settings) => [s.label1, s.label2, s.label3, s.label4, s.label5].slice(0, s.count);
export const values = ['light', 'dark', 'dusk', 'cloudy', 'starlight'];

// The controls keep their values when materials change. These multipliers
// describe the material itself, independent of the host and colour palette.
export const materials = {
  liquid: { blur: 1, tint: 1, bend: 1, shine: 1, stretch: 1 },
  crystal: { blur: 0.24, tint: 0.74, bend: 0.86, shine: 1.08, stretch: 0.4 },
  frosted: { blur: 1, tint: 1.36, bend: 0.24, shine: 0.6, stretch: 0.5 },
};
