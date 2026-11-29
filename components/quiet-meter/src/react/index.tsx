'use client';

import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {mount,render,resolveSettings,type Controller,type Settings} from '../core';
import '../styles.css';

export type QuietMeterProps = Partial<Settings> & {children?:ReactNode; paused?:boolean; className?:string; style?:CSSProperties};
export function QuietMeter({children,paused=false,className,style,...settings}: QuietMeterProps) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const [initial] = useState(() => resolveSettings(settings));
  const [markup] = useState(() => ({__html:render(initial)}));
  const [busy,setBusy] = useState(true);
  const serialized = JSON.stringify(resolveSettings(settings));
  useEffect(() => {
    const node = host.current!;
    const ready = () => setBusy(false);
    node.addEventListener('quiet-meter:ready',ready);
    controller.current = mount(node,initial);
    return () => { node.removeEventListener('quiet-meter:ready',ready); controller.current?.destroy(); controller.current = null; };
  },[initial]);
  useEffect(() => {
    controller.current?.update(JSON.parse(serialized));
    setBusy(!!host.current?.querySelector('.qm-overlay'));
  },[serialized]);
  useEffect(() => { if (paused) controller.current?.pause(); else controller.current?.resume(); },[paused]);
  return <div className={[children != null ? 'qm-custom' : '',className].filter(Boolean).join(' ')} style={{width:'100%',height:'100%',...style}}>
    {children != null && <div inert={busy} aria-busy={busy}>{children}</div>}
    <div ref={host} className="qm-runtime" style={{height:'100%'}} dangerouslySetInnerHTML={markup}/>
  </div>;
}
export const GlintLoader = QuietMeter;
export type GlintLoaderProps = QuietMeterProps;
export const ArclenStudio = QuietMeter;
export type ArclenStudioProps = QuietMeterProps;
export const Component = ArclenStudio;

export { QuietMeter as StudioLoader };
