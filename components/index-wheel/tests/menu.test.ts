// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { defaults, mount, render, resolveSettings } from '../src/core';
import { offset, entranceProgress } from '../src/core/wheel';

afterEach(() => document.body.replaceChildren());

test('reordering moves each label, address and image together', () => {
  const items = [JSON.stringify({label:'Current',href:'#now',image:'plate-03'}), ...defaults.items];
  const settings = resolveSettings({items:items.reverse()});
  expect(settings.items.at(-1)).toContain('#now');
  expect(render(settings)).toContain('href="#now"');
  expect(render({wordmark:'<script>'})).toContain('&lt;script&gt;');
});
test('unsafe destinations, invalid lists and malformed values fail', () => {
  for (const value of ['//example.com','javascript:alert(1)','https://','x\\evil']) {
    expect(() => resolveSettings({items:[JSON.stringify({label:'Test',href:value})]})).toThrow();
  }
  for (const input of [{items:[]},{items:['bad JSON']},{accent:'red'},{startOpen:1},{unknown:true}]) {
    expect(() => resolveSettings(input)).toThrow();
  }
});
test('wrap selects the closest item and the entrance decelerates to its rest point', () => {
  expect(offset(7,0,8)).toBe(-1);
  expect(offset(0,7,8)).toBe(1);
  expect(entranceProgress(.4)).toBeGreaterThan(.9);
  expect(entranceProgress(1)).toBeCloseTo(1);
});
test('open, keyboard step, select, escape, focus restoration and teardown', () => {
  const host=document.body.appendChild(document.createElement('div'));
  const ctl=mount(host,{animate:false});
  const button=(s:string)=>host.querySelector<HTMLButtonElement>(s)!;
  button('.mm-toggle').click();
  expect(document.activeElement).toBe(button('.mm-close'));
  expect(button('[aria-current=true] b').textContent).toBe('Riso');
  button('.mm-close').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'ArrowDown'}));
  expect(button('[aria-current=true]').dataset.item).toBe('1');
  let selected = '';
  host.addEventListener('meridian-select', e=> {selected=(e as CustomEvent).detail.label;});
  button('[aria-current=true]').click();
  expect(selected).toBe('Clay');
  expect(document.activeElement).toBe(button('.mm-toggle'));
  button('.mm-toggle').click();
  button('.mm-close').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Escape'}));
  expect(button('.mm-toggle').getAttribute('aria-expanded')).toBe('false');
  ctl.pause(); ctl.resume();
  ctl.update({wordmark:'Elsewhere'});
  expect(host.querySelector('header > span')?.textContent).toBe('Elsewhere');
  ctl.destroy();ctl.destroy();expect(host.children).toHaveLength(0);
});
