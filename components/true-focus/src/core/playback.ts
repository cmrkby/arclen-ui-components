import type { Settings } from './settings';

export const direction = (s: Settings) => s.direction === 'forward' ? 1 : -1;

export function firstWord(s: Settings, count: number) {
  const offset = Math.min(count, s.start) - 1;
  return s.direction === 'forward' ? offset : count - 1 - offset;
}

/** A null destination leaves the last pose in place with no wake-up timer. */
export function advance(s: Settings, count: number, active: number, step: number) {
  const first = firstWord(s, count);
  if (count < 2) return null;
  if (active < 0) return s.ending === 'reveal' ? null : { index: first, step };
  if (s.ending === 'bounce') {
    if (active + step < 0 || active + step >= count) step = -step;
    return { index: active + step, step };
  }
  const next = (active + step + count) % count;
  if (next !== first) return { index: next, step };
  if (s.ending === 'last') return null;
  return { index: s.read || s.ending === 'reveal' ? -1 : first, step };
}

export function dwell(s: Settings, word: string) {
  if (s.cadence === 'even') return s.hold;
  // Stay close to the chosen pace. Quotation marks should not hide a pause.
  const text = word.replace(/[”’"')\]}»]+$/u, '');
  const letters = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  const punctuation = /[.!?…！？。]$/u.test(text) ? .35 : /[,;:—،，、]$/u.test(text) ? .2 : 0;
  const weight = Math.max(.78, Math.min(1.35, 1 + (letters - 5) * .055));
  return Math.round(s.hold * (weight + punctuation));
}
