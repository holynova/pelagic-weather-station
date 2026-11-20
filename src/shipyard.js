import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function randomStream(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

export function paintedTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function steel(color, roughness = .5, metalness = .28) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

export function box(parent, xyz, size, material, bevel = 0) {
  const geo = bevel ? new RoundedBoxGeometry(...size, 5, Math.min(bevel, Math.min(...size) * .46)) : new T.BoxGeometry(...size);
  return part(parent, geo, material, xyz);
}

export function part(parent, geometry, material, xyz = [0,0,0]) {
  const m = new T.Mesh(geometry, material);
  m.position.set(...xyz);
  parent.add(m);
  return m;
}

export function strut(parent, a, b, radius, material, segments = 10) {
  const from = new T.Vector3(...a), to = new T.Vector3(...b), dir = to.clone().sub(from);
  const m = part(parent, turnedCylinder(radius, radius, dir.length(), segments * 2), material);
  m.position.addVectors(from,to).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), dir.normalize());
  return m;
}

// Rolled edges catch a line of light on painted rails, cleats and drums.
export function turnedCylinder(top, bottom, height, sides) {
  const lip = Math.min(height * .15, Math.min(top, bottom) * .15);
  const y = height / 2;
  const profile = [[0,-y],[bottom-lip,-y],[bottom-lip*.32,-y+lip*.22],
    [bottom,-y+lip],[top,y-lip],[top-lip*.32,y-lip*.22],[top-lip,y],[0,y]];
  return new T.LatheGeometry(profile.map(([r,h]) => new T.Vector2(r,h)), sides);
}

export function tubeAlong(curve, resolution, radius, laid = false) {
  const sides = 12;
  const rows = laid ? Math.min(220, Math.max(resolution * 2, Math.ceil(curve.getLength() / (radius * 1.7)))) : resolution * 2;
  const geometry = new T.TubeGeometry(curve, rows, radius, sides, false);
  if (!laid) return geometry;
  const pos = geometry.attributes.position, normal = geometry.attributes.normal;
  const turns = Math.min(rows/8, curve.getLength()/(radius*8));
  // A three-strand lay changes the silhouette, including at glancing angles.
  for(let i=0;i<=rows;i++)for(let j=0;j<=sides;j++){
    const k=i*(sides+1)+j, angle=2*Math.PI*(3*j/sides-turns*i/rows);
    const inset=radius*(.064*Math.cos(angle)-.025*Math.cos(2*angle));
    pos.setXYZ(k,pos.getX(k)+normal.getX(k)*inset,pos.getY(k)+normal.getY(k)*inset,pos.getZ(k)+normal.getZ(k)*inset);
  }
  geometry.computeVertexNormals();return geometry;
}

export function line(parent, coords, radius, material, resolution = 22) {
  const curve = new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p)));
  return part(parent,tubeAlong(curve,resolution,radius,material.roughness>.68&&radius>.005),material);
}

export function consolidate(parent) {
  const batches = new Map();
  for (const child of [...parent.children]) {
    if (!child.isMesh || Array.isArray(child.material)) continue;
    child.updateMatrix();
    const geo = child.geometry.clone();
    geo.applyMatrix4(child.matrix);
    // Every batch has a consistent set of vertex attributes.
    if (!geo.attributes.uv) geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));
    const list = batches.get(child.material) ?? [];
    list.push(geo);
    batches.set(child.material,list);
    parent.remove(child);
    child.geometry.dispose();
  }
  for (const [material, geometries] of batches) {
    // Keep the lofts and tubes indexed when batching. An index on only the
    // unindexed pieces is cheaper than expanding each rounded rail into six vertices per quad.
    if (geometries.some(g => g.index)) {
      for(const g of geometries)if(!g.index){
        const length=g.attributes.position.count;
        const ids=length>65535?new Uint32Array(length):new Uint16Array(length);
        for(let j=0;j<length;j++)ids[j]=j;
        g.setIndex(new T.BufferAttribute(ids,1));
      }
    }
    const combined = mergeGeometries(geometries);
    parent.add(new T.Mesh(combined,material));
    geometries.forEach(g=>g.dispose());
  }
}

function hullSkin(reverse) {
  return paintedTexture(2048,512,(c,w,h)=>{
    const rng=randomStream(2104);
    const color=c.createLinearGradient(0,0,0,h);
    for(const [level,tone] of [[0,'#173e45'],[.22,'#31595b'],[.36,'#244e53'],[.455,'#1e4149'],[.456,'#d9cfac'],[.49,'#cfc3a0'],[.491,'#9f4739'],[.58,'#9f4839'],[.69,'#854336'],[1,'#503b36']]) color.addColorStop(level,tone);
    c.fillStyle=color;c.fillRect(0,0,w,h);
    for(let j=0;j<5;j++){
      const y=j*112+22;
      c.fillStyle='rgba(24,28,25,.4)';c.fillRect(0,y,w,2);
      c.fillStyle='rgba(213,204,177,.23)';c.fillRect(0,y+2,w,2);
      for(let x=-j%2*135;x<w;x+=270){
        c.fillStyle='rgba(21,31,33,.4)';c.fillRect(x,y,2,112);
        for(let k=0;k<8;k++){
          const ax=x+8,ay=y+9+k*13;
          c.fillStyle='#222f2ea0';c.beginPath();c.arc(ax,ay,1.9,0,Math.PI*2);c.fill();
          c.fillStyle='#bfb2958c';c.fillRect(ax-1,ay-1,1.7,1);
        }
      }
    }
    for(let i=0;i<17000;i++){const x=rng()*w,y=rng()*h;c.fillStyle=rng()<.55?'rgba(218,209,171,.12)':'rgba(29,35,32,.20)';c.fillRect(x,y,rng()*4+.6,rng()*1.4+.6)}
    for(let i=0;i<210;i++){
      const x=rng()*w,y=rng()<.72?rng()*38:rng()*h,hRun=5+Math.pow(rng(),3)*113;
      const g=c.createLinearGradient(x,y,x,y+hRun);g.addColorStop(0,'rgba(130,68,37,.65)');g.addColorStop(1,'rgba(126,80,46,0)');
      c.fillStyle=g;c.fillRect(x,y,1+rng()*5,hRun);c.fillStyle='#ddc59973';c.fillRect(x-1,y-1,rng()*10,1.2);
    }
    c.save();
    if(reverse){c.translate(w,0);c.scale(-1,1)}
    c.fillStyle='#ece4c9';c.font='bold 45px "PingFang SC", sans-serif';c.textAlign='center';
    const bow=reverse?255:1760;c.fillText('归 潮',bow,94);
    c.font='bold 24px monospace';c.fillText('GC  •  071',bow,127);
    c.restore();
    // Plimsoll disk and draft marks.
    for(let k=0;k<11;k++){const x=178+(k%2)*4,y=110+k*15;c.fillStyle='#ccbea3';c.fillRect(x,y,k%2?14:25,3)}
    c.strokeStyle='#ddceb0';c.lineWidth=3;c.beginPath();c.arc(1110,177,12,0,Math.PI*2);c.moveTo(1087,177);c.lineTo(1134,177);c.stroke();
  });
}

function deckSkin() {
  return paintedTexture(1536,768,(c,w,h)=>{
    const rng=randomStream(33);
    c.fillStyle='#392f26';c.fillRect(0,0,w,h);
    const row=42;
    for(let y=0;y<h;y+=row){
      for(let x=-rng()*320;x<w;){
        const length=240+rng()*280;
        const shade=Math.floor(rng()*12);
        c.fillStyle='rgb('+(138+shade)+','+(103+shade)+','+(67+shade)+')';
        c.fillRect(x+1,y+2,length-3,row-3);
        for(let l=0;l<70;l++){const x0=x+rng()*length,y0=y+rng()*row;c.strokeStyle=l%2?'#41291834':'#e5c99948';c.lineWidth=rng()*1.9;c.beginPath();c.moveTo(x0,y0);c.bezierCurveTo(x0+25,y0-1,x0+53,y0+1,x0+Math.min(100*rng(),x+length-x0),y0);c.stroke()}
        for(const dy of [9,row-9]){c.fillStyle='#453a2f';c.beginPath();c.arc(x+9,y+dy,1.9,0,7);c.fill()}
        x+=length;
      }
    }
  });
}

export function loftHull(p) {
  // Loft fore-and-aft sections around a rounded bilge and a raised stem.
  const frames=[[-2.08,.58,.12],[-1.98,.73,.085],[-1.72,.84,.035],[-.94,.915,.005],[.18,.915,.006],[.86,.84,.036],[1.48,.63,.13],[1.92,.37,.25],[2.25,.028,.40]];
  const curve = new T.CatmullRomCurve3(frames.map(f=>new T.Vector3(...f)),false,'catmullrom',.4);
  const frame=t=>curve.getPoint(t);
  const chine=[[0,.19],[.10,.49],[.24,.73],[.40,.88],[.55,.956],[.74,1],[1,1]];
  const profile = new T.SplineCurve(chine.map(v=>new T.Vector2(...v)));
  const topY=.54, bottomY=-.69;
  function section(t,v,side) {
    const f=frame(t),l=profile.getPoint(v);
    const belt = Math.sin(Math.PI*l.x) ** 2;
    const plateCourse=Math.pow(.5+.5*Math.cos(2*Math.PI*(4.55*l.x+.19*t)), 12);
    // Slight welded strakes and the belly of each plate sit in the hull loft.
    const gauge=belt*(.0075*plateCourse+.002*Math.sin(34*t+2*l.x)*Math.sin(18*l.x));
    return [f.x,T.MathUtils.lerp(bottomY,topY,l.x)+f.z*(.58+.42*l.x),side*(f.y*l.y+gauge)];
  }
  function surface(rows,cols,point,textureUV,material){
    const xyz=[],uv=[],idx=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      xyz.push(...point(i/cols,j/rows));uv.push(...textureUV(i/cols,j/rows));
      if(i<cols&&j<rows){const a=j*(cols+1)+i;idx.push(a,a+1,a+cols+1,a+1,a+cols+2,a+cols+1)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();material.side=T.DoubleSide;part(p,g,material);
  }
  const deckMap=deckSkin(),deckMaterial=new T.MeshStandardMaterial({map:deckMap,roughness:.55,bumpMap:deckMap,bumpScale:.009});
  const rim=steel('#847460',.4,.46);
  for(const side of [-1,1]){
    const texture=hullSkin(side<0), material=new T.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.006,roughness:.42,metalness:.26});
    surface(44,170,(t,v)=>section(t,v,side),(t,v)=>[(frame(t).x+2.08)/4.33,profile.getPoint(v).x],material);
    line(p,Array.from({length:28},(_,i)=>section(i/27,1,side)),.028,rim,60);
    for(const end of [0,1]){
      surface(20,5,(t,v)=>{const a=section(end,v,side);return [a[0],a[1],a[2]*t]},(t,v)=>[t*.12,profile.getPoint(v).x],material);
    }
  }
  surface(28,170,(t,v)=>{const a=section(t,1,1),lateral=2*v-1;return [a[0],a[1]+.022*(1-lateral*lateral)*Math.sin(t*Math.PI),a[2]*lateral]},(t,v)=>{const a=section(t,1,1);return [(a[0]+2.08)/4.33,.5+(v-.5)*a[2]/.915]},deckMaterial);
}
