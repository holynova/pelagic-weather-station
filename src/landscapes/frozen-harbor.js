import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomSequence, color, standard } from './earth-mesh.js';
import { weatherBatch } from './weather-sprites.js';

const tau = Math.PI * 2;
const V = (x, y, z) => new T.Vector3(x, y, z);
const tones = [
  ['#c3e4ed','#68a9b8','#184a5d','#edf4eb'],
  ['#eaf2f4','#8eafbf','#4f7686','#ffffff'],
  ['#b9deed','#4594a8','#163f51','#dce9e3'],
  ['#7697ad','#45748e','#122943','#adccdb'],
];
const lead = x => .37*Math.sin(.86*x+.2) + .18*x - .04;
const width = (x, phase) => [.52,.26,1.12,.63][phase] * (1+.22*Math.sin(1.4*x)+.09*Math.cos(3*x));

function clipCell(poly, nx, nz, limit) {
  const out = [];
  for (let i=0;i<poly.length;i++) {
    const a=poly[i], b=poly[(i+1)%poly.length];
    const da=a[0]*nx+a[1]*nz-limit, db=b[0]*nx+b[1]*nz-limit;
    if(da<=0) out.push(a);
    if ((da<0)!==(db<0)) {
      const t=da/(da-db);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
  }
  return out;
}

function triangleBatch() {
  const pos=[],colors=[];
  return {
    tri(a,b,c,ca,cb=ca,cc=ca) {
      for (const p of [a,b,c]) pos.push(...p);
      for (const tint of [ca,cb,cc]) colors.push(tint.r,tint.g,tint.b);
    },
    publish(parent,mat) {
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.computeVertexNormals();
      const m=new T.Mesh(geometry,mat);m.castShadow=true;m.receiveShadow=true;parent.add(m);
      return m;
    }
  };
}

function frozenShelf(root,phase,rng) {
  const ice=triangleBatch(),[cap,blue,,powder]=tones[phase].map(color);
  for (const side of [-1,1]) {
    const sites=[];
    for(let row=0;row<5;row++) for(let col=0;col<10;col++) {
      sites.push([-5+col+.12+.76*rng(),row+.13+.74*rng()]);
    }
    const surfacePoint=(x,u) => {
      const inner=lead(x)+side*width(x,phase);
      return [x,inner+(side*5-inner)*u/5];
    };
    for (const site of sites) {
      let region=[[-5,0],[5,0],[5,5],[-5,5]];
      for (const q of sites) {
        if(q===site)continue;
        const a=q[0]-site[0],b=q[1]-site[1];
        region=clipCell(region,a,b,(a*(q[0]+site[0])+b*(q[1]+site[1]))*.5);
      }
      if(region.length<3)continue;
      const warp=surfacePoint(...site), rise=rng()*.066, pinch=[.024,.015,.062,.034][phase];
      const bank=site[1]<1.1, ridge=bank?.08+.30*rng():.06*rng();
      const base=.04+rise+(phase===1?.13:0);
      const tint=cap.clone().lerp(powder,rng()*.65+(phase===1?.25:0));
      const sideTint=blue.clone().multiplyScalar(.75+.31*rng());
      const points=region.map(([px,pu])=>{
        const boundaryX=Math.abs(px)>4.999, boundaryU=pu>4.999;
        const x=boundaryX?px:px+(site[0]-px)*pinch;
        const u=boundaryU?pu:pu+(site[1]-pu)*pinch;
        const [wx,wz]=surfacePoint(x,u);
        const y=base+ridge*Math.max(0,1-pu/1.5)+.025*Math.sin(3*wx+wz);
        return [wx,y,wz];
      });
      const center=[warp[0],base+.07+ridge*.32,warp[1]];
      const hi=tint.clone().lerp(powder,.4);
      for(let i=0;i<points.length;i++) {
        const a=points[i],b=points[(i+1)%points.length];
        const lower=p=>[p[0],-.39,p[2]];
        const rim=p=>[p[0]+(center[0]-p[0])*.11,p[1]+.032,p[2]+(center[2]-p[2])*.11];
        const ar=rim(a),br=rim(b);
        // Cells on the negative bank are mirrored. Correct the winding on both exposed faces.
        const tri=(p,q,r,k,l=k,m=k)=>side<0?ice.tri(p,q,r,k,l,m):ice.tri(p,r,q,k,m,l);
        tri(center,ar,br,hi,tint,tint);
        tri(a,b,ar,sideTint,tint,hi);tri(ar,b,br,hi,tint,hi);
        tri(a,lower(a),lower(b),sideTint,blue,blue);
        tri(a,lower(b),b,sideTint,blue,sideTint);
      }
    }
  }
  const mat=standard({side:T.DoubleSide,roughness:.74});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 icePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nicePos=position;');
    s.fragmentShader='varying vec3 icePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=icePos.xz;
      float s=sin(3.7*p.y+2.8*p.x+.7*sin(2.1*p.y));
      float fluting=sin(11.*p.y+8.*p.x+1.5*s)*sin(17.*p.y+13.*p.x);
      diffuseColor.rgb*=.97+.04*s+.025*fluting;
      float vein=1.-smoothstep(.006,.04,abs(sin(1.5*p.x+2.6*p.y+.68*sin(2.3*p.x)+.15*sin(9.*p.y))));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.37,.43),.22*vein);`);
  };
  ice.publish(root,mat);
}

// Draw numerous small painted fittings in a single batch with their own normals.
function fittings(root) {
  const geos=[], white=color('#ffffff'), up=V(0,1,0);
  function put(g,tint,p,quat,scale) {
    const geo=g.index?g.toNonIndexed():g;
    if(g!==geo)g.dispose();
    geo.deleteAttribute('uv');
    if(!geo.getAttribute('normal'))geo.computeVertexNormals();
    geo.applyMatrix4(new T.Matrix4().compose(p,quat??new T.Quaternion(),scale??V(1,1,1)));
    const c=color(tint), n=geo.attributes.position.count, rgb=new Float32Array(n*3);
    for(let i=0;i<n;i++)c.toArray(rgb,i*3);
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));geos.push(geo);
  }
  function box(x,y,z,w,h,d,tint,tilt=0) {
    put(new T.BoxGeometry(w,h,d),tint,V(x,y,z),new T.Quaternion().setFromAxisAngle(V(0,0,1),tilt));
  }
  function tube(a,b,r,tint,rEnd=r,sides=10) {
    const d=b.clone().sub(a);
    put(new T.CylinderGeometry(rEnd,r,d.length(),sides),tint,a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(up,d.normalize()));
  }
  function finish(){
    const geom=mergeGeometries(geos,false);
    geos.forEach(g=>g.dispose());
    const m=new T.Mesh(geom,new T.MeshStandardMaterial({color:white,vertexColors:true,metalness:.12,roughness:.68}));
    m.castShadow=m.receiveShadow=true;root.add(m);
  }
  return {put,box,tube,finish};
}

const beam=t=> .87*(.22+.78*Math.sin(Math.PI*(.13+.87*t))**.67)*(1-t**8);
const along=t=>-2.32+4.88*t;
const sheer=t=>1.10+.30*t**3+.09*(1-t)**4;
function icebreaker(root,phase) {
  const ship=new T.Group();ship.position.set(-.22,0,.02);ship.rotation.set(.038,-.11,-.032);root.add(ship);
  const hull=triangleBatch(),gear=fittings(ship);
  const rowColors=['#24353a','#303c3b','#723b30','#af4c39','#a24732','#944530','#dbc9a4','#953f30'];
  const bands=[-.46,-.09,.10,.16,.47,.63,.70,.77];
  const hs=t=>sheer(t)-.77;
  const hullPoint=(t,band,side)=>{
    const frac=(bands[band]+.46)/1.23;
    return [along(t)+(.21*Math.cos(t*Math.PI))*(1-frac)**2,bands[band]+hs(t)*(.30+.7*frac),side*beam(t)*(.22+.78*Math.sin(Math.PI*.56*frac))];
  };
  function hullTint(t,band,side) {
    const strake=(.5+.5*Math.sin(91*t+.43*Math.sin(26*t+side)))**7;
    const wash=(band>2&&band<6)?.50*strake*(.4+.6*Math.sin(t*20)**2):.035*strake;
    return color(rowColors[band]).lerp(color('#643824'),wash);
  }
  for(const side of [-1,1]) for(let i=0;i<72;i++) {
    const t=i/72,u=(i+1)/72;
    for(let b=0;b<bands.length-1;b++) {
      const a=hullPoint(t,b,side),c=hullPoint(u,b,side),d=hullPoint(u,b+1,side),e=hullPoint(t,b+1,side);
      const ca=hullTint(t,b,side),cb=hullTint(u,b,side);
      hull.tri(a,c,d,ca,cb,cb);hull.tri(a,d,e,ca,cb,ca);
    }
    const a=hullPoint(t,7,side),b=hullPoint(u,7,side);
    hull.tri([along(t),sheer(t),0],a,b,color('#727c79'),color('#a9b5ad'),color('#9ca9a1'));
    hull.tri([along(t),sheer(t),0],b,[along(u),sheer(u),0],color('#727c79'));
  }
  for(let j=0;j<7;j++){
    const a=hullPoint(0,j,-1),b=hullPoint(0,j,1),c=hullPoint(0,j+1,1),d=hullPoint(0,j+1,-1);
    hull.tri(a,b,c,color(rowColors[j]));hull.tri(a,c,d,color(rowColors[j]));
  }
  hull.publish(ship,standard({side:T.DoubleSide,roughness:.70}));
  const roof=phase===1?'#fcfcf7':'#d3dddb', trim='#4b5b5a', enamel='#dfd6bc', glass=phase===3?'#567e82':'#263e46';
  // The bridge sits on the stern half, leaving a clear elevated fo'c'sle.
  gear.box(-.52,1.45,0,1.48,.69,1.02,enamel);
  gear.box(-.52,1.79,0,1.62,.08,1.19,trim);
  gear.box(-.36,2.00,0,1.06,.39,.94,enamel);
  gear.box(-.36,2.236,0,1.30,.09,1.12,roof);
  gear.box(-1.15,2.08,0,.40,.58,.40,'#954734',-.10);
  gear.box(-1.18,2.37,0,.43,.13,.43,'#393b38',-.10);
  gear.box(-1.18,2.442,0,.32,.018,.30,'#272e2d',-.10);
  for (const side of [-1,1]){
    for(let i=0;i<4;i++)gear.box(-.75+i*.25,2.042,side*.479,.184,.174,.026,glass);
    for(let i=0;i<3;i++) {
      const p=V(-.99+i*.44,1.51,side*.521);
      gear.tube(p,p.clone().add(V(0,0,side*.046)),.106,'#827454',.106,20);
      gear.tube(p.clone().add(V(0,0,side*.043)),p.clone().add(V(0,0,side*.059)),.076,glass,.076,20);
    }
    for(let i=0;i<12;i++) {
      const t=.045+i*.0805;
      const foot=V(along(t),sheer(t)+.02,side*beam(t)*.93);
      gear.tube(foot,foot.clone().add(V(0,.22,0)),.015,trim);
      if(i<11) {
        const end=V(along(t+.0805),sheer(t+.0805)+.02,side*beam(t+.0805)*.93);
        for (const h of [.096,.22]) gear.tube(foot.clone().add(V(0,h,0)),end.clone().add(V(0,h,0)),h>.2?.014:.009,h>.2?roof:trim);
      }
    }
    for(let i=0;i<7;i++){
      const t=.21+i*.088,x=along(t),z=side*(beam(t)*1.005+.018);
      const p=V(x,.76+hs(t)*.9,z);
      gear.tube(p,p.clone().add(V(0,0,side*.018)),.052,'#613e31',.052,14);
      gear.tube(p.clone().add(V(0,0,side*.017)),p.clone().add(V(0,0,side*.025)),.034,'#1c3238',.034,14);
    }
  }
  for(const x of [-.90,.18])for(let j=0;j<3;j++)gear.box(x,2.04,-.32+j*.32,.025,.17,.24,glass);
  const mast=V(.24,2.22,0),tip=V(.22,3.47,.025);
  gear.tube(mast,tip,.052,'#8f7959',.024);
  gear.tube(V(.22,3.11,-.45),V(.22,3.11,.45),.027,trim);
  gear.tube(V(-.94,2.28,-.44),tip,.011,'#534b41');
  gear.tube(V(1.55,1.39,.06),tip,.009,'#534b41');
  gear.tube(V(.23,2.61,-.26),V(.23,2.61,.26),.024,trim);
  for(let i=0;i<3;i++)gear.box(1.05+i*.27,sheer(.72)+.057,0,.25,.10,.59,roof);
  for(const z of [-.26,.26])gear.tube(V(-1.76,1.17,z),V(-1.76,1.38,z),.07,trim);
  gear.finish();
  return ship;
}

function quay(root) {
  const g=fittings(root), z=-3.75;
  for(const x of [-3.6,-2.1,-.6,.9]){
    for(const zz of [z-.3,z+.36]) {
      g.tube(V(x,-.4,zz),V(x,.61,zz),.10,'#544a3d',.086,12);
      g.tube(V(x,.53,zz),V(x,.65,zz),.092,'#dfebe8');
    }
  }
  for(let i=0;i<26;i++)g.box(-3.86+i*.19,.44+.017*Math.sin(i),z,.178,.11,.83,i%5?'#9a9b8b':'#b9c4bd');
  g.tube(V(-3.7,.56,z-.30),V(-3.65,1.75,z-.3),.056,'#625846',.038);
  g.tube(V(-3.65,1.63,z-.3),V(-3.15,1.59,z-.3),.03,'#584e41');
  g.finish();
}

function channel(root,phase,rng) {
  const tint=color(tones[phase][2]);
  const base=new T.Mesh(new T.BoxGeometry(9.997,1.02,9.997),new T.MeshStandardMaterial({
    color:tint,roughness:.63,metalness:.11,
  }));
  base.position.y=-.59;root.add(base);
  base.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 cutaway;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncutaway=position;');
    s.fragmentShader='varying vec3 cutaway;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float strata=cutaway.y+.014*sin(2.*cutaway.x+2.3*cutaway.z);
      float band=exp(-55.*abs(strata-.21))+.45*exp(-72.*abs(strata+.21));
      diffuseColor.rgb*=.75+.3*smoothstep(-.5,.51,strata);
      diffuseColor.rgb+=band*vec3(.028,.046,.047);`);
  };
  const time={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{time,tint:{value:tint},polar:{value:phase===3?1:0}},
    vertexShader:`varying vec2 water;void main(){water=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 water;uniform float time,polar;uniform vec3 tint;
      void main(){vec2 p=water;float w=sin(6.*p.x+.8*p.y+time*.46+.8*sin(p.y*2.8+time*.28));
        float fine=sin(26.*p.y+2.*p.x+.72*w-time*.8);
        float ridge=pow(.5+.5*fine,11.)*(.5+.5*w);
        vec3 c=tint*.83+vec3(.030,.057,.068)*ridge;
        float glimmer=.5+.5*cos(.89*p.x+1.8*sin(1.2*p.y)+time*.22);
        c+=polar*vec3(.015,.16,.11)*pow(glimmer,4.)*(.12+.88*ridge);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water=new T.Mesh(new T.PlaneGeometry(9.998,9.998),mat);
  water.rotation.x=-Math.PI/2;water.position.y=-.068;root.add(water);
  const chips=new T.Group();root.add(chips);
  const plates=triangleBatch();
  const count=phase===2?117:48;
  for(let i=0;i<count;i++) {
    const x=(rng()-.5)*9.8,z=lead(x)+(rng()-.5)*1.94*width(x,phase);
    if(Math.abs(x+.2)<2.2 && Math.abs(z)<.81)continue;
    const a=rng()*tau,rx=.045+.19*rng(),rz=.035+.095*rng(),c=color(tones[phase][0]).multiplyScalar(.78+.25*rng());
    const n=4+Math.floor(rng()*3), corners=[];
    for(let j=0;j<n;j++) {
      const spin=a+tau*j/n,r=.7+.30*rng();
      corners.push([x+r*rx*Math.cos(spin),-.027+.012*rng(),z+r*rz*Math.sin(spin)]);
    }
    for(let j=0;j<n;j++)plates.tri([x,-.006,z],corners[(j+1)%n],corners[j],c);
  }
  plates.publish(chips,standard({roughness:.5}));
  return t=>{time.value=t; chips.position.x=.017*Math.sin(.27*t);chips.position.y=.008*Math.sin(.6*t);};
}

function aurora(root) {
  const geo=new T.PlaneGeometry(1,1,132,8);
  const time={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{time},side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true,
    vertexShader:`uniform float time;varying vec2 ribbon;void main(){ribbon=uv;
      float x=uv.x*9.4-4.7;float wave=sin(1.1*x+.20*time+.6*sin(x*.6));
      float z=-3.6+.65*wave+.31*sin(2.7*x-.23*time);
      float low=2.22+.38*sin(.91*x+.12*time)+.20*wave;
      float h=1.01+.80*(.5+.5*sin(.97*x+.16*time));
      vec3 p=vec3(x,low+h*uv.y,z+.3*uv.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float time;varying vec2 ribbon;void main(){float x=ribbon.x,y=ribbon.y;
      float edge=smoothstep(0.,.14,x)*smoothstep(0.,.14,1.-x);
      float rays=.5+.5*sin(324.*x+4.*sin(x*34.+time*.37)+time*.55);
      float fold=.6+.4*cos(31.*x+time*.30+1.3*sin(7.*x));
      float shape=smoothstep(0.,.085,y)*exp(-3.6*y)*smoothstep(0.,.21,1.-y);
      vec3 c=mix(vec3(.03,.94,.51),vec3(.36,.26,.80),smoothstep(.13,.82,y));
      gl_FragColor=vec4(c,edge*shape*fold*(.35+.60*rays));
      #include <colorspace_fragment>
    }`,
  });
  const m=new T.Mesh(geo,mat);m.frustumCulled=false;root.add(m);
  return t=>{time.value=t;};
}

export function buildFrozenHarbor(root,phase) {
  const rng=randomSequence(3219), wind=phase===1, updateWater=channel(root,phase,rng);
  frozenShelf(root,phase,randomSequence(6209));
  const vessel=icebreaker(root,phase);
  quay(root);
  const polar=phase===3?aurora(root):null;
  const snow=Array.from({length:[485,2950,235,135][phase]},()=>{
    const h=1.4+2.4*rng();
    return [(rng()-.5)*11.0,-.08+.40*rng(),(rng()-.5)*10.6,wind?-2.8-rng()*2.5:-.5-rng()*.62,h,.17+.52*rng(),
      (wind?.26:.10)+.12*rng(),rng(),.022+(wind?.083:.060)*rng(),rng()*tau,rng()];
  });
  const blow=weatherBatch(root,{motion:'snow',colors:[tones[phase][3],'#c7e9f3'],aspect:wind?1.65:1,opacity:wind?.91:.78},snow);
  const scud=Array.from({length:wind?200:54},()=>[
    (rng()-.5)*9.65,.19+rng()*(wind?1.37:.44),(rng()-.5)*9.55,1.35+rng()*1.4,0,.15,
    .14+rng()*.17,rng(),.72+rng()*1.38,rng()*tau,rng(),
  ]);
  const spindrift=weatherBatch(root,{motion:'mist',colors:[tones[phase][0],'#f2f8ff'],aspect:2.2,opacity:wind?.61:.19},scud);
  return {
    focus:[-.42,1.74,.10],
    update(t,dt,cam,renderer) {
      updateWater(t);
      if(polar)polar(t);
      if(phase===2)vessel.rotation.z=-.032+.011*Math.sin(t*.64);
      const h=renderer?.domElement?.height??720,compact=(renderer?.domElement?.clientWidth??1000)<760;
      blow(t,h,compact);spindrift(t,h,compact);
    }
  };
}
