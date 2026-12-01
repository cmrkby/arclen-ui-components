// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import manifest from './component.json';
import { defaults, mount, render, resolveSettings } from './src/core';

describe('Wet Proof Text', () => {
  it('bounds timing and excludes markup from editable words', () => {
    expect(() => resolveSettings({ dryTime: 0 })).toThrow();
    expect(() => resolveSettings({ headline: 'a'.repeat(181) })).toThrow();
    const host = document.createElement('div');
    host.innerHTML = render({ headline: '<script>Dry</script> ink' });
    expect(host.querySelector('script')).toBeNull();
    expect(host.querySelector('h2')?.getAttribute('aria-label')).toBe('<script>Dry</script> ink');
    expect(host.querySelectorAll('.aui-wet-proof__word')).toHaveLength(2);
  });
  it('scopes wet filters to their instance and reflows edited words', () => {
    const a = document.createElement('div'), b = document.createElement('div');
    const first = mount(a, { playback: 'still' }), second = mount(b, { playback: 'still' });
    expect(a.querySelector('filter')!.id).not.toBe(b.querySelector('filter')!.id);
    expect(a.querySelectorAll('filter')).toHaveLength(defaults.headline.split(' ').length);
    first.update({ headline: 'Fresh lettering' });
    expect(a.querySelectorAll('filter')).toHaveLength(2);
    first.pause(); first.resume(); first.destroy(); second.destroy();
    expect(a.children.length).toBe(0);
  });
  it('keeps the opening frame empty, dries the final word and replays on the keyboard', () => {
    const callbacks = new Map<number, FrameRequestCallback>();
    let id = 0;
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      callbacks.set(++id, callback);
      return id;
    });
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(key => { callbacks.delete(key); });
    const host = document.createElement('div');
    const instance = mount(host);
    try {
      const heading = host.querySelector('h2')!;
      const words = Array.from(heading.querySelectorAll<HTMLElement>('.aui-wet-proof__word'));
      const step = (time: number) => {
        const pending = Array.from(callbacks.values()); callbacks.clear();
        pending.forEach(callback => callback(time));
      };
      expect(words.every(word => word.style.opacity === '0')).toBe(true);
      step(0); step(300);
      expect(Number(words[0].style.opacity)).toBeCloseTo(100 / 192);
      expect(words[1].style.opacity).toBe('0');
      step(2360);
      expect(words.every(word => word.style.filter === 'none')).toBe(true);
      expect(callbacks.size).toBe(0);
      words[0].dispatchEvent(new Event('pointerdown', { bubbles: true }));
      step(2600); step(2798);
      expect(words[0].style.filter).toContain('url(');
      heading.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(words.every(word => word.style.opacity === '0')).toBe(true);
      instance.pause();
      expect(callbacks.size).toBe(0);
    } finally {
      instance.destroy(); raf.mockRestore(); cancel.mockRestore();
    }
  });
  it('settles design edits, preserves hidden copy, and replays on request', () => {
    const host = document.createElement('div');
    const instance = mount(host, { caption: 'Custom caption' });
    const firstWord = () => host.querySelector<HTMLElement>('.aui-wet-proof__word')!;
    try {
      instance.update({ ink: '#947294', showCaption: false });
      expect(firstWord().style.filter).toBe('none');
      expect(firstWord().style.opacity).toBe('1');
      expect(host.querySelector('p')).toBeNull();
      instance.update({ showCaption: true });
      expect(host.querySelector('p')?.textContent).toBe('Custom caption');
      instance.replay();
      expect(firstWord().style.opacity).toBe('0');
    } finally { instance.destroy(); }
  });
  it('renders finished words under reduced motion and accepts transparent paper', () => {
    const media = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('matchMedia', () => media);
    const host = document.createElement('div');
    const instance = mount(host, { playback: 'loop', paper: 'transparent' });
    try {
      expect(host.querySelector<HTMLElement>('.aui-wet-proof__word')!.style.opacity).toBe('1');
      expect(host.firstElementChild?.getAttribute('style')).toContain('transparent');
    } finally { instance.destroy(); vi.unstubAllGlobals(); }
  });
  it('applies every named look and keeps its type, spacing and direction in standalone settings', () => {
    for (const preview of manifest.previews) expect(() => resolveSettings(preview.settings)).not.toThrow();
    const look = resolveSettings(manifest.previews.find(p => p.name === 'Cobalt broadside')!.settings);
    const host = document.createElement('div');
    host.innerHTML = render(look);
    const root = host.firstElementChild as HTMLElement;
    expect(root.dataset.align).toBe('left');
    expect(root.dataset.face).toBe('geist-serif');
    expect(root.style.getPropertyValue('--wp-scale')).toBe('1.16');
    expect(root.style.getPropertyValue('--wp-tracking')).toBe('-0.06em');
    expect(root.style.getPropertyValue('--wp-inset')).toBe('48px');
    expect(() => resolveSettings({ order: 'outward' })).toThrow();
  });
});
