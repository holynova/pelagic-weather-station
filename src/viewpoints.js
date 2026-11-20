import * as T from 'three';

const poses={
 wide:{at:[0,.15,0],offset:[11.7,10.4,15.8],zoom:1},
 deck:{at:[.30,1.15,.44],offset:[6.1,5.6,13.2],zoom:2.24},
 reef:{at:[-.1,-1.04,4.36],offset:[2.9,1.46,15.8],zoom:2.22}
};
export function viewpoints(camera,controls,host){
 let transition=null;
 const buttons=[...document.querySelectorAll('[data-view]')];
 for(const button of buttons){
  button.addEventListener('click',()=>{
   host.dataset.view=button.dataset.view;
   const pose=poses[button.dataset.view],at=new T.Vector3(...pose.at);
   transition={elapsed:0,from:controls.target.clone(),eye:camera.position.clone(),initialZoom:camera.zoom,to:at,
    end:at.clone().add(new T.Vector3(...pose.offset)),zoom:pose.zoom*(host.clientWidth<760&&button.dataset.view==='deck'?1.19:1)};
   for(const b of buttons)b.setAttribute('aria-pressed',b===button);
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
