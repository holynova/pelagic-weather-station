import * as T from 'three';
import { addSurface, color, randomSequence, sideProfiles, standard, strip, surface, vertex } from './earth-mesh.js';

const tau = Math.PI * 2;
const palettes = [
  ['#123c48', '#28aabe', '#bafbe7', '#d8ac73'],
  ['#3b214e', '#ac60b4', '#ffd9ca', '#f1a135'],
  ['#222e62', '#6462c9', '#9dfff0', '#84e3db'],
  ['#213444', '#42698b', '#c0d9f4', '#b8c4d4'],
];
function soilHeight(x, z) {
  const ridge = Math.exp(-((x+1.25)**2 / 8 + (z+.90)**2 / 5));
  return .09 + .95*ridge + .22*Math.sin(.84*x+.4)*Math.cos(z*.65)
    + .10*Math.sin(x*1.8-z*.71) + .048*Math.cos(z*3.4+x*1.2);
}

function mossFloor(root, mushrooms, light, rnd) {
  const earth = surface(), n=80, sides=[[],[],[],[]];
  const dark=color('#123634'), moss=color('#718449'), peat=color('#494442');
  for(let j=0;j<=n;j++){
    const z=10*j/n-5, row=[];
    for(let i=0;i<=n;i++){
      const x=10*i/n-5, y=soilHeight(x,z);
      const growth=.44+.23*Math.sin(x*1.73+.5*Math.sin(z*2.1))+.16*Math.cos(2.22*z-x)+.10*(rnd()-.5);
      const tint=dark.clone().lerp(moss,growth).lerp(peat, .16+.11*Math.sin(x*3.6+z*.73));
      let spill=0;
      for(const m of mushrooms) spill=Math.max(spill, .36*Math.exp(-((x-m.x)**2+(z-m.z)**2)/(.19+m.r*m.r*.86)));
      tint.lerp(light,spill*.38);
      row.push(vertex(earth,x,y,z,tint,.86+.26*rnd()));
      if(!j)sides[0].push([x,y,z]); if(i===n)sides[1].push([x,y,z]);
      if(j===n)sides[2].push([x,y,z]); if(!i)sides[3].push([x,y,z]);
    }
    if(j) strip(earth,row,row.map(k=>k-(n+1)));
  }
  addSurface(root,earth,standard());
  sideProfiles(root,[sides[0],sides[1],sides[2].reverse(),sides[3].reverse()],[
    [0,color('#222a32')],[.15,color('#36313e')],[.22,color('#4c474b')],[.25,color('#383239')],
    [.62,color('#49423e')],[.82,color('#343431')],[.94,color('#414b30')],[1,color('#647448')],
  ],.062);
}

function mushroomsOnFloor(phase,rnd){
  const plants=[];
  function plant(x,z,h,r){
    plants.push({x,z,h,r:r*(phase===3?.78:1),y:soilHeight(x,z),leanX:(rnd()-.5)*h*.24,leanZ:(rnd()-.5)*h*.18,
      turn:rnd()*tau, tilt:(rnd()-.5)*.52, stripe: rnd()});
  }
  // A high back canopy and two lower clearings leave the fruiting bodies visible in silhouette.
  for(const a of [[-1.55,-.95,3.37,1.44],[.25,-1.69,2.73,1.13],[-2.75,.44,1.97,.93],
    [2.15,-.19,2.10,1.10],[2.94,.83,1.46,.70],[.22,1.71,1.36,.75],[-1.44,2.34,.91,.53]])plant(...a);
  for(const [cx,cz] of [[2.85,-2.72],[-3.28,2.60],[2.43,2.61],[-.40,-3.35],[.32,3.30]]){
    for(let i=0;i<5;i++){
      const theta=tau*(i/5+rnd()*.08), d=.14+.78*rnd(), h=.22+.56*rnd();
      plant(cx+Math.cos(theta)*d,cz+Math.sin(theta)*d,h,h*(.33+.13*rnd()));
    }
  }
  return plants;
}

function fruitingBodies(root,plants,palette,phase,rnd){
  const stems=surface(),caps=surface(),lamellae=surface(),freckles=surface();
  const [shade,skin,lip,honey]=palette.map(color);
  const stemShadow=color('#526565'),stemLight=color('#cddfc9');
  const focus=plants[0];
  for(const m of plants){
    const big=m.h>1,n=big?96:40, rings=big?23:12;
    const bend=t=>[m.x+m.leanX*t*t+.045*m.h*Math.sin(t*Math.PI*1.3),
      m.y+t*m.h,m.z+m.leanZ*t*t];
    let prior;
    for(let j=0;j<=12;j++){
      const t=j/12,[x,y,z]=bend(t), row=[];
      for(let i=0;i<=40;i++){
        const a=tau*i/40,flute=.5+.5*Math.cos(11*a+.6*Math.sin(3*t)+m.turn);
        const w=m.r*(.070+.16*Math.exp(-14*t)+.065*Math.pow(t,4))*(.86+.16*flute);
        const c=stemShadow.clone().lerp(stemLight,.13+.38*t+.22*flute).lerp(skin,.13*t*t);
        row.push(vertex(stems,x+w*Math.cos(a),y,z+w*Math.sin(a),c));
      }
      if(prior)strip(stems,row,prior);
      prior=row;
    }
    const [cx,cy,cz]=bend(1);
    const high=[.43,.31,.46,.64][phase];
    const capPoint=(u,a,under=false)=>{
      const wobble=.044*Math.sin(5*a+m.turn)+.021*Math.cos(9*a-.6*m.turn)+.022*Math.sin(3*a);
      const rad=m.r*u*(1+wobble*u);
      const crown=under? -.03 + .18*(1-u) : high*Math.pow(Math.max(0,1-u*u),.83)+.065*Math.exp(-25*u*u);
      const brim=(.052*Math.sin(5*a+m.turn)+.031*Math.cos(3*a)+(phase===1?.11:0))*u*u*u;
      return [cx+rad*Math.cos(a),cy+m.r*(crown+brim+m.tilt*u*Math.cos(a)+.13*u*Math.sin(a+m.turn)),cz+rad*Math.sin(a)];
    };
    prior=null;
    for(let j=0;j<=rings;j++){
      const u=.0001+.9999*j/rings, row=[];
      for(let i=0;i<=n;i++){
        const a=tau*i/n, pleat=.5+.5*Math.cos(a*(big?42:19)+1.3*Math.sin(3*a+3*u)+m.turn);
        const middle=Math.sin(Math.PI*u);
        const c=shade.clone().lerp(skin,.37+.51*middle+.09*Math.sin(5*a+m.turn))
          .lerp(lip,.10*Math.pow(pleat,3)*u + .70*Math.pow(u,12));
        row.push(vertex(caps,...capPoint(u,a),c,.95+.055*pleat));
      }
      if(prior)strip(caps,prior,row);
      prior=row;
    }
    // A translucent-looking rolled rim connects the upper skin to the gills.
    let edge;
    for(let j=0;j<3;j++){
      const row=[];
      for(let i=0;i<=n;i++){
        const a=tau*i/n, top=capPoint(1,a), underside=capPoint(1,a,true);
        const b=j===1 ? .008*m.r : 0;
        row.push(vertex(caps,top[0]+b*Math.cos(a),T.MathUtils.lerp(top[1],underside[1],j/2),
          top[2]+b*Math.sin(a),j===1 ? lip : skin.clone().lerp(lip,.4)));
      }
      if(edge)strip(caps,edge,row);
      edge=row;
    }
    // Radial lamellae have a hanging keel and a shaded reverse side; shorter gills
    // alternate with full-length gills around the skirt.
    const blades=big?86:32;
    for(let i=0;i<blades;i++){
      const baseA=tau*i/blades;
      let previous;
      for(let j=0;j<=9;j++){
        const t=j/9, start=i%3===1?.38:.072, u=start+(1-start)*t;
        const a=baseA+.045*Math.sin(u*Math.PI+m.turn);
        const row=[];
        for (let h=0;h<3;h++){
          const p=capPoint(u,a+(h-1)*Math.PI/blades,true);
          if(h===1)p[1]-=m.r*(.028+.11*Math.sin(Math.PI*t));
          const c=h===1?lip:shade.clone().lerp(skin,h===0?.51:.28);
          row.push(vertex(lamellae,...p,c,.85+.15*t));
        }
        if(previous)strip(lamellae,row,previous);
        previous=row;
      }
    }
    // Small glowing flecks follow the actual cap slope and soften towards their edges.
    for(let i=0;i<(big?109:22);i++){
      const a=rnd()*tau,u=Math.sqrt(.012+.93*rnd()),v=.007+.014*rnd()**2;
      const p=capPoint(u,a);p[1]+=.009*m.r;
      const center=vertex(freckles,...p,i%5?lip:honey), ids=[];
      for(let j=0;j<6;j++){
        const b=j*tau/6;
        const pt=capPoint(Math.min(.998,u+v*Math.cos(b)),a+v/u*Math.sin(b));pt[1]+=.007*m.r;
        ids.push(vertex(freckles,...pt,skin.clone().lerp(lip,.57)));
      }
      for(let j=0;j<6;j++)freckles.indices.push(center,ids[(j+1)%6],ids[j]);
    }
  }
  addSurface(root,stems,standard({side:T.DoubleSide}));
  const capMat=standard({side:T.DoubleSide,roughness:.53,metalness:.07,emissive:shade,emissiveIntensity:.3});
  addSurface(root,caps,capMat);
  const gillMat=standard({side:T.DoubleSide,roughness:.76,emissive:skin,emissiveIntensity:.41});
  addSurface(root,lamellae,gillMat,false);
  addSurface(root,freckles,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),false);
  return {focus:[focus.x,focus.y+focus.h*.90,focus.z],gillMat};
}

function fernGarden(root,rnd){
  const leaves=surface(), soilLeaf=color('#315a41'),tip=color('#a7b96b');
  function triangle(a,b,c){leaves.indices.push(a,b,c);}
  for(let cluster=0;cluster<67;cluster++){
    const cx=(rnd()-.5)*9.25,cz=(rnd()-.5)*9.25,y=soilHeight(cx,cz);
    const scale= .31+.62*rnd();
    for(let frond=0;frond<7;frond++){
      const a=tau*(frond+rnd()*.8)/7,dx=Math.cos(a),dz=Math.sin(a),reach=scale*(.56+.5*rnd());
      const point=t=>[cx+dx*reach*t,y+scale*(.06+.83*Math.sin(t*1.72)-.42*t*t),cz+dz*reach*t];
      let last;
      for(let j=0;j<=10;j++){
        const t=j/10, [x,h,z]=point(t),w=.009*scale*(1.1-t);
        const tone=soilLeaf.clone().lerp(tip,.22+.45*t);
        const row=[vertex(leaves,x-dz*w,h,z+dx*w,tone),vertex(leaves,x+dz*w,h,z-dx*w,tone)];
        if(last)strip(leaves,row,last);last=row;
        if(j===0||j===10)continue;
        for(const sign of [-1,1]){
          const len=reach*.215*(.16+Math.sin(Math.PI*t)**.73);
          const fx=dx*.47-dz*sign,fz=dz*.47+dx*sign;
          const b=vertex(leaves,x,h,z,tone);
          const midX=x+fx*len*.49,midZ=z+fz*len*.49, midY=h+.048*scale;
          const l=vertex(leaves,midX-dx*len*.17,midY,midZ-dz*len*.17,tone);
          const r=vertex(leaves,midX+dx*len*.15,midY-.018*scale,midZ+dz*len*.15,soilLeaf);
          const keel=vertex(leaves,midX,midY+.019*scale,midZ,tone.clone().lerp(tip,.36));
          const end=vertex(leaves,x+fx*len,h+.038*scale,z+fz*len,tone);
          triangle(b,l,keel);triangle(b,keel,r);triangle(keel,l,end);triangle(keel,end,r);
        }
      }
    }
  }
  addSurface(root,leaves,standard({side:T.DoubleSide}),false);
}

function hyphae(root,plants,phase,tint,rnd){
  const path=surface();
  const width=phase===2?.024:.013;
  // Pair nearby stems with sinuous cords, then send hair-thin branches into the moss.
  function cord(ax,az,bx,bz,wide,seed,branch){
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)||1;
    let prev;
    const steps=Math.max(7,Math.ceil(len*17));
    for(let j=0;j<=steps;j++){
      const t=j/steps,wave=Math.sin(Math.PI*t)*(.12*Math.sin(7*t+seed)+.12*Math.sin(12*t));
      const x=ax+dx*t-dz/len*wave,z=az+dz*t+dx/len*wave;
      const y=soilHeight(x,z)+.019;
      const c=tint.clone().multiplyScalar(.49+.34*Math.sin(Math.PI*t));
      const row=[vertex(path,x-dz/len*wide,y,z+dx/len*wide,c),vertex(path,x+dz/len*wide,y,z-dx/len*wide,c)];
      if(prev)strip(path,row,prev);prev=row;
      if(branch&&j%13===8){
        const side=rnd()<.5?-1:1,dist=.24+.47*rnd();
        cord(x,z,x+dx/len*dist*.5-dz/len*side*dist,z+dz/len*dist*.5+dx/len*side*dist,wide*.44,rnd()*tau,false);
      }
    }
  }
  for(let i=0;i<plants.length;i++){
    const a=plants[i], neighbors=plants.filter(b=>b!==a).sort((b,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(a.x-c.x,a.z-c.z));
    for(const b of neighbors.slice(0,i<7?4:2))if(plants.indexOf(b)>i)cord(a.x,a.z,b.x,b.z,width,rnd()*tau,true);
  }
  const clock={value:0};
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.groveClock=clock;
    s.vertexShader='varying vec2 cordPosition;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncordPosition=position.xz;');
    s.fragmentShader='varying vec2 cordPosition; uniform float groveClock;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float pulse=pow(.5+.5*cos(length(cordPosition-vec2(-1.55,-.95))*3.7-groveClock*2.3),6.);
      diffuseColor.rgb *= ${phase===2?'0.57 + 3.5*pulse':'0.55 + 0.45*pulse'};`);
  };
  mat.customProgramCacheKey=()=>String(phase);
  addSurface(root,path,mat,false);return clock;
}

function spores(root,plants,phase,tint,rnd){
  const count=[370,1850,740,205][phase];
  const sites=[],args=[];
  for(let i=0;i<count;i++){
    const m=plants[Math.floor((rnd()**1.6)*plants.length)];
    const a=tau*rnd(),r=(.45+.46*rnd())*m.r;
    sites.push(m.x+m.leanX+Math.cos(a)*r,m.y+m.h-.085,m.z+m.leanZ+Math.sin(a)*r);
    args.push(rnd(),rnd(),rnd(),rnd());
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(sites,3));
  geo.setAttribute('seed',new T.Float32BufferAttribute(args,4));
  const uniforms={t:{value:0},scale:{value:36},tint:{value:tint}};
  const mat=new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`uniform float t,scale;attribute vec4 seed;varying float alpha;
      void main(){
        float u=fract(seed.x+t*(.064+.07*seed.z)),a=seed.y*6.28318;
        vec3 p=position;
        ${phase===1?'p.y-=u*(.6+1.62*seed.y); p.x+=.72*u*u;':phase===2?'p.y+=.16*sin(6.28*u+a)+u*(.44+.9*seed.z); a+=u*3.8;':'p.y+=u*(.32+1.03*seed.z);'}
        p.xz+=vec2(cos(a+3.3*u),sin(a+4.2*u))*(.08+.33*u);
        alpha=sin(3.14159*u)*(.6+.4*seed.w);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(scale*(.025+.041*seed.w),1.3,12.);
      }`,
    fragmentShader:`varying float alpha;uniform vec3 tint;void main(){
      float r=length(gl_PointCoord-.5)*2.;if(r>=1.)discard;
      gl_FragColor=vec4(mix(tint,vec3(1.),.62*exp(-r*r*10.)),alpha*exp(-r*r*3.8));
      #include <colorspace_fragment>
    }`});
  const points=new T.Points(geo,mat); points.frustumCulled=false;root.add(points);
  return uniforms;
}

export function buildGrove(root,phase){
  const palette=palettes[phase], rnd=randomSequence(60319);
  const plants=mushroomsOnFloor(phase,rnd),tint=color(palette[2]);
  mossFloor(root,plants,tint,rnd);
  const {focus,gillMat}=fruitingBodies(root,plants,palette,phase,rnd);
  // Let the two clearings catch light from the underside of their own caps.
  const lamps = [plants[0], plants[3]].map(m => {
    const lamp = new T.PointLight(palette[2], 4, 5.4);
    lamp.position.set(m.x + m.leanX, m.y + m.h * .82, m.z + m.leanZ);
    root.add(lamp);
    return lamp;
  });
  fernGarden(root,rnd);
  const clock=hyphae(root,plants,phase,tint,rnd),motes=spores(root,plants,phase,tint,rnd);
  return {focus,update(t,dt,cam,renderer){
    clock.value=t;
    motes.t.value=t;
    lamps.forEach((lamp, i) => {
      const pulse = .5 + .5 * Math.sin(t * 2.3 - i * 2.1);
      lamp.intensity = [5.6, 7.2, 4.3 + 6.2 * pulse, 2.7][phase];
    });
    if(renderer&&cam)motes.scale.value=renderer.domElement.height*cam.zoom/(cam.top-cam.bottom);
    gillMat.emissiveIntensity=(phase===2?.72:.35)+(.5+.5*Math.sin(t*(phase===2?2.3:.8)))*(phase===2?.67:.15);
  }};
}
