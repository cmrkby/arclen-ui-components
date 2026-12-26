import {choices,resolveSettings,type Choices,type Change,type Decision} from './settings';
import {markup} from './view';
import {createMotion,type View} from './motion';
export {defaults,resolveSettings,type Change,type Choices,type Settings,type Decision} from './settings';

export function render(input:unknown={},_id?:string) {
  return markup(resolveSettings(input));
}

export function mount(host:HTMLElement,input:unknown={},_id?:string) {
  const doc=host.ownerDocument,win=doc.defaultView!;
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const light=win.matchMedia?.('(prefers-color-scheme: light)');
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail');
  const catalogue=!!host.closest('#catalogue-content');
  let settings=resolveSettings(input),view:View='notice';
  let saved:Choices|null=null,draft=choices();
  let root:HTMLElement,card:HTMLElement;
  let motion:ReturnType<typeof createMotion>;
  let font:HTMLLinkElement|undefined;
  let paused=false,dead=false,hover=false,visible=true,timer=0,phase=0;

  const find=(selector:string)=>root.querySelector<HTMLElement>(selector)!;
  const button=(name:string)=>find('[data-action="'+name+'"]');
  const stopped=()=>paused||dead||!visible||doc.hidden||!!reduced?.matches;
  function theme(){
    const env=doc.documentElement.dataset;
    const mode=env.previewTheme||env.dsTheme||env.theme;
    const paper=mode==='light'||(mode!=='dark'&&light?.matches);
    if(settings.followTheme){
      root.style.setProperty('--cp-ground',paper?'#ffffff':'#000000');
      root.style.setProperty('--cp-ink',paper?'#111111':'#ffffff');
      root.style.setProperty('--cp-accent',paper?'#ee4900':'#ff6329');
    }
    const [r,g,b]=settings.ground.slice(1).match(/../g)!.map(x=>parseInt(x,16));
    root.toggleAttribute('data-paper',settings.followTheme?paper:r*.299+g*.587+b*.114>144);
  }
  function toggles(){
    for(const key of ['preferences','analytics'] as const)
      button(key).setAttribute('aria-checked',String(draft[key]));
  }
  const outcome=()=>draft.preferences===draft.analytics?(draft.preferences?'savedAll':'savedNone'):'savedSome';
  const summary=()=>settings[outcome()];
  function paint(){
    const editing=view==='options';
    root.dataset.view=view;
    if(catalogue&&!thumbnail){
      root.dataset.preview=view==='saved'?outcome():view;
      host.dispatchEvent(new win.CustomEvent('cookie-preferences:view',{detail:root.dataset.preview}));
    }
    const inactive=(node:Element,value:boolean)=>node.toggleAttribute('inert',value);
    inactive(find('.cp-full'),view==='saved');
    inactive(button('edit'),view!=='saved');
    if(view==='saved'){
      find('.cp-result').textContent=summary();
      return;
    }
    inactive(find('.cp-options'),!editing);
    inactive(find('.cp-notice'),editing);
    inactive(find('.cp-pair'),editing);
    inactive(button('save'),!editing);
    inactive(find('.cp-caption span:first-child'),editing);
    inactive(find('.cp-caption span:last-child'),!editing);
    button('manage').setAttribute('aria-expanded',String(editing));
    toggles();
  }
  function show(next:View,focus=false) {
    const previous=view;
    view=next;
    motion.change(previous,next,paint,stopped());
    if(focus)button(view==='saved'?'edit':view==='options'?'preferences':'manage').focus({preventScroll:true});
  }
  function setValue(value:Choices|null){
    if(dead)return;
    saved=value?choices(value):null;
    draft=choices(saved);
    show(saved?'saved':'notice',root.contains(doc.activeElement));
    find('.cp-status').textContent=saved?summary():'';
  }
  function cancel(){
    draft=choices(saved);
    show(saved?'saved':'notice',true);
  }
  // Inspect a state without clicking a visitor action or emitting a decision.
  function preview(event:Event){
    const target=(event as CustomEvent<string>).detail;
    if(target==='options'){
      if(view==='options')return;
      draft=choices(saved);
      show('options');
    }else if(target==='notice')setValue(null);
    else if(target==='savedAll'||target==='savedSome'||target==='savedNone'){
      setValue({preferences:target!=='savedNone',analytics:target==='savedAll'});
    }
  }
  function click(e:MouseEvent) {
    const el=(e.target as Element).closest<HTMLElement>('[data-action]');
    if(!el||!card.contains(el)||el.closest('[inert]')||thumbnail)return;
    const key=el.dataset.action;
    if(key==='manage'||key==='edit'){
      if(view==='options')return cancel();
      draft=choices(saved);
      show('options',true);
      host.dispatchEvent(new win.CustomEvent('cookie-preferences:manage',{bubbles:true}));
    }else if(key==='analytics'||key==='preferences'){
      draft[key]=!draft[key];
      toggles();
    }else if(key==='accept'||key==='reject'||key==='save'){
      const reason:Decision=key;
      const next=key==='save'?choices(draft):{preferences:key==='accept',analytics:key==='accept'};
      const event=new win.CustomEvent<Change>('cookie-preferences:change',{
        bubbles:true,cancelable:true,detail:{choices:choices(next),reason},
      });
      if(host.dispatchEvent(event))setValue(next);
    }
  }
  function escape(e:KeyboardEvent){
    if(e.key==='Escape'&&view==='options'){
      e.preventDefault();
      cancel();
    }
  }
  // Catalogue cards can illustrate a choice without making one or emitting events.
  function schedule(){
    win.clearTimeout(timer);
    if(!thumbnail||stopped()||hover)return;
    timer=win.setTimeout(()=>{
      phase=(phase+1)%5;
      if(phase===1)show('options');
      if(phase===2){draft.preferences=true;toggles();}
      if(phase===3){draft.analytics=true;toggles();}
      if(phase===4)show('saved');
      if(!phase){draft=choices();show('notice');}
      schedule();
    },[2600,800,650,1200,1450][phase]);
  }
  function aim(e:PointerEvent){
    if(!thumbnail||stopped())return;
    const bounds=host.getBoundingClientRect();
    const fraction=(e.clientX-bounds.left)/Math.max(1,bounds.width);
    if(!hover){hover=true;win.clearTimeout(timer);show('options');}
    draft={preferences:fraction>.33,analytics:fraction>.66};
    toggles();
  }
  function leave(){
    if(!hover)return;
    hover=false;phase=3;schedule();
  }
  function sync(){
    if(dead)return;
    root.toggleAttribute('data-still',stopped()||settings.duration===0);
    if(stopped()){
      motion?.stop();
      if(thumbnail){hover=false;phase=0;draft=choices();view='notice';paint();}
    }
    schedule();
  }
  function replay(){
    if(dead)return;
    phase=0;hover=false;
    const opening=(catalogue||thumbnail)&&view!=='notice';
    if(catalogue||thumbnail){saved=null;draft=choices();show('notice');find('.cp-status').textContent='';}
    if(!opening&&!stopped())motion.replay();
    schedule();
  }
  function build(){
    const focused=root?.contains(doc.activeElement)?(doc.activeElement as HTMLElement).dataset.action:null;
    motion?.stop();
    if(font&&font.dataset.family!==settings.googleFont){font.remove();font=undefined;}
    if(settings.googleFont&&!font){
      font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=settings.googleFont;
      font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(settings.googleFont)+'&display=swap';
      doc.head.append(font);
    }
    host.innerHTML=markup(settings,true);
    root=host.firstElementChild as HTMLElement;
    card=find('.cp-card');motion=createMotion(card,settings);
    theme();paint();sync();
    if(focused)button(focused).focus({preventScroll:true});
  }
  build();
  const themes=new win.MutationObserver(theme);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-preview-theme','data-ds-theme']});
  const observer=win.IntersectionObserver&&new win.IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;sync();
  });
  observer?.observe(host);
  light?.addEventListener('change',theme);
  reduced?.addEventListener('change',sync);
  doc.addEventListener('visibilitychange',sync);
  host.addEventListener('click',click);
  host.addEventListener('keydown',escape);
  if(catalogue&&!thumbnail)host.addEventListener('cookie-preferences:preview',preview);
  if(thumbnail){host.addEventListener('pointermove',aim);host.addEventListener('pointerleave',leave);}
  return {
    setValue,replay,
    update(patch:unknown){
      if(dead)return;
      const next=resolveSettings(patch,settings);
      if(catalogue&&settings.followTheme&&patch&&typeof patch==='object'&&!Object.hasOwn(patch,'followTheme'))next.followTheme=true;
      if((Object.keys(next) as (keyof typeof next)[]).some(k=>settings[k]!==next[k])){settings=next;build();}
    },
    pause(){paused=true;sync();},
    resume(){if(paused){paused=false;sync();}},
    destroy(){
      dead=true;motion?.stop();win.clearTimeout(timer);
      observer?.disconnect();themes.disconnect();font?.remove();
      light?.removeEventListener('change',theme);reduced?.removeEventListener('change',sync);
      doc.removeEventListener('visibilitychange',sync);
      host.removeEventListener('click',click);host.removeEventListener('keydown',escape);
      host.removeEventListener('cookie-preferences:preview',preview);
      host.removeEventListener('pointermove',aim);host.removeEventListener('pointerleave',leave);
      host.replaceChildren();
    },
  };
}
