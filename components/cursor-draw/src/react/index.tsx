'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { mount, render, resolveSettings, type Settings } from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type CursorDrawProps = Partial<Settings> & {
  className?: string;
  style?: CSSProperties;
  paused?: boolean;
};
export function CursorDraw({ className, style, paused = false, ...settings }: CursorDrawProps) {
  const config = resolveSettings(settings);
  const [initial] = useState(() => ({ __html: render(config) }));
  const controller = useRef<ReturnType<typeof mount> | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(config);
  const signature = JSON.stringify(config);
  useEffect(() => {
    current.current = config;
  });
  useEffect(() => {
    const instance = mount(host.current!, current.current);
    controller.current = instance;
    return () => {
      instance.destroy();
      controller.current = null;
    };
  }, []);
  useEffect(() => {
    controller.current?.update(current.current);
  }, [signature]);
  useEffect(() => {
    if (paused) controller.current?.pause();
    else controller.current?.resume();
  }, [paused]);
  return (
    <div
      ref={host}
      className={className}
      style={style}
      data-cursor-draw={manifest.id}
      dangerouslySetInnerHTML={initial}
    />
  );
}
export { CursorDraw as Component };
export default CursorDraw;
