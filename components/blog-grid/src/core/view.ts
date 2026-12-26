import dawn from '../../assets/dawn.webp';
import dawnNear from '../../assets/dawn-near.webp';
import crane from '../../assets/crane.webp';
import craneNear from '../../assets/crane-near.webp';
import lake from '../../assets/lake.webp';
import lakeNear from '../../assets/lake-near.webp';
import {post,resolveSettings,type Settings} from './settings';

const assets:Record<string,string|{src:string}>={dawn,crane,lake,dawnNear,craneNear,lakeNear};
function imageUrl(key:string){
  if(!Object.hasOwn(assets,key))return key;
  const file=assets[key];
  return typeof file==='string'?file:file.src;
}
const escape=(str:string)=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'","&#39;");
const css=(vars:Record<string,number|string>)=>Object.entries(vars).map(([k,v])=>'--bg-'+k+':'+v).join(';');
const paths={
  arrow:'M4 16 16 4M5 4h11v11',right:'M2 10h16m-7-7 7 7-7 7',back:'M18 10H2m7-7-7 7 7 7',
  cards:'M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z',list:'M2 4h16M2 10h16M2 16h16',
};
function icon(name:keyof typeof paths){
  return '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">'+
    '<path d="'+paths[name]+'" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
type Article=NonNullable<ReturnType<typeof post>>;
function cover(p:Article){
  const {src,alt,crop,phone}=p;
  const vars=css({origin:crop.x+'% '+crop.y+'%',scale:crop.zoom/100,phone:phone.x+'% '+phone.y+'%',mobile:phone.zoom/100});
  const near=Object.hasOwn(assets,src+'Near')?
    '<span class="bg-near" aria-hidden="true"><img alt="" src="'+escape(imageUrl(src+'Near'))+'" width="840" height="672"></span>':'';
  return '<span class="bg-cover" style="'+vars+'"><span class="bg-art">'+
    (src?'<img src="'+escape(imageUrl(src))+'" alt="'+escape(alt)+'" width="1200" height="960">':'')+'</span>'+near+'</span>';
}
function meta(p:Article,s:Settings){
  if(!s.meta||(!p.category&&!p.date))return '';
  return '<span class="bg-meta">'+[p.category,p.date].filter(Boolean).map(text=>'<span>'+escape(text)+'</span>').join('')+'</span>';
}
function card(p:Article,s:Settings){
  const inner=cover(p)+'<span class="bg-copy">'+meta(p,s)+'<span class="bg-name">'+escape(p.title)+'</span></span>'+
    '<span class="bg-arrow">'+icon('arrow')+'</span>';
  // Native disclosures keep the stories readable when JS is unavailable.
  if(!p.body&&!p.href)return '<article class="bg-card"><div class="bg-hit">'+cover(p)+'<span class="bg-copy">'+meta(p,s)+'<span class="bg-name">'+escape(p.title)+'</span></span></div></article>';
  const link=p.href?'<a class="bg-hit" href="'+escape(p.href)+'">'+inner+'</a>':
    '<details><summary class="bg-hit">'+inner+'</summary><div class="bg-text">'+escape(p.body)+'</div></details>';
  return '<article class="bg-card">'+link+'</article>';
}
export function reader(s:Settings,i:number){
  const p=post(s.slides[i])!;
  const more=s.slides.some((raw,j)=>{
    const item=post(raw)!;
    return i!==j&&(item.href||item.body);
  });
  const next=more?'<button type="button" data-next>'+escape(s.next)+icon('right')+'</button>':'';
  const paragraphs=p.body.split(/\n\s*\n/).filter(Boolean).map(t=>'<p>'+escape(t)+'</p>').join('');
  return cover(p)+'<div class="bg-story"><button type="button" data-back>'+icon('back')+escape(s.back)+'</button>'+
    meta(p,s)+'<h2 tabindex="-1">'+escape(p.title)+'</h2><div class="bg-text">'+paragraphs+'</div>'+next+'</div>';
}
export function variables(s:Settings){
  const fonts={geist:'BlogGeist, system-ui, sans-serif',system:'system-ui, sans-serif',serif:'Georgia,serif',inherit:'inherit'};
  const ratios={classic:'4/3',wide:'16/10',square:'1',tall:'4/5'};
  return css({
    font:s.googleFont?"'"+s.googleFont+"',"+fonts.geist:fonts[s.font],ground:s.ground,ink:s.ink,accent:s.accent,
    width:s.width+'px',gap:s.gap+'px',radius:s.radius+'px',padding:s.padding+'px',inset:s.inset+'px',
    ratio:ratios[s.ratio],heading:s.headingSize+'px',title:s.titleSize+'px',weight:s.weight,cols:Math.min(3,s.slides.length),
    reach:s.reach+'px',strength:s.light?s.strength/100:0,
  });
}
const bell='<svg class="bg-bell" width="16" height="16" viewBox="0 0 20 20" fill="currentColor" focusable="false">'+
  '<path class="bg-clapper" d="M7.35 16.15h5.3a2.65 2.65 0 0 1-5.3 0Z"/>'+
  '<g class="bg-shell">'+
  '<path d="M8.65 2.75V2a1.35 1.35 0 0 1 2.7 0v.75c2.8.57 4.47 2.69 4.67 5.84.14 2.2.77 3.02 1.41 3.9.69.95.16 2.16-1.09 2.16H3.66c-1.25 0-1.78-1.21-1.09-2.16.64-.88 1.27-1.7 1.41-3.9.2-3.15 1.87-5.27 4.67-5.84Z"/>'+
  '<path class="bg-glint" d="M4.75 9.35c.03-3.69 2.19-5.85 5.24-5.85-2.35.93-3.09 3.09-3.45 5.42-.22 1.46-1.8 1.66-1.79.43Z"/>'+
  '</g></svg>';
function eyebrow(s:Settings){
  if(!s.eyebrow)return '';
  const titleCase=s.label.replace(/(^|[\s·—–\-/])\p{L}/gu,match=>match.toUpperCase());
  const graphic=s.eyebrowStyle==='bell'?bell:'<span class="bg-orb"></span>'+
    (s.eyebrowStyle==='horizon'?'<span class="bg-water"></span>':'');
  const mark=s.eyebrowStyle==='original'?'':'<span class="bg-mark" aria-hidden="true">'+graphic+'</span>';
  return '<div class="bg-label" data-eyebrow="'+s.eyebrowStyle+'"'+(s.eyebrowIdle?' data-idle':'')+'>'+
    '<span class="bg-field" aria-hidden="true"></span>'+mark+'<span class="bg-caption">'+escape(titleCase)+'</span></div>';
}
export function render(input:unknown={}){
  const s=resolveSettings(input);
  const label=eyebrow(s);
  const toggle=s.switcher?'<button type="button" class="bg-toggle" hidden><span>'+icon('list')+'Index</span><span>'+icon('cards')+'Grid</span></button>':'';
  const archive=s.archive?'<a class="bg-archive" href="'+escape(s.archive)+'">'+escape(s.archiveLabel)+icon('arrow')+'</a>':'';
  return '<section class="aui-blog-grid" data-view="'+s.view+'" style="'+escape(variables(s))+'"'+
    (s.frame?' data-frame':'')+(s.rails?' data-rails':'')+(s.followTheme?' data-auto':'')+'>'+
    '<div class="bg-inner"><div class="bg-main"><header><div>'+label+'<h2>'+escape(s.heading)+'</h2></div>'+
    '<div class="bg-actions">'+toggle+archive+'</div></header><div class="bg-cards">'+s.slides.map(row=>card(post(row)!,s)).join('')+
    '</div></div><article class="bg-reader" data-side="'+s.readerSide+'" hidden></article></div></section>';
}
