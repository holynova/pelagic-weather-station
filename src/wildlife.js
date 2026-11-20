import * as T from 'three';

// A pair surfaces in the quiet water, then dives below the opaque surface.
export function dolphins(scene){
  return [0,1].map(index=>{
    const p=new T.Group();
    const back=new T.MeshStandardMaterial({color:'#617e85',roughness:.38});
    const belly=new T.MeshStandardMaterial({color:'#afc2bd',roughness:.48});
    function oval(position,scale,material){
      const part=new T.Mesh(new T.SphereGeometry(1,12,8),material);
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
    const fin=new T.Mesh(new T.ConeGeometry(.115,.27,3),back);
    fin.position.set(-.09,.17,0);fin.scale.z=.31;fin.rotation.z=.4;p.add(fin);
    p.scale.setScalar(index?.70:.94);scene.add(p);return p;
  });
}
