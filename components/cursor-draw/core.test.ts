// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { mount, render, defaults, resolveSettings } from './src/core';
import { pathFor } from './src/core/motion';
import { link } from './src/core/settings';
import { corners, cornerLimit, dragScale, resizeFrom, snapScale } from './src/core/selection';
import manifest from './component.json';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it('bounds type and timing, keeps defaults and pins custom colours', () => {
  expect(resolveSettings(null)).toEqual(defaults);
  expect(resolveSettings(defaults)).toEqual(defaults);
  for (const preview of manifest.previews) {
    expect(resolveSettings(preview.settings)).toMatchObject({ ...preview.settings, followTheme: false });
  }
  expect(
    resolveSettings({
      heading: ' ',
      accent: 'red',
      weight: Infinity,
      size: -2,
      duration: 99999,
      googleFont: "x';}",
    }),
  ).toMatchObject({
    heading: 'Geist',
    accent: defaults.accent,
    weight: defaults.weight,
    size: 56,
    duration: 8000,
    googleFont: '',
  });
});
it('keeps a semantic fallback, escapes copy and rejects unsafe links', () => {
  for (const url of ['javascript:void(0)', '//test', 'https://me@example.com', 'data:x', '/\\test'])
    expect(link(url)).toBe('');
  for (const url of ['#specimen', '../about', '/help', 'https://example.com/'])
    expect(link(url)).toBe(url);
  document.body.innerHTML = render({
    heading: '<script>',
    secondLine: '<img>',
    primaryHref: 'javascript:alert(1)',
  });
  expect(document.querySelector('h1')?.textContent).toBe('<script><img>');
  expect(document.querySelectorAll('img,script')).toHaveLength(0);
  expect(document.querySelectorAll('a')).toHaveLength(1);
  expect(document.querySelector('.cd-outline')?.getAttribute('aria-hidden')).toBe('true');
  expect(document.querySelectorAll('.cd-node')).toHaveLength(8);
});
it('traces a closed clockwise path and gives the longer edge more time', () => {
  const steps = pathFor(416, 140);
  expect(steps.map(({ x, y }) => [x, y])).toEqual([
    [0, 0],
    [416, 0],
    [416, 140],
    [0, 140],
    [0, 0],
  ]);
  expect(steps[1].at - steps[0].at).toBeGreaterThan(steps[2].at - steps[1].at);
  expect(steps[4].at).toBe(0.485);
});
it('updates partial settings independently and removes instance assets on destroy', () => {
  const a = document.createElement('div'),
    b = document.createElement('div');
  document.body.append(a, b);
  const first = mount(a, { heading: 'Signal' }),
    second = mount(b);
  first.pause();
  first.update({ googleFont: 'Inter', handles: false });
  first.replay();
  expect(a.querySelector('h1')?.textContent).toBe('Signal');
  expect(a.querySelector('.cd-node')).toBeNull();
  expect(b.querySelector('h1')?.textContent).toBe('Geist');
  expect(document.querySelector('link[data-family="Inter"]')).toBeTruthy();
  first.resume();
  first.destroy();
  first.destroy();
  first.update({ heading: 'ignored' });
  expect(a.childElementCount).toBe(0);
  expect(document.querySelector('link[data-family="Inter"]')).toBeNull();
  second.destroy();
});

it('defers fitting until after resize delivery and cancels pending work on update or destroy', () => {
  let notify!: () => void;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        notify = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  const host = document.createElement('div');
  document.body.append(host);
  const app = mount(host, { googleFont: 'Inter' });
  const frame = host.querySelector<HTMLElement>('.cd-frame')!;
  frame.style.width = '80px';
  Object.defineProperty(host.firstElementChild!, 'clientHeight', { value: 400 });
  notify();
  notify();
  expect(request).toHaveBeenCalledTimes(1);
  expect(frame.style.width).toBe('80px');
  request.mock.calls[0]![0](16);
  expect(frame.style.width).toBe('');
  // Font metrics can change while the stage dimensions stay the same.
  frame.style.width = '90px';
  document.querySelector('link[data-family="Inter"]')!.dispatchEvent(new Event('load'));
  notify();
  expect(request).toHaveBeenCalledTimes(2);
  expect(frame.style.width).toBe('90px');
  request.mock.calls[1]![0](32);
  expect(frame.style.width).toBe('');
  notify();
  app.update({ heading: 'New' });
  expect(cancel).toHaveBeenCalledWith(0);
  notify();
  app.destroy();
  expect(cancel).toHaveBeenCalledTimes(2);
  notify();
  expect(request).toHaveBeenCalledTimes(4);
});

it('keeps the anchor stable and captures a guide only within seven pixels', () => {
  expect(dragScale(1, 50, -25, 500, 250)).toBeCloseTo(1.1);
  expect(dragScale(1, -100, 50, 500, 250)).toBeCloseTo(0.8);
  expect(snapScale(0.99, 1.1, 500)).toBe(1);
  expect(snapScale(0.98, 1.1, 500)).toBe(0.98);
  expect(snapScale(1.2, 1.1, 500)).toBe(1.1);
  expect(snapScale(0.2, 1.1, 500)).toBe(0.7);
});
it('exposes the slider only in enhanced, interactive selections with handles', () => {
  const host = document.createElement('div');
  document.body.append(host);
  expect(render({})).not.toContain('role="slider"');
  const app = mount(host);
  expect(host.querySelector('[role=slider]')?.getAttribute('aria-label')).toBe('Resize title');
  expect(Array.from(host.querySelectorAll<HTMLElement>('.cd-grip'), (el) => el.dataset.corner)).toEqual([
    'ne',
    'nw',
    'se',
    'sw',
  ]);
  expect(host.querySelectorAll('[role=slider]')).toHaveLength(1);
  expect(host.querySelectorAll('.cd-grip[tabindex="0"]')).toHaveLength(1);
  app.update({ interactive: false });
  expect(host.querySelectorAll('.cd-grip')).toHaveLength(0);
  expect(host.querySelector('[role=slider]')).toBeNull();
  app.update({ interactive: true, handles: false });
  expect(host.querySelector('[role=slider]')).toBeNull();
  app.destroy();
});

it('projects each drag along its own diagonal and pins the opposite corner', () => {
  const start = { x: 0.03, y: -0.12, scale: 0.85 };
  for (const corner of corners) {
    const west = corner[1] === 'w',
      north = corner[0] === 'n';
    const scale = dragScale(start.scale, west ? -100 : 100, north ? -50 : 50, 500, 250, corner);
    expect(scale).toBeCloseTo(1.05);
    const next = resizeFrom(start, corner, scale);
    expect(next.x + (west ? scale : 0)).toBeCloseTo(start.x + (west ? start.scale : 0));
    expect(next.y + (north ? scale : 0)).toBeCloseTo(start.y + (north ? start.scale : 0));
    const back = resizeFrom(next, corner, start.scale);
    expect(back.x).toBeCloseTo(start.x);
    expect(back.y).toBeCloseTo(start.y);
  }
});
it('uses the opposite side of the free space when changing corners', () => {
  const bounds = { left: -0.25, top: -0.3, right: 1.25, bottom: 1.3 };
  const start = { x: 0, y: 0, scale: 1 };
  expect(cornerLimit(start, 'se', bounds)).toBeCloseTo(1.25);
  const next = resizeFrom(start, 'se', 1.25);
  expect(cornerLimit(next, 'se', bounds)).toBeCloseTo(1.25);
  expect(cornerLimit(next, 'nw', bounds)).toBeCloseTo(1.5);
  expect(resizeFrom(next, 'nw', 1.5)).toEqual({ x: -0.25, y: -0.25, scale: 1.5 });
});
