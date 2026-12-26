import {symbol} from './artwork';
import {item,resolveSettings,type Settings} from './settings';

export type Tool=NonNullable<ReturnType<typeof item>>;
export function tools(s:Settings){return s.slides.map(raw=>item(raw)!);}
function esc(t:string){return t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");}
export function graphic(t:Tool){
  if(!t.src)return symbol(t.mark);
  const crop=(p:Tool['crop'])=>p.x+'% '+p.y+'%';
  const css='--ir-fit:'+t.fit+';--ir-pos:'+crop(t.crop)+';--ir-mobile:'+crop(t.phone)+';--ir-z:'+t.crop.zoom/100+';--ir-pz:'+t.phone.zoom/100;
  return '<img draggable="false" alt="'+esc(t.alt)+'" src="'+esc(t.src)+'" style="'+css+'">';
}
function pill(t:Tool,i:number,s:Settings,active:boolean){
  const link=t.href.length>0;
  const tag=link?'a':s.view==='display'?'button':'span';
  const attrs=link?' href="'+esc(t.href)+'"':tag==='button'?' type="button" aria-pressed="'+active+'" disabled':'';
  return '<'+tag+' class="ir-pill" data-index="'+i+'"'+attrs+(active&&s.view==='display'?' data-current':'')+'>'+
    '<span class="ir-icon" aria-hidden="true">'+graphic(t)+'</span><span class="ir-label">'+esc(t.title)+'</span>'+
    ((s.tags||s.view==='compact')&&t.tag?'<span class="ir-tag">'+esc(t.tag)+'</span>':'')+
    (link?'<svg class="ir-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M3 3h10v10" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>':'')+
    '</'+tag+'>';
}
export function render(input:unknown={}){
  const s=resolveSettings(input),all=tools(s),start=Math.min(s.opening,all.length)-1,t=all[start];
  const fonts={geist:'RowsGeist,system-ui,sans-serif',system:'system-ui,sans-serif',serif:'Georgia,serif',inherit:'inherit'};
  const vars={ground:s.ground,ink:s.ink,accent:s.accent,font:s.googleFont?'"'+s.googleFont+'",'+fonts.geist:fonts[s.font],
    width:s.width+'px',pad:s.padding+'px',gap:s.gap+'px',space:s.spacing+'px',h:s.height+'px',inset:s.inset+'px',r:s.radius+'px',
    icon:s.iconSize+'px',fade:s.fade+'%',size:s.size+'px',heading:s.headingSize+'px',body:s.bodySize+'px',name:s.titleSize+'px',weight:s.weight,
    light:s.pillLight/100,rim:s.pillRim/100,lift:s.lift+'px',grid:s.grid/100,glow:s.glow/100};
  const style=Object.entries(vars).map(([k,v])=>'--ir-'+k+':'+v).join(';');
  const rows=['top','bottom'].map(side=>{
    const row=all.map((tool,i)=>tool.row===side?pill(tool,i,s,i===start):'').join('');
    return row?'<div class="ir-row" data-row="'+side+'"><div class="ir-track">'+row+'</div></div>':'';
  }).join('');
  const display='<div class="ir-display"><div aria-hidden="true" class="ir-screen">'+
    '<div class="ir-solid">'+graphic(t)+'</div><canvas hidden></canvas></div>'+
    '<div class="ir-caption" aria-live="polite" aria-atomic="true"><h2>'+esc(t.title)+'</h2>'+
    (s.description?'<p>'+esc(t.detail)+'</p>':'')+'</div></div>';
  return '<section class="aui-integration-rows" aria-label="'+esc(s.label)+'" style="'+esc(style)+'"'+
    (s.followTheme?' data-auto':'')+' data-layout="'+s.view+'"><div class="ir-inner">'+
    (s.view==='display'?display:'')+'<div class="ir-rows">'+rows+'</div></div></section>';
}
