// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {fadeProgress,mount,render,resolveSettings,wordPosition} from './src/core';
describe('Oblique Type',()=>{
  it('projects words along the selected direction',()=>{
    expect(wordPosition(.2,.6,45)).toBeCloseTo(.4);
    expect(wordPosition(.2,.6,180)).toBeCloseTo(.8);
    expect(wordPosition(.2,.6,-90)).toBeCloseTo(.4);
  });
  it('bounds edits and preserves a cleared paragraph',()=>{
    expect(resolveSettings({copy:'',angle:890,ink:'url(x)',weight:'650'})).toMatchObject({copy:'',angle:180,ink:'#dfdfdf',weight:650});
  });
  it('exposes one accessible text passage and escapes visual words',()=>{
    const host=document.createElement('div');host.innerHTML=render({copy:'One <two> & three'});
    expect(host.querySelector('.ot-reader')?.textContent).toBe('One <two> & three');
    expect(host.querySelectorAll('.ot-copy[aria-hidden=true] .ot-word')).toHaveLength(4);
    expect(host.querySelector('two')).toBeNull();
  });
  it('preserves authored breaks and keeps width, alignment, and placement independent',()=>{
    const host=document.createElement('div');
    host.innerHTML=render({copy:'Left\n\nRight',alignment:'right',placement:'left',gutter:24,mobileGutter:12,mobileInset:0});
    expect(host.querySelectorAll('.ot-copy br')).toHaveLength(2);
    const style=host.querySelector<HTMLElement>('.ot-scroll')!.style;
    expect(style.getPropertyValue('--ot-align')).toBe('right');
    expect(style.getPropertyValue('--ot-margin-left')).toBe('0');
    expect(style.getPropertyValue('--ot-mobile-inset')).toBe('0cqh');
    expect(style.getPropertyValue('--ot-gutter')).toBe('24px');
  });
  it('inherits the opening on mobile and always leaves room to settle',()=>{
    const host=document.createElement('div');host.innerHTML=render({inset:65,endAnchor:10});
    const style=host.querySelector<HTMLElement>('.ot-scroll')!.style;
    expect(style.getPropertyValue('--ot-mobile-inset')).toBe('65cqh');
    expect(style.getPropertyValue('--ot-run-out')).toBe('90cqh');
    expect(resolveSettings({startAnchor:0,endAnchor:100})).toMatchObject({startAnchor:51,endAnchor:50});
  });
  it('applies each word fade with equal opening and settled values',()=>{
    for(const curve of ['linear','smooth','ease-in','ease-out']){
      expect(fadeProgress(0,curve)).toBe(0);expect(fadeProgress(1,curve)).toBe(1);
    }
    expect(fadeProgress(.25,'smooth')).toBe(.15625);
    expect(fadeProgress(.25,'ease-in')).toBeLessThan(.25);
    expect(fadeProgress(.25,'ease-out')).toBeGreaterThan(.25);
  });
  it('accepts independent reveal and gradient angles and serializes static gradient',()=>{
    const host=document.createElement('div');
    const options={copy:'One two',inkStyle:'gradient',ink:'#ff0000',inkEnd:'#0000ff',angle:-45,gradientAngle:90};
    host.innerHTML=render(options);
    expect(host.querySelector<HTMLElement>('.ot-scroll')?.dataset.ink).toBe('gradient');
    expect(host.querySelector<HTMLElement>('.ot-scroll')?.style.getPropertyValue('--ot-gradient-angle')).toBe('180deg');
    const controller=mount(host,options);
    expect(host.querySelector('.ot-word')?.getAttribute('style')).toContain('--ot-word-ink');
    controller.destroy();
    expect(host.firstChild).toBeNull();
  });
});
