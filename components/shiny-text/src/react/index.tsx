'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { mount, render, resolveSettings, type Settings } from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type ShinyTextProps = Partial<Settings> & {
  className?: string;
  style?: CSSProperties;
  paused?: boolean;
  children?: string;
};
export function ShinyText({ className, style, paused = false, children, ...settings }: ShinyTextProps) {
  const config = resolveSettings(children===undefined ? settings :
    {variant:'inline',...settings,text:settings.text??children});
  const [initial] = useState(() => ({ __html: render(config) }));
  const controller = useRef<ReturnType<typeof mount> | null>(null);
  const host = useRef<HTMLSpanElement>(null);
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
    <span
      ref={host}
      className={className}
      style={style}
      data-shiny-text={manifest.id}
      dangerouslySetInnerHTML={initial}
    />
  );
}
export { ShinyText as Component };
export default ShinyText;
