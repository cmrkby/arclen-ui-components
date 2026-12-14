// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, mount, render, resolveSettings } from './src/core';
import { createField } from './src/core/gl';

vi.mock('./src/core/gl', () => ({ createField: vi.fn() }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('bounds framing, timing and pointer settings and keeps fallbacks safe', () => {
  expect(
    resolveSettings({
      phase: 250,
      frequency: 0,
      strength: -1,
      direction: 720,
      radius: NaN,
      speed: 43,
      phoneZoom: 234,
      interactive: 'true',
      haze: 'transparent',
      peak: '#abcdffaa',
    }),
  ).toMatchObject({
    phase: 100,
    frequency: 55,
    strength: 0,
    direction: 180,
    radius: defaults.radius,
    speed: 45,
    phoneZoom: 200,
    interactive: false,
    haze: defaults.haze,
    peak: defaults.peak,
  });
  expect(render({ line: '"><img>' })).not.toContain('<img');
  expect(render({})).toContain('aria-hidden="true"');
  expect(render({})).toContain('vi-still');
  expect(render({})).not.toMatch(/tabindex|<button/);
});

it('honours every look without changing playback or composition', () => {
  expect(defaults).toMatchObject(manifest.previews[0].settings);
  expect(manifest.previews[0].name).toBe('Arclen Ember');
  expect(defaults).toMatchObject({ ground: '#000000', line: '#f54e00', haze: '#aa2906', peak: '#ffe4bc' });
  expect(manifest.previews.map((look) => look.name)).toEqual(
    expect.arrayContaining(['Ultraviolet', 'Ember & Violet']),
  );
  for (const look of manifest.previews) {
    expect(resolveSettings(look.settings)).toEqual({ ...defaults, ...look.settings });
    for (const [key, value] of Object.entries(look.settings))
      expect(render(look.settings)).toContain('--vi-' + key + ':' + value);
  }
});

function fixture() {
  const preference = Object.assign(new EventTarget(), { matches: false });
  const disconnect = vi.fn();
  let resize = () => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.stubGlobal('matchMedia', () => preference);
  let width = 900;
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  const gpu = { software: false, configure: vi.fn(), draw: vi.fn(), release: vi.fn() };
  vi.mocked(createField).mockReturnValue(gpu);
  let next: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    next = fn;
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    next = undefined;
  });
  const tick = (time: number) => {
    const fn = next;
    next = undefined;
    fn?.(time);
  };
  const host = document.createElement('div');
  const ctrl = mount(host, { phase: 10, phoneCrop: true, phoneX: 30 });
  const root = host.firstElementChild as HTMLElement;
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, 600));
  return {
    host,
    root,
    gpu,
    ctrl,
    preference,
    disconnect,
    tick,
    scheduled: () => !!next,
    size: (w: number) => {
      width = w;
      resize();
    },
    state: () => gpu.draw.mock.calls.at(-1)!,
  };
}

it('replays the chosen frame, reverses and stops the clock when idle', () => {
  const { ctrl, scheduled, state, tick, root, host, disconnect, gpu } = fixture();
  expect(state()[0]).toBe(1);
  tick(100);
  tick(160);
  expect(state()[0]).toBeCloseTo(1.06);
  ctrl.update({ reverse: true });
  tick(220);
  expect(state()[0]).toBeCloseTo(1);
  ctrl.pause();
  expect(scheduled()).toBe(false);
  ctrl.update({ phase: 45 });
  ctrl.resume();
  tick(310);
  tick(370);
  expect(state()[0]).toBeCloseTo(4.44);
  ctrl.replay();
  expect(state()[0]).toBe(4.5);
  ctrl.update({ playing: false });
  tick(410);
  expect(scheduled()).toBe(false);
  ctrl.destroy();
  expect(gpu.release).toHaveBeenCalledOnce();
  expect(disconnect).toHaveBeenCalledTimes(2);
  expect(host.contains(root)).toBe(false);
});

it('applies phone framing by host width and restores the selected settings after context loss', () => {
  const { ctrl, root, gpu, size, scheduled } = fixture();
  const canvas = root.querySelector('canvas')!;
  for (const width of [520, 521, 320, 390, 900]) {
    size(width);
    expect(gpu.configure).toHaveBeenLastCalledWith(
      expect.objectContaining({ phoneCrop: true, phoneX: 30 }),
      width <= 520,
    );
  }
  canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  expect(root.dataset.live).toBe('false');
  expect(scheduled()).toBe(false);
  ctrl.update({ line: '#112233' });
  expect(root.style.getPropertyValue('--vi-line')).toBe('#112233');
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(root.dataset.live).toBe('true');
  expect(gpu.configure).toHaveBeenLastCalledWith(expect.objectContaining({ line: '#112233' }), false);
  ctrl.destroy();
});

it('keeps the pointer optional, settles on release and respects reduced motion', () => {
  const { ctrl, scheduled, state, tick, root, preference } = fixture();
  const move = () => root.dispatchEvent(new MouseEvent('pointermove', { clientX: 675, clientY: 150 }));
  ctrl.update({ playing: false });
  tick(20);
  move();
  expect(scheduled()).toBe(false);
  ctrl.update({ interactive: true, smoothing: 0, strength: 65 });
  move();
  tick(40);
  expect(state().slice(1, 4)).toEqual([0.25, 0.25, 1]);
  root.dispatchEvent(new Event('pointercancel'));
  for (let i = 0; i < 50; i++) tick(100 + i * 60);
  expect(state()[3]).toBe(0);
  expect(scheduled()).toBe(false);
  ctrl.update({ playing: true });
  preference.matches = true;
  preference.dispatchEvent(new Event('change'));
  move();
  expect(scheduled()).toBe(false);
  expect(state()[0]).toBe(1);
  ctrl.destroy();
});

it('samples the motion query on change and restores touch input after a live preference switch', () => {
  const { ctrl, root, scheduled, state, tick, preference } = fixture();
  let reduced = false;
  const read = vi.fn(() => reduced);
  Object.defineProperty(preference, 'matches', { get: read });
  ctrl.update({ interactive: true });
  tick(100);
  tick(160);
  expect(read).not.toHaveBeenCalled();
  expect(root.style.touchAction).toBe('pan-y pinch-zoom');
  reduced = true;
  preference.dispatchEvent(new Event('change'));
  expect(root.style.touchAction).toBe('auto');
  expect(scheduled()).toBe(false);
  expect(state()[0]).toBe(1);
  reduced = false;
  preference.dispatchEvent(new Event('change'));
  expect(root.style.touchAction).toBe('pan-y pinch-zoom');
  expect(scheduled()).toBe(true);
  ctrl.destroy();
});
