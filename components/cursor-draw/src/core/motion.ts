import type { Settings } from './settings';

const glide = 'cubic-bezier(.36,.04,.22,1)';
const pace = [
  'cubic-bezier(.24,.23,.57,.91)',
  'cubic-bezier(.3,.12,.41,.92)',
  'cubic-bezier(.28,.15,.49,.98)',
  'cubic-bezier(.27,.11,.35,1)',
];
const land = 'cubic-bezier(.18,.85,.24,1)';
const point = (x: number, y: number) => `translate3d(${x}px,${y}px,0)`;

// Both the drawing tip and each edge use the same stops. The short sides get
// enough time to read even when the title is a long single line.
export function pathFor(width: number, height: number) {
  const across = 0.205 * (0.3 + (0.4 * width) / (width + height));
  const stops = [0.075, 0.075 + across, 0.28, 0.28 + across, 0.485];
  return [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
    [0, 0],
  ].map(([x, y], i) => ({
    x,
    y,
    at: stops[i],
  }));
}

export function draw(frame: HTMLElement, s: Settings, width: number, height: number) {
  const effects: Animation[] = [];
  const hold = s.repeat ? 1500 : 0;
  const duration = s.duration + hold + (s.repeat ? 320 : 0);
  function track(el: Element | null, keys: Keyframe[]) {
    if (!el) return;
    const timed: Keyframe[] = keys.map((key) => ({
      ...key,
      offset: (Number(key.offset) * s.duration) / duration,
    }));
    if (hold) {
      const end = timed[timed.length - 1];
      timed.push({ ...end, offset: (s.duration + hold) / duration, easing: glide });
      // Reset only after the hold. Keep the text in place as the selection fades.
      timed.push(el === frame ? { ...timed[0], offset: 1 } : { ...end, opacity: 0, offset: 1 });
    }
    const effect = el.animate(timed, { duration, iterations: s.repeat ? Infinity : 1, fill: 'both' });
    effects.push(effect);
  }
  const path = pathFor(width, height);
  // Use the finished size for layout so the resize cannot move the links.
  const initial = 100 / s.expand;
  track(frame, [
    { offset: 0, transform: `scale(${initial})` },
    { offset: 0.68, transform: `scale(${initial})`, easing: 'cubic-bezier(.32,.06,.23,.98)' },
    {
      offset: 0.85,
      transform: `scale(${1 + (1 - initial) * 0.048})`,
      easing: 'cubic-bezier(.18,.7,.21,1)',
    },
    { offset: 0.92, transform: 'scale(1)' },
    { offset: 1, transform: 'scale(1)' },
  ]);
  frame.querySelectorAll('.cd-line').forEach((edge, i) => {
    const axis = i % 2 === 0 ? 'scaleX' : 'scaleY';
    const hidden = { transform: axis + '(0)', opacity: 0 };
    track(edge, [
      { offset: 0, ...hidden },
      { offset: path[i].at, ...hidden, opacity: 1, easing: pace[i] },
      { offset: path[i + 1].at, transform: axis + '(1)', opacity: 1 },
      { offset: 1, transform: axis + '(1)', opacity: 1 },
    ]);
  });
  frame.querySelectorAll('.cd-node').forEach((handle, i) => {
    const at = 0.48 + i * 0.005;
    const hidden = { transform: 'scale(.62)', opacity: 0 };
    track(handle, [
      { offset: 0, ...hidden },
      { offset: at, ...hidden, easing: land },
      { offset: at + 0.055, transform: 'scale(1.08)', opacity: 1 },
      { offset: at + 0.087, transform: 'scale(1)', opacity: 1 },
      { offset: 1, transform: 'scale(1)', opacity: 1 },
    ]);
  });
  const corner = point(width, 0);
  // Come in on an arc and skim above the top edge on the way back to the grip.
  track(frame.querySelector('.cd-pointer'), [
    { offset: 0, opacity: 0, transform: point(41, 32) + ' rotate(-13deg)', easing: 'ease-out' },
    { offset: 0.035, opacity: 1, transform: point(12, 18) + ' rotate(-6deg)', easing: 'ease-out' },
    ...path.map(({ at, x, y }, i) => ({
      offset: at,
      opacity: 1,
      transform: point(x, y),
      easing: pace[i] ?? glide,
    })),
    { offset: 0.507, opacity: 1, transform: point(0, 0), easing: 'cubic-bezier(.36,0,.71,.52)' },
    {
      offset: 0.568,
      opacity: 1,
      transform: point(0.47 * width, -Math.min(height * 0.055, 13)) + ' rotate(8deg)',
      easing: 'cubic-bezier(.2,.5,.36,1)',
    },
    { offset: 0.64, opacity: 1, transform: corner, easing: land },
    { offset: 0.68, opacity: 1, transform: corner + ' scale(.86)' },
    { offset: 0.84, opacity: 1, transform: corner + ' scale(.86)', easing: land },
    { offset: 0.9, opacity: 1, transform: corner + ' scale(1.025)', easing: glide },
    { offset: 1, opacity: 1, transform: point(width + 6, 11) + ' rotate(-4deg)' },
  ]);
  if (s.expand > 100)
    track(frame.querySelector('.cd-guides'), [
      { offset: 0, opacity: 0 },
      { offset: 0.787, opacity: 0, easing: land },
      { offset: 0.84, opacity: 0.65 },
      { offset: 0.885, opacity: 0.65, easing: glide },
      { offset: 1, opacity: 0 },
    ]);
  const hidden = { opacity: 0, transform: 'translateY(-3px)' };
  track(frame.querySelector('.cd-measure'), [
    { offset: 0, ...hidden },
    { offset: 0.53, ...hidden, easing: land },
    { offset: 0.61, opacity: 1, transform: 'translateY(0)' },
    { offset: 1, opacity: 1, transform: 'translateY(0)' },
  ]);
  return effects;
}
