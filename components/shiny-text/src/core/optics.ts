import {defaults,type Settings} from './settings';

export const clamp=(n:number)=>Math.min(1,Math.max(0,n));
const radians=Math.PI/180;
const smooth=(n:number)=>{
  const t=clamp(n);
  return t*t*(3-2*t);
};

// Keep the curve monotone so it can be inverted when the pointer lets go.
export function progress(t:number,ease:number,curve:Settings['curve']='balanced',bias=0){
  if(curve==='linear')return t;
  const v=t+bias/100*t*(1-t);
  const bend=curve==='early'||curve==='late'
    ? v*(1-v)*(curve==='early'?1:-1)
    : Math.sin(v*2*Math.PI)/(2*Math.PI)*(curve==='glide'?1:-1);
  return clamp(v+ease/100*bend);
}

const roll=(u:number)=>1-(1-u)**9*(1+9*u+45*u*u);
// Peak is relative to the first letter. Hold and release use the full path.
export function aperturePose(u:number,firstLetter:number,s=defaults){
  const crest=s.peak/100*firstLetter;
  const rise=crest*s.opening/100;
  const close=crest+s.dwell/100;
  const fall=Math.min(1-close,s.closing/100);
  const charge=smooth((u-crest+rise)/rise)*(1-smooth((u-close)/fall));
  const steady=smooth(u);
  const accent=s.spinCurve==='coast'?1-roll(1-u):roll(u);
  const turn=s.spinCurve==='linear'?u:s.spinCurve==='even'?steady:steady+(accent-steady)*s.impulse/100;
  return {charge,turn};
}

// Both the static SVG and the moving blades use the same lighting model.
export function bladeLight(s:Settings,angle:number,charge:number){
  const azimuth=s.lightAngle+charge*s.lightSwing;
  const incidence=.5+.5*Math.cos((angle-azimuth)*radians);
  const glint=s.tone==='accent'?incidence**5*Math.min(100,s.sheen+s.glint*charge):0;
  return {
    opacity:(1-s.shade/100*(1-incidence)).toFixed(3),
    fill:'color-mix(in srgb,currentColor,white '+glint.toFixed(2)+'%)',
  };
}

export function createIris(mark:SVGElement,s:Settings){
  const rotor=mark.querySelector('g')!;
  const blades=Array.from(rotor.children);
  return (angle:number,charge:number)=>{
    rotor.setAttribute('transform','rotate('+angle.toFixed(3)+' 32 32)');
    mark.style.setProperty('--st-open',(s.pulse*charge).toFixed(3)+'deg');
    for(let i=0;i<blades.length;i++){
      const facet=bladeLight(s,i*360/blades.length+angle,charge);
      blades[i].setAttribute('opacity',facet.opacity);
      if(s.tone==='accent')blades[i].firstElementChild!.setAttribute('fill',facet.fill);
    }
  };
}

export function focusLight(label:HTMLElement,s:Settings,x:number){
  const edge=2*clamp(x)-1;
  const reach=s.width*.5*(.86+s.spread/100*(1-edge*edge));
  label.style.setProperty('--st-at',(x*100).toFixed(3)+'%');
  label.style.setProperty('--st-reach',reach.toFixed(3)+'%');
  label.style.setProperty('--st-gain',(1-s.edgeFade/100*edge**4).toFixed(4));
  label.style.setProperty('--st-return',(90+s.angle*(s.echoAngle+s.echoSwing*edge)/100).toFixed(3)+'deg');
  label.style.setProperty('--st-angle',(90+s.angle*(1-s.swing/100*edge)).toFixed(3)+'deg');
}
