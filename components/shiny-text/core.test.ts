// @vitest-environment jsdom
import {afterEach, expect, it, vi} from 'vitest';
import {aperturePose} from './src/core/optics';
import {reflection} from './src/core/view';
import {defaults, mount, progress, render, resolveSettings} from './src/core';

afterEach(()=>{
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.replaceChildren();
});

it('keeps readable text without scripts and prevents markup and style injection',()=>{
  const host=document.createElement('div');
  host.innerHTML=render({text:'Hi   <img src=x> & bye',googleFont:'x; color: red',accent:'red'});
  expect(host.textContent).toBe('Hi <img src=x> & bye');
  expect(host.querySelector('img,script,[tabindex]')).toBeNull();
  expect(host.innerHTML).not.toContain('color: red');
  expect(resolveSettings({text:' ',mode:'nope',angle:Infinity,ink:'red'})).toEqual(defaults);
  expect(resolveSettings(defaults)).toEqual(defaults);
  expect(resolveSettings({accent:'#cccccc'}).followTheme).toBe(false);
});

it('varies the speed without moving the crossing point or reversing the pass',()=>{
  for (const ease of [0,30,100]){
    expect(progress(0,ease)).toBeCloseTo(0);
    expect(progress(.5,ease)).toBeCloseTo(.5);
    expect(progress(1,ease)).toBeCloseTo(1);
    for(let i=0;i<100;i++)expect(progress(i/100,ease)).toBeLessThan(progress((i+1)/100,ease));
  }
});

it('sleeps between sweeps, pauses through the rest and releases the clock on teardown',()=>{
  vi.useFakeTimers();
  const host=document.body.appendChild(document.createElement('div'));
  const ctrl=mount(host,{duration:1000,rest:900,direction:'bounce'});
  const at=()=>parseFloat(host.querySelector<HTMLElement>('.st-label')!.style.getPropertyValue('--st-at'));
  vi.advanceTimersByTime(1100);
  expect(at()).toBeGreaterThan(100);
  ctrl.pause();
  const end=at();
  vi.advanceTimersByTime(3000);
  expect(at()).toBe(end);
  ctrl.resume();
  vi.advanceTimersByTime(500);
  expect(at()).toBe(end);
  vi.advanceTimersByTime(800);
  expect(at()).toBeGreaterThan(10);
  expect(at()).toBeLessThan(90);
  ctrl.destroy();
  expect(host.childElementCount).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});

it('restarts a hover pass on focus of the enclosing link and removes animation in still mode',()=>{
  vi.useFakeTimers();
  const link=document.body.appendChild(document.createElement('a'));
  link.href='#test';
  const host=link.appendChild(document.createElement('span'));
  const ctrl=mount(host,{mode:'hover',variant:'inline',duration:1000});
  const at=()=>parseFloat(host.querySelector<HTMLElement>('.st-label')!.style.getPropertyValue('--st-at'));
  vi.advanceTimersByTime(1200);
  expect(at()).toBeLessThan(0);
  link.focus();
  vi.advanceTimersByTime(520);
  expect(Math.abs(at()-50)).toBeLessThan(3);
  ctrl.update({mode:'still',text:'Ready'});
  expect(host.textContent).toBe('Ready');
  expect(host.querySelector('[data-lit],svg')).toBeNull();
  ctrl.destroy();
});

it('opens the blades before the first letter and closes them without reversing the rotor',()=>{
  for(const edge of [.13,.2,.235]){
    const at=(x:number)=>aperturePose(x,edge);
    expect(at(0)).toEqual({charge:0,turn:0});
    expect(at(1)).toEqual({charge:0,turn:1});
    expect(at(.92*edge).charge).toBe(1);
    expect(at(edge).charge).toBeGreaterThan(.97);
    expect(at(.6).charge).toBe(0);
    expect(at(.5).turn).toBeGreaterThan(.75);
    for(let i=1;i<=100;i++)expect(at(i/100).turn).toBeGreaterThan(at((i-1)/100).turn);
  }
});

it('retains the rotor angle through rest and reverses the light on alternate passes',()=>{
  vi.useFakeTimers();
  const host=document.body.appendChild(document.createElement('div'));
  const ctrl=mount(host,{duration:1000,direction:'bounce',rest:300,turn:80,pulse:14});
  const svg=host.querySelector<SVGElement>('.st-mark')!;
  const rotor=svg.querySelector('g')!;
  const label=host.querySelector<HTMLElement>('.st-label')!;
  const open=()=>parseFloat(svg.style.getPropertyValue('--st-open'));
  expect(open()).toBe(0);
  vi.advanceTimersByTime(240);
  expect(open()).toBeGreaterThan(13);
  vi.advanceTimersByTime(820);
  expect(rotor.getAttribute('transform')).toBe('rotate(80.000 32 32)');
  expect(open()).toBe(0);
  expect(label.style.getPropertyValue('--st-beam')).toBe(reflection(defaults,-1));
  vi.advanceTimersByTime(280);
  expect(rotor.getAttribute('transform')).toBe('rotate(80.000 32 32)');
  vi.advanceTimersByTime(800);
  expect(open()).toBeGreaterThan(12);
  vi.advanceTimersByTime(300);
  expect(open()).toBe(0);
  expect(rotor.getAttribute('transform')).toBe('rotate(160.000 32 32)');
  ctrl.destroy();
});

it('removes the second highlight when its intensity is zero or Soft is selected',()=>{
  for(const direction of [1,-1]){
    expect(reflection(defaults,direction)).toContain('--st-return');
    expect(reflection({...defaults,echo:0},direction)).not.toContain('--st-return');
    expect(reflection({...defaults,finish:'soft'},direction)).not.toContain('--st-return');
  }
});

it('switches to solid text on preference changes without polling media during frames',()=>{
  vi.useFakeTimers();
  const media=new EventTarget();
  let reduce=false;
  const matches=vi.fn(()=>reduce);
  Object.defineProperty(media,'matches',{get:matches});
  vi.stubGlobal('matchMedia',(query:string)=>query.includes('reduced-motion')?media:undefined);
  const host=document.body.appendChild(document.createElement('div'));
  const ctrl=mount(host);
  const lit=()=>host.firstElementChild!.hasAttribute('data-lit');
  expect(lit()).toBe(true);
  matches.mockClear();
  vi.advanceTimersByTime(300);
  expect(matches).not.toHaveBeenCalled();
  reduce=true;
  media.dispatchEvent(new Event('change'));
  expect(lit()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
  reduce=false;
  media.dispatchEvent(new Event('change'));
  expect(lit()).toBe(true);
  ctrl.destroy();
  matches.mockClear();
  media.dispatchEvent(new Event('change'));
  expect(matches).not.toHaveBeenCalled();
});

it('keeps all speed curves reversible even at maximum timing bias',()=>{
  for(const curve of ['balanced','early','late','glide','linear'] as const){
    for(const bias of [-70,0,70]){
      const at=(t:number)=>progress(t,100,curve,bias);
      expect(at(0)).toBeCloseTo(0);
      expect(at(1)).toBeCloseTo(1);
      for(let i=1;i<=100;i++)expect(at(i/100)).toBeGreaterThan(at((i-1)/100));
    }
  }
});

it('samples the light and iris independently on an alternate return pass',()=>{
  vi.useFakeTimers();
  const host=document.body.appendChild(document.createElement('div'));
  const ctrl=mount(host,{curve:'linear',spinCurve:'linear',direction:'bounce',turn:80,startAngle:22});
  const rotor=host.querySelector('.st-mark g')!;
  const label=host.querySelector<HTMLElement>('.st-label')!;
  ctrl.seek(.25,1);
  expect(rotor.getAttribute('transform')).toBe('rotate(122.000 32 32)');
  const position=label.style.getPropertyValue('--st-at');
  ctrl.update({spin:'follow'});
  ctrl.seek(.25,1);
  expect(rotor.getAttribute('transform')).toBe('rotate(82.000 32 32)');
  expect(label.style.getPropertyValue('--st-at')).toBe(position);
  ctrl.update({spin:'counter',turn:100,spread:62,edgeFade:80});
  ctrl.seek(.5);
  expect(rotor.getAttribute('transform')).toBe('rotate(-28.000 32 32)');
  expect(label.style.getPropertyValue('--st-at')).toBe('50.000%');
  expect(label.style.getPropertyValue('--st-reach')).toBe('31.080%');
  expect(vi.getTimerCount()).toBe(0);
  ctrl.resume();
  vi.advanceTimersByTime(310);
  expect(parseFloat(label.style.getPropertyValue('--st-at'))).toBeGreaterThan(50);
  ctrl.destroy();
});

it('retimes the opening and closes cleanly for the widest beam and longest hold',()=>{
  const settings=resolveSettings({opening:20,dwell:20,closing:65,peak:225});
  const pose=(t:number)=>aperturePose(t,.313,settings);
  expect(pose(.55).charge).toBe(0);
  expect(pose(.71).charge).toBe(1);
  expect(pose(.9).charge).toBe(1);
  expect(pose(1).charge).toBe(0);
});

it('updates live without replacing the letters or freezing the clock on slider input',()=>{
  vi.useFakeTimers();
  const host=document.body.appendChild(document.createElement('div'));
  const ctrl=mount(host,{duration:1000});
  const label=host.querySelector<HTMLElement>('.st-label')!;
  for(let i=0;i<30;i++){
    ctrl.update({pulse:i,swing:i,offset:40+i,glint:i});
    vi.advanceTimersByTime(16);
  }
  expect(host.querySelector('.st-label')).toBe(label);
  expect(parseFloat(label.style.getPropertyValue('--st-at'))).toBeGreaterThan(35);
  ctrl.update({text:'Ready',blades:16});
  expect(host.querySelector('[data-lit] .st-label')?.textContent).toBe('Ready');
  expect(host.querySelectorAll('.st-mark path')).toHaveLength(16);
  ctrl.destroy();
});
