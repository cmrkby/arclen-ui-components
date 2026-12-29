// @vitest-environment jsdom
import {it} from 'vitest';
import assert from 'node:assert/strict';
import {defaults,render,resolveSettings,mount} from './src/core';
import manifest from './component.json';

function fixture(input:unknown={}){
 const host=document.createElement('div');
 host.innerHTML=render(input);document.body.append(host);
 const api=mount(host,input);
 const tabs=Array.from(host.querySelectorAll<HTMLButtonElement>('.fs-tab'));
 const rows=Array.from(host.querySelectorAll('details'));
 const search=host.querySelector('input')!;
 function filter(value:string){
  const input=host.querySelector('input')!;
  input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
 }
 const press=(n:number)=>rows[n].querySelector('summary')!.click();
 return {host,api,tabs,rows,search,filter,press,close(){api.destroy();host.remove()}};
}
it('validates the default, presets, limits and untrusted topics',()=>{
 assert.deepEqual(resolveSettings(defaults),defaults);
 for(const look of manifest.previews)assert.deepEqual(resolveSettings(look.settings),{...defaults,...look.settings});
 assert.equal(resolveSettings({start:8,topics:defaults.topics.slice(0,2)}).start,2);
 assert.equal(resolveSettings({width:1,reach:Infinity}).width,720);
 for(const topics of [[],['{'],['{}'],['null'],[...defaults.topics,defaults.topics[0]]]){
  assert.deepEqual(resolveSettings({topics}).topics,defaults.topics);
 }
});
it('escapes copy and rejects unsafe destinations, font names and colours',()=>{
 const bad='<img src=x onerror="alert(1)">';
 const topics=[JSON.stringify({id:'a',icon:'team',label:bad,items:[{id:'b',q:bad,a:bad}]})];
 for(const href of ['javascript:alert(1)','//evil.test','/\\example.org','mailto:a@b.com%0aBcc:x','data:text/html,hi']){
  const out=render({heading:bad,topics,href,googleFont:'bad;url()',tile:'url(x)'});
  assert.doesNotMatch(out,/<img|<a |url\(/);assert.match(out,/&lt;img/);
 }
});
it('shows every topic as a native disclosure without JavaScript',()=>{
 const host=document.createElement('div');host.innerHTML=render();
 assert.equal(host.querySelectorAll('details:not([hidden]) summary').length,20);
 assert.equal(host.querySelectorAll('details[open]').length,4);
 assert.equal(host.querySelectorAll('[id]').length,0);
});
it('returns to open answers and keeps a separate selection per topic',()=>{
 const f=fixture();
 f.press(1);f.tabs[1].click();f.press(6);f.tabs[0].click();
 assert.ok(f.rows[0].open&&f.rows[1].open&&f.rows[6].open);
 assert.ok(f.rows[6].parentElement!.hidden);
 f.api.update({tile:'#202124'});
 assert.equal(f.host.querySelector('details'),f.rows[0]);f.close();
});
it('finds answers across groups and Escape restores the previous view',()=>{
 const f=fixture();
 f.press(1);f.filter('CLÍP');assert.equal(f.host.querySelectorAll('details:not([hidden])').length,1);
 f.filter('qzx');assert.ok(f.host.textContent?.includes(defaults.empty));
 f.search.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert.equal(f.search.value,'');assert.equal(document.activeElement,f.search);
 assert.ok(f.rows[1].open&&!f.rows[1].hidden);f.close();
});
it('supports single-open mode and can reset groups on return',()=>{
 const f=fixture({remember:false,multiple:false});
 f.press(1);assert.ok(!f.rows[0].open&&f.rows[1].open);
 f.tabs[1].click();f.tabs[0].click();assert.ok(f.rows[0].open&&!f.rows[1].open);f.close();
});
it('restores focus by ID when a topic is edited and moves arrow focus',()=>{
 const f=fixture();
 f.tabs[0].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
 assert.equal(document.activeElement,f.tabs[1]);
 f.api.update({heading:'Updated'});
 assert.equal(document.activeElement,f.host.querySelector('[aria-pressed=true]'));
 assert.equal(f.host.querySelector('h2')!.textContent,'Updated');f.close();
});
it('keeps each instance independent and cancels work on destroy',()=>{
 const f=fixture(),g=fixture();
 f.press(1);assert.equal(g.rows[1].open,false);
 f.api.pause();assert.ok(f.host.querySelector('[data-still]'));f.api.resume();
 f.api.destroy();f.api.update({heading:'Ignored'});f.tabs[1].click();
 assert.equal(f.host.querySelector('h2')!.textContent,defaults.heading);
 assert.equal(f.host.querySelectorAll('details[hidden]').length,0);
 assert.ok(g.host.querySelector('[data-live]'));f.close();g.close();
});
it('marks folded matches without changing original punctuation, accents or markup',()=>{
 const q='Café or cafe\u0301?',a='Use <script> & [a+b] in a note.';
 const f=fixture({topics:[JSON.stringify({id:'x',icon:'book',label:'Library',items:[{id:'one',q,a}]})]});
 f.filter('cafe CAF [a+b] library');
 const marks=()=>Array.from(f.host.querySelectorAll('mark'),node=>node.textContent);
 assert.deepEqual(marks(),['Library','Café','cafe\u0301','[a+b]']);
 f.filter('<script>');
 assert.deepEqual(marks(),['<script>']);
 assert.ok(!f.host.querySelector('script'));
 f.api.update({highlight:false});
 assert.deepEqual(marks(),[]);
 assert.equal(f.rows[0].hidden,false);
 f.api.update({highlight:true});
 assert.deepEqual(marks(),['<script>']);
 f.api.destroy();
 assert.ok(!f.host.querySelector('mark'));
 assert.equal(f.host.querySelector('summary')!.textContent,q);
 assert.equal(f.host.querySelector('.fs-fold p')!.textContent,a);
 f.close();
});
it('refreshes the search index and highlights after a topic edit',()=>{
 const f=fixture();
 f.filter('quartz');
 assert.ok(f.rows.every(row=>row.hidden));
 const topics=[JSON.stringify({id:'start',icon:'audio',label:'Sound',items:[{id:'x',q:'What is quartz?',a:'A mineral.'}]})];
 f.api.update({topics,start:1});
 assert.equal(f.host.querySelector('details:not([hidden]) mark')?.textContent,'quartz');
 f.filter('');
 assert.ok(!f.host.querySelector('mark'));
 f.close();
});
