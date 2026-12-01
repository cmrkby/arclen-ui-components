import {arclenSymbol,hubSymbol,symbols} from './artwork';
import type {Settings} from './settings';

type Route = [number,number,number,number,number,number,number,number];
const branches:Route[] = [
  [220,180,300,180,400,180,430,250], [320,250,320,250,370,250,450,250],
  [240,330,300,330,400,330,430,250], [450,360,450,360,450,300,500,300],
  [550,360,550,360,550,300,500,300], [680,250,680,250,630,250,550,250],
  [780,180,700,180,600,180,570,250], [760,330,700,330,600,330,570,250],
];
const columns:Route[] = Array.from({length:8},(_,index)=>{
  const y=100*(index%4+1);
  return index<4?[250,y,350,y,420,y,450,250]:[750,y,650,y,580,y,550,250];
});
const durations={branch:[4,2.5,4.5,3,3.5,2.8,4.2,4.8],columns:[3.5,3.2,3.8,3.6,3.4,3.7,3.3,3.9]};
function routePath([x,y,kx,ky,cx,cy,ex,ey]:Route,outward=false){
  if(outward)return 'M500 250C'+ex+' '+ey+' '+cx+' '+cy+' '+kx+' '+ky+'L'+x+' '+y;
  return 'M'+x+' '+y+'L'+kx+' '+ky+'C'+cx+' '+cy+' '+ex+' '+ey+' 500 250';
}
const artKeys=['node1','node2','node3','node4','node5','node6','node7','node8'] as const;
function symbol(content:string,upload:string,size:number){
  const start=-size/2;
  return upload
    ? '<image href="'+upload.replace(/&/g,'&amp;')+'" x="'+start+'" y="'+start+'" width="'+size+'" height="'+size+'" preserveAspectRatio="xMidYMid meet"/>'
    : '<svg x="'+start+'" y="'+start+'" width="'+size+'" height="'+size+'" viewBox="0 0 32 32" fill="currentColor">'+content+'</svg>';
}
export function diagram(s:Settings,layout:Settings['layout'],previous?:Settings['layout']){
  const routes=layout==='branch'?branches:columns;
  const before=previous==='branch'?branches:columns;
  const transition=previous!==undefined && previous!==layout;
  const scale=(layout==='branch'?1:.85)/1.076;
  const node=s.nodeSize*scale,hub=s.hubSize*scale;
  const hubArtworkSize=hub*(s.hubMark==='arclen' && !s.hubImage ? .44 : .60)*s.hubLogoScale/100;
  const rings=s.showRings?[0,1].map(i=>'<circle class="pp-ring" cx="500" cy="250" r="30" style="--pp-alpha:'+(i?.3:.4)+';animation-duration:'+s.ringPeriod+'ms;animation-delay:'+(i*s.ringPeriod/2)+'ms"/>').join(''):'';
  function paths(pulses:boolean,outward=false){
    return routes.map((route,i)=>{
      const d=routePath(route,outward);
      const travel=pulses?' class="pp-pulse" stroke-dasharray="'+s.dashLength+' 800" style="animation-duration:'+(durations[layout][i]*100/s.speed)+'s;animation-delay:'+(i*s.stagger)+'ms"':'';
      const morph=transition?'<animate attributeName="d" from="'+routePath(before[i],outward)+'" to="'+d+'" dur=".4s" calcMode="spline" keyTimes="0;1" keySplines=".2 .85 .25 1"/>':'';
      return '<path d="'+d+'"'+travel+'>'+morph+'</path>';
    }).join('');
  }
  const nodes=routes.map(([x,y],i)=>{
    const move=transition?'<animateTransform attributeName="transform" type="translate" from="'+before[i][0]+' '+before[i][1]+'" to="'+x+' '+y+'" dur=".4s" calcMode="spline" keyTimes="0;1" keySplines=".2 .85 .25 1"/>':'';
    return '<g transform="translate('+x+' '+y+')">'+move+'<circle class="pp-badge" r="'+node/2+'"/>'+symbol(symbols[i],s[artKeys[i]],node*.6*s.outerLogoScale/100)+'</g>';
  }).join('');
  return '<svg class="pp-board" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 500" role="img" aria-label="Eight terminals connected to a central hub in a '+(layout==='branch'?'branching layout':'two-column layout')+'">'+rings+
    '<g fill="none" stroke-width="'+s.lineWidth+'" stroke-linecap="round" stroke-linejoin="round"><g stroke="var(--pp-track)">'+paths(false)+'</g><g stroke="var(--pp-signal)">'+(s.signalDirection==='outward'?'':paths(true))+(s.signalDirection==='inward'?'':paths(true,true))+'</g></g>'+nodes+
    '<g transform="translate(500 250)"><circle class="pp-badge pp-hub" r="'+hub/2+'"/><circle fill="var(--pp-ink)" r="'+Math.max(4,hub/2-5.6)+'"/><g color="var(--pp-badge)">'+symbol(s.hubMark==='arclen'?arclenSymbol:hubSymbol,s.hubImage,hubArtworkSize)+'</g></g></svg>';
}
