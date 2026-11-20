// Each effect occupies a single instanced draw. Paths use model coordinates so
// precipitation can terminate at sampled roofs, terrace levels, ridges or water.
import * as T from 'three';

const flight = {
  rain: `p += path.xyz*(1.-u); axis = -path.xyz;`,
  spray: `p.xz += path.xz*u; p.y += path.y*(4.*u*(1.-u));`,
  ring: `diameter *= .12+.88*u; fade *= 1.-u;`,
  snow: `p += path.xyz*(1.-u);
    p.x += (.12+.16*k)*sin(t*.83+phi+u*5.) + .08*sin(p.z*1.6+t*.72);
    p.z += .13*cos(t*.71+phi*2.+p.x);
    tilt = phi+.7*t+.7*sin(t+phi);`,
  frost: `p += path.xyz*u;
    p.y += (.07+.22*k)*sin(3.14159*u);
    p.z += .12*sin(8.*u+phi);
    fade *= .34+.66*pow(.5+.5*sin(t*3.+phi),4.); tilt=phi+t*.7;`,
  leaf: `p += path.xyz*u;
    p.x += (.17+.22*k)*sin(10.*u+phi)*sin(3.14159*u);
    p.z += .21*cos(12.*u+phi)*sin(3.14159*u);
    p.y += .15*sin(15.*u+phi)*sin(3.14159*u);
    tilt=phi+u*(5.+3.*k)+.72*sin(12.*u+phi);
    squash=.25+.75*abs(sin(17.*u+phi));`,
  insect: `p += path.xyz*u;
    p += vec3(.19*sin(t*1.8+phi)+.10*sin(t*3.1+phi),
       .11*cos(t*2.+phi)+.06*sin(t*2.9+phi), .23*sin(t*1.37+phi));
    tilt=.38*sin(t*2.6+phi)+.14; squash=.6+.4*abs(sin(t*24.+phi));`,
  pollen: `p += path.xyz*u;
    p.y += (.13+.18*k)*sin(3.14159*u)+.11*cos(6.*u+phi);
    p.z += .19*sin(8.*u+phi)+.13*cos(p.x*.9+t*.48);
    fade *= .62+.38*sin(t+phi)*sin(t+phi);`,
  mist: `p += path.xyz*u; p.y+=.05*sin(6.*u+phi);
    diameter *= .82+.44*u; tilt=.12*sin(phi+u);`,
};

const shapes = {
  rain: `
    float d=abs(v.x)*2.;
    ink=exp(-3.5*d*d)*(1.-smoothstep(.22,.50,abs(v.y)))*(.75-.43*v.y);`,
  spray: `
    float d=length(v*vec2(1.18,.87));
    ink=1.-smoothstep(.22,.49,d);
    tint=mix(tint,vec3(1.),.35*(1.-smoothstep(.04,.21,length(v-vec2(-.09,.12)))));`,
  ring: `float r=length(v); float aa=max(.018,fwidth(r));
    ink=(1.-smoothstep(.018,.018+aa,abs(r-.40)))+.35*(1.-smoothstep(.012,.012+aa,abs(r-.31)));`,
  snow: `
    float r=length(v),a=atan(v.y,v.x);
    float rays=pow(.5+.5*cos(6.*a),2.);
    float edge=.24+.22*rays;
    ink=(1.-smoothstep(edge-.05,edge+.025,r))*(.78+.22*(1.-smoothstep(.07,.23,r)));
    tint=mix(tint,vec3(.99),.2*rays);`,
  frost: `vec2 q=abs(v); float d=min(q.x*2.1+q.y*.86,q.y*2.8+q.x*1.3);
    ink=1.-smoothstep(.21,.46,d);`,
  maple: `
    vec2 blade=v-vec2(0.,-.04);
    float a=atan(blade.x,blade.y),r=length(blade);
    float lobes=pow(max(0.,cos(a*6.5)),.78);
    float rad=(.18+.30*lobes)*(1.-.65*smoothstep(1.15,2.82,abs(a)));
    float aa=max(.008,min(.07,fwidth(r)));
    ink=max(1.-smoothstep(rad-aa,rad+aa,r),
            (1.-smoothstep(.014,.035,abs(v.x+.021+.07*v.y)))*(1.-smoothstep(-.21,-.16,v.y)));
    tint*=.75+.25*smoothstep(-.06,.08,blade.x)+.18*pow(lobes,8.);`,
  leaf: `
    float h=v.y+.5;
    float width=pow(max(0.,sin(h*3.14159)),.88)*.29;
    float spine=v.x-.075*sin(h*4.);
    ink=1.-smoothstep(width-.018,width+.018,abs(spine));
    tint*=.76+.24*smoothstep(-.02,.02,spine)+.18*(1.-smoothstep(.005,.035,abs(spine)));`,
  needle: `ink=1.-smoothstep(.018,.055,abs(v.x-.064*(v.y*v.y*4.))+.047*abs(v.y));`,
  chaff: `
    float spine=v.x-.13*(v.y+.15)*(v.y+.15);
    float grain=length(vec2(spine*3.4,(v.y+.07)*1.4));
    float awn=abs(spine-.10*v.y)*12.+abs(v.y-.30)*.85;
    ink=max(1.-smoothstep(.33,.39,grain),1.-smoothstep(.13,.24,awn));
    tint*=.82+.25*smoothstep(-.016,.016,spine);`,
  insect: `
    vec2 q=vec2(abs(v.x),v.y);
    float wing=length((q-vec2(.19,.09))*vec2(1.,1.8));
    float belly=length(v*vec2(3.7,1.4));
    ink=max(.78*(1.-smoothstep(.13,.22,wing)),1.-smoothstep(.25,.32,belly));
    tint=mix(tint,tint*.32,1.-smoothstep(.22,.31,belly));`,
  pollen: `float d=length(v); ink=.72*(1.-smoothstep(.16,.42,d))+.24*exp(-9.*d*d);`,
  mist: `
    vec2 s=v*vec2(1.95,2.55);
    float eddy=.5+.5*sin(s.x*6.+g+sin(s.y*4.6+.5*t))
                         *cos(s.y*4.3-g*.32+sin(s.x*3.1));
    ink=pow(max(0.,1.-dot(s,s)),2.)*(.22+.78*eddy);`,
};

export function weatherBatch(root, options, samples) {
  const { motion, shape = motion, colors, opacity = 0.85, aspect = 1 } = options;
  const quad = new T.InstancedBufferGeometry();
  quad.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0], 3),
  );
  quad.setIndex([0, 1, 2, 2, 1, 3]);
  for (const [name, stride, start] of [
    ['site', 3, 0],
    ['path', 4, 3],
    ['grain', 4, 7],
  ]) {
    const data = new Float32Array(samples.length * stride);
    samples.forEach((s, i) => data.set(s.slice(start, start + stride), i * stride));
    quad.setAttribute(name, new T.InstancedBufferAttribute(data, stride));
  }
  quad.instanceCount = samples.length;
  const uniforms = {
    t: { value: 0 },
    heightPx: { value: 720 },
    colorA: { value: new T.Color(colors[0]) },
    colorB: { value: new T.Color(colors[1]) },
    opacity: { value: opacity },
    aspect: { value: aspect },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      uniform float t,heightPx,aspect;
      attribute vec3 site; attribute vec4 path,grain;
      varying vec2 v; varying float alpha,g,k;
      void main(){
        vec3 p=site; g=grain.z; k=grain.w;
        float phi=g, u=fract(t*path.w+grain.x);
        float diameter=grain.y,tilt=0.,squash=1.;
        float fade=smoothstep(0.,.07,u)*(1.-smoothstep(.87,1.,u));
        vec3 axis=vec3(0.);
        ${flight[motion]}
        float border=max(abs(p.x),abs(p.z));
        alpha=fade*(1.-smoothstep(4.77,5.04,border));
        v=position.xy;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float px=2./(heightPx*projectionMatrix[1][1]);
        ${
          motion === 'rain'
            ? `
          vec2 dir=normalize((modelViewMatrix*vec4(axis,0.)).xy+vec2(.0001,0.));
          mv.xy+=dir*v.y*diameter + vec2(-dir.y,dir.x)*v.x*max(px*1.35,diameter*.053);
        `
            : motion === 'ring'
              ? `
          mv=modelViewMatrix*vec4(p+vec3(v.x,0.,v.y)*diameter,1.);
        `
              : `
          vec2 size=vec2(aspect*squash,1.)*max(diameter,1.65*px);
          vec2 offset=v*size;
          mv.xy+=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*offset;
        `
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 colorA,colorB; uniform float t,opacity;
      varying vec2 v; varying float alpha,g,k;
      void main(){
        vec3 tint=mix(colorA,colorB,k);
        float ink=0.;
        ${shapes[shape]}
        float coverage=clamp(ink*alpha*opacity,0.,1.);
        if(coverage<.008) discard;
        gl_FragColor=vec4(tint,coverage);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(quad, mat);
  mesh.name = 'weather-' + shape;
  mesh.frustumCulled = false;
  mesh.renderOrder = motion === 'mist' ? 5 : 7;
  root.add(mesh);
  return (t, height, compact) => {
    uniforms.t.value = t;
    uniforms.heightPx.value = height;
    quad.instanceCount = compact ? Math.ceil(samples.length * 0.65) : samples.length;
  };
}
