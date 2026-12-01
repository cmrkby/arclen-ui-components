import {clamp,decodeSlide,resolveSettings,type Settings} from './settings';
import {geometry,iris,modulo,ring,seat} from './geometry';
import {stills} from './media';
export {defaults,resolveSettings,type Settings} from './settings';
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const css=(v:Record<string,string|number>)=>Object.entries(v).map(([k,val])=>'--pr-'+k+':'+val).join(';');
function theme(s:Settings){
  const g=geometry(s);
  const rgb=parseInt(s.ground.slice(1),16);
  const brightness=.299*(rgb>>16)+.587*((rgb>>8)&255)+.114*(rgb&255);
  return css({'control-scheme':brightness>130?'light':'dark','drop-blur':brightness>130?'3px':'1px','edge-y':brightness>130?'-1px':'1px',arrow:brightness>130?'#141B34':'#ffffff',ground:s.ground,halo:s.belly,frame:s.frame,shine:s.highlight,bezel:s.bezel,h:g.h,w:g.w,cw:g.cw,ch:g.ch,
    inset:g.inset,r:g.w*.172,radius:s.radius+'px','halo-opacity':s.halo/100,grid:s.grid?1:0});
}
function media(raw:string,side:boolean){
  const row=decodeSlide(raw)!;
  const video=row.video?row.src:'';
  const poster=row.src?(video?'':row.src):stills[row.id];
  const frame=css({x:row.x+'%',y:row.y+'%',z:row.zoom/100,mx:row.mx+'%',my:row.my+'%',mz:row.mz/100});
  const label=side?'':esc(row.alt||row.title);
  return video?'<video muted loop playsinline preload="metadata" aria-label="'+label+'" style="'+frame+'" src="'+esc(video)+'"'+(poster?' poster="'+esc(poster)+'"':'')+'></video>':
    '<img alt="'+label+'" draggable="false" style="'+frame+'" src="'+esc(poster)+'">';
}
function navigationArrow(direction:'previous'|'next'){
  const next=direction==='next';
  const path=next?'M9 6L13.62 10.62C14.59 11.59 14.59 12.41 13.62 13.38L9 18':'M15 18L10.38 13.38C9.41 12.41 9.41 11.59 10.38 10.62L15 6';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><g transform="translate(${next?0.32:-0.32} 0)"><path d="${path}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" stroke-miterlimit="10"/></g></svg>`;
}
function contents(s:Settings){
  const active=s.openingItem-1;
  const cards=s.items.map((row,i)=>'<div class="pr-card" data-slot="'+i+'">'+media(row,true)+'<i class="pr-shade"></i></div>').join('');
  const panes=s.items.map((row,i)=>'<div class="pr-pane" data-index="'+i+'" aria-hidden="'+(i!==active)+'" style="visibility:'+(i===active?'visible':'hidden')+'"><div class="pr-image">'+media(row,false)+'</div><i class="pr-shade"></i></div>').join('');
  return '<div class="pr-stack" aria-hidden="true">'+cards+'</div><div class="pr-phone"><i class="pr-key"></i><i class="pr-key"></i><i class="pr-key"></i><i class="pr-key"></i>'+(s.shellImage?'<img class="pr-shell-overlay" alt="" draggable="false" src="'+esc(s.shellImage)+'">':'')+'<i class="pr-band"></i><i class="pr-glass"></i><div class="pr-screen">'+panes+'<i class="pr-island"></i><i class="pr-home"></i><i class="pr-glare"></i></div></div><div class="pr-controls"><button class="pr-prev" type="button" aria-label="Previous slide">'+navigationArrow('previous')+'</button><button class="pr-next" type="button" aria-label="Next slide">'+navigationArrow('next')+'</button></div><span class="pr-count" aria-live="off"></span>';
}
function flags(s:Settings){
  return [s.shellImage&&'overlay',s.glare&&'glare',s.island&&'island',s.homeBar&&'home',s.edgeFade&&'fade',s.showControls&&s.items.length>1&&'controls',s.items.length===1&&'single'].filter(Boolean).join(' ');
}
export function render(input:unknown={}){
  const s=resolveSettings(input);
  return '<section class="pr-stage" role="region" aria-label="Media carousel" aria-roledescription="carousel" tabindex="0" data-finish="'+s.shellFinish+'" data-flags="'+flags(s)+'" data-active="'+(s.openingItem-1)+'" data-intro="'+(s.entrance?'running':'settled')+'" style="'+theme(s)+'">'+contents(s)+'</section>';
}

export function mount(host:HTMLElement,input:unknown={}){
  let s=resolveSettings(input),g=geometry(s);
  host.innerHTML=render(s);
  const stage=host.querySelector<HTMLElement>('.pr-stage')!;
  const preference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let pos=s.openingItem-1,goal=pos,velocity=0;
  let intro=s.entrance&&!preference?.matches?0:-1;
  let hover=false,focus=false,paused=false,visible=true,dead=false;
  let frame=0,last=0,autoTimer:ReturnType<typeof setTimeout>|undefined,snap:ReturnType<typeof setTimeout>|undefined;
  let grab:{id:number;lastX:number;lastT:number;speed:number;distance:number;hit:number;unit:number}|null=null;
  let cards:HTMLElement[]=[],panes:HTMLElement[]=[],count:HTMLElement;
  let lastShown=-1;
  let videoNodes:{video:HTMLVideoElement;side:boolean;index:number;playing:boolean}[]=[];
  const n=()=>s.items.length;
  const allowed=()=>!paused&&visible&&!document.hidden&&!dead;
  function bind(){
    cards=[...stage.querySelectorAll<HTMLElement>('.pr-card')];panes=[...stage.querySelectorAll<HTMLElement>('.pr-pane')];
    count=stage.querySelector<HTMLElement>('.pr-count')!;
    videoNodes=[...stage.querySelectorAll<HTMLVideoElement>('video')].map(video=>{
      const side=video.closest<HTMLElement>('.pr-card');
      return {video,side:!!side,index:Number(side?.dataset.slot??video.closest<HTMLElement>('.pr-pane')?.dataset.index),playing:false};
    });lastShown=-1;
  }
  function syncVideo(){
    const from=modulo(Math.floor(pos),n()),to=modulo(Math.ceil(pos),n());
    for(const node of videoNodes){
      const distance=Math.abs(ring(node.index-pos,n()));
      const playing=allowed()&&!preference?.matches&&(node.side?s.sideVideos&&distance>.015&&seat(distance,n(),s,g).opacity>.01:node.index===from||node.index===to);
      if(node.playing===playing)continue;
      node.playing=playing;
      if(playing)node.video.play()?.catch(()=>{});else node.video.pause();
    }
  }
  function paint(){
    const total=n(),base=Math.floor(pos),from=modulo(base,total),to=modulo(base+1,total),fraction=pos-base;
    const e=(1-Math.cos(Math.PI*fraction))/2;
    for(let i=0;i<total;i++){
      const d=ring(i-pos,total),a=Math.abs(d),place=seat(d,total,s,g),card=cards[i];
      const show=a>.002&&place.opacity>.002;
      card.style.visibility=show?'visible':'hidden';
      if(show){
        const progress=intro<0?1:1-(1-clamp((intro-s.stagger*a)/s.entranceTime,0,1))**4;
        const lean=preference?.matches?0:clamp(-velocity*2.4,-s.lean,s.lean);
        card.style.transform='translate(-50%,-50%) translateX(calc(var(--pr-u) * '+(place.x*progress)+')) rotateY('+lean+'deg) scale('+(place.scale*(.92+.08*progress))+')';
        card.style.zIndex=String(200-Math.round(a*20));card.style.opacity=String(place.opacity);
        card.style.setProperty('--pr-shade',String(place.shade));
      }
      const pane=panes[i],incoming=i===to&&to!==from&&e>.0005;
      pane.style.visibility=incoming||i===from?'visible':'hidden';
      if(incoming||i===from){
        pane.style.zIndex=incoming?'2':'1';
        pane.style.clipPath=incoming&&s.wipe!=='fade'?iris(e,g.w-2*g.inset,g.h-2*g.inset,s.wipe==='liquid'):'none';
        pane.style.opacity=String(incoming&&s.wipe==='fade'?e:1);
        pane.style.setProperty('--pr-scale',String(incoming?1.22-.22*e:1-.07*e));
        pane.style.setProperty('--pr-shade',String(incoming?.35*(1-e):.6*e));
      }
    }
    const active=modulo(Math.round(pos),total);
    if(active!==lastShown){
      stage.dataset.active=String(active);panes.forEach((p,i)=>p.setAttribute('aria-hidden',String(active!==i)));
      const row=decodeSlide(s.items[active])!;count.textContent='Slide '+(active+1)+' of '+total+(row.alt?'. '+row.alt:'');lastShown=active;
    }
    stage.dataset.intro=intro<0?'settled':'running';syncVideo();
  }
  function clearAuto(){clearTimeout(autoTimer);autoTimer=undefined;}
  function queueAuto(){
    clearAuto();
    if(!allowed()||preference?.matches||!s.autoplay||totalIsStill()||grab||intro>=0||Math.abs(goal-pos)>.0001||s.pauseOnHover&&(hover||focus))return;
    autoTimer=setTimeout(()=>move(1),s.interval);
  }
  function totalIsStill(){return n()<2;}
  function tick(now:number){
    frame=0;if(!allowed())return;
    const dt=last?clamp(now-last,0,64):0;last=now;
    if(intro>=0){intro+=dt;if(intro>=s.entranceTime+s.stagger*(Math.min(s.span,Math.floor(n()/2))+1))intro=-1;}
    if(!grab){
      const time=dt/1000,w=Math.sqrt(s.stiffness),offset=pos-goal,v=velocity+w*offset,decay=Math.exp(-w*time);
      pos=goal+(offset+v*time)*decay;velocity=(velocity-w*v*time)*decay;
      if(Math.abs(pos-goal)<.0004&&Math.abs(velocity)<.004){pos=goal;velocity=0;}
    }
    paint();
    if(intro>=0||!grab&&(pos!==goal||velocity!==0))frame=requestAnimationFrame(tick);
    else{last=0;queueAuto();}
  }
  function wake(){
    if(!allowed())return;
    clearAuto();
    if(preference?.matches){intro=-1;pos=goal;velocity=0;paint();return;}
    if(!frame){last=0;frame=requestAnimationFrame(tick);}
  }
  function move(dir:number){if(n()<2)return;clearTimeout(snap);intro=-1;goal=Math.round(goal)+dir;wake();}
  function stop(){
    cancelAnimationFrame(frame);frame=0;last=0;clearAuto();clearTimeout(snap);
    grab=null;goal=Math.round(goal);
  }
  function environment(){if(allowed())wake();else stop();syncVideo();}
  function wheel(e:WheelEvent){
    if(!allowed()||s.wheel==='off'||totalIsStill()||e.ctrlKey)return;
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:s.wheel==='both'?e.deltaY:0;
    if(!delta)return;
    e.preventDefault();intro=-1;
    goal=clamp(goal+delta*(e.deltaMode===1?32:e.deltaMode===2?420:1)/360,Math.round(pos)-3,Math.round(pos)+3);
    if(preference?.matches){clearTimeout(snap);snap=setTimeout(()=>{goal=Math.round(goal);wake();},150);return;}
    clearTimeout(snap);snap=setTimeout(()=>{goal=Math.round(goal);wake();},150);wake();
  }
  function key(e:KeyboardEvent){
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}
    if(e.key==='Home'||e.key==='End'){e.preventDefault();intro=-1;goal=e.key==='Home'?0:n()-1;wake();}
  }
  function down(e:PointerEvent){
    if(!allowed()||totalIsStill()||e.button!==0||grab||!(e.target instanceof Element)||e.target.closest('button'))return;
    clearTimeout(snap);clearAuto();const rect=stage.getBoundingClientRect();
    grab={id:e.pointerId,lastX:e.clientX,lastT:performance.now(),distance:0,speed:0,hit:Number(e.target.closest<HTMLElement>('.pr-card')?.dataset.slot??-1),unit:Math.max(40,Math.min(rect.height*.01,rect.width*.0195)*g.first)};
    try{stage.setPointerCapture(e.pointerId);}catch{/* A pointer can leave before capture. */}
  }
  function drag(e:PointerEvent){
    if(!grab||e.pointerId!==grab.id)return;
    const dx=e.clientX-grab.lastX,now=performance.now(),step=-dx/grab.unit;
    grab.distance+=Math.abs(dx);grab.lastX=e.clientX;
    grab.speed=.65*grab.speed+.35*step/Math.max(.001,(now-grab.lastT)/1000);grab.lastT=now;
    if(grab.distance>=6){intro=-1;goal+=step;velocity=grab.speed;if(!preference?.matches){pos=goal;paint();}}
  }
  function release(e:PointerEvent){
    if(!grab||e.pointerId!==grab.id)return;
    if(e.type==='pointercancel'){goal=Math.round(pos);}
    else if(grab.distance<6&&grab.hit>=0){goal=Math.round(pos)+ring(grab.hit-Math.round(pos),n());}
    else{goal=Math.round(goal+clamp(grab.speed*.12,-1,1));}
    if(grab.distance>=6||grab.hit>=0)intro=-1;
    grab=null;wake();
  }
  function click(e:MouseEvent){
    const button=e.target instanceof Element?e.target.closest('button'):null;
    if(button?.classList.contains('pr-prev'))move(-1);
    if(button?.classList.contains('pr-next'))move(1);
    if(e.detail===0&&e.target instanceof Element){
      const card=e.target.closest<HTMLElement>('.pr-card');
      if(card){goal=Math.round(pos)+ring(Number(card.dataset.slot)-Math.round(pos),n());intro=-1;wake();}
    }
  }
  function enter(e:PointerEvent){if(e.pointerType!=='touch'){hover=true;if(s.pauseOnHover)clearAuto();}}
  function leave(){hover=false;queueAuto();}
  function focusIn(){focus=true;count.setAttribute('aria-live','polite');if(s.pauseOnHover)clearAuto();}
  function focusOut(e:FocusEvent){if(e.relatedTarget instanceof Node&&stage.contains(e.relatedTarget))return;focus=false;count.setAttribute('aria-live','off');queueAuto();}
  const listeners={wheel,keydown:key,pointerdown:down,pointermove:drag,pointerup:release,pointercancel:release,pointerenter:enter,pointerleave:leave,click,focusin:focusIn,focusout:focusOut};
  for(const [type,listener] of Object.entries(listeners))stage.addEventListener(type,listener as EventListener,type==='wheel'?{passive:false}:undefined);
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);environment();}):null;
  document.addEventListener('visibilitychange',environment);preference?.addEventListener?.('change',environment);
  bind();paint();observer?.observe(stage);wake();
  function replay(){stop();intro=s.entrance&&!preference?.matches?0:-1;pos=goal=s.openingItem-1;velocity=0;paint();wake();}
  return {
    next(){move(1);},previous(){move(-1);},replay,
    pause(){paused=true;environment();},resume(){paused=false;environment();},
    update(value:unknown){
      const next=resolveSettings(value);if(JSON.stringify(next)===JSON.stringify(s))return;
      const changed=next.shellImage!==s.shellImage||JSON.stringify(next.items)!==JSON.stringify(s.items),opening=next.openingItem!==s.openingItem;
      const retained=s.items[modulo(Math.round(pos),n())];s=next;g=geometry(s);
      stage.style.cssText=theme(s);stage.dataset.flags=flags(s);stage.dataset.finish=s.shellFinish;
      if(changed){stop();for(const node of videoNodes)if(node.playing)node.video.pause();stage.innerHTML=contents(s);bind();}
      if(opening)replay();
      else{
        if(changed){const index=s.items.indexOf(retained);pos=goal=index<0?clamp(Math.round(pos),0,n()-1):index;velocity=0;}
        if(!s.entrance)intro=-1;paint();wake();
      }
    },
    destroy(){dead=true;stop();syncVideo();observer?.disconnect();
      for(const [type,listener] of Object.entries(listeners))stage.removeEventListener(type,listener as EventListener);
      preference?.removeEventListener?.('change',environment);document.removeEventListener('visibilitychange',environment);stage.remove();}
  };
}
