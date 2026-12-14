// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, mount, render, resolveSettings } from './src/core';
import { WaveField, characterRamp } from './src/core/field';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('matches the Ember swatches and renders local, escaped text before JS', () => {
  expect(resolveSettings(defaults)).toEqual(defaults);
  expect(defaults).toMatchObject(manifest.previews[0]!.settings);
  expect(defaults).toMatchObject({ ground: '#000000', signal: '#f54e00' });
  expect(manifest.previews.find((item) => item.name === 'Carbon')?.settings.signal).toBe('#ffffff');
  const html = render({ heading: 'Signal & noise', hint: '<move>' });
  expect(html).toContain('Signal &amp; noise');
  expect(html).toContain('&lt;move&gt;');
  expect(html).not.toContain('https:');
});
it('bounds unstable or invalid inputs and keeps style and URL values safe', () => {
  expect(
    resolveSettings({ spacing: 1, decay: 36000, spread: 901, characterSet: 'prototype', sensitivity: NaN }),
  ).toMatchObject({ spacing: 8, decay: 3200, spread: 150, characterSet: 'classic', sensitivity: 100 });
  const html = render({
    googleFont: "';color:red",
    hintGoogleFont: 'X&text=url',
    align: 'right;bad',
    hintTypeface: 'constructor',
  });
  expect(html).not.toMatch(/color:red|url|;bad|constructor|https:/);
});
it('loads both chosen variants independently and combines identical requests', () => {
  const html = render({
    googleFont: 'Playfair Display',
    fontWeight: 500,
    italic: true,
    hintGoogleFont: 'Lora',
  });
  expect(html).toContain('Playfair+Display%3Aital%2Cwght%401%2C500');
  expect(html).toContain('family=Lora');
  expect(html.match(/<link /g)).toHaveLength(2);
  expect(render({ googleFont: 'Lora', hintGoogleFont: 'Lora' }).match(/<link /g)).toHaveLength(1);
  expect(render({ heading: '', googleFont: 'Lora' })).not.toContain('https:');
});
it('preserves custom order including Unicode, ignores blanks and falls back to Classic', () => {
  const custom = resolveSettings({ characterSet: 'custom', characters: '∙  <+🌙' });
  expect(characterRamp(custom)).toEqual(['∙', '<', '+', '🌙']);
  expect(characterRamp({ ...custom, characters: '  ' })).toEqual(characterRamp(defaults));
  expect(characterRamp({ ...custom, characterSet: 'binary' })).toEqual(['0', '1']);
  expect(characterRamp({ ...custom, characterSet: 'symbols' })).toContain('#');
});
it('draws a denser horizontal grid with a stronger drag and adjustable sensitivity', () => {
  const field = new WaveField(720, 420, defaults);
  expect(field.dx).toBeLessThan(field.dy);
  const measure = (sensitivity: number, pressed: boolean, strength = 100) => {
    field.clear();
    field.sweep(300, 190, 5, 0, pressed, { ...defaults, sensitivity, strength });
    return field.current.reduce((a, b) => a + b, 0);
  };
  expect(measure(100, true)).toBeGreaterThan(measure(100, false));
  expect(measure(200, false)).toBeGreaterThan(measure(100, false));
  expect(measure(100, false, 50)).toBeLessThan(measure(100, false));
});
it('propagates energy with controlled spread and returns to a blank field at both extremes', () => {
  const wave = (spread: number, decay: number) => {
    const field = new WaveField(420, 300, defaults);
    const settings = { ...defaults, spread, decay };
    field.pulse(100, 110, 5, 7);
    field.step(settings);
    const first = Math.max(...field.current);
    for (let i = 0; i < 200; i++) field.step(settings);
    expect(field.active).toBe(false);
    expect(field.current.every((v) => v === 0)).toBe(true);
    return first;
  };
  expect(wave(150, 3200)).toBeGreaterThan(wave(25, 3200));
  wave(100, 300);
});
it('keeps a single static imprint for reduced motion and detaches input on destroy', () => {
  const host = document.createElement('div'),
    fillText = vi.fn();
  const listeners = new EventTarget();
  vi.stubGlobal('matchMedia', () => Object.assign(listeners, { matches: true }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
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
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(420);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(380);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillText,
    clearRect: vi.fn(),
    setTransform: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  const instance = mount(host, { characterSet: 'custom', characters: 'X' });
  const root = host.querySelector('section')!;
  const pulse = () => root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(fillText).not.toHaveBeenCalled();
  pulse();
  expect(fillText).toHaveBeenCalled();
  expect(fillText.mock.calls.every(([char]) => char === 'X')).toBe(true);
  instance.replay();
  fillText.mockClear();
  instance.update({ strength: 10, pressStrength: 10, radius: 1 });
  pulse();
  expect(fillText).toHaveBeenCalled();
  instance.replay();
  fillText.mockClear();
  instance.pause();
  pulse();
  expect(fillText).not.toHaveBeenCalled();
  instance.resume();
  instance.update({ hintGoogleFont: 'Lora', heading: 'Signal', characterSet: 'binary' });
  expect(root.querySelectorAll('link')).toHaveLength(1);
  expect(root.querySelector('h2')!.textContent).toBe('Signal');
  pulse();
  expect(fillText).toHaveBeenCalled();
  expect(fillText.mock.calls.every(([char]) => char === '0' || char === '1')).toBe(true);
  instance.update({ playing: false, hintGoogleFont: '' });
  expect(root.querySelectorAll('link')).toHaveLength(0);
  expect(root.tabIndex).toBe(-1);
  instance.destroy();
  fillText.mockClear();
  pulse();
  expect(fillText).not.toHaveBeenCalled();
  expect(host.children).toHaveLength(0);
});
