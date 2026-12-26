import { at, clamp, keyValue, position, quantize, release, resolveSettings, valueText } from './settings';
import { markup } from './view';
import { makeTrack } from './track';
export { defaults, resolveSettings, type Settings } from './settings';

export function render(input: unknown = {}, _id?: string) {
  return markup(resolveSettings(input));
}
export function mount(host: HTMLElement, input: unknown = {}, _id?: string) {
  const doc = host.ownerDocument, win = doc.defaultView!;
  const media = (q:string) => win.matchMedia?.(q);
  const reduce=media('(prefers-reduced-motion: reduce)'), contrast=media('(forced-colors: active)'), scheme=media('(prefers-color-scheme: light)');
  const card=doc.documentElement.hasAttribute('data-thumbnail');
  const preview=!!host.closest('#catalogue-content');
  let s=resolveSettings(input), value=s.value, shown=position(s,value);
  let form:HTMLFormElement|null;
  let root:HTMLElement, field:HTMLInputElement, track:ReturnType<typeof makeTrack>;
  let drag:{id:number;start:number;locate:(x:number)=>number}|null=null;
  let tween:{from:number;to:number;time:number}|null=null;
  let font:HTMLLinkElement|undefined;
  let previewing=false, demoTime=0, hover=false, visible=true, paused=false, dead=false, sending=false;
  let raf=0, previous=0, speed=0, sampled=shown;
  const stopped=()=>dead || paused || doc.hidden || !visible || reduce?.matches || contrast?.matches || s.disabled;
  const current=()=>position(s,value);
  const clock=()=>win.performance.now();
  function theme() {
    const d=doc.documentElement.dataset;
    const mode=d.previewTheme||d.dsTheme||d.theme;
    const light=mode==='light'||(mode!=='dark'&&scheme?.matches);
    if(s.followTheme) {
      root.style.setProperty('--asl-ground',light?'#ffffff':'#000000');
      root.style.setProperty('--asl-ink',light?'#111111':'#ffffff');
      root.style.setProperty('--asl-accent',light?'#ee4900':'#ff6329');
    }
    const rgb=s.ground.slice(1).match(/../g)!.map(x=>parseInt(x,16));
    root.toggleAttribute('data-paper',s.followTheme?light:rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>144);
  }
  function paint(dt=0, reset=false) {
    return track.paint(shown,previewing||hover ? at(s,shown):value,speed,dt,reset);
  }
  function request() {
    if (!raf && !stopped()) {
      if (!previous) previous=clock();
      raf=win.requestAnimationFrame(frame);
    }
  }
  function settle() {
    win.cancelAnimationFrame(raf);
    raf=previous=speed=0;
    sampled=shown=current();
    previewing=hover=false;
    tween=null;
    paint(0,true);
  }
  function glide(to:number) {
    if (stopped() || !s.glide || Math.abs(shown-to)<.0001) {
      shown=to;
      tween=null;
      paint();
    } else tween={from:shown,to,time:0};
    request();
  }
  function replay() {
    if(stopped()||drag||hover) return;
    demoTime=0;
    previewing=true;
    tween=null;
    sampled=shown;
    request();
  }
  function demo(dt:number) {
    demoTime+=dt;
    const p=current();
    const points=[[0,p],[510,.22],[1210,.89],[1830,p]];
    for(let i=1;i<points.length;i++) {
      const [end,b]=points[i], [start,a]=points[i-1];
      if (demoTime<=end) return a+(b-a)*(.5-.5*Math.cos(Math.PI*(demoTime-start)/(end-start)));
    }
    if(!card) previewing=false;
    else if(demoTime>3150) demoTime=0;
    return p;
  }
  function frame(now:number) {
    raf=0;
    if(stopped()) return settle();
    const dt=clamp(now-previous,1,48);
    previous=now;
    if(previewing) shown=demo(dt);
    if(tween) {
      tween.time+=dt;
      const t=clamp(tween.time/s.glide);
      shown=tween.to+(tween.from-tween.to)*(1-t)**3;
      if(t>=1) tween=null;
    }
    const velocity=clamp((shown-sampled)*1000/dt,-6,6);
    speed+=(velocity-speed)*(1-Math.exp(-dt/(s.smoothing*(velocity?1:52/36))));
    if(Math.abs(speed)<.002) speed=0;
    sampled=shown;
    if(paint(dt)||speed||previewing||tween) request();
    else previous=0;
  }
  function emit(type:string) {
    sending=true;
    try { field.dispatchEvent(new win.Event(type,{bubbles:true})); }
    finally { sending=false; }
  }
  function assign(next:number, notify=true) {
    const changed=next!==value;
    value=next;
    field.value=String(next);
    field.setAttribute('aria-valuetext',valueText(s,next));
    if(changed&&notify) emit('input');
    return changed;
  }
  function takeOver() {
    if (previewing||hover) settle();
    tween=null;
  }
  function down(e:PointerEvent) {
    if(drag||e.button!==0||s.disabled||contrast?.matches) return;
    e.preventDefault();
    takeOver();
    root.setAttribute('data-pointer','');
    field.focus({preventScroll:true});
    const locate=track.grab(e.clientX,shown);
    drag={id:e.pointerId,start:value,locate};
    root.setAttribute('data-dragging','');
    try { track.control.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    const point=locate(e.clientX);
    assign(at(s,point));
    glide(point);
  }
  function move(e:PointerEvent) {
    if(drag?.id!==e.pointerId) return;
    tween=null;
    shown=drag.locate(e.clientX);
    assign(at(s,shown));
    paint();
    request();
  }
  function up(e:PointerEvent) {
    if(drag?.id!==e.pointerId) return;
    const {start,locate}=drag;
    drag=null;
    root.removeAttribute('data-dragging');
    const cancel=e.type!=='pointerup';
    assign(cancel?start:release(s,locate(e.clientX)));
    glide(current());
    if(!cancel&&value!==start) emit('change');
  }
  function keyboardFocus() { root.removeAttribute('data-pointer'); }
  function preventLabelClick(e:MouseEvent) {
    if(e.target!==field&&!contrast?.matches) e.preventDefault();
  }
  function key(e:KeyboardEvent) {
    keyboardFocus();
    if(e.altKey||e.ctrlKey||e.metaKey||s.disabled||drag) return;
    const next=keyValue(s,value,e.key);
    if(next===null) return;
    e.preventDefault();
    takeOver();
    const changed=assign(next);
    glide(current());
    if(changed) emit('change');
  }
  function native() {
    if(sending||s.disabled) return;
    takeOver();
    assign(quantize(s,field.valueAsNumber),false);
    glide(current());
  }
  function reset(e:Event) {
    const source=field;
    queueMicrotask(()=>{
      if(dead||field!==source||e.defaultPrevented) return;
      drag=null;
      root.removeAttribute('data-dragging');
      assign(s.value,false);
      settle();
    });
  }
  function follow(e:PointerEvent) {
    if(!card||drag||stopped()) return;
    previewing=false;
    hover=true;
    tween=null;
    shown=track.locate(e.clientX);
    paint();
    request();
  }
  function leave() {
    if(!hover) return;
    hover=false;
    glide(current());
    if(card) {previewing=true;demoTime=1900;}
  }
  function sync() {
    if(stopped()) settle();
    else if(card&&!hover&&!drag&&doc.activeElement!==field) replay();
  }
  function resize() { track.measure(); paint(); }
  const sizes=win.ResizeObserver&&new win.ResizeObserver(resize);
  const intersection=win.IntersectionObserver&&new win.IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;
    sync();
  });
  const themes=new win.MutationObserver(theme);
  function detach() {
    sizes?.disconnect();
    form?.removeEventListener('reset',reset);
    field.removeEventListener('focus',takeOver);
    field.removeEventListener('blur',keyboardFocus);
    track.control.removeEventListener('click',preventLabelClick);
    field.removeEventListener('keydown',key);
    field.removeEventListener('input',native);
    track.control.removeEventListener('pointerdown',down);
    track.control.removeEventListener('pointermove',move);
    track.control.removeEventListener('pointerup',up);
    track.control.removeEventListener('pointercancel',up);
    track.control.removeEventListener('lostpointercapture',up);
    drag=null;
  }
  function build() {
    if(font&&font.dataset.family!==s.googleFont) {font.remove();font=undefined;}
    if(s.googleFont&&!font) {
      font=doc.createElement('link');
      font.rel='stylesheet';
      font.dataset.family=s.googleFont;
      font.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(s.googleFont)+'&display=swap';
      doc.head.append(font);
    }
    host.innerHTML=markup(s);
    root=host.querySelector('.aui-scale-sliders')!;
    field=root.querySelector('input')!;
    field.step='any';
    root.setAttribute('data-ready','');
    theme();
    track=makeTrack(root,s);
    assign(value,false);
    track.measure();
    settle();
    for(const el of [track.control,track.label,track.read]) sizes?.observe(el);
    form=field.form;
    form?.addEventListener('reset',reset);
    field.addEventListener('focus',takeOver);
    field.addEventListener('blur',keyboardFocus);
    track.control.addEventListener('click',preventLabelClick);
    field.addEventListener('keydown',key);
    field.addEventListener('input',native);
    track.control.addEventListener('pointerdown',down);
    track.control.addEventListener('pointermove',move);
    track.control.addEventListener('pointerup',up);
    track.control.addEventListener('pointercancel',up);
    track.control.addEventListener('lostpointercapture',up);
  }
  build();
  intersection?.observe(host);
  themes.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-ds-theme','data-preview-theme']});
  scheme?.addEventListener('change',theme);
  reduce?.addEventListener('change',sync);
  contrast?.addEventListener('change',sync);
  doc.addEventListener('visibilitychange',sync);
  host.addEventListener('pointermove',follow);
  host.addEventListener('pointerleave',leave);
  if(card||preview) replay();

  return {
    replay,
    pause(){paused=true;sync();},
    resume(){paused=false;sync();},
    update(patch:unknown) {
      if(dead) return;
      const next=resolveSettings(patch,s);
      // Preview messages may contain just the changed theme colors.
      if(preview&&s.followTheme&&patch&&typeof patch==='object'&&!Object.hasOwn(patch,'followTheme')) next.followTheme=true;
      const changed=(Object.keys(next) as (keyof typeof s)[]).filter(k=>s[k]!==next[k]);
      const explicit=patch&&typeof patch==='object'&&Object.hasOwn(patch,'value');
      if(changed.every(k=>k==='value')) {
        s=next;
        if(explicit&&value!==next.value) {
          assign(next.value,false);
          if(!drag) { takeOver(); glide(current()); }
        }
        field.defaultValue=String(next.value);
        return;
      }
      const focused=doc.activeElement===field;
      detach();
      s=next;
      value=explicit?s.value:quantize(s,value);
      build();
      if(focused) field.focus({preventScroll:true});
      if(card) sync();
    },
    destroy(){
      dead=true;
      detach();
      win.cancelAnimationFrame(raf);
      sizes?.disconnect();
      themes.disconnect();
      intersection?.disconnect();
      font?.remove();
      host.removeEventListener('pointermove',follow);
      host.removeEventListener('pointerleave',leave);
      doc.removeEventListener('visibilitychange',sync);
      scheme?.removeEventListener('change',theme);
      reduce?.removeEventListener('change',sync);
      contrast?.removeEventListener('change',sync);
      host.replaceChildren();
    }
  };
}
