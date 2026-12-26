import {resolveSettings,rows,type Settings} from './settings';
import {hourAngle} from './sequence';

const escape=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

const segmenter = Intl.Segmenter && new Intl.Segmenter(undefined,{granularity:'grapheme'});
export function letters(word:string) {
  // Joined Arabic and Indic forms must share one shaping run.
  if(!segmenter || /[\u0600-\u0dff\u1780-\u17ff]/u.test(word)) return [word];
  return Array.from(segmenter.segment(word),v=>v.segment);
}

function classic(ticks:boolean) {
  const count=ticks?60:12;
  const indices=Array.from({length:count},(_,i)=>{
    const hour=!ticks||i%5===0;
    const cardinal=i%(count/4)===0;
    const depth=cardinal?8.5:hour?6.5:3.1;
    return '<path transform="rotate('+i*360/count+')" stroke-width="'+(cardinal?3.4:hour?2.55:1.15)+'" opacity="'+(hour?1:.63)+'" d="M0 -43.4v'+depth+'"/>';
  }).join('');
  return '<g stroke="currentColor">'+indices+'</g>'+
    '<g class="stg-hands" fill="currentColor">'+
      '<g class="stg-hour"><path d="M-3.55 3.6L-3 -23Q-3 -24 -2 -24H2Q3 -24 3 -23L3.55 3.6Z"/>'+
        '<path fill="#888" opacity=".33" d="M-3 -23H0V0H-3.4Z"/></g>'+
      '<g class="stg-minute"><path d="M-2.55 4L-2 -33Q-2 -34 -1 -34H1Q2 -34 2 -33L2.55 4Z"/>'+
        '<path fill="#888" opacity=".35" d="M-2 -33H0V0H-2.5Z"/></g>'+
      '<circle r="5.1"/>'+
      '<g class="stg-second"><path d="M-.65 -41H.65L1 11H-1Z"/><circle cy="10" r="2.35"/><circle r="3.2"/></g>'+
      '<circle r="1.65"/><circle cx="-.45" cy="-.55" r=".72" fill="#fff" opacity=".68"/>'+
    '</g>';
}

export function clockArtwork(ticks:boolean){
  return '<span class="stg-face"><svg focusable="false" viewBox="-50 -50 100 100" fill="none">'+
    classic(ticks)+'</svg><span class="stg-glass"></span></span>';
}

// The same angles and finish apply to server markup, static exports and the picker.
export function clockVariables(s:Settings){
  return {
    '--stg-glass':s.glass/100,
    '--stg-hour':hourAngle(s)+'deg',
    '--stg-minute':s.minute*6+'deg',
    '--stg-second':s.second*6+'deg',
    '--stg-visibility':s.secondHand?'visible':'hidden',
    ...(s.customHand?{'--stg-custom-hand':s.handColor}:{})
  };
}

function dial(s:Settings){
  return '<span class="stg-dial" data-face="'+s.face+'">'+
    '<span class="stg-case" aria-hidden="true">'+clockArtwork(s.ticks)+'</span></span>';
}

export function render(input:unknown={},_id?:string){
  const s=resolveSettings(input);
  const lines=rows(s), words=lines.flat();
  const count=words.length;
  const mark=s.placement==='first'?1:s.placement==='custom'?Math.min(s.before,count):count;
  const families={geist:'StaggerGeist,system-ui,sans-serif',serif:'Georgia,serif',system:'system-ui,sans-serif',inherit:'inherit'};
  const font=s.googleFont?"'"+s.googleFont+"',"+families.geist:families[s.font];
  const vars={
    ground:s.ground,ink:s.ink,accent:s.accent,family:font,size:s.size+'px',weight:s.weight,
    tracking:s.tracking/1000+'em',leading:s.leading/100,align:s.align,measure:s.measure+'em',
    dial:s.dial/100+'em',gap:s.dialGap/100+'em',offset:s.dialY/100+'em',
    zoom:1+s.hoverZoom/100,space:s.wordSpace/1000+'em',pivot:s.pivot+'%'
  };
  const style=[
    ...Object.entries(vars).map(([k,v])=>'--stg-'+k+':'+v),
    ...Object.entries(clockVariables(s)).map(([k,v])=>k+':'+v)
  ].join(';');
  let index=0;
  const body=lines.map(line=>line.map(word=>{
    index++;
    const content=s.unit==='letters'?letters(word).map(c=>'<span class="stg-glyph">'+escape(c)+'</span>').join(''):escape(word);
    const text='<span class="stg-word" aria-hidden="true"'+(s.highlight&&index===count?' data-accent':'')+'>'+content+'</span>';
    if(!s.clock||index!==mark)return text;
    const tail=s.placement==='end';
    return '<span class="stg-pair"'+(tail?' data-end':'')+'>'+(tail?text+dial(s):dial(s)+text)+'</span>';
  }).join(' ')).join('<br>');
  return '<span class="aui-staggered" data-unit="'+s.unit+'" data-layout="'+s.layout+'"'+
    (s.transparent?' data-transparent':'')+(s.followTheme?' data-auto':'')+' style="'+escape(style)+'">'+
    '<span class="stg-copy">'+escape(words.join(' '))+'</span>'+
    '<span class="stg-type" dir="auto">'+body+'</span></span>';
}
