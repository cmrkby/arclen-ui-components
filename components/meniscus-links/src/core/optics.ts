// Rasterize the normal of a rounded shoulder. Its inward component bends the
// backdrop; its angle to the upper-left light determines rim brightness.
export function shoulderMap(width:number,height:number,radius:number,shoulder:number){
  const sampleScale=Math.min(1.5,768/Math.max(width,height),Math.sqrt(98304/(width*height)));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.floor(width*sampleScale));
  canvas.height=Math.max(1,Math.floor(height*sampleScale));
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const warp=ctx.createImageData(canvas.width,canvas.height),light=ctx.createImageData(canvas.width,canvas.height);
  const r=Math.min(radius,width/2,height/2),band=Math.min(shoulder,width/2,height/2);
  const sx=width/canvas.width,sy=height/canvas.height;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
    const px=(x+.5)*sx-width/2,py=(y+.5)*sy-height/2;
    const dx=Math.abs(px)-width/2+r,dy=Math.abs(py)-height/2+r;
    const ax=Math.max(0,dx),ay=Math.max(0,dy),arc=Math.hypot(ax,ay);
    const depth=r-arc-Math.min(0,Math.max(dx,dy));
    const i=4*(y*canvas.width+x);
    warp.data[i]=warp.data[i+1]=warp.data[i+2]=128;
    warp.data[i+3]=255;
    if(depth<=0||depth>=band)continue;
    const nx=(arc?ax/arc:Number(dx>dy))*Math.sign(px),ny=(arc?ay/arc:Number(dx<=dy))*Math.sign(py);
    const t=depth/band,slope=.58*Math.sin(Math.PI*t)**2*band/shoulder;
    warp.data[i]=127.5*(1-nx*slope);
    warp.data[i+1]=127.5*(1-ny*slope);
    const facing=-(2*nx+3*ny)/Math.sqrt(13);
    const reflection=Math.max(0,facing)**1.7*Math.exp(-(((t-.16)/.19)**2));
    const shade=Math.max(0,-facing)**1.6*Math.exp(-(((t-.34)/.34)**2));
    const luminance=(.72*reflection-.14*shade)*(1-t)**1.2;
    light.data[i]=light.data[i+1]=light.data[i+2]=luminance>0?255:0;
    light.data[i+3]=255*Math.abs(luminance)*Math.min(1,depth/Math.max(sx,sy)+.5);
  }
  ctx.putImageData(warp,0,0);
  const displacement=canvas.toDataURL();
  ctx.putImageData(light,0,0);
  return {displacement,highlight:canvas.toDataURL()};
}
