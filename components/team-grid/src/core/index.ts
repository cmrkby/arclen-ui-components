import {resolveSettings,type Settings} from './settings';
import {render,variables} from './view';
import {portraitFilm} from './film';
export {defaults,resolveSettings,type Member,type Settings} from './settings';
export {render} from './view';

export function mount(host:HTMLElement,input:unknown={}){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const light=win.matchMedia?.('(prefers-color-scheme: light)');
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail')||new URLSearchParams(win.location.search).has('thumbnail')&&!!host.closest('#catalogue-content');
  const events=new win.AbortController(),opts={signal:events.signal};
  let s=resolveSettings(input),root:HTMLElement,cards:HTMLElement[]=[],font:HTMLLinkElement|undefined;
  let paused=false,visible=true,dead=false,all=false,active=-1,pinned=-1,focused=-1,over=-1,demo=-1,cursor=1;
  let hoverTimer=0,demoTimer=0,aimed=-1;
  let films:ReturnType<typeof portraitFilm>[]=[];
  // Only overflowing text needs a tab stop. Short biographies should still pan the page.
  function measureCopy(node:HTMLElement){
    if(node.closest('[data-open]')&&node.scrollHeight>node.clientHeight+1)node.tabIndex=0;
    else node.removeAttribute('tabindex');
  }
  const copySize=win.ResizeObserver&&new win.ResizeObserver(entries=>{
    for(const entry of entries)measureCopy(entry.target as HTMLElement);
  });
  const still=()=>!s.animate||!!reduced?.matches;
  const stopped=()=>dead||paused||!visible||doc.hidden;
  function theme(){
    const env=doc.documentElement.dataset;
    const system=light?.matches?'light':'dark';
    const mode=env.previewTheme||env.dsTheme||env.theme;
    const paper=(mode==='light'||(mode!=='dark'&&system==='light'));
    if(s.followTheme){
      root.style.setProperty('--tg-ground',paper?'#ffffff':'#000000');
      root.style.setProperty('--tg-ink',paper?'#111111':'#ffffff');
      root.style.setProperty('--tg-accent',paper?'#ee4900':'#ff6329');
    }
    root.toggleAttribute('data-light',s.followTheme?paper:parseInt(s.ground.slice(1,3),16)>160);
  }
  function paint(group=false){
    const button=root.querySelector<HTMLButtonElement>('.tg-switch');
    if(button){
      button.hidden=!cards.some(card=>card.hasAttribute('data-pair'));
      button.setAttribute('aria-pressed',String(all));
    }
    cards.forEach((card,i)=>{
      const open=i===active,show=card.hasAttribute('data-pair')&&(i===pinned?!all:all||i===demo||open||i===over||i===focused);
      const changed=show!==card.hasAttribute('data-take');
      const lag=group?(show?i:cards.length-i-1)*s.stagger:0;
      if(changed){
        card.style.setProperty('--tg-lag',lag+'ms');
        card.toggleAttribute('data-take',show);
      }
      const film=films[i];
      if(film){
        if(!s.playClips||still()||stopped()||!card.hasAttribute('data-pair'))film.clear();
        else if(!show)film.release(s.exit+lag);
        else film.play((Number(card.dataset.speed)||s.clipSpeed)/100,changed,lag);
      }
      card.querySelector('img')?.setAttribute('aria-hidden',String(show));
      card.querySelector('.tg-second img')?.setAttribute('aria-hidden',String(!show));
      if(open!==card.hasAttribute('data-open')){
        card.toggleAttribute('data-open',open);
        for(const node of card.querySelectorAll<HTMLElement>('.tg-row>div,.tg-copy')){
          if(open&&copySize)copySize.observe(node);
          else{copySize?.unobserve(node);measureCopy(node)}
        }
      }
      card.querySelector('[aria-expanded]')?.setAttribute('aria-expanded',String(open));
      card.querySelector('[aria-pressed]')?.setAttribute('aria-pressed',String(show));
      card.querySelector('.tg-bio')?.toggleAttribute('inert',!open);
    });
  }
  function cancel(){
    win.clearTimeout(hoverTimer);win.clearTimeout(demoTimer);
    hoverTimer=demoTimer=0;
  }
  function cycle(){
    win.clearTimeout(demoTimer);
    if(!thumbnail||stopped()||still()||over>=0||focused>=0)return;
    // Give each performance time to finish, including the longer turn back
    // to camera. The still-photo timer also covers blocked video playback.
    const clip=cards[demo]?.querySelector('video');
    const hold=clip&&Number.isFinite(clip.duration)
      ?Math.max(0,(films[demo]?.end()??clip.duration)-clip.currentTime)*1000/clip.playbackRate+340
      :1380;
    demoTimer=win.setTimeout(()=>{
      if(demo>=0)demo=-1;
      else demo=cursor++%cards.length;
      paint();cycle();
    },demo<0?740:hold);
  }
  function sync(){
    cancel();
    if(dead)return;
    root.toggleAttribute('data-paused',stopped());
    if(stopped()||still()){demo=over=-1;paint();}
    cycle();
  }
  function aim(event:PointerEvent){
    if(event.pointerType==='touch'||stopped()||(!thumbnail&&!s.hover))return;
    const target=event.target as Element;
    const i=thumbnail?cards.findIndex(card=>{
      const r=card.getBoundingClientRect();
      return event.clientX>=r.left&&event.clientX<=r.right;
    }):cards.indexOf(target.closest('.tg-card') as HTMLElement);
    if(i===(hoverTimer?aimed:over))return;
    aimed=i;
    cancel();demo=-1;
    const settle=()=>{hoverTimer=0;over=i;paint();cycle();};
    if(i>=0&&!thumbnail&&!still()&&s.settle)hoverTimer=win.setTimeout(settle,s.settle);
    else settle();
  }
  function leave(){
    cancel();over=-1;paint();cycle();
  }
  function close(){
    cancel();over=focused=pinned=active=demo=-1;paint();cycle();
  }
  function replay(){
    if(dead)return;
    all=s.start==='outtake';cursor=1;
    close();
    root.removeAttribute('data-intro');
    if(!still()&&s.enter&&!thumbnail){
      void root.offsetWidth;
      root.setAttribute('data-intro','');
    }
  }
  function unavailable(image:HTMLImageElement){
    const card=image.closest<HTMLElement>('.tg-card');
    if(!card||!root.contains(card))return;
    const frame=image.closest('.tg-photo')!;
    frame.remove();
    card.removeAttribute('data-pair');
    card.querySelector('.tg-photo')?.classList.remove('tg-second');
    card.querySelector('img')?.removeAttribute('aria-hidden');
    card.querySelector('.tg-hit[aria-pressed]')?.remove();
    paint();
  }
  function build(){
    cancel();
    copySize?.disconnect();
    films.forEach(film=>film?.clear());
    if(font&&font.dataset.family!==s.googleFont){font.remove();font=undefined;}
    if(s.googleFont&&!font){
      font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=s.googleFont;
      font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
      doc.head.append(font);
    }
    host.innerHTML=render(s);
    root=host.firstElementChild as HTMLElement;
    cards=Array.from(root.querySelectorAll<HTMLElement>('.tg-card'));
    films=cards.map(portraitFilm);
    root.setAttribute('data-ready','');
    all=s.start==='outtake';
    over=focused=pinned=active=demo=-1;
    for(const image of root.querySelectorAll('img')){
      if(image.complete&&image.naturalWidth===0&&image.src)unavailable(image);
    }
    theme();paint();sync();
  }
  build();replay();
  if(thumbnail)host.addEventListener('playing',e=>{
    if(e.target===cards[demo]?.querySelector('video'))cycle();
  },{capture:true,...opts});
  host.addEventListener('error',e=>{
    if(e.target instanceof win.HTMLImageElement)unavailable(e.target);
  },{capture:true,...opts});
  host.addEventListener(thumbnail?'pointermove':'pointerover',aim,opts);
  host.addEventListener('pointerleave',leave,opts);
  host.addEventListener('focusin',e=>{
    if(!s.hover||!(e.target as Element).matches(':focus-visible'))return;
    focused=cards.indexOf((e.target as Element).closest('.tg-card') as HTMLElement);
    paint();
  },opts);
  host.addEventListener('focusout',e=>{
    if(e.relatedTarget&&cards[focused]?.contains(e.relatedTarget as Node))return;
    focused=-1;paint();
  },opts);
  host.addEventListener('click',e=>{
    const origin=e.target as Element;
    // A click where the plus used to be still closes the profile. Leave
    // links, text selection and scrolling in the biography alone.
    const caption=origin.closest('.tg-caption');
    if(caption&&(origin.closest('a')||win.getSelection()?.isCollapsed===false))return;
    const target=origin.closest('button')??caption?.closest('.tg-card')?.querySelector('button');
    if(!target||stopped())return;
    cancel();
    if(target.matches('.tg-switch')){
      all=!all;active=pinned=focused=over=-1;paint(true);return;
    }
    const i=cards.indexOf(target.closest('.tg-card') as HTMLElement);
    if(i<0)return;
    if(target.hasAttribute('aria-expanded')){
      // WebKit can leave focus on the page after a pointer click. Keep
      // Escape and the next Tab within the disclosure's normal tab order.
      if(active!==i&&e.detail>0&&doc.activeElement!==target)target.focus({preventScroll:true});
      active=active===i?-1:i;
      // Keep the current take under a resting pointer while the profile retracts.
      if((e as PointerEvent).pointerType==='touch')over=focused=-1;
      else if(s.hover&&(e as PointerEvent).pointerType==='mouse')over=i;
    }else{
      pinned=pinned===i?-1:i;
      over=focused=-1;
    }
    paint();
  },opts);
  host.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(active>=0||pinned>=0){
      e.stopPropagation();
      cards[active]?.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
      close();
    }else if(all){e.stopPropagation();all=false;close();}
  },opts);
  const observer=win.IntersectionObserver&&new win.IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;sync();
  });
  observer?.observe(host);
  const themes=new win.MutationObserver(theme);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-preview-theme','data-ds-theme','data-theme']});
  doc.addEventListener('visibilitychange',sync,opts);
  light?.addEventListener('change',theme,opts);
  reduced?.addEventListener('change',sync,opts);
  return {
    replay,
    update(patch:unknown){
      if(dead)return;
      const next=resolveSettings(patch,s);
      const changed=(Object.keys(next) as (keyof Settings)[]).filter(k=>k==='slides'?
        s.slides.length!==next.slides.length||s.slides.some((v,i)=>v!==next.slides[i]):s[k]!==next[k]);
      if(!changed.length)return;
      s=next;
      if(changed.some(k=>['slides','profiles','heading','intro','showCount','switcher','outtakes','portraits','googleFont','start'].includes(k)))build();
      else{
        root.style.cssText=variables(s);
        root.dataset.reveal=s.reveal;
        root.toggleAttribute('data-auto',s.followTheme);
        root.toggleAttribute('data-still',!s.animate);
        if(!s.hover)over=focused=-1;
        theme();paint();sync();
      }
    },
    pause(){paused=true;sync();},
    resume(){paused=false;sync();},
    destroy(){dead=true;cancel();films.forEach(film=>film?.clear());events.abort();observer?.disconnect();copySize?.disconnect();themes.disconnect();font?.remove();host.replaceChildren();},
  };
}
