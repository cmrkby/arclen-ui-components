import {clamp,type Settings} from './settings';
export const modulo=(v:number,n:number)=>((v%n)+n)%n;
export function ring(value:number,count:number){
  const delta=modulo(value,count);return delta>count/2?delta-count:delta;
}
export function geometry(s:Settings){
  const h=s.deviceSize,w=h*.488,cw=w*s.cardWidth/100,ch=h*s.cardHeight/100,depth=s.depth/100,inset=w*s.bezelWidth/100;
  return {h,w,cw,ch,inset,depth,first:w/2-cw*.16+cw*(1-depth)/2,step:cw*(1-depth*1.6)*(1-s.overlap/100)};
}
export function seat(distance:number,count:number,s:Settings,g:ReturnType<typeof geometry>){
  const a=Math.abs(distance),limit=Math.min(s.span+1,count/2);
  return {x:Math.sign(distance)*(a<1?a*g.first:g.first+(a-1)*g.step),scale:1-g.depth*Math.min(a,4),
    opacity:count===2?clamp(a*2,0,1):clamp((limit-a)*2,0,1),shade:s.shade/100*Math.min(a/s.span,1)};
}
export function iris(progress:number,width:number,height:number,liquid:boolean){
  const radius=Math.hypot(width,height/2)*1.08*progress,phase=progress*2.6;
  const wave=liquid?.11*Math.sin(Math.PI*progress):0;
  const points=Array.from({length:60},(_,i)=>{
    const theta=Math.PI*i/30;
    const r=radius*(1+wave*(.6*Math.sin(3*theta+phase)+.4*Math.sin(5*theta-1.3*phase)));
    return (100+100*r*Math.cos(theta)/width).toFixed(2)+'% '+(50+100*r*Math.sin(theta)/height).toFixed(2)+'%';
  });
  return 'polygon('+points.join(',')+')';
}
