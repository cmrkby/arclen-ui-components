// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import manifest from './component.json';
import { defaults, resolveSettings, render, mount } from './src/core';
import { drawIndicator } from './src/core/signal';

describe('Activity Trail', () => {
  it('clamps playback, layout, source count and malformed settings', () => {
    expect(
      resolveSettings({
        duration: 50,
        rate: 2,
        count: 30,
        answer2: 'A second note',
        inset: Infinity,
        radius: -2,
        stream: '<style>',
        paper: '#ffe',
      }),
    ).toMatchObject({
      duration: 32,
      rate: 25,
      count: 3,
      answer2: 'A second note',
      answer1: defaults.answer1,
      inset: defaults.inset,
      radius: 0,
      stream: 'smooth',
      paper: defaults.paper,
    });
    expect(resolveSettings(null)).toEqual(defaults);
    expect(resolveSettings({ accent: '#abcdef' }).followTheme).toBe(false);
  });
  it('renders frameless by default and validates optional card settings', () => {
    expect(render()).toContain('data-card="false"');
    expect(render({ showCard: true })).toContain('data-card="true"');
    expect(resolveSettings({ showCard: 'true', cardBorderWidth: 12, cardShadow: -5, cardBorder: 'url(x)' }))
      .toMatchObject({ showCard: false, cardBorderWidth: 4, cardShadow: 0, cardBorder: defaults.cardBorder });
    expect(resolveSettings({ showCard: true }).followTheme).toBe(true);
    expect(resolveSettings({ cardBackground: '#ffffff' }).followTheme).toBe(false);
  });
  it('keeps the active dot tint separate from the monochrome orb and site theme', () => {
    expect(defaults).toMatchObject({
      typeface: 'inter',
      answerTypeface: 'inter',
      indicator: 'searching',
      showLine: true,
      indicatorSize: 20,
      tintDots: true,
      dotColor: '#f54e00',
      accent: '#b8b8b8',
    });
    expect(resolveSettings({ dotColor: '#8090ab' }).followTheme).toBe(true);
    expect(resolveSettings({ tintDots: false })).toEqual({ ...defaults, tintDots: false });
  });
  it('draws the tuned orb presets on the session clock and freezes the reduced-motion frame', () => {
    const canvas = document.createElement('canvas');
    const arc = vi.fn();
    const ctx = { clearRect() {}, save() {}, restore() {}, beginPath() {}, arc, fill() {} };
    vi.spyOn(canvas, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const states = manifest.settings.find(({ key }) => key === 'indicator')!.options!
      .map(({ value }) => value).filter(value => !['none', 'matrix', 'sphere', 'rings'].includes(value));
    const snapshots = new Set<string>();
    for (const indicator of states) {
      const draw = (time: number, speed: number, reduced: boolean, size = 20) => {
        arc.mockClear();
        const settings = resolveSettings({ indicator, indicatorSpeed: speed, indicatorSize: size });
        expect(settings.indicator).toBe(indicator);
        drawIndicator(canvas, time, settings, '#f54e00', true, reduced);
        expect(arc).toHaveBeenCalled();
        return JSON.stringify(arc.mock.calls);
      };
      const frame = draw(2000, 150, false);
      snapshots.add(frame);
      expect(draw(3000, 100, false)).toBe(frame);
      expect(draw(1000, 100, false)).not.toBe(frame);
      expect(draw(7000, 100, true, 64)).toBe(draw(0, 150, true, 64));
    }
    expect(snapshots.size).toBe(9);
  });
  it('escapes every authored surface and validates font names before rendering', () => {
    const bad = '</p><script>alert(1)</script>';
    const html = render({
      question: bad,
      source1: bad,
      step1: bad,
      answer1: bad,
      googleFont: 'a";background:url(x)',
      answerGoogleFont: 'A:B',
      autoplay: false,
    });
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toMatch(/<script>|url\(x\)|fonts.googleapis/);
    expect(html).toContain('Start session');
    expect(
      render({ googleFont: 'DM Sans', answerGoogleFont: 'DM Sans' }).match(/fonts.googleapis/g),
    ).toHaveLength(1);
  });
  it('includes only enabled answers in the static transcript', () => {
    const html = render({ count: 1, sources: false });
    expect(html).toContain(defaults.answer1);
    expect(html).not.toContain(defaults.answer2);
    expect(html).not.toContain(defaults.source1);
  });
});
describe('session lifecycle', () => {
  let next: FrameRequestCallback | undefined;
  let observe: (entries: { isIntersecting: boolean }[]) => void;
  let reduced = false;
  const media = new EventTarget();
  const host = document.createElement('div');
  const find = (q: string) => host.querySelector<HTMLElement>(q)!;
  const frame = (n: number) => {
    const f = next;
    next = undefined;
    f?.(n);
  };
  beforeEach(() => {
    document.body.append(host);
    reduced = false;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.stubGlobal('matchMedia', () => Object.assign(media, { matches: reduced }));
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      next = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      next = undefined;
    });
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(fn: typeof observe) {
          observe = fn;
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    host.remove();
    next = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it('pauses while inspecting a source, restores focus, folds, streams and replays', () => {
    const api = mount(host, { duration: 4, rate: 25, excerpt1: 'Check <north>' });
    frame(1);
    frame(1201);
    const chip = find('.at-chips button');
    chip.click();
    expect(find('.at-note p').textContent).toBe('Check <north>');
    expect(next).toBeUndefined();
    find('.at-note button').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.activeElement).toBe(chip);
    frame(5000);
    frame(8500);
    expect(find('.at-status').getAttribute('aria-expanded')).toBe('false');
    const line = find('.at-answer p > span');
    expect(line.textContent).toBe(defaults.answer1);
    const partial = Array.from(line.querySelectorAll('.at-word'), (el) => el.textContent).join('');
    expect(partial.length).toBeGreaterThan(0);
    expect(partial.length).toBeLessThan(defaults.answer1.length);
    find('.at-end').click();
    expect(find('.at-answer').textContent).toContain(defaults.answer3);
    expect(next).toBeUndefined();
    find('.at-status').click();
    expect(find('.at-status').getAttribute('aria-expanded')).toBe('true');
    find('.at-again').click();
    expect(find('.at-answer p').hidden).toBe(true);
    expect(next).toBeDefined();
    api.destroy();
    expect(next).toBeUndefined();
    expect(host.childElementCount).toBe(0);
  });
  it('reserves lines for the full note and citation, then reveals whole words in place', () => {
    const api = mount(host, { duration: 10, rate: 25, count: 1 });
    frame(1);
    frame(6001);
    const note = find('li p');
    expect(note.textContent).toBe(defaults.detail1);
    expect(note.querySelector('.at-future')).toBeTruthy();
    const start = note.firstElementChild;
    frame(9301);
    expect(note.firstElementChild).toBe(start);
    frame(10501);
    const line = find('.at-answer p');
    expect(line.dataset.typing).toBe('true');
    expect(line.querySelector('button')!.hidden).toBe(false);
    expect(line.querySelector('.at-future')).toBeTruthy();
    api.update({ indicator: 'none', wave: false, stream: 'type' });
    expect(find('.at-mark').hidden).toBe(true);
    expect(find('.at-signal canvas').hidden).toBe(true);
    expect(line.querySelector('.at-future')).toBeNull();
    api.update({ indicator: 'matrix', stream: 'instant' });
    expect(find('.at-mark').hidden).toBe(false);
    expect(line.textContent).toContain(defaults.answer1);
    api.destroy();
  });
  it('defaults to a linear shimmer and keeps the selected style when switched off', () => {
    expect(defaults).toMatchObject({ shimmer: true, shimmerStyle: 'linear' });
    expect(resolveSettings({ shimmerStyle: 'unknown' }).shimmerStyle).toBe('linear');
    const heading = 'Check "entrance" & <exit>';
    const api = mount(host, { duration: 10, step1: heading });
    const root = find('section');
    const label = find('.at-status span');
    expect(root.dataset.shimmerStyle).toBe('linear');
    expect(label.dataset.text).toBe('Thinking');
    frame(1);
    frame(1001);
    expect(label.dataset.text).toBe('Searching');
    expect(find('.at-search strong').dataset.text).toBe(defaults.search);
    frame(5201);
    const title = find('li:nth-child(2) strong');
    expect(title.dataset.text).toBe(heading);
    expect(title.textContent).toBe(heading);
    expect(title.childElementCount).toBe(0);
    api.update({ shimmerStyle: 'soft' });
    api.update({ shimmer: false });
    expect(root.dataset.shimmer).toBe('false');
    api.update({ shimmer: true });
    expect(root.dataset.shimmerStyle).toBe('soft');
    expect(find('li:nth-child(2) strong')).toBe(title);
    expect(title.closest('li')!.hidden).toBe(false);
    api.update({ shimmerStyle: 'linear', step1: 'New heading' });
    expect(find('li:nth-child(2) strong').dataset.text).toBe('New heading');
    find('.at-toggle').click();
    expect(label.dataset.text).toBe('Paused');
    expect(root.dataset.playing).toBe('false');
    api.destroy();
  });
  it('keeps the connected timeline independent of the inline orb', () => {
    host.innerHTML = render({ indicator: 'none' });
    expect(find('.at-mark').hidden).toBe(true);
    const api = mount(host);
    expect(find('.at-mark').hidden).toBe(false);
    expect(find('section').dataset.line).toBe('true');
    expect(find('section').style.getPropertyValue('--at-indicator')).toBe('20px');
    expect(find('.at-node').childElementCount).toBe(0);
    expect(find('section').style.getPropertyValue('--at-font')).toContain('ActivityInter');
    expect(find('section').style.getPropertyValue('--at-answer')).toContain('ActivityInter');
    api.update({ indicator: 'sphere', indicatorSize: 24, tintDots: false, showLine: false });
    expect(find('.at-mark').hidden).toBe(false);
    expect(find('section').dataset.line).toBe('false');
    expect(find('section').style.getPropertyValue('--at-dot')).toBe('var(--text)');
    expect(find('section').style.getPropertyValue('--at-indicator')).toBe('24px');
    expect(host.querySelector('li canvas')).toBeNull();
    api.update({ indicator: 'none', showLine: true });
    expect(find('.at-mark').hidden).toBe(true);
    api.update({ indicator: 'searching', indicatorSize: 64 });
    expect(find('.at-mark').hidden).toBe(false);
    expect(find('section').style.getPropertyValue('--at-indicator')).toBe('64px');
    expect(find('section').dataset.line).toBe('true');
    api.destroy();
  });
  it('remembers the card finish across toggles without restarting or resuming the session', () => {
    const api = mount(host);
    frame(1);
    frame(8001);
    find('.at-toggle').click();
    const root = find('section');
    const step = find('li:nth-child(2) .at-word');
    expect(step).toBeTruthy();
    expect(root.dataset.card).toBe('false');
    api.update({ showCard: true, cardBorderWidth: 2, cardShadow: 25, radius: 18 });
    expect(root.dataset.auto).toBe('true');
    api.update({ cardBackground: '#102030', cardBorder: '#abcdef' });
    expect(root.dataset.auto).toBe('false');
    api.update({ showCard: false });
    expect(root.dataset.card).toBe('false');
    api.update({ showCard: true });
    expect(root.dataset.card).toBe('true');
    expect(root.style.getPropertyValue('--at-card-background')).toBe('#102030');
    expect(root.style.getPropertyValue('--at-card-border')).toBe('#abcdef');
    expect(root.style.getPropertyValue('--at-border-width')).toBe('2px');
    expect(root.style.getPropertyValue('--at-shadow')).toBe('0.25');
    expect(root.style.getPropertyValue('--at-radius')).toBe('18px');
    expect(find('li:nth-child(2) .at-word')).toBe(step);
    expect(root.dataset.held).toBe('true');
    expect(next).toBeUndefined();
    api.destroy();
  });
  it('keeps manual pause separate from external pause and visibility', () => {
    const api = mount(host, { autoplay: false });
    expect(next).toBeUndefined();
    find('.at-again').click();
    observe([{ isIntersecting: false }]);
    expect(next).toBeUndefined();
    observe([{ isIntersecting: true }]);
    expect(next).toBeDefined();
    find('.at-toggle').click();
    api.pause();
    api.resume();
    expect(next).toBeUndefined();
    api.update({ controls: false });
    expect(next).toBeDefined();
    api.update({ autoplay: true });
    api.update({ autoplay: false });
    expect(next).toBeUndefined();
    api.destroy();
  });
  it('finishes if the next frame sees reduced motion before a change event', () => {
    const api = mount(host);
    frame(1);
    frame(1401);
    Object.assign(media, { matches: true });
    frame(1490);
    expect(find('section').dataset.phase).toBe('settled');
    expect(find('.at-answer').textContent).toContain(defaults.answer3);
    expect(next).toBeUndefined();
    api.destroy();
  });
  it('shows the complete answer immediately on a manual reduced-motion start and preserves edits', () => {
    reduced = true;
    const api = mount(host, { autoplay: false, count: 2 });
    expect(find('.at-again').textContent).toBe('Start session');
    find('.at-again').click();
    expect(find('section').dataset.phase).toBe('settled');
    api.update({ sources: false, answer1: 'One', answer2: 'Two', accent: '#ffeedd' });
    expect(find('section').dataset.auto).toBe('false');
    expect(find('.at-answer').textContent).toContain('Two');
    expect(host.querySelectorAll('.at-source')).toHaveLength(0);
    expect(next).toBeUndefined();
    api.destroy();
  });
});
