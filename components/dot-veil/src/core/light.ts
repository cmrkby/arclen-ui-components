import type {Settings} from './settings';
import type {Beam} from './beam';

export const clamp=(n:number)=>Math.max(0,Math.min(n,1));
export const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t)};
const bell=(n:number)=>1/(1+n*n);
const levels=256;
function rgb(hex:string){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}

// Bake the full brightness range once. Every dot stays on a device pixel,
// including at fractional zoom. Neither the texture nor the grid moves.
function palette(ctx:CanvasRenderingContext2D,s:Settings,diameter:number){
 const cell=Math.ceil(diameter/2+1)*2;
 const sheet=ctx.canvas.ownerDocument.createElement('canvas');
 sheet.width=cell*16;
 sheet.height=cell*(levels/16);
 const brush=sheet.getContext('2d')!;
 const colors=[s.ink,s.accent,s.glint].map(rgb);
 for(let i=1;i<levels;i++){
  const q=i/(levels-1),hot=q>.66;
  const from=colors[hot?1:0],to=colors[hot?2:1];
  const t=hot?smooth((q-.66)/.34):smooth((q-.16)/.5);
  const colour=from.map((v,j)=>Math.round(v+(to[j]-v)*t));
  const x=(i%16+.5)*cell,y=((i>>4)+.5)*cell;
  brush.fillStyle='rgba('+colour.join(',')+','+Math.min(1,q*2.6)+')';
  brush.beginPath();
  const growth=s.growth/100;
  brush.arc(x,y,diameter*(.16+.34*(1-growth+growth*Math.sqrt(q))),0,Math.PI*2);
  brush.fill();
 }
 return {sheet,cell};
}

// On dense fields, thousands of separate clears and blits can queue faster
// than the compositor drains them. Stamp the same pixels into one frame.
function batchDots(ctx:CanvasRenderingContext2D,sheet:HTMLCanvasElement,cell:number){
 const {width,height}=ctx.canvas;
 const brush=sheet.getContext('2d');
 if(!brush?.getImageData||!ctx.createImageData)return;
 let atlas:Uint32Array;
 try{
  atlas=new Uint32Array(brush.getImageData(0,0,sheet.width,sheet.height).data.buffer);
 }catch{return}
 const frame=ctx.createImageData(width,height);
 const pixels=new Uint32Array(frame.data.buffer);
 let dirty=false;
 function stamp(cx:number,cy:number,k:number){
  const x=cx-cell/2,y=cy-cell/2;
  const start=Math.max(0,-x),end=Math.min(cell,width-x);
  const bottom=Math.min(cell,height-y);
  const source=(k%16+(k>>4)*sheet.width)*cell;
  for(let j=Math.max(0,-y);j<bottom;j++){
   const src=source+j*sheet.width,dest=(y+j)*width+x;
   for(let i=start;i<end;i++)pixels[dest+i]=atlas[src+i];
  }
  dirty=true;
 }
 return {stamp,flush(){
  if(dirty)ctx.putImageData(frame,0,0);
  dirty=false;
 }};
}

export function painter(ctx:CanvasRenderingContext2D,s:Settings,w:number,h:number){
 const scale=Math.min(2,ctx.canvas.ownerDocument.defaultView?.devicePixelRatio||1,Math.sqrt(4e6/(w*h)),8192/Math.max(w,h));
 const pitch=Math.max(s.spacing,Math.sqrt(w*h/26000));
 const step=Math.max(2,Math.round(pitch*scale));
 const {sheet,cell}=palette(ctx,s,step*s.size/100);
 const width=ctx.canvas.width=Math.round(w*scale);
 const height=ctx.canvas.height=Math.round(h*scale);
 const rows=Math.ceil(height/step)+1,cols=Math.ceil(width/step)+1;
 const stagger=Math.round(step*s.offset/100);
 const startX=Math.round((width-(cols-1)*step-stagger)/2);
 const startY=Math.round((height-(rows-1)*step)/2);
 const shade=new Float32Array(rows*cols);
 const mask=s.upper?new Float32Array(rows*cols):null;
 const depth=s.curve/100,spread=100/s.spread,travel=s.sway/100;
 const xUnit=1/width,yUnit=1/height;
 const side=s.margin/100;
 const portrait=s.portrait&&h>w;
 const dim=(portrait?s.portraitShade:s.quiet)/100;
 const centreX=portrait?s.portraitX:s.shadeX,centreY=portrait?s.portraitY:s.shadeY;
 const radiusX=portrait?s.portraitWidth:s.shadeWidth,radiusY=portrait?s.portraitHeight:s.shadeHeight;
 for(let i=0;i<rows;i++){
  const y=(startY+i*step)*yUnit;
  for(let j=0;j<cols;j++){
   const x=(startX+j*step+(i%2)*stagger)*xUnit;
   const edge=side?(.32+.68*smooth(Math.min(x,1-x)/side)):1;
   const shadeX=bell((x*100-centreX)/radiusX),shadeY=bell((y*100-centreY)/radiusY);
   shade[i*cols+j]=edge*(1-shadeX*shadeY*dim);
   if(mask){
    const horizontal=smooth((1-Math.abs(x-.5)*w*2/s.bandWidth)*2.6);
    const vertical=smooth((1-y*100/s.bandHeight)*1.39);
    mask[i*cols+j]=horizontal*vertical;
   }
  }
 }
 // Neighbouring dots can share pixels at large sizes. Cache only isolated cells.
 const last=cell<=step?new Uint8Array(rows*cols):null;
 const invRadius=1/(scale*s.radius);
 // Each dot remembers how much light it caught. No line is drawn between
 // distant historical points, so tight turns and quick re-entry stay separate.
 const heat=new Float32Array(rows*cols);
 const exposure=s.exposure/100;
 const slope=s.tilt/100,edge=s.sharpness/100,layers=s.layers/100;
 const ribbon=s.profile==='ribbon',swell=s.profile==='swell',arc=s.profile==='arc';
 // Shear the light in two dimensions without resampling the dot texture.
 // The cross-current is separable, so trig runs per row and column, never per dot.
 const reach=smooth(travel/.55);
 const flow=ribbon||arc||!exposure?0:s.flow/100*reach;
 const batch=flow&&last&&rows*cols>8000?batchDots(ctx,sheet,cell):undefined;
 const current=flow?new Float32Array(rows):null;
 const undertow=flow?new Float32Array(rows):null;
 const lip=edge*(ribbon?115:swell?63:81),face=edge*(ribbon?47:swell?17:27);
 const falloff=ribbon?11:swell?5.1:7.6;
 const tightness=38/(s.coreWidth/100)**2;
 const haloPower=.31*(s.halo/100),boost=.28*(s.boost/100);
 const widthPower=100/s.sheenWidth,intensity=s.sheen/100;
 const shine=(weight:number)=>intensity*(widthPower===1?weight*weight:Math.pow(weight,2*widthPower));
 return (time:number,cursor:Beam,reflection=time)=>{
  const phase=time+Math.PI*s.phase/180;
  const a=Math.sin(phase)*travel,b=Math.sin(phase*1.32+.56)*travel;
  const c=Math.cos(phase*.75)*travel;
  const px=cursor.x*scale,py=cursor.y*scale;
  const dx=(cursor.fromX-cursor.x)*scale*invRadius,dy=(cursor.fromY-cursor.y)*scale*invRadius;
  const length=1/Math.max(dx*dx+dy*dy,1e-8);
  const power=s.strength*cursor.power/100;
  let fading=false;
  const base=s.base*.0059;
  const lightPhase=reflection+Math.PI*s.phase/180;
  const gleam=lightPhase*2.45+.24*(Math.sin(lightPhase*1.32+.56)*travel);
  const drift=swell?2.28*phase-1.65:1.13*phase;
  if(current&&undertow){
   for(let i=0;i<rows;i++){
    const v=(startY+i*step)*yUnit;
    const twist=v*8.6+.8*Math.sin(v*5.1+.81*drift)-.57*drift;
    current[i]=Math.sin(twist);
    undertow[i]=Math.cos(twist*1.64+1.38*drift);
   }
  }
  if(!last)ctx.clearRect(0,0,width,height);
  for(let j=0;j<cols;j++)for(let parity=0;parity<2;parity++){
   const x=startX+j*step+parity*stagger;
   const u=x*xUnit;
   // Resolve the highlights and the cross-section once per staggered column.
   // All three shapes share the same controls and stationary dot centres.
   const roll=travel*Math.sin(phase-2.4*u+.65);
   const heightAt=s.height/100+slope*(u-.5);
   const angle=gleam-2*Math.PI*u;
   const glint=(lag:number)=>shine(.5+.5*reach*Math.cos(angle+lag));
   let crest,second,third,front,far,back,body;
   if(arc){
    // Light skims the outside of the arc. Its fine inner edge falls into shadow.
    const q=(u-.5)*2;
    const horizon=.39*q*q+.055*q*q*q*q-.105;
    const highlight=bell((q-.23-.48*a)*3.6);
    crest=heightAt+depth*(horizon+.032*roll);
    second=crest+depth*(.048+.055*(1-highlight));
    third=crest-depth*(.11+.08*q*q);
    front=(.35+.43*highlight+.29*glint(2.91))*(1-.55*q*q);
    far=(.1+.41*bell((q+.38-.23*b)*4))*(.66+.42*glint(1.2));
    back=.12+.25*highlight;
    body=.055+.15*highlight;
   }else if(swell){
    // A long rolling face and two smaller swells cross out of phase.
    const wave=Math.sin(5.66*u+.18+.63*b),shoulder=Math.sin(8.94*u+1.25+.5*a);
    crest=heightAt+depth*(.147*wave+.044*shoulder+.087*roll-.018);
    second=heightAt+depth*(.132+.102*Math.sin(6.04*u-1.63+.75*a)-.067*c);
    third=heightAt+depth*(-.154+.07*Math.sin(7.5*u-.35-.8*b)+.092*roll);
    front=(.68-.23*shoulder)*(.49+.57*glint(1.14+.35*wave));
    far=(.64+.19*wave)*(.39+.55*glint(2.18+.32*c));
    back=(.49-.11*wave)*(.46+.55*glint(-.68));
    body=.17+.14*bell((u-.69+.16*a)*4);
   }else if(ribbon){
    // Two ribbons taper into a narrow seam. A delayed reflection picks out
    // the lower edge as the first one falls into shadow.
    const bend=Math.sin(5.9*u+.58+.36*b);
    const fan=.5+.5*Math.cos(6.1*u+.34+.74*a);
    crest=heightAt+depth*(.09*bend-.056+.095*roll);
    second=crest+depth*(.027+.234*fan);
    third=crest-depth*(.042+.122*(1-fan));
    front=(.8+.17*bend)*(.51+.58*glint(1.93+.39*bend));
    far=(.6+.34*fan)*(.39+.63*glint(2.85));
    back=.24+.43*glint(1.19);
    body=.14+.13*fan;
   }else{
    const bend=Math.sin(6.66*u+.1+.61*a);
    crest=heightAt+depth*(.175-.384*u+.159*bend+.077*roll+.024*a);
    second=crest+depth*(.02+.186*(.5+.5*Math.cos(u*8.65+.84+b))+.043*c);
    third=heightAt+depth*(.116-.23*u-.164*Math.cos(u*6.3-.46+b*.77)-.089*c);
    const near=.46+.5*bell((u-.22-.12*b)*3.5);
    front=near*(.40+.53*glint(1.12+.23*bend));
    far=(.48+.47*bell((u-.78+.13*a)*4))*(.41+.51*glint(1.57-.33*c));
    back=(.46+.41*bell((u-.6-.13*c)*4.5))*(.4+.44*glint(-.94));
    body=.34*near;
   }
   let shear=0,curl=0,tension=1,filament=0,separation=0;
   if(flow){
    // The main front travels through the field. A slower return current
    // pinches and releases the folds, out of phase with the reflection.
    const tide=Math.sin(4.2*u+.69*drift+.38);
    const turn=6.6*u-drift+.59*tide;
    const eddy=Math.sin(12*u-1.48*drift+.88*Math.cos(turn));
    const weave=Math.sin(17*u+.68*drift+.91*eddy);
    const warp=depth*flow;
    shear=warp*(swell ? .044 : .026)*eddy;
    curl=warp*(swell ? .019 : .008)*weave;
    tension+=flow*(.21*tide+.12*weave);
    if(swell){
     // Compress the forward side of each wave and draw out its trailing face.
     const wave=turn+.45*Math.cos(turn)+.25*eddy;
     const peak=Math.sin(wave);
     const wake=Math.sin(8.2*u-1.29*drift-1.41+.69*peak);
     const caustic=glint(.86+.9*eddy+.52*wake);
     crest+=flow*(heightAt+depth*(.168*peak+.029*eddy-.016)-crest);
     second+=flow*(heightAt+depth*(.13+.119*wake-.051*tide+.017*weave)-second);
     third+=flow*(heightAt+depth*(-.13+.114*Math.sin(5.68*u-.73*drift-.66+.9*wake)+.028*eddy)-third);
     front+=flow*((.73-.15*peak)*(.51+.57*caustic)-front);
     far+=flow*((.53+.09*eddy)*(.51+.65*glint(2.1+.83*peak))-far);
     back+=flow*((.46-.15*wake)*(.48+.62*glint(-.9+.84*tide))-back);
     body+=flow*(.12+.10*bell((peak+.4)*1.6)-body);
     separation=.062+.04*wake+.016*weave;
     filament=layers*flow*(.12+.23*caustic)*(.72+.28*eddy);
    }else{
     // Cloth folds over a travelling seam. The specular line narrows as
     // the seam closes, with a softer counter-fold visible behind it.
     const sweep=Math.sin(turn+.17*eddy);
     const pinch=.5+.5*Math.cos(8.8*u-.81*drift+.48+.95*tide);
     const seam=.12-.28*u+.162*sweep+.021*eddy;
     crest+=flow*(heightAt+depth*seam-crest);
     second+=flow*(heightAt+depth*(seam+.016+.21*pinch+.018*weave)-second);
     third+=flow*(heightAt+depth*(.12-.25*u-.154*Math.cos(6*u-.61*drift-.5+.86*tide)-.024*eddy)-third);
     front+=flow*((.62+.16*pinch-.08*eddy)*(.52+.58*glint(1.2+.72*sweep-.32*eddy))-front);
     far+=flow*((.59+.15*tide)*(.54+.56*glint(1.85-.73*eddy))-far);
     back+=flow*((.49-.14*eddy)*(.58+.55*glint(-1.1+.88*tide))-back);
     body+=flow*(.2+.105*pinch-body);
     separation=.048+.054*pinch+.017*tide;
     filament=layers*flow*(.105+.21*glint(1.73+.6*sweep))*pinch;
    }
   }
   const rimStrength=layers*(swell ? .095*far:ribbon ? .16*front:.36*body);
   const rimEdge=(swell?67:ribbon?95:80)*edge;
   const rx=(x-px)*invRadius;
   for(let i=parity;i<rows;i+=2){
    const index=i*cols+j;
    const y=startY+i*step,v=y*yUnit;
    const bend=current&&undertow?shear*current[i]+curl*undertow[i]:0;
    const d=(v-crest+bend)*spread*tension;
    const e=(v-second+.64*bend)*spread;
    const f=(v-third-.81*bend)*spread;
    const outside=arc?-d:d;
    const one=front*bell(outside*(outside<0?lip:face))+body*bell((outside-.035)*falloff);
    const two=far*bell(e*(e<0?face:lip))+.38*far*bell((e+.041)*falloff);
    const three=back*bell(f*(f<0?face:lip))+.34*back*bell(f*falloff);
    const rim=rimStrength*bell((swell?e+.076:d-(ribbon ? .062:.068))*rimEdge);
    const peak=Math.max(one,layers*Math.max(two,three));
    const thread=filament?filament*bell((d+separation-bend*.6)*edge*69):0;
    const fold=peak*.72+(one+layers*(two+three))*.28+rim+thread;
    let light=(base*(mask?mask[index]:1)+exposure*1.07*fold)*shade[index];
    let contact=0;
    if(power>0){
     const ry=(y-py)*invRadius;
     // Cover the gap swept since the last frame, even on a slow display.
     const along=s.trail?clamp((rx*dx+ry*dy)*length):0;
     const ax=rx-dx*along,ay=ry-dy*along;
     const r=ax*ax+ay*ay;
     if(r<1){
      const soft=1-r,halo=soft*soft;
      const core=1/(1+tightness*r);
      const energy=power*halo*(haloPower+(.88+boost*cursor.motion)*core);
      contact=Math.max(0,Math.sqrt(energy)-along*cursor.cooling);
     }
    }
    // Store the square root so the wake eases to black in finite time.
    const previous=heat[index]-cursor.cooling;
    if(previous>contact+.001){heat[index]=previous;fading=true}
    else heat[index]=contact;
    if(heat[index]>0){
     // A moving light picks out the ridge as it passes over it.
     const gain=heat[index]*heat[index]*(.36+.64*shade[index]);
     light+=clamp(1-light)*gain*(1.04-.22*gain+.17*clamp(exposure*fold));
    }
    // Keep detail where the three lit faces and the pointer meet.
    if(light>.86)light=1-.14/(1+(light-.86)/.14);
    const k=Math.min(levels-1,Math.round(light*(levels-1)));
    if(last){
     if(last[index]===k)continue;
     if(batch){
      last[index]=k;
      batch.stamp(x,y,k);
      continue;
     }
     if(last[index])ctx.clearRect(x-cell/2,y-cell/2,cell,cell);
     last[index]=k;
    }
    if(k>0)ctx.drawImage(sheet,k%16*cell,(k>>4)*cell,cell,cell,x-cell/2,y-cell/2,cell,cell);
   }
  }
  batch?.flush();
  return fading;
 };
}
