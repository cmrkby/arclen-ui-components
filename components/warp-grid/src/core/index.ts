import manifest from '../../component.json';

export interface Settings {
  mode: 'lens' | 'twist';
  lensGround: string;
  lensInk: string;
  twistGround: string;
  twistInk: string;
  density: number;
  columnWidth: number;
  dotShape: 'circle' | 'square' | 'diamond';
  dotSize: number;
  dotOpacity: number;
  showLines: boolean;
  lineWidth: number;
  lineOpacity: number;
  matchDots: boolean;
  lineColor: string;
  playback: 'pointer' | 'fixed' | 'orbit';
  pointX: number;
  pointY: number;
  period: number;
  strength: number;
  tilt: number;
  growth: number;
  response: number;
  release: number;
  lensRadius: number;
  bulge: number;
  twistRadius: number;
  turn: number;
  showSwitch: boolean;
  switchPosition: 'left' | 'center' | 'right';
  switchInset: number;
  lensLabel: string;
  twistLabel: string;
  switchRadius: number;
  switchBlur: number;
  switchSize: number;
  switchTrack: string;
  switchOpacity: number;
  switchInk: string;
  switchFill: string;
  switchActiveInk: string;
}

export const defaults = Object.fromEntries(
  manifest.settings.map((field) => [field.key, field.default]),
) as unknown as Settings;

export function resolveSettings(input: unknown = {}): Settings {
  const values = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const settings: Record<string, unknown> = { ...defaults };
  for (const field of manifest.settings) {
    const value = values[field.key];
    if (field.kind === 'number' && typeof value === 'number' && Number.isFinite(value)) {
      const rounded = Math.round((value - field.min!) / field.step!) * field.step! + field.min!;
      settings[field.key] = Math.min(field.max!, Math.max(field.min!, rounded));
    } else if (field.kind === 'boolean' && typeof value === 'boolean') {
      settings[field.key] = value;
    } else if (typeof value === 'string') {
      if (field.kind === 'color' && /^(?:#[0-9a-f]{6}(?:[0-9a-f]{2})?|transparent)$/i.test(value))
        settings[field.key] = value;
      if (field.kind === 'select' && field.options?.some((option) => option.value === value))
        settings[field.key] = value;
      if (field.kind === 'text' && value.trim())
        settings[field.key] = value.trim().slice(0, field.maxLength);
    }
  }
  return settings as unknown as Settings;
}

function tones(s: Settings, mode: Settings['mode']) {
  const ground = mode === 'lens' ? s.lensGround : s.twistGround;
  const ink = mode === 'lens' ? s.lensInk : s.twistInk;
  return { ground, ink, line: s.matchDots ? ink : s.lineColor };
}

function appearance(s: Settings, mode: Settings['mode']) {
  const { ground, ink, line } = tones(s, mode);
  return {
    '--wg-ground': ground,
    '--wg-ink': ink,
    '--wg-line': line,
    '--wg-row': 100 / s.density + 'cqh',
    '--wg-col': s.columnWidth / s.density + 'cqh',
    '--wg-size': s.dotSize / 2 + 'px',
    '--wg-weight': s.lineWidth / 2 + 'px',
    '--wg-lines': s.showLines ? s.lineOpacity / 100 : 0,
    '--wg-dots': s.dotOpacity / 100,
    '--wg-inset': s.switchInset + 'px',
    '--wg-radius': s.switchRadius + 'px',
    '--wg-blur': s.switchBlur + 'px',
    '--wg-label': s.switchSize + 'px',
    '--wg-track': s.switchTrack,
    '--wg-glass': s.switchOpacity + '%',
    '--wg-text': s.switchInk,
    '--wg-selected': s.switchFill,
    '--wg-active': s.switchActiveInk,
  };
}

function escapeText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function render(input: unknown = {}) {
  const s = resolveSettings(input);
  const style = Object.entries(appearance(s, s.mode)).map(([key, value]) => key + ':' + value).join(';');
  return `<div class="aui-warp-grid" data-mode="${s.mode}" data-shape="${s.dotShape}" data-position="${s.switchPosition}" style="${style}">
    <div class="aui-warp-grid__still" aria-hidden="true"></div><canvas aria-hidden="true"></canvas>
    <div class="aui-warp-grid__tools">
      <div class="aui-warp-grid__switch" role="group" aria-label="Grid interaction" ${s.showSwitch ? '' : 'hidden'}>
        <button type="button" data-mode="lens" aria-pressed="${s.mode === 'lens'}">${escapeText(s.lensLabel)}</button>
        <button type="button" data-mode="twist" aria-pressed="${s.mode === 'twist'}">${escapeText(s.twistLabel)}</button>
      </div>
      <button type="button" class="aui-warp-grid__pause" aria-label="Pause orbit" hidden></button>
    </div></div>`;
}

type Vertex = { x: number; y: number; radius: number };

export function mount(host: HTMLElement, input: unknown = {}) {
  const view = host.ownerDocument.defaultView!;
  let settings = resolveSettings(input);
  let mode = settings.mode;
  host.innerHTML = render(settings);
  const root = host.querySelector<HTMLElement>('.aui-warp-grid')!;
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d');
  const control = root.querySelector<HTMLElement>('[role="group"]')!;
  const buttons = control.querySelectorAll<HTMLButtonElement>('button');
  const pauseButton = root.querySelector<HTMLButtonElement>('.aui-warp-grid__pause')!;
  const reduce = view.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, dpr = 1, frame = 0, previous = 0;
  let active = false, amount = 0, tiltX = 0, tiltY = 0, px = 0, py = 0;
  let aimX = 0, aimY = 0;
  let paused = false, visible = true, destroyed = false, orbitPaused = false, phase = 0;
  const vertices: Vertex[] = [];

  function paint() {
    if (!ctx || !width || !height) return;
    const s = settings;
    const { ink, line } = tones(s, mode);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    // Cap work on panoramic stages while keeping the grid full bleed.
    const pitchY = Math.max(7, height / s.density);
    const pitchX = Math.max(7, width / 112, pitchY * s.columnWidth / 100);
    const cols = Math.ceil(width * 0.7 / pitchX) + 2;
    const rows = Math.ceil(height * 0.7 / pitchY) + 2;
    const perspective = height / (2 * Math.tan(Math.PI / 8));
    const lens = mode === 'lens';
    const radius = height * (lens ? s.lensRadius : s.twistRadius) / 100;
    const scale = amount * s.strength / 100;
    let count = 0;
    const sinX = Math.sin(tiltX), cosX = Math.cos(tiltX);
    const sinY = Math.sin(tiltY), cosY = Math.cos(tiltY);
    // Intersect the screen ray with the tilted grid at the peak of the warp.
    // Otherwise the centre drifts away from the chosen point near the edges.
    const depth = perspective * (lens ? 0.075 : 0.05);
    const distance = (perspective * cosX * cosY - depth * scale) /
      Math.max(0.4 * perspective, (py * sinX + perspective * cosX) * cosY - px * sinY);
    const worldZ = perspective * (1 - distance);
    const centreX = px * distance * cosY - (worldZ * cosX - py * distance * sinX) * sinY;
    const centreY = py * distance * cosX + worldZ * sinX;
    for (let row = -rows; row <= rows; row++) {
      for (let col = -cols; col <= cols; col++) {
        let x = col * pitchX, y = row * pitchY;
        const dx = x - centreX, dy = y - centreY;
        const weight = scale && Math.exp(-(dx * dx + dy * dy) / (radius * radius)) * scale;
        if (lens) {
          x += dx * weight * s.bulge / 100;
          y += dy * weight * s.bulge / 100;
        } else if (weight) {
          const angle = weight * s.turn * Math.PI / 180;
          const sin = Math.sin(angle), cos = Math.cos(angle);
          x = centreX + dx * cos - dy * sin;
          y = centreY + dx * sin + dy * cos;
        }
        const z = depth * weight;
        const tiltedZ = z * cosY - x * sinY;
        const projection =
          perspective / Math.max(0.4 * perspective, perspective - (tiltedZ * cosX + y * sinX));
        const vertex = vertices[count++] ??= { x: 0, y: 0, radius: 0 };
        vertex.x = width / 2 + (x * cosY + z * sinY) * projection;
        vertex.y = height / 2 + (y * cosX - tiltedZ * sinX) * projection;
        vertex.radius = s.dotSize / 2 * (1 + weight * (lens ? 3 : 1.5) * s.growth / 100);
      }
    }
    vertices.length = count;
    if (s.showLines) {
      const stride = cols * 2 + 1;
      ctx.strokeStyle = line;
      ctx.globalAlpha = s.lineOpacity / 100;
      ctx.lineWidth = s.lineWidth;
      ctx.beginPath();
      for (let i = 0; i < vertices.length; i++) {
        const v = vertices[i];
        if (i % stride) {
          ctx.moveTo(v.x, v.y);
          ctx.lineTo(vertices[i - 1].x, vertices[i - 1].y);
        }
        if (i >= stride) {
          ctx.moveTo(v.x, v.y);
          ctx.lineTo(vertices[i - stride].x, vertices[i - stride].y);
        }
      }
      ctx.stroke();
    }
    if (s.dotOpacity) {
      ctx.fillStyle = ink;
      ctx.globalAlpha = s.dotOpacity / 100;
      ctx.beginPath();
      for (const { x, y, radius: r } of vertices) {
        if (x + r < 0 || x - r > width || y + r < 0 || y - r > height) continue;
        if (s.dotShape === 'square') ctx.rect(x - r, y - r, 2 * r, 2 * r);
        else if (s.dotShape === 'diamond') {
          ctx.moveTo(x + r, y);
          ctx.lineTo(x, y + r);
          ctx.lineTo(x - r, y);
          ctx.lineTo(x, y - r);
          ctx.closePath();
        } else {
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, 2 * Math.PI);
        }
      }
      ctx.fill();
    }
    if (!root.hasAttribute('data-painted')) root.dataset.painted = 'true';
  }

  function cancel() {
    view.cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  }
  function schedule() {
    if (frame || !ctx || destroyed || paused || !visible || reduce.matches || host.ownerDocument.hidden) return;
    if (settings.playback === 'fixed' || (settings.playback === 'orbit' && orbitPaused)) return;
    frame = view.requestAnimationFrame(tick);
  }
  function place() {
    if (settings.playback === 'orbit') {
      px = -width * 0.29 * Math.cos(phase);
      py = height * 0.23 * Math.sin(phase);
    } else {
      px = width * (settings.pointX / 100 - 0.5);
      py = height * (settings.pointY / 100 - 0.5);
    }
    amount = 1;
    tiltX = -0.003 * settings.tilt * py / Math.max(1, height);
    tiltY = 0.003 * settings.tilt * px / Math.max(1, width);
  }
  function tick(now: number) {
    frame = 0;
    const dt = previous ? Math.min(64, now - previous) : 16;
    previous = now;
    if (settings.playback === 'orbit') {
      phase = (phase + dt * 2 * Math.PI / (1000 * settings.period)) % (2 * Math.PI);
      place();
      paint();
      schedule();
      return;
    }
    const target = active ? 1 : 0;
    const goalX = active ? -0.003 * settings.tilt * aimY / Math.max(1, height) : 0;
    const goalY = active ? 0.003 * settings.tilt * aimX / Math.max(1, width) : 0;
    const time = active ? settings.response : settings.release;
    if (active) {
      // Track slightly faster than the effect builds, independent of refresh rate.
      const track = 1 - Math.exp(-1.2 * dt / time);
      px += (aimX - px) * track;
      py += (aimY - py) * track;
    }
    amount += (target - amount) * (1 - Math.exp(-dt / time));
    const follow = 1 - Math.exp(-dt / (time * 2));
    tiltX += (goalX - tiltX) * follow;
    tiltY += (goalY - tiltY) * follow;
    const atPoint = !active || Math.abs(aimX - px) + Math.abs(aimY - py) < 0.05;
    const settled = atPoint && Math.abs(target - amount) + Math.abs(goalX - tiltX) + Math.abs(goalY - tiltY) < 0.001;
    if (settled) {
      if (active) {
        px = aimX;
        py = aimY;
      }
      amount = target;
      tiltX = goalX;
      tiltY = goalY;
      previous = 0;
    }
    paint();
    if (!settled) schedule();
  }
  function resize() {
    if (width && height && settings.playback === 'pointer') {
      const sx = root.clientWidth / width, sy = root.clientHeight / height;
      px *= sx;
      py *= sy;
      aimX *= sx;
      aimY *= sy;
    }
    width = root.clientWidth;
    height = root.clientHeight;
    dpr = Math.min(2, view.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (settings.playback === 'fixed' || (settings.playback === 'orbit' && !reduce.matches)) place();
    paint();
  }
  function move(e: PointerEvent) {
    if (paused || !visible || reduce.matches || settings.playback !== 'pointer') return;
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height) return;
    aimX = ((e.clientX - box.left) / box.width - 0.5) * width;
    aimY = ((e.clientY - box.top) / box.height - 0.5) * height;
    if (!amount) {
      px = aimX;
      py = aimY;
    }
    active = true;
    schedule();
  }
  function leave() {
    active = false;
    schedule();
  }
  function release(e: PointerEvent) {
    if (e.pointerType !== 'mouse') leave();
  }
  function syncMotion() {
    cancel();
    active = false;
    amount = tiltX = tiltY = 0;
    if (settings.playback === 'fixed' || (settings.playback === 'orbit' && !reduce.matches)) place();
    pauseButton.hidden = settings.playback !== 'orbit' || reduce.matches || !ctx;
    pauseButton.setAttribute('aria-label', orbitPaused ? 'Play orbit' : 'Pause orbit');
    paint();
    if (settings.playback === 'orbit') schedule();
  }
  function toggleOrbit() {
    orbitPaused = !orbitPaused;
    syncMotion();
  }
  function sync(resetMotion: boolean) {
    root.dataset.mode = mode;
    root.dataset.shape = settings.dotShape;
    root.dataset.position = settings.switchPosition;
    for (const [key, value] of Object.entries(appearance(settings, mode)))
      root.style.setProperty(key, String(value));
    control.hidden = !settings.showSwitch;
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
      b.textContent = b.dataset.mode === 'lens' ? settings.lensLabel : settings.twistLabel;
    }
    if (resetMotion || settings.playback !== 'pointer') syncMotion();
    else {
      paint();
      if (active) schedule();
    }
  }
  function click(e: Event) {
    const next = (e.target as Element).closest('button')?.dataset.mode;
    if (settings.showSwitch && next !== mode && (next === 'lens' || next === 'twist')) {
      mode = next;
      sync(true);
    }
  }
  function visibility() {
    if (host.ownerDocument.hidden) cancel();
    else schedule();
  }
  const resizeObserver = new view.ResizeObserver(resize);
  const inView = new view.IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? false;
    if (visible) schedule();
    else cancel();
  });
  resizeObserver.observe(root);
  inView.observe(root);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerdown', move);
  root.addEventListener('pointerup', release);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('pointercancel', leave);
  control.addEventListener('click', click);
  pauseButton.addEventListener('click', toggleOrbit);
  reduce.addEventListener('change', syncMotion);
  host.ownerDocument.addEventListener('visibilitychange', visibility);
  resize();
  syncMotion();
  return {
    update(next: unknown) {
      if (destroyed || !next || typeof next !== 'object') return;
      const updated = resolveSettings({ ...settings, ...next });
      const previousMode = mode;
      if (updated.mode !== settings.mode || !updated.showSwitch) mode = updated.mode;
      const playbackChanged = updated.playback !== settings.playback;
      if (playbackChanged) {
        phase = 0;
        orbitPaused = false;
      }
      settings = updated;
      sync(playbackChanged || previousMode !== mode);
    },
    pause() {
      paused = true;
      cancel();
    },
    resume() {
      paused = false;
      schedule();
    },
    destroy() {
      destroyed = true;
      cancel();
      resizeObserver.disconnect();
      inView.disconnect();
      reduce.removeEventListener('change', syncMotion);
      host.ownerDocument.removeEventListener('visibilitychange', visibility);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerdown', move);
      root.removeEventListener('pointerup', release);
      root.removeEventListener('pointercancel', leave);
      root.removeEventListener('pointerleave', leave);
      control.removeEventListener('click', click);
      pauseButton.removeEventListener('click', toggleOrbit);
      root.remove();
    },
  };
}
