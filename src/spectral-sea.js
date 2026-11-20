import { DataTexture, RGBAFormat, HalfFloatType, LinearFilter, RepeatWrapping, DataUtils } from 'three';
import { shortWaveHeight } from './sea-ripples.js';
import { SEA_WIDTH, METRES } from './depths.js';

// Distances are in scene units (4 m). The period exceeds the whole displayed cutaway.
const N = 128,
  MASK = N - 1,
  AREA = N * N;
const PERIOD = 29.75,
  TICK = 1 / 20,
  EDGE = 1.6;
const TAU = 2 * Math.PI,
  CELL = PERIOD / N,
  CHOP = 0.55;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const a = clamp01(x);
  return a * a * (3 - 2 * a);
};

export const spectralGLSL = `
uniform sampler2D specA;
uniform sampler2D specB;
uniform float specMix;
vec4 seaSample(vec2 p) {
  vec2 uv = p / ${PERIOD.toFixed(5)} + vec2(${(0.5 / N).toFixed(10)});
  return mix(texture2D(specA, uv), texture2D(specB, uv), specMix);
}
float seaEdge(vec2 p) {
  return smoothstep(0.0, ${EDGE.toFixed(4)}, ${(SEA_WIDTH / 2).toFixed(4)}-max(abs(p.x),abs(p.y)));
}
vec3 seaPoint(vec2 p, float waveAmplitude) {
  vec4 field = seaSample(p);
  vec2 displaced = p + field.gb * (waveAmplitude * seaEdge(p));
  return vec3(displaced.x, field.r * waveAmplitude, displaced.y);
}`;

function seededRandom() {
  let state = 67313;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) + 0.5) / 4294967296;
  };
}

// Directional swell mixed with a broader wind sea. k^-4 is the two-dimensional
// Phillips tail; each low-frequency cutoff sets a distinct characteristic length.
function makeSpectrum() {
  const random = seededRandom(),
    waves = [];
  let energy = 0;
  for (let z = 1 - N / 2; z < N / 2; z++) {
    for (let x = 1 - N / 2; x < N / 2; x++) {
      if (x === 0 && z === 0) continue;
      const length = Math.hypot(x, z),
        k = (length * TAU) / PERIOD;
      const dx = x / length,
        dz = z / length,
        along = dx * 0.8725 + dz * 0.4886;
      const cross = dx * 0.32 + dz * 0.9474;
      // Longer swell carries most of the variance. Shorter crossing wind waves
      // still break up each crest, while the normal map supplies capillary detail.
      const swell = 0.84 * Math.exp(-1.3 * (0.62 / k) ** 2) * Math.pow(Math.max(0, along), 10);
      const sea = 0.73 * Math.exp(-1.3 * (2.28 / k) ** 2) * Math.pow(Math.max(0, along), 2);
      const side = 0.1 * Math.exp(-1.3 * (1.2 / k) ** 2) * Math.pow(Math.max(0, cross), 6);
      const variance = ((swell + sea + side) * Math.exp(-0.06 * k * k)) / k ** 4;
      if (variance < 1e-8) continue;
      const magnitude = Math.sqrt(-2 * Math.log(random()) * variance);
      const pos = ((x & MASK) + (z & MASK) * N) * 4;
      const neg = ((-x & MASK) + (-z & MASK) * N) * 4;
      waves.push({
        pos,
        neg,
        dx: dx * CHOP,
        dz: dz * CHOP,
        magnitude,
        phase: random() * TAU,
        omega: Math.sqrt((9.81 / METRES) * k),
      });
      energy += 2 * magnitude * magnitude;
    }
  }
  const normalization = 0.409 / Math.sqrt(energy);
  for (const wave of waves) wave.magnitude *= normalization;
  return waves;
}

// Two complex inverse transforms in parallel. The first packs height + i*Dx,
// the second Dz. Fourier coefficients are pre-normalized to physical amplitude.
function inverseTransform() {
  const rev = new Uint16Array(N),
    ct = new Float32Array(N / 2),
    st = new Float32Array(N / 2);
  for (let i = 1; i < N; i++) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) * (N >> 1));
  for (let i = 0; i < N / 2; i++) {
    ct[i] = Math.cos((TAU * i) / N);
    st[i] = Math.sin((TAU * i) / N);
  }
  return function transform(buffer) {
    for (let axis = 0; axis < 2; axis++) {
      const stride = axis === 0 ? 4 : 4 * N,
        pitch = axis === 0 ? 4 * N : 4;
      for (let line = 0; line < N; line++) {
        const off = line * pitch;
        for (let i = 0; i < N; i++) {
          if (i >= rev[i]) continue;
          const a = off + i * stride,
            b = off + rev[i] * stride;
          for (let h = 0; h < 4; h++) {
            const tmp = buffer[a + h];
            buffer[a + h] = buffer[b + h];
            buffer[b + h] = tmp;
          }
        }
        for (let width = 2; width <= N; width *= 2) {
          const half = width >> 1,
            twiddleStep = N / width;
          for (let j = 0; j < half; j++) {
            const cr = ct[j * twiddleStep],
              si = st[j * twiddleStep];
            for (let i = j; i < N; i += width) {
              const a = off + i * stride,
                b = a + half * stride;
              for (let h = 0; h < 4; h += 2) {
                const br = buffer[b + h],
                  bi = buffer[b + h + 1],
                  r = cr * br - si * bi,
                  im = cr * bi + si * br;
                const ar = buffer[a + h],
                  ai = buffer[a + h + 1];
                buffer[a + h] = ar + r;
                buffer[a + h + 1] = ai + im;
                buffer[b + h] = ar - r;
                buffer[b + h + 1] = ai - im;
              }
            }
          }
        }
      }
    }
  };
}

function makeFrame() {
  const data = new Float32Array(AREA * 4),
    gpu = new Uint16Array(AREA * 4);
  const texture = new DataTexture(gpu, N, N, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return { data, gpu, texture };
}

export function createSpectralSea() {
  const waves = makeSpectrum(),
    inverse = inverseTransform(),
    bins = new Float32Array(AREA * 4);
  // Reuse half encodings. Quantization is below 2 mm at full storm strength.
  const half = new Uint16Array(16385);
  for (let i = 0; i < half.length; i++) half[i] = DataUtils.toHalfFloat((i - 8192) / 2048);
  const encode = (v) => half[Math.max(0, Math.min(16384, 8192 + Math.round(v * 2048)))];
  let a = makeFrame(),
    b = makeFrame(),
    tick = -Infinity,
    amplitude = 1,
    blend = 0;
  const uniforms = { specA: { value: a.texture }, specB: { value: b.texture }, specMix: { value: 0 } };

  function generate(frame, time, amp, predecessor) {
    bins.fill(0);
    for (const wave of waves) {
      const angle = wave.phase - wave.omega * time;
      const re = Math.cos(angle) * wave.magnitude,
        im = Math.sin(angle) * wave.magnitude;
      const p = wave.pos,
        q = wave.neg;
      bins[p] += re * (1 - wave.dx);
      bins[p + 1] += im * (1 - wave.dx);
      bins[q] += re * (1 + wave.dx);
      bins[q + 1] -= im * (1 + wave.dx);
      bins[p + 2] -= im * wave.dz;
      bins[p + 3] += re * wave.dz;
      bins[q + 2] -= im * wave.dz;
      bins[q + 3] -= re * wave.dz;
    }
    inverse(bins);
    const out = frame.data,
      gpu = frame.gpu,
      prior = predecessor?.data;
    const strength = smooth((amp - 0.18) / 0.78),
      derivative = amp / (2 * CELL);
    const driftX = (TICK * 0.22) / CELL,
      driftZ = (TICK * 0.12) / CELL;
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const i = (z * N + x) * 4,
          l = (z * N + ((x - 1) & MASK)) * 4,
          r = (z * N + ((x + 1) & MASK)) * 4;
        const d = (((z - 1) & MASK) * N + x) * 4,
          u = (((z + 1) & MASK) * N + x) * 4;
        const jxx = 1 + (bins[r + 1] - bins[l + 1]) * derivative;
        const jzz = 1 + (bins[u + 2] - bins[d + 2]) * derivative;
        const jxz = (bins[u + 1] - bins[d + 1]) * derivative,
          jzx = (bins[r + 2] - bins[l + 2]) * derivative;
        const jacobian = jxx * jzz - jxz * jzx;
        const breaking = smooth((0.64 - jacobian) / 0.42) * strength;
        let foam = breaking;
        if (prior) {
          const ld = (((z - 1) & MASK) * N + ((x - 1) & MASK)) * 4;
          const upstream =
            (prior[i + 3] * (1 - driftX) + prior[l + 3] * driftX) * (1 - driftZ) +
            (prior[d + 3] * (1 - driftX) + prior[ld + 3] * driftX) * driftZ;
          foam = Math.max(upstream * 0.947, breaking);
        }
        out[i] = bins[i];
        out[i + 1] = bins[i + 1];
        out[i + 2] = bins[i + 2];
        out[i + 3] = foam;
        gpu[i] = encode(out[i]);
        gpu[i + 1] = encode(out[i + 1]);
        gpu[i + 2] = encode(out[i + 2]);
        gpu[i + 3] = encode(foam);
      }
    frame.texture.needsUpdate = true;
  }

  let detailTime = 0;
  function update(t, amp) {
    detailTime = t;
    amplitude = amp;
    const newTick = Math.floor(t / TICK);
    if (newTick !== tick) {
      if (newTick > tick && newTick - tick <= 4) {
        // Slower display frames can span several fixed steps. Carry the foam
        // history through each one so a missed display frame never clears it.
        for (let step = tick + 1; step <= newTick; step++) {
          const swap = a;
          a = b;
          b = swap;
          generate(b, (step + 1) * TICK, amp, a);
        }
      } else {
        generate(a, newTick * TICK, amp, null);
        generate(b, (newTick + 1) * TICK, amp, a);
      }
      tick = newTick;
      uniforms.specA.value = a.texture;
      uniforms.specB.value = b.texture;
    }
    uniforms.specMix.value = blend = clamp01(t / TICK - newTick);
  }

  // Bilinear texture coordinates match seaSample, including its half-texel shift.
  function sample(x, z, channel) {
    const gx = x / CELL,
      gz = z / CELL,
      ix = Math.floor(gx),
      iz = Math.floor(gz),
      fx = gx - ix,
      fz = gz - iz;
    const row = (iz & MASK) * N,
      next = ((iz + 1) & MASK) * N,
      c0 = ix & MASK,
      c1 = (ix + 1) & MASK;
    const i = (row + c0) * 4 + channel,
      j = (row + c1) * 4 + channel,
      k = (next + c0) * 4 + channel,
      m = (next + c1) * 4 + channel;
    const aa = a.data,
      bb = b.data;
    const q0 = (aa[i] + (aa[j] - aa[i]) * fx) * (1 - fz) + (aa[k] + (aa[m] - aa[k]) * fx) * fz;
    const q1 = (bb[i] + (bb[j] - bb[i]) * fx) * (1 - fz) + (bb[k] + (bb[m] - bb[k]) * fx) * fz;
    return q0 + (q1 - q0) * blend;
  }

  const jets = new Float64Array(6);
  function displacementJet(x, z) {
    const gx = x / CELL,
      gz = z / CELL,
      ix = Math.floor(gx),
      iz = Math.floor(gz),
      fx = gx - ix,
      fz = gz - iz;
    const row = (iz & MASK) * N,
      next = ((iz + 1) & MASK) * N,
      c0 = ix & MASK,
      c1 = (ix + 1) & MASK;
    const i = (row + c0) * 4,
      j = (row + c1) * 4,
      k = (next + c0) * 4,
      m = (next + c1) * 4;
    const aa = a.data,
      bb = b.data;
    for (let c = 1; c <= 2; c++) {
      const q = aa[i + c] + blend * (bb[i + c] - aa[i + c]),
        r = aa[j + c] + blend * (bb[j + c] - aa[j + c]);
      const s = aa[k + c] + blend * (bb[k + c] - aa[k + c]),
        t = aa[m + c] + blend * (bb[m + c] - aa[m + c]);
      const near = q + fx * (r - q),
        far = s + fx * (t - s);
      jets[c - 1] = near + fz * (far - near);
      jets[c + 1] = ((r - q) * (1 - fz) + (t - s) * fz) / CELL;
      jets[c + 3] = (far - near) / CELL;
    }
  }

  // Invert the same horizontal deformation seen by the vertex shader. Newton
  // uses the exact local derivatives of the bilinearly filtered wave tile.
  function heightAt(x, z) {
    let u = x,
      v = z;
    for (let i = 0; i < 5; i++) {
      const xu = Math.abs(u),
        zv = Math.abs(v),
        f = clamp01((SEA_WIDTH / 2 - Math.max(xu, zv)) / EDGE);
      const scale = amplitude * f * f * (3 - 2 * f),
        deriv = (-amplitude * 6 * f * (1 - f)) / EDGE;
      const dsx = xu > zv ? deriv * Math.sign(u) : 0,
        dsz = xu <= zv ? deriv * Math.sign(v) : 0;
      displacementJet(u, v);
      const [dx, dz, duX, duZ, dvX, dvZ] = jets;
      const ex = u + scale * dx - x,
        ez = v + scale * dz - z;
      if (Math.abs(ex) + Math.abs(ez) < 0.0005) break;
      const xx = 1 + scale * duX + dx * dsx,
        xz = scale * dvX + dx * dsz;
      const zx = scale * duZ + dz * dsx,
        zz = 1 + scale * dvZ + dz * dsz;
      const det = xx * zz - xz * zx,
        safe = Math.max(0.12, det);
      const su = (zz * ex - xz * ez) / safe,
        sv = (xx * ez - zx * ex) / safe;
      const step = Math.min(1, 0.45 / Math.max(0.0001, Math.abs(su), Math.abs(sv)));
      u -= step * su;
      v -= step * sv;
    }
    return amplitude * sample(u, v, 0) + shortWaveHeight(x,z,detailTime,amplitude);
  }
  update(0, 1);
  return { uniforms, update, heightAt };
}
