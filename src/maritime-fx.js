import * as T from 'three';
import {wave} from './ocean.js';
import {randomStream,paintedTexture,box,part,steel,strut,consolidate} from './shipyard.js';
import {halo} from './wheelhouse.js';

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

export function rockDetail(island){
 const rng=randomStream(895),p=new T.Group();island.add(p);
 const stoneMaterials=['#515753','#64706a','#687367','#798072','#464f50'].map(c=>steel(c,.91,.02));
 for(let i=0;i<27;i++){
  const a=rng()*Math.PI*2,rad=.53+rng()*.50,r=.14+rng()*.32;
  const g=new T.IcosahedronGeometry(r,1),attr=g.attributes.position;
  for(let j=0;j<attr.count;j++){const x=attr.getX(j),y=attr.getY(j),z=attr.getZ(j),n=1+.108*Math.sin(x*21+z*14)*Math.cos(y*18-z*11);attr.setXYZ(j,x*n,y*n,z*n)}
  g.computeVertexNormals();const m=part(p,g,stoneMaterials[i%5],[Math.cos(a)*rad,.14-.19*rad,Math.sin(a)*rad-.07]);m.scale.set(1.09,.84+rng()*.54,.72+rng()*.28);m.rotation.y=a;
 }
 const metal=steel('#394544',.43,.53),cream=steel('#c7bc9a',.7,.12);
 for(let i=0;i<15;i++){const y=.80+i*.077,r=.39-(y-.79)*.13;const hoop=part(p,new T.TorusGeometry(r,.005,5,48),i%4?cream:metal,[0,y,-.24]);hoop.rotation.x=Math.PI/2}
 for(const x of [-.106,.106])strut(p,[x,.40,.21],[x,1.98,.018],.012,metal);
 for(let i=0;i<12;i++){const f=i/12,y=.51+1.45*f,z=.20-.18*f;strut(p,[-.11,y,z],[.11,y,z],.009,metal)}
 // Gallery brackets, a Fresnel lens and copper roof ribs.
 const lens=steel('#c3954c',.17,.69);
 for(let j=0;j<7;j++){const tor=part(p,new T.TorusGeometry(.211,.007,5,32),lens,[0,2.086+j*.045,-.24]);tor.rotation.x=Math.PI/2}
 for(let i=0;i<12;i++){const a=i*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a);strut(p,[dx*.22,1.82,-.24+dz*.22],[dx*.34,1.97,-.24+dz*.34],.013,metal);strut(p,[dx*.341,2.424,-.24+dz*.341],[dx*.03,2.68,-.24+dz*.03],.006,lens)}
 halo(p,[0,2.25,-.24],.85,'#ffc26b');consolidate(p);
}

export function spraySystem(scene,boat){
 const rng=randomStream(319),count=1150,seeds=Array.from({length:count},()=>[rng(),rng(),rng(),rng()]);
 const pos=new Float32Array(count*3),alpha=new Float32Array(count),size=new Float32Array(count);
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geom.setAttribute('opacity',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));geom.setAttribute('radius',new T.BufferAttribute(size,1));
 for(let i=0;i<count;i++)size[i]=.009+seeds[i][2]**2*.041;
 const scale={value:100};
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale},vertexShader:`
 uniform float scale;attribute float opacity,radius;varying float fade;
 void main(){fade=opacity;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(radius*scale,1.,14.);}`,
 fragmentShader:`varying float fade;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(.78,.88,.91,fade*(1.-smoothstep(.15,1.,r)));}`});
 const spray=new T.Points(geom,mat);spray.frustumCulled=false;spray.renderOrder=9;scene.add(spray);
 const smokeMap=paintedTexture(96,96,(c,w)=>{const rng=randomStream(81);for(let i=0;i<22;i++){const x=48+(rng()-.5)*34,y=48+(rng()-.5)*30,r=10+rng()*22;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#aab8b440');g.addColorStop(1,'#79878400');c.fillStyle=g;c.fillRect(0,0,w,w)}});
 const smoke=Array.from({length:10},()=>{const m=new T.Sprite(new T.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false,color:'#81969b'}));scene.add(m);return m});
 const outlet=new T.Vector3();
 return (t,amp,rain,camera,canvas)=>{
   scale.value=canvas.height*camera.zoom/(camera.top-camera.bottom)*2.1;
   const density=T.MathUtils.smoothstep(amp,.13,.90);spray.visible=density>.01;
   if(spray.visible){
    for(let i=0;i<count;i++){
      const [a,b,c,d]=seeds[i],phase=(t*(.79+d*.57)+c)%1,age=phase*.73;
      let x=(a-.5)*9.8,z=(b-.5)*9.8;
      // Reserve two finer mist plumes for water striking the bow and reef.
      const bow=i%7===0,reef=i%9===0&&!bow;
      if(bow){x=2.40+(a-.5)*.84;z=.44+(b-.5)*1.30}
      if(reef){x=-3.62+Math.cos(a*6.28)*1.06;z=-1.45+Math.sin(a*6.28)*1.03}
      const base=wave(x,z,t-age,amp),crest=T.MathUtils.smoothstep(base/Math.max(amp,.08),.33,.81);
      const force=bow?.55+.40*Math.sin(t*1.8)**2:reef?.65:crest;
      const j=i*3;pos[j]=x+age*(.39+.65*c);pos[j+2]=z+age*(.16+.48*b);
      pos[j+1]=base+.036+Math.sin(phase*Math.PI)*(.12+.48*d)*force+age*.045;
      alpha[i]=Math.sin(Math.PI*phase)*force*density*(.40+.39*a);
    }
    geom.attributes.position.needsUpdate=true;geom.attributes.opacity.needsUpdate=true;
   }
   outlet.set(.02,2.23,-.47);boat.localToWorld(outlet);
   smoke.forEach((p,i)=>{const u=(t*.41+i/10)%1;p.position.copy(outlet);p.position.x-=u*(.51+rain*.71);p.position.z+=u*.15+.05*Math.sin(i+u*5);p.position.y+=u*(.71-rain*.24);p.scale.setScalar(.10+u*.43);p.material.rotation=u*.7+i;p.material.opacity=.16*Math.sin(u*Math.PI)});
 };
}
