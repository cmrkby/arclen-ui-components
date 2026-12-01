import {describe,it,expect} from 'vitest';
import {destination,render,resolveSettings} from './src/core';

describe('Meniscus Links',()=>{
  it('renders grain only for the selected backdrop and omits the texture at zero strength',()=>{
    expect(render()).toContain('data-stage="grain"');
    expect(render({stageStyle:'plain'})).not.toContain('feTurbulence');
    expect(render({stageStyle:'grain',grainStrength:0})).not.toContain('feTurbulence');
    const textured=render({stageStyle:'grain',grainSize:2,grainStrength:40});
    expect(textured).toContain('feTurbulence');
    expect(textured).toContain(encodeURIComponent('width="192" height="192" viewBox="0 0 96 96"'));
    expect(textured).toContain(encodeURIComponent('opacity="0.4"'));
  });
  it('renders independently named native destinations and optional materials',()=>{
    expect(render()).toContain('data-material="clear"');
    const html=render({composition:'frosted',frostLabel:'Notes & maps',frostHref:'/maps',newTab:false});
    expect(html).toContain('Notes &amp; maps');expect(html).toContain('href="/maps"');
    expect(html).not.toContain('target="_blank"');expect(html).not.toContain('data-material="clear"');
  });
  it('validates the optical range, colour and material',()=>{
    expect(resolveSettings({refraction:-20,width:270,ink:'none',composition:'missing'})).toMatchObject({refraction:0,width:270,ink:'#26282d',composition:'pair'});
  });
  it('supports local and web links while suppressing unsafe schemes',()=>{
    expect(destination('javascript:confirm(1)')).toBe('#');expect(destination(' //other.test')).toBe('#');
    expect(destination('#details')).toBe('#details');expect(destination('https://example.org/about')).toBe('https://example.org/about');
  });
  it('inherits shared icons, link targets and responsive settings in older configurations',()=>{
    const html=render({icon:'none',newTab:false,width:216,gap:38,layout:'row'});
    expect(html).not.toContain('<svg');expect(html).not.toContain('target="_blank"');
    expect(html).toContain('data-phone="row"');expect(html).toContain('--ml-phone-width:216px');
    expect(html).toContain('--ml-phone-gap:38px');
  });
  it('applies per-link exceptions and keeps an explicit zero phone gap',()=>{
    const html=render({icon:'none',newTab:true,clearIcon:'arrow',clearTarget:'same',mobileLayout:'row',mobileWidth:156,mobileGap:0});
    const anchors=html.match(/<a class="ml-link"[\s\S]*?<\/a>/g)!;
    expect(anchors[0]).toContain('<svg');expect(anchors[0]).not.toContain('target=');
    expect(anchors[1]).not.toContain('<svg');expect(anchors[1]).toContain('rel="noopener noreferrer"');
    expect(html).toContain('--ml-phone-width:156px');expect(html).toContain('--ml-phone-gap:0px');
  });
  it('retains optical defaults and bounds the optical and spring adjustments',()=>{
    expect(resolveSettings()).toMatchObject({clearTint:4.5,rimWidth:1.25,hoverClarity:88,springSpeed:100,hoverLift:.65});
    expect(resolveSettings({springSpeed:1000,reflectionStrength:-2,hoverLift:99})).toMatchObject({springSpeed:250,reflectionStrength:0,hoverLift:8});
    expect(render({clearTint:9,tracking:40,rimWidth:2})).toContain('--ml-tracking:0.04em;--ml-rim:2px;--ml-reflection:1;--ml-clear-tint:9%');
  });
  it('sizes each link independently and derives stage height from the visible pair',()=>{
    const html=render({clearCustomSize:true,clearWidth:330,clearHeight:90,clearRadius:8,frostHeight:50,mobileLayout:'row'});
    const anchors=html.match(/<a class="ml-link"[\s\S]*?<\/a>/g)!;
    expect(anchors[0]).toContain('--ml-width:330px;--ml-height:90px;--ml-radius:8px;--ml-phone-width:330px');
    expect(anchors[1]).toContain('--ml-width:244px;--ml-height:72px;--ml-radius:80px;--ml-phone-width:244px');
    expect(html).toContain('--ml-stage-min:318px');expect(html).toContain('--ml-phone-min:186px');
    const single=render({composition:'frosted',frostCustomSize:true,frostHeight:54,clearCustomSize:true,clearHeight:108});
    expect(single).toContain('--ml-stage-min:150px');
  });
  it('pins a finish per link and gives an explicit mobile width priority',()=>{
    const html=render({clearCustomFinish:true,clearInk:'#410a13',clearGlass:'#ffee00',clearGlint:'#303030',frostInk:'#00aaee',mobileWidth:172});
    const anchors=html.match(/<a class="ml-link"[\s\S]*?<\/a>/g)!;
    expect(anchors[0]).toContain('--ml-ink:#410a13;--ml-glass:#ffee00;--ml-glint:#303030');
    expect(anchors[1]).not.toContain('--ml-ink:');
    expect(anchors.every(anchor=>anchor.includes('--ml-phone-width:172px'))).toBe(true);
  });
});
