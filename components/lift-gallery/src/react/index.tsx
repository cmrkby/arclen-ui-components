'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {mount, render, resolveSettings, type Controller, type Settings} from '../core';
import '../styles.css';

export type LiftGalleryProps = Partial<Settings> & {className?: string; style?: CSSProperties; paused?: boolean};

export function LiftGallery({className, style, paused = false, ...settings}: LiftGalleryProps) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller | null>(null);
  const [initial] = useState(() => resolveSettings(settings));
  const [markup] = useState(() => ({__html: render(initial)}));
  const serialized = JSON.stringify(resolveSettings(settings));
  useEffect(() => {
    controller.current = mount(host.current!, initial);
    return () => { controller.current?.destroy(); controller.current = null; };
  }, [initial]);
  useEffect(() => { controller.current?.update(JSON.parse(serialized)); }, [serialized]);
  useEffect(() => { if (paused) controller.current?.pause(); else controller.current?.resume(); }, [paused]);
  return <div ref={host} className={className} style={{width:'100%',height:'100%',...style}} dangerouslySetInnerHTML={markup}/>;
}

export const Component = LiftGallery;

export { LiftGallery as FolioStack };
