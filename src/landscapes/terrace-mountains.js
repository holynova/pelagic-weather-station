import { addSurface, color, randomSequence, standard, surface, vertex } from './earth-mesh.js';
import { DataTexture, DoubleSide, LinearFilter, MathUtils, RGBAFormat } from 'three';

const plateau = 2.03;
const { lerp, smoothstep } = MathUtils;

// The highest paddy shares its back edge with the foot of the mountain.
// Two spurs reach toward the fields on either side of the open valley.
export function mountainFoot(x) {
  return -3.24 + 1.52 * bell((x + 3.4) / 1.78) + 1.35 * bell((x - 2.87) / 1.62) + 0.17 * Math.sin(1.3 * x);
}

function bell(x) {
  return Math.exp(-x * x);
}

function hash(x, z) {
  let n = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  const a = smoothstep(x - i, 0, 1), b = smoothstep(z - j, 0, 1);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

function elevation(x, q) {
  const farSpine = 0.80 + 0.069 * Math.sin(1.37 * x) + 0.042 * Math.sin(2.46 * x + 0.7) + 0.047 * (noise(x * 2.6, 9.71) - 0.5);
  const fractured = noise(4.3 * x, 1.5) - 0.5;
  const farHeight = 0.52 + 2.56 * bell((x + 2.48) / 1.32) + 1.84 * bell((x - 1.17) / 1.05)
    + 1.29 * bell((x - 3.96) / 0.92) + 0.30 * fractured + 0.24 * bell((x + 3.17) / 0.18);
  const far = farHeight * bell((q - farSpine) / (q < farSpine ? 0.25 : 0.185));
  const nearSpine = 0.36 + 0.11 * Math.sin(x * 1.16 + 1.36) + 0.038 * Math.sin(x * 2.67);
  const nearHeight = 0.32 + 1.28 * bell((x + 3.76) / 1.54) + 1.11 * bell((x - 2.75) / 1.64)
    + 0.37 * bell((x + 0.65) / 0.93);
  const near = nearHeight * bell((q - nearSpine) / (q < nearSpine ? 0.26 : 0.19));
  const toe = mountainFoot(x);
  const z = lerp(toe, -5, q);
  const broad = noise(x * 1.49 + 6.4, z * 2.0);
  const crags = noise(x * 4.5, z * 5.15) - 0.5;
  // Fold the drainage lines into the slope so their traces fork and converge.
  const stream = x * 2.06 + 1.8 * q + 2.2 * broad + 0.48 * Math.sin(x * 2.7 - 5.2 * q);
  const grooves = (1 - Math.abs(Math.sin(stream))) ** 5;
  const relief = far + near + 0.14 * q;
  const roughness = smoothstep(relief, 0.16, 1.6);
  const fault = x * 4.2 - 1.75 * z + 2.7 * broad;
  const spur = (1 - Math.abs(Math.sin(fault))) ** 1.5;
  const fold = smoothstep(far, 0.37, 1.77) * (0.4 + 0.6 * roughness);
  return plateau + smoothstep(q, 0, 0.17) * (
    relief * (0.94 + 0.13 * broad) +
    roughness * (0.25 * (broad - 0.5) + 0.25 * crags - 0.18 * grooves) + fold * (0.26 * spur - 0.11)
  );
}

// Each texel stores the height and actual z of both ridge crests at a single x.
export function ridgeProfilesTexture() {
  const width = 192, pixels = new Uint8Array(width * 4);
  for (let i = 0; i < width; i++) {
    const x = 10 * (i + 0.5) / width - 5, toe = mountainFoot(x);
    const peaks = [[0, 0], [0, 0]];
    for (let j = 0; j <= 72; j++) {
      const q = j / 72, h = elevation(x, q);
      const peak = peaks[q < 0.51 ? 0 : 1];
      if (h > peak[0]) { peak[0] = h; peak[1] = lerp(toe, -5, q); }
    }
    for (let k = 0; k < 2; k++) {
      pixels[4 * i + 2 * k] = Math.round(peaks[k][0] * 255 / 6);
      pixels[4 * i + 2 * k + 1] = Math.round((peaks[k][1] + 5) * 255 / 4);
    }
  }
  const map = new DataTexture(pixels, width, 1, RGBAFormat);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

const seasons = [
  ['#315847', '#708b63', '#a1a4a3', '#577e95', '#305d49', '#6c8a60'],
  ['#264f44', '#6e884f', '#939a98', '#4a7386', '#264f3e', '#6a8151'],
  ['#495f4c', '#a09765', '#a99d89', '#637784', '#526543', '#ac924e'],
  ['#536864', '#8d9a87', '#acb4b6', '#748e9e', '#586d65', '#a7b4a3'],
];

function crown(data, x, y, z, radius, height, tint, seed, pale) {
  const segments = 9;
  const rings = [[0.04, 0.38], [0.30, 0.91], [0.61, 1], [0.84, 0.67]];
  let prev;
  for (const [h, width] of rings) {
    const row = [];
    for (let k = 0; k < segments; k++) {
      const a = k * 2 * Math.PI / segments + seed + h * 0.35;
      const r = radius * width * (1 + 0.14 * Math.sin(3 * a + h * 4 + seed) + 0.075 * Math.cos(5 * a + seed));
      row.push(vertex(data, x + r * Math.cos(a), y + height * h + 0.19 * r * Math.cos(a * 3 + seed), z + r * Math.sin(a),
        tint, 0.66 + 0.30 * h + 0.12 * pale + 0.06 * Math.cos(a - seed)));
    }
    if (prev) for (let k = 0; k < segments; k++) {
      const n = (k + 1) % segments;
      data.indices.push(prev[k], row[k], prev[n], prev[n], row[k], row[n]);
    }
    prev = row;
  }
  const cap = vertex(data, x + radius * 0.14 * Math.cos(seed), y + height, z + radius * 0.14 * Math.sin(seed), tint, 1.04);
  for (let k = 0; k < segments; k++) data.indices.push(prev[k], cap, prev[(k + 1) % segments]);
}

export function buildTerraceMountains(root, phase) {
  const [shade, moss, rock, aerial, leaf, leafLight] = seasons[phase].map(color);
  const tint = shade.clone(), frost = color('#d4d9ce');
  const skin = surface(), wood = surface(), edges = [[], [], []];
  const nx = 242, nz = 96;
  for (let j = 0; j <= nz; j++) {
    const q = j / nz;
    for (let i = 0; i <= nx; i++) {
      const x = 10 * i / nx - 5, z = lerp(mountainFoot(x), -5, q);
      const h = elevation(x, q);
      const slopeZ = (elevation(x, q + 0.004) - elevation(x, q - 0.004)) / (0.008 * (5 + mountainFoot(x)));
      const grain = noise(11.4 * x + 8.1, z * 14.1);
      const patches = noise(x * 2.15, z * 2.77);
      const high = smoothstep(q + noise(x * 0.81, z) * 0.09, 0.45, 0.77);
      const minerals = smoothstep(Math.abs(slopeZ) + 1.6 * patches + 2.5 * high, 1.95, 4.1);
      const bedding = h * 12.1 + 2.65 * x + 3.9 * noise(1.7 * x, z * 2.2);
      const seams = (1 - Math.abs(Math.sin(bedding))) ** 2;
      const grove = smoothstep(noise(x * 1.52, z * 1.96) + 0.17 * grain - q * 0.23, 0.45, 0.70)
        * (1 - smoothstep(Math.abs(slopeZ), 1.4, 3.7));
      tint.copy(shade).lerp(moss, 0.14 + 0.69 * patches).lerp(leaf, grove * 0.70);
      tint.lerp(rock, minerals * (0.68 + 0.27 * grain));
      tint.lerp(aerial, high * (0.62 + 0.21 * grain));
      tint.multiplyScalar(1 - minerals * (0.22 * seams + 0.08 * (1 - patches)));
      if (phase === 3) {
        const snow = smoothstep(h + 0.48 * patches - 0.12 * Math.abs(slopeZ), 2.75, 4.22);
        tint.lerp(frost, snow * (0.61 + 0.28 * grain));
      }
      vertex(skin, x, h, z, tint, 0.91 + 0.12 * grain + 0.065 * patches);
      if (i && j) {
        const d = j * (nx + 1) + i, a = d - nx - 2;
        skin.indices.push(a, a + 1, d, a, d, d - 1);
      }
      if (j === nz) edges[0].push([x, h, z]);
      if (!i) edges[1].push([x, h, z]);
      if (i === nx) edges[2].push([x, h, z]);
    }
  }
  addSurface(root, skin, standard());
  // Dense islands of overlapping crowns follow sheltered benches. Open gullies
  // and exposed rock stay visible between the groves.
  const rand = randomSequence(49105);
  for (let i = 0; i < 4850; i++) {
    const x = -4.87 + 9.74 * rand(), q = 0.03 + rand() * 0.69;
    const toe = mountainFoot(x), z = lerp(toe, -5, q);
    const fine = noise(11.4 * x + 8.1, z * 14.1);
    const canopy = noise(x * 1.52, z * 1.96) + 0.17 * fine - q * 0.23;
    if (canopy < 0.56 + 0.09 * rand()) continue;
    const slope = Math.abs(elevation(x, q + 0.012) - elevation(x, q - 0.012)) / (0.024 * (5 + toe));
    if (slope > 2.9) continue;
    const size = (0.06 + 0.067 * rand()) * (1 - 0.48 * q);
    const h = size * (1.20 + 0.40 * rand());
    const y = elevation(x, q) - size * (0.39 + 0.20 * slope);
    const accent = noise(0.93 * x, z * 1.76) * 0.72 + 0.28 * rand();
    tint.copy(leaf).lerp(leafLight, phase === 2 ? accent * accent : accent * 0.67);
    tint.lerp(aerial, q * q * 0.45);
    const angle = rand() * 2 * Math.PI;
    crown(wood, x, y, z, size, h, tint, angle, accent);
    // Satellite sprays break up the normally rounded crown without covering
    // the exposed upper crags. They sit higher on sheltered lower slopes.
    if (q < .49 && slope < 1.95 && canopy > .66) {
      for (const side of [-1, 1]) {
        const az = angle + side * 1.12;
        const r = size * (.41 + .22 * rand());
        crown(wood, x + .64 * size * Math.cos(az), y + h * (.35 + .12 * rand()),
          z + .64 * size * Math.sin(az), r, h * (.52 + .18 * rand()), tint, az, accent);
      }
    }
  }
  addSurface(root, wood, standard({ side: DoubleSide }));
  return edges;
}
