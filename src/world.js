import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {driftingLife} from './drifters.js';
import {diveView} from './dive.js';
import {SEA_WIDTH, SECTION_DEPTH, EXTERIOR, WIDE_TARGET_Y} from './depths.js';
import {viewpoints} from './viewpoints.js';
import {makeBed} from './seabed.js';
import {environment,spraySystem} from './maritime-fx.js';
import {halo} from './wheelhouse.js';
import {dolphins} from './wildlife.js';
import {ocean} from './ocean.js';
import {createSpectralSea} from './spectral-sea.js';
import {seaReflection} from './sea-reflection.js';
import {channelBuoy as buoy,silverGull as bird} from './coastal-models.js';
import {vessel} from './models.js';

export function startWorld(host,weather){
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;host.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,7,-7,.1,120);
camera.layers.enable(EXTERIOR);
const target=new T.Vector3(0,WIDE_TARGET_Y,0);camera.position.copy(target).add(new T.Vector3(19.8,16.2,26.8));const controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(target);controls.enableDamping=true;controls.enablePan=false;controls.minZoom=.7;controls.maxZoom=9;controls.minPolarAngle=.55;controls.maxPolarAngle=1.51;controls.rotateSpeed=.64;controls.update();const dive=diveView(scene,renderer.domElement,host);const updateView=viewpoints(camera,controls,host,dive);
const sky=new T.HemisphereLight(0xd9edff,0x82908c,1.65),key=new T.DirectionalLight(0xffe3af,2.5),rim=new T.DirectionalLight(0xa0d9f1,2.1);key.position.set(-5,10,5);key.castShadow=true;Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.5,far:28});key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0006;key.shadow.normalBias=.016;rim.position.set(4,5,-5);scene.add(sky,key,rim);
environment(scene,renderer);
const updateBed=makeBed(scene),updateLife=driftingLife(scene);
const field=createSpectralSea(), wave=field.heightAt;
const boat=vessel(scene),marker=buoy(scene);boat.p.scale.setScalar(1.22);halo(marker,[0,1.20,0],.36);const updateSpray=spraySystem(scene,boat.p,wave);const birds=Array.from({length:4},()=>bird(scene));
for(const obj of [boat.p,marker])obj.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true}});
const pod=dolphins(scene);
const reflection=seaReflection(scene,renderer,[boat.p,marker,...birds.map(b=>b.p),...pod],[sky,key,rim]);
const uniforms=ocean(scene,field,reflection);
const n=1120,data=new Float32Array(n*6),seeds=Array.from({length:n},()=>[Math.random()*SEA_WIDTH,Math.random()*SEA_WIDTH,Math.random()*7]);
const rainGeom=new T.BufferGeometry();rainGeom.setAttribute('position',new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage));const rain=new T.LineSegments(rainGeom,new T.LineBasicMaterial({color:0xbacfd5,transparent:true,opacity:.28,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
// Grounding shadow below the cutaway plinth.
const tile=document.createElement('canvas');tile.width=tile.height=128;const ctx=tile.getContext('2d');const grad=ctx.createRadialGradient(64,64,3,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.85)');grad.addColorStop(.62,'rgba(0,0,0,.56)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
const shadow=new T.Mesh(new T.PlaneGeometry(34,32),new T.MeshBasicMaterial({map:new T.CanvasTexture(tile),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-SECTION_DEPTH-.20;shadow.layers.set(EXTERIOR);scene.add(shadow);
const status=document.querySelector('#scene-status'),tag=document.querySelector('#tag');status.hidden=true;const needle=document.querySelector('#needle');
let state=weather,t=2,amp=state.amp,rainLevel=state.rain,elapsed=0,tagLife=0,tagAt=null,lost=false;
const targetDeep=new T.Color(),targetLit=new T.Color(),targetSun=new T.Color(),targetSky=new T.Color();function set(w){state=w;targetDeep.set(w.deep);targetLit.set(w.lit);targetSun.set(w.sun);targetSky.set(w.sky)}
set(state);
const ray=new T.Raycaster(),pointer=new T.Vector2();let down=null;
host.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});host.addEventListener('pointerup',e=>{if(dive.active||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=host.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects([boat.p,marker,...birds.map(x=>x.p)],true);if(!hits.length)return;let o=hits[0].object;while(o.parent&&!([boat.p,marker,...birds.map(x=>x.p)].includes(o)))o=o.parent;tag.textContent=o===boat.p?'归潮号 · 驾驶室顶上睡着一只橘猫':o===marker?'黄色航标 · 铃声随浪起伏':'银鸥 · 正在等一条漏网的鱼';tag.hidden=false;tagAt=hits[0].point.clone();tagLife=4.5});
let opticalShift=0, verticalOffset=0, projectionZoom=1;
const size=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const mobile=w<760;const span=Math.max(26.7,(mobile?30.9:34.8)/(w/h));camera.top=span/2;camera.bottom=-span/2;camera.left=-span*w/h/2;camera.right=-camera.left;
// Shift the optical center to reserve space for the instrument readout.
opticalShift=mobile?0:Math.min(4.1,span*w/h*.088);verticalOffset=mobile?span*.09:0;projectionZoom=camera.zoom;camera.left-=opticalShift/projectionZoom;camera.right-=opticalShift/projectionZoom;camera.top+=verticalOffset/projectionZoom;camera.bottom+=verticalOffset/projectionZoom;
camera.updateProjectionMatrix();renderer.setSize(w,h,false);dive.resize()};
new ResizeObserver(size).observe(host);size();
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;status.hidden=false;status.textContent='正在恢复海面…'});renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;status.hidden=true});
const project=new T.Vector3();let last=performance.now(),frameTotal=0,frameCount=0;renderer.setAnimationLoop(now=>{
const realDelta=(now-last)/1000,dt=Math.min(.063,realDelta);last=now;if(document.hidden||lost)return;
if(realDelta>0&&realDelta<.16){frameTotal+=realDelta;frameCount++}
if(frameCount>=90){
 const average=frameTotal/frameCount,pixelRatio=renderer.getPixelRatio();
 if(average>.031&&pixelRatio>1.05)renderer.setPixelRatio(Math.max(1,pixelRatio-.20));
 frameTotal=0;frameCount=0;
}
t+=dt;elapsed+=dt;const k=1-Math.exp(-dt*1.65);amp=T.MathUtils.lerp(amp,state.amp,k);rainLevel=T.MathUtils.lerp(rainLevel,state.rain,k);field.update(t,amp);uniforms.amp.value=amp;uniforms.inspection.value=T.MathUtils.lerp(uniforms.inspection.value,host.dataset.view==='reef'?1:0,k);uniforms.rain.value=rainLevel;uniforms.sunset.value=T.MathUtils.lerp(uniforms.sunset.value,state.en==='GOLDEN HOUR'?1:0,k);uniforms.time.value=t;uniforms.deep.value.lerp(targetDeep,k);uniforms.litWater.value.lerp(targetLit,k);uniforms.sun.value.lerp(targetSun,k);sky.color.lerp(targetSky,k);key.color.lerp(targetSun,k);
const flashPhase=(elapsed+3)%17;const flash=rainLevel*(Math.exp(-100*Math.max(0,flashPhase))*.55+(flashPhase>.26?Math.exp(-35*(flashPhase-.26))*.36:0));uniforms.flash.value=flash;const gold=uniforms.sunset.value;key.position.set(-5-2*gold,10-6.5*gold,5-9.3*gold);rim.intensity=1.23+flash*4;sky.intensity=1.25-rainLevel*.44;key.intensity=2.50-rainLevel*1.07+flash*4;
const x=.38,z=.44;const mid=wave(x,z),bow=wave(x+1.75,z),stern=wave(x-1.75,z);
const heave=.45*mid+.275*(bow+stern)+amp*.145;boat.p.position.set(x,heave+.08,z);boat.p.rotation.z=Math.atan2(wave(x+1.5,z)-wave(x-1.5,z),3)*.77;boat.p.rotation.x=-Math.atan2(wave(x,z+.6)-wave(x,z-.6),1.2)*.42;boat.trimPennant(t,Math.min(1,amp));boat.radar.rotation.y=t*1.5;
marker.position.set(6.0,wave(6.0,-4.5),-4.5);marker.rotation.z=Math.atan2(wave(6.24,-4.5)-wave(5.76,-4.5),.48)*.42;
marker.rotation.x=-Math.atan2(wave(6,-4.26)-wave(6,-4.74),.48)*.42;
birds.forEach((b,i)=>{const a=t*(.19+.015*i)+1.8*i;const r=3+i*.96;b.p.position.set(-.5+Math.cos(a)*r,2.68+Math.sin(a*2)*.33+i*.22,-.6+Math.sin(a)*r*.68);b.p.rotation.y=Math.atan2(-Math.cos(a)*.68,-Math.sin(a));b.p.rotation.z=Math.sin(a)*.15;b.wings.forEach((w,j)=>{w.rotation.x=(j?1:-1)*(.10+.30*Math.sin(t*3.3+i))})});
rain.visible=rainLevel>.015;if(rain.visible){rain.material.opacity=rainLevel*.29;rainGeom.setDrawRange(0,Math.floor(n*rainLevel)*2);for(let i=0;i<n;i++){const s=seeds[i],h=7-(s[2]+t*5.3)%7;const xx=((s[0]-h*.37+SEA_WIDTH)%SEA_WIDTH)-SEA_WIDTH/2,zz=s[1]-SEA_WIDTH/2;const j=i*6;data[j]=xx;data[j+1]=h-.1;data[j+2]=zz;data[j+3]=xx-.063;data[j+4]=h+.09+s[0]*.01;data[j+5]=zz-.022}rainGeom.attributes.position.needsUpdate=true}
pod.forEach((d,i)=>{
const phase=((t+3-i*1.2)%16)/2.3;d.visible=state.rain===0&&phase<1;
if(d.visible){const u=phase*Math.PI,x=-3.6+phase*2.5,z=2.38+i*.62;
d.position.set(x,wave(x,z)-.26+Math.sin(u)*.92,z);d.rotation.z=.78*Math.cos(u)}
});
updateView(dt);if(controls.enabled)controls.update();
if(camera.zoom!==projectionZoom){const change=1/projectionZoom-1/camera.zoom;camera.left+=opticalShift*change;camera.right+=opticalShift*change;camera.top-=verticalOffset*change;camera.bottom-=verticalOffset*change;projectionZoom=camera.zoom;camera.updateProjectionMatrix()}dive.update(t,dt,rainLevel);
const sunThroughWater=dive.sunlight;sky.intensity*=sunThroughWater;key.intensity*=sunThroughWater;rim.intensity*=sunThroughWater;scene.environmentIntensity=.56*sunThroughWater;
needle.setAttribute('transform','rotate('+(-(dive.active?dive.controls:controls).getAzimuthalAngle()*180/Math.PI)+' 32 32)');if(tagLife>0){tagLife-=dt;project.copy(tagAt).project(camera);tag.style.left=((project.x*.5+.5)*host.clientWidth)+'px';tag.style.top=((-project.y*.5+.5)*host.clientHeight)+'px';if(tagLife<=0)tag.hidden=true}
updateBed(t,dive.active);updateLife(t,dive.active);if(!dive.active){updateSpray(t,amp,rainLevel,camera,renderer.domElement);reflection.draw(camera,t)}renderer.render(scene,dive.active?dive.camera:camera)});
return {set};}
