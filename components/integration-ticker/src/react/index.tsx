'use client';
import {useEffect,useRef,useState,type HTMLAttributes} from 'react';
import {mount,render,resolveSettings,type Settings,type Integration} from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type IntegrationTickerProps=Partial<Settings>&Omit<HTMLAttributes<HTMLDivElement>,keyof Settings|'children'|'dangerouslySetInnerHTML'>&{
  integrations?:Integration[];
  paused?:boolean;
};
export type {Integration};
export function IntegrationTicker({integrations,paused=false,...props}:IntegrationTickerProps){
  const attributes:Record<string,unknown>={...props};
  for(const field of manifest.settings)delete attributes[field.key];
  const settings=resolveSettings(integrations?{...props,slides:integrations.map(p=>JSON.stringify(p))}:props);
  const [initial]=useState(()=>({__html:render(settings)}));
  const host=useRef<HTMLDivElement>(null),current=useRef(settings);
  const controller=useRef<ReturnType<typeof mount>|null>(null);
  const signature=JSON.stringify(settings);
  useEffect(()=>{current.current=settings;});
  useEffect(()=>{
    const instance=mount(host.current!,current.current);
    controller.current=instance;
    return ()=>{instance.destroy();controller.current=null;};
  },[]);
  useEffect(()=>{controller.current?.update(current.current);},[signature]);
  useEffect(()=>{
    if(paused)controller.current?.pause();
    else controller.current?.resume();
  },[paused]);
  return <div {...attributes} data-integration-ticker={manifest.id} ref={host} dangerouslySetInnerHTML={initial}/>;
}
export {IntegrationTicker as Component};
export default IntegrationTicker;
