import * as THREE from 'three';
import { randomSequence } from './earth-mesh.js';

let pixels;
const resolution = 256,
  cells = 42;

// A seamless close-up plate of packed grains. R/G encode surface slope, B
// the mineral tint, A the occasional bright facet. Mipmaps average distant sand.
function quartzPlate() {
  const random = randomSequence(71193),
    seeds = [];
  for (let i = 0; i < cells * cells; i++) {
    const kind = random();
    seeds.push({
      x: 0.12 + 0.76 * random(),
      z: 0.12 + 0.76 * random(),
      stretch: 0.82 + random() * 0.37,
      tint:
        kind > 0.93 ? 0.16 + random() * 0.12 : kind < 0.22 ? 0.75 + random() * 0.14 : 0.35 + random() * 0.36,
      shine: kind < 0.13 ? 0.65 + random() * 0.35 : 0,
    });
  }
  const height = new Float32Array(resolution ** 2),
    out = new Uint8Array(resolution ** 2 * 4);
  for (let z = 0; z < resolution; z++)
    for (let x = 0; x < resolution; x++) {
      const u = (x / resolution) * cells,
        v = (z / resolution) * cells,
        ix = Math.floor(u),
        iz = Math.floor(v);
      let d = Infinity,
        second = Infinity,
        grain;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const gx = ix + i,
            gz = iz + j,
            s = seeds[((gx + cells) % cells) + cells * ((gz + cells) % cells)];
          const radius = ((gx + s.x - u) * s.stretch) ** 2 + ((gz + s.z - v) / s.stretch) ** 2;
          if (radius < d) {
            second = d;
            d = radius;
            grain = s;
          } else if (radius < second) {
            second = radius;
          }
        }
      const at = x + z * resolution;
      height[at] = Math.min(0.7, Math.sqrt(second) - Math.sqrt(d)) * (0.69 + 0.31 * grain.tint);
      out[at * 4 + 2] = Math.round(grain.tint * 255);
      out[at * 4 + 3] = Math.round(grain.shine * 255);
    }
  const get = (x, z) =>
    height[((x + resolution) % resolution) + ((z + resolution) % resolution) * resolution];
  for (let z = 0; z < resolution; z++)
    for (let x = 0; x < resolution; x++) {
      const at = (x + z * resolution) * 4;
      out[at] = THREE.MathUtils.clamp(128 + 240 * (get(x + 1, z) - get(x - 1, z)), 0, 255);
      out[at + 1] = THREE.MathUtils.clamp(128 + 240 * (get(x, z + 1) - get(x, z - 1)), 0, 255);
    }
  return out;
}
export function sandGrainTexture() {
  pixels ??= quartzPlate();
  const texture = new THREE.DataTexture(pixels, resolution, resolution);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
