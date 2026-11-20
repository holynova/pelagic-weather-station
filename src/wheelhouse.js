import * as T from 'three';
import {box,part,strut,line,steel,paintedTexture,randomStream,consolidate,turnedCylinder} from './shipyard.js';

const ivory=steel('#ded4b0',.47,.22), bronze=steel('#a0824c',.31,.68), iron=steel('#273939',.41,.53), rubber=steel('#242e2e',.78,.04);
const amber=new T.MeshStandardMaterial({color:'#ffdb95',emissive:'#ff9838',emissiveIntensity:2});
const glass=new T.MeshPhysicalMaterial({color:'#a1bab0',roughness:.12,metalness:.13,clearcoat:1,transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide});
const deckLight=new T.MeshStandardMaterial({color:'#ffe2b2',emissive:'#ffad53',emissiveIntensity:1.25});
const lensGlow=paintedTexture(128,128,(c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);g.addColorStop(0,'#fff1c7');g.addColorStop(.10,'#ffdb80d9');g.addColorStop(.34,'#ffa94350');g.addColorStop(1,'#ff8d1300');c.fillStyle=g;c.fillRect(0,0,w,w)});
export function halo(parent,xyz,size,color='#ffd593'){
  const m=new T.Sprite(new T.SpriteMaterial({map:lensGlow,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));m.position.set(...xyz);m.scale.set(size,size,1);parent.add(m);return m;
}
function ovalLamp(p){
 const point=new T.PointLight('#ffad56',.48,1.63,1.8);point.position.set(.27,1.48,.18);p.add(point);
 const bulb=part(p,new T.SphereGeometry(.023,28,18),amber,[.19,1.501,.40]);bulb.scale.y=.67;
 halo(p,[.19,1.501,.40],.12);
}
function cylinder(p,xyz,r,h,m,n=24){return part(p,turnedCylinder(r,r,h,n===6?6:2*n),m,xyz)}
function ellipse(p,xyz,scale,m){const a=part(p,new T.SphereGeometry(1,34,22),m,xyz);a.scale.set(...scale);return a}
function ring(p,xyz,r,t,m){return part(p,new T.TorusGeometry(r,t,18,58),m,xyz)}
function plate(text,sub,color='#254641'){
  const tex=paintedTexture(768,186,(c,w,h)=>{c.fillStyle=color;c.fillRect(0,0,w,h);c.strokeStyle='#baa779';c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);c.textAlign='center';c.fillStyle='#f1dbaf';c.font='bold 80px "PingFang SC",sans-serif';c.fillText(text,w/2,96);c.font='26px monospace';c.fillText(sub,w/2,146);for(const x of [18,w-18])for(const y of [17,h-17]){c.fillStyle='#d5bb7f';c.beginPath();c.arc(x,y,4,0,7);c.fill()}});
  return new T.MeshStandardMaterial({map:tex,roughness:.46,metalness:.28});
}
function enamel(){
 const map=paintedTexture(768,384,(c,w,h)=>{const r=randomStream(342);const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#ede2c5');bg.addColorStop(.75,'#d5ccae');bg.addColorStop(1,'#919c87');c.fillStyle=bg;c.fillRect(0,0,w,h);
 for(let i=0;i<6000;i++){c.fillStyle=i%2?'#62594024':'#fff8d51b';c.fillRect(r()*w,r()*h,r()*4+.5,r()*3+.3)}
 for(let i=0;i<90;i++){const x=r()*w,y=r()*h;const L=4+r()*45;const g=c.createLinearGradient(0,y,0,y+L);g.addColorStop(0,'#955b365a');g.addColorStop(1,'#b4a18000');c.fillStyle=g;c.fillRect(x,y,1+r()*3,L)}
 });return new T.MeshStandardMaterial({map,roughness:.52,metalness:.17,bumpMap:map,bumpScale:.003})
}
export function wheelhouse(boat){
 const p=new T.Group();boat.add(p);const paint=enamel(), timber=steel('#714b33',.74,.03);
 box(p,[.54,.87,0],[1.52,.68,1.18],paint,.048);
 box(p,[.54,.59,0],[1.58,.12,1.23],steel('#38605c'),.026);
 box(p,[.52,1.18,0],[1.62,.083,1.27],ivory,.032);
 // The bridge has an actual interior. Window frames and panes surround the console.
 box(p,[.52,1.229,0],[1.48,.04,1.12],timber,.01);
 box(p,[1.04,1.31,0],[.34,.18,1.03],iron,.031);
 const instrument=new T.MeshStandardMaterial({color:'#6fceae',emissive:'#24926b',emissiveIntensity:.55});
 for(let i=0;i<3;i++){const x=1.014,z=(i-1)*.28;const b=box(p,[x,1.418,z],[.13,.11,.20],rubber,.012);b.rotation.z=-.21;box(p,[x-.07,1.43,z],[.014,.069,.154],instrument,.003)}
 const wheel=ring(p,[.84,1.40,.16],.095,.014,timber);wheel.rotation.y=Math.PI/2;
 for(let i=0;i<6;i++){const a=i*Math.PI/3;strut(p,[.84,1.40,.16],[.84,1.4+.112*Math.sin(a),.16+.112*Math.cos(a)],.007,bronze)}
 box(p,[.44,1.38,.12],[.21,.07,.24],rubber,.025);
 box(p,[.34,1.49,.12],[.044,.21,.24],rubber,.019);cylinder(p,[.44,1.31,.12],.041,.15,iron);
 // Chart table and a warm chart lamp behind the starboard windows.
 const chart=paintedTexture(256,192,(c,w,h)=>{c.fillStyle='#c4c7a8';c.fillRect(0,0,w,h);c.strokeStyle='#688e8c';c.lineWidth=3;for(let i=0;i<8;i++){c.beginPath();for(let x=0;x<w;x+=5){const y=30+12*Math.sin(x*.04)+x*.29+i*9;if(!x)c.moveTo(x,y);else c.lineTo(x,y)}c.stroke()}});
 box(p,[.32,1.344,.438],[.47,.035,.23],timber,.007);
 const map=part(p,new T.PlaneGeometry(.37,.18),new T.MeshStandardMaterial({map:chart}),[.32,1.365,.438]);map.rotation.x=-Math.PI/2;
 strut(p,[.11,1.36,.40],[.11,1.51,.40],.010,bronze);strut(p,[.11,1.51,.40],[.19,1.54,.40],.009,bronze);
 part(p,new T.ConeGeometry(.043,.046,36),bronze,[.19,1.53,.40]);
 ovalLamp(p);
 const sideX=[-.22,.14,.54,.93,1.305];
 for(const s of [-1,1]){
   for(const x of sideX)strut(p,[x,1.19,s*.58],[x+.018,1.68,s*.638],.024,ivory);
   for(const y of [1.22,1.65])box(p,[.55,y,s*(y>1.5?.637:.59)],[1.60,.041,.045],iron,.008);
   for(let i=1;i<sideX.length;i++){
     const x=(sideX[i]+sideX[i-1])*.5;
     const pane=box(p,[x,1.444,s*.612],[sideX[i]-sideX[i-1]-.039,.39,.009],glass);
     pane.rotation.x=s*.11;
   }
   // Side door, latch, hinges, and round brass portholes.
   box(p,[-.003,.902,s*.6],[.34,.50,.033],iron,.015);
   box(p,[-.003,.902,s*.621],[.296,.455,.016],paint,.013);
   box(p,[.10,.89,s*.65],[.077,.019,.023],bronze,.006);
   for(const y of [.75,1.07])box(p,[-.136,y,s*.643],[.043,.04,.025],bronze,.006);
   for(const x of [.53,.95]){
     const r=ring(p,[x,.92,s*.616],.09,.022,bronze);r.rotation.y=s<0?Math.PI:0;
     const port=cylinder(p,[x,.92,s*.615],.076,.025,steel('#24444a',.12,.55));port.rotation.x=Math.PI/2;
   }
   const plaque=part(p,new T.PlaneGeometry(.52,.125),plate('归 潮 号','GUI CHAO   /   071'),[.72,1.078,s*.613]);if(s<0)plaque.rotation.y=Math.PI;
 }
 for(const side of [-1,1]){
   const f=side===1?1.322:-.25;
   for(const z of [-.58,-.2,.2,.58])strut(p,[f,1.22,z],[f+side*.073,1.68,z*1.08],.022,ivory);
   for(const z of [-.397,0,.397]){
     const pane=box(p,[f+side*.036,1.445,z],[.009,.41,.35],glass);pane.rotation.z=-side*.15;
     if(side===1){strut(p,[1.416,1.61,z+.10],[1.376,1.39,z-.064],.008,rubber);strut(p,[1.374,1.39,z-.12],[1.39,1.46,z+.07],.009,rubber)}
   }
 }
 const roofTexture=paintedTexture(768,512,(c,w,h)=>{const rng=randomStream(233);c.fillStyle='#a34e37';c.fillRect(0,0,w,h);for(let i=0;i<12500;i++){c.fillStyle=i%2?'#e7c6a42f':'#382e2929';c.fillRect(rng()*w,rng()*h,rng()*4+.5,rng()*2+.5)}for(let i=0;i<6;i++){c.fillStyle='#542e2468';c.fillRect(i*w/5,0,2,h)}});
 const roofing=new T.MeshStandardMaterial({map:roofTexture,bumpMap:roofTexture,bumpScale:.004,metalness:.37,roughness:.39});
 box(p,[.55,1.692,0],[1.78,.071,1.48],ivory,.031);box(p,[.55,1.744,0],[1.80,.065,1.49],roofing,.027);
 // Stowed liferaft in straps, roof vent, radar head, VHF whip, work lights.
 const raft=cylinder(p,[.16,1.925,-.12],.126,.54,ivory);raft.rotation.z=Math.PI/2;
 for(const x of [-.094,.027,.265,.419]){const band=ring(p,[x,1.925,-.12],.124,.013,x===.027||x===.265?iron:ivory);band.rotation.y=Math.PI/2}
 for(const x of [.027,.265])box(p,[x,1.798,-.12],[.078,.053,.29],iron,.009);
 box(p,[.69,1.816,.12],[.34,.060,.33],iron,.018);
 for(let i=0;i<8;i++)box(p,[.561+i*.036,1.849,.12],[.021,.018,.27],ivory,.003);
 cylinder(p,[.90,1.913,-.29],.059,.29,ivory);
 const radar=new T.Group();radar.position.set(.90,2.07,-.29);p.add(radar);
 box(radar,[0,0,0],[.56,.066,.072],ivory,.021);
 strut(p,[.99,1.81,-.58],[1.06,2.89,-.58],.011,iron);
 for(const s of [-1,1]){
   box(p,[1.04,1.797,s*.68],[.19,.09,.10],iron,.013);
   const nav=new T.MeshStandardMaterial({color:s<0?'#5ab982':'#e14029',emissive:s<0?'#27ae59':'#f53318',emissiveIntensity:1.4});
   ellipse(p,[1.07,1.827,s*.704],[.067,.046,.042],nav);
   const housing=box(p,[-.28,1.647,s*.55],[.13,.10,.13],iron,.012);
   box(p,[housing.position.x-.069,1.649,s*.55],[.01,.07,.095],deckLight);
   halo(p,[-.37,1.65,s*.56],.32);
 }
 const exhaust=cylinder(p,[.02,1.991,-.47],.081,.43,iron);
 const lip=ring(p,[exhaust.position.x,2.216,-.47],.087,.012,bronze);lip.rotation.x=-Math.PI/2;
 cylinder(p,[.02,2.213,-.47],.075,.012,rubber);
 for(const y of [1.851,2.06]){const strap=ring(p,[.02,y,-.47],.082,.007,bronze);strap.rotation.x=Math.PI/2}
 consolidate(p);
 return radar;
}

export function deckGear(boat){
 const p=new T.Group();boat.add(p);
 const twine=steel('#837451',.89,.01),net=steel('#465a4d',.84,.03), buoyOrange=steel('#da6934',.53,.04);
 // A hung trawl net is woven along two intersecting diagonals over a slack catenary.
 function knot(u,v){return [-1.86+.99*u,.97-.35*v-.10*Math.sin(Math.PI*u),-.72-.085*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)]}
 for(const direction of [-1,1])for(let start=-10;start<=20;start++){
   const a=start/14;const coords=[];for(let i=0;i<=20;i++){const v=i/20,u=a+direction*v*.34;if(u>=0&&u<=1)coords.push(knot(u,v))}
   if(coords.length>=2)line(p,coords,.0045,net,coords.length);
 }
 for(let i=0;i<11;i++){const [x,y,z]=knot(i/10,0);const f=ellipse(p,[x,y+.019,z],[.039,.030,.030],i%3?buoyOrange:ivory);f.rotation.z=.13*i}
 const chain=steel('#62615a',.37,.75);
 for(let i=0;i<17;i++){const link=ring(p,[1.34+i*.038,.66+i*.008,-.18+.049*Math.sin(i*.24)],.026,.007,chain);link.rotation.x=i%2?1.37:.36;link.scale.x=1.42}
 for(const z of [-.38,.38]){box(p,[1.41,.678,z],[.20,.023,.12],iron,.01);for(const x of [1.36,1.46]){cylinder(p,[x,.733,z],.034,.11,iron);cylinder(p,[x,.795,z],.045,.018,bronze)}}
 // Hydraulic drum, gear teeth and guide rollers.
 for(const z of [-.54,.12]){const gear=cylinder(p,[-1.27,.85,z],.30,.035,iron,32);gear.rotation.x=Math.PI/2;
  for(let i=0;i<14;i++){const a=i*Math.PI/7;const bolt=cylinder(p,[-1.27+.233*Math.cos(a),.85+.233*Math.sin(a),z+.022],.025,.024,bronze,6);bolt.rotation.x=Math.PI/2}}
 for(let i=0;i<22;i++){const pts=[];for(let k=0;k<=16;k++){const a=k*Math.PI/8+i*.04;pts.push([-1.27+.268*Math.cos(a),.85+.268*Math.sin(a),-.492+i*.025+.006*Math.sin(a*4)])}line(p,pts,.008,twine,20)}
 for(const s of [-1,1]) {
   // Ratlines and lashings climbing the stays.
   const top=[-.52,2.82,s*.17],base=[-1.28,.70,s*.73],end=[-.78,.70,s*.70];
   strut(p,base,top,.011,twine);strut(p,end,top,.011,twine);
   for(let i=1;i<=13;i++){const f=i/16;strut(p,base.map((v,j)=>v+(top[j]-v)*f),end.map((v,j)=>v+(top[j]-v)*f),.007,twine)}
 }
 // Mast-mounted working floodlights and tackle blocks.
 for(const s of [-1,1]){box(p,[-.52,2.88,s*.34],[.14,.12,.18],iron,.018);box(p,[-.446,2.88,s*.34],[.01,.075,.134],amber,.006);halo(p,[-.434,2.88,s*.34],.28)}
 for(const [x,y,z] of [[-1.95,2.23,.21],[-.52,2.76,.16]]){const sh=ring(p,[x,y-.066,z],.058,.013,bronze);sh.scale.y=1.42;strut(p,[x-.046,y-.053,z],[x+.046,y-.053,z],.012,iron)}
 const pennantColors=[['#e2c49b','#b44531'],['#dfad3c','#263e56'],['#466793','#e4d9bc']];
 const flagRope=[[-.5,3.29,.04],[-.93,2.70,.1],[-1.85,2.15,.22]];line(p,flagRope,.006,twine);
 for(let i=0;i<3;i++){
   const x=-.72-i*.22,y=3.01-i*.18,z=.09+i*.027;
   const design=pennantColors[i],texture=paintedTexture(128,96,(c,w,h)=>{c.fillStyle=design[0];c.fillRect(0,0,w,h);c.fillStyle=design[1];if(i===0){c.fillRect(0,0,w/2,h/2);c.fillRect(w/2,h/2,w/2,h/2)}else if(i===1){c.fillRect(0,32,w,32)}else{c.fillRect(50,0,25,h);c.fillRect(0,36,w,20)}});
   const flag=new T.PlaneGeometry(.19,.13,15,5);const pts=flag.attributes.position;for(let j=0;j<pts.count;j++)pts.setZ(j,.027*Math.sin(pts.getX(j)*32+pts.getY(j)*7+i));flag.computeVertexNormals();const m=new T.MeshStandardMaterial({map:texture,side:T.DoubleSide,roughness:.9});const cloth=part(p,flag,m,[x,y,z]);cloth.rotation.z=.30;
 }
 consolidate(p);
}
