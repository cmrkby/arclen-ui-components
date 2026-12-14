import { fragment } from './shader';
import type { Settings } from './settings';

export function createField(canvas: HTMLCanvasElement) {
  let context: WebGLRenderingContext | null;
  try {
    context = canvas.getContext('webgl', {
      alpha: false,
      depth: false,
      antialias: false,
      premultipliedAlpha: false,
    });
  } catch {
    return null;
  }
  const gl = context;
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    info &&
    /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  const program = gl.createProgram();
  if (!program) return null;
  const shaders: WebGLShader[] = [];
  let buffer: WebGLBuffer | null = null;
  function release() {
    gl!.deleteBuffer(buffer);
    gl!.deleteProgram(program);
    for (const shader of shaders) gl!.deleteShader(shader);
  }
  const vertex = 'attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}';
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      release();
      return null;
    }
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      release();
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  buffer = gl.createBuffer();
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) || !buffer) {
    release();
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(
    'resolution time line peak ground haze optics light shape flow pointer framing axis'
      .split(' ')
      .map((key) => [key, gl.getUniformLocation(program, key)]),
  );
  function color(key: string, hex: string) {
    const rgb = parseInt(hex.slice(1), 16);
    gl!.uniform3f(uniforms[key], (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
  }
  return {
    software: !!software,
    configure(s: Settings, phone: boolean) {
      color('line', s.line);
      color('peak', s.peak);
      color('ground', s.ground);
      color('haze', s.haze);
      gl.uniform4f(uniforms.optics, s.focus / 100, s.intensity / 100, s.bloom / 100, s.diffusion / 100);
      gl.uniform2f(uniforms.light, s.flare / 100, s.vignette / 100);
      gl.uniform4f(
        uniforms.shape,
        s.frequency / 100,
        s.density / 100,
        0.46 + 0.01 * s.turbulence,
        s.stretch / 100,
      );
      const direction = (s.direction * Math.PI) / 180,
        rotation = (s.rotation * Math.PI) / 180;
      gl.uniform2f(uniforms.axis, Math.cos(rotation), Math.sin(rotation));
      const travel = 0.125;
      gl.uniform3f(
        uniforms.flow,
        travel * Math.cos(direction),
        -travel * Math.sin(direction),
        s.evolution * 0.021,
      );
      const crop = phone && s.phoneCrop;
      gl.uniform3f(
        uniforms.framing,
        (crop ? s.phoneX : s.offsetX) / 160,
        -(crop ? s.phoneY : s.offsetY) / 160,
        crop ? s.phoneZoom / 100 : 1,
      );
    },
    draw(phase: number, x: number, y: number, pull: number, radius: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, phase);
      gl.uniform4f(uniforms.pointer, x, y, pull, radius);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    release,
  };
}
