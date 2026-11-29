import type { Settings } from './settings';
export const mod = (n: number, count: number) => ((n % count) + count) % count;
export const offset = (index: number, position: number, count: number) => mod(index - position + count / 2, count) - count / 2;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

// Invert the time coordinate of the entrance curve before sampling its position.
export function entranceProgress(t: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 14; i++) {
    const u = (lo + hi) / 2, v = 1 - u;
    if (3*v*v*u*.16 + 3*v*u*u*.3 + u*u*u < t) lo = u;
    else hi = u;
  }
  return 1 - (1 - (lo + hi) / 2) ** 3;
}

export function paintWheel(panel: HTMLElement, rows: HTMLElement[], position: number, placement: 'left' | 'right' | 'bottom', settings: Settings) {
  const w = panel.offsetWidth, h = panel.offsetHeight;
  const edge = w < 480 ? 14 : Math.min(48, .06 * w);
  const bottom = placement === 'bottom';
  const baseRadius = bottom ? Math.min(w * .76, 480) : Math.max(w - edge, .62 * h);
  const radius = Math.max(40, baseRadius * settings.radiusScale / 100);
  const inner = radius - 30, step = bottom ? settings.bottomAngle : settings.sideAngle;
  const apex = Math.min(96, h * .32);
  panel.style.setProperty('--mm-apex', apex + 'px');
  panel.dataset.compact = String(w < 480);
  panel.style.setProperty('--mm-radius', radius + 'px');
  panel.style.setProperty('--mm-edge', edge + 'px');
  panel.style.setProperty('--mm-turn', ((bottom ? 90 : 0) + mod(position, 1) * (bottom ? -step : step)) + 'deg');
  const active = mod(Math.round(position), rows.length);
  rows.forEach((row, i) => {
    const d = offset(i, position, rows.length), distance = Math.abs(d), angle = d * step * Math.PI / 180;
    const x = bottom ? w / 2 + radius * Math.sin(angle) : edge + radius - inner * Math.cos(angle);
    const y = bottom ? apex + 32 + radius * (1 - Math.cos(angle)) : h / 2 + inner * Math.sin(angle);
    row.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + (bottom ? 0 : -step * settings.rowTilt / 100 * d) + 'deg) scale(' + (1 - settings.neighborShrink / 100 * Math.min(distance, 3)) + ')';
    const visibility = bottom ? clamp01((w < 480 ? 2 : 3) - distance) : clamp01(4 - distance);
    row.style.opacity = String(Math.max(0, 1 - settings.neighborFade / 100 * distance) * visibility);
    row.style.pointerEvents = visibility < .1 || distance > 3.3 ? 'none' : '';
    const target = row.firstElementChild as HTMLElement;
    target.tabIndex = i === active ? 0 : -1;
    target.setAttribute('aria-current', String(i === active));
  });
  return Math.max(1, (bottom ? radius : inner) * step * Math.PI / 180);
}
