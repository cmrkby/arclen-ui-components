import { paintOrb, type OrbState } from './orb';
import type { Settings } from './settings';

// Project evenly spaced rings of points around a tilted axis. Depth determines
// radius and ink coverage, so the rear surface stays visible through the gaps.
const tau = Math.PI * 2;
const rings = Array.from({ length: 15 }, (_, i) => {
  const angle = ((i + 0.5) * Math.PI) / 15;
  const radius = Math.sin(angle);
  return { height: Math.cos(angle), radius, count: Math.round(29 * radius) };
});

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, alpha: number) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fill();
}

export function isOrb(mode: Settings['indicator']): mode is OrbState {
  return mode !== 'none' && mode !== 'sphere' && mode !== 'matrix' && mode !== 'rings';
}

// All signals share session time. Inspecting a source freezes them at
// exactly the same point as the text, without extra animation loops.
export function drawIndicator(
  canvas: HTMLCanvasElement,
  elapsed: number,
  { indicator: mode, indicatorSize: diameter, indicatorSpeed }: Settings,
  ink: string,
  dark: boolean,
  reduced: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const size = canvas.width;
  const t = (elapsed / 1000) * (indicatorSpeed / 100);
  ctx.clearRect(0, 0, size, size);
  if (isOrb(mode)) {
    paintOrb(ctx, mode, size, diameter, reduced ? 0.6 : t, dark);
    return;
  }
  ctx.fillStyle = ink;
  if (mode === 'rings') {
    // Nested arcs share an off-centre origin. Rotate the pattern inside a
    // fixed circular aperture so its footprint never changes beside the word.
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.beginPath();
    ctx.arc(0, 0, size / 2, 0, tau);
    ctx.clip();
    ctx.rotate(t * 0.68);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ink;
    ctx.lineWidth = size * 0.085;
    for (let i = 0; i < 6; i++) {
      const radius = size * (0.065 + i * 0.19);
      ctx.beginPath();
      ctx.ellipse(-0.32 * size, -0.25 * size, radius, radius * 0.92, 0, 0, tau);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (mode === 'matrix') {
    const cell = size / 4;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const crest = (0.5 + 0.5 * Math.cos(4 * t - (x + y) * 0.86)) ** 3;
        const side = cell * (0.56 + 0.13 * crest);
        ctx.globalAlpha = 0.28 + 0.72 * crest;
        ctx.beginPath();
        ctx.roundRect((x + 0.5) * cell - side / 2, (y + 0.5) * cell - side / 2, side, side, side * 0.2);
        ctx.fill();
      }
    }
    return;
  }
  const tilt = 0.39 + 0.24 * Math.sin(t * 0.65);
  const sin = Math.sin(tilt),
    cos = Math.cos(tilt);
  const r = size * 0.46,
    center = size / 2;
  for (const { height, radius, count } of rings) {
    const spin = t * 0.64 + height * 0.55 + 0.15 * Math.sin(4 * height - t);
    for (let j = 0; j < count; j++) {
      const a = spin + (j * tau) / count;
      const x = radius * Math.cos(a),
        z = radius * Math.sin(a);
      const y = height * cos - z * sin;
      const depth = (1 + height * sin + z * cos) / 2;
      dot(
        ctx,
        center + r * (0.9 * x - 0.436 * y),
        center + r * (0.436 * x + 0.9 * y),
        size * (0.01 + 0.014 * depth),
        0.16 + 0.84 * depth ** 1.8,
      );
    }
  }
}

export function drawWave(canvas: HTMLCanvasElement, time: number, height: number, color: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  const t = time / 1000;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const band = i / 6;
    ctx.globalAlpha = 0.32 + 0.6 * Math.abs(2 * band - 1);
    ctx.beginPath();
    for (let x = 0; x <= 90; x++) {
      const u = x / 90;
      const envelope = Math.sin(Math.PI * u) ** 1.6;
      const phase = tau * (u * 2.2 - t * 0.26 + band * 0.49);
      const drift = Math.cos(tau * (u * 1.25 + t * 0.16 + band * 0.16));
      const y = Math.sin(phase + 0.56 * drift) * (0.74 + 0.22 * Math.cos(tau * u + t * 1.6)) + 0.22 * drift;
      ctx.lineTo(u * w, h / 2 + h * 0.31 * height * envelope * y);
    }
    ctx.stroke();
  }
}
