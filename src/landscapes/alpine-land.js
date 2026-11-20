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
  return {
    p: [],
    c: [],
    tri(a, b, d, ca, cb = ca, cd = ca) {
      this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
      this.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cd.r, cd.g, cd.b);
    },
    mesh(parent, options = {}) {
      if (!this.p.length) return;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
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
  const p = [],
    c = [],
    idx = [],
    step = 10 / n;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      let x = -5 + i * step,
        z = -5 + j * step,
        y = height(x, z),
        s = tint(x, y, z);
      p.push(x, y, z);
      c.push(s.r, s.g, s.b);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let a = j * (n + 1) + i,
        b = a + 1,
        d = a + n + 1;
      idx.push(a, d, b, b, d, d + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const surface = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }));
  surface.receiveShadow = true;
  surface.castShadow = true;
  root.add(surface);
  const side = triangles(),
    bands = 16;
  for (let edge = 0; edge < 4; edge++) {
    const sample = (i, j) => {
      let t = -5 + (10 * i) / n,
        x = [t, 5, -t, -5][edge],
        z = [-5, t, 5, -t][edge],
        top = height(x, z),
        f = j / bands,
        bed = Math.min(top, -0.05);
      let y =
        j === bands
          ? top
          : T.MathUtils.lerp(-1.1, bed, f) +
            0.03 * Math.sin(x * 1.8 + z * 0.8 + j * 0.5) * Math.sin(Math.PI * f);
      let vein = 0.85 + 0.2 * noise(t * 2.5, j * 0.93) + 0.1 * Math.sin(j * 3 + noise(t * 0.35, edge) * 2);
      let s = rock.clone().multiplyScalar(vein * (0.49 + 0.51 * f));
      if (j === bands) s.lerp(tint(x, top, z), 0.42);
      return [v3(x, y, z), s];
    };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < bands; j++) {
        const [a, ca] = sample(i, j),
          [b, cb] = sample(i + 1, j),
          [d, cd] = sample(i, j + 1),
          [e, ce] = sample(i + 1, j + 1);
        side.tri(a, d, b, ca, cd, cb);
        side.tri(b, d, e, cb, cd, ce);
      }
  }
  side.mesh(root);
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
  let rings = [],
    n = 7;
  for (let j = 0; j < 3; j++) {
    const rr = [0.85, 1, 0.56][j];
    rings.push(
      Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n + j * 0.16;
        return v3(
          p.x + Math.cos(a) * rx * rr * (0.8 + 0.25 * rnd()),
          p.y + ry * ([-0.24, 0.36, 0.83][j] + 0.17 * rnd()),
          p.z + Math.sin(a) * rz * rr * (0.85 + 0.22 * rnd()),
        );
      }),
    );
  }
  let top = v3(p.x, p.y + ry, p.z);
  for (let i = 0; i < n; i++) {
    let k = (i + 1) % n,
      sc = base.clone().multiplyScalar(0.84 + 0.24 * rnd());
    for (let j = 0; j < 2; j++) {
      batch.tri(rings[j][i], rings[j + 1][i], rings[j][k], sc);
      batch.tri(rings[j][k], rings[j + 1][i], rings[j + 1][k], sc);
    }
    batch.tri(rings[2][i], top, rings[2][k], sc);
  }
}
