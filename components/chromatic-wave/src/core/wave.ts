export interface WaveSettings {
  amplitude: number;
  angle: number;
  base: string;
  frequency: number;
  highlight: string;
  highlightMix: number;
  intensity: number;
  lightX: number;
  lightY: number;
  scale: number;
  softness: number;
  tintAngle: number;
  tintCentre: number;
  tintWidth: number;
  wave: string;
}

// The wave contains broad colour gradients. Bound the fragment work as the host grows.
export function waveBufferSize(width:number,height:number):[number,number] {
  const scale=Math.min(1,Math.sqrt(160_000/(width*height)));
  return [Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale))];
}

export function createWave(canvas:HTMLCanvasElement) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,preserveDrawingBuffer:false});
  if(!gl)return null;
  const program=gl.createProgram();
  if(!program)return null;
  const shaders:WebGLShader[]=[];
  const buffer=gl.createBuffer();
  function destroy(){gl!.deleteBuffer(buffer);gl!.deleteProgram(program);for(const shader of shaders)gl!.deleteShader(shader);}
  const sources=[
    [gl.VERTEX_SHADER,`#version 300 es
    in vec2 vertex;
    out vec2 v_uv;
    uniform vec2 offset;
    uniform float zoom;
    void main(){v_uv=vertex*.5/zoom+.5+offset;gl_Position=vec4(vertex,0.,1.);}`],
    [gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

#define NUM_COLORS 4

uniform vec4 u_colors[NUM_COLORS];
uniform int u_colors_length;
uniform float u_seed;
uniform float u_waveSpeed;
uniform float u_waveFreqX;
uniform float u_waveFreqY;
uniform float u_waveAngle;
uniform float u_waveAmplitude;
uniform float u_maskSoftness;
uniform float u_blendAmount;
uniform vec3 tintColor;
uniform float tintMix,tintAngle,tintCentre,tintWidth;

uniform float u_time;
uniform vec2 u_resolution;
uniform float u_deltaTime;
uniform float u_pixelRatio;
uniform vec4 u_mousePosition;
uniform float u_mousePointerDown;
uniform float u_mouseHover;

#define S(a,b,t) smoothstep(a,b,t)

mat2 Rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c, -s, s, c);
}

vec2 hash(vec2 p) {
    float s = u_seed;
    vec2 k1 = vec2(2127.1 + s * 13.37, 81.17 + s * 7.31);
    vec2 k2 = vec2(1269.5 + s * 11.13, 283.37 + s * 5.79);
    p = vec2(dot(p, k1), dot(p, k2));
    return fract(sin(p) * (43758.5453 + s * 1.618));
}

float noise(in vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float n = mix(
        mix(dot(-1.0 + 2.0 * hash(i), f),
            dot(-1.0 + 2.0 * hash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
        mix(dot(-1.0 + 2.0 * hash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
            dot(-1.0 + 2.0 * hash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
        u.y
    );
    return 0.5 + 0.5 * n;
}

vec3 getColor(int idx) {
    if (u_colors_length < 1) return vec3(0.0);
    int safeIdx = clamp(idx, 0, u_colors_length - 1);
    return u_colors[safeIdx].rgb;
}

float seedF(float base) {
    return base * (1.0 + 0.5 * sin(u_seed * 3.17 + base));
}

vec2 warpUV(vec2 uv) {
    float t = u_time * u_waveSpeed;

    float angleOffset = sin(u_seed * 2.73) * 30.0;
    mat2 dirRot = Rot(radians(u_waveAngle + angleOffset));
    vec2 ruv = dirRot * uv;

    float fxMod = seedF(u_waveFreqX);
    float fyMod = seedF(u_waveFreqY);

    float phaseX = fract(sin(u_seed * 7.19) * 437.58) * 6.2832;
    float phaseY = fract(cos(u_seed * 3.41) * 291.37) * 6.2832;

    // Core wave with seed-dependent harmonics
    float harmonic = sin(u_seed * 1.23) * 0.5;
    float a = fyMod * ruv.y - sin(ruv.x * fxMod + ruv.y - t + phaseX);
    a += harmonic * sin(ruv.x * fxMod * 2.0 + ruv.y * 0.5 + t * 0.7 + phaseY);

    // Smoothstep mask (unchanged)
    a = smoothstep(
        cos(a) * u_maskSoftness,
        sin(a) * u_maskSoftness + 3.,
        cos(a - fyMod * ruv.y) - sin(a - fxMod * ruv.x)
    );

    a *= u_waveAmplitude;

    uv = cos(a) * uv + sin(a) * vec2(-uv.y, uv.x);
    return uv;
}

void main() {
    vec2 fragCoord = v_uv * u_resolution;
    vec2 uv = fragCoord / u_resolution.xy;
    float ratio = u_resolution.x / u_resolution.y;
    float t = u_time * u_waveSpeed;

    vec2 tuv = uv - 0.5;

    vec2 seedShift = vec2(sin(u_seed * 4.37), cos(u_seed * 5.91)) * 100.0;
    float degree = noise(vec2(t * 0.1, tuv.x * tuv.y) + seedShift);
    tuv.y *= 1.0 / ratio;
    tuv *= Rot(radians((degree - 0.5) * 720.0 + 180.0));
    tuv.y *= ratio;

    // Seed-rotate uv2 before warping
    vec2 uv2 = (fragCoord * 2.0 - u_resolution.xy) / (u_resolution.x + u_resolution.y) * 2.0;
    float preRotAngle = fract(sin(u_seed * 5.63) * 173.29) * 6.2832;
    uv2 *= Rot(preRotAngle);
    vec2 warped = warpUV(uv2) * 0.5 + 0.5;

    vec2 blendUV = mix(tuv, warped - 0.5, u_blendAmount);

    float layerRot1 = -5.0 + sin(u_seed * 1.83) * 20.0;
    float layerRot2 = 10.0 + cos(u_seed * 2.47) * 20.0;

    vec3 c0 = getColor(0);
    vec3 c1 = getColor(1);
    // Colour the original lit region while keeping its animated silhouette.
    float ramp = .5 + dot(uv - .5, vec2(cos(tintAngle), sin(tintAngle)));
    float tint = smoothstep(tintCentre - .5*tintWidth, tintCentre + .5*tintWidth, ramp);
    vec3 c2 = mix(getColor(2), tintColor, tint*tintMix);
    vec3 c3 = getColor(3);

    vec3 layer1 = mix(c0, c2, S(-0.3, 0.3, (blendUV * Rot(radians(layerRot1))).x));
    vec3 layer2 = mix(c3, c1, S(-0.3, 0.3, (blendUV * Rot(radians(layerRot2))).x));
    vec3 col = mix(layer1, layer2, S(0.3, -0.3, blendUV.y));

    col = mix(col, col * col + 0.5 * sqrt(col), 0.3);

    fragColor = vec4(col, 1.0);
}`]
  ] as const;
  for(const [type,source] of sources){
    const shader=gl.createShader(type);if(!shader){destroy();return null;}
    shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){destroy();return null;}gl.attachShader(program,shader);
  }
  gl.linkProgram(program);if(!buffer||!gl.getProgramParameter(program,gl.LINK_STATUS)){destroy();return null;}
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'vertex');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  const uniform=(name:string)=>gl.getUniformLocation(program,name);
  const u=Object.fromEntries(['u_resolution','u_time','u_colors','u_colors_length','u_waveSpeed','u_waveFreqX','u_waveFreqY','u_seed','u_blendAmount','u_maskSoftness','u_waveAngle','u_waveAmplitude','offset','zoom','tintColor','tintMix','tintAngle','tintCentre','tintWidth'].map(k=>[k,uniform(k)]));
  let last:WaveSettings|undefined;
  return {draw(s:WaveSettings,time:number){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const [w,h]=waveBufferSize(width,height);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);
    if(last!==s){
      const rgba=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).concat(1);
      const base=rgba(s.base),light=rgba(s.wave),tint=rgba(s.highlight);
      gl.uniform3f(u.tintColor,tint[0],tint[1],tint[2]);
      gl.uniform1f(u.tintMix,s.highlightMix/100);gl.uniform1f(u.tintAngle,s.tintAngle*Math.PI/180);
      gl.uniform1f(u.tintCentre,s.tintCentre/100);gl.uniform1f(u.tintWidth,s.tintWidth/100);
      gl.uniform4fv(u.u_colors,[...base,...base,...light,...base]);gl.uniform1i(u.u_colors_length,4);
      gl.uniform1f(u.u_seed,30);gl.uniform1f(u.u_waveSpeed,1.46);gl.uniform1f(u.u_blendAmount,.54);
      gl.uniform1f(u.u_waveAmplitude,.5*s.amplitude/100);gl.uniform1f(u.u_maskSoftness,.74*s.softness/100);
      gl.uniform1f(u.u_waveFreqX,.9*s.frequency/100);gl.uniform1f(u.u_waveFreqY,6*s.frequency/100);
      gl.uniform1f(u.u_waveAngle,s.angle);gl.uniform1f(u.zoom,s.scale/100);
      gl.uniform2f(u.offset,.5-s.lightX/100,s.lightY/100-.5);
      canvas.style.opacity=String(Math.min(1,s.intensity/100));
      canvas.style.filter=s.intensity>100?'brightness('+s.intensity+'%)':'none';
      last=s;
    }
    gl.uniform2f(u.u_resolution,w,h);gl.uniform1f(u.u_time,time);gl.drawArrays(gl.TRIANGLES,0,3);
  },destroy};
}
