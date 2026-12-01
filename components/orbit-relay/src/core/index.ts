import {arclenSymbol,artwork} from './artwork';
import {decodeLogo,resolveSettings,type Settings} from './settings';
export {defaults,resolveSettings,type Settings} from './settings';

function escape(value:string) {
  return value.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
}

export function position(index:number,active:number,count:number,radius:number) {
  let distance = (index-active+count)%count;
  if (distance > count/2) distance -= count;
  const steps = Math.abs(distance);
  // Pack extra marks into the masked rear arc when the ring is crowded.
  const rearSteps = Math.max(1, Math.floor(count/2)-3);
  const rearSpacing = Math.min(120, (Math.PI*1.1*radius-426)/rearSteps);
  const length = [0,156,296][steps] ?? (426 + rearSpacing*(steps-3));
  const angle = Math.sign(distance)*length/radius*180/Math.PI;
  return {angle, size:[120,100,90][steps] ?? 80, pad:[20,16,14][steps] ?? 12};
}

function stageStyle(s:Settings) {
  const capsuleThickness = 120 + 2*s.capsulePadding;
  const curve = {spring:'var(--or-spring)',smooth:'ease-in-out',linear:'linear'}[s.easing];
  // Choose the raised button finish against the actual backdrop, including custom palettes.
  const [r,g,b] = [1,3,5].map(i=>parseInt(s.ground.slice(i,i+2),16)/255)
    .map(channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4);
  const dark=r*0.2126+g*0.7152+b*0.0722<0.179;
  const rim=s.rimOpacity/6;
  const raisedShadow=dark
    ? `0 1px 1px rgb(0 0 0 / 24%), inset 0 1px 0 rgb(255 255 255 / ${0.06*rim}), inset 0 0 0 1px rgb(255 255 255 / ${0.04*rim})`
    : `0 1px 3px rgb(0 0 0 / 4%), inset 0 -1px 0 rgb(0 0 0 / ${0.08*rim}), inset 0 0 0 1px rgb(196 196 196 / ${0.1*rim}), inset 0 0 0 1px rgb(0 0 0 / ${0.08*rim})`;
  return Object.entries({
    'capsule-shadow':s.capsuleEdge==='raised'?raisedShadow:'inset 0 2px 3px color-mix(in srgb,var(--or-edge) 3%,transparent),0 15px 36px #0000000c',
    'capsule-border':s.capsuleEdge==='raised'?'transparent':'color-mix(in srgb,var(--or-edge) var(--or-rim),transparent)',
    ground:s.ground,surface:s.surface,ink:s.ink,edge:s.edge,light:s.glow,scale:s.scale/100,
    radius:s.radius+'px',hub:s.hubScale+'%',logo:s.logoScale+'%',track:s.showTrack?1:0,
    'phone-scale':s.scale*s.phoneScale/10000, x:s.centerX+'%', y:s.centerY+'%',
    'track-opacity':s.trackOpacity+'%',offset:(120+s.hubGap)/2+'px',
    thickness:capsuleThickness+'px',length:(capsuleThickness+120+s.hubGap)+'px',
    glass:s.glassOpacity+'%','glass-end':s.glassOpacity*.6+'%',rim:s.rimOpacity+'%',
    neighbor:s.neighborOpacity/100,curve,'layout-time':s.turnDuration+'ms',
    'halo-width':s.haloWidth+'px','halo-blur':s.haloBlur+'px',
    duration:s.duration+'ms',sweep:s.sweep+'ms',strength:s.glowStrength/100,
  }).map(([name,value])=>'--or-'+name+':'+value).join(';');
}

function nodes(s:Settings) {
  return s.logos.map((raw,index) => {
    const row = decodeLogo(raw)!;
    const {angle,size,pad} = position(index,s.startingLogo-1,s.logos.length,s.radius);
    const style = `--or-angle:${angle}deg;--or-size:${size}px;--or-pad:${pad}px;--or-accent:${row.accent};--or-zoom:${row.zoom/100};--or-x:${row.frameX}%;--or-y:${row.frameY}%;--or-mz:${row.mobileZoom/100};--or-mx:${row.mobileX}%;--or-my:${row.mobileY}%`;
    const mark = row.image ? `<img src="${escape(row.image)}" alt="" draggable="false" />` : artwork(row.artwork);
    return `<div class="or-arm${index===s.startingLogo-1?' or-active':''}" style="${style}"><div class="or-pin"><div class="or-keep"><button class="or-node" data-index="${index}" type="button" tabindex="-1" aria-label="Select ${escape(row.label)}"><span class="or-art"><span>${mark}</span></span></button></div></div></div>`;
  }).join('');
}

export function render(input:unknown={}):string {
  const s = resolveSettings(input);
  const first = decodeLogo(s.logos[s.startingLogo-1])!;
  return `<section class="or-stage" aria-label="Orbit Relay" aria-roledescription="carousel" data-active="${s.startingLogo-1}" data-axis="${s.orientation==='vertical'?'vertical':'horizontal'}" style="${stageStyle(s)}">
    <div class="or-anchor"><div class="or-capsule"><i class="or-ray"></i></div>
    <div class="or-axis"><div class="or-rim"><div class="or-track"></div>${nodes(s)}</div></div>
    <button class="or-hub" aria-label="Next logo, currently ${escape(first.label)}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Space" type="button"><span>${arclenSymbol}</span></button></div>
    <span class="or-status" aria-live="off">${escape(first.label)}</span></section>`;
}

export function mount(host:HTMLElement,input:unknown={}) {
  let settings = resolveSettings(input);
  host.innerHTML = render(settings);
  const stage = host.querySelector<HTMLElement>('.or-stage')!;
  const hub = stage.querySelector<HTMLButtonElement>('.or-hub')!;
  const status = stage.querySelector<HTMLElement>('.or-status')!;
  const rim = stage.querySelector<HTMLElement>('.or-rim')!;
  const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let arms = Array.from(rim.querySelectorAll<HTMLElement>('.or-arm'));
  let angles:number[] = [], active=0, visible=true, paused=false, userPaused=false, destroyed=false;
  let hovered=false, focused=false;
  let clock:ReturnType<typeof setTimeout>|undefined;
  let frame=0;

  function measure() {
    const vertical = settings.orientation === 'vertical' || (settings.orientation==='auto' && stage.offsetWidth <= settings.breakpoint);
    stage.dataset.axis = vertical ? 'vertical' : 'horizontal';
  }
  function sweepLight() {
    stage.dataset.sweep = stage.dataset.sweep === 'a' ? 'b' : 'a';
  }
  function select(value:number,manual=false) {
    const count = arms.length;
    active = (value%count+count)%count;
    stage.dataset.active = String(active);
    arms.forEach((arm,i) => {
      const p = position(i,active,count,settings.radius);
      const previous = angles[i] ?? p.angle;
      const angle = previous + ((p.angle-previous+180)%360+360)%360 - 180;
      angles[i] = angle;
      arm.classList.toggle('or-active', i===active);
      arm.style.setProperty('--or-angle',angle+'deg');
      arm.style.setProperty('--or-size',p.size+'px');
      arm.style.setProperty('--or-pad',p.pad+'px');
    });
    const row = decodeLogo(settings.logos[active])!;
    const current = row.label;
    stage.style.setProperty('--or-active-glow', 'color-mix(in srgb, '+row.accent+' '+settings.logoGlowBlend+'%, var(--or-light))');
    hub.setAttribute('aria-label','Next logo, currently '+current);
    status.setAttribute('aria-live',manual ? 'polite' : 'off');
    status.textContent = current;
    sweepLight();
  }
  function showOpening(){
    stage.dataset.opening='';
    select(settings.startingLogo-1);
    // Commit the opening positions before enabling handoff transitions again.
    stage.getBoundingClientRect();
    delete stage.dataset.opening;
  }
  function schedule() {
    clearTimeout(clock);
    const suspended=!visible || paused || userPaused || document.hidden || (settings.pauseOnInteraction && (hovered || focused));
    const playing = !destroyed && !suspended && !media?.matches && settings.autoplay && arms.length>1;
    stage.dataset.playing = String(playing);
    stage.dataset.suspended = String(suspended);
    if (playing) clock=setTimeout(() => {
      select(active + (settings.direction==='reverse'?-1:1)); schedule();
    },settings.interval);
  }
  function manualSelect(index:number) {select(index,true);schedule();}
  function click(e:Event) {
    const target=e.target;
    if (!(target instanceof Element)) return;
    if (target.closest('.or-hub')) manualSelect(active+1);
    else {
      const node=target.closest<HTMLButtonElement>('.or-node');
      if (node) manualSelect(Number(node.dataset.index));
    }
  }
  function key(e:KeyboardEvent) {
    if(e.key===' '){e.preventDefault();userPaused=!userPaused;schedule();return;}
    const delta = ['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0;
    if(delta){e.preventDefault();manualSelect(active+delta);}
  }
  function enter(event:PointerEvent){if(event.pointerType!=='touch'){hovered=true;schedule();}}
  function leave(){hovered=false;schedule();}
  function focusIn(){focused=true;schedule();}
  function focusOut(event:FocusEvent){focused=event.relatedTarget instanceof Node && stage.contains(event.relatedTarget);schedule();}
  stage.addEventListener('pointerenter',enter);stage.addEventListener('pointerleave',leave);
  stage.addEventListener('focusin',focusIn);stage.addEventListener('focusout',focusOut);
  stage.addEventListener('click',click);stage.addEventListener('keydown',key);
  document.addEventListener('visibilitychange',schedule);
  media?.addEventListener?.('change',schedule);
  let resize:ResizeObserver|undefined, intersection:IntersectionObserver|undefined;
  // Responsive mode measures the host after its opening frame.
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
    measure();
    if(typeof ResizeObserver!=='undefined'){resize=new ResizeObserver(measure);resize.observe(stage);}
    else window.addEventListener('resize',measure);
  });});
  if(typeof IntersectionObserver!=='undefined'){
    intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;schedule();});
    intersection.observe(stage);
  }
  select(settings.startingLogo-1);schedule();
  return {
    update(next:unknown) {
      if(destroyed)return;
      const resolved=resolveSettings(next);
      if(JSON.stringify(resolved)===JSON.stringify(settings))return;
      const changed=JSON.stringify(resolved.logos)!==JSON.stringify(settings.logos);
      const changedStart=resolved.startingLogo!==settings.startingLogo;
      settings=resolved;
      stage.style.cssText=stageStyle(settings);
      if(changed){
        rim.querySelectorAll('.or-arm').forEach(node=>node.remove());
        rim.insertAdjacentHTML('beforeend',nodes(settings));
        arms=Array.from(rim.querySelectorAll<HTMLElement>('.or-arm'));
        angles=[];
      }
      measure();
      if(changedStart)showOpening();else select(Math.min(active,arms.length-1));
      schedule();
    },
    replay(){if(!destroyed){userPaused=false;showOpening();schedule();}},
    pause(){paused=true;schedule();},
    resume(){paused=false;schedule();},
    destroy(){
      destroyed=true;clearTimeout(clock);cancelAnimationFrame(frame);resize?.disconnect();intersection?.disconnect();
      window.removeEventListener('resize',measure);media?.removeEventListener?.('change',schedule);
      document.removeEventListener('visibilitychange',schedule);
      stage.removeEventListener('pointerenter',enter);stage.removeEventListener('pointerleave',leave);
      stage.removeEventListener('focusin',focusIn);stage.removeEventListener('focusout',focusOut);
      stage.removeEventListener('click',click);stage.removeEventListener('keydown',key);stage.remove();
    },
  };
}
