import {defaults,resolveSettings} from './settings';
import {curves,render,row,style} from './view';
export {defaults,resolveSettings,type Settings} from './settings';
export {render};

let nextInstance=0;
export function mount(host:HTMLElement,input:unknown=defaults){
 let settings=resolveSettings(input),dead=false,paused=false,offscreen=false;
 const selected=new Set<number>();
 if(settings.initialOpen>=0)selected.add(settings.initialOpen);
 if(!host.querySelector(':scope > .efq > .efq-content'))host.innerHTML=render(settings);
 const root=host.querySelector<HTMLElement>(':scope > .efq')!;
 const list=root.querySelector<HTMLElement>('.efq-list')!,doc=host.ownerDocument,view=doc.defaultView!;
 const prefix=`efq-${++nextInstance}-${Math.random().toString(36).slice(2,9)}`;
 const media=view.matchMedia?.('(prefers-reduced-motion: reduce)');
 const active=new Map<HTMLElement,{animation:Animation;from:number;to:number}>();
 const rows=()=>Array.from(list.children) as HTMLElement[];
 const parts=(item:HTMLElement)=>({
  button:item.querySelector<HTMLButtonElement>('.efq-question')!,
  panel:item.querySelector<HTMLElement>('.efq-answer')!
 });
 const quiet=()=>paused||offscreen||doc.hidden||!!media?.matches||!settings.animate||settings.motionScale===0;

 function cancel(panel:HTMLElement){
  const previous=active.get(panel);
  active.delete(panel);
  previous?.animation.cancel();
 }
 function mark(item:HTMLElement,open:boolean){
  const {panel,button}=parts(item);
  button.disabled=false;
  button.setAttribute('aria-expanded',String(open));
  item.dataset.open=String(open);
  panel.inert=!open;
 }
 function settle(item:HTMLElement,index:number){
  const {panel}=parts(item);
  cancel(panel);
  mark(item,selected.has(index));
  panel.hidden=!selected.has(index);
 }
 function settleAll(){
  root.dataset.quiet=String(quiet());
  rows().forEach(settle);
 }
 function sync(){
  Object.assign(root.dataset,{theme:settings.theme,indicator:settings.indicator,numbered:String(settings.numbered),edges:String(settings.edges)});
  root.style.cssText=style(settings);
  root.querySelector('.efq-title')!.textContent=settings.heading;
  while(list.children.length>settings.titles.length)list.lastElementChild!.remove();
  settings.titles.forEach((title,i)=>{
   if(!list.children[i])list.insertAdjacentHTML('beforeend',row(title,settings.descriptions[i],i));
   const item=list.children[i] as HTMLElement,{button,panel}=parts(item);
   const label=item.querySelector('.efq-label')!,copy=panel.querySelector('p')!;
   if(label.textContent!==title)label.textContent=title;
   if(copy.textContent!==settings.descriptions[i])copy.textContent=settings.descriptions[i];
   button.id=`${prefix}-question-${i}`;
   panel.id=`${prefix}-answer-${i}`;
   button.setAttribute('aria-controls',panel.id);
   panel.setAttribute('aria-labelledby',button.id);
   panel.removeAttribute('aria-label');
  });
  settleAll();
 }
 function change(item:HTMLElement,index:number,ms:number){
  const {panel}=parts(item),open=selected.has(index);
  if(open===(item.dataset.open==='true'))return;
  // Retarget the current eased fraction. Grid tracks adapt to wrapping mid-transition.
  const last=active.get(panel);
  const from=last?last.from+(last.to-last.from)*(last.animation.effect?.getComputedTiming().progress??0):Number(!panel.hidden);
  const to=Number(open);
  cancel(panel);
  if(quiet()||!panel.animate||from===to){settle(item,index);return}
  mark(item,open);
  panel.hidden=false;
  const frame=(fraction:number)=>({
   gridTemplateRows:fraction+'fr',opacity:fraction,transform:`translateY(${(fraction-1)*settings.lift}px)`
  });
  const animation=panel.animate([frame(from),frame(to)],{
   duration:ms*settings.motionScale*Math.sqrt(Math.abs(to-from)),easing:curves[settings.ease],fill:'both'
  });
  active.set(panel,{animation,from,to});
  animation.onfinish=()=>{if(active.get(panel)?.animation===animation)settle(item,index)};
 }
 function activate(event:Event){
  const item=(event.target as Element).closest<HTMLElement>('.efq-row');
  if(!item||!(event.target as Element).closest('.efq-question'))return;
  const items=rows(),index=items.indexOf(item);
  if(index<0)return;
  const closing=selected.has(index);
  if(closing)selected.delete(index);
  else{
   if(!settings.multiple)selected.clear();
   selected.add(index);
  }
  // Paired rows share a clock so equally tall answers leave their neighbours still.
  const ms=closing?settings.close:settings.duration;
  items.forEach((el,i)=>change(el,i,ms));
 }
 function key(event:KeyboardEvent){
  const buttons=rows().map(item=>parts(item).button),i=buttons.indexOf(event.target as HTMLButtonElement);
  if(i<0)return;
  const n=buttons.length;
  const next=({Home:0,End:n-1,ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n} as Record<string,number>)[event.key];
  if(typeof next==='number'){event.preventDefault();buttons[next].focus()}
 }
 sync();
 root.dataset.enhanced='true';
 root.addEventListener('click',activate);
 root.addEventListener('keydown',key);
 doc.addEventListener('visibilitychange',settleAll);
 media?.addEventListener?.('change',settleAll);
 const observer=view.IntersectionObserver?new view.IntersectionObserver(([entry])=>{
  if(!dead&&entry.isIntersecting===offscreen){offscreen=!entry.isIntersecting;settleAll()}
 }):null;
 observer?.observe(root);
 return {
  update(input:unknown){
   if(dead)return;
   const next=resolveSettings(input);
   if(next.initialOpen!==settings.initialOpen){
    selected.clear();
    if(next.initialOpen>=0)selected.add(next.initialOpen);
   }else{
    for(const i of selected)if(i>=next.titles.length)selected.delete(i);
    if(!next.multiple&&selected.size>1){
     const latest=Array.from(selected).at(-1)!;
     selected.clear();selected.add(latest);
    }
   }
   for(const panel of active.keys())cancel(panel);
   settings=next;
   sync();
  },
  pause(){if(!dead){paused=true;settleAll()}},
  resume(){if(!dead){paused=false;settleAll()}},
  destroy(){
   if(dead)return;
   dead=true;
   root.removeEventListener('click',activate);
   root.removeEventListener('keydown',key);
   doc.removeEventListener('visibilitychange',settleAll);
   media?.removeEventListener?.('change',settleAll);
   observer?.disconnect();
   root.dataset.quiet='true';delete root.dataset.enhanced;
   for(const item of rows()){
    const {button,panel}=parts(item);
    cancel(panel);mark(item,true);panel.hidden=false;button.disabled=true;
   }
  }
 };
}
