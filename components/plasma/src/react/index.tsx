'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {mount,render,resolveSettings,type Settings} from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type PlasmaProps=Partial<Settings>&{
 className?:string;
 style?:CSSProperties;
 paused?:boolean;
};

export function Plasma({className,style,paused=false,...props}:PlasmaProps){
 const config=resolveSettings(props);
 const host=useRef<HTMLDivElement>(null);
 const api=useRef<ReturnType<typeof mount>|null>(null);
 const [initial]=useState(()=>({__html:render(config)}));
 const changes=JSON.stringify(config);
 const latest=useRef(config);
 useEffect(()=>{latest.current=config});
 useEffect(()=>{
  const instance=mount(host.current!,latest.current);
  api.current=instance;
  return ()=>{instance.destroy();api.current=null};
 },[]);
 useEffect(()=>{api.current?.update(latest.current)},[changes]);
 useEffect(()=>{if(paused)api.current?.pause();else api.current?.resume()},[paused]);
 return <div ref={host} data-plasma={manifest.id} className={className} style={config.fill==="stretch"?{height:"100%",...style}:style} dangerouslySetInnerHTML={initial}/>;
}
export {Plasma as Component};
export default Plasma;
