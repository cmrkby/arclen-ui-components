'use client';
import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {mount,render,resolveSettings,type Settings} from '../core';
import '../styles.css';
export {scenes,lightPresets,cursorPresets} from '../core/presets';

export type DotVeilProps=Partial<Settings>&{children?:ReactNode;className?:string;style?:CSSProperties;paused?:boolean};
export function DotVeil({className,style,children,paused,...input}:DotVeilProps){
 const host=useRef<HTMLDivElement>(null);
 const controller=useRef<ReturnType<typeof mount>|null>(null);
 const [initial]=useState(()=>resolveSettings(input));
 const [html]=useState(()=>({__html:render(initial)}));
 const options=JSON.stringify(resolveSettings(input));
 useEffect(()=>{
  const mounted=mount(host.current!,initial);
  controller.current=mounted;
  return ()=>{mounted.destroy();controller.current=null};
 },[initial]);
 useEffect(()=>{controller.current?.update(JSON.parse(options))},[options]);
 useEffect(()=>{if(paused)controller.current?.pause();else controller.current?.resume()},[paused]);
 return <div className={className} data-veil-host="" style={{position:'relative',isolation:'isolate',width:'100%',height:children==null?'100%':undefined,minHeight:children==null?100:undefined,...style}}>
  <div ref={host} style={{position:'absolute',inset:0,zIndex:-1}} dangerouslySetInnerHTML={html}/>
  {children}
 </div>;
}
export const Component=DotVeil;
