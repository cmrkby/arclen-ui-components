import type {Settings} from './settings';

// Coordinates are relative to the section. Velocity uses section heights/s,
// so the same gesture feels alike on portrait and landscape canvases.
export function createStroke(){
 return {
  tx:.5,ty:.5,leadX:.5,leadY:.5,x:.5,y:.5,wakeX:.5,wakeY:.5,tailX:.5,tailY:.5,
  dx:0,dy:0,speed:0,amount:0,impulse:0,impact:0,inside:false,moving:false
 };
}
export type Stroke=ReturnType<typeof createStroke>;

export function aim(p:Stroke,x:number,y:number,down=false){
 p.tx=Math.min(1,Math.max(0,x));
 p.ty=Math.min(1,Math.max(0,y));
 if(!p.inside&&!p.moving){
  p.leadX=p.x=p.wakeX=p.tailX=p.tx;
  p.leadY=p.y=p.wakeY=p.tailY=p.ty;
 }
 if(down)p.impulse=1;
 p.inside=p.moving=true;
}

export function advance(p:Stroke,s:Settings,elapsed:number,aspect:number){
 if(!p.moving)return;
 // Two low-pass stages ease into a turn without overshoot. Substeps keep
 // the head and both trailing samples in phase at lower frame rates.
 const steps=Math.max(1,Math.ceil(elapsed/8));
 const dt=elapsed/steps;
 const follow=1-Math.exp(-dt*3.6/s.response);
 const lag=1-Math.exp(-dt*2.6/s.trail);
 const turn=1-Math.exp(-dt/43);
 const rise=1-Math.exp(-dt/64);
 const fall=1-Math.exp(-dt*4/s.release);
 const pulse=1-Math.exp(-dt/52);
 const decay=Math.exp(-dt/132);
 for(let i=0;i<steps;i++){
  p.leadX+=(p.tx-p.leadX)*follow;
  p.leadY+=(p.ty-p.leadY)*follow;
  const vx=(p.leadX-p.x)*aspect,vy=p.leadY-p.y;
  // Cap travel after a missed event or a quick re-entry across the frame.
  const length=Math.hypot(vx,vy);
  const step=Math.min(follow,dt*.004/Math.max(length,.00001));
  p.x+=(p.leadX-p.x)*step;
  p.y+=vy*step;
  p.wakeX+=(p.x-p.wakeX)*lag;
  p.wakeY+=(p.y-p.wakeY)*lag;
  p.tailX+=(p.wakeX-p.tailX)*lag;
  p.tailY+=(p.wakeY-p.tailY)*lag;

  const norm=Math.hypot(length,.00021*s.response);
  p.dx+=(vx/norm-p.dx)*turn;
  p.dy+=(vy/norm-p.dy)*turn;
  p.speed+=(length/norm-p.speed)*turn;
  // Preserve short taps even if pointerup precedes the next render.
  p.impact+=(p.impulse-p.impact)*(p.impulse>p.impact?pulse:fall);
  p.impulse*=decay;
  const target=p.inside?1:p.impulse;
  p.amount+=(target-p.amount)*(target>p.amount?rise:fall);
 }
 if(!p.inside&&p.amount<.0005&&p.impulse<.0005){
  Object.assign(p,createStroke());
 }else if(p.inside&&p.amount>.9995&&p.impact<.0005&&p.speed<.0005&&
   (Math.abs(p.tx-p.tailX)+Math.abs(p.tx-p.x))*aspect+Math.abs(p.ty-p.tailY)+Math.abs(p.ty-p.y)<.0001){
  p.x=p.leadX=p.tailX=p.wakeX=p.tx;
  p.y=p.leadY=p.tailY=p.wakeY=p.ty;
  p.amount=1;
  p.impact=p.impulse=p.dx=p.dy=p.speed=0;
  p.moving=false;
 }
}
