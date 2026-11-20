import * as T from 'three';
import { clamp, color, fb, noise, pebble, random, taper, terrain, triangles, v3 } from './alpine-land.js';
import { weatherBatch } from './weather-sprites.js';

const TAU = Math.PI * 2;
const skies = [
  { cloud: '#edc0ba', shade: '#666f92', cliff: '#665765', moss: '#789668', blade: '#d3df9a', flower: '#f4a4ac', water: '#a9e6db' },
  { cloud: '#e0f2f3', shade: '#6c98aa', cliff: '#535c6d', moss: '#539077', blade: '#ace8ab', flower: '#b5c9ed', water: '#82e6fc' },
  { cloud: '#ffbf84', shade: '#926d7d', cliff: '#855d53', moss: '#93915c', blade: '#e9d189', flower: '#f7c175', water: '#ffd580' },
  { cloud: '#6e82bd', shade: '#353c68', cliff: '#444661', moss: '#47796d', blade: '#87c6b7', flower: '#ada8f3', water: '#8edcfb' },
];

function cloudDeck(root, p, phase) {
  const bright = color(p.cloud), shadow = color(p.shade);
  const height = (x, z) => {
    const a = x * .8 + .8 * Math.sin(.74 * z);
    const b = z * .98 + .5 * Math.cos(.89 * x);
    const billow = Math.abs(Math.sin(a + 1.2 * fb(x, z)) * Math.cos(b));
    return -.77 + (.41 + (phase === 1 ? .24 : 0)) * Math.sqrt(billow) + .23 * fb(1.8*x, 1.8*z);
  };
  const tint = (x,y,z) => shadow.clone().lerp(bright, clamp(.37 + (y+.65)*.66 + .28*fb(x,z)));
  const deck = terrain(root, height, tint, shadow, 114);
  deck.castShadow = false;
  const rand = random(874);
  const sheets = Array.from({length: phase === 1 ? 195 : 110}, () => {
    const x = -4.96 + rand()*9.3, z = -4.85+9.4*rand();
    return [x,height(x,z)+.17,z,.6+rand()*.85,.05,.05,.06+.08*rand(),rand(),.7+rand()*.95,rand()*TAU,rand()];
  });
  return weatherBatch(root,{motion:'mist',colors:[p.cloud,'#fff6ee'],opacity:phase === 1 ? .78 : .43,aspect:1.9},sheets);
}

// The plateau, cliff lip, roots and stream all use the same eroded outline.
function islandPoint(isle, a, r) {
  const rim = 1 + .10*Math.sin(3*a+.62) + .045*Math.cos(7*a+isle.seed) + .022*Math.cos(13*a+.1);
  const x = isle.x + r*rim*isle.rx*Math.cos(a), z = isle.z + r*rim*isle.rz*Math.sin(a);
  const y = isle.y + .24*(1-r*r)*isle.rx/2 + .12*(fb(x*2.3,z*2.3)-.5);
  return v3(x,y,z);
}

function rockIsland(root,isle,p) {
  const body=triangles(), cover=triangles(), roots=triangles(), rnd=random(isle.seed);
  const moss=color(p.moss), blade=color(p.blade), cliff=color(p.cliff), band=color('#b3a38c');
  const topN=23, around=92, deep=33;
  let prev;
  for(let j=0;j<=topN;j++) {
    const r=j/topN, row=[];
    for(let i=0;i<=around;i++) {
      const a=i/around*TAU, pt=islandPoint(isle,a,r);
      const lichen=fb(pt.x*2.1,pt.z*2.1);
      const tint=moss.clone().lerp(blade,lichen*.43).multiplyScalar(.67+lichen*.53);
      row.push({pt,tint});
      if(j && i){
        cover.tri(prev[i-1].pt,row[i].pt,row[i-1].pt,prev[i-1].tint,tint,row[i-1].tint);
        if(j>1)cover.tri(prev[i-1].pt,prev[i].pt,row[i].pt,prev[i-1].tint,prev[i].tint,tint);
      }
    }
    prev=row;
  }
  cover.mesh(root);
  prev=null;
  for(let j=0;j<=deep;j++) {
    const u=j/deep, row=[];
    for(let i=0;i<=around;i++) {
      const a=i/around*TAU, rim=islandPoint(isle,a,1), flutes=Math.sin(a*11+1.1*Math.sin(3*a));
      const seam=u*32+.8*Math.sin(a*2)+.3*Math.cos(a*5);
      const shelf=.034*Math.cos(seam)*Math.sin(Math.PI*u);
      const width=(1-.97*u**1.38)*(1+shelf + .055*flutes*Math.sin(Math.PI*u*1.3));
      const depth=isle.depth*(.95+.08*Math.sin(4*a)*Math.sin(Math.PI*u));
      const pt=v3(isle.x+(rim.x-isle.x)*width+.17*u*u, rim.y-depth*u, isle.z+(rim.z-isle.z)*width-.16*u*u);
      const stratum=(.5+.5*Math.cos(seam))**9;
      const tint=cliff.clone().lerp(band,.28*stratum+.08*noise(i%around,j))
        .multiplyScalar((.80+.16*flutes+.20*(1-u))*(j===1? .69:1));
      row.push({pt,tint});
      if(i&&j) {
        body.tri(prev[i-1].pt,prev[i].pt,pt,prev[i-1].tint,prev[i].tint,tint);
        body.tri(prev[i-1].pt,pt,row[i-1].pt,prev[i-1].tint,tint,row[i-1].tint);
      }
    }
    prev=row;
  }
  body.mesh(root);
  for(let i=0;i<58*isle.rx/2;i++){
    const a=rnd()*TAU, start=islandPoint(isle,a,.97);
    const len=isle.depth*(.22+.49*rnd()), wave=rnd()*TAU, points=[];
    for(let j=0;j<8;j++){
      const t=j/7, outward=.12*Math.sin(Math.PI*t*.9)+.07*t;
      points.push(start.clone().add(v3(outward*Math.cos(a)+.055*Math.sin(t*7+wave)*t,-t*len,outward*Math.sin(a)+.055*Math.cos(t*6+wave)*t)));
    }
    taper(roots,points,points.map((_,j)=>isle.rx*(.008+.007*(1-j/7))*(1.02-j/7)),cliff.clone().lerp(moss,.44),rnd,5);
    for(let j=1;j<7;j+=2){
      const o=points[j], n=v3(Math.cos(a+j)*.08,-.05,Math.sin(a+j)*.08);
      roots.tri(o,o.clone().addScaledVector(n,.6).add(v3(.018,.007,-.013)),o.clone().add(n),moss,blade,moss);
    }
  }
  roots.mesh(root);
}

function windTree(root, base, scale, p, seed) {
  const rnd=random(seed), bark=triangles(), foliage=triangles();
  const wood=color('#695447'), shade=color(p.moss).multiplyScalar(.71), bloom=color(p.flower);
  function branch(start,direction,len,radius,order){
    const mid=start.clone().addScaledVector(direction,len*.49);
    const end=start.clone().addScaledVector(direction,len);
    end.x-=.14*len;end.y+=.09*len;
    mid.z+=(rnd()-.5)*len*.22;
    taper(bark,[start,mid,end],[radius,radius*.76,radius*.52],wood,rnd,order>2?5:8);
    if(order<4){
      const az=Math.atan2(direction.z,direction.x), turn=order===0?1.6:1.12;
      const children=order===0?5:3;
      for(let i=0;i<children;i++){
        const th=order===0?i*TAU/children+rnd()*.44:az+(i-1)*turn+(rnd()-.5)*.7;
        const growing=v3(Math.cos(th)*.89-.34,.15+.61*rnd(),Math.sin(th)*.89).normalize();
        branch(mid.clone().lerp(end,.25+i*.64/children),growing,len*(.55+.16*rnd()),radius*.51,order+1);
      }
    }else{
      const pink=rnd(), tint=shade.clone().lerp(bloom,.30+.64*pink);
      for(let i=0;i<26;i++){
        const th=rnd()*TAU,r=Math.sqrt(rnd())*.29*scale, rise=(1-r/(.3*scale))*.12*scale;
        const point=end.clone().add(v3(r*Math.cos(th),rise+(rnd()-.5)*.14*scale,.78*r*Math.sin(th)));
        const half=.032*scale*(.65+rnd()), length=.095*scale*(.7+rnd()*.7);
        const stem=point.clone().add(v3(Math.cos(th)*length,.035*scale,Math.sin(th)*length));
        const side=v3(-Math.sin(th)*half,0,Math.cos(th)*half);
        const vein=stem.clone().lerp(point,.43).add(v3(0,.012*scale,0));
        foliage.tri(point,vein.clone().add(side),stem,tint,tint.clone().multiplyScalar(1.1),tint);
        foliage.tri(point,stem,vein.clone().sub(side),tint,tint,tint.clone().multiplyScalar(.84));
      }
    }
  }
  branch(base,v3(-.20,.94,.11).normalize(),scale*.96,scale*.16,0);
  bark.mesh(root);foliage.mesh(root);
}

function meadow(root,isle,p){
  const batch=triangles(),rnd=random(isle.seed+24),green=color(p.moss), tip=color(p.blade), blossom=color(p.flower);
  const n=Math.round(170*isle.rx*isle.rz);
  for(let i=0;i<n;i++){
    const a=rnd()*TAU,r=Math.sqrt(rnd())*.97, pos=islandPoint(isle,a,r);
    const h=(.06+.12*rnd())*Math.min(1,isle.rx), hue=green.clone().lerp(tip,rnd()*.65);
    for(let j=0;j<5;j++){
      const th=a+j*2.4,wide=v3(-Math.sin(th)*.018,0,Math.cos(th)*.018);
      const knee=pos.clone().add(v3(h*.22*Math.cos(th),h*.63,h*.22*Math.sin(th)));
      const top=knee.clone().add(v3(h*.37*Math.cos(th),h*.37,h*.37*Math.sin(th)));
      batch.tri(pos,knee.clone().add(wide),top,hue,hue,tip);
      batch.tri(pos,top,knee.clone().sub(wide),hue,tip,hue);
    }
    if(i%7===0){
      const hub=pos.clone().add(v3(0,h*.92,0));
      for(let j=0;j<5;j++){
        const th=j*TAU/5,axis=v3(Math.cos(th),.3,Math.sin(th));
        batch.tri(hub,hub.clone().addScaledVector(axis,.044).add(v3(-axis.z*.014,0,axis.x*.014)),hub.clone().addScaledVector(axis,.064),blossom,blossom,tip);
      }
    }
  }
  batch.mesh(root);
}

function cascade(root,isle,phase,p,time) {
  const a=.85,rows=90,cols=18,positions=[],uv=[],index=[];
  const outlet=islandPoint(isle,a,1),dir=v3(Math.cos(a),0,Math.sin(a)),across=v3(-dir.z,0,dir.x);
  const fallHeight=outlet.y+.22, speed=[1.12,1.47,.83,.75][phase];
  for(let j=0;j<=rows;j++){
    const u=j/rows;
    let center,half;
    if(u<.34){
      const s=u/.34; center=islandPoint(isle,a+.25*Math.sin(Math.PI*s)*(1-s),.17+s*.83);
      half=(.07+.17*Math.sin(s*Math.PI*.73))*isle.rx*.49;center.y+=.035;
    }else{
      const f=(u-.34)/.66;
      center=outlet.clone().addScaledVector(dir,.28*(1-Math.exp(-8*f))+.20*f*f);
      center.y+=.032-f*f*fallHeight;
      half=(.22+.12*f*f)*isle.rx*.49;
    }
    for(let i=0;i<=cols;i++){
      const v=i/cols,pt=center.clone().addScaledVector(across,(v*2-1)*half);
      positions.push(pt.x,pt.y,pt.z);uv.push(v,u);
      if(j&&i){const k=j*(cols+1)+i;index.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    uniforms:{time,tone:{value:color(p.water)},speed:{value:speed}},
    vertexShader:`uniform float time,speed; varying vec2 coord; void main(){coord=uv;vec3 q=position;
      float fall=smoothstep(.34,.95,uv.y);q.x+=fall*.056*sin(13.*uv.y-time*speed+6.*uv.x);q.z+=.034*fall*sin(18.*uv.y-time*speed*1.3);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader:`uniform vec3 tone;uniform float time,speed;varying vec2 coord;
      void main(){float v=coord.x,u=coord.y,fall=smoothstep(.30,.70,u);
        float streak=.5+.5*sin(v*64.+.78*sin(21.*v+4.*u)+1.2*cos(15.*u-2.8*speed*time+15.*v));
        float fine=.5+.5*sin(v*178.-1.3*cos(u*22.-speed*time*2.1));
        float ripple=.5+.5*sin(u*158.-time*5.*speed+3.*sin(v*7.));
        float edge=smoothstep(0.,.08,v)*smoothstep(0.,.08,1.-v);
        float veil=1.-smoothstep(.82,1.,u+.036*(1.-streak));
        vec3 ink=mix(tone*.53,vec3(1.,.98,.86),clamp(.12+.53*streak*streak+.18*fine+.12*ripple,0.,1.));
        float alpha=edge*veil*(.79+.15*ripple-fall*(1.-streak)*.37);if(alpha<.012)discard;
        gl_FragColor=vec4(ink*1.14,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const sheet=new T.Mesh(geo,mat);sheet.renderOrder=4;root.add(sheet);
  const rnd=random(527);const droplets=Array.from({length:340},()=>{
    const z=rnd(), source=outlet.clone().addScaledVector(dir,.24+.24*z).addScaledVector(across,(rnd()-.5)*.47);
    source.y=outlet.y-z*z*fallHeight;
    return [source.x,source.y,source.z,dir.x*(.07+.37*z),-.22-rnd()*.44,dir.z*.20,.39+rnd()*.78,rnd(),.018+.044*rnd(),rnd()*TAU,rnd()];
  });
  const spray = weatherBatch(root,{motion:'spray',colors:[p.water,'#fff8e5'],opacity:.85},droplets);
  const vapor = Array.from({length: phase === 1 ? 130 : 70}, () => {
    const drift = rnd(), spread = .25 + .55 * drift;
    const source = outlet.clone().addScaledVector(dir, .46 + drift * .43)
      .addScaledVector(across, (rnd() - .5) * spread);
    return [source.x, -.17 + .50 * rnd(), source.z, .5 + .63*rnd(), .12 + .32*rnd(),
      .25 * (rnd() - .5), .20 + .21*rnd(), rnd(), .44 + .74*rnd(), rnd()*TAU, rnd()];
  });
  const mist = weatherBatch(root,{motion:'mist',colors:[p.water,p.cloud],opacity:.44,aspect:1.42},vapor);
  return (t,height,compact) => { spray(t,height,compact); mist(t,height,compact); };

}

// Two wandering lights cross the gap between the islands. Each tail samples
// the same curved path as its head, with a separate lifetime at each end.
function starFerries(root) {
  const lanes = [];
  const steps = 52;
  for (let lane = 0; lane < 2; lane++) {
    const positions = new Float32Array((steps + 1) * 3);
    const tints = new Float32Array(positions.length);
    const tint = color(lane ? '#ffe6ae' : '#b6eaff');
    for (let j = 0; j <= steps; j++) {
      tint.clone().multiplyScalar((1 - j / steps) ** 2.4).toArray(tints, j * 3);
    }
    const geo = new T.BufferGeometry();
    const path = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', path);
    geo.setAttribute('color', new T.BufferAttribute(tints, 3));
    const trail = new T.Line(geo, new T.LineBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    }));
    trail.frustumCulled = false;
    const head = new T.Mesh(new T.SphereGeometry(.042, 10, 8), new T.MeshBasicMaterial({
      color: tint, transparent: true, depthWrite: false,
    }));
    root.add(trail,head);
    lanes.push({ trail, head, path });
  }
  return (time) => {
    lanes.forEach(({ trail, head, path }, lane) => {
      const u = (time * (.105 + lane * .03) + .45 + lane * .53) % 1;
      for (let j = 0; j <= steps; j++) {
        const s = Math.max(0, u - j / steps * .14);
        const x = -4.36 + 8.62*s;
        const y = (lane ? 2.25 : 1.2) + 1.12*Math.sin(Math.PI*s) + .2*Math.sin(TAU*s+.4);
        const z = (lane ? -2.6 : 2.48) + 1.03*Math.sin(TAU*s-.8);
        path.setXYZ(j, x, y, z);
        if (j === 0) head.position.set(x, y, z);
      }
      path.needsUpdate = true;
      head.material.opacity = trail.material.opacity = Math.min(1, u*25, (1-u)*16);
    });
  };
}

export function buildIsles(root,phase) {
  const p=skies[phase],clock={value:0},movers=[cloudDeck(root,p,phase)];
  const locations=[
    {x:-.73,z:-.93,rx:2.39,rz:1.73,y:2.75,depth:2.4,seed:384},
    {x:2.64,z:.09,rx:.85,rz:.71,y:1.80,depth:1.18,seed:817},
    {x:-2.61,z:2.02,rx:.72,rz:.58,y:1.27,depth:.87,seed:132},
  ];
  const wander=[];
  locations.forEach((isle,i)=>{
    const body=new T.Group();root.add(body);wander.push(body);
    rockIsland(body,isle,p);meadow(body,isle,p);
    if(i===0) {
      windTree(body,islandPoint(isle,3.25,.47),1.18,p,2341);
      movers.push(cascade(body,isle,phase,p,clock));
    }else if(i===1)windTree(body,islandPoint(isle,2.3,.12),.48,p,8952);
  });
  const rnd=random(187);
  const debris=triangles(),stone=color(p.cliff);
  for(let i=0;i<19;i++){
    const a=rnd()*TAU,r=.49+rnd()*.65,center=locations[i%3],size=.02+.14*rnd()**2;
    pebble(debris,v3(center.x+Math.cos(a)*center.rx*r,center.y-center.depth*.64-rnd()*.35,center.z+Math.sin(a)*center.rz*r),size,.8*size,size*.85,stone,rnd);
  }
  debris.mesh(root);
  const dust=Array.from({length:phase===3?485:230},()=>{
    const x=-4.6+9.1*rnd(),z=-4.6+9.1*rnd(),y=.14+3.95*rnd();
    return [x,y,z,(phase===3?1.3:.42)*rnd(),.15+rnd()*.55,-.24,.08+rnd()*.12,rnd(),.018+rnd()*(phase===3?.068:.04),rnd()*TAU,rnd()];
  });
  movers.push(weatherBatch(root,{motion:'pollen',shape:phase===3?'frost':'pollen',colors:[p.water,phase===3?'#fbe9a7':p.flower],opacity:phase===3?.91:.57},dust));
  if (phase === 3) movers.push(starFerries(root));
  return {focus:[-.08,2.62,.03],update(t,dt,camera,renderer){
    clock.value=t;
    wander.forEach((body,i)=>{body.position.y=(i?.086:.042)*Math.sin(t*(.45+i*.08)+i*1.7);});
    const h=renderer?.domElement?.height??720,compact=(renderer?.domElement?.clientWidth??1000)<760;
    movers.forEach(move=>move(t,h,compact));
  }};
}
