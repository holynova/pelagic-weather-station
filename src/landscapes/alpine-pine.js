import * as T from 'three';
import {
  v3,
  color,
  clamp,
  smooth,
  random,
  noise,
  fb,
  triangles,
  terrain,
  taper,
  pebble,
} from './alpine-land.js';

function ridge(x, z) {
  const cross = x * 0.82 - z * 0.57 + 0.2,
    length = x * 0.57 + z * 0.82;
  return (
    -0.25 +
    1.05 * Math.exp(-cross * cross * 0.22 - length * length * 0.024) +
    0.35 * (fb(x * 0.85, z * 0.85) - 0.44) +
    0.085 * Math.sin(cross * 3 + noise(x * 0.7, z * 0.7) * 2) +
    0.09 * (noise(x * 3.4, z * 3.4) - 0.4) -
    0.036 * (0.5 + 0.5 * Math.sin(cross * 32 + noise(x * 1.3, z * 1.3) * 5 + length * 0.8)) ** 7 +
    0.022 * (noise(x * 12, z * 12) - 0.5)
  );
}
function sample(points, n) {
  return new T.CatmullRomCurve3(points).getPoints(n);
}
function twistedWood(batch, points, radii, bark, rnd, sides = 13) {
  const path = sample(points, (points.length - 1) * 8);
  sides *= 2;
  const rs = path.map((_, i) => {
    let f = (i / (path.length - 1)) * (radii.length - 1),
      j = Math.floor(f);
    return T.MathUtils.lerp(radii[j], radii[Math.min(j + 1, radii.length - 1)], f - j);
  });
  taper(batch, path, rs, bark, rnd, sides, 0.2);
  // Broken scaly longitudinal bark ribbons hug the curved trunk.
  const basis = path.map((p, i) => {
    let t = path[Math.min(i + 1, path.length - 1)]
        .clone()
        .sub(path[Math.max(i - 1, 0)])
        .normalize(),
      u = v3(0, 0, 1).cross(t).normalize(),
      v = t.clone().cross(u);
    return [u, v];
  });
  const flank = (i, a, w) =>
    path[i]
      .clone()
      .addScaledVector(basis[i][0], Math.cos(a) * rs[i] * w)
      .addScaledVector(basis[i][1], Math.sin(a) * rs[i] * w);
  for (let k = 0; k < sides * 2; k++) {
    let a = (k * 6.283) / (sides * 2),
      shade = bark.clone().lerp(color(k % 4 ? '#be9874' : '#3b3930'), 0.18 + 0.19 * rnd());
    for (let i = 1; i < path.length; i++) {
      if (rs[i] < 0.04 || rnd() < 0.14) continue;
      let aa = a + 0.43 * Math.sin(i * 0.16 + k * 0.34),
        bb = a + 0.43 * Math.sin((i - 1) * 0.16 + k * 0.34);
      let p = flank(i - 1, bb, 1.13),
        q = flank(i, aa, 1.14),
        r = flank(i, aa + 0.08 + 0.12 * rnd(), 1.12);
      batch.tri(p, q, r, shade);
      batch.tri(p, r, flank(i - 1, bb + 0.09, 1.14), shade);
    }
  }
}
function weatherVeil(root, phase, rnd) {
  if (phase < 2) return () => {};
  const rain = phase === 2,
    n = rain ? 380 : 245,
    p = new Float32Array(n * (rain ? 6 : 3)),
    data = [];
  for (let i = 0; i < n; i++)
    data.push([rnd() * 9.8 - 4.9, rnd() * 6.0, rnd() * 9.8 - 4.9, 0.78 + rnd() * 0.43, rnd() * 6.28]);
  const geo = new T.BufferGeometry(),
    attr = new T.BufferAttribute(p, 3);
  geo.setAttribute('position', attr);
  const mat = rain
    ? new T.LineBasicMaterial({ color: '#b0d0d2', transparent: true, opacity: 0.46, depthWrite: false })
    : new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { scale: { value: 2.8 } },
        vertexShader:
          'uniform float scale;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=scale;}',
        fragmentShader:
          'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.88,.95,.95,(1.-smoothstep(.15,.5,d))*.86);}',
      });
  const object = rain ? new T.LineSegments(geo, mat) : new T.Points(geo, mat);
  object.frustumCulled = false;
  root.add(object);
  return (t) => {
    for (let i = 0; i < n; i++) {
      const [x, y, z, s, seed] = data[i],
        fall = (t * (rain ? 3.8 : 0.56) * s + 6 - y) % 6,
        xx = x + (rain ? 0.14 * fall : 0.35 * Math.sin(seed + t * 0.48) + 0.07 * fall),
        yy = 5.52 - fall,
        zz = z + (rain ? 0 : 0.16 * Math.cos(t * 0.45 + seed));
      let j = i * (rain ? 6 : 3);
      p[j] = xx;
      p[j + 1] = yy;
      p[j + 2] = zz;
      if (rain) {
        p[j + 3] = xx + 0.026;
        p[j + 4] = yy - 0.17 * s;
        p[j + 5] = zz + 0.011;
      }
      if (yy < ridge(xx, zz) || Math.abs(xx) > 4.97 || Math.abs(zz) > 4.97) {
        p[j + 1] = -1.14;
        if (rain) p[j + 4] = -1.14;
      }
    }
    attr.needsUpdate = true;
  };
}
export function buildPine(root, phase) {
  const rnd = random(50116),
    stone = color('#6b7272'),
    pale = color('#a3a49b'),
    moss = color(['#8d8b52', '#a2a598', '#68774b', '#aeb7ac'][phase]),
    winter = color('#e0e7e3'),
    frost = phase === 1,
    snow = phase === 3;
  const tint = (x, y, z) => {
    let a = fb(x * 1.3 + 2, z * 1.3),
      b = noise(x * 5 + z * 2, z * 4),
      h = ridge(x + 0.065, z) - y,
      band = (1 + Math.sin(x * 11 - z * 7 + y * 14 + 3.5 * a)) * 0.5;
    let c = stone
      .clone()
      .lerp(pale, 0.2 + a * 0.42)
      .multiplyScalar(0.72 + 0.25 * a + 0.09 * b + 0.1 * band);
    let patches = smooth(0.43, 0.65, fb(x * 0.64 + 6, z * 0.64));
    c.lerp(moss, patches * 0.72);
    if (phase === 2) c.multiplyScalar(0.67);
    if (frost || snow)
      c.lerp(
        winter,
        smooth(snow ? 0.28 : 0.51, snow ? 0.5 : 0.73, a - h * 2.8 + b * 0.08) * (snow ? 0.96 : 0.65),
      );
    return c;
  };
  terrain(root, ridge, tint, stone, 180);
  const ground = triangles(),
    grass = triangles(),
    trunk = triangles(),
    bark = color(phase === 2 ? '#53483a' : '#74604c');
  for (let i = 0; i < 475; i++) {
    let x = rnd() * 9.8 - 4.9,
      z = rnd() * 9.8 - 4.9;
    if (fb(x * 0.7, z * 0.7) < 0.38) continue;
    let s = 0.023 + rnd() ** 3 * 0.29,
      pt = v3(x, ridge(x, z) - s * 0.12, z);
    let sc = tint(x, pt.y, z).lerp(stone, 0.32);
    pebble(ground, pt, s * 1.48, s * 0.67, s * 0.94, sc, rnd);
    if (snow && s > 0.1)
      pebble(ground, pt.clone().add(v3(0, s * 0.4, 0)), s * 1.11, s * 0.27, s * 0.7, winter, rnd);
  }
  for (let i = 0; i < 870; i++) {
    let x = rnd() * 9.9 - 4.95,
      z = rnd() * 9.9 - 4.95;
    if (fb(x * 0.7 + 6, z * 0.7) < 0.53) continue;
    const p = v3(x, ridge(x, z), z);
    for (let j = 0; j < 4; j++) {
      let a = rnd() * 6.28,
        h = 0.035 + rnd() * 0.13,
        d = 0.018 + rnd() * 0.08;
      const tip = v3(x + Math.cos(a) * d + 0.037, p.y + h, z + Math.sin(a) * d);
      const rib = p.clone().lerp(tip, 0.53);
      rib.y += h * 0.18;
      const wide = v3(-Math.sin(a) * 0.008, 0, Math.cos(a) * 0.008);
      const left = rib.clone().sub(wide),
        right = rib.clone().add(wide);
      rib.y += 0.004;
      const light = moss.clone().multiplyScalar(1.18);
      grass.tri(p, left, rib, moss, moss, light);
      grass.tri(p, rib, right, moss, light, moss);
      grass.tri(left, tip, rib, moss, light, light);
      grass.tri(rib, tip, right, light, light, moss);
    }
  }
  ground.mesh(root);
  grass.mesh(root);
  const tree = new T.Group();
  tree.position.set(-0.64, ridge(-0.64, -0.32) - 0.09, -0.32);
  root.add(tree);
  const axis = [
    [0, 0, 0],
    [-0.14, 0.4, -0.02],
    [-0.33, 0.86, 0.12],
    [-0.2, 1.26, 0.19],
    [0.19, 1.63, 0.14],
    [0.33, 2.03, 0.02],
    [0.27, 2.37, -0.09],
    [0.53, 2.66, -0.14],
    [0.78, 2.9, -0.12],
    [0.88, 3.18, -0.02],
    [1.14, 3.38, -0.08],
  ].map((p) => v3(...p));
  twistedWood(
    trunk,
    axis,
    [0.37, 0.31, 0.27, 0.245, 0.21, 0.18, 0.155, 0.12, 0.09, 0.056, 0.016],
    bark,
    rnd,
    17,
  );
  // Buttresses follow the bedrock contour and taper into the soil.
  for (let i = 0; i < 10; i++) {
    let a = i * 0.628 + rnd() * 0.23,
      len = 0.68 + rnd() * 0.99,
      dx = Math.cos(a),
      dz = Math.sin(a);
    let path = [v3(-0.07, 0.29, 0)];
    for (let k = 1; k <= 4; k++) {
      let r = (len * k) / 4,
        x = dx * r + 0.06 * Math.sin(k + i),
        z = dz * r + 0.08 * Math.cos(k + i),
        y = ridge(tree.position.x + x, tree.position.z + z) - tree.position.y;
      path.push(v3(x, y + (1 - k / 4) * 0.1 - 0.02, z));
    }
    twistedWood(trunk, path, [0.17, 0.126, 0.084, 0.047, 0.011], bark, rnd, 8);
  }
  const dead = color('#a29172');
  twistedWood(
    trunk,
    [axis[3], v3(-0.64, 1.51, 0.12), v3(-0.87, 1.82, 0.06), v3(-0.85, 2.08, 0.03)],
    [0.106, 0.073, 0.043, 0.006],
    dead,
    rnd,
    8,
  );
  taper(
    trunk,
    [v3(-0.76, 1.69, 0.09), v3(-1.05, 1.76, 0.1), v3(-1.17, 1.91, 0.14)],
    [0.047, 0.026, 0.003],
    dead,
    rnd,
    6,
  );
  trunk.mesh(tree);
  const boughs = [],
    caps = [],
    needleDark = color(['#30594b', '#46655d', '#264e44', '#3b5a4f'][phase]),
    needleLight = color(['#69926b', '#b6cec2', '#4b7967', '#799d82'][phase]);
  // Azimuth, reach, stem index, rise. The leeward limbs make broad, asymmetric shelves.
  const branchPlan = [
    [0.35, 2.3, 3, 0.5],
    [2.72, 1.46, 4, 0.56],
    [-1.0, 1.81, 4, 0.45],
    [1.55, 1.47, 5, 0.42],
    [-2.78, 1.65, 5, 0.55],
    [0.16, 1.95, 6, 0.43],
    [-1.65, 1.34, 7, 0.36],
    [2.36, 1.22, 7, 0.39],
    [0.76, 1.28, 8, 0.41],
    [-0.57, 1.1, 9, 0.35],
    [2.28, 0.7, 9, 0.37],
    [0.19, 0.79, 10, 0.23],
  ];
  for (let j = 0; j < branchPlan.length; j++) {
    const rnd = random(49157 + j * 892);
    const [angle, len, index, rise] = branchPlan[j],
      group = new T.Group();
    group.position.copy(axis[index]);
    tree.add(group);
    const bs = triangles(),
      leaves = triangles(),
      powder = triangles(),
      d = v3(Math.cos(angle), 0, Math.sin(angle)),
      side = v3(-d.z, 0, d.x);
    const point = (f, s, y) =>
      d
        .clone()
        .multiplyScalar(len * f)
        .addScaledVector(side, s)
        .add(v3(0, y, 0));
    const main = [
      v3(0, 0, 0),
      point(0.25, 0, -0.07),
      point(0.54, 0.075, -0.11 + rise * 0.34),
      point(0.77, 0.052, rise * 0.6),
      point(1, 0.028, rise),
    ];
    twistedWood(bs, main, [0.093 * len, 0.056 * len, 0.035 * len, 0.02 * len, 0.007], bark, rnd, 9);
    for (let k = 0; k < 9; k++) {
      let t = 0.28 + (0.72 * k) / 9,
        sg = k % 2 ? -1 : 1,
        w = (0.25 + 0.27 * Math.sin(t * 3)) * Math.min(len, 1.55) * sg;
      let start = point(t, 0.06 * Math.sin(t * 3.14), rise * t * t - 0.075),
        end = point(t + 0.2 + rnd() * 0.07, w, rise * t * t + 0.17 + rnd() * 0.14);
      let mid = start.clone().lerp(end, 0.49);
      mid.y -= 0.04;
      taper(bs, sample([start, mid, end], 4), [0.034, 0.027, 0.02, 0.013, 0.007], bark, rnd, 10);
      for (let h = 0; h < 6; h++) {
        const q = mid.clone().lerp(end, 0.1 + h * 0.16),
          a = angle + sg * (0.32 + h * 0.17) + (rnd() - 0.5) * 0.6,
          ax = v3(Math.cos(a), 0, Math.sin(a)),
          across = v3(-ax.z, 0, ax.x),
          shoot = 0.1 + rnd() * 0.14,
          tip = q.clone().addScaledVector(ax, shoot);
        tip.y += 0.09 + rnd() * 0.13;
        taper(bs, [q, tip], [0.011, 0.004], bark, rnd, 5);
        for (let m = 0; m < 25; m++) {
          let tt = m / 25,
            base = q.clone().lerp(tip, tt),
            spin = m * 2.4 + rnd() * 0.37;
          const reach = (0.065 + rnd() * 0.067) * (1 - 0.26 * tt),
            tx = base
              .clone()
              .addScaledVector(across, Math.cos(spin) * reach)
              .addScaledVector(ax, 0.05 + rnd() * 0.06);
          tx.y += 0.025 + Math.sin(spin) * reach * 0.72;
          let thickness = 0.005 + rnd() * 0.004,
            off = across.clone().multiplyScalar(thickness);
          off.y = thickness * 0.43;
          const col = needleDark.clone().lerp(needleLight, rnd() * 0.58 + 0.18 * tt),
            endCol = col.clone().lerp(frost ? color('#e2eae1') : needleLight, frost ? 0.76 : 0.45);
          // Pine needles have a curved back and a paler stomatal face. A
          // tapered folded blade preserves both surfaces in grazing light.
          const mid = base.clone().lerp(tx, 0.47);
          mid.y += reach * 0.11;
          const left0 = base.clone().addScaledVector(off, -0.38),
            right0 = base.clone().addScaledVector(off, 0.38);
          const left1 = mid.clone().sub(off),
            right1 = mid.clone().add(off),
            center1 = mid.clone();
          center1.y += thickness * 0.67;
          const nearTip = base.clone().lerp(tx, 0.81);
          nearTip.y += reach * 0.045;
          const left2 = nearTip.clone().addScaledVector(off, -0.53),
            right2 = nearTip.clone().addScaledVector(off, 0.53);
          nearTip.y += thickness * 0.37;
          const rib = col.clone().lerp(needleLight, 0.23);
          leaves.tri(left0, right0, center1, col, col, rib);
          leaves.tri(left0, center1, left1, col, rib, col);
          leaves.tri(center1, right0, right1, rib, col, col);
          leaves.tri(left1, center1, left2, col, rib, col);
          leaves.tri(left2, center1, nearTip, col, rib, endCol);
          leaves.tri(center1, right1, nearTip, rib, col, endCol);
          leaves.tri(nearTip, right1, right2, endCol, col, col);
          leaves.tri(left2, nearTip, tx, col, endCol, endCol);
          leaves.tri(nearTip, right2, tx, endCol, col, endCol);
        }
      }
      if (snow) {
        let cp = end.clone().lerp(mid, 0.34);
        cp.y += 0.13;
        pebble(
          powder,
          cp,
          0.21 + rnd() * 0.1,
          0.07 + rnd() * 0.05,
          0.14 + rnd() * 0.13,
          winter,
          random(7109 + j * 97 + k),
        );
      }
    }
    bs.mesh(group);
    leaves.mesh(group, { roughness: phase === 2 ? 0.39 : 0.79 });
    const cap = powder.mesh(group);
    if (cap) caps.push(cap);
    boughs.push({ group, angle, weight: len / 2.3 });
  }
  const veil = weatherVeil(root, phase, rnd),
    shedding = 1;
  return {
    focus: [0.12, 1.66, -0.24],
    update(t) {
      veil(t);
      const cycle = (t + 3) % 14,
        drop = clamp(cycle / 1.02),
        rebound = snow && cycle < 2.3 ? Math.sin(cycle * 13) * Math.exp(-cycle * 2.5) * 0.1 : 0;
      for (let i = 0; i < boughs.length; i++) {
        const { group, angle, weight } = boughs[i],
          gust =
            Math.sin(t * 1.38 + i * 0.34) * 0.58 +
            Math.sin(t * 2.57 + i * 0.24) * 0.22 +
            Math.sin(t * 0.53) * 0.54,
          amplitude = [0.063, 0.01, 0.033, 0.018][phase],
          tilt = gust * amplitude * weight + (i === shedding ? rebound : 0);
        group.rotation.z = tilt * Math.cos(angle);
        group.rotation.x = -tilt * Math.sin(angle);
      }
      if (snow) {
        const cap = caps[shedding];
        if (cap) {
          cap.visible = cycle < 1.02 || cycle > 6;
          cap.position.y = cycle < 1.02 ? -2.55 * drop * drop : 0;
          cap.position.x = cycle < 1.02 ? 0.22 * drop : 0;
          let growth = smooth(6, 12, cycle);
          cap.scale.setScalar(cycle < 1.02 ? 1 : growth);
        }
      }
    },
  };
}
