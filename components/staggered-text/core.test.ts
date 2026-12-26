// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {defaults,mount,render,resolveSettings} from './src/core';
import {letters} from './src/core/view';
import {pose,sequence,dialPose,windBack,seconds} from './src/core/sequence';

afterEach(()=>{document.body.replaceChildren();vi.unstubAllGlobals();vi.restoreAllMocks()});

it('uses the same typed settings and bounds for hosts and the catalogue',()=>{
  expect(resolveSettings(defaults)).toEqual(defaults);
  expect(resolveSettings({order:'any',duration:0,unit:'characters',size:999,blur:4.21,mode:null,spins:NaN}))
    .toMatchObject({order:'forward',duration:180,unit:'words',size:240,blur:4,mode:'loop',spins:.75});
  expect(resolveSettings({accent:'#aa2356'}).followTheme).toBe(false);
  expect(resolveSettings({ground:'#123456',followTheme:true}).followTheme).toBe(true);
  expect(resolveSettings({text:'|'}).text).toBe(defaults.text);
});
it('keeps the same complete readable phrase through custom breaks and malicious text',()=>{
  document.body.innerHTML=render({text:'A++B\n<img src=x>',separator:'++',googleFont:"Arial';color:red",accent:'url(bad)'});
  expect(document.querySelector('.stg-copy')?.textContent).toBe('A B <img src=x>');
  expect(document.querySelectorAll('br')).toHaveLength(2);
  expect(document.querySelectorAll('.stg-word[aria-hidden]')).toHaveLength(4);
  expect(document.querySelector('img,button')).toBeNull();
  expect(document.body.innerHTML).not.toMatch(/url\(bad\)|color:red/);
  expect(render({clock:false})).not.toContain('<svg');
});
it('keeps family emoji, accented text and joined scripts intact',()=>{
  expect(letters('á👩‍👩‍👦')).toEqual(['á','👩‍👩‍👦']);
  expect(letters('مرحبا')).toEqual(['مرحبا']);
});
it('measures delays by visual row and normalizes all four orders',()=>{
  const times=(s:Partial<typeof defaults>)=>sequence([0,0,88,88],{...defaults,...s}).delays;
  expect(times({})).toEqual([0,110,290,400]);
  expect(times({unit:'lines'})).toEqual([0,0,110,110]);
  expect(times({order:'reverse'})).toEqual([400,290,110,0]);
  expect(times({order:'center'})).toEqual([110,0,0,110]);
  expect(times({order:'edges'})).toEqual([0,110,110,0]);
  expect(sequence(Array(220).fill(1),defaults).length).toBeCloseTo(defaults.duration+4200);
});
it('finishes focus before travel and settles exactly on the baseline',()=>{
  expect(pose(0,defaults)).toMatchObject({opacity:0,y:.56});
  expect(pose(.7,defaults)).toMatchObject({opacity:1,blur:0});
  expect(pose(.7,defaults).y).toBeLessThan(0);
  expect(pose(1,defaults)).toEqual({opacity:1,blur:0,y:0,bend:0});
});
it('seeks, pauses and rebuilds independently and preserves a single button',()=>{
  const a=document.createElement('div'),b=document.createElement('div');
  document.body.append(a,b);
  const x=mount(a,{mode:'manual'}),y=mount(b,{mode:'still'});
  x.seek(.25);y.seek(.25);
  expect(x.progress).toBe(.25);expect(y.progress).toBe(1);
  expect(a.querySelectorAll('button:not([hidden])')).toHaveLength(1);
  a.querySelector('button')!.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}));
  expect(x.progress).toBeCloseTo(.15);
  x.pause();x.update({text:'Morning|and night',unit:'letters',clock:false});
  expect(a.querySelector('button')).toBeNull();
  expect(a.querySelectorAll('.stg-glyph')).toHaveLength(15);
  x.resume();x.replay();x.destroy();x.update({clock:true});
  expect(a.textContent).toBe('');expect(b.textContent).toContain('Good things');y.destroy();
});

it('reserves a beat for the dial based on placement and wrapped baselines',()=>{
  const rows=[0,0,88,88];
  expect(sequence(rows,defaults,3)).toMatchObject({delays:[0,110,290,510],beat:400,length:1330});
  expect(sequence(rows,{...defaults,order:'reverse'},3)).toMatchObject({delays:[510,400,220,0],beat:110});
  expect(sequence(rows,{...defaults,unit:'lines'},3)).toMatchObject({delays:[0,0,110,110],beat:110});
  expect(sequence(rows,{...defaults,direction:'top'},0)).toMatchObject({beat:0,inside:[false,false,true,true]});
  expect(sequence(rows,defaults,4)).toMatchObject({beat:510,inside:[true,true,false,false]});
});
it('winds back along the shorter arc, then lands on the same mark in every preset',()=>{
  for(const spins of [0,.25,.75,1,2.5,4]){
    const cfg={...defaults,spins};
    const start=dialPose(0,.4,cfg),end=dialPose(1,.4,cfg);
    expect(end).toMatchObject({second:156,minute:54,lift:1});
    const rewind=windBack(end,start,1);
    for(const key of ['second','minute'] as const){
      expect(Math.abs(rewind[key]-end[key])).toBeLessThanOrEqual(180);
      expect(Math.abs((rewind[key]-start[key])%360)).toBe(0);
    }
  }
});
it('settles each tick before sleeping and supports a continuous or parked hand',()=>{
  expect(seconds(990,'tick')).toBe(0);
  expect(seconds(1076,'tick')).toBeGreaterThan(6);
  expect(seconds(1170,'tick')).toBe(6);
  expect(seconds(2190,'tick')).toBe(12);
  expect(seconds(2500,'sweep')).toBe(15);
  expect(seconds(2500,'still')).toBe(0);
});

it.each(['forced-colors','prefers-reduced-motion'])('finishes the text when %s changes before its event',preference=>{
  const query={matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()};
  vi.stubGlobal('matchMedia',(name:string)=>name.includes(preference)?query:undefined);
  const callbacks:FrameRequestCallback[]=[];
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>callbacks.push(fn));
  const host=document.createElement('div');
  document.body.append(host);
  const instance=mount(host,{mode:'manual'});
  instance.seek(.35);
  instance.replay();
  expect(host.querySelector('button')?.hidden).toBe(false);
  query.matches=true;
  callbacks.at(-1)!(performance.now()+16);
  expect(instance.progress).toBe(1);
  expect(host.querySelector('button')?.hidden).toBe(true);
  expect(host.querySelector('[data-phase=rest]')).not.toBeNull();
  instance.destroy();
});

it('lets the dial change without replaying the words or losing keyboard focus',()=>{
  const host=document.createElement('div');
  document.body.append(host);
  const control=mount(host,{mode:'manual'});
  control.seek(.43);
  host.querySelector('button')!.focus();
  const words=()=>Array.from(host.querySelectorAll<HTMLElement>('.stg-word'),el=>el.style.cssText);
  const held=words();
  expect(host.querySelector('[data-face=noir] .stg-second')).toBeTruthy();
  for(const face of ['orange','paper','noir']){
    control.update({face});
    expect(host.querySelector('[data-face]')?.getAttribute('data-face')).toBe(face);
    expect(host.querySelectorAll('.stg-hour,.stg-minute,.stg-second')).toHaveLength(3);
    expect(document.activeElement).toBe(host.querySelector('button'));
    expect(control.progress).toBe(.43);
    expect(words()).toEqual(held);
  }
  control.destroy();
});
it('uses the detailed or unmarked minute track without embedded fonts or shared SVG IDs',()=>{
  for(const face of ['orange','paper','noir']){
    const withMarks=render({face}),plain=render({face,ticks:false});
    expect(withMarks.split('<path').length-plain.split('<path').length).toBe(48);
    expect(withMarks).not.toMatch(/<text| id=|url\(#/);
  }
  expect(resolveSettings({face:'bogus'}).face).toBe('noir');
});

it('sets the Graphite hands in the initial HTML, maintains them when mounted and rejects invalid faces',()=>{
  expect(defaults.face).toBe('noir');
  expect(resolveSettings({face:'unavailable',hour:14,dialY:-120,glass:121,handColor:'#1a2b3c'}))
    .toMatchObject({face:'noir',hour:12,dialY:-24,glass:100,followTheme:true});
  const config={hour:4,minute:22,second:45,customHand:true,handColor:'#ad1234',mode:'manual'};
  const html=render(config);
  for(const prop of ['hour:-229deg','minute:132deg','second:270deg','custom-hand:#ad1234'])expect(html).toContain('--stg-'+prop);
  const host=document.createElement('div');
  const ctrl=mount(host,config);
  for(const [i,angle] of [-229,132,270].entries()){
    expect(host.querySelectorAll<SVGElement>('.stg-hands g')[i].style.transform).toBe('rotate('+angle+'.000deg)');
  }
  ctrl.update({secondHand:false});
  expect(host.innerHTML).toContain('--stg-visibility:hidden');
  ctrl.destroy();
});
it('adds word pauses in playback order and retains ties without counting the dial as a word',()=>{
  const rows=[0,0,88,88];
  const s={...defaults,pauses:'0,150,0,250'};
  expect(sequence(rows,s,3)).toMatchObject({delays:[0,260,440,910],beat:550,length:1730});
  expect(sequence(rows,{...s,order:'reverse'},3)).toMatchObject({delays:[910,800,470,250],beat:360});
  expect(sequence(rows,{...s,order:'center'}).delays).toEqual([260,150,0,510]);
  expect(sequence(rows,{...s,unit:'lines'}).delays).toEqual([0,0,110,110]);
  expect(resolveSettings({pauses:'-20,12,2150,junk,0'}).pauses).toBe('0,10,1200');
  expect(sequence(rows,{...defaults,pauses:'1200,1200,1200,1200'}).length).toBe(5020);
});
it('paces the delay separately from the easing and accounts for letter gaps across word boundaries',()=>{
  for(const rhythm of ['even','faster','slower','ease'] as const){
    const t=sequence([0,0,0,0,0],{...defaults,rhythm,stagger:100});
    expect(t.length).toBe(1220);
    expect(t.delays[1]).toBeCloseTo({even:100,faster:152.5,slower:47.5,ease:71.875}[rhythm]);
    expect(t.delays[4]).toBe(400);
  }
  expect(sequence([0,0,0,0],{...defaults,unit:'letters',stagger:100,wordGap:90},2,[0,0,1,1]))
    .toMatchObject({delays:[0,24,186,210],beat:138});
});
it('anchors a reveal at the dial and uses separate cues without changing word positions',()=>{
  const s={...defaults,order:'clock' as const};
  const rows=[0,0,0,0];
  expect(sequence(rows,s,2)).toMatchObject({delays:[220,110,110,220],beat:0});
  expect(sequence(rows,{...s,clockBeat:0},2).delays).toEqual([220,110,0,110]);
  expect(sequence(rows,{...defaults,clockBeat:0},4).beat).toBe(330);
  expect(sequence(rows,{...defaults,clockBeat:200},4).beat).toBe(550);
  expect(sequence(rows,{...s,clockSync:'start'},2).beat).toBe(110);
  expect(sequence(rows,{...s,clockSync:'last'},2).beat).toBe(220);
  const cfg={...s,clockSync:'custom' as const,clockStart:75,spinDirection:'reverse' as const};
  const t=sequence(rows,cfg,2);
  expect(t.beat).toBe(t.length*.75);
  expect(dialPose(.55,.75,cfg).second).toBe(426);
  expect(dialPose(1,.75,cfg).second).toBe(156);
  expect(sequence(rows,s).delays).toEqual(sequence(rows,{...s,order:'center'}).delays);
});
