import * as T from 'three';
import { clamp, color, fb, noise, pebble, random, taper, terrain, triangles, v3 } from './alpine-land.js';
import { weatherBatch } from './weather-sprites.js';

const TAU = Math.PI * 2;
const palettes = [
  ['#625c5a', '#c6b8a9', '#393f47', '#514b47'],
  ['#302d35', '#81736d', '#302d39', '#433538'],
  ['#303941', '#78858a', '#38454e', '#3c4045'],
  ['#55554c', '#a5977f', '#494a42', '#50443a'],
];

function canyon(z) {
  return -.22 + .28*z + .73*Math.sin(1.16*z) + .25*Math.sin(2.69*z+.3) + .16*Math.abs(Math.sin(4.2*z));
}
function slope(x,z) {
  const ridge = 1.02*Math.exp(-((x+1.15)**2/6.1 + (z+2.25)**2/2.9));
  const scar = x-canyon(z);
  return -.03 + ridge + .47*fb(x*.46+.5,z*.55) + .12*fb(x*3.1,z*2.8)
    + .15*Math.sin(.7*z-.6*x) - .16*Math.exp(-21*scar*scar);
}

function ashBed(root,phase) {
  const [dark,pale,basalt,earth] = palettes[phase].map(color);
  const moss = color('#697748');
  const surface = terrain(root,slope,(x,y,z,dx,dz)=>{
    const grit = fb(x*2.2,z*2.2);
    const streak = .5 + .5*Math.sin(z*25.6+x*11.4+6.7*fb(x*1.5,z*.9));
    let ash = clamp(.27+grit*.74-.35*Math.hypot(dx,dz)+.13*streak);
    ash *= .57+.43*clamp(Math.abs(x-canyon(z))*1.9);
    const tint = dark.clone().lerp(pale,ash).lerp(basalt,.17*(1-grit));
    if(phase===3) tint.lerp(moss,clamp(1-Math.hypot(x-1.65,(z-1.45)*.9)*.44)*(.38+.53*grit));
    return tint;
  },earth,124);
  surface.material.roughness = phase===2 ? .59 : .93;
  const rubble=triangles(), rng=random(9103);
  for(let i=0;i<310;i++) {
    const x=rng()*9.38-4.69,z=rng()*9.38-4.69;
    if(Math.abs(x-canyon(z))<.17) continue;
    const r=.035+.24*rng()**3;
    const c=basalt.clone().lerp(pale,.25*rng());
    pebble(rubble,v3(x,slope(x,z),z),r,r*(.35+.38*rng()),r*(.56+.59*rng()),c,rng);
  }
  rubble.mesh(root,{roughness:phase===2?.43:.87});
}

function fault(root,phase) {
  const seams=triangles(), banks=triangles(), rng=random(10451);
  const band = ['#322b29','#512121','#526b76','#3b3b36'][phase];
  const rim = color(band), inside = color(['#5e4440','#ff8530','#91abb5','#575348'][phase]);
  const core = color(['#7e624e','#ffe08a','#aec3cd','#61584c'][phase]);
  function trace(xAt,zStart,zEnd,halfWidth) {
    let prev;
    const n=Math.ceil((zEnd-zStart)*19);
    for(let i=0;i<=n;i++) {
      const u=i/n,z=zStart+(zEnd-zStart)*u,x=xAt(z), osc=.48+.49*noise(z*13+4,2);
      const w=halfWidth*(.1+.90*Math.sin(Math.PI*u)**.36)*osc*(phase===2?1.4:1);
      const row=[-1.6,-1,-.14,1,1.55].map(v=>{
        const px=x+v*w;
        return v3(px,slope(px,z)+.020+(Math.abs(v)>1?.022*osc:0),z);
      });
      if(prev) {
        for(let j=0;j<4;j++) {
          const batch=j===0||j===3?banks:seams;
          const c=batch===banks?rim:inside;
          const a=c.clone().multiplyScalar(.83+.14*rng()), b=batch===seams?core:c;
          batch.tri(prev[j],row[j],row[j+1],a,a,b);
          batch.tri(prev[j],row[j+1],prev[j+1],a,b,b);
        }
      }
      prev=row;
    }
  }
  trace(canyon,-4.92,4.91,.18);
  for(const [origin,end,amount] of [[-2.7,-.91,1.44],[-.41,.92,-1.2],[1.45,3.39,1.02]]) {
    const length=end-origin;
    trace(z=>canyon(origin)+(z-origin)*amount+.13*Math.sin((z-origin)*9),origin,end,.052*length);
  }
  banks.mesh(root);
  const seam=seams.mesh(root,{roughness:phase===2?.15:.68,metalness:phase===2?.25:0});
  if(phase===1){
    seam.material.emissive.set('#e75415');
    seam.material.emissiveIntensity=.95;
    const glow=new T.PointLight('#ff8138',5.3,4.8,2);
    glow.position.set(canyon(.4),slope(canyon(.4),.4)+.52,.4);
    root.add(glow);
    return t=>{const pulse=.5+.5*Math.sin(t*.92+.35*Math.cos(t*2));seam.material.emissiveIntensity=.68+.57*pulse;glow.intensity=3.7+2.8*pulse;};
  }
  return ()=>{};
}

// Longitudinal flutes, stripped faces, and a splintered cut share the same cross-sections.
function snag(batch, x, z, height, yaw, seed, phase) {
  const rng=random(seed);
  const base=v3(x,slope(x,z)-.05,z), spin=rng()*TAU, twist=rng()-.5;
  const bark=color(phase===2?'#373c40':'#403936'), silver=color('#a99d89'), heart=color('#9f7654');
  const at=t=>base.clone().add(v3(height*(.09*t+.035*Math.sin(t*6.2))*Math.cos(yaw),
    height*t,height*(.08*t*t+.026*Math.sin(t*4.4))*Math.sin(yaw)));
  const wide=height*.065, sides=38, rows=31, lastRing=[];
  let prev;
  for(let j=0;j<=rows;j++){
    const t=j/rows, center=at(t), ring=[];
    for(let k=0;k<sides;k++){
      const a=k*TAU/sides, angle=a+twist*t*.27;
      const flute=.90+.11*Math.cos(8*a+spin+t*1.54)+.058*Math.cos(14*a-t*2.1);
      const seam=clamp(Math.cos(6*a+1.2*Math.sin(t*5+spin))*.7+.27+.17*Math.sin(4*t+a));
      const radius=wide*(.21+.76*(1-t)**.65+.63*Math.exp(-t*11))*flute;
      const y=j===rows ? height*(.029+.036*(.5+.5*Math.cos(7*a+spin))**3) : 0;
      const pos=center.clone().add(v3(radius*Math.cos(angle),y,radius*Math.sin(angle)));
      const tint=bark.clone().lerp(silver,seam*(.08+.45*t+.14*Math.sin(spin+2*a)**2));
      tint.multiplyScalar((.65+.37*flute)*(.89+.21*noise(k*.75,t*19)));
      ring.push({pos,tint});
    }
    if(prev)for(let k=0;k<sides;k++){
      const l=(k+1)%sides,a=prev[k],b=prev[l],c=ring[k],d=ring[l];
      batch.tri(a.pos,c.pos,d.pos,a.tint,c.tint,d.tint);batch.tri(a.pos,d.pos,b.pos,a.tint,d.tint,b.tint);
    }
    prev=ring;
    if(j===rows)lastRing.push(...ring);
  }
  const cut=at(1); cut.y+=height*.017;
  for(let k=0;k<sides;k++){
    const a=lastRing[k].pos,b=lastRing[(k+1)%sides].pos;
    const inner=a.clone().lerp(cut,.24),next=b.clone().lerp(cut,.24);
    batch.tri(a,b,next,bark,bark,heart);batch.tri(a,next,inner,bark,heart,heart);
    batch.tri(inner,next,cut,heart,heart,silver);
  }
  function limb(start, heading, length, rise, radius, forks){
    const across=v3(Math.cos(heading),0,Math.sin(heading));
    const mid=start.clone().addScaledVector(across,length*.53);mid.y+=rise*.37;
    const end=mid.clone().addScaledVector(across,length*.40);end.y+=rise*.63;
    end.x+=.12*length*Math.sin(heading);end.z-=.12*length*Math.cos(heading);
    const tipRadius=radius*(forks?.24:.08);
    taper(batch,[start,mid,end],[radius,.57*radius,tipRadius],bark.clone().lerp(silver,.09+.25*rng()),rng,8);
    if(forks){
      const joint=mid.clone().lerp(end,.30);
      limb(joint,heading+.82+.35*rng(),length*.53,.68*rise,radius*.37,forks-1);
      limb(end,heading-.46-.60*rng(),length*.35,.54*rise,radius*.26,forks-1);
    }
  }
  const branches=height>2.3?8:4;
  for(let j=0;j<branches;j++){
    const t=.36+.51*j/branches+.026*rng();
    const len=height*(.12+.15*rng())*(1.3-.55*t);
    limb(at(t),yaw+j*2.4+(.4*rng()),len,len*(.53+.91*rng()),wide*(.49-.21*t),j%3===0?2:1);
  }
  for(let k=0;k<6;k++){
    const a=yaw+TAU*k/6+.36*rng(),reach=wide*(1.8+2.2*rng());
    const end=base.clone().add(v3(Math.cos(a)*reach,0,Math.sin(a)*reach));end.y=slope(end.x,end.z)+.018;
    const mid=at(.06).lerp(end,.52);mid.y=slope(mid.x,mid.z)+wide*.17;
    taper(batch,[at(.08),mid,end],[wide*.33,wide*.26,wide*.026],bark,rng,8);
  }
}

function burntStand(root,phase) {
  const wood=triangles();
  for(const [x,z,h,a,seed] of [
    [-1.55,-1.15,3.94,-.5,203],[1.1,-2.6,3.35,.8,907],[-2.8,.55,2.75,.43,123],
    [2.88,-1.55,2.18,1.3,843],[-3.28,-2.63,2.17,.8,625],[-.12,1.45,1.02,-.7,318],
    [-.4,-3.25,2.45,2.32,94],[3.13,.48,1.03,1.1,959],[-3.57,2.81,.83,1.4,490],
  ])snag(wood,x,z,h,a,seed,phase);
  const rng=random(8042), trunk=color('#463d38');
  const log=[[-2.7,2.83],[-1.8,2.61],[-.92,2.49],[-.12,2.57]].map(([x,z],k)=>v3(x,slope(x,z)+.18+.14*Math.sin(k),z));
  taper(wood,log,[.23,.208,.19,.145],trunk,rng,20,.28);
  const tip=log.at(-1), face=v3(1,.13,.11).normalize(),u=v3(0,0,1).cross(face).normalize(),v=face.clone().cross(u);
  for(let k=0;k<40;k++){
    const edge=(i,r)=>tip.clone().addScaledVector(face,.026).addScaledVector(u,r*Math.cos(TAU*i/40)).addScaledVector(v,r*Math.sin(TAU*i/40));
    let inner=0;
    for(const [outer,c] of [[.03,'#71533d'],[.039,'#443626'],[.073,'#986f4e'],[.084,'#614837'],[.118,'#9a7152'],[.143,'#463c37']]){
      const tint=color(c);
      wood.tri(edge(k,inner),edge(k,outer),edge(k+1,outer),tint);
      if(inner)wood.tri(edge(k,inner),edge(k+1,outer),edge(k+1,inner),tint);
      inner=outer;
    }
  }
  taper(wood,[log[1],log[1].clone().add(v3(-.14,.46,-.22)),log[1].clone().add(v3(-.24,.72,-.40))],[.09,.049,.021],trunk,rng,9);
  wood.mesh(root,{roughness:phase===2?.48:.94});
}

function fernPatch(root) {
  const leaves=triangles(), rng=random(4833);
  const spine=color('#8ba04d'), shade=color('#426738'), sun=color('#b5c66a');
  for(let i=0;i<42;i++){
    const a=rng()*TAU,d=Math.sqrt(rng()),x=1.72+1.83*d*Math.cos(a),z=1.73+1.11*d*Math.sin(a);
    const base=v3(x,slope(x,z)+.018,z);
    const scale=(.51+1.09*(1-d)+.44*rng());
    for(let f=0;f<7;f++){
      const angle=f*2.4+i+.45*rng(),along=v3(Math.cos(angle),0,Math.sin(angle)),across=v3(-along.z,0,along.x);
      const len=scale*(.42+.46*rng());
      const at=u=>base.clone().addScaledVector(along,len*u**1.51).add(v3(0,len*(1.60*u-1.12*u*u),0));
      const path=Array.from({length:9},(_,j)=>at(j/8));
      taper(leaves,path,path.map((_,j)=>.009*scale*(1-.10*j)),spine,rng,5);
      for(let j=1;j<=12;j++)for(const sg of [-1,1]){
        const t=.11+.84*j/13, joint=at(t),w=len*.22*Math.sin(Math.PI*t)**.68;
        const tip=joint.clone().addScaledVector(across,sg*w).addScaledVector(along,.46*w);tip.y+=w*(.18+.21*t);
        const mid=joint.clone().lerp(tip,.52);mid.y+=.14*w;
        const edge=mid.clone().addScaledVector(along,-w*.19),edge2=mid.clone().addScaledVector(along,.15*w);
        const green=shade.clone().lerp(sun,.17+.53*t+.22*rng());
        leaves.tri(joint,edge,mid,green,green,spine);leaves.tri(joint,mid,edge2,green,spine,green);
        leaves.tri(edge,tip,mid,green,sun,spine);leaves.tri(mid,tip,edge2,spine,sun,green);
      }
    }
    if(i%3===0){
      const path=[base],radii=[.022*scale];
      for(let j=0;j<=33;j++){
        const u=j/33,a=u*TAU*1.32,r=(1-u*.89)*.126*scale;
        path.push(base.clone().add(v3(.13*scale-r*Math.cos(a),.62*scale+r*Math.sin(a),.02*scale*Math.sin(a))));
        radii.push(.018*scale*(1-.49*u));
      }
      taper(leaves,path,radii,spine,rng,6);
    }
  }
  leaves.mesh(root,{roughness:.73});
}

function airborne(root,phase) {
  const rnd=random(8873),batches=[];
  function drops(n,options,sample) {
    batches.push(weatherBatch(root,options,Array.from({length:n},()=>{
      const x=9.75*(rnd()-.5),z=9.75*(rnd()-.5);return sample(x,z,slope(x,z));
    })));
  }
  const grain=(size)=>[rnd(),size,rnd()*TAU,rnd()];
  if(phase===0) {
    drops(1750,{motion:'snow',shape:'leaf',colors:['#777777','#d8d5c9'],opacity:.90},(x,z,y)=>
      [x,y+.07,z,-1.23-rnd(),2.6+rnd()*2.6,.26,.15+.15*rnd(),...grain(.025+.070*rnd())]);
    drops(140,{motion:'mist',colors:['#a69b92','#d2c9bf'],opacity:.27,aspect:2.1},(x,z,y)=>
      [x,y+.13+.35*rnd(),z,1.12,.09,.22,.08+rnd()*.12,...grain(.65+rnd()*.83)]);
  } else if(phase===1) {
    drops(680,{motion:'pollen',shape:'chaff',colors:['#f47635','#ffce79'],opacity:.93},(x,z)=>{
      x=canyon(z)+(rnd()-.5)*.45;
      return [x,slope(x,z)+.07,z,.12+.71*rnd(),.43+1.97*rnd(),-.25,.23+.42*rnd(),...grain(.025+.063*rnd())];
    });
    drops(135,{motion:'mist',colors:['#a67767','#9c9191'],opacity:.32,aspect:1.45},(x,z)=>{
      x=canyon(z);return [x,slope(x,z)+.15,z,.66,1.15,.12,.16,...grain(.48+rnd()*1.07)];
    });
  } else if(phase===2) {
    drops(2300,{motion:'rain',colors:['#a4bec9','#e1eff6'],opacity:.64},(x,z,y)=>
      [x,y+.02,z,-1.15,3.8+rnd()*1.1,.30,.70+rnd()*.32,...grain(.20+.19*rnd())]);
    drops(300,{motion:'ring',colors:['#88a3af','#d1e0e6'],opacity:.61},(x,z)=>{
      x=canyon(z)+(rnd()-.5)*.28;return [x,slope(x,z)+.054,z,0,0,0,.64+rnd()*.59,...grain(.065+.16*rnd())];
    });
  } else {
    drops(420,{motion:'pollen',colors:['#c4b27c','#ebdea9'],opacity:.73},(x,z,y)=>
      [x,y+.19+.41*rnd(),z,.93,.29,-.15,.11+.20*rnd(),...grain(.025+.042*rnd())]);
  }
  return (t,renderer)=>batches.forEach(update=>update(t,renderer?.domElement.height??720,(renderer?.domElement.clientWidth??1000)<760));
}

export function buildAshForest(root,phase) {
  ashBed(root,phase);
  const pulse=fault(root,phase);
  burntStand(root,phase);
  if(phase===3)fernPatch(root);
  const drift=airborne(root,phase);
  const focus=phase===3?[1.73,.65,1.65]:phase===1||phase===2?[canyon(.4),.40,.4]:[-1.55,2.43,-1.15];
  return {focus,update(t,dt,cam,renderer){pulse(t);drift(t,renderer);}};
}
