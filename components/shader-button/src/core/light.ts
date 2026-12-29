import type {Settings} from './settings';
import type {Light} from './motion';

const clamp = (x:number)=>Math.min(1,Math.max(0,x));
const rgb = (hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const bell = (d:number)=>Math.exp(-d*d);

// Build the lattice and palette once per size or settings change.
export function surface(canvas: HTMLCanvasElement, width:number, height:number, s:Settings) {
  const ctx = canvas.getContext('2d',{alpha:false});
  if (!ctx || !width || !height) return;
  const dpr = Math.min(2.5,canvas.ownerDocument.defaultView?.devicePixelRatio || 1,1600/width,600/height);
  const w=width,h=height;
  canvas.width=Math.max(1,Math.round(w*dpr));
  canvas.height=Math.max(1,Math.round(h*dpr));
  ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  const radius=Math.min(h/2,w/2,s.radius);
  const pitch=Math.max(s.pitch,Math.sqrt(w*h/5000));
  const ink=rgb(s.base),heat=rgb(s.accent),tip=rgb(s.flare);
  const ramp=Array.from({length:256},(_,i)=>{
    const p=i/255;
    return 'rgb('+ink.map((v,k)=>Math.round(v+(heat[k]-v)*Math.min(1,p*1.32)+(tip[k]-heat[k])*Math.max(0,(p-.76)/.24))).join(',')+')';
  });
  const dots:{x:number;y:number;u:number;v:number;mask:number;anchor:number}[]=[];
  for(let j=0,y=h/2-Math.ceil(h/2/pitch)*pitch;y<h+pitch;y+=pitch,j++) {
    const offset=s.mesh==='grid'?0:s.mesh==='offset'?(j%2)*.5:(j%3)/3;
    for(let x=w/2-(Math.ceil(w/2/pitch)+offset)*pitch;x<w+pitch;x+=pitch) {
      const dx=Math.max(0,Math.abs(x-w/2)-w/2+radius),dy=Math.max(0,Math.abs(y-h/2)-h/2+radius);
      if(dx*dx+dy*dy>(radius+pitch)**2)continue;
      const u=x/w,v=y/h;
      if(!s.sculpted){
        dots.push({x,y,u,v,anchor:1,mask:1-.45*bell((v-.5)*4)*bell((u-.5)*2.9)});
        continue;
      }
      // Pin the outside rows so pressing near a corner can't pull a gap in the mesh.
      const dist=Math.min(x,w-x,y,h-y,dx && dy ? radius-Math.hypot(dx,dy) : h);
      const anchor=clamp((dist+pitch)/Math.max(pitch*3,h*.22));
      dots.push({x,y,u,v,anchor,mask:1-.63*bell((v-.5)*4.8)*bell((u-.5)*2.65)});
    }
  }
  // Reserve contrast for the copy through the brightest part of a press.
  const shade=ctx.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,s.base+'00');
  shade.addColorStop(.36,s.base+'df');
  shade.addColorStop(.5,s.base);
  shade.addColorStop(.64,s.base+'df');
  shade.addColorStop(1,s.base+'00');
  const far=Math.max(h,w);
  const point=(x:number,y:number,rx:number,ry:number,color:string,alpha:number,core=0)=>{
    ctx.save();
    ctx.translate(x,y);ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);
    if(core)g.addColorStop(.3,color+Math.round(core*255).toString(16).padStart(2,'0'));
    g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.globalAlpha=clamp(alpha);
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  };
  const light=s.light/100, flow=s.flow/100, edge=s.edge/100;
  const reach=s.reach/100*far;
  const vertical=s.direction==='rise'?1:s.direction==='fall'?-1:0;
  const lower=s.direction==='bottom',side=s.direction==='side';
  const outline=()=>{
    ctx.beginPath();
    ctx.roundRect(.53,.53,w-1.06,h-1.06,Math.max(0,radius-.53));
    ctx.stroke();
  };
  const drawRim=(left:number,right:number,opacity:number)=>{
    const rim=ctx.createLinearGradient(0,0,w,0);
    rim.addColorStop(0,s.accent);rim.addColorStop(left,s.flare);
    rim.addColorStop(.5,s.flare+'25');rim.addColorStop(right,s.flare);rim.addColorStop(1,s.accent);
    ctx.globalAlpha=opacity;
    ctx.strokeStyle=rim;ctx.lineWidth=1.06;outline();
  };

  // Choose the finish once, keeping the soft surface free of the extra per-dot work.
  if(!s.sculpted)return (p:Light)=>{
    const drift=Math.sin(p.phase),pulse=Math.cos(p.phase)*s.depth/100;
    const left=.19+.094*drift,right=.83-.065*drift;
    const ay=lower?1.1:.5+vertical*.56,by=lower?1.1:.5-vertical*.56;
    const ax=side?-.025:left,bx=side?1.025:right;
    const a=.84+.24*pulse,b=.72-.28*pulse;
    const hover=p.hover*s.power/100;
    const age=p.waves[0]?.age??1;
    const wave=(1-age*age)*s.pressure/100;
    const waveRadius=far*1.15*(1-(1-age)**1.7);
    const spread=Math.max(h*.24,18);
    ctx.fillStyle=s.base;ctx.fillRect(0,0,w,h);
    for(const [x,y,power] of [[ax,ay,a],[bx,by,b]]){
      point(x*w,y*h,w*.56,h*1.05,s.accent,light*power*.65,.48);
      point(x*w,y*h,w*.35,h*.46,s.accent,light*power);
      point(x*w,y*h,w*.22,h*.22,s.flare,light*power*.91);
      if(!side)point(x*w,(y>.5?h:0),w*.18,3.6,s.flare,light*power*.88);
    }
    if(hover)point(p.x,p.y,reach,reach*.67,s.accent,hover*.45);
    if(p.hold)point(p.originX,p.originY,reach*.69,h*.77,s.flare,p.hold*.32);
    if(wave){
      const g=ctx.createRadialGradient(p.originX,p.originY,Math.max(0,waveRadius-spread),p.originX,p.originY,waveRadius+spread);
      g.addColorStop(0,s.accent+'00');g.addColorStop(.49,s.accent);g.addColorStop(1,s.accent+'00');
      ctx.fillStyle=g;ctx.globalAlpha=clamp(.52*wave);ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
    }
    if(s.mesh!=='none' && s.contrast){
      ctx.globalAlpha=s.contrast/100;
      for (const {x,y,u,v,mask} of dots){
        const dx=x-p.originX,dy=y-p.originY;
        const d=wave||p.hold?Math.sqrt(dx*dx+dy*dy):0;
        const front=wave?wave*bell((d-waveRadius)/spread):0;
        const pull=(front*3.4-p.hold*bell(d/reach)*2.7)/Math.max(1,d);
        const glow=light*(a*bell((u-ax)*2.95)*bell((v-ay)*1.9)+b*bell((u-bx)*2.95)*bell((v-by)*1.9));
        const focus=hover?hover*bell((x-p.x)/reach)*bell((y-p.y)/reach*1.43):0;
        const luminance=clamp(.047+glow*mask+focus*.61+front*.88+p.hold*.63*bell(d/reach*1.6));
        const r=Math.min(.48,s.diameter*.005*(.72+.56*luminance+front*.32))*pitch;
        ctx.fillStyle=ramp[Math.round(luminance*255)];
        ctx.beginPath();ctx.arc(x+dx*pull,y+dy*pull,r,0,Math.PI*2);ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    if(hover||wave||p.hold){
      ctx.globalAlpha=Math.min(.44,hover*.22+wave*.27+p.hold*.33);
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    }
    drawRim(left,right,edge);
    ctx.globalAlpha=1;
  };

  const ay=lower?1.08:.5+vertical*.55,by=lower?1.08:.5-vertical*.55;
  const ring=(x:number,y:number,r:number,spread:number,power:number)=>{
    const g=ctx.createRadialGradient(x,y,Math.max(0,r-spread),x,y,r+spread);
    g.addColorStop(0,s.accent+'00');g.addColorStop(.32,s.accent+'77');
    g.addColorStop(.57,s.accent);g.addColorStop(1,s.accent+'00');
    ctx.fillStyle=g;ctx.globalAlpha=clamp(power);ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;
  };
  return (p:Light)=>{
    const depth=s.depth/100, drift=Math.sin(p.phase)*depth,pulse=Math.cos(p.phase)*depth;
    const left=.19+.155*drift,right=.83-.12*drift;
    const ax=side?-.025:left,bx=side?1.025:right;
    const a=.79+.22*pulse,b=.76-.22*pulse;
    const hover=p.hover*s.power/100*(1-.47*p.hold);
    const bend=hover*s.refraction/100;
    const squeeze=p.hold*s.compression/100;
    const contact=h*(.29+.12*p.hold);
    const waves=p.waves.map(({x,y,age:t,energy})=>{
      const end=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));
      const r=(end+h*.16)*t*(1.36-.36*t);
      const width=Math.max(8,h*(.145+.09*t));
      const power=energy*s.pressure/100*(1-t*t)*(1-Math.exp(-32*t));
      return {x,y,r,width,power};
    });
    ctx.fillStyle=s.base;ctx.fillRect(0,0,w,h);
    for(const [x,y,power] of [[ax,ay,a],[bx,by,b]]){
      point(x*w,y*h,w*.56,h*1.05,s.accent,light*power*.6,.46);
      point(x*w,y*h,w*.35,h*.46,s.accent,light*power*.92);
      point(x*w,y*h,w*.22,h*.21,s.flare,light*power*.96);
      if(!side){
        const lip=y>.5?h:0;
        point(x*w,lip,w*.18,5.6,s.flare,light*power*.92);
        point((x+.072*drift)*w,lip,w*.102,2.25,s.ink,edge*power*.85);
      }
    }
    // Two grazing reflections. The upper and lower catches trade strength
    // continuously as the pointer crosses the midline.
    if(hover){
      point(p.tailX,p.tailY,reach*1.2,reach*.72,s.accent,hover*.24);
      point(p.x,p.y,reach*.7,h*.88,s.accent,hover*.29);
      for(const y of [0,h]){
        const strength=hover*(1-.87*Math.abs(y-p.y)/h);
        point(p.x,y,reach*.88,h*.58,s.accent,strength*.91);
        point(p.x,y,reach*.54,h*.19,s.flare,strength);
        point(p.x,y,reach*.3,3.4,s.flare,strength*1.4);
      }
    }
    if(p.hold){
      point(p.originX,p.originY,h*1.4,h*1.2,s.accent,p.hold*.33);
      ring(p.originX,p.originY,contact,h*.28,p.hold*.4);
      point(p.originX,p.originY,contact,contact,s.base,p.hold*.6);
    }
    let flash=0;
    for(const wave of waves){
      const {x,y,r,width,power}=wave;
      flash+=power;
      ring(x,y,r,width*1.65,power*.57);
      if(s.echo && r>2*width)ring(x,y,r-2*width,width,power*s.echo*.004*clamp(r/width-2));
    }
    if(s.mesh!=='none' && s.contrast){
      ctx.globalAlpha=s.contrast/100;
      for (const {x,y,u,v,mask,anchor} of dots){
        // Offset the two streaks along the local normal of the lit edge.
        const across=side?v:u,along=side?u:v;
        const fold=.19+.126*Math.sin(7.8*across-1.03+1.7*drift)+.06*Math.sin(13*across+2*pulse);
        const other=.21+.15*Math.cos(8.6*across+1.9*pulse)+.07*Math.sin(15*across-1.5*drift);
        const la=a*bell((u-ax)*2.98),lb=b*bell((u-bx)*2.98);
        let ox=0,oy=0,focus=0;
        if(hover){
          const dx=x-p.x,dy=y-p.y;
          const local=bell(dx/(reach*.61))*bell(dy/h*1.45);
          const trail=bell((x-p.tailX)/reach)*bell((y-p.tailY)/h);
          ox=dx*local*bend*.32;oy=dy*local*bend*.44;
          const arc=Math.hypot(dx/h,dy/h*1.14);
          focus=hover*(.22*trail+.3*local+.46*bell((arc-.52)*6)*bell(dx/reach));
        }
        const normal=along-(side?ox/w:oy/h)*1.75;
        const da=ay>.5?1-normal:normal,db=by>.5||side?1-normal:normal;
        const bandA=bell((da-fold)*11),bandB=bell((db-other)*11);
        const glow=light*(la*(bell((v-ay)*2.28)+flow*(bandA*.98-.065))+
          lb*(bell((v-by)*2.28)+flow*(bandB*.98-.065)));
        let contactLight=0,front=0;
        if(p.hold){
          const dx=x-p.originX,dy=y-p.originY,d=Math.sqrt(dx*dx+dy*dy);
          const pull=squeeze*bell(d/(h*.71))*.56;
          ox-=dx*pull;oy-=dy*pull;
          contactLight=p.hold*(.76*bell((d-contact)/(h*.147))+.18*bell(d/h)-.24*bell(d/contact*1.6));
        }
        for(let i=0;i<waves.length;i++){
          const wave=waves[i],dx=x-wave.x,dy=y-wave.y,d=Math.sqrt(dx*dx+dy*dy);
          const z=(d-wave.r)/wave.width;
          if(z>3 || z< -5)continue;
          const crest=bell(z),trough=bell(z+1.15),echo=bell(z+2.24)*s.echo/100;
          const pull=wave.power*(crest-.79*trough+.48*echo)*Math.min(4,pitch)/Math.max(6,d);
          ox+=dx*pull;oy+=dy*pull;
          front+=wave.power*(crest*1.08-.46*trough+echo*.86);
        }
        const luminance=clamp(.07+(glow+focus+contactLight+front)*mask);
        const r=Math.min(.48,s.diameter*.005*(.71+.61*luminance+.12*front))*pitch;
        ctx.fillStyle=ramp[Math.round(luminance*255)];
        ctx.beginPath();ctx.arc(x+ox*anchor,y+oy*anchor,r,0,Math.PI*2);ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    if(hover||flash||p.hold){
      ctx.globalAlpha=Math.min(.49,hover*.27+flash*.33+p.hold*.34);
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    }
    drawRim(left,right,edge*.85);
    if(hover || p.hold){
      const x=p.x+(p.originX-p.x)*p.hold,y=p.y+(p.originY-p.y)*p.hold;
      const gleam=ctx.createRadialGradient(x,y,0,x,y,Math.max(h,reach));
      gleam.addColorStop(0,s.ink);gleam.addColorStop(.44,s.flare);gleam.addColorStop(1,s.flare+'00');
      ctx.strokeStyle=gleam;ctx.globalAlpha=clamp(edge*(hover+p.hold)*1.55);outline();
    }
    ctx.globalAlpha=1;
  };
}
