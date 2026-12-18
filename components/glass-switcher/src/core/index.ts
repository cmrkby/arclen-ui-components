import { defaults, resolveSettings, labels, values, materials, type Settings } from './settings';
import { markup, buttons, variables } from './markup';
import { optics } from './lens';
export { defaults, resolveSettings, type Settings };

type Hooks = {
  name?: string;
  keys?: string[];
  value?: string;
  defaultValue?: string;
  onPosition?: (position: number, selection: number, dragging: boolean) => void;
  onValueChange?: (value: string) => void;
};
const clamp = (n: number, last: number) => Math.max(0, Math.min(n, last));
function opening(s: Settings, light: boolean) {
  return s.initial === 'auto' ? (light ? 0 : 1) : Number(s.initial) - 1;
}
export function render(input: unknown = {}, name = 'glass-switcher', hooks: Hooks = {}) {
  const s = resolveSettings(input),
    i = (hooks.keys ?? values).indexOf(hooks.value ?? hooks.defaultValue ?? '');
  return markup(
    s,
    hooks.name || name,
    i < 0 ? opening(s, s.tint.toLowerCase() === '#fafbff') : clamp(i, s.count - 1),
    hooks.keys,
  );
}

export function mount(host: HTMLElement, input: unknown = {}, hooks: Hooks = {}) {
  const doc = host.ownerDocument,
    win = doc.defaultView!,
    events = new win.AbortController();
  const listen = { signal: events.signal };
  let s = resolveSettings(input),
    keys = hooks.keys ?? values;
  const uid = 'gs-' + win.crypto.getRandomValues(new Uint32Array(2)).join('-');
  const name = hooks.name || host.dataset.radioName || uid;
  if (!host.querySelector(':scope > .aui-glass-switcher')) host.innerHTML = render(s, name, hooks);
  const root = host.querySelector<HTMLElement>(':scope > .aui-glass-switcher')!;
  const track = root.querySelector<HTMLElement>('.gs-track')!,
    thumb = root.querySelector<HTMLElement>('.gs-thumb')!;
  const reduce = win.matchMedia('(prefers-reduced-motion: reduce)'),
    light = win.matchMedia('(prefers-color-scheme: light)');
  const theme = () =>
    doc.documentElement.dataset.previewTheme ??
    doc.documentElement.dataset.dsTheme ??
    doc.documentElement.dataset.theme ??
    (light.matches ? 'light' : 'dark');
  const starting = () => {
    const requested = keys.indexOf(hooks.value ?? hooks.defaultValue ?? '');
    return requested >= 0 && requested < s.count ? requested : opening(s, theme() === 'light');
  };
  let selected = starting(),
    point = selected,
    velocity = 0,
    target = selected,
    frame = 0,
    last = 0;
  let active = true,
    paused = false,
    dead = false,
    chosen = false,
    resetIndex = selected;
  let pointer: { x: number; y: number; id: number; dragging: boolean; start: number; sample: number } | undefined;
  let suppress = false,
    font: HTMLLinkElement | undefined;
  const radios = () => Array.from(track.querySelectorAll('input'));
  const opticsChanged = optics(root);
  const running = () => !dead && active && !paused && !doc.hidden && s.animate && !reduce.matches;
  const rtl = () => win.getComputedStyle(track).direction === 'rtl';
  let sign = rtl() ? -1 : 1;
  function draw() {
    const end = s.count - 1;
    const speed = Math.tanh(velocity / 2.35);
    const amplitude = materials[s.material].stretch * s.stretch / 100;
    // The nose takes most of the extension. Taper it near either end so
    // the glass cannot leave the track, even on a fast multi-option flick.
    const room = Math.max(0, Math.min(point, end - point));
    const pull = Math.min(Math.abs(speed) * amplitude, room * 1.5);
    const grip = pointer?.dragging && running() ? 0.026 : 0;
    const offset = Math.min(end + 0.024, Math.max(-0.024, point)) + pull * speed * 0.27;
    const sweep = sign * (point / end - 0.5);
    thumb.style.setProperty('--gs-light-x', (35 + sweep * 38 + sign * speed * 20).toFixed(1) + '%');
    thumb.style.setProperty('--gs-light-angle', (151 + sweep * 38 + sign * speed * 18).toFixed(1) + 'deg');
    thumb.style.transform =
      'translate3d(' +
      (sign * offset * 100).toFixed(3) +
      '%,0,0) scale(' +
      (1 + pull - grip).toFixed(4) +
      ',' +
      (1 - 0.58 * pull - grip).toFixed(4) +
      ')';
    hooks.onPosition?.(clamp(point, end), selected, !!pointer?.dragging);
  }
  function settle() {
    win.cancelAnimationFrame(frame);
    frame = last = velocity = 0;
    point = target;
    draw();
  }
  // Analytic damped response in option widths. A new destination retains the
  // current position and velocity, including on a rapid direction change.
  function tick(now: number) {
    frame = 0;
    if (!running()) {
      settle();
      return;
    }
    const dt = Math.max(0, Math.min(0.12, (now - last) / s.duration));
    last = now;
    if (pointer?.dragging) {
      // Decay the deformation when the finger stops, without moving the grip.
      velocity *= Math.exp(-dt * s.duration / 48);
      if (Math.abs(velocity) < 0.018) velocity = 0;
      draw();
      if (velocity) frame = win.requestAnimationFrame(tick);
      return;
    }
    const x = point - target,
      a = 7.4,
      b = s.material === 'liquid' ? 6.1 : 4.8;
    const sin = Math.sin(b * dt),
      cos = Math.cos(b * dt),
      fade = Math.exp(-a * dt);
    point = target + fade * (x * cos + ((velocity + a * x) * sin) / b);
    velocity = fade * (velocity * cos - ((a * velocity + (a * a + b * b) * x) * sin) / b);
    if (Math.abs(point - target) < 0.001 && Math.abs(velocity) < 0.024) {
      settle();
      return;
    }
    draw();
    frame = win.requestAnimationFrame(tick);
  }
  function move(index: number, animate = true) {
    target = index;
    if (!animate || !running() || (Math.abs(point - index) < 0.0001 && !velocity)) {
      settle();
      return;
    }
    if (!frame) {
      last = win.performance.now();
      frame = win.requestAnimationFrame(tick);
    }
  }
  function paint(index: number, animate = true) {
    selected = index;
    root.dataset.choice = String(selected);
    root.dataset.tone = theme();
    radios().forEach((el, i) => {
      el.checked = i === index;
    });
    move(index, animate);
  }
  function choose(i: number, animate = true) {
    if (dead || s.disabled || i < 0 || i >= s.count) return;
    const changed = i !== selected;
    if (hooks.value === undefined) {
      chosen = true;
      paint(i, animate);
    } else paint(selected, animate);
    if (changed) hooks.onValueChange?.(keys[i]);
  }
  function sync(reset: boolean, animate: boolean) {
    root.setAttribute('aria-label', s.accessibleName);
    root.dataset.display = s.display;
    root.dataset.material = s.material;
    root.dataset.auto = String(s.followTheme);
    root.dataset.disabled = String(s.disabled);
    root.dataset.drag = String(s.drag);
    for (const [k, v] of Object.entries(variables(s))) root.style.setProperty(k, v);
    if (radios().length !== s.count) {
      const focused = track.contains(doc.activeElement);
      for (const el of track.querySelectorAll('.gs-option')) el.remove();
      track.insertAdjacentHTML('beforeend', buttons(s, selected, name, keys));
      if (focused) radios()[clamp(selected, s.count - 1)].focus({ preventScroll: true });
    }
    const copy = labels(s);
    if (reset) {
      chosen = false;
      resetIndex = starting();
    }
    const forced = hooks.value !== undefined;
    const next = forced || reset ? starting() : clamp(selected, s.count - 1);
    radios().forEach((el, i) => {
      el.name = name;
      el.value = keys[i];
      el.disabled = s.disabled;
      el.defaultChecked = i === resetIndex;
      el.setAttribute('aria-label', copy[i]);
      el.parentElement!.querySelector('.gs-label')!.textContent = copy[i];
    });
    const family = s.display === 'icons' ? '' : s.googleFont;
    if ((font?.dataset.family ?? '') !== family) {
      font?.remove();
      font = undefined;
      if (family) {
        font = doc.createElement('link');
        font.rel = 'stylesheet';
        font.dataset.family = family;
        font.href = 'https://fonts.googleapis.com/css2?' + new URLSearchParams({ family, display: 'swap' });
        doc.head.append(font);
      }
    }
    if (animate || next !== selected || !frame) paint(next, animate);
    else
      radios().forEach((el, i) => {
        el.checked = i === selected;
      });
    opticsChanged(s.refraction * materials[s.material].bend);
  }
  function environment() {
    if (dead) return;
    const canMove = running();
    root.dataset.still = String(!canMove);
    if (!canMove) {
      if (!active || paused || doc.hidden) {
        pointer = undefined;
        delete root.dataset.pressed;
      }
      target = selected;
      settle();
    }
  }
  function follow() {
    root.dataset.tone = theme();
    if (!chosen && hooks.value === undefined && hooks.defaultValue === undefined && s.initial === 'auto') {
      resetIndex = starting();
      radios().forEach((radio, i) => {
        radio.defaultChecked = i === resetIndex;
      });
      paint(resetIndex, false);
    }
  }
  function cancel() {
    if (!pointer) return;
    pointer = undefined;
    delete root.dataset.pressed;
    move(selected);
  }
  track.addEventListener(
    'pointerdown',
    (e) => {
      if (s.disabled || !e.isPrimary || e.button !== 0) return;
      suppress = false;
      const i = radios().indexOf(e.target as HTMLInputElement);
      if (i < 0) return;
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, start: i, sample: win.performance.now(), dragging: false };
      if (s.drag) (e.target as HTMLInputElement).setPointerCapture?.(e.pointerId);
      if (i === selected) root.dataset.pressed = '';
    },
    listen,
  );
  track.addEventListener(
    'pointermove',
    (e) => {
      if (!pointer || e.pointerId !== pointer.id || !s.drag || s.disabled) return;
      const dx = e.clientX - pointer.x,
        dy = e.clientY - pointer.y;
      if (!pointer.dragging) {
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 5) {
          cancel();
          return;
        }
        if (Math.abs(dx) < 5) return;
        pointer.dragging = true;
        delete root.dataset.pressed;
      }
      const rect = track.getBoundingClientRect();
      const fraction =
        sign === 1 ? (e.clientX - rect.left) / rect.width : (rect.right - e.clientX) / rect.width;
      const to =
        pointer.start === selected
          ? selected + (sign * dx * s.count) / rect.width
          : fraction * s.count - 0.5;
      const next = clamp(to, s.count - 1);
      const now = win.performance.now();
      const elapsed = Math.max(5, now - pointer.sample);
      pointer.sample = now;
      const speed = Math.max(-5, Math.min(5, ((next - point) * s.duration) / elapsed));
      velocity = running() ? velocity + (speed - velocity) * (1 - Math.exp(-elapsed / 19)) : 0;
      target = point = next;
      draw();
      if (velocity && !frame) {
        last = now;
        frame = win.requestAnimationFrame(tick);
      }
    },
    listen,
  );
  track.addEventListener(
    'pointerup',
    (e) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      const drag = pointer.dragging;
      pointer = undefined;
      delete root.dataset.pressed;
      if (!drag) return;
      suppress = true;
      // Keep just enough momentum to roll into the nearest slot.
      velocity = Math.max(-1.6, Math.min(1.6, velocity));
      const index = Math.round(point),
        radio = radios()[index];
      radio.focus({ preventScroll: true });
      if (index === selected) paint(index);
      else radio.click();
    },
    listen,
  );
  track.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail > 0) {
        e.preventDefault();
        suppress = false;
      }
    },
    listen,
  );
  track.addEventListener('pointercancel', cancel, listen);
  track.addEventListener(
    'lostpointercapture',
    () => {
      if (pointer) cancel();
    },
    listen,
  );
  track.addEventListener(
    'change',
    (e) => {
      const radio = e.target as HTMLInputElement;
      choose(radios().indexOf(radio), !radio.matches(':focus-visible'));
    },
    listen,
  );
  track.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && pointer) {
        suppress = true;
        cancel();
        return;
      }
      if (e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      const el = radios()[e.key === 'Home' ? 0 : s.count - 1];
      el.focus({ preventScroll: true });
      el.click();
    },
    listen,
  );
  function replay() {
    if (dead) return;
    chosen = false;
    pointer = undefined;
    delete root.dataset.pressed;
    const end = starting();
    resetIndex = end;
    if (end === selected && running() && !s.disabled) {
      point = end === s.count - 1 ? end - 1 : end + 1;
      velocity = 0;
      draw();
    }
    paint(end);
  }
  radios()[0].form?.addEventListener(
    'reset',
    (e) => {
      win.queueMicrotask(() => {
        if (!dead && !e.defaultPrevented) {
          chosen = false;
          paint(starting(), false);
        }
      });
    },
    listen,
  );
  const size = new win.ResizeObserver(() => {
    sign = rtl() ? -1 : 1;
    draw();
    opticsChanged(s.refraction * materials[s.material].bend);
  });
  const observer = new win.IntersectionObserver((es) => {
    active = es[es.length - 1].isIntersecting;
    environment();
  });
  const scheme = new win.MutationObserver(follow);
  scheme.observe(doc.documentElement, {
    attributes: true,
    attributeFilter: ['data-preview-theme', 'data-ds-theme', 'data-theme'],
  });
  size.observe(root);
  size.observe(thumb);
  observer.observe(root);
  light.addEventListener('change', follow, listen);
  reduce.addEventListener('change', environment, listen);
  doc.addEventListener('visibilitychange', environment, listen);
  win.addEventListener(
    'blur',
    () => {
      if (pointer) cancel();
    },
    listen,
  );
  sync(true, false);
  root.dataset.ready = '';
  environment();
  return {
    update(patch: unknown) {
      if (dead) return;
      const next = resolveSettings(patch, s);
      const reset = s.initial !== next.initial || s.count !== next.count;
      const changed = reset || (hooks.value !== undefined && keys[selected] !== hooks.value);
      s = next;
      keys = hooks.keys ?? values;
      if (pointer) cancel();
      // A controlled parent echoes the value after the native change event.
      // Keep keyboard focus and the selection on the same option during that update.
      sync(reset, changed && !radios().some((radio) => radio.matches(':focus-visible')));
      environment();
    },
    replay,
    pause() {
      paused = true;
      environment();
    },
    resume() {
      paused = false;
      environment();
    },
    destroy() {
      if (dead) return;
      dead = true;
      win.cancelAnimationFrame(frame);
      events.abort();
      observer.disconnect();
      size.disconnect();
      scheme.disconnect();
      font?.remove();
      root.remove();
    },
  };
}
