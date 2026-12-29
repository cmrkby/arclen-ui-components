import {indexGroup,searchTerms} from './search';
import {resolveSettings,unpack} from './settings';
import {markup,render,style} from './view';
export {defaults,resolveSettings,type Settings} from './settings';
export {render};

const easing='cubic-bezier(.22,.86,.25,1)';
export function mount(host:HTMLElement,input:unknown={}){
 let s=resolveSettings(input);
 const doc=host.ownerDocument,win=doc.defaultView!;
 if(!host.querySelector(':scope > .aui-faq-spotlight'))host.innerHTML=render(s);
 const root=host.querySelector<HTMLElement>(':scope > .aui-faq-spotlight')!;
 const all=<T extends HTMLElement=HTMLElement>(selector:string)=>Array.from(root.querySelectorAll<T>(selector));
 const search=()=>root.querySelector<HTMLInputElement>('input');
 const reduce=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 const fine=win.matchMedia?.('(hover: hover) and (pointer: fine)');
 let topics=unpack(s),active=topics[s.start-1].id,query='',paused=false,dead=false,inView=true;
 let font:HTMLLinkElement|undefined;
 const canMove=()=>!dead&&!paused&&inView&&!doc.hidden&&!reduce?.matches;
 const folds=new Map<HTMLDetailsElement,Animation>();
 const enters=new Map<HTMLElement,Animation>();
 const isOpen=(el:HTMLDetailsElement)=>el.open&&!el.hasAttribute('data-closing');
 const finish=(el:HTMLDetailsElement)=>{
  el.open=isOpen(el);el.removeAttribute('data-closing');
  const anim=folds.get(el);folds.delete(el);anim?.cancel();
 };
 function settle(){
  folds.forEach((_,el)=>finish(el));
  enters.forEach(anim=>anim.cancel());enters.clear();
 }
 function toggle(el:HTMLDetailsElement,open:boolean){
  if(open===isOpen(el))return;
  const panel=el.querySelector<HTMLElement>('.fs-fold')!;
  const start=el.open?panel.getBoundingClientRect().height:0;
  const opacity=el.open?Number(win.getComputedStyle(panel).opacity):0;
  folds.get(el)?.cancel();folds.delete(el);
  el.open=true;el.toggleAttribute('data-closing',!open);
  el.querySelector('summary')!.setAttribute('aria-expanded',String(open));
  if(!canMove()||!s.animate||!panel.animate){finish(el);return}
  const end=open?panel.scrollHeight:0;
  const anim=panel.animate([{height:start+'px',opacity},{height:end+'px',opacity:open?1:0}],
   {duration:s.duration*(open?1:.75),easing});
  folds.set(el,anim);
  anim.onfinish=()=>{if(folds.get(el)===anim)finish(el)};
 }
 let groups=all('.fs-group').map(indexGroup);
 let boxes:HTMLElement[]=[];
 function apply(switching=false){
  settle();clearLight();
  const terms=searchTerms(query),filter=terms.length>0;
  const highlights=s.highlight?terms:[];
  const keys=all<HTMLButtonElement>('.fs-tab');
  keys.forEach(tab=>tab.setAttribute('aria-pressed',String(!filter&&tab.dataset.key===active)));
  const clear=root.querySelector<HTMLButtonElement>('.fs-search button');
  if(clear)clear.hidden=!query;
  root.toggleAttribute('data-filter',filter);
  let count=0;
  groups.forEach(({group,title,rows})=>{
   const use=group.dataset.group===active;
   let n=0;
   for(const {row,key,paint} of rows){
    const match=filter?terms.every(term=>key.includes(term)):use;
    const hidden=!match;
    if(row.hidden!==hidden)row.hidden=hidden;
    paint(match?highlights:[]);
    if(!match)continue;
    if(switching&&canMove()&&s.animate&&row.animate){
     const anim=row.animate([{opacity:.25,transform:'translateY('+s.lift+'px)'},{opacity:1,transform:'none'}],
      {duration:s.switchTime,delay:Math.min(n*s.stagger,150),fill:'backwards',easing});
     enters.set(row,anim);anim.onfinish=()=>{if(enters.get(row)===anim)enters.delete(row)};
    }
    n++;
   }
   title.paint(n?highlights:[]);
   group.hidden=!n;count+=n;
  });
  boxes=all('.fs-group:not([hidden]) details:not([hidden]),aside,.fs-tab[aria-pressed=true]');
  root.querySelector('.fs-status')!.textContent=filter?(count?count+' '+(count===1?'result':'results'):s.empty):'';
 }
 function pick(key:string){
  if(key===active&&!query)return;
  const changed=active!==key;
  active=key;query='';
  const field=search();if(field)field.value='';
  if(changed&&!s.remember){
   settle();
   const group=all('.fs-group').find(g=>g.dataset.group===key)!;
   group.querySelectorAll('details').forEach((d,i)=>{d.open=s.first&&i===0;d.querySelector('summary')!.removeAttribute('aria-expanded')});
  }
  apply(changed);
 }
 function click(e:MouseEvent){
  const target=e.target as Element;
  const tab=target.closest<HTMLButtonElement>('.fs-tab');
  if(tab){pick(tab.dataset.key!);return}
  if(target.closest('.fs-search button')){pick(active);search()?.focus({preventScroll:true});return}
  const row=target.closest<HTMLDetailsElement>('details');
  if(!row||!target.closest('summary'))return;
  e.preventDefault();
  const opening=!isOpen(row);
  if(opening&&!s.multiple){
   row.parentElement!.querySelectorAll('details[open]').forEach(el=>toggle(el as HTMLDetailsElement,false));
  }
  toggle(row,opening);
 }
 function keyboard(e:KeyboardEvent){
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
  if(e.key==='Escape'&&query){e.preventDefault();pick(active);search()?.focus({preventScroll:true});return}
  const target=e.target as HTMLElement;
  if(!target.matches('.fs-tab,summary'))return;
  const tab=target.matches('.fs-tab');
  const keys=all(tab?'.fs-tab':'.fs-group:not([hidden]) details:not([hidden]) summary');
  const delta=({ArrowDown:1,ArrowUp:-1,ArrowLeft:-1,ArrowRight:1} as Record<string,number>)[e.key];
  if(!delta&&e.key!=='Home'&&e.key!=='End')return;
  if(!tab&&['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();
  const next=keys[e.key==='Home'?0:e.key==='End'?keys.length-1:(keys.indexOf(target)+delta+keys.length)%keys.length];
  next.focus();if(tab)pick(next.dataset.key!);
 }
 const filter=()=>{query=search()?.value??'';apply()};

 // Coalesce pointer samples. Read all rectangles before writing the nearby
 // borders and never run a frame loop when the cursor is stationary.
 let frame=0,px=0,py=0;
 let lit=new Set<HTMLElement>();
 function clearLight(){
  if(frame)win.cancelAnimationFrame(frame);frame=0;
  lit.forEach(node=>node.removeAttribute('data-lit'));lit.clear();
 }
 function shine(){
  frame=0;
  const next=new Set<HTMLElement>();
  const rects=boxes.map(el=>el.getBoundingClientRect());
  boxes.forEach((node,i)=>{
   const r=rects[i],x=px-r.left,y=py-r.top;
   if(x < -s.reach||x>r.width+s.reach||y < -s.reach||y>r.height+s.reach)return;
   node.style.setProperty('--fs-x',Math.round(x)+'px');node.style.setProperty('--fs-y',Math.round(y)+'px');
   if(!lit.has(node))node.setAttribute('data-lit','');
   next.add(node);
  });
  lit.forEach(node=>{if(!next.has(node))node.removeAttribute('data-lit')});lit=next;
 }
 function point(e:PointerEvent){
  if(!canMove()||!s.spot||!fine?.matches||e.pointerType!=='mouse')return;
  px=e.clientX;py=e.clientY;
  if(!frame)frame=win.requestAnimationFrame(shine);
 }
 function motion(){
  root.toggleAttribute('data-still',!s.animate||!canMove());
  if(!canMove()||!s.animate)settle();
  clearLight();
 }
 function configure(){
  root.style.cssText=style(s);
  Object.assign(root.dataset,{live:'',indicator:s.indicator,surface:s.surface,rails:String(s.rails)});
  if((font?.dataset.family||'')!==s.googleFont){
   font?.remove();font=undefined;
   if(s.googleFont){
    font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=s.googleFont;
    font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
    doc.head.append(font);
   }
  }
  motion();
 }
 const observe=win.IntersectionObserver?new win.IntersectionObserver(([entry])=>{if(!dead){inView=entry.isIntersecting;motion()}}):null;
 const events=new win.AbortController(),opts={signal:events.signal};
 root.addEventListener('click',click,opts);root.addEventListener('input',filter,opts);
 root.addEventListener('keydown',keyboard,opts);root.addEventListener('pointermove',point,{...opts,passive:true});
 root.addEventListener('pointerleave',clearLight,opts);root.addEventListener('pointercancel',clearLight,opts);
 win.addEventListener('scroll',clearLight,{...opts,passive:true,capture:true});
 win.addEventListener('blur',clearLight,opts);doc.addEventListener('visibilitychange',motion,opts);
 reduce?.addEventListener?.('change',motion,opts);fine?.addEventListener?.('change',motion,opts);
 observe?.observe(root);configure();apply();
 return {
  update(input:unknown){
   if(dead)return;
   const old=s;s=resolveSettings(input,s);
   const edited=JSON.stringify(s.topics)!==JSON.stringify(old.topics);
   if(!edited&&Object.keys(s).every(k=>k==='topics'||s[k as keyof typeof s]===old[k as keyof typeof old]))return;
   const rebuild=edited||(['heading','intro','eyebrow','support','search','placeholder','contact','note','help','href','art','counts','icons','indicator','first','multiple'] as const).some(k=>old[k]!==s[k]);
   if(edited)topics=unpack(s);
   const jump=old.start!==s.start||!topics.some(t=>t.id===active);
   if(jump){active=topics[s.start-1].id;query='';const field=search();if(field)field.value=''}
   configure();
   if(rebuild){
    const open=new Map(all<HTMLDetailsElement>('details').map(d=>[d.dataset.item,isOpen(d)]));
    const focus=doc.activeElement as HTMLElement|null;
    const focused=focus&&root.contains(focus)?focus:null;
    const key=focused?.closest<HTMLElement>('[data-key],[data-item]')?.dataset;
    const isSearch=focused===search()&&!!focused;
    root.innerHTML=markup(s);
    groups=all('.fs-group').map(indexGroup);
    if(old.first===s.first){
     all('.fs-group').forEach(group=>{
      let seen=false;
      group.querySelectorAll('details').forEach(row=>{
       row.open=(!seen||s.multiple)&&(open.get(row.dataset.item)??row.open);
       seen=seen||row.open;
      });
     });
    }
    if(!s.search)query='';
    const field=search();if(field)field.value=query;
    apply();
    const next=isSearch?field:key?.key?all('.fs-tab').find(t=>t.dataset.key===key.key):key?.item?all('summary').find(t=>t.parentElement!.dataset.item===key.item):null;
    if(next&&!next.closest('[hidden]'))next.focus({preventScroll:true});
   }else if(jump||s.empty!==old.empty||s.highlight!==old.highlight)apply(jump);
  },
  pause(){if(!dead){paused=true;motion()}},
  resume(){if(!dead){paused=false;motion()}},
  destroy(){
   if(dead)return;dead=true;events.abort();observe?.disconnect();settle();clearLight();font?.remove();
   root.removeAttribute('data-live');root.removeAttribute('data-filter');
   groups.forEach(({title,rows})=>{title.paint([]);rows.forEach(row=>row.paint([]))});
   all('.fs-group,details').forEach(el=>el.hidden=false);
   all('summary').forEach(el=>el.removeAttribute('aria-expanded'));
  }
 };
}
