import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {part,box,steel,strut,line,paintedTexture,consolidate,randomStream,turnedCylinder} from './shipyard.js';

function oval(p,xyz,scale,m){const obj=part(p,new T.SphereGeometry(1,38,26),m,xyz);obj.scale.set(...scale);return obj}
function torus(p,xyz,r,t,m){return part(p,new T.TorusGeometry(r,t,18,74),m,xyz)}
export function channelBuoy(scene){
 const p=new T.Group();scene.add(p);
 const tex=paintedTexture(1024,512,(c,w,h)=>{
 const rng=randomStream(81);const grad=c.createLinearGradient(0,0,0,h);
 for(const [u,col] of [[0,'#b58437'],[.21,'#e0a43a'],[.34,'#fbc359'],[.35,'#e9dd9f'],[.41,'#e7d8a0'],[.42,'#d29b37'],[.68,'#d9a441'],[.69,'#615f41'],[1,'#304944']])grad.addColorStop(u,col);
 c.fillStyle=grad;c.fillRect(0,0,w,h);
 c.fillStyle='#273e40';c.font='bold 90px monospace';for(const x of [76,580])c.fillText('07',x,230);
 for(let i=0;i<12000;i++){c.fillStyle=i%3?'#fff2cc25':'#78471d57';c.fillRect(rng()*w,rng()*h,1+rng()*3,rng()*4+.4)}
 for(let i=0;i<38;i++){const x=rng()*w,y=rng()*h*.6,H=4+rng()*76;const g=c.createLinearGradient(0,y,0,y+H);g.addColorStop(0,'#92542791');g.addColorStop(1,'#92542700');c.fillStyle=g;c.fillRect(x,y,1+rng()*4,H)}
 });
 const hull=new T.LatheGeometry(new T.SplineCurve([[.08,-.28],[.30,-.18],[.39,-.05],[.40,.04],[.38,.13],[.30,.25],[.19,.32],[.15,.35]].map(v=>new T.Vector2(...v))).getPoints(28),100);
 part(p,hull,new T.MeshStandardMaterial({map:tex,metalness:.35,roughness:.47,bumpMap:tex,bumpScale:.004}));
 const yellow=steel('#bb8b39'),iron=steel('#384c49'),brass=steel('#a58758',.33,.7);
 for(const [r,y] of [[.399,.019],[.357,.16],[.16,.355],[.175,.44],[.12,1.03]]){const hoop=torus(p,[0,y,0],r,.013,iron);hoop.rotation.x=-Math.PI/2}
 for(let i=0;i<4;i++){const a=i*Math.PI*.5,b=a+Math.PI*.5;
 const base=[.16*Math.cos(a),.33,.16*Math.sin(a)],top=[.092*Math.cos(a),.98,.092*Math.sin(a)];
 strut(p,base,top,.018,yellow);strut(p,base,[.092*Math.cos(b),.98,.092*Math.sin(b)],.009,iron)}
 const panel=box(p,[0,.708,.134],[.235,.26,.022],iron,.009);panel.rotation.x=-.30;
 const cellShape=new RoundedBoxGeometry(.044,.039,.008,2,.0015);
 for(let i=0;i<5;i++)for(let j=0;j<4;j++){
   const y=.615+i*.045;
   const cell=part(p,cellShape,steelSolar,[(j-1.5)*.049,y,.157-(y-.708)*.30]);cell.rotation.x=-.30
 }
 const lamp=new T.MeshStandardMaterial({color:'#ffda87',emissive:'#ffb84e',emissiveIntensity:1.8,roughness:.19});
 const lensProfile=[];
 for(let j=0;j<=48;j++){
   const u=j/48, groove=u*8-Math.floor(u*8);
   lensProfile.push(new T.Vector2(.071-.009*u+.005*groove,.124*(u-.5)));
 }
 part(p,new T.LatheGeometry(lensProfile,64),lamp,[0,1.10,0]);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;strut(p,[.075*Math.cos(a),1.03,.075*Math.sin(a)],[.070*Math.cos(a),1.18,.07*Math.sin(a)],.008,iron)}
 part(p,new T.ConeGeometry(.085,.053,54),brass,[0,1.202,0]);
 const eye=torus(p,[.21,.22,.04],.039,.012,iron);eye.rotation.y=.5;consolidate(p);return p;
}
const steelSolar=steel('#253b50',.24,.6);
export function silverGull(scene){
 const p=new T.Group();scene.add(p);const feather=steel('#e8e7d8',.76,.015),bill=steel('#c29949',.63,.03),ink=steel('#303b40',.72,.01);
 oval(p,[0,0,0],[.14,.049,.062],feather);oval(p,[.104,.040,0],[.058,.050,.049],feather);oval(p,[.166,.032,0],[.045,.014,.016],bill);
 for(const s of [-1,1])oval(p,[.129,.054,s*.041],[.009,.009,.005],ink);
 const wings=[];for(const s of [-1,1]){
 const xyz=[],colors=[],idx=[],sections=[[0,.084,-.097,.012],[.13,.076,-.121,.064],[.27,.036,-.135,.098],[.37,-.039,-.145,.072],[.455,-.134,-.159,.036]];
 const leading=new T.CatmullRomCurve3(sections.map(([span,front,,lift])=>new T.Vector3(span,front,lift)));
 const trailing=new T.CatmullRomCurve3(sections.map(([span,,back,lift])=>new T.Vector3(span,back,lift)));
 for(let j=0;j<=22;j++){
   const u=j/22,front=leading.getPoint(u),back=trailing.getPoint(u);
   for(let k=0;k<=10;k++){
     const f=k/10,taper=Math.sin(Math.PI*u),tip=Math.max(0,(u-.42)/.58);
     const quill=Math.cos(u*Math.PI*30);
     xyz.push(T.MathUtils.lerp(front.y,back.y,f)-.011*quill*tip*f*f*f,
       front.z+.021*Math.sin(f*Math.PI)*(.55+.45*taper)+.003*quill*tip*f,s*front.x);
     const c=new T.Color('#e1e4dc').lerp(new T.Color('#313e46'),tip*tip).multiplyScalar(1+.08*tip*f*quill);
     colors.push(c.r,c.g,c.b);
     if(j&&k){const n=j*11+k;idx.push(n-12,n-11,n,n-12,n,n-1)}
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
 wings.push(part(p,g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8})));
 }return {p,wings};
}
export function crew(boat){
 const p=new T.Group();boat.add(p);
 const coat=steel('#d2962b',.49,.06),boots=steel('#34483f',.58,.08),skin=steel('#ba886b',.68,.01),hat=steel('#e5ae40',.46,.03);
 const x=-.60,z=.44;
 for(const s of [-1,1]){oval(p,[x+.023,.614,z+s*.057],[.071,.064,.044],boots);strut(p,[x,.62,z+s*.05],[x,.75,z+s*.057],.039,boots)}
 const body=part(p,new T.LatheGeometry(new T.SplineCurve([[.115,.71],[.117,.73],[.107,.79],[.105,.91],[.084,.97],[.051,.99]].map(v=>new T.Vector2(...v))).getPoints(18),48),coat,[x,0,z]);body.scale.z=.83;
 oval(p,[x+.006,1.052,z],[.077,.09,.068],skin);oval(p,[x+.072,1.049,z],[.026,.025,.025],skin);
 for(const s of [-1,1]){strut(p,[x-.003,.935,z+s*.083],[x+.045,.838,z+s*.123],.039,coat);strut(p,[x+.045,.838,z+s*.123],[x+.104,.87,z+s*.104],.035,coat);oval(p,[x+.117,.869,z+s*.101],[.028,.026,.028],boots)}
 oval(p,[x,1.109,z],[.106,.023,.095],hat);oval(p,[x-.005,1.131,z],[.080,.048,.071],hat);
 strut(p,[x+.105,.74,z],[x+.101,.92,z],.005,boots);for(const s of [-1,1])box(p,[x+.096,.804,z+s*.051],[.016,.064,.044],coat,.006);
 // A curled tabby with white paws, ear linings, whisker pads and a banded tail.
 const fur=steel('#ba8050',.88,.01),stripe=steel('#8d5636',.86,.015),white=steel('#decaa9',.89,.01),ear=steel('#cc9379',.9,.01);
 oval(p,[.89,1.834,.41],[.135,.076,.089],fur);oval(p,[1.001,1.881,.426],[.071,.070,.062],fur);
 for(const s of [-1,1]){const e=part(p,new T.ConeGeometry(.037,.090,3),fur,[.984,1.956,.425+s*.040]);e.rotation.z=.13;e.rotation.y=s*.45;
 const inner=part(p,new T.ConeGeometry(.019,.047,3),ear,[.999,1.955,.425+s*.041]);inner.rotation.y=.5;
 oval(p,[1.055,1.869,.425+s*.023],[.026,.024,.024],white);oval(p,[1.05,1.90,.425+s*.040],[.010,.003,.008],stripe);
 oval(p,[.971,1.793,.41+s*.072],[.047,.023,.032],white)}
 oval(p,[1.072,1.874,.425],[.012,.009,.012],stripe);
 for(let i=0;i<4;i++)line(p,[[.809+i*.035,1.872,.466],[.815+i*.034,1.899,.429],[.809+i*.035,1.893,.388]],.006,stripe,8);
 const tail=new T.CatmullRomCurve3([[.794,1.838,.42],[.749,1.822,.477],[.789,1.804,.529],[.87,1.797,.527],[.918,1.802,.509]].map(v=>new T.Vector3(...v)));
 part(p,new T.TubeGeometry(tail,52,.021,17,false),fur);for(let i=0;i<5;i++){const a=tail.getPoint((i+1)/6);oval(p,a.toArray(),[.020,.021,.022],stripe)}
 consolidate(p);
}
