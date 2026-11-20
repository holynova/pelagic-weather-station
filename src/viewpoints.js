import * as T from 'three';
import {WIDE_TARGET_Y} from './depths.js';

const poses={
 wide:{at:[0,WIDE_TARGET_Y,0],offset:[19.8,16.2,26.8],zoom:1},
 deck:{at:[.30,1.15,.44],offset:[6.1,5.6,13.2],zoom:5.3}
};
export function viewpoints(camera,controls,host,dive){
 let transition=null;
 const buttons=[...document.querySelectorAll('button[data-view]')];
 for(const button of buttons){
  button.addEventListener('click',()=>{
   const key=button.dataset.view;
   const underwater=key==='reef';
   host.dataset.view=key;
   controls.enabled=!underwater;dive.setEnabled(underwater);
   for(const b of buttons)b.setAttribute('aria-pressed',b===button);
   transition=null;
   if(underwater)return;
   const pose=poses[key],at=new T.Vector3(...pose.at);
   transition={elapsed:0,from:controls.target.clone(),eye:camera.position.clone(),initialZoom:camera.zoom,to:at,
    end:at.clone().add(new T.Vector3(...pose.offset)),zoom:pose.zoom*(host.clientWidth<760&&key==='deck'?1.10:1)};
  });
 }
 controls.addEventListener('start',()=>{transition=null;for(const b of buttons)b.setAttribute('aria-pressed','false')});
 return dt=>{
  if(!transition)return;
  const s=transition;s.elapsed+=dt;
  const linear=Math.min(1,s.elapsed/.83),f=linear*linear*(3-2*linear);
  controls.target.lerpVectors(s.from,s.to,f);camera.position.lerpVectors(s.eye,s.end,f);
  camera.zoom=T.MathUtils.lerp(s.initialZoom,s.zoom,f);camera.updateProjectionMatrix();
  if(linear===1)transition=null;
 };
}
