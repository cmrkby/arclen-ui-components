import {describe,expect,it} from 'vitest';
import {defaults,render,resolveSettings} from '../src/core';
import {waveBufferSize} from '../src/core/wave';
import manifest from '../component.json';
describe('Chromatic Wave',()=>{
 it('keeps small wave fields native and scales desktop and portrait fields proportionally',()=>{
  expect(waveBufferSize(320,320)).toEqual([320,320]);
  for(const [width,height] of [[1440,900],[390,844],[3840,2160]]){
   const [w,h]=waveBufferSize(width,height);
   expect(w*h).toBeLessThanOrEqual(160_000);
   expect(Math.abs(w-(width/height)*h)).toBeLessThan(2);
  }
 });
 it('offers all eight palettes',()=>{expect(manifest.previews).toHaveLength(8);});
 it('provides the default two-colour background before hydration',()=>{expect(render()).toContain(defaults.wave);expect(render()).toContain(defaults.highlight);});
 it('preserves a frozen frame for installation',()=>{expect(resolveSettings({phase:4.32,frozen:true,speed:-2})).toMatchObject({phase:4.32,frozen:true,speed:0});});
});
