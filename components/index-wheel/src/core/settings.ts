import manifest from '../../component.json';
import plate1 from '../../assets/plate-01.webp';
import plate2 from '../../assets/plate-02.webp';
import plate3 from '../../assets/plate-03.webp';
import plate4 from '../../assets/plate-04.webp';
import plate5 from '../../assets/plate-05.webp';
import plate6 from '../../assets/plate-06.webp';
import plate7 from '../../assets/plate-07.webp';
import plate8 from '../../assets/plate-08.webp';

import artWork from '../../assets/studio-work.webp';
import artStudio from '../../assets/studio-studio.webp';
import artProcess from '../../assets/studio-process.webp';
import artEditions from '../../assets/studio-editions.webp';
import artJournal from '../../assets/studio-journal.webp';
import artContact from '../../assets/studio-contact.webp';

import automotive from '../../assets/type-automotive.webp';
import landscape from '../../assets/type-landscape.webp';

import riso from '../../assets/genre-riso.webp';
import clay from '../../assets/genre-clay.webp';
import noir from '../../assets/genre-noir.webp';
import pixel from '../../assets/genre-pixel.webp';
import infra from '../../assets/genre-infra.webp';
import glass from '../../assets/genre-glass.webp';

export type Settings = {
  labelFont: 'instrument' | 'system' | 'serif' | 'mono';
  backdropOpacity: number;
  arrowOpacity: number;
  radiusScale: number;
  sideAngle: number;
  bottomAngle: number;
  rowTilt: number;
  neighborFade: number;
  neighborShrink: number;
  sideWidth: number;
  breakpoint: number;
  labelSize: number;
  compactLabelSize: number;
  labelWeight: number;
  labelCase: 'none' | 'uppercase' | 'lowercase';
  showNumbers: boolean;
  numberSize: number;
  imageSize: number;
  compactImageSize: number;
  imageRounding: number;
  imageBorder: number;
  imageBorderColor: string;
  showRuler: boolean;
  showMarker: boolean;
  tickShort: number;
  tickLong: number;
  rulerOpacity: number;
  markerWidth: number;
  markerLength: number;
  bottomMarkerLength: number;
  openingItem: number;
  entranceTime: number;
  entranceDelay: number;
  settleTime: number;
  revealTime: number;
  scrollGain: number;
  dragGain: number;
  momentum: number;
  iconStroke: number;
  arrowSize: number;
  openLabel: string;
  closeLabel: string;
  wordmark: string; notes: string[]; intro: string; items: string[];
  hamburgerSize: number; closeSize: number; circleSize: number; showCircle: boolean; outlineWidth: number; outlineOpacity: number;
  buttonFinish: 'outline' | 'raised';
  controlStyle: 'badge' | 'hamburger';
  placement: 'responsive' | 'left' | 'right' | 'bottom'; badgePlacement: 'auto' | 'left' | 'right' | 'bottom'; showArrow: boolean;
  accent: string; surface: string; ink: string; startOpen: boolean; animate: boolean;
};
export const defaults = Object.fromEntries(manifest.settings.map(spec => [spec.key, spec.default])) as Settings;
const imageUrl = (image: string | { src: string }) => typeof image === 'string' ? image : image.src;
const plates = [plate1, plate2, plate3, plate4, plate5, plate6, plate7, plate8].map(imageUrl);
const studioArt = new Map<string,string>([
  ['studio-work', imageUrl(artWork)],
  ['studio-studio', imageUrl(artStudio)],
  ['studio-process', imageUrl(artProcess)],
  ['studio-editions', imageUrl(artEditions)],
  ['studio-journal', imageUrl(artJournal)],
  ['studio-contact', imageUrl(artContact)],
]);
const studioImages = Array.from(studioArt.values());
const bundledArt = new Map(studioArt);
bundledArt.set('type-automotive', imageUrl(automotive));
bundledArt.set('type-landscape', imageUrl(landscape));
bundledArt.set('genre-riso', imageUrl(riso));
bundledArt.set('genre-clay', imageUrl(clay));
bundledArt.set('genre-noir', imageUrl(noir));
bundledArt.set('genre-pixel', imageUrl(pixel));
bundledArt.set('genre-infra', imageUrl(infra));
bundledArt.set('genre-glass', imageUrl(glass));
function isLocation(value: string) {
  if (!value) return true;
  if (/^[\s]|[\s\\"'<>]/.test(value) || [...value].some(c => c.charCodeAt(0) < 32)) return false;
  if (/^https:\/\//i.test(value)) {
    try { const url = new URL(value); return Boolean(url.hostname) && !url.username && !url.password; }
    catch { return false; }
  }
  return !value.startsWith('//') && !/^[a-z][a-z0-9+.-]*:/i.test(value);
}

export function readItem(raw: string, index: number) {
  const item = JSON.parse(raw);
  if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.label !== 'string' || !item.label.trim() || item.label.length > 50)
    throw new Error('Invalid item label');
  const href = item.href ?? '';
  const image = item.image ?? '';
  if (typeof href !== 'string' || href.length > 500 || !isLocation(href)) throw new Error('Invalid item address');
  const embedded = typeof image === 'string' && image.length <= 5400 && /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image);
  if (typeof image !== 'string' || (!embedded && (image.length > 500 || !isLocation(image)))) throw new Error('Invalid item image');
  const framing = (key: string, fallback: number, min: number, max: number) => {
    const value = item[key];
    if (value === undefined) return fallback;
    const numeric = typeof value === 'string' && value.trim() ? Number(value) : value;
    if (!Number.isFinite(numeric) || numeric < min || numeric > max) throw new Error('Invalid item ' + key);
    return numeric as number;
  };
  const zoom = framing('zoom',100,100,250);
  const frameX = framing('frameX',50,0,100), frameY = framing('frameY',50,0,100);
  const local = /^plate-0([1-8])$/.exec(image);
  return { label: item.label, href, zoom, frameX, frameY, image: local ? plates[Number(local[1]) - 1] : bundledArt.get(image) || image || studioImages[index % studioImages.length] };
}
export function resolveSettings(input: unknown = {}): Settings {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid settings');
  const entries = Object.entries(input);
  for (const [key, v] of entries) {
    const spec = manifest.settings.find(s => s.key === key);
    if (!spec) throw new Error('Unknown setting: ' + key);
    if (spec.kind === 'number' && (typeof v !== 'number' || !Number.isFinite(v) || v < spec.min! || v > spec.max!)
      || spec.kind === 'select' && !spec.options?.some(option => option.value === v)
      || spec.kind === 'boolean' && typeof v !== 'boolean'
      || spec.kind === 'text' && (typeof v !== 'string' || v.length > spec.maxLength!)
      || spec.kind === 'color' && (typeof v !== 'string' || !/^#[\da-f]{6}$/i.test(v))
      || spec.kind === 'string-list' && (!Array.isArray(v) || v.length < spec.minItems! || v.length > spec.maxItems! || Array.from(v).some(a => typeof a !== 'string' || a.length > spec.maxItemLength!)))
      throw new Error('Invalid setting: ' + key);
  }
  const s = { ...defaults, ...input };
  s.items.forEach(readItem);
  return { ...s, items: [...s.items], notes: [...s.notes] };
}
