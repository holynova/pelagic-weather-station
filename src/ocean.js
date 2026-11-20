import * as T from 'three';
export const HALF=5;
export function wave(x,z,t,a){
const k=x*.76+z*.91-t*1.18+.59*Math.sin(z*.79-x*.22+t*.33);
const u=(Math.sin(k)+1)*.5;
return a*(1.05*u*u-.39+.18*Math.sin(x*1.78-z*1.3+t*1.37+.7*Math.sin(z*.76))+.075*Math.sin(z*3.4+x*2.2-t*1.76));
}
const surface=`
float height(vec2 p){
float k=p.x*.76+p.y*.91-time*1.18+.59*sin(p.y*.79-p.x*.22+time*.33);
float u=(sin(k)+1.)*.5;
return amp*(1.05*u*u-.39+.18*sin(p.x*1.78-p.y*1.3+time*1.37+.7*sin(p.y*.76))+.075*sin(p.y*3.4+p.x*2.2-time*1.76));
}`;
const common=`
uniform float time,amp,flash;uniform vec3 deep,litWater,foam,sun;varying vec3 pos;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.31,289.12)))*4375.712);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise(p)*.54+noise(p*2.04+8.)*.27+noise(p*4.07+3.)*.13+noise(p*8.2)*.06;}
`;
export function ocean(scene){
const uniforms={time:{value:0},amp:{value:.85},flash:{value:0},deep:{value:new T.Color('#093746')},litWater:{value:new T.Color('#45959a')},foam:{value:new T.Color('#d0e4dc')},sun:{value:new T.Color('#cadfd7')}};
const top=new T.PlaneGeometry(10,10,155,155);top.rotateX(-Math.PI/2);
const water=new T.ShaderMaterial({uniforms,vertexShader:common+surface+`
void main(){pos=position;pos.y=height(pos.xz);gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}`,fragmentShader:common+surface+`
void main(){vec2 p=pos.xz;
float h=pos.y;
vec2 texturePos=p*vec2(2.1,3.8)+vec2(-time*.21,time*.09);
float f=fb(texturePos);float detail=fb(texturePos*3.+f);
vec3 n=normalize(vec3(height(p-vec2(.033,0))-height(p+vec2(.033,0))+(f-.5)*.045,.066,height(p-vec2(0,.033))-height(p+vec2(0,.033))+(detail-.5)*.058));
vec3 L=normalize(vec3(-.5,.83,-.38));float slope=dot(n,L);
float b=clamp(.21+(1.-n.y)*.73+h*.31+(f-.5)*.37+(1.-slope)*.26,0.,1.);
vec3 col=mix(deep,litWater,b);
vec3 eye=normalize(cameraPosition-pos);float glint=pow(max(0.,dot(reflect(-L,n),eye)),24.);
col+=sun*(.30*glint+.12*pow(1.-max(0.,dot(n,eye)),3.));
float wake=exp(-pow((p.y-.15)/(.15+.13*max(0.,-p.x-1.)),2.))*smoothstep(-4.9,-3.2,p.x)*(1.-smoothstep(-2.2,-1.3,p.x));
float shore=1.-smoothstep(.76,1.46,length((p-vec2(-3.42,-2.55))*vec2(.88,1.)));
float bow=exp(-13.*abs(length((p-vec2(.15,.13))*vec2(.51,1.07))-1.))*smoothstep(.65,2.,p.x);
float crest=(h/max(amp,.05)-.40)*1.48+f*.78+(detail-.5)*.32;
float cap=smoothstep(.68,.98,crest)*smoothstep(.1,.8,amp);
float web=1.-smoothstep(.025,.19,abs(sin((f*2.7+detail*.45+p.x*.19+p.y*.23)*8.)));
float froth=clamp((cap+wake*.65+shore*.52+bow*.78)*(.23+.78*web)+smoothstep(.95,1.31,crest)*.70*amp,0.,.96);
float shadow=exp(-pow((p.x-.1)/2.1,4.)-pow((p.y-.20)/.83,4.));
col=mix(col,deep*.48,shadow*.68);col=mix(col,foam,froth);col+=flash*vec3(.21,.29,.34);
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});scene.add(new T.Mesh(top,water));
const xy=[],ix=[];
for(let face=0;face<4;face++){const base=xy.length/3;for(let i=0;i<=155;i++){const q=-HALF+10*i/155;const x=[q,HALF,-q,-HALF][face],z=[HALF,-q,-HALF,q][face];xy.push(x,0,z,x,-1.70,z);if(i){const j=base+i*2;ix.push(j-2,j-1,j,j,j-1,j+1)}}}
const walls=new T.BufferGeometry();walls.setAttribute('position',new T.Float32BufferAttribute(xy,3));walls.setIndex(ix);
const wallMat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:common+surface+`
void main(){pos=position;if(pos.y>-.1)pos.y=height(pos.xz);gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}`,fragmentShader:common+surface+`
void main(){float u=abs(pos.z)>4.999?pos.x:pos.z;float depth=height(pos.xz)-pos.y;float g=fb(vec2(u*2.2,pos.y*.95+time*.10));
vec3 c=mix(deep*.56,litWater*.89,clamp(exp(-depth*1.8)*.77+(g-.31)*.28,0.,1.));float beams=pow(.5+.5*sin(u*9.+g*9.+pos.y*1.4+time*.20),6.);c+=litWater*beams*.22*exp(-depth*1.2);
float line=exp(-depth*25.)*(.22+.6*g);c=mix(c,foam,line);if(abs(pos.x)>4.999)c*=.83;
// Small schools drift through the exposed water column.
float q=mod(u+5.+time*.15,2.5)-1.25;float row=mod(floor((u+5.+time*.15)/2.5),3.);
for(int i=0;i<5;i++){float j=float(i);vec2 fish=vec2(q-(j-2.)*.24,pos.y+.96+.18*sin(row*3.+1.)+.16*sin(j*2.3+row)+.1*sin(time*.7+j));float body=1.-smoothstep(.78,1.,length(fish/vec2(.088,.027)));float tail=step(.063,fish.x)*step(fish.x,.12)*step(abs(fish.y),(fish.x-.055)*.58);c=mix(c,litWater*.74,max(body,tail)*.72);}
float sand=-1.45+.055*sin(u*1.85)+.022*sin(u*5.);if(pos.y<sand)c=mix(vec3(.105,.085,.049),vec3(.28,.22,.124),clamp((pos.y+1.7)*3.5+noise(vec2(u,pos.y)*47.)*.35,0.,1.));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});scene.add(new T.Mesh(walls,wallMat));
for(const [y,h,s,c] of [[-1.75,.12,10.04,'#253638'],[-1.835,.05,10.08,'#b3955d'],[-1.928,.14,10.13,'#17282d']]){const m=new T.Mesh(new T.BoxGeometry(s,h,s),new T.MeshStandardMaterial({color:c}));m.position.y=y;scene.add(m)}
return uniforms}
