import * as T from 'three';
import {box,part,strut,steel,line,randomStream,paintedTexture,consolidate} from './shipyard.js';

const bedHeight=(x,z)=>-1.58+.064*Math.sin(x*.94+z*1.17)+.040*Math.cos(z*2.42-x*.45)+.015*Math.sin(x*10+z*3);
function latheFish(){
 const outline=[[-.17,.010],[-.117,.017],[-.074,.044],[.005,.062],[.082,.055],[.129,.034],[.159,.006]];
 const p=[],colors=[],index=[];const r=12;
 for(let i=0;i<outline.length;i++){const [x,h]=outline[i];
  for(let j=0;j<=r;j++){const a=j/r*Math.PI*2,up=Math.sin(a);p.push(x,h*up,h*.68*Math.cos(a));
   const tint=new T.Color().setRGB(.038+.135*(1-up),.17+.20*(1-up),.19+.20*(1-up));
   if(Math.abs(up)<.20)tint.multiplyScalar(1.35);colors.push(tint.r,tint.g,tint.b);
   if(i&&j){const b=i*(r+1)+j;index.push(b-r-2,b-r-1,b,b-r-2,b,b-1)}
  }
 }
 function fin(a,b,c){const k=p.length/3;p.push(...a,...b,...c);colors.push(.07,.19,.20,.09,.23,.25,.08,.22,.25);index.push(k,k+1,k+2)}
 fin([-.14,.008,0],[-.214,.072,0],[-.189,0,0]);fin([-.14,.008,0],[-.189,0,0],[-.212,-.06,0]);fin([.043,.053,0],[-.041,.095,0],[-.068,.039,0]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();return g;
}
export function makeBed(scene){
 const rng=randomStream(347),staticParts=new T.Group();scene.add(staticParts);
 const sandTexture=paintedTexture(512,512,(c,w,h)=>{c.fillStyle='#7b8573';c.fillRect(0,0,w,h);for(let i=0;i<38000;i++){c.fillStyle=i%3?'#374e4b62':'#c6bca477';const r=.4+rng()*1.5;c.fillRect(rng()*w,rng()*h,r,r*.7)}});
 sandTexture.wrapS=sandTexture.wrapT=T.RepeatWrapping;sandTexture.repeat.set(4,4);
 const sand=new T.MeshStandardMaterial({map:sandTexture,bumpMap:sandTexture,bumpScale:.015,roughness:.87});
 const bed=new T.PlaneGeometry(10,10,86,86);bed.rotateX(-Math.PI/2);const points=bed.attributes.position;
 for(let i=0;i<points.count;i++){points.setY(i,bedHeight(points.getX(i),points.getZ(i)))}bed.computeVertexNormals();part(staticParts,bed,sand);
 // Visible sediment core, with a rippled top edge, fine gravel and dark laminations.
 const core=paintedTexture(1024,128,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#9c947c');g.addColorStop(.27,'#8b8269');g.addColorStop(.48,'#77715d');g.addColorStop(1,'#504e42');c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<12;i++){c.beginPath();const y=10+i*10;for(let x=0;x<=w;x+=3){const v=y+2*Math.sin(x*.033+i*.7)+3*Math.sin(x*.007+i);if(!x)c.moveTo(x,v);else c.lineTo(x,v)}c.strokeStyle=i%2?'#bfb09450':'#4d534653';c.lineWidth=1+rng()*2;c.stroke()}
  for(let i=0;i<18000;i++){c.fillStyle=i%2?'#504e3c38':'#ddd2b154';c.fillRect(rng()*w,rng()*h,rng()*4+1,rng()*2+.6)}
 });
 const coreMat=new T.MeshStandardMaterial({map:core,bumpMap:core,bumpScale:.008,roughness:.85,side:T.DoubleSide});
 for(let face=0;face<4;face++){
  const xyz=[],uv=[],idx=[];
  for(let j=0;j<=90;j++){const u=j/90,q=u*10-5,x=[q,5,-q,-5][face],z=[5,-q,-5,q][face];xyz.push(x,bedHeight(x,z)+.002,z,x,-1.985,z);uv.push(u,1,u,0);if(j){const k=j*2;idx.push(k-2,k-1,k,k,k-1,k+1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();part(staticParts,g,coreMat);
 }
 const frame=steel('#233133',.55,.39),brass=steel('#9d8052',.41,.58);
 box(staticParts,[0,-2.021,0],[10.035,.080,10.035],frame,.015);
 box(staticParts,[0,-2.077,0],[10.06,.030,10.06],brass,.006);
 box(staticParts,[0,-2.13,0],[10.09,.086,10.09],frame,.018);
 const stoneColors=['#536a65','#435954','#788079','#5b6860'].map(c=>steel(c,.96,.02));
 for(let i=0;i<150;i++){
  const edge=rng()<.78,axis=rng()<.5,sign=rng()<.5?1:-1;
  const edgeAt=sign*(4.07+rng()*.79),span=(rng()-.5)*9.65;
  const x=edge?(axis?edgeAt:span):span,z=edge?(axis?span:edgeAt):(rng()-.5)*9.65;
  const r=.035+Math.pow(rng(),2.9)*.24;const rock=part(staticParts,new T.IcosahedronGeometry(r,1),stoneColors[i%4],[x,bedHeight(x,z)+r*.24,z]);rock.scale.set(1.16,.68,.74+rng()*.29);rock.rotation.set(rng(),rng()*6,rng()*.6);
 }
 // Old anchor partly buried in sand near the front face.
 const salvaged=steel('#51594f',.66,.43),fluke=steel('#687468',.72,.34);
 const anchor=new T.Group();anchor.position.set(-1.38,bedHeight(-1.38,4.63)+.055,4.63);anchor.rotation.set(-.23,0,-.57);
 strut(anchor,[0,0,0],[0,.62,0],.032,salvaged);
 strut(anchor,[-.19,.47,0],[.19,.47,0],.022,salvaged);
 const eye=part(anchor,new T.TorusGeometry(.049,.012,6,20),salvaged,[0,.66,0]);
 line(anchor,[[-.24,.18,0],[-.18,.074,0],[0,.018,0],[.16,.067,0],[.24,.18,0]],.032,salvaged);
 for(const sign of [-1,1]){const f=part(anchor,new T.ConeGeometry(.085,.18,3),fluke,[sign*.22,.171,0]);f.scale.z=.43;f.rotation.z=-sign*.46}
 anchor.updateMatrix();for(const child of [...anchor.children]){child.updateMatrix();child.applyMatrix4(anchor.matrix);staticParts.add(child)}
 const end=eye.position;
 for(let i=0;i<20;i++){const u=i/19;const chain=part(staticParts,new T.TorusGeometry(.036,.008,5,14),salvaged,[end.x+i*.047,end.y-(end.y-bedHeight(end.x+i*.047,4.62)-.032)*Math.sin(u*Math.PI*.5),end.z+.046*Math.sin(u*6)]);chain.rotation.x=i%2?.47:1.34}
 consolidate(staticParts);
 // Kelp blades share one mesh. Anchored bases stay fixed as the current flexes their tips.
 const kelpPos=[],kelpColor=[],kelpIndex=[],bend=[];
 for(let k=0;k<24;k++){
  const side=k%4,u=(rng()-.5)*9.2,n=(3.8+rng()*.91);const bx=[u,n,-u,-n][side],bz=[n,-u,-n,u][side];
  for(let j=0;j<5;j++){
   const x=bx+(rng()-.5)*.20,z=bz+(rng()-.5)*.19,y=bedHeight(x,z)-.025,H=.19+rng()*.50,angle=rng()*6.28,lean=.08+rng()*.13,base=kelpPos.length/3;
   const tone=new T.Color().setHSL(.34+rng()*.066,.26,.20+rng()*.09);
   for(let i=0;i<=8;i++){const f=i/8,w=(.006+.028*Math.sin(f*Math.PI))*(1-f*.65),osc=Math.sin(f*5+angle)*lean*f;
    for(const sign of [-1,1]){kelpPos.push(x+osc+Math.cos(angle)*w*sign,y+H*f,z+f*f*.066+Math.sin(angle)*w*sign);kelpColor.push(tone.r*(.65+f*.6),tone.g*(.65+f*.6),tone.b*(.65+f*.6));bend.push(f*f)}
    if(i){const b=base+i*2;kelpIndex.push(b-2,b-1,b,b,b-1,b+1)}
   }
  }
 }
 const kelpGeom=new T.BufferGeometry();kelpGeom.setAttribute('position',new T.Float32BufferAttribute(kelpPos,3));kelpGeom.setAttribute('color',new T.Float32BufferAttribute(kelpColor,3));kelpGeom.setAttribute('bend',new T.Float32BufferAttribute(bend,1));kelpGeom.setIndex(kelpIndex);kelpGeom.computeVertexNormals();
 const clock={value:0},kelpMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide});kelpMat.onBeforeCompile=s=>{s.uniforms.tideTime=clock;s.vertexShader='uniform float tideTime;attribute float bend;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=.075*bend*sin(tideTime*1.25+position.z*2.1+position.x);')};scene.add(new T.Mesh(kelpGeom,kelpMat));
 const fishCount=82,fishes=new T.InstancedMesh(latheFish(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.36,roughness:.38}),fishCount);
 fishes.instanceMatrix.setUsage(T.DynamicDrawUsage);fishes.frustumCulled=false;scene.add(fishes);
 const fishSeed=Array.from({length:fishCount},(_,i)=>({school:i%3,a:rng(),b:rng(),c:rng(),scale:.63+rng()*.69}));
 const dummy=new T.Object3D();
 return t=>{
  clock.value=t;
  fishSeed.forEach((f,i)=>{
   const a=t*(.13+f.school*.022)+f.school*2.19+(f.a-.5)*.58,rx=3.9+f.b*.73,rz=3.80+f.c*.76;
   dummy.position.set(Math.cos(a)*rx,-.98+f.school*.16+(f.b-.5)*.36+Math.sin(t*1.5+i)*.036,Math.sin(a)*rz);
   dummy.rotation.y=Math.atan2(-Math.cos(a)*rz,-Math.sin(a)*rx);dummy.rotation.z=.05*Math.cos(t*2.8+i);dummy.scale.setScalar(f.scale);dummy.updateMatrix();fishes.setMatrixAt(i,dummy.matrix);
  });fishes.instanceMatrix.needsUpdate=true;
 };
}
