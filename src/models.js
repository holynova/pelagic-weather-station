import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const palette=new Map();
export function mat(color){if(!palette.has(color))palette.set(color,new T.MeshStandardMaterial({color,roughness:.67,flatShading:true}));return palette.get(color)}
function mesh(parent,geometry,color,x=0,y=0,z=0){const o=new T.Mesh(geometry,typeof color==='string'?mat(color):color);o.position.set(x,y,z);parent.add(o);return o}
const box=(p,x,y,z,w,h,d,c)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z);
const cyl=(p,x,y,z,a,b,h,c,n=12)=>mesh(p,new T.CylinderGeometry(a,b,h,n),c,x,y,z);
const ball=(p,x,y,z,r,c)=>mesh(p,new T.IcosahedronGeometry(r,1),c,x,y,z);
function rod(p,a,b,r,c){const v=new T.Vector3(...a),w=new T.Vector3(...b),delta=w.clone().sub(v);const m=mesh(p,new T.CylinderGeometry(r,r,delta.length(),6),c);m.position.copy(v.add(w).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m}
function ring(p,x,y,z,r,t,c){return mesh(p,new T.TorusGeometry(r,t,6,24),c,x,y,z)}
function rope(p,pts,r,c){const curve=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));return mesh(p,new T.TubeGeometry(curve,Math.max(8,pts.length*4),r,5,false),c)}
// Batch static parts by material, retaining movable assemblies as separate groups.
function batch(p){p.updateMatrixWorld(true);const groups=new Map();for(const o of [...p.children]){if(!o.isMesh)continue;o.updateMatrix();const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);g.deleteAttribute('uv');if(!groups.has(o.material))groups.set(o.material,[]);groups.get(o.material).push(g);p.remove(o);o.geometry.dispose()}for(const [m,gs] of groups){p.add(new T.Mesh(mergeGeometries(gs),m));gs.forEach(g=>g.dispose())}}
export function group(p){const g=new T.Group();p.add(g);return g}
const navy='#183a44',red='#b94732',cream='#e9dbc0',wood='#945f3e',amber='#ffc65a',iron='#39484a',teal='#437778',ropeColor='#c7ad7b';
const lit=new T.MeshStandardMaterial({color:'#ffcf77',emissive:'#ff9b38',emissiveIntensity:.80,roughness:.35});
export function vessel(scene){
const p=group(scene);
// Hull strakes follow the same sheer line all the way through the pointed bow.
const stations=[[-2.05,.66,.09],[-1.78,.80,.02],[-1,.90,0],[.25,.9,0],[1.1,.75,.05],[1.7,.48,.17],[2.24,.035,.39]];
const levels=[[-.62,.34],[-.40,.67],[-.12,.90],[.04,.97],[.15,1],[.46,1],[.51,.98]];
function strip(vertices,c){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));g.computeVertexNormals();const m=mat(c);m.side=T.DoubleSide;mesh(p,g,m)}
function quad(a,b,c,d,color){strip([a,b,d,b,c,d],color)}
function point(s,l,sign){return [s[0],l[0]+s[2],s[1]*l[1]*sign]}
for(let j=0;j<levels.length-1;j++){const color=[red,'#ad392a','#c95e42',cream,navy,'#c5ac79'][j];for(let i=0;i<stations.length-1;i++)for(const s of [-1,1])quad(point(stations[i],levels[j],s),point(stations[i+1],levels[j],s),point(stations[i+1],levels[j+1],s),point(stations[i],levels[j+1],s),color);
for(const i of [0,stations.length-1])quad(point(stations[i],levels[j],1),point(stations[i],levels[j],-1),point(stations[i],levels[j+1],-1),point(stations[i],levels[j+1],1),color)}
for(let i=0;i<stations.length-1;i++){const a=stations[i],b=stations[i+1];quad(point(a,levels[6],1),point(b,levels[6],1),point(b,levels[6],-1),point(a,levels[6],-1),'#ad8052');for(const s of [-1,1])rod(p,point(a,levels[6],s),point(b,levels[6],s),.041,cream)}
for(let i=0;i<20;i++){const x=-1.99+i*.2;const a=stations.findIndex((v,j)=>stations[j+1]&&v[0]<=x&&stations[j+1][0]>x);if(a<0)continue;const s=stations[a],q=stations[a+1],f=(x-s[0])/(q[0]-s[0]);box(p,x,.517+T.MathUtils.lerp(s[2],q[2],f),0,.012,.009,1.88*T.MathUtils.lerp(s[1],q[1],f),'#745940')}
// Painted wheelhouse, inset windows, rain visors and working lamps.
box(p,.57,.89,0,1.55,.73,1.24,cream);box(p,.55,.61,0,1.64,.18,1.31,teal);
box(p,.57,1.35,0,1.49,.54,1.19,'#e6d7b5');
for(const s of [-1,1]){
for(let i=0;i<3;i++){const x=.09+i*.48;box(p,x,1.38,s*.603,.405,.36,.036,iron);box(p,x,1.39,s*.628,.337,.281,.015,lit)}
for(let i=0;i<2;i++){const m=cyl(p,.34+i*.48,.93,s*.632,.109,.109,.05,iron);m.rotation.x=Math.PI/2;const q=cyl(p,.34+i*.48,.93,s*.663,.071,.071,.014,'#82a5a0');q.rotation.x=Math.PI/2}
if(s===1)for(let i=0;i<3;i++){box(p,1.324,1.4,(i-1)*.37,.036,.32,.31,iron);box(p,1.348,1.4,(i-1)*.37,.015,.25,.245,lit)}
}
box(p,.55,1.65,0,1.72,.09,1.42,cream);box(p,.54,1.72,0,1.77,.10,1.46,'#a64f37');box(p,.54,1.78,0,1.59,.035,1.28,'#c96c42');
for(const s of [-1,1]){box(p,1.09,1.82,s*.65,.22,.10,.12,s===1?'#d94935':'#6caa83')}
cyl(p,.09,1.96,-.31,.105,.13,.42,navy);cyl(p,.09,2.17,-.31,.145,.145,.07,iron);
cyl(p,.8,1.91,0,.05,.06,.23,cream);box(p,.8,2.04,0,.56,.07,.11,cream);
rod(p,[1.03,1.8,-.40],[1.13,2.94,-.40],.014,iron);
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
for(const [x,z] of [[-1.47,.82],[-.70,.90],[.58,.85]]){const tire=ring(p,x,.22,s*z,.18,.064,'#242d30');tire.rotation.y=s*.10;rope(p,[[x-.07,.52,s*(z-.02)],[x-.02,.36,s*(z+.03)],[x+.06,.29,s*z]],.016,ropeColor)}
const lifesaver=ring(p,-.04,1.02,s*.66,.19,.057,'#e96a35');for(let k=0;k<4;k++){const a=k*Math.PI/2;const patch=box(p,-.04+Math.cos(a)*.19,1.02+Math.sin(a)*.19,s*.666,.097,.098,.103,cream);patch.rotation.z=a}lifesaver.rotation.y=.02;
}
// Net drum and seine mesh on the aft deck.
const reel=cyl(p,-1.27,.85,-.22,.26,.26,.65,'#4b756c',16);reel.rotation.x=Math.PI/2;
for(const s of [-1,1]){const end=cyl(p,-1.27,.85,-.22+s*.35,.32,.32,.048,wood);end.rotation.x=Math.PI/2}
for(let i=0;i<12;i++)ring(p,-1.27,.85,-.52+i*.055,.254,.014,ropeColor);
for(const [x,z] of [[-1.67,.35],[-1.03,.43]]){box(p,x,.65,z,.40,.25,.36,teal);for(let i=0;i<4;i++)box(p,x-.13+i*.086,.67,z+.185,.05,.10,.01,'#243f41');for(let i=0;i<3;i++){const fish=ball(p,x-.11+i*.1,.79,z,.07,'#cbd6c4');fish.scale.set(.6,.5,1.7)}}
for(let i=0;i<4;i++){const coil=ring(p,1.65,.74+i*.016,.04,.145-i*.017,.015,ropeColor);coil.rotation.x=Math.PI/2}
for(let i=0;i<5;i++)ball(p,-1.82+i*.22,.99,-.67,.092,i%2?amber:'#e27842');
// Deckhand in sou'wester and the ship's ginger cat.
cyl(p,-.56,.82,.43,.10,.146,.33,'#ecae36');ball(p,-.56,1.045,.43,.105,'#cd9573');cyl(p,-.56,1.12,.43,.11,.156,.06,'#ffcd55');ball(p,-.56,1.15,.43,.088,'#e9b747');
ball(p,.94,1.87,.37,.106,'#c58751').scale.set(1.42,.8,.72);ball(p,1.05,1.93,.39,.072,'#c58751');for(const s of [-1,1])mesh(p,new T.ConeGeometry(.031,.072,4),'#9e6542',1.04,2,.39+s*.04);rope(p,[[.83,1.86,.37],[.74,1.88,.38],[.73,1.96,.36]],.019,'#b67748');
batch(p);return {p,flag}}
export function island(scene){const p=group(scene);p.position.set(-3.42,0,-2.55);const stones=[[-.50,.03,.28,.74],[.34,.05,.22,.85],[.03,.25,-.26,.92],[-.82,-.04,-.39,.46],[.83,-.1,.61,.45],[1.1,-.2,.41,.29]];
stones.forEach(([x,y,z,r],i)=>{const a=mesh(p,new T.DodecahedronGeometry(r),i%2?'#5b655e':'#69726b',x,y,z);a.scale.set(1,.72,1);a.rotation.y=i});cyl(p,0,.75,-.24,.47,.55,.16,'#a29475');cyl(p,0,1.05,-.24,.31,.39,.53,cream);cyl(p,0,1.49,-.24,.26,.31,.37,red);cyl(p,0,1.82,-.24,.235,.26,.29,cream);
box(p,.04,1,-.24+.35,.17,.29,.029,navy);box(p,.03,1.71,.007,.084,.12,.02,navy);cyl(p,0,2,-.24,.36,.34,.10,iron);cyl(p,0,2.23,-.24,.21,.21,.39,lit,8);for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl(p,.215*Math.cos(a),2.23,-.24+.215*Math.sin(a),.019,.019,.41,iron,6);cyl(p,.33*Math.cos(a),2.10,-.24+.33*Math.sin(a),.012,.012,.2,iron,5)}
const rail=ring(p,0,2.20,-.24,.33,.013,iron);rail.rotation.x=Math.PI/2;mesh(p,new T.ConeGeometry(.35,.27,8),red,0,2.55,-.24);cyl(p,0,2.73,-.24,.022,.036,.16,iron);
batch(p);return p}
export function buoy(scene){const p=group(scene);cyl(p,0,.15,0,.27,.45,.33,'#d59028');cyl(p,0,.38,0,.18,.27,.15,'#e7b746');cyl(p,0,.53,0,.17,.18,.19,iron);for(const s of [-1,1])rod(p,[s*.19,.54,0],[s*.09,1.07,0],.03,'#f0b73c');cyl(p,0,1.09,0,.145,.14,.06,iron);cyl(p,0,1.19,0,.069,.08,.15,lit);batch(p);return p}
export function bird(scene){const p=group(scene);const wings=[];for(const s of [-1,1]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.08,.09,s*.19,-.22,.035,s*.38,0,0,0,-.22,.035,s*.38,-.06,-.024,s*.09],3));g.computeVertexNormals();const m=mat('#ebe4cf');m.side=T.DoubleSide;wings.push(mesh(p,g,m))}ball(p,0,0,0,.047,cream).scale.set(2.7,.8,.88);return {p,wings}}
