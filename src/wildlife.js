import * as T from 'three';

// A pair surfaces in the quiet water, then dives below the opaque surface.
export function dolphins(scene){
  return [0,1].map(index=>{
    const p=new T.Group();
    const back=new T.MeshStandardMaterial({color:'#617e85',roughness:.38});
    const belly=new T.MeshStandardMaterial({color:'#afc2bd',roughness:.48});
    function oval(position,scale,material){
      const part=new T.Mesh(new T.SphereGeometry(1,27,18),material);
      part.position.set(...position);part.scale.set(...scale);p.add(part);
      return part;
    }
    oval([0,0,0],[.45,.14,.14],back);
    oval([.07,-.065,0],[.35,.09,.12],belly);
    oval([.40,-.005,0],[.18,.052,.072],back);
    oval([-.43,-.015,0],[.20,.055,.073],back);
    for(const sign of [-1,1]){
      oval([-.56,-.012,.09*sign],[.11,.026,.135],back).rotation.y=-sign*.50;
      oval([.08,-.055,.14*sign],[.13,.03,.11],back).rotation.y=-sign*.6;
    }
    // A swept, cambered dorsal fin with a rounded leading edge and thin tip.
    const coordinates=[],indices=[];
    for(let row=0;row<=16;row++){
      const u=row/16, chord=.105*(1-u**1.3)+.004, width=.033*(1-u)+.001;
      for(let k=0;k<=24;k++){
        const a=k*Math.PI/12;
        coordinates.push(-.08-.12*u*u+chord*Math.cos(a),.08+.21*u,width*Math.sin(a)*(.74+.23*Math.cos(a)));
        if(row&&k){const j=row*25+k;indices.push(j-26,j,j-25,j-26,j-1,j)}
      }
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(coordinates,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();const fin=new T.Mesh(geometry,back);p.add(fin);
    p.scale.setScalar(index?.70:.94);scene.add(p);return p;
  });
}
