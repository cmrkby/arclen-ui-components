import type { Settings } from './settings';

const sets = {
  classic: '·.-~=+x*o',
  binary: '01',
  symbols: '·:+/<>%#@',
};
export function characterRamp(s: Settings) {
  const text = s.characterSet === 'custom' ? s.characters.replace(/[\s\p{C}]/gu, '') : sets[s.characterSet];
  return Array.from(text || sets.classic);
}

// A fixed step keeps the same wave speed on 60 and 120 Hz displays.
export const stepMs = 1000 / 60;
export class WaveField {
  readonly dx: number;
  readonly dy: number;
  readonly cols: number;
  readonly rows: number;
  current: Float32Array;
  private previous: Float32Array;
  private age = 0;
  private quiet = 0;
  active = false;
  constructor(width: number, height: number, s: Settings) {
    // Keep the whole surface responsive even on ultra-wide hosts.
    this.dx = Math.max(s.spacing * 0.85, width / 480);
    this.dy = Math.max((s.spacing * s.rowHeight) / 100, height / 320);
    this.cols = Math.ceil(width / this.dx) + 2;
    this.rows = Math.ceil(height / this.dy) + 2;
    this.current = new Float32Array(this.cols * this.rows);
    this.previous = new Float32Array(this.current.length);
  }

  clear() {
    this.current.fill(0);
    this.previous.fill(0);
    this.active = false;
    this.quiet = this.age = 0;
  }

  pulse(x: number, y: number, radius: number, power: number) {
    const gx = Math.max(1, Math.min(this.cols - 2, Math.round(x / this.dx)));
    const gy = Math.max(1, Math.min(this.rows - 2, Math.round(y / this.dy)));
    const r2 = radius * radius;
    for (let row = Math.max(1, Math.ceil(gy - radius)); row <= Math.min(this.rows - 2, gy + radius); row++) {
      for (
        let col = Math.max(1, Math.ceil(gx - radius));
        col <= Math.min(this.cols - 2, gx + radius);
        col++
      ) {
        const d2 = (row - gy) ** 2 + (col - gx) ** 2;
        if (d2 >= r2) continue;
        const i = row * this.cols + col;
        this.current[i] = Math.min(32, this.current[i] + power * (1 - d2 / r2));
      }
    }
    this.active = true;
    this.age = this.quiet = 0;
  }

  sweep(x: number, y: number, dx: number, dy: number, pressed: boolean, s: Settings) {
    const distance = Math.hypot(dx, dy);
    if (distance < 1.4) return;
    const radius = s.radius * (pressed ? 1.5 : 1);
    const force =
      ((Math.min(3.5, (distance * 0.12 * s.sensitivity) / 100) * s.strength) / 100) *
      (pressed ? 1 + s.dragBoost / 100 : 1);
    const points = Math.max(1, Math.min(48, Math.ceil(distance / (this.dx * 0.55))));
    for (let i = 0; i < points; i++) this.pulse(x - (dx * i) / points, y - (dy * i) / points, radius, force);
  }

  step(s: Settings) {
    this.age += stepMs;
    if (this.age >= s.decay) {
      this.clear();
      return;
    }
    // Use the older plane as the destination. Coupling stays below 0.5 for stability.
    const w = this.cols,
      src = this.current,
      dst = this.previous;
    const coupling = (0.3 * s.spread) / 100,
      damping = Math.exp(-75 / s.decay);
    let peak = 0;
    for (let y = 1; y < this.rows - 1; y++) {
      const end = (y + 1) * w - 1;
      for (let i = y * w + 1; i < end; i++) {
        const next = (coupling * (src[i - w] + src[i + w] + src[i - 1] + src[i + 1]) - dst[i]) * damping;
        dst[i] = next;
        peak = Math.max(peak, Math.abs(next));
      }
    }
    this.previous = src;
    this.current = dst;
    this.quiet = peak < 0.08 ? this.quiet + 1 : 0;
    if (this.quiet > 4) this.clear();
  }

  paint(ctx: CanvasRenderingContext2D, s: Settings, ramp: string[]) {
    const tail = Math.min(1, (s.decay - this.age) / Math.min(240, s.decay * 0.35));
    const opacity = (s.intensity / 100) * Math.max(0, tail);
    ctx.fillStyle = s.signal;
    ctx.font = Math.round((s.spacing * s.glyphSize) / 100) + 'px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    for (let i = 0; i < this.current.length; i++) {
      const amplitude = Math.abs(this.current[i]);
      if (amplitude < 0.14) continue;
      const level = Math.min(ramp.length - 1, Math.floor(amplitude * 0.245 * ramp.length));
      ctx.globalAlpha = opacity * Math.min(1, (amplitude - 0.12) * 0.44);
      ctx.fillText(
        ramp[level]!,
        ((i % this.cols) - 0.5) * this.dx,
        (Math.floor(i / this.cols) - 0.5) * this.dy,
      );
    }
    ctx.globalAlpha = 1;
  }
}
