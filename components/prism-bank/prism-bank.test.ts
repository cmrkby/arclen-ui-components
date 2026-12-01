// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { mount, render, resolveSettings } from './src/core';

describe('Prism Bank', () => {
  it('anchors each filtered column on the same baseline', () => {
    const host = document.createElement('div');
    host.innerHTML = render();
    const panels = host.querySelectorAll('svg');
    expect(panels).toHaveLength(1);
    const columns = Array.from(panels[0].querySelectorAll('g[filter] rect'));
    expect(columns).toHaveLength(25);
    columns.forEach(bar => expect(Number(bar.getAttribute('y')) + Number(bar.getAttribute('height'))).toBeCloseTo(599));
    expect(Number(columns[12].getAttribute('height'))).toBeCloseTo(599 * .98);
    expect(panels[0].querySelectorAll('stop')).toHaveLength(8);
  });
  it('preserves every named spectrum when its colours become editable', () => {
    const stopKeys = manifest.settings.filter(s => s.group === 'Spectrum colours').map(s => s.key);
    const options = manifest.settings.find(s => s.key === 'palette')!.options!;
    for (const option of options) {
      if (typeof option === 'string' || !option.swatches) continue;
      const preset = resolveSettings({ palette: option.value });
      const stops = Object.fromEntries(stopKeys.map((key, i) => [key, option.swatches![i]]));
      const custom = resolveSettings({ ...stops, palette: 'custom', accentPeak: option.value === 'cinder' });
      expect(render(custom, 'same')).toBe(render(preset, 'same'));
      expect(render({ ...custom, baseColor: '#143256' })).toContain('stop-color="#143256"');
    }
  });
  it('validates settings and updates each field independently', () => {
    expect(() => resolveSettings({ palette: 'invalid' })).toThrow();
    expect(() => resolveSettings({ columns: 8.3 })).toThrow();
    const host = document.createElement('div');
    const instance = mount(host);
    instance.update({ columns: 9, playback: 'still' });
    expect(host.querySelectorAll('rect')).toHaveLength(9);
    instance.pause(); instance.resume(); instance.replay(); instance.destroy();
    expect(host.children.length).toBe(0);
  });
  it('waits two frames then plays the whole bank while honouring pauses and reduced motion', () => {
    const handlers = new Map<number, FrameRequestCallback>();
    let next = 0;
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      handlers.set(++next, callback); return next;
    });
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(key => { handlers.delete(key); });
    const animation = { playState: 'running', pause: vi.fn(), play: vi.fn(), cancel: vi.fn() };
    const animate = vi.fn(() => animation);
    Object.defineProperty(SVGElement.prototype, 'animate', { value: animate, configurable: true });
    const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('matchMedia', () => media);
    const host = document.createElement('div');
    const instance = mount(host, { playback: 'loop', paper: '#ff00ff00' });
    const step = () => { const batch = Array.from(handlers.values()); handlers.clear(); batch.forEach(callback => callback(0)); };
    try {
      expect(host.querySelector('svg')!.style.transform).toBe('scaleY(0)');
      step(); expect(animate).not.toHaveBeenCalled();
      step(); expect(animate).toHaveBeenCalledTimes(1);
      expect(animate).toHaveBeenCalledWith(expect.any(Array), { delay: 0, duration: 3500, iterations: Infinity, fill: 'both' });
      instance.pause(); expect(animation.pause).toHaveBeenCalled();
      media.matches = true;
      instance.replay();
      expect(host.querySelector('svg')!.style.transform).toBe('scaleY(1)');
      expect(handlers.size).toBe(0);
    } finally {
      instance.destroy(); raf.mockRestore(); cancel.mockRestore();
      Reflect.deleteProperty(SVGElement.prototype, 'animate'); vi.unstubAllGlobals();
    }
  });
  it('produces an offset, top-anchored spectrum with custom shape settings', () => {
    for (const preview of manifest.previews) expect(() => resolveSettings(preview.settings)).not.toThrow();
    const look = resolveSettings({edge:'top', palette:'ember', hue:-18, saturation:85, columns:15, peak:88, peakPosition:74, shoulder:30, overlap:150});
    const host = document.createElement('div');
    host.innerHTML = render(look);
    const root = host.firstElementChild as HTMLElement;
    expect(root.dataset.edge).toBe('top');
    expect(root.style.getPropertyValue('--pb-grade')).toBe('hue-rotate(-18deg) saturate(85%)');
    const columns = Array.from(root.querySelector('svg')!.querySelectorAll('rect'));
    expect(columns).toHaveLength(15);
    const heights = columns.map(col => Number(col.getAttribute('height')));
    expect(heights.indexOf(Math.max(...heights))).toBe(10);
    expect(heights[0]).toBeCloseTo(599 * .88 * .3);
    expect(Number(columns[0].getAttribute('width'))).toBeCloseTo(1271 / 15 * 1.5);
    expect(() => resolveSettings({ peakPosition: 100 })).toThrow();
  });
});
