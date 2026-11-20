import {randomStream} from './shipyard.js';

const palettes={
 THUNDERSTORM:{top:[31,46,58],low:[102,125,133],cloud:[27,38,48],edge:[126,143,150],light:[182,199,201],sun:0,cover:.40},
 'CALM SEAS':{top:[60,91,108],low:[166,179,172],cloud:[83,106,118],edge:[208,206,186],light:[248,225,186],sun:.35,cover:.53},
 'GOLDEN HOUR':{top:[68,77,110],low:[225,156,118],cloud:[92,77,95],edge:[254,195,143],light:[255,222,162],sun:1,cover:.48},
 'CLEAR SKIES':{top:[46,108,153],low:[168,206,210],cloud:[130,166,182],edge:[228,235,227],light:[255,243,199],sun:.68,cover:.62}
};
export function weatherSky(){
 const skies=new Map(),host=document.querySelector('.viewport'),back=document.createElement('div');back.className='weather-sky';host.prepend(back);
 const rng=randomStream(732),grid=Float32Array.from({length:4096},rng),v=(x,y)=>grid[(x&63)+64*(y&63)];
 function noise(x,y){
  const X=Math.floor(x),Y=Math.floor(y);let a=x-X,b=y-Y;a*=a*(3-2*a);b*=b*(3-2*b);
  return (v(X,Y)*(1-a)+v(X+1,Y)*a)*(1-b)+(v(X,Y+1)*(1-a)+v(X+1,Y+1)*a)*b;
 }
 function fb(x,y){return noise(x,y)*.52+noise(x*2.06+8,y*2.02)*.26+noise(x*4.12,y*4.23+1)*.13+noise(x*8.4,y*8.6)*.06+noise(x*16.7,y*17.3)*.03}
 function layer(mode){
  const colors=palettes[mode],canvas=document.createElement('canvas'),w=640,h=288;canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(w,h),data=pixels.data;
  const sunset=mode==='GOLDEN HOUR',storm=mode==='THUNDERSTORM',sx=sunset?.865:.77,sy=sunset?.45:.20;
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
   const u=col/w,y=row/h,warp=fb(u*3.7+.4,y*4.8+1),n=fb(u*6.1+warp*.92,y*8.6+warp*1.85+2);
   const distance=Math.hypot((u-sx)*1.78,y-sy),glow=Math.exp(-distance*5.4)*(.4+.6*colors.sun);
   const density=Math.max(0,Math.min(1,(n-colors.cover)*4.2));
   const edge=Math.max(0,Math.min(1,(.64-n)*3.1))*(.20+glow*1.18);
   const horizon=Math.min(1,.12+y*.99),fade=(1-Math.max(0,(y-.60)*1.95))*(storm?.97:.88);
   const index=(row*w+col)*4;
   for(let k=0;k<3;k++){
    let sky=colors.top[k]*(1-horizon)+colors.low[k]*horizon;sky=sky*(1-glow*.44)+colors.light[k]*glow*.44;
    const cloud=colors.cloud[k]*(1-edge)+colors.edge[k]*edge;
    data[index+k]=Math.round((sky*(1-density)+cloud*density)*(1-(1-fade)*.38));
   }data[index+3]=255;
  }
  ctx.putImageData(pixels,0,0);canvas.setAttribute('aria-hidden','true');back.append(canvas);return canvas;
 }
 return mode=>{let active=skies.get(mode);if(!active){active=layer(mode);skies.set(mode,active)}for(const canvas of skies.values())canvas.classList.toggle('active',canvas===active);host.dataset.sky=mode};
}
