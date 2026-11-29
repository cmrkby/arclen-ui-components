import silverFrames from '../../assets/gem-silver.webp';
import inkFrames from '../../assets/gem-ink.webp';
import {assetURL,lightingKeys,mountGem} from './gem';
import manifest from '../../component.json';

export interface Settings {
  gemLighting: 'auto' | 'custom';
  linePalette: 'gem' | 'silver';
  shineWidth:number;
  shineStrength:number;
  shineAngle:number;
  shineRate:number;
  gemInnerGlow:number;
  gemOuterDistortion:number;
  gemAngle: number;
  gemDistortion: number;
  gemShadow: string;
  gemHighlight: string;
  gemCore: string;
  logo: string;
  markFinish: 'gem' | 'sweep';
  shimmer: boolean;
  shimmerDuration: number;
  shimmerStrength: number;
  barStyle: 'silver' | 'gradient' | 'solid';
  fillColor: string;
  endColor: string;
  gradientAngle: number;
  trackHeight: number;
  trackRadius: number;
  trackColor: string;
  gap: number;
  logoSize: number;
  trackWidth: number;
  background: string;
  ink: string;
  minimumDuration: number;
  fadeDuration: number;
  siteName: string;
  previewState: 'play' | 'hold';
}

export const defaults = Object.fromEntries(manifest.settings.map(s => [s.key, s.default])) as unknown as Settings;
const imageURL = /^(?:data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+|blob:https?:\/\/[^\s<>"'\\]+|https:\/\/[^\s<>"'\\]+|(?:\.?\.?\/)?[A-Za-z0-9_-][A-Za-z0-9_./-]*)$/;
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export function resolveSettings(input: unknown = {}): Settings {
  const s = input && typeof input === 'object' ? input as Partial<Settings> : {};
  const number = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(v,max)) : fallback;
  const color = (v: unknown, fallback: string) => typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v) ? v : fallback;
  return {
    gemLighting:s.gemLighting==='custom'?'custom':'auto',
    linePalette:s.linePalette==='silver'?'silver':'gem',
    shineWidth:number(s.shineWidth,defaults.shineWidth,2,30),
    shineStrength:number(s.shineStrength,defaults.shineStrength,0,100),
    shineAngle:number(s.shineAngle,defaults.shineAngle,0,360),
    shineRate:number(s.shineRate,defaults.shineRate,25,300),
    gemInnerGlow:number(s.gemInnerGlow,defaults.gemInnerGlow,0,1),
    gemOuterDistortion:number(s.gemOuterDistortion,defaults.gemOuterDistortion,0,1),
    gemAngle:number(s.gemAngle,defaults.gemAngle,0,360),
    gemDistortion:number(s.gemDistortion,defaults.gemDistortion,0,1),
    gemShadow:color(s.gemShadow,defaults.gemShadow),
    gemHighlight:color(s.gemHighlight,defaults.gemHighlight),
    gemCore:color(s.gemCore,defaults.gemCore),
    logo: typeof s.logo === 'string' && imageURL.test(s.logo) ? s.logo : '',
    markFinish: s.markFinish === 'sweep' ? 'sweep' : 'gem',
    shimmer: typeof s.shimmer === 'boolean' ? s.shimmer : defaults.shimmer,
    shimmerDuration: number(s.shimmerDuration,defaults.shimmerDuration,600,6000),
    shimmerStrength: number(s.shimmerStrength,defaults.shimmerStrength,0,90),
    barStyle: s.barStyle === 'solid' || s.barStyle === 'gradient' ? s.barStyle : defaults.barStyle,
    fillColor: color(s.fillColor,defaults.fillColor),
    endColor: color(s.endColor,defaults.endColor),
    gradientAngle: number(s.gradientAngle,defaults.gradientAngle,0,360),
    trackHeight: number(s.trackHeight,defaults.trackHeight,1,24),
    trackRadius: number(s.trackRadius,defaults.trackRadius,0,24),
    trackColor: color(s.trackColor,defaults.trackColor),
    gap: number(s.gap,defaults.gap,0,100),
    logoSize: number(s.logoSize,defaults.logoSize,48,240),
    trackWidth: number(s.trackWidth,defaults.trackWidth,100,480),
    background: color(s.background,defaults.background),
    ink: color(s.ink,defaults.ink),
    minimumDuration: number(s.minimumDuration,defaults.minimumDuration,0,8000),
    fadeDuration: number(s.fadeDuration,defaults.fadeDuration,0,2000),
    siteName: typeof s.siteName === 'string' ? s.siteName.trim().slice(0,64) || defaults.siteName : defaults.siteName,
    previewState: s.previewState === 'hold' ? 'hold' : 'play',
  };
}

const mark = '<svg class="qm-mark" viewBox="0 0 632.39 699.46" aria-hidden="true" focusable="false" fill="currentColor"><path fill-rule="evenodd" d="M348.88.49C243.52,18.27,140.7,153.36,52.83,389.45,4.95,518.09-8.67,590.98,5.07,645.15c12.36,48.76,52.52,67.31,97.15,44.87,30.22-15.19,72.53-51.51,146.35-125.63,97.9-98.29,141.48-134.42,187.73-155.62,12.47-5.72,11.48-6.32,13.72,8.31,22.69,148.25,39.94,204.63,71.11,232.5,53.26,47.63,113.56-20.12,111.2-124.93-1.66-73.87-33.76-133.41-84.11-156-13.36-5.99-33.4-10.61-46.05-10.61-4.28,0-6.44-.47-6.69-1.45-.2-.8-1.37-17.94-2.59-38.1-6.38-105.07-11.74-149.28-24.08-198.34-17.15-68.16-42.22-106.09-77.39-117.06-7.36-2.3-34.5-3.96-42.53-2.6M319.91,155.68c-64.55,13.49-155.12,127.13-212.13,266.16-43.74,106.67-45.15,176.45-3.36,166.66,21.83-5.11,42.14-19.98,117.78-86.19,56.57-49.52,80.81-68.81,113.72-90.49,33.55-22.1,67.92-38.71,94.57-45.7,5.64-1.48,10.42-3.28,10.62-3.99.56-1.95-8.67-50.52-13.21-69.49-18.57-77.71-43.73-122.46-75.7-134.72-7.31-2.8-24.02-3.96-32.27-2.23M497.63,395.75c0,2.65,4.78,57.36,6.1,69.89,8.86,83.76,23.3,121.91,48.25,127.46,18.11,4.03,36.37-17.23,43.14-50.25,2.58-12.56,2.12-39.19-.92-53.95-10.28-49.9-40.12-83.62-81.28-91.84-8.76-1.75-15.29-2.31-15.29-1.31"/></svg>';

function logoMarkup(s: Settings) {
  return s.logo ? `<img class="qm-mark" src="${escape(s.logo)}" alt="">` : mark;
}

function overlay(s: Settings) {
  const logo = logoMarkup(s);
  const gem = s.shimmer && s.markFinish === 'gem' && !s.logo;
  const [red,green,blue] = [1,3,5].map(i=>parseInt(s.background.slice(i,i+2),16)/255);
  const lightSurface = .2126*red + .7152*green + .0722*blue > .55;
  const frames = lightSurface ? inkFrames : silverFrames;
  const strip = `<img ${s.gemLighting==='custom'?'data-src':'src'}="${escape(assetURL(frames))}" alt="">`;
  const sheen = gem ? `<span class="qm-gem" aria-hidden="true">${strip}</span>` : s.shimmer ? `<span class="qm-glint" aria-hidden="true">${logo}</span>` : '';
  return `<div class="qm-overlay" role="status" aria-label="Loading page"><div class="qm-stack"><div class="qm-logo" data-gem="${gem}" data-shimmer="${s.shimmer}">${logo}${sheen}</div><div class="qm-track"><div class="qm-fill" data-finish="${s.barStyle}" style="width:35%"></div></div></div></div>`;
}

const lineKeys = ['linePalette','shineWidth','shineStrength','shineAngle','shineRate'] as const;
function lineStyles(s: Settings) {
  const linked = s.linePalette==='gem' && s.gemLighting==='custom' && s.markFinish==='gem' && s.shimmer && !s.logo;
  const metal = linked
    ? `linear-gradient(0deg,${s.gemShadow},color-mix(in srgb,${s.gemShadow} 52%,${s.gemHighlight}) 40%,${s.gemHighlight} 70%,${s.gemShadow})`
    : 'linear-gradient(0deg,#68717d,#b2bac5 40%,#dae0e7 70%,#969faa)';
  const fills={silver:metal,solid:s.fillColor,gradient:`linear-gradient(${s.gradientAngle}deg,${s.fillColor},${s.endColor})`};
  return {
    '--qm-fill':fills[s.barStyle], '--qm-shine-color':linked?s.gemCore:'#ffffff',
    '--qm-shine-angle':s.shineAngle+'deg', '--qm-shine-width':s.shineWidth+'%',
    '--qm-shine-strength':String(s.shineStrength/100),'--qm-shine-cycle':(s.shimmerDuration*100/s.shineRate)+'ms',
  };
}

export function render(input: unknown = defaults) {
  const s = resolveSettings(input);
  const style = [
    `--qm-paper:${s.background}`, `--qm-ink:${s.ink}`, `--qm-size:${s.logoSize}px`,
    `--qm-width:${s.trackWidth}px`, `--qm-fade:${s.fadeDuration}ms`, `--qm-gap:${s.gap}px`,
    `--qm-height:${s.trackHeight}px`, `--qm-radius:${s.trackRadius}px`, `--qm-track:${s.trackColor}`,
    `--qm-reflection:${Math.min(1,s.shimmerStrength/48)}`, `--qm-contrast:${.7+s.shimmerStrength/160}`, ...Object.entries(lineStyles(s)).map(([key,value])=>key+':'+value), `--qm-cycle:${s.shimmerDuration}ms`, `--qm-base:${1-s.shimmerStrength/100}`,
  ].join(';');
  return `<section class="qm-stage" aria-label="${escape(s.siteName)}" aria-busy="true" style="${style}"><div class="qm-site" inert><header><span class="qm-sign">${logoMarkup(s)}</span><span>${escape(s.siteName)}</span></header><button class="qm-replay" type="button">Replay entrance</button></div>${overlay(s)}</section>`;
}

export function readinessTarget(state: DocumentReadyState, loaded: boolean, fonts: boolean, images: number, completed: number) {
  if (state === 'complete' && loaded && fonts) return 100;
  const documentFraction = state === 'loading' ? .2 : state === 'interactive' ? .6 : 1;
  const imageFraction = images ? completed/images : 1;
  // Resource timing reports completed entries only. Each entry increases both counts equally.
  return Math.min(99,45*documentFraction + 20*(1 + imageFraction) + 15*Number(fonts));
}

export function mount(host: HTMLElement, input: unknown = defaults) {
  const doc = host.ownerDocument, win = doc.defaultView!;
  let settings = resolveSettings(input);
  let disposed = false, paused = false, onScreen = true;
  let liveGem: ReturnType<typeof mountGem> | undefined;
  let frame = 0, fallback = 0;
  let run: AbortController | undefined;
  let tick: ((now: number) => void) | undefined;
  let last: number | undefined;
  let restoreFocus = false;
  const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const lifetime = new win.AbortController();

  function stop() {
    if (frame) win.cancelAnimationFrame(frame);
    if (fallback) win.clearTimeout(fallback);
    run?.abort();
    liveGem=undefined;
    run = undefined;
    tick = undefined;
    frame = fallback = 0;
  }
  function schedule() {
    if (tick && !frame && !paused && onScreen && !doc.hidden) frame = win.requestAnimationFrame(tick);
  }
  function visibility() {
    liveGem?.pause(paused || !onScreen || doc.hidden || !!reduced?.matches);
    host.querySelector<HTMLElement>('.qm-stage')?.toggleAttribute('data-paused', paused || !onScreen || doc.hidden);
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    last = undefined;
    schedule();
  }
  function start() {
    if (disposed) return;
    stop();
    host.innerHTML = render(settings);
    const root = host.querySelector<HTMLElement>('.qm-stage')!;
    root.toggleAttribute('data-paused', paused || !onScreen || doc.hidden);
    const layer = root.querySelector<HTMLElement>('.qm-overlay')!;
    const underlay = root.querySelector<HTMLElement>('.qm-site')!;
    const fill = layer.querySelector<HTMLElement>('.qm-fill')!;
    const signals = new win.AbortController();
    run = signals;
    const options = {signal: signals.signal};
    const artwork = layer.querySelector<HTMLImageElement>('.qm-gem img');
    if (artwork?.parentElement) {
      const box=artwork.parentElement;
      const ready=()=>box.setAttribute('data-art-ready','');
      if (artwork.complete && artwork.naturalWidth) ready();
      else artwork.addEventListener('load',ready,options);
      if (settings.gemLighting==='custom') {
        const fallbackArt=()=>{if (artwork.dataset.src && !artwork.hasAttribute('src')) artwork.src=artwork.dataset.src;};
        liveGem=mountGem(box,settings,signals.signal,fallbackArt);
        liveGem.pause(paused || !onScreen || doc.hidden || !!reduced?.matches);
      }
    }
    if (settings.previewState === 'hold') return;
    let progress = 0, target = 0, activeTime = 0;
    let loaded = doc.readyState === 'complete', fonts = !doc.fonts;
    const images = Array.from(doc.images);
    const waiting = new Set(images.filter(image => !image.complete));
    last = win.performance.now();
    fill.style.width = '0%';

    function recompute() {
      if (signals.signal.aborted) return;
      target = Math.max(target,readinessTarget(doc.readyState,loaded,fonts,images.length,images.length-waiting.size));
      schedule();
    }
    function finish() {
      if (signals.signal.aborted) return;
      stop();
      layer.remove();
      underlay.inert = false;
      root.setAttribute('aria-busy','false');
      if (restoreFocus) underlay.querySelector<HTMLButtonElement>('.qm-replay')?.focus({preventScroll:true});
      restoreFocus = false;
      host.dispatchEvent(new CustomEvent('quiet-meter:ready', {bubbles:true}));
    }
    function fade() {
      tick = undefined;
      layer.style.pointerEvents = 'none';
      underlay.inert = false;
      root.setAttribute('aria-busy','false');
      if (reduced?.matches || settings.fadeDuration === 0) { finish(); return; }
      layer.addEventListener('transitionend', event => {
        if (event.target === layer && event.propertyName === 'opacity') finish();
      },options);
      layer.classList.add('qm-exiting');
      fallback = win.setTimeout(finish,settings.fadeDuration);
    }

    for (const image of waiting) {
      const done = () => { waiting.delete(image); recompute(); };
      image.addEventListener('load',done,options);
      image.addEventListener('error',done,options);
    }
    doc.addEventListener('readystatechange',recompute,options);
    win.addEventListener('load',() => { loaded = true; recompute(); },options);
    const fontReady = () => { fonts = true; recompute(); };
    doc.fonts?.ready.then(fontReady,fontReady);
    tick = now => {
      frame = 0;
      const delta = last === undefined ? 0 : Math.max(0, now-last);
      last = now;
      activeTime += delta;
      const smoothing = target === 100 ? Math.min(400,Math.max(50,settings.minimumDuration/7)) : 400;
      progress = reduced?.matches ? target : progress + (target-progress)*(1-Math.exp(-delta/smoothing));
      // Pace the visible fill independently of readiness, including pages already in cache.
      const paced = settings.minimumDuration > 0 && !reduced?.matches ? 100*activeTime/settings.minimumDuration : 100;
      fill.style.width = Math.min(progress,paced)+'%';
      if (target === 100 && progress >= 99.9 && (reduced?.matches || activeTime >= settings.minimumDuration)) fade();
      else if (!reduced?.matches || target === 100) schedule();
    };
    recompute();
  }
  const replay = () => { restoreFocus = host.contains(doc.activeElement); start(); };
  host.addEventListener('click',event => {
    if ((event.target as Element)?.closest('.qm-replay')) replay();
  },{signal:lifetime.signal});
  doc.addEventListener('visibilitychange',visibility,{signal:lifetime.signal});
  reduced?.addEventListener('change',visibility,{signal:lifetime.signal});
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    onScreen = !!entries[0]?.isIntersecting;
    visibility();
  });
  start();
  observer?.observe(host);

  return {
    update(value: unknown) {
      if (disposed) return;
      const next = resolveSettings(value);
      const changed=(Object.keys(next) as (keyof Settings)[]).filter(key=>next[key]!==settings[key]);
      if (!changed.length) return;
      const stage=host.querySelector<HTMLElement>('.qm-stage[aria-busy="true"]');
      if (stage && changed.every(key=>lineKeys.some(k=>k===key)||(liveGem&&lightingKeys.some(k=>k===key)))) {
        settings=next;
        for (const [key,value] of Object.entries(lineStyles(next))) stage.style.setProperty(key,value);
        if (changed.some(key=>lightingKeys.some(k=>k===key))) liveGem?.update(next);
        return;
      }
      settings = next; start();
    },
    pause() { paused = true; visibility(); },
    resume() { paused = false; visibility(); },
    replay,
    destroy() { disposed = true; stop(); lifetime.abort(); observer?.disconnect(); host.replaceChildren(); }
  };
}
export type Controller = ReturnType<typeof mount>;
