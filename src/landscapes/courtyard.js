import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const unitBox = new THREE.BoxGeometry();
const unitBall = new THREE.SphereGeometry(1, 20, 14);
const quat = new THREE.Quaternion();
function randomSource(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function tone(hex, factor) {
  return new THREE.Color(hex).multiplyScalar(factor);
}
function mineralTexture() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4),
    rng = randomSource(597);
  const field = Array.from({ length: 16 * 16 }, rng);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = x / 16,
        b = y / 16,
        u = Math.floor(a),
        v = Math.floor(b);
      const at = (i, j) => field[(i % 16) + (j % 16) * 16];
      const f = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(at(u, v), at(u + 1, v), a - u),
        THREE.MathUtils.lerp(at(u, v + 1), at(u + 1, v + 1), a - u),
        b - v,
      );
      const c = 210 + 23 * f + 18 * rng(),
        k = (y * n + x) * 4;
      pixels[k] = c;
      pixels[k + 1] = c;
      pixels[k + 2] = c;
      pixels[k + 3] = 255;
    }
  const tex = new THREE.DataTexture(pixels, n, n);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Bake static architectural pieces into a handful of material draws. Vertex colour retains the
// individual firing colours of the tiles and the hand-laid courses of the stonework.
function workshop(group, materials) {
  const batches = new Map(),
    transform = new THREE.Matrix4(),
    white = new THREE.Color('white');
  function piece(key, shape, position, scale, color, rotation) {
    let g = shape.clone();
    if (g.index) {
      const indexed = g;
      g = g.toNonIndexed();
      indexed.dispose();
    }
    transform.compose(position, rotation || quat.identity(), scale);
    g.applyMatrix4(transform);
    const count = g.attributes.position.count,
      tint = color || white,
      colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(g);
  }
  function box(x, y, z, w, h, d, c, key = 'solid', ry = 0) {
    // Shallow chamfers catch the overhead light on timber mullions and
    // worn paving. Keep the sliced foundation square beneath the courtyard.
    const radius = y > -0.015 ? Math.min(w, h, d) * 0.14 : 0;
    const beveled =
      radius > 0
        ? new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, key === 'stone' ? 0.013 : 0.007))
        : null;
    piece(
      key,
      beveled || unitBox,
      V(x, y, z),
      beveled ? V(1, 1, 1) : V(w, h, d),
      c?.isColor ? c : new THREE.Color(c),
      ry ? new THREE.Quaternion().setFromAxisAngle(Y, ry) : undefined,
    );
    beveled?.dispose();
  }
  function rod(a, b, r0, r1, col, key = 'solid', sides = 7) {
    const dv = b.clone().sub(a),
      g = new THREE.CylinderGeometry(r1, r0, dv.length(), sides);
    piece(
      key,
      g,
      b.clone().add(a).multiplyScalar(0.5),
      V(1, 1, 1),
      col?.isColor ? col : new THREE.Color(col),
      new THREE.Quaternion().setFromUnitVectors(Y, dv.normalize()),
    );
    g.dispose();
  }
  function flush() {
    for (const [name, geos] of batches) {
      const geo = mergeGeometries(geos),
        mesh = new THREE.Mesh(geo, materials[name]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    batches.clear();
  }
  return { piece, box, rod, flush };
}
function patchwork(group, material) {
  const pos = [],
    colors = [],
    tex = [],
    index = [];
  function vertex(p, c, u, v) {
    pos.push(p.x, p.y, p.z);
    colors.push(c.r, c.g, c.b);
    tex.push(u, v);
    return pos.length / 3 - 1;
  }
  function quad(a, b, c, d) {
    index.push(a, b, d, b, c, d);
  }
  function publish() {
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  return { vertex, quad, publish, tri: (a, b, c) => index.push(a, b, c) };
}
function leafBlade(out, anchor, dx, dz, sy, size, col, maple = true) {
  // Seven pointed lobes radiate from a slightly raised central rib.
  const axis = V(dx, sy, dz).normalize(),
    side = V(dz, 0, -dx).normalize(),
    center = anchor.clone().addScaledVector(axis, size * 0.44);
  center.y += size * 0.09;
  const v = out.vertex(center, tone(col, 1.09), 0.5, 0.5),
    shape = maple
      ? [
          [0, 0],
          [-0.46, 0.12],
          [-0.22, 0.22],
          [-0.69, 0.41],
          [-0.28, 0.39],
          [-0.47, 0.78],
          [-0.13, 0.51],
          [0, 1],
          [0.13, 0.51],
          [0.47, 0.78],
          [0.28, 0.39],
          [0.69, 0.41],
          [0.22, 0.22],
          [0.46, 0.12],
        ]
      : [
          [0, 0],
          [-0.25, 0.37],
          [-0.23, 0.65],
          [0, 1],
          [0.23, 0.65],
          [0.25, 0.37],
        ];
  const ids = shape.map(([u, w]) =>
    out.vertex(
      anchor
        .clone()
        .addScaledVector(side, u * size)
        .addScaledVector(axis, w * size),
      tone(col, 0.83 + 0.18 * w),
      u + 0.5,
      w,
    ),
  );
  // Seven radial folds run up the lobes. The ribs rise off the paper-thin
  // margins, catching light as the crown moves across the plaster wall.
  const inner = shape.map(([u, w], i) => {
    const f = 0.51,
      pt = center.clone().lerp(
        anchor
          .clone()
          .addScaledVector(side, u * size)
          .addScaledVector(axis, w * size),
        f,
      );
    pt.y += size * ((i % 2 ? 0.043 : -0.018) + 0.027 * w);
    return out.vertex(pt, tone(col, (i % 2 ? 1.13 : 0.92) + 0.04 * w), 0.5 + u * f, 0.48 + (w - 0.48) * f);
  });
  for (let j = 0; j < ids.length; j++) {
    const k = (j + 1) % ids.length;
    out.tri(v, inner[j], inner[k]);
    out.quad(inner[j], ids[j], ids[k], inner[k]);
  }
}

export function buildCourtyard(root, phase) {
  const rain = phase === 0,
    autumn = phase === 2,
    winter = phase === 3;
  const rng = randomSource(8132),
    tex = mineralTexture();
  const material = (opts = {}) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.78, ...opts });
  const materials = {
    solid: material(),
    plaster: material({ map: tex, bumpMap: tex, bumpScale: 0.025 }),
    stone: material({ map: tex, bumpMap: tex, bumpScale: 0.016, roughness: rain ? 0.38 : 0.89 }),
    clay: material({ map: tex, bumpMap: tex, bumpScale: 0.008, roughness: rain ? 0.3 : 0.78 }),
    leaf: material({ roughness: 0.65 }),
    water: material({ roughness: 0.17, metalness: 0.25 }),
    snow: material({ roughness: 0.9 }),
  };
  const w = workshop(root, materials),
    { box, rod } = w,
    tiled = patchwork(root, materials.clay),
    frost = patchwork(root, materials.snow),
    leavesGroup = new THREE.Group();
  root.add(leavesGroup);
  const fallen = patchwork(root, materials.leaf);
  const wood = '#472e26',
    darkWood = '#322521',
    trim = '#694732',
    white = '#e7e1d3';
  // Cut through the paving and its foundation along the front edge of the square.
  box(0, -0.602, 0, 9.99, 0.996, 9.99, '#78644e', 'stone');
  box(0, -0.15, 0, 9.995, 0.14, 9.995, '#726c61', 'stone');
  box(0, -0.054, 0, 10, 0.076, 10, '#544f45', 'stone');
  for (const [edge, along] of [
    [4.995, true],
    [4.995, false],
    [-4.995, true],
    [-4.995, false],
  ]) {
    for (let band = 0; band < 3; band++) {
      let p = -5;
      while (p < 4.99) {
        const width = Math.min(10, 0.45 + rng() * 1.1, 5 - p);
        if (along)
          box(
            p + width / 2,
            -0.86 + band * 0.236,
            edge,
            width - 0.012,
            0.224,
            0.012,
            tone('#877864', 0.79 + rng() * 0.32),
            'stone',
          );
        else
          box(
            edge,
            -0.86 + band * 0.236,
            p + width / 2,
            0.012,
            0.224,
            width - 0.012,
            tone('#877864', 0.79 + rng() * 0.32),
            'stone',
          );
        p += width;
      }
    }
  }
  const stoneRng = randomSource(296),
    pavePalette = rain
      ? ['#74807a', '#777e76', '#646e69', '#7d8782']
      : ['#aaa797', '#a5a397', '#93988d', '#b5b3a8'];
  for (let row = 0; row < 17; row++) {
    const z = -5 + ((row + 0.5) * 10) / 17;
    let x = -5;
    while (x < 4.99) {
      const d = Math.min(0.81 + stoneRng() * 0.9, 5 - x),
        y = 0.002 + stoneRng() * 0.008;
      box(
        x + d / 2,
        y,
        z,
        d - 0.016,
        0.043,
        10 / 17 - 0.015,
        tone(pavePalette[Math.floor(stoneRng() * 4)], 0.87 + 0.16 * stoneRng()),
        'stone',
      );
      x += d;
    }
  }
  // Hairline mineral veins and interrupted moss follow joins in the paving.
  const surfaceMarks = patchwork(root, materials.stone),
    markRng = randomSource(4729);
  function ribbon(p, q, width, col) {
    const d = q.clone().sub(p),
      right = V(-d.z, 0, d.x)
        .normalize()
        .multiplyScalar(width * 0.5),
      c = new THREE.Color(col);
    surfaceMarks.quad(
      surfaceMarks.vertex(p.clone().add(right), c, 0, 0),
      surfaceMarks.vertex(q.clone().add(right), c, 1, 0),
      surfaceMarks.vertex(q.clone().sub(right), c, 1, 1),
      surfaceMarks.vertex(p.clone().sub(right), c, 0, 1),
    );
  }
  for (let i = 0; i < 54; i++) {
    const row = 5 + Math.floor(markRng() * 12),
      x = -4.7 + markRng() * 9.2,
      z = -5 + (row * 10) / 17,
      width = 0.009 + markRng() * 0.018;
    if (i % 4 === 0) {
      const end = V(x + 0.08 + markRng() * 0.15, 0.0345, z + 0.09 + markRng() * 0.085),
        bend = V(x + 0.034, 0.0345, z + 0.057);
      ribbon(V(x, 0.0345, z + 0.012), bend, 0.008, '#7f8279');
      ribbon(bend, end, 0.006, '#83867e');
    } else {
      const c = rain ? '#65755c' : '#7f8866';
      ribbon(
        V(x, 0.033, z - 0.003),
        V(Math.min(4.9, x + 0.043 + markRng() * 0.186), 0.033, z + 0.001),
        width,
        c,
      );
    }
  }
  surfaceMarks.publish();
  // Slightly raised stone thresholds, lime walls and timber joinery of the rear hall.
  box(0, 0.15, -3.47, 9.18, 0.28, 2.86, '#8c8b7e', 'stone');
  box(0, 1.56, -3.58, 8.88, 2.61, 2.47, white, 'plaster');
  box(0, 0.46, -2.316, 8.9, 0.38, 0.082, '#919589', 'stone');
  box(0, 0.145, -1.98, 8.99, 0.2, 0.38, '#a2a397', 'stone');
  box(0, 0.072, -1.75, 4.04, 0.103, 0.32, '#b0b2a4', 'stone');
  for (const x of [-4.22, -1.33, 1.33, 4.22]) {
    box(x, 1.55, -2.255, 0.122, 2.62, 0.162, wood);
    box(x, 0.38, -2.235, 0.18, 0.28, 0.2, '#818780', 'stone');
  }
  box(0, 2.64, -2.24, 8.93, 0.14, 0.18, darkWood);
  box(0, 2.46, -2.239, 8.85, 0.072, 0.138, wood);
  for (const cx of [-2.77, 2.77]) {
    box(cx, 1.62, -2.308, 2.1, 1.35, 0.065, darkWood);
    box(cx, 1.62, -2.255, 1.96, 1.21, 0.036, '#a7a898');
    box(cx, 0.934, -2.215, 2.24, 0.086, 0.16, trim);
    for (const s of [-1, 1]) box(cx + s * 1.013, 1.62, -2.199, 0.078, 1.38, 0.094, wood);
    box(cx, 2.29, -2.2, 2.12, 0.076, 0.093, wood);
    box(cx, 1.64, -2.19, 0.065, 1.3, 0.097, wood);
    for (let panel = 0; panel < 2; panel++) {
      const c = cx + (panel - 0.5) * 0.996;
      for (const xx of [-0.3, 0, 0.3]) box(c + xx, 1.62, -2.195, 0.036, 1.22, 0.038, wood);
      for (const yy of [1.16, 1.42, 1.81, 2.08]) box(c, yy, -2.188, 0.956, 0.033, 0.038, wood);
      for (const yy of [1.29, 1.94]) {
        rod(V(c - 0.27, yy, -2.166), V(c, yy + 0.12, -2.166), 0.014, 0.014, trim);
        rod(V(c, yy + 0.12, -2.166), V(c + 0.27, yy, -2.166), 0.014, 0.014, trim);
        rod(V(c + 0.27, yy, -2.166), V(c, yy - 0.12, -2.166), 0.014, 0.014, trim);
        rod(V(c, yy - 0.12, -2.166), V(c - 0.27, yy, -2.166), 0.014, 0.014, trim);
      }
    }
  }
  box(0, 1.35, -2.26, 2.22, 2.19, 0.106, darkWood);
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.503;
    box(x, 1.34, -2.19, 0.476, 2.07, 0.077, trim);
    box(x, 1.71, -2.145, 0.37, 1.07, 0.034, '#a9987e');
    box(x, 0.75, -2.134, 0.363, 0.53, 0.047, wood);
    for (const dx of [-0.105, 0.105]) box(x + dx, 1.71, -2.116, 0.026, 1.06, 0.038, darkWood);
    for (const yy of [1.3, 1.49, 1.86, 2.11]) box(x, yy, -2.116, 0.364, 0.03, 0.038, darkWood);
    box(x, 0.75, -2.102, 0.278, 0.412, 0.026, trim);
  }
  for (const x of [-0.09, 0.09]) rod(V(x, 1.0, -2.084), V(x, 1.1, -2.084), 0.022, 0.022, '#b59b60');
  for (const s of [-1, 1]) {
    box(s * 1.095, 1.36, -2.171, 0.083, 2.26, 0.106, wood);
    box(s * 1.095, 0.36, -2.161, 0.117, 0.15, 0.13, '#909587', 'stone');
  }
  box(0, 2.485, -2.16, 2.3, 0.106, 0.138, darkWood);
  // The west wall frames a genuine octagonal opening. An open geometric grille lets the
  // changing light through onto the paving.
  const outline = new THREE.Shape();
  outline.moveTo(-2.48, 0.25);
  outline.lineTo(4.26, 0.25);
  outline.lineTo(4.26, 1.85);
  outline.lineTo(-2.48, 1.85);
  outline.closePath();
  const hole = new THREE.Path(),
    cz = 0.96,
    cy = 1.1,
    rad = 0.558;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      x = cz + rad * Math.cos(a),
      y = cy + rad * Math.sin(a);
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  outline.holes.push(hole);
  const cutwall = new THREE.ExtrudeGeometry(outline, { depth: 0.245, bevelEnabled: false });
  cutwall.rotateY(-Math.PI / 2);
  w.piece('plaster', cutwall, V(-4.37, 0, 0), V(1, 1, 1), new THREE.Color(white));
  cutwall.dispose();
  box(-4.49, 0.156, 0.89, 0.33, 0.28, 6.76, '#858b80', 'stone');
  box(-4.49, 1.84, 0.89, 0.35, 0.09, 6.82, '#888d87', 'stone');
  const rim = [];
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    rim.push(V(-4.348, cy + rad * Math.sin(a), cz + rad * Math.cos(a)));
  }
  for (let i = 0; i < 8; i++) rod(rim[i], rim[(i + 1) % 8], 0.038, 0.038, '#858b80', 'stone');
  const fret = (z1, y1, z2, y2) =>
    rod(V(-4.44, cy + y1, cz + z1), V(-4.44, cy + y2, cz + z2), 0.023, 0.023, '#6a736c', 'stone', 5);
  for (const s of [-1, 1]) {
    fret(-0.458 * s, -0.18, 0.18 * s, 0.458);
    fret(-0.18 * s, -0.458, 0.458 * s, 0.18);
    fret(-0.34 * s, 0.34, -0.13 * s, 0.13);
    fret(0.34 * s, -0.34, 0.13 * s, -0.13);
  }
  // Each roof consists of concave pan tiles and individually overlapped half-round covers.
  // The rear roof sweeps upward slightly at its gable ends. The wall cap uses the same
  // construction in miniature, running at right angles to the hall.
  function roof(isWall) {
    const smoothEdge = (f) => Math.max(0, (f - 0.6) / 0.4) ** 2;
    const span = isWall ? 6.89 : 9.47,
      half = isWall ? 0.265 : 1.7,
      high = isWall ? 2.03 : 3.76,
      drop = isWall ? 0.17 : 1.04,
      cols = isWall ? 42 : 48,
      courses = isWall ? 3 : 10,
      step = span / cols;
    const tileRng = randomSource(isWall ? 342 : 58877);
    const pt = (u, h, v) => (isWall ? V(-4.49 + v, h, 0.89 + u) : V(u, h, -3.38 + v));
    const height = (u, v) =>
      high -
      drop * (1 - Math.pow(1 - Math.min(1, Math.abs(v) / half), 1.48)) +
      (isWall ? 0.022 : 0.133) * Math.pow(Math.abs(u) / (span / 2), 5) * (0.35 + (0.65 * Math.abs(v)) / half);
    for (const s of [-1, 1])
      for (let i = 0; i < cols; i++) {
        const u0 = -span / 2 + i * step;
        for (let j = 0; j < courses; j++) {
          const v0 = (half * j) / courses,
            v1 = Math.min(half + 0.029, (half * (j + 1.14)) / courses),
            pan = tone(rain ? '#59625e' : '#747b74', 0.8 + tileRng() * 0.38),
            cap = tone(rain ? '#454e4d' : '#626c69', 0.88 + tileRng() * 0.34);
          const tile = (center, wide, raise, bulge, color, snowy) => {
            const strips = 12,
              coursesAlong = 4,
              out = snowy ? frost : tiled,
              ids = [];
            for (let ring = 0; ring <= coursesAlong; ring++) {
              const end = ring / coursesAlong;
              const v = (v0 + (v1 - v0) * end) * s;
              for (let k = 0; k <= strips; k++) {
                const f = k / strips,
                  u = center + (f - 0.5) * wide * (0.92 + 0.08 * end),
                  arch = Math.sin(f * Math.PI) * bulge,
                  // The fired tile twists a little from head to tail. The bottom
                  // courses retain a raised, rounded clay rim beneath the glaze.
                  cup =
                    Math.sin(Math.PI * end) * wide * (0.017 + 0.021 * Math.cos(2 * Math.PI * f + i * 0.46)),
                  lip = 0.01 * smoothEdge(end),
                  y = height(u, v) + raise + arch + cup + lip;
                ids.push(
                  out.vertex(
                    pt(u, y, v),
                    tone(color, 0.89 + 0.12 * Math.sin(f * Math.PI) + 0.032 * end),
                    f,
                    end,
                  ),
                );
              }
            }
            for (let ring = 0; ring < coursesAlong; ring++)
              for (let k = 0; k < strips; k++) {
                const a = ring * (strips + 1) + k;
                out.quad(ids[a], ids[a + 1], ids[a + strips + 2], ids[a + strips + 1]);
              }
          };
          tile(u0 + step * 0.5, step * 1.04, 0.009, -step * 0.09, pan, false);
          tile(u0, step * 0.54, 0.019, step * 0.21, cap, false);
          if (winter) {
            const snowline = 0.63 + 0.24 * Math.sin(i * 0.29) + 0.09 * Math.cos(i * 1.11);
            if ((j + 0.35) / courses < snowline || (i % 11 === 0 && j < courses - 1)) {
              const snow = tone('#eff4f1', 0.94 + 0.06 * tileRng());
              tile(u0 + step * 0.5, step * 1.03, 0.07, -step * 0.052, snow, true);
              tile(u0, step * 0.55, 0.072, step * 0.17, snow, true);
            }
          }
        }
        // Overhanging eave ends show the dark mouth and lip of each bottom tile.
        const center = pt(u0, height(u0, half * s) + 0.03, (half + 0.021) * s),
          end = center.clone();
        if (isWall) end.x += s * 0.026;
        else end.z += s * 0.026;
        rod(center, end, step * 0.254, step * 0.254, '#59615e', 'clay', 28);
        const end2 = end.clone();
        if (isWall) end2.x += s * 0.004;
        else end2.z += s * 0.004;
        rod(end, end2, step * 0.16, step * 0.16, '#434c49', 'clay', 24);
      }
    for (let i = 0; i < cols; i++) {
      const a = -span / 2 + i * step,
        b = a + step - 0.006,
        h = isWall ? 0.041 : 0.098;
      rod(
        pt(a, height(a, 0) + h * 0.57, 0),
        pt(b, height(b, 0) + h * 0.57, 0),
        h,
        h * 0.94,
        tone(winter ? '#e6eeed' : '#858a80', 0.94 + 0.08 * tileRng()),
        'clay',
        10,
      );
    }
    if (!isWall)
      for (let i = 0; i <= cols; i += 2) {
        const u = -span / 2 + i * step;
        for (const s of [-1, 1])
          rod(
            pt(u, height(u, half * s) - 0.09, s * (half - 0.03)),
            pt(u, height(u, half * 0.71 * s) - 0.1, s * half * 0.71),
            0.034,
            0.039,
            wood,
            'solid',
            6,
          );
      }
  }
  roof(false);
  roof(true);
  // Side gables close the architectural section, following the actual curved roof silhouette.
  const gable = patchwork(root, materials.plaster);
  for (const x of [-4.44, 4.44]) {
    const c = new THREE.Color(white);
    for (let j = 0; j < 12; j++) {
      const z0 = -4.81 + (j * 2.47) / 12,
        z1 = z0 + 2.47 / 12,
        hy = (z) => 3.76 - 1.04 * (1 - Math.pow(1 - Math.min(1, Math.abs(z + 3.38) / 1.7), 1.48));
      gable.quad(
        gable.vertex(V(x, 2.75, z0), c, 0, 0),
        gable.vertex(V(x, 2.75, z1), c, 1, 0),
        gable.vertex(V(x, hy(z1) - 0.02, z1), c, 1, 1),
        gable.vertex(V(x, hy(z0) - 0.02, z0), c, 0, 1),
      );
    }
  }
  // Timber bargeboards follow the sweep of each end of the roof. The small screened
  // opening is recessed into a terracotta relief surround on the outer gable.
  for (const side of [-1, 1])
    for (const slope of [-1, 1]) {
      for (let k = 0; k < 9; k++) {
        const v0 = (1.69 * k) / 9,
          v1 = (1.69 * (k + 1)) / 9,
          hy = (v) => 3.76 - 1.04 * (1 - Math.pow(1 - v / 1.7, 1.48)) + 0.11 * (0.35 + (0.65 * v) / 1.7);
        rod(
          V(side * 4.58, hy(v0) - 0.085, -3.38 + slope * v0),
          V(side * 4.58, hy(v1) - 0.085, -3.38 + slope * v1),
          0.042,
          0.042,
          darkWood,
          'solid',
          6,
        );
      }
    }
  for (const side of [-1, 1]) {
    const x = side * 4.449,
      z = -3.61,
      y = 2.74;
    box(x, y, z, 0.018, 0.265, 0.397, '#626b64', 'stone');
    for (const sz of [-1, 1])
      box(x + side * 0.019, y, z + sz * 0.211, 0.049, 0.321, 0.045, '#a3a397', 'stone');
    for (const sy of [-1, 1])
      box(x + side * 0.018, y + sy * 0.149, z, 0.052, 0.042, 0.462, '#a7a79b', 'stone');
    for (const v of [-0.118, 0, 0.118])
      box(x + side * 0.029, y, z + v, 0.035, 0.255, 0.021, '#8f9185', 'stone');
  }
  gable.publish();
  tiled.publish();
  frost.publish();
  const wellX = 2.17,
    wellZ = 1.19,
    well = patchwork(root, materials.stone);
  const radial = (r, angle, y) => V(wellX + r * Math.cos(angle), y, wellZ + r * Math.sin(angle));
  function wellCourse(outer, inner, lo, hi, variation, offset = 0) {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * Math.PI * 2) / n + offset,
        b = a + (Math.PI * 2) / n,
        e = 0.006,
        c = tone(variation, 0.85 + rng() * 0.23);
      function layer(r, y) {
        const p = radial(r, a, y),
          q = radial(r, b, y);
        return [p.clone().lerp(q, e), q.clone().lerp(p, e)];
      }
      const bt = layer(outer, lo),
        ib = layer(inner, lo);
      const face = (p, q, r, s, k) =>
        well.quad(
          well.vertex(p, tone(c, k), 0, 0),
          well.vertex(q, tone(c, k), 1, 0),
          well.vertex(r, tone(c, k), 1, 1),
          well.vertex(s, tone(c, k), 0, 1),
        );
      const bevel = lo > 0.5 ? 0.028 : 0.012;
      const curb = layer(outer, hi - bevel),
        shoulder = layer(outer - bevel, hi);
      const rim = layer(inner + bevel, hi - 0.005),
        throat = layer(inner, hi - bevel - 0.006);
      face(bt[0], bt[1], curb[1], curb[0], 0.88);
      face(curb[0], curb[1], shoulder[1], shoulder[0], 1.03);
      face(shoulder[0], shoulder[1], rim[1], rim[0], 1.12);
      face(rim[0], rim[1], throat[1], throat[0], 0.91);
      face(throat[0], throat[1], ib[1], ib[0], 0.68);
      for (const end of [0, 1]) {
        const rimSection = [bt[end], curb[end], shoulder[end], rim[end], throat[end], ib[end]];
        const ids = rimSection.map((point) => well.vertex(point, tone(c, 0.85), 0, 0));
        for (let k = 1; k < ids.length - 1; k++) well.tri(ids[0], ids[k], ids[k + 1]);
      }
    }
  }
  wellCourse(0.72, 0.42, 0.02, 0.145, '#a4a495');
  wellCourse(0.63, 0.418, 0.14, 0.36, '#878e81');
  wellCourse(0.63, 0.418, 0.363, 0.555, '#969d8d');
  wellCourse(0.683, 0.412, 0.555, 0.683, winter ? '#d8dcd1' : '#b0b3a3');
  well.publish();
  const disc = new THREE.CylinderGeometry(0.409, 0.409, 0.015, 8, 1, false, Math.PI / 8);
  w.piece('water', disc, V(wellX, 0.2, wellZ), V(1, 1, 1), new THREE.Color('#324d48'));
  disc.dispose();
  // A single Acer palmatum. Unevenly forked scaffold limbs carry fine red twigs and
  // small, sharply lobed leaves. The same branching skeleton is used in every season.
  const tree = workshop(leavesGroup, materials),
    branchRng = randomSource(3956),
    leafRng = randomSource(834),
    bark = '#6e6550';
  const base = V(-2.83, 0.045, 1.86),
    a = V(-2.72, 0.84, 1.91),
    b = V(-2.82, 1.47, 1.89),
    c = V(-2.69, 2.07, 1.91);
  tree.rod(base, a, 0.128, 0.087, '#6f6e59', 'stone', 10);
  tree.rod(a, b, 0.089, 0.074, bark, 'stone', 9);
  tree.rod(b, c, 0.075, 0.048, bark, 'stone', 9);
  const palette = [
    ['#8fa14d', '#748e4c', '#a9b866', '#bdad67', '#91a859'],
    ['#558041', '#47764a', '#749746', '#92a956', '#628948'],
    ['#aa422b', '#c65e2b', '#c74427', '#dd9138', '#973b31'],
    [],
  ][phase];
  const particleCanopy = [];
  const twigBatch = patchwork(leavesGroup, materials.solid);
  const leafTransforms = [], leafTints = [];
  const young = new THREE.Color(autumn ? '#e89a35' : rain ? '#b7be76' : '#9eb15f');
  const pose = new THREE.Object3D();
  const twigBase = new THREE.Color(winter ? '#87746a' : '#876348');
  const twigTip = new THREE.Color(winter ? '#9b7972' : '#a67d57');
  function twig(from, to, radius) {
    const dir = to.clone().sub(from).normalize();
    const across = dir.clone().cross(Y).normalize(), up = across.clone().cross(dir);
    const baseRing = [], tipRing = [];
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      const offset = across.clone().multiplyScalar(radius * Math.cos(angle)).addScaledVector(up, radius * Math.sin(angle));
      baseRing.push(twigBatch.vertex(from.clone().add(offset), twigBase, 0, 0));
      tipRing.push(twigBatch.vertex(to.clone().addScaledVector(offset, 0.28), twigTip, 0, 1));
    }
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      twigBatch.quad(baseRing[i], tipRing[i], tipRing[next], baseRing[next]);
    }
  }
  // Maples carry opposite leaves along the current year's shoots. Each flush
  // fans out from a woody fork; younger leaves at the tip are small and pale.
  function flushShoot(start, tip, angle) {
    twig(start, tip, 0.009);
    if (winter) return;
    const hue = new THREE.Color(palette[Math.floor(leafRng() * palette.length)]);
    const pairs = autumn ? 3 : 4;
    for (let node = 0; node < pairs; node++) {
      const u = (node + 0.55) / pairs;
      const at = start.clone().lerp(tip, u);
      for (const sign of [-1, 1]) {
        const yaw = angle + sign * (1.06 + (1 - u) * 0.66 + leafRng() * 0.37);
        const pitch = (rain ? -0.27 : -0.09) - 0.32 * (1 - u) + (leafRng() - 0.5) * 0.5;
        const size = (0.176 + leafRng() * 0.083) * (1.14 - 0.30 * u);
        pose.position.copy(at);
        pose.rotation.set((leafRng() - 0.5) * 0.67, -yaw, pitch, 'YZX');
        pose.scale.set(size, size, size * (0.74 + 0.23 * leafRng()));
        pose.updateMatrix();
        leafTransforms.push(pose.matrix.clone());
        leafTints.push(hue.clone().lerp(young, u*u * (0.22 + leafRng()*0.28)).multiplyScalar(0.83 + leafRng()*0.26));
      }
    }
  }
  function branch(start, dir, length, r, depth) {
    const end = start.clone().addScaledVector(dir, length),
      mid = start.clone().lerp(end, 0.55);
    mid.y -= length * 0.065;
    mid.x += length * (branchRng() - 0.5) * 0.14;
    const col = depth > 1 ? bark : '#755d48';
    tree.rod(start, mid, r, r * 0.79, col, 'stone', depth > 1 ? 7 : 5);
    tree.rod(mid, end, r * 0.8, r * 0.56, col, 'stone', depth > 1 ? 7 : 5);
    if (winter && depth > 1)
      tree.rod(
        start.clone().addScaledVector(Y, r * 0.8),
        mid.clone().addScaledVector(Y, r * 0.7),
        r * 0.45,
        r * 0.33,
        '#e2e8de',
        'snow',
        6,
      );
    if (!depth) {
      particleCanopy.push(end.toArray());
      const azimuth = Math.atan2(dir.z, dir.x);
      for (const sign of [-1, 1]) {
        const root = sign > 0 ? mid : end;
        const angle = azimuth + sign * (0.48 + branchRng() * 0.78);
        const reach = 0.22 + 0.19 * branchRng();
        const tip = root.clone().add(V(Math.cos(angle)*reach, 0.09 + branchRng()*0.16, Math.sin(angle)*reach));
        flushShoot(root, tip, angle);
      }
      return;
    }
    const branches = depth > 1 ? 3 : 2;
    const az = Math.atan2(dir.z, dir.x),
      offset = branchRng() * 0.3;
    for (let j = 0; j < branches; j++) {
      const angle = az + offset + (j - (branches - 1) * 0.5) * (0.95 + branchRng() * 0.47),
        elevation = 0.18 + branchRng() * 0.83;
      const child = V(Math.cos(angle), elevation, Math.sin(angle)).normalize();
      branch(end, child, length * (0.64 + branchRng() * 0.12), r * 0.6, depth - 1);
    }
  }
  for (const [s, dx, dy, dz, l, r] of [
    [a, 0.72, 0.52, 0.54, 0.97, 0.07],
    [b, 0.51, 0.66, -0.7, 0.8, 0.058],
    [b, -0.71, 0.66, 0.23, 0.67, 0.056],
    [c, -0.66, 0.79, -0.54, 0.61, 0.05],
    [c, 0.47, 0.86, 0.15, 0.89, 0.049],
    [c, -0.11, 1.0, -0.18, 0.81, 0.048],
    [b, 0.88, 0.61, -0.04, 0.95, 0.061],
    [c, -0.18, 0.81, 0.66, 0.67, 0.046],
  ])
    branch(s, V(dx, dy, dz).normalize(), l, r, 3);
  tree.flush();
  twigBatch.publish();
  if (leafTransforms.length) {
    const prototype = new THREE.Group(), blade = patchwork(prototype, materials.leaf);
    leafBlade(blade, V(0, 0, 0), 1, 0, 0, 1, new THREE.Color('#ffffff'));
    blade.publish();
    const crown = new THREE.InstancedMesh(prototype.children[0].geometry, materials.leaf, leafTransforms.length);
    for (let i = 0; i < leafTransforms.length; i++) {
      crown.setMatrixAt(i, leafTransforms[i]);
      crown.setColorAt(i, leafTints[i]);
    }
    crown.castShadow = crown.receiveShadow = true;
    leavesGroup.add(crown);
  }
  if (autumn) {
    for (let i = 0; i < 77; i++) {
      const a = rng() * Math.PI * 2,
        r = 2.8 * Math.sqrt(rng()),
        x = base.x + r * Math.cos(a),
        z = base.z + r * Math.sin(a);
      if (x < -4.28 || z > 4.85 || z < -1.6) continue;
      const spin = rng() * Math.PI * 2;
      leafBlade(
        fallen,
        V(x, 0.044 + rng() * 0.01, z),
        Math.cos(spin),
        Math.sin(spin),
        0.04,
        0.09 + rng() * 0.092,
        new THREE.Color(palette[Math.floor(rng() * palette.length)]),
      );
    }
  }
  fallen.publish();
  // The planting square interrupts the flags. A few irregular chips in its edging
  // catch the same light as the octagonal well curb.
  box(base.x, 0.052, base.z, 1.01, 0.054, 0.91, winter ? '#b3b6a4' : '#726f52', 'stone');
  for (const s of [-1, 1]) {
    box(base.x + s * 0.53, 0.079, base.z, 0.095, 0.084, 1.06, '#929481', 'stone');
    box(base.x, 0.079, base.z + s * 0.484, 0.97, 0.086, 0.087, '#a4a38e', 'stone');
  }
  for (let i = 0; i < 21; i++) {
    const x = base.x + (rng() - 0.5) * 0.85,
      z = base.z + (rng() - 0.5) * 0.82;
    w.piece(
      'stone',
      unitBall,
      V(x, 0.08, z),
      V(0.038 + rng() * 0.05, 0.012 + rng() * 0.015, 0.028 + rng() * 0.039),
      tone(winter ? '#d9ddcf' : '#8a8e66', 0.78 + rng() * 0.34),
    );
  }
  if (winter) {
    const cover = patchwork(root, materials.snow);
    function snowDrift(cx, cz, rx, rz, seed) {
      const count = 50,
        rr = randomSource(seed),
        c = new THREE.Color('#e9eee7'),
        mid = cover.vertex(V(cx, 0.072, cz), c, 0.5, 0.5),
        inner = [],
        outer = [];
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count,
          v = 0.8 + 0.1 * Math.sin(3 * a + seed) + 0.07 * Math.cos(7 * a) + rr() * 0.085;
        inner.push(
          cover.vertex(
            V(cx + Math.cos(a) * rx * v * 0.94, 0.057, cz + Math.sin(a) * rz * v * 0.94),
            tone(c, 0.98),
            0.5 + 0.47 * Math.cos(a),
            0.5 + 0.47 * Math.sin(a),
          ),
        );
        outer.push(
          cover.vertex(
            V(cx + Math.cos(a) * rx * v, 0.033, cz + Math.sin(a) * rz * v),
            tone(c, 0.86),
            0.5 + 0.5 * Math.cos(a),
            0.5 + 0.5 * Math.sin(a),
          ),
        );
      }
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        cover.tri(mid, inner[i], inner[j]);
        cover.quad(inner[i], inner[j], outer[j], outer[i]);
      }
    }
    snowDrift(-3.45, 0.72, 1.04, 2.38, 7);
    snowDrift(2.35, -1.15, 2.62, 0.59, 22);
    snowDrift(2.87, 1.46, 1.11, 0.34, 8);
    snowDrift(-0.28, 3.83, 1.31, 0.58, 19);
    cover.publish();
  }
  w.flush();
  // A broken sheen beneath the eave and repeated drops in the same several places
  // distinguish roof runoff from the curtain of rain above the entire scene.
  const runoff = [];
  if (rain) {
    const poolM = new THREE.MeshStandardMaterial({
      color: '#82928a',
      roughness: 0.15,
      metalness: 0.18,
      transparent: true,
      opacity: 0.59,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const dropsM = new THREE.MeshStandardMaterial({
        color: '#bad3ce',
        roughness: 0.18,
        metalness: 0.18,
        transparent: true,
        opacity: 0.84,
      }),
      gDrop = new THREE.SphereGeometry(1, 16, 10);
    const rippleGeo = new THREE.RingGeometry(0.9, 1, 64);
    rippleGeo.rotateX(-Math.PI / 2);
    for (let site = 0; site < 3; site++) {
      const x = [-3.38, 0.24, 3.27][site],
        z = -1.66 + 0.06 * site,
        shape = new THREE.Shape();
      for (let i = 0; i < 51; i++) {
        const a = (2 * Math.PI * i) / 50,
          rad = 0.87 + 0.12 * Math.sin(3 * a + site) + 0.09 * Math.cos(5 * a);
        const X = x + rad * Math.cos(a) * (0.51 + 0.15 * site),
          Z = z + rad * Math.sin(a) * 0.259;
        if (i === 0) shape.moveTo(X, -Z);
        else shape.lineTo(X, -Z);
      }
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const pool = new THREE.Mesh(geo, poolM);
      pool.position.y = 0.0406;
      root.add(pool);
      const drop = new THREE.Mesh(gDrop, dropsM);
      drop.scale.set(0.012, 0.041, 0.012);
      root.add(drop);
      const ring = new THREE.Mesh(
        rippleGeo,
        new THREE.MeshBasicMaterial({ color: '#c5d6c8', transparent: true, opacity: 0, depthWrite: false }),
      );
      root.add(ring);
      ring.position.set(x, 0.045, z);
      runoff.push({ drop, ring, x, z, offset: rng(), period: 1.15 + rng() * 0.82 });
    }
  }
  const tumbling = [];
  if (autumn)
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Group(),
        batch = patchwork(leaf, materials.leaf);
      leafBlade(batch, V(0, 0, 0), 1, 0.1, -0.17, 0.142, new THREE.Color(palette[i]));
      batch.publish();
      root.add(leaf);
      tumbling.push({ leaf, offset: i * 0.248, period: 7 + i, x: -2.6 + 0.28 * i, z: 2.05 - i * 0.32 });
    }
  return {
    focus: [0.3, 1.18, -0.96],
    particleCanopy,
    update(t) {
      leavesGroup.rotation.z = Math.sin(t * 0.81) * 0.0033;
      leavesGroup.position.x = 2 * Math.sin(t * 0.81) * 0.0016;
      for (const { drop, ring, x, z, offset, period } of runoff) {
        const p = (t / period + offset) % 1;
        drop.visible = p < 0.48;
        drop.position.set(x, 2.71 - Math.min(1, p / 0.48) ** 2 * 2.68, z);
        const r = THREE.MathUtils.clamp((p - 0.48) / 0.52, 0, 1);
        ring.visible = r > 0;
        ring.scale.setScalar(0.011 + 0.191 * r);
        ring.material.opacity = 0.43 * (1 - r);
      }
      for (const { leaf, period, offset, x, z } of tumbling) {
        const p = (t / period + offset) % 1;
        leaf.visible = p > 0.12 && p < 0.94;
        leaf.position.set(
          x + 1.38 * p + 0.26 * Math.sin(13 * p),
          0.065 + (1 - p) * 2.36,
          z + 0.5 * p + 0.2 * Math.sin(16 * p),
        );
        leaf.rotation.set(p * 8, p * 7, p * 13);
      }
    },
  };
}
