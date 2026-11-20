// Radiance values are linear HDR. The water is tone-mapped once after its
// Fresnel reflection, sun lobe, water-column scattering and aerated foam mix.
export const surfaceVertex = `
varying vec2 materialPoint;
varying float whitecap;
varying vec3 waveNormal;
void main() {
  materialPoint=position.xz;
  vec4 swell=seaSample(materialPoint);
  vec2 xz=materialPoint+swell.gb*(amp*seaEdge(materialPoint));
  vec3 detail=windWave(xz,amp);
  pos=vec3(xz.x,swell.r*amp+detail.x,xz.y);
  whitecap=swell.a;
  const float d=.10;
  vec3 tx=seaPoint(materialPoint+vec2(d,0.),amp)-seaPoint(materialPoint-vec2(d,0.),amp);
  vec3 tz=seaPoint(materialPoint+vec2(0.,d),amp)-seaPoint(materialPoint-vec2(0.,d),amp);
  vec3 norm=cross(tz,tx);
  norm.xz-=norm.y*detail.yz;
  waveNormal=normalize(norm);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`;

export const surfaceFragment = `
uniform sampler2D facets, vesselMirror;
uniform mat4 mirrorProjection;
varying vec2 materialPoint;
varying float whitecap;
varying vec3 waveNormal;

vec2 windSlope(vec2 p) {
  const mat2 wind=mat2(.86,-.51,.51,.86);
  const mat2 crosswind=mat2(.58,-.815,.815,.58);
  vec2 a=wind*p,b=crosswind*p;
  vec2 r=texture2D(facets,a*.19-vec2(.064,.001)*time).rg-.5;
  vec2 s=texture2D(facets,b*.51-vec2(.106,.008)*time).rg-.5;
  // Inverse rotations transport both slope fields back into model space.
  return (r*wind+.63*s*crosswind)*(.22+.53*sqrt(amp));
}
// Each impact expands once and fades. The radius stays inside its jittered
// cell, so a ring never jumps to the neighbouring drop at the cell boundary.
vec2 rainSlope(vec2 p, float seed) {
  vec2 cell=floor(p), local=fract(p)-.5;
  vec3 hash=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973)+seed);
  hash+=dot(hash,hash.yxz+33.33);
  vec3 rnd=fract((hash.xxy+hash.yzz)*hash.zyx);
  vec2 delta=local-(rnd.xy-.5)*.17;
  float dist=length(delta);
  float age=fract(time*(.72+.3*rnd.y)+rnd.z);
  float ring=dist-(.025+age*.36);
  float band=exp(-ring*ring/.0014)*sin(ring*73.);
  float visible=1.-smoothstep(.07,.24,max(fwidth(p.x),fwidth(p.y)));
  return delta/max(dist,.018)*band*age*pow(1.-age,2.)*visible;
}
vec3 skyRadiance(vec3 r,vec3 L) {
  float h=clamp(r.y,0.,1.);
  float facing=max(0.,dot(r,L));
  // Sample a tilted cloud deck by direction so the reflected cloud openings
  // turn with the viewer and the changing wave faces.
  vec2 cloudUV=r.xz/(.33+abs(r.y))*vec2(.056,.034);
  float cloud=texture2D(grain,cloudUV+vec2(time*.00046,.23)).r;
  cloud=clamp((cloud-.30)*2.45,0.,1.);
  vec3 zenith=mix(vec3(.18,.42,.70),vec3(.078,.13,.182),rain);
  vec3 horizon=mix(vec3(1.22,1.58,1.70),vec3(.61,.81,.89),rain);
  zenith=mix(zenith,vec3(.28,.265,.43),sunset);
  horizon=mix(horizon,vec3(2.8,1.03,.46),sunset*(.40+.60*facing));
  vec3 sky=mix(horizon,zenith,pow(h,.55));
  vec3 darkCloud=mix(vec3(.59,.72,.81),vec3(.068,.097,.126),rain);
  darkCloud=mix(darkCloud,vec3(.46,.265,.29),sunset*.75);
  sky=mix(sky,darkCloud,cloud*(.24+.69*rain+.17*sunset));
  sky+=vec3(.89,1.,1.02)*pow(1.-cloud,2.2)*rain*.86;
  return sky*(1.+flash*1.75);
}
void main(){
  vec2 p=pos.xz;
  vec3 geom=normalize(waveNormal);
  if(geom.y<0.)geom=-geom;
  vec2 micro=windSlope(materialPoint);
  if(rain>.005)micro+=rain*.29*(rainSlope(p*2.85,.31)+rainSlope(p*4.87+.83,.64));
  vec3 N=normalize(geom+vec3(-micro.x,0.,-micro.y));
  vec3 V=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
  vec3 L=normalize(mix(vec3(-.46,.72,-.48),vec3(-.62,.245,-.745),sunset));
  vec3 R=reflect(-V,N);vec3 H=normalize(V+L);
  float nv=clamp(dot(N,V),.012,1.),nl=max(0.,dot(N,L)),nh=max(0.,dot(N,H));
  float F=.0204+.9796*pow(1.-nv,5.);
  vec3 sky=skyRadiance(R,L);
  // A downward reflection ray on a steep windward face meets a neighbouring
  // wave. Only upward rays see the luminous sky near the horizon.
  sky=mix(deep*.82+litWater*.12,sky,smoothstep(-.14,.10,R.y));
  vec4 projection=mirrorProjection*vec4(p.x+N.x*(.27+amp*.42),.0,p.y+N.z*(.27+amp*.42),1.);
  vec2 uv=projection.xy/projection.w*.5+.5;
  vec4 reflected=texture2D(vesselMirror,clamp(uv,.001,.999));
  float inFrame=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.);
  sky=mix(sky,reflected.rgb,reflected.a*inFrame);
  float lit=clamp(dot(geom,L),0.,1.);
  float high=smoothstep(-.36,.75,pos.y/max(amp,.08));
  float back=clamp(dot(V,-L)*.6+.4,0.,1.);
  vec3 body=mix(deep*.56,litWater*.41,.12+.57*lit);
  vec3 transmitted=mix(vec3(.02,.185,.175),vec3(.021,.125,.143),rain);
  body+=transmitted*(.24+.76*back)*high*clamp(.38+dot(geom.xz,-L.xz),.0,1.)*(.30+.75*amp);
  vec2 hull=p-vec2(.38,.44);
  float occlusion=exp(-pow(abs((hull.x+.10)/2.55),4.)-pow(abs(hull.y)/.94,4.));
  body*=1.-occlusion*.66;
  vec3 color=body*(1.-F)+sky*F;
  // GGX reflection of the finite solar disc. A slight roughness floor keeps
  // subpixel highlights stable when the viewer zooms back to the full slab.
  float rough=.115+.075*amp+.032*rain;
  float alpha2=pow(rough,4.);
  float denom=nh*nh*(alpha2-1.)+1.;
  float D=alpha2/(3.14159*denom*denom+.0000005);
  float vis=.5/max(.04,nl*sqrt(nv*nv*(1.-alpha2)+alpha2)+nv*sqrt(nl*nl*(1.-alpha2)+alpha2));
  float fh=.0204+.9796*pow(1.-max(.0,dot(V,H)),5.);
  color+=sun*min(9.,D*vis*fh*nl)*(1.95+1.3*sunset)*(1.-.96*rain);
  // Breaking crest history is carried by the simulation. The texture only
  // perforates that coverage and breaks its edges into drifting bubbles.
  vec2 drift=materialPoint-vec2(.17,.081)*time;
  vec3 broad=texture2D(grain,drift*.042).rgb;
  vec2 warped=drift+vec2(broad.r-.5,broad.b-.5)*.72;
  vec3 lace=texture2D(grain,warped*vec2(.132,.177)).rgb;
  vec3 fine=texture2D(grain,warped*.54+vec2(-time*.018,.017)).rgb;
  float rear=-hull.x-1.80, trail=max(rear,0.);
  float spread=.52+trail*.245;
  float breakup=(broad.r-.5)*(.24+.11*trail);
  float arms=exp(-pow((abs(hull.y)-spread-breakup)/(.11+.079*trail),2.));
  float prop=exp(-pow((hull.y+.15*sin(trail*2.5-time*1.1))/(.19+.13*trail),2.));
  float wake=smoothstep(-.20,.53,rear)*exp(-trail*.38)*(.41*arms+.66*prop);
  float bow=exp(-pow((length(hull*vec2(.414,1.03))-1.)/.15,2.))*smoothstep(.8,2.1,hull.x);
  float density=clamp(whitecap*1.28+wake+bow*.51,0.,1.);
  float cells=1.-smoothstep(.06,.44,lace.g+.12*fine.g);
  float pores=1.-smoothstep(.04,.36,fine.g);
  // Bubbles have a sunlit surface and a shaded rim. The top mip averages the
  // relief at full-tile distance; individual pockets emerge at deck level.
  float pocket=texture2D(grain,warped*.84+vec2(.004,-.007)*time).a;
  float mat=smoothstep(.045,.68,density+(lace.r-.52)*.51+(fine.r-.50)*.24);
  float fraction=clamp(mat*(.20+.59*cells+.18*pores)+smoothstep(.50,1.,density)*(.27+.20*fine.r),0.,.96);
  vec3 bubbles=mix(vec3(.58,.73,.74),vec3(.96,.99,.95),lit*.67+.24)*(1.-.19*rain);
  bubbles=mix(bubbles,bubbles*vec3(1.28,.88,.65),sunset*.73);
  bubbles*=.85+.23*pocket+.09*cells;
  color=mix(color,bubbles,fraction);
  color+=vec3(1.,.48,.12)*exp(-2.3*abs(hull.x+.35)-2.2*abs(abs(hull.y)-.8))*(.024+.065*rain)*fine.r;
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
