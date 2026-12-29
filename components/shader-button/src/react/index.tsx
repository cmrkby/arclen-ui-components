'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {mount,render,resolveSettings,type Settings} from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type ShaderButtonProps=Partial<Settings> & {
  children?:string;
  className?:string;
  style?:CSSProperties;
  paused?:boolean;
  onClick?:(event:MouseEvent)=>void;
};
export function ShaderButton({className,style,paused=false,children,onClick,...props}:ShaderButtonProps){
  const config=resolveSettings({...props,label:props.label??children});
  const signature=JSON.stringify(config);
  const [initial]=useState(()=>({__html:render(config)}));
  const host=useRef<HTMLSpanElement>(null);
  const current=useRef(config);
  const controller=useRef<ReturnType<typeof mount>|null>(null);
  useEffect(()=>{current.current=config});
  useEffect(()=>{
    const instance=mount(host.current!,current.current);
    controller.current=instance;
    return ()=>{instance.destroy();controller.current=null};
  },[]);
  useEffect(()=>{controller.current?.update(current.current)},[signature]);
  useEffect(()=>{if(paused)controller.current?.pause();else controller.current?.resume()},[paused]);
  useEffect(()=>{
    if(!onClick)return;
    const button=host.current!.querySelector('button')!;
    button.addEventListener('click',onClick);
    return ()=>button.removeEventListener('click',onClick);
  },[onClick]);
  return <span ref={host} className={className} style={style} data-shader-button={manifest.id} dangerouslySetInnerHTML={initial}/>;
}
export {ShaderButton as Component};
export default ShaderButton;
