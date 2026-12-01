import { resolveSettings, type Settings } from './settings';
export { defaults, resolveSettings, type Settings } from './settings';

function escaped(value: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return value.replace(/[&<>"']/g, char => entities[char]);
}

export function render(input: Partial<Settings> = {}) {
  const s = resolveSettings(input);
  const words = s.headline.trim().split(/\s+/u).filter(Boolean);
  const heading = words.map(word => '<span class="aui-wet-proof__word" aria-hidden="true">' +
    Array.from(word, char => '<span>' + escaped(char) + '</span>').join('') + '</span>').join('');
  const variables = [
    '--wp-paper:' + s.paper, '--wp-ink:' + s.ink, '--wp-scale:' + s.scale / 100,
    '--wp-line-height:' + s.lineHeight / 100, '--wp-word-gap:' + s.wordGap + 'em',
    '--wp-caption-size:' + s.captionSize + 'px', '--wp-caption-opacity:' + s.captionOpacity / 100,
    '--wp-tracking:' + s.tracking + 'em', '--wp-inset:' + s.inset + 'px', '--wp-caption-scale:' + s.captionGap / 62
  ].join(';');
  return '<section class="aui-wet-proof" data-face="' + s.face + '" data-align="' + s.alignment + '" style="' + variables + '">' +
    '<div class="aui-wet-proof__sheet"><h2 class="aui-wet-proof__heading" aria-label="' + escaped(s.headline) + '">' +
    heading + '</h2>' + (s.showCaption ? '<p class="aui-wet-proof__caption">' + escaped(s.caption) + '</p>' : '') + '</div></section>';
}

let instanceCount = 0;

function filterMarkup(id: string, index: number) {
  return `<filter id="${id}" x="-40%" y="-60%" width="180%" height="220%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" numOctaves="2" baseFrequency=".08" seed="${3 + 7 * index}" result="grain"/>
    <feDisplacementMap in="SourceGraphic" in2="grain" xChannelSelector="R" yChannelSelector="G" scale="0"/>
    <feGaussianBlur stdDeviation="0" result="spread"/>
    <feComponentTransfer in="spread" result="halo"><feFuncA type="linear" slope="0"/></feComponentTransfer>
    <feComponentTransfer in="spread" result="body"><feFuncA type="linear" slope="1"/></feComponentTransfer>
    <feMerge><feMergeNode in="halo"/><feMergeNode in="body"/></feMerge></filter>`;
}

export function mount(host: HTMLElement, input: Partial<Settings> = {}) {
  const doc = host.ownerDocument;
  const view = doc.defaultView!;
  const media = view.matchMedia?.('(prefers-reduced-motion: reduce)');
  let settings = resolveSettings(input);
  let prefix: string;
  do { prefix = 'aui-wet-proof-' + ++instanceCount; } while (doc.getElementById(prefix));
  let paused = false;
  let visible = !view.IntersectionObserver;
  let destroyed = false;
  let elapsed = 0;
  let lastTime: number | undefined;
  let frame = 0;
  let fontSize = 72;
  let root: HTMLElement;
  let heading: HTMLElement;
  let words: ReturnType<typeof prepareWord>[] = [];
  let rewetAt = new Map<number, number>();

  function prepareWord(node: HTMLElement, index: number) {
    const filter = root.querySelector('#' + prefix + '-' + index)!;
    const [halo, body] = filter.querySelectorAll('feFuncA');
    return { node, filter, halo, body, noise: filter.querySelector('feTurbulence')!,
      blur: filter.querySelector('feGaussianBlur')!, distort: filter.querySelector('feDisplacementMap')! };
  }

  function revealDuration() {
    const spacing = settings.order === 'together' ? 0 : settings.stagger;
    return settings.delay + Math.max(0, words.length - 1) * spacing + settings.dryTime;
  }

  function paint() {
    const { dryTime, stagger, strength } = settings;
    const still = media?.matches || settings.playback === 'still';
    const spacing = settings.order === 'together' ? 0 : stagger;
    const duration = revealDuration();
    const cycle = settings.playback === 'loop' ? elapsed % (duration + settings.hold) : elapsed;
    let active = !still && (settings.playback === 'loop' || cycle < duration);
    words.forEach((word, index) => {
      const position = settings.order === 'reverse' ? words.length - 1 - index : index;
      const age = cycle - settings.delay - position * spacing;
      let wet = (1 - Math.min(1, Math.max(0, age / dryTime))) ** 3;
      const touch = rewetAt.get(index);
      if (touch !== undefined) {
        const t = (elapsed - touch) / settings.rewetTime;
        if (t >= 1) rewetAt.delete(index);
        else {
          active = true;
          wet = Math.max(wet, settings.rewetStrength / 100 * (t < .18 ? 1 - (1 - t / .18) ** 3 : ((1 - t) / .82) ** 3));
        }
      }
      if (still || wet < .0001) {
        word.node.style.opacity = '1';
        word.node.style.filter = 'none';
        return;
      }
      wet *= strength;
      word.node.style.opacity = String(Math.max(0, Math.min(1, age / 192)));
      word.node.style.filter = 'url(#' + word.filter.id + ')';
      word.noise.setAttribute('baseFrequency', (settings.fibre / fontSize).toFixed(4));
      word.distort.setAttribute('scale', (wet * fontSize / 6 * settings.breakup / 100).toFixed(2));
      word.blur.setAttribute('stdDeviation', (wet * .12 * fontSize * settings.softness / 100).toFixed(2));
      word.halo.setAttribute('slope', (wet * .55).toFixed(3));
      word.body.setAttribute('slope', (1 + 16 * wet).toFixed(3));
      word.body.setAttribute('intercept', (-6 * wet).toFixed(3));
    });
    return active;
  }

  function tick(now: number) {
    frame = 0;
    if (lastTime !== undefined) elapsed += now - lastTime;
    lastTime = now;
    if (paint()) schedule();
    else lastTime = undefined;
  }

  function schedule() {
    if (!frame && !destroyed && visible && !paused && !doc.hidden && !media?.matches && settings.playback !== 'still')
      frame = view.requestAnimationFrame(tick);
  }

  function stopFrame() {
    if (frame) view.cancelAnimationFrame(frame);
    frame = 0;
    lastTime = undefined;
  }

  function sync() { stopFrame(); if (paint()) schedule(); }
  function rewet(event: Event) {
    if (!settings.respond || media?.matches || settings.playback === 'still') return;
    const node = (event.target as Element).closest('.aui-wet-proof__word');
    const index = words.findIndex(word => word.node === node);
    if (index >= 0 && words[index].node.style.filter === 'none') {
      rewetAt.set(index, elapsed);
      schedule();
    }
  }

  function replayOnKey(event: KeyboardEvent) {
    if (event.target === heading && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      replay();
    }
  }
  function replay() { elapsed = 0; rewetAt.clear(); sync(); }
  function measure() { fontSize = parseFloat(view.getComputedStyle(heading).fontSize) || 72; }
  const resize = view.ResizeObserver ? new view.ResizeObserver(measure) : null;
  const observer = view.IntersectionObserver ? new view.IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting);
    sync();
  }, { threshold: [0, .35] }) : null;

  function setup(startSettled = false) {
    resize?.disconnect();
    observer?.disconnect();
    host.innerHTML = render(settings);
    root = host.firstElementChild as HTMLElement;
    root.id = prefix;
    heading = root.querySelector('h2')!;
    const nodes = Array.from(heading.querySelectorAll<HTMLElement>('.aui-wet-proof__word'));
    root.insertAdjacentHTML('beforeend', '<svg class="aui-wet-proof__filters" aria-hidden="true"><defs>' +
      nodes.map((_, i) => filterMarkup(prefix + '-' + i, i)).join('') + '</defs></svg>');
    words = nodes.map(prepareWord);
    rewetAt = new Map();
    if (settings.playback !== 'still') {
      heading.tabIndex = 0;
      heading.title = 'Replay with Enter or Space';
    }
    root.addEventListener('pointerover', rewet);
    root.addEventListener('pointerdown', rewet);
    root.addEventListener('keydown', replayOnKey);
    measure();
    resize?.observe(heading);
    elapsed = startSettled ? revealDuration() : 0;
    observer?.observe(root);
    sync();
  }
  setup();
  doc.addEventListener('visibilitychange', sync);
  media?.addEventListener('change', sync);
  return {
    update(next: Partial<Settings>) {
      if (destroyed) return;
      const resolved = resolveSettings({ ...settings, ...next });
      if (JSON.stringify(settings) === JSON.stringify(resolved)) return;
      const timingChanged = settings.playback !== resolved.playback || settings.order !== resolved.order ||
        settings.delay !== resolved.delay || settings.dryTime !== resolved.dryTime ||
        settings.stagger !== resolved.stagger || settings.hold !== resolved.hold;
      settings = resolved;
      setup(!timingChanged);
    },
    pause() { paused = true; stopFrame(); },
    resume() { paused = false; if (!destroyed) sync(); },
    replay,
    destroy() {
      destroyed = true;
      stopFrame();
      resize?.disconnect();
      observer?.disconnect();
      doc.removeEventListener('visibilitychange', sync);
      media?.removeEventListener('change', sync);
      root.remove();
    }
  };
}
