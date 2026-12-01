// @vitest-environment jsdom
import {describe,expect,it} from 'vitest';
import {mount,render,resolveSettings} from './src/core';

describe('Patch Panel',()=>{
  it('opens on the eight branching routes with two concentric rings',()=>{
    const container=document.createElement('div');
    container.innerHTML=render();
    expect(container.querySelectorAll('.pp-board .pp-badge')).toHaveLength(9);
    expect(container.querySelectorAll('.pp-ring')).toHaveLength(2);
    expect(container.querySelectorAll('.pp-pulse')).toHaveLength(8);
    expect(container.querySelector('.pp-pulse')?.getAttribute('d')).toBe('M220 180L300 180C400 180 430 250 500 250');
    expect(container.querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
  });
  it('draws the selected signal directions along the same connections in both layouts',()=>{
    const host=document.createElement('div');
    for(const layout of ['branch','columns']){
      for(const direction of ['inward','outward','both']){
        host.innerHTML=render({layout,signalDirection:direction});
        const pulses=Array.from(host.querySelectorAll('.pp-pulse'));
        const outgoing=pulses.filter(path=>path.getAttribute('d')?.startsWith('M500 250C'));
        expect(outgoing.length).toBe(direction==='inward'?0:8);
        expect(pulses.length-outgoing.length).toBe(direction==='outward'?0:8);
      }
    }
  });
  it('sizes each group of logos independently of the badge circles',()=>{
    const host=document.createElement('div');
    function measure(hubLogoScale:number,outerLogoScale:number){
      host.innerHTML=render({hubLogoScale,outerLogoScale});
      const width=(selector:string)=>Number(host.querySelector(selector)!.getAttribute('width'));
      return [width('.pp-hub ~ g > svg'),width('.pp-badge + svg'),Number(host.querySelector('.pp-hub')!.getAttribute('r'))];
    }
    const [hub,outer,radius]=measure(100,100);
    expect(measure(50,100)).toEqual([hub/2,outer,radius]);
    expect(measure(100,50)).toEqual([hub,outer/2,radius]);
  });
  it('switches layout and retains that choice when a palette control changes',()=>{
    const host=document.createElement('div');
    const instance=mount(host);
    const second=host.querySelector<HTMLButtonElement>('button[data-layout=columns]')!;
    second.click();
    expect(second.getAttribute('aria-pressed')).toBe('true');
    instance.update({ground:'#ffffff'});
    expect(host.querySelector('.pp-pulse')?.getAttribute('d')).toBe('M250 100L350 100C420 100 450 250 500 250');
    instance.pause();
    expect(host.querySelector('.pp-stage')?.getAttribute('data-running')).toBe('false');
    instance.destroy();
    expect(host.innerHTML).toBe('');
  });
  it('accepts uploaded, hosted and local artwork and escapes labels',()=>{
    for(const hubImage of ['blob:http://localhost/item','https://example.org/icon.png?v=2&x=3','./mark.png','data:image/png;base64,eA==']){
      const container=document.createElement('div');
      container.innerHTML=render({hubImage,branchLabel:'<Signal>'});
      expect(container.querySelector('image')?.getAttribute('href')).toBe(hubImage);
      expect(container.querySelector('button')?.textContent).toBe('<Signal>');
    }
    expect(resolveSettings({hubImage:'javascript:alert(1)',ground:'red',nodeSize:1000})).toMatchObject({hubImage:'',ground:'#171717',nodeSize:96});
  });
});
