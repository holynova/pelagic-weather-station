import * as T from 'three';
import {randomStream} from './shipyard.js';

// Pre-bake periodic turbulence and foam cell borders so the water needs
// only a handful of filtered texture reads per fragment at runtime.
export function seaTexture(){
  const size=512, rng=randomStream(7157), count=32;
  const field=Float32Array.from({length:count*count},rng);
  const at=(x,y)=>field[(x&31)+((y&31)*32)];
  function noise(x,y){
    const ix=Math.floor(x),iy=Math.floor(y);
    let a=x-ix,b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);
    return (at(ix,iy)*(1-a)+at(ix+1,iy)*a)*(1-b)+(at(ix,iy+1)*(1-a)+at(ix+1,iy+1)*a)*b;
  }
  const p=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const n=noise(u*32,v*32)*.53+noise(u*64+6,v*64)*.27+noise(u*128,v*128+1)*.14+noise(u*256,v*256)*.06;
    const fx=u*32+(noise(u*32,v*32)*.6+noise(u*64,v*64)*.16);
    const fy=v*32+noise(u*32+7,v*32)*.8;
    let near=10,second=10;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const gx=Math.floor(fx)+i,gy=Math.floor(fy)+j;
      const dx=gx+.14+.72*at(gx,gy)-fx,dy=gy+.14+.72*at(gx+11,gy+7)-fy;
      const d=dx*dx+dy*dy;
      if(d<near){second=near;near=d}else if(d<second)second=d;
    }
    const edge=Math.sqrt(second)-Math.sqrt(near),idx=(y*size+x)*4;
    p[idx]=n*255;p[idx+1]=Math.min(255,edge*475);p[idx+2]=noise(u*64+5,v*64+9)*255;p[idx+3]=255;
  }
  const tex=new T.DataTexture(p,size,size,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
}
