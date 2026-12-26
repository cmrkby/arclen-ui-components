import type {Settings} from './settings';
// Use signed angles from twelve o’clock, with the short way across the seam.
export const wrap=(degrees:number)=>degrees-360*Math.floor((degrees+180)/360);
export const ease=(x:number)=>x*x*(3-2*x);
export const clamp=(v:number)=>Math.min(1,Math.max(0,v));
export function damp(v:number,to:number,ms:number,duration:number){
  return duration&&Math.abs(v-to)>.0005?to+(v-to)*Math.exp(-5*ms/duration):to;
}
export type Axis={angle:number;velocity:number};
// Exact critically damped response, preserving momentum when the target changes.
export function seek(a:Axis,target:number,dt:number,duration:number){
  const arc=wrap(a.angle-target);
  if(!duration||Math.abs(arc)<.008&&Math.abs(a.velocity)<.00008){
    a.angle=target;a.velocity=0;return false;
  }
  const rate=8/duration,decay=Math.exp(-rate*dt),slope=a.velocity+rate*arc;
  a.angle=wrap(target+(arc+slope*dt)*decay);
  a.velocity=(a.velocity-rate*slope*dt)*decay;
  return true;
}
export function cruise(a:Axis,v:number,dt:number,ms:number){
  const before=a.velocity;
  if(!ms||Math.abs(v-before)<.00001){a.angle=wrap(a.angle+v*dt);a.velocity=v;return;}
  const tau=ms/5;
  a.velocity=v+(before-v)*Math.exp(-dt/tau);
  a.angle=wrap(a.angle+v*dt+(before-a.velocity)*tau);
}

export type Trip={target:number;wait:number;time:number;duration:number;start:number;velocity:number};

export function trip(a:Axis,target:number,inner:boolean,paired:boolean,s:Settings):Trip{
  const delayed=paired&&s.lead===(inner?'outer':'inner');
  return {target,wait:delayed&&s.align?s.lag:0,time:0,duration:s.align*(inner?s.innerTime/100:1),
    start:a.angle,velocity:a.velocity};
}

// Each ring owns its delay. Changing the selection replaces its trip immediately.
export function advance(a:Axis,t:Trip,dt:number,s:Settings){
  if(t.wait){
    const hold=Math.min(dt,t.wait);
    cruise(a,0,hold,s.brake);
    t.wait-=hold;dt-=hold;
    if(t.wait)return true;
    t.start=a.angle;t.velocity=a.velocity;
  }
  const {target,duration}=t;
  if(!duration||s.arrival==='smooth')return seek(a,target,dt,duration);
  const x=(t.time+=dt)/duration;
  const arc=wrap(t.start-target);
  if(s.arrival==='spring'){
    // A lightly underdamped spring, in normalized time. Its first overshoot is about 2%.
    const decay=Math.exp(-7.6*x),u=Math.cos(6*x),v=Math.sin(6*x);
    const b=(t.velocity*duration+7.6*arc)/6;
    const displacement=decay*(arc*u+b*v);
    const speed=(6*decay*(b*u-arc*v)-7.6*displacement)/duration;
    if(Math.abs(displacement)<.008&&Math.abs(speed)<.00008)return seek(a,target,0,0);
    a.angle=wrap(target+displacement);a.velocity=speed;
    return true;
  }
  if(x>=1)return seek(a,target,0,0);
  // Smoothstep with a short tangent carried over from the interrupted move.
  const rest=1-x;
  a.angle=wrap(target+arc*(1-ease(x))+t.velocity*duration*x*rest**5);
  a.velocity=-6*arc*x*rest/duration+t.velocity*rest**4*(1-6*x);
  return true;
}

export function pulsePhase(clock:number,inner:boolean,s:Settings){
  const second=s.direction==='reverse'?!inner:inner;
  const phase=(clock/s.period+(second?s.phaseGap/100:0))%1;
  if(s.direction==='inward')return phase;
  if(s.direction==='outward')return 1-phase;
  // Each leg uses half a cycle. At 50% the next leg starts at the hub
  // exactly when the other one ends. Offsetting the phase allows overlap.
  const leg=clamp(phase*2);
  return second?1-leg:leg;
}
