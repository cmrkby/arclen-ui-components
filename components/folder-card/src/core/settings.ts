import manifest from '../../component.json';
export type Settings = {
  folders: string[];
  ground: string;
  ember: string;
  paper: string;
  carbon: string;
  followTheme: boolean;
  font: 'geist' | 'system' | 'serif';
  googleFont: string;
  numberSize: number;
  width: number;
  gap: number;
  radius: number;
  sheen: number;
  rim: boolean;
  animate: boolean;
  autoPlay: boolean;
  openAll: boolean;
  duration: number;
  lift: number;
  tilt: number;
};
export const defaults = Object.fromEntries(manifest.settings.map((x) => [x.key, x.default])) as Settings;
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const text = (value: unknown, max: number) =>
  typeof value === 'string' ? Array.from(value.trim()).slice(0, max).join('') : '';
export function href(value: unknown) {
  const input = text(value, 512);
  if (/[\s\\<>"\u0000-\u001f]/u.test(input)) return '';
  if (/^(?:#[^#]|\/(?!\/)|\.{1,2}\/)/.test(input)) return input;
  if (!/^https:\/\//i.test(input)) return '';
  try {
    const url = new URL(input);
    return url.username || url.password ? '' : url.href;
  } catch {
    return '';
  }
}
function image(value: unknown) {
  if (typeof value !== 'string' || value.length > 120000) return '';
  if (/^data:image\/(?:webp|png|jpeg|avif);base64,[a-zA-Z0-9+/]+={0,2}$/.test(value)) return value;
  if (/^(?:\.\/)?(?:[\w-]+\/)*[\w-]+\.(webp|jpe?g|avif|png)$/i.test(value)) return value;
  return /^(https:\/\/|\/(?!\/))/i.test(value) ? href(value) : '';
}
export function readFolder(raw: string) {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const value = (key: string, def: number, min = 0, max = 100) => {
    const num = Number(data[key]);
    return Number.isFinite(num) ? clamp(num, min, max) : def;
  };
  const title = text(data.title, 52);
  if (!title) return null;
  return {
    title,
    description: text(data.description, 125),
    alt: text(data.alt, 140),
    link: href(data.link),
    tone: data.tone === 'carbon' ? 'carbon' : data.tone === 'paper' ? 'paper' : 'ember',
    art:
      data.art === 'none' || data.art === 'sprint' || data.art === 'alpine'
        ? data.art
        : data.art === 'ember'
          ? 'sprint'
          : 'identity',
    plate:
      data.plate === 'graphite'
        ? 'graphite'
        : data.plate === 'platinum'
          ? 'platinum'
          : data.plate === 'none'
            ? 'none'
            : data.plate === 'apricot'
              ? 'apricot'
              : 'none',
    object: image(data.object),
    background: image(data.background),
    scale: value('scale', 100, 50, 125),
    x: value('x', 50),
    y: value('y', 50),
    phoneScale: value('phoneScale', value('scale', 100, 50, 125), 50, 125),
    phoneX: value('phoneX', value('x', 50)),
    phoneY: value('phoneY', value('y', 50)),
  } as const;
}
export function resolveSettings(input: unknown = {}, base = defaults): Settings {
  const result = { ...base };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return result;
  const data = input as Record<string, unknown>;
  for (const field of manifest.settings) {
    const { key, kind } = field;
    if (!Object.hasOwn(data, key)) continue;
    const v = data[key];
    if (kind === 'number' && typeof v === 'number' && Number.isFinite(v)) {
      const step = field.step ?? 1;
      Object.assign(result, { [key]: clamp(Math.round(v / step) * step, field.min!, field.max!) });
    } else if (kind === 'color' && typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) {
      Object.assign(result, { [key]: v });
      if (typeof data.followTheme !== 'boolean') result.followTheme = false;
    } else if (kind === 'boolean' && typeof v === 'boolean') Object.assign(result, { [key]: v });
    else if (key === 'font' && (v === 'system' || v === 'geist' || v === 'serif')) result.font = v;
    else if (key === 'googleFont' && typeof v === 'string')
      result.googleFont = /^[\p{L}\p{N} .-]{1,68}$/u.test(v.trim()) ? v.trim() : '';
    else if (
      key === 'folders' &&
      Array.isArray(v) &&
      v.length >= field.minItems! &&
      v.length <= field.maxItems! &&
      v.every((row) => typeof row === 'string' && row.length <= field.maxItemLength! && readFolder(row))
    )
      result.folders = v.slice();
  }
  return result;
}
