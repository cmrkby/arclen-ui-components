import photo from '../../assets/studio.webp';
import { mechanism } from './mechanisms';
import { drawing } from './drawings';
import { clamp, count, slots, resolveSettings } from './settings';
export { defaults, resolveSettings, type Settings } from './settings';

const asset = (file: string | { src: string }) => (typeof file === 'string' ? file : file.src);
const esc = (v: string) =>
  v
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export function render(input: unknown = {}, _id?: string) {
  const s = resolveSettings(input);
  const columns = Math.min(s.columns, s.principles);
  const local = {
    geist: 'VLGeist,Arial,sans-serif',
    system: 'system-ui,sans-serif',
    serif: 'Georgia,serif',
  }[s.font];
  const family = s.googleFont ? "'" + s.googleFont + "',VLGeist,Arial,sans-serif" : local;
  const vars = {
    bg: s.ground,
    ink: s.ink,
    accent: s.accent,
    font: family,
    title: !s.googleFont && s.font === 'geist' ? 'var(--vl-display, VLGeist, Arial, sans-serif)' : family,
    scale: s.typeScale / 100,
    space: s.spacing / 100,
    columns,
    x: s.focusX + '%',
    y: s.focusY + '%',
    'phone-x': s.phoneX + '%',
    'phone-y': s.phoneY + '%',
  };
  const style = Object.entries(vars)
    .map(([k, v]) => '--vl-' + k + ':' + v)
    .join(';');
  const cells = slots.slice(0, s.principles).map(
    (i) => `<article>
  <div class="vl-mark"><span aria-hidden="true">0${i}</span>${s.drawings ? drawing(i) : ''}</div>
  <h3>${esc(s[`title${i}`])}</h3>
  ${s[`body${i}`].trim() ? '<p>' + esc(s[`body${i}`]) + '</p>' : ''}
 </article>`,
  );
  const numbers = slots.slice(0, s.milestones).map((i) => {
    const value = s[`value${i}`];
    const suffix = s[`suffix${i}`];
    const ratio = Math.min(1, 5.1 / Math.max(1, value.length + suffix.length * 0.51));
    return `<div class="vl-stat">
   <dt>${esc(s[`label${i}`])}</dt>
   <dd style="--vl-fit:${ratio}"><span class="vl-num"><span class="vl-final">${esc(value)}</span><span class="vl-read" aria-hidden="true">${esc(value)}</span></span><span class="vl-unit">${esc(suffix)}</span></dd>
  </div>`;
  });
  return `<section class="aui-value-ledger" data-site="${s.followTheme}" style="${style}">
 <div class="vl-wrap" style="--vl-max:${s.maxWidth}px">
 <header>${s.eyebrow ? '<p class="vl-tag"><span class="vl-label">' + esc(s.eyebrow) + '</span><span class="vl-cipher" aria-hidden="true"></span></p>' : ''}${s.heading ? '<h2>' + esc(s.heading) + '</h2>' : ''}</header>
 <div class="vl-grid" data-cols="${columns}">${cells.join('')}</div>
 <div class="vl-band"><dl>${numbers.join('')}</dl><div class="vl-window"><img src="${esc(s.photo1 || asset(photo))}" alt="${esc(s.alt)}" decoding="async"></div></div>
 </div></section>`;
}
export function mount(host: HTMLElement, input: unknown = {}) {
  const doc = host.ownerDocument,
    win = doc.defaultView!;
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
  const scheme = win.matchMedia('(prefers-color-scheme: light)');
  const abort = new win.AbortController();
  const events = { signal: abort.signal };
  let settings = resolveSettings(input),
    paused = false,
    dead = false;
  let root: HTMLElement, frame: HTMLElement, image: HTMLImageElement;
  let observer: IntersectionObserver | undefined, link: HTMLLinkElement | undefined;
  let raf = 0,
    last = 0;
  type Part = {
    el: HTMLElement;
    visible: boolean;
    elapsed: number;
    delay: number;
    end: number;
    read?: HTMLElement;
    value?: string;
    demo?: ReturnType<typeof mechanism>;
  };
  const parts = new Map<Element, Part>();
  let header: HTMLElement, badge: HTMLElement | null;
  let letters: string[] = [], lastStep = -1;
  function pulse() {
    header.classList.toggle('vl-active', running() && !!parts.get(header)?.visible);
  }
  // The real label stays in flow. Its decorative overlay shares the part clock
  // so pause, reduced motion and replay do not need their own timers.
  function paintBadge(ms: number) {
    if (!badge) return;
    const field = badge.parentElement!;
    field.style.setProperty('--vl-sweep', String(Math.min(900, ms)) + 'ms');
    const left = Math.max(0, letters.length - Math.floor((ms - 260) / 46));
    const step = Math.floor(ms / 34);
    if (ms < 260 || left === 0) {
      field.classList.toggle('vl-revealing', left > 0);
      if (badge.firstChild) badge.replaceChildren();
      lastStep = -1;
      return;
    }
    if (step === lastStep) return;
    lastStep = step;
    const flicker = doc.createElement('span');
    const marks = '?∗/!#%+{}$';
    flicker.textContent = letters.slice(0, left)
      .map((ch, i) => ch === ' ' ? ch : marks[(step * 3 + i * 7) % marks.length])
      .join('');
    badge.replaceChildren(flicker, letters.slice(left).join(''));
    field.classList.add('vl-revealing');
  }

  function theme() {
    const d = doc.documentElement.dataset;
    const light =
      (d.previewTheme || d.dsTheme || d.theme || (scheme.matches ? 'light' : 'dark')) === 'light';
    if (!settings.followTheme) {
      // Match the focus edge to the local surface when a palette is pinned.
      const rgb = settings.ground.slice(1).match(/../g)!.map((v) => parseInt(v, 16));
      root.style.colorScheme = rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 > 127 ? 'light' : 'dark';
      return;
    }
    root.style.colorScheme = light ? 'light' : 'dark';
    root.style.setProperty('--vl-bg', light ? '#ffffff' : '#000000');
    root.style.setProperty('--vl-ink', light ? '#000000' : '#ffffff');
    root.style.setProperty('--vl-accent', light ? '#000000' : '#ffffff');
  }
  const motion = () => settings.animate && !reduced.matches;
  const running = () => !dead && !paused && !doc.hidden && motion();
  function paint(part: Part) {
    const { el, elapsed, delay, end, read, value } = part;
    if (el === header) paintBadge(elapsed);
    const progress = clamp((elapsed - delay) / end);
    if (read && value !== undefined) {
      const current = count(value, progress);
      if (read.textContent !== current) read.textContent = current;
    }
    const reveal = clamp((elapsed - delay) / Math.min(680, end));
    if (reveal === 1) {
      el.style.removeProperty('--vl-enter');
    } else el.style.setProperty('--vl-enter', String((1 - reveal) ** 4));
  }
  function scroll() {
    if (!running() || !settings.parallax || !parts.get(frame)?.visible) return;
    const box = frame.getBoundingClientRect();
    const clip =
      host.scrollHeight > host.clientHeight + 1 &&
      /auto|scroll/.test(win.getComputedStyle(host).overflowY)
        ? host.getBoundingClientRect()
        : null;
    const p = clamp(
      ((clip?.bottom ?? win.innerHeight) - box.top) / ((clip?.height ?? win.innerHeight) + box.height),
    );
    image.style.setProperty('--vl-drift', ((p - 0.5) * settings.parallax).toFixed(2) + 'px');
  }
  function tick(t: number) {
    raf = 0;
    if (!running()) return;
    const dt = last ? Math.min(t - last, 80) : 0;
    last = t;
    let pending = false;
    for (const part of parts.values()) {
      if (!part.visible) continue;
      if (part.elapsed < part.delay + part.end) {
        part.elapsed += dt;
        paint(part);
        pending ||= part.elapsed < part.delay + part.end;
      }
      if (part.demo && part.elapsed >= part.delay && part.demo.step(Math.min(dt, 34))) pending = true;
    }
    scroll();
    if (pending) raf = win.requestAnimationFrame(tick);
    else last = 0;
  }
  function schedule() {
    if (!raf && running()) raf = win.requestAnimationFrame(tick);
  }
  function scrollChanged() {
    if (settings.parallax && parts.get(frame)?.visible) schedule();
  }
  function stop() {
    cancelHover();
    if (raf) win.cancelAnimationFrame(raf);
    raf = last = 0;
  }
  function sync() {
    stop();
    pulse();
    for (const part of parts.values()) {
      if (!part.demo) continue;
      part.demo.button.disabled = !motion() || paused;
      if (!motion()) part.demo.finish();
    }
    if (!motion()) {
      for (const part of parts.values()) {
        part.elapsed = part.end + part.delay;
        paint(part);
      }
      image.style.removeProperty('--vl-drift');
      image.style.removeProperty('--vl-travel');
    } else {
      image.style.setProperty('--vl-travel', settings.parallax + 'px');
      schedule();
    }
  }
  function install(reveal: boolean) {
    stop();
    observer?.disconnect();
    parts.clear();
    host.innerHTML = render(settings);
    root = host.firstElementChild as HTMLElement;
    header = root.querySelector('header')!;
    badge = header.querySelector('.vl-cipher');
    letters = badge ? Array.from(settings.eyebrow) : [];
    lastStep = -1;
    frame = root.querySelector('.vl-window')!;
    image = frame.querySelector('img')!;
    theme();
    const family = settings.googleFont;
    if (family !== (link?.dataset.family ?? '')) {
      link?.remove();
      link = undefined;
      if (family) {
        link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.dataset.family = family;
        link.href =
          'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family) + '&display=swap';
        doc.head.append(link);
      }
    }
    const add = (el: HTMLElement, delay: number, end: number, read?: HTMLElement) => {
      const part: Part = {
        el,
        read,
        value: read?.textContent ?? undefined,
        delay,
        end,
        elapsed: reveal && motion() ? 0 : end + delay,
        visible: !observer,
      };
      const button = el.querySelector<HTMLButtonElement>('.vl-demo');
      if (button) {
        part.demo = mechanism(button);
        if (reveal && motion()) part.demo.start();
      }
      parts.set(el, part);
      paint(part);
      observer?.observe(el);
    };
    if (typeof win.IntersectionObserver === 'function') {
      observer = new win.IntersectionObserver((entries) => {
        for (const e of entries) {
          const part = parts.get(e.target);
          if (part) part.visible = e.isIntersecting;
          if (e.target === header) pulse();
        }
        schedule();
      });
    }
    add(header, 0, badge ? Math.max(900, 260 + letters.length * 46) : 680);
    const { stagger, duration } = settings;
    root
      .querySelectorAll<HTMLElement>('article')
      .forEach((el, i) => add(el, 85 + (i % settings.columns) * stagger, 720));
    root
      .querySelectorAll<HTMLElement>('.vl-stat')
      .forEach((el, i) => add(el, i * stagger, duration, el.querySelector('.vl-read')!));
    add(frame, 0, 950);
    sync();
  }
  function replay() {
    if (dead) return;
    for (const part of parts.values()) {
      part.elapsed = 0;
      part.demo?.start(true);
      paint(part);
    }
    sync();
  }
  // Delegate to the stable host so replacing the editable content releases old nodes.
  // Listen on the stable host. One button covers the cell, including its title.
  const fine = win.matchMedia('(hover: hover) and (pointer: fine)');
  let hovered: HTMLButtonElement | null = null;
  let intent: number | undefined;
  let lastTouch = -Infinity;
  function cancelHover() {
    if (intent !== undefined) win.clearTimeout(intent);
    intent = undefined;
    hovered?.classList.remove('vl-hover');
    hovered = null;
  }
  function preview(button: HTMLButtonElement) {
    if (!running() || button.disabled) return;
    const cell = button.closest('article');
    if (!cell) return;
    parts.get(cell)?.demo?.start();
    schedule();
  }
  function target(e: Event) {
    return e.target instanceof win.Element ? e.target.closest<HTMLButtonElement>('.vl-demo') : null;
  }
  host.addEventListener('pointermove', (e) => {
    if (!running() || !fine.matches || e.pointerType !== 'mouse' ||
        e.buttons || e.timeStamp - lastTouch < 50) return;
    const button = target(e);
    if (!button || button.disabled || button === hovered) return;
    cancelHover();
    hovered = button;
    intent = win.setTimeout(() => {
      intent = undefined;
      if (button !== hovered || !running() || button.disabled) return;
      button.classList.add('vl-hover');
      preview(button);
    }, 90);
  }, events);
  host.addEventListener('pointerout', (e) => {
    if (hovered && !(e.relatedTarget instanceof win.Node && hovered.contains(e.relatedTarget))) cancelHover();
  }, events);
  host.addEventListener('pointercancel', cancelHover, events);
  host.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') lastTouch = e.timeStamp;
  }, events);
  host.addEventListener('click', (e) => {
    const button = target(e);
    if (button) preview(button);
  }, events);
  host.addEventListener('focusin', (e) => {
    const button = target(e);
    if (button?.matches(':focus-visible')) preview(button);
  }, events);
  install(true);
  const changes = new win.MutationObserver(theme);
  changes.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ['data-preview-theme', 'data-ds-theme', 'data-theme'],
  });
  scheme.addEventListener('change', theme, events);
  reduced.addEventListener('change', sync, events);
  doc.addEventListener('visibilitychange', sync, events);
  win.addEventListener('scroll', scrollChanged, { ...events, passive: true, capture: true });
  win.addEventListener('resize', scrollChanged, events);
  return {
    replay,
    update(patch: unknown) {
      if (dead) return;
      const next = resolveSettings(patch, settings);
      if (JSON.stringify(next) === JSON.stringify(settings)) return;
      const restart = next.animate && !settings.animate;
      settings = next;
      install(restart);
    },
    pause() {
      paused = true;
      sync();
    },
    resume() {
      if (paused && !dead) {
        paused = false;
        sync();
      }
    },
    destroy() {
      dead = true;
      stop();
      observer?.disconnect();
      changes.disconnect();
      parts.clear();
      abort.abort();
      link?.remove();
      if (root.parentElement === host) root.remove();
    },
  };
}
