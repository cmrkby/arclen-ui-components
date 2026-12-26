'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {mount,render,resolveSettings,type Settings,type Choices,type Change,type Decision} from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type {Choices,Decision};
export type CookiePreferencesProps = Partial<Settings> & {
  className?:string;
  style?:CSSProperties;
  paused?:boolean;
  value?:Choices|null;
  defaultValue?:Choices|null;
  onChange?:(value:Choices,reason:Decision)=>void;
  onManage?:()=>void;
  onAccept?:(value:Choices)=>void;
  onReject?:(value:Choices)=>void;
  onSave?:(value:Choices)=>void;
};

export function CookiePreferences({
  className,style,paused=false,value,defaultValue,onChange,onManage,onAccept,onReject,onSave,...settings
}:CookiePreferencesProps) {
  const config=resolveSettings(settings);
  const [initial]=useState(()=>({__html:render(config)}));
  const host=useRef<HTMLDivElement>(null);
  const controller=useRef<ReturnType<typeof mount>|null>(null);
  const current=useRef({config,value,defaultValue,onChange,onManage,onAccept,onReject,onSave});
  useEffect(()=>{
    current.current={config,value,defaultValue,onChange,onManage,onAccept,onReject,onSave};
  });
  useEffect(()=>{
    const node=host.current!;
    const api=mount(node,current.current.config);
    controller.current=api;
    const start=current.current;
    if(start.value===undefined && start.defaultValue)api.setValue(start.defaultValue);
    function manage(e:Event){
      if(e.target===node)current.current.onManage?.();
    }
    function change(e:Event){
      if(e.target!==node)return;
      const {choices,reason}=(e as CustomEvent<Change>).detail;
      const callbacks=current.current;
      const prior=callbacks.value;
      if(prior!==undefined && (prior?.preferences!==choices.preferences || prior?.analytics!==choices.analytics))e.preventDefault();
      callbacks.onChange?.({...choices},reason);
      const specific={accept:callbacks.onAccept,reject:callbacks.onReject,save:callbacks.onSave};
      specific[reason]?.(choices);
    }
    node.addEventListener('cookie-preferences:manage',manage);
    node.addEventListener('cookie-preferences:change',change);
    return ()=>{
      node.removeEventListener('cookie-preferences:manage',manage);
      node.removeEventListener('cookie-preferences:change',change);
      api.destroy();
      controller.current=null;
    };
  },[]);
  const signature=JSON.stringify(config);
  const noDecision=value===null;
  useEffect(()=>controller.current?.update(current.current.config),[signature]);
  useEffect(()=>{
    const {value:next}=current.current;
    if(next!==undefined)controller.current?.setValue(next);
  },[noDecision,value?.preferences,value?.analytics]);
  useEffect(()=>{
    if(paused)controller.current?.pause();
    else controller.current?.resume();
  },[paused]);
  return <div ref={host} className={className} style={style} data-cookie-preferences={manifest.id} dangerouslySetInnerHTML={initial}/>;
}
export {CookiePreferences as Component};
export default CookiePreferences;
