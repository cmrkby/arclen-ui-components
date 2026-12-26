// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { defaults, mount, render, resolveSettings } from './src/core';
import { at, keyValue, marks, release } from './src/core/settings';

afterEach(()=>{document.body.replaceChildren();vi.unstubAllGlobals();vi.restoreAllMocks();});
it('bounds settings and escapes markup',()=>{
  expect(resolveSettings({bars:Infinity,height:NaN,variant:'oops',accent:'red;position:absolute'})).toEqual(defaults);
  expect(resolveSettings({min:2,max:1,step:0,bars:800,value:-4})).toMatchObject({min:2,max:3,value:2,step:.01,bars:121});
  expect(render({label:'<script>',name:'" onfocus="bad'})).not.toMatch(/<script| onfocus="/);
  expect(render()).toContain('type="range"');
  expect(render()).toContain('data-style="inline"');
});
it('keeps endpoints reachable with a short final step',()=>{
  const s=resolveSettings({min:-1,max:1,step:.3});
  expect(at(s,1)).toBe(1);
  expect(keyValue(s,1,'ArrowLeft')).toBe(.8);
  expect(keyValue(s,.8,'ArrowRight')).toBe(1);
  expect(keyValue(s,-.7,'ArrowUp')).toBe(-.4);
  expect(marks(s)).toEqual([-1,-.7,-.4,-.1,.2,.5,.8,1]);
});
it('separates snapping and keyboard precision',()=>{
  const s=resolveSettings();
  expect(release(s,.537)).toBe(50);
  expect(release(resolveSettings({variant:'wake'}),.537)).toBe(54);
  expect(keyValue(s,50,'ArrowRight')).toBe(51);
  expect(keyValue(s,50,'PageUp')).toBe(60);
  expect(keyValue(s,50,'Tab')).toBeNull();
});
it('updates and resets a named form control, and removes listeners',async()=>{
  vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()}));
  const form=document.createElement('form'),host=document.createElement('div');
  document.body.append(form);form.append(host);
  const events:string[]=[];
  for(const type of ['input','change'])form.addEventListener(type,()=>events.push(type));
  const api=mount(host,{variant:'inline',step:.25});
  const input=host.querySelector('input')!;
  const read=()=>new FormData(form).get('volume');
  const key=(key:string)=>input.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
  api.pause();key('ArrowRight');
  expect(read()).toBe('64.25');
  expect(events).toEqual(['input','change']);
  key('End');key('Home');
  expect(read()).toBe('0');
  form.reset();await Promise.resolve();expect(read()).toBe('64');
  api.resume();api.update({value:12.25});
  input.value='44.73';input.dispatchEvent(new Event('input',{bubbles:true}));
  expect(read()).toBe('44.75');
  api.update({icon:'none'});expect(read()).toBe('44.75');
  form.reset();await Promise.resolve();expect(read()).toBe('12.25');
  api.update({disabled:true});expect(read()).toBeNull();
  api.destroy();expect(host.childElementCount).toBe(0);
  key('End');expect(input.value).toBe('44.75');
});
it('rounds decimal ties and permits unitless values and sparse ranges',()=>{
  const s=resolveSettings({min:0,max:1,step:.01,unit:''});
  expect(at(s,.145)).toBe(.15);
  expect(s.unit).toBe('');
  expect(marks(resolveSettings({min:0,max:1}))).toEqual([0,1]);
});
it('commits once per pointer drag and rolls cancelled gestures back',()=>{
  const form=document.createElement('form'),host=document.createElement('div');
  document.body.append(form);form.append(host);
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(218);
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue(new DOMRect(0,0,218,56));
  const api=mount(host,{variant:'inline'});
  api.pause();
  const target=host.querySelector<HTMLElement>('.asl-control')!;
  const commits=vi.fn();
  form.addEventListener('change',commits);
  const send=(type:string,x:number)=>target.dispatchEvent(Object.assign(
    new MouseEvent(type,{clientX:x,bubbles:true,cancelable:true}),{pointerId:1}
  ));
  const read=()=>new FormData(form).get('volume');
  const root=host.querySelector('.aui-scale-sliders')!;
  send('pointerdown',100);
  expect(root.hasAttribute('data-dragging')).toBe(true);
  send('pointermove',144);send('pointerup',144);
  expect(root.hasAttribute('data-dragging')).toBe(false);
  expect(commits).toHaveBeenCalledTimes(1);
  const saved=read();
  expect(saved).toBe('70');
  send('pointerdown',150);send('pointermove',0);send('pointercancel',0);
  expect(root.hasAttribute('data-dragging')).toBe(false);
  expect(read()).toBe(saved);
  expect(commits).toHaveBeenCalledTimes(1);
  api.destroy();
});

it('scales the Wake corner radius with the bars and keeps a slim marker at rest',()=>{
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(392);
  const host=document.createElement('div');
  const api=mount(host,{variant:'wake'});
  const radius=()=>parseFloat(host.querySelector<HTMLElement>('.asl-face')!.style.getPropertyValue('--asl-round'));
  expect(host.querySelectorAll('.asl-bars b')).toHaveLength(49);
  expect(radius()).toBeCloseTo(1.8352);
  expect(host.querySelector<HTMLElement>('.asl-pin')!.style.height).toBe('18px');
  api.update({round:0});
  expect(radius()).toBe(0);
  api.destroy();
});

it('retains separate marker widths and heights when switching styles',()=>{
  const host=document.createElement('div');
  const api=mount(host,{variant:'inline'});
  const read=()=>{
    const style=host.querySelector<HTMLElement>('.aui-scale-sliders')!.style;
    return [style.getPropertyValue('--asl-height'),style.getPropertyValue('--asl-thumb')];
  };
  expect(read()).toEqual(['54px','3px']);
  expect(host.querySelectorAll('[data-middle]')).toHaveLength(1);
  api.update({inlineHeight:60,inlineThumb:4,stops:10});
  expect(read()).toEqual(['60px','4px']);
  expect(host.querySelector('[data-middle]')).toBeNull();
  api.update({variant:'wake'});
  expect(read()).toEqual(['50px','2px']);
  api.update({variant:'inline'});
  expect(read()).toEqual(['60px','4px']);
  api.destroy();
});

it('respects shared dimensions passed by existing Inline hosts',()=>{
  expect(resolveSettings({height:NaN,thumb:Infinity})).toEqual(defaults);
  expect(resolveSettings({variant:'inline',height:48,thumb:5})).toMatchObject({inlineHeight:48,inlineThumb:5});
  expect(resolveSettings({variant:'inline',height:48,thumb:5,inlineHeight:52,inlineThumb:3}))
    .toMatchObject({inlineHeight:52,inlineThumb:3});
});

function inlineDrag(value:number,snap:'never'|'auto') {
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(392);
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue(new DOMRect(0,0,392,80));
  const host=document.createElement('div');
  document.body.append(host);
  const api=mount(host,{variant:'inline',value,snap,glide:0});
  api.pause();
  const control=host.querySelector<HTMLElement>('.asl-control')!;
  const send=(type:string,clientX:number)=>{
    control.dispatchEvent(Object.assign(new MouseEvent(type,{clientX,bubbles:true}),{pointerId:1}));
    return host.querySelector('input')!.valueAsNumber;
  };
  return {send, destroy:api.destroy};
}

it('reaches both limits before release and responds when reversing in the rounded ends',()=>{
  const {send,destroy}=inlineDrag(90,'never');
  // The marker is at 344px. Grab its right side over the percentage.
  expect(send('pointerdown',349)).toBe(90);
  expect(send('pointermove',381)).toBe(100);
  expect(send('pointermove',410)).toBe(100);
  expect(send('pointermove',383)).toBeLessThan(100);
  expect(send('pointerup',391)).toBe(100);
  expect(send('pointerdown',391)).toBe(100);
  expect(send('pointermove',383)).toBeLessThan(100);
  expect(send('pointermove',1)).toBe(0);
  expect(send('pointermove',9)).toBeGreaterThan(0);
  expect(send('pointerup',0)).toBe(0);
  destroy();
});

it('snaps at the pointer after an off-centre grab over the readout',()=>{
  const {send,destroy}=inlineDrag(100,'auto');
  expect(send('pointerdown',375)).toBe(100);
  expect(send('pointermove',361)).toBe(95);
  expect(send('pointerup',361)).toBe(90);
  expect(send('pointerdown',349)).toBe(90);
  expect(send('pointerup',391)).toBe(100);
  destroy();
});

it('keeps formatted words, accessible feedback and numeric submission in sync',()=>{
  const form=document.createElement('form'),host=document.createElement('div');
  document.body.append(form); form.append(host);
  const api=mount(host,{variant:'inline',label:'Tone',name:'tone',format:'words',min:-4,max:4,step:.25,value:0,
    lowLabel:'<Soft>',middleLabel:'Balanced',highLabel:'Bold',showLabel:false,icon:'none',stops:3});
  api.pause();
  const input=host.querySelector('input')!;
  const read=()=>host.querySelector('.asl-read')!.textContent;
  expect(input.getAttribute('aria-label')).toBe('Tone');
  expect(read()).toBe('Balanced');
  input.dispatchEvent(new KeyboardEvent('keydown',{key:'Home'}));
  expect(read()).toBe('<Soft>');
  expect(host.querySelector('soft')).toBeNull();
  expect(input.getAttribute('aria-valuetext')).toBe('<Soft>, -4');
  input.dispatchEvent(new KeyboardEvent('keydown',{key:'End'}));
  expect(read()).toBe('Bold');
  expect(new FormData(form).get('tone')).toBe('4');
  api.update({format:'signed',digits:'two',unit:'EV',value:1.5});
  expect(read()).toBe('+1.50EV');
  expect(new FormData(form).get('tone')).toBe('1.5');
  api.update({digits:'one',value:-1.25});
  expect(read()).toBe('-1.25EV');
  api.destroy();
});

it('keeps separate marker treatments and respects scale and tick switches',()=>{
  const host=document.createElement('div');
  const api=mount(host,{variant:'inline',inlineOpacity:56,inlineTone:'accent',inlineRound:0,midpoint:false,shade:false,
    wakeTone:'ink',wakeOpacity:95,wakeLength:150,scaleDetail:'ends'});
  const root=()=>host.querySelector<HTMLElement>('.aui-scale-sliders')!;
  expect(root().hasAttribute('data-neutral')).toBe(false);
  expect(root().hasAttribute('data-flat')).toBe(true);
  expect(root().hasAttribute('data-tiny')).toBe(true);
  expect(root().style.getPropertyValue('--asl-tip')).toBe('0px');
  expect(root().style.getPropertyValue('--asl-pin-opacity')).toBe('0.56');
  expect(host.querySelector('[data-middle]')).toBeNull();
  api.update({variant:'wake'});
  expect(root().hasAttribute('data-neutral')).toBe(true);
  expect(root().style.getPropertyValue('--asl-pin-opacity')).toBe('0.95');
  expect(root().querySelector<HTMLElement>('.asl-pin')!.style.height).toBe('27px');
  api.update({variant:'inline',ticks:false});
  expect(root().style.getPropertyValue('--asl-pin-opacity')).toBe('0.56');
  expect(root().querySelectorAll('.asl-stops i')).toHaveLength(0);
  api.destroy();
});

it('bounds motion and presentation controls and preserves half-pixel precision',()=>{
  expect(resolveSettings({rise:0,hoverReach:-1,dragReach:200,inlineTone:'x',rail:7.4,tickWidth:2.49})).toMatchObject({
    rise:5,hoverReach:0,dragReach:100,inlineTone:'auto',rail:7.5,tickWidth:2.5,
  });
});
