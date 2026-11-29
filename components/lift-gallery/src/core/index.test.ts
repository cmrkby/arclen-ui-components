// @vitest-environment jsdom
import {describe,expect,it} from 'vitest';
import {defaults,mount,render,resolveSettings} from './index';
import manifest from '../../component.json';
import terraceArtwork from '../../assets/terraces.webp';

const defaultSlides = defaults.slides.map(slide => JSON.parse(slide));

describe('Folio Stack', () => {
  it('opens with a settled title and one accessible photograph', () => {
    const host = document.createElement('div');
    host.innerHTML = render();
    expect(host.querySelector('h2')?.textContent).toBe(defaultSlides[0].title);
    expect(host.querySelectorAll('.lift-photo')).toHaveLength(5);
    expect(host.querySelectorAll('.lift-photo[aria-hidden="false"]')).toHaveLength(1);
    expect(host.querySelector('[data-entering]')).toBeNull();
    expect(resolveSettings(defaults)).toEqual(defaults);
  });
  it('keeps bundled artwork and canvas colours together when a landscape set is reordered', () => {
    const set = manifest.previews.find(preset => preset.name === 'Japanese Graphic Landscapes')!;
    const slides = [...set.settings.slides!].reverse();
    const host = document.createElement('div');
    host.innerHTML = render({slides});
    const row = JSON.parse(slides[0]);
    const photo = host.querySelector<HTMLImageElement>('.lift-photo[aria-hidden="false"] img')!;
    expect(photo.alt).toBe(row.alt);
    expect(photo.getAttribute('src')).toBe(terraceArtwork);
    expect(host.querySelector<HTMLElement>('.lift-gallery')!.style.getPropertyValue('--paper')).toBe(row.background);
    expect(resolveSettings({slides}).slides).toEqual(slides);
  });
  it('clamps layout controls and preserves an explicit per-slide focal point across navigation', () => {
    const slides = [JSON.stringify({...defaultSlides[0],crop:'upper'}),defaults.slides[1]];
    const host = document.createElement('div');
    const instance = mount(host,{slides, crop:'lower', duration:0, showCounter:false, neighborTilt:55, neighborBlur:-7, navSize:-10});
    const [first,second] = host.querySelectorAll<HTMLElement>('.lift-photo');
    expect(first.dataset.crop).toBe('upper');
    expect(second.dataset.crop).toBe('lower');
    expect(first.style.getPropertyValue('--tilt')).toBe('0deg');
    expect(second.style.getPropertyValue('--tilt')).toBe('24deg');
    expect(second.style.getPropertyValue('--blur')).toBe('0px');
    expect(host.querySelector<HTMLElement>('.lift-gallery')!.style.getPropertyValue('--nav-scale')).toBe('0.75');
    host.querySelector<HTMLButtonElement>('[data-direction="1"]')!.click();
    expect(second.getAttribute('aria-hidden')).toBe('false');
    expect(host.querySelector('.lift-status')!.textContent).toContain('Slide 2 of 2');
    expect(resolveSettings({crop:'invalid',photoSide:'invalid',titleScale:NaN})).toEqual(defaults);
    instance.destroy();
  });
  it('escapes custom titles and descriptions, and excludes unsafe URLs and CSS', () => {
    const html = render({slides:[JSON.stringify({title:'<tag>',alt:'" /><script>',image:'javascript:alert(1)',background:'red;opacity:0'})]});
    expect(html).toContain('&lt;tag&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('red;');
    expect(resolveSettings({radius:1000,duration:NaN}).radius).toBe(48);
    expect(resolveSettings({slides:[]}).slides).toEqual(defaults.slides);
  });
  it('loops in both directions, pauses, updates and tears down', () => {
    const host = document.createElement('div');
    const instance = mount(host,{duration:0});
    const status = () => host.querySelector('.lift-status')?.textContent;
    const up = () => host.querySelector<HTMLButtonElement>('[data-direction="-1"]')?.click();
    const down = () => host.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
    up(); expect(status()).toContain('5 of 5, '+defaultSlides[4].title);
    down(); expect(status()).toContain('1 of 5, '+defaultSlides[0].title);
    instance.pause(); down(); expect(status()).toContain('1 of 5');
    instance.resume(); down(); expect(status()).toContain('2 of 5, '+defaultSlides[1].title);
    instance.update({slides:['Only']});
    expect(host.querySelectorAll('button:disabled')).toHaveLength(2);
    expect(status()).toContain('1 of 1, Only');
    instance.destroy(); down(); expect(host.childElementCount).toBe(0);
  });
  it('preserves each image and its colors when slides change order', () => {
    const host = document.createElement('div');
    host.innerHTML = render({slides:[defaults.slides[1],defaults.slides[0]]});
    expect(host.querySelector('h2')?.textContent).toBe(defaultSlides[1].title);
    expect(host.querySelector('section')?.style.getPropertyValue('--paper')).toBe(defaultSlides[1].background);
    expect(host.querySelector('.lift-photo img')?.getAttribute('alt')).toBe(defaultSlides[1].alt);
  });
});
