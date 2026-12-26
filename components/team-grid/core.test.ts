// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {defaults,mount,render,resolveSettings} from './src/core';
import {clipWindow,person} from './src/core/settings';
import manifest from './component.json';

afterEach(()=>{
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-thumbnail');
  vi.useRealTimers();
});
it('leaves the heading unnumbered and attaches clips only to matching pairs',()=>{
  const el=document.createElement('div');
  el.innerHTML=render();
  expect(el.querySelector('h2')?.textContent).toBe('The team');
  expect(render({showCount:true})).toContain('<sup>03</sup>');
  expect(el.querySelectorAll('[data-clip]')).toHaveLength(3);
  expect(el.querySelector('video')).toBeNull();
  const row=JSON.parse(defaults.slides[0]);
  for(const patch of [{image:'new.webp'},{alternate:'other.jpg'},{video:'javascript:alert(1)'}]){
    expect(person(JSON.stringify({...row,...patch}))?.video).toBe('');
  }
  expect(person(JSON.stringify({...row,video:'people/rae.mp4'}))?.video).toBe('people/rae.mp4');
});
function mockFilms(){
  vi.useFakeTimers();
  const proto=HTMLMediaElement.prototype;
  vi.spyOn(proto,'canPlayType').mockReturnValue('probably');
  const play=vi.spyOn(proto,'play').mockResolvedValue();
  vi.spyOn(proto,'pause').mockImplementation(()=>{});
  vi.spyOn(proto,'load').mockImplementation(()=>{});
  return play;
}
it('starts the outtakes in order and cancels pending performances on a fast return',()=>{
  const play=mockFilms();
  const el=document.body.appendChild(document.createElement('div'));
  const ctrl=mount(el,{stagger:100});
  const toggle=el.querySelector<HTMLButtonElement>('.tg-switch')!;
  expect(play).not.toHaveBeenCalled();
  toggle.click();
  expect(play).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(110);
  expect(play).toHaveBeenCalledTimes(2);
  toggle.click();
  vi.advanceTimersByTime(800);
  expect(play).toHaveBeenCalledTimes(2);
  expect(el.querySelector('video')).toBeNull();
  ctrl.destroy();
  expect(vi.getTimerCount()).toBe(0);
});
it('keeps a long thumbnail take on screen through the last frame',()=>{
  mockFilms();
  document.documentElement.setAttribute('data-thumbnail','');
  const el=document.body.appendChild(document.createElement('div'));
  const ctrl=mount(el,{clipSpeed:100});
  vi.advanceTimersByTime(740);
  const clip=el.querySelector('video')!;
  Object.defineProperty(clip,'duration',{value:3});
  clip.dispatchEvent(new Event('playing'));
  vi.advanceTimersByTime(3100);
  expect(el.querySelector('[data-take] video')).toBe(clip);
  vi.advanceTimersByTime(250);
  expect(el.querySelector('[data-take]')).toBeNull();
  ctrl.destroy();
  expect(vi.getTimerCount()).toBe(0);
});
it('plays once across profile changes, resumes rapid re-entry and releases on pause',()=>{
  const play=mockFilms();
  const el=document.body.appendChild(document.createElement('div')),ctrl=mount(el,{settle:0});
  const hit=el.querySelector<HTMLButtonElement>('.tg-hit')!;
  const hover=()=>hit.dispatchEvent(new MouseEvent('pointerover',{bubbles:true}));
  hover();
  const film=el.querySelector('video')!;
  expect(film.muted&&film.playsInline).toBe(true);
  expect(film.tabIndex).toBe(-1);
  expect(film.inert).toBe(true);
  film.dispatchEvent(new Event('playing'));
  hit.click();hit.click();ctrl.update({clipSpeed:85});
  expect(play).toHaveBeenCalledTimes(1);
  expect(film.playbackRate).toBe(.85);
  el.dispatchEvent(new Event('pointerleave'));
  vi.advanceTimersByTime(100);hover();
  expect(play).toHaveBeenCalledTimes(2);
  expect(el.querySelector('video')).toBe(film);
  ctrl.pause();
  expect(el.querySelector('video')).toBeNull();
  ctrl.resume();ctrl.update({animate:false});hover();
  expect(el.querySelector('video')).toBeNull();
  ctrl.destroy();
  expect(vi.getTimerCount()).toBe(0);
});
it('keeps each take, its description and its phone crop together',()=>{
  expect(resolveSettings(defaults)).toEqual(defaults);
  for(const look of manifest.previews)expect(resolveSettings(look.settings)).toMatchObject({...look.settings,followTheme:false});
  const raw=JSON.stringify({name:'A',image:'rae',zoom:121,x:34,phoneX:82,alternate:'rae-outtake',secondX:8,mobileZoom:189});
  const p=person(raw)!;
  expect(p.portrait.phone).toEqual({x:82,y:50,zoom:121});
  expect(p.outtake.phone).toEqual({x:8,y:50,zoom:189});
  expect(resolveSettings({slides:['bad']})).toEqual(defaults);
});
it('escapes names and rejects executable links and image sources',()=>{
  const text=render({slides:[JSON.stringify({name:'<script>',site:'javascript:alert(1)',linkedin:'//evil.test',image:'data:text/html,s',alternate:'blob:x'})]});
  expect(text).toContain('&lt;script&gt;');
  expect(text).not.toMatch(/<img|<script|<a |javascript:|blob:|data:text/);
});
it('shows a single image without a fake switch and degrades to initials',()=>{
  const el=document.createElement('div');
  const ctrl=mount(el,{slides:[JSON.stringify({name:'Sam Hill',alternate:'mei'})]});
  expect(el.querySelector('button')).toBeNull();
  el.querySelector('img')!.dispatchEvent(new Event('error'));
  expect(el.querySelector('img')).toBeNull();
  expect(el.textContent).toContain('SH');
  ctrl.destroy();
});
it('keeps the other take available when the first file fails',()=>{
  const el=document.createElement('div');
  const c=mount(el);
  const card=el.querySelector('article')!;
  card.querySelector('img')!.dispatchEvent(new Event('error'));
  expect(card.hasAttribute('data-pair')).toBe(false);
  expect(card.querySelector('img')!.alt).toMatch(/laughing/);
  expect(card.querySelector('.tg-second')).toBeNull();
  c.destroy();
});
it('toggles the group and one profile with an Escape return and clean replay',()=>{
  const host=document.body.appendChild(document.createElement('div')),c=mount(host);
  const portraits=()=>host.querySelectorAll('[data-take]').length;
  const button=host.querySelector<HTMLButtonElement>('.tg-switch')!;
  button.click();expect(portraits()).toBe(3);button.click();
  const hit=host.querySelector<HTMLButtonElement>('.tg-hit')!;
  hit.click();expect(portraits()).toBe(1);
  expect(hit.getAttribute('aria-expanded')).toBe('true');
  hit.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  expect(portraits()).toBe(0);
  c.update({duration:710});expect(host.querySelector('.tg-hit')).toBe(hit);
  button.click();c.replay();expect(portraits()).toBe(0);
  c.destroy();expect(host.children).toHaveLength(0);
});
it('runs the demo only on the thumbnail and stops it when paused',()=>{
  vi.useFakeTimers();
  document.documentElement.setAttribute('data-thumbnail','');
  const el=document.body.appendChild(document.createElement('div')),c=mount(el);
  vi.advanceTimersByTime(900);
  expect(el.querySelectorAll('[data-take]')).toHaveLength(1);
  c.pause();vi.advanceTimersByTime(2500);
  expect(el.querySelectorAll('[data-take]')).toHaveLength(0);
  c.resume();vi.advanceTimersByTime(900);
  expect(el.querySelectorAll('[data-take]')).toHaveLength(1);
  c.destroy();expect(vi.getTimerCount()).toBe(0);
});

it('ignores incidental passes and lets the last hovered person take over',()=>{
  vi.useFakeTimers();
  const host=document.body.appendChild(document.createElement('div'));
  const c=mount(host,{settle:40});
  const [a,b]=host.querySelectorAll<HTMLElement>('.tg-hit');
  const aim=(el:Element)=>el.dispatchEvent(new MouseEvent('pointerover',{bubbles:true}));
  aim(a);
  vi.advanceTimersByTime(25);
  aim(b);
  vi.advanceTimersByTime(20);
  expect(host.querySelector('[data-take]')).toBeNull();
  aim(b);
  vi.advanceTimersByTime(20);
  expect(host.querySelector('[data-take]')).toBe(b.closest('article'));
  aim(a);
  host.dispatchEvent(new Event('pointerleave'));
  vi.advanceTimersByTime(100);
  expect(host.querySelector('[data-take]')).toBeNull();
  c.destroy();
});

it('only adds overflowing profile text to the keyboard path while open',()=>{
  const host=document.body.appendChild(document.createElement('div')),c=mount(host);
  const card=host.querySelector('article')!,hit=card.querySelector('button')!;
  const copy=card.querySelector<HTMLElement>('.tg-copy')!;
  Object.defineProperty(copy,'scrollHeight',{value:290});
  Object.defineProperty(copy,'clientHeight',{value:180});
  hit.click();
  expect(copy.tabIndex).toBe(0);
  expect(card.querySelector('.tg-row>div[tabindex]')).toBeNull();
  hit.click();
  expect(copy.hasAttribute('tabindex')).toBe(false);
  c.destroy();
});

it('retracts a profile without switching takes while the pointer stays put',()=>{
  const host=document.body.appendChild(document.createElement('div')),c=mount(host,{settle:0});
  const card=host.querySelector('article')!,hit=card.querySelector('button')!;
  hit.dispatchEvent(new MouseEvent('pointerover',{bubbles:true}));
  hit.click();
  const bio=card.querySelector<HTMLElement>('.tg-bio')!;
  expect(bio.hasAttribute('inert')).toBe(false);
  bio.querySelector('p')!.click();
  expect(card.hasAttribute('data-open')).toBe(false);
  expect(bio.hasAttribute('inert')).toBe(true);
  expect(card.hasAttribute('data-take')).toBe(true);
  host.dispatchEvent(new Event('pointerleave'));
  expect(card.hasAttribute('data-take')).toBe(false);
  c.destroy();
});

it('changes sweep direction and lift without replacing the active portrait',()=>{
  const host=document.body.appendChild(document.createElement('div')),c=mount(host);
  const root=host.firstElementChild as HTMLElement;
  const hit=host.querySelector<HTMLButtonElement>('.tg-hit')!;
  hit.click();
  for(const reveal of ['up','fade','down']){
    c.update({reveal,lift:8});
    expect(root.dataset.reveal).toBe(reveal);
    expect(root.style.getPropertyValue('--tg-lift')).toBe('-8%');
    expect(host.querySelector('[data-open] .tg-hit')).toBe(hit);
  }
  expect(resolveSettings({lift:99,reveal:'invalid'})).toMatchObject({lift:20,reveal:'down'});
  c.destroy();
});

it('keeps Escape reachable after a pointer press that did not move browser focus',()=>{
  const host=document.body.appendChild(document.createElement('div')),c=mount(host);
  const hit=host.querySelector<HTMLButtonElement>('.tg-hit')!;
  hit.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
  expect(document.activeElement).toBe(hit);
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Escape'}));
  expect(hit.getAttribute('aria-expanded')).toBe('false');
  c.destroy();
});

it('bounds source seconds and accepts only portable video sources',()=>{
  const video='data:video/webm;base64,QUJD';
  const parse=(src:string)=>person(JSON.stringify({name:'Rae',video:src,trimStart:'0.38',trimEnd:0.25,clipSpeed:201}));
  expect(parse(video)).toMatchObject({video,trimStart:.38,trimEnd:0,clipSpeed:200});
  for(const bad of ['blob:abc','data:text/html;base64,QUJD','data:video/mp4;base64,<>','//example.org/a.mp4']){
    expect(parse(bad)?.video).toBe('');
  }
  expect(clipWindow(3,10,11)).toEqual({from:2.95,to:3});
  expect(clipWindow(3,.5,.51)).toEqual({from:.5,to:.55});
  expect(clipWindow(0,1,3)).toEqual({from:0,to:0});
});
it('starts a trimmed take at its in point, holds its out frame and keeps the individual speed',()=>{
  const play=mockFilms();
  const el=document.body.appendChild(document.createElement('div'));
  const slide=JSON.stringify({...JSON.parse(defaults.slides[0]),trimStart:.35,trimEnd:1.07,clipSpeed:85});
  const ctrl=mount(el,{slides:[slide,defaults.slides[1]],stagger:0,clipSpeed:125});
  el.querySelector<HTMLButtonElement>('.tg-switch')!.click();
  const [clip,other]=el.querySelectorAll('video');
  Object.defineProperties(clip,{duration:{value:2},paused:{value:false}});
  clip.dispatchEvent(new Event('loadedmetadata'));
  expect(clip.currentTime).toBe(.35);
  clip.dispatchEvent(new Event('playing'));
  ctrl.update({clipSpeed:135});
  expect(clip.playbackRate).toBe(.85);
  expect(other.playbackRate).toBe(1.35);
  clip.currentTime=1.1;
  vi.advanceTimersByTime(32);
  expect(clip.currentTime).toBe(1.07);
  expect(clip.parentElement?.dataset.film).toBe('trimmed');
  expect(play).toHaveBeenCalledTimes(2);
  ctrl.destroy();
  expect(vi.getTimerCount()).toBe(0);
});

it('buffers a trimmed clip on a host without byte ranges and releases the temporary source',async()=>{
  const play=mockFilms();
  const make=vi.fn(()=>'blob:local-take'),revoke=vi.fn();
  vi.stubGlobal('URL',class extends URL {static createObjectURL=make;static revokeObjectURL=revoke;});
  const fetchClip=vi.fn(async()=>({ok:true,headers:new Headers(),blob:async()=>new Blob(['clip'])}));
  vi.stubGlobal('fetch',fetchClip);
  const el=document.body.appendChild(document.createElement('div'));
  const slide=JSON.stringify({...JSON.parse(defaults.slides[0]),trimStart:.2,trimEnd:.7});
  const ctrl=mount(el,{slides:[slide,defaults.slides[1]],settle:0});
  try{
    el.querySelector('.tg-hit')!.dispatchEvent(new MouseEvent('pointerover',{bubbles:true}));
    const clip=el.querySelector('video')!;
    Object.defineProperties(clip,{duration:{value:2},seekable:{value:{length:1,end:()=>0}}});
    clip.dispatchEvent(new Event('loadedmetadata'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchClip).toHaveBeenCalledOnce();
    expect(clip.src).toBe('blob:local-take');
    expect(play).not.toHaveBeenCalled();
    clip.dispatchEvent(new Event('loadedmetadata'));
    expect(clip.currentTime).toBe(.2);
    expect(play).toHaveBeenCalledOnce();
    ctrl.pause();
    expect(revoke).toHaveBeenCalledWith('blob:local-take');
  }finally{ctrl.destroy();vi.unstubAllGlobals()}
});
