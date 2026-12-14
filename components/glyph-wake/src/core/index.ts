import { defaults, escapeText, resolveSettings, type Settings } from './settings';
import { characterRamp, stepMs, WaveField } from './field';
import { fontLinks, style } from './type';
export { defaults, resolveSettings, type Settings };

export function render(input: unknown = {}) {
  const s = resolveSettings(input);
  return (
    '<section class="aui-glyph-wake" style="' +
    escapeText(style(s)) +
    '" aria-label="' +
    escapeText(s.heading || s.hint || 'Glyph field') +
    '" tabindex="' +
    (s.playing ? '0' : '-1') +
    '">' +
    fontLinks(s) +
    '<canvas aria-hidden="true"></canvas><div class="gw-copy"><h2>' +
    escapeText(s.heading) +
    '</h2><p>' +
    escapeText(s.hint) +
    '</p></div></section>'
  );
}

export function mount(host: HTMLElement, input: unknown = {}) {
  let s = resolveSettings(input),
    paused = false,
    visible = true,
    pressed = false,
    frame = 0,
    consumed = 0,
    last = 0;
  let width = 0,
    height = 0,
    field: WaveField,
    ramp = characterRamp(s),
    links = fontLinks(s);
  let lastPos: { x: number; y: number } | null = null;
  const doc = host.ownerDocument,
    view = doc.defaultView!,
    reduce = view.matchMedia('(prefers-reduced-motion:reduce)');
  host.innerHTML = render(s);
  const root = host.querySelector<HTMLElement>('.aui-glyph-wake')!,
    canvas = root.querySelector('canvas')!,
    ctx = canvas.getContext('2d');
  const copy = root.querySelector<HTMLElement>('.gw-copy')!;
  function fit() {
    // Leave the opening composition alone unless long copy exceeds this host.
    copy.style.removeProperty('--gw-fit');
    const max = height - 2 * parseFloat(view.getComputedStyle(root).paddingTop);
    if (max <= 0 || copy.offsetHeight <= max) return;
    let lo = 0.1,
      hi = 1;
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      copy.style.setProperty('--gw-fit', String(mid));
      if (copy.offsetHeight > max) hi = mid;
      else lo = mid;
    }
    copy.style.setProperty('--gw-fit', String(lo));
  }
  function fallback(event: Event) {
    const link = event.target;
    if (
      link instanceof view.HTMLLinkElement &&
      link.dataset.gwRegular &&
      link.href !== link.dataset.gwRegular
    )
      link.href = link.dataset.gwRegular;
  }
  function paint() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    if (field.active) field.paint(ctx, s, ramp);
  }
  function size() {
    cancel();
    leave();
    width = root.clientWidth;
    height = root.clientHeight;
    const ratio = Math.min(view.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    field = new WaveField(width, height, s);
    fit();
  }
  const active = () => !paused && visible && !doc.hidden && s.playing && !reduce.matches;
  function tick(now: number) {
    frame = 0;
    if (!active()) return;
    consumed += last ? Math.min(100, now - last) : stepMs;
    last = now;
    if (consumed >= stepMs) {
      while (consumed >= stepMs && field.active) {
        consumed -= stepMs;
        field.step(s);
      }
      paint();
    }
    if (!field.active) last = consumed = 0;
    schedule();
  }
  function schedule() {
    if (!frame && active() && field.active) frame = view.requestAnimationFrame(tick);
  }
  function cancel() {
    view.cancelAnimationFrame(frame);
    frame = last = consumed = 0;
  }
  function clear() {
    cancel();
    leave();
    field.clear();
    paint();
  }
  function pulse(x: number, y: number) {
    if (!s.playing || paused) return;
    if (reduce.matches) field.clear();
    // Keep a tap visible even when both strength sliders are at their minimum.
    const power = 1 + 6 * (s.strength / 100) * (s.pressStrength / 100);
    field.pulse(x, y, s.radius * 2.5, power);
    paint();
    schedule();
  }
  function pointer(e: PointerEvent) {
    if (!s.playing || paused || (e.pointerId !== 0 && !e.isPrimary)) return;
    const box = root.getBoundingClientRect();
    const x = ((e.clientX - box.left) * width) / (box.width || 1),
      y = ((e.clientY - box.top) * height) / (box.height || 1);
    if (e.type === 'pointerdown') {
      pressed = true;
      pulse(x, y);
    } else if (lastPos && !reduce.matches) {
      const dx = x - lastPos.x,
        dy = y - lastPos.y;
      if (Math.hypot(dx, dy) < 1.4) return;
      field.sweep(x, y, dx, dy, pressed, s);
      schedule();
    }
    lastPos = { x, y };
  }
  function up() {
    pressed = false;
  }
  function leave() {
    lastPos = null;
    up();
  }
  function keyboard(e: KeyboardEvent) {
    if (!s.playing || paused || !(e.key === ' ' || e.key === 'Enter')) return;
    e.preventDefault();
    if (!e.repeat) pulse(width * 0.5, height * 0.5);
  }
  function visibility() {
    if (!active()) {
      cancel();
      leave();
    } else schedule();
  }
  const observer = new view.IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? false;
    visibility();
  });
  const resize = new view.ResizeObserver(() => {
    if (root.clientWidth !== width || root.clientHeight !== height) size();
  });
  size();
  doc.fonts?.addEventListener('loadingdone', fit);
  resize.observe(root);
  observer.observe(root);
  root.addEventListener('error', fallback, true);
  root.addEventListener('pointermove', pointer);
  root.addEventListener('pointerdown', pointer);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('pointercancel', leave);
  root.addEventListener('keydown', keyboard);
  view.addEventListener('pointerup', up);
  doc.addEventListener('visibilitychange', visibility);
  reduce.addEventListener('change', clear);
  return {
    update(next: unknown) {
      if (!next || typeof next !== 'object') return;
      const updated = resolveSettings({ ...s, ...next });
      const resized = updated.spacing !== s.spacing || updated.rowHeight !== s.rowHeight;
      s = updated;
      ramp = characterRamp(s);
      root.style.cssText = style(s);
      root.setAttribute('aria-label', s.heading || s.hint || 'Glyph field');
      root.tabIndex = s.playing ? 0 : -1;
      root.querySelector('h2')!.textContent = s.heading;
      root.querySelector('p')!.textContent = s.hint;
      const nextLinks = fontLinks(s);
      if (nextLinks !== links) {
        root.querySelectorAll('link[data-gw-regular]').forEach((link) => link.remove());
        root.insertAdjacentHTML('afterbegin', nextLinks);
        links = nextLinks;
      }
      if (resized) size();
      else fit();
      if (!s.playing) clear();
      else {
        paint();
        schedule();
      }
    },
    pause() {
      paused = true;
      cancel();
      leave();
    },
    resume() {
      paused = false;
      schedule();
    },
    replay: clear,
    destroy() {
      paused = true;
      cancel();
      observer.disconnect();
      resize.disconnect();
      doc.fonts?.removeEventListener('loadingdone', fit);
      doc.removeEventListener('visibilitychange', visibility);
      reduce.removeEventListener('change', clear);
      view.removeEventListener('pointerup', up);
      root.removeEventListener('error', fallback, true);
      root.removeEventListener('pointermove', pointer);
      root.removeEventListener('pointerdown', pointer);
      root.removeEventListener('pointerleave', leave);
      root.removeEventListener('pointercancel', leave);
      root.removeEventListener('keydown', keyboard);
      root.remove();
    },
  };
}
