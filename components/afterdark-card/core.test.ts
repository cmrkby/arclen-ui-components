// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, mount, render, resolveSettings } from './src/core';
import { position, prepareField } from './src/core/field';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Afterdark Card', () => {
  it('opens with the first palette and all nine shapes before JavaScript', () => {
    expect(resolveSettings(defaults)).toEqual(defaults);
    expect(defaults).toMatchObject(manifest.previews[0].settings);
    expect(defaults).toMatchObject({
      maxWidth: 534,
      radius: 32,
      fontSize: 32,
      leading: 110,
      tracking: -2,
      period: 60,
    });
    const html = render({ caption: 'late <light> & "dust"', grain: 0 });
    expect(html).toContain('late &lt;light&gt; &amp; &quot;dust&quot;');
    expect(html).toContain('Afterdark Geist Serif');
    expect(render({ typeface: 'asul' })).toContain('Afterdark Asul');
    expect(html.match(/<i style=/g)).toHaveLength(9);
    expect(html).toContain('--ad-grain:0');
    expect(render({ showCaption: false })).toContain('<figcaption hidden>');
  });

  it('clamps lengths, snaps travel and rejects invalid colours, paths and typography', () => {
    expect(
      resolveSettings({
        period: 200,
        coal: 'url(test)',
        travelY: 178,
        typeface: '__proto__',
        captionWidth: 1,
        leading: Infinity,
        path: 'javascript:',
        showCaption: 'false',
        tracking: -40,
      }),
    ).toMatchObject({
      period: 120,
      coal: defaults.coal,
      travelY: 180,
      typeface: 'geist-serif',
      captionWidth: 140,
      leading: 110,
      path: 'wave',
      showCaption: true,
      tracking: -6,
    });
  });

  it('loads only an explicit Google family and keeps the selected variant in static HTML', () => {
    expect(render()).not.toContain('<link');
    expect(render({ googleFont: 'Lora', showCaption: false })).not.toContain('<link');
    expect(render({ typeface: 'asul', italic: true, fontWeight: 700 })).toContain('--ad-weight:400;--ad-style:normal');
    const html = render({ googleFont: '  DM Sans  ', fontWeight: 604, italic: true, caption: 'Day\nbreak' });
    expect(html).toContain('family=DM+Sans%3Aital%2Cwght%401%2C600&amp;display=swap');
    expect(html).toContain("--ad-font:'DM Sans','Afterdark Geist Serif'");
    expect(html).toContain('--ad-weight:600;--ad-style:italic');
    expect(html).toContain('Day\nbreak');
    for (const googleFont of ['Foo";color:red', 'x&text=ABC', 'x</style>', 'A'.repeat(91)]) {
      expect(resolveSettings({ googleFont }).googleFont).toBe('');
      expect(render({ googleFont })).not.toContain('<link');
    }
  });

  it('limits new controls and freezes only the selected tone', () => {
    const s = resolveSettings({ coalTravel: 0, shadow: 115, phoneScale: 300, shiftX: -80, textCase: 'bad' });
    expect(s).toMatchObject({ shadow: 100, phoneScale: 160, shiftX: -50, textCase: 'none' });
    for (let i = 0; i < 9; i++) {
      if (i % 3 === 2) expect(position(s, i, 0)).toBe(position(s, i, 0.25));
      else expect(position(s, i, 0.25)).toBe(position(defaults, i, 0.25));
    }
  });

  it.each(['wave', 'orbit', 'drift'] as const)(
    'renders the configured opening of %s and closes the loop',
    (path) => {
      const s = { ...defaults, path, start: 35 };
      const html = render(s);
      for (let i = 0; i < 9; i++) {
        const initial = position(s, i, 0.35);
        expect(html).toContain(initial);
        expect(initial).toBe(position(s, i, 1.35));
        expect(initial).not.toBe(position(s, i, 0.6));
      }
    },
  );

  it('reuses the blurred layers across motion edits and repaints only changed colours', () => {
    const host = document.createElement('div');
    host.innerHTML = render();
    const nodes = host.querySelectorAll<HTMLElement>('.ad-shapes i');
    vi.stubGlobal('CanvasRenderingContext2D', class {});
    const fill = vi.fn();
    const context = { filter: 'none', beginPath: vi.fn(), roundRect: vi.fn(), fill };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
    prepareField(nodes, defaults);
    const layers = [...host.querySelectorAll('canvas')];
    expect(layers).toHaveLength(9);
    expect(fill).toHaveBeenCalledTimes(9);
    expect(context.filter).toBe('blur(26px)');
    const fast = { ...defaults, period: 10, scale: 120, start: 25 };
    prepareField(nodes, fast, defaults);
    expect(fill).toHaveBeenCalledTimes(9);
    const warm = { ...fast, flame: '#ff4411' };
    prepareField(nodes, warm, fast);
    expect(fill).toHaveBeenCalledTimes(12);
    const soft = { ...warm, blur: 140 };
    prepareField(nodes, soft, warm);
    expect(context.filter).toBe('blur(35px)');
    expect(fill).toHaveBeenCalledTimes(21);
    const height = layers[0].height;
    prepareField(nodes, { ...soft, shape: 'portrait' }, soft);
    expect(layers[0].height).toBeGreaterThan(height);
    expect([...host.querySelectorAll('canvas')]).toEqual(layers);
    expect(fill).toHaveBeenCalledTimes(30);
  });

  it('keeps the CSS field when a drawing context is unavailable', () => {
    const host = document.createElement('div');
    host.innerHTML = render();
    vi.stubGlobal('CanvasRenderingContext2D', class {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    prepareField(host.querySelectorAll('.ad-shapes i'), defaults);
    expect(host.querySelectorAll('.ad-shapes i:not(.ad-baked)')).toHaveLength(9);
    expect(host.querySelector('canvas')).toBeNull();
  });

  it('keeps one clock across live edits, pause, replay, visibility and reduced motion', () => {
    const host = document.createElement('div');
    const media = Object.assign(new EventTarget(), { matches: false });
    let observe: (entries: { isIntersecting: boolean }[]) => void;
    const disconnect = vi.fn();
    class Observer {
      constructor(fn: typeof observe) {
        observe = fn;
      }
      observe() {}
      disconnect = disconnect;
    }
    vi.stubGlobal('matchMedia', () => media);
    vi.stubGlobal('IntersectionObserver', Observer);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect = disconnect;
      },
    );
    let tick: FrameRequestCallback | undefined;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      expect(tick).toBeUndefined();
      tick = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      tick = undefined;
    });
    function step(ms: number) {
      const callback = tick;
      tick = undefined;
      callback?.(ms);
    }
    const instance = mount(host);
    const node = host.querySelector('i')!;
    const texture = host.querySelector<HTMLElement>('.ad-texture')!;
    const transform = () => node.style.transform;
    const first = transform();
    expect(tick).toBeUndefined();
    observe!([{ isIntersecting: true }]);
    step(0);
    step(1000);
    expect(texture.style.backgroundPosition).not.toBe('0px 0px');
    step(15000);
    expect(transform()).toBe(position(defaults, 0, 0.25));
    instance.update({ googleFont: 'Lora', fontWeight: 700 });
    const link = () => host.querySelector<HTMLLinkElement>('link[data-ad-font]');
    const initialLink = link()!;
    expect(initialLink.href).toContain('family=Lora%3Awght%40700');
    instance.update({ tracking: 2 });
    expect(link()).toBe(initialLink);
    instance.update({ italic: true });
    expect(host.querySelectorAll('link')).toHaveLength(1);
    expect(link()).not.toBe(initialLink);
    link()!.dispatchEvent(new Event('error'));
    expect(link()!.href).toContain('family=Lora&display=swap');
    instance.update({ showCaption: false });
    expect(link()).toBeNull();
    instance.update({ showCaption: true, googleFont: '' });
    expect(link()).toBeNull();
    expect(transform()).toBe(position(defaults, 0, 0.25));
    instance.update({ caption: 'Daybreak', playing: false, animateGrain: false });
    expect(texture.style.backgroundPosition).toBe('0px 0px');
    expect(transform()).toBe(position(defaults, 0, 0.25));
    expect(host.querySelector('figcaption')?.textContent).toBe('Daybreak');
    expect(tick).toBeUndefined();
    instance.update({ start: 50, period: 20, playing: true, reverse: true });
    step(16000);
    step(21000);
    expect(transform()).toBe(position(defaults, 0, 0.25));
    instance.pause();
    expect(tick).toBeUndefined();
    instance.replay();
    expect(transform()).toBe(position(defaults, 0, 0.5));
    expect(tick).toBeUndefined();
    instance.resume();
    observe!([{ isIntersecting: false }]);
    expect(tick).toBeUndefined();
    observe!([{ isIntersecting: true }]);
    step(31000);
    step(32000);
    media.matches = true;
    media.dispatchEvent(new Event('change'));
    expect(tick).toBeUndefined();
    expect(transform()).toBe(position(defaults, 0, 0.5));
    instance.update({ start: 0 });
    expect(transform()).toBe(first);
    media.matches = false;
    media.dispatchEvent(new Event('change'));
    expect(tick).toBeDefined();
    instance.destroy();
    expect(tick).toBeUndefined();
    expect(disconnect).toHaveBeenCalledTimes(2);
    expect(host.children).toHaveLength(0);
  });
});
