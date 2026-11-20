import * as T from 'three';
import {crew,granitePile} from './coastal-models.js';
import {loftHull, consolidate} from './shipyard.js';
import {wheelhouse, deckGear} from './wheelhouse.js';
const palette=new Map();
export function mat(color){if(!palette.has(color))palette.set(color,new T.MeshStandardMaterial({color,roughness:.55,metalness:.13,flatShading:false}));return palette.get(color)}
function mesh(parent,geometry,color,x=0,y=0,z=0){const o=new T.Mesh(geometry,typeof color==='string'?mat(color):color);o.position.set(x,y,z);parent.add(o);return o}
const box=(p,x,y,z,w,h,d,c)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z);
const cyl=(p,x,y,z,a,b,h,c,n=32)=>mesh(p,new T.CylinderGeometry(a,b,h,n),c,x,y,z);
const ball=(p,x,y,z,r,c)=>mesh(p,new T.IcosahedronGeometry(r,1),c,x,y,z);
function rod(p,a,b,r,c){const v=new T.Vector3(...a),w=new T.Vector3(...b),delta=w.clone().sub(v);const m=mesh(p,new T.CylinderGeometry(r,r,delta.length(),6),c);m.position.copy(v.add(w).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m}
function ring(p,x,y,z,r,t,c){return mesh(p,new T.TorusGeometry(r,t,6,24),c,x,y,z)}
function rope(p,pts,r,c){const curve=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));return mesh(p,new T.TubeGeometry(curve,Math.max(8,pts.length*4),r,5,false),c)}
export function group(p){const g=new T.Group();p.add(g);return g}
const navy='#183a44',red='#b94732',cream='#e9dbc0',wood='#945f3e',amber='#ffc65a',iron='#39484a',teal='#437778',ropeColor='#c7ad7b';
const lit=new T.MeshStandardMaterial({color:'#ffcf77',emissive:'#ff9b38',emissiveIntensity:.80,roughness:.35});
export function vessel(scene){
const p=group(scene);
loftHull(p);
wheelhouse(p);
deckGear(p);
// Aft A-frame, working boom, rope stays, and pennants.
for(const s of [-1,1]){rod(p,[-.62,.52,s*.68],[-.52,2.78,s*.18],.063,'#dca558');rod(p,[-1.58,.56,s*.7],[-.52,2.78,s*.18],.017,ropeColor)}
rod(p,[-.52,2.76,-.33],[-.52,2.76,.33],.07,wood);rod(p,[-.52,2.65,0],[-.49,3.65,0],.046,cream);cyl(p,-.49,3.68,0,.074,.074,.10,lit);
rod(p,[-.52,3.09,-.65],[-.52,3.09,.65],.036,wood);
for(const s of [-1,1])rope(p,[[-.49,3.46,0],[.35,2.42,s*.26],[2.08,.92,s*.16]],.014,ropeColor);
rod(p,[-.58,1.43,0],[-1.98,2.25,.21],.055,'#cc933d');rope(p,[[-.5,3.16,0],[-1.2,2.64,.10],[-1.98,2.25,.21]],.015,iron);rope(p,[[-1.98,2.25,.21],[-1.96,1.75,.21],[-1.86,.96,.21]],.019,ropeColor);
const flag=group(p);flag.position.set(-.49,3.45,0);const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute([0,.12,0,-.67,.055,.10,-.45,-.04,.06,0,.12,0,-.45,-.04,.06,0,-.10,0],3));fg.computeVertexNormals();const fm=mat('#e76a3e');fm.side=T.DoubleSide;mesh(flag,fg,fm);
for(const s of [-1,1]){
for(let i=0;i<4;i++){const x=-1.9+i*.36;rod(p,[x,.53,s*.71],[x,.87,s*.71],.022,cream)}
rod(p,[-1.91,.87,s*.71],[-.82,.87,s*.71],.025,cream);
for(const [x,z,y] of [[1.4,.59,.60],[1.78,.40,.72],[2.13,.13,.84]])rod(p,[x,y,s*z],[x,y+.34,s*z],.022,cream);
rope(p,[[1.32,.94,s*.63],[1.8,1.06,s*.39],[2.15,1.19,s*.12]],.023,cream);
for(const [x,z] of [[-1.47,.91],[-.70,.974],[.58,.948]]){
 const tire=ring(p,x,.255,s*z,.164,.060,'#28302f');tire.rotation.y=s*.10;
 const bead=ring(p,x,.255,s*(z+.043),.152,.010,'#3c4240');bead.rotation.y=s*.10;
 rope(p,[[x-.05,.56,s*(z-.055)],[x-.038,.50,s*(z+.015)],[x+.012,.395,s*z],[x+.055,.49,s*(z-.002)],[x+.055,.55,s*(z-.055)]],.012,ropeColor)
}
ring(p,-.042,1.0,s*.66,.165,.042,'#d96b3b');
for(let k=0;k<4;k++){const patch=mesh(p,new T.TorusGeometry(.165,.044,9,10,.43),cream,-.042,1.0,s*.66);patch.rotation.z=k*Math.PI/2+.18}

}
// Net drum and seine mesh on the aft deck.
const reel=cyl(p,-1.27,.85,-.22,.26,.26,.65,'#4b756c',16);reel.rotation.x=Math.PI/2;
for(const s of [-1,1]){const end=cyl(p,-1.27,.85,-.22+s*.35,.32,.32,.048,wood);end.rotation.x=Math.PI/2}
for(let i=0;i<12;i++)ring(p,-1.27,.85,-.52+i*.055,.254,.014,ropeColor);
for(const [x,z] of [[-1.67,.35],[-1.03,.43]]){box(p,x,.65,z,.40,.25,.36,teal);for(let i=0;i<4;i++)box(p,x-.13+i*.086,.67,z+.185,.05,.10,.01,'#243f41');for(let i=0;i<3;i++){const fish=ball(p,x-.11+i*.1,.79,z,.07,'#cbd6c4');fish.scale.set(.6,.5,1.7)}}
for(let i=0;i<4;i++){const coil=ring(p,1.65,.74+i*.016,.04,.145-i*.017,.015,ropeColor);coil.rotation.x=Math.PI/2}
for(let i=0;i<5;i++)ball(p,-1.82+i*.22,.99,-.67,.092,i%2?amber:'#e27842');
crew(p);
consolidate(p);return {p,flag}}
export function island(scene){const p=group(scene);p.position.set(-3.62,0,-1.45);const stones=[[-.50,.03,.28,.74],[.34,.05,.22,.85],[.03,.25,-.26,.92],[-.82,-.04,-.39,.46],[.83,-.1,.61,.45],[1.1,-.2,.41,.29]];
granitePile(p,stones);cyl(p,0,.75,-.24,.47,.55,.16,'#a29475');cyl(p,0,1.05,-.24,.31,.39,.53,cream);cyl(p,0,1.49,-.24,.26,.31,.37,red);cyl(p,0,1.82,-.24,.235,.26,.29,cream);
box(p,.04,1,-.24+.35,.17,.29,.029,navy);box(p,.03,1.71,.007,.084,.12,.02,navy);cyl(p,0,2,-.24,.36,.34,.10,iron);cyl(p,0,2.23,-.24,.21,.21,.39,lit,8);for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl(p,.215*Math.cos(a),2.23,-.24+.215*Math.sin(a),.019,.019,.41,iron,6);cyl(p,.33*Math.cos(a),2.10,-.24+.33*Math.sin(a),.012,.012,.2,iron,5)}
const rail=ring(p,0,2.20,-.24,.33,.013,iron);rail.rotation.x=Math.PI/2;mesh(p,new T.ConeGeometry(.35,.27,8),red,0,2.55,-.24);cyl(p,0,2.73,-.24,.022,.036,.16,iron);
consolidate(p);return p}
