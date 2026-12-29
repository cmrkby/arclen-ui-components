import {resolveSettings,unpack,type Settings,type Topic} from './settings';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const glyphs:Record<string,string>={
 compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM16 8l-2.3 5.7L8 16l2.3-5.7Z',
 audio:'M3 10v4m4.5-8v12M12 3v18m4.5-14v10M21 10v4',
 team:'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M8.5 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7M15.5 4a3.5 3.5 0 0 1 0 7M17 14q5 0 5 6',
 wallet:'M4.5 5h15A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5ZM2 10h20M6 15h4',
 book:'M12 6v14Q8 17 2 18V5q6-1 10 1 4-2 10-1v13q-6-1-10 2',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
 settings:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 0-4 0 2 2 0 1 0 4 0m4 10a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
 chat:'M5 4h14q2 0 2 2v10q0 2-2 2H9l-5 3v-3q-1 0-1-2V6q0-2 2-2Z',
 search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15 15l5 5',
 clear:'M6 6l12 12M18 6 6 18',link:'M5 19 19 5M6 5h13v13',
 chevron:'M5 9l7 7 7-7',arrow:'M4 12h16m-7-7 7 7-7 7'
};
function icon(key:string){
 const strokes=key==='plus'?'<path d="M4 12h16"/><path class="fs-stem" d="M12 4v16"/>':`<path d="${glyphs[key]}"/>`;
 return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linejoin="round" stroke-linecap="round">${strokes}</svg>`;
}
// Separate facets let the support illustration pick up any palette. No SVG
// identifiers, external assets or gradient definitions shared between instances.
const plane=`<svg class="fs-plane" aria-hidden="true" viewBox="0 0 280 105" fill="none" preserveAspectRatio="xMidYMid slice">
 <path class="fs-trail" d="M-4 88C28 66 66 98 91 78C113 61 97 36 84 49C63 70 108 106 166 58" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="3 5"/>
 <circle cx="39" cy="81" r="5.5" stroke="currentColor" opacity=".32"/>
 <circle cx="39" cy="81" r="2" fill="currentColor"/>
 <g class="fs-flight" stroke-linejoin="round">
  <path fill="color-mix(in srgb,currentColor 54%,black)" d="M168 53 182 86 244 15Z"/>
  <path fill="color-mix(in srgb,currentColor 30%,black)" d="M182 86 210 68 187 58Z"/>
  <path fill="color-mix(in srgb,currentColor 66%,white)" d="M119 36 244 15 168 54Z"/>
  <path fill="color-mix(in srgb,currentColor 38%,white)" d="M119 36 244 15 153 48Z"/>
  <path fill="color-mix(in srgb,currentColor 79%,white)" d="M244 15 187 58 222 90Z"/>
  <path fill="currentColor" d="M244 15 205 74 222 90Z"/>
  <path fill="color-mix(in srgb,currentColor 82%,black)" d="M244 15 187 58 182 86Z"/>
  <path stroke="white" stroke-width="1.1" opacity=".68" d="M119 36 244 15 168 54M222 90 187 58 244 15"/>
  <path stroke="currentColor" stroke-width=".8" d="M168 54 182 86 187 58"/>
 </g>
</svg>`;
export function style(s:Settings){
 const family=s.googleFont?"'"+s.googleFont+"',FaqGeist,sans-serif":{geist:'FaqGeist,sans-serif',mono:'ui-monospace,monospace',system:'system-ui,sans-serif',serif:'Georgia,serif',inherit:'inherit'}[s.font];
 const {ink,tile,ground,accent,weight}=s;
 const vars={ink,tile,ground,accent,weight,family,track:s.tracking/1000+'em',muted:s.muted+'%',line:s.border+'%',wash:s.wash+'%',tint:s.tint+'%',power:s.light/100,time:s.duration+'ms',
  ...Object.fromEntries((['width','inset','sidebar','gutter','space','row','radius','gap','pad','size','phoneSize','body','question','reach'] as const).map(k=>[k,s[k]+'px']))};
 return Object.entries(vars).map(([k,v])=>'--fs-'+k+':'+v).join(';');
}
function nav(t:Topic,s:Settings,index:number){
 return `<button class="fs-tab" data-key="${t.id}" type="button" aria-pressed="${index===s.start-1}">${s.icons?icon(t.icon):''}<span>${escape(t.label.trim()||'Untitled topic')}</span>${s.counts?`<small>${t.items.length}</small>`:''}</button>`;
}
function group(t:Topic,s:Settings){
 return `<div class="fs-group" data-group="${t.id}"><h3>${escape(t.label||'Untitled topic')}</h3>${t.items.map((item,i)=>
  `<details class="fs-box" data-item="${item.id}"${!i&&s.first?' open':''}><summary><span>${escape(item.q.trim()||'Untitled question')}</span><span class="fs-icon">${icon(s.indicator)}</span></summary><div class="fs-fold"><p>${escape(item.a)}</p></div></details>`).join('')}</div>`;
}
export function markup(s:Settings){
 const list=unpack(s);
 return `<div class="fs-wrap">
 <header><div>${s.eyebrow?`<span class="fs-kicker">${escape(s.eyebrow)}</span>`:''}<h2>${escape(s.heading||'Frequently asked questions')}</h2>${s.intro?`<p>${escape(s.intro)}</p>`:''}</div>
 ${s.search?`<div class="fs-search">${icon('search')}<input type="search" autocomplete="off" spellcheck="false" maxlength="180" aria-label="Search questions" placeholder="${escape(s.placeholder)}"/><button type="button" aria-label="Clear search" hidden>${icon('clear')}</button></div>`:''}</header>
 <div class="fs-layout">
 <div role="group" aria-label="Topics" class="fs-topics">${list.map((t,i)=>nav(t,s,i)).join('')}</div>
 <div class="fs-answers"><span class="fs-status" role="status" aria-live="polite"></span>${list.map(t=>group(t,s)).join('')}</div>
 ${s.support?`<aside class="fs-box">${s.art?plane:''}<div><h3>${escape(s.help)}</h3>${s.note?`<p>${escape(s.note)}</p>`:''}${s.contact&&s.href?`<a href="${escape(s.href)}">${escape(s.contact)}${icon('link')}</a>`:''}</div></aside>`:''}
 </div></div>`;
}
export function render(input:unknown={}){
 const s=resolveSettings(input);
 return `<section class="aui-faq-spotlight" data-surface="${s.surface}" data-indicator="${s.indicator}" data-rails="${s.rails}" style="${escape(style(s))}">${markup(s)}</section>`;
}
