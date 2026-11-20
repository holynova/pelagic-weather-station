import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { randomSequence } from './earth-mesh.js';

const TAU = Math.PI * 2;
const state = [
  { hot: '#fff4ae', cool: '#ed8228', spark: '#ffe5aa', pitch: .71, roll: -.30, speed: .16, dust: 130 },
  { hot: '#d9ffff', cool: '#20a6bf', spark: '#8ff8fa', pitch: 1.11, roll: .39, speed: .47, dust: 260 },
  { hot: '#ffe3a1', cool: '#ce411c', spark: '#ff9964', pitch: .41, roll: -.74, speed: .065, dust: 170 },
  { hot: '#f2eeff', cool: '#7767c5', spark: '#d8caff', pitch: .17, roll: .18, speed: .095, dust: 145 },
];

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function lathe(parent, profile, surface, segments = 120) {
  return mesh(parent, new T.LatheGeometry(profile.map(([r,h]) => new T.Vector2(r,h)), segments), surface);
}

function torus(parent, radius, gauge, material, horizontal = false, segments = 144) {
  const ring = mesh(parent, new T.TorusGeometry(radius,gauge,8,segments),material);
  if (horizontal) ring.rotation.x = -Math.PI / 2;
  return ring;
}

function copies(parent, geometry, material, matrices) {
  const m = new T.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((item, i) => m.setMatrixAt(i,item));
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function stoneSurface() {
  const mat = new T.MeshStandardMaterial({ color:'#344851', roughness:.53, metalness:.18 });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 quarry;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nquarry=position;');
    shader.fragmentShader = 'varying vec3 quarry;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p=quarry;
      float stratum = dot(p,vec3(.82,4.6,.58)) + .31*sin(p.z*2.3 + .75*sin(p.x*1.7)) + .10*sin(6.*p.x+2.*p.z);
      float contour = abs(sin(stratum*2.35));
      float seam = 1.-smoothstep(.014,.043+fwidth(stratum),contour);
      float mineral = .5+.5*sin(14.*p.x+8.*p.z + 2.4*sin(6.*p.z+p.y*2.));
      diffuseColor.rgb *= .70 + .24*mineral + .18*cos(stratum*2.35);
      diffuseColor.rgb += vec3(.077,.087,.084)*seam*(.26+.74*mineral);
    `);
  };
  return mat;
}

function engravedFloor(root, stone, bronze, gold, enamel) {
  mesh(root, new RoundedBoxGeometry(10,.84,10,3,.075),stone,0,-.68);
  mesh(root, new RoundedBoxGeometry(9.98,.035,9.98,2,.015),bronze,0,-.82);
  const dais = group(root);
  lathe(dais, [[.001,-.265],[3.94,-.265],[3.94,-.18],[3.88,-.14],[3.74,-.14],[3.74,-.08],[3.67,-.045],[.001,-.045]],stone);
  for (const r of [3.68,3.44,3.39,2.97]) torus(dais,r,.014,gold,true).position.y = -.039;
  const poses = [], outer = [], stars = [], lines = [], pose = new T.Object3D(), rng = randomSequence(426);
  for (let i=0;i<180;i++) {
    const a=TAU*i/180, length=i%15===0?.28:i%5===0?.16:.072;
    pose.position.set(Math.sin(a)*(3.395+length*.5),-.035,Math.cos(a)*(3.395+length*.5));
    pose.rotation.set(0,a,0);
    pose.scale.set(i%15===0?.033:.016,.012,length);
    pose.updateMatrix();
    poses.push(pose.matrix.clone());
  }
  copies(root,new T.BoxGeometry(1,1,1),gold,poses);
  // Four independently drawn constellations in the corners of the stone chart.
  for (const xSign of [-1,1]) for (const zSign of [-1,1]) {
    let prev;
    for (let i=0;i<9;i++) {
      const x=(i%2===0?3.0+.17*i:3.4+.12*i)*xSign;
      const z=(3.9+.55*Math.sin(i*1.7+rng()))*zSign;
      pose.position.set(x,-.242,z);pose.rotation.set(0,0,0);pose.scale.setScalar(.025+rng()*.025);
      pose.updateMatrix();stars.push(pose.matrix.clone());
      if(prev) lines.push(...prev,x,-.25,z);
      prev=[x,-.25,z];
    }
    for(let i=0;i<2;i++){
      pose.position.set(xSign*(i?4.46:4.72),-.24,zSign*(i?4.72:4.46));
      pose.scale.set(i?.55:.028,.012,i?.028:.55);
      pose.updateMatrix();outer.push(pose.matrix.clone());
    }
  }
  copies(root,new T.BoxGeometry(1,1,1),bronze,outer);
  copies(root,new T.SphereGeometry(1,10,6),gold,stars);
  const strokes=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3));
  root.add(new T.LineSegments(strokes,new T.LineBasicMaterial({color:'#a59263'})));
  lathe(root,[[.001,-.044],[1.82,-.044],[1.82,.01],[1.71,.075],[1.62,.075],[1.62,.14],[1.48,.19],[.001,.19]],bronze);
  lathe(root,[[1.42,.18],[1.42,.25],[1.32,.31],[.91,.37],[.77,.49],[.67,.62],[.64,.77],[.001,.77]],enamel);
  for (const [r,y] of [[1.65,.10],[1.37,.27],[.74,.50],[.67,.68]]) torus(root,r,.028,gold,true).position.y=y;
}

// A turned, stepped brass section with a recessed enamel chapter and raised lips.
function chapter(parent, radius, width, thickness, palette, divisions) {
  const carrier=group(parent);
  const inner=radius-width, d=thickness*.5;
  const rim=lathe(carrier,[[inner,-d],[radius-.025,-d],[radius,-d+.019],[radius,d-.019],[radius-.025,d],[inner,d],[inner,-d]],palette.brass);
  rim.rotation.x=Math.PI/2;
  if(divisions){
    const scale=mesh(carrier,new T.RingGeometry(inner+.022,radius-.03,180),palette.face,0,0,d+.0015);
    const tickPos=[];
    const pose=new T.Object3D();
    for(let i=0;i<divisions;i++){
      const a=TAU*i/divisions;
      const len=width*(i%15===0?.76:i%5===0?.57:.3), r=radius-.036-len*.5;
      pose.rotation.set(0,0,a);pose.position.set(-r*Math.sin(a),r*Math.cos(a),scale.position.z+.003);
      pose.scale.set(i%5===0?.025:.013,len,.010);pose.updateMatrix();
      tickPos.push(pose.matrix.clone());
    }
    copies(carrier,new T.BoxGeometry(1,1,1),palette.gold,tickPos);
  }
  torus(carrier,inner+.015,.018,palette.gold).position.z=d;
  torus(carrier,radius-.018,.018,palette.gold).position.z=d;
  return carrier;
}

function gear(parent, radius, teeth, brass, face) {
  const g=group(parent);
  const edge=new T.Shape();
  for(let i=0;i<teeth*4;i++){
    const a=TAU*i/(teeth*4),r=radius*(i%4===1||i%4===2?1:.93);
    const x=r*Math.cos(a),y=r*Math.sin(a);
    if(i===0)edge.moveTo(x,y);else edge.lineTo(x,y);
  }
  edge.closePath();
  const bore=new T.Path();bore.absarc(0,0,radius*.68,0,TAU,true);edge.holes.push(bore);
  mesh(g,new T.ExtrudeGeometry(edge,{depth:.058,bevelEnabled:false,curveSegments:24}),brass);
  const hub=mesh(g,new T.CylinderGeometry(radius*.23,radius*.23,.15,32),face,0,0,.023);
  hub.rotation.x=Math.PI/2;
  const spokes=[];
  const pose=new T.Object3D();
  for(let j=0;j<6;j++){
    const a=j*TAU/6;pose.rotation.z=a;
    pose.position.set(-Math.sin(a)*radius*.46,Math.cos(a)*radius*.46,.030);
    pose.scale.set(radius*.09,radius*.55,.045);pose.updateMatrix();spokes.push(pose.matrix.clone());
  }
  copies(g,new T.BoxGeometry(1,1,1),brass,spokes);
  return g;
}

function starlight(core,phase,palette) {
  const clock = {value:0};
  const star=new T.ShaderMaterial({
    uniforms:{clock,hot:{value:new T.Color(palette.hot)},cool:{value:new T.Color(palette.cool)}},
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float clock;uniform vec3 hot,cool;varying vec3 v;
      void main(){
        vec3 p=normalize(v); float t=clock*.19;
        float a=sin(8.*p.y+3.*sin(p.x*5.-t)+2.*sin(9.*p.z+t));
        float b=sin(19.*p.x+4.*p.z+1.8*sin(14.*p.y+t));
        float currents=pow(max(0.,1.-abs(.7*a+.3*b)),5.);
        float grain=.5+.5*cos(37.*p.z+6.*sin(17.*p.x+14.*p.y));
        gl_FragColor=vec4(mix(cool,hot,.21+.22*grain+.56*currents)*1.5,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const body=mesh(core,new T.SphereGeometry(.61,80,56),star);
  body.castShadow=false;
  const flame = new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(palette.spark)},clock},
    transparent:true, blending:T.AdditiveBlending, depthWrite:false,
    vertexShader:`varying vec2 disk;void main(){disk=uv*2.-1.;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy;gl_Position=projectionMatrix*center;}`,
    fragmentShader:`
      uniform vec3 tint;uniform float clock;varying vec2 disk;
      void main(){float r=length(disk),a=atan(disk.y,disk.x);float rays=.5+.5*sin(11.*a+clock*.62+2.*sin(4.*a-clock*.25));
        float edge=exp(-9.*abs(r-.42));
        gl_FragColor=vec4(tint,clamp(edge*(.27+.4*rays)*(1.-smoothstep(.6,1.,r)),0.,.75));
        #include <colorspace_fragment>
      }`,
  });
  const halo=mesh(core,new T.PlaneGeometry(2.9,2.9),flame);
  halo.castShadow=halo.receiveShadow=false;halo.renderOrder=2;
  let occluder;
  if(phase===2){
    occluder=mesh(core,new T.SphereGeometry(.55,60,40),new T.MeshStandardMaterial({color:'#171424',roughness:.85,metalness:.07}));
    occluder.position.set(.52,.45,.52);
  }
  return time => {
    clock.value = time;
    if (occluder) {
      const drift = .19 * Math.sin(time * .16);
      occluder.position.set(.52 + drift, .45, .52 - drift);
    }
  };
}

function luminousDust(root, phase, palette) {
  const rng=randomSequence(809), geo=new T.BufferGeometry(), packed=[], seeds=[];
  for(let i=0;i<palette.dust;i++){
    const radius=phase===2?1.45+rng()*.8:2.5+rng()*1.1;
    const a=TAU*rng(), h=2.65+(rng()-.5)*(phase===1?1.05:.47);
    packed.push(radius*Math.cos(a),h,radius*Math.sin(a));
    seeds.push(rng(),rng());
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(packed,3));
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,2));
  // Include the vertical excursion swept out by the animated particles.
  geo.boundingBox = new T.Box3(new T.Vector3(-3.65,1.2,-3.65),new T.Vector3(3.65,4.15,3.65));
  geo.boundingSphere = geo.boundingBox.getBoundingSphere(new T.Sphere());
  const uniforms={t:{value:0},speed:{value:palette.speed},focal:{value:75},tint:{value:new T.Color(palette.spark)}};
  const mat=new T.ShaderMaterial({ uniforms, transparent:true,depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 seed;uniform float t,speed,focal;varying float glow;
      void main(){float a=atan(position.z,position.x)+t*speed*(.33+.24*seed.x);
        float r=length(position.xz),h=position.y+.38*sin(a*2.+seed.x);
        vec3 p=vec3(cos(a)*r,h+sin(a)*.43,sin(a)*r);
        glow=(.22+.78*pow(.5+.5*sin(t*(1.+seed.x)+seed.y*23.),2.))*(.5+.5*seed.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(focal*(.027+seed.x*.042),1.3,10.);}`,
    fragmentShader:`uniform vec3 tint;varying float glow;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float r=length(q);
      float ray=pow(max(0.,1.-min(q.x,q.y)*7.),3.)*(1.-smoothstep(.0,1.,max(q.x,q.y)));
      gl_FragColor=vec4(tint,glow*(.35*ray+.65*(1.-smoothstep(.04,.65,r))));
      #include <colorspace_fragment>
    }` });
  const dust=new T.Points(geo,mat);dust.frustumCulled=false;root.add(dust);
  return uniforms;
}

export function buildOrrery(root,phase) {
  const palette=state[phase], brass=new T.MeshStandardMaterial({color:'#b48b50',metalness:.57,roughness:.30});
  const gold=new T.MeshStandardMaterial({color:'#f2d38b',metalness:.49,roughness:.25});
  const face=new T.MeshStandardMaterial({color:'#174750',metalness:.37,roughness:.30,side:T.DoubleSide});
  const dark=new T.MeshStandardMaterial({color:'#594738',metalness:.48,roughness:.42});
  const parts={brass,gold,face};
  engravedFloor(root,stoneSurface(),dark,gold,face);
  const bearing=group(root,0,2.74,0), rear=group(bearing);
  rear.rotation.y=-.24;
  // A cast-bronze crescent cradles the globe, with a twin cheek on each pivot.
  for(const sign of [-1,1]){
    const rib=new T.CatmullRomCurve3([
      new T.Vector3(.11*sign,-2.02,0),new T.Vector3(1.13*sign,-1.96,0),
      new T.Vector3(2.19*sign,-1.32,0),new T.Vector3(2.62*sign,-.62,0),new T.Vector3(2.65*sign,0,0)]);
    mesh(rear,new T.TubeGeometry(rib,46,.105,12,false),brass);
    const axle=mesh(rear,new T.CylinderGeometry(.16,.16,.35,36),dark,sign*2.56,0,0);
    axle.rotation.z=Math.PI/2;
    mesh(rear,new T.SphereGeometry(.19,30,20),gold,sign*2.70,0,0);
  }
  const frame=chapter(rear,2.58,.21,.11,parts,180);
  const equatorial=chapter(rear,2.39,.19,.105,parts,120);
  const ecliptic=chapter(rear,2.04,.115,.068,parts,0);
  const gears=group(root,0,.33,1.26);
  gears.rotation.x=-.58;
  const wheel=gear(gears,.48,48,brass,dark), pinion=gear(gears,.24,24,gold,dark);
  pinion.position.x=.69;pinion.rotation.z=Math.PI/24;
  const core=group(root,0,2.76,0), updateStar=starlight(core,phase,palette);
  const sunLamp=new T.PointLight(palette.spark,6,6,2);
  core.add(sunLamp);
  const planets=[];
  for(const [r,size,col,tilt] of [[1.16,.135,'#56aaaa',.98],[1.62,.22,'#c48c6c',1.24],[2.10,.102,'#95adce',.83]]){
    const plane=group(core);
    plane.rotation.set(tilt,0,.23*planets.length);
    const wire=torus(plane,r,.012,brass,false,120);
    wire.castShadow=false;
    const arm=group(plane);
    const pivot=mesh(arm,new T.SphereGeometry(size,36,22),new T.MeshStandardMaterial({color:col,roughness:.39,metalness:.22}),r,0,0);
    if(planets.length===1){
      const rings=mesh(pivot,new T.RingGeometry(size*1.43,size*1.93,72),gold);
      rings.rotation.x=-.99;
      torus(rings,size*2.03,.006,gold);
    }
    planets.push(arm);
  }
  const dust=luminousDust(root,phase,palette);
  return {focus:[0,2.53,0],update(t,dt,cam,renderer){
    updateStar(t);
    dust.t.value=t;
    frame.rotation.x=.18+.08*Math.sin(.12*t);
    equatorial.rotation.set(palette.pitch+.11*Math.sin(t*.19),.2*Math.sin(t*.11),palette.roll);
    ecliptic.rotation.set(1.08+.22*Math.cos(t*.17),palette.speed*t+.45,phase===3?-.24:.65);
    planets.forEach((p,i)=>{
      const travel=t*palette.speed*(1.22-i*.24);
      // During the home sequence the planet hands gently converge on a
      // common index, then hold there until the cycle advances.
      p.rotation.z=phase===3
        ? .54+Math.exp(-t*.39)*(1.01+i*2.17)*Math.cos(t*.20)
        : 1.55+i*2.17+travel;
    });
    wheel.rotation.z=-t*palette.speed*.71;
    pinion.rotation.z=Math.PI/24+t*palette.speed*1.42;
    sunLamp.intensity=(phase===2?3.4:5.7)+.6*Math.sin(t*.8);
    if(cam&&renderer) dust.focal.value=renderer.domElement.height*cam.zoom/(cam.top-cam.bottom);
  }};
}
