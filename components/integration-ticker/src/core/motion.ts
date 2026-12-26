import type {Settings} from './settings';

// Coordinates are in tile pitches. The seam stays outside the visible window.
export function wrap(x:number,span:number){
  return x-span*Math.floor(x/span+.5);
}
export function step(velocity:number,target:number,dt:number,ms:number){
  if(!ms||Math.abs(target-velocity)<.00008)return {velocity:target,travel:target*dt};
  const tau=ms/5,difference=velocity-target,next=difference*Math.exp(-dt/tau);
  return {velocity:next+target,travel:target*dt+(difference-next)*tau};
}

const smooth=(t:number)=>t*t*(3-2*t);
type Curve=Settings['braking'];
// Map retained speed to a point on the chosen ramp. Retargeting midway
// reuses that point, so a pointer reversal never resets either row.
export function progress(speed:number,curve:Curve){
  if(speed===0||speed===1||curve==='linear')return speed;
  if(curve==='quick')return Math.sqrt(speed);
  if(curve==='glide')return 1-Math.sqrt(1-speed);
  return .5-Math.sin(Math.asin(1-2*speed)/3);
}
function integral(t:number,curve:Curve){
  if(curve==='quick')return t*t*t/3;
  if(curve==='glide')return t*t*(1-t/3);
  if(curve==='linear')return t*t/2;
  return t*t*t*(1-t*.5);
}
export function drive(from:number,speed:number,dt:number,duration:number,curve:Curve='smooth'){
  const goal=progress(speed,curve);
  if(!duration||from===goal)return {level:goal,travel:speed*dt,settled:true};
  const direction=goal<from?-1:1;
  const remaining=Math.abs(goal-from)*duration;
  const time=Math.min(dt,remaining);
  const level=time===remaining?goal:from+direction*time/duration;
  const travel=direction*duration*(integral(level,curve)-integral(from,curve))+speed*(dt-time);
  return {level,travel,settled:level===goal};
}

export type Axis={value:number;velocity:number};
export function follow(axis:Axis,target:number,dt:number,duration:number){
  const offset=axis.value-target;
  if(duration===0||(Math.abs(offset)<.0005&&Math.abs(axis.velocity)<.00001)){
    axis.value=target;axis.velocity=0;return false;
  }
  // Critically damped, with no restart when the next tile takes focus.
  const rate=7/duration,decay=Math.exp(-rate*dt),slope=axis.velocity+rate*offset;
  axis.value=target+(offset+slope*dt)*decay;
  axis.velocity=(axis.velocity-rate*slope*dt)*decay;
  return true;
}

export function relay(clock:number,hold:number,pass:number,ease:Settings['passEase']='smooth'){
  const period=hold+pass,position=clock%(period*2);
  const fraction=Math.max(0,(position%period-hold)/pass);
  const value=ease==='linear'?fraction:ease==='silk'?smooth(smooth(fraction)):smooth(fraction);
  return position<period?value:1-value;
}

// Pull gently toward the nearest moving logo without snapping at the seam.
export function attract(phase:number,center:number,pull=50){
  return center+.0034*pull*Math.sin((phase-center)*2*Math.PI);
}
export function falloff(d:number){
  return smooth(Math.max(0,1-Math.abs(d)));
}

// A sweep travels horizontally along one row and returns on the other.
// The light changes rows during the dwell at each end.
export function path(s:Settings,clock:number,span:number,top:number,bottom?:number){
  const {holdTime:hold,passTime:pass,passEase:ease}=s;
  if(s.lightPath==='center'||s.lightPath==='manual')return {x:0,y:0};
  const sweep=s.lightPath==='sweep';
  const rest=sweep?Math.max(160,hold):hold;
  const t=relay(clock,rest,pass,ease);
  const y=bottom===undefined?0:sweep?1-relay(clock+pass,pass,rest,ease):t;
  const side=sweep?(t*2-1)*span*s.reach/100:0;
  const a=attract(top,side,s.pull);
  const b=bottom===undefined?a:attract(bottom,sweep?side:.13,s.pull);
  const arc=sweep?0:4*y*(1-y)*s.curve/100*Math.min(1.5,span);
  return {x:a+(b-a)*y+arc,y};
}
