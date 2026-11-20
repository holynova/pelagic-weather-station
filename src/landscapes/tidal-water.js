import * as T from 'three';
import { tideSunDirections } from './catalog.js';

export const ripples = `
float seaHeight(vec2 p, float t) {
  float bend = sin(p.y*1.29+p.x*.51-.25*t);
  return .013*sin(dot(p,vec2(1.9,2.76))+.55*bend-t*1.52)
       + .006*sin(dot(p,vec2(-1.45,5.18))+.75*sin(.95*p.x+t*.18)-t*1.96);
}
`;

// Hermite interpolation and a rotated second octave give continuous noise across
// cells. It is also used for the stone grain and worn cross-section of the shelf.
export const grainGLSL = `
float tideHash(vec2 p) {
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float tideGrain(vec2 p) {
  vec2 g=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(tideHash(g),tideHash(g+vec2(1.,0.)),f.x),
             mix(tideHash(g+vec2(0.,1.)),tideHash(g+1.),f.x),f.y);
}
`;

// Derivative of compact gradient noise on a triangular lattice. Stretching
// its coordinates produces short, irregular trains of wind ripples.
const waveSlope = `
vec2 waveCorner(vec2 d, vec2 cell) {
  float k=max(.5-dot(d,d),0.);
  float theta=6.2831853*tideHash(cell);
  vec2 grad=vec2(cos(theta),sin(theta));
  return k*k*k*(k*grad-8.*dot(grad,d)*d);
}
vec2 waveGradient(vec2 p) {
  vec2 i=floor(p+dot(p,vec2(.3660254)));
  vec2 a=p-i+dot(i,vec2(.21132487));
  vec2 stepCell=a.x>a.y ? vec2(1.,0.) : vec2(0.,1.);
  return 70.*(waveCorner(a,i)+waveCorner(a-stepCell+.21132487,i+stepCell)
         +waveCorner(a-.57735027,i+1.));
}
`;

export function tidalWater(clock, level, phase) {
  const colors = [
    ['#185365', '#a0c8c6', '#ffdfad'],
    ['#14636b', '#b4d7d0', '#ffe4b6'],
    ['#26666b', '#b3c9b2', '#ffd49c'],
    ['#294e62', '#c6a696', '#ffab78'],
  ][phase];
  const uniforms = {
    time: clock,
    level,
    deep: { value: new T.Color(colors[0]) },
    skyTone: { value: new T.Color(colors[1]) },
    sunTone: { value: new T.Color(colors[2]) },
    lightDir: { value: new T.Vector3(...tideSunDirections[phase]).normalize() },
  };
  const surface = new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms,
    vertexShader: `
      uniform float time,level;
      attribute float bed,retained;
      varying vec3 point;
      varying float depth, still;
      ${ripples}
      void main(){
        point=position;
        still=smoothstep(level-.04,level+.04,retained);
        point.y=max(retained,level)+seaHeight(point.xz,time)*mix(1.,.10,still);
        depth=point.y-bed;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform vec3 deep,skyTone,sunTone,lightDir;
      varying vec3 point;
      varying float depth,still;
      ${grainGLSL}
      ${waveSlope}
      void main(){
        if(depth<=.0001) discard;
        vec2 p=point.xz;
        float patches=tideGrain(p*1.6+vec2(.10*time,0.));
        float gust=tideGrain(vec2(.53*p.x-.64*p.y,.64*p.x+.53*p.y)+7.9);
        vec2 across=normalize(vec2(.41+.15*(patches-.5),.91)), along=vec2(across.y,-across.x);
        vec2 basis=vec2(dot(p,along), dot(p,across));
        vec2 bend=vec2(gust-.5,patches-.5);
        vec2 large=waveGradient(basis*vec2(.95,3.65)+1.26*bend-vec2(.05,.52)*time);
        vec2 small=waveGradient(basis*vec2(2.5,6.8)+1.98*bend+vec2(4.7,-.84*time));
        vec2 slope=(along*(.007*large.x+.004*small.x)+across*(.033*large.y+.014*small.y))
             *(.46+.84*gust)*mix(1.,.19,still);
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 view=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
        vec3 sky=reflect(-view,n);
        float reflection=.06+.50*pow(1.-max(dot(n,view),0.),3.);
        float cloud=tideGrain(sky.xz*5.+vec2(-time*.016,.04));
        vec3 body=deep*mix(1.36,.74,smoothstep(.10,1.55,depth));
        vec3 col=mix(body,skyTone*(.68+.47*cloud),reflection+.11*cloud);
        float highlight=max(dot(n,normalize(view+lightDir)),0.);
        col+=sunTone*(.32*pow(highlight,70.)+1.55*pow(highlight,480.));
        float wash=tideGrain(p*8.7+vec2(time*.18,0.));
        float lapping=1.-smoothstep(.009,.065+.057*patches,depth);
        float flecks=smoothstep(.39,.66,.44*patches+.39*wash+.17*gust);
        float foam=lapping*flecks*(1.-.91*still);
        col=mix(col,vec3(.78,.84,.76),.81*foam);
        float opacity=1.-exp(-max(depth,.0)*1.43);
        gl_FragColor=vec4(col,clamp(.08+opacity*.88+reflection*.26+foam*.5,.10,.96));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // Only the outward face represents a cut through water. Rendering the inside
  // made the far edges show through the surface as a second rectangular rim.
  const edge = new T.ShaderMaterial({
    uniforms,
    side: T.FrontSide,
    vertexShader: `
      uniform float time,level;
      attribute float rim;
      varying float aboveBed,underSurface;
      ${ripples}
      void main(){
        vec3 p=position;
        float top=level+seaHeight(p.xz,time);
        p.y=mix(p.y,max(p.y,top),rim);
        aboveBed=p.y-position.y; underSurface=top-p.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 deep,skyTone;
      varying float aboveBed,underSurface;
      void main(){
        if(underSurface<-.001 || aboveBed<.0001) discard;
        vec3 mineral=mix(deep,vec3(.064,.102,.115),.58);
        vec3 col=mix(mineral*.70,mineral*1.14,exp(-2.9*underSurface));
        col=mix(col,skyTone,.12*exp(-27.*underSurface));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return { surface, edge };
}
