import { brush, glowSpace, outline, pad, paint, shortest, wrap } from './light';
import { example, renderFrame, variables } from './content';
import { resolveSettings, strokeWidth } from './settings';
export { defaults, resolveSettings, type Settings } from './settings';

export function render(input: unknown = {}) {
  const s = resolveSettings(input);
  return renderFrame(s, '<div class="bb-slot" data-example>' + example(s) + '</div>');
}

export function mount(host: HTMLElement, input: unknown = {}) {
  let s = resolveSettings(input);
  const doc = host.ownerDocument,
    win = doc.defaultView!;
  const owned = !host.classList.contains('aui-border-beam');
  const child = host.querySelector<HTMLElement>(':scope > [data-beam-content]');
  if (owned && !host.querySelector(':scope > .aui-border-beam')) {
    if (child) child.remove();
    host.innerHTML = render(s);
  }
  const root = owned ? host.querySelector<HTMLElement>(':scope > .aui-border-beam')! : host;
  const slot = root.querySelector<HTMLElement>(':scope > .bb-slot')!;
  if (child && owned) {
    slot.removeAttribute('data-example');
    slot.replaceChildren(child);
  }
  const light = root.querySelector<HTMLElement>(':scope > .bb-light')!;
  const media = win.matchMedia('(prefers-reduced-motion: reduce)');
  const events = new win.AbortController();
  const options = { signal: events.signal };
  const layers = ['rim', 'near', 'far'].map((name) => {
    const canvas = doc.createElement('canvas');
    canvas.className = 'bb-' + name;
    return canvas;
  });
  const contexts = layers.map((c) => c.getContext('2d')).filter((c) => c !== null);
  const drawable = contexts.length === 3 && typeof contexts[0].roundRect === 'function';
  if (drawable) {
    const glow = doc.createElement('div');
    glow.className = 'bb-glow';
    glow.append(layers[1], layers[2]);
    light.replaceChildren(layers[0], glow);
  }
  let shape = outline(1, 1, 0, 0),
    sample = brush(s);
  let width = 0,
    height = 0,
    bleedX = 0,
    bleedY = 0,
    scale = 0;
  let paused = false,
    visible = true,
    dead = false,
    over = false,
    focus = root.contains(doc.activeElement);
  let frame = 0,
    last = 0,
    progress = 0,
    press = 0,
    aim = 0;
  let font: HTMLLinkElement | undefined;
  const pulse = () => s.mode === 'inner' || s.mode === 'outer';
  const still = () => media.matches || !s.playing;
  const active = () =>
    s.trigger === 'always' ||
    (s.trigger === 'hover' && (over || focus)) ||
    (s.trigger === 'focus' && focus) ||
    (s.trigger === 'press' && press > 0);
  let opacity = Number(active());
  const origin = () => (pulse() ? 0.5 : s.mode === 'line' ? 0.205 : 0.328);
  const canRun = () =>
    drawable && !dead && visible && !paused && !doc.hidden && !still() && width > 0 && height > 0;
  function draw() {
    if (!drawable || dead || !width || !height) return;
    const phase = origin() + progress;
    paint(contexts, shape, sample, s, phase, bleedX, bleedY);
    light.dataset.ready = '';
  }
  function show() {
    light.style.opacity = String(opacity);
  }
  function sync() {
    if (dead) return;
    if (still()) {
      opacity = Number(active());
      show();
    }
    if (canRun() && (active() || opacity > 0)) {
      if (!frame) frame = win.requestAnimationFrame(tick);
    } else {
      win.cancelAnimationFrame(frame);
      frame = last = 0;
    }
  }
  function tick(now: number) {
    frame = 0;
    if (!canRun()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const duration = pulse() ? 2.8 : s.mode === 'line' ? 3.35 : Math.max(1.9, shape.perimeter / 178);
    const step = (dt * s.speed) / (duration * 100);
    press = Math.max(0, press - step);
    const target = Number(active());
    if (opacity !== target) {
      opacity += (target - opacity) * (1 - Math.exp(-dt * (target ? 23 : 18)));
      if (Math.abs(opacity - target) < 0.005) opacity = target;
      show();
    }
    const follow = s.track && over && s.mode === 'travel' && s.trigger !== 'press';
    if (follow) {
      const current = origin() + progress;
      progress = wrap(progress + shortest(current, aim) * (1 - Math.exp(-dt * 14)));
    } else progress = wrap(progress + step * (s.reverse ? -1 : 1));
    draw();
    sync();
  }
  function measure() {
    if (dead || !drawable) return;
    const w = root.offsetWidth,
      h = root.offsetHeight;
    const dpr = Math.min(3, Math.max(2, win.devicePixelRatio || 1));
    const box = root.getBoundingClientRect();
    const page = doc.documentElement;
    const x = glowSpace(s.falloff, page.clientWidth - box.right);
    const y = glowSpace(s.falloff, page.scrollHeight - win.scrollY - box.bottom);
    if (w !== width || h !== height || dpr !== scale || x !== bleedX || y !== bleedY) {
      width = w;
      height = h;
      scale = dpr;
      bleedX = x;
      bleedY = y;
      light.style.setProperty('--bb-bleed-x', x + 'px');
      light.style.setProperty('--bb-bleed-y', y + 'px');
      layers.forEach((canvas, i) => {
        const cw = w + 2 * (pad + (i ? x : 0));
        const ch = h + 2 * (pad + (i ? y : 0));
        const ratio = Math.min(i ? 1 : dpr, 4096 / Math.max(cw, ch), Math.sqrt(3000000 / (cw * ch)));
        canvas.width = Math.max(1, Math.round(cw * ratio));
        canvas.height = Math.max(1, Math.round(ch * ratio));
        const ctx = contexts[i];
        ctx.scale(canvas.width / cw, canvas.height / ch);
        if (i) ctx.translate(x, y);
      });
    }
    shape = outline(w, h, s.radius, strokeWidth(s));
    draw();
    sync();
  }
  function updateExample() {
    if (!slot.hasAttribute('data-example')) return;
    const el = slot.firstElementChild;
    if (!el?.classList.contains('bb-' + s.example)) slot.innerHTML = example(s);
    else if (s.example === 'field') {
      const field = slot.querySelector('input')!;
      field.placeholder = s.placeholder;
      field.setAttribute('aria-label', s.placeholder);
      slot.querySelector('button')!.hidden = !field.value;
    } else {
      const card = s.example === 'card';
      slot.querySelector('input')!.setAttribute('aria-label', card ? 'Save ' + s.title : s.label);
      const labels = slot.querySelector(card ? '.bb-caption' : '.bb-labels')!.children;
      labels[0].textContent = card ? s.title : s.label;
      labels[1].textContent = card ? s.subtitle : s.savedLabel;
    }
    if ((font?.dataset.family ?? '') !== s.googleFont) {
      font?.remove();
      font = undefined;
      if (s.googleFont) {
        font = doc.createElement('link');
        font.rel = 'stylesheet';
        font.dataset.family = s.googleFont;
        font.href =
          'https://fonts.googleapis.com/css2?' +
          new URLSearchParams({ family: s.googleFont, display: 'swap' });
        doc.head.append(font);
      }
    }
  }
  function apply() {
    root.dataset.mode = s.mode;
    root.dataset.auto = String(s.followTheme);
    root.dataset.trigger = s.trigger;
    for (const [key, value] of Object.entries(variables(s))) root.style.setProperty(key, value);
    sample = brush(s);
    updateExample();
    show();
    measure();
  }
  function replay() {
    if (dead) return;
    progress = 0;
    last = 0;
    press = s.trigger === 'press' && !still() ? 1 : 0;
    opacity = Number(active());
    show();
    draw();
    sync();
  }
  function move(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    const b = root.getBoundingClientRect();
    const x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2;
    over = Math.abs(x) <= b.width / 2 && Math.abs(y) <= b.height / 2;
    if (Math.hypot(x, y) > 2) aim = shape.nearest(x, y);
    sync();
  }
  function leave() {
    over = false;
    sync();
  }
  root.addEventListener('pointermove', move, options);
  root.addEventListener('pointerenter', move, options);
  root.addEventListener('pointerleave', leave, options);
  root.addEventListener('pointercancel', leave, options);
  root.addEventListener(
    'focusin',
    () => {
      focus = true;
      sync();
    },
    options,
  );
  root.addEventListener(
    'focusout',
    (e) => {
      focus = e.relatedTarget instanceof win.Node && root.contains(e.relatedTarget);
      if (!focus && still()) press = 0;
      sync();
    },
    options,
  );
  root.addEventListener(
    'input',
    () => {
      if (slot.hasAttribute('data-example') && s.example === 'field')
        slot.querySelector('button')!.hidden = !slot.querySelector('input')!.value;
    },
    options,
  );
  root.addEventListener(
    'click',
    (e) => {
      if (
        slot.hasAttribute('data-example') &&
        s.example === 'field' &&
        e.target instanceof win.Element &&
        e.target.closest('button')
      ) {
        const field = slot.querySelector('input')!;
        field.value = '';
        field.dispatchEvent(new win.Event('input', { bubbles: true }));
        field.focus();
      }
      if (s.trigger === 'press') {
        if (still()) {
          press = 1;
          sync();
        } else replay();
      }
    },
    options,
  );
  const resize = new win.ResizeObserver(measure);
  const observer = new win.IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  resize.observe(root);
  observer.observe(root);
  win.addEventListener('resize', measure, options);
  doc.addEventListener('visibilitychange', sync, options);
  media.addEventListener('change', replay, options);
  apply();
  return {
    update(patch: unknown) {
      if (dead) return;
      const next = resolveSettings(patch, s);
      const reset = next.mode !== s.mode || next.trigger !== s.trigger || next.playing !== s.playing;
      s = next;
      if (reset) {
        progress = press = last = 0;
        opacity = Number(active());
      }
      apply();
    },
    replay,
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
      win.cancelAnimationFrame(frame);
      events.abort();
      resize.disconnect();
      observer.disconnect();
      font?.remove();
      light.replaceChildren();
      delete light.dataset.ready;
      if (owned) {
        if (child) host.replaceChildren(child);
        else host.replaceChildren();
      }
    },
  };
}
