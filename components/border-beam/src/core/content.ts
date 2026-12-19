import { farBlur } from './light';
import { strokeWidth, type Settings } from './settings';

function escape(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
const icon = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths}</svg>`;
const bookmark = icon(
  '<path d="M5 5.5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v15.1a.8.8 0 0 1-1.25.66L12 17.4l-5.75 3.86A.8.8 0 0 1 5 20.6Z"/>',
);
const pencil = icon('<path d="m15.1 5.2 3.7 3.7M4 16.3 17.2 3.1a2.6 2.6 0 0 1 3.7 3.7L7.7 20 3 21Z"/>');
const landscape = `<svg class="bb-art" viewBox="0 0 64 64" aria-hidden="true">
  <circle cx="41" cy="21" r="10" fill="#ffe9c7"/>
  <path fill="#bd746a" d="M0 39 15 26l8 6 10-12 14 16 8-4 9 7V64H0Z"/>
  <path fill="#f7bb91" d="m21 35 12-15-3 7 3 4-6-2Zm12-15 14 16-7-3-4-2Z"/>
  <path fill="#673e55" d="m0 31 10 4 8 8 7-1 12 5 8-9 10-4 9-8v38H0Z"/>
  <path fill="#281e33" d="M0 42q13 1 27 12l21-5 16-11v26H0Z"/>
</svg>`;

export function example(s: Settings) {
  if (s.example === 'field') {
    return `<div class="bb-example bb-field">${pencil}<input type="text" autocomplete="off" maxlength="240" placeholder="${escape(s.placeholder)}" aria-label="${escape(s.placeholder)}"><button type="button" aria-label="Clear note" hidden>${icon('<path d="m6 6 12 12M6 18 18 6"/>')}</button></div>`;
  }
  const card = s.example === 'card';
  const copy = card
    ? `${landscape}<span class="bb-caption"><strong>${escape(s.title)}</strong><span>${escape(s.subtitle)}</span></span>${bookmark}`
    : `${bookmark}<span class="bb-labels"><span>${escape(s.label)}</span><span>${escape(s.savedLabel)}</span></span>`;
  return `<label class="bb-example bb-${s.example}"><input type="checkbox" aria-label="${escape(card ? 'Save ' + s.title : s.label)}">${copy}</label>`;
}

export function fontFamily(s: Settings) {
  if (s.googleFont) return "'" + s.googleFont + "', 'Beam Geist', system-ui, sans-serif";
  return {
    geist: "'Beam Geist', system-ui, sans-serif",
    system: 'system-ui, sans-serif',
    mono: 'ui-monospace, monospace',
    inherit: 'inherit',
  }[s.font];
}

export function variables(s: Settings) {
  return {
    '--bb-radius': s.radius + 'px',
    '--bb-weight': strokeWidth(s) + 'px',
    '--bb-ground': s.ground,
    '--bb-ink': s.ink,
    '--bb-surface': s.surface,
    '--bb-tip': s.tip,
    '--bb-middle': s.middle,
    '--bb-tail': s.tail,
    '--bb-echo': s.echo,
    '--bb-type': fontFamily(s),
    '--bb-near': Math.min(5, s.falloff * 0.22) + 'px',
    '--bb-far': farBlur(s.falloff) + 'px',
  };
}
export function renderFrame(s: Settings, content: string) {
  const css = Object.entries(variables(s))
    .map(([key, value]) => key + ':' + value)
    .join(';');
  return `<div class="aui-border-beam" data-mode="${s.mode}" data-auto="${s.followTheme}" data-trigger="${s.trigger}" style="${escape(css)}">${content}<div class="bb-light" aria-hidden="true"></div></div>`;
}
