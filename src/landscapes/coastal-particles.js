import { Color } from 'three';
import { randomSequence } from './earth-mesh.js';
import { ripples } from './tidal-water.js';
import { particleBank } from '../windborne.js';

// Extract possible launch sites directly from the rendered reef. Each is on a
// contour between two different bed elevations, and points back toward open water.
export function tidalSpindrift(root, phase, clock, waterLevel, bed, n, retained) {
  const rnd = randomSequence(10737);
  const sites = [];
  const stride = n + 1;
  for (let j = 5; j < n - 5; j += 4) {
    for (let i = 5; i < n - 5; i += 4) {
      const k = j * stride + i;
      const y = bed[k];
      if (y < -.5 || y > .75 || retained[k] > -.35) continue;
      const dx = bed[k - 2] - bed[k + 2];
      const dz = bed[k - 2 * stride] - bed[k + 2 * stride];
      const length = Math.hypot(dx, dz);
      if (length < .022) continue;
      sites.push([10 * i / n - 5, y, 10 * j / n - 5, dx / length, dz / length]);
    }
  }
  if (!sites.length) return;
  let site, phaseOffset;
  particleBank(root, 'Tidal swash and airborne spray', 7600, (i) => {
    if (i % 8 === 0) {
      site = sites[Math.floor(rnd() * sites.length)];
      phaseOffset = rnd();
    }
    return {
      origin: site.slice(0, 3),
      seed: [phaseOffset, rnd(), rnd(), rnd()],
      path: [site[3], site[4], i % 8 < 4 ? 1 : 0, rnd()],
    };
  }, { clock, level: waterLevel, energy: { value: [.94, .62, .36, .83][phase] } },
  'uniform float clock,level,energy;' + ripples, `
    float actual = level + seaHeight(p.xz, clock);
    float activeBand = 1. - smoothstep(.04,.15,abs(actual-position.y));
    float pulse = .5+.5*sin(clock*1.55+dot(p.xz,vec2(.86,1.37))+.55*sin(p.z*.9-clock*.37));
    float u = fract(clock*(.40+.21*energy)+seed.x+.12*seed.z);
    vec2 tangent = vec2(-path.y,path.x);
    p.xz += tangent*(seed.y-.5)*(.10+.24*u);
    kind = path.z;
    if(kind>.5){
      // Foam rafts detach at the contact line and spread into the channel.
      p.xz += path.xy*(.064+(.15+.39*path.w)*u);
      p.y = level + seaHeight(p.xz,clock) + .015;
      diameter = (.052+.095*seed.z)*(.62+.6*u);
    }else{
      p.xz += path.xy*(.02+u*(.025+.25*seed.w));
      p.y = max(actual,position.y)+.018+4.*u*(1.-u)*(.05+.30*path.w)*energy;
      diameter = .017+.043*seed.z;
    }
    alpha = activeBand * (.41+.56*pulse) * sin(3.14159*u) * (.48+.37*energy);
    tint = mix(vec3(.59,.78,.75),vec3(.97,1.,.95),path.w);
  `, `
    if(kind>.5){
      float angle=atan(uv.y,uv.x)+spin;
      float rag=d+.12*sin(angle*3.+spin)+.09*sin(angle*5.-spin);
      coverage=(1.-smoothstep(.56,1.,rag))*(.42+.53*smoothstep(.30,.66,rag));
    }
  `);
}

export function aeolianParticles(root, phase, clock, crest, elevation) {
  const rnd = randomSequence(73113);
  const wind = [.57,.30,.82,1.0][phase];
  let x, z, packet;
  const colors = ['#ffd49d','#fce3ae','#ffb467','#aebfd4'];
  particleBank(root, 'Crest streamers and saltating grains', [2900,2300,4100,4800][phase], (i) => {
    if (i % 14 === 0) {
      x = -4.75 + 9.15 * rnd();
      const ridge = rnd() < .77 ? crest(x) : -3.76+.55*Math.cos(.66*x)-.2*x;
      z = ridge - rnd() * .20;
      packet = rnd();
    }
    const bx = x + .25*(rnd()-.5), bz = z + .16*(rnd()-.5);
    const plume = i % 14 > 10;
    const dx = (.12+.28*rnd())*wind;
    const dz = (.51+1.11*rnd())*(.62+.66*wind)*(plume ? 1.28 : 1.);
    return {
      origin: [bx,elevation(bx,bz),bz],
      seed: [packet,rnd(),rnd(),rnd()],
      path: [dx,dz,elevation(bx+dx,bz+dz),plume ? 1 : 0],
    };
  }, { clock, wind: { value: wind }, sandTint: { value: new Color(colors[phase]) } },
  'uniform float clock,wind; uniform vec3 sandTint;', `
    float u=fract(clock*(.33+.28*wind)+seed.x+.22*seed.z);
    float gust=.5+.5*sin(position.x*1.31-clock*.92+.75*sin(position.x*.83-clock*.34));
    kind=path.w;
    p.xz+=path.xy*u;
    p.x+=.064*sin(6.*u+seed.w*5.)*u;
    p.y=mix(position.y,path.z,u)+.016+4.*u*(1.-u)*(.11+.38*seed.w)*(.6+wind*.6);
    if(kind>.5){
      p.y+=.36*u*gust;
      diameter=(.13+.31*u)*(.75+.55*seed.w);
      alpha=.22*gust;
    }else{
      p.y+=abs(sin(7.3*u))*.035;
      diameter=.012+.028*seed.y;
      alpha=.88*(.27+.73*gust);
    }
    alpha*=sin(3.14159*u);
    tint=sandTint*(.74+.63*seed.z);
  `, `
    if(kind>.5){
      float a=atan(uv.y,uv.x)+spin;
      float edge=d*(1.+.19*sin(3.*a+spin)+.1*sin(6.*a));
      coverage=pow(max(0.,1.-edge),1.6);
    }
  `);
}
