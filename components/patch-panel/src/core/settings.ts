import manifest from "../../component.json";

export interface Settings {
  ground: string;
  badge: string;
  ink: string;
  track: string;
  signal: string;
  signalEnd: string;
  blendSignal: boolean;
  hubMark: 'arclen' | 'cube';
  ring: string;
  layout: 'branch' | 'columns';
  framing: 'crop' | 'fit';
  boardWidth: number;
  nodeSize: number;
  hubLogoScale: number;
  outerLogoScale: number;
  signalDirection: 'inward' | 'outward' | 'both';
  hubSize: number;
  showControls: boolean;
  branchLabel: string;
  columnLabel: string;
  hubImage: string;
  node1: string;
  node2: string;
  node3: string;
  node4: string;
  node5: string;
  node6: string;
  node7: string;
  node8: string;
  play: boolean;
  speed: number;
  stagger: number;
  dashLength: number;
  lineWidth: number;
  showRings: boolean;
  ringPeriod: number;
}

export const defaults = Object.freeze(Object.fromEntries(manifest.settings.map(s => [s.key, s.default]))) as Readonly<Settings>;
export function resolveSettings(input:unknown = {}):Settings {
  const record = input && typeof input === 'object' ? input as Record<string,unknown> : {};
  const entries = manifest.settings.map(s => {
    const value = record[s.key];
    let result = s.default;
    if (s.kind === 'number' && typeof value === 'number' && Number.isFinite(value)) result = Math.min(s.max!,Math.max(s.min!,value));
    if (s.kind === 'select' && s.options?.some(o => o.value === value)) result = String(value);
    if (s.kind === 'boolean' && typeof value === 'boolean') result = value;
    if (s.kind === 'color' && typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) result = value;
    if (s.kind === 'text' && typeof value === 'string') result = value.slice(0,s.maxLength);
    if (s.kind === 'image' && typeof value === 'string' && value.length <= s.maxLength! && /^(?:data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+|blob:https?:\/\/[^\s"'<>\\]+|https:\/\/[^\s"'<>\\]+|(?:\.?\.?\/)?[A-Za-z0-9_-][A-Za-z0-9_.\/-]*)$/.test(value)) result = value;
    return [s.key,result];
  });
  return Object.fromEntries(entries) as Settings;
}
