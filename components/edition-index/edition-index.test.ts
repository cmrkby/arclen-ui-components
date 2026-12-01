// @vitest-environment jsdom
import {describe,expect,it,vi} from 'vitest';
import {mount,render,resolveSettings} from './src/core';
import {measure,cardGeometry} from './src/core/geometry';

describe('Edition Index',()=>{
  it.each([[1440,900,380,430],[390,844,309.535,430],[267,410,194.4,268],[417,615,334.0095,430],[640,480,380,304],[1024,600,380,404]])('fits the card at %i by %i',(w,h,open,tall)=>{
    const d=measure(w,h,resolveSettings());
    expect(d.open).toBeCloseTo(open,1);expect(d.cardHeight).toBe(tall);
  });
  it('marks the server-rendered stage pending only when an entrance is configured',()=>{
    expect(render()).toContain('class="ei-stage ei-pending"');
    expect(render({entrance:0})).toContain('class="ei-stage"');
  });
  it('centres each chosen card and clips its neighbours to closed strips',()=>{
    const s=resolveSettings(),m=measure(1440,900,s);
    const frames=cardGeometry(6,3,m,s);
    expect(frames[3].left).toBe(-190);expect(frames[3].insetX).toBe(0);
    expect(m.open-2*frames[2].insetX).toBe(72);expect(frames[2].show).toBe(0);
    const between=cardGeometry(6,2.5,m,s);expect(between[2].insetY).toBeGreaterThan(0);
    expect(between[2].left+m.open/2).toBeCloseTo(-(between[3].left+m.open/2));
  });
  it('validates appearance controls and applies them to the first frame',()=>{
    const settings=resolveSettings({textAlign:'right',saturation:0,contrast:'200',gradientCoverage:82,yearSize:52,tickSubdivisions:0});
    expect(settings).toMatchObject({textAlign:'right',saturation:0,contrast:160,tickSubdivisions:1});
    expect(resolveSettings({textAlign:'inherit'}).textAlign).toBe('left');
    const host=document.createElement('div');host.innerHTML=render(settings);
    const style=host.querySelector<HTMLElement>('.ei-scroll')!.style;
    expect(style.getPropertyValue('--ei-align')).toBe('right');
    expect(style.getPropertyValue('--ei-saturation')).toBe('0%');
    expect(style.getPropertyValue('--ei-coverage')).toBe('82%');
    expect(style.getPropertyValue('--ei-year-size')).toBe('52px');
  });
  it('places the text and ruler and keeps card names when visible text is hidden',()=>{
    const host=document.createElement('div');
    const settings={copyPosition:'top',rulerPosition:'above',brightness:114,showYear:false,showTitle:false};
    host.innerHTML=render(settings);
    const scroll=host.querySelector<HTMLElement>('.ei-scroll')!;
    expect(scroll.dataset.copyPosition).toBe('top');expect(scroll.dataset.rulerPosition).toBe('above');
    expect(scroll.style.getPropertyValue('--ei-brightness')).toBe('114%');
    const card=host.querySelector<HTMLButtonElement>('.ei-card')!;
    expect(card.querySelector('.ei-date[hidden]')).toBeTruthy();expect(card.querySelector('.ei-title[hidden]')).toBeTruthy();
    expect(card.getAttribute('aria-label')).toContain('2014');expect(card.querySelector('.ei-caption[hidden]')).toBeNull();
    expect(resolveSettings({copyPosition:'over',rulerPosition:'invalid',brightness:-3})).toMatchObject({copyPosition:'bottom',rulerPosition:'below',brightness:40});
    const instance=mount(host,settings);
    try{
      instance.update({});
      const updated=host.querySelector<HTMLElement>('.ei-scroll')!;
      expect(updated.dataset.copyPosition).toBe('bottom');expect(updated.dataset.rulerPosition).toBe('below');
      expect(updated.querySelector('.ei-date[hidden], .ei-title[hidden]')).toBeNull();
      expect(updated.style.getPropertyValue('--ei-brightness')).toBe('100%');
    }finally{instance.destroy();}
  });
  it('scales the copy inset and ruler gap on compact screens and disables squeeze',()=>{
    const settings=resolveSettings({copyInset:40,rulerGap:56,transitionSqueeze:0});
    const desktop=measure(1440,900,settings),phone=measure(320,500,settings);
    expect(desktop.padding).toBe(40);expect(phone.padding).toBe(28);
    expect(desktop.rulerGap).toBe(56);expect(phone.rulerGap).toBe(32);
    const frames=cardGeometry(6,1.5,phone,settings);
    expect(frames[1].insetY).toBe(0);expect(frames[2].radius).toBe(settings.radius);
  });
  it('bounds settings and escapes the configured static opening',()=>{
    const rows=[JSON.stringify({year:'1988',title:'<em>A</em>',image:'javascript:alert(1)'}),JSON.stringify({year:'1993',title:'Second'})];
    const s=resolveSettings({openingItem:21,milestones:rows,ground:'red',radius:99});
    expect(s).toMatchObject({openingItem:2,ground:'#141414',radius:42});
    const content=render(s);expect(content).not.toMatch(/javascript:|<em>A/);expect(content).toContain('&lt;em&gt;A&lt;/em&gt;');
    const host=document.createElement('div');host.innerHTML=content;
    expect(host.querySelector('.ei-card[aria-pressed="true"]')?.getAttribute('aria-label')).toBe('1993 · Second');
  });
  it('moves the scroll position, follows keyboard input and replays to the configured card',()=>{
    vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener:()=>{},removeEventListener:()=>{}} as unknown as MediaQueryList));
    const host=document.createElement('div');document.body.append(host);
    try{
      const controller=mount(host,{openingItem:2});
      const scroll=host.querySelector<HTMLElement>('.ei-scroll')!,stage=host.querySelector<HTMLElement>('.ei-stage')!;
      Object.defineProperties(scroll,{clientHeight:{value:400},scrollHeight:{value:2000}});
      controller.replay();expect(scroll.scrollTop).toBe(320);
      controller.next();expect(scroll.scrollTop).toBe(640);expect(stage.dataset.active).toBe('2');
      stage.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
      expect(stage.dataset.active).toBe('5');expect(scroll.scrollTop).toBe(1600);
      controller.replay();expect(stage.dataset.active).toBe('1');
      controller.pause();controller.resume();controller.destroy();expect(host.childElementCount).toBe(0);
    }finally{host.remove();vi.unstubAllGlobals();}
  });
});
