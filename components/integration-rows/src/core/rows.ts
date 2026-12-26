import type {Settings} from './settings';

type Lane={offset:number;target:number;velocity:number;limit:number};

// Exact critically damped response. A new target changes acceleration, never
// position or velocity, so a wheel reversal flows through a single turning point.
export function stepLane(lane:Lane,dt:number,ms:number){
  if(ms){
    const w=6.64/ms,decay=Math.exp(-w*dt);
    const error=lane.offset-lane.target;
    const c=lane.velocity+w*error;
    lane.offset=lane.target+(error+c*dt)*decay;
    lane.velocity=(lane.velocity-w*c*dt)*decay;
    if(Math.abs(lane.offset)>lane.limit){
      lane.offset=Math.sign(lane.offset)*lane.limit;
      lane.velocity=0;
    }
    if(Math.abs(lane.offset-lane.target)>.045||Math.abs(lane.velocity)>.001)return true;
  }
  lane.offset=lane.target;lane.velocity=0;
  return false;
}

// Shape the normalized page position once for both lanes. A shorter range
// leaves a still section at either end of the viewport crossing.
export function scrollPhase(value:number,s:Settings,phone:boolean){
  const x=Math.max(-1,Math.min(1,value*100/s.scrollRange));
  const phase=s.scrollCurve==='center'?x*(1.5-.5*x*x):s.scrollCurve==='edges'?x*(.35+.65*x*x):x;
  return phase*(s.reverse?-1:1)*(phone?s.phoneTravel/100:1);
}

export function rowMotion(s:Settings,bottom:boolean,paired:boolean){
  if(bottom&&s.independent)return {
    origin:s.bottomOffset,travel:s.bottomTravel*(s.bottomDirection==='same'?1:-1),easing:s.bottomSmoothing,
  };
  const sign=bottom?-1:1,depth=bottom&&paired?s.depth/100:0;
  return {origin:sign*s.offset,travel:sign*s.travel*(1-depth),easing:s.smoothing*(1+depth*.6)};
}
