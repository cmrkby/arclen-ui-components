// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {defaults,mount,render,resolveSettings} from './src/core';

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});

describe('Arclen Glow Footer',()=>{
  it('can turn off the edge spill independently and override its colours',()=>{
    expect(render({accent:'#123456'})).toContain('--ag-beam-start:#123456');
    const html=render({spillStrength:0,beamPalette:'custom',beamStart:'#abcdef',beamBlur:12,beamGrain:60});
    for(const variable of ['--ag-spill-strength:0','--ag-line-opacity:100%','--ag-beam-start:#abcdef','--ag-beam-blur:12px','--ag-beam-grain:0.6'])
      expect(html).toContain(variable);
  });
  it('pairs each default social link with a decorative platform icon',()=>{
    const host=document.createElement('div');
    host.innerHTML=render();
    const section=host.querySelector('.ag-grid section:last-child')!;
    expect(section.querySelector('h2')?.textContent).toBe('Social');
    expect([...section.querySelectorAll('a')].map(link=>link.textContent)).toEqual(['X','LinkedIn','Instagram','GitHub']);
    expect(section.querySelector('a[href="https://github.com/cmrkby/arclen-ui-components"] svg')).toBeTruthy();
    expect(section.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(4);
  });
  it('renders editable directory groups in first-occurrence order',()=>{
    const host=document.createElement('div');
    host.innerHTML=render({links:['Press | Assets | /assets','Team | People | /people','Press | News | /news']});
    expect([...host.querySelectorAll('h2')].map(n=>n.textContent)).toEqual(['Press','Team']);
    expect(host.querySelectorAll('.ag-grid section:first-of-type li')).toHaveLength(2);
  });
  it('rejects unsafe destinations and preserves escaped text',()=>{
    const html=render({homeUrl:'javascript:alert(1)',brand:'<script>',links:['A | Test | javascript:alert(1)','A | Valid | /home']});
    expect(html).not.toContain('javascript:');expect(html).toContain('&lt;script&gt;');expect(html).toContain('href="/home"');
    expect(resolveSettings({radius:500,accent:'not a color'})).toMatchObject({radius:72,accent:defaults.accent});
  });
  it('keeps optional identity copy and the copyright independent of legal links',()=>{
    const host=document.createElement('div');
    host.innerHTML=render({tagline:'Light <studio>',showBrandMark:false,showCopyright:false});
    expect(host.querySelector('.ag-tagline')?.textContent).toBe('Light <studio>');
    expect(host.querySelector('.ag-brand i')).toBeNull();
    expect(host.querySelector('.ag-rail > span')).toBeNull();
    expect(host.querySelectorAll('.ag-rail a')).toHaveLength(2);
    host.innerHTML=render({showCopyright:false,legalLinks:[]});
    expect(host.querySelector('.ag-rail')).toBeNull();
    expect(host.querySelector('.ag-tagline')).toBeNull();
  });
  it('defaults to the Arclen artwork and preserves legacy custom lettering',()=>{
    const host=document.createElement('div'), controller=mount(host);
    expect(host.querySelector('.ag-wordbox')?.getAttribute('data-art')).toBe('arclen');
    expect(host.querySelector('.ag-measure')).toBeNull();
    expect(host.querySelector('.ag-word')?.getAttribute('aria-label')).toBe('Arclen home');
    controller.update({brand:'Archive',wordmark:'First Light'});
    expect(host.querySelector('.ag-wordbox')?.getAttribute('data-art')).toBe('text');
    expect(host.querySelector('.ag-measure')?.textContent).toBe('First Light');
    controller.update({wordmark:'First Light',wordmarkMode:'arclen'});
    expect(host.querySelector('.ag-wordbox')?.getAttribute('data-art')).toBe('arclen');
    controller.destroy();
  });
  it('applies light, typography and timing settings inside each instance',()=>{
    const host=document.createElement('div'), controller=mount(host);
    controller.update({haloX:27,pointerTint:'custom',pointerColor:'#12aa11',wordFont:'serif',wordEntryMs:800,speed:50,driftPeriod:30,haloBlur:200});
    const css=host.querySelector('footer')!.style;
    expect(css.getPropertyValue('--ag-halo-x')).toBe('27%');
    expect(css.getPropertyValue('--ag-pointer-core')).toBe('#12aa11');
    expect(css.getPropertyValue('--ag-word-font')).toContain('Georgia');
    expect(css.getPropertyValue('--ag-word-entry')).toBe('1600ms');
    expect(css.getPropertyValue('--ag-drift-period')).toBe('30s');
    expect(resolveSettings({wordFont:'invalid',haloBlur:200})).toMatchObject({wordFont:'inter',haloBlur:80});
    controller.destroy();
  });
  it('replays the current entrance with independent footer and wordmark thresholds',()=>{
    const observers:{observe:ReturnType<typeof vi.fn>;callback:IntersectionObserverCallback}[]=[];
    class Observer{
      observe=vi.fn();unobserve=vi.fn();disconnect=vi.fn();
      constructor(public callback:IntersectionObserverCallback){observers.push(this);}
    }
    vi.stubGlobal('IntersectionObserver',Observer);
    const host=document.createElement('div'),controller=mount(host);
    const footer=host.querySelector('footer')!,word=host.querySelector('.ag-wordbox')!;
    const enter=(target:Element,ratio:number)=>observers[0].callback([{target,intersectionRatio:ratio,isIntersecting:true} as IntersectionObserverEntry],{} as IntersectionObserver);
    enter(footer,1);enter(word,.5);
    expect(footer.hasAttribute('data-word-pending')).toBe(false);
    controller.replay();
    expect(footer.hasAttribute('data-glow-pending')).toBe(true);
    enter(footer,1);enter(word,.2);
    expect(footer.hasAttribute('data-glow-pending')).toBe(false);
    expect(footer.hasAttribute('data-word-pending')).toBe(true);
    enter(word,.3);
    expect(footer.hasAttribute('data-word-pending')).toBe(false);
    controller.pause();controller.replay();
    expect(footer.hasAttribute('data-word-pending')).toBe(false);
    controller.destroy();
  });
  it('updates the card and restores a clean host on unmount',()=>{
    const host=document.createElement('div'),ctrl=mount(host);
    ctrl.pause();expect(host.firstElementChild?.hasAttribute('data-paused')).toBe(true);
    ctrl.update({brand:'Indigo',links:[],legalLinks:[]});
    expect(host.querySelector('.ag-brand')?.textContent).toContain('Indigo');expect(host.querySelectorAll('li')).toHaveLength(0);
    ctrl.resume();ctrl.destroy();ctrl.update({brand:'new'});expect(host.children).toHaveLength(0);
  });
});
