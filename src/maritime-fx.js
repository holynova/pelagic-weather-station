import * as T from 'three';
import {randomStream,paintedTexture} from './shipyard.js';
import {SEA_WIDTH} from './depths.js';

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

export function spraySystem(scene,boat,wave){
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
 const previousPhase=new Float32Array(count).fill(-1), launchHeight=new Float32Array(count), launchForce=new Float32Array(count);
 return (t,amp,rain,camera,canvas)=>{
   scale.value=canvas.height*camera.zoom/(camera.top-camera.bottom)*2.1;
   const density=T.MathUtils.smoothstep(amp,.13,.90);spray.visible=density>.01;
   if(spray.visible){
    for(let i=0;i<count;i++){
      const [a,b,c,d]=seeds[i],phase=(t*(.79+d*.57)+c)%1,age=phase*.73;
      let x=(a-.5)*(SEA_WIDTH-.7),z=(b-.5)*(SEA_WIDTH-.55);
      // Spray collects where the bow meets the incoming swell.
      const bow=i%7===0;
      if(bow){x=2.40+(a-.5)*.84;z=.44+(b-.5)*1.30}
      if(previousPhase[i]<0||phase<previousPhase[i]){
       launchHeight[i]=wave(x,z);
       const crest=T.MathUtils.smoothstep(launchHeight[i]/Math.max(amp,.08),.32,.79);
       launchForce[i]=bow?.46+.42*Math.sin(t*1.8)**2:crest;
      }
      previousPhase[i]=phase;
      const base=launchHeight[i],force=launchForce[i];
      const j=i*3;pos[j]=x+age*(.39+.65*c);pos[j+2]=z+age*(.16+.48*b);
      pos[j+1]=base+.036+Math.sin(phase*Math.PI)*(.12+.48*d)*force+age*.045;
      alpha[i]=Math.sin(Math.PI*phase)*force*density*(.40+.39*a);
    }
    geom.attributes.position.needsUpdate=true;geom.attributes.opacity.needsUpdate=true;
   }
   if(!spray.visible&&previousPhase[0]>=0)previousPhase.fill(-1);
   outlet.set(.02,2.23,-.47);boat.localToWorld(outlet);
   smoke.forEach((p,i)=>{const u=(t*.41+i/10)%1;p.position.copy(outlet);p.position.x-=u*(.51+rain*.71);p.position.z+=u*.15+.05*Math.sin(i+u*5);p.position.y+=u*(.71-rain*.24);p.scale.setScalar(.10+u*.43);p.material.rotation=u*.7+i;p.material.opacity=.16*Math.sin(u*Math.PI)});
 };
}
