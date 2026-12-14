import { defaults, resolveSettings, type Settings } from './settings';
import { createField } from './gl';
export { defaults, resolveSettings, type Settings };

const material = (s: Settings) =>
  '--vi-ground:' + s.ground + ';--vi-line:' + s.line + ';--vi-peak:' + s.peak + ';--vi-haze:' + s.haze;
const opening = (s: Settings) => s.phase * 0.1;

// An independent still for server rendering, disabled scripts and context loss.
const strands =
  'M-40 268 Q73 174 197 224 C346 285 400 273 518 251 C621 234 620 404 762 434 S907 303 1050 350 M518 251 C635 204 535 111 711 24 Q820 -19 901 -25 M762 434 C793 579 650 597 655 771 M197 224 C83 175 178 121 97 -22';
const nodes =
  'M461 261 Q514 249 549 198 Q531 245 576 277 Q536 244 461 261 M702 410 Q760 443 767 493 Q766 441 832 432 Q773 442 702 410';
const still =
  '<svg class="vi-still" viewBox="0 0 1000 660" preserveAspectRatio="none" fill="none">' +
  '<path class="vi-veil" d="' +
  strands +
  '"/><path class="vi-thread" d="' +
  strands +
  '"/>' +
  '<path class="vi-glint" d="' +
  nodes +
  '"/></svg>';

export function render(input: unknown = {}) {
  const s = resolveSettings(input);
  return (
    '<div class="aui-violet-interference" aria-hidden="true" style="' +
    material(s) +
    '">' +
    still +
    '<canvas></canvas></div>'
  );
}

export function mount(host: HTMLElement, input: unknown = {}) {
  let s = resolveSettings(input);
  const doc = host.ownerDocument,
    view = doc.defaultView!;
  const reduce = view.matchMedia('(prefers-reduced-motion: reduce)');
  // Reading the query during a frame can consume its pending change in Chromium.
  // Sample it only at mount and when the preference event arrives.
  let reduced = reduce.matches;
  host.innerHTML = render(s);
  const root = host.querySelector<HTMLElement>('.aui-violet-interference')!;
  const canvas = root.querySelector('canvas')!;
  let field = createField(canvas);
  let paused = false,
    visible = true,
    destroyed = false,
    phone = false;
  let frame = 0,
    last = 0,
    phase = opening(s);
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    pull = 0,
    inside = false;
  function resetPointer() {
    x = y = tx = ty = pull = 0;
    inside = false;
  }
  function paint() {
    field?.draw(reduced ? opening(s) : phase, x, y, (pull * s.strength) / 65, s.radius / 150);
  }
  function active() {
    return field && visible && !doc.hidden && !paused && !destroyed && !reduced;
  }
  function schedule() {
    if (frame || !active()) return;
    const moving = inside ? pull < 1 || x !== tx || y !== ty : pull > 0;
    if (s.playing || moving) frame = view.requestAnimationFrame(tick);
    else last = 0;
  }
  function tick(now: number) {
    frame = 0;
    if (!active()) return;
    // Keep the field lightweight on software renderers without slowing its clock.
    if (!last || now - last >= (field?.software ? 48 : 15)) {
      const elapsed = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (s.playing) phase += (elapsed * s.speed * (s.reverse ? -1 : 1)) / 100000;
      if (inside) {
        const amount = s.smoothing ? 1 - Math.exp(-elapsed / s.smoothing) : 1;
        x += (tx - x) * amount;
        y += (ty - y) * amount;
        pull += (1 - pull) * amount;
        if (Math.abs(tx - x) + Math.abs(ty - y) + 1 - pull < 0.001) {
          x = tx;
          y = ty;
          pull = 1;
        }
      } else if (pull) {
        pull *= Math.exp((-elapsed * s.returnSpeed) / 21500);
        if (pull < 0.001) resetPointer();
      }
      paint();
    }
    schedule();
  }
  function clock() {
    view.cancelAnimationFrame(frame);
    frame = last = 0;
    if (reduced) {
      resetPointer();
      phase = opening(s);
    }
    schedule();
  }
  function preference() {
    reduced = reduce.matches;
    configureInput();
    clock();
    resize();
  }
  function resize() {
    if (destroyed) return;
    const w = root.clientWidth,
      h = root.clientHeight;
    phone = w <= 520;
    const still = reduced || (!s.playing && !s.interactive);
    const limit = field?.software ? (still ? 960 : 320) : 1720;
    const scale = Math.min(view.devicePixelRatio || 1, 1.75, limit / Math.max(1, w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    field?.configure(s, phone);
    root.dataset.live = String(!!field);
    paint();
  }
  function move(e: PointerEvent) {
    if (!s.interactive || !s.strength || !active() || e.isPrimary === false) return;
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height) return;
    tx = Math.max(-0.5, Math.min(0.5, (e.clientX - box.left) / box.width - 0.5));
    ty = Math.max(-0.5, Math.min(0.5, 0.5 - (e.clientY - box.top) / box.height));
    if (!pull) {
      x = tx;
      y = ty;
    }
    inside = true;
    schedule();
  }
  function leave() {
    inside = false;
    schedule();
  }
  function up(e: PointerEvent) {
    if (e.pointerType !== 'mouse') leave();
  }
  function loss(e: Event) {
    e.preventDefault();
    field = null;
    root.dataset.live = 'false';
    resetPointer();
    clock();
  }
  function restore() {
    if (destroyed) return;
    field = createField(canvas);
    resize();
    clock();
  }
  const ro = new view.ResizeObserver(resize);
  const io = new view.IntersectionObserver((entries) => {
    visible = entries[entries.length - 1]?.isIntersecting ?? false;
    clock();
  });
  ro.observe(root);
  io.observe(root);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerdown', move);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('pointercancel', leave);
  root.addEventListener('pointerup', up);
  canvas.addEventListener('webglcontextlost', loss);
  canvas.addEventListener('webglcontextrestored', restore);
  doc.addEventListener('visibilitychange', clock);
  reduce.addEventListener('change', preference);
  function configureInput() {
    root.style.touchAction =
      s.interactive && s.strength && !reduced ? 'pan-y pinch-zoom' : 'auto';
  }
  configureInput();
  resize();
  clock();
  return {
    update(next: unknown) {
      if (destroyed || !next || typeof next !== 'object') return;
      const u = resolveSettings({ ...s, ...next });
      if (u.phase !== s.phase) phase = opening(u);
      const changedQuality =
        field?.software && (u.playing !== s.playing || u.interactive !== s.interactive);
      s = u;
      if (!s.interactive || !s.strength) resetPointer();
      root.style.cssText = material(s);
      configureInput();
      if (changedQuality) resize();
      else {
        field?.configure(s, phone);
        paint();
      }
      schedule();
    },
    pause() {
      paused = true;
      clock();
    },
    resume() {
      paused = false;
      schedule();
    },
    replay() {
      phase = opening(s);
      resetPointer();
      paint();
      clock();
    },
    destroy() {
      destroyed = true;
      view.cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      doc.removeEventListener('visibilitychange', clock);
      reduce.removeEventListener('change', preference);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerdown', move);
      root.removeEventListener('pointerleave', leave);
      root.removeEventListener('pointercancel', leave);
      root.removeEventListener('pointerup', up);
      canvas.removeEventListener('webglcontextlost', loss);
      canvas.removeEventListener('webglcontextrestored', restore);
      field?.release();
      field = null;
      root.remove();
    },
  };
}
