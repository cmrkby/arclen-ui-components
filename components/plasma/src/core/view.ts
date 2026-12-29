import {resolveSettings,type Settings} from './settings';
const escape=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');

const mark=`<svg class="pl-mark" viewBox="-32 -32 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55">${Array.from({length:18},(_,i)=>'<ellipse transform="rotate('+i*20+')" cx="16" cy="0" rx="14" ry="6.4"/>').join('')}</svg>`;
const play='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><path d="M3 2.8C3 1.4 4.4.8 5.7 1.5l8.5 5.1c1.2.7 1.2 2.1 0 2.8l-8.5 5.1C4.4 15.2 3 14.6 3 13.2Z" fill="currentColor"/></svg>';
const arrow='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M4 6.5 8 10.4 12 6.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function variables(s:Settings){
 const font=s.googleFont?"'"+s.googleFont+"',PlasmaGeist,sans-serif":{geist:'PlasmaGeist,sans-serif',serif:'Georgia,serif',system:'system-ui,sans-serif',mono:'ui-monospace,monospace',inherit:'inherit'}[s.font];
 return Object.entries({
  ground:s.ground,bg:s.surface==='transparent'?'transparent':s.ground,ink:s.ink,tint:s.color,core:s.single?s.color:s.core,alpha:s.opacity/100,
  size:s.size+'px',phone:s.phoneSize+'px',font,weight:s.weight,tracking:s.tracking/1000+'em',body:s.body+'px',measure:s.measure+'px',
  align:s.align,justify:{left:'flex-start',center:'center',right:'flex-end'}[s.align],offset:s.anchor,space:s.spacing+'px',mark:s.markSize+'px',radius:s.radius+'px',
  fill:s.fill==='stretch'?'100%':'auto',height:s.fill==='stretch'?'100%':s.height+'px',short:s.fill==='stretch'?'100%':s.phoneHeight+'px',
  crop:s.cropX+'%',phonecrop:(s.mobile?s.phoneCrop:s.cropX)+'%',top:s.cropY+'%',photo:1-s.veil/100,
 }).map(([k,v])=>'--pl-'+k+':'+v).join(';');
}
export function photo(s:Settings){
 return s.surface==='photo'&&s.image?`<img class="pl-photo" alt="${escape(s.alt)}" src="${escape(s.image)}">`:'';
}
export function foreground(s:Settings){
 if(s.mode==='none')return '';
 const link=(label:string,url:string,kind:string)=>label&&url?`<a class="pl-btn ${kind}" href="${escape(url)}">${escape(label)}</a>`:'';
 const options=['1','2','3','5','10'].map(n=>`<option value="${n}"${n===s.minutes?' selected':''}>${n} min</option>`).join('');
 const timer=`<button type="button" class="pl-btn pl-start" disabled>${play}<span>${escape(s.begin||'Begin')}</span></button>
 <label class="pl-btn pl-ghost"><span>${s.minutes} min</span>${arrow}<select aria-label="Session length" disabled>${options}</select></label>
 <time role="timer" hidden></time>`;
 return `<div class="pl-stack">${s.mark?mark:''}<h2${s.mode==='breath'?' aria-live="polite" aria-atomic="true"':''}>${escape(s.heading)}</h2>${s.intro?'<p>'+escape(s.intro)+'</p>':''}<div class="pl-controls">${s.mode==='breath'?timer:link(s.action,s.href,'pl-link')+link(s.second,s.secondHref,'pl-ghost')}</div></div>`;
}
export function render(input:unknown={},_id=''){
 const s=resolveSettings(input);
 return `<section class="aui-plasma"${s.fill==='stretch'?' data-stretch':''} style="${variables(s)}"><div class="pl-back">${photo(s)}</div><div aria-hidden="true" class="pl-field"><canvas></canvas></div><div class="pl-stage">${foreground(s)}</div></section>`;
}
