import manifest from '../../component.json';
import {shoulderMap} from './optics';

export interface Settings{
  composition:string; layout:string; clearLabel:string; clearHref:string; frostLabel:string; frostHref:string; newTab:boolean;
  icon:string; stageStyle:string; ground:string; groundEnd:string; dot:string; ink:string; glass:string; glint:string;
  gap:number; width:number; height:number; radius:number; size:number; weight:number; iconSize:number; dotSpacing:number;
  grainSize:number; grainStrength:number; dotOpacity:number; clearBlur:number; frostBlur:number; frostTint:number; refraction:number; shoulder:number;
  lightFollow:number; tilt:number; press:number; clearIcon:string; frostIcon:string; clearTarget:string; frostTarget:string;
  iconPosition:string; iconGap:number; tracking:number; mobileLayout:string; mobileWidth:number; mobileGap:number;
  clearCustomSize:boolean; frostCustomSize:boolean; clearWidth:number; clearHeight:number; clearRadius:number;
  frostWidth:number; frostHeight:number; frostRadius:number; clearCustomFinish:boolean; frostCustomFinish:boolean;
  clearInk:string; clearGlass:string; clearGlint:string; frostInk:string; frostGlass:string; frostGlint:string;
  rimWidth:number; reflectionStrength:number; clearTint:number; hoverClarity:number; hoverLift:number; springSpeed:number;
}
export const defaults=Object.fromEntries(manifest.settings.map(s=>[s.key,s.default])) as unknown as Settings;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function destination(input:string){
  const value=input.trim();
  if(!value || /[\u0000-\u001f\u007f\\]/.test(value) || value.startsWith('//'))return '#';
  try{
    const url=new URL(value,'https://example.invalid/');
    return ['http:','https:','mailto:','tel:'].includes(url.protocol)?value:'#';
  }catch{return '#';}
}
export function resolveSettings(input:unknown={}):Settings{
  const data=input&&typeof input==='object'?input as Record<string,unknown>:{};
  return Object.fromEntries(manifest.settings.map(s=>{
    const v=data[s.key];let value=s.default;
    if(s.kind==='number'&&((typeof v==='number')||(typeof v==='string'&&v.trim()))&&Number.isFinite(Number(v)))value=clamp(Number(v),s.min!,s.max!);
    if(s.kind==='boolean'&&typeof v==='boolean')value=v;
    if(typeof v==='string'){
      if(s.kind==='text')value=s.key.endsWith('Href')?destination(v):v.trim().slice(0,240);
      if(s.kind==='color'&&/^#[\da-f]{6}$/i.test(v))value=v;
      if(s.kind==='select'&&s.options?.some(o=>o.value===v))value=v;
    }
    return [s.key,value];
  })) as unknown as Settings;
}
function linkSize(s:Settings,clear:boolean){
  if(clear&&s.clearCustomSize)return {width:s.clearWidth,height:s.clearHeight,radius:s.clearRadius};
  if(!clear&&s.frostCustomSize)return {width:s.frostWidth,height:s.frostHeight,radius:s.frostRadius};
  return {width:s.width,height:s.height,radius:s.radius};
}
function linkStyle(s:Settings,clear:boolean){
  const size=linkSize(s,clear);
  const properties:Record<string,string>={width:size.width+'px',height:size.height+'px',radius:size.radius+'px',
    'phone-width':(s.mobileWidth===0?size.width:Math.max(44,s.mobileWidth))+'px'};
  if(clear&&s.clearCustomFinish)Object.assign(properties,{ink:s.clearInk,glass:s.clearGlass,glint:s.clearGlint});
  if(!clear&&s.frostCustomFinish)Object.assign(properties,{ink:s.frostInk,glass:s.frostGlass,glint:s.frostGlint});
  return Object.entries(properties).map(([key,value])=>'--ml-'+key+':'+value).join(';');
}
function button(s:Settings,clear:boolean){
  const label=(clear?s.clearLabel:s.frostLabel)||(clear?'Clear link':'Frosted link');
  const override=clear?s.clearIcon:s.frostIcon;
  const shape=override==='inherit'?s.icon:override;
  const target=clear?s.clearTarget:s.frostTarget;
  const newTab=target==='inherit'?s.newTab:target==='new';
  const path=shape==='external'?'M6 18 18 6 M7 6h11v11':shape==='arrow'?'M3 12h16m-6-6 6 6-6 6':'m9 4.5 7.5 7.5-7.5 7.5';
  const icon=shape==='none'?'':'<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="'+path+'"/></svg>';
  return '<a class="ml-link" data-material="'+(clear?'clear':'frosted')+'" style="'+linkStyle(s,clear)+'" href="'+escape(clear?s.clearHref:s.frostHref)+'"'+(newTab?' target="_blank" rel="noopener noreferrer"':'')+'><span class="ml-face"><span class="ml-pane" aria-hidden="true"><span class="ml-normal"></span><span class="ml-reflection"></span><span class="ml-caustic"></span><span class="ml-shine"></span></span><span class="ml-edge" aria-hidden="true"></span><span class="ml-label">'+escape(label)+'</span>'+icon+'</span></a>';
}
function backdrop(s:Settings){
  if(s.stageStyle==='transparent')return 'none';
  const grid=s.stageStyle==='dots'?'<pattern id="dots" width="'+s.dotSpacing+'" height="'+s.dotSpacing+'" patternUnits="userSpaceOnUse"><circle cx="'+s.dotSpacing/2+'" cy="'+s.dotSpacing/2+'" r="1.45" fill="'+s.dot+'" opacity="'+s.dotOpacity/100+'"/></pattern>':'';
  const grain=s.stageStyle==='grain'&&s.grainStrength>0;
  const tileSize=96*s.grainSize;
  const paper=grain?`<filter id="noise" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="2" seed="23" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter><pattern id="paper" patternUnits="userSpaceOnUse" width="${tileSize}" height="${tileSize}" viewBox="0 0 96 96"><rect width="96" height="96" filter="url(#noise)"/></pattern>`:'';
  const texture=grain?`<rect width="100%" height="100%" fill="url(#paper)" opacity="${s.grainStrength/100}" style="mix-blend-mode:soft-light"/>`:'';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><defs><radialGradient id="tone" cx="42%" cy="30%" r="85%"><stop stop-color="'+s.ground+'"/><stop offset="1" stop-color="'+s.groundEnd+'"/></radialGradient>'+grid+paper+'</defs><rect width="100%" height="100%" fill="url(#tone)"/>'+(grid?'<rect width="100%" height="100%" fill="url(#dots)"/>':'')+texture+'</svg>';
  return 'url(data:image/svg+xml,'+encodeURIComponent(svg).replaceAll('(','%28').replaceAll(')','%29')+')';
}
export function render(input:unknown={}){
  const s=resolveSettings(input);
  const direction=s.mobileLayout==='inherit'?s.layout:s.mobileLayout;
  const gap=s.mobileGap<0?s.gap:s.mobileGap;
  const heights:number[]=[];
  if(s.composition!=='frosted')heights.push(linkSize(s,true).height);
  if(s.composition!=='clear')heights.push(linkSize(s,false).height);
  const minimum=(axis:string,space:number)=>96+(axis==='column'&&heights.length===2?heights[0]+space+heights[1]:Math.max(...heights));
  const values={
    'phone-gap':gap+'px','phone-min':minimum(direction,gap)+'px',
    'icon-gap':s.iconGap+'px',tracking:s.tracking/1000+'em',rim:s.rimWidth+'px',
    reflection:s.reflectionStrength/100,'clear-tint':s.clearTint+'%',backdrop:backdrop(s),'stage-min':minimum(s.layout,s.gap)+'px',ground:s.ground,end:s.groundEnd,dot:s.dot,ink:s.ink,glass:s.glass,glint:s.glint,gap:s.gap+'px',width:s.width+'px',height:s.height+'px',radius:s.radius+'px',size:s.size+'px',weight:s.weight,icon:s.iconSize+'px',grid:s.dotSpacing+'px','dot-alpha':s.dotOpacity+'%','clear-blur':s.clearBlur+'px','frost-blur':s.frostBlur+'px','frost-tint':s.frostTint+'%'};
  return '<div class="ml-frame"><div class="ml-stage" data-phone="'+direction+'" data-phone-gap="'+(s.mobileGap<0?'inherit':'custom')+'" data-icon-position="'+s.iconPosition+'" data-stage="'+s.stageStyle+'" data-layout="'+s.layout+'" style="'+Object.entries(values).map(([k,v])=>'--ml-'+k+':'+v).join(';')+'">'+(s.composition!=='frosted'?button(s,true):'')+(s.composition!=='clear'?button(s,false):'')+'</div></div>';
}
type Spring={value:number;speed:number;goal:number};
const spring=():Spring=>({value:0,speed:0,goal:0});
function advance(s:Spring,k:number,d:number,m:number,t:number){
  s.speed+=((s.goal-s.value)*k-d*s.speed)/m*t;
  s.value+=s.speed*t;
  if(Math.abs(s.value-s.goal)<.0005&&Math.abs(s.speed)<.005){s.value=s.goal;s.speed=0;}
}
let sequence=0;
export function mount(host:HTMLElement,input:unknown={}){
  let settings=resolveSettings(input),cleanup=()=>{},paused=false,visible=true,dead=false;
  let wake=()=>{},rest=()=>{};
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function bind(){
    const material=(document.activeElement as HTMLElement|null)?.closest('.ml-link');
    const focus=material&&host.contains(material)?material.getAttribute('data-material'):null;
    cleanup();
    host.innerHTML=render(settings);
    const stage=host.querySelector<HTMLElement>('.ml-stage')!;
    const links=Array.from(stage.querySelectorAll<HTMLAnchorElement>('.ml-link'));
    const controls=links.map(link=>({link,face:link.querySelector<HTMLElement>('.ml-face')!,x:spring(),y:spring(),over:spring(),press:spring(),inside:false,focused:false}));
    const events=new AbortController();
    const on=(node:EventTarget,name:string,fn:EventListener)=>node.addEventListener(name,fn,{signal:events.signal});
    let frame=0,previous=0;
    const inactive=()=>paused||!visible||document.hidden||dead;
    function draw(){
      for(const {link,face,x,y,over,press} of controls){
        const hover=over.value,down=press.value,px=x.value*hover,py=y.value*hover;
        face.style.transform='translateY('+(-settings.hoverLift*hover+down*settings.press)+'px) rotateX('+(-py*.6*settings.tilt+down*2.4)+'deg) rotateY('+(px*settings.tilt)+'deg) scale('+(1-down*.009)+','+(1-down*.026)+')';
        face.style.setProperty('--ml-hot-x',(50+x.value*44)+'%');
        face.style.setProperty('--ml-hot-y',(50+y.value*38)+'%');
        const lift=hover*(1-down);
        face.style.setProperty('--ml-follow',String(hover*settings.lightFollow/100*(1-down*.18)));
        face.style.setProperty('--ml-sheet-x',(-30+36*hover+9*px)+'%');
        face.style.setProperty('--ml-sheet-y',(5*py)+'px');
        face.style.setProperty('--ml-sheen',String(.16+.18*hover+.08*Math.sin(Math.PI*hover)));
        face.style.setProperty('--ml-caustic-x',(75*hover+55*px)+'%');
        face.style.setProperty('--ml-caustic-alpha',String(.1+.62*hover));
        face.style.setProperty('--ml-bearing',(180+12*px-24*hover)+'deg');
        face.style.setProperty('--ml-shadow','0 1px 1px #00000028,0 '+(4+lift*1.5-down*2)+'px '+(5+lift*1.5-down*2)+'px -3px #00000038,0 '+(12+lift*2-down*8)+'px '+(20+lift*3-down*11)+'px -10px #00000035');
        const relief=hover*(1-down*.4);
        face.style.setProperty('--ml-shoulder-top',(9-relief*2.5)+'px');
        face.style.setProperty('--ml-shoulder-blur',(12-relief*2)+'px');
        face.style.setProperty('--ml-shoulder-bottom',(-9+relief*2)+'px');
        if(link.dataset.material==='clear'){
          face.style.setProperty('--ml-blur',(settings.clearBlur*(1-settings.hoverClarity/100*hover))+'px');
          face.style.setProperty('--ml-alpha',(settings.clearTint*(1-5/9*hover))+'%');
        }
      }
    }
    function tick(now:number){
      frame=0;
      if(inactive()||motion?.matches)return;
      const seconds=Math.min(.048,Math.max(.001,(now-(previous||now-16))/1000))*settings.springSpeed/100;previous=now;
      const steps=Math.ceil(seconds/.006),dt=seconds/steps;
      for(let i=0;i<steps;i++)for(const c of controls){
        advance(c.x,250,29,.45,dt);advance(c.y,250,29,.45,dt);
        advance(c.over,125,25,.65,dt);advance(c.press,420,32,.6,dt);
      }
      draw();
      if(controls.some(c=>[c.x,c.y,c.over,c.press].some(s=>s.value!==s.goal||s.speed!==0)))frame=requestAnimationFrame(tick);
    }
    wake=()=>{if(!frame&&!inactive()&&!motion?.matches){previous=0;frame=requestAnimationFrame(tick);}};
    rest=()=>{cancelAnimationFrame(frame);frame=0;for(const c of controls){c.inside=false;c.focused=false;for(const a of [c.x,c.y,c.over,c.press])Object.assign(a,spring());}draw();};
    for(const c of controls){
      const point=(e:Event)=>{const p=e as PointerEvent,b=c.link.getBoundingClientRect();c.x.goal=clamp(2*(p.clientX-b.left)/Math.max(1,b.width)-1,-1,1);c.y.goal=clamp(2*(p.clientY-b.top)/Math.max(1,b.height)-1,-1,1);};
      on(c.link,'pointerenter',e=>{point(e);c.inside=true;c.over.goal=1;wake();});
      on(c.link,'pointermove',e=>{point(e);wake();});
      on(c.link,'pointerleave',()=>{c.inside=false;c.over.goal=Number(c.focused);c.press.goal=c.x.goal=c.y.goal=0;wake();});
      on(c.link,'pointerdown',e=>{if((e as PointerEvent).button!==0)return;point(e);c.press.goal=c.over.goal=1;wake();});
      on(c.link,'focus',()=>{c.focused=c.link.matches(':focus-visible');if(c.focused)c.over.goal=1;wake();});
      on(c.link,'blur',()=>{c.focused=false;c.over.goal=Number(c.inside);c.press.goal=0;wake();});
      on(c.link,'keydown',e=>{if((e as KeyboardEvent).key==='Enter'){c.press.goal=1;wake();}});
      const release=()=>{c.press.goal=0;wake();};
      on(window,'pointerup',release);on(window,'keyup',release);on(window,'pointercancel',release);
    }
    const measures=links.map(link=>{
      const radius=linkSize(settings,link.dataset.material==='clear').radius;
      const ns='http://www.w3.org/2000/svg';
      const svg=document.createElementNS(ns,'svg'),filter=document.createElementNS(ns,'filter'),image=document.createElementNS(ns,'feImage'),warp=document.createElementNS(ns,'feDisplacementMap');
      const id='ml-optics-'+(++sequence);
      svg.setAttribute('width','0');svg.setAttribute('height','0');svg.style.position='absolute';svg.setAttribute('aria-hidden','true');
      filter.id=id;
      for(const [k,v] of Object.entries({x:'0',y:'0',filterUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'}))filter.setAttribute(k,v);
      image.setAttribute('result','normals');image.setAttribute('preserveAspectRatio','none');image.setAttribute('x','0');image.setAttribute('y','0');
      for(const [k,v] of Object.entries({in:'SourceGraphic',in2:'normals',scale:String(2*settings.shoulder*settings.refraction/100),xChannelSelector:'R',yChannelSelector:'G'}))warp.setAttribute(k,v);
      filter.append(image,warp);svg.append(filter);stage.append(svg);
      let last='';
      function measure(){
        const w=link.offsetWidth,h=link.offsetHeight,key=w+'x'+h;
        if(!w||!h||last===key)return;
        last=key;
        for(const node of [filter,image]){node.setAttribute('width',String(w));node.setAttribute('height',String(h));}
        const maps=shoulderMap(w,h,radius,settings.shoulder);
        if(!maps)return;
        link.style.setProperty('--ml-normal','url('+maps.highlight+')');
        if(settings.refraction){
          image.setAttribute('href',maps.displacement);
          link.style.setProperty('--ml-lens','url(#'+id+')');
        }
      }
      return measure;
    });
    function measureAll(){for(const measure of measures)measure();}
    const resize=typeof ResizeObserver==='function'?new ResizeObserver(measureAll):null;
    if(resize)for(const link of links)resize.observe(link);
    else on(window,'resize',measureAll);
    measureAll();
    if(focus)links.find(link=>link.dataset.material===focus)?.focus({preventScroll:true});
    cleanup=()=>{events.abort();resize?.disconnect();cancelAnimationFrame(frame);};
  }
  const environment=()=>{if(paused||document.hidden||!visible||motion?.matches)rest();else wake();};
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(rows=>{visible=rows.some(r=>r.isIntersecting);environment();}):null;
  observer?.observe(host);document.addEventListener('visibilitychange',environment);motion?.addEventListener?.('change',environment);
  bind();
  return {update(value:unknown){const next=resolveSettings(value);if(JSON.stringify(next)!==JSON.stringify(settings)){settings=next;bind();}},
    pause(){paused=true;rest();},resume(){paused=false;wake();},replay(){rest();},
    destroy(){dead=true;cleanup();observer?.disconnect();document.removeEventListener('visibilitychange',environment);motion?.removeEventListener?.('change',environment);host.replaceChildren();}};
}
