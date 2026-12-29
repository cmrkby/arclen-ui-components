import {defaults,resolveSettings,type Settings} from './settings';

export const curves={smooth:'cubic-bezier(.22,1,.36,1)',swift:'cubic-bezier(.16,1,.3,1)',soft:'cubic-bezier(.35,0,.22,1)'};
const escape=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));

export function style(s:Settings){
 const {ground,ink,accent,weight}=s;
 const family={geist:'EditorialGeist,sans-serif',system:'system-ui,sans-serif',serif:'Georgia,serif',mono:'ui-monospace,monospace',inherit:'inherit'}[s.font];
 const vars={
  width:(s.maxWidth||1000)+'px',family,weight,ground,ink,accent,background:s.transparent?'transparent':ground,
  track:s.tracking/1000+'em',measure:s.measure+'ch',leading:s.leading/100,
  muted:s.muted+'%',inactive:s.inactive+'%',line:s.border+'%',ease:curves[s.ease],turn:s.turn*s.motionScale+'ms',
  ...Object.fromEntries((['inset','pad','size','question','phoneSize','body','symbol','row','gap','hover'] as const).map(key=>[key,s[key]+'px']))
 };
 return Object.entries(vars).map(([key,v])=>'--efq-'+key+':'+v).join(';');
}

export function row(title:string,answer:string,index:number){
 return `<section class="efq-row" data-open="true"><h2 class="efq-heading"><button type="button" class="efq-question" disabled aria-expanded="true"><span class="efq-index" aria-hidden="true">${String(index+1).padStart(2,'0')}</span><span class="efq-label">${escape(title)}</span><span class="efq-mark" aria-hidden="true"></span></button></h2><div class="efq-answer" role="region" aria-label="${escape(title)}"><div class="efq-body"><p>${escape(answer)}</p></div></div></section>`;
}

export function render(input:unknown=defaults):string{
 const s=resolveSettings(input);
 return `<div class="efq" data-theme="${s.theme}" data-numbered="${s.numbered}" data-indicator="${s.indicator}" data-edges="${s.edges}" style="${style(s)}"><div class="efq-content"><h2 class="efq-title">${escape(s.heading)}</h2><div class="efq-list">${s.titles.map((q,i)=>row(q,s.descriptions[i],i)).join('')}</div></div></div>`;
}
