// Critically damped motion in CSS px and ms. Integrate the closed form so a
// reversal keeps the incoming velocity even when the refresh rate changes.
export function createBeam(){
 return {x:0,y:0,fromX:0,fromY:0,vx:0,vy:0,power:0,motion:0,cooling:2};
}
export type Beam=ReturnType<typeof createBeam>;

export function advance(beam:Beam,x:number,y:number,inside:boolean,dt:number,response:number,trail:number,rise=144,release=0){
 beam.cooling=trail?dt/trail:2;
 if(!inside){
  beam.fromX=beam.x;beam.fromY=beam.y;beam.motion=0;
  beam.power=release?beam.power*Math.exp(-4*dt/release):0;
  if(beam.power<.001)beam.power=0;
  return beam.power>0;
 }
 beam.fromX=beam.x;
 beam.fromY=beam.y;
 if(response>0){
  const k=4.4/response,loss=Math.exp(-k*dt);
  const dx=beam.x-x,dy=beam.y-y;
  const ax=beam.vx+k*dx,ay=beam.vy+k*dy;
  beam.x=x+(dx+ax*dt)*loss;
  beam.y=y+(dy+ay*dt)*loss;
  beam.vx=(beam.vx-k*ax*dt)*loss;
  beam.vy=(beam.vy-k*ay*dt)*loss;
 }else{
  beam.x=x;beam.y=y;beam.vx=beam.vy=0;
 }
 const speed=Math.hypot(beam.x-beam.fromX,beam.y-beam.fromY)/Math.max(1,dt);
 const moving=Math.hypot(x-beam.x,y-beam.y)>.04||Math.hypot(beam.vx,beam.vy)>.001;
 if(!moving){beam.x=x;beam.y=y;beam.vx=beam.vy=0}
 const target=speed/(speed+.64);
 beam.motion+=(target-beam.motion)*(1-Math.exp(-dt/(target>beam.motion?33:108)));
 beam.power=rise?1-(1-beam.power)*Math.exp(-3*dt/rise):1;
 if(beam.power>.999)beam.power=1;
 if(beam.motion<.001)beam.motion=0;
 return moving||beam.power<1||beam.motion>0;
}
