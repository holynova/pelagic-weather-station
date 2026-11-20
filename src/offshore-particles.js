import * as T from 'three';
import { randomStream } from './shipyard.js';
import { spectralGLSL } from './spectral-sea.js';
import { shortWaveGLSL } from './sea-ripples.js';
import { EXTERIOR, SUBMERGED, SEA_WIDTH, SECTION_DEPTH, BOTTOM_DEPTH } from './depths.js';
import { particleBank } from './windborne.js';

const surfaceField = `
  uniform float time, amp, rain, sunset;
  ${spectralGLSL}
  ${shortWaveGLSL}
  vec3 seaPosition(vec2 xz, vec4 sampleValue){
    vec2 p=xz+sampleValue.gb*(amp*seaEdge(xz));
    return vec3(p.x,sampleValue.r*amp+windWave(p,amp).x,p.y);
  }
`;

// A trajectory terminates on the same displaced ocean used by the vessel.
// A drop and its secondary crown share an origin, time offset and fall speed.
export function offshoreParticles(scene, uniforms) {
  const rnd = randomStream(9321);
  const half = SEA_WIDTH * .5;
  const sites = Array.from({length: 3600}, () => ({
    x:(rnd()-.5)*(SEA_WIDTH-.4), z:(rnd()-.5)*(SEA_WIDTH-.4),
    birth:rnd(), rate:.66+.47*rnd(), jitter:rnd(),
  }));
  const positions = new Float32Array(sites.length*6);
  const details = new Float32Array(sites.length*8);
  sites.forEach(({x,z,birth,rate,jitter}, i) => {
    for(let j=0;j<2;j++) {
      positions.set([x,0,z],i*6+j*3);
      details.set([birth,rate,j,jitter],i*8+j*4);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(positions,3));
  g.setAttribute('rainSeed',new T.BufferAttribute(details,4));
  const mat = new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader: surfaceField + `
      attribute vec4 rainSeed; varying float fade;
      void main(){
        float phase=fract(time*rainSeed.y+rainSeed.x);
        float height=(1.-phase)*6.35;
        height+=rainSeed.z*(.14+.26*rainSeed.w);
        vec3 p=seaPosition(position.xz,seaSample(position.xz));
        p+=vec3(-height*(.29+.13*rainSeed.w),height,-.085*height);
        fade=rain*(.28+.48*rainSeed.w)*mix(1.,.18,rainSeed.z)
           *(1.-smoothstep(5.58,6.43,height));
        // Fade the outer windward margin instead of letting a curtain of rain
        // continue visibly outside the water section.
        fade*=1.-smoothstep(${half-.55},${half.toFixed(2)},max(abs(p.x),abs(p.z)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float fade;
      void main(){gl_FragColor=vec4(.66,.82,.91,fade);
        #include <colorspace_fragment>
      }`,
  });
  const rain = new T.LineSegments(g,mat);
  rain.name = 'Wind-driven rain shafts';
  rain.layers.set(EXTERIOR);
  rain.frustumCulled = false;
  rain.renderOrder = 7;
  scene.add(rain);

  const crowns = particleBank(scene, 'Rain impact crowns', 5400, (i) => {
    const s=sites[Math.floor(i/4)];
    return {
      origin:[s.x,0,s.z],
      seed:[s.birth,s.rate,rnd(),rnd()],
      path:[rnd(),rnd(),rnd(),i%4],
    };
  }, uniforms, surfaceField, `
    float u=fract(time*seed.y+seed.x)*4.;
    vec2 dir=vec2(cos(spin+path.w*1.57),sin(spin+path.w*1.57));
    vec2 xz=position.xz+dir*(.023+.103*u)*(.7+.5*path.x);
    p=seaPosition(xz,seaSample(xz));
    p.y+=.015+4.*u*max(0.,1.-u)*(.025+.11*path.y);
    alpha=rain*max(0.,1.-u)*(.53+.45*path.z);
    diameter=.016+.032*seed.z;
    tint=vec3(.75,.88,.95);
  `, '');
  crowns.layers.set(EXTERIOR);

  let x,z,packet;
  const spray = particleBank(scene,'Spindrift, whitecap mist and bow wash',6800,(i)=>{
    const bow=i%20<4;
    if(i%20===0 || i%20===4){
      x=(rnd()-.5)*(SEA_WIDTH-.95); z=(rnd()-.5)*(SEA_WIDTH-.85);
      packet=rnd();
    }
    const outer=rnd();
    const origin=bow ? [2.40-outer*.98,0,.44+(i%2?1:-1)*(.18+.60*outer)] :
      [x+(rnd()-.5)*.5,0,z+(rnd()-.5)*.42];
    return {origin,seed:[packet,rnd(),rnd(),rnd()],path:[bow?1:0,i%5===4?1:0,rnd(),rnd()]};
  },uniforms,surfaceField,`
    vec4 water=seaSample(p.xz);
    p=seaPosition(p.xz,water);
    float crest=max(smoothstep(.14,.66,water.r)*.76,smoothstep(.08,.58,water.a));
    float u=fract(time*(.78+.3*path.w)+seed.x+seed.z*.12);
    float wind=smoothstep(.10,.95,amp);
    float e=path.x>.5 ? .52+.4*sin(time*1.67)*sin(time*1.67) : crest;
    float sprayHeight=.065+.8*amp*e;
    vec2 drift=path.x>.5 ? vec2(-.63,sign(position.z-.44)*.33) : vec2(.85,.36)*(.26+wind);
    p.xz+=drift*u*(.36+.76*path.z);
    p.y+=.022+4.*u*(1.-u)*sprayHeight*(.24+.78*seed.y);
    kind=path.y;
    diameter=kind>.5 ? (.11+.33*u)*(.37+wind) : .023+.074*seed.w*seed.w;
    float density=path.x>.5 ? .59+.39*wind : .16+.83*wind;
    alpha=sin(3.14159*u)*e*density*(kind>.5 ? .39 : .97);
    tint=mix(vec3(.71,.88,.95),vec3(1.,.79,.55),sunset*.8)*(1.+seed.z*.25);
  `, `
    if(kind>.5){
      float a=atan(uv.y,uv.x)+spin;
      coverage=pow(max(0.,1.-d*(1.+.20*sin(a*3.)+.11*sin(a*5.+spin))),1.65);
    }
  `);
  spray.layers.set(EXTERIOR);
  return () => {
    rain.visible=crowns.visible=uniforms.rain.value>.012;
  };
}

export function subsurfaceParticles(scene) {
  const rnd=randomStream(5981);
  const clock={value:0}, limit={value:SECTION_DEPTH}, turbulence={value:0};
  let ventX,ventZ;
  const cloud=particleBank(scene,'Marine snow, entrained bubbles and plankton',7800,(i)=>{
    if(i%20===0){ventX=(rnd()-.5)*17.8;ventZ=(rnd()-.5)*17.8;}
    const bubble=i%20<5;
    return {
      origin: bubble ? [ventX+(rnd()-.5)*.28,-.7-rnd()*1.8,ventZ+(rnd()-.5)*.28] :
        [(rnd()-.5)*18.7,-.35-rnd()*(BOTTOM_DEPTH-.94),(rnd()-.5)*18.7],
      seed:[rnd(),rnd(),rnd(),rnd()],
      path:[bubble?1:0,i%17===0?1:0,rnd(),rnd()],
    };
  },{clock,limit,turbulence},'uniform float clock,limit,turbulence;',`
    kind=path.x;
    if(kind>.5){
      float u=fract(clock*(.21+.17*seed.y)+seed.x);
      p.y*=1.+.64*turbulence;
      p.y=mix(p.y,-.13,u);
      p.xz+=vec2(.11*sin(12.*u+p.z)+u*(.21+.53*turbulence),.084*cos(9.*u+seed.z*5.));
      diameter=(.026+.072*seed.z)*(.65+.65*u);
      alpha=.62*sin(3.14159*u); tint=vec3(.56,.81,.84);
    }else{
      p.y-=mod(clock*(.016+.028*seed.y)+seed.x*.8,.8);
      p.x+=.27*sin(clock*.27+p.z*.57+seed.x)+.12*sin(p.y+clock*.44);
      p.z+=.16*cos(clock*.31+p.x*.83);
      float pulse=pow(.5+.5*sin(clock*.89+seed.y*25.),6.);
      float living=path.y*smoothstep(5.,15.,-p.y);
      tint=mix(vec3(.48,.66,.63),vec3(.33,1.,.86),living*pulse);
      diameter=(.013+.046*seed.w*seed.w)*(1.+.45*living*pulse);
      alpha=(.19+.37*seed.z+.43*living*pulse);
    }
    if(-p.y>limit)alpha=0.;
    if(projectionMatrix[3][3]<.5){
      float dist=length((modelViewMatrix*vec4(p,1.)).xyz);
      alpha*=smoothstep(.20,1.15,dist)*(1.-smoothstep(5.,17.,dist));
    }
  `,`
    if(kind>.5){
      float lip=(1.-smoothstep(.77,1.,d))*smoothstep(.44,.78,d);
      float glint=exp(-36.*dot(uv+vec2(.32,.42),uv+vec2(.32,.42)));
      coverage=.13*(1.-smoothstep(.35,.85,d))+.72*lip+.62*glint;
    }
  `);
  cloud.layers.set(EXTERIOR);cloud.layers.enable(SUBMERGED);
  return (t,diving,rain) => {
    clock.value=t;limit.value=diving?BOTTOM_DEPTH:SECTION_DEPTH;turbulence.value=rain;
  };
}
