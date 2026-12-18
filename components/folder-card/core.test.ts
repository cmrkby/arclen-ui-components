// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { defaults, mount, render, resolveSettings, step } from './src/core';
import { href, readFolder } from './src/core/settings';
import manifest from './component.json';
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});
it('uses the same settings and palette in every target', () => {
  expect(resolveSettings(defaults)).toEqual(defaults);
  for (const { settings } of manifest.previews)
    expect(resolveSettings(settings)).toMatchObject({ ...settings, followTheme: false });
  expect(
    resolveSettings({
      width: 10,
      numberSize: 300,
      tilt: -29,
      duration: 747,
      ground: 'url(hi)',
      googleFont: 'a&b',
      folders: ['{'],
      font: 'bad',
    }),
  ).toMatchObject({
    width: 240,
    numberSize: 22,
    tilt: -22,
    duration: 750,
    ground: '#000000',
    googleFont: '',
    font: 'geist',
    folders: defaults.folders,
  });
});
it('keeps only safe links and usable images and escapes user text', () => {
  for (const url of ['//example.org', 'https://name@a.test', 'javascript:alert(1)', '/\\bad', '#'])
    expect(href(url)).toBe('');
  for (const url of ['/work', 'https://example.org/page', '#art']) expect(href(url)).toBe(url);
  const html = render({
    folders: [
      JSON.stringify({
        title: '<script> & x',
        background: 'data:text/html,bad',
        object: '"onerror="bad',
        alt: '<style>',
        link: '/about',
      }),
    ],
  });
  expect(html).toContain('href="/about"');
  expect(html).toContain('&lt;script&gt; &amp; x');
  expect(html).not.toContain('onerror');
  expect(html).not.toContain('data:text');
  expect(readFolder('null')).toBeNull();
  expect(readFolder(JSON.stringify({ title: 'hello', scale: 250, x: 12 }))).toMatchObject({
    scale: 125,
    phoneX: 12,
  });
});
it('opens with one overshoot and carries velocity through a reversal', () => {
  const start = step(0, 0, 1, 0.18);
  const reversed = step(start.position, start.velocity, 0, 0.001);
  expect(reversed.position).toBeGreaterThan(start.position);
  expect(step(0, 0, 1, 0.47).position).toBeCloseTo(1.095, 2);
  expect(step(0, 0, 1, 1).position).toBeCloseTo(1, 1);
});
it('keeps pin, replay, crop and teardown state local', () => {
  const a = document.createElement('div'),
    b = document.createElement('div');
  document.body.append(a, b);
  const one = mount(a, { animate: false }),
    two = mount(b, { animate: false });
  const first = () => a.querySelector('button')!;
  first().click();
  expect(first().getAttribute('aria-expanded')).toBe('true');
  expect(b.querySelector('[data-open]')).toBeNull();
  first().click();
  expect(first().getAttribute('aria-expanded')).toBe('false');
  first().click();
  one.replay();
  expect(first().getAttribute('aria-expanded')).toBe('false');
  one.update({
    folders: [JSON.stringify({ title: 'Code', phoneY: 88, scale: 61 }), defaults.folders[1]].reverse(),
  });
  one.update({ gap: 12 });
  expect(a.querySelectorAll('.fc-slot')[1].getAttribute('style')).toContain('--fc-my:88%');
  one.destroy();
  one.update(defaults);
  one.resume();
  one.replay();
  two.destroy();
  expect(a.childElementCount + b.childElementCount).toBe(0);
});
it('releases the moving layers on pause, rest and a switch to static rendering', () => {
  vi.useFakeTimers();
  const host = document.createElement('div');
  document.body.append(host);
  const api = mount(host);
  const moving = () => host.querySelectorAll('[data-moving]').length;
  const first = host.querySelector('button')!;
  expect(moving()).toBe(0);
  first.click();
  expect(moving()).toBe(1);
  vi.advanceTimersByTime(160);
  api.pause();
  expect(moving()).toBe(0);
  api.resume();
  expect(moving()).toBe(1);
  vi.advanceTimersByTime(1500);
  expect(moving()).toBe(0);
  first.click();
  expect(moving()).toBe(1);
  api.update({ animate: false });
  host.querySelector('button')!.click();
  expect(moving()).toBe(0);
  api.destroy();
});

it('stops automatic playback for pause and destroy', () => {
  vi.useFakeTimers();
  const host = document.createElement('div');
  document.body.append(host);
  const api = mount(host, { autoPlay: true });
  api.pause();
  expect(vi.getTimerCount()).toBe(0);
  api.resume();
  api.resume();
  vi.advanceTimersByTime(1800);
  expect(host.querySelectorAll('button')[1].getAttribute('aria-expanded')).toBe('true');
  api.destroy();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps each printed sample behind the cover and lets an upload override it', () => {
  const host = document.createElement('div');
  host.innerHTML = render();
  expect(host.querySelectorAll('.fc-sheets')).toHaveLength(3);
  expect(host.querySelectorAll('.fc-plate')).toHaveLength(0);
  expect(host.querySelectorAll('.fc-sleeve .fc-index')).toHaveLength(3);
  expect(render({ folders: [JSON.stringify({ title: 'Fine print', object: '/folio.webp' })] })).toContain(
    '/folio.webp',
  );
});
