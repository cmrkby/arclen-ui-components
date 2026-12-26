import type { Settings } from './settings';

export type Box = { l: number; r: number; t: number; b: number };
export type Pose = Box & {
  /** One weight per word, zero for blurred and one for fully resolved. */
  focus: number[];
  opacity: number;
  /** How far the side marks open to clear the letters during a pull. */
  open: number;
  /** Travel of the rule under the fixed index, in major divisions. */
  drift: number;
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
function smooth(time: number) {
  const t = clamp(time);
  return t * t * (3 - 2 * t);
}

// Accelerate a little earlier than a symmetric ease. The last part of the
// movement is a long, quiet approach with zero speed at the destination.
function glide(t: number, bias: number) {
  return smooth(t + bias * t * (1 - t));
}

const center = (box: Box) => (box.l + box.r) / 2;

export function resting(boxes: Box[], index: number, anchor = 0): Pose {
  return {
    ...boxes[index < 0 ? anchor : index],
    opacity: index < 0 ? 0 : 1,
    drift: 0,
    open: 0,
    focus: boxes.map((_, i) => index < 0 || i === index ? 1 : 0),
  };
}

function spread(box: Box, amount: number): Box {
  return { l: box.l - amount, r: box.r + amount, t: box.t - amount * .55, b: box.b + amount * .55 };
}

type Motion = Pick<Settings, 'easing' | 'focusShift' | 'lift' | 'wave'>;

export function pull(from: Pose, to: Pose, lead: number, overlap: number, velocity = 0, motion?: Motion) {
  const bias = motion?.easing === 'balanced' ? 0 : motion?.easing === 'quick' ? .86 : .44;
  const wave = (motion?.wave ?? 26) / 100;
  const liftRatio = (motion?.lift ?? 72) / 100;
  const height = Math.min(to.b - to.t, from.b - from.t);
  const distance = center(to) - center(from);
  const changeRow = Math.abs(from.t - to.t) > height * .6;
  const opening = !to.opacity;
  const closing = !from.opacity;
  const turn = changeRow || opening || closing ? 0 : Math.sign(distance);
  const sweep = Math.min(height * .5, Math.abs(distance) * .31);
  // Input can interrupt a pass. Carry the current horizontal velocity into
  // the new curve, with limited braking distance on a fast reversal.
  const limit = Math.min(height * 2, Math.abs(distance) * 1.6);
  const tangent = Math.min(limit, Math.max(-limit, velocity));
  // A redirect can start between ticks. Finish on a major tick even then.
  const end = { ...to, drift: Math.round(from.drift - turn) };
  const origin = from.focus.indexOf(Math.max(...from.focus));
  const destination = to.focus.indexOf(1);
  const anchor = opening ? origin : destination;
  const span = Math.max(1, anchor, from.focus.length - 1 - anchor);

  // Shift the optical handoff without moving either endpoint. A shorter
  // fade near the ends keeps even the highest overlap continuous.
  const midpoint = (changeRow || !bias ? .5 : bias > .44 ? .335 : .405) + (motion?.focusShift ?? 0) / 100;
  const half = Math.min(.34 - overlap * .08, Math.min(midpoint, 1 - midpoint) / (1 + overlap));
  const offset = Math.min(overlap * .25, half * overlap);

  function wordFocus(start: number, index: number, t: number) {
    const finish = to.focus[index];
    if (start === finish) return start;
    if (opening || closing) {
      // Only the full-line pause sends a soft wave through the other words.
      const delay = wave * Math.abs(index - anchor) / span;
      return mix(start, finish, smooth((t - delay) / (1 - wave)));
    }
    // Bring the next word into range before the previous one leaves it.
    // A single optical change per word preserves ligatures and joined scripts.
    const shift = finish ? -offset : offset;
    return mix(start, finish, smooth((t - midpoint - shift + half) / (2 * half)));
  }

  return (time: number): Pose => {
    if (time <= 0) return from;
    if (time >= 1) return end;
    const focus = from.focus.map((start, i) => wordFocus(start, i, time));
    if (opening || closing || changeRow) {
      // Let go locally and reacquire at the next line. No oversized frame
      // crossing the page, and no flash of the whole title on a line break.
      const depart = opening || (!closing && time < .5);
      const phase = opening || closing ? time : depart ? time * 2 : (time - .5) * 2;
      const opacity = depart ? from.opacity * (1 - smooth(phase / .78)) : smooth(phase / .86);
      const box = spread(depart ? from : to, height * .115 * (depart ? smooth(phase) : 1 - glide(phase, bias)));
      return { ...box, opacity, focus, open: depart ? from.open : 0, drift: from.drift };
    }

    const t = glide(time, bias);
    const envelope = 4 * t * (1 - t);
    const carry = tangent * time * (1 - time) ** 3;
    // The leading side stretches towards the next word. Both sides keep
    // moving until the last fraction of a pixel, including on short words.
    const extension = sweep * lead * envelope;
    // Keep the travelling corners clear of ascenders and descenders.
    const lift = sweep * .14 * envelope * liftRatio;
    return {
      l: mix(from.l, to.l, t) + carry - extension,
      r: mix(from.r, to.r, t) + carry + extension,
      t: mix(from.t, to.t, t) - lift,
      b: mix(from.b, to.b, t) + lift,
      opacity: mix(from.opacity, 1, t),
      open: mix(from.open * (1 - t), 1, envelope),
      drift: mix(from.drift, end.drift, smooth(time + .12 * time * (1 - time))),
      focus,
    };
  };
}
