import { draw } from './motion';
import { corners, selection, type Selection } from './selection';
import { defaults, link, resolveSettings, type Settings } from './settings';
export { defaults, resolveSettings, type Settings } from './settings';

const esc = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const cursor = `<span class="cd-pointer" aria-hidden="true">
  <svg viewBox="0 0 26 30" fill="currentColor"><path d="M0 0 23.7 14.3 12.8 15.7 7 25.2Z" stroke="var(--cd-outline)" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke"/></svg>
</span>`;
const mark = `<svg aria-hidden="true" width="38" height="16" viewBox="0 0 38 16" fill="currentColor">
  <path d="M0 16 4 0h1L1 16zm4 0L8 0h1.5l-4 16zm4.5 0L12.5 0H15l-4 16zm5.5 0L18 0h4l-4 16zm7 0L25 0h5l-4 16zm7 0L32 0h6l-4 16z"/>
</svg>`;
const arrow = `<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3.2 12.8 12.5 3.5m-8.5 0h8.5V12"/></svg>`;
function action(label: string, url: string, primary: boolean) {
  const href = link(url);
  if (!label || !href) return '';
  const external = href.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a class="${primary ? 'cd-primary' : 'cd-secondary'}" href="${esc(href)}"${external}>${esc(label)}${primary ? arrow : ''}</a>`;
}
function contrast(color: string) {
  const parts = color
    .slice(1)
    .match(/../g)!
    .map((hex) => parseInt(hex, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return parts[0] * 0.2126 + parts[1] * 0.7152 + parts[2] * 0.0722 > 0.179 ? '#000000' : '#ffffff';
}

export function render(input: unknown = {}, _id?: string) {
  const s = resolveSettings(input);
  const local = {
    geist: 'CDGeist,Arial,sans-serif',
    system: 'system-ui,sans-serif',
    serif: 'Georgia,serif',
  };
  const family = s.googleFont ? `'${s.googleFont}',${local.geist}` : local[s.font];
  const vars = {
    bg: s.ground,
    ink: s.ink,
    accent: s.accent,
    contrast: contrast(s.accent),
    outline: contrast(s.ground),
    face: family,
    size: s.size + 'px',
    weight: s.weight,
    tracking: s.tracking / 1000 + 'em',
    grid: s.grid / 100,
    stroke: s.stroke + 'px',
    height: s.minHeight + 'px',
    pad: s.padding / 100 + 'em',
  };
  const css = Object.entries(vars)
    .map(([k, v]) => '--cd-' + k + ':' + v)
    .join(';');
  const actions =
    action(s.primaryLabel, s.primaryHref, true) + action(s.secondaryLabel, s.secondaryHref, false);
  const nodes = s.handles
    ? ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
        .map((pos) => `<i class="cd-node cd-${pos}" aria-hidden="true"></i>`)
        .join('')
    : '';
  return `<section class="aui-cursor-draw" style="${esc(css)}">
   <div class="cd-layout"${s.dimensions ? ' data-measure' : ''}>
    ${s.eyebrow ? `<p class="cd-label">${mark}<span>${esc(s.eyebrow)}</span></p>` : ''}
    <div class="cd-space"><div class="cd-frame">
     <h1 dir="auto">${esc(s.heading)}${s.secondLine ? '<br>' + esc(s.secondLine) : ''}</h1>
     <div class="cd-outline" aria-hidden="true">
      <i class="cd-line cd-top"></i><i class="cd-line cd-right"></i><i class="cd-line cd-bottom"></i><i class="cd-line cd-left"></i>
      <span class="cd-guides"></span>
      ${nodes}${s.cursor ? cursor : ''}
      ${s.dimensions ? '<span class="cd-measure"></span>' : ''}
     </div>
    </div></div>
    ${s.description ? `<p class="cd-description">${esc(s.description)}</p>` : ''}
    ${actions ? `<div class="cd-actions">${actions}</div>` : ''}
   </div>
  </section>`;
}

// Measure the browser's own line breaks. Resize the type for long words and
// take the widest balanced line as the width of the selection.
function fit(space: HTMLElement, heading: HTMLElement, s: Settings) {
  const available = space.clientWidth;
  if (!available) return;
  const frame = heading.parentElement!;
  const max = Math.min(s.size, Math.max(42, available * 0.4));
  // Reserve a quarter of a frame on either side, plus each handle's hit area.
  const stage = space.closest<HTMLElement>('.aui-cursor-draw')!;
  const usable =
    s.interactive && s.handles ? Math.min(available, (stage.clientWidth - 48) / 1.5) : available;
  frame.style.fontSize = max + 'px';
  heading.style.width = '';
  heading.style.whiteSpace = 'nowrap';
  const range = space.ownerDocument.createRange();
  const scale = space.getBoundingClientRect().width / available || 1;
  const inset = (2 * s.padding) / 100 + Math.max(0, -s.tracking / 1000);
  const widthOf = (node: Node, from: number, to: number) => {
    range.setStart(node, from);
    range.setEnd(node, to);
    return range.getBoundingClientRect().width / scale;
  };
  // A hard break gives each line the same type size. For automatic wrapping,
  // prefer two balanced lines to a single illegibly small line.
  let preferred = 0;
  for (const node of Array.from(heading.childNodes)) {
    const text = node.textContent;
    if (!text) continue;
    let width = widthOf(node, 0, text.length);
    if (width + max * inset > usable * 1.34 && !s.secondLine) {
      for (const gap of text.matchAll(/\s+/gu)) {
        width = Math.min(
          width,
          Math.max(widthOf(node, 0, gap.index!), widthOf(node, gap.index! + gap[0].length, text.length)),
        );
      }
    }
    preferred = Math.max(preferred, width);
  }
  const size = Math.min(max, Math.max(26, Math.floor((usable - 3) / (preferred / max + inset))));
  frame.style.fontSize = size + 'px';
  heading.style.whiteSpace = '';
  if (heading.offsetHeight > size * (s.secondLine ? 2.5 : 1.5)) {
    range.selectNodeContents(heading);
    const widest = Math.max(0, ...Array.from(range.getClientRects(), (r) => r.width / scale));
    const target = Math.ceil(widest + size * Math.max(0, -s.tracking / 1000) + 3);
    if (widest && target < heading.clientWidth) heading.style.width = target + 'px';
  }
}

export function mount(host: HTMLElement, input: unknown = {}, _id?: string) {
  const doc = host.ownerDocument,
    win = doc.defaultView!;
  const preference = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const scheme = win.matchMedia?.('(prefers-color-scheme: light)');
  function theme() {
    const el = host.firstElementChild as HTMLElement | null;
    if (!el || dead) return;
    const d = doc.documentElement.dataset;
    const light =
      (d.previewTheme || d.dsTheme || d.theme || (scheme?.matches ? 'light' : 'dark')) === 'light';
    const [bg, ink, accent] = !s.followTheme
      ? [s.ground, s.ink, s.accent]
      : light
        ? ['#ffffff', '#111111', '#ee4900']
        : [defaults.ground, defaults.ink, defaults.accent];
    el.style.colorScheme = contrast(bg) === '#000000' ? 'light' : 'dark';
    for (const [name, value] of Object.entries({
      bg,
      ink,
      accent,
      contrast: contrast(accent),
      outline: contrast(bg),
    }))
      el.style.setProperty('--cd-' + name, value);
  }
  let s = resolveSettings(input),
    paused = false,
    visible = true,
    dead = false;
  let frame: HTMLElement, space: HTMLElement, heading: HTMLElement;
  let active: Animation[] = [],
    resize: ResizeObserver | undefined,
    resizeFrame: number | undefined,
    font: HTMLLinkElement | undefined;
  let control: Selection | undefined;
  let lastWidth = -1,
    lastHeight = -1,
    lastStageWidth = -1,
    fontsChanged = false,
    revision = 0;
  const cancel = () => {
    for (const a of active) a.cancel();
    active = [];
  };
  function sync() {
    if (dead) return;
    control?.suspend(paused || !visible || doc.hidden);
    for (const effect of active) {
      if (effect.playState === 'finished') continue;
      if (paused || !visible || doc.hidden) effect.pause();
      else if (effect.playState === 'paused') effect.play();
    }
  }
  function start(time = 0, manual?: ReturnType<Selection['manual']>) {
    cancel();
    control?.destroy();
    control = undefined;
    frame.style.width = '';
    frame.style.transform = '';
    heading.style.fontWeight = '';
    if (!lastWidth) return;
    fit(space, heading, s);
    // One extra pixel avoids rounding the last glyph onto a line of its own in scaled embeds.
    const zoom =
      space.getBoundingClientRect().width / parseFloat(win.getComputedStyle(space).width) || 1;
    if (heading.offsetHeight <= parseFloat(frame.style.fontSize) * (s.secondLine ? 2.4 : 1.4)) {
      heading.style.whiteSpace = 'nowrap';
    }
    frame.style.width = Math.ceil(frame.getBoundingClientRect().width / zoom + 1) + 'px';
    const rect = frame.getBoundingClientRect();
    const width = rect.width / zoom,
      height = rect.height / zoom;
    if (!width || !height) return;
    const animate = s.animate && !preference?.matches && !!frame.animate;
    control = selection(frame, s, width, height, animate, cancel);
    if (manual !== undefined) control.restore(manual);
    else if (animate) {
      active = draw(frame, s, width, height);
      if (time > 0) for (const effect of active) effect.currentTime = time;
      control.follow(active[0]);
    }
    sync();
  }
  function size(keepTime = true) {
    if (dead) return;
    fontsChanged = false;
    lastWidth = space.clientWidth;
    lastStageWidth = host.firstElementChild!.clientWidth;
    const time = keepTime ? Number(active[0]?.currentTime ?? 0) : 0;
    const manual = keepTime ? control?.manual() : undefined;
    start(time, manual);
    lastHeight = host.firstElementChild!.clientHeight;
  }
  function stopResize() {
    resize?.disconnect();
    if (resizeFrame !== undefined) win.cancelAnimationFrame(resizeFrame);
    resizeFrame = undefined;
  }
  function renderIntoHost() {
    const version = ++revision;
    stopResize();
    control?.destroy();
    control = undefined;
    cancel();
    if (font && font.dataset.family !== s.googleFont) {
      font.remove();
      font = undefined;
    }
    if (s.googleFont && !font) {
      font = doc.createElement('link');
      font.rel = 'stylesheet';
      font.dataset.family = s.googleFont;
      font.href =
        'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(s.googleFont) + '&display=swap';
      font.onload = typography;
      doc.head.append(font);
    }
    host.innerHTML = render(s);
    theme();
    space = host.querySelector<HTMLElement>('.cd-space')!;
    frame = space.firstElementChild as HTMLElement;
    heading = frame.querySelector('h1')!;
    if (s.handles && s.interactive) {
      // Four pointer targets share a single keyboard slider and tab stop.
      for (const corner of corners) {
        const grip = doc.createElement('div');
        grip.className = 'cd-grip';
        grip.dataset.corner = corner;
        frame.append(grip);
        if (corner !== 'ne') {
          grip.setAttribute('aria-hidden', 'true');
          continue;
        }
        grip.tabIndex = 0;
        grip.setAttribute('role', 'slider');
        grip.setAttribute('aria-label', 'Resize title');
        grip.setAttribute(
          'aria-description',
          'Drag any corner or use the arrow keys. Press Enter to restore the original size.',
        );
        grip.setAttribute('aria-valuenow', '100');
      }
    }
    size(false);
    resize?.observe(space);
    resize?.observe(host.firstElementChild!);
    doc.fonts?.ready.then(() => {
      if (version === revision) typography();
    });
  }
  function updateSize() {
    resizeFrame = undefined;
    if (
      !dead &&
      (fontsChanged ||
        space.clientWidth !== lastWidth ||
        host.firstElementChild!.clientHeight !== lastHeight ||
        host.firstElementChild!.clientWidth !== lastStageWidth)
    )
      size();
  }
  function typography() {
    fontsChanged = true;
    queueResize();
  }
  function motion() {
    if (!dead) start(0, control?.manual());
  }
  // Font and size notifications can arrive in the same layout pass. Refitting
  // changes the observed stage height, so defer the writes to the next frame.
  function queueResize() {
    if (dead || resizeFrame !== undefined) return;
    resizeFrame = win.requestAnimationFrame(updateSize);
  }
  if (win.ResizeObserver) resize = new win.ResizeObserver(queueResize);
  else win.addEventListener('resize', queueResize);
  const observer = win.IntersectionObserver
    ? new win.IntersectionObserver((entries) => {
        visible = entries[entries.length - 1]?.isIntersecting ?? true;
        sync();
      })
    : undefined;
  renderIntoHost();
  observer?.observe(host);
  const themes = new win.MutationObserver(theme);
  themes.observe(doc.documentElement, {
    attributeFilter: ['data-preview-theme', 'data-theme', 'data-ds-theme'],
  });
  scheme?.addEventListener('change', theme);
  doc.fonts?.addEventListener('loadingdone', typography);
  preference?.addEventListener('change', motion);
  doc.addEventListener('visibilitychange', sync);
  return {
    update(next: unknown) {
      if (dead) return;
      const resolved = resolveSettings(next, s);
      if (JSON.stringify(resolved) === JSON.stringify(s)) return;
      s = resolved;
      renderIntoHost();
    },
    replay() {
      if (!dead) start();
    },
    pause() {
      paused = true;
      sync();
    },
    resume() {
      paused = false;
      sync();
    },
    destroy() {
      if (dead) return;
      dead = true;
      control?.destroy();
      cancel();
      observer?.disconnect();
      themes.disconnect();
      scheme?.removeEventListener('change', theme);
      stopResize();
      win.removeEventListener('resize', queueResize);
      doc.fonts?.removeEventListener('loadingdone', typography);
      preference?.removeEventListener('change', motion);
      doc.removeEventListener('visibilitychange', sync);
      font?.remove();
      host.replaceChildren();
    },
  };
}
