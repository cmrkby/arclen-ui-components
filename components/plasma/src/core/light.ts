import type {Stroke} from './pointer';
import type {Settings} from './settings';

// A cross-section through a folded sheet of glowing gas. Flow transports
// the fine structure along the sheet while the large curls evolve slowly.
const vertex=`
attribute vec2 pos;
varying vec2 uv;
void main(){uv=pos*.5+.5;gl_Position=vec4(pos,0.,1.);}
`;
const fragment=`
#ifdef GL_OES_standard_derivatives
#extension GL_OES_standard_derivatives : enable
#endif
precision highp float;
varying vec2 uv;
uniform sampler2D lattice;
uniform vec4 framing, shape, finish, hand, space;
uniform vec3 tint,hot;
uniform vec4 light, layers;
uniform vec4 drift, sweep, response;
uniform float time;

vec2 noise(vec2 p){
 vec2 f=fract(p);
 return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rg-.5;
}
float bell(float x){return 1./(1.+x*x);}
// Narrow emissive interfaces. Integrate a pixel footprint across the rim
// to keep distant folds from flashing when the resolution changes.
float filament(float y,float radius){
 #ifdef GL_OES_standard_derivatives
 float width=radius+.42*min(.12,fwidth(y));
 #else
 float width=radius+.002;
 #endif
 return (radius/width)*bell(y/width);
}
float veil(float p,float feather){
 float edge=smoothstep(-feather,.0,p);
 return (.09+.91*edge)*exp(-abs(p)*13.);
}
float fold(float h,float softness,float ripples){
 float w=.003+softness*.035;
 float rim=bell(h/w);
 float body=bell(h/(.13+softness*.16));
 float edge=smoothstep(-w*2.,w,h);
 float fine=bell((h+.044)/(.005+w*.22))+.6*bell((h-.09)/(.004+w*.15));
 return .65*rim+body*(.14+.55*edge)+ripples*(fine*.55+rim*.50);
}
void main(){
 vec2 v=vec2(uv.x,1.-uv.y);
 // Apply forces in units of scene height. The wake is spread over
 // the path between the head and its first trailing sample. The second
 // sample lets the crest fall back in behind a moving pointer.
 vec2 warp=vec2(0.);
 float kindle=0.,lift=0.,trace=0.;
 if(hand.z!=0.){
  vec2 metric=vec2(space.x,1.);
  vec2 r=(v-hand.xy)*metric;
  vec2 tail=(v-sweep.zw)*metric;
  vec2 axis=(hand.xy-sweep.xy)*metric;
  float u=clamp(-dot(r,axis)/(.0005+dot(axis,axis)),0.,1.);
  vec2 along=r+axis*u;
  float radius=hand.w;
  float energy=abs(hand.z);
  float centre=exp(-dot(r,r)*1.35/(radius*radius));
  float path=exp(-dot(along,along)*4./(radius*radius));
  float eddy=exp(-dot(tail,tail)*2.6/(radius*radius));
  float impact=drift.w*response.z;
  float current=drift.z*response.x;
  vec2 direction=drift.xy;
  vec2 normal=vec2(-direction.y,direction.x);
  float arm=dot(normal,along)/radius;
  vec2 spin=vec2(-along.y,along.x)*arm;
  // Advance the centre of the stroke and roll its shoulders back.
  // A press briefly opens the fold, then lets it contract again.
  float reach=min(radius,.48);
  lift=energy*(current*(path-.52*eddy)+impact*centre);
  trace=energy*current*path*response.y;
  warp=hand.z*(centre*r*.79+current*(.18*tail*eddy+
    path*(spin*1.84-.29*reach*direction)));
  warp.y+=reach*.19*lift;
  warp-=impact*energy*centre*r*1.09;
  warp+=hand.z*response.w*((.5-hand.xy)*vec2(.12,.265)*metric/(1.+space.x*.24));
  kindle=energy*(.31*centre+1.16*path*current+.58*eddy*current+1.76*impact*centre)*response.y;
 }
 // A narrower slice of the same field on portrait frames avoids stretching
 // each curl into a vertical streak.
 float extent=mix(1.44,2.,smoothstep(.45,1.62,space.x));
 vec2 q=(v-framing.xy)*vec2(extent,1.);
 q+=warp*vec2(min(2.,extent/space.x),1.);
 float co=cos(framing.w),si=sin(framing.w);
 q=mat2(co,-si,si,co)*q/framing.z;
 q.x*=space.w;
 float t=time;
 float x=q.x;
 float d=q.y+shape.x*(.80*x*x+.16*x);
 d+=.105*sin(4.2*x+.67*t+.35)+.072*sin(6.9*x-.38*t-1.4);
 vec2 st=vec2(x,d);
 vec2 n=noise(st*vec2(1.6,2.)+vec2(12.-t*.115,t*.09+31.));
 vec2 flow=st+shape.z*(.66*n+vec2(.22*sin(5.*d+2.*x+t*.3),.13*cos(6.*x-1.2+.5*t)));
 vec2 a=noise(flow*vec2(3.4,4.1)-vec2(.23*t,9.));
 vec2 b=noise((flow+.23*a)*vec2(6.,7.)+vec2(14.-.29*t,.12*t));
 vec2 c=noise((flow+.12*a+.045*b)*vec2(15.,18.)-vec2(.7*t,13.));
 vec2 f=noise((flow+.08*a+.024*c)*vec2(33.,54.)-vec2(t,30.));
 // Roll a pair of ridges back into the current. A third, faster
 // octave breaks the silhouettes into curls along the leading edge.
 vec2 smoke=noise((flow+.05*b+.018*f)*vec2(25.,21.)+vec2(-.58*t,17.));
 vec2 roll=vec2(.086*sin(8.*flow.y+2.*a.x+t*.43),.06*cos(6.*flow.x+2.3*n.y-t*.65));
 vec2 rear=flow+roll+.12*a+.046*b+.009*c;
 vec2 froth=noise(9.*rear-vec2(.31*t,11.+.19*t));
 float bend=layers.x*shape.z;
 flow+=bend*(.042*froth+.022*smoke+.009*f+.72*roll);
 float l=flow.y+shape.z*(a.y*.23+.11*b.x+.033*c.y+.012*f.x);
 float h=mix(d,l,.68)/shape.y;
 float width=shape.w;
 float pat=finish.x;
 float twist=sin(4.2*x+.62*t+2.1*n.x+2.*flow.y);
 float lobe=h+.136*twist+.07*a.x;
 float curl=(flow.y+.16*a.x+.05*b.y)/shape.y-.125*twist;
 float k=fold(h,width,pat)*(.64+.41*a.x+.26*b.y);
 k+=fold(lobe,width*.44,pat)*(.44-.22*twist+.22*n.y);
 k+=fold(curl,width*.55,pat)*(.36+.32*twist);
 k+=.22*fold(curl+(.18+.09*n.x)*sin(flow.x*6.+.45*t),width,pat);
 float fibers=sin(102.*curl+2.2*c.y+1.2*b.x);
 k*=1.+pat*(.4*b.y+.48*c.x+.18*f.y+.115*fibers*bell(curl/.12));
 k+=finish.y*(.5*bell(d/.37)+.22*bell(h/.21));
 k*=.86+.26*sin(5.*x-t*.5+2.*l)+.17*cos(9.*x+t*.3);
 // The front edge occludes a slower, cooler sheet. Each layer
 // carries fine strands that converge at a different part of the fold.
 float broad=(rear.y-.125*lift+.075*froth.y-.096*twist-.075)/shape.y;
 float g=h+.048*lift+.044*sin(8.*x+t*.84+3.*a.y)+.01*c.y;
 float split=.055+.084*lift+.14*twist+.084*a.x+.026*b.x;
 float envelope=bell(g/.21);
 float wisps=0.;
 for(int i=0;i<5;i++){
  float j=float(i)*.25;
  float angle=8.*x+1.8*j-.65*t+1.4*a.y;
  float strand=g+.043+.77*j*j*split+.038*sin(angle+4.*j)
    +j*(.048*froth.x+.022*c.y-.086*b.y);
  wisps+=filament(strand,.0014+width*.0014)*(.81-.44*j);
 }
 float tip=.78*filament(g,.0022+width*.004)+.45*veil(g,.027+width*.038);
 float rearLight=veil(-broad,.06)+.68*filament(broad,.003+width*.004);
 float folding=veil(curl,.046)+.86*filament(curl+.01*b.y,.003);
 float ember=filament(lobe-.10-.09*a.y,.002);
 float mist=bell((broad+.034*c.x+.019*f.x)/.24)*(.72+.58*froth.y+.24*smoke.x);
 float cloud=layers.z*(.5*mist+.43*bell((curl+.02*f.y)/.3)*(.56+.62*froth.x));
 float cut=1.-.8*veil(-g-.013,.011);
 float inner=tip+.64*folding+layers.y*(1.13*wisps+ember);
 float fringe=filament(broad+.034*smoke.x+.068,.0018)*(.64+.39*froth.x);
 float lit=inner+layers.y*fringe+.71*rearLight*cut+cloud+.17*finish.y*bell(d/.37);
 lit*=.94+.23*cos(4.8*x-.69*t+2.*d)+.22*a.x+.24*b.y;
 k=mix(k,.31*k+lit,layers.x);
 k+=layers.y*.55*envelope*filament(lobe+split,.0035);
 k+=kindle*(.31*envelope+.27*bell(d/.35)+.18*inner+.92*filament(g-.043,.005));
 // Turbulence remains visible in the wake, even off the brightest rim.
 float thread=smoke.y+.42*b.x+.72*c.x;
 k+=trace*(.19+.31*bell(thread/.27)+.18*bell((froth.x+.26*a.y)/.13));
 k*=light.x;
 // Leave a pocket for the live type, independent of plume rotation.
 vec2 quiet=(v-space.yz)*vec2(.67*extent,2.43);
 float mask=light.y*exp(-2.7*dot(quiet,quiet));
 k*=1.-mask;
 k/=1.+layers.x*mask*mask*.88*k;
 float e=max(0.,k-.035);
 float alpha=(1.-exp(-1.55*e*e))*light.z;
 vec3 rgb=mix(tint,hot,smoothstep(.76,2.15,e)*light.w);
 rgb*=.68+.32*smoothstep(.08,.86,e);
 rgb=mix(rgb,rgb*rgb,.50*(1.-smoothstep(.16,.86,e))*light.w);
 // The palest material is confined to the hottest filaments.
 vec3 emberTint=mix(tint*tint*.75,tint,smoothstep(.07,.98,e));
 vec3 heated=mix(emberTint,hot,smoothstep(1.03,2.32,e));
 heated=mix(heated,vec3(1.),smoothstep(2.43,3.25,e)*.68);
 rgb=mix(rgb,heated,layers.w*light.w);
 float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
 gl_FragColor=vec4(clamp(rgb+dust*finish.z*.65,0.,1.)*alpha,alpha);
}`;

let data:Uint8Array<ArrayBuffer>|undefined;
function texture(){
 if(data)return data;
 data=new Uint8Array(256*256*4);
 let state=9425;
 for(let i=0;i<data.length;i++){
  state^=state<<13;state^=state>>>17;state^=state<<5;
  data[i]=state&255;
 }
 return data;
}
export function createLight(canvas:HTMLCanvasElement){
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,depth:false,stencil:false,antialias:false,powerPreference:'low-power'});
 if(!gl)return null;
 gl.getExtension('OES_standard_derivatives');
 const program=gl.createProgram(),buffer=gl.createBuffer(),tex=gl.createTexture();
 const destroy=()=>{gl.useProgram(null);gl.deleteBuffer(buffer);gl.deleteTexture(tex);gl.deleteProgram(program)};
 if(!program||!buffer||!tex){destroy();return null}
 for(const [stage,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
  const shader=gl.createShader(stage);
  if(!shader){destroy();return null}
  gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){destroy();return null}
 gl.useProgram(program);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const pos=gl.getAttribLocation(program,'pos');
 gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(pos);
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,texture());
 const u=(name:string)=>gl.getUniformLocation(program,name);
 const frame=u('framing'),shape=u('shape'),finish=u('finish'),hand=u('hand'),space=u('space'),time=u('time'),light=u('light');
 const tint=u('tint'),hot=u('hot'),layers=u('layers'),drift=u('drift'),sweep=u('sweep'),response=u('response');
 function colour(loc:WebGLUniformLocation|null,value:string){
  const n=parseInt(value.slice(1),16);gl!.uniform3f(loc,(n>>16)/255,((n>>8)&255)/255,(n&255)/255);
 }
 const info=gl.getExtension('WEBGL_debug_renderer_info');
 const renderer=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
 return {
  software:/swiftshader|llvmpipe|lavapipe|softpipe|software rasterizer|microsoft basic render driver/i.test(renderer),
  destroy,
  configure(s:Settings,w:number,h:number){
   gl.viewport(0,0,canvas.width,canvas.height);
   const phone=w<=600&&s.mobile;
   const center=s.align==='center'?.5:s.align==='left'?.28:.72;
   gl.uniform4f(frame,(phone?s.phoneX:s.x)/100,(phone?s.phoneY:s.y)/100,(phone?s.phoneScale:s.scale)/100,s.angle*Math.PI/180);
   gl.uniform4f(shape,s.sweep/100,s.width/100,s.swirl/100,s.softness/100);
   gl.uniform4f(finish,s.detail/100,s.glow/100,s.grain/100,0);
   gl.uniform4f(space,w/h,center,s.anchor/100,s.mirror?-1:1);
   gl.uniform4f(layers,s.depth/100,s.lace/100,s.haze/100,s.heat/100);
   gl.uniform4f(response,s.wake/100,s.ignite/100,s.press/100,s.parallax/100);
   colour(tint,s.color);colour(hot,s.core);
  },
  draw(s:Settings,t:number,p:Stroke,breath:number){
   gl.uniform4f(drift,p.dx,p.dy,p.speed,p.impact);
   gl.uniform4f(sweep,p.wakeX,p.wakeY,p.tailX,p.tailY);
   gl.uniform1f(time,t);
   gl.uniform4f(hand,p.x,p.y,p.amount*s.strength/100,s.reach/100);
   gl.uniform4f(light,s.exposure/100*(1.+breath*s.swell*.005),s.mode==='none'?0:s.shade/100,s.opacity/100,s.single?0:1);
   gl.drawArrays(gl.TRIANGLES,0,3);
  }
 };
}
