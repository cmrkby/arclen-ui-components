import type {Settings} from './settings';

type Wave = {x:number; y:number; age:number; energy:number};
export function createLight(){
  return {
    phase:0, x:0, y:0, tailX:0, tailY:0, hover:0, hold:0,
    originX:0, originY:0, depth:0, speed:0, waves:[] as Wave[]
  };
}
export type Light = ReturnType<typeof createLight>;

export function emit(p:Light,s:Settings){
  // A tap can start and end between two paints. Give it a short downstroke.
  if(s.sculpted)p.speed=Math.max(p.speed,.036*(1-p.depth));
  if(!s.wave || !s.pressure)return;
  if(!s.sculpted)p.waves.length=0;
  if(p.waves.length===2)p.waves.shift();
  for(const wave of p.waves)wave.energy*=.54;
  p.waves.push({x:p.originX,y:p.originY,age:0,energy:.74+.26*p.hold});
}

const approach=(v:number,to:number,step:number,epsilon=.001)=>{
  const next=v+(to-v)*step;
  return Math.abs(next-to)<epsilon?to:next;
};

// Closed-form damped spring. Velocity survives reversals, even on a slow frame.
// Use critical damping on the way down and allow one small overshoot on return.
function press(p:Light,target:number,dt:number,rebound:number){
  const decay=target ? .047 : .024-.009*rebound;
  const frequency=target ? 0 : .039*Math.sqrt(rebound);
  const a=p.depth-target, b=p.speed+decay*a;
  const cos=Math.cos(frequency*dt);
  const sinc=frequency?Math.sin(frequency*dt)/frequency:dt;
  const envelope=Math.exp(-decay*dt);
  const offset=envelope*(a*cos+b*sinc);
  p.depth=target+offset;
  p.speed=envelope*(b*cos-a*frequency*frequency*sinc)-decay*offset;
  if(Math.abs(offset)<.001 && Math.abs(p.speed)<.00004){
    p.depth=target;p.speed=0;
  }
}

export function advance(p:Light,s:Settings,dt:number,x:number,y:number,inside:boolean,held:boolean){
  const hover=Number(inside && s.pointer), down=Number(held);
  const followTime=s.sculpted?s.response*.64:s.response;
  const follow=followTime?1-Math.exp(-dt/followTime):1;
  p.x=approach(p.x,x,follow,.04);p.y=approach(p.y,y,follow,.04);
  const hoverTime=s.sculpted?(hover?69:103):(hover?80:145);
  const holdTime=s.sculpted?(held?64:88):(held?70:110);
  const threshold=s.sculpted ? .001 : .002;
  p.hover=approach(p.hover,hover,1-Math.exp(-dt/hoverTime),threshold);
  p.hold=approach(p.hold,down,1-Math.exp(-dt/holdTime),threshold);
  if(s.sculpted){
    const tail=s.response?1-Math.exp(-dt/s.response):1;
    p.tailX=approach(p.tailX,p.x,tail,.04);p.tailY=approach(p.tailY,p.y,tail,.04);
    if(p.depth!==down || p.speed)press(p,down,dt,s.rebound/100);
  }
  for(const wave of p.waves)wave.age+=dt/s.duration;
  while(p.waves.length && p.waves[0].age>=1)p.waves.shift();
  const settling=s.sculpted && (p.depth!==down || p.speed || (hover && (p.tailX!==x || p.tailY!==y)));
  return !!(p.waves.length || p.hover!==hover || p.hold!==down || settling || (hover && (p.x!==x || p.y!==y)));
}
