'use client';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
} from 'react';
import { mount, resolveSettings, type Settings } from '../core';
import { example, variables } from '../core/content';
import manifest from '../../component.json';
import '../styles.css';

export type { Settings } from '../core';
export type BorderBeamProps = Partial<Settings> &
  Omit<HTMLAttributes<HTMLDivElement>, keyof Settings | 'dangerouslySetInnerHTML'> & { paused?: boolean };
const keys = new Set(manifest.settings.map((s) => s.key));

export const BorderBeam = forwardRef<HTMLDivElement, BorderBeamProps>(function BorderBeam(
  { children, paused = false, className = '', style, ...props },
  ref,
) {
  const element = useRef<HTMLDivElement>(null);
  const effect = useRef<ReturnType<typeof mount> | null>(null);
  const settings = resolveSettings(props);
  const serialized = JSON.stringify(settings);
  const [initial] = useState(() => ({ serialized, html: { __html: example(settings) } }));
  const domProps = Object.fromEntries(Object.entries(props).filter(([key]) => !keys.has(key)));
  const custom = children != null;
  useImperativeHandle(ref, () => element.current!, []);
  useEffect(() => {
    const instance = mount(element.current!, JSON.parse(initial.serialized));
    effect.current = instance;
    return () => {
      instance.destroy();
      effect.current = null;
    };
  }, [initial, custom]);
  useEffect(() => {
    const instance = effect.current;
    if (!instance) return;
    instance.update(JSON.parse(serialized));
    if (paused) instance.pause();
    else instance.resume();
  }, [serialized, paused, custom]);
  return (
    <div
      {...domProps}
      ref={element}
      className={('aui-border-beam ' + className).trim()}
      data-component={manifest.id}
      data-auto={settings.followTheme}
      data-trigger={settings.trigger}
      data-mode={settings.mode}
      style={{ ...variables(settings), ...style } as CSSProperties}
    >
      {custom ? (
        <div key="content" className="bb-slot">
          {children}
        </div>
      ) : (
        <div key="example" className="bb-slot" data-example="" dangerouslySetInnerHTML={initial.html} />
      )}
      <div className="bb-light" aria-hidden="true" />
    </div>
  );
});
export { BorderBeam as Component };
export default BorderBeam;
