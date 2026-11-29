import manifest from '../../component.json';

type Typeface='inter'|'system'|'serif'|'mono';
const fonts:Record<Typeface,string>={
  inter:'"Afterglow Inter",Arial,sans-serif',system:'system-ui,sans-serif',serif:'Georgia,serif',mono:'ui-monospace,monospace'
};
export interface Settings {
  wordmarkMode:'arclen'|'text'; wordScale:number;
  tagline:string; showBrandMark:boolean; showCopyright:boolean;
  haloX:number; haloY:number; haloWidth:number; haloHeight:number; haloBlur:number; haloFade:number;
  spillStrength:number; spillDepth:number; beamBlur:number; beamGrain:number; lineOpacity:number; lineThickness:number;
  beamPalette:'halo'|'custom'; beamStart:string; beamEnd:string;
  pointerTint:'halo'|'custom'; pointerColor:string; pointerRadius:number; pointerStrength:number; edgeRadius:number; edgeStrength:number;
  letterRadius:number; letterStrength:number; pointerFade:number;
  textFont:Typeface; wordFont:Typeface; linkSize:number; headingSize:number; headingWeight:number; brandSize:number; taglineSize:number; railSize:number;
  wordWeight:number; wordTracking:number;
  haloEntryMs:number; haloDelay:number; wordEntryMs:number; wordDelay:number; wordRise:number; wordBlur:number;
  driftPeriod:number; driftDistance:number; breathPeriod:number;
  brand:string; wordmark:string; homeUrl:string; copyright:string;
  links:string[]; legalLinks:string[];
  background:string; surface:string; ink:string; muted:string; accent:string; flame:string;
  radius:number; maxWidth:number; inset:number; spaceAbove:number; linkGap:number;
  wordmarkInk:number; glow:number; grain:number; speed:number;
  entrance:boolean; drift:boolean; spotlight:boolean;
}
export const defaults=Object.fromEntries(manifest.settings.map(field=>[field.key,field.default])) as unknown as Settings;

const escapes:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>escapes[c]);
function safeUrl(raw:string) {
  if(!raw || /[\s\\\x00-\x1f\x7f<>"']/.test(raw) || raw.startsWith('//'))return '';
  if(/^(?:[#/?]|\.\.?\/)/.test(raw))return raw;
  try {
    const value=new URL(raw);
    if((value.protocol==='https:'||value.protocol==='http:')&&!value.username&&!value.password)return value.href;
    if(value.protocol==='mailto:'&&value.pathname.includes('@'))return value.href;
  } catch { return ''; }
  return '';
}
export function resolveSettings(input:unknown={}):Settings {
  const source=input && typeof input==='object'?input as Record<string,unknown>:{};
  const result:Record<string,unknown>={};
  for(const spec of manifest.settings){
    const value=source[spec.key];
    let resolved:unknown=spec.default;
    if(spec.kind==='text' && typeof value==='string' && value.trim())resolved=value.trim().slice(0,spec.maxLength);
    if(spec.key==='homeUrl' && typeof resolved==='string')resolved=safeUrl(resolved)||defaults.homeUrl;
    if(spec.kind==='number' && typeof value==='number' && Number.isFinite(value))resolved=Math.min(spec.max!,Math.max(spec.min!,Math.round(value/spec.step!)*spec.step!));
    if(spec.kind==='select' && spec.options?.some(option=>option.value===value))resolved=value;
    if(spec.kind==='boolean' && typeof value==='boolean')resolved=value;
    if(spec.kind==='color' && typeof value==='string' && /^#[\da-f]{6}$/i.test(value))resolved=value;
    if(spec.kind==='string-list' && Array.isArray(value))resolved=value.filter((item):item is string=>typeof item==='string').slice(0,spec.maxItems).map(item=>item.slice(0,spec.maxItemLength));
    result[spec.key]=Array.isArray(resolved)?[...resolved]:resolved;
  }
  // Older installs stored only the wordmark string; keep their chosen lettering.
  if(source.wordmarkMode===undefined && typeof source.wordmark==='string' && source.wordmark.trim() && source.wordmark.trim()!==defaults.wordmark)result.wordmarkMode='text';
  return result as unknown as Settings;
}
type Entry={label:string;href:string};
function navigation(rows:string[],grouped:boolean) {
  const groups=new Map<string,Entry[]>();
  for(const row of rows){
    const parts=row.split('|').map(value=>value.trim());
    const group=grouped?parts.shift():'Legal';
    if(!group || parts.length!==2 || !parts[0])continue;
    const href=safeUrl(parts[1]);
    if(!href)continue;
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group)!.push({label:parts[0],href});
  }
  return groups;
}
const socialMarks = new Map([
  ['x.com','<path fill="currentColor" d="M3 3h5.4l5 6.7L19.3 3H22l-7.3 8.3L22 21h-5.5l-5.6-7.4L4.4 21H1.7l8-9.1L3 3Zm3.5 1.8 10.9 14.4h1.7L8.2 4.8Z"/>'],
  ['linkedin.com','<rect x="2" y="2" width="20" height="20" rx="2" fill="currentColor"/><path fill="var(--ag-surface)" d="M5 9h3v10H5zm4.8 0h2.9v1.4c.7-1.1 1.7-1.7 3.2-1.7 2.5 0 3.6 1.5 3.6 4.4V19h-3v-5.4c0-1.5-.4-2.3-1.7-2.3-1.4 0-2 1-2 2.5V19h-3z"/><circle cx="6.5" cy="6" r="1.6" fill="var(--ag-surface)"/>'],
  ['instagram.com','<g fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/></g><circle cx="17.6" cy="6.7" r="1.2" fill="currentColor"/>'],
  ['github.com','<path fill="currentColor" d="M2.01001 12.3802C2.01001 14.5902 2.78002 16.6902 4.00002 18.3502C5.44002 20.2302 7.54001 21.3302 8.64001 21.7802V21.0102C8.64001 21.0102 8.64002 19.2402 9.63002 17.7002C7.42002 17.5902 5.65001 15.4902 5.65001 13.0602C5.65001 12.1802 5.98001 11.4002 6.53001 10.7402L6.64001 7.51021C6.64001 7.51021 7.20002 7.71021 7.74002 7.87021C8.34002 8.04021 10.06 8.75021 10.06 8.75021C10.72 8.64021 11.39 8.53021 12.16 8.53021C12.93 8.53021 13.6 8.64021 14.26 8.75021L16.25 7.76021C16.8 7.54021 17.35 7.30022 17.35 7.30022L17.46 10.6302C18.01 11.2902 18.34 12.1802 18.34 12.9502C18.34 15.3802 16.57 17.3702 14.36 17.5902C15.35 19.1402 15.35 20.9002 15.35 20.9002V21.6702C16.45 21.2302 18.55 20.1202 19.99 18.2402C21.21 16.6902 21.98 14.4802 21.98 12.2702C21.98 6.70422 17.5423 2.22021 11.93 2.22021C6.40083 2.22021 2.01001 7.0285 2.01001 12.3802Z"/>'],
  ['youtube.com','<path fill="currentColor" fill-rule="evenodd" d="M12 4.5c3.6 0 7.6.2 8.8 1.2C22 6.8 22.3 9 22.3 12s-.3 5.2-1.5 6.3c-1.2 1-5.2 1.2-8.8 1.2s-7.6-.2-8.8-1.2C2 17.2 1.7 15 1.7 12s.3-5.2 1.5-6.3C4.4 4.7 8.4 4.5 12 4.5Zm-2.2 4.1v6.8l5.8-3.4z"/>'],
]);
function socialIcon(href:string) {
  if(!/^https?:/.test(href))return '';
  const mark=socialMarks.get(new URL(href).hostname.replace(/^www\./,''));
  return mark ? `<svg class="ag-social-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${mark}</svg>` : '';
}
function items(entries:Entry[]) {
  return entries.map(item=>`<li><a class="ag-link" href="${esc(item.href)}"><span>${socialIcon(item.href)}${esc(item.label)}</span></a></li>`).join('');
}
function style(s:Settings,columns:number){
  const timing=100/s.speed;
  const variables={
    bg:s.background,surface:s.surface,ink:s.ink,muted:s.muted,core:s.accent,flame:s.flame,radius:s.radius+'px',width:s.maxWidth+'px',
    inset:s.inset/100,top:s.spaceAbove+'px',gap:s.linkGap+'px',cols:Math.min(5,Math.max(1,columns)),
    'word-ink':s.wordmarkInk+'%',grain:s.grain/100,glow:Math.min(1,s.glow/100),'glow-brightness':Math.max(1,s.glow/100),
    'halo-x':s.haloX+'%','halo-y':s.haloY+'%','halo-w':s.haloWidth+'%','halo-h':s.haloHeight+'%','halo-blur':s.haloBlur+'px','halo-fade':s.haloFade+'%',
    'beam-start':s.beamPalette==='custom'?s.beamStart:s.accent,'beam-end':s.beamPalette==='custom'?s.beamEnd:s.flame,
    'spill-strength':s.spillStrength/100,'spill-depth':s.spillDepth+'px','beam-blur':s.beamBlur+'px','beam-grain':s.beamGrain/100,
    'line-opacity':s.lineOpacity+'%','line-thickness':s.lineThickness+'px',
    'pointer-ink':s.pointerTint==='custom'?s.pointerColor:s.ink,'pointer-core':s.pointerTint==='custom'?s.pointerColor:s.accent,
    'pointer-flame':s.pointerTint==='custom'?s.pointerColor:s.flame,'pointer-radius':s.pointerRadius+'px','pointer-strength':s.pointerStrength+'%',
    'edge-radius':s.edgeRadius+'px','edge-strength':s.edgeStrength/100,'letter-radius':s.letterRadius/100+'em',
    'letter-strength':s.letterStrength/100,'pointer-fade':s.pointerFade+'ms',
    'text-font':fonts[s.textFont],'word-font':fonts[s.wordFont],'link-size':s.linkSize+'px','heading-size':s.headingSize+'px',
    'heading-weight':s.headingWeight,'brand-size':s.brandSize+'px','tagline-size':s.taglineSize+'px','rail-size':s.railSize+'px',
    'word-scale':s.wordScale+'%','word-weight':s.wordWeight,'word-tracking':s.wordTracking/100+'em',
    'halo-entry':s.haloEntryMs*timing+'ms','halo-delay':s.haloDelay+'ms','word-entry':s.wordEntryMs*timing+'ms','word-delay':s.wordDelay+'ms',
    'word-rise':s.wordRise+'%','word-blur':s.wordBlur+'px','drift-period':s.driftPeriod+'s','drift-distance':s.driftDistance/100,
    'breath-period':s.breathPeriod+'s',
  };
  return Object.entries(variables).map(([key,value])=>`--ag-${key}:${value}`).join(';');
}
export function render(input:unknown={}){
  const s=resolveSettings(input),groups=navigation(s.links,true),legal=navigation(s.legalLinks,false).get('Legal')??[];
  const sections=Array.from(groups,([title,links])=>`<section><h2>${esc(title)}</h2><ul>${items(links)}</ul></section>`).join('');
  const brandLabel=s.brand.toLowerCase()==='arclen'
    ? '<span class="ag-brand-wordmark" role="img" aria-label="Arclen"></span>'
    : esc(s.brand);
  const logo=s.wordmarkMode==='arclen';
  const name=logo?'':esc(s.wordmark);
  const wordmark=`<div class="ag-wordbox" data-art="${s.wordmarkMode}"><a class="ag-word" aria-label="${esc(s.brand)} home" href="${esc(s.homeUrl)}"><span aria-hidden="true">${name}</span><span class="ag-lit" aria-hidden="true">${name}</span></a>${logo?'':`<span class="ag-measure" aria-hidden="true">${name}</span>`}</div>`;
  return `<footer class="ag-footer" style="${esc(style(s,groups.size))}" data-drift="${s.drift}" data-spotlight="${s.spotlight}"><div class="ag-light" aria-hidden="true"><div class="ag-halo"></div></div><div class="ag-shell"><div class="ag-card"><div class="ag-light-line" aria-hidden="true"></div><nav class="ag-grid" aria-label="Footer navigation"><div class="ag-identity"><a class="ag-brand" href="${esc(s.homeUrl)}">${s.showBrandMark?'<i aria-hidden="true">✦</i>':''}${brandLabel}</a>${s.tagline?`<p class="ag-tagline">${esc(s.tagline)}</p>`:''}</div>${sections}</nav>${s.showCopyright||legal.length?`<div class="ag-rail">${s.showCopyright?`<span>${esc(s.copyright)}</span>`: ''}${legal.length?`<nav aria-label="Legal"><ul>${items(legal)}</ul></nav>`:''}</div>`:''}${wordmark}</div></div></footer>`;
}
export function mount(host:HTMLElement,input:unknown={}){
  let settings=resolveSettings(input),paused=false,visible=true,destroyed=false;
  const view=host.ownerDocument.defaultView!;
  const media=view.matchMedia?.('(prefers-reduced-motion: reduce)');
  const events=new AbortController(), signal=events.signal;
  let root:HTMLElement,card:HTMLElement,box:HTMLElement,word:HTMLElement,measure:HTMLElement|null;
  let reveal:IntersectionObserver|undefined,visibility:IntersectionObserver|undefined,resize:ResizeObserver|undefined;
  let seenGlow=false,seenWord=false;
  function fit(){
    if(destroyed||!box.clientWidth)return;
    if(!measure){
      // Scale the spotlight radius with the SVG's intrinsic height.
      word.style.fontSize=word.clientWidth*(163.5/640.67)+'px';
      return;
    }
    if(!measure.offsetWidth)return;
    word.style.fontSize=Math.max(12,Math.round(box.clientWidth*(settings.wordScale/100)/measure.offsetWidth*200*.995*10)/10)+'px';
  }
  function sync(){
    root.toggleAttribute('data-paused',paused||!visible||host.ownerDocument.hidden);
    const immediate=paused||!settings.entrance||media?.matches;
    root.toggleAttribute('data-glow-pending',!seenGlow&&!immediate);
    root.toggleAttribute('data-word-pending',!seenWord&&!immediate);
  }
  function bind(){
    root=host.querySelector('.ag-footer')!;card=root.querySelector('.ag-card')!;box=root.querySelector('.ag-wordbox')!;word=root.querySelector('.ag-word')!;measure=root.querySelector('.ag-measure');
    resize?.disconnect();reveal?.disconnect();visibility?.disconnect();
    fit();
    if(typeof ResizeObserver!=='undefined'){resize=new ResizeObserver(fit);resize.observe(box);if(measure)resize.observe(measure);}
    if(typeof IntersectionObserver!=='undefined'){
      reveal=new IntersectionObserver(entries=>{
        for(const item of entries){
          if(item.target===root&&item.isIntersecting){seenGlow=true;reveal?.unobserve(root);}
          if(item.target===box&&item.isIntersecting&&item.intersectionRatio>=.25){seenWord=true;reveal?.unobserve(box);}
        }
        sync();
      },{threshold:[0,.25]});reveal.observe(root);reveal.observe(box);
      visibility=new IntersectionObserver(entries=>{visible=entries.some(entry=>entry.isIntersecting);sync();});visibility.observe(root);
    }else {seenGlow=true;seenWord=true;}
    sync();
  }
  host.innerHTML=render(settings);bind();
  host.ownerDocument.fonts?.ready.then(fit);
  function point(e:PointerEvent){
    if(!settings.spotlight || paused || !visible || media?.matches || e.pointerType==='touch' || !(e.target instanceof Node) || !card.contains(e.target)){card.removeAttribute('data-lit');return;}
    const rect=card.getBoundingClientRect(),wordRect=word.getBoundingClientRect();
    if(!rect.width)return;
    const scale=card.offsetWidth/rect.width;
    card.style.setProperty('--ag-x',(e.clientX-rect.left)*scale+'px');card.style.setProperty('--ag-y',(e.clientY-rect.top)*scale+'px');
    word.style.setProperty('--ag-wx',(e.clientX-wordRect.left)*scale+'px');word.style.setProperty('--ag-wy',(e.clientY-wordRect.top)*scale+'px');
    card.setAttribute('data-lit','');
  }
  host.addEventListener('pointermove',point,{signal});
  host.addEventListener('pointerleave',()=>card.removeAttribute('data-lit'),{signal});
  media?.addEventListener('change',sync);host.ownerDocument.addEventListener('visibilitychange',sync,{signal});view.addEventListener('resize',fit,{signal});
  return {
    update(input:unknown){
      if(destroyed)return;
      const next=resolveSettings(input);
      const contentChanged=['brand','homeUrl','wordmark','wordmarkMode','copyright','tagline','showCopyright','showBrandMark','links','legalLinks'].some(key=>JSON.stringify(next[key as keyof Settings])!==JSON.stringify(settings[key as keyof Settings]));
      settings=next;
      if(contentChanged){host.innerHTML=render(settings);bind();}
      else {root.style.cssText=style(settings,root.querySelectorAll('.ag-grid section').length);root.dataset.drift=String(settings.drift);root.dataset.spotlight=String(settings.spotlight);fit();sync();}
    },
    replay(){
      if(destroyed||paused||!settings.entrance||media?.matches)return;
      reveal?.disconnect();
      seenGlow=false;seenWord=false;
      root.setAttribute('data-rewind','');
      sync();
      // Commit the starting pose before restoring the entrance transitions.
      void word.offsetWidth;
      root.removeAttribute('data-rewind');
      if(reveal){reveal.observe(root);reveal.observe(box);}
      else {seenGlow=true;seenWord=true;sync();}
    },
    pause(){if(!destroyed){paused=true;card.removeAttribute('data-lit');sync();}},
    resume(){if(!destroyed){paused=false;sync();}},
    destroy(){destroyed=true;events.abort();media?.removeEventListener('change',sync);resize?.disconnect();reveal?.disconnect();visibility?.disconnect();host.replaceChildren();}
  };
}
