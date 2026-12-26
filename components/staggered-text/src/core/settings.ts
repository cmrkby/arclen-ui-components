import manifest from '../../component.json';

export type Settings = {
  text: string;
  separator: string;
  font: 'geist'|'system'|'serif'|'inherit';
  googleFont: string;
  size: number;
  weight: number;
  tracking: number;
  wordSpace: number;
  leading: number;
  align: 'start'|'center'|'end';
  measure: number;
  layout: 'stage'|'flow';
  clock: boolean;
  placement: 'last'|'first'|'end'|'custom';
  before: number;
  dial: number;
  dialGap: number;
  dialY: number;
  face: 'orange'|'paper'|'noir';
  ticks: boolean;
  glass: number;
  hour: number;
  minute: number;
  secondHand: boolean;
  second: number;
  customHand: boolean;
  handColor: string;
  followTheme: boolean;
  ground: string;
  ink: string;
  accent: string;
  transparent: boolean;
  highlight: boolean;
  unit: 'words'|'letters'|'lines';
  order: 'forward'|'reverse'|'center'|'edges'|'clock';
  direction: 'bottom'|'top'|'left'|'right';
  mode: 'loop'|'once'|'manual'|'still';
  duration: number;
  stagger: number;
  rhythm: 'even'|'faster'|'slower'|'ease';
  wordGap: number;
  pauses: string;
  lineDelay: number;
  wait: number;
  hold: number;
  exit: number;
  exitOrder: 'same'|'opposite'|'together';
  curve: 'glide'|'snap'|'soft';
  distance: number;
  blur: number;
  tilt: number;
  turn: number;
  overshoot: number;
  fade: number;
  startScale: number;
  pivot: number;
  scrub: boolean;
  range: number;
  spins: number;
  spinDirection: 'clockwise'|'reverse';
  clockSync: 'beat'|'start'|'last'|'custom';
  clockStart: number;
  clockBeat: number;
  clockRoll: number;
  clockPop: number;
  hoverZoom: number;
  seconds: 'tick'|'sweep'|'still';
  idleSpeed: number;
  rewind: number;
};

export const defaults = Object.fromEntries(manifest.settings.map(f => [f.key, f.default])) as Settings;

export function resolveSettings(input:unknown={}, base=defaults):Settings {
  const patch = input && typeof input==='object' ? input as Record<string,unknown> : {};
  const next = {...base};
  for (const f of manifest.settings) {
    if (!Object.hasOwn(patch,f.key)) continue;
    const v=patch[f.key];
    function set(value:unknown){ Object.assign(next,{[f.key]:value}); }
    if (f.kind==='number' && typeof v==='number' && Number.isFinite(v)) {
      const step=f.step!;
      set(Math.max(f.min!,Math.min(f.max!,Number((Math.round(v/step)*step).toFixed(4)))));
    } else if (f.kind==='boolean' && typeof v==='boolean') set(v);
    else if (typeof v==='string') {
      if(f.kind==='select' && f.options?.some(o=>o.value===v)) set(v);
      if(f.kind==='color' && /^#[\da-f]{6}$/i.test(v)) {
        set(v);
        if(f.key!=='handColor'&&typeof patch.followTheme!=='boolean') next.followTheme=false;
      }
      if(f.kind==='text') {
        const text=v.slice(0,f.maxLength).replace(/[\uD800-\uDBFF]$/,'').trim();
        if(f.key==='pauses') set(wordPauses(text).join(','));
        else if(f.key==='googleFont') set(/^[\p{L}\p{N} .-]+$/u.test(text)?text:'');
        else set(f.key==='text' ? (text || f.default) : text);
      }
    }
  }
  if(!rows(next).length) next.text=defaults.text;
  return next;
}
// One optional delay per word in reading order. Omit unused trailing slots.
export function wordPauses(value:string){
  const slots=value.split(',',120).map(token=>{
    const ms=Number(token);
    return Number.isFinite(ms)?Math.max(0,Math.min(1200,Math.round(ms/5)*5)):0;
  });
  while(slots.length>1&&!slots.at(-1))slots.pop();
  return slots;
}

export function rows({text,separator}:Settings) {
  return (separator?text.split(separator).join('\n'):text).split(/\r?\n/)
    .map(line=>line.trim().split(/\s+/).filter(Boolean)).filter(row=>row.length);
}
