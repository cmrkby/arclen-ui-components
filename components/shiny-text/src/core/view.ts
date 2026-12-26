import {bladeLight} from './optics';
import {resolveSettings,type Settings} from './settings';

const escape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");

// Transparent edges preserve the resting tone through the entire pass.
export function reflection(s:Settings,sign:number){
  const core=.06+.29*(1-s.focus/100);
  const echo=s.echo/100;
  const tail=s.echoWidth/100;
  const soft=s.feather/100;
  const rear=s.offset/100;
  const ink='var(--st-ink)';
  const mix=(color:string,amount:number)=>'color-mix(in srgb,'+color+' '+amount.toFixed(2)+'%,'+ink+')';
  const warm=mix('var(--st-accent)',s.tint);
  const cool=mix('#6bb9ff',s.tint);
  const glass=s.finish==='glass';
  const stop=(p:number,alpha:number,color=ink)=>{
    const opacity=(alpha*s.intensity).toFixed(2);
    return 'color-mix(in srgb,'+color+' calc('+opacity+'% * var(--st-gain)),transparent) calc(var(--st-at) + var(--st-reach) * '+(p*sign).toFixed(4)+')';
  };
  const band=(angle:string,stops:string[])=>'linear-gradient(var('+angle+'),'+(sign===1?stops:stops.reverse()).join(',')+')';
  if(s.finish==='soft')return band('--st-angle',[
    stop(-1.48,0),stop(-1,.09*soft),stop(-.64,.34*soft,warm),stop(-.3,.82,warm),stop(0,1),
    stop(.28,.8),stop(.58,.34*soft),stop(.95,.07*soft),stop(1.35,0),
  ]);
  const main=band('--st-angle',[
    stop(-1.48,0),stop(-.94,.085*soft),stop(-.58,.22*soft),stop(-.32,.35*soft),
    stop(-core*.72,.7,warm),stop(-core*.26,.96),stop(0,1),
    stop(core*.6,.99),stop(core,.91,glass?cool:ink),stop(core+.075,.68,glass?cool:ink),
    stop(.52,.36*soft),stop(.82,.16*soft),stop(1.12,.04*soft),stop(1.39,0),
  ]);
  if(!echo)return main;
  // A second, shallower reflection fans out behind the leading edge.
  const returnColor=glass?mix('var(--st-accent)',s.tint*1.1):warm;
  const trail=band('--st-return',[
    stop(-rear-.57*tail,0),stop(-rear-.32*tail,.24*echo,warm),stop(-rear-.1*tail,.62*echo,returnColor),
    stop(-rear,echo,returnColor),stop(-rear+.12*tail,.38*echo,warm),stop(-rear+.3*tail,0),
  ]);
  return main+','+trail;
}

function aperture(s:Settings){
  if(s.variant!=='status'||s.mark==='none')return '';
  const width=Math.pow(11/s.blades,.72).toFixed(4);
  const cut=s.mark==='iris'?'M28 22 C29 11 39 4 50 8 C41 8.7 35 14 35 22 Z':'M30 20 L31 3 Q32 0 33 3 L34 20 Z';
  const blades=Array.from({length:s.blades},(_,i)=>{
    const a=i*360/s.blades;
    const facet=bladeLight(s,a+s.startAngle,0);
    return '<g opacity="'+facet.opacity+'" transform="rotate('+a+' 32 32) translate(32 0) scale('+width+' 1) translate(-32 0)">'+
      '<path d="'+cut+'" fill="'+facet.fill+'"/></g>';
  });
  return '<svg class="st-mark" data-cut="'+s.mark+'" width="32" height="32" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><g transform="rotate('+s.startAngle+' 32 32)">'+blades.join('')+'</g></svg>';
}

export function render(input:unknown={},_id?:string){
  const s=resolveSettings(input);
  const fonts={geist:'ShinyGeist,system-ui,sans-serif',system:'system-ui,sans-serif',serif:'Georgia,serif',inherit:'inherit'};
  const font=s.googleFont?"'"+s.googleFont+"',"+fonts.geist:fonts[s.font];
  const display=s.variant==='display';
  const style={
    ground:s.ground,ink:s.ink,accent:s.accent,base:s.base+'%',relief:s.relief+'%',
    size:(display?s.displaySize:s.size)+'px',weight:s.weight,tracking:(s.tracking-(display?20:0))/1000+'em',
    leading:s.leading/100,mark:s.markSize/100+'em',gap:s.gap/100+'em',family:font,
  };
  const props=Object.entries(style).map(([k,v])=>'--st-'+k+':'+v).join(';');
  return '<span class="aui-shiny-text" data-variant="'+s.variant+'" data-tone="'+s.tone+'"'+
    (s.transparent?' data-transparent':'')+(s.followTheme?' data-auto':'')+' style="'+escape(props)+'">'+
    '<span class="st-line">'+aperture(s)+'<span class="st-label" dir="auto">'+escape(s.text)+'</span></span></span>';
}
