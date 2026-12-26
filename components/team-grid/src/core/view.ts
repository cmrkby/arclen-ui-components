import rae from '../../assets/rae.webp';
import raeB from '../../assets/rae-outtake.webp';
import luca from '../../assets/luca.webp';
import lucaB from '../../assets/luca-outtake.webp';
import mei from '../../assets/mei.webp';
import meiB from '../../assets/mei-outtake.webp';
import {person,resolveSettings,type Settings} from './settings';

const images:Record<string,string|{src:string}>={
  rae,luca,mei,'rae-outtake':raeB,'luca-outtake':lucaB,'mei-outtake':meiB,
};
function source(key:string){
  if(!Object.hasOwn(images,key))return key;
  const img=images[key];
  return typeof img==='string'?img:img.src;
}
const esc=(str:string)=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'","&#39;");
const css=(props:Record<string,string|number>)=>Object.entries(props).map(([key,v])=>'--tg-'+key+':'+v).join(';');
type Photo=NonNullable<ReturnType<typeof person>>['portrait'];
function shot(photo:Photo,second:boolean){
  const {src,alt,crop,phone}=photo;
  if(!src)return '';
  const vars=css({x:crop.x+'%',y:crop.y+'%',zoom:crop.zoom/100,px:phone.x+'%',py:phone.y+'%',pzoom:phone.zoom/100});
  return '<span class="tg-photo'+(second?' tg-second':'')+'" style="'+vars+'">'+
    '<img src="'+esc(source(src))+'" alt="'+esc(alt)+'" width="764" height="1024"'+(second?' aria-hidden="true"':'')+'></span>';
}
const frames='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">'+
  '<rect x="9" y="5.5" width="12" height="15.5" rx="2.6"/><path d="M6.1 17.8a2.6 2.6 0 0 1-2.3-2.3L2.6 5.8A2.6 2.6 0 0 1 4.9 3l6.9-.9a2.6 2.6 0 0 1 2.4 1.1" stroke-linecap="round"/></svg>';
export function variables(s:Settings){
  const fonts={geist:'TeamGeist, system-ui, sans-serif',system:'system-ui, sans-serif',serif:'Georgia,serif',inherit:'inherit'};
  const ratios={classic:'4/5',square:'1',tall:'3/4',film:'2/3'};
  return css({
    font:s.googleFont?"'"+s.googleFont+"',"+fonts.geist:fonts[s.font],ground:s.ground,ink:s.ink,accent:s.accent,
    width:s.width+'px',cols:Math.min(s.slides.length,s.columns),gap:s.gap+'px',radius:s.radius+'px',ratio:ratios[s.ratio],
    heading:s.headingSize+'px',name:s.nameSize+'px',role:s.roleSize+'px',weight:s.weight,inset:s.inset+'px',shade:s.shade/100,
    fade:s.duration+'ms',return:s.exit+'ms',step:s.stagger+'ms',panel:s.panel+'ms',lift:-s.lift+'%',
    ease:s.ease==='film'?'cubic-bezier(.29,.24,.54,1)':s.ease==='snappy'?'cubic-bezier(.16,1,.3,1)':'linear',
  });
}
export function render(input:unknown={}){
  const s=resolveSettings(input),list=s.slides.map(raw=>person(raw)!);
  const second=s.start==='outtake';
  const cards=list.map((p,i)=>{
    const primary=p.portrait.src?p.portrait:p.outtake;
    const pair=!!p.outtake.src&&p.outtake.src!==primary.src;
    const detail=!!(s.profiles&&(p.bio||p.site||p.linkedin));
    const initials=p.name.split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('');
    const action=detail||pair?'<button class="tg-hit" type="button" '+(detail?'aria-expanded="false"':'aria-pressed="'+second+'"')+
      ' aria-label="'+esc(p.name+(detail?', profile':', '+s.outtakes))+'"></button>':'';
    return '<article class="tg-card" style="--tg-i:'+i+'"'+(pair?' data-pair':'')+
      (pair&&second?' data-take':'')+(pair&&p.video?' data-clip="'+esc(p.video)+'"'+
        ' data-speed="'+p.clipSpeed+'" data-in="'+p.trimStart+'" data-out="'+p.trimEnd+'"':'')+'>'+
      '<div class="tg-takes"><span class="tg-initials" aria-hidden="true">'+esc(initials)+'</span>'+shot(primary,false)+(pair?shot(p.outtake,true):'')+
      '</div><span class="tg-wash" aria-hidden="true"></span>'+action+
      '<div class="tg-caption"><div class="tg-row"><div><h3>'+esc(p.name)+'</h3>'+(p.role?'<p>'+esc(p.role)+'</p>':'')+'</div>'+
      (detail?'<span aria-hidden="true" class="tg-plus"></span>':'')+'</div>'+
      (detail?'<div class="tg-bio"><div class="tg-copy">'+(p.bio?'<p>'+esc(p.bio)+'</p>':'')+
       (p.site?'<a href="'+esc(p.site)+'">Website ↗</a>':'')+(p.linkedin?'<a href="'+esc(p.linkedin)+'">LinkedIn ↗</a>':'')+
       '</div></div>':'')+'</div></article>';
  });
  const switcher=s.switcher&&list.some(p=>p.portrait.src&&p.outtake.src&&p.portrait.src!==p.outtake.src);
  return '<section class="aui-team-grid" data-reveal="'+s.reveal+'" style="'+esc(variables(s))+'"'+(s.followTheme?' data-auto':'')+
    (!s.animate?' data-still':'')+'><div class="tg-inner">'+
    '<div class="tg-top"><h2>'+esc(s.heading)+(s.showCount?'<sup>'+String(list.length).padStart(2,'0')+'</sup>':'')+'</h2>'+
    (switcher?'<button type="button" class="tg-switch" aria-pressed="'+second+'">'+frames+
     '<span>'+esc(s.outtakes)+'</span><span>'+esc(s.portraits)+'</span></button>':'')+'</div>'+
    (s.intro?'<p class="tg-intro">'+esc(s.intro)+'</p>':'')+'<div class="tg-grid">'+cards.join('')+'</div></div></section>';
}
