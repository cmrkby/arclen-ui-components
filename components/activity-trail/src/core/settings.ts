import type { OrbState } from './orb';
import manifest from '../../component.json';

export interface Settings {
  followTheme: boolean;
  ground: string;
  paper: string;
  ink: string;
  accent: string;
  tintDots: boolean;
  dotColor: string;
  width: number;
  inset: number;
  showCard: boolean;
  cardBackground: string;
  cardBorder: string;
  cardBorderWidth: number;
  cardShadow: number;
  radius: number;
  bubbleRadius: number;
  gap: number;
  indicator: OrbState | 'rings' | 'sphere' | 'matrix' | 'none';
  indicatorSize: number;
  indicatorSpeed: number;
  wave: boolean;
  waveOpacity: number;
  softness: number;
  amplitude: number;
  timer: boolean;
  showLine: boolean;
  shimmer: boolean;
  shimmerStyle: 'linear' | 'soft';
  question: string;
  search: string;
  count: number;
  sources: boolean;
  step1: string;
  detail1: string;
  source1: string;
  excerpt1: string;
  answer1: string;
  step2: string;
  detail2: string;
  source2: string;
  excerpt2: string;
  answer2: string;
  step3: string;
  detail3: string;
  source3: string;
  excerpt3: string;
  answer3: string;
  typeface: 'geist-mono' | 'inter' | 'sans' | 'serif' | 'mono';
  googleFont: string;
  fontSize: number;
  tracking: number;
  leading: number;
  answerTypeface: 'geist-mono' | 'inter' | 'sans' | 'serif' | 'mono';
  answerGoogleFont: string;
  answerFontSize: number;
  answerTracking: number;
  answerLeading: number;
  phoneScale: number;
  paragraphGap: number;
  autoplay: boolean;
  controls: boolean;
  autoFold: boolean;
  showReplay: boolean;
  replayLabel: string;
  duration: number;
  rate: number;
  foldTime: number;
  stream: 'smooth' | 'type' | 'instant';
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
    if (rule.key === 'googleFont' || rule.key === 'answerGoogleFont') {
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
  const s = Object.fromEntries(entries) as unknown as Settings;
  if (
    typeof values.followTheme !== 'boolean' &&
    manifest.settings.some(
      (rule) =>
        rule.kind === 'color' &&
        rule.key !== 'dotColor' &&
        typeof values[rule.key] === 'string' &&
        /^#[0-9a-f]{6}$/i.test(String(values[rule.key])),
    )
  )
    s.followTheme = false;
  return s;
}
export const escapeText = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
