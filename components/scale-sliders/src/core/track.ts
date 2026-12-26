import { clamp, displayValue, type Settings } from './settings';

const smooth = (x:number) => clamp(x)**2 * (3-2*clamp(x));

export function makeTrack(root: HTMLElement, s: Settings) {
  const control = root.querySelector<HTMLElement>('.asl-control')!;
  const face = control.querySelector<HTMLElement>('.asl-face')!;
  const pin = face.querySelector<HTMLElement>('.asl-pin')!;
  const label = face.querySelector<HTMLElement>('.asl-label')!;
  const read = face.querySelector<HTMLElement>('.asl-read')!;
  const number = read.firstElementChild!;
  const guides = Array.from(face.querySelectorAll<HTMLElement>('.asl-guide span'));
  const unique = new Set(guides.map(el=>el.textContent)).size;
  const midpoint = guides[2]?.textContent;
  const hideMiddle = midpoint===guides[0]?.textContent || midpoint===guides[4]?.textContent;
  const ticks = Array.from(face.querySelectorAll<HTMLElement>('.asl-stops i'));
  const bars = Array.from(face.querySelectorAll<HTMLElement>('.asl-bars b'));
  const lifts = bars.map(()=>0);
  let width = 0, pad = 0, start = 0, end = 0, textHeight = 0;
  let last = NaN, painted = NaN, barWidth = 0;
  function measure() {
    painted = NaN;
    width = control.clientWidth;
    if (bars.length) {
      const pitch = width/bars.length;
      pad = pitch/2;
      barWidth = Math.max(1,pitch*s.weight/100);
      face.style.setProperty('--asl-round',Math.min(s.rest,barWidth)*s.round/200+'px');
    } else pad = Math.max(11,s.radius*.38);
    pad = Math.min(width/2, Math.max(pad, (bars.length?s.thumb:s.inlineThumb)/2));
    face.style.setProperty('--pad',pad+'px');
    root.removeAttribute('data-small');
    root.removeAttribute('data-tiny');
    const longest = Math.max(0,...guides.map(el=>el.offsetWidth));
    root.toggleAttribute('data-small',s.scaleDetail!=='full' || unique<5 || width-2*pad < 6*longest+40);
    root.toggleAttribute('data-tiny',s.scaleDetail==='ends' || hideMiddle || width-2*pad < 3*longest+20);
    measureText();
  }
  function measureText() {
    start = s.showLabel||s.icon!=='none' ? label.offsetLeft + label.offsetWidth : -Infinity;
    end = s.showValue ? read.offsetLeft : Infinity;
    textHeight = Math.max(label.offsetHeight,read.offsetHeight);
  }
  function inline(x: number) {
    // Open the stem just before it reaches the text. Both ends stay visible.
    const distance = (px:number) => Math.min(px-start,end-px);
    const clear = smooth((distance(x)-4)/s.splitLead);
    // Keep the inner tips clear of the type, even mid-hover. Only the
    // outer ends grow. Splitting follows the pointer without a transition.
    const gap = Math.min(textHeight/2+s.splitGap, s.inlineHeight/2-4);
    const room = s.inlineHeight/2-gap-1;
    const tip = Math.min(3,room-1);
    const open = 1-clear;
    const rest = Math.min(12,s.inlineHeight/6)*s.inlineLength/100;
    const reach = Math.min(s.inlineHeight/2-3,Math.min(25,s.inlineHeight/2-8)*s.inlineLength/100);
    pin.style.setProperty('--asl-gap',(gap*open-s.inlineThumb/2*clear)+'px');
    pin.style.setProperty('--asl-half',(rest*clear+(gap+tip)*open)+'px');
    pin.style.setProperty('--asl-grow',((reach-rest)*clear+Math.min(2.5,room-tip)*open)+'px');
    for (const tick of ticks) {
      const px = pad+parseFloat(tick.style.left)/100*(width-pad*2);
      tick.style.opacity = String(s.tickOpacity/100*smooth((distance(px)-5)/8)*smooth((Math.abs(px-x)-9)/9));
    }
  }
  function paint(t:number, value:number, speed:number, elapsed:number, reset=false) {
    const x = pad+t*(width-pad*2);
    if (last !== value) {
      const text=displayValue(s,value);
      const previous=number.textContent;
      const changedWidth=previous!==text && (s.format==='words' || previous?.length!==text.length);
      if (previous!==text) number.textContent=text;
      face.toggleAttribute('data-quiet',t<.45);
      face.toggleAttribute('data-mute',t===0);
      if (!bars.length && s.showValue && changedWidth) measureText();
      last = value;
    }
    face.style.setProperty('--pos',x+'px');
    if (!bars.length) {
      inline(x);
      return false;
    }

    // The pin follows the finger exactly. Each bar retains its own energy
    // so a change of direction never flips the entire wave in one frame.
    const moved = t!==painted;
    painted = t;
    const energy = 1-Math.exp(-Math.abs(speed)*s.sensitivity/140);
    const fall = 1-Math.exp(-elapsed*5/s.decay);
    const rise = 1-Math.exp(-elapsed/s.rise);
    const range = s.height-s.rest;
    const current = t*(bars.length-1);
    let active = false, peak = 0;
    for (let i=0;i<bars.length;i++) {
      const bar = bars[i];
      const d = (i-current)/(bars.length-1);
      const behind = d*speed<0;
      const spread = s.span*.01*(behind ? 1+s.tail*.012 : .84);
      const bell = Math.exp(-5*(d/spread)**2);
      const target = energy*bell;
      const level = reset ? 0 : lifts[i]+(target-lifts[i])*(target>lifts[i]?rise:fall);
      const lift = level<.002 ? 0 : level;
      if (moved) {
        const lit = i<=current;
        if (bar.parentElement!.hasAttribute('data-lit')!==lit) bar.parentElement!.toggleAttribute('data-lit',lit);
        const separation = Math.abs(i-current)*(width-2*pad)/(bars.length-1);
        // Give the fine marker a clear edge, including between two bars.
        const half = (barWidth+s.thumb)/2;
        bar.style.opacity = String(smooth((separation-half*.64)/(half*.72+1)));
      }
      if (lift!==lifts[i]) {
        bar.style.height = s.rest+range*s.lift/100*lift+'px';
        bar.style.setProperty('--hot',String(lift*s.heat/100));
        lifts[i]=lift;
      }
      if (Math.abs(i-current)<1) peak=Math.max(peak,lift);
      active ||= lift>0;
    }
    const restLength=(s.rest+Math.min(6,range*.35))*s.wakeLength/100;
    pin.style.height = Math.min(s.height,restLength+range*.77*(s.lift/86)*peak)+'px';
    return active;
  }
  function fraction(clientX:number) {
    const rect=control.getBoundingClientRect();
    return ((clientX-rect.left)*width/Math.max(1,rect.width)-pad)/Math.max(1,width-2*pad);
  }
  const locate=(x:number)=>clamp(fraction(x));
  function grab(clientX:number, shown:number) {
    const origin=fraction(clientX);
    const point=clamp(origin);
    const offset=Math.abs(point-shown)*width<7 ? shown-point : 0;
    if (bars.length) return (x:number)=>clamp(locate(x)+offset);

    // Keep an off-centre grab steady on press, then hand back to the pointer.
    // Include the rounded ends so a drag starting there responds on reversal.
    const travel=Math.max(1,width-2*pad);
    let anchor=origin, shift=origin===point ? offset : point-origin;
    return (x:number)=>{
      const raw=fraction(x);
      if ((raw>=1 && raw>=anchor) || (raw<=0 && raw<=anchor)) {
        anchor=clamp(raw,-pad/travel,1+pad/travel);
        shift=clamp(anchor)-anchor;
        return clamp(raw);
      }
      if (!shift) return clamp(raw);
      const distance=Math.abs(raw-anchor);
      const reach=Math.min((anchor<0||anchor>1 ? 3*pad : 12)/travel, raw<anchor ? anchor : 1-anchor);
      return clamp(raw+shift*(1-clamp(distance/reach)));
    };
  }
  return { control, label, read, measure, paint, locate, grab };
}
