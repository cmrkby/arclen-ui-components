// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {defaults,mount,render,resolveSettings} from './src/core';
import manifest from './component.json';
import {item} from './src/core/settings';
import {pairs,tools} from './src/core/view';
import {advance,cruise,pulsePhase,seek,trip,wrap} from './src/core/motion';

it('starts in Platinum and keeps Ember available as a pinned palette',()=>{
  const [platinum,ember]=manifest.previews;
  expect(platinum.name).toBe('Platinum');
  expect(defaults).toMatchObject({...platinum.settings,followTheme:true});
  expect(render()).toContain('--io-accent:#b7bfcc');
  expect(resolveSettings(ember.settings)).toMatchObject({accent:'#ff6329',followTheme:false});
});
it('takes the short route even across the hidden half',()=>{
  expect(wrap(355)).toBe(-5);
  const r={angle:177,velocity:0};
  seek(r,-171,12,850);
  expect(r.angle).toBeGreaterThan(177);
  const before=r.angle;
  seek(r,5,0,850);
  expect(r.angle).toBeCloseTo(before);
  for(let i=0;i<140;i++)seek(r,5,16,850);
  expect(r.angle).toBe(5);
  expect(r.velocity).toBe(0);
});
it('preserves total travel at different frame rates while stopping or seeking',()=>{
  const sample=(hz:number)=>{
    const a={angle:0,velocity:.01},b={angle:30,velocity:.002};
    for(let i=0;i<hz;i++){
      cruise(a,0,1000/hz,980);seek(b,-45,1000/hz,1050);
    }
    return [a.angle,b.angle];
  };
  const expected=sample(120);
  for(const hz of [30,60,90,144])sample(hz).forEach((v,i)=>expect(v).toBeCloseTo(expected[i],6));
});
it('pairs each step across the two rings and preserves the assignment after reorder',()=>{
  const moved=defaults.slides.slice().reverse();
  for(const slides of [defaults.slides,moved]){
    const list=tools(resolveSettings({slides}));
    const matches=pairs(list);
    expect(matches).toHaveLength(4);
    for(const group of matches)expect(group.map(i=>list[i].row).sort()).toEqual(['bottom','top']);
    expect(matches[0].map(i=>list[i].title).sort()).toEqual(['Claude','Gemini']);
  }
});
it('renders safe static markup and an empty workflow for unassigned tools',()=>{
  const html=render({slides:[JSON.stringify({title:'A & B',row:'bottom',image:'javascript:test',stage:7})],heading:'<img>'});
  expect(html).toContain('A &amp; B');expect(html).toContain('&lt;img&gt;');
  expect(html).not.toMatch(/javascript:|data-ring="0"|class="io-steps"/);
  expect(render().match(/class="io-node"/g)).toHaveLength(16);
});
it('preserves workflow labels with illustrated, outline and hidden step icons',()=>{
  const section=document.createElement('div');
  section.innerHTML=render();
  const labels=()=>Array.from(section.querySelectorAll('.io-step'),el=>el.textContent);
  const original=labels();
  const icons=Array.from(section.querySelectorAll('.io-study[aria-hidden="true"]'));
  expect(icons).toHaveLength(4);
  expect(new Set(icons.map(icon=>icon.innerHTML)).size).toBe(4);
  for(const icon of icons){
    expect(icon.querySelector('.io-simplified')).toBeTruthy();
    expect(icon.querySelector('.io-engraved')).toBeTruthy();
    // Switching detail at a breakpoint must keep the same moving parts.
    expect(icon.querySelector('.io-engraved :is(.io-slide,.io-jaw),.io-simplified :is(.io-slide,.io-jaw)')).toBeNull();
  }
  expect(section.querySelector('.io-study [id]')).toBeNull();
  section.innerHTML=render({illustrated:false});
  expect(section.querySelectorAll('.io-outline')).toHaveLength(4);
  expect(section.querySelector('.io-study')).toBeNull();
  expect(labels()).toEqual(original);
  section.innerHTML=render({icons:false});
  expect(section.querySelector('.io-step svg')).toBeNull();
  expect(labels()).toEqual(original);
  expect(render({steps:false})).not.toContain('io-study');
  expect(resolveSettings({figureSize:18}).figureSize).toBe(70);
  expect(resolveSettings({figureSize:1010}).figureSize).toBe(150);
});
it('keeps the assigned instrument when earlier steps are empty',()=>{
  const section=document.createElement('div');
  section.innerHTML=render({slides:[JSON.stringify({title:'Edit',row:'bottom',stage:3})]});
  expect(section.querySelectorAll('.io-step')).toHaveLength(1);
  expect(section.querySelector('[data-step="3"] .io-jaw')).toBeTruthy();
});
it('accepts edited crops and text fields, rejecting unknown marks as URLs',()=>{
  const raw=JSON.stringify({stage:'3',title:'Custom',phoneZoom:'141',zoom:118,x:36,image:'data:text/html;base64,eHh4'});
  const s=resolveSettings({slides:[raw],speed:-5,innerSpeed:999,ground:'#f1f1f1'});
  expect(s).toMatchObject({speed:20,innerSpeed:220,followTheme:false});
  expect(item(s.slides[0])).toMatchObject({stage:3,src:'',phone:{x:36,y:50,zoom:141}});
  expect(resolveSettings({slides:['bad']},s).slides).toEqual([raw]);
});
it('supports manual browsing with reduced motion and cleans up rerenders',()=>{
  const host=document.body.appendChild(document.createElement('div'));
  vi.stubGlobal('IntersectionObserver',class {observe(){} disconnect(){}});
  vi.stubGlobal('matchMedia',()=>Object.assign(new EventTarget(),{matches:true}));
  const ctl=mount(host);
  try{
    expect(host.querySelector<HTMLButtonElement>('.io-hub')!.disabled).toBe(true);
    const track=host.querySelector<HTMLElement>('.io-track')!;
    track.dispatchEvent(new KeyboardEvent('keydown',{key:'End'}));
    expect(host.querySelector('.io-status')?.textContent).toContain('Kling');
    expect(track.querySelector<HTMLElement>('[data-key]')?.style.getPropertyValue('--a')).toBe('0.0000deg');
    ctl.replay();expect(host.querySelector('.io-message')?.textContent).toBe('');
    host.querySelector<HTMLButtonElement>('[data-step="2"]')!.click();
    expect(host.querySelector('.io-status')?.textContent).toContain('Flux');
    expect(host.querySelector('[data-operating]')).toBeNull();
    expect(host.querySelector('[data-on] .io-study')).toBeTruthy();
    ctl.pause();ctl.update({heading:'A draft'});ctl.resume();
    expect(host.querySelector('h2')?.textContent).toBe('A draft');
    ctl.destroy();ctl.replay();ctl.update({heading:'Old instance'});
    expect(host.childNodes.length).toBe(0);
  }finally{ctl.destroy();host.remove();vi.unstubAllGlobals();}
});

it('refreshes descriptive text when users substitute their own pair',()=>{
  const html=render({slides:[
    JSON.stringify({title:'Light & Shade',stage:'1',row:'top'}),
    JSON.stringify({title:'Sound',stage:1,row:'bottom'}),
  ]});
  expect(html).toContain('Light &amp; Shade + Sound · Outline the story');
  expect(html).not.toContain('Claude');
});

it('preserves the default motion and bounds custom timing, angles and logo data',()=>{
  expect(defaults).toMatchObject({arrival:'smooth',align:940,innerTime:100,lead:'together',tilt:0,spread:14,
    transfer:'blend',follow:240,fadeTime:240,grace:85,pool:34,direction:'inward',phaseGap:48,pulseLength:25});
  expect(resolveSettings({innerTime:199,lag:-2,tilt:48,arrival:'bad',phaseGap:15,pulseLength:3,hubLogo:'javascript:void(0)'}))
    .toMatchObject({innerTime:160,lag:0,tilt:24,arrival:'smooth',phaseGap:15,pulseLength:8,hubLogo:''});
  expect(render({hubLogo:'/logo.png',hubMark:55})).toContain('src="/logo.png"');
  expect(render({hubLogo:'data:image/svg+xml;base64,AAAA'})).not.toContain('class="io-brand"');
});

it.each(['glide','smooth','spring'])('keeps %s travel continuous when retargeted and independent of frame rate',arrival=>{
  const settings=resolveSettings({arrival,align:1000,innerTime:120,lead:'outer',lag:120});
  function move(hz:number){
    const ring={angle:167,velocity:.003};
    const target=trip(ring,-153,true,true,settings);
    for(let i=0;i<hz/2;i++)advance(ring,target,1000/hz,settings);
    expect(wrap(ring.angle-167)).toBeGreaterThan(0);
    const middle={...ring};
    const other=trip(ring,103,true,true,settings);
    advance(ring,other,0,settings);
    expect(ring.angle).toBeCloseTo(middle.angle,8);
    expect(ring.velocity).toBeCloseTo(middle.velocity,8);
    for(let i=0;i<3*hz;i++)if(!advance(ring,other,1000/hz,settings))break;
    expect(ring).toEqual({angle:103,velocity:0});
    return middle;
  }
  const expected=move(120);
  for(const hz of [30,60,90,144]){
    const actual=move(hz);
    expect(actual.angle).toBeCloseTo(expected.angle,6);
    expect(actual.velocity).toBeCloseTo(expected.velocity,6);
  }
});

it('delays just the trailing ring, never a single tool or instant pairing',()=>{
  const s=resolveSettings({lead:'inner',lag:200});
  const a={angle:0,velocity:0};
  const t=trip(a,-70,false,true,s);
  advance(a,t,185,s);expect(a.angle).toBe(0);
  advance(a,t,45,s);expect(a.angle).toBeLessThan(0);
  expect(trip(a,0,true,true,s).wait).toBe(0);
  expect(trip(a,0,false,false,s).wait).toBe(0);
  expect(trip(a,0,false,true,{...s,align:0}).wait).toBe(0);
});

it('passes a pulse through the hub in either direction without overlapping at half phase',()=>{
  const s=resolveSettings({period:2000,phaseGap:50,direction:'relay'});
  for(const reverse of [false,true]){
    s.direction=reverse?'reverse':'relay';
    expect(pulsePhase(500,reverse,s)).toBe(.5);
    expect(pulsePhase(500,!reverse,s)).toBe(0);
    expect(pulsePhase(1500,reverse,s)).toBe(1);
    expect(pulsePhase(1500,!reverse,s)).toBe(.5);
  }
  expect(pulsePhase(0,true,defaults)).toBe(.48);
  expect(pulsePhase(0,true,{...defaults,direction:'outward'})).toBe(.52);
});

it('keeps the ring cursor on the same logo when pinning and unpinning',()=>{
  vi.stubGlobal('IntersectionObserver',class {observe(){} disconnect(){}});
  vi.stubGlobal('matchMedia',()=>Object.assign(new EventTarget(),{matches:true}));
  const host=document.body.appendChild(document.createElement('div'));
  const ctl=mount(host);
  try{
    const ring=host.querySelector<HTMLElement>('.io-track')!;
    const press=(key:string)=>ring.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    const message=()=>host.querySelector('.io-status')!.textContent;
    press('End');
    const last=message();
    const cursor=ring.querySelector('[data-key]');
    expect(cursor).toBeTruthy();
    expect(last).toBeTruthy();
    press('Enter');expect(message()).toBe(last);
    press(' ');expect(message()).toBe('');
    expect(ring.querySelector('[data-key]')).toBe(cursor);
    press('ArrowRight');
    expect(ring.querySelector('[data-key]')).not.toBe(cursor);
    const first=message();
    press('Home');expect(message()).toBe(first);
    expect(first).not.toBe(last);
    ring.dispatchEvent(new FocusEvent('blur'));
    expect(ring.querySelector('[data-key]')).toBeNull();
  }finally{ctl.destroy();host.remove();vi.unstubAllGlobals();}
});

it('keeps pinned angles live while editing, then clears the selection if logos change',()=>{
  const host=document.body.appendChild(document.createElement('div'));
  vi.stubGlobal('IntersectionObserver',class {observe(){} disconnect(){}});
  vi.stubGlobal('matchMedia',()=>Object.assign(new EventTarget(),{matches:true}));
  const ctl=mount(host,{arrival:'glide',lead:'inner',transfer:'sweep'});
  try{
    host.querySelector<HTMLButtonElement>('[data-step="2"]')!.click();
    ctl.update({tilt:9,spread:23});
    const angle=(name:string)=>host.querySelector<HTMLElement>('[aria-label="'+name+'"]')!.parentElement!.style.getPropertyValue('--a');
    expect(angle('Midjourney')).toBe('-14.0000deg');
    expect(angle('Flux')).toBe('32.0000deg');
    expect(host.querySelector('.io-step[aria-pressed="true"]')?.textContent).toContain('Flux');
    ctl.update({slides:defaults.slides.slice().reverse()});
    expect(host.querySelector('.io-step[aria-pressed="true"]')).toBeNull();
  }finally{ctl.destroy();host.remove();vi.unstubAllGlobals();}
});
