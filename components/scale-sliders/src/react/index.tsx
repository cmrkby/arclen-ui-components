'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { mount, render, resolveSettings, type Settings } from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type ScaleSlidersProps = Partial<Settings> & {
  className?: string;
  style?: CSSProperties;
  paused?: boolean;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  onValueCommit?: (value: number) => void;
};
export function ScaleSliders({ className, style, paused = false, defaultValue, onValueChange, onValueCommit, ...settings }: ScaleSlidersProps) {
  const [start] = useState(defaultValue);
  const config = resolveSettings({value:start,...settings});
  const [initial] = useState(() => ({ __html: render(config) }));
  const controller = useRef<ReturnType<typeof mount> | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(config);
  const events = useRef({onValueChange,onValueCommit});
  useEffect(() => {
    current.current = config;
    events.current = {onValueChange,onValueCommit};
  });
  useEffect(() => {
    const node = host.current!;
    const instance = mount(node, current.current);
    controller.current = instance;
    const live = (e:Event) => events.current.onValueChange?.((e.target as HTMLInputElement).valueAsNumber);
    const commit = (e:Event) => events.current.onValueCommit?.((e.target as HTMLInputElement).valueAsNumber);
    node.addEventListener('input',live);
    node.addEventListener('change',commit);
    return () => {
      node.removeEventListener('input',live);
      node.removeEventListener('change',commit);
      instance.destroy();
      controller.current = null;
    };
  }, []);
  const signature = JSON.stringify(config);
  const controlled = settings.value !== undefined;
  useEffect(() => {
    const patch: Partial<Settings> = {...current.current};
    if (!controlled) delete patch.value;
    controller.current?.update(patch);
  }, [signature,controlled]);
  useEffect(() => {
    if (paused) controller.current?.pause();
    else controller.current?.resume();
  }, [paused]);
  return (
    <div ref={host} className={className} style={style} data-scale-sliders={manifest.id} dangerouslySetInnerHTML={initial} />
  );
}
export { ScaleSliders as Component };
export default ScaleSliders;
