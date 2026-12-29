import {resolveSettings,type Settings} from './settings';

const paths = {
  arrow:'M3.5 12h16m-6.6-6.6 6.6 6.6-6.6 6.6',
  diagonal:'M5 19 19 5M6 5h13v13', chevron:'m9 5 7 7-7 7',
  plus:'M4 12h16M12 4v16', download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  play:'M6 4 20 12 6 20Z', none:''
};
const escape = (v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function content(s:Settings) {
  const label = '<span class="sb-copy">'+escape(s.label)+'</span>';
  const icon = s.icon==='none' ? '' : '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+
    (s.icon==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+
    s.stroke+'"><path d="'+paths[s.icon]+'"/></svg>';
  return s.position==='left' ? icon+label : label+icon;
}
export function style(s:Settings) {
  const font = s.googleFont? "'"+s.googleFont+"', ShaderGeist, sans-serif" : {
    geist:'ShaderGeist, sans-serif',serif:'Georgia, serif',mono:'ui-monospace, monospace',
    system:'system-ui, sans-serif',inherit:'inherit'
  }[s.font];
  const values = {
    font,size:s.size+'px',weight:s.weight,tracking:s.tracking/1000+'em',height:s.height+'px',
    radius:s.radius+'px',gap:s.gap+'px',padding:s.padding+'px',icon:s.iconSize/100+'em',
    ink:s.ink,base:s.base,light:s.accent,hot:s.flare,edge:s.edge/100,bloom:s.bloom/100,
    pitch:s.pitch+'px',dots:s.mesh==='none'?0:s.contrast/100,fill:s.light/100,
    press:s.animate?1-s.travel/100:1,
    x:s.animate && !['plus','download'].includes(s.icon)?s.nudge+'px':'0px',
    y:s.animate && s.icon==='diagonal'?-s.nudge+'px':s.animate && s.icon==='download'?s.nudge+'px':'0px'
  };
  return Object.entries(values).map(([k,v])=>'--sb-'+k+':'+v).join(';');
}
export function render(input:unknown={}) {
  const s=resolveSettings(input);
  return '<button type="button" class="aui-shader-button" style="'+style(s)+'"'+(s.disabled?' disabled':'')+
    (s.sculpted?' data-sculpted':'')+'><span class="sb-face"><canvas aria-hidden="true"></canvas><span class="sb-label">'+content(s)+'</span></span></button>';
}
