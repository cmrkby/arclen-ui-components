import manifest from '../../component.json';
import passage from '../../assets/passage.webp';
import stair from '../../assets/stair.webp';
import grove from '../../assets/grove.webp';
import atrium from '../../assets/atrium.webp';
import glass from '../../assets/glass.webp';
import ridge from '../../assets/ridge.webp';
import inlet from '../../assets/inlet.webp';
import pass from '../../assets/pass.webp';
import shore from '../../assets/shore.webp';
import terraces from '../../assets/terraces.webp';

type Crop = 'artwork' | 'upper' | 'center' | 'lower';
export type Settings = {
  slides: string[];
  photoSide: 'left' | 'right';
  photoScale: number;
  titleScale: number;
  crop: Crop;
  radius: number;
  ghosts: boolean;
  previousPeek: number;
  nextPeek: number;
  neighborScale: number;
  neighborOpacity: number;
  mobileNeighborOpacity: number;
  neighborOffset: number;
  neighborTilt: number;
  neighborBlur: number;
  navSize: number;
  showCounter: boolean;
  titleMotion: 'roll' | 'fade';
  duration: number;
};
type Slide = {title: string; artwork: string; image: string; alt: string; background: string; ink: string; crop?: Crop; mobileOverride?: string} & Partial<Record<FrameKey,number>>;
const frameKeys=["zoom","frameX","frameY","mobileZoom","mobileX","mobileY"] as const;
type FrameKey=typeof frameKeys[number];
export const defaults = Object.fromEntries(manifest.settings.map(s => [s.key, s.default])) as Settings;
const artworks: Record<string, string | {src: string}> = {passage, stair, grove, atrium, glass, ridge, inlet, pass, shore, terraces};
const fallbackSlides = defaults.slides.map(row => JSON.parse(row) as Slide);
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const wrap = (n: number, size: number) => ((n % size) + size) % size;

function validCrop(value: unknown): value is Crop {
  return value === 'artwork' || value === 'upper' || value === 'center' || value === 'lower';
}

function row(value: string, index: number): Slide {
  const base = fallbackSlides[index % fallbackSlides.length];
  let input: Partial<Slide>;
  try { input = JSON.parse(value); }
  catch { input = {title: value}; }
  if (!input || typeof input !== 'object') input = {};
  const text = (v: unknown, fallback: string, max: number) => typeof v === 'string' && v.trim() ? v.trim().slice(0,max) : fallback;
  const color = (v: unknown, fallback: string) => typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v) ? v : fallback;
  const image = typeof input.image === 'string' && /^(?:https?:\/\/|\.\.?\/|\/(?!\/))[^\s"'<>\\]+$/i.test(input.image) ? input.image : '';
  const frame:Partial<Record<FrameKey,number>>={};
  for(const key of frameKeys){
    const raw=input[key];
    if(typeof raw!=='number' && !(typeof raw==='string' && /^\d{1,3}$/.test(raw)))continue;
    const n=Number(raw),zoom=key==='zoom'||key==='mobileZoom';
    if(Number.isFinite(n))frame[key]=Math.min(zoom?250:100,Math.max(zoom?100:0,n));
  }
  return {title:text(input.title,base.title,48),artwork:input.artwork && Object.hasOwn(artworks,input.artwork) ? input.artwork : base.artwork,
    image, alt:text(input.alt,base.alt,200), background:color(input.background,base.background),ink:color(input.ink,base.ink),
    ...frame, ...(input.mobileOverride==='true'?{mobileOverride:'true'}:{}),
    ...(validCrop(input.crop) ? {crop:input.crop} : {})};
}
export function resolveSettings(value: unknown = {}): Settings {
  const settings = value && typeof value === 'object' ? value as Partial<Settings> : {};
  const number = (key: 'photoScale'|'titleScale'|'radius'|'previousPeek'|'nextPeek'|'neighborScale'|'neighborOpacity'|'mobileNeighborOpacity'|'neighborOffset'|'neighborTilt'|'neighborBlur'|'navSize'|'duration') => {
    const n = settings[key];
    const spec = manifest.settings.find(setting => setting.key === key)!;
    return typeof n === 'number' && Number.isFinite(n) ? Math.min(spec.max!, Math.max(spec.min!, n)) : defaults[key];
  };
  const entries = Array.isArray(settings.slides) ? settings.slides.filter(s => typeof s === 'string' && s.trim()).slice(0,16) : [];
  return {slides: entries.length ? entries.map((s,i) => JSON.stringify(row(s.slice(0,4096),i))) : [...defaults.slides],
    photoSide:settings.photoSide === 'left' ? 'left' : defaults.photoSide,
    photoScale:number('photoScale'), titleScale:number('titleScale'),
    crop:validCrop(settings.crop) ? settings.crop : defaults.crop,
    radius:number('radius'), ghosts:typeof settings.ghosts === 'boolean' ? settings.ghosts : defaults.ghosts,
    previousPeek:number('previousPeek'), nextPeek:number('nextPeek'), neighborScale:number('neighborScale'), neighborOpacity:number('neighborOpacity'), mobileNeighborOpacity:number('mobileNeighborOpacity'), neighborOffset:number('neighborOffset'),
    neighborTilt:number('neighborTilt'), neighborBlur:number('neighborBlur'), navSize:number('navSize'),
    showCounter:typeof settings.showCounter === 'boolean' ? settings.showCounter : defaults.showCounter,
    titleMotion:settings.titleMotion === 'fade' ? 'fade' : defaults.titleMotion, duration:number('duration')};
}
function offset(index: number, current: number, count: number) {
  const n = wrap(index - current, count);
  return n > count / 2 ? n - count : n;
}
function position(k: number, settings: Settings) {
  const reveal=k<0?settings.previousPeek:settings.nextPeek;
  const visible=Math.abs(k)===1 && reveal>0;
  return `--y:${(155-.9*reveal)*k-50}%;--x:${k ? settings.neighborOffset : 0}px;--scale:${k ? settings.neighborScale/100 : 1};--tilt:${settings.neighborTilt*Math.sign(k)}deg;--blur:${k ? settings.neighborBlur : 0}px;--opacity:${k === 0 ? 1 : visible ? settings.neighborOpacity/100 : 0};--mobile-opacity:${k===0?1:visible?settings.mobileNeighborOpacity/100:0}`;
}
function letters(title: string) {
  return Array.from(title,(letter,i) => `<span aria-hidden="true" style="--i:${i}">${escape(letter === ' ' ? '\u00a0' : letter)}</span>`).join('');
}
function heading(title: string) {
  return `<h2 class="lift-title" style="--letters:${Math.max(5, Array.from(title).length)}" aria-label="${escape(title)}">${letters(title)}</h2>`;
}
function arrow(previous: boolean, disabled: boolean) {
  return `<button type="button" class="lift-arrow" data-direction="${previous ? -1 : 1}" aria-label="${previous ? 'Previous' : 'Next'} slide" ${disabled ? 'disabled' : ''}><span class="lift-glyph" aria-hidden="true"></span></button>`;
}
function scene(settings: Settings, current: number) {
  const slides = settings.slides.map(row);
  const active = slides[current];
  const photos = slides.map((slide,i) => {
    const art = artworks[slide.artwork];
    const src = slide.image || (typeof art === 'string' ? art : art.src);
    const mobile=slide.mobileOverride==='true';
    const frameStyle=[['zoom',slide.zoom===undefined?undefined:slide.zoom/100],['fx',slide.frameX],['fy',slide.frameY],['mobile-zoom',mobile&&slide.mobileZoom!==undefined?slide.mobileZoom/100:undefined],['mobile-fx',mobile?slide.mobileX:undefined],['mobile-fy',mobile?slide.mobileY:undefined]].filter(([,v])=>v!==undefined).map(([key,v])=>`--${key}:${v}${String(key).endsWith('zoom')?'':'%'}`).join(';');
    return `<div class="lift-photo" data-artwork="${slide.image ? 'custom' : slide.artwork}" data-crop="${slide.crop ?? settings.crop}" data-photo="${i}" aria-hidden="${i !== current}" style="${position(offset(i,current,slides.length), settings)}"><img style="${frameStyle}" src="${escape(src)}" alt="${escape(slide.alt)}" draggable="false" decoding="async"></div>`;
  }).join('');
  return `<section class="lift-gallery" aria-label="Photo gallery" aria-roledescription="carousel" tabindex="0" data-ghosts="${settings.ghosts}" data-side="${settings.photoSide}" data-title-motion="${settings.titleMotion}" data-counter="${settings.showCounter}" style="--photo-scale:${settings.photoScale/100};--title-scale:${settings.titleScale/100};--nav-scale:${settings.navSize/100};--paper:${active.background};--ink:${active.ink};--radius:${settings.radius}px;--duration:${settings.duration}ms">
    ${photos}<div class="lift-copy"><div class="lift-headings">${heading(active.title)}</div>
    <div class="lift-controls">${arrow(false,slides.length===1)}${arrow(true,slides.length===1)}
    <div class="lift-pagination" aria-hidden="true"><span class="lift-digit"><span>${current+1}</span></span><span>/</span><span>${slides.length}</span></div></div></div>
    <span class="lift-status" role="status" aria-live="polite" aria-atomic="true">Slide ${current+1} of ${slides.length}, ${escape(active.title)}</span></section>`;
}
export function render(input: unknown = defaults) { return scene(resolveSettings(input),0); }

export function mount(host: HTMLElement, input: unknown = defaults) {
  let settings = resolveSettings(input), current = 0, paused = false, visible = true, destroyed = false;
  let drag: {id:number; y:number; time:number; photo:HTMLElement} | null = null;
  let clearOld: ReturnType<typeof setTimeout> | undefined;
  const reduced = host.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const stage = () => host.querySelector<HTMLElement>('.lift-gallery')!;
  const stopDrag = () => {
    if (!drag) return;
    drag.photo.style.removeProperty('--drag');
    drag.photo.removeAttribute('data-drag');
    if (drag.photo.hasPointerCapture?.(drag.id)) drag.photo.releasePointerCapture(drag.id);
    drag = null;
  };
  function repaint() {
    stopDrag();
    clearTimeout(clearOld);
    host.innerHTML = scene(settings,current);
    stage().toggleAttribute('data-still',paused || !visible || !!reduced?.matches);
  }
  function removeOld() {
    host.querySelectorAll('[data-leaving]').forEach(el => el.remove());
  }
  function syncMotion() {
    if (destroyed) return;
    const still = paused || !visible || !!reduced?.matches;
    stage().toggleAttribute('data-still',still);
    if (still) {
      clearTimeout(clearOld);
      removeOld();
      host.querySelectorAll('[data-entering]').forEach(el => el.removeAttribute('data-entering'));
      stopDrag();
    }
  }
  function move(step: number) {
    if (paused || !visible || settings.slides.length <= 1) return;
    clearTimeout(clearOld);
    stopDrag();
    removeOld();
    const previous = current;
    current = wrap(current+step, settings.slides.length);
    const active = row(settings.slides[current],current);
    const root = stage();
    root.style.setProperty('--paper',active.background);
    root.style.setProperty('--ink',active.ink);
    root.style.setProperty('--sign',String(step));
    const headings = root.querySelector('.lift-headings')!;
    const digit = root.querySelector('.lift-digit')!;
    const animate = !reduced?.matches && settings.duration > 0;
    for (const node of [headings,digit]) {
      if (animate) {
        const old = node.lastElementChild!;
        old.removeAttribute('data-entering');
        old.setAttribute('data-leaving','');
        old.setAttribute('aria-hidden','true');
      } else node.replaceChildren();
    }
    headings.insertAdjacentHTML('beforeend',heading(active.title));
    digit.insertAdjacentHTML('beforeend',`<span>${current+1}</span>`);
    if (animate) {
      headings.lastElementChild!.setAttribute('data-entering','');
      digit.lastElementChild!.setAttribute('data-entering','');
      clearOld = setTimeout(removeOld,settings.duration*(.65+.035*active.title.length));
    }
    root.querySelectorAll<HTMLElement>('.lift-photo').forEach((photo,i) => {
      const next = offset(i,current,settings.slides.length);
      photo.style.cssText = position(next,settings);
      // Reposition an offstage card on the opposite side without crossing the focused image.
      if (Math.abs(offset(i,previous,settings.slides.length) - next) > 1) photo.style.transitionDuration = '0ms';
      photo.setAttribute('aria-hidden',String(i !== current));
    });
    root.querySelector('.lift-status')!.textContent = `Slide ${current+1} of ${settings.slides.length}, ${active.title}`;
  }
  const click = (e: MouseEvent) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button[data-direction]');
    if (button && host.contains(button)) move(Number(button.dataset.direction));
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
  };
  const down = (e: PointerEvent) => {
    const photo = (e.target as Element).closest<HTMLElement>('.lift-photo[aria-hidden="false"]');
    if (drag || paused || !visible || !photo || e.button !== 0 || settings.slides.length === 1) return;
    drag = {id:e.pointerId,y:e.clientY,time:e.timeStamp,photo};
    photo.setPointerCapture?.(e.pointerId);
    if (!reduced?.matches) photo.setAttribute('data-drag','');
  };
  const track = (e: PointerEvent) => {
    if (drag?.id === e.pointerId && !reduced?.matches) drag.photo.style.setProperty('--drag',`${(e.clientY-drag.y)*.35}px`);
  };
  const up = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dy = e.clientY-drag.y, speed = Math.abs(dy)/Math.max(1,e.timeStamp-drag.time);
    stopDrag();
    if (Math.abs(dy)>=45 || (Math.abs(dy)>8 && speed>.5)) move(dy<0 ? 1 : -1);
  };
  const cancel = (e: PointerEvent) => { if (e.pointerId === drag?.id) stopDrag(); };
  const events = new AbortController();
  const options = {signal:events.signal};
  host.addEventListener('click',click,options);
  host.addEventListener('keydown',key,options);
  host.addEventListener('pointerdown',down,options);
  host.addEventListener('pointermove',track,options);
  host.addEventListener('pointerup',up,options);
  host.addEventListener('pointercancel',cancel,options);
  host.addEventListener('lostpointercapture',cancel,options);
  reduced?.addEventListener('change',syncMotion);
  repaint();
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    visible = !!entries[0]?.isIntersecting;
    syncMotion();
  });
  observer?.observe(host);
  return {
    update(value: unknown) {
      if (destroyed) return;
      const next = resolveSettings(value);
      if (JSON.stringify(next) === JSON.stringify(settings)) return;
      current = Math.min(current,next.slides.length-1);
      settings = next;
      repaint();
    },
    pause() { paused = true; syncMotion(); }, resume() { paused = false; syncMotion(); },
    destroy() { destroyed = true; clearTimeout(clearOld); stopDrag(); observer?.disconnect(); reduced?.removeEventListener('change',syncMotion); events.abort(); host.replaceChildren(); }
  };
}
export type Controller = ReturnType<typeof mount>;
