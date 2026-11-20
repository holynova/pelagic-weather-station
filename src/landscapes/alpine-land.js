import * as T from 'three';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => {
  let u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const v3 = (x, y, z) => new T.Vector3(x, y, z);
export const color = (s) => new T.Color(s);
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function hash(x, z) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise(x, z) {
  let i = Math.floor(x),
    j = Math.floor(z),
    a = smooth(0, 1, x - i),
    b = smooth(0, 1, z - j);
  return (
    (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) +
    (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
  );
}
export const fb = (x, z) =>
  noise(x, z) * 0.52 +
  noise(x * 2.1 + 9, z * 2.1) * 0.27 +
  noise(x * 4.4, z * 4.4 + 7) * 0.14 +
  noise(x * 9.2, z * 9.2) * 0.07;
export function triangles() {
  let p = new Float32Array(2304),
    c = new Float32Array(2304),
    used = 0;
  function place(v, tint) {
    p[used] = v.x;
    c[used++] = tint.r;
    p[used] = v.y;
    c[used++] = tint.g;
    p[used] = v.z;
    c[used++] = tint.b;
  }
  return {
    tri(a, b, d, ca, cb = ca, cd = ca) {
      if (used + 9 > p.length) {
        const pos = new Float32Array(p.length * 2),
          col = new Float32Array(c.length * 2);
        pos.set(p);
        col.set(c);
        p = pos;
        c = col;
      }
      place(a, ca);
      place(b, cb);
      place(d, cd);
    },
    mesh(parent, options = {}) {
      if (!used) return;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(p.slice(0, used), 3));
      g.setAttribute('color', new T.BufferAttribute(c.slice(0, used), 3));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const m = new T.Mesh(
        g,
        new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          side: T.DoubleSide,
          ...options,
        }),
      );
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    },
  };
}
export function terrain(root, height, tint, rock, n = 100) {
  const row = n + 1,
    count = row * row,
    step = 10 / n;
  const p = new Float32Array(count * 3),
    c = new Float32Array(count * 3);
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const k = 3 * (j * row + i),
        x = -5 + i * step,
        z = -5 + j * step;
      p[k] = x;
      p[k + 1] = height(x, z);
      p[k + 2] = z;
    }
  const idx = new (count > 65535 ? Uint32Array : Uint16Array)(n * n * 6);
  let cursor = 0;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const v = j * row + i,
        k = v * 3;
      const x0 = Math.max(i - 1, 0),
        x1 = Math.min(i + 1, n),
        z0 = Math.max(j - 1, 0),
        z1 = Math.min(j + 1, n);
      const dx = (p[3 * (j * row + x1) + 1] - p[3 * (j * row + x0) + 1]) / ((x1 - x0) * step);
      const dz = (p[3 * (z1 * row + i) + 1] - p[3 * (z0 * row + i) + 1]) / ((z1 - z0) * step);
      tint(p[k], p[k + 1], p[k + 2], dx, dz).toArray(c, k);
      if (i < n && j < n) {
        idx.set([v, v + row, v + 1, v + 1, v + row, v + row + 1], cursor);
        cursor += 6;
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const surface = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }));
  surface.receiveShadow = surface.castShadow = true;
  root.add(surface);
  // Sample cut strata against the exact boundary vertices, including bedding planes
  // above lake level. Layer height varies with its neighbour rather than stair-stepping.
  const bands = 32,
    sideP = [],
    sideC = [],
    sideIndex = [];
  for (let edge = 0; edge < 4; edge++)
    for (let i = 0; i <= n; i++) {
      const vi = [i, i * row + n, n * row + n - i, (n - i) * row][edge] * 3,
        top = p[vi + 1];
      for (let j = 0; j <= bands; j++) {
        const f = j / bands,
          x = p[vi],
          z = p[vi + 2],
          t = i * step;
        const bend = 0.044 * Math.sin(Math.PI * f) * Math.sin(t * 1.62 + edge * 0.93 + f * 5.4);
        const y = -1.1 + (top + 1.1) * f + bend * Math.min(1, (top + 1.1) / 0.4);
        const slip = 0.035 * Math.sin(x * 1.8 + z * 0.78) + 0.012 * noise(t * 3.5, f * 7.5);
        const seam = 0.5 + 0.5 * Math.cos((y + slip) * 59);
        const mineral = 0.71 + 0.21 * noise(t * 3.4, y * 9.6) + 0.2 * f - 0.1 * seam ** 5;
        const sc = rock.clone().multiplyScalar(mineral);
        if (j === bands) sc.lerp(new T.Color().fromArray(c, vi), 0.55);
        const a = sideP.length / 3;
        sideP.push(x, y, z);
        sideC.push(sc.r, sc.g, sc.b);
        if (i && j) {
          const prev = a - bands - 1;
          sideIndex.push(prev - 1, prev, a - 1, a - 1, prev, a);
        }
      }
    }
  const sg = new T.BufferGeometry();
  sg.setAttribute('position', new T.Float32BufferAttribute(sideP, 3));
  sg.setAttribute('color', new T.Float32BufferAttribute(sideC, 3));
  sg.setIndex(sideIndex);
  sg.computeVertexNormals();
  const wall = new T.Mesh(
    sg,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: T.DoubleSide }),
  );
  wall.receiveShadow = true;
  root.add(wall);
  return surface;
}
export function taper(batch, points, radii, bark, rnd, sides = 9, grain = 0.12) {
  const rings = [],
    tangent = v3(0, 0, 0),
    u = v3(0, 0, 0),
    v = v3(0, 0, 0);
  const ridges = Array.from({ length: sides }, () => 1 + rnd() * grain);
  for (let i = 0; i < points.length; i++) {
    tangent.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
    u.crossVectors(tangent, Math.abs(tangent.z) > 0.85 ? v3(1, 0, 0) : v3(0, 0, 1)).normalize();
    v.crossVectors(tangent, u);
    rings.push(
      ridges.map((ridge, k) => {
        let a = (k * Math.PI * 2) / sides,
          r = radii[i] * ridge;
        return points[i]
          .clone()
          .addScaledVector(u, Math.cos(a) * r)
          .addScaledVector(v, Math.sin(a) * r);
      }),
    );
  }
  for (let k = 0; k < sides; k++) {
    let l = (k + 1) % sides,
      base = bark.clone().multiplyScalar(0.78 + 0.32 * rnd());
    for (let i = 1; i < rings.length; i++) {
      let a = rings[i - 1][k],
        b = rings[i - 1][l],
        c = rings[i][k],
        d = rings[i][l],
        shade = base.clone().multiplyScalar(0.91 + 0.16 * rnd());
      batch.tri(a, b, c, shade);
      batch.tri(b, d, c, shade);
    }
  }
}
export function pebble(batch, p, rx, ry, rz, base, rnd) {
  // Slightly offset cross-sections describe a weathered stone with coherent
  // fractures. Adjacent rings share the same azimuthal fault.
  const n = 14,
    rings = [],
    bevels = [
      [-0.27, 0.76],
      [-0.09, 0.94],
      [0.17, 1],
      [0.42, 0.9],
      [0.65, 0.75],
      [0.83, 0.51],
    ];
  const angle = rnd() * Math.PI,
    fault = Array.from({ length: n }, () => 0.83 + 0.24 * rnd());
  const lift = Array.from({ length: n }, () => rnd() * 0.15 - 0.075);
  const tilt = (rnd() - 0.5) * 0.31;
  for (const [h, r] of bevels) {
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = angle + (i * Math.PI * 2) / n + 0.035 * h;
      const rr = r * fault[i] * (0.97 + 0.027 * Math.sin(i * 3 + h * 5));
      ring.push(
        v3(
          p.x + rx * (Math.cos(a) * rr + tilt * h),
          p.y + ry * (h + lift[i] * r),
          p.z + rz * Math.sin(a) * rr,
        ),
      );
    }
    rings.push(ring);
  }
  const top = v3(p.x + rx * tilt, p.y + ry * 0.92, p.z);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    for (let j = 1; j < rings.length; j++) {
      const shade = base
        .clone()
        .multiplyScalar(0.8 + (0.15 * j) / bevels.length + 0.13 * fault[i] + 0.04 * Math.sin(i * 1.7 + j));
      batch.tri(rings[j - 1][i], rings[j][i], rings[j - 1][k], shade);
      batch.tri(rings[j - 1][k], rings[j][i], rings[j][k], shade);
    }
    batch.tri(rings.at(-1)[i], top, rings.at(-1)[k], base);
  }
}
