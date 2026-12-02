import {describe, expect, it} from 'vitest';
import manifest from './component.json';
import {defaults, render, resolveSettings} from './src/core';

describe(manifest.name, () => {
  it('renders the catalogue defaults and ignores invalid numeric input', () => {
    const number = manifest.settings.find(rule => rule.kind === 'number')!;
    expect(resolveSettings({[number.key]: NaN})).toEqual(defaults);
    expect(render(defaults)).toMatch(/<[^>]+>/);
    expect(resolveSettings({[number.key]: Infinity})).toEqual(defaults);
  });
  it.each(['1','2','3','4'])('prioritizes only the selected photo when slide %s opens',initial=>{
    const layers=Array.from(render({initial}).matchAll(/<img class="rz-photo" fetchpriority="(high|low)"/g),match=>match[1]);
    expect(layers).toEqual(['1','2','3','4'].map(slide=>slide===initial?'high':'low'));
  });
});
