import {ShaderMount, gemSmokeFragmentShader, GemSmokeShapes, ShaderFitOptions, getShaderColorFromString} from './vendor/paper-gem.js';
import maskURL from '../../assets/gem-mask.png';
import type {Settings} from './index';

export function assetURL(asset: string | {src:string}): string {
  return typeof asset === 'string' ? asset : asset.src;
}

export const lightingKeys = ['gemAngle','gemDistortion','gemShadow','gemHighlight','gemCore','gemInnerGlow','gemOuterDistortion'] as const;

function lighting(s: Settings) {
  const highlight = getShaderColorFromString(s.gemHighlight + 'b5');
  return {
    u_innerGlow:s.gemInnerGlow,u_outerDistortion:s.gemOuterDistortion,
    u_angle:s.gemAngle, u_innerDistortion:s.gemDistortion,
    u_colorInner:getShaderColorFromString(s.gemCore),
    u_colors:[getShaderColorFromString(s.gemShadow),highlight,highlight],
  };
}

export function mountGem(box: HTMLElement, initial: Settings, signal: AbortSignal, fallbackArt:()=>void) {
  let settings = initial;
  let shader: ShaderMount | undefined;
  let paused = true;
  const image = box.ownerDocument.createElement('img');
  const surface = box.ownerDocument.createElement('span');
  surface.className = 'qm-live-surface';
  const speed = () => paused ? 0 : 1.56 * 2200 / settings.shimmerDuration;
  function dispose() {
    shader?.dispose();
    shader = undefined;
    surface.remove();
    box.removeAttribute('data-live');
  }
  signal.addEventListener('abort',dispose,{once:true});
  const fallback=()=>{dispose();if(!signal.aborted)fallbackArt()};
  image.onerror=fallback;
  image.onload = () => {
    if (signal.aborted) return;
    box.append(surface);
    try {
      shader = new ShaderMount(surface,gemSmokeFragmentShader,{
        ...lighting(settings),u_colorsCount:3,u_colorBack:[0,0,0,0],u_image:image,
        u_outerGlow:0,u_offset:-.06,u_size:1,
        u_isImage:true,u_shape:GemSmokeShapes.diamond,u_fit:ShaderFitOptions.contain,
        u_scale:.85,u_rotation:0,u_offsetX:0,u_offsetY:0,u_originX:.5,u_originY:.5,
        u_worldWidth:0,u_worldHeight:0,
      },undefined,speed(),6057142.728,2,1024*1024,['u_image']);
      shader.canvasElement.addEventListener('webglcontextlost',fallback,{once:true,signal});
      box.setAttribute('data-live','');
    } catch { fallback(); }
  };
  image.src = assetURL(maskURL);
  return {
    update(next: Settings) { settings=next; shader?.setUniforms(lighting(next)); },
    pause(value: boolean) { paused=value; shader?.setSpeed(speed()); },
  };
}
