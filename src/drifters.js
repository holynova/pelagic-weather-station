import * as T from 'three';
import {subsurfaceParticles} from './offshore-particles.js';

import {SECTION_DEPTH,SUBMERGED,EXTERIOR} from './depths.js';

export function driftingLife(scene){
 // A translucent bell and trailing filaments share the same pulse and current.
 const bells=[],threads=[],count=4,segments=30;
 const mantle=new T.MeshPhysicalMaterial({color:'#98c8bd',emissive:'#367785',emissiveIntensity:.35,
  roughness:.29,metalness:.10,transparent:true,opacity:.56,side:T.DoubleSide,depthWrite:false});
 const rim=new T.MeshBasicMaterial({color:'#95d5d0',transparent:true,opacity:.53,depthWrite:false});
 const flesh=new T.MeshStandardMaterial({color:'#cfad9c',emissive:'#684e49',emissiveIntensity:.4,transparent:true,opacity:.61,depthWrite:false});
 for(let i=0;i<count;i++){
  const bell=new T.Group();scene.add(bell);const top=new T.Group();bell.add(top);
  const points=[[.004,.118],[.054,.107],[.091,.086],[.114,.053],[.122,.021],[.116,0],[.098,.016],[.070,.043],[.005,.073]].map(p=>new T.Vector2(...p));
  const bellGeometry=new T.LatheGeometry(new T.SplineCurve(points).getPoints(24),66), shell=bellGeometry.attributes.position;
  for(let j=0;j<shell.count;j++){
    const x=shell.getX(j),y=shell.getY(j),z=shell.getZ(j),a=Math.atan2(x,z);
    const r=Math.hypot(x,z),rimBand=Math.exp(-Math.max(0,y)*36),scallop=.5+.5*Math.cos(a*16);
    shell.setXYZ(j,x*(1+.035*rimBand*scallop),y-.005*rimBand*scallop*(r/.12),z*(1+.035*rimBand*scallop));
  }
  bellGeometry.computeVertexNormals();
  const cap=new T.Mesh(bellGeometry,mantle);top.add(cap);
  const ring=new T.Mesh(new T.TorusGeometry(.115,.0034,13,84),rim);ring.rotation.x=Math.PI/2;top.add(ring);
  for(let k=0;k<4;k++){const a=k*Math.PI*.5,o=new T.Mesh(new T.TorusGeometry(.022,.006,13,32),flesh);o.position.set(.031*Math.cos(a),.053,.031*Math.sin(a));o.rotation.x=1.1;top.add(o)}
  const root=new T.Group();bell.add(root);
  const verts=new Float32Array(8*segments*2*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage));
  const filament=new T.LineSegments(g,new T.LineBasicMaterial({color:'#a4c9b9',transparent:true,opacity:.57,depthWrite:false}));filament.frustumCulled=false;root.add(filament);
  const level=[4.8,12.7,25.5,34.8][i];
  bell.traverse(o=>{o.layers.set(SUBMERGED);if(level<SECTION_DEPTH)o.layers.enable(EXTERIOR)});
  bell.scale.setScalar([1.15,.86,1.31,1.03][i%4]);bells.push({bell,top,level});threads.push({g,verts});
 }
 const updateWaterParticles=subsurfaceParticles(scene);
 return (t,diving=false,rain=0)=>{
 updateWaterParticles(t,diving,rain);
 bells.forEach(({bell,top,level},i)=>{
  if(!diving&&level>SECTION_DEPTH)return;
  const phase=t*1.73+i*2.3,pulse=Math.sin(phase);
  const x=2.15*Math.sin(i*1.72+.22*Math.sin(t*.17));
  const z=i<2?3.63+i*.42:1.15*Math.cos(i*1.35+t*.085);
  bell.position.set(x,-level+.18*Math.sin(t*.48+i),z);
  top.scale.set(1+.086*pulse,1-.12*pulse,1+.086*pulse);
  const {g,verts}=threads[i];let k=0;
  for(let j=0;j<8;j++){const a=j*Math.PI/4,len=.20+.105*Math.sin(j*5+i)**2;
   for(let n=0;n<segments;n++)for(let q=0;q<2;q++){const u=(n+q)/segments,r=.089*(1-u*.69);
    verts[k++]=Math.cos(a)*r+.065*u+.033*Math.sin(phase-7*u+j)*u;verts[k++]=-u*len;verts[k++]=Math.sin(a)*r+.030*u*Math.cos(phase-6*u+j)}
  }
  g.attributes.position.needsUpdate=true;
 })};
}
