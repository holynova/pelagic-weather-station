import { MathUtils } from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

let seed = 19147;
const field = new SimplexNoise({
  random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  },
});
export const noise = (x, z) => field.noise(x, z);
const { smoothstep } = MathUtils;

function outcrop(u, v, center, along, width, length, skew, rough) {
  const s = (v - along) / length;
  const d = Math.hypot((u - center - skew * s - 0.22 * s * s) / width, s);
  const rim = d + rough;
  // A sloping apron joins a steeper, wave-cut lip and the old shelf above it.
  return (
    0.3 * (1 - smoothstep(rim, 0.76, 1.66)) +
    0.48 * (1 - smoothstep(rim, 0.7, 1.03)) +
    0.22 * (1 - smoothstep(rim, 0.16, 0.96))
  );
}

function basin(x, z) {
  const dx = x + 1.52,
    dz = z + 0.91;
  const across = 0.79 * dx + 0.61 * dz,
    along = 0.79 * dz - 0.61 * dx;
  return Math.hypot(across / 0.54, along / 1.05) + 0.15 * noise(1.4 * x, 1.4 * z);
}

export function poolLevel(x, z) {
  // The hollow's lip is continuous; its retained water cannot extend over the lip.
  return 0.15 - 1.8 * smoothstep(basin(x, z), 0.88, 1.25);
}

export function bedding(x, z) {
  return 0.79 * x + 0.61 * z + 0.29 * Math.sin(z * 0.94 + x * 0.19) + 0.16 * noise(x * 0.56 + 3, z * 0.56);
}

export function bench(x, z) {
  const u = 0.8 * x + 0.6 * z,
    v = -0.6 * x + 0.8 * z;
  const coast = noise(x * 0.61, z * 0.61);
  const rough = coast * 0.12 + noise(x * 1.87, z * 1.87) * 0.047;
  const main = 1.53 * outcrop(u, v, -2.23, -0.42, 1.82, 4.42, 0.94, rough);
  const toe = 0.74 * outcrop(u, v, -0.32, 1.56, 1.13, 2.36, -0.64, rough);
  const stack = 1.12 * outcrop(u, v, 1.37, -1.71, 0.83, 1.67, 0.4, rough);
  const spur = 0.76 * outcrop(u, v, 2.23, 1.5, 0.52, 1.28, -0.3, rough);
  const shoulder = 0.53 * outcrop(u, v, -4.2, 3.25, 1.11, 1.81, 0.43, rough);
  const mass = Math.max(main, toe, stack, spur, shoulder) + 0.19 * Math.min(main, toe);
  const exposed = smoothstep(mass, 0.12, 0.8);
  const stratum = bedding(x, z);
  // Individual beds pinch out along strike. The sharp edges occur at different
  // positions and spacings, instead of repeating a sawtooth across the whole tile.
  const seam = Math.sin(7.3 * stratum + 1.3 * Math.sin(stratum * 2.6) + v * 0.22);
  const fissure = Math.exp(-36 * Math.abs(seam) ** 2);
  const joint = Math.exp(-35 * noise(x * 0.54 + 7, z * 0.69) ** 2);
  const ledge =
    0.076 * Math.tanh(2 * seam) - 0.083 * fissure - 0.1 * joint * smoothstep(stratum + 0.67 * v, -2.5, 0.6);
  const ridges =
    0.09 * coast +
    0.058 * noise(2.3 * x, 2.3 * z) +
    0.025 * noise(5.6 * x, 5.6 * z) +
    0.009 * noise(11 * x, 11 * z);
  const floor = -0.53 - 0.26 * smoothstep(u, -3, 5.5) + 0.07 * coast + 0.07 * noise(x * 0.22, z * 0.22 - 7);
  const relief = floor + mass + exposed * (ledge + ridges);
  const hollow = basin(x, z);
  return MathUtils.lerp(relief, 0.005 + 0.08 * hollow + 0.03 * coast, 1 - smoothstep(hollow, 0.55, 1.04));
}
