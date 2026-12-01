import {clamp,type Settings} from './settings';

export function measure(width:number,height:number,s:Settings){
  const phone=width<640, tablet=width<1024;
  const gap=s.gap*(phone?.5:tablet?10/12:1);
  const strip=phone?clamp(width*.085,26,72)*s.stripWidth/72:tablet?s.stripWidth*5/6:s.stripWidth;
  const edge=phone?16:tablet?24:32;
  const reserve=phone?1.1*strip+2*gap:2.2*strip+3*gap;
  const open=clamp(width-2*edge-reserve,Math.min(150,width),s.cardWidth);
  const rulerGap=s.showRuler?Math.min(s.rulerGap*(phone?16/28:tablet?22/28:1),height*.18):0;
  const available=height-(s.showRuler?46:0)-(phone?96:tablet?130:150);
  const tall=Math.min(s.cardHeight,phone?1.4*open:s.cardHeight);
  const cardHeight=Math.max(1,Math.min(height-(s.showRuler?46:0)-rulerGap,Math.max(200,Math.min(tall,available))));
  return {open,strip,gap,cardHeight,rulerGap,step:s.rulerSpacing*(phone?.72:tablet?.86:1),scale:clamp(open/380,phone?.74:.82,1),padding:Math.min(open*.15,s.copyInset*(open<260?.7:1))};
}
export function cardGeometry(count:number,focus:number,m:ReturnType<typeof measure>,s:Settings){
  let edge=0;
  const pulse=s.transitionSqueeze/100*Math.sin(Math.PI*(focus-Math.floor(focus)));
  const cards=Array.from({length:count},(_,i)=>{
    const d=Math.min(1,Math.abs(i-focus)),n=1-d;
    const width=m.strip+(m.open-m.strip)*n*n*(3-2*n);
    const center=edge+width/2;
    edge+=width+m.gap;
    return {center,insetX:(m.open-width)/2,insetY:pulse*m.cardHeight*.08*(.6+.4*n),
      radius:s.radius+pulse*Math.min(m.open,200)*.22,show:Math.max(0,1-1.8*d),
      pan:clamp(i-focus,-1,1)*m.open*s.parallax/100,zoom:1+.05*d+.09*pulse,
      veil:s.veil*d/100,shade:n};
  });
  const low=Math.floor(focus),high=Math.min(count-1,low+1);
  const middle=cards[low].center+(cards[high].center-cards[low].center)*(focus-low);
  return cards.map(c=>({...c,left:c.center-middle-m.open/2}));
}
