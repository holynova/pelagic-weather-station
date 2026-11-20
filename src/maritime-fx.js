import * as T from 'three';
import {randomStream,paintedTexture} from './shipyard.js';

export function environment(scene,renderer){
 const skyTexture=paintedTexture(1024,512,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h);
  for(const [a,b] of [[0,'#274453'],[.22,'#678190'],[.41,'#c8d7d5'],[.495,'#efe5c8'],[.52,'#526967'],[.72,'#233d47'],[1,'#101e28']])grad.addColorStop(a,b);
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  const rng=randomStream(71);
  for(let j=0;j<130;j++){const x=rng()*w,y=48+rng()*155,rad=14+rng()*87;
   c.save();c.translate(x,y);c.scale(1,.18+rng()*.22);const g=c.createRadialGradient(0,0,0,0,0,rad);g.addColorStop(0,'#d5e0de60');g.addColorStop(1,'#e4ece800');c.fillStyle=g;c.fillRect(-rad,-rad,rad*2,rad*2);c.restore()}
 });
 skyTexture.mapping=T.EquirectangularReflectionMapping;
 const generator=new T.PMREMGenerator(renderer),baked=generator.fromEquirectangular(skyTexture);
 scene.environment=baked.texture;scene.environmentIntensity=.56;generator.dispose();skyTexture.dispose();
}

export function funnelSmoke(scene,boat){
 const smokeMap=paintedTexture(96,96,(c,w)=>{const rng=randomStream(81);for(let i=0;i<22;i++){const x=48+(rng()-.5)*34,y=48+(rng()-.5)*30,r=10+rng()*22;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#aab8b440');g.addColorStop(1,'#79878400');c.fillStyle=g;c.fillRect(0,0,w,w)}});
 const smoke=Array.from({length:10},()=>{const m=new T.Sprite(new T.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false,color:'#81969b'}));scene.add(m);return m});
 const outlet=new T.Vector3();
 return (t,rain)=>{
   outlet.set(.02,2.23,-.47);boat.localToWorld(outlet);
   smoke.forEach((p,i)=>{const u=(t*.41+i/10)%1;p.position.copy(outlet);p.position.x-=u*(.51+rain*.71);p.position.z+=u*.15+.05*Math.sin(i+u*5);p.position.y+=u*(.71-rain*.24);p.scale.setScalar(.10+u*.43);p.material.rotation=u*.7+i;p.material.opacity=.16*Math.sin(u*Math.PI)});
 };
}
