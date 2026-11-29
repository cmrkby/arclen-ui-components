'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {mount,render,resolveSettings,type Settings} from '../core';
import '../styles.css';

export type RippleGridProps=Partial<Settings> & {className?:string;style?:CSSProperties;paused?:boolean};
export function RippleGrid({className,style,paused,...settings}:RippleGridProps) {
  const host=useRef<HTMLDivElement>(null);
  const controller=useRef<ReturnType<typeof mount>|null>(null);
  const [initial]=useState(()=>resolveSettings(settings));
  const [markup]=useState(()=>({__html:render(initial)}));
  const options=JSON.stringify(resolveSettings(settings));
  useEffect(()=>{
    const mounted=mount(host.current!,initial);
    controller.current=mounted;
    return ()=>{mounted.destroy();controller.current=null;};
  },[initial]);
  useEffect(()=>{controller.current?.update(JSON.parse(options));},[options]);
  useEffect(()=>{if(paused) controller.current?.pause();else controller.current?.resume();},[paused]);
  return <div ref={host} className={className} style={{width:'100%',height:'100%',minWidth:0,...style}} dangerouslySetInnerHTML={markup}/>;
}
export const Component=RippleGrid;
