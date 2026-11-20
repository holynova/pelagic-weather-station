import * as THREE from 'three';
import { buildTerraceMountains, mountainFoot, ridgeProfilesTexture } from './terrace-mountains.js';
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

const bands = 7;
const breaks = [0, 0.144, 0.286, 0.416, 0.583, 0.718, 0.858, 1];
const heights = [2.03, 1.72, 1.39, 1.06, 0.73, 0.4, 0.09];
const PI = Math.PI;

function contour(x, s) {
  const bends = 0.34 * x + 1.01 * Math.sin(0.68 * x + s * 1.1) + 0.29 * Math.sin(1.21 * x - 0.45 + s * 3.8);
  const foot = mountainFoot(x);
  return foot + (5 - foot) * (s + 0.10 * Math.sin(PI * s) * bends);
}

function bankAt(x, s, phase) {
  const base = [0.17, 0.17, 0.16, 0.14][phase];
  return base + 0.018 * Math.sin(1.74 * x + 18 * s) + 0.008 * Math.sin(4.91 * x - 8 * s);
}

function leafMaterial(time) {
  const mat = standard({ side: THREE.DoubleSide, roughness: 0.78 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.stalkTime = time;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nattribute float flex;uniform float stalkTime;',
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec2 p = position.xz;
      #ifdef USE_INSTANCING
        p = (instanceMatrix * vec4(position, 1.)).xz;
      #endif
      float gust = stalkTime*1.66 - p.x*1.33 - p.y*.86;
      vec2 drift = flex * vec2(.043*sin(gust)+.015*sin(stalkTime*2.87+p.y*3.-p.x*1.72), .017*sin(gust+.8));
      #ifdef USE_INSTANCING
        vec2 along = instanceMatrix[0].xz, across = instanceMatrix[2].xz;
        drift = vec2(dot(along,drift)/dot(along,along), dot(across,drift)/dot(across,across));
      #endif
      transformed.xz += drift;
    `,
    );
  };
  return mat;
}

function waterMaterial(time) {
  const mat = standard({ metalness: 0.32, roughness: 0.2 });
  mat.ridgeProfiles = ridgeProfilesTexture();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.riceTime = time;
    shader.uniforms.ridgeProfiles = { value: mat.ridgeProfiles };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 fieldPos;',
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nfieldPos=position;',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 fieldPos;
      uniform float riceTime;
      uniform sampler2D ridgeProfiles;
      // Intersect the reflected ray with each crest. Refine x once for
      // the ridge's changing depth as the viewer orbits around the fields.
      float reflectedRidge(vec3 ray, float farRidge) {
        float distanceZ = mix(-3.48, -4.54, farRidge) - fieldPos.z;
        float t = distanceZ / ray.z;
        float x = fieldPos.x + ray.x * t;
        vec4 both = texture2D(ridgeProfiles, vec2(0.5 + x * 0.1, 0.5));
        vec2 profile = mix(both.rg, both.ba, farRidge);
        t = (profile.y * 4.0 - 5.0 - fieldPos.z) / ray.z;
        x = fieldPos.x + t * ray.x;
        both = texture2D(ridgeProfiles, vec2(0.5 + x * 0.1, 0.5));
        profile = mix(both.rg, both.ba, farRidge);
        float rayY = fieldPos.y + t * ray.y;
        float edge = profile.x * 6.0 - rayY;
        return smoothstep(-0.075, 0.14, edge) * (1.0 - smoothstep(4.86, 5.0, abs(x)))
          * smoothstep(0.0, 0.24, t) * smoothstep(1.70, 2.10, rayY);
      }`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 p = fieldPos.xz;
      float curl=sin(p.y*7.1+p.x*1.72+sin(p.x*2.6)*.66+riceTime*.59);
      float fine=sin(p.y*41.+p.x*6.+sin(p.x*3.6-p.y)*1.16+riceTime*1.02);
      float broken=smoothstep(-.28,.68,sin(p.x*12.3+p.y*4.+.8*sin(p.y*3.+riceTime*.38)));
      float sky=.5+.5*sin(.86*p.x-.71*p.y+sin(p.x*1.35)*.48);
      diffuseColor.rgb *= .93+.12*sky+.015*curl;
      vec3 towardEye = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
      vec3 waterNormal = normalize(vec3(.012*curl, 1., .013*fine + .009*curl));
      vec3 reflected = reflect(-towardEye, waterNormal);
      float fresnel = .18 + .53 * pow(1. - max(dot(towardEye, waterNormal), 0.), 2.);
      vec3 skyReflection = vec3(.36,.53,.55);
      if (reflected.z < -.045) {
        float farPeak = reflectedRidge(reflected, 1.);
        float nearPeak = reflectedRidge(reflected, 0.);
        skyReflection = mix(skyReflection, vec3(.112,.178,.193), farPeak);
        skyReflection = mix(skyReflection, vec3(.062,.115,.097), nearPeak);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, skyReflection, fresnel);
      diffuseColor.rgb += vec3(.035,.056,.061)*smoothstep(.72,.985,fine)*broken*(.45+.55*sky);
    `,
    );
  };
  return mat;
}

function frostMaterial() {
  const mat = standard({ roughness: 0.69 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec2 frostPos;',
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nfrostPos=position.xz;',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec2 frostPos;',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 p = frostPos;
      float contour = sin(.64*p.x+.26*p.y) * .68 + p.x * .19;
      float furrow = (p.y - contour) * 33.;
      float blade = sin(furrow + .21*sin(p.x*7.+p.y*.7));
      float band = smoothstep(.24,.97,blade) * (1.-smoothstep(.35,2.5,fwidth(furrow)));
      float crystal = sin(p.x*66.+p.y*32.) * cos(p.y*76.-p.x*22.);
      float antialias = 1.-smoothstep(.19,1.74,max(fwidth(p.x),fwidth(p.y))*60.);
      diffuseColor.rgb *= .93 + .075*band + .028*crystal*antialias;
    `,
    );
  };
  return mat;
}

function land(root, phase, time, mountainEdges) {
  const plots = surface(),
    rims = surface(),
    earth = surface();
  const front = [],
    left = [],
    right = [];
  const base = [0x709899, 0x4b6332, 0x8a7642, 0xbcc3ba].map(color)[phase];
  const mud = [0x5c4d38, 0x615638, 0x79664b, 0x6b675c].map(color)[phase];
  const green = [0x95a65b, 0x86a143, 0xbaab68, 0xcfd3c6].map(color)[phase];
  const grass = green.clone().lerp(color(0x7b795e), 0.33);
  const stone = [0x756c54, 0x746b52, 0x8d7c5c, 0x938f80].map(color)[phase];
  const waterCol = base.clone().lerp(color(0xacbcb5), 0.24);
  const tint = new THREE.Color();
  const soilMid = mud.clone().lerp(stone, 0.48),
    topMud = mud.clone().lerp(green, 0.19);
  const N = 178,
    crossSections = 18;
  for (let band = 0; band < bands; band++) {
    const y = heights[band],
      s0 = breaks[band],
      s1 = breaks[band + 1];
    const inside = [],
      bankRows = Array.from({ length: 7 }, () => []),
      faceRows = Array.from({ length: 5 }, () => []);
    for (let i = 0; i <= N; i++) {
      const x = -5 + (10 * i) / N;
      const b = bankAt(x, s1, phase),
        start = contour(x, s0),
        end = contour(x, s1),
        mid = end - b * 0.5;
      const wiggle = 0.007 * Math.sin(4.4 * x + band * 1.7) + 0.004 * Math.cos(10.7 * x - band * 0.6);
      const line = [];
      for (let j = 0; j <= crossSections; j++) {
        const q = j / crossSections,
          z = THREE.MathUtils.lerp(start, end - b, q);
        const shade = 0.84 + 0.16 * Math.sin(PI * q) ** 0.45;
        const mingle = 0.22 + 0.16 * Math.cos(x * 1.25 + z * 0.64) + 0.08 * Math.sin(x * 2 - z * 1.3);
        tint.copy(base);
        if (phase === 0) tint.lerp(waterCol, mingle);
        if (phase === 3)
          tint.lerp(mud, clamp(0.13 + 0.14 * Math.sin(2.93 * x + 1.28 * z) + 0.06 * Math.sin(6 * x - 3 * z)));
        const furrow = (z - contour(x, (s0 + s1) * 0.5)) * 32;
        const furrowHeight =
          (phase === 0 ? 0 : phase === 3 ? 0.015 : 0.007) *
          Math.sin(furrow + 0.24 * Math.sin(x * 5)) *
          Math.sin(PI * q);
        line.push(
          vertex(plots, x, y + furrowHeight, z, tint, shade * (1 + 0.035 * Math.sin(x * 3.2 - z * 1.53))),
        );
      }
      inside.push(line);
      // Rounded wet lip, narrow footpath, then the eroded outer shoulder.
      const sections = [
        [end - b - 0.016, y - 0.004, mud],
        [end - b + 0.004, y + 0.022, topMud],
        [end - b * 0.79, y + 0.063 + wiggle, grass],
        [mid, y + 0.073 + wiggle * 0.8, green],
        [end - b * 0.25, y + 0.067 + wiggle, green],
        [end - b * 0.065, y + 0.044 + wiggle, grass],
        [end, y + 0.006 + wiggle, topMud],
      ];
      sections.forEach(([z, h, c], j) =>
        bankRows[j].push(
          vertex(rims, x, h, z, c, 1 + 0.045 * Math.cos(4.3 * x + band) + 0.023 * Math.sin(x * 12 - band)),
        ),
      );
      if (band < bands - 1) {
        const low = heights[band + 1];
        const drop = y - low;
        const wall = [
          [end + 0.033, low - 0.005, mud],
          [end + 0.021, low + drop * 0.34 + wiggle * 0.8, soilMid],
          [end + 0.01, low + drop * 0.54 + wiggle, stone],
          [end + 0.009, low + drop * 0.6 + wiggle, soilMid],
          [end, y + 0.008 + wiggle, topMud],
        ];
        wall.forEach(([z, h, c], j) =>
          faceRows[j].push(
            vertex(
              earth,
              x,
              h,
              z,
              c,
              0.92 + 0.08 * Math.sin(x * 6 + band) + 0.036 * Math.sin(x * 19.1 + band),
            ),
          ),
        );
      }
      if (band === bands - 1) front.push([x, y + 0.006 + wiggle, end]);
      if (i === 0 || i === N) {
        const path = i === 0 ? left : right;
        path.push([x, y, start], [x, y, end - b - 0.016], ...sections.map(([z, h]) => [x, h, z]));
      }
    }
    for (let i = 1; i < inside.length; i++) {
      for (let j = 0; j < crossSections; j++) {
        const a = inside[i - 1][j],
          b = inside[i][j],
          c = inside[i - 1][j + 1],
          d = inside[i][j + 1];
        plots.indices.push(a, c, b, b, c, d);
      }
    }
    for (let j = 1; j < bankRows.length; j++) strip(rims, bankRows[j], bankRows[j - 1]);
    for (let j = 1; j < faceRows.length; j++)
      if (faceRows[j].length) strip(earth, faceRows[j], faceRows[j - 1]);
  }
  addSurface(
    root,
    plots,
    phase === 0 ? waterMaterial(time) : phase === 3 ? frostMaterial() : standard(),
    false,
  );
  addSurface(root, rims, standard());
  addSurface(root, earth, standard({ side: THREE.DoubleSide }));
  sideProfiles(
    root,
    [...mountainEdges, front, left, right.slice().reverse()],
    [
      [0, color(0x433b34)],
      [0.1, color(0x514339)],
      [0.13, color(0x645142)],
      [0.15, color(0x534438)],
      [0.38, color(0x715d48)],
      [0.41, color(0x8a7560)],
      [0.425, color(0x685744)],
      [0.66, mud.clone().multiplyScalar(0.87)],
      [0.73, mud.clone().lerp(stone, 0.35)],
      [0.75, mud.clone().multiplyScalar(0.88)],
      [1, mud],
    ],
    0.061,
  );
}

// Each blade has a narrow bright fold and a darker outer face.
function blade(data, x, y, z, angle, height, reach, width, base, tip, weight, droop = 0) {
  const headingX = Math.cos(angle),
    headingZ = Math.sin(angle);
  const root = vertex(data, x, y, z, base, 0.74, 0);
  let prev;
  for (let segment = 1; segment <= 5; segment++) {
    const u = segment / 6,
      curve = u * u * (0.82 + 0.18 * u);
    const twist = 0.47 * Math.sin(angle * 1.31) + 0.15;
    const theta = angle + twist * (u - 0.4);
    const acrossX = Math.sin(theta),
      acrossZ = -Math.cos(theta);
    const halfWidth = width * (0.33 + 0.91 * Math.sin(PI * u) ** 0.72) * (1 - 0.3 * u);
    const cx = x + headingX * reach * curve,
      cz = z + headingZ * reach * curve;
    const cy = y + height * (1.54 * u - 0.54 * u * u - droop * u * u * u);
    const flex = weight * u * u;
    const roll = width * 0.31 * Math.sin(theta + u * 2.2);
    const row = [
      vertex(data, cx + acrossX * halfWidth, cy + roll, cz + acrossZ * halfWidth, tip, 0.78 + 0.14 * u, flex),
      vertex(
        data,
        cx - headingX * halfWidth * 0.17,
        cy + halfWidth * 0.44,
        cz - headingZ * halfWidth * 0.17,
        tip,
        1.04 + 0.08 * u,
        flex,
      ),
      vertex(data, cx - acrossX * halfWidth, cy - roll, cz - acrossZ * halfWidth, tip, 0.73 + 0.1 * u, flex),
    ];
    if (prev) strip(data, row, prev);
    else data.indices.push(root, row[0], row[1], root, row[1], row[2]);
    prev = row;
  }
  const end = vertex(data, x + reach * headingX, y + height * (1 - droop), z + reach * headingZ, tip, 1.08, weight);
  data.indices.push(prev[0], end, prev[1], prev[1], end, prev[2]);
}

// A rice spikelet has two clasping glumes with a raised median ridge. Two
// offset rings turn the former flat diamond into a drooping, closed husk.
function husk(data, cx, cy, cz, ex, ey, ez, angle, grain, flex) {
  const sides = 6,
    neck = vertex(data, cx, cy, cz, grain, 0.86, flex);
  let last;
  for (const [u, radius] of [
    [0.34, 0.0045],
    [0.66, 0.0042],
  ]) {
    const row = [];
    for (let k = 0; k < sides; k++) {
      const v = angle + (2 * PI * k) / sides;
      const radiusAt = radius * (k % 3 === 0 ? 1.21 : 0.9);
      row.push(
        vertex(
          data,
          cx + (ex - cx) * u + Math.cos(v) * radiusAt,
          cy + (ey - cy) * u,
          cz + (ez - cz) * u + Math.sin(v) * radiusAt,
          grain,
          k % 3 === 0 ? 1.14 : 0.88 + 0.13 * u,
          flex + 0.023 * u,
        ),
      );
    }
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      if (last) data.indices.push(last[k], last[n], row[k], last[n], row[n], row[k]);
      else data.indices.push(neck, row[n], row[k]);
    }
    last = row;
  }
  const point = vertex(data, ex, ey, ez, grain, 0.87, flex + 0.023);
  for (let k = 0; k < sides; k++) data.indices.push(last[k], last[(k + 1) % sides], point);
}

function panicle(data, x, y, z, angle, h, stem, grain, random, fine) {
  const dx = Math.cos(angle),
    dz = Math.sin(angle),
    w = 0.0031;
  let prev;
  for (let j = 0; j <= 14; j++) {
    const q = j / 14,
      cx = x + dx * 0.094 * q * q,
      cz = z + dz * 0.094 * q * q;
    const cy = y + h * (0.81 + 0.33 * q - 0.31 * q * q);
    const a = vertex(data, cx + dz * w, cy, cz - dx * w, stem, 1, 0.67 + 0.28 * q);
    const b = vertex(data, cx - dz * w, cy, cz + dx * w, stem, 0.91, 0.67 + 0.28 * q);
    if (prev) data.indices.push(prev[0], a, prev[1], prev[1], a, b);
    prev = [a, b];
    if (!j || j % 2) continue;
    for (const side of [-1, 1]) {
      const len = 0.014 + 0.018 * Math.sin(q * 2.7) + 0.007 * random(),
        spread = (0.012 + 0.008 * random()) * side;
      const ex = cx + dx * .013 + dz * spread, ez = cz + dz * .013 - dx * spread;
      const flex = .72 + .255 * q;
      if (fine) {
        husk(data, cx, cy, cz, ex, cy - len, ez, angle + side * .39, grain, flex);
      } else {
        // In the wide view a spikelet is subpixel. Keep the pointed silhouette
        // and glume ridge; the close view restores both six-sided husk rings.
        const neck = vertex(data, cx, cy, cz, grain, .89, flex);
        const midX = (cx + ex) * .5, midZ = (cz + ez) * .5, midY = cy - len * .5;
        const left = vertex(data, midX - dz * .0048, midY, midZ + dx * .0048, grain, .87, flex + .011);
        const ridge = vertex(data, midX + dx * .003, midY, midZ + dz * .003, grain, 1.14, flex + .011);
        const right = vertex(data, midX + dz * .0048, midY, midZ - dx * .0048, grain, .91, flex + .011);
        const end = vertex(data, ex, cy - len, ez, grain, .89, flex + .023);
        data.indices.push(neck, left, ridge, neck, ridge, right, left, end, ridge, ridge, end, right);
      }
    }
  }
}

function planting(root, phase, time) {
  const paths = surface(), random = randomSequence(7339);
  const base = color([0x78934d, 0x3f7138, 0x92803a, 0x868372][phase]);
  const tip = color([0xa5c379, 0x94b747, 0xd8b95d, 0xd3d5bf][phase]);
  const pathTip = color([0xa7b568, 0x9db15b, 0xc0ae72, 0xe2e2d0][phase]);
  const straw = color(0xaf903f), grain = color(0xe6c47b);
  const mature = phase === 1 || phase === 2;
  const material = leafMaterial(time), transform = new THREE.Object3D();
  // Tillers share folded blade and seed geometry across the field. Vary each
  // hill's orientation, scale and tint without breaking the contour rows.
  const fineHeads = [], wideHeads = [];
  const variants = Array.from({ length: 5 }, (_, index) => {
    const data = surface(), fine = surface(), wide = surface(), rand = randomSequence(51989 + 1103 * index);
    const stems = [2, 4, 4, 3][phase], height = [0.086, 0.32, 0.308, 0.067][phase];
    for (let n = 0; n < stems; n++) {
      const heading = n * 2.4 + rand() * 0.7;
      const spread = mature ? .025 : .011;
      const x = spread * Math.cos(heading), z = spread * Math.sin(heading);
      const h = height * (.83 + .28 * rand());
      const blades = mature ? 3 : phase === 0 ? 2 : 1;
      for (let k = 0; k < blades; k++) {
        const angle = heading + k * 2.4 + .35 * rand();
        const reach = (mature ? [.175,.113,.058][k] : .036) * (.78 + rand() * .38);
        const width = [0.0064, 0.013, 0.0106, 0.0058][phase];
        const leafTip = base.clone().lerp(tip, .59 + .41 * rand());
        blade(data, x, 0, z, angle, h * (.86 + .11 * k), reach, width, base,
          leafTip, mature ? 1 : .24, mature ? [.33,.15,.04][k] : 0);
      }
      if (phase === 2 && (n === 0 || (n === 2 && index % 3 === 0))) {
        // The bowed panicle branches from a taller culm above the flag leaf.
        const y = h * .18;
        blade(data, x, 0, z, heading, h * 1.02, .006, .0035, base, straw, .7);
        const panicleSeed = 30791 * index + n + 81;
        panicle(fine, x, y, z, heading, h, straw, grain, randomSequence(panicleSeed), true);
        panicle(wide, x, y, z, heading, h, straw, grain, randomSequence(panicleSeed), false);
      }
    }
    return { parts: [data, wide, fine], instances: [] };
  });
  for (let b = 0; b < bands; b++) {
    const a = breaks[b],
      d = breaks[b + 1],
      level = heights[b];
    // Transplanting lines follow the local contour at regular intervals.
    const rows = Math.max(3, Math.ceil(((d - a) * 10) / 0.25));
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < 55; i++) {
        const x = -4.83 + i * 0.178 + (j % 2) * 0.038 + (random() - 0.5) * 0.04;
        const margin = mature ? .097 : .058;
        const lo = contour(x, a) + margin, hi = contour(x, d) - bankAt(x, d, phase) - margin;
        const z = lo + ((hi - lo) * (j + 0.45 + (random() - 0.5) * 0.19)) / rows;
        const vigour = (.83 + .26 * random()) * (.97 + .08 * Math.cos(x * 1.56 + z * 2));
        transform.position.set(x, level - .004, z);
        transform.rotation.y = random() * PI * 2;
        const width = .83 + .22 * random();
        transform.scale.set(width, vigour, width);
        transform.updateMatrix();
        const variant = variants[Math.floor(random() * variants.length)];
        variant.instances.push(transform.matrix.clone());
      }
    }
    for (let k = 0; k < 360; k++) {
      const x = random() * 9.96 - 4.98,
        s = contour(x, d),
        bw = bankAt(x, d, phase);
      const q = random(),
        z = s - bw * (q < 0.6 ? 0.1 + 0.18 * random() : 0.73 + 0.13 * random());
      const y = level + 0.052 + 0.007 * Math.sin(4.4 * x + b * 1.7);
      const lh = (phase === 3 ? 0.034 : 0.045) * (0.52 + random());
      for (let l = 0; l < 2; l++)
        blade(paths, x, y, z, random() * PI * 2, lh, 0.022 + 0.015 * random(), 0.0038, base, pathTip, 0.12);
    }
  }
  for (const { parts, instances } of variants) {
    const makeInstances = (data) => {
      const source = addSurface(root, data, material, false);
      source.removeFromParent();
      const hills = new THREE.InstancedMesh(source.geometry, material, instances.length);
      hills.receiveShadow = true;
      root.add(hills);
      return hills;
    };
    const hills = makeInstances(parts[0]);
    const tint = new THREE.Color();
    instances.forEach((matrix, i) => {
      hills.setMatrixAt(i, matrix);
      const light = .88 + .12 * random();
      hills.setColorAt(i, tint.setRGB(light, light, light * (.91 + .09 * random())));
    });
    if (phase === 2) {
      const wide = makeInstances(parts[1]), fine = makeInstances(parts[2]);
      for (const head of [wide, fine]) {
        head.instanceMatrix = hills.instanceMatrix;
        head.instanceColor = hills.instanceColor;
      }
      fine.visible = false;
      fineHeads.push(fine);
      wideHeads.push(wide);
    }
  }
  addSurface(root, paths, material, false);
  let close = false;
  return (zoom) => {
    const next = zoom > 2.2;
    if (next === close) return;
    close = next;
    fineHeads.forEach(mesh => { mesh.visible = close; });
    wideHeads.forEach(mesh => { mesh.visible = !close; });
  };
}

export function buildTerraces(root, phase) {
  const time = { value: 0 };
  const mountainEdges = buildTerraceMountains(root, phase);
  land(root, phase, time, mountainEdges);
  const updateDetail = planting(root, phase, time);
  return {
    focus: [0.4, 0.75, contour(0.4, 0.58)],
    groundAt(x, z) {
      const band = heights.findIndex((height, i) => z <= contour(x, breaks[i + 1]));
      return heights[band < 0 ? heights.length - 1 : band];
    },
    update(t, dt, camera) {
      time.value = t;
      updateDetail(camera.zoom);
    },
  };
}
