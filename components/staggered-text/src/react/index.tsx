'use client';
import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import manifest from '../../component.json';
import {mount,render,resolveSettings,type Settings} from '../core';
import '../styles.css';

export type StaggeredTextProps=Partial<Settings>&{
  as?:'h1'|'h2'|'h3'|'h4'|'h5'|'h6'|'p'|'span'|'div';
  children?:string;
  className?:string;
  style?:CSSProperties;
  paused?:boolean;
  play?:boolean;
  onAnimationComplete?:()=>void;
};

export function StaggeredText({as:Tag='div',className,style,children,paused=false,play,onAnimationComplete,...settings}:StaggeredTextProps){
  const config=resolveSettings({
    ...(children===undefined?{}:{text:children,clock:false,layout:'flow',transparent:true,mode:'once'}),
    ...settings,...(play===undefined?{}:{mode:'once'})
  });
  const [initial]=useState(()=>({__html:render(config)}));
  const host=useRef<HTMLSpanElement>(null);
  const live=useRef<ReturnType<typeof mount>|null>(null);
  const latest=useRef({config,onAnimationComplete,paused,play});
  const signature=JSON.stringify(config);
  useLayoutEffect(()=>{latest.current={config,onAnimationComplete,paused,play}});
  useLayoutEffect(()=>{
    const node=host.current!;
    const instance=mount(node,latest.current.config);
    const done=()=>latest.current.onAnimationComplete?.();
    node.addEventListener('staggercomplete',done);
    live.current=instance;
    return ()=>{node.removeEventListener('staggercomplete',done);instance.destroy();live.current=null};
  },[Tag]);
  useLayoutEffect(()=>{
    const instance=live.current;
    if(!instance)return;
    instance.update(latest.current.config);
    if(play===false){instance.seek(0);instance.pause()}
    else if(paused)instance.pause();
    else instance.resume();
  },[Tag,signature,paused,play]);
  useLayoutEffect(()=>{if(play===true)live.current?.replay()},[play]);
  return <Tag className={className} style={style} data-staggered-text={manifest.id}>
    <span style={{display:'block'}} ref={host} dangerouslySetInnerHTML={initial}/>
  </Tag>;
}
export {StaggeredText as Component};
export default StaggeredText;
