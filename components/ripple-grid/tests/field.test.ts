// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mount,render,resolveSettings} from '../src/core';
import {createField,lattice} from '../src/core/field';
it('centres the grid for odd dimensions and bounds its sampling budget',()=>{
  expect(lattice(613,721,16)).toMatchObject({left:-21.5,top:-23.5});
  expect(lattice(1025,647,16)).toMatchObject({left:-23.5,top:-20.5});
  expect(lattice(1537,901,16)).toMatchObject({left:-23.5,top:-21.5});
  expect(lattice(5000,5000,8).spacing).toBeGreaterThan(8);
});
it('settles an impulse, clamps inputs and escapes badge text',()=>{
  const s=resolveSettings({spacing:-1,ink:'red;opacity:0'});
  expect(s.spacing).toBe(8);expect(s.ink).toBe('#bdbdbd');expect(s).toMatchObject({touchEchoes:3,echoes:1,hoverMode:'rings',pulseInk:'#bdbdbd',opacity:120,dotSize:70,terrain:150,edgeFade:70});
  expect(render({badgeLabel:'<go>'})).toContain('&lt;go&gt;');
  const f=createField(320,240,s);f.ring(110,130);
  for(let tick=0;tick<480;tick++)f.step(1/120,s);
  expect(f.moving).toBe(false);
});
it('supports updates and lifecycle without canvas',()=>{
  const context=vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null);
  const host=document.createElement('div');const c=mount(host);c.update({badge:false});expect(host.querySelector('button')!.hidden).toBe(true);
  c.pause();c.resume();c.destroy();expect(host.children.length).toBe(0);context.mockRestore();
});
