import { escapeText, type Settings } from './settings';

const faces = {
  inter: "'Glyph Wake Inter',Arial,sans-serif",
  sans: 'system-ui,sans-serif',
  serif: 'Georgia,serif',
  mono: 'ui-monospace,monospace',
};

function fontURL(family: string) {
  return 'https://fonts.googleapis.com/css2?' + new URLSearchParams({ family, display: 'swap' });
}

function fontLink(name: string, weight: number, italic: boolean) {
  if (!name) return '';
  const variant = italic ? ':ital,wght@1,' + weight : weight === 400 ? '' : ':wght@' + weight;
  return (
    '<link rel="stylesheet" data-gw-regular="' +
    escapeText(fontURL(name)) +
    '" href="' +
    escapeText(fontURL(name + variant)) +
    '">'
  );
}

export function fontLinks(s: Settings) {
  const title = s.heading && fontLink(s.googleFont, s.fontWeight, s.italic);
  const hint = s.hint && fontLink(s.hintGoogleFont, s.hintFontWeight, s.hintItalic);
  return title === hint ? title : title + hint;
}

function type(
  prefix: string,
  face: keyof typeof faces,
  name: string,
  weight: number,
  italic: boolean,
  scale: number,
  tracking: number,
  leading: number,
) {
  const local = !name && face === 'inter';
  const family = name ? "'" + name + "'," + faces.inter : faces[face];
  return [
    'font:' + family,
    'weight:' + (local ? 400 : weight),
    'style:' + (!local && italic ? 'italic' : 'normal'),
    'scale:' + scale / 100,
    'tracking:' + tracking / 100 + 'em',
    'leading:' + leading / 100,
  ].map((item) => '--gw-' + prefix + item);
}

export function style(s: Settings) {
  return [
    '--gw-ground:' + s.ground,
    '--gw-type:' + s.ink,
    '--gw-opacity:' + s.hintOpacity / 100,
    '--gw-align:' + s.align,
    '--gw-gap:' + s.gap + 'px',
    '--gw-phone:' + s.phoneScale / 100,
    ...type('', s.typeface, s.googleFont, s.fontWeight, s.italic, s.fontSize, s.tracking, s.leading),
    ...type(
      'hint-',
      s.hintTypeface,
      s.hintGoogleFont,
      s.hintFontWeight,
      s.hintItalic,
      s.hintFontSize,
      s.hintTracking,
      s.hintLeading,
    ),
  ].join(';');
}
