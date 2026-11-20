import * as T from 'three';
import {box,part,strut,steel,line,randomStream,paintedTexture,consolidate} from './shipyard.js';

import {bedHeight, EXTERIOR, SUBMERGED, SECTION_DEPTH, SEA_WIDTH} from './depths.js';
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
 sandTexture.wrapS=sandTexture.wrapT=T.RepeatWrapping;sandTexture.repeat.set(40,40);
 const sand=new T.MeshStandardMaterial({map:sandTexture,bumpMap:sandTexture,bumpScale:.015,roughness:.87});
 const bed=new T.PlaneGeometry(120,120,160,160);bed.rotateX(-Math.PI/2);const points=bed.attributes.position;
 for(let i=0;i<points.count;i++){points.setY(i,bedHeight(points.getX(i),points.getZ(i)))}bed.computeVertexNormals();part(staticParts,bed,sand);
 // The display base caps a sample of the water column. The sea floor is far below it.
 const plinth=new T.Group();scene.add(plinth);
 const frame=steel('#192d36',.50,.36),brass=steel('#96794f',.41,.58);
 box(plinth,[0,-SECTION_DEPTH-.036,0],[SEA_WIDTH+.035,.075,SEA_WIDTH+.035],frame,.011);
 box(plinth,[0,-SECTION_DEPTH-.084,0],[SEA_WIDTH+.05,.023,SEA_WIDTH+.05],brass,.006);
 box(plinth,[0,-SECTION_DEPTH-.127,0],[SEA_WIDTH+.08,.065,SEA_WIDTH+.08],frame,.014);
 plinth.traverse(p=>p.layers.set(EXTERIOR));
 const stoneColors=['#536a65','#435954','#788079','#5b6860'].map(color=>{
  const m=steel(color,.91,.04);m.bumpMap=sandTexture;m.bumpScale=.012;m.vertexColors=true;return m;
 });
 for(let i=0;i<150;i++){
  const edge=rng()<.78,axis=rng()<.5,sign=rng()<.5?1:-1;
  const edgeAt=sign*(4.07+rng()*.79),span=(rng()-.5)*9.65;
  const x=edge?(axis?edgeAt:span):span,z=edge?(axis?span:edgeAt):(rng()-.5)*9.65;
  const r=.035+Math.pow(rng(),2.9)*.24;const g=new T.IcosahedronGeometry(r,2),positions=g.attributes.position,tints=[];
  for(let k=0;k<positions.count;k++){
   const X=positions.getX(k)/r,Y=positions.getY(k)/r,Z=positions.getZ(k)/r;
   const relief=1+.12*Math.sin(6.1*X+2.2*Z+i)*Math.cos(4.6*Y-Z);
   positions.setXYZ(k,X*r*relief,Y*r*relief,Z*r*relief);
   const vein=.77+.16*Math.sin(Y*18+X*6+Z*3+i)+.08*Y;
   tints.push(vein*.94,vein,vein*.97);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3));g.computeVertexNormals();
  const rock=part(staticParts,g,stoneColors[i%4],[x,bedHeight(x,z)+r*.24,z]);rock.scale.set(1.16,.68,.74+rng()*.29);rock.rotation.set(rng(),rng()*6,rng()*.6);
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
 staticParts.traverse(p=>p.layers.set(SUBMERGED));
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
 const clock={value:0},kelpMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide});kelpMat.onBeforeCompile=s=>{s.uniforms.tideTime=clock;s.vertexShader='uniform float tideTime;attribute float bend;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=.075*bend*sin(tideTime*1.25+position.z*2.1+position.x);')};const fronds=new T.Mesh(kelpGeom,kelpMat);fronds.layers.set(SUBMERGED);scene.add(fronds);
 const geom=latheFish();
 const schools=[1.0,3.7,6.1,10.4,15,21,28.0,34,38.4].map((depth,i)=>{
  const fishCount=9+(i===0?10:0)-(i>3?2:0);
  const tint=new T.Color().setRGB(.94-depth*.009,1-depth*.006,1-depth*.002);
  const material=new T.MeshStandardMaterial({color:tint,vertexColors:true,side:T.DoubleSide,metalness:.30,roughness:.39});
  const fish=new T.InstancedMesh(geom,material,fishCount);
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage);fish.frustumCulled=false;
  fish.layers.set(SUBMERGED);if(depth<SECTION_DEPTH-.4)fish.layers.enable(EXTERIOR);
  scene.add(fish);
  const seeds=Array.from({length:fishCount},()=>({a:rng(),b:rng(),c:rng(),size:.65+rng()*.72}));
  return {depth,fish,seeds};
 });
 const dummy=new T.Object3D();
 return (t,diving=false)=>{
  clock.value=t;
  schools.forEach(({depth,fish,seeds},i)=>{
   if(!diving&&depth>SECTION_DEPTH)return;
   seeds.forEach((f,j)=>{
    const a=t*(.11+i*.004)+1.19*i+(f.a-.5)*.79;
    const rx=2.9+f.b*1.6,rz=2.6+f.c*1.6;
    dummy.position.set(Math.cos(a)*rx,-depth+.23*Math.sin(a*2)+(f.b-.5)*.55+Math.sin(t*1.5+j)*.04,Math.sin(a)*rz);
    dummy.rotation.y=Math.atan2(-Math.cos(a)*rz,-Math.sin(a)*rx)+.038*Math.sin(t*5+j);
    dummy.rotation.z=.071*Math.cos(t*2.7+j);dummy.scale.setScalar(f.size);
    dummy.updateMatrix();fish.setMatrixAt(j,dummy.matrix);
   });
   fish.instanceMatrix.needsUpdate=true;
  });
 };
}
