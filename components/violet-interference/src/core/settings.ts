import manifest from '../../component.json';

export interface Settings {
  ground: string;
  haze: string;
  line: string;
  peak: string;
  focus: number;
  intensity: number;
  bloom: number;
  diffusion: number;
  flare: number;
  vignette: number;
  frequency: number;
  density: number;
  turbulence: number;
  stretch: number;
  rotation: number;
  offsetX: number;
  offsetY: number;
  phoneCrop: boolean;
  phoneZoom: number;
  phoneX: number;
  phoneY: number;
  playing: boolean;
  speed: number;
  direction: number;
  evolution: number;
  reverse: boolean;
  phase: number;
  interactive: boolean;
  strength: number;
  radius: number;
  smoothing: number;
  returnSpeed: number;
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
};
export function resolveSettings(input: unknown = {}): Settings {
  const values = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const entries = (manifest.settings as Rule[]).map((rule) => {
    const value = values[rule.key];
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
    if (rule.kind === 'boolean' && typeof value === 'boolean') return [rule.key, value];
    return [rule.key, rule.default];
  });
  return Object.fromEntries(entries) as unknown as Settings;
}
