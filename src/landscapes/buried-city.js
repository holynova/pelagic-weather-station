import * as T from 'three';
import { addSurface, color, randomSequence, sideProfiles, standard, strip, surface, vertex } from './earth-mesh.js';
import { weatherBatch } from './weather-sprites.js';

const TAU = Math.PI * 2;
const hues = [
  ['#c58758','#e8bf85','#8f634c'], ['#b27550','#e1af6a','#7e5848'],
  ['#b76743','#f1b071','#8f5144'], ['#53616f','#a1a4a0','#454957'],
];
function heightAt(x,z,phase) {
  const drift=(d,wind,lee)=>Math.exp(-((d/(d<0?wind:lee))**2));
  const crest=2.78+.32*x+.46*Math.sin(x*.81)+[0,-.22,.07,.18][phase];
  const far=-3.12+.28*x+.50*Math.sin(x*.79);
  const grains= z*14.5-x*5.2+.94*Math.sin(x*1.45+z*.62)+.48*Math.sin(z*2.75);
  return -.12 + (.59 + .29*Math.cos(.83*x)+[0,.47,.22,.16][phase])*drift(z-crest,1.55,.67)
    + (1.19+.34*Math.cos(x*.64))*drift(z-far,1.6,.93)
    + .29*Math.exp(-((x+3)**2+(z+.4)**2)*.33)
    + .014*(Math.sin(grains)+.22*Math.sin(2*grains));
}
function desert(root,phase) {
  const [ochre,pale,clay]=hues[phase].map(color), sand=surface(),edges=[[],[],[],[]], n=160;
  const rnd=randomSequence(3200);
  for(let j=0;j<=n;j++) {
    const row=[], z=-5+10*j/n;
    for(let i=0;i<=n;i++){
      const x=-5+10*i/n,y=heightAt(x,z,phase);
      const tint=ochre.clone().lerp(pale,.38+.28*Math.sin(z*1.24-x*.46)+.12*Math.cos(x*1.8+z));
      row.push(vertex(sand,x,y,z,tint,.91+.16*rnd()));
      if(!j)edges[0].push([x,y,z]);if(i===n)edges[1].push([x,y,z]);
      if(j===n)edges[2].push([x,y,z]);if(!i)edges[3].push([x,y,z]);
    }
    if(j)strip(sand,row,row.map(k=>k-n-1));
  }
  const mat=standard();
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 bedPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbedPos=position.xz;');
    s.fragmentShader='varying vec2 bedPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float a=bedPos.y*63.-bedPos.x*16.+3.1*sin(bedPos.x*.95+bedPos.y*1.1)+.55*sin(bedPos.y*4.+bedPos.x*3.1);
      float ripple=(.5+.5*cos(a))*(1.-smoothstep(.45,2.8,fwidth(a)));
      float grain=fract(sin(dot(floor(bedPos*205.),vec2(12.9898,78.233)))*43758.545);
      diffuseColor.rgb*=.96+.075*ripple+.09*(grain-.5)*(1.-smoothstep(.3,1.6,length(fwidth(bedPos))*205.));`);
  };
  addSurface(root,sand,mat,false);
  sideProfiles(root,[edges[0],edges[1],edges[2].reverse(),edges[3].reverse()],[
    [0,color('#323030')],[.22,clay],[.28,color('#664943')],[.36,clay],[.73,ochre],[.81,clay],[.93,ochre],[1,pale]]);
}

// Batch the masonry and hardware on the same mesh per primitive, including pieces
// built in the coordinate system of the leaning tower and its four clock faces.
function masonry(root) {
  const shapes=new Map(),pose=new T.Object3D();
  const stone=new T.MeshStandardMaterial({roughness:.85});
  const metal=new T.MeshStandardMaterial({roughness:.49,metalness:.42});
  const prototypes={
    box:new T.BoxGeometry(1,1,1), drum:new T.CylinderGeometry(1,1,1,72),
    ring:new T.TorusGeometry(1,.059,10,80), ball:new T.SphereGeometry(1,28,16),
  };
  function piece(type,frame,xyz,scale,shade,rot=[0,0,0],polished=false) {
    pose.position.fromArray(xyz);pose.scale.fromArray(scale);pose.rotation.set(...rot);pose.updateMatrix();
    const matrix=pose.matrix.clone();if(frame)matrix.premultiply(frame);
    const key=type+(polished?'metal':'stone');
    if(!shapes.has(key))shapes.set(key,{geom:prototypes[type],mat:polished?metal:stone,items:[]});
    shapes.get(key).items.push([matrix,color(shade)]);
  }
  function box(frame,xyz,size,shade,rot,bright){piece('box',frame,xyz,size,shade,rot,bright);}
  function beam(frame,start,end,w,d,shade){
    const a=new T.Vector3(...start),b=new T.Vector3(...end),delta=b.clone().sub(a);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());
    const matrix=new T.Matrix4().compose(a.add(b).multiplyScalar(.5),q,new T.Vector3(1,1,1));
    if(frame)matrix.premultiply(frame);
    box(matrix,[0,0,0],[w,delta.length(),d],shade);
  }
  function finish(){
    for(const {geom,mat,items} of shapes.values()){
      const inst=new T.InstancedMesh(geom,mat,items.length);items.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,c);});
      inst.castShadow=inst.receiveShadow=true;root.add(inst);
    }
  }
  return {piece,box,beam,finish};
}
function frame(x,y,z,rx,ry,rz) {
  return new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
}
function station(root,work,rnd,phase) {
  const {box,beam,piece}=work;
  const buff='#d5ad81',brick='#a46449',rust='#87543f',teal='#527c73',iron='#493e3b',cream='#e2bd82';
  const terracotta=['#a66046','#ad6b4a','#bd7850','#996047','#bb815c'];
  const pick=()=>terracotta[Math.floor(rnd()*terracotta.length)];
  const tower=frame(1.48,-.17,-1.18,.025,0,-.095);
  box(tower,[0,2.03,0],[1.56,4.25,1.54],brick);
  for(let i=0;i<4;i++){
    const f=tower.clone().multiply(frame(0,0,0,0,i*Math.PI/2,0));
    // Brick courses terminate at the corner pilasters.
    for(let row=0;row<29;row++){
      const y=.21+row*.129,offset=(row%2)*.12;
      for(let c=-4;c<=4;c++){
        const a=Math.max(-.76,c*.26+offset),b=Math.min(.76,(c+1)*.26+offset);
        if(b-a<.03)continue;
        box(f,[(a+b)/2,y,.778],[b-a-.009,.117,.02],pick());
      }
    }
    for(const sign of [-1,1]){
      box(f,[sign*.722,1.92,.805],[.126,3.96,.09],buff);
      box(f,[sign*.725,3.81,.837],[.175,.12,.12],cream);
    }
    for(const x of [-.24,.24]){
      box(f,[x,1.73,.79],[.214,1.10,.04],'#473b38');
      box(f,[x,1.18,.835],[.28,.077,.15],buff);
      for(let j=0;j<8;j++)box(f,[x,1.35+j*.119,.82],[.18,.027,.045],teal,[.29,0,0]);
    }
    const clock=3.34;
    piece('drum',f,[0,clock,.816],[.562,.084,.562],iron,[Math.PI/2,0,0],true);
    piece('drum',f,[0,clock,.864],[.489,.021,.489],'#eadab2',[Math.PI/2,0,0]);
    piece('ring',f,[0,clock,.898],[.522,.522,.60],teal,undefined,true);
    for(let k=0;k<60;k++){
      const a=TAU*k/60,major=k%5===0,r=major?.396:.443;
      box(f,[r*Math.sin(a),clock+r*Math.cos(a),.888],[major?.033:.012,major?.10:.031,.014],iron,[0,0,-a]);
    }
    // The station clock stopped at 10:34; the two asymmetrical hands share one pin.
    for(const [a,l,w] of [[TAU*10.56/12,.275,.042],[TAU*34/60,.385,.026]]){
      box(f,[l*.44*Math.sin(a),clock+l*.44*Math.cos(a),.913],[w,l*1.12,.022],iron,[0,0,-a],true);
    }
    piece('ball',f,[0,clock,.936],[.048,.048,.027],rust,undefined,true);
    for(const [x,y,l,a] of [[.17,3.62,.15,.66],[.227,3.73,.10,.25],[-.19,1.02,.22,-.40],[-.13,.86,.15,.44]]){
      box(f,[x,y,y>3?.888:.80],[.009,l,.008],iron,[0,0,a]);
    }
  }
  for(const [y,s,h,c] of [[2.38,1.67,.11,buff],[2.49,1.64,.06,teal],[3.99,1.73,.11,buff],[4.09,1.84,.084,teal]]){
    box(tower,[0,y,0],[s,h,s],c);
  }
  // Four-sided copper roof with standing seams and a patinated finial.
  const roof = new T.Mesh(new T.ConeGeometry(1.30,.84,4),new T.MeshStandardMaterial({color:teal,metalness:.27,roughness:.62}));
  roof.rotation.y=Math.PI/4;roof.position.y=4.55;roof.updateMatrix();roof.applyMatrix4(tower);
  roof.castShadow=roof.receiveShadow=true;root.add(roof);
  for(let k=0;k<4;k++){
    const f=tower.clone().multiply(frame(0,0,0,0,k*Math.PI/2,0));
    for(let n=-3;n<=3;n++){const x=n*.295;beam(f,[x,4.13,.914],[x*.048,4.935,.045],.019,.020,'#7d9a83');}
  }
  piece('ball',tower,[0,5.01,0],[.088,.12,.088],teal,undefined,true);
  beam(tower,[0,5.08,0],[0,5.43,0],.028,.028,iron);
  const hall=frame(-1.57,-.16,-1.10,0,0,-.017);
  for(let i=0;i<4;i++){
    const x=-1.8+i*1.14;
    for(const z of [-.57,.57]){
      if(i===0 && z>0){
        box(hall,[x,.31,z],[.27,.84,.38],buff);
        for(let n=0;n<4;n++)box(hall,[x,.17+n*.168,z+.015],[.297,.144,.40],pick());
        box(hall,[x-.053,.773,z-.058],[.186,.09,.26],brick,[.10,.09,-.14]);
        continue;
      }
      box(hall,[x,.69,z],[.27,1.61,.38],buff);
      for(let n=0;n<8;n++)box(hall,[x,.17+n*.168,z+.015],[.297,.144,.40],(n%4===0)?buff:pick());
      box(hall,[x,1.42,z],[.38,.118,.48],cream);
    }
    if(i===3)break;
    for(const z of [-.57,.57]){
      for(let j=0;j<15;j++){
        if(i===0 && j>(z>0?3:5) && (z>0 || j<13))continue;
        const a=Math.PI*(j+.5)/15, rad=.571;
        box(hall,[x+.57+rad*Math.cos(a),1.46+rad*Math.sin(a),z],[.183,.188,.405],j===7?cream:buff,[0,0,a-Math.PI/2]);
      }
      if(i===0){
        box(hall,[x+1.105,2.108,z],[.20,.14,.43],brick,[.025,.02,-.09]);
        continue;
      }
      box(hall,[x+.57,2.115,z],[1.15,.13,.43],brick);
      box(hall,[x+.57,2.21,z],[1.17,.075,.48],buff);
    }
    if(i===0){
      // One purlin remains attached to the second bay, with its splintered end sagging into the void.
      beam(hall,[x+1.36,2.31,-.51],[x+.49,1.71,-.30],.071,.089,teal);
      continue;
    }
    const zz=.63;
    for(let n=0;n<3;n++){
      const xx=x+.15+n*.345;
      beam(hall,[xx,2.19,-zz],[xx,2.58,0],.048,.05,teal);
      if(i!==1||n===0)beam(hall,[xx,2.58,0],[xx,2.19,zz],.05,.055,teal);
      if((i+n)%3!==1)box(hall,[xx,2.40,-zz*.5],[.325,.035,.74],(i+n)%2?teal:'#63877e',[-.55,0,0]);
    }
  }
  const platform=frame(-1.22,.12,-.18,0,0,0);
  box(platform,[0,0,0],[4.85,.36,2.22],'#746a5f');
  for(let k=0;k<19;k++)box(platform,[-2.29+k*.255,.22,.97],[.247,.082,.25],buff);
  const tumble=[
    [-3.77,-.52,.37,.21,.48,.28,-.44],[-3.99,-.35,.23,.15,.24,-.17,.53],
    [-3.84,.02,.41,.18,.24,-.23,.91],[-4.10,-.70,.28,.16,.27,.33,-.37],
    [-3.32,-.30,.24,.20,.40,.52,.42],[-3.03,-.49,.27,.17,.22,-.59,.21],
  ];
  for(const [x,z,w,h,d,tilt,yaw] of tumble){
    const top=Math.max(heightAt(x,z,phase),x> -3.65?.30:-1);
    box(null,[x,top+h*.23,z],[w,h,d],w>.30?buff:pick(),[tilt,yaw,tilt*.6]);
  }
  return tower;
}
function tracks(work,rnd){
  const path=x=>1.80+.12*x+.045*x*x;
  for(let i=0;i<32;i++){
    const x=-4.77+i*.303, z=path(x),angle=-Math.atan(.12+.09*x),f=frame(x,.093,z,0,angle,0);
    work.box(f,[0,0,0],[.14,.11,.91],rnd()>.5?'#685144':'#765748',[0,.04*(rnd()-.5),0]);
    for(const s of [-1,1]){
      work.box(f,[.079,.065,s*.305],[.275,.03,.105],'#725249');
      work.box(f,[.079,.108,s*.305],[.303,.085,.046],'#805b48');
      work.box(f,[.079,.161,s*.305],[.307,.031,.077],'#a68e78');
      work.box(f,[0,.093,s*.375],[.047,.045,.046],'#60473d');
    }
  }
}
export function buildBuriedCity(root,phase) {
  const rnd=randomSequence(4798),work=masonry(root);desert(root,phase);
  const tower=station(root,work,rnd,phase);tracks(work,rnd);work.finish();
  const bulb=new T.Mesh(new T.SphereGeometry(.065,22,16),new T.MeshStandardMaterial({
    color:'#de6936',emissive:'#ff7033',emissiveIntensity:.15,roughness:.25,
  }));
  bulb.position.set(.57,3.97,.84);bulb.applyMatrix4(tower);root.add(bulb);
  const lamp=new T.PointLight('#ffa149',0,3);lamp.position.copy(bulb.position);lamp.position.z+=.11;root.add(lamp);
  const blowing=phase===1,samples=[],fog=[];
  for(let i=0;i<[510,1680,335,135][phase];i++){
    const x=-4.95+rnd()*8.9,z=-4.85+rnd()*9.5;
    samples.push([x,heightAt(x,z,phase)+.045+rnd()**2*(blowing?2.9:.62),z,1.20+rnd()*(blowing?3.1:.82),.06+rnd()*.27,-.15-rnd()*.50,.31+rnd()*(blowing?.73:.27),rnd(),.014+.043*rnd(),rnd()*TAU,rnd()]);
  }
  for(let i=0;i<(blowing?230:55);i++){
    const x=-4.8+rnd()*8.3,z=-4.8+rnd()*9.3;
    const billow=.6+.45*Math.sin(z*.82+x*.39);
    fog.push([x,heightAt(x,z,phase)+.16+rnd()*(blowing?2.3*billow:.25),z,1.50+rnd()*1.87,.1+rnd()*.27,-.28,.14+rnd()*.24,rnd(),(blowing?.9:.45)+rnd()*1.14,rnd()*TAU,rnd()]);
  }
  const grain=weatherBatch(root,{motion:'pollen',colors:[hues[phase][1],hues[phase][0]],opacity:.81,aspect:blowing?2.6:1.45},samples);
  const veil=weatherBatch(root,{motion:'mist',colors:[hues[phase][1],hues[phase][0]],opacity:blowing?.78:.33,aspect:2.3},fog);
  return {focus:[1.64,3.08,-.28],update(t,dt,cam,renderer){
    const h=renderer?.domElement?.height??720,compact=(renderer?.domElement?.clientWidth??1000)<760;
    grain(t,h,compact);veil(t,h,compact);
    const beat=t%5.1,flash=phase===3&&(beat<.38||(beat>.62&&beat<.96));
    bulb.material.emissiveIntensity=flash?6.8:.15;lamp.intensity=flash?6:0;
  }};
}
