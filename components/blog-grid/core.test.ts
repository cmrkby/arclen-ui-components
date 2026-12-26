// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {defaults,render,mount,resolveSettings} from './src/core';
import {axis,pan} from './src/core/hover';
import {post,url} from './src/core/settings';
import manifest from './component.json';

afterEach(()=>{
  document.body.replaceChildren();
  delete document.documentElement.dataset.thumbnail;
  vi.useRealTimers();
});
it('uses manifest defaults and rejects invalid options, crops and links',()=>{
  expect(Object.keys(defaults)).toEqual(manifest.settings.map(s=>s.key));
  const next=resolveSettings({view:'unknown',slides:['null'],width:Infinity,animate:'no',ink:'red',accent:'#123456',zoom:900});
  expect(next).toEqual({...defaults,accent:'#123456',followTheme:false,zoom:24});
  expect(url('/notes')).toBe('/notes');
  for(const bad of ['javascript:alert(1)','//bad','/\\bad','https://user:pass@example.com','data:text/html,x'])expect(url(bad)).toBe('');
  const p=post(JSON.stringify({title:'One',x:-10,y:'13',zoom:230,phoneZoom:134,phoneX:78,image:'data:image/svg+xml,evil'}));
  expect(p?.src).toBe('');
  expect(p?.crop).toEqual({x:0,y:13,zoom:200});
  expect(p?.phone).toEqual({x:78,y:13,zoom:134});
});
it('renders safe article text and working native disclosures before mount',()=>{
  const el=document.createElement('div');
  el.innerHTML=render({heading:'<script>',slides:[JSON.stringify({title:'<img>',body:'<em>body</em>',href:'javascript:alert(1)'}),
    JSON.stringify({title:'External',href:'/more'})]});
  expect(el.querySelector('script,img,em')).toBeNull();
  expect(el.querySelector('summary')?.textContent).toBe('<img>');
  expect(el.querySelector('.bg-text')?.textContent).toBe('<em>body</em>');
  expect(el.querySelector('a')?.getAttribute('href')).toBe('/more');
  expect(el.querySelector<HTMLButtonElement>('.bg-toggle')?.hidden).toBe(true);
});
it('renders one readable label and keeps the mark decorative across eyebrow styles',()=>{
  const host=document.body.appendChild(document.createElement('div'));
  host.innerHTML=render();
  expect(host.querySelector('.bg-label')?.textContent).toBe('Blog');
  expect(host.querySelector('[data-eyebrow=bell][data-idle] .bg-shell')).not.toBeNull();
  expect(host.querySelector('.bg-clapper')).not.toBeNull();
  expect(resolveSettings({eyebrowStyle:'unknown'}).eyebrowStyle).toBe('bell');
  const ctl=mount(host,{animate:false,label:'studio notes / UI'});
  expect(host.querySelector('.bg-caption')?.textContent).toBe('Studio Notes / UI');
  ctl.update({eyebrowStyle:'horizon'});
  expect(host.querySelector('[data-eyebrow=horizon] .bg-water')).not.toBeNull();
  expect(host.querySelector('.bg-bell')).toBeNull();
  ctl.update({eyebrowStyle:'pearl',eyebrowIdle:false});
  expect(host.querySelector('[data-eyebrow=pearl] .bg-mark')?.getAttribute('aria-hidden')).toBe('true');
  expect(host.querySelector('.bg-water,[data-idle]')).toBeNull();
  ctl.update({eyebrowStyle:'original'});
  expect(host.querySelector('[data-eyebrow=original]')?.textContent).toBe('Studio Notes / UI');
  expect(host.querySelector('.bg-mark')).toBeNull();
  expect(host.querySelector('.bg-scramble')).toBeNull();
  ctl.update({eyebrow:false});
  expect(host.querySelector('.bg-label')).toBeNull();
  expect(host.querySelector('h2')?.textContent).toBe('Field notes');
  ctl.destroy();
});
it('keeps the index and restores focus to the first article after reading another',()=>{
  const el=document.body.appendChild(document.createElement('div'));
  const ctl=mount(el,{animate:false});
  const button=(selector:string)=>el.querySelector<HTMLElement>(selector)!;
  button('.bg-toggle').click();
  expect(button('section').dataset.view).toBe('list');
  const opener=button('summary');
  opener.click();
  expect(button('.bg-main').hidden).toBe(true);
  button('[data-next]').click();
  expect(button('.bg-story h2').textContent).toBe(post(defaults.slides[1])!.title);
  button('.bg-story h2').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  expect(document.activeElement).toBe(opener);
  expect(button('section').dataset.view).toBe('list');
  ctl.update({slides:[defaults.slides[2]],view:'cards'});
  button('summary').click();
  expect(el.querySelector('[data-next]')).toBeNull();
  button('[data-back]').click();
  ctl.destroy();
  expect(el.childElementCount).toBe(0);
});
it('stops the thumbnail cycle when paused and cancels it on teardown',()=>{
  vi.useFakeTimers();
  document.documentElement.dataset.thumbnail='';
  const el=document.body.appendChild(document.createElement('div'));
  const ctl=mount(el);
  ctl.pause();vi.advanceTimersByTime(1700);
  expect(el.querySelector('[data-lit]')).toBeNull();
  ctl.resume();vi.advanceTimersByTime(800);
  expect(el.querySelector('[data-lit]')).toBeTruthy();
  ctl.destroy();ctl.replay();vi.advanceTimersByTime(2200);
  expect(el.innerHTML).toBe('');
});

it('keeps foreground details tied to their illustration, never to the card slot',()=>{
  const el=document.createElement('div');
  const upload=JSON.stringify({title:'My cover',image:'/own.webp',alt:'Waves'});
  el.innerHTML=render({slides:[defaults.slides[2],upload,defaults.slides[0]]});
  const cards=el.querySelectorAll('.bg-card');
  expect(cards[0].querySelector('.bg-near img')?.getAttribute('src')).toContain('lake-near');
  expect(cards[1].querySelector('.bg-near')).toBeNull();
  expect(cards[1].querySelector('img')?.alt).toBe('Waves');
  expect(cards[2].querySelector('.bg-near')?.getAttribute('aria-hidden')).toBe('true');
});
it('gives the same drift at 60 and 120 Hz and carries velocity through reversals',()=>{
  const slow=axis(),fast=axis();
  for(let i=0;i<12;i++){
    fast.step(1,1000/120,370);
    expect(fast.step(1,1000/120,370)).toBeCloseTo(slow.step(1,1000/60,370),9);
  }
  const initial=slow.step(1,1,370);
  expect(slow.step(-1,1,370)).toBeGreaterThan(initial);
  expect(slow.step(-1,1500,370)).toBe(-1);
  slow.reset();
  expect(slow.step(0,12,370)).toBe(0);
});
it('keeps the reader open while timing changes and restores the active layout',()=>{
  const el=document.body.appendChild(document.createElement('div'));
  const ctl=mount(el,{animate:false});
  el.querySelector('button')!.click();el.querySelector('summary')!.click();
  const heading=el.querySelector('.bg-story h2');
  expect(document.activeElement).toBe(heading);
  ctl.update({openTime:450,closeTime:310,openEffect:'fade',textStagger:3.7});
  expect(el.querySelector('.bg-story h2')).toBe(heading);
  expect(document.activeElement).toBe(heading);
  expect(el.querySelector<HTMLElement>('.bg-reader')?.hidden).toBe(false);
  el.querySelector<HTMLButtonElement>('[data-back]')!.click();
  expect(el.querySelector('section')?.dataset.view).toBe('list');
  expect(el.querySelector('.bg-flight,.bg-depart')).toBeNull();
  ctl.destroy();
});
it('supports independent pointer direction, response and axis limits',()=>{
  expect(pan(defaults,.6,-.3)).toEqual({x:-.6,y:.3});
  expect(pan({...defaults,hoverMode:'follow',sensitivity:200},.6,-.3)).toEqual({x:1,y:-.6});
  expect(pan({...defaults,panAxis:'vertical'},.8,-1.6)).toEqual({x:0,y:1});
  expect(pan({...defaults,panAxis:'horizontal'},.8,-1.6)).toEqual({x:-.8,y:0});
  expect(pan({...defaults,hoverMode:'zoom'},.2,.8)).toEqual({x:0,y:0});
});
it('validates reader and hover settings without changing the approved look',()=>{
  const next=resolveSettings({hoverMode:'invalid',openEffect:'unknown',release:0,layerLag:999,
    textDelay:-10,nextZoom:404,readerSide:'right',nextEffect:'up',nextTime:789});
  expect(next).toMatchObject({eyebrowStyle:'bell',hoverMode:'inspect',openEffect:'shared',release:120,
    layerLag:400,textDelay:0,nextZoom:30,readerSide:'right',nextEffect:'up',nextTime:790});
  expect(render(next)).toContain('data-side="right"');
});
it('replays the current story without changing the original focus return target',()=>{
  const el=document.body.appendChild(document.createElement('div'));
  const ctl=mount(el,{openEffect:'instant',nextEffect:'instant'});
  const first=el.querySelector('summary')!;
  first.click();
  el.querySelector<HTMLButtonElement>('[data-next]')!.click();
  const title=el.querySelector('.bg-story h2')?.textContent;
  ctl.replay();
  expect(el.querySelector('.bg-story h2')?.textContent).toBe(title);
  expect(el.querySelector('.bg-flight,.bg-depart,.bg-previous')).toBeNull();
  el.querySelector<HTMLButtonElement>('[data-back]')!.click();
  expect(document.activeElement).toBe(first);
  ctl.destroy();
});
