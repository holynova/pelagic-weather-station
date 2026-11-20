import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {METRES,SUBMERGED} from './depths.js';

export function diveView(scene,canvas,host){
 const camera=new T.PerspectiveCamera(65,1,.04,180);
 camera.layers.enable(SUBMERGED);scene.add(camera);
 const controls=new OrbitControls(camera,canvas);
 controls.enabled=false;controls.enablePan=false;controls.enableDamping=true;
 controls.minDistance=1.65;controls.maxDistance=6.4;controls.minPolarAngle=.88;controls.maxPolarAngle=2.13;
 const panel=document.querySelector('#dive-panel'),slider=document.querySelector('#dive-depth'),readout=document.querySelector('#dive-reading');
 const tag=document.querySelector('#tag');
 const fog=new T.FogExp2('#15465a',.09),upper=new T.Color('#286d79'),lower=new T.Color('#061a2c');
 const clock={value:0},metres={value:6},tint={value:new T.Color()},storm={value:0};
 const water=new T.Mesh(new T.SphereGeometry(92,24,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{clock,metres,tint,storm},
  vertexShader:`varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 direction;uniform float clock,metres,storm;uniform vec3 tint;
  void main(){vec3 d=normalize(direction);float up=smoothstep(0.,.91,d.y);
  float daylight=exp(-metres*.020);
  vec3 c=tint*(1.+.71*up);
  float bands=pow(.5+.5*sin(d.x*17.+d.z*9.+1.1*sin(d.x*8.-d.y*5.+clock*.12)),5.);
  float shafts=daylight*(.05+.25*up)*bands*up*(1.-storm*.45);
  c+=vec3(.14,.45,.52)*shafts;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`
 }));
 water.layers.set(SUBMERGED);water.renderOrder=-10;scene.add(water);
 // A short-range viewing light reveals nearby subjects while distant detail attenuates.
 const lamp=new T.SpotLight('#afdee1',0,14,.70,.83,1.35);
 lamp.layers.set(SUBMERGED);camera.add(lamp);lamp.target.position.set(0,-.28,-4);camera.add(lamp.target);
 let enabled=false,level=6;
 function setEnabled(next){
  if(next===enabled)return;
  enabled=next;panel.hidden=!next;controls.enabled=next;tag.hidden=true;
  host.parentElement.classList.toggle('submerged',next);
  if(next){
   level=6;camera.position.set(.65,-level/METRES,5.8);
   controls.target.set(-.30,-level/METRES-.42,.5);controls.update();
   scene.fog=fog;
  }else{scene.fog=null;lamp.intensity=0}
 }
 function resize(){camera.aspect=host.clientWidth/Math.max(1,host.clientHeight);camera.updateProjectionMatrix()}
 function update(t,dt,rain){
  if(!enabled)return;
  level=T.MathUtils.damp(level,Number(slider.value),2.25,dt);
  controls.update();
  const shift=-level/METRES-camera.position.y;camera.position.y+=shift;controls.target.y+=shift;
  metres.value=level;clock.value=t;storm.value=rain;
  tint.value.copy(upper).lerp(lower,1-Math.exp(-level*.025)).multiplyScalar(1-rain*.21);
  fog.color.copy(tint.value);fog.density=.074+.029*rain+.022*(1-Math.exp(-level*.018));
  water.position.copy(camera.position);lamp.intensity=1.1+5*(1-Math.exp(-level*.026));
  readout.textContent=Math.round(level)+' m';
 }
 return {camera,controls,setEnabled,resize,update,get active(){return enabled},get sunlight(){return enabled?.045+.955*Math.exp(-level*.031):1}};
}
