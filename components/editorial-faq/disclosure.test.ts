// @vitest-environment jsdom
import {expect,it} from 'vitest';
import {defaults,mount,render,resolveSettings} from './src/core';
import manifest from './component.json';

const bare=manifest.previews.find(item=>item.name==='Bare')!.settings;
function fixture(input:unknown={}){
 const host=document.createElement('div');
 document.body.append(host);
 host.innerHTML=render();
 const api=mount(host,input);
 const buttons=()=>[...host.querySelectorAll('button')];
 const open=()=>buttons().map(b=>b.getAttribute('aria-expanded')==='true');
 return {host,buttons,open,api,cleanup(){api.destroy();host.remove()}};
}
it('shares the existing settings contract and supports every preset without media',()=>{
 expect(resolveSettings()).toEqual(defaults);
 expect(defaults).toMatchObject(bare);
 for(const look of manifest.previews){
  expect(resolveSettings(look.settings)).toMatchObject(look.settings);
  expect(render(look.settings)).not.toMatch(/<input|<img|<video|<canvas/);
 }
 expect(resolveSettings({...bare,titles:['Test?'],descriptions:['First\nSecond']})).toMatchObject({titles:['Test?'],descriptions:['First\nSecond'],numbered:false});
 expect(resolveSettings({theme:'light'})).toMatchObject({ink:'#202020',accent:'#202020'});
 expect(resolveSettings({ink:'red;background:blue',duration:0,indicator:'x',row:1000})).toMatchObject({ink:defaults.ink,duration:100,indicator:'cross',row:44});
 expect(render({heading:'<svg onload="alert()"/>'})).not.toContain('<svg');
});
it('keeps a configured light palette on first render and after resolving it again',()=>{
 const previous={...defaults};
 const installed={theme:'light' as const,ground:'#dbeafe',ink:'#243048',accent:'#134599',followTheme:false};
 try{
  Object.assign(defaults,installed);
  expect(resolveSettings()).toMatchObject(installed);
  expect(render(resolveSettings())).toContain(installed.ground);
 }finally{Object.assign(defaults,previous)}
});
it('keeps keyboard focus, pairs and open rows when the appearance changes',()=>{
 const f=fixture({...manifest.previews.find(p=>p.name==='Editorial')!.settings,multiple:true});
 try{
  const buttons=f.buttons();
  buttons[0].focus();
  for(const [key,i] of [['ArrowUp',4],['Home',0],['End',4],['ArrowDown',0]] as const){
   document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
   expect(document.activeElement).toBe(buttons[i]);
  }
  buttons[1].click();buttons[1].focus();
  f.api.update({...bare,multiple:true});
  expect(document.activeElement).toBe(buttons[1]);
  expect(f.open()).toEqual([true,true,false,false,false]);
  f.api.update(bare);
  expect(f.open()).toEqual([false,true,false,false,false]);
  f.api.update({...bare,initialOpen:-1});
  expect(f.open().some(Boolean)).toBe(false);
  for(const b of f.buttons()){
   const answer=document.getElementById(b.getAttribute('aria-controls')!)!;
   expect(answer.getAttribute('aria-labelledby')).toBe(b.id);
   expect(answer.hidden).toBe(true);
  }
 }finally{f.cleanup()}
});
it('reverses at the visible fraction and settles both panels on pause',()=>{
 const f=fixture(bare);
 try{
  const starts:string[]=[],durations:number[]=[],cancelled:boolean[]=[];
  for(const panel of f.host.querySelectorAll<HTMLElement>('.efq-answer')){
   panel.animate=(frames,options)=>{
    const i=starts.push(String((frames as Keyframe[])[0].gridTemplateRows))-1;
    durations.push(Number((options as KeyframeAnimationOptions).duration));cancelled.push(false);
    return {effect:{getComputedTiming:()=>({progress:.25})},cancel(){cancelled[i]=true}} as unknown as Animation;
   };
  }
  f.buttons()[1].click();f.buttons()[0].click();
  expect(starts).toEqual(['1fr','0fr','0.75fr','0.25fr']);
  expect(durations).toEqual([300,300,150,150]);
  expect(cancelled).toEqual([true,true,false,false]);
  f.api.pause();
  expect(cancelled.every(Boolean)).toBe(true);
  expect(f.open()).toEqual([true,false,false,false,false]);
  f.buttons()[0].click();
  expect(starts).toHaveLength(4);
  f.api.resume();
  f.api.update({motionScale:0});f.buttons()[1].click();
  expect(starts).toHaveLength(4);
  f.api.destroy();
  expect(f.host.querySelector('.efq-answer[hidden]')).toBeNull();
  expect(f.buttons().every(b=>b.disabled)).toBe(true);
 }finally{f.cleanup()}
});
