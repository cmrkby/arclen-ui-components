import { resolveSettings } from './settings';
import { ink, markup } from './view';
export { defaults, resolveSettings, type Settings } from './settings';
export function render(input: unknown = {}) {
  return markup(resolveSettings(input));
}

// Exact damped oscillator. Changing the destination leaves velocity continuous.
export function step(position: number, velocity: number, goal: number, dt: number) {
  const x = position - goal,
    decay = Math.exp(-4.98 * dt);
  const a = Math.cos(6.64 * dt),
    b = Math.sin(6.64 * dt) / 6.64;
  return {
    position: goal + decay * (x * a + (velocity + 4.98 * x) * b),
    velocity: decay * (velocity * a - (68.89 * x + 4.98 * velocity) * b),
  };
}
export function mount(host: HTMLElement, input: unknown = {}) {
  const doc = host.ownerDocument,
    win = doc.defaultView!;
  const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)'),
    scheme = win.matchMedia?.('(prefers-color-scheme: light)');
  const abort = new win.AbortController(),
    opts = { signal: abort.signal };
  let settings = resolveSettings(input),
    root: HTMLElement,
    font: HTMLLinkElement | undefined;
  let paused = false,
    visible = true,
    dead = false,
    frame = 0,
    last = 0,
    timer: number | undefined;
  let over = -1,
    focus = -1,
    muted = -1,
    example = -1,
    hovering = false;
  const pinned = new Set<number>();
  type Part = { tile: HTMLElement; position: number; velocity: number; goal: number; age: number };
  let parts: Part[] = [];
  const stopped = () => dead || paused || !visible || doc.hidden;
  const still = () => !settings.animate || !!motion?.matches;
  function theme() {
    const d = doc.documentElement.dataset;
    const light =
      (d.previewTheme || d.dsTheme || d.theme || (scheme?.matches ? 'light' : 'dark')) === 'light';
    const color = settings.followTheme ? (light ? '#ffffff' : '#000000') : settings.ground;
    root.style.setProperty('--fc-ground', color);
    root.style.setProperty('--fc-focus', ink(color));
  }
  function draw(part: Part) {
    part.tile.style.setProperty('--fc-p', String(+part.position.toFixed(5)));
  }
  function cancel() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = last = 0;
  }
  function tick(time: number) {
    frame = 0;
    if (stopped()) return;
    const dt = (last ? Math.max(0, time - last) : 16) / settings.duration;
    last = time;
    let active = false;
    for (const p of parts) {
      if (p.position === p.goal && p.velocity === 0) continue;
      p.age += dt;
      if (p.age >= 1.08) {
        p.position = p.goal;
        p.velocity = 0;
        p.tile.removeAttribute('data-moving');
      } else {
        Object.assign(p, step(p.position, p.velocity, p.goal, dt));
        active = true;
      }
      draw(p);
    }
    if (active) frame = win.requestAnimationFrame(tick);
    else last = 0;
  }
  function settle() {
    const instant = still();
    const running = !instant && !stopped();
    let active = false;
    for (const [i, p] of parts.entries()) {
      const show =
        settings.openAll || pinned.has(i) || i === example || (i !== muted && (i === focus || i === over));
      if (Number(show) !== p.goal) {
        p.goal = Number(show);
        p.age = 0;
        p.tile.toggleAttribute('data-open', show);
        if (p.tile.tagName === 'BUTTON') p.tile.setAttribute('aria-expanded', String(show));
      }
      if (instant) {
        p.position = p.goal;
        p.velocity = 0;
        draw(p);
      }
      const moving = running && (p.position !== p.goal || p.velocity !== 0);
      p.tile.toggleAttribute('data-moving', moving);
      if (moving) active = true;
    }
    if (!active) cancel();
    else if (!frame) frame = win.requestAnimationFrame(tick);
  }
  function sync() {
    if (dead) return;
    win.clearTimeout(timer);
    const cycling =
      settings.autoPlay && !settings.openAll && !still() && !hovering && focus < 0 && !pinned.size;
    if (!cycling) example = -1;
    else if (!stopped()) {
      if (example === -1) example = 0;
      timer = win.setTimeout(() => {
        example = parts.length === 1 ? (example === 0 ? -2 : 0) : (example + 1) % parts.length;
        sync();
      }, settings.duration + 760);
    }
    settle();
  }
  function paint() {
    cancel();
    over = focus = muted = example = -1;
    hovering = false;
    pinned.clear();
    if (font?.dataset.family !== settings.googleFont) {
      font?.remove();
      font = undefined;
      if (settings.googleFont) {
        font = doc.createElement('link');
        font.rel = 'stylesheet';
        font.dataset.family = settings.googleFont;
        font.href =
          'https://fonts.googleapis.com/css2?family=' +
          encodeURIComponent(settings.googleFont) +
          '&display=swap';
        doc.head.append(font);
      }
    }
    host.innerHTML = markup(settings);
    root = host.firstElementChild as HTMLElement;
    parts = Array.from(root.querySelectorAll<HTMLElement>('.fc-tile'), (tile) => ({
      tile,
      position: 0,
      velocity: 0,
      goal: 0,
      age: 0,
    }));
    if (!still()) for (const p of parts) draw(p);
    theme();
    sync();
  }
  const indexOf = (node: EventTarget | null) =>
    parts.findIndex((p) => node instanceof win.Node && p.tile.contains(node));
  const clearLight = () => parts[over]?.tile.style.removeProperty('--fc-lit');
  function pointer(e: PointerEvent) {
    if (e.pointerType === 'touch' || stopped()) return;
    let i = indexOf(e.target);
    // The catalogue forwards scaled thumbnail coordinates to the host.
    if (e.target === host)
      i = parts.findIndex(({ tile }) => {
        const r = tile.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
      });
    if (i !== over || !hovering) {
      clearLight();
      over = i;
      hovering = true;
      muted = -1;
      sync();
    }
    if (i < 0 || !settings.rim || still()) return;
    const { tile } = parts[i],
      r = tile.getBoundingClientRect();
    tile.style.setProperty('--fc-lit', '1');
    tile.style.setProperty('--fc-lx', e.clientX - r.left + 'px');
    tile.style.setProperty('--fc-ly', e.clientY - r.top + 'px');
  }
  host.addEventListener('pointermove', pointer, opts);
  host.addEventListener('pointerover', pointer, opts);
  host.addEventListener(
    'pointerleave',
    () => {
      clearLight();
      hovering = false;
      over = muted = -1;
      sync();
    },
    opts,
  );
  host.addEventListener(
    'focusin',
    (e) => {
      focus = indexOf(e.target);
      muted = -1;
      sync();
    },
    opts,
  );
  host.addEventListener(
    'focusout',
    () => {
      focus = muted = -1;
      sync();
    },
    opts,
  );
  host.addEventListener(
    'click',
    (e) => {
      const i = indexOf(e.target);
      if (i < 0 || parts[i].tile.tagName === 'A' || settings.openAll) return;
      if (pinned.has(i)) {
        pinned.delete(i);
        muted = i;
      } else {
        pinned.add(i);
        muted = -1;
      }
      sync();
    },
    opts,
  );
  host.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return;
      const i = indexOf(e.target);
      pinned.delete(i);
      muted = i;
      sync();
    },
    opts,
  );
  const themes = new win.MutationObserver(theme);
  themes.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ['data-preview-theme', 'data-ds-theme', 'data-theme'],
  });
  const viewport = win.IntersectionObserver
    ? new win.IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
      })
    : undefined;
  viewport?.observe(host);
  doc.addEventListener('visibilitychange', sync, opts);
  motion?.addEventListener(
    'change',
    () => {
      clearLight();
      sync();
    },
    opts,
  );
  scheme?.addEventListener('change', theme, opts);
  paint();
  return {
    update(patch: unknown) {
      if (dead) return;
      const next = resolveSettings(patch, settings);
      if (JSON.stringify(settings) === JSON.stringify(next)) return;
      settings = next;
      paint();
    },
    replay() {
      if (!dead) paint();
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
      cancel();
      win.clearTimeout(timer);
      abort.abort();
      viewport?.disconnect();
      themes.disconnect();
      font?.remove();
      host.replaceChildren();
      parts = [];
    },
  };
}
