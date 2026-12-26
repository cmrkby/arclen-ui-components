'use client';
import {useEffect,useRef,useState,type HTMLAttributes} from 'react';
import {mount,render,resolveSettings,type Settings,type Post} from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type BlogGridProps=Partial<Settings>&Omit<HTMLAttributes<HTMLDivElement>,keyof Settings|'children'|'dangerouslySetInnerHTML'>&{
  posts?:Post[];
  paused?:boolean;
};
export type {Post};
export function BlogGrid({posts,paused=false,...props}:BlogGridProps){
  const attributes:Record<string,unknown>={...props};
  for(const field of manifest.settings)delete attributes[field.key];
  const settings=resolveSettings(posts?{...props,slides:posts.map(p=>JSON.stringify(p))}:props);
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
  return <div {...attributes} data-blog-grid={manifest.id} ref={host} dangerouslySetInnerHTML={initial}/>;
}
export {BlogGrid as Component};
export default BlogGrid;
