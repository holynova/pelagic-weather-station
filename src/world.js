import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {driftingLife} from './drifters.js';
import {viewpoints} from './viewpoints.js';
import {makeBed} from './seabed.js';
import {environment,rockDetail,spraySystem} from './maritime-fx.js';
import {halo} from './wheelhouse.js';
import {dolphins} from './wildlife.js';
import {ocean,wave} from './ocean.js';
import {channelBuoy as buoy,silverGull as bird} from './coastal-models.js';
import {vessel,island,group} from './models.js';

export function startWorld(host,weather){
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;host.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,7,-7,.1,120);
const target=new T.Vector3(0,.15,0);camera.position.copy(target).add(new T.Vector3(11.7,10.4,15.8));const controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(target);controls.enableDamping=true;controls.enablePan=false;controls.minZoom=.7;controls.maxZoom=3.5;controls.minPolarAngle=.55;controls.maxPolarAngle=1.51;controls.rotateSpeed=.64;controls.update();const updateView=viewpoints(camera,controls,host);
const sky=new T.HemisphereLight(0xd9edff,0x82908c,1.65),key=new T.DirectionalLight(0xffe3af,2.5),rim=new T.DirectionalLight(0xa0d9f1,2.1);key.position.set(-5,10,5);key.castShadow=true;Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.5,far:28});key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0006;key.shadow.normalBias=.016;rim.position.set(4,5,-5);scene.add(sky,key,rim);
environment(scene,renderer);
const updateBed=makeBed(scene),updateLife=driftingLife(scene);
const uniforms=ocean(scene),boat=vessel(scene),rock=island(scene),marker=buoy(scene);boat.p.scale.setScalar(1.22);rockDetail(rock);halo(marker,[0,1.20,0],.36);const updateSpray=spraySystem(scene,boat.p);const birds=Array.from({length:4},()=>bird(scene));
for(const obj of [boat.p,rock,marker])obj.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true}});
const pod=dolphins(scene);
const lamp=group(rock);lamp.position.set(0,2.23,-.24);
const beamGeo=new T.ConeGeometry(.47,3.8,30,1,true);beamGeo.translate(0,-1.9,0);beamGeo.rotateZ(Math.PI/2);
const beam=new T.Mesh(beamGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{strength:{value:.18}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;uniform float strength;void main(){gl_FragColor=vec4(.99,.79,.40,pow(max(0.,1.-p.x/3.8),1.7)*strength);}'}));lamp.add(beam);
const n=680,data=new Float32Array(n*6),seeds=Array.from({length:n},()=>[Math.random()*10,Math.random()*10,Math.random()*6]);
const rainGeom=new T.BufferGeometry();rainGeom.setAttribute('position',new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage));const rain=new T.LineSegments(rainGeom,new T.LineBasicMaterial({color:0xbacfd5,transparent:true,opacity:.28,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
// Grounding shadow below the cutaway plinth.
const tile=document.createElement('canvas');tile.width=tile.height=128;const ctx=tile.getContext('2d');const grad=ctx.createRadialGradient(64,64,3,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.85)');grad.addColorStop(.62,'rgba(0,0,0,.56)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
const shadow=new T.Mesh(new T.PlaneGeometry(18,17),new T.MeshBasicMaterial({map:new T.CanvasTexture(tile),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-2.21;scene.add(shadow);
const status=document.querySelector('#scene-status'),tag=document.querySelector('#tag');status.hidden=true;const needle=document.querySelector('#needle');
let state=weather,t=2,amp=state.amp,rainLevel=state.rain,elapsed=0,tagLife=0,tagAt=null,lost=false;
const targetDeep=new T.Color(),targetLit=new T.Color(),targetSun=new T.Color(),targetSky=new T.Color();function set(w){state=w;targetDeep.set(w.deep);targetLit.set(w.lit);targetSun.set(w.sun);targetSky.set(w.sky)}
set(state);
const ray=new T.Raycaster(),pointer=new T.Vector2();let down=null;
host.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});host.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=host.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects([boat.p,rock,marker,...birds.map(x=>x.p)],true);if(!hits.length)return;let o=hits[0].object;while(o.parent&&!([boat.p,rock,marker,...birds.map(x=>x.p)].includes(o)))o=o.parent;tag.textContent=o===boat.p?'归潮号 · 驾驶室顶上睡着一只橘猫':o===rock?'白礁灯塔 · 守着归港的航道':o===marker?'黄色航标 · 铃声随浪起伏':'银鸥 · 正在等一条漏网的鱼';tag.hidden=false;tagAt=hits[0].point.clone();tagLife=4.5});
const size=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;const mobile=w<760;const span=Math.max(mobile?9.8:10.7,(mobile?15.65:17.4)/(w/h));camera.top=span/2;camera.bottom=-span/2;camera.left=-span*w/h/2;camera.right=-camera.left;
// Shift the optical center to reserve space for the instrument readout.
const shift=mobile?0:Math.min(2.1,span*w/h*.088);camera.left-=shift;camera.right-=shift;if(mobile){camera.top+=span*.09;camera.bottom+=span*.09}
camera.updateProjectionMatrix();renderer.setSize(w,h,false)};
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
t+=dt;elapsed+=dt;const k=1-Math.exp(-dt*1.65);amp=T.MathUtils.lerp(amp,state.amp,k);rainLevel=T.MathUtils.lerp(rainLevel,state.rain,k);uniforms.amp.value=amp;uniforms.inspection.value=T.MathUtils.lerp(uniforms.inspection.value,host.dataset.view==='reef'?1:0,k);uniforms.rain.value=rainLevel;uniforms.sunset.value=T.MathUtils.lerp(uniforms.sunset.value,state.en==='GOLDEN HOUR'?1:0,k);uniforms.time.value=t;uniforms.deep.value.lerp(targetDeep,k);uniforms.litWater.value.lerp(targetLit,k);uniforms.sun.value.lerp(targetSun,k);sky.color.lerp(targetSky,k);key.color.lerp(targetSun,k);beam.material.uniforms.strength.value=.09+rainLevel*.24;lamp.rotation.y=t*.62;
const flashPhase=(elapsed+3)%17;const flash=rainLevel*(Math.exp(-100*Math.max(0,flashPhase))*.55+(flashPhase>.26?Math.exp(-35*(flashPhase-.26))*.36:0));uniforms.flash.value=flash;const gold=uniforms.sunset.value;key.position.set(-5-2*gold,10-6.5*gold,5-9.3*gold);rim.intensity=1.23+flash*4;sky.intensity=1.25-rainLevel*.44;key.intensity=2.50-rainLevel*1.07+flash*4;
const x=.38,z=.44;const mid=wave(x,z,t,amp),bow=wave(x+1.75,z,t,amp),stern=wave(x-1.75,z,t,amp);
const heave=.45*mid+.275*(bow+stern)+amp*.145;boat.p.position.set(x,heave+.08,z);boat.p.rotation.z=Math.atan2(wave(x+1.5,z,t,amp)-wave(x-1.5,z,t,amp),3)*.77;boat.p.rotation.x=-Math.atan2(wave(x,z+.6,t,amp)-wave(x,z-.6,t,amp),1.2)*.42;boat.flag.rotation.y=.16*Math.sin(t*7)+.1*Math.sin(t*12);
marker.position.set(3.20,wave(3.2,-2.55,t,amp),-2.55);marker.rotation.z=Math.sin(t*1.8+1)*amp*.20;
birds.forEach((b,i)=>{const a=t*(.19+.015*i)+1.8*i;const r=2+i*.47;b.p.position.set(-.5+Math.cos(a)*r,2.68+Math.sin(a*2)*.33+i*.22,-.6+Math.sin(a)*r*.68);b.p.rotation.y=Math.atan2(-Math.cos(a)*.68,-Math.sin(a));b.p.rotation.z=Math.sin(a)*.15;b.wings.forEach((w,j)=>{w.rotation.x=(j?1:-1)*(.10+.30*Math.sin(t*3.3+i))})});
rain.visible=rainLevel>.015;if(rain.visible){rain.material.opacity=rainLevel*.29;rainGeom.setDrawRange(0,Math.floor(n*rainLevel)*2);for(let i=0;i<n;i++){const s=seeds[i],h=6-(s[2]+t*5.3)%6;const xx=((s[0]-h*.37+10)%10)-5,zz=s[1]-5;const j=i*6;data[j]=xx;data[j+1]=h-.1;data[j+2]=zz;data[j+3]=xx-.063;data[j+4]=h+.09+s[0]*.01;data[j+5]=zz-.022}rainGeom.attributes.position.needsUpdate=true}
pod.forEach((d,i)=>{
const phase=((t+3-i*1.2)%16)/2.3;d.visible=state.rain===0&&phase<1;
if(d.visible){const u=phase*Math.PI,x=-3.6+phase*2.5,z=2.38+i*.62;
d.position.set(x,wave(x,z,t,amp)-.26+Math.sin(u)*.92,z);d.rotation.z=.78*Math.cos(u)}
});
updateView(dt);controls.update();needle.setAttribute('transform','rotate('+(-controls.getAzimuthalAngle()*180/Math.PI)+' 32 32)');if(tagLife>0){tagLife-=dt;project.copy(tagAt).project(camera);tag.style.left=((project.x*.5+.5)*host.clientWidth)+'px';tag.style.top=((-project.y*.5+.5)*host.clientHeight)+'px';if(tagLife<=0)tag.hidden=true}
updateBed(t);updateLife(t);updateSpray(t,amp,rainLevel,camera,renderer.domElement);renderer.render(scene,camera)});
return {set};}
