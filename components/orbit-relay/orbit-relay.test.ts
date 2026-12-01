// @vitest-environment jsdom
import {describe, expect, it} from 'vitest';
import {mount, position, render, resolveSettings} from './src/core';

describe('Orbit Relay',()=>{
  it('renders eight provider marks and an accessible hub in the opening orientation',()=>{
    const el=document.createElement('div');el.innerHTML=render();
    expect([...el.querySelectorAll('.or-node title')].map(node=>node.textContent)).toEqual(['Perplexity','ChatGPT','Grok','Claude','Google Gemini','Qwen','DeepSeek','Mistral']);
    expect(el.querySelector('.or-stage')?.getAttribute('data-axis')).toBe('vertical');
    expect(el.querySelector('.or-hub')?.getAttribute('aria-label')).toContain('Perplexity');
    expect(position(15,0,16,300)).toEqual({angle:-156/300*180/Math.PI,size:100,pad:16});
    expect(position(2,0,16,300).angle).toBeCloseTo(296/300*180/Math.PI);
    expect(position(12,0,24,210).angle).toBeLessThan(200);
  });
  it('defaults to the vertical raised capsule and preserves the responsive glass option',()=>{
    expect(resolveSettings({})).toMatchObject({orientation:'vertical',capsuleEdge:'raised'});
    expect(resolveSettings({orientation:'auto',capsuleEdge:'glass'})).toMatchObject({orientation:'auto',capsuleEdge:'glass'});
  });
  it('renders and replays the chosen starting logo, including a customized list',()=>{
    const opts={autoplay:false,startingLogo:2,logos:['{"label":"First"}','{"label":"Uploaded mark"}']};
    const host=document.createElement('div');
    host.innerHTML=render(opts);
    expect(host.querySelector('.or-active button')?.getAttribute('aria-label')).toBe('Select Uploaded mark');
    const controller=mount(host,opts);
    const stage=host.querySelector<HTMLElement>('.or-stage')!;
    host.querySelector<HTMLButtonElement>('.or-hub')!.click();
    expect(stage.dataset.active).toBe('0');
    controller.replay();expect(stage.dataset.active).toBe('1');
    controller.update({...opts,startingLogo:1});expect(stage.dataset.active).toBe('0');
    controller.destroy();
  });
  it('waits for hover and focus to leave and respects manual pause',()=>{
    const host=document.createElement('div'),controller=mount(host,{});
    const stage=host.querySelector<HTMLElement>('.or-stage')!;
    stage.dispatchEvent(new Event('pointerenter'));expect(stage.dataset.playing).toBe('false');
    stage.dispatchEvent(new FocusEvent('focusin'));
    stage.dispatchEvent(new Event('pointerleave'));expect(stage.dataset.playing).toBe('false');
    stage.dispatchEvent(new FocusEvent('focusout'));expect(stage.dataset.playing).toBe('true');
    stage.dispatchEvent(new Event('pointerenter'));
    controller.update({pauseOnInteraction:false});expect(stage.dataset.playing).toBe('true');
    controller.update({pauseOnInteraction:true});expect(stage.dataset.playing).toBe('false');
    stage.dispatchEvent(new KeyboardEvent('keydown',{key:' '}));
    stage.dispatchEvent(new Event('pointerleave'));expect(stage.dataset.playing).toBe('false');
    controller.destroy();
  });
  it('bounds settings and renders user supplied names and image URLs safely',()=>{
    expect(resolveSettings({radius:25,surface:'red',logos:['bad json']}).radius).toBe(210);
    expect(resolveSettings({surface:'red'}).surface).toBe('#111116');
    const markup=render({logos:[JSON.stringify({label:'<b>hello</b>',image:'javascript:alert(1)'})]});
    expect(markup).not.toContain('<b>hello');
    expect(markup).not.toContain('javascript:');
    expect(markup).toContain('&lt;b&gt;hello');
  });
  it('retains the index during palette edits, handles arrows and disposes its DOM',()=>{
    const host=document.createElement('div');
    const instance=mount(host,{autoplay:false});
    const hub=host.querySelector<HTMLButtonElement>('.or-hub')!;
    const active=()=>host.querySelector<HTMLElement>('.or-stage')?.dataset.active;
    hub.click();expect(active()).toBe('1');
    const halo=()=>host.querySelector<HTMLElement>('.or-stage')!.style.getPropertyValue('--or-active-glow');
    expect(halo()).toContain('#5caa91 75%');
    for(const logoGlowBlend of [0,100]){
      instance.update({autoplay:false,logoGlowBlend});
      expect(halo()).toContain('#5caa91 '+logoGlowBlend+'%');
    }
    hub.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
    expect(active()).toBe('0');
    hub.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
    instance.update({autoplay:false,ground:'#ffbb55'});expect(active()).toBe('7');
    instance.replay();expect(active()).toBe('0');
    instance.destroy();expect(host.children.length).toBe(0);
  });
});
