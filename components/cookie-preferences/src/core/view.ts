import type {Settings} from './settings';

const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const icon=(d:string)=>'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
const sliders=icon('M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0');
const chevron=icon('m6 9 6 6 6-6');
const lock=icon('M7 10V7a5 5 0 0 1 10 0v3m-10 0h10q3 0 3 3v5q0 3-3 3H7q-3 0-3-3v-5q0-3 3-3m5 5v1');
const arrow=icon('M5 19 19 5M6 5h13v13');
const line=icon('M12 2a4.5 4.5 0 0 0 4 5 4 4 0 0 0 6 4A10 10 0 1 1 12 2ZM8 8v.4M7 14v.4M12 12v.4M12 18v.4M17 15v.4');
function symbol(s:Settings) {
  if(s.symbol==='none')return '';
  return '<span class="cp-symbol" aria-hidden="true"><span class="cp-biscuit">'+(s.symbol==='line'?line:'')+
    '</span>'+(s.crumbs?'<i></i><i class="cp-bead">'+icon('m6 12 4 4 8-9')+'</i><i></i>':'')+'</span>';
}
function links(s:Settings) {
  return [[s.cookieHref,s.cookieLabel],[s.privacyHref,s.privacyLabel]].filter(([url])=>url)
    .map(([url,label])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+arrow+'</a>').join('');
}
function row(label:string,description:string,control:string) {
  return '<span class="cp-row"><span class="cp-copy"><strong>'+esc(label)+'</strong><span>'+esc(description)+'</span></span>'+control+'</span>';
}
function switchRow(s:Settings,key:'preferences'|'analytics') {
  const info=key==='preferences'?s.preferencesInfo:s.analyticsInfo;
  return '<button type="button" aria-description="'+esc(info)+'" data-action="'+key+'" role="switch" aria-checked="false" aria-label="'+esc(s[key])+'">'+
    row(s[key],info,'<span class="cp-switch" aria-hidden="true"></span>')+'</button>';
}
function style(s:Settings) {
  const fonts={geist:'CookieGeist,system-ui,sans-serif',serif:'Georgia,serif',system:'system-ui,sans-serif',inherit:'inherit'};
  const props={
    ground:s.ground,ink:s.ink,accent:s.accent,tint:s.surface+'%',width:s.width+'px',frame:s.frame+'px',
    radius:s.radius+'px',pad:s.padding+'px',symbol:s.iconSize+'px',heading:s.headingSize+'px',
    size:s.size+'px',weight:s.weight,button:s.buttonHeight+'px',cap:s.buttonRadius+'px',
    leading:s.leading/100,gap:s.buttonGap+'px','icon-gap':s.iconGap+'px',row:s.rowPadding+'px',
    switch:s.switchHeight+'px','switch-radius':{pill:'20px',round:'7px',square:'3px'}[s.switchShape],
    'saved-icon':s.savedIconSize+'px','saved-size':s.savedSize+'px',
    'saved-radius':s.savedRadius+'px','saved-height':s.savedHeight+'px',
    outline:s.outline+'%',muted:s.muted+'%',spread:s.spread/100,delay:s.checkDelay/100,
    speed:s.switchTime+'ms',time:s.duration+'ms',tilt:s.tilt+'deg',
  };
  return Object.entries(props).map(([k,v])=>'--cp-'+k+':'+v).join(';')+';font-family:'+
    (s.googleFont?"'"+s.googleFont+"',"+fonts.geist:fonts[s.font]);
}
function action(name:string,label:string){
  return '<button type="button" data-action="'+name+'"><span>'+esc(label)+'</span></button>';
}
export function markup(s:Settings,interactive=false) {
  const locked='<span class="cp-locked">'+lock+esc(s.locked)+'</span>';
  const items=row(s.essential,s.essentialInfo,locked)+(interactive?switchRow(s,'preferences')+switchRow(s,'analytics')
    :row(s.preferences,s.preferencesInfo,'')+row(s.analytics,s.analyticsInfo,''));
  const summary='<p>'+esc(s.description)+'</p>';
  const policies=links(s);
  const guide='<div class="cp-list">'+items+'</div>';
  const content=interactive?
    '<div class="cp-body"><div class="cp-notice">'+summary+'</div><div class="cp-options" inert>'+guide+'</div></div>'+
    '<div class="cp-actions"><div class="cp-pair">'+action('reject',s.rejectLabel)+action('accept',s.acceptLabel)+'</div>'+action('save',s.saveLabel)+'</div>'
    :summary+'<details><summary>'+esc(s.manageLabel)+chevron+'</summary>'+guide+'</details>';
  const controls='<button type="button" data-action="manage" aria-expanded="false">'+(s.manageIcon?sliders:'')+'<span class="cp-caption"><span>'+esc(s.manageLabel)+'</span><span inert>'+esc(s.cancelLabel)+'</span></span>'+chevron+'</button>';
  const slot=s.symbol==='none'?'':'<span class="cp-slot" aria-hidden="true"></span>';
  const saved='<button type="button" data-action="edit" inert>'+slot+'<span class="cp-result"></span><span class="cp-edit">'+esc(s.editLabel)+'</span></button>';
  return '<div class="aui-cookie-preferences" data-view="notice" data-symbol="'+s.symbol+'" data-buttons="'+s.actionStyle+'"'+
    ' data-layout="'+s.buttonLayout+'" data-align="'+s.alignment+'" data-edit="'+s.editStyle+'" data-depth="'+s.depth+'"'+
    (s.sheen?'':' data-matte')+(s.dividers?'':' data-no-dividers')+(s.showDetails?'':' data-brief')+
    (s.transparent?' data-transparent':'')+(s.followTheme?' data-follow':'')+' style="'+esc(style(s))+'">'+
    '<section class="cp-card" aria-label="'+esc(s.heading)+'">'+symbol(s)+'<div class="cp-full"><div class="cp-inner">'+
    (s.symbol!=='none'||policies?'<div class="cp-top">'+slot+'<div class="cp-links">'+policies+'</div></div>':'')+
    '<h2>'+esc(s.heading)+'</h2>'+content+'</div>'+(interactive?controls:'')+'</div>'+(interactive?saved:'')+'</section>'+
    (interactive?'<span class="cp-status" role="status"></span>':'')+'</div>';
}
