'use client';
import {useEffect,useRef,useState,type HTMLAttributes} from 'react';
import {mount,render,resolveSettings,type Settings,type Member} from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type TeamGridProps=Partial<Settings>&Omit<HTMLAttributes<HTMLDivElement>,keyof Settings|'children'|'dangerouslySetInnerHTML'>&{
  members?:Member[];
  paused?:boolean;
};
export type {Member};
export function TeamGrid({members,paused=false,...props}:TeamGridProps){
  const attributes:Record<string,unknown>={...props};
  for(const field of manifest.settings)delete attributes[field.key];
  const settings=resolveSettings(members?{...props,slides:members.map(p=>JSON.stringify(p))}:props);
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
  return <div {...attributes} data-team-grid={manifest.id} ref={host} dangerouslySetInnerHTML={initial}/>;
}
export {TeamGrid as Component};
export default TeamGrid;
