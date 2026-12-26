// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {dotFlow} from './src/core/flow';
import {stepLane,rowMotion,scrollPhase} from './src/core/rows';
import {frameLogo,coverage} from './src/core/logo';
import {mount,render,resolveSettings,defaults,item,scrollPosition} from './src/core';
import {symbol,marks} from './src/core/artwork';
import manifest from './component.json';

it('shares catalogue defaults across delivery targets',()=>{
  expect(resolveSettings(defaults)).toEqual(defaults);
  expect(Object.keys(defaults)).toHaveLength(manifest.settings.length);
  expect(render()).toContain('<h2>Claude</h2>');
  expect(render()).toContain('data-row="bottom"');
});
it('gives each default integration a distinct mark and keeps the generic fallback',()=>{
  const entries=defaults.slides.map(raw=>item(raw)!);
  for(const row of ['top','bottom'])expect(entries.filter(t=>t.row===row)).toHaveLength(9);
  const icons=entries.map(t=>symbol(t.mark));
  expect(new Set(icons).size).toBe(entries.length);
  expect(icons).not.toContain(symbol('prism'));
  expect(symbol('unknown')).toBe(symbol('prism'));
  expect(render({opening:entries.length})).toContain('<h2>Recraft</h2>');
});
it('maps both edges and the middle of the viewport to opposing travel',()=>{
  expect([-300,250,800].map(y=>scrollPosition(y,300,800))).toEqual([1,0,-1]);
  expect(scrollPosition(2600,50,100)).toBe(-1);
  expect(scrollPosition(-880,50,100)).toBe(1);
});
it('validates the entire list and bounds timing controls',()=>{
  expect(resolveSettings({slides:['null'],travel:Infinity,interval:0})).toEqual({...defaults,interval:1.2});
  expect(resolveSettings({density:1000,hover:'true',sweep:'x'})).toEqual({...defaults,density:68});
  expect(resolveSettings({slides:[]}).slides).toEqual(defaults.slides);
});
it('escapes text, refuses unsafe URLs and keeps the fallback readable',()=>{
  const raw=JSON.stringify({title:'<img onerror="a">',detail:'<script>',mark:'__proto__',image:'javascript:bad',href:'//example.org'});
  const html=render({slides:[raw]});
  expect(html).not.toMatch(/<img|<script|javascript:|href=|data-row="bottom"/);
  expect(html).toContain('&lt;script&gt;');
  expect(item('null')).toBeNull();
});
it('keeps custom image framing and link on compact rows',()=>{
  const row=JSON.stringify({title:'Studio',image:'/own.png',x:28,phoneZoom:140,tag:'Draft',href:'./studio'});
  expect(item(row)?.phone).toEqual({x:28,y:50,zoom:140});
  const html=render({slides:[row],view:'compact'});
  expect(html).toContain('href="./studio"');
  expect(html).toContain('>Draft<');
  expect(html).not.toContain('canvas');
});
it('ships self-contained marks',()=>{
  for(const name of marks)expect(symbol(name)).toMatch(/<path .*d="/);
});
it('keeps a touch drag alive when implicit capture moves from a label to the host',()=>{
  const host=document.body.appendChild(document.createElement('div'));
  vi.stubGlobal('matchMedia',()=>Object.assign(new EventTarget(),{matches:false}));
  const Observer=class{observe(){} disconnect(){}};
  vi.stubGlobal('IntersectionObserver',Observer);
  vi.stubGlobal('ResizeObserver',Observer);
  host.hasPointerCapture=()=>true;
  const ctl=mount(host,{animate:false,styleMark:'solid'});
  try{
    const label=host.querySelector<HTMLElement>('.ir-label')!;
    const track=host.querySelector<HTMLElement>('.ir-track')!;
    Object.defineProperty(track,'offsetWidth',{value:760});
    Object.defineProperty(track.parentElement,'clientWidth',{value:360});
    ctl.replay();
    function send(target:HTMLElement,name:string,x:number){
      const e=new MouseEvent(name,{bubbles:true,clientX:x});
      target.dispatchEvent(Object.assign(e,{pointerId:3,isPrimary:true,pointerType:'touch'}));
    }
    send(label,'pointerdown',170);
    send(label,'pointermove',150);
    const start=track.style.transform;
    send(label,'lostpointercapture',150);
    send(host,'pointermove',74);
    expect(track.style.transform).not.toEqual(start);
    expect(host.firstElementChild?.hasAttribute('data-grab')).toBe(true);
    send(host,'pointerup',74);
    expect(host.firstElementChild?.hasAttribute('data-grab')).toBe(false);
    label.click();
    expect(host.querySelector('h2')?.textContent).toBe('Claude');
  }finally{
    ctl.destroy();host.remove();vi.unstubAllGlobals();
  }
});

it('keeps the common stroke still and redirects moving dots without a jump',()=>{
  const n=defaults.density,field=dotFlow(defaults);
  const shape=(...cells:number[])=>{
    const levels=new Float32Array(n*n);
    for(const i of cells)levels[i]=1;
    return levels;
  };
  const a=10*n+9,b=a+4,c=b+3;
  field.begin(shape(a,b),true);field.advance(1);
  field.begin(shape(a,c));
  const visible=(t:number)=>field.advance(t).filter(d=>d.level>.025)
    .map(d=>[d.x,d.y,d.level,d.light]).sort((a,b)=>a[0]-b[0]);
  const halfway=visible(.44);
  expect(halfway).toHaveLength(2);
  expect(halfway[0].slice(0,3)).toEqual([9,10,1]);
  expect(halfway[1][0]).toBeGreaterThan(13);
  expect(halfway[1][0]).toBeLessThan(16);
  expect(halfway[1][1]).not.toBe(10);
  field.begin(shape(a,b));
  expect(visible(0)).toEqual(halfway);
  expect(visible(1)).toEqual([[9,10,1,0],[13,10,1,0]]);
});
it('keeps a fixed grid in Scan and resolves repeated interruptions at maximum density',()=>{
  const n=68,field=dotFlow({...defaults,density:n,sweep:'radial',spread:65});
  const one=Float32Array.from({length:n*n},(_,i)=>Number(i%3===0));
  const two=one.map(v=>1-v);
  for(let i=0;i<10;i++){
    field.begin(i%2?one:two);
    expect(field.advance(.35).length).toBeLessThanOrEqual(n*n);
  }
  const settled=new Float32Array(n*n);
  for(const dot of field.advance(1))if(dot.level)settled[dot.y*n+dot.x]=dot.level;
  expect(settled).toEqual(one);
  const scan=dotFlow({...defaults,morph:'scan',density:n});
  scan.begin(one,true);scan.advance(1);scan.begin(two);
  expect(scan.advance(.5).every(d=>Number.isInteger(d.x)&&Number.isInteger(d.y))).toBe(true);
});
it('carries row velocity through reversals and settles identically at different frame rates',()=>{
  const lane={offset:0,target:140,limit:180,velocity:0};
  const fast={...lane};
  for(let i=0;i<6;i++)stepLane(lane,16,400);
  for(let i=0;i<12;i++)stepLane(fast,8,400);
  expect(lane.offset).toBeCloseTo(fast.offset,8);
  expect(lane.velocity).toBeCloseTo(fast.velocity,8);
  const before=lane.offset;
  lane.target=-90;
  stepLane(lane,4,400);
  expect(lane.offset).toBeGreaterThan(before);
  for(let i=0;i<75;i++)stepLane(lane,16,400);
  expect(lane.offset).toBe(-90);
  expect(stepLane(lane,16,400)).toBe(false);
  lane.target=20;
  expect(stepLane(lane,16,0)).toBe(false);
  expect(lane).toMatchObject({offset:20,velocity:0});
});

it('retains the linked lanes by default and allows either lane to stay still',()=>{
  expect(rowMotion(defaults,false,true)).toEqual({origin:0,travel:160,easing:400});
  const lower=rowMotion(defaults,true,true);
  expect(lower.travel).toBeCloseTo(-124.8);
  expect(lower.easing).toBeCloseTo(452.8);
  const s=resolveSettings({independent:true,travel:0,bottomOffset:-30,bottomTravel:205,bottomDirection:'same',bottomSmoothing:0});
  expect(rowMotion(s,false,true).travel).toBe(0);
  expect(rowMotion(s,true,true)).toEqual({origin:-30,travel:205,easing:0});
  expect(rowMotion({...s,bottomTravel:0},true,true).travel).toBe(0);
});
it('scales both rows on phones and maps an active range symmetrically',()=>{
  for(const scrollCurve of ['linear','center','edges']){
    const s=resolveSettings({scrollCurve,phoneTravel:35,scrollRange:60});
    expect(scrollPhase(-.75,s,false)).toBe(-1);
    expect(scrollPhase(.6,s,true)).toBeCloseTo(.35);
    expect(scrollPhase(.3,s,false)).toBe(-scrollPhase(-.3,s,false));
    expect(scrollPhase(.3,{...s,reverse:true},true)).toBeCloseTo(-.35*scrollPhase(.3,s,false));
  }
  expect(scrollPhase(.5,{...defaults,scrollCurve:'center'},false)).toBeGreaterThan(.5);
  expect(scrollPhase(.5,{...defaults,scrollCurve:'edges'},false)).toBeLessThan(.5);
});
it('keeps old uploads full color and matches image fit, framing and alpha on both devices',()=>{
  const tool=item(JSON.stringify({title:'House',image:'./house.svg',fit:'contain',logoMode:'alpha',phoneZoom:150,phoneY:80}))!;
  expect(tool).toMatchObject({logoMode:'alpha',fit:'contain',src:'./house.svg'});
  expect(frameLogo(tool,false,200,100,100)).toEqual({x:0,y:25,width:100,height:50});
  expect(frameLogo(tool,true,200,100,100)).toEqual({x:-25,y:20,width:150,height:75});
  const legacy=item(JSON.stringify({title:'House',image:'/house.png'}))!;
  expect(legacy.logoMode).toBe('original');
  expect(frameLogo(legacy,false,200,100,100)).toEqual({x:-50,y:0,width:200,height:100});
  expect(coverage('alpha',0,0,0,110)).toBe(110);
  expect(coverage('light',255,255,255,255)).toBeCloseTo(255);
  expect(coverage('dark',0,0,0,255)).toBe(255);
  expect(coverage('dark',255,255,255,255)).toBeCloseTo(0);
  expect(item(JSON.stringify({title:'Bad',image:'data:image/svg+xml;base64,PHN2Zz4=',fit:'url',logoMode:'script'})))
    .toMatchObject({src:'',fit:'cover',logoMode:'original'});
});
it('resolves all sweep directions and easing options exactly, including interrupted scatter',()=>{
  const n=18,i=8*n+8,one=new Float32Array(n*n),two=new Float32Array(n*n);
  one[i]=1;one[i+1]=.5;two[i]=1;two[i+n]=1;
  for(const sweep of ['right','left','up','down','inward','radial','diagonal']){
    for(const dotEase of ['smooth','soft','snap','linear']){
      const flow=dotFlow(resolveSettings({density:n,morph:'scatter',sweep,dotEase,spread:30,disperse:32}));
      flow.begin(one,true);flow.advance(1);flow.begin(two);
      const points=(t:number)=>flow.advance(t).filter(d=>d.level>0).map(d=>[d.x,d.y,d.level,d.light]).sort((a,b)=>a[0]-b[0]);
      const mid=points(.47);
      expect(mid.some(([x,y])=>!Number.isInteger(x)||!Number.isInteger(y))).toBe(true);
      flow.begin(one);
      expect(points(0)).toEqual(mid);
      expect(points(1)).toEqual([[8,8,1,0],[9,8,.5,0]]);
    }
  }
});
it('reverses Scan and allows simultaneous changes without changing the grid',()=>{
  const at=(sweep:string,scanSpread=80)=>{
    const n=18,flow=dotFlow(resolveSettings({morph:'scan',sweep,scanSpread,density:n}));
    const field=new Float32Array(n*n);field[0]=field[n-1]=1;
    flow.begin(field,true);
    return flow.advance(.5).map(d=>d.level);
  };
  expect(at('right')).toEqual([1,0]);
  expect(at('left')).toEqual([0,1]);
  expect(at('left',0)).toEqual(at('right',0));
});
