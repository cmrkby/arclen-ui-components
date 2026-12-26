import { escapeText, resolveSettings, type Settings } from './settings';
import { field, position, prepareField, ratio, relative, width, height } from './field';
export { defaults, resolveSettings, type Settings } from './settings';

const fonts = {
  'geist-serif': "'Afterdark Geist Serif',Georgia,serif",
  asul: "'Afterdark Asul',Georgia,serif",
  serif: 'Georgia,serif',
  sans: 'system-ui,sans-serif',
  mono: 'ui-monospace,monospace',
};
const anchors = { left: 'start', top: 'start', center: 'center', right: 'end', bottom: 'end' };
function fontUrl(family: string) {
  return 'https://fonts.googleapis.com/css2?' + new URLSearchParams({ family, display: 'swap' });
}
function fontLink(s: Settings) {
  if (!s.googleFont || !s.showCaption) return '';
  const variant = s.italic ? ':ital,wght@1,' + s.fontWeight : s.fontWeight === 400 ? '' : ':wght@' + s.fontWeight;
  return '<link data-ad-font rel="stylesheet" href="' + escapeText(fontUrl(s.googleFont + variant)) + '">';
}
function material(s: Settings) {
  const aspect = ratio[s.shape];
  const fixed = !s.googleFont && (s.typeface === 'geist-serif' || s.typeface === 'asul');
  return [
    '--ad-coal:' + s.coal,
    '--ad-flame:' + s.flame,
    '--ad-light:' + s.light,
    '--ad-ink:' + s.ink,
    '--ad-grain:' + s.grain / 100,
    '--ad-tile:' + Math.round((136 * s.grainSize) / 100) + 'px',
    '--ad-blur:' + relative(s.blur),
    '--ad-density:' + s.opacity / 100,
    '--ad-contrast:' + s.contrast + '%',
    '--ad-brightness:' + s.brightness + '%',
    '--ad-saturation:' + s.saturation + '%',
    '--ad-shift-x:' + s.shiftX + '%',
    '--ad-shift-y:' + s.shiftY + '%',
    '--ad-ratio:' + aspect,
    '--ad-width:min(' + s.maxWidth + 'px,' + s.fill + 'cqw,' + s.fill * aspect + 'cqh)',
    '--ad-radius:' + (s.radius / width) * 100 + '% / ' + (s.radius / width) * aspect * 100 + '%',
    '--ad-font:' + (s.googleFont ? "'" + s.googleFont + "'," + fonts['geist-serif'] : fonts[s.typeface]),
    '--ad-weight:' + (fixed ? 400 : s.fontWeight),
    '--ad-style:' + (!fixed && s.italic ? 'italic' : 'normal'),
    '--ad-size:' + relative(s.fontSize),
    '--ad-phone:' + s.phoneScale / 100,
    '--ad-leading:' + s.leading / 100,
    '--ad-tracking:' + s.tracking / 100 + 'em',
    '--ad-words:' + s.wordSpacing / 100 + 'em',
    '--ad-case:' + s.textCase,
    '--ad-wrap:' + (s.balance ? 'balance' : 'auto'),
    '--ad-opacity:' + s.captionOpacity / 100,
    '--ad-shadow:' + (s.shadow ? '0 .05em .35em rgb(0 0 0 / ' + s.shadow + '%)' : 'none'),
    '--ad-align:' + s.align,
    '--ad-x:' + anchors[s.horizontal],
    '--ad-y:' + anchors[s.vertical],
    '--ad-inset-x:' + relative(s.insetX),
    '--ad-inset-y:' + (s.insetY * 100) / height + 'cqh',
    '--ad-copy-width:' + relative(s.captionWidth),
  ].join(';');
}
export function render(input: unknown = {}) {
  const s = resolveSettings(input);
  return (
    '<div class="aui-afterdark-card">' + fontLink(s) + '<figure class="ad-card" style="' +
    material(s) +
    '"><div class="ad-field" aria-hidden="true"><div class="ad-shapes">' +
    field(s) +
    '</div><div class="ad-texture"></div></div><figcaption' +
    (s.showCaption ? '' : ' hidden') +
    '><span dir="auto">' +
    escapeText(s.caption) +
    '</span></figcaption></figure></div>'
  );
}

export function mount(host: HTMLElement, input: unknown = {}) {
  let settings = resolveSettings(input);
  const doc = host.ownerDocument;
  const view = doc.defaultView!;
  const reduced = view.matchMedia('(prefers-reduced-motion:reduce)');
  host.innerHTML = render(settings);
  const root = host.querySelector<HTMLElement>('.aui-afterdark-card')!;
  const card = root.querySelector<HTMLElement>('.ad-card')!;
  const caption = card.querySelector('figcaption')!;
  const text = caption.querySelector('span')!;
  const shapes = card.querySelectorAll<HTMLElement>('.ad-shapes i');
  const texture = card.querySelector<HTMLElement>('.ad-texture')!;
  prepareField(shapes, settings);
  let phase = settings.start / 100;
  let grainTime = 0;
  let grainFrame = -1;
  let paused = false;
  let visible = false;
  let frame = 0;
  let previous: number | undefined;

  function fallbackFont(event: Event) {
    const link = event.target;
    if (!(link instanceof view.HTMLLinkElement) || !link.hasAttribute('data-ad-font')) return;
    // A family may only publish a regular face.
    const regular = fontUrl(settings.googleFont);
    if (link.href !== regular) link.href = regular;
  }
  root.addEventListener('error', fallbackFont, true);

  // Only fit on edits and layout changes. The caption never moves with the field.
  function fitCaption() {
    if (caption.hidden || !caption.clientHeight) return;
    text.style.removeProperty('font-size');
    if (text.offsetHeight <= caption.clientHeight) return;
    let low = 0,
      high = parseFloat(view.getComputedStyle(text).fontSize);
    while (high - low > 0.25) {
      const mid = (low + high) / 2;
      text.style.fontSize = mid + 'px';
      if (text.offsetHeight > caption.clientHeight) high = mid;
      else low = mid;
    }
    text.style.fontSize = low + 'px';
  }

  function paint() {
    shapes.forEach((node, index) => {
      node.style.transform = position(settings, index, phase);
    });
    const next = settings.animateGrain && settings.grain ? Math.floor(grainTime) % 6 : 0;
    if (next !== grainFrame) {
      grainFrame = next;
      texture.style.backgroundPosition = next * 37 + 'px ' + next * 61 + 'px';
    }
  }
  function tick(now: number) {
    const elapsed = (now - (previous ?? now)) / 1000;
    previous = now;
    phase = (phase + ((settings.reverse ? -1 : 1) * elapsed) / settings.period) % 1;
    grainTime += (elapsed * settings.grainRate) / 5;
    paint();
    frame = view.requestAnimationFrame(tick);
  }
  function sync() {
    const run = settings.playing && !paused && visible && !doc.hidden && !reduced.matches;
    root.dataset.playing = String(run);
    if (run && !frame) frame = view.requestAnimationFrame(tick);
    if (!run && frame) {
      view.cancelAnimationFrame(frame);
      frame = 0;
      previous = undefined;
    }
  }
  function replay() {
    previous = undefined;
    phase = settings.start / 100;
    grainTime = 0;
    paint();
    sync();
  }
  function motionChanged() {
    if (reduced.matches) replay();
    else sync();
  }
  const observer = new view.IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    sync();
  });
  const size = new view.ResizeObserver(fitCaption);
  observer.observe(root);
  size.observe(root);
  size.observe(card);
  doc.fonts?.addEventListener('loadingdone', fitCaption);
  reduced.addEventListener('change', motionChanged);
  doc.addEventListener('visibilitychange', sync);
  fitCaption();
  sync();
  return {
    update(next: unknown) {
      if (!next || typeof next !== 'object') return;
      const old = settings;
      settings = resolveSettings({ ...settings, ...next });
      const link = fontLink(settings);
      if (link !== fontLink(old)) {
        root.querySelector('link[data-ad-font]')?.remove();
        if (link) root.insertAdjacentHTML('afterbegin', link);
      }
      card.style.cssText = material(settings);
      prepareField(shapes, settings, old);
      caption.hidden = !settings.showCaption;
      if (old.caption !== settings.caption) text.textContent = settings.caption;
      fitCaption();
      if (old.start !== settings.start) replay();
      else {
        paint();
        sync();
      }
    },
    pause() {
      paused = true;
      sync();
    },
    resume() {
      paused = false;
      sync();
    },
    replay,
    destroy() {
      paused = true;
      sync();
      observer.disconnect();
      size.disconnect();
      root.removeEventListener('error', fallbackFont, true);
      doc.fonts?.removeEventListener('loadingdone', fitCaption);
      reduced.removeEventListener('change', motionChanged);
      doc.removeEventListener('visibilitychange', sync);
      root.remove();
    },
  };
}
