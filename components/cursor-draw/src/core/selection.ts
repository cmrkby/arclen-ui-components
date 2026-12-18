import type { Settings } from './settings';

const minimum = 0.7;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export function snapScale(scale: number, max: number, width: number) {
  const value = clamp(scale, minimum, max);
  const stop = Math.round(value * 8) / 8;
  return stop >= minimum && stop <= max && Math.abs(value - stop) * width <= 7 ? stop : value;
}

export const corners = ['ne', 'nw', 'se', 'sw'] as const;
type Corner = (typeof corners)[number];
type Box = { x: number; y: number; scale: number };
type Bounds = { left: number; top: number; right: number; bottom: number };
const initial: Box = { x: 0, y: 0, scale: 1 };

// x and y are the top left offset in fractions of the unscaled frame.
// Save both offsets with the size so handing off between corners never jumps.
export function resizeFrom(box: Box, corner: Corner, scale: number): Box {
  const delta = box.scale - scale;
  return {
    x: box.x + (corner[1] === 'w' ? delta : 0),
    y: box.y + (corner[0] === 'n' ? delta : 0),
    scale,
  };
}

export function cornerLimit(box: Box, corner: Corner, bounds: Bounds) {
  const across = corner[1] === 'w' ? box.x + box.scale - bounds.left : bounds.right - box.x;
  const down = corner[0] === 'n' ? box.y + box.scale - bounds.top : bounds.bottom - box.y;
  return Math.max(box.scale, Math.min(1.5, across, down));
}

// Signed diagonals keep the aspect ratio constant even on a horizontal drag.
export function dragScale(
  start: number,
  dx: number,
  dy: number,
  w: number,
  h: number,
  corner: Corner = 'ne',
) {
  const x = corner[1] === 'w' ? -w : w;
  const y = corner[0] === 'n' ? -h : h;
  return start + (dx * x + dy * y) / (w * w + h * h);
}

function transform(box: Box) {
  return `translate(${box.x * 100}%, ${box.y * 100}%) scale(${box.scale})`;
}

// Redistribute unused outer padding once, never during a drag. Reserve the
// dimension badge and leave the links and label stationary as the type grows.
function measureBounds(
  frame: HTMLElement,
  width: number,
  height: number,
  tag: HTMLElement | null,
): Bounds {
  const stage = frame.closest<HTMLElement>('.aui-cursor-draw')!;
  const rect = frame.getBoundingClientRect();
  const bounds = stage.getBoundingClientRect();
  const zoom = rect.width / width || 1;
  const label = stage.querySelector('.cd-label')?.getBoundingClientRect();
  const description = stage.querySelector('.cd-description')?.getBoundingClientRect();
  const links = stage.querySelector('.cd-actions')?.getBoundingClientRect();
  const left = Math.max(0, (rect.left - bounds.left) / zoom - 24);
  const right = Math.max(0, (bounds.right - rect.right) / zoom - 24);
  const above = (rect.top - (label?.bottom ?? bounds.top)) / zoom;
  const below = (((description ?? links)?.top ?? bounds.bottom) - rect.bottom) / zoom;
  const topGap = label ? 16 : 24;
  const bottomGap = tag ? tag.offsetHeight + 26 : 24;
  // A pull on each side reaches 150% without oversized gaps at rest.
  const room = height * Math.min(0.25, left / width, right / width);
  const upper = label ? Math.max(0, (label.top - bounds.top) / zoom - 16) : 0;
  const lower = Math.max(
    0,
    (bounds.bottom - ((links ?? description)?.bottom ?? bounds.bottom)) / zoom - 16,
  );
  const up = clamp(room + topGap - above, 0, upper);
  const down = clamp(room + bottomGap - below, 0, lower);
  stage.style.setProperty('--cd-lift', -up + 'px');
  stage.style.setProperty('--cd-drop', down + 'px');
  return {
    left: -left / width,
    right: 1 + right / width,
    top: -Math.max(0, above + up - topGap) / height,
    bottom: 1 + Math.max(0, below + down - bottomGap) / height,
  };
}

export type Selection = ReturnType<typeof selection>;

export function selection(
  frame: HTMLElement,
  s: Settings,
  width: number,
  height: number,
  animate: boolean,
  stopDraw: () => void,
) {
  const doc = frame.ownerDocument,
    win = doc.defaultView!;
  const heading = frame.querySelector('h1')!;
  const tag = frame.querySelector<HTMLElement>('.cd-measure');
  const grips = Array.from(frame.querySelectorAll<HTMLElement>('.cd-grip'));
  const slider = grips[0];
  const guides = frame.querySelector<HTMLElement>('.cd-guides')!;
  const stage = frame.closest<HTMLElement>('.aui-cursor-draw')!;
  if (tag) tag.textContent = `${Math.round(width)} × ${Math.round(height)}`;
  const bounds = slider
    ? measureBounds(frame, width, height, tag)
    : { left: 0, top: 0, right: 1, bottom: 1 };
  const maximum = Math.min(1.5, bounds.right - bounds.left, bounds.bottom - bounds.top);
  const weightable =
    s.font === 'geist' &&
    !s.googleFont &&
    heading.offsetHeight < parseFloat(frame.style.fontSize) * (s.secondLine ? 2.4 : 1.4);
  const events = new win.AbortController();
  const options = { signal: events.signal };
  let lastSample: number | undefined;
  let box = initial,
    busy = false,
    suspended = false,
    tick = 0;
  let clock: Animation | undefined, release: Animation | undefined, flash: Animation | undefined;
  let drag:
    | {
        id: number;
        x: number;
        y: number;
        origin: Box;
        corner: Corner;
        grip: HTMLElement;
        limit: number;
        pixels: number;
        moved: boolean;
        threshold: number;
      }
    | undefined;

  function show(scale: number) {
    // Projected pointer coordinates can put a half-pixel tie just below .5.
    const w = Math.round(width * scale + 1e-6),
      h = Math.round(height * scale + 1e-6);
    const text = `${w} × ${h}`;
    if (tag && tag.textContent !== text) tag.textContent = text;
    if (weightable) {
      // Keep the approved final width. Only vary weight while the type is smaller.
      const weight = Math.max(100, s.weight - Math.round(200 * clamp((1 - scale) / 0.153, 0, 1)));
      heading.style.fontWeight = String(weight);
    }
    frame.style.setProperty('--cd-inverse', String(1 / scale));
    if (slider && !clock) {
      slider.setAttribute('aria-valuenow', String(Math.round(100 * box.scale)));
      slider.setAttribute('aria-valuetext', `${Math.round(100 * box.scale)}%, ${w} by ${h} pixels`);
    }
  }

  function stopTick() {
    if (tick) win.cancelAnimationFrame(tick);
    tick = 0;
  }
  // The frame transform is the single source of truth, including the overshoot.
  function sample() {
    tick = 0;
    const effect = release ?? clock;
    if (!effect || suspended) return;
    const done = effect.playState === 'finished';
    const progress = Number(effect.effect?.getComputedTiming().progress ?? 0);
    const elapsed = clock ? (progress * (s.duration + (s.repeat ? 1820 : 0))) / s.duration : 1;
    if (slider) frame.toggleAttribute('data-drawing', elapsed < 0.94);
    if (done) {
      if (release) {
        release.cancel();
        release = undefined;
        show(box.scale);
      } else show(1);
      return;
    }
    // During the trace and hold there is no change in size.
    const scale = frame.closest('[data-draw-aim]')
      ? 1
      : release
        ? undefined
        : elapsed <= 0.68
          ? 100 / s.expand
          : elapsed >= 0.92 && elapsed < 1 + 1500 / s.duration
            ? 1
            : undefined;
    if (scale === undefined || lastSample !== scale) {
      const transform = scale === undefined ? win.getComputedStyle(frame).transform : 'none';
      const actual = scale ?? (transform === 'none' ? 1 : new win.DOMMatrixReadOnly(transform).a);
      show(actual);
      lastSample = scale;
    }
    tick = win.requestAnimationFrame(sample);
  }

  function takeOver() {
    stopTick();
    stopDraw();
    clock = undefined;
    release?.cancel();
    release = undefined;
    busy = true;
    frame.dataset.manual = '';
    delete frame.dataset.drawing;
  }
  function apply(next: Box, smooth = false) {
    const before = box;
    takeOver();
    box = next;
    frame.style.transform = transform(box);
    show(box.scale);
    if (smooth && animate && !suspended && Math.abs(before.scale - box.scale) > 0.0002) {
      release = frame.animate([{ transform: transform(before) }, { transform: transform(box) }], {
        duration: 185,
        easing: 'cubic-bezier(.19,.9,.24,1.07)',
      });
      sample();
    }
  }
  // A viewport or font change may have reduced the usable area.
  function fitBox(next: Box): Box {
    const scale = clamp(next.scale, minimum, maximum);
    return {
      x: clamp(next.x, bounds.left, bounds.right - scale),
      y: clamp(next.y, bounds.top, bounds.bottom - scale),
      scale,
    };
  }
  function toggle(corner: Corner) {
    apply(box.scale > 0.93 ? resizeFrom(box, corner, 0.85) : initial, true);
  }
  function hint() {
    if (!animate || suspended) return;
    flash?.cancel();
    flash = guides.animate([{ opacity: 0.65 }, { opacity: 0.65, offset: 0.23 }, { opacity: 0 }], {
      duration: 320,
      easing: 'ease-out',
    });
  }
  function finish(cancelled: boolean) {
    if (!drag) return;
    const prev = drag;
    drag = undefined;
    delete prev.grip.dataset.held;
    delete frame.dataset.pulling;
    delete frame.dataset.aligned;
    if (prev.grip.hasPointerCapture(prev.id)) prev.grip.releasePointerCapture(prev.id);
    if (cancelled) {
      apply(prev.origin);
      return;
    }
    if (!prev.moved) {
      toggle(prev.corner);
      hint();
      return;
    }
    const target = snapScale(box.scale, prev.limit, width);
    apply(resizeFrom(prev.origin, prev.corner, target), true);
    if (Math.abs(target * 8 - Math.round(target * 8)) < 0.00001) hint();
  }
  function press(e: PointerEvent) {
    if (!slider || drag || !e.isPrimary || e.button !== 0) return;
    const grip = e.currentTarget as HTMLElement;
    const corner = grip.dataset.corner as Corner;
    e.preventDefault();
    flash?.cancel();
    apply(box);
    grip.setPointerCapture(e.pointerId);
    slider.focus({ preventScroll: true });
    frame.dataset.corner = corner;
    grip.dataset.held = '';
    frame.dataset.pulling = '';
    drag = {
      id: e.pointerId,
      grip,
      corner,
      limit: cornerLimit(box, corner, bounds),
      x: e.clientX,
      y: e.clientY,
      origin: box,
      pixels: frame.getBoundingClientRect().width / (width * box.scale),
      moved: false,
      threshold: e.pointerType === 'touch' ? 10 : 2,
    };
  }
  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < drag.threshold) return;
    drag.moved = true;
    const { origin, corner, limit, pixels } = drag;
    const proposed = dragScale(origin.scale, dx / pixels, dy / pixels, width, height, corner);
    const raw = clamp(proposed, minimum, limit);
    const snapped = snapScale(raw, limit, width);
    const aligned = snapped !== raw || Math.abs(raw * 8 - Math.round(raw * 8)) < 0.001;
    frame.toggleAttribute('data-aligned', aligned);
    apply(resizeFrom(origin, corner, raw + (snapped - raw) * 0.45));
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape' && drag) {
      e.preventDefault();
      e.stopPropagation();
      finish(true);
      return;
    }
    if (drag || e.metaKey || e.ctrlKey || e.altKey) return;
    const step = e.shiftKey ? 0.05 : 0.01;
    const sizes: Record<string, number> = {
      ArrowRight: box.scale + step,
      ArrowUp: box.scale + step,
      ArrowLeft: box.scale - step,
      ArrowDown: box.scale - step,
      Home: minimum,
      End: maximum,
      PageUp: box.scale + 0.1,
      PageDown: box.scale - 0.1,
      Enter: 1,
      ' ': box.scale > 0.93 ? 0.85 : 1,
    };
    if (!Object.hasOwn(sizes, e.key)) return;
    e.preventDefault();
    delete frame.dataset.corner;
    const scale = clamp(Math.round(sizes[e.key] * 100) / 100, minimum, maximum);
    if (e.key === 'Enter' || (e.key === ' ' && scale === 1)) apply(initial);
    else apply(fitBox(resizeFrom(box, 'ne', scale)));
  }
  for (const grip of grips) {
    grip.addEventListener('pointerdown', press, options);
    grip.addEventListener('pointermove', move, options);
    grip.addEventListener(
      'pointerup',
      (e) => {
        if (drag?.id === e.pointerId) finish(false);
      },
      options,
    );
    for (const event of ['pointercancel', 'lostpointercapture'] as const)
      grip.addEventListener(
        event,
        (e) => {
          if (drag?.id === e.pointerId) finish(true);
        },
        options,
      );
  }
  if (slider) {
    slider.setAttribute('aria-valuemin', String(minimum * 100));
    slider.setAttribute('aria-valuemax', String(Math.round(maximum * 100)));
    slider.addEventListener('keydown', key, options);
    slider.addEventListener(
      'focus',
      () => {
        if (clock) apply(initial);
      },
      options,
    );
    slider.addEventListener(
      'blur',
      () => {
        finish(true);
        delete frame.dataset.corner;
      },
      options,
    );
    slider.addEventListener(
      'click',
      (e) => {
        if (e.detail === 0 && !drag) toggle('ne');
      },
      options,
    );
    win.addEventListener('blur', () => finish(true), options);
  }
  show(1);
  return {
    manual: () => (busy ? box : undefined),
    restore: (saved: Box) => apply(fitBox(saved)),
    follow(animation: Animation) {
      clock = animation;
      sample();
    },
    suspend(next: boolean) {
      if (next === suspended) return;
      suspended = next;
      if (next) {
        finish(true);
        stopTick();
        release?.pause();
        flash?.cancel();
      } else {
        release?.play();
        sample();
      }
    },
    destroy() {
      events.abort();
      stopTick();
      if (drag) delete drag.grip.dataset.held;
      if (drag?.grip.hasPointerCapture(drag.id)) drag.grip.releasePointerCapture(drag.id);
      release?.cancel();
      flash?.cancel();
      stage.style.removeProperty('--cd-lift');
      stage.style.removeProperty('--cd-drop');
      for (const key of ['manual', 'pulling', 'aligned', 'corner', 'drawing']) delete frame.dataset[key];
      frame.style.removeProperty('--cd-inverse');
    },
  };
}
