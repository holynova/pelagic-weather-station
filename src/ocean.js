import * as T from 'three';
import { seaTexture, capillaryTexture } from './sea-texture.js';
import { SECTION_DEPTH, EXTERIOR, SUBMERGED, SEA_WIDTH } from './depths.js';
import { spectralGLSL } from './spectral-sea.js';
import { shortWaveGLSL } from './sea-ripples.js';
import { surfaceVertex, surfaceFragment } from './open-water.js';
const HALF = SEA_WIDTH / 2;
const header = `
uniform float time,amp,flash,rain,sunset,inspection;
uniform vec3 deep,litWater,foam,sun;
uniform sampler2D grain;
varying vec3 pos;
`;
const vert = header + spectralGLSL + shortWaveGLSL + surfaceVertex;
const frag = header + surfaceFragment;
export function ocean(scene, field, reflection) {
  const uniforms = {
    ...field.uniforms,
    facets: { value: capillaryTexture() },
    vesselMirror: { value: reflection.texture },
    mirrorProjection: { value: reflection.matrix },
    time: { value: 0 },
    amp: { value: 1 },
    rain: { value: 1 },
    sunset: { value: 0 },
    flash: { value: 0 },
    inspection: { value: 0 },
    grain: { value: seaTexture() },
    deep: { value: new T.Color('#092e43') },
    litWater: { value: new T.Color('#398b98') },
    foam: { value: new T.Color('#dae8e6') },
    sun: { value: new T.Color('#d3e2df') },
  };
  const grid = 480,
    top = new T.PlaneGeometry(SEA_WIDTH, SEA_WIDTH, grid, grid);
  top.rotateX(-Math.PI / 2);
  const surface = new T.Mesh(
    top,
    new T.ShaderMaterial({ uniforms, side: T.DoubleSide, vertexShader: vert, fragmentShader: frag }),
  );
  surface.layers.set(EXTERIOR);
  scene.add(surface);
  const xy = [],
    indices = [];
  for (let face = 0; face < 4; face++) {
    const start = xy.length / 3;
    for (let i = 0; i <= grid; i++) {
      const q = -HALF + (SEA_WIDTH * i) / grid,
        x = [q, HALF, -q, -HALF][face],
        z = [HALF, -q, -HALF, q][face];
      xy.push(x, 0, z, x, -SECTION_DEPTH, z);
      if (i) {
        const k = start + i * 2;
        indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xy, 3));
  g.setIndex(indices);
  const wall = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.FrontSide,
      vertexShader:
        header +
        spectralGLSL +
        shortWaveGLSL +
        `
 varying float edgeHeight; varying float edgeFoam;
 void main(){pos=position;vec4 f=seaSample(pos.xz);edgeHeight=f.r*amp+windWave(pos.xz,amp).x;edgeFoam=f.a;if(pos.y>-.1)pos.y=edgeHeight;gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}`,
      fragmentShader:
        header +
        `
 varying float edgeHeight; varying float edgeFoam;
 void main(){
  float u=abs(pos.x)>${HALF - 0.001}?pos.z:pos.x;
  float depth=max(0.,edgeHeight-pos.y);
  vec3 broad=texture2D(grain,vec2(u*.092+time*.008,pos.y*.038-time*.01)).rgb;
  vec3 grit=texture2D(grain,vec2(u*.31+pos.y*.031,pos.y*.093)+vec2(time*.012)).rgb;
  float shaft=pow(max(0.,1.-abs(sin(u*6.1+broad.r*7.+pos.y*.60))),3.)*(.31+.69*grit.r);
  vec3 seaTint=mix(litWater,vec3(.055,.19,.22),sunset*.78);
  vec3 twilight=vec3(.003,.014,.032);
  vec3 middle=mix(twilight,vec3(.007,.067,.10),exp(-depth*.39));
  vec3 c=mix(middle,seaTint*.83,exp(-depth*.60));
  c+=seaTint*(shaft*.40+grit.r*.045)*exp(-depth*.37);
  float lip=exp(-depth*18.)*(.035+edgeFoam*.57);c=mix(c,foam,lip);
  float fizz=(1.-smoothstep(.02,.15,grit.g))*exp(-depth*6.)*smoothstep(.1,.65,amp);c=mix(c,foam,fizz*.32);
  float alpha=.75+.20*smoothstep(1.2,8.,depth)+shaft*.024;
  // On heavy crests, aerated water spills down the cut edge in broken filaments.
  float cap=edgeFoam*smoothstep(.48,.95,amp);
  vec3 fall=texture2D(grain,vec2(u*.39+pos.y*.022,pos.y*.078+time*.073)).rgb;
  float channel=smoothstep(.31,.73,fall.r*.60+grit.b*.40);
  float reach=cap*(.23+channel*.95+pow(broad.r,3.)*.31);
  float fringe=cap*(1.-smoothstep(reach*.19,reach+.035,depth))*(.19+.52*channel+.29*(1.-smoothstep(.04,.24,fall.g)));
  c=mix(c,foam*.87,fringe*.79);alpha=mix(alpha,.97,fringe);alpha*=1.-.48*inspection;
  gl_FragColor=vec4(c,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
    }),
  );
  // Interior-facing surfaces close the far edge and attenuate light through the water volume.
  const innerWall = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      vertexShader: wall.material.vertexShader,
      fragmentShader:
        header +
        `void main(){vec3 c=mix(deep*.45,litWater*.23,exp(min(0.,pos.y)*.48));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  innerWall.layers.set(EXTERIOR);
  scene.add(innerWall);
  const ceiling = new T.Mesh(
    top,
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      vertexShader: vert,
      fragmentShader:
        header +
        `void main(){vec3 c=mix(deep*.76,litWater*.53,.40+.30*pos.y);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  ceiling.layers.set(SUBMERGED);
  scene.add(ceiling);
  wall.layers.set(EXTERIOR);
  wall.renderOrder = 8;
  scene.add(wall);
  return uniforms;
}
