import * as THREE from 'three';
import {
  randomSequence,
  surface,
  vertex,
  strip,
  addSurface,
  standard,
  color,
  clamp,
  sideProfiles,
} from './earth-mesh.js';

const TAU = Math.PI * 2;

function crest(x) {
  return 0.24 + 0.22 * x + 0.94 * Math.sin(x * 0.54 + 0.23) + 0.11 * Math.sin(1.31 * x - 0.2);
}

// A long convex windward slope joins a short lee slope at the brink.
function drift(d, windward, lee) {
  const q = d / (d < 0 ? windward : lee);
  return Math.exp(-Math.abs(q) - 0.24 * q * q);
}

function elevation(x, z) {
  const d = z - crest(x);
  const main = (1.65 + 0.57 * Math.cos(x * 0.44 - 0.34) + 0.22 * Math.sin(0.81 * x)) * drift(d, 2.9, 1.32);
  const far =
    (1.05 + 0.26 * Math.sin(x * 0.61)) * drift(z - (-3.76 + 0.55 * Math.cos(0.66 * x) - 0.2 * x), 1.8, 0.91);
  const front =
    (0.68 + 0.31 * Math.sin(x * 0.6 - 0.6)) *
    drift(z - (4.83 + 0.36 * x + 0.47 * Math.sin(0.61 * x)), 2.5, 0.89);
  const spurAxis = 2.75 - 0.31 * x + 0.43 * Math.sin(0.73 * x);
  const spur = 0.46 * Math.exp(-0.18 * (x + 1.44) ** 2) * drift(z - spurAxis, 0.94, 0.56);
  return (
    -0.29 +
    main +
    far +
    front +
    spur +
    0.09 * Math.sin(x * 0.64 - z * 0.83) +
    0.05 * Math.cos(z * 0.97 + x * 0.4)
  );
}

const tones = [
  ['#d69769', '#edc394', '#8f634f'],
  ['#ddb877', '#f7dba1', '#987a53'],
  ['#c17d52', '#f0b372', '#825543'],
  ['#85919c', '#b8b9af', '#5e686f'],
];

function sandMaterial(time, phase) {
  const mat = standard({ roughness: 0.94 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.sandClock = time;
    s.uniforms.noonHeat = { value: phase === 1 ? 1 : 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sandPos;');
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nsandPos = position;',
    );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 sandPos; uniform float sandClock, noonHeat;',
    );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 p = sandPos.xz;
      // Hot air refracts the short-wavelength ripple pattern, especially above the lee face.
      vec2 wavering = vec2(sin(p.x*5.4+p.y*9.3+sandClock*2.9),sin(p.x*7.8-p.y*5.9-sandClock*1.9));
      p += .012*noonHeat*wavering*(.55+.45*sin(p.y*2.1+sandClock*.47));
      float c = .24 + .22*p.x + .94*sin(.54*p.x+.23) + .11*sin(1.31*p.x-.2);
      float lee = smoothstep(0.,.35,p.y-c) * (1.-smoothstep(.65,2.2,p.y-c));
      float wrinkle = p.y*3.76 - p.x*.98 + .46*sin(p.x*1.28+p.y*.54)
                      + .19*sin(p.x*.84-p.y*2.41) + .093*sin(p.x*4.1+p.y);
      float ph = 6.283185*wrinkle;
      float second = 6.283185*(p.y*3.16-p.x*.88 + .30*sin(p.x*1.63+p.y*.76)
                         + .24*sin(p.x*.58-p.y*1.93));
      float switchField = smoothstep(-.34,.44,sin(p.x*1.46+p.y*.4)+.68*sin(p.x*.66-p.y*1.38));
      float packet = .67+.33*smoothstep(-.7,.73,sin(p.x*1.66-p.y*.84)+.48*sin(p.y*2.7));
      float fade = 1.-smoothstep(.85,3.,max(fwidth(ph),fwidth(second)));
      float ribA = sin(ph) + .24*sin(2.*ph+.7);
      float ribB = sin(second) + .20*sin(2.*second+.81);
      float pattern = mix(ribA,ribB,switchField)*packet*fade;
      float run = 15.*p.x - 1.7*(p.y-c) + 1.4*sin(p.x*2.3+p.y*.66) + .54*sin(p.x*6.);
      float lobe = pow(max(0.,cos(run)),3.);
      float tracks = lobe * smoothstep(-.22,.8,cos(2.2*p.x+p.y*.9)+.5*sin(6.1*p.x));
      float grain = fract(sin(dot(floor(p*155.),vec2(12.9898,78.233)))*43758.545);
      float grainFade = 1.-smoothstep(.15,1.7,max(fwidth(p.x),fwidth(p.y))*120.);
      float sandRelief = .0175*pattern*(1.-.85*lee) - .022*tracks*lee;
      diffuseColor.rgb *= 1.+.102*pattern*(1.-.82*lee) - .085*lee*tracks + (grain-.5)*.095*grainFade;
      float pulse = .5+.5*cos(sandClock*.64-p.y*2.);
      float sandfall = lee * tracks * smoothstep(.77,.99,pulse);
      diffuseColor.rgb += .022*sandfall;
    `,
    );
    // The ripple side facing the sun should move when the solar angle changes.
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
      vec3 acrossX = cross(sy, normal), acrossY = cross(normal, sx);
      float det = dot(sx, acrossX);
      vec3 grad = dFdx(sandRelief)*acrossX+dFdy(sandRelief)*acrossY;
      normal = normalize(abs(det)*normal - sign(det)*grad);
    `,
    );
  };
  return mat;
}

function airborne(root, phase, clock) {
  const random = randomSequence(1717);
  const count = [145, 100, 290, 225][phase];
  const positions = new Float32Array(count * 3);
  const opacity = new Float32Array(count);
  const driftData = Array.from({ length: count }, () => [
    random() * 9.5 - 4.75,
    random(),
    random(),
    random(),
  ]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('opacity', new THREE.BufferAttribute(opacity, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { tint: { value: color(['#ffdeb0', '#fff0b6', '#ffc07b', '#becddc'][phase]) }, clock },
    vertexShader: `
      attribute float opacity;
      varying float dustOpacity;
      void main() {
        dustOpacity = opacity;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = 1.65;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float dustOpacity;
      void main() {
        float edge = 1. - smoothstep(.16, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(tint, dustOpacity * .67 * edge);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const points = new THREE.Points(geometry, mat);
  points.frustumCulled = false;
  root.add(points);
  return (t) => {
    for (let k = 0; k < count; k++) {
      const [base, seed, mag, speed] = driftData[k];
      const q = (seed + t * (0.17 + 0.19 * speed)) % 1;
      opacity[k] = Math.min(1, q * 8, (1 - q) * 5);
      const x = base + 0.19 * q + 0.027 * Math.sin(TAU * q + seed * 5);
      const z = crest(x) - 0.025 + q * (0.75 + mag * 0.58);
      positions[3 * k] = x;
      positions[3 * k + 2] = z;
      positions[3 * k + 1] = elevation(x, z) + 0.011 + Math.sin(Math.PI * q) * (0.13 + mag * 0.37);
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.opacity.needsUpdate = true;
  };
}

export function buildDunes(root, phase) {
  const clock = { value: 0 },
    mesh = surface();
  const [sand, highlight, shadow] = tones[phase].map(color);
  const temp = new THREE.Color();
  // Rows run along the brink, preserving the sharp lip between both dune faces.
  const n = 116,
    intervals = 77;
  let prev;
  const left = [],
    right = [],
    back = [],
    front = [];
  for (let j = 0; j <= intervals * 2; j++) {
    const row = [];
    for (let i = 0; i <= n; i++) {
      const x = -5 + (10 * i) / n,
        c = crest(x);
      const z = j <= intervals ? -5 + ((c + 5) * j) / intervals : c + ((5 - c) * (j - intervals)) / intervals;
      const d = z - c,
        y = elevation(x, z);
      const shadowMix = 0.55 * Math.exp(-Math.abs(d - 0.45) / 1.12) * clamp(d * 6);
      temp
        .copy(sand)
        .lerp(shadow, shadowMix)
        .lerp(highlight, 0.22 * clamp((y - 0.2) / 2) + 0.14 * Math.exp(-Math.abs(d) * 4));
      const gain = 1 + 0.024 * Math.sin(x * 0.71 + z * 1.42) + 0.014 * Math.sin(x * 2.04 - z * 0.71);
      row.push(vertex(mesh, x, y, z, temp, gain));
      if (i === 0) left.push([x, y, z]);
      if (i === n) right.push([x, y, z]);
      if (j === 0) back.push([x, y, z]);
      if (j === intervals * 2) front.push([x, y, z]);
    }
    if (prev) strip(mesh, row, prev);
    prev = row;
  }
  addSurface(root, mesh, sandMaterial(clock, phase));
  sideProfiles(
    root,
    [front, right.slice().reverse(), back.slice().reverse(), left],
    [
      [0, shadow.clone().multiplyScalar(0.66)],
      [0.12, shadow.clone().multiplyScalar(0.8)],
      [0.138, sand.clone().multiplyScalar(0.64)],
      [0.16, shadow.clone().multiplyScalar(0.81)],
      [0.3, shadow.clone().lerp(sand, 0.32)],
      [0.33, shadow.clone().lerp(sand, 0.46)],
      [0.35, shadow.clone().lerp(sand, 0.28)],
      [0.61, sand.clone().multiplyScalar(0.78)],
      [0.625, sand.clone().multiplyScalar(0.83)],
      [0.65, sand.clone().multiplyScalar(0.76)],
      [1, sand],
    ],
  );
  const advance = airborne(root, phase, clock);
  advance(0);
  return {
    focus: [0.55, 1.46, crest(0.55)],
    update(t) {
      clock.value = t;
      advance(t);
    },
  };
}
