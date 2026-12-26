import type {LogoMode} from './settings';
import type {Tool} from './view';

export function coverage(mode:LogoMode,r:number,g:number,b:number,a:number){
  if(mode==='alpha')return a;
  const light=(.2126*r+.7152*g+.0722*b)/255;
  return a*(mode==='dark'?1-light:light);
}

// Decode the existing pill image once. Keep the original as a fallback for
// cross-origin images without readable pixels and for browsers without canvas.
export function stencil(img:HTMLImageElement,mode:LogoMode){
  if(!img.naturalWidth||!img.naturalHeight||mode==='original')return null;
  const stamp=img.ownerDocument.createElement('canvas');
  const scale=Math.min(1,512/Math.max(img.naturalWidth,img.naturalHeight));
  stamp.width=Math.max(1,Math.round(img.naturalWidth*scale));
  stamp.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=stamp.getContext('2d');
  if(!ctx)return null;
  try{
    ctx.drawImage(img,0,0,stamp.width,stamp.height);
    const pixels=ctx.getImageData(0,0,stamp.width,stamp.height),p=pixels.data;
    let visible=false;
    for(let i=0;i<p.length;i+=4){
      p[i+3]=coverage(mode,p[i],p[i+1],p[i+2],p[i+3]);
      if(p[i+3])visible=true;
      p[i]=p[i+1]=p[i+2]=255;
    }
    if(!visible)return null;
    ctx.putImageData(pixels,0,0);
    return {stamp,url:stamp.toDataURL()};
  }catch{return null;}
}
export type Stencil=NonNullable<ReturnType<typeof stencil>>;

export function tint(img:HTMLImageElement,mask:Stencil){
  if(!('maskImage' in img.style))return;
  const span=img.ownerDocument.createElement('span');
  span.className='ir-mask';
  span.style.cssText=img.style.cssText;
  span.style.maskImage='url("'+mask.url+'")';
  img.hidden=true;img.after(span);
}

// Match CSS object-position and transform-origin in the square sampler.
export function frameLogo(t:Tool,phone:boolean,w:number,h:number,side:number){
  const crop=phone?t.phone:t.crop;
  const scale=side/(t.fit==='contain'?Math.max(w,h):Math.min(w,h))*crop.zoom/100;
  const width=w*scale,height=h*scale;
  return {x:(side-width)*crop.x/100,y:(side-height)*crop.y/100,width,height};
}
