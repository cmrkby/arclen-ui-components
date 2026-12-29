// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {defaults,mount,render,resolveSettings} from './src/core';
import {advance,createLight,emit} from './src/core/motion';
import manifest from './component.json';

afterEach(()=>{
  vi.restoreAllMocks();vi.unstubAllGlobals();
  document.body.replaceChildren();
});
function host(){
  const el=document.createElement('div');
  document.body.append(el);return el;
}
it('keeps Cinder as the default and validates each look',()=>{
  expect(manifest.previews[0].name).toBe('Cinder');
  expect(resolveSettings(manifest.previews[0].settings)).toEqual(defaults);
  for(const look of manifest.previews)expect(resolveSettings(look.settings)).toMatchObject(look.settings);
});
it('clamps, snaps, and ignores non-finite and unexpected options',()=>{
  expect(resolveSettings({height:-1,pitch:4.13,light:Infinity,power:910,icon:'constructor',disabled:'yes'}))
    .toEqual({...defaults,height:44,pitch:4.25,power:120});
  expect(resolveSettings(null)).toEqual(defaults);
});
it('renders an escaped label and rejects injected colours or font rules',()=>{
  const el=host();
  el.innerHTML=render({label:'<em>Hello</em> & bye',base:'red;background:url(evil)',googleFont:'"; color:red'});
  expect(el.querySelector('em')).toBeNull();
  expect(el.querySelector('button')?.textContent).toBe('<em>Hello</em> & bye');
  expect(el.innerHTML).not.toMatch(/evil|color:red/);
  expect(el.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true');
});
it('keeps a real enabled button and focus across changes with no canvas',()=>{
  const el=host(),api=mount(el,{label:'Save'});
  const b=el.querySelector('button')!,onClick=vi.fn();
  b.addEventListener('click',onClick);b.focus();
  api.update({icon:'none',height:52});expect(document.activeElement).toBe(b);
  expect(b.textContent).toBe('Save');expect(b.querySelector('svg')).toBeNull();
  b.click();api.update({disabled:true});b.click();expect(onClick).toHaveBeenCalledOnce();
  api.destroy();api.update({label:'After'});expect(b.textContent).toBe('Save');
});
it('uses native keyboard activation and cancels interrupted presses',()=>{
  const el=host(),api=mount(el);
  const b=el.querySelector('button')!;
  const key=(type:string)=>b.dispatchEvent(new KeyboardEvent(type,{key:' ',cancelable:true}));
  expect(key('keydown')).toBe(true);expect(b.hasAttribute('data-held')).toBe(true);
  api.pause();expect(b.hasAttribute('data-held')).toBe(false);
  key('keydown');expect(b.hasAttribute('data-held')).toBe(false);
  api.resume();key('keydown');key('keyup');expect(b.hasAttribute('data-held')).toBe(false);
  api.destroy();key('keydown');expect(b.hasAttribute('data-held')).toBe(false);
});
it('renders a still surface in reduced motion and stops on visibility changes',()=>{
  let intersect:(v:{isIntersecting:boolean}[])=>void=()=>{};
  vi.stubGlobal('IntersectionObserver',class {
    constructor(cb:typeof intersect){intersect=cb}
    observe(){} disconnect(){}
  });
  vi.stubGlobal('CanvasRenderingContext2D',class {});
  const gradient={addColorStop:vi.fn()};
  const ctx=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{get:(target,k)=>Reflect.get(target,k)??(()=>{})});
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLElement.prototype,'offsetWidth','get').mockReturnValue(280);
  vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockReturnValue(80);
  const frame=vi.spyOn(window,'requestAnimationFrame').mockReturnValue(12);
  const cancel=vi.spyOn(window,'cancelAnimationFrame');
  const reduce=Object.assign(new EventTarget(),{matches:true});
  vi.stubGlobal('matchMedia',(q:string)=>q.includes('reduced-motion')?reduce:Object.assign(new EventTarget(),{matches:false}));
  const el=host(),api=mount(el);
  expect(el.querySelector('[data-painted]')).toBeTruthy();
  api.replay();expect(frame).not.toHaveBeenCalled();
  reduce.matches=false;reduce.dispatchEvent(new Event('change'));expect(frame).toHaveBeenCalledOnce();
  intersect([{isIntersecting:false}]);expect(cancel).toHaveBeenCalledWith(12);
  api.replay();expect(frame).toHaveBeenCalledOnce();
  intersect([{isIntersecting:true}]);expect(frame).toHaveBeenCalledTimes(2);
  api.destroy();expect(cancel).toHaveBeenCalledTimes(2);
});
it('leaves a second instance alone on teardown and cleans up optional fonts',()=>{
  const a=host(),b=host(),first=mount(a,{googleFont:'DM Sans'}),second=mount(b,{icon:'none'});
  expect(document.querySelector('link[data-family="DM Sans"]')).toBeTruthy();
  first.destroy();first.destroy();
  expect(document.querySelector('link[data-family="DM Sans"]')).toBeNull();
  second.update({label:'Continue'});expect(b.textContent).toBe('Continue');
  expect(b.querySelector('svg')).toBeNull();second.destroy();
});
it('uses the soft light, original follow time and single ripple by default',()=>{
  expect(defaults).toMatchObject({sculpted:false,travel:3,response:105});
  const p=createLight();
  advance(p,defaults,16,100,40,true,true);
  expect(p.x).toBeCloseTo(100*(1-Math.exp(-16/105)));
  expect(p.hover).toBeCloseTo(1-Math.exp(-16/80));
  expect(p.hold).toBeCloseTo(1-Math.exp(-16/70));
  emit(p,defaults);emit(p,defaults);
  expect(p.speed).toBe(0);
  expect(p.waves).toHaveLength(1);
  for(let i=0;i<70;i++)advance(p,defaults,16,100,40,false,false);
  expect(advance(p,defaults,16,100,40,false,false)).toBe(false);
});
it('switches the finish in place and restores the original markup on reset',()=>{
  const el=host(),api=mount(el),button=el.querySelector('button')!;
  button.focus();
  expect(button.hasAttribute('data-sculpted')).toBe(false);
  api.update({sculpted:true});
  expect(button.hasAttribute('data-sculpted')).toBe(true);
  expect(render({sculpted:true})).toContain('data-sculpted');
  api.update(defaults);
  expect(button.hasAttribute('data-sculpted')).toBe(false);
  expect(document.activeElement).toBe(button);
  api.destroy();
});
const sculpted=resolveSettings({sculpted:true});
it('keeps the same press and return over different display refresh rates',()=>{
  const sample=(hz:number)=>{
    const p=createLight(),frames=hz/5,dt=1000/hz;
    for(let i=0;i<frames;i++)advance(p,sculpted,dt,120,36,true,true);
    const down=p.depth;
    emit(p,sculpted);
    for(let i=0;i<frames/2;i++)advance(p,sculpted,dt,120,36,true,false);
    return [down,p.depth,p.speed,p.x,p.hover,p.waves[0].age];
  };
  const run=sample(60);
  expect(run[0]).toBeGreaterThan(.98);
  expect(run[1]).toBeLessThan(0);
  expect(run[1]).toBeGreaterThan(-.12);
  sample(120).forEach((v,i)=>expect(v).toBeCloseTo(run[i],7));
});
it('keeps the first contact fixed and bounds overlapping release waves',()=>{
  const p=createLight();
  p.originX=51;p.originY=15;
  emit(p,sculpted);
  advance(p,sculpted,48,225,45,true,false);
  expect(p.depth).toBeGreaterThan(.45);
  p.originX=225;p.originY=45;
  emit(p,sculpted);
  expect(p.waves[0]).toMatchObject({x:51,y:15});
  expect(p.waves[0].age).toBeGreaterThan(0);
  expect(p.waves[1]).toMatchObject({x:225,y:45,age:0});
  for(let i=0;i<10;i++)emit(p,sculpted);
  expect(p.waves).toHaveLength(2);
  for(let i=0;i<110;i++)advance(p,sculpted,16,0,0,false,false);
  expect(p.waves).toHaveLength(0);
  expect(p).toMatchObject({depth:0,speed:0,hover:0,hold:0});
  expect(advance(p,sculpted,16,0,0,false,false)).toBe(false);
});
it('supports direct tracking, no release wave and a return without overshoot',()=>{
  const p=createLight(),s=resolveSettings({sculpted:true,response:0,wave:false,rebound:0});
  advance(p,s,32,41,47,true,true);
  expect(p).toMatchObject({x:41,y:47,tailX:41,tailY:47});
  emit(p,s);
  expect(p.waves).toHaveLength(0);
  for(let i=0;i<64;i++){
    advance(p,s,16,41,47,false,false);
    expect(p.depth).toBeGreaterThanOrEqual(0);
  }
  expect(p.depth).toBe(0);
});
