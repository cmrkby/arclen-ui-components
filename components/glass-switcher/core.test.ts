// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, mount, render, resolveSettings } from './src/core';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
function prepare() {
  const watch = class {
    observe() {}
    disconnect() {}
  };
  vi.stubGlobal('ResizeObserver', watch);
  vi.stubGlobal('IntersectionObserver', watch);
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  const form = document.createElement('form'),
    host = document.createElement('div');
  form.append(host);
  document.body.append(form);
  const radios = () => Array.from(host.querySelectorAll('input'));
  return { form, host, radios };
}
it('keeps settings and palettes in sync and ignores invalid edits', () => {
  expect(defaults).toEqual(Object.fromEntries(manifest.settings.map((s) => [s.key, s.default])));
  expect(
    resolveSettings({ initial: 'no', count: NaN, ink: 'red', animate: 0, googleFont: "');url(x)" }),
  ).toEqual(defaults);
  for (const { settings } of manifest.previews)
    expect(resolveSettings(settings)).toMatchObject({ ...settings, followTheme: false });
  expect(resolveSettings({ count: 2, initial: '4', blur: 3.4, stretch: 300 })).toMatchObject({
    count: 2,
    initial: '1',
    blur: 3.5,
    stretch: 24,
  });
});
it('escapes markup even in the static fallback', () => {
  const text = '<img src=x onerror="bad">';
  document.body.innerHTML = render({ accessibleName: text, label1: text, count: 2, initial: '1' }, text);
  expect(document.querySelector('img')).toBeNull();
  expect(document.querySelector('input:checked')?.getAttribute('aria-label')).toBe(text);
  expect(document.querySelectorAll('input')).toHaveLength(2);
});
it('retains selection, names, form behavior and focus through edits', async () => {
  const { host, form, radios } = prepare(),
    change = vi.fn();
  const api = mount(host, { initial: '1', animate: false }, { name: 'mode', onValueChange: change });
  const dark = radios()[1];
  dark.focus();
  dark.click();
  expect(new FormData(form).get('mode')).toBe('dark');
  api.update({ label2: 'Night', height: 64, ink: '#f4f4ff' });
  expect(document.activeElement).toBe(dark);
  expect(dark.checked).toBe(true);
  expect(dark.getAttribute('aria-label')).toBe('Night');
  expect(change).toHaveBeenCalledExactlyOnceWith('dark');
  form.reset();
  await Promise.resolve();
  expect(host.querySelector('[data-choice="0"]')).toBeTruthy();
  api.update({ count: 5, initial: '5' });
  expect(radios()[4].checked).toBe(true);
  api.update({ count: 2 });
  expect(radios()[0].checked).toBe(true);
  api.pause();
  api.resume();
  api.destroy();
  api.destroy();
  expect(host.childElementCount).toBe(0);
});
it('keeps controlled value until parent accepts a selection', () => {
  const { host, radios } = prepare(),
    change = vi.fn();
  const hooks = { value: 'dark', onValueChange: change };
  const api = mount(host, { animate: false }, hooks);
  radios()[2].click();
  expect(change).toHaveBeenCalledExactlyOnceWith('dusk');
  expect(radios()[1].checked).toBe(true);
  hooks.value = 'dusk';
  api.update({});
  expect(radios()[2].checked).toBe(true);
  api.destroy();
});
it('isolates groups and restores disabled and replay states', () => {
  const { host, radios } = prepare(),
    second = document.createElement('div');
  document.body.append(second);
  const a = mount(host, { initial: '2', disabled: true, animate: false });
  const b = mount(second, { initial: '1', animate: false });
  expect(radios()[0].name).not.toEqual(second.querySelector('input')?.name);
  radios()[0].click();
  expect(radios()[1].checked).toBe(true);
  a.update({ disabled: false });
  radios()[2].click();
  expect(radios()[2].checked).toBe(true);
  a.replay();
  expect(radios()[1].checked).toBe(true);
  expect(second.querySelector('input')?.checked).toBe(true);
  a.destroy();
  b.destroy();
});

it('moves the controlled thumb immediately when accepting a keyboard selection', () => {
  const { host, radios } = prepare();
  const hooks = { value: 'light' };
  const api = mount(host, {}, hooks);
  const dark = radios()[1];
  dark.focus();
  // jsdom does not infer keyboard modality from focus().
  vi.spyOn(dark, 'matches').mockImplementation((selector) => selector === ':focus-visible');
  dark.click();
  expect(radios()[0].checked).toBe(true);
  hooks.value = 'dark';
  api.update({});
  expect(dark.checked).toBe(true);
  expect(host.querySelector<HTMLElement>('.gs-thumb')!.style.transform).toMatch(/translate3d\(100(?:\.0+)?%/);
  api.destroy();
});

it('keeps compact dimensions and the Liquid material in static and mounted defaults', () => {
  const { host } = prepare();
  host.innerHTML = render();
  const root = host.querySelector<HTMLElement>('.aui-glass-switcher')!;
  expect(root.dataset.material).toBe('liquid');
  expect(root.style.getPropertyValue('--gs-width')).toBe('210px');
  expect(root.style.getPropertyValue('--gs-height')).toBe('58px');
  expect(resolveSettings({ material: 'unknown' }).material).toBe('liquid');
  const api = mount(host);
  expect(root.dataset.material).toBe('liquid');
  api.destroy();
});

it('applies each material without changing radiogroup state, colours or explicit geometry', () => {
  const { host, radios } = prepare();
  const api = mount(host, { initial: '2', followTheme: false, tint: '#123456', height: 64 });
  radios()[2].click();
  const root = host.querySelector<HTMLElement>('.aui-glass-switcher')!;
  const blur = () => parseFloat(root.style.getPropertyValue('--gs-blur'));
  const first = blur();
  api.update({ material: 'crystal' });
  expect(blur()).toBeLessThan(first);
  api.update({ material: 'frosted' });
  expect(blur()).toBeGreaterThan(first);
  expect(radios()[2].checked).toBe(true);
  expect(root.style.getPropertyValue('--gs-tint')).toBe('#123456');
  expect(root.style.getPropertyValue('--gs-height')).toBe('64px');
  api.update({ material: 'liquid' });
  expect(blur()).toBe(first);
  api.destroy();
});
