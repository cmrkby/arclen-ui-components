import type {Settings} from './settings';

const unit=(n:number)=>Math.min(1,Math.max(0,n));
const ease=(t:number)=>t*t*(3-2*t);

// Search in expanding rings. A short radius keeps dots on the same stroke whenever
// possible and bounds the work even when two marks have very different coverage.
function neighborhood(n:number,reach:number){
  const steps=[];
  const radius=Math.ceil(n*reach/100);
  for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
    const d=x*x+y*y;
    if(d&&d<=radius*radius)steps.push({x,y,d});
  }
  return steps.sort((a,b)=>a.d-b.d);
}

export function dotFlow(s:Settings){
  const n=s.density,flow=s.morph!=='scan',steps=flow?neighborhood(n,s.reach):[];
  const scatter=s.morph==='scatter'?n*s.disperse/100:0;
  const easing=s.dotEase==='linear'?(v:number)=>v:s.dotEase==='soft'?(v:number)=>1-(1-v)**3:
    s.dotEase==='snap'?(v:number)=>v<.5?8*v**4:1-8*(1-v)**4:ease;
  const bend=flow?s.bend/100:0;
  const spread=(flow?s.spread:s.scanSpread)/100;
  const dots=Array.from({length:n*n},(_,i)=>({
    x:i%n,y:Math.floor(i/n),level:0,light:0,
    fromX:0,fromY:0,fromLevel:0,fromLight:0,
    toX:0,toY:0,toLevel:0,curveX:0,curveY:0,delay:0,
  }));
  const live:typeof dots=[];
  const lit=new Uint8Array(n*n),empty=new Uint8Array(n*n);

  function near(i:number,mask:Uint8Array|Float32Array){
    const x=i%n,y=Math.floor(i/n);
    for(const step of steps){
      const a=x+step.x,b=y+step.y;
      if(a>=0&&b>=0&&a<n&&b<n&&mask[b*n+a])return b*n+a;
    }
    return -1;
  }

  function begin(next:Float32Array,reset=false){
    live.length=0;
    for(let i=0;i<dots.length;i++){
      const d=dots[i];
      if(reset||d.level<.001)d.level=d.light=0;
      lit[i]=Number(d.level>0);
      empty[i]=Number(!lit[i]&&next[i]>0);
    }
    // Each cell has exactly one slot. Hand outgoing dots to nearby vacant
    // destinations, carrying their actual position and luminance even mid-flight.
    if(flow&&!reset)for(let i=0;i<dots.length;i++){
      if(!lit[i]||next[i])continue;
      const j=near(i,empty);
      if(j<0)continue;
      const spare=dots[j];dots[j]=dots[i];dots[i]=spare;
      empty[j]=0;
    }
    for(let i=0;i<dots.length;i++){
      const d=dots[i];
      if(!d.level&&!next[i])continue;
      const x=i%n,y=Math.floor(i/n),u=(x+.5)/n-.5,v=(y+.5)/n-.5;
      const phase=s.sweep==='right'?u+.5:s.sweep==='left' ? .5-u:
        s.sweep==='up' ? .5-v:s.sweep==='down' ? .5+v:
        s.sweep==='diagonal' ? .5+(u+v)*.5:
        s.sweep==='inward'?1-Math.hypot(u,v)*Math.SQRT2:Math.hypot(u,v)*Math.SQRT2;
      const seed=((i*761+i*i*17)%577)/577;
      const fresh=!d.level,retire=!next[i];
      d.fromX=fresh?x:d.x;d.fromY=fresh?y:d.y;
      d.toX=x;d.toY=y;
      d.fromLevel=d.level;d.fromLight=d.light;d.toLevel=next[i];
      // Excess dots fold into the nearest stroke. New dots split off its edge.
      if(flow&&(fresh||retire)){
        const j=reset?-1:near(i,fresh?lit:next);
        const a=j<0?x-u*n*.15:x+(j%n-x)*.61;
        const b=j<0?y-v*n*.15:y+(Math.floor(j/n)-y)*.61;
        if(fresh){d.fromX=a;d.fromY=b;}
        else {d.toX=a;d.toY=b;}
      }
      const dx=d.toX-d.fromX,dy=d.toY-d.fromY;
      const turn=bend*Math.min(1,Math.hypot(dx,dy)*9/n);
      // Leave the overlapping silhouette registered. Bend the moving strokes
      // around the center with a common tangent and a soft traveling highlight.
      d.curveX=-turn*(v*n*.135+dy*.18);
      d.curveY=turn*(u*n*.135+dx*.18);
      if(scatter){
        // A fixed seed makes replay identical. Bound each excursion to the square.
        const angle=seed*Math.PI*2,dist=scatter*(.3+.7*((i*67)%103)/103);
        const mx=(d.fromX+d.toX)/2,my=(d.fromY+d.toY)/2;
        d.curveX=Math.min(n-1-mx,Math.max(-mx,d.curveX+Math.cos(angle)*dist));
        d.curveY=Math.min(n-1-my,Math.max(-my,d.curveY+Math.sin(angle)*dist));
      }
      const interrupted=d.light>.01||(!fresh&&(d.x%1!==0||d.y%1!==0));
      d.delay=flow?spread*(phase*.975+seed*.025)*(interrupted ? .12 : 1):spread*(phase*51+seed*13)/64;
      live.push(d);
    }
  }

  function advance(p:number){
    for(const d of live){
      const t=p>=1?1:unit((p-d.delay)/(1-spread)),f=easing(t);
      const pulse=4*f*(1-f);
      d.x=d.fromX+(d.toX-d.fromX)*f+pulse*d.curveX;
      d.y=d.fromY+(d.toY-d.fromY)*f+pulse*d.curveY;
      d.level=d.fromLevel+(d.toLevel-d.fromLevel)*f;
      const highlight=flow?pulse*pulse*(d.curveX||d.curveY ? .77 : .26):4*t*(1-t);
      d.light=d.fromLight*(1-f)*(1-highlight)+highlight;
    }
    return live;
  }
  return {begin,advance};
}
