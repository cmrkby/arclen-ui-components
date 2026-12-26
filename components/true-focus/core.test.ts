// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, mount, render, resolveSettings } from './src/core';
import { advance, dwell, firstWord } from './src/core/playback';
import { pull, resting } from './src/core/lens';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.replaceChildren();
});

it('uses manifest settings, pins palettes and rejects arbitrary CSS', () => {
  expect(resolveSettings(null)).toEqual(defaults);
  expect(resolveSettings(defaults)).toEqual(defaults);
  for (const p of manifest.previews) expect(resolveSettings(p.settings)).toMatchObject({ ...p.settings, followTheme: false });
  expect(resolveSettings({ mode: 'unknown', sentence: ' ', accent: 'red', blur: NaN, googleFont: 'x);color:red' })).toEqual(defaults);
  expect(resolveSettings({ hold: Infinity, travel: 1, start: 123, stroke: 1.68, accent: '#baba00' })).toMatchObject({
    hold: defaults.hold, travel: 100, start: 80, stroke: 1.5, followTheme: false,
  });
});

it('renders a readable sentence without script and escapes user content', () => {
  const el = document.createElement('div');
  el.innerHTML = render({ sentence: '  "Hello"   & <img src=x>  ' });
  expect(el.querySelector('img, script, [role], .tf-soft')).toBeNull();
  expect(el.querySelector('.tf-sharp')!.textContent).toBe('"Hello" & <img src=x>');
});

const boxes = [
  { l: 10, r: 90, t: 20, b: 80 },
  { l: 115, r: 210, t: 20, b: 80 },
  { l: 10, r: 95, t: 105, b: 165 },
];
const first = resting(boxes, 0);
const next = resting(boxes, 1);

it('trades focus between whole words with adjustable overlap', () => {
  const at = pull(first, next, .14, .2);
  const mid = at(.405);
  expect(mid.focus[0]).toBeGreaterThan(.5);
  expect(mid.focus[1]).toBeGreaterThan(.5);
  expect(mid.focus[2]).toBe(0);
  expect(pull(first, next, .14, 0)(.405).focus).toEqual([.5, .5, 0]);
  expect(at(.25).focus[0]).toBeGreaterThan(mid.focus[0]);
  expect(at(.65).focus[1]).toBeGreaterThan(mid.focus[1]);
});

it('lets the leading edge open in either direction and settles without overshoot', () => {
  for (const [from, to, dir] of [[first, next, 1], [next, first, -1]] as const) {
    const at = pull(from, to, .14, .2);
    expect(at(0)).toEqual(from);
    expect(at(1)).toEqual({ ...to, drift: -dir });
    const rigid = pull(from, to, 0, .2)(.4);
    expect(at(.4).r).toBeGreaterThan(rigid.r);
    expect(at(.4).l).toBeLessThan(rigid.l);
    for (let i = 1; i <= 60; i++) {
      const a = at((i - 1) / 60), b = at(i / 60);
      expect(dir * (b.l - a.l)).toBeGreaterThan(0);
      expect(dir * (b.r - a.r)).toBeGreaterThan(0);
    }
    expect(Math.abs(at(.99).l - to.l)).toBeLessThan(.05);
  }
});

it('brakes an interrupted pull from its current position and finishes on a tick', () => {
  const mid = pull(first, next, .14, .2)(.42);
  const back = pull(mid, first, .14, .2, 48);
  expect(back(0)).toEqual(mid);
  expect(back(.001).l).toBeGreaterThan(mid.l);
  expect(back(.25).l).toBeLessThan(mid.l);
  expect(back(1).focus).toEqual(first.focus);
  expect(Number.isInteger(back(1).drift)).toBe(true);
});

it('changes rows while the corners are invisible and keeps unrelated words soft', () => {
  const at = pull(first, resting(boxes, 2), .14, .2);
  expect(at(.49).opacity).toBe(0);
  expect(at(.5).opacity).toBe(0);
  expect(at(.49).b).toBeLessThan(at(.5).t);
  expect(at(.5).focus[1]).toBe(0);
  expect(at(1).focus).toEqual([0, 0, 1]);
});

it('releases the title in reading distance order and returns at the starting word', () => {
  const full = resting(boxes, -1);
  const open = pull(resting(boxes, 2), full, .14, .2);
  expect(open(.4).focus[1]).toBeGreaterThan(open(.4).focus[0]);
  expect(open(1)).toEqual(full);
  const close = pull(full, first, .14, .2);
  expect(close(.4).focus[0]).toBe(1);
  expect(close(1)).toEqual(first);
});

function scene() {
  const host = document.createElement('div');
  document.body.appendChild(host);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('tf-word') ? new DOMRect(10, 20, 100, 80) : new DOMRect(0, 0, 600, 240);
  });
  return host;
}
it('allows only the frame styles in the catalogue and falls back to corners', () => {
  expect(defaults.frameStyle).toBe('corners');
  expect(resolveSettings({ frameStyle: '" onmouseover="x' }).frameStyle).toBe('corners');
  const host = scene();
  const c = mount(host, { mode: 'manual', start: 2, scale: false });
  const frame = host.querySelector<HTMLElement>('.tf-sight')!;
  const stage = host.querySelector<HTMLElement>('.tf-stage')!;
  stage.focus();
  for (const frameStyle of ['aperture', 'gate', 'register', 'corners']) {
    c.update({ frameStyle });
    expect(frame.dataset.frame).toBe(frameStyle);
    expect(document.activeElement).toBe(stage);
    expect(stage.dataset.word).toBe('2');
    expect(stage.querySelector('.tf-scale')).toBeNull();
    expect(frame.getAttribute('aria-hidden')).toBe('true');
  }
  c.update({ frame: false, frameStyle: 'register' });
  expect(host.querySelector('.tf-sight')).toBeNull();
  c.update({ frameStyle: 'gate' });
  c.update({ frame: true });
  expect(host.querySelector('.tf-sight')?.getAttribute('data-frame')).toBe('gate');
  c.destroy();
});

it('opens the side marks during travel and preserves the pose on a style change', () => {
  const at = pull(first, next, .14, .2);
  expect(at(0).open).toBe(0);
  expect(at(.4).open).toBeGreaterThan(.99);
  expect(at(1).open).toBe(0);
  const mid = at(.6);
  expect(pull(mid, first, .14, .2)(.0001).open).toBeCloseTo(mid.open, 5);

  vi.useFakeTimers();
  const host = scene();
  const c = mount(host, { hold: 500, travel: 600 });
  vi.advanceTimersByTime(740);
  const frame = host.querySelector<HTMLElement>('.tf-sight')!;
  const style = frame.style.cssText;
  c.update({ frameStyle: 'aperture' });
  expect(frame.style.cssText).toBe(style);
  expect(frame.dataset.frame).toBe('aperture');
  vi.advanceTimersByTime(430);
  expect(frame.style.getPropertyValue('--tf-open')).toBe('0');
  c.destroy();
});

it('uses one keyboard stop, replays and handles a shorter edit safely', () => {
  const host = scene();
  const c = mount(host, { mode: 'manual', start: 2 });
  const stage = host.querySelector<HTMLElement>('[role=slider]')!;
  expect(host.querySelectorAll('[tabindex]')).toHaveLength(1);
  expect(stage.getAttribute('aria-label')).toBe(defaults.sentence);
  expect(stage.querySelector('.tf-sight')!.getAttribute('aria-hidden')).toBe('true');
  expect(stage.textContent?.trim()).toBe(defaults.sentence);
  const press = (key: string) => stage.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  press('End');
  expect(stage.dataset.word).toBe('3');
  press('ArrowRight');
  expect(stage.dataset.word).toBe('1');
  press('ArrowLeft');
  expect(stage.dataset.word).toBe('3');
  c.replay();
  expect(stage.dataset.word).toBe('2');
  c.update({ sentence: 'Alone' });
  expect(host.querySelector('.tf-stage')!.getAttribute('data-word')).toBe('1');
  expect(host.querySelector('[role]')).toBeNull();
  c.destroy();
  c.resume();
  c.update({ sentence: 'No restart' });
  expect(host.childElementCount).toBe(0);
});

it('freezes a word and its remaining dwell time on pause', () => {
  vi.useFakeTimers();
  const host = scene();
  const c = mount(host, { hold: 500 });
  const stage = host.querySelector<HTMLElement>('.tf-stage')!;
  vi.advanceTimersByTime(300);
  c.pause();
  vi.advanceTimersByTime(1300);
  expect(stage.dataset.word).toBe('1');
  c.resume();
  vi.advanceTimersByTime(205);
  expect(stage.dataset.word).toBe('2');
  c.destroy();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps a pull in flight when the layout has not changed', () => {
  vi.useFakeTimers();
  const host = scene();
  const c = mount(host, { hold: 500, travel: 600 });
  const word = host.querySelector<HTMLElement>('.tf-word')!;
  vi.advanceTimersByTime(740);
  const current = word.style.opacity;
  expect(Number(current)).toBeLessThan(1);
  expect(Number(current)).toBeGreaterThan(defaults.opacity / 100);
  window.dispatchEvent(new Event('resize'));
  expect(word.style.opacity).toBe(current);
  vi.advanceTimersByTime(500);
  expect(Number(word.style.opacity)).toBeCloseTo(defaults.opacity / 100);
  c.destroy();
});

it('leaves static titles sharp and the font link scoped to its owner', () => {
  const host = scene();
  const c = mount(host, { googleFont: 'Alegreya Sans', mode: 'static' });
  expect(document.head.querySelector('link')?.href).toContain('Alegreya%20Sans');
  expect(host.querySelector('.tf-soft, .tf-sight, [tabindex]')).toBeNull();
  c.update({ mode: 'manual', googleFont: '' });
  expect(document.head.querySelector('link')).toBeNull();
  expect(host.querySelector('[data-lens]')).not.toBeNull();
  c.destroy();
});

it('bounds new controls, validates choices and keeps timing defaults compatible', () => {
  expect(resolveSettings({ divisions: 1000, focusShift: -80, response: -12, markWidth: 73.1, tint: -1,
    markPosition: '<script>', ending: 'whatever', easing: 'invalid' })).toMatchObject({
    divisions: 8, focusShift: -22, response: 0, markWidth: 74, tint: 0,
    markPosition: 'bottom', ending: 'repeat', easing: 'glide',
  });
  for (const t of [.1, .245, .41, .63, .9]) {
    expect(pull(first, next, .14, .2, 0, defaults)(t)).toEqual(pull(first, next, .14, .2)(t));
  }
});

it('lets the frame lead or follow the type without a jump at either end', () => {
  for (const easing of ['glide', 'balanced', 'quick'] as const) {
    const early = pull(first, next, .14, .65, 0, { ...defaults, easing, focusShift: -22 });
    const late = pull(first, next, .14, .65, 0, { ...defaults, easing, focusShift: 32 });
    expect(early(.48).focus[1]).toBeGreaterThan(late(.48).focus[1]);
    expect(early(.48).r).toBe(late(.48).r);
    expect(early(.000001).focus[1]).toBeCloseTo(0, 6);
    expect(late(.999999).focus[0]).toBeCloseTo(0, 6);
  }
  expect(pull(first, next, 0, .2, 0, { ...defaults, lift: 0 })(.42).t).toBe(first.t);
  expect(pull(first, next, 0, .2, 0, { ...defaults, lift: 90 })(.42).t).toBeLessThan(first.t);
  const all = resting(boxes, -1);
  const even = pull(first, all, .14, .2, 0, { ...defaults, wave: 0 })(.41);
  expect(even.focus[1]).toBe(even.focus[2]);
});

it('can pause longer on punctuation and longer words in natural mode', () => {
  const s = resolveSettings({ cadence: 'natural', hold: 1000 });
  expect(dwell(defaults, 'Photography.')).toBe(defaults.hold);
  expect(dwell(s, 'a')).toBeLessThan(dwell(s, 'Light'));
  expect(dwell(s, 'Light')).toBeLessThan(dwell(s, 'Photography'));
  expect(dwell(s, '“Light.”')).toBeGreaterThan(dwell(s, 'Light,'));
  expect(dwell(s, '光。')).toBeGreaterThan(dwell(s, '光'));
});

it('walks in reverse from the end and bounces without repeating endpoints', () => {
  const s = resolveSettings({ direction: 'reverse', ending: 'bounce' });
  expect(firstWord(s, 3)).toBe(2);
  expect(firstWord({ ...s, start: 80 }, 3)).toBe(0);
  const seq = [2];
  let step = -1;
  for (let i = 0; i < 5; i++) {
    const n = advance(s, 3, seq[i], step)!;
    step = n.step;
    seq.push(n.index);
  }
  expect(seq).toEqual([2, 1, 0, 1, 2, 1]);
  expect(advance(s, 1, 0, 1)).toBeNull();
  expect(advance({ ...s, ending: 'repeat', read: 0 }, 3, 0, -1)?.index).toBe(2);
});

it.each(['reveal', 'last'])('finishes %s once, then waits for replay with no timer', ending => {
  vi.useFakeTimers();
  const host = scene();
  const c = mount(host, { direction: 'reverse', hold: 200, travel: 100, read: 0, ending, tint: 85 });
  const stage = host.querySelector<HTMLElement>('.tf-stage')!;
  expect(stage.dataset.word).toBe('3');
  vi.advanceTimersByTime(2000);
  expect(stage.dataset.word).toBe(ending === 'last' ? '1' : '0');
  expect(vi.getTimerCount()).toBe(0);
  if (ending === 'reveal') {
    expect(stage.querySelector<HTMLElement>('.tf-sight')!.style.opacity).toBe('0');
    for (const word of stage.querySelectorAll<HTMLElement>('.tf-word')) {
      expect(word.style.opacity).toBe('1');
      expect(word.style.color).toBe('');
    }
  }
  c.replay();
  expect(stage.dataset.word).toBe('3');
  c.destroy();
});

it('edits scale, lens and frame in place during a moving pull', () => {
  vi.useFakeTimers();
  const host = scene();
  const c = mount(host, { hold: 400, travel: 600 });
  const stage = host.querySelector<HTMLElement>('.tf-stage')!;
  const frame = stage.querySelector<HTMLElement>('.tf-sight')!;
  vi.advanceTimersByTime(640);
  const position = frame.style.getPropertyValue('--tf-open');
  c.update({ markPosition: 'both', markWidth: 96, divisions: 6, markOpacity: 38, frameOpacity: 84, glow: 0,
    extraHeight: 12, frameOffset: 2, align: 'end', blur: 1.5, tint: 40, ground: '#eafbff', travel: 1300 });
  expect(host.querySelector('.tf-stage')).toBe(stage);
  expect(host.querySelector('.tf-sight')).toBe(frame);
  expect(frame.style.getPropertyValue('--tf-open')).toBe(position);
  expect(frame.querySelectorAll('.tf-scale')).toHaveLength(2);
  expect(frame.querySelectorAll('.tf-ticks i')).toHaveLength(98);
  expect(frame.style.opacity).toBe('0.84');
  expect(stage.style.getPropertyValue('--tf-align')).toBe('end');
  expect(stage.style.getPropertyValue('--tf-marks')).toBe('0.96em');
  expect(host.firstElementChild!.hasAttribute('data-theme')).toBe(false);
  vi.advanceTimersByTime(400);
  expect(frame.style.getPropertyValue('--tf-open')).toBe('0');
  c.update({ markPosition: 'top', followTheme: true, tint: 0 });
  expect(frame.querySelectorAll('.tf-scale')).toHaveLength(1);
  expect(host.firstElementChild!.hasAttribute('data-theme')).toBe(true);
  c.destroy();
});

it('starts a new one-pass title even if the loop has reached the full line', () => {
  vi.useFakeTimers();
  const host = scene();
  const c = mount(host, { hold: 200, travel: 100, read: 1000 });
  const current = () => host.querySelector<HTMLElement>('.tf-stage')!.dataset.word;
  vi.advanceTimersByTime(1100);
  expect(current()).toBe('0');
  c.update({ ending: 'reveal', frameStyle: 'aperture' });
  expect(current()).toBe('1');
  vi.advanceTimersByTime(340);
  expect(current()).toBe('2');
  c.update({ frameOpacity: 72 });
  expect(current()).toBe('2');
  vi.advanceTimersByTime(1800);
  expect(current()).toBe('0');
  expect(vi.getTimerCount()).toBe(0);
  c.destroy();
});
