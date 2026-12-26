import {frameLogo,stencil,tint,type Stencil} from './logo';
import {dotFlow} from './flow';
import {symbol} from './artwork';
import type {Settings} from './settings';
import {graphic,type Tool} from './view';

const clamp=(n:number)=>Math.min(1,Math.max(0,n));
// Rasterize each path once at four times the cell resolution for antialiased edges.
function sample(doc:Document,tool:Tool,n:number,phone:boolean,mask?:Stencil){
  const stamp=doc.createElement('canvas');
  stamp.width=stamp.height=n*4;
  const ctx=stamp.getContext('2d');
  if(!ctx)return null;
  if(mask){
    const image=mask.stamp;
    const f=frameLogo(tool,phone,image.width,image.height,stamp.width);
    ctx.drawImage(image,f.x,f.y,f.width,f.height);
  }else{
    ctx.scale(n/6,n/6);
    const paths=symbol(tool.mark).matchAll(/ d="([^"]+)"/g);
    for(const m of paths)ctx.fill(new Path2D(m[1]),'evenodd');
  }
  const pixels=ctx.getImageData(0,0,n*4,n*4).data;
  const levels=new Float32Array(n*n);
  for(let y=0;y<4*n;y++)for(let x=0;x<4*n;x++){
    levels[(y>>2)*n+(x>>2)]+=pixels[(y*4*n+x)*4+3]/4080;
  }
  return levels;
}
export function matrix(root:HTMLElement,s:Settings,tools:Tool[],signal:AbortSignal){
  const doc=root.ownerDocument,win=doc.defaultView!;
  const canvas=root.querySelector('canvas'),solid=root.querySelector<HTMLElement>('.ir-solid');
  const ctx=s.styleMark==='dots'?canvas?.getContext('2d'):null;
  const n=s.density,cache=new Map<Tool,Float32Array|null>();
  const masks=new Map<Tool,Stencil>();
  let current:Tool|undefined,phone=root.clientWidth<=700;
  const dots=ctx?dotFlow(s):null;
  let frame=0,time=0,duration=0,accent='',ink='';
  // A little bleed allows curved paths to travel beyond the resting silhouette.
  const bleed=2,side=(n+2*bleed)*10;
  if(canvas){
    canvas.width=canvas.height=side;
    canvas.style.width=canvas.style.height=side*10/n+'%';
    canvas.style.left=canvas.style.top=-bleed*100/n+'%';
  }
  function colors(){
    const style=win.getComputedStyle(root);
    accent=style.getPropertyValue('--ir-accent').trim();
    ink=style.getPropertyValue('--ir-ink').trim();
  }
  function draw(progress:number){
    if(!ctx||!dots)return;
    ctx.clearRect(0,0,side,side);
    ctx.fillStyle=accent;
    for(const dot of dots.advance(progress)){
      const amount=dot.level,flare=dot.light;
      if(amount<.025)continue;
      const x=(dot.x+bleed)*10+5,y=(dot.y+bleed)*10+5;
      const r=(s.fill*.05+flare*s.pulse*.05)*Math.sqrt(amount);
      ctx.globalAlpha=(1-.14*(dot.y+.5)/n)*Math.min(1,amount*2);
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      if(flare>.01&&s.spark){
        ctx.globalAlpha*=flare*s.spark/100;ctx.fillStyle=ink;ctx.fill();ctx.fillStyle=accent;
      }
    }
    ctx.globalAlpha=1;
  }
  function stop(){if(frame)win.cancelAnimationFrame(frame);frame=0;}
  function tick(now:number){
    const p=clamp((now-time)/duration);
    draw(p);frame=p<1?win.requestAnimationFrame(tick):0;
  }
  function show(tool:Tool,ms:number,reset=false){
    if(!canvas||!solid)return;
    stop();current=tool;
    const mask=masks.get(tool);
    if(ctx&&(mask||(!tool.src&&typeof Path2D!=='undefined'))&&!cache.has(tool)){
      cache.set(tool,sample(doc,tool,n,phone,mask));
    }
    const data=cache.get(tool);
    const fromSolid=Boolean(canvas.hidden);
    canvas.hidden=!data;solid.hidden=!!data;
    solid.innerHTML=graphic(tool);
    if(mask)tint(solid.querySelector('img')!,mask);
    if(!data||!dots)return;
    colors();dots.begin(data,reset||fromSolid);
    duration=ms;time=win.performance.now();
    if(ms){draw(0);frame=win.requestAnimationFrame(tick);}else draw(1);
  }
  for(const img of root.querySelectorAll<HTMLImageElement>('.ir-icon img')){
    const tool=tools[Number(img.closest<HTMLElement>('.ir-pill')!.dataset.index)];
    if(tool.logoMode==='original')continue;
    function ready(){
      const mask=stencil(img,tool.logoMode);
      if(!mask)return;
      masks.set(tool,mask);
      tint(img,mask);
      if(current===tool)show(tool,0);
    }
    if(img.complete)ready();
    else img.addEventListener('load',ready,{once:true,signal});
  }
  function resize(){
    const narrow=root.clientWidth<=700;
    if(narrow===phone)return;
    phone=narrow;
    for(const tool of masks.keys())cache.delete(tool);
    if(current&&masks.has(current))show(current,0);
  }
  return {stop,show,resize};
}
