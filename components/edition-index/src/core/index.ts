import {cardGeometry,measure} from './geometry';
import {clamp,readItem,resolveSettings,type Settings} from './settings';
export {defaults,resolveSettings,type Settings} from './settings';

const escape=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
type Dimensions=ReturnType<typeof measure>;
type CardGeometry=ReturnType<typeof cardGeometry>[number];
const variables=(values:Record<string,string|number>)=>Object.entries(values).map(([k,v])=>'--ei-'+k+':'+v).join(';');
function theme(s:Settings){
  return variables({ground:s.ground,ink:s.ink,muted:s.muted,rule:s.rule,marker:s.marker,scrim:s.scrim/100,
    align:s.textAlign,'year-size':s.yearSize+'px','title-size':s.titleSize+'px','caption-size':s.captionSize+'px',
    brightness:s.brightness+'%',saturation:s.saturation+'%',contrast:s.contrast+'%',coverage:s.gradientCoverage+'%',
    divisions:s.tickSubdivisions,travel:s.entranceTravel+'px',
    entrance:s.entrance+'ms',fade:Math.round(s.entrance*8/11)+'ms',stagger:s.stagger+'ms',radius:s.radius+'px'});
}
function dimensions(m:Dimensions){
  return variables({width:m.open+'px',height:m.cardHeight+'px',step:m.step+'px',gap:m.rulerGap+'px',scale:m.scale,pad:m.padding+'px'});
}
function frame(g:CardGeometry){
  return variables({left:g.left+'px',x:g.insetX+'px',y:g.insetY+'px',corner:g.radius+'px',show:g.show,
    pan:g.pan+'px',zoom:g.zoom,veil:g.veil,shade:g.shade});
}
function cards(s:Settings,m:Dimensions){
  const first=s.openingItem-1;
  const frames=cardGeometry(s.milestones.length,first,m,s);
  return s.milestones.map((raw,i)=>{
    const item=readItem(raw,i);
    const imageStyle=variables({fx:item.x+'%',fy:item.y+'%',fz:item.zoom/100,mx:item.mx+'%',my:item.my+'%',mz:item.mz/100});
    return `<button type="button" class="ei-card" data-index="${i}" aria-label="${escape(item.year+' · '+item.title)}" aria-pressed="${i===first}" tabindex="${i===first?0:-1}" style="${frame(frames[i])}">
      <span class="ei-enter" style="--ei-i:${i}"><span class="ei-image"><img src="${escape(item.image)}" alt="${escape(item.alt)}" draggable="false" style="${imageStyle}"></span>
      <span class="ei-shade"></span><span class="ei-veil"></span><span class="ei-copy"><span class="ei-date"${s.showYear?'':' hidden'}>${escape(item.year)}</span>
      <span class="ei-title"${s.showTitle?'':' hidden'}>${escape(item.title)}</span><span class="ei-caption"${s.showCaption?'':' hidden'}>${escape(item.caption)}</span></span></span></button>`;
  }).join('');
}
function years(s:Settings){
  return s.milestones.map((raw,i)=>`<button type="button" class="ei-year" data-index="${i}" aria-label="${escape('Go to '+readItem(raw,i).year)}" aria-current="${i===s.openingItem-1?'step':'false'}" tabindex="${i===s.openingItem-1?0:-1}" style="--ei-i:${i}"><span>${escape(readItem(raw,i).year)}</span></button>`).join('');
}
export function render(input:unknown={}){
  const s=resolveSettings(input),m=measure(1200,800,s),first=s.openingItem-1;
  return `<section class="ei-scroll" data-copy-position="${s.copyPosition}" data-ruler-position="${s.rulerPosition}" aria-label="Milestone timeline" style="${theme(s)}"><div class="ei-stage${s.entrance>0?' ei-pending':''}" data-active="${first}" style="${dimensions(m)}">
    <div class="ei-track">${cards(s,m)}</div>
    <div class="ei-ruler" role="group" aria-label="Choose a milestone"${s.showRuler?'':' hidden'}><div class="ei-ticks" style="--ei-progress:${first}">${years(s)}</div><i class="ei-marker" aria-hidden="true"></i></div>
    </div><div class="ei-runway" aria-hidden="true" style="height:${Math.max(0,s.milestones.length-1)*80}%"></div></section>`;
}

export function mount(host:HTMLElement,input:unknown={}){
  let s=resolveSettings(input);
  host.innerHTML=render(s);
  const scroll=host.querySelector<HTMLElement>('.ei-scroll')!;
  const stage=scroll.querySelector<HTMLElement>('.ei-stage')!;
  const track=stage.querySelector<HTMLElement>('.ei-track')!;
  const ruler=stage.querySelector<HTMLElement>('.ei-ruler')!;
  const ticks=ruler.querySelector<HTMLElement>('.ei-ticks')!;
  const runway=scroll.querySelector<HTMLElement>('.ei-runway')!;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let panels=Array.from(track.querySelectorAll<HTMLButtonElement>('.ei-card'));
  let marks=Array.from(ticks.querySelectorAll<HTMLButtonElement>('.ei-year'));
  let focused=s.openingItem-1, aim=focused,selected=-1,velocity=0;
  let box=measure(scroll.clientWidth||1200,scroll.clientHeight||800,s);
  let travel:{start:number;end:number;time:number}|null=null;
  let lastTime=0,raf=0,paused=false,visible=true,destroyed=false;
  let snapTimer:ReturnType<typeof setTimeout>|undefined;
  let guardUntil=0;
  const last=()=>s.milestones.length-1;
  const span=()=>Math.max(0,scroll.scrollHeight-scroll.clientHeight);
  const scrollFor=(index:number)=>last()?span()*index/last():0;
  const readPosition=()=>span()?clamp(scroll.scrollTop/span()*last(),0,last()):0;
  const idle=()=>paused||!visible||document.hidden||destroyed;
  function paint(){
    const at=clamp(focused,0,last()),nearest=Math.round(at);
    const stack=cardGeometry(panels.length,at,box,s);
    panels.forEach((p,i)=>{p.style.cssText=frame(stack[i]);});
    ticks.style.setProperty('--ei-progress',String(at));
    if(selected!==nearest){
      panels.forEach((p,i)=>{p.tabIndex=i===nearest?0:-1;p.setAttribute('aria-pressed',String(i===nearest));});
      marks.forEach((p,i)=>{p.tabIndex=i===nearest?0:-1;p.setAttribute('aria-current',i===nearest?'step':'false');});
      stage.dataset.active=String(nearest);selected=nearest;
    }
  }
  function tick(now:number){
    raf=0;
    if(idle())return;
    if(travel){
      const fraction=clamp((now-travel.time)/s.duration,0,1);
      const eased=(1-Math.cos(Math.PI*fraction))/2;
      scroll.scrollTop=travel.start+(travel.end-travel.start)*eased;
      if(fraction===1)travel=null;
    }
    aim=readPosition();
    const dt=Math.min(48,Math.max(1,now-(lastTime||now-16)))/1000;lastTime=now;
    const steps=Math.ceil(dt/.008),h=dt/steps;
    for(let i=0;i<steps;i++){
      velocity+=((aim-focused)*260-32*velocity)*h;
      focused=clamp(focused+velocity*h,0,last());
    }
    const moving=Math.abs(aim-focused)>.0002||Math.abs(velocity)>.002;
    if(!moving){focused=aim;velocity=0;}
    paint();
    if(travel||moving)raf=requestAnimationFrame(tick);
  }
  function wake(){if(!idle()&&!raf){lastTime=0;raf=requestAnimationFrame(tick);}}
  function halt(){cancelAnimationFrame(raf);raf=0;travel=null;clearTimeout(snapTimer);guardUntil=0;}
  function seek(index:number,instant=false){
    const target=clamp(Math.round(index),0,last());
    clearTimeout(snapTimer);
    if(instant||reduced?.matches||idle()){
      halt();scroll.scrollTop=scrollFor(target);focused=aim=target;velocity=0;paint();return;
    }
    if(Math.abs(scroll.scrollTop-scrollFor(target))<.6){wake();return;}
    const now=performance.now();
    travel={start:scroll.scrollTop,end:scrollFor(target),time:now};guardUntil=now+s.duration+260;wake();
  }
  function resize(){
    const keep=focused;
    box=measure(scroll.clientWidth||1200,scroll.clientHeight||800,s);
    stage.style.cssText=dimensions(box);seek(keep,true);
  }
  function replay(){
    halt();seek(s.openingItem-1,true);
    stage.classList.remove('ei-entrance','ei-pending');
    if(!reduced?.matches&&s.entrance>0){void stage.offsetHeight;stage.classList.add('ei-entrance');}
  }
  function onScroll(){
    aim=readPosition();
    if(reduced?.matches){focused=aim;paint();}else wake();
    clearTimeout(snapTimer);
    if(!travel&&!idle())snapTimer=setTimeout(()=>{
      if(Math.abs(readPosition()-Math.round(readPosition()))>.002)seek(Math.round(readPosition()));
    },180);
  }
  function wheel(e:WheelEvent){
    if(idle()||e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX)||!e.deltaY)return;
    const step=Math.sign(e.deltaY);
    if(performance.now()<guardUntil){e.preventDefault();return;}
    const current=Math.round(readPosition()),target=clamp(current+step,0,last());
    if(current===target)return;
    e.preventDefault();seek(target);
  }
  function click(e:Event){
    const hit=e.target instanceof Element?e.target.closest<HTMLButtonElement>('button[data-index]'):undefined;
    if(hit&&stage.contains(hit))seek(Number(hit.dataset.index));
  }
  function key(e:KeyboardEvent){
    const current=travel&&span()?Math.round(travel.end/span()*last()):Math.round(readPosition());
    const targets:Record<string,number>={ArrowRight:current+1,ArrowDown:current+1,PageDown:current+1,ArrowLeft:current-1,ArrowUp:current-1,PageUp:current-1,Home:0,End:last()};
    if(!Object.hasOwn(targets,e.key))return;
    const target=clamp(targets[e.key],0,last());e.preventDefault();seek(target);(ruler.contains(e.target as Node)?marks:panels)[target].focus({preventScroll:true});
  }
  let touchX=0,touchY=0,touchIndex=0,touching=false;
  function touchStart(e:TouchEvent){
    touching=e.touches.length===1;
    if(!touching)return;
    halt();touchIndex=Math.round(readPosition());touchX=e.touches[0].clientX;touchY=e.touches[0].clientY;
  }
  function touchEnd(e:TouchEvent){
    if(!touching||!e.changedTouches.length)return;
    touching=false;
    const dx=touchX-e.changedTouches[0].clientX,dy=touchY-e.changedTouches[0].clientY;
    const distance=Math.abs(dx)>Math.abs(dy)?dx:dy;
    if(Math.abs(distance)>=34)seek(touchIndex+Math.sign(distance));
  }
  function environment(){
    stage.style.animationPlayState=idle()?'paused':'running';stage.dataset.paused=String(idle());
    if(idle())halt();else if(reduced?.matches)seek(Math.round(readPosition()),true);else wake();
  }
  const observe=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
  observe?.observe(scroll);if(!observe)window.addEventListener('resize',resize);
  let entered=false;
  const intersection=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    visible=entries.some(e=>e.isIntersecting);environment();
    if(visible&&!entered){entered=true;replay();}
  }):null;
  scroll.addEventListener('scroll',onScroll,{passive:true});scroll.addEventListener('wheel',wheel,{passive:false});
  scroll.addEventListener('touchstart',touchStart,{passive:true});scroll.addEventListener('touchend',touchEnd,{passive:true});
  stage.addEventListener('click',click);stage.addEventListener('keydown',key);
  document.addEventListener('visibilitychange',environment);reduced?.addEventListener?.('change',environment);
  resize();
  if(intersection)intersection.observe(scroll);
  else replay();
  return {
    next(){seek(Math.round(readPosition())+1);},previous(){seek(Math.round(readPosition())-1);},replay,
    pause(){paused=true;environment();},resume(){paused=false;environment();},
    update(value:unknown){
      const next=resolveSettings(value);if(JSON.stringify(next)===JSON.stringify(s))return;
      const rows=JSON.stringify(next.milestones)!==JSON.stringify(s.milestones);
      const openingChanged=next.openingItem!==s.openingItem;const oldIndex=selected;
      s=next;
      if(!entered&&intersection)stage.classList.toggle('ei-pending',s.entrance>0);
      scroll.style.cssText=theme(s);
      scroll.dataset.copyPosition=s.copyPosition;scroll.dataset.rulerPosition=s.rulerPosition;
      if(rows){
        track.innerHTML=cards(s,box);ticks.innerHTML=years(s);
        panels=Array.from(track.querySelectorAll<HTMLButtonElement>('.ei-card'));
        marks=Array.from(ticks.querySelectorAll<HTMLButtonElement>('.ei-year'));
        runway.style.height=last()*80+'%';selected=-1;
      }
      ruler.hidden=!s.showRuler;
      for(const [selector,visible] of [['.ei-date',s.showYear],['.ei-title',s.showTitle],['.ei-caption',s.showCaption]] as const){
        for(const node of track.querySelectorAll<HTMLElement>(selector))node.hidden=!visible;
      }
      focused=openingChanged?s.openingItem-1:clamp(oldIndex,0,last());
      resize();
    },
    destroy(){
      destroyed=true;halt();observe?.disconnect();intersection?.disconnect();window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',environment);reduced?.removeEventListener?.('change',environment);
      scroll.removeEventListener('scroll',onScroll);scroll.removeEventListener('wheel',wheel);
      scroll.removeEventListener('touchstart',touchStart);scroll.removeEventListener('touchend',touchEnd);
      stage.removeEventListener('click',click);stage.removeEventListener('keydown',key);scroll.remove();
    }
  };
}
