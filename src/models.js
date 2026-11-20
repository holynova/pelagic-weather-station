import * as T from 'three';
import {crew} from './coastal-models.js';
import {loftHull, consolidate, paintedTexture, tubeAlong, turnedCylinder, box as beveledBox} from './shipyard.js';
import {wheelhouse, deckGear} from './wheelhouse.js';
const palette=new Map();
export function mat(color){if(!palette.has(color))palette.set(color,new T.MeshStandardMaterial({color,roughness:.55,metalness:.13,flatShading:false}));return palette.get(color)}
function mesh(parent,geometry,color,x=0,y=0,z=0){const o=new T.Mesh(geometry,typeof color==='string'?mat(color):color);o.position.set(x,y,z);parent.add(o);return o}
const box=(p,x,y,z,w,h,d,c)=>beveledBox(p,[x,y,z],[w,h,d],mat(c),Math.min(w,h,d)*.10);
const cyl=(p,x,y,z,a,b,h,c,n=32)=>mesh(p,turnedCylinder(a,b,h,n*2),c,x,y,z);
const ball=(p,x,y,z,r,c)=>mesh(p,new T.SphereGeometry(r,28,16),c,x,y,z);
function rod(p,a,b,r,c){const v=new T.Vector3(...a),w=new T.Vector3(...b),delta=w.clone().sub(v);const m=mesh(p,turnedCylinder(r,r,delta.length(),18),c);m.position.copy(v.add(w).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m}
function ring(p,x,y,z,r,t,c){return mesh(p,new T.TorusGeometry(r,t,14,54),c,x,y,z)}
function rope(p,pts,r,c){const curve=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));return mesh(p,tubeAlong(curve,Math.max(8,pts.length*4),r,c===ropeColor),c)}
export function group(p){const g=new T.Group();p.add(g);return g}
const navy='#183a44',red='#b94732',cream='#e9dbc0',wood='#945f3e',amber='#ffc65a',iron='#39484a',teal='#437778',ropeColor='#c7ad7b';
const lit=new T.MeshStandardMaterial({color:'#ffcf77',emissive:'#ff9b38',emissiveIntensity:.80,roughness:.35});
function fenderRubber() {
 const tread=paintedTexture(768,192,(c,w,h)=>{
  c.fillStyle='#777';c.fillRect(0,0,w,h);
  c.strokeStyle='#454545';c.lineWidth=5;
  for(let x=-16;x<w;x+=16){
   c.beginPath();c.moveTo(x,62);c.lineTo(x+10,93);c.moveTo(x+6,99);c.lineTo(x-3,129);c.stroke();
  }
  for(const y of [27,34,49,72,121,143,157,164]){c.fillStyle='#aaa';c.fillRect(0,y,w,2)}
 });
 tread.wrapS=T.RepeatWrapping;
 return new T.MeshStandardMaterial({color:'#273131',metalness:.035,roughness:.62,bumpMap:tread,bumpScale:.007});
}
export function vessel(scene){
const p=group(scene);
loftHull(p);
const radar=wheelhouse(p);
deckGear(p);
// Aft A-frame, working boom, rope stays, and pennants.
for(const s of [-1,1]){rod(p,[-.62,.52,s*.68],[-.52,2.78,s*.18],.063,'#dca558');rod(p,[-1.58,.56,s*.7],[-.52,2.78,s*.18],.017,ropeColor)}
rod(p,[-.52,2.76,-.33],[-.52,2.76,.33],.07,wood);rod(p,[-.52,2.65,0],[-.49,3.65,0],.046,cream);cyl(p,-.49,3.68,0,.074,.074,.10,lit);
rod(p,[-.52,3.09,-.65],[-.52,3.09,.65],.036,wood);
for(const s of [-1,1])rope(p,[[-.49,3.46,0],[.35,2.42,s*.26],[2.08,.92,s*.16]],.014,ropeColor);
rod(p,[-.58,1.43,0],[-1.98,2.25,.21],.055,'#cc933d');rope(p,[[-.5,3.16,0],[-1.2,2.64,.10],[-1.98,2.25,.21]],.015,iron);rope(p,[[-1.98,2.25,.21],[-1.96,1.75,.21],[-1.86,.96,.21]],.019,ropeColor);
// A tapered, double-hemmed pennant. Its luff is fixed to the mast.
const flag=group(p);flag.position.set(-.49,3.45,0);
const cloth=new T.PlaneGeometry(1,1,52,10);
const points=cloth.attributes.position,uv=cloth.attributes.uv;
const fabric=paintedTexture(256,96,(c,w,h)=>{
 c.fillStyle='#b94e33';c.fillRect(0,0,w,h);
 c.strokeStyle='#d48a62';c.lineWidth=2;c.setLineDash([4,3]);
 c.strokeRect(3,5,w-6,h-10);c.fillStyle='#e2c7a0';c.fillRect(0,0,9,h);
 for(let i=0;i<h;i+=3){c.fillStyle='#502f272d';c.fillRect(0,i,w,1)}
});
const clothMat=new T.MeshStandardMaterial({map:fabric,side:T.DoubleSide,roughness:.93});
mesh(flag,cloth,clothMat);
function trimPennant(t,wind){
 for(let i=0;i<points.count;i++){
  const u=uv.getX(i),v=uv.getY(i)-.5;
  const flutter=Math.sin(t*(3.6+wind*3.1)-u*9.4);
  points.setXYZ(i,-.67*u,v*.22*(1-u*.81)-(.13-.10*wind)*u+.018*u*flutter,
    u*(.036+.083*wind)*flutter+.012*u*Math.sin(t*8.1-u*18)+.006*u*Math.sin(v*8+u*21-t*4.7));
 }
 points.needsUpdate=true;cloth.computeVertexNormals();
}
trimPennant(0,.8);
const tireRubber=fenderRubber();
const tireSection=[[.105,-.019],[.108,-.033],[.129,-.045],[.178,-.048],[.204,-.040],[.218,-.024],
 [.220,0],[.218,.024],[.204,.040],[.178,.048],[.129,.045],[.108,.033],[.105,.019],[.105,-.019]].map(v=>new T.Vector2(...v));
for(const s of [-1,1]){
for(let i=0;i<4;i++){const x=-1.9+i*.36;rod(p,[x,.53,s*.71],[x,.87,s*.71],.022,cream)}
rod(p,[-1.91,.87,s*.71],[-.82,.87,s*.71],.025,cream);
for(const [x,z,y] of [[1.4,.59,.60],[1.78,.40,.72],[2.13,.13,.84]])rod(p,[x,y,s*z],[x,y+.34,s*z],.022,cream);
rope(p,[[1.32,.94,s*.63],[1.8,1.06,s*.39],[2.15,1.19,s*.12]],.023,cream);
for(const [x,z] of [[-1.47,.91],[-.70,.974],[.58,.948]]){
 const tire=mesh(p,new T.LatheGeometry(new T.SplineCurve(tireSection).getPoints(36),108),tireRubber,x,.255,s*z);
 tire.rotation.set(Math.PI/2,s*.07,0);
 rope(p,[[x-.047,.56,s*(z-.053)],[x-.030,.48,s*(z+.049)],[x+.010,.365,s*(z+.048)],
  [x+.021,.355,s*(z-.015)],[x+.044,.47,s*(z-.039)],[x+.056,.55,s*(z-.055)]],.011,ropeColor);
}
ring(p,-.042,1.0,s*.66,.165,.042,'#d96b3b');
for(let k=0;k<4;k++){const patch=mesh(p,new T.TorusGeometry(.165,.044,18,22,.43),cream,-.042,1.0,s*.66);patch.rotation.z=k*Math.PI/2+.18}

}
// Net drum and seine mesh on the aft deck.
const reel=cyl(p,-1.27,.85,-.22,.26,.26,.65,'#4b756c',16);reel.rotation.x=Math.PI/2;
for(const s of [-1,1]){const end=cyl(p,-1.27,.85,-.22+s*.35,.32,.32,.048,wood);end.rotation.x=Math.PI/2}
for(let i=0;i<12;i++)ring(p,-1.27,.85,-.52+i*.055,.254,.014,ropeColor);
for(const [x,z] of [[-1.67,.35],[-1.03,.43]]){box(p,x,.65,z,.40,.25,.36,teal);for(let i=0;i<4;i++)box(p,x-.13+i*.086,.67,z+.185,.05,.10,.01,'#243f41');for(let i=0;i<3;i++){const fish=ball(p,x-.11+i*.1,.79,z,.07,'#cbd6c4');fish.scale.set(.6,.5,1.7)}}
for(let i=0;i<4;i++){const coil=ring(p,1.65,.74+i*.016,.04,.145-i*.017,.015,ropeColor);coil.rotation.x=Math.PI/2}
for(let i=0;i<5;i++)ball(p,-1.82+i*.22,.99,-.67,.092,i%2?amber:'#e27842');
crew(p);
consolidate(p);return {p,trimPennant,radar}}
