import * as T from 'three';
import {seaTexture} from './sea-texture.js';
export const HALF=5;
const sin=Math.sin;
export function wave(x,z,t,amp){
 const a=.83*x+.91*z-1.16*t+.48*sin(.67*z-.36*x+.23*t)+.21*sin(1.14*z+.19*t);
 const b=-1.47*x+1.98*z-1.49*t+.56*sin(.94*x+.29*z-.12*t);
 const c=2.81*x+1.38*z-2.06*t+.58*sin(z*1.75-x*.62);
 return amp*(.66*sin(a+.53*sin(a-.56))+.236*sin(b+.28*sin(b))+.103*sin(c)+.046*sin(4.73*z-2.38*x-2.31*t)+.024*sin(6.60*x+4.21*z+2.79*t));
}
const waves=`
float height(vec2 p) {
 float x=p.x,z=p.y,t=time;
 float a=.83*x+.91*z-1.16*t+.48*sin(.67*z-.36*x+.23*t)+.21*sin(1.14*z+.19*t);
 float b=-1.47*x+1.98*z-1.49*t+.56*sin(.94*x+.29*z-.12*t);
 float c=2.81*x+1.38*z-2.06*t+.58*sin(z*1.75-x*.62);
 return amp*(.66*sin(a+.53*sin(a-.56))+.236*sin(b+.28*sin(b))+.103*sin(c)+.046*sin(4.73*z-2.38*x-2.31*t)+.024*sin(6.60*x+4.21*z+2.79*t));
}`;
const header=`
uniform float time,amp,flash,rain,sunset,inspection;
uniform vec3 deep,litWater,foam,sun;
uniform sampler2D grain;
varying vec3 pos;
`;
const vert=header+waves+`
void main(){pos=position;pos.y=height(position.xz);gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}
`;
const frag=header+waves+`
vec3 grainAt(vec2 q){return texture2D(grain,q).rgb;}
void main(){
 vec2 p=pos.xz;
 vec2 flow=vec2(-.38,-.27)*time;
 vec2 drift=p+.22*vec2(sin(p.y*1.31+time*.31),sin(p.x*1.62-time*.29));
 vec3 wide=grainAt(drift*.075+flow*.013);
 vec2 uv=(drift+vec2(wide.r-.5,wide.b-.5)*.29)*vec2(.215,.269)+flow*.052;
 vec3 lace=grainAt(uv);
 vec3 small=grainAt(uv*2.81+vec2(.017,-.009)*time);
 float he=pos.y,delta=.026;
 vec2 slope=vec2(height(p+vec2(delta,0))-height(p-vec2(delta,0)),height(p+vec2(0,delta))-height(p-vec2(0,delta)))/(2.*delta);
 vec2 ripple=(vec2(lace.r-small.r,lace.b-small.b)+.50*(wide.rb-.5))*(.14+.28*amp);
 vec3 n=normalize(vec3(-slope.x-ripple.x,1.,-slope.y-ripple.y));
 vec3 eye=normalize(cameraPosition-pos),refl=reflect(-eye,n);
 vec3 light=normalize(mix(vec3(-.44,.66,-.60),vec3(-.66,.22,-.72),sunset));
 float fres=pow(1.-max(0.,dot(n,eye)),3.0);
 float face=clamp(.28+.48*dot(n,light)+.23*he+.13*(wide.r-.5),0.,1.);
 vec3 base=mix(deep*.47,litWater*.64,face*.68);
 float halo=pow(max(dot(refl,light),0.),9.);
 vec3 sky=mix(vec3(.075,.135,.171),vec3(.37,.46,.52),smoothstep(-.35,.95,refl.y))*(.64+.36*wide.r);
 sky=mix(sky,mix(vec3(.37,.19,.20),vec3(.91,.51,.27),1.-smoothstep(.0,.83,abs(refl.y))),sunset*.91);
 vec3 col=mix(base,sky,.045+fres*.72+sunset*.14);
 float transmission=smoothstep(.15,.86,he/max(.10,amp))*(1.-max(dot(n,light),0.));
 col+=litWater*transmission*.63;
 float glint=pow(max(dot(refl,light),0.),95.);
 col+=sun*(glint*1.4+halo*.13)*(1.-rain*.38);
 col+=mix(vec3(.12,.19,.22),sun,sunset)*pow(max(0.,1.-abs(refl.y+.08)),13.)*.15;
 vec2 boat=p-vec2(.38,.44);
 float localShadow=exp(-pow(abs((boat.x+.09)/2.45),4.)-pow(abs((boat.y+.04)/1.13),4.));
 col*=1.-localShadow*.50;
 // Trailing Kelvin wake, bow pressure line, and recirculation around the reef.
 float rear=max(0.,-boat.x-1.65);
 float wakeLine=abs(abs(boat.y)-(.61+rear*.32));
 float wake=exp(-wakeLine*wakeLine/(.035+.024*rear))*smoothstep(.0,.74,rear)*exp(-rear*.30);
 float stern=exp(-pow(abs(boat.y)/(.25+rear*.15),2.))*smoothstep(.0,.65,rear)*exp(-rear*.60);
 float bow=exp(-10.*abs(length(boat*vec2(.415,.99))-1.))*smoothstep(.70,2.3,boat.x);
 float shore=1.-smoothstep(.69,1.50,length((p-vec2(-3.62,-1.45))*vec2(.88,1.03)));
 float breaker=he/max(amp,.08)*.89+.33*length(slope)+(.69-wide.r)*.76;
 float crest=smoothstep(.66,1.14,breaker)*smoothstep(.15,.85,amp);
 float streak=grainAt(vec2(drift.x*.070-drift.y*.055,drift.y*.32)+flow*.033).r;
 float density=clamp(crest*.91+wake*.57+stern*.64+shore*.75+bow*.73+(streak-.48)*.49+(wide.r-.5)*.26,0.,1.30);
 float filaments=1.-smoothstep(.035,.38,lace.g+small.g*.23);
 float microfoam=1.-smoothstep(.04,.40,small.g);
 float cells=filaments*(.32+.68*smoothstep(.32,.68,small.r))+.41*microfoam;
 float lather=smoothstep(.18,.87,density+(lace.r-.5)*.64+(small.r-.5)*.31);
 float fizz=lather*(.12+.62*cells+.24*small.r)+smoothstep(.96,1.35,density)*.37;
 col=mix(col,foam*(.78+.37*max(dot(n,light),0.)),clamp(fizz,0.,.97));
 // Grazing lighthouse beam and broken reflections from the deck lamps.
 vec2 fromTower=p-vec2(-3.62,-1.69);float towerRange=length(fromTower);
 vec2 beamDir=vec2(cos(time*.62),-sin(time*.62));
 float sweep=pow(max(0.,dot(normalize(fromTower+vec2(.001)),beamDir)),125.)*exp(-towerRange*.57);
 float deckGlint=exp(-2.4*abs(boat.x+.39)-1.8*abs(abs(boat.y)-.89));
 col+=vec3(1.,.58,.18)*(sweep*.28+deckGlint*.13)*(.22+small.r*.90)*(rain+.32);
 col+=flash*vec3(.22,.31,.39);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function ocean(scene){
 const uniforms={time:{value:0},amp:{value:1},rain:{value:1},sunset:{value:0},flash:{value:0},inspection:{value:0},grain:{value:seaTexture()},deep:{value:new T.Color('#092e43')},litWater:{value:new T.Color('#398b98')},foam:{value:new T.Color('#dae8e6')},sun:{value:new T.Color('#d3e2df')}};
 const grid=176,top=new T.PlaneGeometry(10,10,grid,grid);top.rotateX(-Math.PI/2);
 const surface=new T.Mesh(top,new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag}));scene.add(surface);
 const xy=[],indices=[];
 for(let face=0;face<4;face++){const start=xy.length/3;for(let i=0;i<=grid;i++){
   const q=-HALF+10*i/grid,x=[q,HALF,-q,-HALF][face],z=[HALF,-q,-HALF,q][face];xy.push(x,0,z,x,-1.985,z);
   if(i){const k=start+i*2;indices.push(k-2,k-1,k,k,k-1,k+1)}
 }}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xy,3));g.setIndex(indices);
 const wall=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.FrontSide,vertexShader:header+waves+`
 void main(){pos=position;if(pos.y>-.1)pos.y=height(pos.xz);gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}`,
 fragmentShader:header+waves+`
 void main(){
  float u=abs(pos.x)>4.999?pos.z:pos.x;
  float sandTop=-1.58+.064*sin(pos.x*.94+pos.z*1.17)+.040*cos(pos.z*2.42-pos.x*.45)+.015*sin(pos.x*10.+pos.z*3.);if(pos.y<sandTop+.003)discard;
  float depth=max(0.,height(pos.xz)-pos.y);
  vec3 broad=texture2D(grain,vec2(u*.092+time*.008,pos.y*.038-time*.01)).rgb;
  vec3 grit=texture2D(grain,vec2(u*.31+pos.y*.031,pos.y*.093)+vec2(time*.012)).rgb;
  float shaft=pow(max(0.,1.-abs(sin(u*6.1+broad.r*7.+pos.y*.60))),3.)*(.31+.69*grit.r);
  vec3 seaTint=mix(litWater,vec3(.055,.19,.22),sunset*.78);
  vec3 c=mix(vec3(.004,.023,.032),seaTint*.68,exp(-depth*1.49));
  c+=seaTint*(shaft*.40+grit.r*.045)*exp(-depth*.61);
  float lip=exp(-depth*22.)*(.16+broad.r*.36);c=mix(c,foam,lip);
  float fizz=(1.-smoothstep(.02,.15,grit.g))*exp(-depth*6.)*smoothstep(.1,.65,amp);c=mix(c,foam,fizz*.32);
  float alpha=clamp(.72+.14*exp(-depth*2.3)+shaft*.07,.69,.94);
  // On heavy crests, aerated water spills down the cut edge in broken filaments.
  float cap=smoothstep(.36,.81,height(pos.xz)/max(.08,amp))*smoothstep(.48,.95,amp);
  vec3 fall=texture2D(grain,vec2(u*.39+pos.y*.022,pos.y*.078+time*.073)).rgb;
  float channel=smoothstep(.31,.73,fall.r*.60+grit.b*.40);
  float reach=cap*(.23+channel*.95+pow(broad.r,3.)*.31);
  float fringe=cap*(1.-smoothstep(reach*.19,reach+.035,depth))*(.19+.52*channel+.29*(1.-smoothstep(.04,.24,fall.g)));
  c=mix(c,foam*.87,fringe*.79);alpha=mix(alpha,.97,fringe);alpha*=1.-.48*inspection;
  gl_FragColor=vec4(c,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`}));
 // Interior-facing surfaces close the far edge and attenuate light through the water volume.
 const innerWall=new T.Mesh(g,new T.ShaderMaterial({uniforms,side:T.BackSide,vertexShader:wall.material.vertexShader,
 fragmentShader:header+`void main(){vec3 c=mix(deep*.45,litWater*.23,clamp((pos.y+1.5)*.52,0.,1.));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}));
 scene.add(innerWall);
 const ceiling=new T.Mesh(top,new T.ShaderMaterial({uniforms,side:T.BackSide,vertexShader:vert,fragmentShader:header+`void main(){vec3 c=mix(deep*.76,litWater*.53,.40+.30*pos.y);gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}));
 scene.add(ceiling);wall.renderOrder=8;scene.add(wall);return uniforms;
}
