// @vitest-environment jsdom
import {it} from 'vitest';
import assert from 'node:assert/strict';
import {advance,aim,createStroke} from './src/core/pointer';
import manifest from './component.json';
import {defaults,resolveSettings,mount,render,cue,drawingSize} from './src/core';

function fixture(value:unknown={}){
 const host=document.createElement('div');
 host.innerHTML=render(value);document.body.append(host);
 const api=mount(host,value);
 return {host,api,close(){api.destroy();host.remove()}};
}
it('ships Solstice and validates all six starting looks',()=>{
 assert.equal(manifest.previews.length,6);
 assert.equal(manifest.previews[0].name,'Solstice');
 assert.deepEqual(resolveSettings(manifest.previews[0].settings),defaults);
 for(const look of manifest.previews)assert.deepEqual(resolveSettings(look.settings),{...defaults,...look.settings});
});
it('enters at the actual pointer, follows a fast reversal and comes to rest',()=>{
 const p=createStroke();
 aim(p,.1,.8);advance(p,defaults,16,2);
 assert.equal(p.x,.1);assert.equal(p.speed,0);
 assert.ok(p.amount>0&&p.amount<.3);
 aim(p,.93,.8);advance(p,defaults,100,2);
 assert.ok(p.x>p.wakeX&&p.wakeX>p.tailX);
 assert.ok(p.dx>.75&&p.dy===0);
 const before=p.x;
 aim(p,.01,.8);advance(p,defaults,16,2);
 assert.ok(Math.abs(p.x-before)*2<=.064001);
 assert.ok(p.dx>0);
 advance(p,defaults,160,2);
 assert.ok(p.dx<0&&p.speed<=1);
 advance(p,defaults,1800,2);
 assert.equal(p.moving,false);
 assert.equal(p.x,.01);assert.equal(p.dx,0);assert.equal(p.speed,0);
 assert.equal(p.amount,1);
});
it('keeps short taps visible even if released between frames',()=>{
 const p=createStroke();
 aim(p,.75,.42,true);aim(p,.76,.42);p.inside=false;
 advance(p,defaults,16,1);
 const start=p.impact;
 assert.ok(start>0&&p.amount>0);
 advance(p,defaults,60,1);
 assert.ok(p.impact>start&&p.impact<1);
 advance(p,defaults,1700,1);
 assert.deepEqual(p,createStroke());
});
it('preserves momentum on re-entry and bounds the speed of long jumps',()=>{
 const p=createStroke();
 aim(p,.04,.95);advance(p,defaults,600,1);
 p.inside=false;p.moving=true;
 advance(p,defaults,35,1);
 const old=p.amount;
 aim(p,1.7,-.1);advance(p,defaults,16,1);
 assert.ok(p.amount>old&&p.amount<1);
 assert.equal(p.tx,1);assert.equal(p.ty,0);
 assert.ok(Math.hypot(.04-p.x,.95-p.y)<=.064001);
 assert.ok(p.speed>0&&p.speed<1);
 assert.deepEqual(createStroke().amount,0);
});
it('gives equivalent gestures the same weight across aspect ratios and frame rates',()=>{
 const sample=(dt:number,aspect:number)=>{
  const p=createStroke();
  aim(p,.12,.62);advance(p,defaults,384,aspect);
  aim(p,.12+.28/aspect,.56);
  for(let t=0;t<192;t+=dt)advance(p,defaults,dt,aspect);
  return [(p.x-.12)*aspect,p.dx,p.dy,p.speed,(p.tailX-.12)*aspect];
 };
 const base=sample(16,2);
 for(const interval of [6,8,12,32,48]){
  sample(interval,.5).forEach((v,i)=>assert.ok(Math.abs(v-base[i])<.012));
 }
});
it('allows a longer wake without slowing the leading edge or changing the colour preset',()=>{
 const run=(trail:number)=>{
  const p=createStroke(),settings=resolveSettings({...manifest.previews[1].settings,trail});
  assert.equal(settings.depth,0);
  assert.equal(settings.trail,trail);
  aim(p,.18,.65);advance(p,settings,200,1);
  aim(p,.62,.54);advance(p,settings,176,1);
  return p;
 };
 const a=run(60),b=run(640);
 assert.equal(a.x,b.x);assert.equal(a.speed,b.speed);
 assert.ok(a.tailX>b.tailX+.1);
});
it('bounds light and pointer controls and keeps values from an earlier edit',()=>{
 const s=resolveSettings({heat:Infinity,haze:-2,depth:400,lace:NaN,wake:0,press:123,parallax:17,ignite:-20,activeFps:89,trail:270});
 assert.equal(s.heat,defaults.heat);assert.equal(s.lace,defaults.lace);
 assert.equal(s.depth,100);assert.equal(s.haze,0);assert.equal(s.press,100);assert.equal(s.ignite,0);
 assert.equal(s.activeFps,60);assert.equal(s.trail,280);
 const custom=resolveSettings(manifest.previews[3].settings,s);
 assert.equal(custom.parallax,17);assert.equal(custom.wake,0);
});
it('clamps drawing settings and rejects non-finite values',()=>{
 const s=resolveSettings({fps:400,dpr:10,speed:-1,opacity:NaN,ground:'red',direction:'up',animate:'false'});
 assert.equal(s.fps,60);assert.equal(s.dpr,3);assert.equal(s.speed,0);assert.equal(s.opacity,defaults.opacity);
 assert.equal(s.direction,'forward');assert.equal(s.ground,defaults.ground);assert.equal(s.animate,true);
});
it('bounds high-density rendering and preserves aspect ratio',()=>{
 for(const [w,h] of [[320,680],[480,1120],[3840,2160],[7600,880]]){
  const [a,b]=drawingSize(w,h,4,defaults);
  assert.ok(a<=3060&&b<=3060&&a*b<=1350000);
  assert.ok(Math.abs(a/b/(w/h)-1)<.01);
 }
 assert.deepEqual(drawingSize(500,700,1,defaults),[400,560]);
});
it('bounds software rasterization before the first frame and respects the adaptive switch',()=>{
 for(const [w,h] of [[1440,372],[390,844],[2560,1440]]){
  const [a,b]=drawingSize(w,h,2,defaults,1,true);
  assert.ok(a*b<=64000);
  assert.ok(Math.abs(a/b/(w/h)-1)<.01);
  const manual={...defaults,adaptive:false};
  assert.deepEqual(drawingSize(w,h,2,manual,1,true),drawingSize(w,h,2,manual));
 }
});
it('keeps user copy inert and only emits safe nonempty destinations',()=>{
 const text='<img onerror=alert(1)>';
 const f=fixture({mode:'hero',heading:text,href:'javascript:alert(1)',secondHref:'/about',googleFont:"x';color:red"});
 assert.equal(f.host.querySelector('img'),null);
 assert.equal(f.host.querySelector('h2')?.textContent,text);
 assert.equal(f.host.querySelectorAll('a').length,1);
 assert.equal(f.host.querySelector('a')?.getAttribute('href'),'/about');
 assert.equal(f.host.innerHTML.includes('color:red'),false);
 for(const href of ['//evil.test','/\\example.org','data:text/html,test','javascript:alert(0)','https://me@example.org/'])assert.equal(resolveSettings({href}).href,'');
 f.close();
});
it('supports a transparent field without visible copy or interactive controls',()=>{
 const f=fixture({surface:'transparent',mode:'none'});
 assert.ok(f.host.querySelector('canvas'));
 assert.equal(f.host.querySelectorAll('a,button,select,h2').length,0);
 assert.equal(f.host.querySelector('section')?.style.getPropertyValue('--pl-bg'),'transparent');
 f.close();
});
it('uses local raster uploads and falls back to the ground colour on failure',()=>{
 const image='data:image/webp;base64,AA==';
 const f=fixture({surface:'photo',image,alt:'Trees'});
 const photo=f.host.querySelector('img')!;
 assert.equal(photo.alt,'Trees');
 photo.dispatchEvent(new Event('error'));assert.equal(photo.hidden,true);
 f.api.update({image:'data:image/svg+xml;base64,AA=='});assert.equal(f.host.querySelector('img')?.getAttribute('src'),image);
 f.api.update({image:''});assert.equal(f.host.querySelector('img'),null);
 f.close();
});
it('turns the light smoothly at the edge of each cue',()=>{
 assert.deepEqual(cue(defaults,0),{text:'Breathe in.',amplitude:0});
 assert.deepEqual(cue(defaults,4),{text:'Breathe out.',amplitude:1});
 assert.equal(cue(defaults,10).amplitude,0);
 assert.ok(cue(defaults,3.999).amplitude>.999);
 assert.equal(cue({...defaults,inTime:7},6).text,'Breathe in.');
});
it('keeps the session duration, canvas and edited content across colour changes',()=>{
 const f=fixture(),canvas=f.host.querySelector('canvas'),select=f.host.querySelector('select')!;
 select.value='3';select.dispatchEvent(new Event('change',{bubbles:true}));
 const button=f.host.querySelector('button')!;
 button.click();
 assert.equal(f.host.querySelector('label')?.hidden,true);
 f.api.update({color:'#334455'});assert.equal(select.value,'3');
 assert.equal(f.host.querySelector('canvas'),canvas);assert.equal(button.textContent,'Finish');
 button.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert.equal(button.textContent,'Begin');assert.equal(f.host.querySelector('time')?.hidden,true);
 f.api.update({heading:'Wait here',mode:'hero'});f.api.update(manifest.previews[1].settings);
 assert.equal(f.host.querySelector('h2')?.textContent,'Wait here');
 assert.equal(f.host.querySelector('select'),null);f.close();
});
it('stops a session when paused and completes it after the selected active time',()=>{
 const old=window.requestAnimationFrame,cancel=window.cancelAnimationFrame;
 const queue=new Map<number,FrameRequestCallback>();let id=0;
 window.requestAnimationFrame=cb=>{queue.set(++id,cb);return id};
 window.cancelAnimationFrame=k=>{queue.delete(k)};
 const step=(now:number)=>{const jobs=[...queue.values()];queue.clear();jobs.forEach(cb=>cb(now))};
 const f=fixture();
 try{
  const press=f.host.querySelector('button')!;
  press.click();step(100);step(5100);
  assert.equal(f.host.querySelector('h2')?.textContent,'Breathe out.');
  assert.equal(f.host.querySelector('time')?.textContent,'0:55');
  f.api.pause();assert.equal(queue.size,0);step(10000);f.api.resume();step(40000);
  assert.equal(f.host.querySelector('time')?.textContent,'0:55');
  step(96000);assert.equal(press.textContent,'Begin');assert.equal(f.host.querySelector('time')?.hidden,true);
  f.api.destroy();assert.equal(queue.size,0);
 }finally{f.close();window.requestAnimationFrame=old;window.cancelAnimationFrame=cancel}
});
it('isolates each instance and safely releases it twice',()=>{
 const a=fixture(),b=fixture();a.api.pause();a.api.update({mode:'none'});a.api.resume();
 assert.equal(a.host.querySelector('h2'),null);assert.equal(b.host.querySelector('h2')?.textContent,defaults.heading);
 a.api.destroy();a.api.resume();a.api.update({mode:'hero'});assert.equal(a.host.childElementCount,0);
 a.close();b.close();
});
