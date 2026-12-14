import type { Settings } from './settings';

// All lengths use the natural card as their coordinate system. Scaling a card
// changes the dimensions of the paths and their softness together.
export const width = 534;
export const height = 446;
export const ratio = { classic: width / height, square: 1, portrait: 4 / 5, wide: 3 / 2 };
export const relative = (px: number) => ((px * 100) / width).toFixed(5) + 'cqw';

type Shape = [left: number, top: number, size: number, rotation: number, phase: number];
const shapes: Shape[] = [
  [0, 56.51, 90.57, 279.59, 0.28164],
  [0, 23.1, 51.96, 61.36, 0.97286],
  [17.21, 69.5, 167.56, 66.09, 0.45683],
  [39.86, 44.13, 62.65, 90.54, 0.67483],
  [75.11, 32.69, 84.55, 299.43, 0.12383],
  [49.38, 56.46, 69.36, 222.54, 0.94104],
  [51.64, 72.16, 127.78, 146.66, 0.3674],
  [61.48, 84.68, 62.06, 43.17, 0.45381],
  [88.46, 26.48, 164.7, 135.01, 0.49992],
];
const turn = Math.PI * 2;

export function position(s: Settings, index: number, progress: number) {
  const [, , , rotation, offset] = shapes[index];
  const phase = (1 + offset + progress) % 1;
  const amount = s.ease / 100;
  // A wave traces its path out and back. Orbit and Drift keep moving forward.
  const linear = 1 - Math.abs(2 * phase - 1);
  const rise = (1 - Math.cos(turn * phase)) / 2;
  const wave = linear + (rise * rise * (3 - 2 * rise) - linear) * amount;
  const angle = s.path === 'wave' ? turn * wave : turn * phase - amount * 0.65 * Math.sin(turn * phase);
  // The three shapes in each tone share a range, but keep their own phase.
  const range = (index % 3 === 0 ? s.flameTravel : index % 3 === 1 ? s.lightTravel : s.coalTravel) / 100;
  const x = s.travelX * range * Math.sin(angle + index);
  const y = s.travelY * range * Math.cos((s.path === 'wave' ? 2 : 1) * angle + index * (s.path === 'drift' ? 2 : 1));
  return (
    'translate(-50%,-50%) translate(' +
    relative(x) +
    ',' +
    ((y * 100) / height).toFixed(5) +
    'cqh) rotate(' +
    rotation +
    'deg) scale(' +
    s.scale / 100 +
    ')'
  );
}

export function field(s: Settings) {
  return shapes
    .map(
      ([left, top, size], index) =>
        '<i style="left:' +
        left +
        '%;top:' +
        top +
        '%;width:' +
        size +
        '%;height:' +
        size +
        '%;transform:' +
        position(s, index, s.start / 100) +
        '"></i>',
    )
    .join('');
}
