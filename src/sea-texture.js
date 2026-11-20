import * as T from 'three';
import {randomStream} from './shipyard.js';

// Pre-bake periodic turbulence and foam cell borders so the water needs
// only a handful of filtered texture reads per fragment at runtime.
export function seaTexture(){
  const size=1024, rng=randomStream(7157), count=32;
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
    p[idx]=n*255;p[idx+1]=Math.min(255,edge*475);p[idx+2]=noise(u*64+5,v*64+9)*255;p[idx+3]=Math.round(255*Math.sqrt(Math.max(0.,1.-near*2.5)));
  }
  const tex=new T.DataTexture(p,size,size,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
}

// Bake a periodic directional slope spectrum for unresolved capillary waves.
// Integer wave vectors make the tile continuous. Mip filtering integrates the
// smaller facets when the entire 80-metre square is visible.
export function capillaryTexture(){
  const n=512, count=n*n, rng=randomStream(9183);
  const sx=new Float32Array(count),sz=new Float32Array(count);
  for(let j=0;j<88;j++){
    const angle=(rng()-.5)*(j%5===0?2.8:1.35);
    const k=2+Math.pow(rng(),1.6)*56;
    const kx=Math.max(1,Math.round(k*Math.cos(angle))),kz=Math.round(k*Math.sin(angle));
    const len=Math.hypot(kx,kz),weight=(.76+rng()*.55)/Math.pow(len,.38);
    const shift=rng()*Math.PI*2;
    const cos=new Float32Array(n);
    for(let i=0;i<n;i++)cos[i]=Math.cos(2*Math.PI*i/n+shift);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const v=cos[(x*kx+y*kz)&(n-1)]*weight,k=y*n+x;sx[k]+=v*kx/len;sz[k]+=v*kz/len;
    }
  }
  let energy=0;for(let i=0;i<count;i++)energy+=sx[i]*sx[i]+sz[i]*sz[i];
  const scale=43/Math.sqrt(energy/count),data=new Uint8Array(count*4);
  for(let i=0;i<count;i++){data[i*4]=T.MathUtils.clamp(128+sx[i]*scale,0,255);data[i*4+1]=T.MathUtils.clamp(128+sz[i]*scale,0,255);data[i*4+2]=128;data[i*4+3]=255}
  const texture=new T.DataTexture(data,n,n,T.RGBAFormat);texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.anisotropy=8;texture.needsUpdate=true;return texture;
}
