// Standalone canvas drawing. The caller owns the clock, scale and suspension.
export type OrbState =
  | 'searching' | 'working' | 'solving' | 'listening' | 'connecting'
  | 'weaving' | 'composing' | 'breathing' | 'shaping';

const turn = Math.PI * 2;

// Sample a globe along tilted meridians. Bins keep the dots readable at
// inline sizes without paying for the full-size mesh on every frame.
function globe(columns: number, rows: number) {
  return Array.from({ length: columns * rows }, (_, i) => {
    const latitude = Math.PI * ((i % rows) + 1) / (rows + 1);
    const longitude = turn * Math.floor(i / rows) / columns;
    return { longitude, height: Math.cos(latitude), radius: Math.sin(latitude) };
  });
}
const small = globe(8, 5);
const medium = globe(10, 7);
const large = globe(14, 10);

export function paintOrb(
  ctx: CanvasRenderingContext2D, state: OrbState, pixels: number,
  diameter: number, time: number, dark: boolean,
) {
  const grid = diameter < 26 ? small : diameter < 48 ? medium : large;
  const half = pixels / 2;
  const unit = (pixels / diameter) * Math.max(0.64, diameter * 0.022);
  const extent = half - unit * 1.5;
  const tilt = 0.36 + 0.18 * Math.sin(time * 1.3);
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const breath = Math.sin(time * 2.4);
  ctx.save();
  ctx.fillStyle = dark ? '#fafafa' : '#181818';
  for (const { longitude, radius, height } of grid) {
    let angle = longitude + time * 0.82;
    let scale = 1;
    let light = 0.75;
    switch (state) {
      case 'searching':
        light = 0.48 + 0.95 * Math.max(0, Math.cos(longitude - time * 2.6)) ** 4;
        break;
      case 'solving':
        angle += height * Math.sin(time * 1.9) * 1.8;
        light = 0.8 + 0.5 * Math.cos(2 * longitude + time * 2);
        break;
      case 'working':
        angle += time * 1.2;
        light = 0.85 + 0.45 * Math.cos(longitude * 2);
        break;
      case 'listening':
        scale = 0.87 + 0.13 * Math.sin(8 * height + 5 * time);
        light = 0.9 + 0.5 * Math.sin(5 * height - 5 * time);
        break;
      case 'connecting':
        angle += Math.sign(height) * 0.9 * time;
        light = 1.25 - Math.abs(height - breath * 0.7) * 0.68;
        break;
      case 'weaving':
        angle += 0.45 * Math.cos(height * 5 + time * 2 + longitude * 2);
        break;
      case 'composing':
        light = 0.7 + 0.58 * Math.cos(height * 4 - time * 3);
        scale = 0.82 + 0.14 * light;
        break;
      case 'breathing':
        scale = 0.86 + 0.14 * breath;
        light = 0.85 + 0.25 * breath;
        break;
      case 'shaping':
        scale = 0.86 + 0.14 * Math.sin(3 * longitude + 2 * time + height);
        break;
    }
    const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
    const y = c * height - s * z;
    const depth = (1 + c * z + s * height) * 0.5;
    const r = extent * scale;
    ctx.globalAlpha = Math.min(1, Math.max(0.1, (0.28 + 0.83 * depth) * light));
    ctx.beginPath();
    ctx.arc(half + r * (0.96 * x - 0.28 * y), half + r * (0.28 * x + 0.96 * y),
      unit * (0.64 + depth * 0.55), 0, turn);
    ctx.fill();
  }
  ctx.restore();
}
