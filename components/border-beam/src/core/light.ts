import type { Settings } from './settings';

const tau = 2 * Math.PI;
export const wrap = (x: number) => x - Math.floor(x);
export const shortest = (from: number, to: number) => wrap(to - from + 0.5) - 0.5;
const wave = (cycles: number) => (1 - Math.cos(tau * cycles)) / 2;
export const pad = 2;
export const farBlur = (falloff: number) => falloff * 0.88;

// A filtered canvas can be repainted only inside its own bounds on mobile.
// Leave three blur radii of transparent pixels, without adding page scroll.
export function glowSpace(falloff: number, available: number) {
  return Math.max(0, Math.min(Math.ceil(3 * farBlur(falloff)), Math.floor(available) - pad));
}

// Walk straight runs and quarter circles in CSS pixels. Cache the bearing of
// every sample so the colour stops maintain physical spacing at the corners.
export function outline(width: number, height: number, radius: number, stroke: number) {
  const w = Math.max(1, width - stroke),
    h = Math.max(1, height - stroke);
  const r = Math.min(w / 2, h / 2, Math.max(0, radius - stroke / 2));
  const run = w - 2 * r,
    rise = h - 2 * r,
    bend = (r * Math.PI) / 2;
  const half = run + rise + 2 * bend,
    perimeter = 2 * half;
  function point(distance: number) {
    let x: number, y: number;
    if (distance <= run) {
      x = r + distance;
      y = 0;
    } else if (distance < run + bend) {
      const a = (distance - run) / r;
      x = w - r + r * Math.sin(a);
      y = r - r * Math.cos(a);
    } else if (distance <= run + bend + rise) {
      x = w;
      y = r + distance - run - bend;
    } else {
      const a = (distance - run - bend - rise) / r;
      x = w - r + r * Math.cos(a);
      y = h - r + r * Math.sin(a);
    }
    return [x - w / 2, y - h / 2];
  }
  const count = 2 * Math.min(180, Math.max(60, Math.ceil(half / 2.4)));
  const angles: number[] = [];
  const [x, y] = point(0);
  const start = Math.atan2(y, x);
  for (let i = 0; i < count / 2; i++) {
    const [u, v] = point((i * perimeter) / count);
    angles.push((Math.atan2(v, u) - start) / tau);
  }
  angles.push(...angles.map((a) => a + 0.5), 1);
  function nearest(x: number, y: number) {
    const bearing = wrap((Math.atan2(y, x) - start) / tau);
    let lo = 0,
      hi = count;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (angles[mid] < bearing) lo = mid;
      else hi = mid;
    }
    return (lo + (bearing - angles[lo]) / (angles[hi] - angles[lo])) / count;
  }
  return { w, h, r, angles, start, nearest, perimeter, run, stroke, inset: stroke / 2 + pad };
}

type RGB = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const white: RGB = [255, 255, 255];
function mix(a: RGB, b: RGB, k: number): RGB {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
function rgba(c: RGB, alpha: number) {
  return (
    'rgba(' +
    Math.round(c[0]) +
    ',' +
    Math.round(c[1]) +
    ',' +
    Math.round(c[2]) +
    ',' +
    Math.min(1, alpha).toFixed(3) +
    ')'
  );
}

// The narrow core and broader penumbra have independent intensity ramps.
// All colours are resolved once per settings change, outside the frame loop.
export function brush(s: Settings) {
  const tip = rgb(s.tip),
    middle = rgb(s.middle),
    tail = rgb(s.tail),
    echo = rgb(s.echo);
  const power = s.strength / 100;
  const ramp = (head: RGB, body: RGB, end: RGB, gain: number) => {
    const colors = [],
      glow = [],
      weights = [];
    for (let i = 0; i <= 256; i++) {
      const x = i / 256;
      const c = x < 0.35 ? mix(head, body, x / 0.35) : mix(body, end, Math.min(1, (x - 0.35) / 0.46));
      const a = Math.pow(Math.sin(Math.PI * Math.pow(x, 0.61)), 1.6);
      const specular = Math.exp(-((x - 0.2) ** 2) / 0.006);
      colors.push(
        rgba(mix(c, white, 0.15 + 0.74 * specular), power * gain * (1.37 * a + 0.1 * specular)),
      );
      glow.push(rgba(c, power * gain * a));
      weights.push(gain * a);
    }
    return { colors, glow, weights };
  };
  const primary = ramp(tip, middle, tail, 1);
  const secondary = ramp(echo, mix(echo, tail, 0.37), tail, 0.82);
  const pulse = [tip, middle, tail, echo]
    .map((c, i) => {
      const next = [middle, tail, echo, tip][i];
      return Array.from({ length: 64 }, (_, j) => mix(c, next, wave(j / 128)));
    })
    .flat();
  function sample(t: number, phase: number, energy: number, direction: number) {
    // Both ends of the closed gradient share the exact same sample.
    if (t === 1 && s.mode !== 'line') t = 0;
    if (s.mode === 'inner' || s.mode === 'outer') {
      const p = wrap(t + 0.065 * Math.sin(phase * tau + t * tau));
      const c = pulse[Math.floor(p * 256)];
      const a = power * (0.29 + 0.71 * energy) * (0.34 + 0.66 * wave(t * 3 - 0.2 * wave(phase) + 0.16));
      return [rgba(mix(c, white, 0.3), a * 1.35), rgba(c, a)];
    }
    const line = s.mode === 'line';
    const spread = (s.length / 100) * (line ? 1.65 : 1);
    const offset = (phase - t) * direction;
    const x = line ? offset / spread + 0.4 : wrap(offset + 0.2 * spread) / spread;
    const y = wrap(offset + 0.5 + 0.14 * spread) / (spread * 0.68);
    const main = x >= 0 && x < 1 ? Math.floor(256 * x) : -1;
    const other = !line && s.reflection && y < 1 ? Math.floor(256 * y) : -1;
    if (other >= 0 && (main < 0 || secondary.weights[other] > primary.weights[main]))
      return [secondary.colors[other], secondary.glow[other]];
    if (main >= 0) return [primary.colors[main], primary.glow[main]];
    return ['transparent', 'transparent'];
  }
  return sample;
}

type Shape = ReturnType<typeof outline>;
type Brush = ReturnType<typeof brush>;
export function paint(
  contexts: CanvasRenderingContext2D[],
  shape: Shape,
  sample: Brush,
  s: Settings,
  phase: number,
  bleedX: number,
  bleedY: number,
) {
  const { w, h, r, start, inset, angles, stroke } = shape;
  const line = s.mode === 'line',
    pulse = s.mode === 'inner' || s.mode === 'outer';
  const energy = pulse ? 0.18 + 0.82 * wave(phase) : 1;
  const position = line ? 0.5 - 0.55 * Math.cos(phase * tau) : phase;
  // Dim the returning stroke at the ends so the tail can change direction cleanly.
  const strength = line ? Math.min(1, 5 * Math.abs(Math.sin(phase * tau))) : 1;
  const direction = (s.reverse ? -1 : 1) * (line && Math.sin(phase * tau) < 0 ? -1 : 1);
  const gradient = (ctx: CanvasRenderingContext2D) =>
    line || !ctx.createConicGradient
      ? ctx.createLinearGradient(inset, 0, w + inset, 0)
      : ctx.createConicGradient(start, w / 2 + inset, h / 2 + inset);
  const rim = gradient(contexts[0]),
    halo = gradient(contexts[1]);
  const n = line ? 96 : angles.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      stop = line ? t : angles[i];
    const [core, light] = sample(t, position, energy, direction);
    rim.addColorStop(stop, core);
    halo.addColorStop(stop, light);
  }
  for (let i = 0; i < contexts.length; i++) {
    const ctx = contexts[i];
    const size = i === 0 ? stroke : i === 1 ? Math.max(3, stroke * 3.6) : 7 + s.falloff * 0.55;
    const cw = w + 2 * inset, ch = h + 2 * inset;
    if (i) {
      // Invalidate the whole halo, including the previous frame's blurred pixels.
      // Clip only the light source so the additional margin stays transparent.
      ctx.clearRect(-bleedX, -bleedY, cw + 2 * bleedX, ch + 2 * bleedY);
      if (!s.falloff) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, cw, ch);
      ctx.clip();
    } else ctx.clearRect(0, 0, cw, ch);
    ctx.beginPath();
    if (line) {
      const edge = Math.min(w * 0.22, r * 0.74);
      ctx.moveTo(inset + edge, h + inset);
      ctx.lineTo(w + inset - edge, h + inset);
      ctx.lineCap = 'round';
    } else ctx.roundRect(inset, inset, w, h, r);
    ctx.lineWidth = size;
    ctx.globalAlpha = Math.min(
      1,
      strength * (i === 0 ? 1 : i === 1 ? 0.8 : 0.58) * (i ? Math.min(1, s.falloff / 6) : 1),
    );
    ctx.strokeStyle = i === 0 ? rim : halo;
    ctx.stroke();
    if (i) ctx.restore();
  }
}
