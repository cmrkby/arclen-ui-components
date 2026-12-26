import {coverMotion} from './hover';
import {measure,transfer} from './transfer';
import {liveMotion,post,resolveSettings,type Settings} from './settings';
import {render,reader} from './view';
export {defaults,resolveSettings,type Settings,type Post} from './settings';
export {render} from './view';

const ease={
  balanced:'cubic-bezier(.2,.78,.16,1)',
  smooth:'cubic-bezier(.45,0,.22,1)',
  quick:'cubic-bezier(.12,.84,.17,1)',
};
const wipes={
  right:{clipPath:'inset(0 100% 0 0)',axis:'X',sign:1},
  left:{clipPath:'inset(0 0 0 100%)',axis:'X',sign:-1},
  up:{clipPath:'inset(100% 0 0 0)',axis:'Y',sign:-1},
  down:{clipPath:'inset(0 0 100% 0)',axis:'Y',sign:1},
};

export function mount(host:HTMLElement,input:unknown={}){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail');
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)'),light=win.matchMedia?.('(prefers-color-scheme: light)');
  const events=new win.AbortController(),opts={signal:events.signal};
  let s=resolveSettings(input),root:HTMLElement,main:HTMLElement,story:HTMLElement,cards:HTMLElement[];
  let font:HTMLLinkElement|undefined,paused=false,visible=true,dead=false,active=-1,origin=-1;
  let demo=0,cursor=1,frame=0,pointer=false;
  const stopped=()=>dead||paused||!visible||doc.hidden;
  const still=()=>!s.animate||reduced?.matches||stopped();
  let hover:ReturnType<typeof coverMotion>,flight:ReturnType<typeof transfer>;
  let ghost:HTMLElement|undefined;
  let stopScramble:(()=>void)|undefined;
  const effects=new Set<Animation>();
  function theme(){
    const env=doc.documentElement.dataset,mode=env.previewTheme||env.dsTheme||env.theme;
    const paper=mode==='light'||(mode!=='dark'&&light?.matches);
    root.toggleAttribute('data-light',s.followTheme?paper:parseInt(s.ground.slice(1,3),16)>160);
    root.setAttribute('data-ready','');
    if(s.followTheme){
      root.style.setProperty('--bg-ground',paper?'#ffffff':'#000000');
      root.style.setProperty('--bg-ink',paper?'#111111':'#ffffff');
      root.style.setProperty('--bg-accent',paper?'#e64503':'#ff6329');
    }
  }
  function cancel(){
    stopScramble?.();
    flight?.stop();flight=undefined;
    ghost?.remove();ghost=undefined;
    story?.querySelector('.bg-previous')?.remove();
    for(const effect of effects)effect.cancel();
    effects.clear();
  }
  function play(target:Element,frames:Keyframe[],duration:number,delay:number,easing:string){
    if(still()||!target.animate)return;
    const effect=target.animate(frames,{duration,delay,easing,fill:'backwards'});
    effects.add(effect);
    effect.addEventListener('finish',()=>effects.delete(effect),{once:true});
    return effect;
  }
  function animate(target:Element,from:Keyframe,to:Keyframe,duration:number,delay=0,easing=ease.balanced){
    return play(target,[from,to],duration,delay,easing);
  }
  function reveal(target:Element,duration:number,delay=0){
    animate(target,{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'},duration,delay);
  }
  function revealMark(mark:Element,ms:number){
    const shell=mark.querySelector('.bg-shell'),clapper=mark.querySelector('.bg-clapper');
    if(shell&&clapper){
      // The clapper trails the shell, then both settle back on the pixel grid.
      const swing=(angles:number[])=>angles.map(angle=>({transform:'rotate('+angle+'deg)',easing:'ease-in-out'}));
      play(shell,swing([-19,11,-5,1.5,0]),ms*.79,ms*.11,'linear');
      play(clapper,swing([-9,19,-8,3,0]),ms*.79,ms*.18,'linear');
      return;
    }
    const water=mark.querySelector('.bg-water');
    const start=water?{transform:'translateY(8px)',clipPath:'inset(0 0 100%)'}:{transform:'scale(.55)'};
    animate(mark.querySelector('.bg-orb')!,{...start,opacity:0},{transform:'none',clipPath:'inset(0)',opacity:1},ms*.7,ms*.04);
    if(water)animate(water,{transform:'scaleX(.25)',opacity:0},{transform:'none',opacity:1},ms*.6,ms*.16);
  }
  function revealLabel(){
    const field=main.querySelector('.bg-field'),caption=main.querySelector('.bg-caption');
    if(!field||!caption||still())return;
    const mark=main.querySelector('.bg-mark'),ms=s.duration;
    if(mark){
      // The mark sits at the centre of the initial circle. Only the mask grows.
      animate(field,{clipPath:'inset(0 calc(100% - 32px) 0 0 round 32px)'},
        {clipPath:'inset(0 round 32px)'},ms*.78,ms*.05,'cubic-bezier(.33,0,.12,1)');
      revealMark(mark,ms);
      animate(caption,{transform:'translateX(-4px)',opacity:0,clipPath:'inset(0 100% 0 0)'},
        {transform:'none',opacity:1,clipPath:'inset(0)'},ms*.53,ms*.24);
      return;
    }
    if(!animate(field,{clipPath:'inset(0 0 0 calc(100% - 2px))'},
      {clipPath:'inset(0)'},900,0,'cubic-bezier(.65,0,.41,.99)'))return;
    // Keep the real text in flow and expose only that text to assistive technology.
    const letters=Array.from(caption.textContent??''),marks='@#%&*+[]{}!?';
    const overlay=doc.createElement('span'),symbols=doc.createElement('span'),suffix=doc.createTextNode('');
    overlay.className='bg-scramble';overlay.setAttribute('aria-hidden','true');
    overlay.append(symbols,suffix);caption.before(overlay);
    const start=win.performance.now()+260;
    let timer=0;
    const finish=()=>{win.clearTimeout(timer);overlay.remove();stopScramble=undefined;};
    function tick(){
      const elapsed=Math.max(0,win.performance.now()-start);
      const left=letters.length-Math.floor(elapsed/46);
      if(left<=0)return finish();
      const step=Math.floor(elapsed/34);
      symbols.textContent=letters.slice(0,left).map((c,i)=>c===' '?c:marks[(step*5+i*7)%marks.length]).join('');
      suffix.data=letters.slice(left).join('');
      timer=win.setTimeout(tick,Math.ceil(Math.min((step+1)*34,(letters.length-left+1)*46)-elapsed));
    }
    stopScramble=finish;
    timer=win.setTimeout(tick,260);
  }
  function replay(){
    if(dead)return;
    cancel();
    if(active>=0){
      if(still())return;
      // Measure the source in the current layout, keeping the original Back target.
      const current=active;
      active=-1;story.hidden=true;main.hidden=false;
      open(current,true);
      return;
    }
    if(s.enter&&!thumbnail){
      reveal(main.querySelector('header')!,s.duration*.8);
      revealLabel();
      cards.forEach((card,i)=>reveal(card,s.duration,Math.min(i+1,5)*s.stagger));
    }
  }
  function clear(immediate=false){
    win.clearTimeout(demo);win.cancelAnimationFrame(frame);
    hover.clear(immediate);
  }
  function cycle(){
    win.clearTimeout(demo);
    if(!thumbnail||still()||pointer||active>=0||host.contains(doc.activeElement))return;
    demo=win.setTimeout(()=>{
      const box=cards[cursor++%cards.length].querySelector('.bg-cover')!.getBoundingClientRect();
      hover.point(box.left+box.width*.82,box.top+box.height*.45);
      demo=win.setTimeout(()=>{clear();cycle();},1550);
    },680);
  }
  function sync(){
    clear(true);
    root.toggleAttribute('data-still',still());
    if(still()){cancel();pointer=false;}
    cycle();
  }
  function focus(target:HTMLElement){
    target.focus({preventScroll:true});
    const r=target.getBoundingClientRect();
    if(r.top<0||r.bottom>win.innerHeight)target.scrollIntoView({block:'nearest'});
  }
  function leaving(node:HTMLElement,ms:number,skip?:number){
    if(still()||!node.animate)return;
    const box=node.getBoundingClientRect();
    if(!box.width)return;
    const clone=node.cloneNode(true) as HTMLElement;
    clone.setAttribute('aria-hidden','true');clone.setAttribute('inert','');
    clone.classList.add('bg-depart');
    if(skip!==undefined){
      const art=clone.querySelectorAll<HTMLElement>('.bg-cover')[skip];
      if(art)art.style.visibility='hidden';
    }
    return ()=>{
      const stage=root.getBoundingClientRect();
      Object.assign(clone.style,{left:box.left-stage.left+'px',top:box.top-stage.top+'px',width:box.width+'px'});
      root.prepend(clone);ghost=clone;
      const exit=animate(clone,{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-8px)'},
        Math.min(195,ms*.34),0,'cubic-bezier(.38,0,.65,1)');
      if(exit)exit.onfinish=()=>{clone.remove();if(ghost===clone)ghost=undefined;};
      else clone.remove();
    };
  }
  function copyIn(ms:number,delay:number){
    if(s.textEffect==='instant')return;
    const children=story.querySelectorAll<HTMLElement>('.bg-story > :not(.bg-text),.bg-story p');
    const duration=ms*s.textPace/100;
    children.forEach((node,i)=>{
      const lag=delay+Math.min(i,5)*ms*s.textStagger/100;
      const mask=node.tagName==='H2'&&s.textEffect==='mask';
      const lift=s.textEffect==='fade'?0:mask?s.textLift*13/14:s.textLift;
      const transform='translateY('+lift+'px)';
      if(mask){
        animate(node,{clipPath:'inset(0 0 100% 0)',transform},{clipPath:'inset(0)',transform:'none'},duration*.8,lag);
      }else animate(node,{opacity:0,transform},{opacity:1,transform:'none'},duration*.67,lag);
    });
  }
  function nextCover(art:HTMLElement,previous:HTMLElement){
    const ms=s.nextTime,curve=ease[s.nextEase],effect=s.nextEffect;
    if(effect==='instant')return;
    previous.classList.add('bg-previous');
    previous.setAttribute('aria-hidden','true');art.before(previous);
    const wipe=effect==='fade'?null:wipes[effect];
    const change=wipe?animate(art,{clipPath:wipe.clipPath},{clipPath:'inset(0)'},ms*.92,0,curve):
      animate(art,{opacity:0},{opacity:1},ms*.92,0,curve);
    if(change)change.onfinish=()=>previous.remove();
    else previous.remove();
    if(!s.nextZoom)return;
    // Keep travel below the overscan on both layers, including square crops.
    const push=(shift:number,scale:number)=>{
      const pan=wipe?'translate'+wipe.axis+'('+shift*wipe.sign*s.nextZoom/15+'%) ':'';
      return pan+'scale('+(1+scale*s.nextZoom/100)+')';
    };
    animate(previous.querySelector('.bg-art')!,{transform:'none'},{transform:push(3,8.5/15)},ms,0,curve);
    for(const layer of art.children){
      const shift=layer.classList.contains('bg-near')?-7:-3;
      animate(layer,{transform:push(shift,1)},{transform:'none'},ms*1.14,0,curve);
    }
  }
  function sharedImage(start:ReturnType<typeof measure>,target:HTMLElement,ms:number){
    const curve=s.openEase==='balanced'?'cubic-bezier(.32,.01,.14,1)':ease[s.openEase];
    return transfer(root,start,target,ms,curve);
  }
  function open(i:number,repeat=false){
    const moving=active>=0,ms=moving?s.nextTime:s.openTime;
    const motion=!still()&&(moving?s.nextEffect:s.openEffect)!=='instant';
    const source=cards[i].querySelector<HTMLElement>('.bg-cover')!;
    const shared=motion&&!moving&&s.openEffect==='shared';
    const start=shared?(flight?.current()??measure(source)):undefined;
    cancel();
    const leave=motion&&(moving?leaving(story.querySelector('.bg-story')!,ms):leaving(main,ms,shared?i:undefined));
    const previous=moving&&motion?story.querySelector<HTMLElement>('.bg-cover'):null;
    if(!moving&&!repeat)origin=i;
    clear(true);active=i;
    story.innerHTML=reader(s,i);
    main.hidden=true;story.hidden=false;
    const heading=story.querySelector<HTMLElement>('h2')!;
    const bounds=story.getBoundingClientRect();
    if(!repeat){
      if(bounds.top<0||bounds.top>win.innerHeight*.4)story.scrollIntoView({block:'start'});
      focus(heading);
    }
    if(!motion)return;
    const art=story.querySelector<HTMLElement>('.bg-cover')!;
    if(leave)leave();
    const curve=ease[s.openEase];
    if(previous)nextCover(art,previous);
    else if(start&&typeof art.animate==='function'&&Math.abs(start.top-art.getBoundingClientRect().top)<win.innerHeight){
      flight=sharedImage(start,art,ms);
      if(!flight)reveal(art,ms*.7);
    }else if(s.openEffect==='reveal'){
      animate(art,{clipPath:'inset(100% 0 0 0)'},{clipPath:'inset(0)'},ms,0,curve);
      for(const layer of art.children)animate(layer,{transform:'translateY(4%) scale(1.1)'},{transform:'none'},ms,0,curve);
    }else animate(art,{opacity:0},{opacity:1},ms,0,curve);
    // Allow time for the moving image to clear the text on long crossings.
    const travel=flight&&start?Math.abs(start.left-art.getBoundingClientRect().left)/Math.max(1,bounds.width):0;
    copyIn(ms,ms*(s.textDelay/100*(moving ? .75 : 1)+Math.min(.26,travel*.4)));
  }
  function close(){
    const cover=story.querySelector<HTMLElement>('.bg-cover')!;
    const motion=!still()&&s.openEffect!=='instant';
    const same=origin===active,ms=s.closeTime;
    const start=motion&&same&&s.openEffect==='shared'?(flight?.current()??measure(cover)):undefined;
    cancel();
    const leave=motion&&leaving(story,ms,start?0:undefined);
    active=-1;story.hidden=true;main.hidden=false;
    story.replaceChildren();
    const opener=cards[origin].querySelector<HTMLElement>('.bg-hit')!;
    focus(opener);
    if(leave)leave();
    if(!motion){cycle();return;}
    const art=opener.querySelector<HTMLElement>('.bg-cover')!;
    if(start&&typeof art.animate==='function'){
      hover.clear(true);
      flight=sharedImage(start,art,ms);
    }
    const fade=s.openEffect==='fade';
    const enter=(node:Element,duration:number,delay:number)=>{
      if(fade)animate(node,{opacity:0},{opacity:1},duration,delay,ease[s.openEase]);
      else reveal(node,duration,delay);
    };
    enter(main.querySelector('header')!,ms*.75,ms*.16);
    cards.forEach((card,i)=>{
      if(i===origin&&flight){
        animate(card,{opacity:0},{opacity:1},ms*.68,ms*.21);
      }else enter(card,ms*.74,ms*(.13+Math.min(3,Math.abs(i-origin))*s.returnStagger/100));
    });
    cycle();
  }
  function build(){
    if(hover)clear(true);
    cancel();
    if(font&&font.dataset.family!==s.googleFont){font.remove();font=undefined;}
    if(s.googleFont&&!font){
      font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=s.googleFont;
      font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
      doc.head.append(font);
    }
    host.innerHTML=render(s);
    root=host.firstElementChild as HTMLElement;
    main=root.querySelector('.bg-main')!;
    story=root.querySelector('.bg-reader')!;
    cards=Array.from(main.querySelectorAll<HTMLElement>('.bg-card'));
    hover=coverMotion(win,root,cards,s);
    main.querySelector('.bg-toggle')?.removeAttribute('hidden');
    for(const img of root.querySelectorAll('img'))if(img.complete&&!img.naturalWidth)img.hidden=true;
    active=-1;pointer=false;theme();sync();
  }
  build();replay();
  host.addEventListener('error',e=>{
    if(e.target instanceof win.HTMLImageElement)e.target.hidden=true;
  },{capture:true,...opts});
  host.addEventListener('click',e=>{
    const target=(e.target as Element).closest('button,summary,a');
    if(!target||stopped())return;
    if(target.matches('a')){
      if(host.closest('#catalogue-content'))e.preventDefault();
      return;
    }
    if(target.matches('.bg-toggle')){
      cancel();clear();
      root.dataset.view=root.dataset.view==='cards'?'list':'cards';
      cards.forEach((card,i)=>reveal(card,s.openTime,Math.min(i,5)*s.stagger*.5));
      return;
    }
    if(target.matches('[data-back]'))return close();
    if(target.matches('[data-next]')){
      let next=(active+1)%cards.length;
      while(next!==active&&!cards[next].querySelector('a,summary'))next=(next+1)%cards.length;
      if(post(s.slides[next])!.href)cards[next].querySelector('a')!.click();
      else open(next);
      return;
    }
    if(target.matches('summary')){
      e.preventDefault();
      open(cards.indexOf(target.closest('.bg-card') as HTMLElement));
    }
  },opts);
  host.addEventListener('keydown',e=>{
    if(active>=0&&e.key==='Escape'){e.stopPropagation();e.preventDefault();close();}
  },opts);
  host.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||active>=0||stopped()||root.querySelector('.bg-flight'))return;
    pointer=true;win.clearTimeout(demo);
    win.cancelAnimationFrame(frame);
    frame=win.requestAnimationFrame(()=>hover.point(e.clientX,e.clientY));
  },opts);
  host.addEventListener('pointerleave',()=>{pointer=false;clear();cycle();},opts);
  host.addEventListener('focusin',e=>{
    if(thumbnail)clear();
    const target=e.target as HTMLElement;
    if(!still()&&active<0&&target.matches('.bg-hit:focus-visible')){
      hover.target(cards.indexOf(target.closest('.bg-card') as HTMLElement));
    }
  },opts);
  host.addEventListener('focusout',()=>{
    if(!pointer)hover.clear();
    if(thumbnail)win.queueMicrotask(cycle);
  },opts);
  const observer=win.IntersectionObserver&&new win.IntersectionObserver(entries=>{
    const next=entries[entries.length-1].isIntersecting;
    if(visible!==next){visible=next;sync();}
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
      const samePosts=s.slides.length===next.slides.length&&s.slides.every((row,i)=>next.slides[i]===row);
      const changed=(Object.keys(next) as (keyof Settings)[]).filter(k=>k==='slides'?!samePosts:s[k]!==next[k]);
      if(!changed.length)return;
      if(changed.every(k=>liveMotion.has(k))){
        Object.assign(s,next);
        sync();
        return;
      }
      const view=root.dataset.view;
      const current=active;
      const sameLayout=s.view===next.view&&s.switcher===next.switcher;
      s=next;build();
      if(sameLayout&&view)root.dataset.view=view;
      if(current>=0&&sameLayout&&samePosts){
        active=current;
        main.hidden=true;story.hidden=false;story.innerHTML=reader(s,active);
      }
    },
    pause(){paused=true;sync();},
    resume(){paused=false;sync();},
    destroy(){dead=true;clear(true);cancel();events.abort();observer?.disconnect();themes.disconnect();font?.remove();host.replaceChildren();},
  };
}
