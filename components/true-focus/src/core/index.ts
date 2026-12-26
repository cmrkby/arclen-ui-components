import { pull, resting, type Box, type Pose } from './lens';
import { advance, direction, dwell, firstWord } from './playback';
import { resolveSettings, type Settings } from './settings';
export { defaults, resolveSettings, type Settings } from './settings';

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function stageStyle(s: Settings) {
  const local = { geist: 'TFGeist,Arial,sans-serif', system: 'system-ui,sans-serif', serif: 'Georgia,serif', inherit: 'inherit' };
  const family = s.googleFont ? "'" + s.googleFont + "'," + local.geist : local[s.font];
  const vars = {
    size: s.size * .104 + 'cqi', max: s.size * 1.18 + 'px', weight: s.weight,
    track: s.tracking / 1000 + 'em', space: (s.gap - 22) / 100 + 'em',
    align: s.align, leading: s.lineHeight / 100,
    radius: s.radius / 100 + 'em', marks: s.markWidth / 100 + 'em', intensity: s.markOpacity / 100,
    stroke: 'clamp(1px,' + s.stroke / 70 + 'em,' + s.stroke + 'px)', glow: s.glow + '%',
  };
  const css = Object.entries(vars).map(([key, value]) => '--tf-' + key + ':' + value).join(';');
  return css + ';font-family:' + family;
}

export function render(input: unknown = {}, _id?: string) {
  const s = resolveSettings(input);
  const words = s.sentence.split(' ').map(word => '<span class="tf-word">' + escape(word) + '</span>').join(' ');
  const palette = s.followTheme ? ' data-theme="dark"' :
    ' style="--tf-bg:' + s.ground + ';--tf-ink:' + s.ink + ';--tf-accent:' + s.accent + '"';
  return `<div class="aui-true-focus"${palette}${s.transparent ? ' data-transparent' : ''}>
    <div class="tf-stage" dir="auto" style="${escape(stageStyle(s))}">
      <div class="tf-sharp"><div class="tf-line">${words}</div></div>
    </div>
  </div>`;
}

function marks(s: Settings) {
  if (!s.scale) return '';
  const rule = (side: string) => '<span class="tf-scale" data-side="' + side + '"><span class="tf-ticks">'
    + '<i></i>'.repeat(s.divisions * 8 + 1) + '</span></span>';
  return s.markPosition === 'both' ? rule('top') + rule('bottom') : rule(s.markPosition);
}

function sight(s: Settings) {
  return '<div class="tf-sight" data-frame="' + s.frameStyle + '" aria-hidden="true">' + '<i class="tf-corner"></i>'.repeat(4) + marks(s) + '</div>';
}

export function mount(host: HTMLElement, input: unknown = {}, _id?: string) {
  const doc = host.ownerDocument, win = doc.defaultView!;
  const reduce = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const contrast = win.matchMedia?.('(forced-colors: active)');
  const scheme = win.matchMedia?.('(prefers-color-scheme: light)');
  let s = resolveSettings(input);
  let root: HTMLElement, stage: HTMLElement, line: HTMLElement, frame: HTMLElement | null;
  let words: HTMLElement[], boxes: Box[], full: Box, pose: Pose | undefined;
  let active = 0, size = 0, hold = 0, started = 0, timer = 0, raf = 0;
  let moving: { at: ReturnType<typeof pull>; elapsed: number; duration: number; source: number } | undefined;
  let step = direction(s);
  let velocity = 0;
  let font: HTMLLinkElement | undefined;
  let dead = false, paused = false, visible = true, still = false, hovering = false, keyboard = false;
  const stopped = () => paused || !visible || doc.hidden || still || dead;
  const manual = () => s.mode === 'manual' || hovering || keyboard;
  const first = () => firstWord(s, words.length);
  const waitForWord = () => active < 0 ? s.read : dwell(s, words[active].textContent!);

  function theme() {
    const d = doc.documentElement.dataset;
    const mode = d.previewTheme || d.dsTheme || d.theme;
    const light = mode === 'light' || (mode !== 'dark' && scheme?.matches);
    if (s.followTheme) {
      root.removeAttribute('style');
      root.dataset.theme = light ? 'light' : 'dark';
    } else {
      delete root.dataset.theme;
      root.style.setProperty('--tf-bg', s.ground);
      root.style.setProperty('--tf-ink', s.ink);
      root.style.setProperty('--tf-accent', s.accent);
    }
    root.toggleAttribute('data-transparent', s.transparent);
    const rgb = s.ground.slice(1).match(/../g)!.map(x => parseInt(x, 16));
    root.toggleAttribute('data-paper', s.followTheme ? light : rgb[0] * .299 + rgb[1] * .587 + rgb[2] * .114 > 144);
  }

  function paint(p: Pose, refresh = false) {
    if (frame) {
      const height = p.b - p.t;
      const extra = size * s.extraHeight / 200;
      const offset = size * s.frameOffset / 100;
      // Applying optical offsets only to the frame keeps pointer targets
      // attached to the type, even when aligning an unusual typeface.
      for (const key of ['l', 'r', 't', 'b'] as const) {
        if (!refresh && pose?.[key] === p[key]) continue;
        const shift = key === 't' ? offset - extra : key === 'b' ? offset + extra : 0;
        frame.style.setProperty('--tf-' + key, p[key] + shift + 'px');
      }
      const length = Math.min(size * s.corner / 100, (p.r - p.l) * .44, (height + 2 * extra) * .44);
      frame.style.setProperty('--tf-length', length + 'px');
      frame.style.opacity = String(p.opacity * s.frameOpacity / 100);
      frame.style.setProperty('--tf-open', String(p.open));
      frame.style.setProperty('--tf-drift', (p.drift % 1) * (50 / s.divisions) + '%');
    }
    // The text never moves. Only the words taking part in the transfer
    // change their blur radius, keeping the others out of the paint loop.
    p.focus.forEach((focus, i) => {
      const changed = refresh || pose?.focus[i] !== focus;
      // Tint belongs to the active word. Restore the original ink when
      // the whole line resolves, even if the frame itself is hidden.
      if (refresh || (s.tint && (changed || pose?.opacity !== p.opacity))) {
        const tint = focus * p.opacity * s.tint;
        words[i].style.color = tint
          ? 'color-mix(in srgb, var(--tf-accent) ' + tint + '%, var(--tf-ink))' : '';
      }
      if (!changed) return;
      const soft = 1 - focus;
      const radius = size * s.blur / 100 * soft ** 1.6;
      words[i].style.filter = radius > .01 ? 'blur(' + radius + 'px)' : '';
      words[i].style.opacity = String(1 - soft * (1 - s.opacity / 100));
    });
    pose = p;
  }

  function measure() {
    if (dead || still) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const style = win.getComputedStyle(stage);
    const scale = parseFloat(style.width) / rect.width || 1;
    const oldSize = size;
    size = parseFloat(style.fontSize) || 16;
    const pad = Math.min(size * s.padding / 100, size * s.gap / 210);
    full = { l: 0, r: rect.width * scale, t: 0, b: rect.height * scale };
    const measured = words.map(word => {
      const r = word.getBoundingClientRect();
      // Line leading changes the space between rows, not the optical box.
      const inset = size * ((s.lineHeight - 95) / 200 - s.padding / 100);
      return {
        l: Math.max(0, (r.left - rect.left) * scale - pad),
        r: Math.min(full.r, (r.right - rect.left) * scale + pad),
        t: (r.top - rect.top) * scale + inset,
        b: (r.bottom - rect.top) * scale - inset,
      };
    });
    // An unrelated font load or resize notification must not end a pull.
    if (pose && oldSize === size && measured.every(({ l, r, t, b }, i) => {
      const prev = boxes[i];
      return prev.l === l && prev.r === r && prev.t === t && prev.b === b;
    })) return;
    boxes = measured;
    if (moving) {
      // Reproject an in-flight pull into the new layout on resize or font load.
      const from = resting(boxes, moving.source, first());
      const to = resting(boxes, active, first());
      moving.at = pull(from, to, s.lead / 100, s.feather / 100, 0, s);
      paint(moving.at(moving.elapsed / moving.duration), true);
    } else {
      paint(resting(boxes, active, first()), true);
    }
    velocity = 0;
    stage.setAttribute('data-lens', '');
    run();
  }

  // No animation frames between focus pulls. Freeze both the dwell time
  // and the in-flight pose when the host or tab becomes hidden.
  function stop() {
    if (timer) {
      hold = Math.max(0, hold - (win.performance.now() - started));
      win.clearTimeout(timer);
      timer = 0;
    }
    if (raf) win.cancelAnimationFrame(raf);
    raf = 0;
  }

  function tick(now: number) {
    raf = 0;
    if (!moving || stopped()) return;
    const dt = Math.max(0, now - started);
    moving.elapsed += dt;
    started = now;
    const t = moving.elapsed / moving.duration;
    const next = moving.at(t);
    velocity = pose && dt && next.opacity === 1 && pose.opacity === 1 && t < 1
      ? (next.l + next.r - pose.l - pose.r) / (2 * dt) : 0;
    paint(next);
    if (t < 1) raf = win.requestAnimationFrame(tick);
    else {
      moving = undefined;
      run();
    }
  }

  function run() {
    if (stopped() || !pose || timer || raf) return;
    started = win.performance.now();
    if (moving) raf = win.requestAnimationFrame(tick);
    else if (!manual()) {
      const next = advance(s, words.length, active, step);
      if (!next) return;
      timer = win.setTimeout(() => {
        timer = 0;
        step = next.step;
        select(next.index, s.travel);
      }, hold);
    }
  }

  function select(index: number, duration: number) {
    stop();
    const source = active;
    active = index;
    stage.dataset.word = String(active + 1);
    if (stage.hasAttribute('role')) {
      stage.setAttribute('aria-valuenow', String(active + 1));
      stage.setAttribute('aria-valuetext', active === -1 ? 'Full sentence' : words[active].textContent!);
    }
    hold = waitForWord();
    moving = undefined;
    if (pose) {
      const to = resting(boxes, active, first());
      if (duration) {
        const at = pull(pose, to, s.lead / 100, s.feather / 100, velocity * duration, s);
        moving = { at, duration, elapsed: 0, source };
      } else {
        paint(to);
      }
    }
    velocity = 0;
    run();
  }

  function steer(index: number, instant = false) {
    if (active !== index || (instant && moving)) select(index, instant ? 0 : s.response);
    else { stop(); hold = waitForWord(); run(); }
  }
  function leave() {
    if (!hovering) return;
    hovering = false;
    run();
  }
  function point(e: PointerEvent | MouseEvent) {
    if (stopped() || !stage.hasAttribute('role') || !pose) return;
    if (e.type === 'pointermove' && (s.trigger === 'click' || (e as PointerEvent).pointerType === 'touch' || keyboard)) return;
    const rect = stage.getBoundingClientRect();
    const x = (e.clientX - rect.left) * full.r / rect.width;
    const y = (e.clientY - rect.top) * full.b / rect.height;
    const card = doc.documentElement.hasAttribute('data-thumbnail');
    let nearest = -1, best = Infinity;
    boxes.forEach((box, i) => {
      const dx = Math.max(box.l - x, x - box.r, 0), dy = Math.max(box.t - y, y - box.b, 0);
      const distance = dx * dx + dy * dy;
      if (distance < best && (card || (dx <= size * .12 && dy <= size * .12))) {
        best = distance;
        nearest = i;
      }
    });
    if (nearest < 0) { leave(); return; }
    if (e.type === 'pointermove') {
      if (hovering && nearest === active) return;
      hovering = true;
    } else keyboard = false;
    steer(nearest);
  }
  function focus() {
    if (!stage.matches(':focus-visible')) return;
    keyboard = true;
    steer(active < 0 ? first() : active, true);
  }
  function blur() { keyboard = false; run(); }
  function key(e: KeyboardEvent) {
    if (!stage.hasAttribute('role') || stopped() || e.altKey || e.metaKey || e.ctrlKey) return;
    const n = words.length;
    const i = active < 0 ? first() : active;
    const step = win.getComputedStyle(stage).direction === 'rtl' ? -1 : 1;
    const keys: Record<string, number> = {
      Home: 0, End: n - 1, ArrowRight: i + step, ArrowLeft: i - step, ArrowDown: i - 1, ArrowUp: i + 1,
    };
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    keyboard = true;
    hovering = false;
    steer((keys[e.key] + n) % n, true);
  }
  function sync() { if (stopped()) stop(); else run(); }

  const resize = win.ResizeObserver && new win.ResizeObserver(measure);
  const intersection = win.IntersectionObserver && new win.IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  const themes = new win.MutationObserver(theme);

  function build(reset = true) {
    stop();
    resize?.disconnect();
    hovering = keyboard = false;
    moving = pose = undefined;
    frame = null;
    step = direction(s);
    still = s.mode === 'static' || !!reduce?.matches || !!contrast?.matches;
    if (font && font.dataset.family !== s.googleFont) {
      font.remove();
      font = undefined;
    }
    if (s.googleFont && !font) {
      font = doc.createElement('link');
      font.rel = 'stylesheet';
      font.dataset.family = s.googleFont;
      font.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(s.googleFont) + '&display=swap';
      doc.head.append(font);
    }
    host.innerHTML = render(s);
    root = host.querySelector('.aui-true-focus')!;
    stage = root.querySelector('.tf-stage')!;
    line = stage.querySelector('.tf-line')!;
    words = Array.from(line.querySelectorAll('.tf-word'));
    theme();
    if (still) return;
    if (s.frame) stage.insertAdjacentHTML('beforeend', sight(s));
    frame = stage.querySelector('.tf-sight');
    if (words.length > 1 && (s.interactive || s.mode === 'manual')) {
      stage.tabIndex = 0;
      stage.setAttribute('role', 'slider');
      stage.setAttribute('aria-label', s.sentence);
      stage.setAttribute('aria-description', 'Use the arrow keys to focus a word. Home and End move to the first and last words.');
      stage.setAttribute('aria-valuemin', '0');
      stage.setAttribute('aria-valuemax', String(words.length));
      stage.addEventListener('focus', focus);
      stage.addEventListener('blur', blur);
      stage.addEventListener('keydown', key);
    }
    select(reset || active < 0 || active >= words.length ? first() : active, 0);
    resize?.observe(stage);
    resize?.observe(line);
    measure();
  }
  const preference = () => { if (!dead) build(); };
  build();
  host.addEventListener('pointermove', point);
  host.addEventListener('pointerleave', leave);
  host.addEventListener('click', point);
  doc.addEventListener('visibilitychange', sync);
  doc.fonts?.addEventListener?.('loadingdone', measure);
  doc.fonts?.ready.then(measure);
  win.addEventListener('resize', measure);
  scheme?.addEventListener('change', theme);
  reduce?.addEventListener('change', preference);
  contrast?.addEventListener('change', preference);
  intersection?.observe(host);
  themes.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme','data-ds-theme','data-preview-theme'] });
  return {
    update(patch: unknown) {
      if (dead) return;
      const next = resolveSettings(patch, s);
      const prev = s;
      const changed = (...keys: (keyof Settings)[]) => keys.some(key => next[key] !== prev[key]);
      if (!changed(...(Object.keys(next) as (keyof Settings)[]))) return;
      // A one-pass title needs its whole run, even when selected during
      // the full-line pause of an earlier loop.
      const onePass = next.mode === 'auto' && (next.ending === 'reveal' || next.ending === 'last');
      const reset = changed('sentence', 'start', 'mode', 'direction') || (onePass && changed('ending'));
      if (reset || changed('interactive', 'googleFont')) {
        s = next;
        build(reset);
        return;
      }

      // Change presentation in place. Keep the word, keyboard focus and the
      // remaining dwell time while dragging a slider or changing palettes.
      const retime = changed('hold', 'read', 'cadence', 'ending', 'trigger');
      if (retime && !still) stop();
      const previousHold = still ? 0 : waitForWord();
      s = next;
      if (changed('trigger')) hovering = false;
      if (changed('ending')) step = direction(s);
      if (changed('ground', 'ink', 'accent', 'followTheme', 'transparent')) theme();
      const layout = changed('size', 'weight', 'tracking', 'font', 'gap', 'align', 'lineHeight');
      if (layout || changed('radius', 'stroke', 'glow', 'markWidth', 'markOpacity')) {
        stage.style.cssText = stageStyle(s);
      }
      if (still) return;
      if (retime) {
        hold = previousHold ? waitForWord() * (hold / previousHold) : waitForWord();
      }
      if (changed('frame')) {
        frame?.remove();
        if (s.frame) stage.insertAdjacentHTML('beforeend', sight(s));
        frame = stage.querySelector('.tf-sight');
      } else if (frame) {
        if (changed('frameStyle')) frame.dataset.frame = s.frameStyle;
        if (changed('scale', 'markPosition', 'divisions')) {
          frame.querySelectorAll('.tf-scale').forEach(el => el.remove());
          frame.insertAdjacentHTML('beforeend', marks(s));
        }
      }
      if (layout || changed('padding')) measure();
      if (pose) paint(pose, true);
      run();
    },
    replay() {
      if (dead || still) return;
      step = direction(s);
      select(first(), 0);
    },
    pause() { paused = true; stop(); },
    resume() { paused = false; run(); },
    destroy() {
      dead = true;
      stop();
      resize?.disconnect();
      intersection?.disconnect();
      themes.disconnect();
      host.removeEventListener('pointermove', point);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('click', point);
      doc.removeEventListener('visibilitychange', sync);
      doc.fonts?.removeEventListener?.('loadingdone', measure);
      win.removeEventListener('resize', measure);
      scheme?.removeEventListener('change', theme);
      reduce?.removeEventListener('change', preference);
      contrast?.removeEventListener('change', preference);
      font?.remove();
      host.replaceChildren();
    },
  };
}
