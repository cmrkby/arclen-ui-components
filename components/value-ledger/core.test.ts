// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { mount, render, defaults, resolveSettings } from './src/core';
import { count } from './src/core/settings';
import manifest from './component.json';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
it('keeps controls in sync, clamps input and pins an explicit colour', () => {
  expect(resolveSettings(null)).toEqual(defaults);
  expect(resolveSettings(defaults)).toEqual(defaults);
  for (const preview of manifest.previews)
    expect(resolveSettings(preview.settings)).toMatchObject({
      ...preview.settings,
      followTheme: false,
    });
  expect(
    resolveSettings({
      accent: '#ff0011',
      milestones: 40,
      columns: 0,
      stagger: 88,
      spacing: NaN,
      photo1: 'javascript:alert(1)',
      googleFont: 'Bad";{}',
    }),
  ).toMatchObject({
    columns: 1,
    milestones: 4,
    stagger: 90,
    photo1: '',
    followTheme: false,
    googleFont: '',
    spacing: 100,
  });
});
it('formats grouped and signed decimal counts, holds labels and lands on exact authored values', () => {
  expect(count('1,800', 0.5)).toBe('1,575');
  expect(count('-12.20', 0)).toBe('-0.00');
  expect(count('+8.0', 0.5)).toBe('+7.0');
  expect(count('001', 1)).toBe('001');
  expect(count('Q4', 0.5)).toBe('Q4');
});
it('renders accessible complete HTML with a real image and escaped copy', () => {
  const host = document.createElement('main');
  host.innerHTML = render({
    principles: 2,
    milestones: 1,
    heading: '<b>Test</b>',
    alt: '" onload="bad',
    value1: '19.5',
    label1: 'Trees',
    photo1: './garden.webp',
  });
  expect(host.querySelectorAll('article')).toHaveLength(2);
  expect(host.querySelectorAll('dd')).toHaveLength(1);
  expect(host.querySelector('.vl-final')?.textContent).toBe('19.5');
  expect(host.querySelector('.vl-read')?.getAttribute('aria-hidden')).toBe('true');
  expect(host.querySelector('img')?.getAttribute('src')).toBe('./garden.webp');
  expect(host.querySelector('b,[onload]')).toBeNull();
});
it('honours reduced motion through replay, updates one instance and releases its listeners', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce'),
    addEventListener: vi.fn(),
  }));
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect = disconnect;
    },
  );
  const a = document.createElement('main'),
    b = document.createElement('aside');
  document.body.append(a, b);
  const first = mount(a, { value1: '128.5' }),
    second = mount(b, { heading: 'Second' });
  first.pause();
  first.replay();
  first.resume();
  expect(a.querySelector('.vl-read')?.textContent).toBe('128.5');
  first.update({ value1: '42', drawings: false, heading: 'Custom' });
  expect(a.querySelector('.vl-read')?.textContent).toBe('42');
  expect(a.querySelector('svg')).toBeNull();
  first.destroy();
  first.update({ heading: 'Dead' });
  expect(a.children.length).toBe(0);
  expect(b.querySelector('h2')?.textContent).toBe('Second');
  second.destroy();
  expect(disconnect).toHaveBeenCalled();
});

it('omits empty descriptions and preserves custom copy in the right cell', () => {
  const host = document.createElement('main');
  host.innerHTML = render();
  expect(host.querySelectorAll('article h3')).toHaveLength(4);
  expect(host.querySelector('article p')).toBeNull();
  host.innerHTML = render({ body1: ' ', body2: 'Invite <later>' });
  expect(host.querySelectorAll('article p')).toHaveLength(1);
  expect(host.querySelector('article:nth-child(2) p')?.textContent).toBe('Invite <later>');
});

it('renders a single silent mechanism per principle and no inherited coloured text', () => {
  const host = document.createElement('main');
  host.innerHTML = render();
  expect(defaults.ink).toBe('#ffffff');
  expect(defaults.accent).toBe(defaults.ink);
  expect(host.querySelectorAll('article .vl-demo:disabled')).toHaveLength(4);
  expect(host.querySelectorAll('svg[role=img]')).toHaveLength(4);
  expect(host.querySelectorAll('[data-move="key"]')).toHaveLength(2);
  expect(host.querySelectorAll('[data-move="submit"]')).toHaveLength(1);
  expect(host.querySelector('h2')?.textContent).toBe(defaults.heading);
  expect(render({ drawings: false })).not.toContain('<svg');
});

it('keeps the phone and report still under reduced motion and pauses illustration controls', () => {
  const host = document.createElement('main');
  document.body.append(host);
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce'),
    addEventListener: vi.fn(),
  }));
  const controller = mount(host);
  const pose = () => Array.from(host.querySelectorAll('[data-move]'), el => el.outerHTML);
  const still = pose();
  controller.replay();
  expect(pose()).toEqual(still);
  expect(host.querySelectorAll('button:enabled')).toHaveLength(0);
  controller.update({ principles: 1, ground: '#ffffff', ink: '#000000' });
  expect(host.querySelectorAll('button')).toHaveLength(1);
  expect(host.querySelector('section')?.style.colorScheme).toBe('light');
  controller.destroy();
});

it('keeps the real eyebrow readable without JS and isolates the decorative scramble', () => {
  const host = document.createElement('main');
  host.innerHTML = render();
  expect(host.querySelector('.vl-label')?.textContent).toBe('How We Work');
  expect(host.querySelector('.vl-cipher')?.getAttribute('aria-hidden')).toBe('true');
  expect(host.querySelector('article p')).toBeNull();
  expect(host.querySelector('section')?.style.getPropertyValue('--vl-title')).toContain('var(--vl-display');
  host.innerHTML = render({ eyebrow: '', font: 'serif' });
  expect(host.querySelector('.vl-tag')).toBeNull();
  expect(host.querySelector('section')?.style.getPropertyValue('--vl-title')).toContain('Georgia');
  host.innerHTML = render({ eyebrow: '<strong>Work</strong>', googleFont: 'Archivo' });
  expect(host.querySelector('.vl-label')?.textContent).toBe('<strong>Work</strong>');
  expect(host.querySelector('strong')).toBeNull();
  expect(host.querySelector('section')?.style.getPropertyValue('--vl-title')).toContain('Archivo');
});

it('replays the badge on the shared frame clock, then settles on a motion opt-out', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }));
  vi.stubGlobal('IntersectionObserver', undefined);
  let frame: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frame = cb; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { frame = undefined; });
  const host = document.createElement('main');
  document.body.append(host);
  const instance = mount(host);
  const cipher = () => host.querySelector('.vl-cipher')?.textContent;
  for (let i = 1; i <= 9; i++) frame!(i * 40);
  expect(cipher()).toBeTruthy();
  instance.pause();
  expect(frame).toBeUndefined();
  expect(host.querySelector('.vl-active')).toBeNull();
  instance.resume();
  for (let i = 10; i <= 35; i++) frame?.(i * 40);
  expect(cipher()).toBe('');
  expect(host.querySelector('.vl-revealing')).toBeNull();
  instance.replay();
  expect(host.querySelector('.vl-revealing')).not.toBeNull();
  instance.update({ animate: false });
  expect(host.querySelector('.vl-revealing,.vl-active')).toBeNull();
  expect(cipher()).toBe('');
  instance.destroy();
  expect(frame).toBeUndefined();
});

it('credits the licensed photo without enrolling it in the original artwork gallery', () => {
  const asset = manifest.assets.find(item => item.path === 'assets/studio.webp');
  expect(asset?.rights).toMatchObject({ kind: 'licensed', attribution: expect.stringContaining('charlesdeluvio') });
  expect(asset).not.toHaveProperty('gallery', true);
  expect(defaults).toMatchObject({ focusX: 50, focusY: 50, phoneX: 50, phoneY: 50 });
});
it('links the revised steps to the four individual interactions', () => {
  const host = document.createElement('main');
  host.innerHTML = render();
  expect(Array.from(host.querySelectorAll('h3'), el => el.textContent)).toEqual([
    'Find friction', 'Remove a step', 'Test the flow', 'Measure results',
  ]);
  expect(host.querySelectorAll('.vl-demo')).toHaveLength(4);
  expect(host.querySelector('[data-move=sheet] .paper')).not.toBeNull();
  expect(host.querySelector('[data-move=sheet] .ink')).not.toBeNull();
  expect(host.querySelector('[data-move=check]')?.getAttribute('pathLength')).toBe('1');
});

it('moves the cap and stem together, holds the click during replay and returns each drawing to rest', async () => {
  const { mechanism } = await import('./src/core/mechanisms');
  const host = document.createElement('main');
  host.innerHTML = render();
  const controls = [...host.querySelectorAll<HTMLButtonElement>('.vl-demo')].map(mechanism);
  const part = (name: string) => host.querySelector<SVGElement>('[data-move=' + name + ']')!;
  const frame = (ms: number) => controls.forEach(control => control.step(ms));
  controls.forEach(control => control.finish());
  const resting = host.innerHTML;
  controls.forEach(control => control.start());
  frame(200);
  const press = Array.from(host.querySelectorAll('[data-move=key]'), node => node.getAttribute('transform'));
  expect(press).toEqual(['translate(0 3.9)', 'translate(0 3.9)']);
  expect(part('sheet').getAttribute('transform')).not.toBe('translate(0 0)');
  frame(460);
  expect(Number(part('click').style.opacity)).toBeGreaterThan(0.8);
  expect(part('success').style.opacity).toBe('1');
  expect(Number(part('check').getAttribute('stroke-dashoffset'))).toBeGreaterThan(0);
  const click = part('cursor').getAttribute('transform');
  controls[0].start();
  expect(part('cursor').getAttribute('transform')).toBe(click);
  frame(900);
  expect(host.innerHTML).toBe(resting);
  expect(controls.map(control => control.step(16))).toEqual([false, false, false, false]);
});
