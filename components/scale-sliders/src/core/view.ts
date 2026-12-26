import { at, displayValue, marks, position, type Settings } from './settings';

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');

export function appearance(s: Settings) {
  const font = { geist: 'ScaleGeist,Arial,sans-serif', system:'system-ui,sans-serif', serif:'Georgia,serif', inherit:'inherit' };
  const family = s.googleFont ? "'" + s.googleFont + "'," + font.geist : font[s.font];
  const inline = s.variant==='inline';
  const style = {
    width: s.width+'px', height: (inline?s.inlineHeight:s.height)+'px', type: s.size+'px', radius: s.radius+'px',
    weight: s.weight+'%', fill: s.fill+'%', thumb: (inline?s.inlineThumb:s.thumb)+'px', rest: s.rest+'px',
    ground: s.ground, ink: s.ink, accent: s.accent,
    'type-weight':s.typeWeight, 'value-size':s.valueSize+'%',
    'pin-opacity':(inline?s.inlineOpacity:s.wakeOpacity)/100,
    'tip':(inline?s.inlineThumb:s.thumb)*(inline?s.inlineRound:s.wakeRound)/200+'px',
    ...(inline ? {
      inset:s.inset+'px', rail:s.rail+'%', 'tick-width':s.tickWidth+'px', 'tick-height':s.tickHeight+'px',
      hover:s.hoverReach/100, drag:s.dragReach/100, expand:s.expandTime+'ms',
      press:Math.round(s.expandTime*12/19)+'ms', fade:Math.round(s.expandTime*15/19)+'ms',
    } : {'quiet-amount':s.quiet+'%'}),
  };
  return Object.entries(style).map(([k,v])=>'--asl-'+k+':'+v).join(';')+';font-family:'+family;
}

function glyph(icon: Settings['icon']) {
  if (icon === 'none') return '';
  const shape = icon === 'speaker'
    ? '<path d="M3 9h3.5L12 4.5v15L6.5 15H3z" fill="currentColor" stroke-width="1.4"/><path class="asl-near" d="M15.6 8.7a5 5 0 0 1 0 6.6"/><path class="asl-far" d="M18.3 5.5a9 9 0 0 1 0 13"/><path class="asl-mute" d="m16 10 4 4m0-4-4 4"/>'
    : '<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 1.8v2.1M12 20v2.2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg>';
}

export function face(s: Settings) {
  const words=s.format==='words';
  const indexes = words && s.scaleDetail!=='middle' ? [s.lowLabel,'',s.middleLabel,'',s.highLabel]
    : Array.from({ length: 5 }, (_, i) => words ? String(at(s,i/4)) : displayValue(s,at(s,i/4)));
  const guides = s.scale ? '<span class="asl-guide">'+indexes.map((v,i) =>
    '<span style="left:'+(i*25)+'%">'+escape(v)+'</span>').join('')+'</span>' : '';
  const wake = '<span class="asl-bars">'+'<i><b></b></i>'.repeat(s.bars)+'</span>';
  const ticks = s.variant==='inline' && s.ticks ? marks(s).slice(1,-1).map(v=>{
    const t = position(s,v);
    return '<i'+(s.midpoint && Math.abs(t-.5)<1e-6?' data-middle':'')+' style="left:'+t*100+'%"></i>';
  }).join('') : '';
  const inline = '<span class="asl-bed"><span class="asl-fill"></span><span class="asl-stops">'+ticks+'</span></span>';
  const label=s.showLabel ? '<span dir="auto">'+escape(s.label)+'</span>' : '';
  const unit=words||!s.unit ? '' : '<small>'+escape(s.unit)+'</small>';
  const empty=!s.showValue && !s.showLabel && s.icon==='none';
  return '<span class="asl-captions"'+(empty?' data-empty':'')+'>'+
    '<span class="asl-label">'+glyph(s.icon)+label+'</span>'+
    '<span class="asl-read"'+(s.showValue?'':' data-empty')+'><span>'+escape(displayValue(s,s.value))+'</span>'+unit+'</span></span>'+
    '<span class="asl-track">'+(s.variant==='wake'?wake:inline)+'<span class="asl-pin"></span></span>'+guides;
}

export function markup(s: Settings) {
  const inline=s.variant==='inline';
  const tone=inline?s.inlineTone:s.wakeTone;
  const neutral=tone==='ink'||(inline&&tone==='auto'&&s.followTheme);
  return '<div class="aui-scale-sliders" data-style="'+s.variant+'"'+(s.followTheme?' data-follow':'')+
    (neutral?' data-neutral':'')+(inline&&!s.shade?' data-flat':'')+
    (s.transparent?' data-transparent':'')+' style="'+escape(appearance(s))+'">'+
    '<label class="asl-control"><span class="asl-fallback">'+escape(s.label)+'</span>'+
    '<input type="range" aria-label="'+escape(s.label)+'" name="'+escape(s.name)+'" min="'+s.min+'" max="'+s.max+
    '" step="'+s.step+'" value="'+s.value+'"'+(s.disabled?' disabled':'')+'>'+
    '<span class="asl-face" aria-hidden="true">'+face(s)+'</span></label></div>';
}
