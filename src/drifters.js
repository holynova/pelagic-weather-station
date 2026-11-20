import * as T from 'three';
import {randomStream} from './shipyard.js';

export function driftingLife(scene){
 const rng=randomStream(201);
 // A translucent bell and trailing filaments share the same pulse and current.
 const bells=[],threads=[],count=4,segments=13;
 const mantle=new T.MeshPhysicalMaterial({color:'#98c8bd',emissive:'#367785',emissiveIntensity:.35,
  roughness:.29,metalness:.10,transparent:true,opacity:.56,side:T.DoubleSide,depthWrite:false});
 const rim=new T.MeshBasicMaterial({color:'#95d5d0',transparent:true,opacity:.53,depthWrite:false});
 const flesh=new T.MeshStandardMaterial({color:'#cfad9c',emissive:'#684e49',emissiveIntensity:.4,transparent:true,opacity:.61,depthWrite:false});
 for(let i=0;i<count;i++){
  const bell=new T.Group();scene.add(bell);const top=new T.Group();bell.add(top);
  const points=[[.004,.118],[.054,.107],[.091,.086],[.114,.053],[.122,.021],[.116,0],[.098,.016],[.070,.043],[.005,.073]].map(p=>new T.Vector2(...p));
  const cap=new T.Mesh(new T.LatheGeometry(points,30),mantle);top.add(cap);
  const ring=new T.Mesh(new T.TorusGeometry(.115,.0034,6,40),rim);ring.rotation.x=Math.PI/2;top.add(ring);
  for(let k=0;k<4;k++){const a=k*Math.PI*.5,o=new T.Mesh(new T.TorusGeometry(.022,.006,6,14),flesh);o.position.set(.031*Math.cos(a),.053,.031*Math.sin(a));o.rotation.x=1.1;top.add(o)}
  const root=new T.Group();bell.add(root);
  const verts=new Float32Array(8*segments*2*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage));
  const filament=new T.LineSegments(g,new T.LineBasicMaterial({color:'#a4c9b9',transparent:true,opacity:.57,depthWrite:false}));filament.frustumCulled=false;root.add(filament);
  bell.scale.setScalar([1.02,.74,.93,.67][i]);bells.push({bell,top});threads.push({g,verts});
 }
 const dustCount=240,xyz=new Float32Array(dustCount*3);
 for(let i=0;i<dustCount;i++){xyz[i*3]=(rng()-.5)*9.84;xyz[i*3+1]=-1.51+rng()*1.10;xyz[i*3+2]=(rng()-.5)*9.84}
 const dustGeom=new T.BufferGeometry();dustGeom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));const clock={value:0};
 const dust=new T.Points(dustGeom,new T.ShaderMaterial({uniforms:{clock},transparent:true,depthWrite:false,vertexShader:`
 uniform float clock;varying float shine;void main(){vec3 pos=position;pos.x+=.09*sin(clock*.25+pos.z);pos.y+=.047*sin(clock*.47+pos.x);shine=.12+.14*pow(.5+.5*sin(clock*.9+position.z*23.),4.);gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);gl_PointSize=1.75;}`,
 fragmentShader:`varying float shine;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.66,.91,.85,(1.-smoothstep(.12,1.,d))*shine);}`}));
 scene.add(dust);
 return t=>{clock.value=t;bells.forEach(({bell,top},i)=>{
  const phase=t*1.73+i*2.3,pulse=Math.sin(phase);
  if(i<2)bell.position.set(-.67+i*.86+.19*Math.sin(t*.20+i),-.73+.14*Math.sin(t*.51+i),4.30+i*.15);
  else bell.position.set(4.52+.06*Math.sin(t*.22),-.82+.11*Math.sin(t*.42+i),-.9+(i-2)*1.6+.23*Math.cos(t*.19+i));
  top.scale.set(1+.086*pulse,1-.12*pulse,1+.086*pulse);
  const {g,verts}=threads[i];let k=0;
  for(let j=0;j<8;j++){const a=j*Math.PI/4,len=.20+.105*Math.sin(j*5+i)**2;
   for(let n=0;n<segments;n++)for(let q=0;q<2;q++){const u=(n+q)/segments,r=.089*(1-u*.69);
    verts[k++]=Math.cos(a)*r+.065*u+.033*Math.sin(phase-7*u+j)*u;verts[k++]=-u*len;verts[k++]=Math.sin(a)*r+.030*u*Math.cos(phase-6*u+j)}
  }
  g.attributes.position.needsUpdate=true;
 })};
}
