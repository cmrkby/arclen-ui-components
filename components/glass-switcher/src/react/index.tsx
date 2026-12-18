'use client';
import {
  forwardRef,
  useRef,
  useState,
  useId,
  useEffect,
  useImperativeHandle,
  type HTMLAttributes,
} from 'react';
import { mount, render, resolveSettings, type Settings } from '../core';
import manifest from '../../component.json';
import '../styles.css';

export type GlassOption = { label: string; value: string };
export type GlassSwitcherProps = Partial<Settings> &
  Omit<
    HTMLAttributes<HTMLDivElement>,
    keyof Settings | 'children' | 'dangerouslySetInnerHTML' | 'defaultValue'
  > & {
    name?: string;
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    options?: readonly GlassOption[];
    paused?: boolean;
  };
const settingNames = new Set(manifest.settings.map((s) => s.key));
export const GlassSwitcher = forwardRef<HTMLDivElement, GlassSwitcherProps>(function GlassSwitcher(
  { options, name, value, defaultValue, onValueChange, style, paused = false, ...props },
  ref,
) {
  const id = useId(),
    group = name || 'glass-' + id;
  const custom = options && options.length >= 2 ? options.slice(0, 5) : undefined;
  const keys = custom?.map((o) => o.value);
  const config = resolveSettings(
    custom
      ? {
          ...props,
          count: custom.length,
          display: props.display ?? 'text',
          initial: props.initial ?? '1',
          ...Object.fromEntries(custom.map((o, i) => ['label' + (i + 1), o.label])),
        }
      : props,
  );
  const attrs = Object.fromEntries(Object.entries(props).filter(([key]) => !settingNames.has(key)));
  const hooks = { value, defaultValue, keys, onValueChange, name: group };
  const [initial] = useState(() => ({ __html: render(config, group, hooks) }));
  const host = useRef<HTMLDivElement>(null),
    instance = useRef<ReturnType<typeof mount> | null>(null);
  const latest = useRef({ config, hooks });
  const serialized = JSON.stringify([config, keys, value]);
  useImperativeHandle(ref, () => host.current!, []);
  useEffect(() => {
    latest.current = { config, hooks };
  });
  useEffect(() => {
    const controller = mount(host.current!, latest.current.config, {
      name: group,
      get keys() {
        return latest.current.hooks.keys;
      },
      get value() {
        return latest.current.hooks.value;
      },
      defaultValue: latest.current.hooks.defaultValue,
      onValueChange: (v) => latest.current.hooks.onValueChange?.(v),
    });
    instance.current = controller;
    return () => {
      controller.destroy();
      instance.current = null;
    };
  }, [group]);
  useEffect(() => {
    instance.current?.update(latest.current.config);
  }, [serialized]);
  useEffect(() => {
    if (paused) instance.current?.pause();
    else instance.current?.resume();
  }, [paused, group]);
  return (
    <div
      {...attrs}
      ref={host}
      style={{ display: 'inline-block', maxWidth: '100%', verticalAlign: 'middle', ...style }}
      dangerouslySetInnerHTML={initial}
    />
  );
});
export { GlassSwitcher as Component };
export default GlassSwitcher;
