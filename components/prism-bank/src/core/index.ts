import { resolveSettings, type Settings } from './settings';
export { defaults, resolveSettings, type Settings } from './settings';

import manifest from '../../component.json';

const stopKeys = ['baseColor', 'lowShadow', 'upperShadow', 'midColor', 'upperMid', 'highlightColor', 'crestColor', 'tipColor'] as const;
const spectra = manifest.settings.find(setting => setting.key === 'palette')!.options!;
const offsets = [0, .1827, .2837, .4135, .5866, .6827, .8029, 1];

function surface(s: Settings, id: string) {
  const step = 1271 / s.columns;
  const centre = (s.columns - 1) * s.peakPosition / 100;
  const preset = spectra.find(option => typeof option === 'object' && option.value === s.palette);
  const spectrum = preset && typeof preset === 'object' && preset.swatches ? preset.swatches : stopKeys.map(key => s[key]);
  const accented = s.palette === 'cinder' || (s.palette === 'custom' && s.accentPeak);
  const positions = offsets.map(offset => offset ** (2 ** (s.colorBalance / 100)));
  const gradientStops = (colors: string[]) => colors.map((color, i) =>
    `<stop offset="${positions[i]}" stop-color="${color}" stop-opacity="${i === 7 ? s.tipOpacity / 100 : 1}"/>`).join('');
  const bars = Array.from({ length: s.columns }, (_, i) => {
    const side = i < centre ? centre : s.columns - 1 - centre;
    const crest = 1 - (Math.abs(i - centre) / side) ** 1.24;
    const height = 599 * s.peak / 100 * (s.shoulder / 100 + (1 - s.shoulder / 100) * crest);
    let fill = id + '-ink';
    // Keep the warm highlight centred on the tallest columns as the peak moves.
    const warmth = Math.max(0, 1 - Math.abs(i - centre) / Math.max(1, s.columns * .18));
    let highlight = '';
    if (accented && warmth > 0) {
      fill = id + '-crest-' + i;
      const colors = [...spectrum];
      [s.peakShadow, s.peakMid, s.peakLight].forEach((accent, j) => {
        const index = 4 + j;
        colors[index] = `color-mix(in srgb, ${accent} ${warmth * 100}%, ${spectrum[index]})`;
      });
      highlight = `<linearGradient id="${fill}" x1="0" y1="1" x2="0" y2="0">${gradientStops(colors)}</linearGradient>`;
    }
    // Extend the base under the crop so the blur stays solid at the anchored edge.
    const base = `<path d="M${i * step} 599h${step * s.overlap / 100}v${Math.max(1, s.softness * 4)}h-${step * s.overlap / 100}z" fill="${spectrum[0]}"/>`;
    return `${highlight}<g filter="url(#${id}-soft)"><rect x="${i * step}" y="${599 - height}" width="${step * s.overlap / 100}" height="${height}" fill="url(#${fill})"/>${base}</g>`;
  }).join('');
  return `<div class="aui-prism-bank__panel" role="img" aria-label="Soft columns of spectral light">
    <svg class="aui-prism-bank__light" aria-hidden="true" viewBox="0 0 1271 599" preserveAspectRatio="none">
      <defs><linearGradient id="${id}-ink" x1="0" y1="1" x2="0" y2="0">${gradientStops(spectrum)}</linearGradient>
      <filter id="${id}-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s.softness}"/></filter></defs>
      ${bars}</svg></div>`;
}

export function render(input: Partial<Settings> = {}, instanceId?: string) {
  const s = resolveSettings(input);
  const id = 'aui-prism-' + (instanceId || (s.palette + '-' + s.softness)).replace(/[^\w-]/g, '_');
  const grade = s.hue === 0 && s.saturation === 100 && s.brightness === 100 ? 'none' : `hue-rotate(${s.hue}deg) saturate(${s.saturation}%)` + (s.brightness === 100 ? '' : ` brightness(${s.brightness}%)`);
  return `<div class="aui-prism-bank" data-edge="${s.edge}" style="--pb-ground:${s.paper};--pb-grade:${grade}">${surface(s, id + '-a')}</div>`;
}

let count = 0;
export function mount(host: HTMLElement, input: Partial<Settings> = {}) {
  const doc = host.ownerDocument;
  const view = doc.defaultView!;
  const media = view.matchMedia?.('(prefers-reduced-motion: reduce)');
  let id: string;
  do { id = 'field-' + ++count; } while (doc.getElementById('aui-prism-' + id + '-a-ink'));
  let s = resolveSettings(input);
  let root: HTMLElement;
  let lights: SVGSVGElement[];
  let animations: Animation[] = [];
  let frame = 0;
  let mounted = true;
  let paused = false;
  let visible = !view.IntersectionObserver;
  let fresh = true;

  function cancel() {
    if (frame) view.cancelAnimationFrame(frame);
    frame = 0;
    animations.forEach(animation => animation.cancel());
    animations = [];
  }
  function settle() {
    cancel();
    lights.forEach(light => { light.style.transform = 'scaleY(1)'; });
    fresh = false;
  }
  function play() {
    frame = 0;
    fresh = false;
    const looping = s.playback === 'loop';
    const cycle = s.duration + s.hold;
    const curve = { swift: 'cubic-bezier(.16,1,.3,1)', smooth: 'ease-in-out', linear: 'linear' }[s.easing];
    const frames: Keyframe[] = [{ transform: 'scaleY(0)', offset: 0, easing: curve },
      { transform: 'scaleY(1)', offset: looping ? s.duration / cycle : 1 }];
    if (looping) frames.push({ transform: 'scaleY(1)', offset: 1 });
    animations = lights.map(light => light.animate(frames, {
      delay: s.delay, duration: looping ? cycle : s.duration, iterations: looping ? Infinity : 1, fill: 'both'
    }));
  }
  function sync() {
    if (!mounted) return;
    if (s.playback === 'still' || media?.matches || !lights[0].animate) { settle(); return; }
    const running = visible && !paused && !doc.hidden;
    if (!running) {
      if (frame) view.cancelAnimationFrame(frame);
      frame = 0;
      animations.forEach(animation => animation.pause());
    } else if (fresh && !frame) {
      frame = view.requestAnimationFrame(() => { frame = view.requestAnimationFrame(play); });
    } else if (!fresh) {
      animations.forEach(animation => { if (animation.playState === 'paused') animation.play(); });
    }
  }
  function replay() {
    if (!mounted) return;
    cancel();
    fresh = true;
    lights.forEach(light => { light.style.transform = 'scaleY(0)'; });
    sync();
  }
  const observer = view.IntersectionObserver ? new view.IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting);
    sync();
  }) : null;
  function setup() {
    observer?.disconnect();
    cancel();
    host.innerHTML = render(s, id);
    root = host.firstElementChild as HTMLElement;
    lights = Array.from(root.querySelectorAll('.aui-prism-bank__light'));
    observer?.observe(root);
    replay();
  }
  setup();
  doc.addEventListener('visibilitychange', sync);
  media?.addEventListener('change', replay);
  return {
    update(next: Partial<Settings>) {
      if (!mounted) return;
      const resolved = resolveSettings({ ...s, ...next });
      if (JSON.stringify(s) === JSON.stringify(resolved)) return;
      s = resolved;
      setup();
    },
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); },
    replay,
    destroy() {
      mounted = false;
      cancel();
      observer?.disconnect();
      doc.removeEventListener('visibilitychange', sync);
      media?.removeEventListener('change', replay);
      root.remove();
    }
  };
}
