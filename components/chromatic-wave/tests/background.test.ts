import {describe,expect,it} from 'vitest';
import {defaults,render,resolveSettings} from '../src/core';
import manifest from '../component.json';
describe('Chromatic Wave',()=>{
 it('offers all eight palettes',()=>{expect(manifest.previews).toHaveLength(8);});
 it('provides the default two-colour background before hydration',()=>{expect(render()).toContain(defaults.wave);expect(render()).toContain(defaults.highlight);});
 it('preserves a frozen frame for installation',()=>{expect(resolveSettings({phase:4.32,frozen:true,speed:-2})).toMatchObject({phase:4.32,frozen:true,speed:0});});
});
