import { labels, values, materials, type Settings } from './settings';
const esc = (x: string) =>
  x
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const drawings = [
  '<circle cx="12" cy="12" r="4.35"/><path d="M12 1.7v2.45M12 19.85v2.45M1.7 12h2.45M19.85 12h2.45M4.72 4.72l1.75 1.75M17.53 17.53l1.75 1.75M4.72 19.28l1.75-1.75M17.53 6.47l1.75-1.75"/>',
  '<path d="M20.9 14.27A9.1 9.1 0 1 1 10.1 3.05a7.49 7.49 0 0 0 10.8 11.22Z"/>',
  '<path d="M2 14.2h20M5.8 17.8h12.4M9.4 21h5.2M7 14a5 5 0 0 1 10 0M12 2.7v2.5M4.26 6.31l1.8 1.8M19.74 6.31l-1.8 1.8"/>',
  '<path d="M6 18.7A4.65 4.65 0 0 1 5 9.5a6.7 6.7 0 0 1 13.19.72 4.29 4.29 0 0 1-.64 8.48Z"/>',
  '<path d="M10 4c.98 6.9 2 7.92 8 9-6 1-7 2-8 8-1-6-2-7-8-8 6-1 7-2 8-9ZM18.8 2v5.7M16 4.85h5.6"/>',
];
export const filterMarkup =
  '<filter x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage width="100%" height="100%" preserveAspectRatio="none" result="lens"/><feDisplacementMap in="SourceGraphic" in2="lens" xChannelSelector="R" yChannelSelector="G"/></filter>';
export function variables(s: Settings) {
  const profile = materials[s.material];
  const blur = s.material === 'frosted' ? 7 + 0.6 * s.blur : profile.blur * s.blur;
  const font = {
    geist: "'Switch Geist',system-ui,sans-serif",
    system: 'system-ui,sans-serif',
    mono: 'ui-monospace,monospace',
    inherit: 'inherit',
  }[s.font];
  return {
    '--gs-n': String(s.count),
    '--gs-width': s.optionWidth * s.count + s.inset * 2 + 'px',
    '--gs-height': s.height + 'px',
    '--gs-pad': s.inset + 'px',
    '--gs-blur': blur + 'px',
    '--gs-tint': s.tint,
    '--gs-alpha': Math.min(96, s.tintStrength * profile.tint) + '%',
    '--gs-shine': String(Math.min(1, s.shine * profile.shine / 100)),
    '--gs-ink': s.ink,
    '--gs-accent': s.accent,
    '--gs-font':
      s.googleFont && s.display !== 'icons' ? "'" + s.googleFont + "','Switch Geist',system-ui" : font,
  };
}
export function buttons(s: Settings, index: number, name: string, keys = values) {
  return labels(s)
    .map(
      (text, i) =>
        '<label class="gs-option"><input type="radio" name="' +
        esc(name) +
        '" value="' +
        esc(keys[i]) +
        '" aria-label="' +
        esc(text) +
        '"' +
        (i === index ? ' checked' : '') +
        (s.disabled ? ' disabled' : '') +
        '><span class="gs-content" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
        drawings[i] +
        '</svg><span class="gs-label">' +
        esc(text) +
        '</span></span></label>',
    )
    .join('');
}
export function markup(s: Settings, name: string, index: number, keys = values) {
  const style = Object.entries(variables(s))
    .map(([k, v]) => k + ':' + v)
    .join(';');
  return (
    '<div class="aui-glass-switcher" role="radiogroup" aria-label="' +
    esc(s.accessibleName) +
    '" data-display="' +
    s.display +
    '" data-material="' +
    s.material +
    '" data-auto="' +
    s.followTheme +
    '" data-choice="' +
    index +
    '" style="' +
    esc(style) +
    '"><svg class="gs-defs" aria-hidden="true" width="0" height="0"><defs>' +
    filterMarkup.repeat(2) +
    '</defs></svg><div class="gs-shell" aria-hidden="true"></div><div class="gs-track"><span class="gs-thumb" aria-hidden="true" style="transform:translateX(' +
    index * 100 +
    '%)"></span>' +
    buttons(s, index, name, keys) +
    '</div></div>'
  );
}
