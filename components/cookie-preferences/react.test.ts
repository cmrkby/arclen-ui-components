// @vitest-environment jsdom
import {act,createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,expect,it,vi} from 'vitest';
import {CookiePreferences,type CookiePreferencesProps} from './src/react';

afterEach(()=>{document.body.replaceChildren();vi.unstubAllGlobals();});
function fixture() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);
  const node=document.createElement('div');
  document.body.append(node);
  const root=createRoot(node);
  const update=(props:CookiePreferencesProps)=>act(()=>root.render(createElement(CookiePreferences,props)));
  const click=(name:string)=>act(()=>node.querySelector<HTMLButtonElement>('[data-action="'+name+'"]')!.click());
  const view=()=>node.querySelector('.aui-cookie-preferences')?.getAttribute('data-view');
  return {node,update,click,view,unmount:()=>act(()=>root.unmount())};
}

it('waits for a controlled decision and uses the latest callbacks',()=>{
  const {update,click,view,unmount}=fixture();
  const first=vi.fn(),onChange=vi.fn(),onReject=vi.fn();
  update({value:null,onChange:first});
  update({value:null,onChange,onReject});
  click('reject');
  const value={preferences:false,analytics:false};
  expect(first).not.toHaveBeenCalled();
  expect(onReject).toHaveBeenCalledWith(value);
  expect(onChange).toHaveBeenCalledWith(value,'reject');
  expect(view()).toBe('notice');
  update({value,onChange});
  expect(view()).toBe('saved');
  update({value:null,onChange});
  expect(view()).toBe('notice');
  expect(onChange).toHaveBeenCalledTimes(1);
  unmount();
});
it('restores an uncontrolled value, keeps a draft through rerenders and saves once',()=>{
  const {update,click,view,unmount}=fixture();
  const onSave=vi.fn(),onManage=vi.fn(),defaultValue={analytics:true,preferences:false};
  update({defaultValue,onSave,onManage});
  expect(view()).toBe('saved');
  click('edit');
  click('preferences');
  update({defaultValue,onSave,onManage,heading:'Our choices'});
  expect(view()).toBe('options');
  click('save');
  expect(onManage).toHaveBeenCalledTimes(1);
  expect(onSave).toHaveBeenCalledExactlyOnceWith({preferences:true,analytics:true});
  expect(view()).toBe('saved');
  unmount();
});
