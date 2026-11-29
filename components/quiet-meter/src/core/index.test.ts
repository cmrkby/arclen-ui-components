// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {mount,readinessTarget,render,resolveSettings} from './index';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe('Studio Loader', () => {
  it('starts server markup at 35%, with a Arclen mark and accessible loading state', () => {
    const host = document.createElement('div');
    host.innerHTML = render();
    expect(host.querySelector<HTMLElement>('.qm-fill')?.style.width).toBe('35%');
    expect(host.querySelector('.qm-overlay svg')?.getAttribute('viewBox')).toBe('0 0 632.39 699.46');
    expect(host.querySelector('.qm-overlay')?.textContent).toBe('');
    expect(host.querySelector('.qm-overlay')?.getAttribute('role')).toBe('status');
  });
  it('renders independent logo and progress treatments', () => {
    expect(render()).toContain('data-finish="silver"');
    expect(render({barStyle:'gradient'})).toContain('linear-gradient(90deg,#ff5a1f,#ffe1ad)');
    const solid = render({barStyle:'solid',fillColor:'#224488',shimmer:false});
    expect(solid).toContain('--qm-fill:#224488');
    expect(solid).not.toContain('class="qm-glint"');
    expect(resolveSettings({trackHeight:100,shimmerStrength:-5})).toMatchObject({trackHeight:24,shimmerStrength:0});
  });
  it('requests the fallback strip only when needed for custom lighting', () => {
    const host=document.createElement('div');
    host.innerHTML=render({gemLighting:'custom'});
    const strip=host.querySelector<HTMLImageElement>('.qm-gem img')!;
    expect(strip.hasAttribute('src')).toBe(false);
    expect(strip.dataset.src).toBeTruthy();
    host.innerHTML=render();
    expect(host.querySelector('.qm-gem img')?.hasAttribute('src')).toBe(true);
  });
  it('weights readiness and only releases the final percent after document, load and fonts', () => {
    expect(readinessTarget('loading',false,false,4,1)).toBe(34);
    expect(readinessTarget('interactive',false,true,4,2)).toBe(72);
    expect(readinessTarget('complete',false,true,0,0)).toBe(99);
    expect(readinessTarget('complete',true,false,0,0)).toBe(85);
    expect(readinessTarget('complete',true,true,0,0)).toBe(100);
  });
  it('rejects executable mark URLs, clamps values and escapes site text', () => {
    expect(resolveSettings({logo:'javascript:alert(1)',logoSize:-1,fadeDuration:Infinity})).toMatchObject({logo:'',logoSize:48,fadeDuration:600});
    expect(render({siteName:'<script>X</script>',logo:'./mark.png'})).toContain('&lt;script&gt;');
    expect(render({logo:'./mark.png'})).toContain('src="./mark.png"');
  });
  it('holds the still frame until playback changes, then eases, exits, replays and cleans up', () => {
    vi.useFakeTimers();
    vi.spyOn(document,'readyState','get').mockReturnValue('complete');
    vi.spyOn(document,'hidden','get').mockReturnValue(false);
    const host = document.createElement('div');
    const component = mount(host,{previewState:'hold'});
    vi.advanceTimersByTime(8000);
    const fill = () => host.querySelector<HTMLElement>('.qm-fill');
    expect(fill()?.style.width).toBe('35%');
    component.update({previewState:'play'});
    expect(fill()?.style.width).toBe('0%');
    vi.advanceTimersByTime(400);
    expect(parseFloat(fill()!.style.width)).toBeCloseTo(100*400/3000,0);
    vi.advanceTimersByTime(1104);
    expect(parseFloat(fill()!.style.width)).toBeCloseTo(50,0);
    vi.advanceTimersByTime(1346);
    expect(host.querySelector('.qm-exiting')).toBeNull();
    vi.advanceTimersByTime(300);
    expect(host.querySelector('.qm-exiting')).toBeTruthy();
    vi.advanceTimersByTime(650);
    expect(fill()).toBeNull();
    host.querySelector<HTMLButtonElement>('.qm-replay')!.click();
    expect(fill()?.style.width).toBe('0%');
    component.pause();
    vi.advanceTimersByTime(2000);
    expect(fill()?.style.width).toBe('0%');
    component.resume(); vi.advanceTimersByTime(400);
    expect(parseFloat(fill()!.style.width)).toBeGreaterThan(10);
    component.destroy();
    vi.advanceTimersByTime(4000);
    expect(host.childElementCount).toBe(0);
  });
});
