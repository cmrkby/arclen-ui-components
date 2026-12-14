import { resolveSettings } from './settings';
import { view, steps, style, fonts, content } from './view';
import { drawIndicator, drawWave, isOrb } from './signal';
export { defaults, resolveSettings, type Settings } from './settings';
export function render(input: unknown = {}) {
  return view(resolveSettings(input));
}

function text(el: Element, value: string) {
  if (el.textContent !== value) el.textContent = value;
}
function flag(el: HTMLElement, key: string, value: string | boolean) {
  const next = String(value);
  if (el.dataset[key] !== next) el.dataset[key] = next;
}
function show(el: HTMLElement | undefined, visible: boolean) {
  if (el && el.hidden === visible) el.hidden = !visible;
}

// Give every word its final line break before the first one appears. Changing
// visibility keeps the remaining text out of both selection and the accessibility tree.
function streamLine(el: HTMLElement, value: string, count: number, mode: 'smooth' | 'type' | 'instant') {
  if (mode !== 'smooth') {
    if (mode === 'instant' && el.childElementCount && !el.querySelector('.at-future')) return;
    if (el.childElementCount) el.replaceChildren();
    text(el, mode === 'type' ? value.slice(0, count) : value);
    return;
  }
  if (!el.childElementCount) {
    const words = value.match(/\s*\S+\s*|\s+$/gu) ?? [];
    el.replaceChildren(
      ...words.map((token) => {
        const word = el.ownerDocument.createElement('span');
        word.textContent = token;
        word.className = 'at-future';
        return word;
      }),
    );
    el.dataset.visible = '0';
  }
  // A steady word cadence avoids a stall after one unusually long word.
  const target = Math.ceil((count / Math.max(1, value.length)) * el.childElementCount);
  const previous = Number(el.dataset.visible);
  if (target === previous) return;
  for (let i = Math.min(previous, target); i < Math.max(previous, target); i++) {
    el.children[i].className = i < target ? 'at-word' : 'at-future';
  }
  el.dataset.visible = String(target);
}

export function mount(host: HTMLElement, input: unknown = {}) {
  let s = resolveSettings(input),
    entries = steps(s);
  const doc = host.ownerDocument,
    win = doc.defaultView!,
    scheme = win.matchMedia('(prefers-color-scheme: dark)'),
    reduce = win.matchMedia('(prefers-reduced-motion: reduce)');
  host.innerHTML = view(s);
  const root = host.querySelector<HTMLElement>('.aui-activity-trail')!;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const panel = find('article'),
    viewport = find('.at-viewport'),
    status = find<HTMLButtonElement>('.at-status'),
    clock = find('.at-status small'),
    label = find('.at-status span'),
    player = find('.at-player'),
    pause = find<HTMLButtonElement>('.at-toggle'),
    again = find<HTMLButtonElement>('.at-again'),
    announcement = find('.at-sr'),
    mark = find<HTMLCanvasElement>('.at-mark'),
    wave = find<HTMLCanvasElement>('.at-signal canvas'),
    note = find('.at-note'),
    close = find<HTMLButtonElement>('.at-note button'),
    log = find('ol'),
    fold = find('.at-fold'),
    answer = find('.at-answer');
  let dark = true,
    dots = s.dotColor,
    waveColor = s.accent;
  let visible = true,
    paused = false,
    held = false,
    started = s.autoplay,
    ended = false,
    expanded = true;
  let elapsed = 0,
    previous = 0,
    frame = 0,
    destroyed = false,
    trigger: HTMLButtonElement | null = null;
  const duration = () => s.duration * 1000;
  const answerStart = () => duration() + (s.autoFold && s.stream !== 'instant' ? s.foldTime * 0.8 : 0);
  const finish = () =>
    answerStart() +
    (s.stream === 'instant' ? 0 : (1000 * entries.reduce((n, e) => n + e.answer.length, 0)) / s.rate);
  const running = () =>
    !destroyed &&
    visible &&
    !paused &&
    !held &&
    !trigger &&
    !doc.hidden &&
    started &&
    !ended &&
    !reduce.matches;
  function stop() {
    if (frame) win.cancelAnimationFrame(frame);
    previous = frame = 0;
  }
  function schedule() {
    if (!frame && running()) frame = win.requestAnimationFrame(tick);
  }
  function tick(now: number) {
    frame = 0;
    // A nested browsing context can observe the new preference on a frame
    // before it gets a media-query change event. Settle before disarming.
    if (!running()) {
      if (!destroyed && reduce.matches && started && !ended) write();
      return;
    }
    if (!previous || now - previous >= 1000 / 32) {
      if (previous) elapsed += now - previous;
      previous = now;
      write();
    }
    schedule();
  }
  function updateLabel(el: HTMLElement, value: string) {
    flag(el, 'text', value);
    if (el.textContent === value) return;
    text(el, value);
    if (!reduce.matches && !ended)
      el.animate?.(
        [
          { opacity: 0.3, filter: 'blur(2px)' },
          { opacity: 1, filter: 'blur(0)' },
        ],
        { duration: 280, easing: 'ease-out' },
      );
  }
  function write() {
    const end = finish();
    if (started && (reduce.matches || elapsed >= end || ended)) {
      ended = true;
      elapsed = end;
    }
    const phase = elapsed / duration(),
      after = phase >= 1;
    if (after && root.dataset.phase !== 'answer' && root.dataset.phase !== 'settled') expanded = !s.autoFold;
    const playing = running(),
      time = Math.floor(elapsed / 1000);
    if (ended && player.contains(doc.activeElement)) status.focus({ preventScroll: true });
    flag(root, 'phase', ended ? 'settled' : after ? 'answer' : started ? 'activity' : 'opening');
    flag(root, 'playing', playing);
    flag(root, 'held', held);
    flag(root, 'expanded', expanded);
    if (status.getAttribute('aria-expanded') !== String(expanded))
      status.setAttribute('aria-expanded', String(expanded));
    status.disabled = !started;
    if (!expanded && fold.contains(doc.activeElement)) status.focus({ preventScroll: true });
    if (fold.inert === expanded) fold.inert = !expanded;
    show(player, started && !ended && s.controls);
    show(again, !started || (ended && s.showReplay));
    const action = held ? 'Resume' : 'Pause';
    if (pause.title !== action) {
      pause.setAttribute('aria-label', action);
      pause.title = action;
    }
    text(again.querySelector('span')!, started ? s.replayLabel.trim() || 'Ask again' : 'Start session');
    const count = Math.min(
      entries.length,
      Math.max(0, Math.floor(((phase - 0.15) * entries.length) / 0.19) + 1),
    );
    const searching = phase >= 0.056 && phase < 0.34;
    const title = !started
      ? 'Ready'
      : ended
        ? 'Worked for ' + s.duration + 's'
        : held
          ? 'Paused'
          : after
            ? 'Writing'
            : searching
              ? count
                ? 'Reading'
                : 'Searching'
              : 'Thinking';
    updateLabel(label, title);
    text(clock, s.timer && !ended && started && time ? time + 's' : '');
    text(announcement, ended ? 'Answer ready' : title);
    const first = log.children[0] as HTMLElement;
    show(first, phase >= 0.056);
    flag(first, 'complete', phase >= 0.34);
    updateLabel(
      first.querySelector('strong')!,
      phase >= 0.34
        ? s.sources
          ? 'Read ' + s.count + (s.count === 1 ? ' source' : ' sources')
          : 'Search complete'
        : count && s.sources
          ? 'Reading ' + entries[count - 1].source
          : s.search || 'Searching',
    );
    let budget = Math.max(0, Math.floor(((elapsed - answerStart()) * s.rate) / 1000));
    const reveal = ended ? 'instant' : s.stream;
    const detailMode = s.stream === 'instant' && !after ? 'smooth' : reveal;
    const chips = first.querySelectorAll<HTMLElement>('.at-source');
    entries.forEach((entry, i) => {
      const chip = chips[i];
      show(chip, i < count);
      const row = log.children[i + 1] as HTMLElement;
      const progress = ((phase - 0.37) * s.count) / 0.63 - i;
      show(row, progress >= 0);
      flag(row, 'complete', progress >= 0.94);
      const length = after
        ? entry.body.length
        : Math.floor(entry.body.length * Math.min(1, Math.max(0, (progress - 0.07) / 0.87)));
      if (progress >= 0) streamLine(row.querySelector('p')!, entry.body, length, detailMode);
      const line = answer.children[i] as HTMLElement;
      const chars = ended ? entry.answer.length : Math.max(0, Math.min(budget, entry.answer.length));
      show(line, after && chars > 0);
      if (after && chars) streamLine(line.firstElementChild as HTMLElement, entry.answer, chars, reveal);
      flag(line, 'typing', after && chars > 0 && chars < entry.answer.length);
      budget -= entry.answer.length;
    });
    if (s.indicator !== 'none') drawIndicator(mark, elapsed, s, dots, dark, reduce.matches);
    if (s.wave && !ended) drawWave(wave, elapsed, s.amplitude / 100, waveColor);
  }
  function sync() {
    if (destroyed) return;
    stop();
    // Canvas cannot reliably resolve currentColor. Sample CSS when the
    // chosen palette or host appearance changes, outside the frame loop.
    dots = s.tintDots ? s.dotColor : win.getComputedStyle(root).color;
    waveColor = win.getComputedStyle(wave).color;
    let pixels = 128;
    if (isOrb(s.indicator)) {
      // A pinned palette can differ from the host's preferred colour scheme.
      const [r, g, b] = win.getComputedStyle(s.showCard ? panel : root).backgroundColor
        .match(/\d+/g)?.map(Number) ?? [0, 0, 0];
      dark = r * 299 + g * 587 + b * 114 < 128000;
      pixels = Math.round(s.indicatorSize * Math.min(win.devicePixelRatio || 1, 2));
    }
    if (mark.width !== pixels) mark.width = mark.height = pixels;
    write();
    schedule();
  }
  function dismiss(restore = false) {
    if (!trigger) return;
    const button = trigger;
    trigger = null;
    note.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restore) button.focus({ preventScroll: true });
    sync();
  }
  function locate() {
    if (!trigger) return;
    const box = root.getBoundingClientRect(),
      anchor = trigger.getBoundingClientRect();
    const scale = box.width / root.offsetWidth || 1;
    const left = (anchor.left - box.left) / scale,
      top = (anchor.top - box.top) / scale;
    const below = top + trigger.offsetHeight + 8;
    const maxY = root.clientHeight - note.offsetHeight - 8;
    note.style.left = Math.max(8, Math.min(left, root.clientWidth - note.offsetWidth - 8)) + 'px';
    note.style.top = Math.max(8, Math.min(maxY, below <= maxY ? below : top - note.offsetHeight - 8)) + 'px';
  }
  function inspect(button: HTMLButtonElement) {
    if (trigger === button) {
      dismiss(true);
      return;
    }
    dismiss();
    const entry = entries[Number(button.dataset.source)];
    trigger = button;
    button.setAttribute('aria-expanded', 'true');
    text(find('.at-note strong'), entry.source);
    text(find('.at-note p'), entry.note);
    note.setAttribute('aria-label', entry.source);
    note.hidden = false;
    note.scrollTop = 0;
    locate();
    close.focus({ preventScroll: true });
    sync();
  }
  function reset(start: boolean) {
    dismiss();
    held = ended = false;
    expanded = true;
    started = start;
    elapsed = 0;
    viewport.scrollTop = 0;
    flag(root, 'phase', 'opening');
    root.querySelectorAll('.at-answer p > span, li p').forEach((el) => el.replaceChildren());
    sync();
  }
  function replay() {
    reset(true);
  }
  function click(event: MouseEvent) {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    if (button === status) {
      expanded = !expanded;
      write();
    } else if (button === again) {
      const focused = doc.activeElement === button;
      replay();
      if (focused) status.focus({ preventScroll: true });
    } else if (button === pause) {
      held = !held;
      sync();
    } else if (button === close) dismiss(true);
    else if (button.hasAttribute('data-source')) inspect(button);
    else if (button.classList.contains('at-end')) {
      held = false;
      elapsed = finish();
      sync();
      status.focus({ preventScroll: true });
    }
  }
  function outside(e: Event) {
    if (trigger && !note.contains(e.target as Node) && !trigger.contains(e.target as Node)) dismiss();
  }
  function key(e: KeyboardEvent) {
    if (trigger && e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      dismiss(true);
    }
  }
  function appearance() {
    root.style.cssText = style(s);
    flag(root, 'auto', s.followTheme);
    flag(root, 'card', s.showCard);
    flag(root, 'line', s.showLine);
    flag(root, 'shimmer', s.shimmer);
    flag(root, 'shimmerStyle', s.shimmerStyle);
    flag(root, 'stream', s.stream);
    show(mark, s.indicator !== 'none');
    show(wave, s.wave);
    const question = find('.at-question');
    text(question, s.question);
    show(question, !!s.question);
  }
  function update(next: unknown) {
    if (destroyed) return;
    const patch = next && typeof next === 'object' ? next : {};
    const editedPalette = ['ground', 'ink', 'accent', 'paper', 'cardBackground', 'cardBorder'].some(
      (key) => key in patch,
    );
    const updated = resolveSettings({ ...s, ...(editedPalette ? { followTheme: false } : {}), ...patch });
    if (JSON.stringify(updated) === JSON.stringify(s)) return;
    const old = s,
      priorStart = answerStart(),
      priorEnd = finish();
    const rebuild =
      old.sources !== updated.sources || JSON.stringify(entries) !== JSON.stringify(steps(updated));
    if (rebuild) dismiss();
    s = updated;
    entries = steps(s);
    if (fonts(s) !== fonts(old)) {
      root.querySelectorAll('[data-at-font]').forEach((el) => el.remove());
      root.insertAdjacentHTML('afterbegin', fonts(s));
    }
    appearance();
    if (rebuild) {
      const html = content(s);
      log.innerHTML = html.log;
      answer.innerHTML = html.answer;
    }
    if (old.autoplay !== s.autoplay) {
      reset(s.autoplay);
      return;
    }
    if (held && !s.controls) held = false;
    if (old.autoFold !== s.autoFold && elapsed >= old.duration * 1000) expanded = !s.autoFold;
    if (priorEnd !== finish() || old.duration !== s.duration || old.stream !== s.stream) {
      const base = old.duration * 1000;
      elapsed =
        elapsed < base
          ? (elapsed / base) * duration()
          : elapsed < priorStart
            ? duration() + ((elapsed - base) / (priorStart - base)) * (answerStart() - duration())
            : answerStart() +
              ((elapsed - priorStart) / Math.max(1, priorEnd - priorStart)) * (finish() - answerStart());
    }
    sync();
    locate();
  }
  const io = new win.IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const theme = new win.MutationObserver(sync);
  for (let node: HTMLElement | null = host; node; node = node.parentElement) {
    theme.observe(node, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-preview-theme', 'data-ds-theme'],
    });
  }
  scheme.addEventListener('change', sync);
  const resize = new win.ResizeObserver(locate);
  io.observe(root);
  resize.observe(root);
  root.addEventListener('click', click);
  root.addEventListener('keydown', key);
  doc.addEventListener('click', outside, true);
  doc.addEventListener('focusin', outside);
  doc.addEventListener('visibilitychange', sync);
  viewport.addEventListener('scroll', locate);
  reduce.addEventListener('change', sync);
  appearance();
  reset(s.autoplay);
  return {
    update,
    replay,
    pause() {
      paused = true;
      sync();
    },
    resume() {
      paused = false;
      sync();
    },
    destroy() {
      destroyed = true;
      stop();
      io.disconnect();
      resize.disconnect();
      theme.disconnect();
      scheme.removeEventListener('change', sync);
      root.removeEventListener('click', click);
      root.removeEventListener('keydown', key);
      doc.removeEventListener('click', outside, true);
      doc.removeEventListener('focusin', outside);
      doc.removeEventListener('visibilitychange', sync);
      viewport.removeEventListener('scroll', locate);
      reduce.removeEventListener('change', sync);
      root.remove();
    },
  };
}
