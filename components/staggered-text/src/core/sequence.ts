import {wordPauses,type Settings} from './settings';

export const clamp=(p:number)=>Math.max(0,Math.min(1,p));
export function smooth(p:number){
  const q=clamp(p);
  return q*q*(3-2*q);
}

// Remap the intervals without changing the length of the phrase.
function rhythm(t:number,shape:Settings['rhythm']){
  switch(shape){
    case 'faster':return t*(1.7-.7*t);
    case 'slower':return t*(.3+.7*t);
    case 'ease':return .25*t+.75*smooth(t);
    default:return t;
  }
}

// Pauses belong to words in reading order, even when the sequence is reversed.
// In a simultaneous group only the selected words wait. Later beats inherit
// the longest pause in the group, keeping their relative spacing intact.
function insertPauses(delays:number[],pauses:number[],dialIndex:number){
  const ordered=delays.map((at,i)=>({at,i})).sort((a,b)=>a.at-b.at);
  let offset=0,previous=-1,longest=0;
  for(const {at,i} of ordered){
    if(at-previous>.001){offset+=longest;longest=0;previous=at}
    const word=i>dialIndex&&dialIndex>=0?i-1:i;
    const wait=i===dialIndex?0:pauses[word]??0;
    delays[i]+=offset+wait;
    longest=Math.max(wait,longest);
  }
}

// Measure only resting baselines. A clock normally occupies one word beat,
// two letter intervals or the same beat as its line.
export function sequence(positions:number[],s:Settings,dialIndex=-1,wordIndices:number[]=[]) {
  const tops=positions.slice();
  if(dialIndex>=0)tops.splice(dialIndex,0,positions[dialIndex]??positions.at(-1)??0);
  let line=0;
  const letters=s.unit==='letters';
  const starts=tops.map((top,i)=>{
    if(i && Math.abs(top-tops[i-1])>2)line++;
    if(s.unit==='lines')return line*s.stagger;
    const past=dialIndex>=0&&i>dialIndex;
    // A trailing clock has no following word, so adjust its leading interval.
    const tail=i===dialIndex&&i===positions.length&&i>0;
    const intervals=past||tail ? i-1+s.clockBeat/100*(past&&letters?2:1) : i;
    const word=wordIndices[past?i-1:i]??wordIndices.at(-1)??0;
    return intervals*(letters ? .24 : 1)*s.stagger+line*s.lineDelay+(letters?word*s.wordGap:0);
  });
  const last=starts.at(-1)??0;
  const times=starts.map(start=>{
    switch(s.order){
      case 'reverse':return last-start;
      case 'edges':return Math.min(start,last-start);
      case 'clock':return Math.abs(start-(starts[dialIndex]??last/2));
      case 'center':return Math.abs(start-last/2);
      default:return start;
    }
  });
  const first=times.length?Math.min(...times):0;
  const range=Math.max(0,...times)-first;
  const delays=times.map(t=>range&&s.rhythm!=='even'?rhythm((t-first)/range,s.rhythm)*range:t-first);
  if(s.unit==='words'&&s.pauses!=='0')insertPauses(delays,wordPauses(s.pauses),dialIndex);
  const span=Math.max(0,...delays);
  if(span>4200)for(let i=0;i<delays.length;i++)delays[i]*=4200/span;
  const length=s.duration+Math.min(4200,span);
  let beat=dialIndex>=0?delays.splice(dialIndex,1)[0]:0;
  if(s.clockSync==='start')beat=Math.min(...delays);
  if(s.clockSync==='last')beat=Math.max(0,...delays);
  if(s.clockSync==='custom')beat=length*s.clockStart/100;
  if(!delays.length||dialIndex<0)beat=0;
  const inside=positions.map(top=>s.direction==='top'?top>positions[0]+2:top<positions[positions.length-1]-2);
  return {delays,beat,inside,length};
}

export function pose(p:number,s:Settings) {
  const t=clamp(p);
  const snap=s.curve==='snap',soft=s.curve==='soft';
  const land=snap ? .51 : soft ? .84 : .69;
  const q=clamp(t/land);
  // Give the drop a moment to accelerate. The lift is already moving
  // as it comes into focus. Both reach zero velocity at the baseline.
  const travel=soft?1-smooth(q):(1-q)**3*(1+(snap?3:1.45)*q);
  const peak=land*.88;
  const rebound=t<peak?smooth(t/peak):1-smooth((t-peak)/(1-peak));
  return {
    y:(s.distance*travel-s.overshoot*rebound)/100,
    bend:travel,
    opacity:smooth(t*100/s.fade),
    blur:s.blur*(1-smooth(t/(soft ? .76 : snap ? .45 : .54)))/100
  };
}

export function paintText(nodes:HTMLElement[],timing:ReturnType<typeof sequence>,pos:number,s:Settings,exit=false) {
  const side=s.direction==='left'||s.direction==='right';
  const sign=s.direction==='left'||s.direction==='top'?-1:1;
  const span=timing.length-s.duration;
  // Compress the outgoing stagger so a long sentence clears in one gesture.
  const spread=span&&s.exitOrder!=='together'?Math.min(.42,span/timing.length):0;
  for (let i=0;i<nodes.length;i++) {
    const el=nodes[i],delay=timing.delays[i];
    const exitDelay=s.exitOrder==='opposite'?delay:span-delay;
    const progress=exit
      ?clamp((pos-spread*exitDelay/(span||1))/(1-spread))
      :clamp((pos*timing.length-delay)/s.duration);
    if(progress===1||progress===0) {
      const alpha=progress?'':'0';
      if(el.style.opacity!==alpha) {
        el.style.opacity=alpha;el.style.transform='';el.style.filter='';el.style.maskImage='';
      }
      continue;
    }
    const out=exit?smooth(1-progress):0;
    const {y,bend,opacity,blur}=exit
      ?{y:-s.distance*.32*out/100,bend:-out*.32,opacity:1-out,blur:s.blur*out/100}
      :pose(progress,s);
    const angle=(s.tilt*sign*bend).toFixed(2),fold=(s.turn*sign*bend).toFixed(2);
    const scale=1+(s.startScale/100-1)*bend;
    const offset=(sign*y).toFixed(4)+'em';
    el.style.opacity=opacity>=1?'1':opacity.toFixed(3);
    el.style.filter=blur>.001?'blur('+blur.toFixed(4)+'em)':'';
    // On inner rows, reveal through the line break to keep moving glyphs
    // clear of the previous line's descenders. Never clip resting type.
    const crop=(y+.032)*smooth(y/.15);
    const edge=(crop-.05).toFixed(3)+'em';
    el.style.maskImage=!side&&timing.inside[i]&&crop>.001
      ?'linear-gradient(to '+(sign<0?'bottom':'top')+',transparent '+edge+',#000 '+(crop+.09).toFixed(3)+'em)':'';
    el.style.transform='perspective(6em) translate'+(side?'X':'Y')+'('+offset+') rotate('+angle+'deg) rotate'+(side?'Y':'X')+'('+fold+'deg)'+(scale===1?'':' scale('+scale.toFixed(4)+')');
  }
}

// Seconds on a mechanical dial advance just past a mark, then catch.
export function seconds(ms:number,mode:Settings['seconds']){
  if(mode==='still')return 0;
  if(mode==='sweep')return ms*.006;
  const ticks=Math.floor(ms/1000);
  if(!ticks)return 0;
  const t=ms%1000;
  return 6*(ticks-1)+(t<76?6.75*smooth(t/76):6.75-.75*smooth((t-76)/94));
}

export function hourAngle(s:Settings){
  return (s.hour-12)*30+s.minute/2;
}

export function dialPose(pos:number,beat:number,s:Settings){
  const local=clamp((pos-beat)/(1-beat));
  const finish=s.clockSync==='beat' ? .62*smooth(pos/.93)+.38*smooth(local/.77):smooth(local/.87);
  const catchUp=Math.sin(Math.PI*smooth((local-.66)/.34));
  const sign=s.spinDirection==='reverse'?-1:1;
  const turn=sign*360*s.spins*(finish-1);
  return {
    minute:s.minute*6+turn/5,
    second:s.second*6+turn+sign*Math.min(1,s.spins*4)*1.6*catchUp,
    lift:smooth(local/.54)+.18*Math.sin(Math.PI*smooth((local-.36)/.64))
  };
}

export function windBack(start:ReturnType<typeof dialPose>,end:ReturnType<typeof dialPose>,p:number){
  const arc=(a:number,b:number)=>a+((b-a)-360*Math.round((b-a)/360))*p;
  return {
    minute:arc(start.minute,end.minute),second:arc(start.second,end.second),
    lift:start.lift+(end.lift-start.lift)*p
  };
}
