import {resolveSettings,type Settings} from './settings';
import {aperturePose,clamp,createIris,focusLight,progress} from './optics';
import {reflection,render} from './view';
export {render} from './view';
export {defaults,resolveSettings,type Settings} from './settings';

export {progress} from './optics';

// The pointer owns a physical position. Convert that position back to a time
// only on release so the automatic sweep can continue without jumping.
function phaseAt(position:number,s:Settings){
  let a=0,b=1;
  for(let i=0;i<24;i++){
    const t=(a+b)/2;
    if(progress(t,s.ease,s.curve,s.bias)<position)a=t;else b=t;
  }
  return (a+b)/2;
}

export function mount(host:HTMLElement,input:unknown={},_id?:string){
  const doc=host.ownerDocument,win=doc.defaultView!;
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const forced=win.matchMedia?.('(forced-colors: active)');
  const light=win.matchMedia?.('(prefers-color-scheme: light)');
  const thumbnail=doc.documentElement.hasAttribute('data-thumbnail');
  const catalogue=!!host.closest('#catalogue-content');
  let s=resolveSettings(input);
  let root:HTMLElement,label:HTMLElement,iris:ReturnType<typeof createIris>|null;
  let font:HTMLLinkElement|undefined;
  let dead=false,paused=false,visible=true,blocked=false,inside=false;
  let raf=0,timer=0,last:number|null=null,sleepAt=0,remaining=0;
  let sign=1,phase=0,position=0,rotation=0,target:number|null=null,done=false;
  let velocity=0,handoff=0;
  // Sample media preferences in sync, never during a frame. An early .matches
  // read can stop the clock before the media change restores solid text.
  let staticMedia=false;
  const still=()=>staticMedia||s.mode==='still';
  const stopped=()=>dead||paused||!visible||doc.hidden||still()||blocked;
  const margin=()=>Math.max(.18,s.width*.008)+s.runup/100;
  const turnPerPass=()=>s.turn*(s.spin==='follow'?sign:s.spin==='counter'?-1:1);
  function theme(){
    const env=doc.documentElement.dataset;
    const mode=env.previewTheme||env.dsTheme||env.theme;
    const paper=mode==='light'||(mode!=='dark'&&light?.matches);
    if(s.followTheme){
      root.style.setProperty('--st-ground',paper?'#ffffff':'#000000');
      root.style.setProperty('--st-ink',paper?'#111111':'#ffffff');
      root.style.setProperty('--st-accent',paper?'#ee4900':'#ff6329');
    }
    root.setAttribute('data-ready','');
  }
  const normalized=(x:number)=>clamp((x+margin())/(1+margin()*2));
  function paint(x:number){
    if(iris){
      const {turn,charge}=aperturePose(normalized(x),normalized(0),s);
      const travel=sign>0?turn:1-turn;
      iris((s.startAngle+rotation+turnPerPass()*travel)%360,charge);
    }
    position=x;
    focusLight(label,s,x);
  }
  function setDirection(direction:number){
    sign=direction;
    label.style.setProperty('--st-beam',reflection(s,sign));
  }
  function point(){
    const p=progress(phase,s.ease,s.curve,s.bias);
    return -margin()+(1+2*margin())*(sign>0?p:1-p);
  }
  function cancel(){
    if(raf)win.cancelAnimationFrame(raf);
    if(timer){
      win.clearTimeout(timer);
      remaining=Math.max(0,remaining-(win.performance.now()-sleepAt));
    }
    raf=timer=0;last=null;
  }
  function schedule(){
    if(stopped()||raf||timer)return;
    if(target===null){
      if(done)return;
      if(remaining>0){
        sleepAt=win.performance.now();
        timer=win.setTimeout(()=>{timer=0;remaining=0;schedule();},remaining);
        return;
      }
    }
    raf=win.requestAnimationFrame(tick);
  }
  function tick(now:number){
    raf=0;
    if(stopped())return;
    const dt=last===null?0:Math.max(0,now-last);
    last=now;
    if(target!==null){
      // Closed-form damped motion retains velocity across pointer events.
      const offset=position-target;
      if(!s.response||(Math.abs(offset)<.0004&&Math.abs(velocity)<.00001)){
        paint(target);velocity=0;last=null;return;
      }
      const w=2/s.response,c=velocity+w*offset,decay=Math.exp(-w*dt);
      velocity=(velocity-w*c*dt)*decay;
      paint(target+(offset+c*dt)*decay);
    }else{
      // Ease back into the clock instead of instantly switching to full speed.
      const ramp=Math.min(dt,handoff);
      const lag=ramp*(handoff-.5*ramp)/Math.max(1,s.resumeTime);
      handoff-=ramp;
      phase=Math.min(1,phase+(dt-lag)/s.duration);
      paint(point());
      if(phase===1){
        last=null;
        if(s.mode!=='loop'){done=true;return;}
        rotation=(rotation+turnPerPass())%360;
        if(s.direction==='bounce')setDirection(-sign);
        phase=0;
        position=point();
        remaining=s.rest;
      }
    }
    schedule();
  }
  function reset(keepAngle=false){
    cancel();
    rotation=keepAngle&&phase===1?(rotation+turnPerPass())%360:0;
    target=null;blocked=false;phase=0;remaining=0;velocity=0;handoff=0;
    setDirection(s.direction==='left'?-1:1);
    position=point();
    paint(position);
    done=s.mode==='hover';
  }
  function sync(){
    if(dead)return;
    cancel();
    staticMedia=!!(reduced?.matches||forced?.matches);
    root.toggleAttribute('data-lit',!still());
    if(still()){reset();return;}
    if(paused||!visible||doc.hidden){release();return;}
    schedule();
  }
  function replay(){
    if(dead)return;
    reset(s.mode==='hover'&&done);done=false;schedule();
  }
  function release(){
    inside=false;
    if(target!==null){
      const u=normalized(position);
      phase=phaseAt(sign===1?u:1-u,s);
      target=null;velocity=0;handoff=s.resumeTime;
    }
    blocked=false;
    schedule();
  }
  function aim(e:PointerEvent){
    if(paused||dead||!visible||doc.hidden||still())return;
    // In the full catalogue stage the empty space around the line is a rest area.
    if(!thumbnail&&!(e.target as Element).closest('.st-line')){
      if(inside)release();
      return;
    }
    const entering=!inside;
    inside=true;
    if(s.mode==='hover'){
      if(entering&&done)replay();
      return;
    }
    const pointer=thumbnail?'follow':s.pointer;
    if(pointer==='ignore')return;
    if(pointer==='pause'){blocked=true;cancel();return;}
    const rect=label.getBoundingClientRect();
    if(!rect.width)return;
    if(target===null){cancel();remaining=0;done=false;}
    target=clamp((e.clientX-rect.left)/rect.width);
    schedule();
  }
  function up(e:PointerEvent){
    if(e.pointerType==='touch')release();
  }
  function focus(){
    if(s.mode==='hover')replay();
  }
  function build(){
    const family=s.variant==='inline'?'':s.googleFont;
    if(font&&family!==font.dataset.family){font.remove();font=undefined;}
    if(family&&!font){
      font=doc.createElement('link');font.rel='stylesheet';font.dataset.family=family;
      font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(family)+'&display=swap';
      doc.head.append(font);
    }
    host.innerHTML=render(s);
    root=host.firstElementChild as HTMLElement;
    root.toggleAttribute('data-lit',!still());
    label=root.querySelector<HTMLElement>('.st-label')!;
    bindLight();
  }
  function bindLight(){
    const mark=root.querySelector<SVGElement>('.st-mark');
    iris=mark?createIris(mark,s):null;
    theme();
    setDirection(sign);
    paint(target===null?point():position);
  }
  build();reset();sync();
  const themes=new win.MutationObserver(theme);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-preview-theme','data-ds-theme']});
  const observer=win.IntersectionObserver&&new win.IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;sync();
  });
  observer?.observe(host);
  light?.addEventListener('change',theme);
  reduced?.addEventListener('change',sync);
  forced?.addEventListener('change',sync);
  doc.addEventListener('visibilitychange',sync);
  host.addEventListener('pointerover',aim);
  host.addEventListener('pointermove',aim);
  host.addEventListener('pointerdown',aim);
  host.addEventListener('pointerup',up);
  host.addEventListener('pointerleave',release);
  host.addEventListener('pointercancel',release);
  const owner=host.closest<HTMLElement>('a,button,[tabindex]')??host;
  owner.addEventListener('focus',focus);
  return {
    replay,
    // A controlled frame for editors. Keep the requested time out of exported settings.
    seek(fraction:number,pass=0){
      if(dead||still()||!Number.isFinite(fraction)||!Number.isSafeInteger(pass)||pass<0)return;
      if(!paused)cancel();
      paused=true;target=null;velocity=0;handoff=0;remaining=0;blocked=false;done=false;
      const alternate=s.direction==='bounce';
      const direction=s.direction==='left'||(alternate&&pass%2)?-1:1;
      if(direction!==sign)setDirection(direction);
      const turns=alternate&&s.spin==='follow'?pass%2:pass;
      rotation=(turns*(alternate&&s.spin==='follow'?s.turn:turnPerPass()))%360;
      phase=clamp(fraction);
      paint(point());
    },
    update(patch:unknown){
      if(dead)return;
      const next=resolveSettings(patch,s);
      if(catalogue&&s.followTheme&&patch&&typeof patch==='object'&&!Object.hasOwn(patch,'followTheme'))next.followTheme=true;
      if(!(Object.keys(next) as (keyof Settings)[]).some(key=>next[key]!==s[key]))return;
      const restart=next.mode!==s.mode||next.direction!==s.direction;
      const resetRest=(timer!==0||remaining>0)&&s.rest!==next.rest;
      const interaction=s.pointer!==next.pointer;
      const layout=(['variant','text','font','googleFont','size','displaySize','weight','tracking','leading',
        'mark','markSize','gap','blades','tone','base','relief','ink','accent','ground','transparent','followTheme'] as const)
        .some(key=>s[key]!==next[key]);
      handoff=Math.min(handoff,next.resumeTime);
      if(restart||resetRest)cancel();
      s=next;
      if(layout)build();
      else bindLight();
      if(restart){reset();sync();return;}
      if(resetRest)remaining=s.rest;
      if(interaction&&(target!==null||blocked))release();
      schedule();
    },
    pause(){paused=true;sync();},
    resume(){if(paused){paused=false;sync();}},
    destroy(){
      dead=true;cancel();observer?.disconnect();themes.disconnect();font?.remove();
      light?.removeEventListener('change',theme);
      reduced?.removeEventListener('change',sync);
      forced?.removeEventListener('change',sync);
      doc.removeEventListener('visibilitychange',sync);
      host.removeEventListener('pointerover',aim);
      host.removeEventListener('pointermove',aim);
      host.removeEventListener('pointerdown',aim);
      host.removeEventListener('pointerup',up);
      host.removeEventListener('pointerleave',release);
      host.removeEventListener('pointercancel',release);
      owner.removeEventListener('focus',focus);
      host.replaceChildren();
    },
  };
}
