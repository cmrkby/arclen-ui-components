import type {Settings} from './settings';

export type View='notice'|'options'|'saved';
const glide='cubic-bezier(.28,.82,.24,1)';
const easeOut='cubic-bezier(.2,.86,.25,1)';
const fold='cubic-bezier(.32,.06,.18,1)';
const px=(value:number)=>value+'px';
const shift=(dy:number)=>'translateY('+px(dy)+')';

// The shell changes the actual footprint in its host. Keep the type at its
// natural size and move the single cookie relative to the moving top corner.
function measure(card:HTMLElement,mark:HTMLElement|null) {
  const box=card.getBoundingClientRect();
  const style=getComputedStyle(card);
  const width=parseFloat(style.width);
  const scale=width?box.width/width:1;
  const icon=mark?.getBoundingClientRect();
  return {
    width:style.width,height:style.height,borderRadius:style.borderTopLeftRadius,
    icon:icon&&scale?{x:(icon.x-box.x)/scale,y:(icon.y-box.y)/scale,w:icon.width/scale}:null,
  };
}

export function createMotion(card:HTMLElement,s:Settings) {
  const curve={
    original:null,smooth:'cubic-bezier(.42,0,.22,1)',crisp:'cubic-bezier(.16,1,.3,1)',linear:'linear',
  }[s.easing];
  const active=new Set<Animation>();
  const get=(selector:string)=>card.querySelector<HTMLElement>(selector)!;
  const mark=card.querySelector<HTMLElement>('.cp-symbol');
  const full=get('.cp-full'),edit=get('[data-action=edit]');
  const body=get('.cp-body'),actions=get('.cp-actions');
  const pair=get('.cp-pair'),save=get('[data-action=save]');
  const caption=get('.cp-caption');
  let length=s.duration;
  let resizing:Animation|undefined;
  function stop() {
    for(const item of active)item.cancel();
    active.clear();
  }
  function play(node:Element,frames:Keyframe[],duration=1,delay=0,easing=easeOut){
    const item=node.animate(frames,{duration:length*duration,delay:length*delay,fill:'backwards',easing});
    active.add(item);
    item.onfinish=item.oncancel=()=>active.delete(item);
    return item;
  }
  function arrive(node:HTMLElement,delay:number,dy=s.travel,duration=.58){
    play(node,[{opacity:0,transform:shift(dy)},{opacity:1,transform:'none'}],duration,delay);
  }
  function swap(old:HTMLElement,next:HTMLElement,direction:number){
    const travel=direction*s.travel;
    play(old,[{visibility:'visible',opacity:1,transform:'none'},
      {visibility:'visible',opacity:0,transform:shift(-travel*.7)}],.32,0,'ease-out');
    arrive(next,.22,travel,.6);
  }
  function revealRows(start:number) {
    body.querySelectorAll<HTMLElement>('.cp-list > *').forEach((row,i)=>{
      const delay=start+i*.085*s.stagger/100;
      arrive(row,delay,s.travel,Math.min(.55,1-delay));
    });
  }
  function seam(opening:boolean) {
    if(s.buttonLayout==='stack'){
      // With stacked actions the lower face slides into the upper one.
      const lower=pair.children[1],offset=(lower as HTMLElement).offsetTop;
      const apart={transform:'none'},joined={transform:shift(-offset)};
      play(lower,opening?[apart,joined]:[joined,apart],.65,0,curve??glide);
      return;
    }
    const join=parseFloat(getComputedStyle(pair).columnGap)/-2;
    for(const [i,button] of Array.from(pair.children).entries()){
      const side=i?'Left':'Right';
      const edge='margin'+side;
      const top='borderTop'+side+'Radius',bottom='borderBottom'+side+'Radius';
      const apart={[edge]:'0px',[top]:px(s.buttonRadius),[bottom]:px(s.buttonRadius)};
      const joined={[edge]:px(join),[top]:'0px',[bottom]:'0px'};
      if(opening)play(button,[apart,joined,joined],.6,0,'ease-in-out');
      else play(button,[joined,apart],.52,.08);
    }
  }
  function exchange(opening:boolean,priorHeight:string,priorButtons:string) {
    // Move the two button faces together at the same speed as the new label.
    const old=opening?pair:save,next=opening?save:pair;
    const dir=opening?1:-1;
    const before=opening?get('.cp-notice'):get('.cp-options');
    const after=opening?get('.cp-options'):get('.cp-notice');
    const height=getComputedStyle(body).height,buttons=getComputedStyle(actions).height;
    play(body,[{height:priorHeight},{height}],1,0,curve??glide);
    if(priorButtons!==buttons)play(actions,[{height:priorButtons},{height:buttons}],1,0,curve??glide);
    if(opening){
      play(before,[{visibility:'visible',opacity:1},{visibility:'visible',opacity:0,transform:shift(-s.travel)}],.27,0,'ease-out');
      revealRows(.15);
    }else swap(before,after,dir);
    seam(opening);
    swap(caption.children[opening?0:1] as HTMLElement,caption.children[opening?1:0] as HTMLElement,dir);
    // Overlap the button surfaces so the middle seam joins without a dark flash.
    play(old,[{opacity:1,visibility:'visible'},{opacity:0,visibility:'visible'}],.28,.24,'ease-in');
    play(next,[{opacity:0},{opacity:1}],.28,.12);
    old.querySelectorAll('span').forEach(label=>play(label,[{opacity:1},{opacity:0,transform:shift(-dir*s.travel),offset:.43},{opacity:0}],.55,0,'ease-out'));
    next.querySelectorAll('span').forEach(label=>arrive(label,.23,dir*s.travel,.5));
  }
  function reshape(from:ReturnType<typeof measure>,next:View,outgoing:number,incoming:number,oldWidth:string) {
    const saving=next==='saved';
    const to=measure(card,mark);
    // A short lead on the height lets the frame fold before it draws inward.
    resizing=play(card,[
      {width:from.width,borderRadius:from.borderRadius},
      {width:to.width,borderRadius:to.borderRadius},
    ],saving ? .95 : 1,saving ? .05 : 0,curve??fold);
    play(card,[{height:from.height},{height:to.height}],saving ? .9 : 1,0,curve??fold);
    if(mark&&from.icon&&to.icon&&to.icon.w){
      const size=to.icon.w;
      const pose=(p:NonNullable<typeof from.icon>)=>({
        top:'0px',left:'0px',transform:'translate('+px(p.x)+','+px(p.y)+') scale('+p.w/size+')',
      });
      play(mark,[pose(from.icon),pose(to.icon)],1,0,curve??fold);
    }
    const old=saving?full:edit,target=saving?edit:full;
    // Inert layers can finish drawing, but cannot receive another activation.
    const leaving={visibility:'visible',width:oldWidth};
    if(outgoing>0)play(old,[
      {...leaving,opacity:outgoing},
      {...leaving,opacity:0,transform:shift(saving?-s.travel:s.travel)},
    ],saving ? .3 : .35,0,'ease-out');
    // Lock the line breaks. Reveal the summary with its parent so Chromium
    // never has to recomposite a separately faded text layer on repeat saves.
    const entry=saving&&!incoming?'translateX('+px(s.travel*1.5)+')':'none';
    play(target,[
      {width:to.width,opacity:incoming,transform:entry},
      {width:to.width,opacity:incoming,transform:entry,offset:incoming?0:.22,easing:easeOut},
      {width:to.width,opacity:1,transform:'none',offset:saving ? .8 : .72},
      {width:to.width,opacity:1,transform:'none'},
    ],1,0,'linear');
    if(incoming>0)return;
    if(saving){
      arrive(get('.cp-edit'),.38,s.travel*.65,.46);
    }else{
      arrive(get('h2'),.22);
      if(next==='options')revealRows(.26);
      else arrive(get('.cp-notice'),.27);
      arrive(actions,.4);
      arrive(get('[data-action=manage]'),.42,s.travel*.6);
    }
  }
  function change(previous:View,next:View,paint:()=>void,instant:boolean){
    if(instant||!s.duration||!card.animate||previous===next){stop();paint();return;}
    // Sample the in-flight dimensions first, including an interrupted reversal.
    const reversing=resizing&&active.has(resizing);
    if(previous==='saved'||next==='saved'||reversing){
      const from=measure(card,mark);
      const old=next==='saved'?full:edit,target=next==='saved'?edit:full;
      const opacity=(node:HTMLElement)=>{
        const css=getComputedStyle(node);
        return css.visibility==='visible'?Number(css.opacity):0;
      };
      const outgoing=opacity(old),incoming=opacity(target);
      const oldWidth=getComputedStyle(old).width;
      length=s.duration*(next==='saved'?s.saveTime:s.reopenTime)/100*(reversing ? .72 : 1);
      stop();
      card.style.setProperty('--cp-time',length+'ms');
      paint();
      reshape(from,next,outgoing,incoming,oldWidth);
    }else{
      const height=getComputedStyle(body).height,buttons=getComputedStyle(actions).height;
      stop();
      length=s.duration*(next==='notice'?s.cancelTime:s.openTime)/100;
      // The original tilt settles just after the shell. Keep the same ratio.
      card.style.setProperty('--cp-time',length/(next==='notice'?.73:.89)+'ms');
      paint();
      exchange(next==='options',height,buttons);
    }
  }
  function replay(){
    if(!card.animate||!s.duration)return;
    length=s.duration;
    arrive(card,0,s.travel,.7);
  }
  return {change,stop,replay};
}
