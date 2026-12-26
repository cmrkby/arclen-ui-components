import {resolveSettings,type Settings} from './settings';
import {render} from './view';
import {sequence,clamp,paintText,smooth,seconds,dialPose,windBack,hourAngle} from './sequence';

export {render};
export {resolveSettings,defaults,type Settings} from './settings';

type Phase='enter'|'hold'|'exit'|'rewind'|'rest';
export function mount(host:HTMLElement,input:unknown={},_id?:string){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const forced=win.matchMedia?.('(forced-colors: active)');
  const light=win.matchMedia?.('(prefers-color-scheme: light)');
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail');
  let s=resolveSettings(input);
  let root:HTMLElement,type:HTMLElement,button:HTMLButtonElement|undefined;
  let font:HTMLLinkElement|undefined;
  let words:HTMLElement[]=[],units:HTMLElement[]=[],hands:SVGElement[]=[];
  let timing=sequence([],s);
  let dialIndex=-1,face:HTMLElement|null=null,glass:HTMLElement|null=null;
  let dialState=dialPose(1,0,s),rewindStart=dialState;
  let phase:Phase='rest',pos=1,elapsed=0,origin=1;
  let dead=false,paused=false,visible=true,hover=false,suppressClick=false;
  let drag:{id:number,x:number,start:number}|undefined;
  let pickup:{at:number,dial:typeof dialState,release?:number}|undefined;
  let last:number|null=null,raf=0,timer=0;
  const still=()=>!!(reduced?.matches||forced?.matches||s.mode==='still');
  const blocked=()=>dead||paused||!visible||doc.hidden||!!drag;
  const interactive=()=>s.scrub&&s.clock&&!still()&&!thumbnail && !host.closest('a,button');
  function theme(){
    const env=doc.documentElement.dataset;
    const mode=env.previewTheme||env.dsTheme||env.theme;
    const paper=mode==='light'||(mode!=='dark'&&light?.matches);
    if(s.followTheme){
      root.style.setProperty('--stg-ground',paper?'#ffffff':'#000000');
      root.style.setProperty('--stg-ink',paper?'#111111':'#ffffff');
      root.style.setProperty('--stg-accent',paper?'#ee4900':'#ff6329');
    }
    root.setAttribute('data-ready','');
  }
  function rotate(hand:SVGElement,degrees:number){
    hand.style.transform='rotate('+degrees.toFixed(3)+'deg)';
  }
  function holdHands(){
    if(!hands.length)return;
    dialState.second=s.second*6+(s.spinDirection==='reverse'?-1:1)*seconds(elapsed*s.idleSpeed/100,s.seconds);
    rotate(hands[2],dialState.second);
  }
  function paint(value:number){
    pos=clamp(value);
    paintText(units,timing,pos,s,phase==='exit');
    if(!face||!glass||!hands.length)return;
    const beat=timing.beat/timing.length;
    dialState=phase==='exit'||phase==='rewind'
      ?windBack(rewindStart,dialPose(0,beat,s),1-pos/origin)
      :dialPose(pos,beat,s);
    // A moving second hand may be between marks when the user grabs it.
    // Blend from that exact pose over the first part of the drag or release.
    if(pickup){
      const distance=pickup.release===undefined
        ?Math.abs(pos-pickup.at)/.22
        :(pos-pickup.release)/Math.max(.001,Math.min(.16,1-pickup.release));
      if(distance>=1||pos===0||(!drag&&pos===1))pickup=undefined;
      else dialState=windBack(pickup.dial,dialState,smooth(distance));
    }
    rotate(hands[0],hourAngle(s)+(dialState.minute-s.minute*6)/12);
    rotate(hands[1],dialState.minute);
    if(phase==='hold')holdHands();
    else rotate(hands[2],dialState.second);
    const preload=1-dialState.lift;
    face.style.transform=preload?'scale('+(1+preload*(s.clockPop/100-1)).toFixed(4)+') rotate('+(s.clockRoll*preload).toFixed(3)+'deg)':'';
    glass.style.transform=preload?'translateX('+(-30*preload).toFixed(2)+'%)':'';
  }
  function change(next:Phase,offset=0){
    phase=next;elapsed=offset;root.dataset.phase=next;
  }
  function measure(){
    if(dead)return;
    const tops=words.map(word=>word.offsetTop);
    const positions=s.unit==='letters'?words.flatMap((word,i)=>Array<number>(word.childElementCount).fill(tops[i])):tops;
    const wordIndices=s.unit==='letters'&&s.wordGap?words.flatMap((word,i)=>Array<number>(word.childElementCount).fill(i)):[];
    timing=sequence(positions,s,dialIndex,wordIndices);
    if(phase==='enter'&&elapsed>0)elapsed=pos*timing.length;
    paint(pos);
  }
  function cancel(){
    win.cancelAnimationFrame(raf);win.clearTimeout(timer);last=null;raf=timer=0;
  }
  function schedule(){
    if(blocked()||timer||raf||phase==='rest')return;
    last??=win.performance.now();
    if(phase==='hold'){
      const remain=s.hold-elapsed;
      // Sleep between ticks. Only the 170 ms catch needs animation frames.
      const rate=s.idleSpeed/100,ms=elapsed*rate;
      const untilTick=ms>=1000&&ms%1000<170?0:(1000-ms%1000)/rate;
      const next=!hands.length||!s.secondHand||s.seconds==='still'?remain:s.seconds==='tick'?untilTick:0;
      const wait=Math.min(remain,next);
      if(wait>16){
        timer=win.setTimeout(()=>{timer=0;raf=win.requestAnimationFrame(frame)},wait);
        return;
      }
    }
    raf=win.requestAnimationFrame(frame);
  }
  function frame(now:number){
    raf=0;
    if(blocked())return;
    // The media query can change before the browser delivers its event.
    // Commit the readable frame instead of suspending a half-finished word.
    if(still()){sync();return}
    const dt=Math.max(0,now-(last??now));last=now;
    elapsed+=phase==='hold'?dt:Math.min(64,dt);
    if(phase==='hold'){
      holdHands();
      if(elapsed>=s.hold){
        rewindStart={...dialState};origin=1;change('exit');
      }
    }else if(phase==='enter'){
      paint(elapsed/timing.length);
      if(pos>=1){
        change(s.mode==='loop'?'hold':'rest');
        host.dispatchEvent(new win.CustomEvent('staggercomplete'));
      }
    }else if(phase==='rewind'||phase==='exit'){
      const t=clamp(elapsed/(phase==='exit'?s.exit:s.rewind));
      paint(origin*(1-(phase==='exit'?t:smooth(t))));
      if(t===1)change('enter');
    }
    schedule();
  }
  function sync(){
    if(dead)return;
    if(phase==='hold'&&last!==null)elapsed+=Math.max(0,win.performance.now()-last);
    cancel();
    if(still()){
      drag=undefined;pickup=undefined;change('rest');paint(1);
    }
    if(button)button.hidden=!interactive();
    schedule();
  }
  function start(){
    cancel();drag=undefined;pickup=undefined;
    const fixed=still()||s.mode==='manual';
    change(fixed?'rest':'enter',fixed?0:-s.wait);
    paint(fixed?1:0);sync();
  }
  function replay(){
    if(dead||still())return;
    if(phase==='exit'||phase==='rewind')return;
    cancel();drag=undefined;pickup=undefined;origin=pos;rewindStart={...dialState};
    change(origin>.04?'rewind':'enter');schedule();
  }
  function seek(fraction:number){
    if(dead||still()||!Number.isFinite(fraction))return;
    cancel();pickup=undefined;change('rest');paint(fraction);
  }
  function down(e:PointerEvent){
    if(e.button!==0||drag||!interactive()||paused||!button)return;
    suppressClick=false;cancel();drag={id:e.pointerId,x:e.clientX,start:pos};
    if(phase==='hold'||phase==='rewind'||pickup)pickup={at:pos,dial:{...dialState}};
    button.setPointerCapture?.(e.pointerId);
  }
  function move(e:PointerEvent){
    if(glass&&button&&e.pointerType==='mouse'&&!paused&&!still()){
      // Measure against the fixed hit area, independent of the moving dial.
      const diameter=button.offsetWidth||1;
      const shift=(offset:number)=>(22*clamp(offset/diameter)-7).toFixed(1)+'%';
      glass.style.setProperty('--stg-x',shift(e.offsetX));
      glass.style.setProperty('--stg-y',shift(e.offsetY));
    }
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x;
    if(!suppressClick&&Math.abs(dx)<4)return;
    suppressClick=true;
    const target=clamp(drag.start+dx/s.range);
    if(phase==='exit'){
      elapsed=(1-target)*s.exit;
    }else change('rest');
    paint(target);
  }
  function up(e:PointerEvent){
    if(!drag||drag.id!==e.pointerId)return;
    drag=undefined;
    if(suppressClick&&phase!=='exit'){
      if(pickup)pickup={at:pos,dial:{...dialState},release:pos};
      change('enter',pos*timing.length);
    }else pickup=undefined;
    schedule();
  }
  function click(e:MouseEvent){
    if(!suppressClick||e.detail===0)replay();
    suppressClick=false;
  }
  function key(e:KeyboardEvent){
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const target=({ArrowLeft:pos-.1,ArrowRight:pos+.1,Home:0,End:1} as Record<string,number>)[e.key];
    if(typeof target==='number'){e.preventDefault();seek(target)}
  }
  function aim(){
    if(!thumbnail||hover||still())return;
    hover=true;
    if(phase==='hold'||phase==='rest')replay();
  }
  function leave(){hover=false}
  function build(){
    const family=s.googleFont;
    if(font&&family!==font.dataset.family){font.remove();font=undefined}
    if(family&&!font){
      font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=family;
      font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(family)+'&display=swap';
      doc.head.append(font);
    }
    const focused=!!button&&button===doc.activeElement;
    host.innerHTML=render(s);
    root=host.firstElementChild as HTMLElement;
    type=root.querySelector<HTMLElement>('.stg-type')!;
    words=Array.from(type.querySelectorAll<HTMLElement>('.stg-word'));
    units=s.unit==='letters'?Array.from(type.querySelectorAll<HTMLElement>('.stg-glyph')):words;
    hands=Array.from(type.querySelectorAll<SVGElement>('.stg-hour,.stg-minute,.stg-second'));
    button=undefined;
    const dial=type.querySelector('.stg-dial');
    face=type.querySelector('.stg-face');
    glass=type.querySelector('.stg-glass');
    dialIndex=dial?units.findIndex(unit=>dial.compareDocumentPosition(unit)&win.Node.DOCUMENT_POSITION_FOLLOWING):-1;
    if(dial&&dialIndex===-1)dialIndex=units.length;
    if(dial&&s.scrub&&!thumbnail&&!host.closest('a,button')){
      button=doc.createElement('button');button.type='button';button.className='stg-wind';
      button.setAttribute('aria-label','Replay text animation');
      button.setAttribute('aria-description','Drag left to rewind or right to advance. Use the left and right arrow keys to step through the words.');
      button.addEventListener('pointerdown',down);button.addEventListener('pointermove',move);
      button.addEventListener('pointerup',up);button.addEventListener('pointercancel',up);
      button.addEventListener('lostpointercapture',up);
      button.addEventListener('click',click);button.addEventListener('keydown',key);
      button.hidden=!interactive();
      dial.append(button);
      if(focused&&!button.hidden)button.focus({preventScroll:true});
    }
    theme();measure();resize?.disconnect();resize?.observe(type);
  }
  const resize=win.ResizeObserver&&new win.ResizeObserver(measure);
  const observer=win.IntersectionObserver&&new win.IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;sync();
  });
  const themes=new win.MutationObserver(theme);
  build();start();observer?.observe(host);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-preview-theme','data-ds-theme']});
  doc.fonts?.addEventListener('loadingdone',measure);
  light?.addEventListener('change',theme);
  reduced?.addEventListener('change',sync);forced?.addEventListener('change',sync);
  doc.addEventListener('visibilitychange',sync);
  host.addEventListener('pointermove',aim);host.addEventListener('pointerleave',leave);
  return {
    replay,seek,
    get progress(){return pos},
    update(patch:unknown){
      if(dead)return;
      const next=resolveSettings(patch,s);
      if(host.closest('#catalogue-content')&&s.followTheme&&patch&&typeof patch==='object'&&!Object.hasOwn(patch,'followTheme'))next.followTheme=true;
      const changes=(Object.keys(next) as (keyof Settings)[]).filter(k=>s[k]!==next[k]);
      if(!changes.length)return;
      const restart=changes.some(k=>['mode','unit','order','direction','stagger','lineDelay','wait','duration','curve','distance','tilt','blur','turn','overshoot','fade','spins','pauses','rhythm','wordGap','startScale','pivot','clockSync','clockStart','clockBeat','clockPop','clockRoll','spinDirection'].includes(k));
      cancel();drag=undefined;pickup=undefined;s=next;build();
      if(restart)start();
      else{root.dataset.phase=phase;sync()}
    },
    pause(){paused=true;sync()},
    resume(){if(paused){paused=false;sync()}},
    destroy(){
      dead=true;cancel();resize?.disconnect();observer?.disconnect();themes.disconnect();font?.remove();
      doc.fonts?.removeEventListener('loadingdone',measure);
      reduced?.removeEventListener('change',sync);forced?.removeEventListener('change',sync);light?.removeEventListener('change',theme);
      doc.removeEventListener('visibilitychange',sync);
      host.removeEventListener('pointermove',aim);host.removeEventListener('pointerleave',leave);
      host.replaceChildren();
    },
  };
}
