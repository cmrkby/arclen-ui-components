// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {defaults,item,mount,render,resolveSettings} from './src/core';
import manifest from './component.json';
import {drive,falloff,follow,path,progress,relay,step,wrap} from './src/core/motion';

it('preserves an entire lap and symmetric tile spacing in either direction',()=>{
  for(const x of [-1000.2,-5,-.25,0,2.47,5,13,1000.7]){
    expect(wrap(x,9)).toBeCloseTo(wrap(x-9,9));
    expect(Math.abs(wrap(x,9))).toBeLessThanOrEqual(4.5);
  }
});
it('integrates deceleration consistently across frame rates',()=>{
  const a=step(.26,-.01,30,400),b=step(.26,-.01,10,400),c=step(b.velocity,-.01,20,400);
  expect(a.travel).toBeCloseTo(b.travel+c.travel,8);
  expect(a.velocity).toBeCloseTo(c.velocity,8);
  expect(step(1,0,16,0).travel).toBe(0);
});
it('renders one copy of every tool without scripts, including a single bottom track',()=>{
  expect(render().match(/class="it-label"/g)).toHaveLength(defaults.slides.length);
  const html=render({slides:[JSON.stringify({title:'A & B',row:'bottom',image:'javascript:test'})],heading:'<img>'});
  expect(html).toContain('A &amp; B');
  expect(html).toContain('&lt;img&gt;');
  expect(html).not.toMatch(/javascript:|data-row="top"/);
});
it('starts in Arclen and keeps the other palettes single colour',()=>{
  const [arclen,...single]=manifest.previews;
  expect(arclen.name).toBe('Arclen');
  expect(defaults).toMatchObject({...arclen.settings,followTheme:true,logoFinish:'white'});
  expect(render()).toContain('data-two-tone');
  expect(render()).toContain('--it-second:#a051e1');
  for(const look of single)expect(render(look.settings)).not.toMatch(/data-two-tone|--it-second/);
  const settings=resolveSettings(arclen.settings);
  expect(settings).toMatchObject({accent:'#f54e00',secondAccent:'#a051e1',twoTone:true,followTheme:false,logoFinish:'white'});
  const html=render(settings);
  expect(html).toContain('data-two-tone');
  expect(html).toContain('--it-second:#a051e1');
  expect(render({...settings,secondAccent:'#72e8fc'})).toContain('--it-second:#72e8fc');
  expect(render({...settings,twoTone:false})).not.toMatch(/data-two-tone|--it-second/);
  expect(resolveSettings({secondAccent:'red;opacity:0'},settings).secondAccent).toBe(settings.secondAccent);
});
it('checks edited records and keeps separate crop coordinates',()=>{
  const raw=JSON.stringify({title:'Tool',phoneZoom:'141',zoom:118,x:36});
  const s=resolveSettings({slides:[raw],speed:-5,bottomSpeed:999,ground:'#f1f1f1'});
  expect(s).toMatchObject({speed:0,bottomSpeed:96,followTheme:false});
  expect(item(s.slides[0])?.phone).toEqual({x:36,y:50,zoom:141});
  expect(resolveSettings({slides:['bad']},s).slides).toEqual([raw]);
});
it('keeps keyboard inspection available without animation and releases the host on destroy',()=>{
  const host=document.body.appendChild(document.createElement('div'));
  const observer=class {observe(){} disconnect(){}};
  vi.stubGlobal('ResizeObserver',observer);
  vi.stubGlobal('IntersectionObserver',observer);
  vi.stubGlobal('matchMedia',()=>Object.assign(new EventTarget(),{matches:true}));
  const ctl=mount(host);
  try{
    const badge=host.querySelector('button')!;
    expect(badge.disabled).toBe(true);
    const track=host.querySelector<HTMLElement>('.it-track')!;
    track.dispatchEvent(new KeyboardEvent('keydown',{key:'End'}));
    expect(badge.textContent).toBe('Runway');
    expect(track.querySelector('[aria-selected=true]')?.id).toBe(track.getAttribute('aria-activedescendant'));
    ctl.replay();expect(badge.textContent).toBe('Integrations');
    ctl.pause();ctl.update({heading:'Draft here.'});ctl.resume();
    expect(host.querySelector('h2 span')?.textContent).toBe('Draft here.');
    ctl.destroy();ctl.replay();ctl.update({heading:'Old instance'});
    expect(host.childNodes.length).toBe(0);
  }finally{
    ctl.destroy();host.remove();vi.unstubAllGlobals();
  }
});
it('coasts the same distance at different refresh rates and reverses without a speed jump',()=>{
  for(const hz of [30,60,120,144]){
    let current=1,travel=0;
    for(let i=0;i<hz;i++){
      const next=drive(current,0,1000/hz,460);
      current=next.level;travel+=next.travel;
    }
    expect(current).toBe(0);
    expect(travel*.018).toBeCloseTo(4.14,8);
  }
  const half=drive(1,0,230,460);
  expect(half.level).toBe(.5);
  expect(drive(.5,1,1,820).travel).toBeCloseTo(.5,2);
  expect(drive(1,0,20,0)).toEqual({level:0,travel:0,settled:true});
});
it('shares light at the midpoint of each handoff and supports immediate inspection',()=>{
  expect([0,1700,2350,3000,4700,5350,6000].map(t=>relay(t,1700,1300))).toEqual([0,0,.5,1,1,.5,0]);
  for(const t of [0,.1,.25,.5,.9,1])expect(falloff(t)+falloff(t-1)).toBeCloseTo(1);
  const a={value:0,velocity:0},b={...a};
  follow(a,1,120,330);
  for(let i=0;i<12;i++)follow(b,1,10,330);
  expect(a.value).toBeCloseTo(b.value,10);
  expect(a.velocity).toBeCloseTo(b.velocity,10);
  expect(follow(b,-1,0,0)).toBe(false);
  expect(b).toEqual({value:-1,velocity:0});
});
it('retains the requested speed through partial stops for every easing curve',()=>{
  for(const curve of ['smooth','quick','linear','glide'] as const){
    for(const retained of [0,.15,.35,1]){
      const duration=710;
      const full=drive(1,retained,1000,duration,curve);
      let t=1,distance=0;
      for(let i=0;i<100;i++){
        const part=drive(t,retained,10,duration,curve);
        t=part.level;distance+=part.travel;
      }
      expect(distance).toBeCloseTo(full.travel,7);
      expect(t).toBe(progress(retained,curve));
      expect(drive(t,retained,80,duration,curve).travel).toBeCloseTo(80*retained);
      expect(drive(t,1,.01,duration,curve).travel/.01).toBeCloseTo(retained,3);
    }
  }
});
it('keeps the sweep on a single track when the bottom row is empty',()=>{
  const sweep=resolveSettings({lightPath:'sweep',pull:0,reach:80,holdTime:800,passTime:1800});
  expect(path(sweep,0,2,0).x).toBeCloseTo(-1.6);
  expect(path(sweep,2600,2,0)).toEqual({x:1.6,y:0});
  expect(path(sweep,2600,2,0,.5).y).toBe(0);
  expect(path(sweep,3400,2,0,.5).y).toBe(1);
  expect(path(sweep,5200,2,0,.5)).toEqual(path(sweep,0,2,0,.5));
  expect(path({...defaults,curve:-100,pull:0},2350,2,0,0).x).toBeLessThan(-1);
});
it('accepts only supported finishes and clamps lighting and hover inputs',()=>{
  expect(render()).toContain('data-finish="white"');
  expect(render({logoFinish:'satin'})).toContain('data-finish="satin"');
  expect(resolveSettings({logoFinish:'unknown',otherSpeed:103,hoverSpeed:-2,focusGlow:0})).toMatchObject({
    logoFinish:'white',otherSpeed:100,hoverSpeed:0,focusGlow:0,
  });
});
