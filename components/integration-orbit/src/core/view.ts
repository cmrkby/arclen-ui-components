import {illustration} from './illustrations';
import {arclenSymbol,symbol} from './artwork';
import {item,resolveSettings,type Settings} from './settings';

export type Tool=NonNullable<ReturnType<typeof item>>;
export function tools(s:Settings){return s.slides.map(raw=>item(raw)!);}
function esc(t:string){return t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");}
export function graphic(t:Tool){
  if(!t.src)return symbol(t.mark);
  const crop=(p:Tool['crop'])=>p.x+'% '+p.y+'%';
  const css='--io-fit:'+t.fit+';--io-pos:'+crop(t.crop)+';--io-mobile:'+crop(t.phone)+';--io-z:'+t.crop.zoom/100+';--io-pz:'+t.phone.zoom/100;
  return '<img draggable="false" alt="'+esc(t.alt)+'" src="'+esc(t.src)+'" style="'+css+'">';
}
export const stages=[1,2,3,4] as const;
const paths=[
  'M5 17 4 21l4-1 12-12a2.83 2.83 0 0 0-4-4L4.9 15.2ZM14 6l4 4M12 20h8',
  'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 12 5-5 5 5 3-3 5 5M16 8a1.2 1.2 0 1 1-2.4 0A1.2 1.2 0 0 1 16 8Z',
  'M5 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm11 6 5-3v10l-5-3',
  'M3 10v4m4.5-8v12M12 3v18m4.5-13v8M21 10v4',
];
export function pairs(all:Tool[]){
  return stages.map(i=>all.flatMap((t,k)=>t.stage===i?[k]:[]));
}
export function captions(s:Settings,all:Tool[],groups:number[][]){
  const captions=new Map<number,string>();
  all.forEach((t,i)=>captions.set(-i-1,[t.title,t.detail].filter(Boolean).join(' · ')));
  stages.forEach((stage,k)=>{
    if(!groups[k].length)return;
    const names=groups[k].map(i=>all[i].title).join(' + ');
    captions.set(stage,names+' · '+s[`note${stage}` as const]);
  });
  return captions;
}
export function render(input:unknown={}){
  const s=resolveSettings(input),all=tools(s),groups=pairs(all);
  // Reserve space for the longest caption even after fonts load or the line wraps.
  const reserve=s.intro?Array.from(captions(s,all,groups).values(),text=>
    '<span>'+esc(text)+'</span>').join(''):'';
  const fonts={geist:'OrbitGeist,system-ui,sans-serif',system:'system-ui,sans-serif',serif:'Georgia,serif',inherit:'inherit'};
  const vars={ground:s.ground,ink:s.ink,accent:s.accent,font:s.googleFont?'"'+s.googleFont+'",'+fonts.geist:fonts[s.font],
    width:s.width+'px',pad:s.padding+'px',span:s.span+'%',size:s.size/100,figure:s.figureSize/100,icon:s.iconSize+'%',hub:s.hub/100,
    heading:s.headingSize+'px',body:s.bodySize+'px',weight:s.weight,inner:s.separation/100,
    lines:s.lines+'%',dim:s.dim+'%',glow:s.glow/100,reach:s.reach+'%',lift:s.lift/100,
    brand:s.hubMark+'%',length:s.pulseLength+'%'};
  const style=Object.entries(vars).map(([k,v])=>'--io-'+k+':'+v).join(';');
  const rings=['top','bottom'].map((row,j)=>{
    const ids=all.flatMap((t,i)=>t.row===row?[i]:[]);
    if(!ids.length)return '';
    const radius=j?s.separation/100:1;
    const cap=2*44*radius*Math.sin(Math.PI/Math.max(2,ids.length))*.88;
    const orbit=ids.map((id,i)=>{
      const angle=ids.length===1?0:(j?s.innerOffset:s.offset)+360*i/ids.length;
      return '<span class="io-arm" data-index="'+id+'" style="--a:'+angle+'deg">'+
        (s.rays?'<i class="io-line" aria-hidden="true"><i></i></i>':'')+
        '<button class="io-node" type="button" tabindex="-1" aria-label="'+esc(all[id].title)+'" disabled>'+
        '<span class="io-disc"><span class="io-icon" aria-hidden="true">'+graphic(all[id])+'</span></span></button></span>';
    }).join('');
    return '<div class="io-track" data-ring="'+j+'" role="group" aria-label="'+(j?'Inner':'Outer')+
      ' ring. Use Left and Right to browse." style="--radius:'+radius+';--cap:'+cap.toFixed(3)+'cqi">'+orbit+'</div>';
  }).join('');
  const rail='<div class="io-rails"><i></i><i></i><i></i></div>';
  const dial=s.ticks?'<svg class="io-dial" viewBox="0 0 200 100" aria-hidden="true">'+
    '<path d="M5 100a95 95 0 0 1 190 0" pathLength="288" stroke-dasharray=".5 3.5" stroke-width="4"/>'+
    '<path d="M5 100a95 95 0 0 1 190 0" pathLength="288" stroke-dasharray=".7 23.3" stroke-width="10"/></svg>':'';
  const steps=!s.steps?'':stages.map((i,k)=>{
    const group=groups[k];
    if(!group.length)return '';
    const icon=!s.icons?'':s.illustrated?illustration(k):'<svg class="io-outline" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
    return '<button class="io-step" data-step="'+i+'" aria-pressed="false" type="button" disabled>'+
      icon+'<strong>'+esc(s[('title'+i) as `title${typeof i}`])+'</strong>'+
      '<span>'+group.map(id=>esc(all[id].title)).join(' + ')+'</span></button>';
  }).join('');
  const label=s.eyebrow?'<div class="io-badge"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">'+
    '<circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="2.4" fill="currentColor"/><circle cx="15.5" cy="5" r="2.5" stroke="var(--io-ground)" fill="currentColor"/></svg>'+esc(s.badge)+'</div>':'';
  return '<section class="aui-integration-orbit" style="'+esc(style)+'" aria-label="'+esc(s.label)+'"'+(s.followTheme?' data-auto':'')+'>'+
    '<div class="io-inner">'+(s.intro?'<header class="io-intro"><div>'+label+'<h2>'+esc(s.heading)+'</h2></div>'+
      '<div class="io-summary"><p>'+esc(s.body)+'</p><p class="io-message"></p><p class="io-reserve" aria-hidden="true">'+reserve+'</p></div></header>':'')+
    '<div class="io-stage"><div class="io-field"><div class="io-sky">'+
    '<div aria-hidden="true" class="io-guides">'+rail+'<div class="io-shine">'+rail+'</div>'+dial+'</div>'+rings+
    '</div><div class="io-flare"></div><button type="button" class="io-hub" aria-label="Pause orbit" disabled>'+
    '<span>'+(s.hubLogo?'<span class="io-brand"><img draggable="false" alt="" src="'+esc(s.hubLogo)+'"></span>':arclenSymbol)+'</span></button></div><div class="io-horizon"></div></div>'+
    (s.steps&&steps?'<div class="io-steps" role="group" aria-label="Workflow">'+steps+'</div>':'')+
    '<div class="io-status" role="status"></div></div></section>';
}
