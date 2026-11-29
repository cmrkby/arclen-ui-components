"use client";
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import manifest from '../../component.json';
import {mount,render,resolveSettings,type Settings} from '../core';
import '../styles.css';
export type {Settings} from '../core';
export type ChromaticWaveProps=Partial<Settings>&{className?:string;style?:CSSProperties;paused?:boolean};
export function ChromaticWave({className='',style,paused=false,...input}:ChromaticWaveProps){
 const host=useRef<HTMLDivElement>(null),controller=useRef<ReturnType<typeof mount>|null>(null);
 const serialized=JSON.stringify(resolveSettings(input));
 const initialSettings=useRef(serialized);
 const [markup]=useState(()=>({__html:render(JSON.parse(serialized))}));
 useEffect(()=>{if(!host.current)return;const instance=mount(host.current,JSON.parse(initialSettings.current));controller.current=instance;return()=>{instance.destroy();controller.current=null}},[]);
 useEffect(()=>{controller.current?.update(JSON.parse(serialized));if(paused)controller.current?.pause();else controller.current?.resume()},[serialized,paused]);
 return <div ref={host} data-component={manifest.id} className={className} style={style} dangerouslySetInnerHTML={markup}/>;
}
export {ChromaticWave as Component};
export default ChromaticWave;
