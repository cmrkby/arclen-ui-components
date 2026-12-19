// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, resolveSettings, render, mount } from './src/core';
import { outline, shortest, brush, glowSpace, pad } from './src/core/light';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it('uses manifest defaults, respects colours and validates every mode', () => {
  expect(resolveSettings(defaults)).toEqual(defaults);
  expect(defaults).toEqual(Object.fromEntries(manifest.settings.map((s) => [s.key, s.default])));
  for (const p of manifest.previews)
    expect(resolveSettings(p.settings)).toMatchObject({ ...p.settings, followTheme: true });
  expect(
    resolveSettings({
      mode: '__proto__',
      trigger: 7,
      label: '   ',
      tip: 'red',
      width: NaN,
      length: Infinity,
      track: 0,
      googleFont: "';url(x)",
    }),
  ).toEqual(defaults);
  expect(
    resolveSettings({ ink: '#00ccee', width: 2.29, length: -80, radius: 102, speed: 333 }),
  ).toMatchObject({ followTheme: false, width: 2.25, length: 8, radius: 64, speed: 250 });
  expect(resolveSettings({ followTheme: true, surface: '#e8e8e8' }).followTheme).toBe(true);
});

it('keeps the 1 px underline independent of the travelling and pulsing edges', () => {
  const { host } = prepare();
  const beam = mount(host);
  const weight = () => host.querySelector<HTMLElement>('.aui-border-beam')!.style.getPropertyValue('--bb-weight');
  expect(weight()).toBe('1.5px');
  beam.update({ mode: 'line' });
  expect(weight()).toBe('1px');
  beam.update({ underlineWidth: 0.75 });
  for (const mode of ['travel', 'inner', 'outer']) {
    beam.update({ mode });
    expect(weight()).toBe('1.5px');
  }
  beam.update({ mode: 'line' });
  expect(weight()).toBe('0.75px');
  expect(render({ mode: 'line' })).toContain('--bb-weight:1px');
  beam.destroy();
});

it('keeps the configured examples usable before hydration and never treats a label as markup', () => {
  for (const example of ['card', 'button', 'field']) {
    const attack = '"><img src=x onerror=alert(1)>';
    document.body.innerHTML = render({ example, label: attack, title: attack, placeholder: attack });
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('input')!.getAttribute('aria-label')).toContain(attack);
    expect(document.querySelector('.bb-light')!.getAttribute('aria-hidden')).toBe('true');
  }
});

it('paces straight edges by distance and rounds corners without crossing the seam', () => {
  for (const [w, h, r] of [
    [192, 56, 18],
    [46, 46, 23],
    [200, 41, 0],
    [27, 206, 9],
    [900, 50, 100],
    [4, 4, 0],
  ]) {
    const shape = outline(w, h, r, 1);
    expect(shape.angles[0]).toBe(0);
    expect(shape.angles.at(-1)).toBe(1);
    for (let i = 1; i < shape.angles.length; i++)
      expect(shape.angles[i]).toBeGreaterThan(shape.angles[i - 1]);
    expect(shape.nearest(0, -10) * shape.perimeter).toBeCloseTo(shape.run / 2, 0);
    expect(shape.nearest(10, 0)).toBeCloseTo(0.25 + shape.run / 2 / shape.perimeter, 2);
  }
  expect(shortest(0.99, 0.01)).toBeCloseTo(0.02);
  expect(shortest(0.01, 0.99)).toBeCloseTo(-0.02);
});

it('has periodic colours, and the second light is optional', () => {
  for (const mode of ['travel', 'outer', 'inner']) {
    const sample = brush(resolveSettings({ mode }));
    for (const phase of [0.01, 0.5, 0.97]) expect(sample(0, phase, 1, 1)).toEqual(sample(1, phase, 1, 1));
  }
  expect(brush(defaults)(0.5, 0, 1, 1)[0]).not.toBe('transparent');
  expect(brush({ ...defaults, reflection: false })(0.5, 0, 1, 1)[0]).toBe('transparent');
});

function prepare() {
  const disconnect = vi.fn();
  const observer = class {
    observe = vi.fn();
    disconnect = disconnect;
  };
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal('ResizeObserver', observer);
  vi.stubGlobal('IntersectionObserver', observer);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const host = document.createElement('div');
  document.body.append(host);
  return { host, disconnect };
}

it('leaves space for the halo without widening a narrow page', () => {
  expect(glowSpace(0, 100)).toBe(0);
  expect(glowSpace(16, 119)).toBe(43);
  expect(glowSpace(36, 120)).toBe(96);
  expect(glowSpace(36, 12.5) + pad).toBe(12);
  expect(glowSpace(16, -2)).toBe(0);
});

it('expands and clears the two glow layers without changing the sharp rim', () => {
  const { host } = prepare();
  const gradient = { addColorStop: vi.fn() };
  const context = () => ({
    scale: vi.fn(), translate: vi.fn(), clearRect: vi.fn(), rect: vi.fn(),
    beginPath: vi.fn(), roundRect: vi.fn(), stroke: vi.fn(), save: vi.fn(),
    clip: vi.fn(), restore: vi.fn(), createConicGradient: () => gradient,
  });
  const layers = [context(), context(), context()];
  for (const ctx of layers)
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce(ctx as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(154);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(48);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(392);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(220);
  const beam = mount(host, { playing: false });
  const sizes = () => Array.from(host.querySelectorAll('canvas'), c => [c.width, c.height]);
  expect(sizes()).toEqual([[316, 104], [244, 138], [244, 138]]);
  for (const ctx of layers.slice(1)) {
    expect(ctx.translate).toHaveBeenCalledWith(43, 43);
    expect(ctx.clearRect).toHaveBeenCalledWith(-43, -43, 244, 138);
    expect(ctx.rect).toHaveBeenCalledWith(0, 0, 158, 52);
    expect(ctx.clip).toHaveBeenCalledOnce();
    expect(ctx.restore).toHaveBeenCalledOnce();
  }
  beam.update({ falloff: 0 });
  expect(sizes()).toEqual([[316, 104], [158, 52], [158, 52]]);
  beam.destroy();
});

it('keeps edits, saved state and listeners across updates, releases work on destroy', () => {
  const { host, disconnect } = prepare();
  const instance = mount(host);
  const check = host.querySelector('input')!;
  check.click();
  instance.update({ mode: 'inner', label: 'Archive' });
  expect(check.checked).toBe(true);
  expect(check.getAttribute('aria-label')).toBe('Archive');
  instance.update({ example: 'field' });
  const field = host.querySelector('input')!;
  field.focus();
  field.value = 'Stay here';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  instance.update({ mode: 'line', length: 24 });
  instance.replay();
  instance.pause();
  instance.resume();
  expect(document.activeElement).toBe(field);
  expect(field.value).toBe('Stay here');
  const clear = host.querySelector('button')!;
  expect(clear.hidden).toBe(false);
  clear.click();
  expect(field.value).toBe('');
  instance.destroy();
  instance.destroy();
  instance.update({ mode: 'travel' });
  expect(host.innerHTML).toBe('');
  expect(disconnect).toHaveBeenCalledTimes(2);
});

it('preserves the identity and handlers of a customer child even without Canvas 2D', () => {
  const { host } = prepare();
  const button = document.createElement('button');
  button.setAttribute('data-beam-content', '');
  const click = vi.fn();
  button.onclick = click;
  host.append(button);
  const instance = mount(host);
  instance.update({ mode: 'outer', example: 'field' });
  expect(host.querySelector('button')).toBe(button);
  button.click();
  expect(click).toHaveBeenCalledTimes(1);
  instance.destroy();
  expect(host.firstElementChild).toBe(button);
  expect(host.childElementCount).toBe(1);
});
