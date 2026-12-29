'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {mount,render,resolveSettings,type Settings} from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type FAQSpotlightProps=Partial<Settings>&{
 className?:string;
 style?:CSSProperties;
 paused?:boolean;
};

export function FAQSpotlight({className,style,paused=false,...props}:FAQSpotlightProps){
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
 return <div ref={host} data-faq-spotlight={manifest.id} className={className} style={style} dangerouslySetInnerHTML={initial}/>;
}
export {FAQSpotlight as Component};
export default FAQSpotlight;
