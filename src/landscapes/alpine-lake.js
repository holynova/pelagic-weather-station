import * as T from 'three';
import { v3, color, clamp, smooth, random, noise, fb, triangles, terrain, pebble } from './alpine-land.js';
import { alpineWater } from './alpine-water.js';
const waterY = 0.035;
// The crest is a folded chain of arêtes with short spurs draining into separate cirques.
const crests = [
  [
    [-5, -3.4, 2.3],
    [-4.22, -3.22, 2.44],
    [-3.48, -2.94, 3.65],
    [-3.26, -2.86, 3.51],
    [-2.9, -2.75, 3.8],
    [-2.12, -3.52, 2.78],
    [-1.73, -3.77, 3.04],
    [-1.37, -3.8, 3.72],
    [-1.14, -3.92, 4.14],
    [-0.81, -3.63, 3.71],
    [-0.37, -3.51, 3.51],
    [0.2, -3.58, 2.86],
    [0.82, -3.94, 3.22],
    [1.34, -3.85, 3.41],
    [1.67, -4.01, 3.22],
    [2.18, -4.49, 2.48],
    [2.8, -4.53, 2.38],
    [3.28, -4.75, 2.7],
    [4.09, -4.8, 2.26],
    [5, -4.98, 1.99],
  ],
  [
    [-2.9, -2.75, 3.8],
    [-2.76, -2.38, 3.32],
    [-2.9, -1.94, 2.75],
    [-2.73, -1.34, 2.12],
    [-2.98, -0.78, 1.12],
    [-2.69, -0.3, 0.43],
  ],
  [
    [-1.14, -3.92, 4.14],
    [-1.04, -3.26, 3.48],
    [-0.72, -2.92, 3.19],
    [-0.51, -2.1, 2.23],
    [-0.29, -1.73, 1.94],
    [-0.08, -1.12, 0.79],
    [0.19, -0.73, 0.38],
  ],
  [
    [1.34, -3.85, 3.41],
    [1.72, -3.27, 2.67],
    [1.66, -2.79, 2.26],
    [1.98, -2.4, 1.74],
    [2.05, -1.82, 1.07],
    [2.29, -1.47, 0.59],
  ],
  [
    [-4.99, -1.11, 1.94],
    [-4.72, -0.61, 1.76],
    [-4.44, -0.21, 1.43],
    [-4.14, 0.22, 0.88],
    [-4.13, 0.72, 0.41],
  ],
];
const segments = crests.flatMap((path, group) =>
  path.slice(1).map((b, i) => {
    const a = path[i],
      x = b[0] - a[0],
      z = b[1] - a[1];
    return { a, x, z, dh: b[2] - a[2], inv: 1 / (x * x + z * z), slope: group === 0 ? 1.38 : 1.24 };
  }),
);
function relief(x, z) {
  const warp = fb(x * 0.77 + 9, z * 0.77),
    qx = x + (warp - 0.5) * 0.47,
    qz = z + (fb(x * 0.84, z * 0.84 + 3) - 0.5) * 0.4;
  let peak = -8;
  for (const { a, x: dx, z: dz, dh, inv, slope } of segments) {
    const ox = qx - a[0],
      oz = qz - a[1],
      u = clamp((ox * dx + oz * dz) * inv);
    peak = Math.max(peak, a[2] + dh * u - Math.sqrt((ox - dx * u) ** 2 + (oz - dz * u) ** 2) * slope);
  }
  const high = smooth(0.52, 2.5, peak);
  // Directional fissures break the faces into buttresses and narrow, branching couloirs.
  const fold = qx * 2.5 - qz * 0.73 + (fb(qx * 0.86 + 2, qz * 0.82) - 0.5) * 2.45;
  const groove = 1 - Math.abs(2 * noise(fold * 1.48, qz * 0.72) - 1);
  const broken =
    0.22 * (1 - Math.abs(noise(qx * 3.5 + qz * 0.75, qz * 2.7) * 2 - 1)) +
    0.105 * (fb(qx * 6.2, qz * 5.2) - 0.46);
  const bedding = Math.sin(qx * 13.8 - qz * 7.1 + peak * 11.4 + warp * 3.1);
  const chip = Math.pow(0.5 + 0.5 * bedding, 7) * (0.024 + 0.037 * noise(qx * 5, qz * 5));
  const erosion = high * (0.48 * groove ** 3 + broken + chip);
  const apron = (fb(x * 1.2 - 6, z * 1.2 + 13) - 0.49) * 0.32;
  return Math.max(-0.77, peak - 0.09 - erosion + apron + (warp - 0.5) * 0.36);
}
function tree(batch, phase, rnd, larch, snowline) {
  const x = 0, y = 0, z = 0, h = 1;
  const trunk = color('#614d39'),
    lean = (rnd() - 0.5) * 0.07 * h;
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5, b = (i + 1) * 2 * Math.PI / 5;
    batch.tri(v3(.032 * Math.cos(a), 0, .032 * Math.sin(a)),
      v3(lean, .97, 0), v3(.032 * Math.cos(b), 0, .032 * Math.sin(b)), trunk);
  }
  const base = color(
    larch
      ? ['#729076', '#728654', '#c89146', '#859491'][phase]
      : ['#456b59', '#315b4b', '#435b48', '#536c69'][phase],
  );
  base.multiplyScalar(0.8 + 0.39 * rnd());
  const frost = color('#d6dfd8'),
    layers = larch ? 6 : 7,
    rad = (larch ? 0.31 : 0.34) + rnd() * 0.07,
    rotation = rnd() * Math.PI;
  for (let i = 0; i < layers; i++) {
    const f = i / layers,
      center = y + h * (0.15 + 0.77 * f),
      size = rad * (1 - f * 0.94),
      ax = x + lean * f;
    const rise = h * (0.23 - 0.09 * f),
      spin = rotation + i * 2.4,
      n = (larch ? 6 : 7) - (i === layers - 1 ? 2 : 0);
    for (let j = 0; j < n; j++) {
      const angle = spin + (j * 2 * Math.PI) / n,
        rr = size * (0.84 + 0.3 * rnd()),
        ex = Math.cos(angle),
        ez = Math.sin(angle),
        width = rr * (larch && phase === 3 ? 0.23 : 0.51);
      const tip = v3(ax + ex * rr, center - rise * (0.07 + 0.22 * rnd()), z + ez * rr),
        shade = base.clone().multiplyScalar(0.81 + 0.25 * rnd() + 0.14 * f),
        upper = shade.clone().multiplyScalar(1.15);
      const root = v3(ax, center + rise, z),
        tipShade = shade.clone().multiplyScalar(0.92);
      let previous;
      const snowy = phase === 3 || (phase === 0 && snowline && rnd() > 0.74);
      for (let station = 0; station < 5; station++) {
        const t = station / 4;
        const spine = root.clone().lerp(tip, t);
        spine.y += Math.sin(Math.PI * t) * rise * 0.13;
        const w = width * [0.035, 0.64, 1, 0.54, 0.025][station];
        const l = spine.clone(),
          r = spine.clone();
        l.x -= ez * w;
        l.z += ex * w;
        r.x += ez * w;
        r.z -= ex * w;
        // Paired drooping sprays leave a v-shaped notch between successive branch tips.
        l.y -= w * 0.39;
        r.y -= w * 0.48;
        l.x += ex * w * 0.35;
        l.z += ez * w * 0.35;
        r.x += ex * w * 0.35;
        r.z += ez * w * 0.35;
        if (station === 2 || station === 3) {
          for (const side of [-1, 1]) {
            const verge = side < 0 ? r : l;
            const fork = verge.clone().addScaledVector(v3(ex - ez * side, -0.46, ez + ex * side), w * 0.52);
            const heel = verge.clone().lerp(root, 0.32);
            batch.tri(heel, fork, spine, shade, upper, shade);
          }
        }
        if (previous) {
          const [pl, pc, pr] = previous;
          batch.tri(pl, pc, l, shade, upper, tipShade);
          batch.tri(l, pc, spine, tipShade, upper, upper);
          batch.tri(pc, pr, spine, upper, shade, upper);
          batch.tri(pr, r, spine, shade, tipShade, upper);
          if (snowy && station < 4) {
            const topA = pc.clone();
            topA.y += h * 0.009;
            const topB = spine.clone();
            topB.y += h * 0.008;
            const lp = pl.clone().lerp(pc, 0.28),
              ln = l.clone().lerp(spine, 0.26),
              rp = pr.clone().lerp(pc, 0.4),
              rn = r.clone().lerp(spine, 0.32);
            for (const pt of [lp, ln, rp, rn]) pt.y += h * 0.009;
            batch.tri(lp, topA, ln, frost);
            batch.tri(ln, topA, topB, frost);
            batch.tri(topA, rp, topB, frost);
            batch.tri(rp, rn, topB, frost);
          }
        }
        previous = [l, spine, r];
      }
    }
  }
}
function talusField(x, z) {
  const drape = x * 1.26 + z * 0.34 + 0.94 * fb(x * 0.89 + 10, z * 0.83 - 3);
  return smooth(0.55, 0.91, Math.abs(noise(drape * 1.84, z * 0.49) * 2 - 1));
}
function addRockGrain(mesh) {
  const m = mesh.material;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vRock;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRock=position;');
    shader.fragmentShader =
      'varying vec3 vRock;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec3 p=vRock;
 float bent=p.x*.68-p.z*.32+p.y*1.5+.10*sin(p.z*3.+p.x*1.5)+.026*sin(p.x*8.-p.z*6.);
 float exposed=smoothstep(.66,1.85,p.y)*(1.-smoothstep(.50,.82,diffuseColor.g));
 float seam=.45+.55*sin(bent*63.+.75*sin(bent*19.));
 float grain=fract(sin(dot(floor(p*64.),vec3(12.9898,78.233,45.164)))*43758.5453);
 diffuseColor.rgb*=1.+exposed*(.105*(grain-.5)-.20*smoothstep(.79,1.,seam));
 diffuseColor.rgb+=exposed*.020*smoothstep(.965,1.,sin(bent*29.+.53)) * vec3(.84,.91,1.);
 `,
      );
  };
}
export function buildLake(root, phase) {
  const rnd = random(34918),
    rock = color(['#696d6c', '#787d7b', '#797572', '#777e81'][phase]),
    shadow = color('#424e52'),
    snow = color(['#f0f0df', '#e1e4de', '#e4e2d4', '#e6eeed'][phase]),
    alp = color(['#899276', '#83905e', '#ad9865', '#adb8b2'][phase]),
    gravel = color('#8a8b7d');
  const tint = (x, y, z, sx, sz) => {
    let a = fb(x * 1.6, z * 1.6),
      slope = Math.hypot(sx, sz),
      c = rock.clone().lerp(shadow, clamp(0.22 + a * 0.3 + sx * 0.1));
    const strata = Math.sin(x * 8 - z * 5 + y * 17 + (a - 0.5) * 4);
    c.multiplyScalar(0.72 + 0.5 * a + 0.13 * strata);
    const debris = talusField(x, z) * smooth(0.1, 0.5, y) * (1 - smooth(1.65, 2.6, y));
    c.lerp(gravel, 0.53 * debris);
    if (y < 1.65) c.lerp(alp, clamp((1.65 - y) * 1.1) * smooth(2.0, 0.64, slope) * (0.6 + 0.3 * a));
    if (y < 0.22) c.lerp(gravel, 0.62 * smooth(0.22, 0.02, y));
    const limit = [1.52, 2.66, 2.34, 0.13][phase];
    let snowAmount = smooth(-0.22, 0.18, y - limit + (a - 0.49) * 1.65 - (slope - 1.05) * 1.28 - sx * 0.16);
    return c.lerp(snow.clone().multiplyScalar(0.89 + 0.12 * a), snowAmount * 0.97);
  };
  const mountains = terrain(root, relief, tint, rock, 300);
  addRockGrain(mountains);
  const particleCanopy = [];
  const groves = new Map(), talus = triangles();
  const transform = new T.Object3D();
  // Seed groves first, then thin their outer edge into shoreline and high-elevation saplings.
  for (let i = 0; i < 470; i++) {
    let cx = rnd() * 9.8 - 4.9,
      cz = rnd() * 9.8 - 4.9,
      cy = relief(cx, cz);
    if (cy < -0.06 || cy > 1.47 || fb(cx * 0.788 + 13, cz * 0.788 + 2) < 0.34) continue;
    const count = 6 + Math.floor(rnd() * 13),
      spread = 0.23 + rnd() * 0.43,
      kind = rnd();
    for (let k = 0; k < count; k++) {
      const angle = rnd() * 2 * Math.PI,
        r = Math.sqrt(rnd()) * spread,
        x = cx + Math.cos(angle) * r,
        z = cz + Math.sin(angle) * r;
      if (Math.abs(x) > 4.93 || Math.abs(z) > 4.93) continue;
      const y = relief(x, z);
      if (
        y < waterY + 0.015 ||
        y > 1.61 ||
        Math.abs(relief(x + 0.09, z) - y) > 0.185 ||
        Math.abs(relief(x, z + 0.09) - y) > 0.185
      )
        continue;
      if (talusField(x, z) > 0.78 && rnd() < 0.86) continue;
      const h = (0.2 + rnd() * 0.27 + 0.095 * (1 - r / spread)) * (1 - 0.21 * y);
      if (k % 3 === 0) particleCanopy.push([x, y + h * 0.83, z]);
      const variant = random(67321 + i * 391 + k * 73);
      const larch = kind + 0.26 * (rnd() - 0.5) > 0.65;
      const snowline = phase === 0 && y > 1.18;
      const shape = Math.floor(variant() * 3);
      const key = shape + (larch ? 3 : 0) + (snowline ? 6 : 0);
      if (!groves.has(key)) groves.set(key, { larch, snowline, instances: [] });
      transform.rotation.y = variant() * Math.PI * 2;
      const breadth = h * (0.92 + 0.18 * variant());
      transform.scale.set(breadth, h * 1.15, breadth);
      transform.position.set(x, y - 0.018, z);
      transform.updateMatrix();
      groves.get(key).instances.push(transform.matrix.clone());
    }
  }
  // Crowns share their fine branch geometry. Rotation, width and height vary
  // independently so even dense groups have an uneven, layered silhouette.
  for (const [key, { larch, snowline, instances }] of groves) {
    const branches = triangles();
    tree(branches, phase, random(57321 + key * 137), larch, snowline);
    const source = branches.mesh(root);
    source.removeFromParent();
    const canopy = new T.InstancedMesh(source.geometry, source.material, instances.length);
    instances.forEach((matrix, i) => canopy.setMatrixAt(i, matrix));
    canopy.castShadow = canopy.receiveShadow = true;
    root.add(canopy);
  }
  for (let i = 0; i < 5300; i++) {
    const x = rnd() * 9.93 - 4.965,
      z = rnd() * 9.93 - 4.965,
      y = relief(x, z);
    if (y < -0.054 || y > 2.35) continue;
    const band = talusField(x, z),
      shore = y < 0.19;
    if (!shore && (band < 0.4 || rnd() > band * 0.92)) continue;
    const sz = 0.015 + rnd() ** 3 * (shore ? 0.068 : 0.085);
    pebble(
      talus,
      v3(x, y - 0.014, z),
      sz * 1.25,
      sz * 0.74,
      sz,
      rock
        .clone()
        .lerp(gravel, 0.28 + 0.61 * rnd())
        .multiplyScalar(0.76 + 0.45 * rnd()),
      rnd,
    );
  }
  talus.mesh(root);
  // Open cut faces expose the body of water wherever the shore intersects the edge.
  const faces = triangles(),
    deep = color(phase === 3 ? '#315965' : '#112d3c'),
    light = color(phase === 3 ? '#a7cbd0' : '#376f76');
  for (let edge = 0; edge < 4; edge++) {
    let at = (i) => {
      let d = -5 + i / 12,
        x = [d, 5, -d, -5][edge],
        z = [-5, d, 5, -d][edge];
      return v3(x, Math.min(waterY, relief(x, z)), z);
    };
    for (let i = 0; i < 120; i++) {
      let a = at(i),
        b = at(i + 1),
        ta = a.clone(),
        tb = b.clone();
      ta.y = tb.y = waterY;
      if (a.y === waterY && b.y === waterY) continue;
      faces.tri(a, ta, b, deep, light, deep);
      faces.tri(b, ta, tb, deep, light, light);
    }
  }
  faces.mesh(root, { roughness: 0.45 });
  const setWater = alpineWater(root, phase, waterY, relief),
    floes = [];
  if (phase === 0) {
    const ice = color('#e0eeeb'),
      rim = color('#a7cdd1');
    for (let i = 0; i < 11; i++) {
      let x, z;
      do {
        x = -3 + rnd() * 7;
        z = -0.7 + rnd() * 4.7;
      } while (relief(x, z) > -0.25);
      const b = triangles(),
        n = 5 + Math.floor(rnd() * 5),
        radius = 0.085 + rnd() * 0.16,
        vertices = [];
      for (let j = 0; j < n; j++) {
        let a = (j / n) * 6.283,
          rr = radius * (0.75 + 0.3 * rnd());
        vertices.push(v3(Math.cos(a) * rr, 0.017, Math.sin(a) * rr * 0.7));
      }
      // A chipped shoulder and a submerged blue toe give each drifting slab
      // its thickness. Fine, milky cleavage planes stay attached as it turns.
      const center = v3(radius * 0.07, 0.021, -radius * 0.04);
      for (let j = 0; j < n; j++) {
        const p = vertices[j],
          q = vertices[(j + 1) % n];
        const centerEdge = p.clone().lerp(q, 0.46);
        centerEdge.multiplyScalar(0.983);
        centerEdge.y = 0.0178;
        const crown = p.clone().multiplyScalar(0.91);
        crown.y = 0.021 + 0.002 * Math.sin(j * 2.3);
        const next = q.clone().multiplyScalar(0.91);
        next.y = 0.021 + 0.002 * Math.sin(((j + 1) % n) * 2.3);
        const bottom = p.clone().multiplyScalar(0.97);
        bottom.y = -0.0134 + 0.0016 * Math.sin(j);
        const nextBottom = q.clone().multiplyScalar(0.97);
        nextBottom.y = -0.0134 + 0.0016 * Math.sin((j + 1) % n);
        const edgeTint = ice.clone().lerp(rim, 0.17 + 0.12 * Math.sin(j * 1.4));
        const toe = rim.clone().multiplyScalar(0.74);
        b.tri(center, next, crown, ice, edgeTint, ice);
        b.tri(crown, next, centerEdge, ice, edgeTint, edgeTint);
        b.tri(crown, centerEdge, p, ice, edgeTint, rim);
        b.tri(centerEdge, next, q, edgeTint, ice, rim);
        b.tri(p, centerEdge, bottom, rim, edgeTint, toe);
        b.tri(bottom, centerEdge, nextBottom, toe, edgeTint, toe);
        b.tri(centerEdge, q, nextBottom, edgeTint, rim, toe);
        if (j % 4 === 0) {
          const start = crown.clone().lerp(center, 0.47),
            bend = crown.clone().lerp(center, 0.24);
          start.y = bend.y = 0.0247;
          bend.x += radius * 0.028;
          const end = crown.clone();
          end.y = 0.0247;
          const side = v3(-bend.z + start.z, 0, bend.x - start.x)
            .normalize()
            .multiplyScalar(radius * 0.012);
          b.tri(start, bend.clone().add(side), bend, rim);
          b.tri(bend, bend.clone().add(side), end, rim);
        }
      }
      const mesh = b.mesh(root);
      mesh.position.set(x, waterY + 0.008, z);
      floes.push({ mesh, x, z, seed: rnd() * 9 });
    }
  }
  if (phase === 3) {
    const splits = triangles(),
      dark = color('#689096'),
      white = color('#c6dcdb');
    function crack(x, z, angle, len, width, depth) {
      for (let i = 0; i < len; i++) {
        let a = v3(x, waterY + 0.007, z);
        angle += (rnd() - 0.5) * 0.72;
        let dist = 0.15 + rnd() * 0.27;
        x += Math.cos(angle) * dist;
        z += Math.sin(angle) * dist;
        if (Math.abs(x) > 4.94 || Math.abs(z) > 4.94 || relief(x, z) > waterY) break;
        let b = v3(x, a.y, z),
          off = v3(-Math.sin(angle) * width, 0, Math.cos(angle) * width);
        splits.tri(a, b, b.clone().add(off), dark);
        splits.tri(a, b.clone().add(off), a.clone().add(off), white, dark, white);
        if (depth && i > 1 && rnd() < 0.22)
          crack(
            x,
            z,
            angle + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6),
            3 + Math.floor(rnd() * 4),
            width * 0.55,
            depth - 1,
          );
      }
    }
    crack(4.65, 3, -2.55, 24, 0.016, 2);
    crack(-1.8, 4.75, -1.04, 19, 0.013, 2);
    crack(3.5, -1.1, 2.42, 14, 0.013, 1);
    splits.mesh(root);
  }
  return {
    focus: [0, 0.8, -0.4],
    particleCanopy,
    groundAt: (x, z) => Math.max(waterY, relief(x, z)),
    update(t) {
      setWater(t);
      for (const f of floes) {
        f.mesh.rotation.y = t * 0.037 * Math.sin(f.seed) + f.seed;
        f.mesh.position.x = f.x + 0.036 * Math.sin(t * 0.17 + f.seed);
        f.mesh.position.z = f.z + 0.021 * Math.sin(t * 0.14 + f.seed);
      }
    },
  };
}
