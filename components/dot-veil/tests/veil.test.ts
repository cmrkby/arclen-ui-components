// @vitest-environment jsdom
import {expect,it,vi} from 'vitest';
import {defaults,mount,render,resolveSettings,scenes,lightPresets,cursorPresets} from '../src/core';
import {painter} from '../src/core/light';
import {advance,createBeam} from '../src/core/beam';
import manifest from '../component.json';

it('keeps every preset stable and defaults to the first',()=>{
 for(const p of manifest.previews)expect(resolveSettings(p.settings)).toMatchObject(p.settings);
 expect(defaults).toMatchObject(manifest.previews[0].settings);
 expect(resolveSettings({speed:NaN,radius:Infinity,spacing:-1,offset:120,interactive:0,ground:'red'})).toEqual({...defaults,spacing:4,offset:100});
});
it('uses safe local colours, with a decorative fallback and no active controls',()=>{
 const html=render({accent:'#fe33bc',page:'"></div><img src=x>',glint:'url(https://x)'});
 expect(html).toContain('aria-hidden="true"');
 expect(html).toContain('#fe33bc');
 expect(html).not.toMatch(/img|url|button/);
 expect(resolveSettings({accent:'#dead00'}).followTheme).toBe(false);
});
it('keeps dot centres fixed as the field changes and the cursor moves',()=>{
 const canvas=document.createElement('canvas');
 const brush={beginPath(){},arc(){},fill(){}};
 const drawImage=vi.fn();
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(brush as unknown as CanvasRenderingContext2D);
 try{
  const draw=painter({canvas,drawImage,clearRect(){}} as unknown as CanvasRenderingContext2D,defaults,350,180);
  const cursor={...createBeam(),x:40,y:80,fromX:20,fromY:70};
  draw(0,cursor);
  const first=drawImage.mock.calls;
  drawImage.mockClear();
  draw(0,cursor);
  expect(drawImage).not.toHaveBeenCalled();
  draw(2,{...cursor,power:1});
  const last=drawImage.mock.calls;
  const centres=new Map(first.map(a=>[a.slice(5).join(','),a[1]]));
  expect(last.length).toBeGreaterThan(0);
  expect(last.every(a=>centres.has(a.slice(5).join(',')))).toBe(true);
  expect(last.some(a=>centres.get(a.slice(5).join(','))!==a[1])).toBe(true);
  drawImage.mockClear();
  const dense=painter({canvas,drawImage,clearRect(){}} as unknown as CanvasRenderingContext2D,{...defaults,spacing:4,size:88},350,180);
  dense(0,cursor);
  const count=drawImage.mock.calls.length;
  expect(count).toBeGreaterThan(500);
  dense(0,cursor);
  expect(drawImage).toHaveBeenCalledTimes(count*2);
 }finally{mock.mockRestore()}
});
it('updates only the intended instance without a 2D context and releases the host',()=>{
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null);
 const host=document.createElement('div'),other=host.cloneNode() as HTMLElement;
 const a=mount(host),b=mount(other);
 try{
  a.pause();a.update({spacing:12});a.update({accent:'#fedcab'});a.resume();
  expect(host.innerHTML).toContain('12px');
  expect(host.innerHTML).toContain('#fedcab');
  expect(other.innerHTML).not.toContain('#fedcab');
  a.destroy();a.update({spacing:16});a.replay();
  expect(host.childElementCount).toBe(0);
 }finally{a.destroy();b.destroy();mock.mockRestore()}
});

it('flushes a dense field once per changed frame, with a fallback when sampling is blocked',()=>{
 const canvas=document.createElement('canvas');
 const image=(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)});
 const sample=vi.fn((x:number,y:number,width:number,height:number)=>image(width,height));
 const brush={beginPath(){},arc(){},fill(){},getImageData:sample};
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(brush as unknown as CanvasRenderingContext2D);
 try{
  const putImageData=vi.fn(),drawImage=vi.fn();
  const ctx={canvas,createImageData:image,putImageData,drawImage,clearRect(){}} as unknown as CanvasRenderingContext2D;
  const beam=createBeam();
  const draw=painter(ctx,scenes.Tide,960,540);
  draw(0,beam);
  draw(0,beam);
  expect(putImageData).toHaveBeenCalledTimes(1);
  draw(.5,beam);
  expect(putImageData).toHaveBeenCalledTimes(2);
  expect(drawImage).not.toHaveBeenCalled();
  sample.mockImplementationOnce(()=>{throw new Error('Canvas readback disabled')});
  painter(ctx,scenes.Tide,960,540)(0,beam);
  expect(drawImage).toHaveBeenCalled();
  expect(putImageData).toHaveBeenCalledTimes(2);
 }finally{mock.mockRestore()}
});

it('catches up consistently at different refresh rates and settles after a reversal',()=>{
 const coarse=createBeam(),fine=createBeam();
 for(let i=0;i<3;i++)advance(coarse,120,40,true,32,88,540);
 for(let i=0;i<12;i++)advance(fine,120,40,true,8,88,540);
 expect(coarse.x).toBeCloseTo(fine.x,6);
 expect(coarse.vy).toBeCloseTo(fine.vy,6);
 expect(coarse.power).toBeCloseTo(fine.power,6);
 expect(coarse.x).toBeGreaterThan(110);
 const turn=coarse.x;
 advance(coarse,0,0,true,16,88,540);
 expect(coarse.fromX).toBe(turn);
 expect(coarse.x).toBeLessThan(turn);
 for(let i=0;i<80;i++){
  advance(coarse,0,0,true,16,88,540);
  expect(coarse.x).toBeGreaterThanOrEqual(0);
 }
 expect(advance(coarse,0,0,true,16,88,540)).toBe(false);
 expect(coarse).toMatchObject({x:0,y:0,motion:0,power:1});
 advance(coarse,75,42,true,16,0,0);
 expect(coarse).toMatchObject({x:75,y:42,vx:0,vy:0});
});

it('retains a corner in the afterglow, fades to black and leaves no chord on re-entry',()=>{
 const canvas=document.createElement('canvas'),pixels=new Map<string,number>();
 const brush={beginPath(){},arc(){},fill(){}};
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(brush as unknown as CanvasRenderingContext2D);
 try{
  const ctx={canvas,
   clearRect(x:number,y:number){pixels.delete(x+','+y)},
   drawImage(_:unknown,sx:number,sy:number,cell:number,_h:number,x:number,y:number){
    pixels.set(x+','+y,(sx+16*sy)/cell);
   }
  } as unknown as CanvasRenderingContext2D;
  const draw=painter(ctx,{...defaults,base:0,exposure:0,quiet:0,margin:0,spacing:8,offset:0,radius:32,strength:85},240,240);
  const beam={...createBeam(),x:40,y:40,power:1};
  const value=(x:number,y:number)=>pixels.get((x-3)+','+(y-3))??0;
  advance(beam,200,40,true,16,0,540);draw(0,beam);
  const peak=value(120,40);
  expect(peak).toBeGreaterThan(100);
  advance(beam,200,200,true,16,0,540);draw(0,beam);
  expect(value(120,40)).toBeGreaterThan(0);
  expect(value(120,40)).toBeLessThan(peak);
  expect(value(200,120)).toBeGreaterThan(0);
  expect(value(120,120)).toBe(0);
  for(let i=0;i<45;i++){
   advance(beam,0,0,false,16,0,540);draw(0,beam);
  }
  expect(pixels.size).toBe(0);
  expect(draw(0,beam)).toBe(false);
  advance(beam,40,40,true,16,0,0);draw(0,beam);
  expect(value(120,120)).toBe(0);
  expect(value(40,40)).toBeGreaterThan(0);
 }finally{mock.mockRestore()}
});

it('applies a scene as a complete reset and lets light and cursor patches mix in either order',()=>{
 expect(scenes.Silk).toEqual(defaults);
 for(const scene of Object.values(scenes)){
  expect(resolveSettings(scene,scenes.Sweep)).toEqual(scene);
  for(const light of Object.values(lightPresets))for(const cursor of Object.values(cursorPresets)){
   const mixed=resolveSettings(light,resolveSettings(cursor,scene));
   expect(mixed).toEqual(resolveSettings(cursor,resolveSettings(light,scene)));
   expect(mixed).toEqual({...scene,...light,...cursor});
  }
 }
 expect(render(scenes.Original)).toContain('data-bloom');
 expect(render(scenes.Silk)).not.toContain('data-bloom');
});
it('keeps Halo still and draws the silver edge entirely in the dots',()=>{
 expect(scenes.Halo).toMatchObject({profile:'arc',speed:0,flow:0,trail:0,response:0,bloom:0});
 expect(scenes.Halo.page).toBe(scenes.Halo.ground);
 expect(render(scenes.Halo)).not.toContain('data-bloom');
 expect(resolveSettings({profile:'arc'}).profile).toBe('arc');
});
it('tracks directly in Original and fades in place after leaving without a wake',()=>{
 const {response,trail,rise,release,speed,exposure}=scenes.Original;
 expect([speed,exposure,trail]).toEqual([0,0,0]);
 const beam=createBeam();
 const step=(inside:boolean)=>advance(beam,238,42,inside,16,response,trail,rise,release);
 step(true);
 expect(beam).toMatchObject({x:238,y:42,vx:0,vy:0});
 expect(beam.power).toBeGreaterThan(0);
 const lit=beam.power;
 expect(step(false)).toBe(true);
 expect(beam.power).toBeLessThan(lit);
 expect(beam.fromX).toBe(beam.x);
 for(let i=0;i<20;i++)step(false);
 expect(beam.power).toBe(0);
 expect(step(false)).toBe(false);
});

it('can light a stationary fold without moving it, and removes the reflection at zero strength',()=>{
 const canvas=document.createElement('canvas');
 const brush={beginPath(){},arc(){},fill(){}};
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(brush as unknown as CanvasRenderingContext2D);
 try{
  for(const sheen of [0,100]){
   const drawImage=vi.fn();
   const draw=painter({canvas,drawImage,clearRect(){}} as unknown as CanvasRenderingContext2D,{...defaults,sheen},360,180);
   const beam=createBeam();
   draw(0,beam,0);
   drawImage.mockClear();
   draw(0,beam,1.7);
   expect(drawImage.mock.calls.length>0).toBe(sheen!==0);
  }
 }finally{mock.mockRestore()}
});

it('keeps the default cursor below the hot highlight even on a fast pass',()=>{
 const canvas=document.createElement('canvas');
 const brush={beginPath(){},arc(){},fill(){}};
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(brush as unknown as CanvasRenderingContext2D);
 try{
  const levels:number[]=[];
  const ctx={canvas,clearRect(){},drawImage(_:unknown,x:number,y:number,cell:number){levels.push((x+16*y)/cell)}} as unknown as CanvasRenderingContext2D;
  const draw=painter(ctx,{...defaults,exposure:0,margin:0,quiet:0},280,160);
  const beam={...createBeam(),x:140,y:80,fromX:140,fromY:80,power:1};
  draw(0,beam);
  const resting=Math.max(...levels);
  expect(resting).toBeGreaterThan(80);
  draw(0,{...beam,motion:1});
  expect(Math.max(...levels)).toBeLessThan(168);
 }finally{mock.mockRestore()}
});

it('accepts the light shape separately from movement, colours and pointer settings',()=>{
 expect(resolveSettings({profile:'ribbon'},scenes.Tide)).toEqual({...scenes.Tide,profile:'ribbon'});
 expect(resolveSettings({profile:'unknown'},scenes.Tide)).toEqual(scenes.Tide);
 expect(resolveSettings({profile:null}).profile).toBe('drape');
});

it('limits flow to the shaped light and leaves each cursor preset alone',()=>{
 expect(resolveSettings({flow:-1}).flow).toBe(0);
 expect(resolveSettings({flow:101}).flow).toBe(100);
 expect(resolveSettings({flow:NaN},scenes.Tide)).toEqual(scenes.Tide);
 expect(scenes.Silk).toMatchObject({flow:80,strength:38,trail:390});
 expect(scenes.Tide).toMatchObject({flow:90,strength:28,trail:450});
 expect(scenes.Original.flow).toBe(0);
 expect(scenes.Sweep.flow).toBe(0);
 for(const cursor of Object.values(cursorPresets))expect(cursor).not.toHaveProperty('flow');
});

it('bends only Silk and Tide, with the same light at the same time on replay',()=>{
 const canvas=document.createElement('canvas');
 const brush={beginPath(){},arc(){},fill(){}};
 const mock=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(brush as unknown as CanvasRenderingContext2D);
 try{
  function frame(scene:typeof defaults,flow:number,phase:number){
   const dots:number[]=[];
   const ctx={canvas,clearRect(){},drawImage(_:unknown,x:number,y:number,cell:number){
    dots.push((x+16*y)/cell);
   }} as unknown as CanvasRenderingContext2D;
   painter(ctx,{...scene,flow},320,180)(phase,createBeam(),0);
   return dots;
  }
  for(const scene of [scenes.Silk,scenes.Tide]){
   const pose=frame(scene,scene.flow,.75);
   expect(pose).not.toEqual(frame(scene,0,.75));
   expect(pose).not.toEqual(frame(scene,scene.flow,1.25));
   expect(pose).toEqual(frame(scene,scene.flow,.75));
   const still={...scene,sway:0};
   expect(frame(still,100,.75)).toEqual(frame(still,0,.75));
  }
  for(const scene of [scenes.Original,scenes.Halo,scenes.Sweep]){
   expect(frame(scene,100,.75)).toEqual(frame(scene,0,.75));
  }
 }finally{mock.mockRestore()}
});
