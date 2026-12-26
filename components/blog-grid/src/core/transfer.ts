// A single moving crop carries the image from its exact hovered position
// into the reader. Both print layers keep their own scale and focal point.
type Plane={image:HTMLImageElement;x:number;y:number;width:number;height:number};
type Crop={left:number;top:number;width:number;height:number;radius:number;planes:Plane[]};
export function measure(el:HTMLElement):Crop{
  const win=el.ownerDocument.defaultView!;
  const {left,top,width,height}=el.getBoundingClientRect();
  const radius=parseFloat(win.getComputedStyle(el).borderTopLeftRadius)||0;
  const planes=Array.from(el.querySelectorAll('img')).filter(img=>!img.hidden).map(image=>{
    const box=image.getBoundingClientRect();
    const ratio=(image.naturalWidth||image.width)/(image.naturalHeight||image.height);
    const w=Math.max(box.width,box.height*ratio),h=w/ratio;
    const [px,py]=win.getComputedStyle(image).objectPosition.split(' ').map(v=>parseFloat(v)/100);
    return {image,x:box.left-left+(box.width-w)*px,y:box.top-top+(box.height-h)*py,width:w,height:h};
  });
  return {left,top,width,height,radius,planes};
}

export function transfer(root:HTMLElement,start:Crop,target:HTMLElement,duration:number,easing:string){
  const end=measure(target);
  if(!start.width||!end.width||!start.planes.length||start.planes.length!==end.planes.length||
    start.planes.some((p,i)=>p.image.src!==end.planes[i].image.src||!p.image.naturalWidth))return;
  const win=root.ownerDocument.defaultView!;
  const box=root.getBoundingClientRect();
  const width=Math.max(start.width,end.width),height=Math.max(start.height,end.height);
  const windowEl=root.ownerDocument.createElement('div');
  windowEl.className='bg-flight';
  windowEl.setAttribute('aria-hidden','true');
  windowEl.style.width=width+'px';windowEl.style.height=height+'px';
  const layers=end.planes.map(plane=>{
    const copy=plane.image.cloneNode(false) as HTMLImageElement;
    copy.alt='';copy.style.width=plane.width+'px';copy.style.height=plane.height+'px';
    windowEl.append(copy);
    return copy;
  });
  root.append(windowEl);
  target.style.visibility='hidden';
  const translate=(x:number,y:number)=>'translate3d('+x+'px,'+y+'px,0)';
  function crop(c:Crop){
    return {
      transform:translate(c.left-box.left,c.top-box.top),
      clipPath:'inset(0px '+(width-c.width)+'px '+(height-c.height)+'px 0px round '+c.radius+'px)',
    };
  }
  const options={duration,easing,fill:'both' as const};
  const move=windowEl.animate([crop(start),crop(end)],options);
  const animations=layers.map((img,i)=>{
    const key=(p:Plane)=>({transform:translate(p.x,p.y)+' scale('+p.width/end.planes[i].width+')'});
    return img.animate([key(start.planes[i]),key(end.planes[i])],options);
  });
  function stop(){
    move.cancel();animations.forEach(a=>a.cancel());
    windowEl.remove();target.style.visibility='';
    win.removeEventListener('resize',stop);
  }
  move.onfinish=stop;
  win.addEventListener('resize',stop,{once:true});
  return {
    stop,
    // During a quick reversal the current viewport comes from the moving
    // window, not the hidden destination. Progress includes the easing curve.
    current(){
      if(!windowEl.isConnected)return;
      const t=move.effect?.getComputedTiming().progress??0;
      const mix=(a:number,b:number)=>a+(b-a)*t;
      const {left,top}=windowEl.getBoundingClientRect();
      return {
        left,top,width:mix(start.width,end.width),height:mix(start.height,end.height),radius:mix(start.radius,end.radius),
        planes:layers.map(image=>{
          const r=image.getBoundingClientRect();
          return {image,x:r.left-left,y:r.top-top,width:r.width,height:r.height};
        }),
      };
    },
  };
}
