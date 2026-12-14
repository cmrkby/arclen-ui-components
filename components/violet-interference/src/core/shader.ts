// Sum progressively finer ripples. Each ripple bends the next one, so a
// bright junction exists only while several wave fronts coincide.
export const fragment = `
precision highp float;
uniform vec2 resolution;
uniform vec3 ground, haze, line, peak;
uniform vec4 optics, shape, pointer;
uniform vec3 flow, framing;
uniform vec2 axis, light;
uniform float time;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution - 0.5;
  vec2 aspect = resolution / sqrt(resolution.x * resolution.y);
  vec2 pos = uv * aspect;
  vec2 delta = (uv - pointer.xy) * aspect;
  float influence = pointer.z * exp(-dot(delta,delta) / (pointer.w * pointer.w));
  pos += influence * (delta + 0.24 * vec2(-delta.y,delta.x));
  pos = (pos - framing.xy) / framing.z;
  pos = mat2(axis.x,-axis.y,axis.y,axis.x) * pos;
  pos.x /= shape.w;

  vec2 domain = (pos - flow.xy * time) * (5.6 / shape.x);
  vec2 bend = vec2(0.0);
  float amplitude = 1.0;
  float total = 0.0;
  float power = 0.0;
  mat2 turn = mat2(0.524,0.852,-0.852,0.524);
  vec2 tide = vec2(time*flow.z);
  for (int i = 0; i < 12; i++) {
    vec2 angle = domain + bend + float(i) * vec2(1.06,0.98) - tide;
    power += amplitude * dot(cos(angle),vec2(0.5));
    total += amplitude;
    bend = turn * (bend + shape.z * sin(angle));
    domain = turn * domain * 1.225;
    amplitude *= 0.812;
  }
  float crest = 0.5 + 0.5 * power / total;
  float edge = dot(uv,uv);
  float fade = 1.0 - light.y * smoothstep(0.01,0.49,edge);
  float level = crest + (shape.y - 0.52) * 0.16;
  float focus = optics.x;
  float body = smoothstep(0.55 + 0.094*focus, 0.79, level);
  float mist = smoothstep(0.58 - 0.18*optics.w, 0.76, level);
  float spine = pow(max(level * 1.306, 0.0), 7.0 + focus*21.0);
  float spark = min(1.0, spine * spine * light.x * 0.82);
  // Let contrasting strands displace the haze at their core. Related hues
  // keep their additive glow. The floor also covers pure black swatches.
  float affinity = dot(haze, line) / max(length(haze) * length(line), 0.0001);
  float separation = 1.0 - smoothstep(0.60, 0.90, affinity);
  float veil = 1.0 - separation * smoothstep(0.22, 0.88, body);
  vec3 energy = haze * (mist * mist * veil * optics.z * 0.78)
              + line * (body * body * 0.53 + min(1.0, spine) * 0.68);
  vec3 radiance = mix(ground + energy, peak * 1.14, spark);
  gl_FragColor = vec4(ground + (radiance - ground) * optics.y * fade, 1.0);
}`;
