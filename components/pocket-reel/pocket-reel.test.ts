// @vitest-environment jsdom
import {describe,expect,it} from 'vitest';
import {render,resolveSettings} from './src/core';
import {geometry,iris,ring,seat} from './src/core/geometry';
import {decodeSlide} from './src/core/settings';

describe('Pocket Reel',()=>{
  it('centres the handset and nearest card at independent portrait and landscape dimensions',()=>{
    const s=resolveSettings(),g=geometry(s);
    for(const [width,height,phoneX,phoneY,sideX,sideY] of [[415,920,45.585,128.208,327.965,215.801],[982,690,352.945,62.1,593.713,136.786]]){
      const unit=Math.min(height*.01,width*.0195),side=seat(1,8,s,g);
      expect((width-g.w*unit)/2).toBeCloseTo(phoneX,2);expect((height-g.h*unit)/2).toBeCloseTo(phoneY,2);
      expect(width/2+(side.x-g.cw*side.scale/2)*unit).toBeCloseTo(sideX,2);expect((height-g.ch*side.scale*unit)/2).toBeCloseTo(sideY,2);
    }
  });
  it('wraps both ends and keeps an adjacent card for a two-slide gallery',()=>{
    const s=resolveSettings(),g=geometry(s);
    expect(ring(7,8)).toBe(-1);expect(ring(-7,8)).toBe(1);
    expect(seat(4,8,s,g).opacity).toBe(0);expect(seat(1,2,s,g).opacity).toBe(1);
    expect(iris(.5,40,82,true).split(',')).toHaveLength(60);
  });
  it('keeps phone crop inherited, accepts video uploads, validates external sources',()=>{
    const row={src:'data:video/mp4;base64,AAAA',type:'video',zoom:145,frameX:20,frameY:30};
    expect(decodeSlide(JSON.stringify(row))).toMatchObject({video:true,src:row.src,x:20,mx:20,my:30,mz:145});
    expect(decodeSlide(JSON.stringify({...row,src:'javascript:alert(1)'}))?.src).toBe('');
    expect(decodeSlide(JSON.stringify({...row,src:'https://username@host/file.mp4'}))?.src).toBe('');
    expect(resolveSettings({items:[JSON.stringify(row)],openingItem:14}).openingItem).toBe(1);
  });
  it('plays custom videos and keeps all three handset finishes portable',()=>{
    const host=document.createElement('div');
    const items=[JSON.stringify({type:'video',src:'https://example.org/film.mp4',alt:'Ocean waves'})];
    for(const shellFinish of ['mist-blue','cosmic-orange','cloud-white']){
      host.innerHTML=render({items,shellFinish});
      expect(host.querySelector('.pr-stage')?.getAttribute('data-finish')).toBe(shellFinish);
      expect(host.querySelector('.pr-pane video')?.getAttribute('src')).toBe('https://example.org/film.mp4');
    }
  });
  it('starts with the selected image and safely exposes its description',()=>{
    const host=document.createElement('div');host.innerHTML=render({openingItem:2});
    expect(host.querySelector('.pr-stage')?.getAttribute('data-active')).toBe('1');
    expect(host.querySelectorAll('.pr-pane[aria-hidden=false]')).toHaveLength(1);
    expect(host.querySelectorAll('video')).toHaveLength(0);
    expect(host.querySelector('.pr-stage')?.getAttribute('data-finish')).toBe('mist-blue');
    expect(host.querySelector('.pr-pane[aria-hidden=false] img')?.getAttribute('alt')).toContain('red maple');
  });
});
