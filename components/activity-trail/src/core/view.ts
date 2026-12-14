import { escapeText as esc, type Settings } from './settings';

const paths = {
  down: 'm6 9 6 6 6-6',
  replay: 'M3 11a9 9 0 1 1 2.7 7.4M3 4v7h7',
  play: 'M6 4.7v14.6L19 12z',
  pause: 'M8 5v14M16 5v14',
  skip: 'M5 5.5 15 12 5 18.5zM19 5v14',
  close: 'm6 6 12 12M6 18 18 6',
  map: 'm3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
};
function icon(name: keyof typeof paths) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" class="at-' +
    name +
    '"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}

export function steps(s: Settings) {
  return ([1, 2, 3] as const).slice(0, s.count).map((n) => ({
    heading: s[`step${n}`] || 'Step ' + n,
    body: s[`detail${n}`],
    answer: s[`answer${n}`],
    source: s[`source${n}`] || 'Source ' + n,
    note: s[`excerpt${n}`] || s[`detail${n}`],
  }));
}
const local = {
  'geist-mono': 'ActivityGeistMono, ui-monospace, monospace',
  inter: 'ActivityInter, sans-serif',
  sans: 'system-ui, sans-serif',
  serif: 'Georgia, serif',
  mono: 'ui-monospace, monospace',
};
function face(type: keyof typeof local, name: string) {
  return name ? '"' + name + '", ' + local.inter : local[type];
}
export function style(s: Settings) {
  const vars = {
    ground: s.ground,
    paper: s.paper,
    ink: s.ink,
    accent: s.accent,
    dot: s.tintDots ? s.dotColor : 'var(--text)',
    width: s.width + 'px',
    pad: s.inset + 'px',
    radius: s.radius + 'px',
    'card-background': s.cardBackground,
    'card-border': s.cardBorder,
    'border-width': s.cardBorderWidth + 'px',
    shadow: s.cardShadow / 100,
    bubble: s.bubbleRadius + 'px',
    gap: s.gap + 'px',
    space: s.paragraphGap + 'px',
    font: face(s.typeface, s.googleFont),
    size: s.fontSize + 'px',
    tracking: s.tracking / 100 + 'em',
    leading: s.leading / 100,
    answer: face(s.answerTypeface, s.answerGoogleFont),
    body: s.answerFontSize + 'px',
    spacing: s.answerTracking / 100 + 'em',
    rhythm: s.answerLeading / 100,
    phone: s.phoneScale / 100,
    fold: s.foldTime + 'ms',
    indicator: s.indicatorSize + 'px',
    wave: s.waveOpacity / 100,
    fade: s.softness + 'ms',
  };
  return Object.entries(vars)
    .map(([key, value]) => '--at-' + key + ':' + value)
    .join(';');
}
export function fonts(s: Settings) {
  return Array.from(new Set([s.googleFont, s.answerGoogleFont]))
    .filter(Boolean)
    .map(
      (family) =>
        '<link data-at-font rel="stylesheet" href="https://fonts.googleapis.com/css2?' +
        esc(new URLSearchParams({ family, display: 'swap' }).toString()) +
        '">',
    )
    .join('');
}
export function content(s: Settings) {
  const entries = steps(s);
  const citation = (i: number) => {
    const label = esc(entries[i].source);
    return s.sources
      ? '<button type="button" class="at-source" data-source="' +
          i +
          '" aria-label="Read ' +
          label +
          '" aria-haspopup="dialog" aria-expanded="false">' +
          icon((['map', 'sun', 'file'] as const)[i]) +
          '<span>' +
          label +
          '</span></button>'
      : '';
  };
  const node = '<i class="at-node" aria-hidden="true"></i>';
  return {
    log:
      '<li class="at-search" hidden>' +
      node +
      '<div><strong></strong><div class="at-chips">' +
      entries.map((_, i) => citation(i)).join('') +
      '</div></div></li>' +
      entries
        .map((e) => {
          const heading = esc(e.heading);
          return `<li hidden>${node}<div><strong data-text="${heading}">${heading}</strong><p></p></div></li>`;
        })
        .join(''),
    answer: entries.map((_, i) => '<p hidden><span></span> ' + citation(i) + '</p>').join(''),
  };
}
export function view(s: Settings) {
  const { log, answer } = content(s);
  const mark = `<canvas aria-hidden="true" class="at-mark" width="128" height="128"${s.indicator === 'none' ? ' hidden' : ''}></canvas>`;
  return `<section class="aui-activity-trail" data-auto="${s.followTheme}" data-card="${s.showCard}"
   data-shimmer="${s.shimmer}" data-shimmer-style="${s.shimmerStyle}" data-phase="opening" data-expanded="true"
   aria-label="Research session" style="${esc(style(s))}">${fonts(s)}
   <div class="at-viewport"><article>
    <p class="at-question"${s.question ? '' : ' hidden'}>${esc(s.question)}</p>
    <div class="at-head">
      <button type="button" class="at-status" aria-expanded="true">${mark}<span>${s.autoplay ? 'Thinking' : 'Ready'}</span><small></small>${icon('down')}</button>
      <div class="at-signal"><canvas width="336" height="108" aria-hidden="true"></canvas></div>
      <div class="at-player"${s.autoplay && s.controls ? '' : ' hidden'}>
       <button type="button" class="at-toggle" aria-label="Pause" title="Pause">${icon('pause')}${icon('play')}</button>
       <button type="button" class="at-end" aria-label="Skip to answer" title="Skip to answer">${icon('skip')}</button>
      </div>
    </div>
    <div class="at-fold"><div><ol>${log}</ol></div></div>
    <div class="at-answer">${answer}</div>
    <button type="button" class="at-again"${s.autoplay ? ' hidden' : ''}>${icon('replay')}<span>${esc(s.autoplay ? s.replayLabel : 'Start session')}</span></button>
    <span class="at-sr" role="status"></span>
    <noscript><style>.aui-activity-trail :is(.at-head,.at-fold,.at-again){display:none}</style><div class="at-transcript">${steps(
      s,
    )
      .map((e) => '<p>' + esc(e.answer) + (s.sources ? ' <small>' + esc(e.source) + '</small>' : '') + '</p>')
      .join('')}</div></noscript>
   </article></div>
   <aside role="dialog" class="at-note" aria-label="Source note" hidden>
    <button type="button" aria-label="Close source">${icon('close')}</button>
    <strong></strong><p></p>
   </aside>
  </section>`;
}
