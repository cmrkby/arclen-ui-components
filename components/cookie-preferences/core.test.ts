// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {mount,render,defaults,resolveSettings,type Change} from './src/core';

const cleanups:Array<()=>void>=[];
afterEach(()=>{
  for(const fn of cleanups.splice(0))fn();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-thumbnail');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function setup(){
  const host=document.createElement('div');
  document.body.append(host);
  const api=mount(host);
  cleanups.push(api.destroy);
  const button=(key:string)=>host.querySelector<HTMLButtonElement>('[data-action="'+key+'"]')!;
  const click=(key:string)=>button(key).click();
  const state=()=>host.firstElementChild?.getAttribute('data-view');
  const changes:Change[]=[];
  host.addEventListener('cookie-preferences:change',e=>changes.push((e as CustomEvent<Change>).detail));
  return {host,api,button,click,changes,state};
}

it('escapes untrusted copy, restricts links and keeps the fallback readable',()=>{
  expect(resolveSettings({symbol:'image',width:Infinity,tilt:NaN,accent:'var(--red)',googleFont:'" onload="x'})).toEqual(defaults);
  expect(resolveSettings({width:20,frame:300})).toMatchObject({width:300,frame:14});
  for(const url of ['javascript:alert(1)','//bad.example','data:text/html,hi','https://user@a.co','/\\host']){
    expect(resolveSettings({cookieHref:url}).cookieHref).toBe('');
  }
  const html=render({heading:'<img src=x>',privacyHref:'/privacy',cookieHref:'https://example.org/cookies'});
  expect(html).toContain('<details>');
  expect(html).toContain('href="/privacy"');
  expect(html).toContain('href="https://example.org/cookies"');
  expect(html).not.toMatch(/<img|<button/);
  expect(render()).not.toContain('<a ');
});

it.each(['accept','reject'] as const)('handles %s once and restores both switches on Edit',reason=>{
  const {state,click,changes,button}=setup();
  const enabled=reason==='accept';
  click(reason);
  expect(state()).toBe('saved');
  expect(changes).toEqual([{reason,choices:{preferences:enabled,analytics:enabled}}]);
  click('edit');
  for(const key of ['analytics','preferences'])expect(button(key).getAttribute('aria-checked')).toBe(String(enabled));
  click('analytics');
  click('manage');
  expect(state()).toBe('saved');
  click('edit');
  expect(button('analytics').getAttribute('aria-checked')).toBe(String(enabled));
  expect(changes).toHaveLength(1);
});

it('keeps changes provisional until Save and discards a draft on Escape',()=>{
  const {api,button,click,host,changes,state}=setup();
  const opened=vi.fn();
  host.addEventListener('cookie-preferences:manage',opened);
  click('manage');
  expect(button('preferences')).toBe(document.activeElement);
  click('analytics');
  button('analytics').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  expect(button('manage')).toBe(document.activeElement);
  expect(state()).toBe('notice');
  click('manage');
  click('preferences');
  api.update({preferences:'My settings',duration:0});
  expect(button('preferences').getAttribute('aria-checked')).toBe('true');
  expect(changes).toHaveLength(0);
  button('save').focus();
  click('save');
  expect(changes).toEqual([{reason:'save',choices:{preferences:true,analytics:false}}]);
  expect(button('edit')).toBe(document.activeElement);
  api.replay();
  expect(state()).toBe('saved');
  click('edit');
  expect(opened).toHaveBeenCalledTimes(3);
  expect(button('analytics').getAttribute('aria-checked')).toBe('false');
});

it('allows host-controlled updates and keeps instances independent without persistence',()=>{
  const write=vi.fn();
  vi.stubGlobal('localStorage',{setItem:write});
  vi.stubGlobal('sessionStorage',{setItem:write});
  const {api,host,click,state,changes}=setup();
  const other=setup();
  const before=document.cookie;
  host.addEventListener('cookie-preferences:change',e=>e.preventDefault());
  click('reject');
  expect(state()).toBe('notice');
  api.setValue(changes[0].choices);
  expect(state()).toBe('saved');
  expect(other.state()).toBe('notice');
  expect(document.cookie).toEqual(before);
  expect(write).not.toHaveBeenCalled();
  api.setValue(null);
  expect(changes).toHaveLength(1);
  expect(state()).toBe('notice');
  api.destroy();
  api.update({heading:'Changed'});
  expect(host.childElementCount).toBe(0);
});

it('never emits a decision during the gallery demonstration and stops on pause',()=>{
  vi.useFakeTimers();
  document.documentElement.dataset.thumbnail='';
  const {api,changes,state}=setup();
  vi.advanceTimersByTime(5500);
  expect(state()).toBe('saved');
  api.pause();
  vi.advanceTimersByTime(20000);
  expect(state()).toBe('notice');
  api.resume();
  vi.advanceTimersByTime(3000);
  expect(state()).toBe('options');
  expect(changes).toHaveLength(0);
  api.destroy();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps the original symbol through every view and ignores retiring controls',()=>{
  const {host,click,button,state,changes}=setup();
  const symbol=host.querySelector('.cp-symbol');
  expect(symbol).toBeTruthy();
  click('manage');
  expect(button('accept').closest('[inert]')).toBeTruthy();
  click('accept');
  expect(state()).toBe('options');
  click('analytics');
  click('save');
  click('reject');
  expect(state()).toBe('saved');
  expect(changes).toHaveLength(1);
  expect(button('save').closest('[inert]')).toBeTruthy();
  expect(button('edit').closest('[inert]')).toBeNull();
  click('edit');
  expect(host.querySelector('.cp-symbol')).toBe(symbol);
  expect(host.querySelectorAll('.cp-symbol')).toHaveLength(1);
  expect(button('analytics').getAttribute('aria-checked')).toBe('true');
});

it('cancels in-flight transitions on pause, immediate mode and teardown',()=>{
  const {api,host,click}=setup();
  const cancel=vi.fn();
  const animate=vi.fn(()=>({cancel}));
  const install=()=>host.querySelectorAll('*').forEach(node=>Object.assign(node,{animate}));
  install();
  click('manage');
  const opening=animate.mock.calls.length;
  expect(opening).toBeGreaterThan(0);
  api.pause();
  expect(cancel).toHaveBeenCalledTimes(opening);
  click('manage');
  expect(animate).toHaveBeenCalledTimes(opening);
  api.resume();
  api.update({duration:0});
  install();
  click('manage');
  expect(animate).toHaveBeenCalledTimes(opening);
  api.update({duration:380});
  install();
  click('save');
  expect(animate.mock.calls.length).toBeGreaterThan(opening);
  api.destroy();
  expect(cancel).toHaveBeenCalledTimes(animate.mock.calls.length);
});

it('keeps catalogue shortcuts out of visitor decisions and updates the open view in place',()=>{
  const gallery=document.createElement('div');
  gallery.id='catalogue-content';
  document.body.append(gallery);
  const demo=document.createElement('div');
  gallery.append(demo);
  const api=mount(demo);
  cleanups.push(api.destroy);
  const visitor=setup(),change=vi.fn(),manage=vi.fn();
  demo.addEventListener('cookie-preferences:change',change);
  demo.addEventListener('cookie-preferences:manage',manage);
  const jump=(target:HTMLElement,detail:string)=>target.dispatchEvent(new CustomEvent('cookie-preferences:preview',{detail}));
  const state=()=>demo.firstElementChild?.getAttribute('data-preview');
  jump(visitor.host,'savedAll');
  expect(visitor.state()).toBe('notice');
  for(const key of ['savedNone','savedAll','savedSome'] as const){
    jump(demo,key);
    expect(state()).toBe(key);
    expect(demo.querySelector('.cp-result')?.textContent).toBe(defaults[key]);
  }
  api.update({savedSome:'My selection',editStyle:'plain',savedSize:18});
  expect(demo.querySelector('.cp-result')?.textContent).toBe('My selection');
  jump(demo,'options');
  expect(demo.querySelector('[data-action=preferences]')?.getAttribute('aria-checked')).toBe('true');
  expect(demo.querySelector('[data-action=analytics]')?.getAttribute('aria-checked')).toBe('false');
  jump(demo,'invalid');
  expect(state()).toBe('options');
  api.replay();
  expect(state()).toBe('notice');
  expect(change).not.toHaveBeenCalled();
  expect(manage).not.toHaveBeenCalled();
});

it('bounds new layout and timing settings, including in the native disclosure',()=>{
  const config=resolveSettings({alignment:'center',buttonLayout:'stack',switchShape:'invalid',openTime:-5,stagger:210,
    showDetails:false,depth:'flat',iconGap:999,checkDelay:500,leading:NaN,editStyle:'plain'});
  expect(config).toMatchObject({switchShape:'pill',openTime:10,stagger:150,iconGap:32,checkDelay:55,leading:146});
  const html=render(config);
  for(const token of ['data-align="center"','data-layout="stack"','data-depth="flat"','data-brief','data-edit="plain"','--cp-icon-gap:32px'])expect(html).toContain(token);
});

it('scales each transition independently and keeps editing from resetting a draft',()=>{
  const {api,host,click,button}=setup();
  api.update({buttonLayout:'stack',duration:500,openTime:60,cancelTime:40,saveTime:130,reopenTime:85,
    easing:'linear',showDetails:false,manageIcon:false});
  const timings:KeyframeAnimationOptions[]=[];
  host.querySelectorAll('*').forEach(node=>Object.assign(node,{animate:(_:unknown,opts:KeyframeAnimationOptions)=>{
    timings.push(opts);return {cancel:vi.fn()};
  }}));
  function move(action:string,ms:number){
    timings.length=0;
    click(action);
    expect(timings[0]).toMatchObject({easing:'linear'});
    expect(Number(timings[0].duration)+Number(timings[0].delay)).toBeCloseTo(ms);
  }
  move('manage',300);
  move('manage',200);
  move('manage',300);
  click('preferences');
  move('save',650);
  // Reversing a running fold uses the shorter return path.
  move('edit',425*.72);
  api.update({switchShape:'square',rowPadding:8});
  expect(button('preferences').getAttribute('aria-checked')).toBe('true');
  expect(button('preferences').getAttribute('aria-description')).toBe(defaults.preferencesInfo);
  expect(button('manage').querySelectorAll('svg')).toHaveLength(1);
});
