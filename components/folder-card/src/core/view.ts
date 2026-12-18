import identity from '../../assets/identity.webp';
import alpine from '../../assets/alpine.webp';
import sprint from '../../assets/sprint.webp';
import apricot from '../../assets/apricot.webp';
import platinum from '../../assets/platinum.webp';
import graphite from '../../assets/graphite.webp';
import { readFolder, type Settings } from './settings';
const src = (asset: string | { src: string }) => (typeof asset === 'string' ? asset : asset.src);
const builtin = {
  apricot: src(apricot),
  platinum: src(platinum),
  graphite: src(graphite),
  identity: src(identity),
  alpine: src(alpine),
  sprint: src(sprint),
  none: '',
};
const escape = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export function ink(hex: string) {
  const c = hex
    .slice(1)
    .match(/../g)!
    .map((s) => parseInt(s, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.179 ? '#000000' : '#ffffff';
}
function folder(s: Settings, raw: string, index: number) {
  const f = readFolder(raw)!;
  const plate = f.background || builtin[f.plate],
    object = f.object || builtin[f.art];
  const color = s[f.tone],
    text = ink(color);
  const css = `--fc-color:${color};--fc-text:${text};--fc-depth:${f.tone === 'ember' ? 81 : 86}%;--fc-x:${f.x}%;--fc-y:${f.y}%;--fc-mx:${f.phoneX}%;--fc-my:${f.phoneY}%;--fc-scale:${f.scale / 100};--fc-ms:${f.phoneScale / 100}`;
  const number = String(index + 1).padStart(2, '0');
  const tag = f.link ? 'a' : 'button';
  const action = f.link ? `href="${escape(f.link)}"` : `type="button" aria-expanded="${s.openAll}"`;
  return `<div class="fc-slot" data-tone="${f.tone}" style="${css}"><${tag} class="fc-tile" ${action} ${s.openAll ? 'data-open' : ''}>
 <span class="fc-field" aria-hidden="true">${plate ? `<img class="fc-plate" src="${escape(plate)}" alt="" draggable="false">` : ''}</span>
 ${object ? `<span class="fc-sheets" aria-hidden="true"><span class="fc-slip fc-under"></span><span class="fc-slip fc-lining"></span><span class="fc-slip fc-object"><img src="${escape(object)}" alt=""/></span></span>` : ''}
 <span class="fc-sleeve"><span class="fc-front" aria-hidden="true">
 <span class="fc-paper"></span>
 <span class="fc-index">${number}</span>
 </span></span>
 <span class="fc-caption"><strong>${escape(f.title)}</strong>${f.description ? `<span>${escape(f.description)}</span>` : ''}<svg aria-hidden="true" class="fc-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M6 18 18 6M6.5 6H18v11.5"/></svg></span>
 ${object && f.alt ? `<span class="fc-alt">${escape(f.alt)}</span>` : ''}
 ${s.rim ? '<span class="fc-rim" aria-hidden="true"></span>' : ''}
 </${tag}></div>`;
}
export function markup(s: Settings) {
  const family = s.googleFont
    ? `'${s.googleFont}',FCGeist,sans-serif`
    : { geist: 'FCGeist,Arial,sans-serif', serif: 'Georgia,serif', system: 'system-ui,sans-serif' }[s.font];
  const style = `--fc-ground:${s.ground};--fc-focus:${ink(s.ground)};--fc-face:${family};--fc-w:${s.width}px;--fc-gap:${s.gap}px;--fc-r:${s.radius / 3}cqw;--fc-n:${s.numberSize / 3}cqw;--fc-sheen:${s.sheen}%;--fc-angle:${s.tilt}deg;--fc-rise:${s.lift / 3}cqw`;
  return `<div class="aui-folder-card" style="${escape(style)}">${s.folders.map((row, i) => folder(s, row, i)).join('')}</div>`;
}
