import manifest from '../../component.json';

export interface Settings {
  logos:string[]; startingLogo:number; pauseOnInteraction:boolean;
  ground:string; surface:string; ink:string; edge:string; glow:string; logoGlowBlend:number;
  scale:number; radius:number; hubScale:number; logoScale:number;
  orientation:'auto'|'horizontal'|'vertical'; breakpoint:number; showTrack:boolean;
  autoplay:boolean; direction:'forward'|'reverse'; interval:number; duration:number;
  phoneScale:number; centerX:number; centerY:number; trackOpacity:number;
  capsuleEdge:'raised'|'glass'; hubGap:number; capsulePadding:number; glassOpacity:number; rimOpacity:number; neighborOpacity:number;
  easing:'spring'|'smooth'|'linear'; turnDuration:number; haloWidth:number; haloBlur:number;
  sweep:number; glowStrength:number;
}

export const defaults = Object.freeze(Object.fromEntries(manifest.settings.map(field => [field.key,field.default]))) as Readonly<Settings>;

function safeImage(value:unknown):string {
  if (typeof value !== 'string' || value.length > 180000 || /[\s"'<>\\]/.test(value)) return '';
  if (/^data:image\/(png|jpeg|webp|avif|gif);base64,[a-z\d+/]+=*$/i.test(value)) return value;
  if (/^https:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      return url.hostname && !url.username && !url.password ? url.href : '';
    } catch {return '';}
  }
  return /^(?:\.{0,2}\/)?[\w-]+(?:\/[\w.-]+)*\.(?:png|jpe?g|webp|avif|gif|svg)$/i.test(value) ? value : '';
}

function bounded(input:unknown, fallback:number, low:number, high:number) {
  const value = typeof input === 'string' && input.trim() ? Number(input) : input;
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(low, Math.min(high,value)) : fallback;
}

export function decodeLogo(raw:string) {
  try {
    const row = JSON.parse(raw);
    if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
    const zoom = bounded(row.zoom,100,100,250);
    const frameX = bounded(row.frameX,50,0,100);
    const frameY = bounded(row.frameY,50,0,100);
    return {
      label:typeof row.label === 'string' && row.label.trim() ? row.label.trim().slice(0,80) : 'Custom logo',
      artwork:typeof row.artwork === 'string' && /^[a-z]{1,18}$/.test(row.artwork) ? row.artwork : 'flare',
      image:safeImage(row.image),
      accent:typeof row.accent === 'string' && /^#[a-f\d]{6}$/i.test(row.accent) ? row.accent : '#b8a3f7',
      zoom, frameX, frameY, mobileZoom:bounded(row.mobileZoom,zoom,100,250),
      mobileX:bounded(row.mobileX,frameX,0,100), mobileY:bounded(row.mobileY,frameY,0,100),
    };
  } catch {return null;}
}

export function resolveSettings(input:unknown={}):Settings {
  const record = (input && typeof input === 'object' ? input : {}) as Record<string,unknown>;
  const settings = Object.fromEntries(manifest.settings.map(field => {
    const raw = record[field.key];
    let value = field.default;
    if (field.kind === 'number') value = bounded(raw,Number(value),field.min!,field.max!);
    if (field.kind === 'boolean' && typeof raw === 'boolean') value = raw;
    if (field.kind === 'color' && typeof raw === 'string' && /^#[\da-f]{6}$/i.test(raw)) value = raw;
    if (field.kind === 'select' && field.options?.some(o=>o.value===raw)) value = String(raw);
    if (field.kind === 'string-list' && Array.isArray(raw)) {
      const rows = raw.slice(0,field.maxItems).filter((item):item is string =>
        typeof item === 'string' && item.length <= field.maxItemLength! && decodeLogo(item) !== null
      );
      value = rows.length ? rows : [...defaults.logos];
    }
    return [field.key,value];
  })) as unknown as Settings;
  settings.startingLogo=Math.min(Math.round(settings.startingLogo),settings.logos.length);
  return settings;
}
