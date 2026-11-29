import { readItem, resolveSettings } from './settings';
import { entranceProgress, mod, offset, paintWheel } from './wheel';
export { defaults, resolveSettings } from './settings';
export type { Settings } from './settings';
export interface Controller { update(input: unknown): void; pause(): void; resume(): void; destroy(): void }
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const strokes = '<span aria-hidden="true"><i></i><i></i><i></i></span>';
const arrow = '<svg class="mm-cue" viewBox="0 0 68 42" aria-hidden="true" focusable="false"><path d="M63 34C52 39 37 33 34 23C31 13 43 13 43 21C42 32 20 30 6 8M7 19L5 7L18 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const renderRuler = (short: number, long: number) => Array.from({length: 53}, (_, n) => {
  const k = n - 24;
  return '<i style="--mm-angle:' + (180-k*4) + 'deg;--mm-length:' + (k % 4 ? short : long) + 'px;opacity:' + (k % 4 ? .7 : 1) + '"></i>';
}).join('');
export function render(input: unknown = {}, _id?: string) {
  const s = resolveSettings(input);
  const rgb = parseInt(s.surface.slice(1), 16);
  const surfaceBrightness = .2126 * (rgb >> 16) + .7152 * ((rgb >> 8) & 255) + .0722 * (rgb & 255);
  const finish = !s.showCircle ? 'none' : s.buttonFinish === 'outline' ? 'outline' : surfaceBrightness < 128 ? 'raised-dark' : 'raised-light';
  const labelFonts = {instrument:'inherit', system:'system-ui,sans-serif', serif:'Georgia,serif', mono:'ui-monospace,monospace'};
  const controlStyles = [
    '--mm-label-font:' + labelFonts[s.labelFont],
    '--mm-backdrop-opacity:' + s.backdropOpacity / 100,
    '--mm-arrow-opacity:' + s.arrowOpacity / 100,
    '--mm-side-width:' + s.sideWidth + '%',
    '--mm-label-size:' + s.labelSize + 'px',
    '--mm-compact-label-size:' + s.compactLabelSize + 'px',
    '--mm-label-weight:' + s.labelWeight,
    '--mm-number-size:' + s.numberSize + 'px',
    '--mm-image-size:' + s.imageSize + 'px',
    '--mm-compact-image-size:' + s.compactImageSize + 'px',
    '--mm-image-rounding:' + s.imageRounding + '%',
    '--mm-image-border:' + s.imageBorder + 'px',
    '--mm-ruler-opacity:' + s.rulerOpacity + '%',
    '--mm-marker-width:' + s.markerWidth + 'px',
    '--mm-marker-length:' + s.markerLength + 'px',
    '--mm-bottom-marker-length:' + s.bottomMarkerLength + 'px',
    '--mm-reveal-time:' + s.revealTime + 'ms',
    '--mm-icon-stroke:' + s.iconStroke + 'px',
    '--mm-arrow-size:' + s.arrowSize + 'px',
    '--mm-label-case:' + s.labelCase,
    '--mm-number-display:' + (s.showNumbers ? 'block' : 'none'),
    '--mm-ruler-display:' + (s.showRuler ? 'block' : 'none'),
    '--mm-marker-display:' + (s.showMarker ? 'block' : 'none'),
    '--mm-image-border-color:' + s.imageBorderColor,
    '--mm-hamburger-size:' + s.hamburgerSize + 'px',
    '--mm-close-size:' + s.closeSize + 'px',
    '--mm-circle-size:' + s.circleSize + 'px',
    '--mm-outline-width:' + (s.showCircle ? s.outlineWidth : 0) + 'px',
    '--mm-outline-opacity:' + s.outlineOpacity + '%',
    '--mm-open-outline-opacity:' + (s.outlineOpacity * 32 / 45) + '%',
  ].join(';');
  const openName = s.controlStyle === 'badge' && s.openLabel.trim() && s.openLabel !== 'Menu' ? esc(s.openLabel) : 'Open menu';
  const closeName = s.controlStyle === 'badge' && s.closeLabel.trim() && s.closeLabel !== 'Close' ? esc(s.closeLabel) : 'Close menu';
  const rows = s.items.map(readItem).map((item, i) => {
    const tag = item.href ? 'a' : 'button';
    const attrs = item.href ? 'href="' + esc(item.href) + '"' : 'type="button"';
    return '<div class="mm-row"><' + tag + ' ' + attrs + ' data-item="' + i + '" tabindex="-1"><small>' + String(i+1).padStart(2,'0') + '</small><b>' + esc(item.label) + '</b><span class="mm-photo" style="--mm-photo-zoom:' + item.zoom / 100 + ';--mm-photo-x:' + item.frameX + '%;--mm-photo-y:' + item.frameY + '%"><img src="' + esc(item.image) + '" alt="" draggable="false"></span></' + tag + '></div>';
  }).join('');
  return '<section class="mm-stage" data-state="closed" data-finish="' + finish + '" data-control="' + s.controlStyle + '" data-badge="' + (s.badgePlacement === 'auto' ? s.placement : s.badgePlacement) + '" data-placement="' + s.placement + '" style="' + controlStyles + ';--mm-surface:' + s.surface + ';--mm-ink:' + s.ink + ';--mm-accent:' + s.accent + '"><div class="mm-intro"><header>' + (s.wordmark ? '<span>' + esc(s.wordmark) + '</span>' : '') + '<button type="button" class="mm-toggle" aria-label="' + openName + '" aria-haspopup="dialog" aria-expanded="false">' + strokes + esc(s.openLabel) + (s.showArrow ? arrow : '') + '</button></header>' + (s.notes.length || s.intro ? '<div class="mm-copy"><div class="mm-notes">' + s.notes.map(n => '<p>/  ' + esc(n) + '</p>').join('') + '</div><p class="mm-mission">' + esc(s.intro) + '</p></div>' : '') + '</div><div class="mm-layer" role="dialog" aria-label="Navigation" aria-modal="true" aria-hidden="true" inert><span class="mm-status" aria-live="polite" aria-atomic="true"></span><div class="mm-shade"></div><div class="mm-panel"><div class="mm-wheel"><div class="mm-ruler" aria-hidden="true">' + renderRuler(s.tickShort,s.tickLong) + '</div><div class="mm-marker" aria-hidden="true"></div>' + rows + '</div></div><button type="button" class="mm-close" aria-label="' + closeName + '">' + strokes + esc(s.closeLabel) + '</button></div>' + (s.controlStyle === 'hamburger' ? '<span class="mm-glyph" aria-hidden="true"><i></i><i></i><i></i></span>' : '') + '</section>';
}

export function mount(host: HTMLElement, input: unknown = {}, id?: string): Controller {
  const doc = host.ownerDocument, view = doc.defaultView!;
  let settings = resolveSettings(input);
  let disposed = false, paused = false, visible = true;
  let cleanup: (() => void) | undefined, settle: (() => void) | undefined;
  function install(keep?: { index: number; refocus: boolean }) {
    cleanup?.();
    host.innerHTML = render(settings, id);
    const stage = host.querySelector<HTMLElement>('.mm-stage')!;
    const intro = stage.querySelector<HTMLElement>('.mm-intro')!;
    const layer = stage.querySelector<HTMLElement>('.mm-layer')!;
    const panel = stage.querySelector<HTMLElement>('.mm-panel')!;
    const trigger = stage.querySelector<HTMLButtonElement>('.mm-toggle')!;
    const close = stage.querySelector<HTMLButtonElement>('.mm-close')!;
    const rows = Array.from(stage.querySelectorAll<HTMLElement>('.mm-row'));
    const status = stage.querySelector<HTMLElement>('.mm-status')!;
    const count = rows.length, items = settings.items.map(readItem);
    const media = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    let opened = false, position = 0, target = 0, stride = 1, animation = 0, idle = 0, exitTimer = 0;
    let pointer: {id: number; start: number; last: number; time: number; velocity: number; moved: boolean} | undefined;
    let ignoreClick = false;
    const listeners = new view.AbortController(), signal = listeners.signal;
    const reduced = () => !settings.animate || !!media?.matches || paused || !visible;
    let placement: 'left' | 'right' | 'bottom' = 'left';
    const paint = () => {
      stride = paintWheel(panel, rows, position, placement, settings);
      if (opened && position === target) {
        const index = mod(Math.round(position), count);
        const message = items[index].label + ', ' + (index + 1) + ' of ' + count;
        if (status.textContent !== message) status.textContent = message;
      }
    };
    function cancelMotion() {
      if (animation) view.cancelAnimationFrame(animation);
      animation = 0;
      view.clearTimeout(idle);
    }
    settle = () => {
      stage.dataset.static = String(reduced());
      if (!reduced()) return;
      cancelMotion();
      position = Math.round(target);
      paint();
    };
    function move(to: number, opening = false) {
      cancelMotion();
      target = to;
      if (reduced()) { position = to; paint(); return; }
      const start = view.performance.now(), from = position;
      function frame(now: number) {
        const elapsed = Math.max(0, now - start - (opening ? settings.entranceDelay : 0));
        const t = elapsed / settings.settleTime * .8;
        // The damped step response uses a unit mass, stiffness 170 and damping 24.
        const spring = 1 - Math.exp(-12*t) * (Math.cos(Math.sqrt(26)*t) + 12/Math.sqrt(26)*Math.sin(Math.sqrt(26)*t));
        const done = elapsed >= (opening ? settings.entranceTime : settings.settleTime);
        const progress = opening ? entranceProgress(elapsed / settings.entranceTime) : spring;
        position = done ? to : from + (to-from)*progress;
        paint();
        animation = done ? 0 : view.requestAnimationFrame(frame);
      }
      animation = view.requestAnimationFrame(frame);
    }
    const current = () => mod(Math.round(position), count);
    function open(autofocus = true) {
      view.clearTimeout(exitTimer);
      opened = true;
      stage.dataset.state = 'open';
      intro.inert = true; layer.inert = false;
      layer.setAttribute('aria-hidden','false'); trigger.setAttribute('aria-expanded','true');
      const first = Math.min(count, Math.round(settings.openingItem)) - 1;
      position = reduced() ? first : first - Math.floor(count / 2); target = first;
      paint();
      if (autofocus) close.focus({preventScroll:true});
      move(first, true);
    }
    function shut() {
      cancelMotion();
      pointer = undefined;
      opened = false;
      stage.dataset.state = 'closing';
      trigger.setAttribute('aria-expanded','false');
      function finish() {
        stage.dataset.state = 'closed';
        layer.inert = true;
        intro.inert = false;
        trigger.focus({preventScroll:true});
        layer.setAttribute('aria-hidden','true');
      }
      if (reduced()) finish();
      else exitTimer = view.setTimeout(finish, settings.revealTime);
    }
    trigger.addEventListener('click', () => open(), {signal});
    layer.addEventListener('click', e => {
      if (!opened) return;
      if (ignoreClick) { ignoreClick = false; e.preventDefault(); return; }
      const element = e.target as HTMLElement;
      if (element.closest('.mm-close,.mm-shade')) { shut(); return; }
      const item = element.closest<HTMLElement>('[data-item]');
      if (!item) return;
      const index = Number(item.dataset.item);
      if (index !== current()) { e.preventDefault(); move(position + offset(index, position, count)); return; }
      host.dispatchEvent(new view.CustomEvent('meridian-select',{bubbles:true,detail:{index,label:items[index].label,href:items[index].href}}));
      shut();
    }, {signal});
    layer.addEventListener('keydown', e => {
      if (!opened) return;
      const direction = ['ArrowDown','ArrowRight'].includes(e.key) ? 1 : ['ArrowUp','ArrowLeft'].includes(e.key) ? -1 : 0;
      if (direction) { e.preventDefault(); move(Math.round(target) + direction); close.focus({preventScroll:true}); }
      else if (e.key === 'Escape') { e.preventDefault(); shut(); }
      else if (e.key === 'Tab') {
        e.preventDefault();
        const activeItem = rows[current()].firstElementChild as HTMLElement;
        (doc.activeElement === close ? activeItem : close).focus({preventScroll:true});
      }
    }, {signal});
    layer.addEventListener('wheel', e => {
      if (opened && !panel.contains(e.target as Node)) e.preventDefault();
    }, {passive:false,signal});
    panel.addEventListener('wheel', e => {
      if (!opened) return;
      e.preventDefault(); cancelMotion();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      position += delta * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? panel.offsetHeight : 1) / (stride * .8) * settings.scrollGain / 100;
      target = Math.round(position); paint();
      idle = view.setTimeout(() => move(target), 120);
    }, {passive:false,signal});
    const dragCoordinate = (e: PointerEvent) => placement === 'bottom' ? e.clientX : e.clientY;
    panel.addEventListener('pointerdown', e => {
      if (!opened || e.button !== 0) return;
      ignoreClick = false;
      pointer = {id:e.pointerId,start:dragCoordinate(e),last:dragCoordinate(e),time:e.timeStamp,velocity:0,moved:false};
    }, {signal});
    panel.addEventListener('pointermove', e => {
      if (!pointer || pointer.id !== e.pointerId) return;
      if (!pointer.moved && Math.abs(dragCoordinate(e)-pointer.start) < 6) return;
      if (!pointer.moved) panel.setPointerCapture?.(e.pointerId);
      pointer.moved = true; cancelMotion();
      const step = (pointer.last-dragCoordinate(e))/stride * settings.dragGain / 100;
      pointer.velocity = .8*pointer.velocity + .2*step*1000/Math.max(1,e.timeStamp-pointer.time);
      pointer.last=dragCoordinate(e); pointer.time=e.timeStamp;
      position += step; target = Math.round(position); paint();
    }, {signal});
    function endDrag(e: PointerEvent) {
      if (!pointer || pointer.id !== e.pointerId) return;
      if (pointer.moved) {
        ignoreClick = true;
        move(Math.round(position + .18*settings.momentum/100*Math.max(-12, Math.min(12, pointer.velocity))));
      }
      pointer = undefined;
    }
    panel.addEventListener('pointerup', endDrag, {signal});
    panel.addEventListener('pointercancel', endDrag, {signal});
    function layout() {
      placement = settings.placement === 'responsive'
        ? (stage.clientWidth < settings.breakpoint ? 'bottom' : 'left')
        : settings.placement;
      stage.dataset.placement = placement;
      stage.dataset.badge = settings.badgePlacement === 'auto' ? placement : settings.badgePlacement;
      paint();
    }
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : undefined;
    resize?.observe(stage);
    resize?.observe(panel);
    const onMotion = () => settle?.();
    media?.addEventListener('change', onMotion);
    stage.dataset.static = String(reduced()); layout();
    if (keep) {
      open(keep.refocus);
      cancelMotion();
      position = target = Math.min(keep.index, count - 1);
      paint();
    } else if (settings.startOpen) open(false);
    cleanup = () => {
      listeners.abort(); resize?.disconnect(); media?.removeEventListener('change',onMotion);
      view.clearTimeout(exitTimer); cancelMotion();
    };
  }
  install();
  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; settle?.(); }) : null;
  observer?.observe(host);
  return {
    update(next) {
      if (disposed) return;
      const resolved = resolveSettings(next);
      if (JSON.stringify(resolved) === JSON.stringify(settings)) return;
      const active = host.querySelector<HTMLElement>('.mm-stage[data-state=open] [aria-current=true]');
      const keep = active && resolved.startOpen === settings.startOpen
        ? { index: resolved.openingItem === settings.openingItem ? Number(active.dataset.item) : resolved.openingItem - 1, refocus: host.contains(doc.activeElement) } : undefined;
      settings = resolved;
      install(keep);
    },
    pause() { paused=true; settle?.(); }, resume() { paused=false; settle?.(); },
    destroy() { if (disposed) return; disposed = true; observer?.disconnect(); cleanup?.(); host.replaceChildren(); }
  };
}
