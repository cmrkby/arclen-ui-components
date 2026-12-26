import {symbol} from './artwork';
import {item,resolveSettings,type Settings} from './settings';

export type Tool=NonNullable<ReturnType<typeof item>>;
export function tools(s:Settings){return s.slides.map(raw=>item(raw)!);}
function esc(t:string){return t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");}
export function graphic(t:Tool){
  if(!t.src)return symbol(t.mark);
  const crop=(p:Tool['crop'])=>p.x+'% '+p.y+'%';
  const css='--it-fit:'+t.fit+';--it-pos:'+crop(t.crop)+';--it-mobile:'+crop(t.phone)+';--it-z:'+t.crop.zoom/100+';--it-pz:'+t.phone.zoom/100;
  return '<img draggable="false" alt="'+esc(t.alt)+'" src="'+esc(t.src)+'" style="'+css+'">';
}
export function render(input:unknown={}){
  const s=resolveSettings(input),all=tools(s);
  const fonts={geist:'TickerGeist,system-ui,sans-serif',system:'system-ui,sans-serif',serif:'Georgia,serif',inherit:'inherit'};
  const vars={ground:s.ground,ink:s.ink,accent:s.accent,font:s.googleFont?'"'+s.googleFont+'",'+fonts.geist:fonts[s.font],
    width:s.width+'px',pad:s.padding+'px',gap:s.gap+'px',space:s.spacing+'px',r:s.radius+'px',icon:s.iconSize+'%',fade:s.fade+'%',
    size:s.size+'px',heading:s.headingSize+'px',body:s.bodySize+'px',weight:s.weight,rim:s.rim/100,lift:s.lift+'px',
    idle:s.idleInk+'%',glint:s.glint/100,...(s.twoTone?{second:s.secondAccent}:{})};
  const style=Object.entries(vars).map(([k,v])=>'--it-'+k+':'+v).join(';');
  const rows=['top','bottom'].map(side=>{
    const row=all.map((t,i)=>t.row!==side?'':'<div class="it-tile" data-index="'+i+'">'+
      '<div class="it-face"><span class="it-lens" aria-hidden="true"></span><span class="it-icon" aria-hidden="true">'+graphic(t)+'</span></div>'+
      '<span class="it-label">'+esc(t.title)+'</span></div>').join('');
    return row?'<div class="it-track" data-row="'+side+'">'+row+'</div>':'';
  }).join('');
  const badge='<button class="it-badge" type="button" disabled><span class="it-state" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'+
    '<span class="it-name">'+esc(s.badge)+'</span></button>';
  const text=s.copy?'<h2><span>'+esc(s.heading)+'</span><span>'+esc(s.second)+'</span></h2>':'';
  return '<section class="aui-integration-ticker" aria-label="'+esc(s.label)+'" style="'+esc(style)+'"'+
    (s.followTheme?' data-auto':'')+(s.twoTone?' data-two-tone':'')+' data-finish="'+s.logoFinish+'" data-badge="'+s.eyebrow+'"><div class="it-inner">'+
    (s.placement==='above'?badge:'')+'<div class="it-window">'+rows+'</div><div class="it-copy">'+
    (s.placement==='below'?badge:'')+text+(s.description?'<p>'+esc(s.body)+'</p>':'')+'</div></div></section>';
}
