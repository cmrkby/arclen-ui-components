import type {Settings} from './settings';

const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>x*x*(3-2*x);
export function lattice(width:number,height:number,requested:number,pitch=100){
  const spacing=Math.max(requested,Math.ceil(Math.sqrt(width*height/(28000*pitch/100))));
  const rowStep=spacing*pitch/100,columns=Math.ceil(width/spacing)+3,rows=Math.ceil(height/rowStep)+3;
  return {spacing,rowStep,columns,rows,left:(width-(columns-1)*spacing)/2,top:(height-(rows-1)*rowStep)/2};
}
function salt(x:number,y:number,z:number,seed:number){
  let n=Math.imul(x,1597334677)^Math.imul(y,3812015801)^Math.imul(z,95828237)^seed;
  n=Math.imul(n^(n>>>16),2246822507);
  return ((n^(n>>>13))>>>0)/4294967296;
}
// Value noise uses fixed lattice samples so changing frame cadence never reseeds the pattern.
function noise(x:number,y:number,z:number,seed:number){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),u=ease(x-a),v=ease(y-b),w=ease(z-c);
  function plane(k:number){return mix(mix(salt(a,b,k,seed),salt(a+1,b,k,seed),u),mix(salt(a,b+1,k,seed),salt(a+1,b+1,k,seed),u),v);}
  return mix(plane(c),plane(c+1),w);
}
export function createField(width:number,height:number,settings:Settings){
  const mobile=settings.mobileOverride&&width<=639;
  const {spacing,rowStep,columns,rows,left,top}=lattice(width,height,mobile?settings.mobileSpacing:settings.spacing,settings.rowPitch);
  const offset=(row:number)=>(row%2-.5)*spacing*settings.stagger/100;
  const count=columns*rows,dx=new Float32Array(count),dy=new Float32Array(count),vx=new Float32Array(count),vy=new Float32Array(count);
  const tone=new Uint8Array(count),stride=Math.ceil((columns-1)/3)+1,lines=Math.ceil((rows-1)/3)+1;
  const sample=new Float32Array(stride*lines);
  let waves:{x:number;y:number;age:number;strength:number}[]=[],deformed=false;
  function ring(x:number,y:number,count=1,delay=0,strength=1){
    for(let i=0;i<count;i++)waves.push({x,y,age:-i*delay/1000,strength});
    waves=waves.slice(-12);deformed=true;
  }
  function sweep(x:number,y:number,fromX:number,fromY:number,dt:number,s:Settings){
    const sx=x-fromX,sy=y-fromY,length=Math.hypot(sx,sy),radius=s.pointerRadius;
    if(length<.5 || s.pointerStrength===0)return;
    const v=Math.min(2600,length/Math.max(1/120,dt))*s.pointerStrength/100*.23;
    const x0=Math.max(0,Math.floor((Math.min(x,fromX)-radius-left-spacing)/spacing)),x1=Math.min(columns-1,Math.ceil((Math.max(x,fromX)+radius-left+spacing)/spacing));
    const y0=Math.max(0,Math.floor((Math.min(y,fromY)-radius-top)/rowStep)),y1=Math.min(rows-1,Math.ceil((Math.max(y,fromY)+radius-top)/rowStep));
    for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
      const px=left+col*spacing+offset(row)-fromX,py=top+row*rowStep-fromY,t=clamp((px*sx+py*sy)/(length*length));
      const d=Math.hypot(px-sx*t,py-sy*t),weight=clamp(1-d/radius)**2;
      const i=row*columns+col;
      if(s.hoverMode==='wake'){vx[i]+=weight*v*sx/length;vy[i]+=weight*v*sy/length;}
      else{
        const sign=s.hoverMode==='pull'?-1:1;
        const magnitude=sign*weight*v/Math.max(1,Math.hypot(px-sx,py-sy));
        vx[i]+=(px-sx)*magnitude;vy[i]+=(py-sy)*magnitude;
      }
    }
    deformed=true;
  }
  function step(dt:number,s:Settings){
    if(!deformed)return;
    for(const wave of waves){
      wave.age+=dt;if(wave.age<0)continue;const radius=wave.age*s.waveSpeed,band=s.band,limit=radius+band;
      const x0=Math.max(0,Math.floor((wave.x-limit-left-spacing)/spacing)),x1=Math.min(columns-1,Math.ceil((wave.x+limit-left+spacing)/spacing));
      const y0=Math.max(0,Math.floor((wave.y-limit-top)/rowStep)),y1=Math.min(rows-1,Math.ceil((wave.y+limit-top)/rowStep));
      const amplitude=5200*wave.strength*s.waveStrength/100*dt*clamp(1-wave.age*1000/s.duration)**(s.rippleDecay/50);
      for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
        const x=left+col*spacing+offset(row)-wave.x,y=top+row*rowStep-wave.y,d=Math.hypot(x,y);
        if(d===0||Math.abs(d-radius)>=band)continue;
        const push=(1-Math.abs(d-radius)/band)*amplitude/d,i=row*columns+col;vx[i]+=x*push;vy[i]+=y*push;
      }
    }
    waves=waves.filter(w=>w.age*1000<s.duration);
    let settled=!waves.length;
    const stiffness=.3*s.spring,drag=.06*s.damping;
    for(let i=0;i<count;i++){
      vx[i]-=(dx[i]*stiffness+vx[i]*drag)*dt;vy[i]-=(dy[i]*stiffness+vy[i]*drag)*dt;
      dx[i]+=vx[i]*dt;dy[i]+=vy[i]*dt;
      if(settled&&(Math.abs(dx[i])+Math.abs(dy[i])>.1||Math.abs(vx[i])+Math.abs(vy[i])>1))settled=false;
    }
    if(settled)reset();
  }
  function reset(){dx.fill(0);dy.fill(0);vx.fill(0);vy.fill(0);waves=[];deformed=false;}
  function retone(t:number,s:Settings){
    for(let row=0;row<lines;row++)for(let col=0;col<stride;col++){
      const x=(left+col*3*spacing)/s.terrain,y=(top+row*3*rowStep)/s.terrain;
      sample[row*stride+col]= (1-s.fineDetail/100)*noise(x+.53,y+.29,t,s.seed)+s.fineDetail/100*noise(x*2.15+4.7,y*2.15+1.8,t*1.22,s.seed+1);
    }
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const a=Math.min(stride-2,Math.floor(col/3)),b=Math.min(lines-2,Math.floor(row/3)),u=col/3-a,v=row/3-b,k=b*stride+a;
      const n=mix(mix(sample[k],sample[k+1],u),mix(sample[k+stride],sample[k+stride+1],u),v);
      tone[row*columns+col]=Math.round(9*(.1+.63*clamp((n-.5)*1.7*s.noiseContrast/100+.5)));
    }
  }
  function draw(ctx:CanvasRenderingContext2D,ratio:number,s:Settings){
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
    const paths=Array.from({length:10},()=>new Path2D());
    const accents=s.pulseTint>0&&deformed?Array.from({length:10},()=>new Path2D()):null;
    for(let i=0;i<count;i++){
      let shade=tone[i];if(deformed)shade=Math.max(0,Math.min(9,shade+Math.round(Math.hypot(dx[i],dy[i])/spacing)));
      if(!shade)continue;
      const row=Math.floor(i/columns);
      const x=left+(i%columns)*spacing+offset(row)+dx[i],y=top+row*rowStep+dy[i],radius=spacing*.42*((mobile?s.mobileSize:s.dotSize)/100)*mix(.55,shade/9,s.variation/100);
      const path=accents&&Math.abs(dx[i])+Math.abs(dy[i])>spacing*.08?accents[shade]:paths[shade];
      if(s.dotShape==='square')path.rect(x-radius,y-radius,radius*2,radius*2);
      else if(s.dotShape==='diamond'){path.moveTo(x,y-radius);path.lineTo(x+radius,y);path.lineTo(x,y+radius);path.lineTo(x-radius,y);path.closePath();}
      else{path.moveTo(x+radius,y);path.arc(x,y,radius,0,Math.PI*2);}
    }
    function paint(batch:Path2D[],colour:string){
      ctx.fillStyle=colour;
      for(let shade=1;shade<10;shade++){ctx.globalAlpha=clamp(s.opacity/100*(.2+.32*shade/9));ctx.fill(batch[shade]);}
    }
    paint(paths,s.ink);
    if(accents)paint(accents,`color-mix(in srgb,${s.pulseInk} ${s.pulseTint}%,${s.ink})`);
    ctx.globalAlpha=1;
  }
  return {ring,sweep,step,reset,retone,draw,get moving(){return deformed;}};
}
