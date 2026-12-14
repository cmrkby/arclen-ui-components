// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, mount, render, resolveSettings } from './src/core';

describe('Warp Grid', () => {
  it('opens both interactions with Ember dots on black and keeps other palettes selectable', () => {
    expect(defaults).toMatchObject({
      lensGround: '#000000', lensInk: '#f54e00', twistGround: '#000000', twistInk: '#f54e00',
    });
    expect(render()).toContain('--wg-ink:#f54e00');
    expect(render({ mode: 'twist' })).toContain('--wg-ink:#f54e00');
    expect(defaults).toMatchObject(manifest.previews[0].settings);
    expect(manifest.previews[1].settings).toMatchObject({ lensGround: '#002fff', lensInk: '#ffffff', twistGround: '#ffd500' });
    expect(resolveSettings(defaults)).toEqual(defaults);
    expect(render()).toContain('--wg-ground:#000000');
    expect(defaults.showSwitch).toBe(false);
    expect(render({ mode: 'twist' })).toContain('aria-label="Grid interaction" hidden');
    expect(render({ showSwitch: true })).not.toContain('aria-label="Grid interaction" hidden');
  });

  it('bounds numeric inputs, snaps steps and rejects invalid settings', () => {
    expect(resolveSettings({
      density: 9000, response: 0, lensInk: 'url(bad)', lineWidth: 0.63, dotShape: 'star',
      playback: 'never', switchPosition: '"', turn: -360, release: NaN, showLines: 'false',
    })).toMatchObject({
      density: 36, response: 40, lensInk: defaults.lensInk, lineWidth: 0.75, dotShape: 'circle',
      playback: 'pointer', switchPosition: 'left', turn: -180, release: defaults.release, showLines: true,
    });
  });

  it('renders configured colours, geometry and safe switch labels before mount', () => {
    const html = render({
      mode: 'twist', twistGround: '#fefefe', showSwitch: false, matchDots: false,
      lineColor: '#112233', dotShape: 'diamond', dotSize: 5, twistLabel: '<b> & x',
    });
    expect(html).toContain('data-mode="twist"');
    expect(html).toContain('--wg-ground:#fefefe');
    expect(html).toContain('--wg-line:#112233');
    expect(html).toContain('--wg-size:2.5px');
    expect(html).toContain('data-shape="diamond"');
    expect(html).toContain('aria-label="Grid interaction" hidden');
    expect(html).toContain('data-mode="twist" aria-pressed="true">&lt;b&gt; &amp; x');
  });

  it('follows a moving pointer, settles even without tilt, and keeps a fixed point under reduced motion', () => {
    const host = document.createElement('div');
    const motion = Object.assign(new EventTarget(), { matches: false });
    class Observer { observe() {} disconnect() {} }
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    vi.stubGlobal('matchMedia', () => motion);
    let next: FrameRequestCallback | undefined, now = 0;
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { next = fn; return 1; });
    vi.stubGlobal('cancelAnimationFrame', () => { next = undefined; });
    const step = () => {
      const frame = next;
      next = undefined;
      frame?.(now += 16);
    };
    const settle = () => {
      for (let i = 0; i < 160 && next; i++) step();
      expect(next).toBeUndefined();
    };
    let peak = { x: 0, y: 0, radius: 0 };
    const context: Partial<CanvasRenderingContext2D> = {
      setTransform() {}, beginPath() {}, moveTo() {}, fill() {},
      clearRect() { peak = { x: 0, y: 0, radius: 0 }; },
      arc(x: number, y: number, radius: number) {
        if (radius > peak.radius) peak = { x, y, radius };
      },
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as CanvasRenderingContext2D);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
    try {
      const controller = mount(host, { showLines: false, tilt: 0, density: 32 });
      const root = host.firstElementChild as HTMLElement;
      root.getBoundingClientRect = () => new DOMRect(0, 0, 800, 400);
      const move = (clientX: number) =>
        root.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY: 200 }));
      move(200);
      settle();
      expect(Math.abs(peak.x - 200)).toBeLessThan(16);
      move(600);
      step();
      expect(peak.x).toBeGreaterThan(230);
      expect(peak.x).toBeLessThan(350);
      settle();
      expect(Math.abs(peak.x - 600)).toBeLessThan(16);
      controller.update({ dotSize: 4 });
      expect(peak.radius).toBeGreaterThan(2);
      root.dispatchEvent(new Event('pointerleave'));
      settle();
      expect(peak.radius).toBe(2);
      motion.matches = true;
      motion.dispatchEvent(new Event('change'));
      controller.update({ playback: 'fixed', tilt: 100, pointX: 85, pointY: 80 });
      expect(Math.abs(peak.x - 680)).toBeLessThan(16);
      expect(Math.abs(peak.y - 320)).toBeLessThan(16);
      expect(next).toBeUndefined();
      controller.destroy();
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it('locks the chosen mode, stops orbit on pause or reduced motion and removes listeners', () => {
    const host = document.createElement('div');
    const motion = Object.assign(new EventTarget(), { matches: false });
    const disconnect = vi.fn();
    class Observer { observe() {} disconnect = disconnect; }
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    vi.stubGlobal('matchMedia', () => motion);
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    canvas.mockReturnValue({} as CanvasRenderingContext2D);
    const request = vi.fn(() => 13);
    const cancel = vi.fn();
    vi.stubGlobal('requestAnimationFrame', request);
    vi.stubGlobal('cancelAnimationFrame', cancel);
    try {
      const controller = mount(host, { showSwitch: true });
      const root = host.firstElementChild as HTMLElement;
      root.querySelector<HTMLButtonElement>('button[data-mode="twist"]')!.click();
      expect(root.dataset.mode).toBe('twist');
      controller.update({ showSwitch: false, playback: 'orbit' });
      expect(root.dataset.mode).toBe('lens');
      const pause = root.querySelector<HTMLButtonElement>('.aui-warp-grid__pause')!;
      expect(pause.hidden).toBe(false);
      pause.click();
      expect(cancel).toHaveBeenCalledWith(13);
      expect(pause.getAttribute('aria-label')).toBe('Play orbit');
      pause.click();
      motion.matches = true;
      motion.dispatchEvent(new Event('change'));
      expect(pause.hidden).toBe(true);
      request.mockClear();
      controller.resume();
      expect(request).not.toHaveBeenCalled();
      controller.destroy();
      expect(host.childElementCount).toBe(0);
      expect(disconnect).toHaveBeenCalledTimes(2);
      motion.matches = false;
      motion.dispatchEvent(new Event('change'));
      expect(pause.hidden).toBe(true);
    } finally {
      canvas.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
