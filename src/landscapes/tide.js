import { tidalSpindrift } from './coastal-particles.js';
import * as THREE from 'three';
import { bedding, bench, noise, poolLevel } from './tidal-bed.js';
import { grainGLSL, ripples, tidalWater } from './tidal-water.js';

const N = 356,
  SIDE = 10,
  BASE = -1.1;
const clamp = THREE.MathUtils.clamp;
// Both layers use identical sample coordinates. The water reuses the actual
// displaced reef elevations, including thin laminae that can break the surface.
function grid(n, write, colors, depths) {
  const row = n + 1,
    positions = new Float32Array(row * row * 3);
  const indices = new Uint32Array(n * n * 6);
  let ptr = 0;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * SIDE,
        z = (j / n - 0.5) * SIDE,
        k = j * row + i;
      positions[k * 3] = x;
      positions[k * 3 + 1] = write(x, z, k);
      positions[k * 3 + 2] = z;
      if (i === n || j === n) continue;
      indices[ptr++] = k;
      indices[ptr++] = k + row;
      indices[ptr++] = k + 1;
      indices[ptr++] = k + 1;
      indices[ptr++] = k + row;
      indices[ptr++] = k + row + 1;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (depths) g.setAttribute('bed', new THREE.BufferAttribute(depths, 1));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  if (colors) g.computeVertexNormals();
  return g;
}
const endpoint = (k, u) =>
  [
    [-5 + u, -5],
    [5, -5 + u],
    [5 - u, 5],
    [-5, 5 - u],
  ][k];
function walls(top, bottom, mat, root) {
  const p = [],
    uv = [],
    idx = [];
  for (let s = 0; s < 4; s++)
    for (let i = 0; i <= N; i++) {
      const [x, z] = endpoint(s, (i / N) * 10),
        hi = top(x, z),
        lo = bottom(x, z),
        k = p.length / 3;
      p.push(x, hi, z, x, lo, z);
      uv.push(i / N, hi, i / N, lo);
      if (i > 0) idx.push(k - 2, k, k - 1, k, k + 1, k - 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  root.add(m);
  return m;
}
// Orthographic rays through the rear cuts can miss the finite bed below the
// water surface. Continue the same mineral bed just for those rays. The slab
// intersection in the material clips this geometry to the visible water volume.
function submergedContinuation(terrain, sampleColor) {
  const positions = [],
    colors = [],
    indices = [];
  const rows = [0, 0.045, 0.13, 0.31, 0.64, 1.1, 1.9, 3.4, 6.5, 12];
  const segments = N;
  const geometry = new THREE.BufferGeometry();
  const boundaryNormals = [];
  for (let side = 0; side < 4; side++) {
    const base = positions.length / 3;
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i <= segments; i++) {
        const [bx, bz] = endpoint(side, (10 * i) / segments),
          extent = 1 + rows[j] / 5;
        const x = bx * extent,
          z = bz * extent;
        const fade = THREE.MathUtils.smoothstep(rows[j], 0.15, 1.55);
        const y = THREE.MathUtils.lerp(bench(x, z), -0.73, fade);
        positions.push(x, y, z);
        const c = sampleColor(x, z, y);
        colors.push(c.r, c.g, c.b);
        const k = base + j * (segments + 1) + i;
        if (j === 0) {
          const bxIndex = Math.round(((bx + 5) * N) / 10),
            bzIndex = Math.round(((bz + 5) * N) / 10);
          boundaryNormals.push(k, bzIndex * (N + 1) + bxIndex);
        }
        if (j > 0 && i > 0)
          indices.push(k - segments - 2, k - segments - 1, k - 1, k - 1, k - segments - 1, k);
      }
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.setAttribute(
    'poolMark',
    new THREE.BufferAttribute(new Float32Array(positions.length / 3).fill(-2), 1),
  );
  const n = geometry.attributes.normal,
    edgeNormal = terrain.attributes.normal;
  for (let i = 0; i < boundaryNormals.length; i += 2) {
    const k = boundaryNormals[i],
      v = boundaryNormals[i + 1];
    n.setXYZ(k, edgeNormal.getX(v), edgeNormal.getY(v), edgeNormal.getZ(v));
  }
  return geometry;
}

function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
function specimens(root, level, clock) {
  const rand = random(81523),
    info = [],
    matrix = new THREE.Object3D();
  function position(x, z, size) {
    const y = bench(x, z),
      dx = (bench(x + 0.03, z) - bench(x - 0.03, z)) / 0.06,
      dz = (bench(x, z + 0.03) - bench(x, z - 0.03)) / 0.06;
    matrix.position.set(x, y + 0.006, z);
    matrix.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-dx, 1, -dz).normalize(),
    );
    matrix.rotateY(rand() * Math.PI * 2);
    matrix.scale.set(size, size * (0.8 + rand() * 0.15), size * 0.84);
    matrix.updateMatrix();
    return matrix.matrix.clone();
  }
  for (let i = 0; i < 155; i++) {
    const x = rand() * 9.65 - 4.825,
      z = rand() * 9.65 - 4.825,
      y = bench(x, z);
    if (y < -0.03 || y > 0.58) continue;
    for (let j = 0; j < 5 + rand() * 10; j++) {
      const xx = x + (rand() - 0.5) * 0.44,
        zz = z + (rand() - 0.5) * 0.44;
      info.push({
        matrix: position(xx, zz, 0.028 + rand() * 0.05),
        color: new THREE.Color().setHSL(0.088, 0.15, 0.31 + rand() * 0.23),
      });
    }
  }
  // The dark recessed throats and irregular chalk lips remain visible when zoomed in.
  const profile = [
    [0.78, 0],
    [0.87, 0.08],
    [0.86, 0.17],
    [0.81, 0.26],
    [0.72, 0.43],
    [0.62, 0.56],
    [0.5, 0.68],
    [0.44, 0.73],
    [0.36, 0.75],
    [0.3, 0.69],
    [0.28, 0.53],
    [0.24, 0.39],
    [0, 0.35],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  // Six adjoining shell plates flare at the base and meet at a scalloped aperture.
  const segments = 24,
    g = new THREE.LatheGeometry(profile, segments);
  const positions = g.attributes.position,
    colors = [];
  for (let i = 0; i < positions.count; i++) {
    const ring = i % profile.length,
      angle = (2 * Math.PI * Math.floor(i / profile.length)) / segments;
    const ribs = (1 + Math.cos(6 * angle)) * 0.5;
    const rim = THREE.MathUtils.smoothstep(profile[ring].y, 0.17, 0.7);
    const radius = 1 + 0.078 * ribs + 0.05 * Math.sin(3 * angle + 0.4);
    positions.setXYZ(
      i,
      positions.getX(i) * radius,
      positions.getY(i) + rim * (0.07 * ribs + 0.021 * Math.sin(3 * angle)),
      positions.getZ(i) * radius,
    );
    const weather = (ring >= 10 ? 0.24 : ring === 9 ? 0.61 : 1) * (0.8 + 0.2 * ribs);
    colors.push(weather, weather * 0.99, weather * 0.945);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const barnacles = new THREE.InstancedMesh(
    g,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.77, side: THREE.DoubleSide }),
    info.length,
  );
  info.forEach((v, i) => {
    barnacles.setMatrixAt(i, v.matrix);
    barnacles.setColorAt(i, v.color);
  });
  root.add(barnacles);
  const p = [], c = [], idx = [], flex = [];
  const olive = new THREE.Color('#58562c'), amber = new THREE.Color('#998449');
  const tip = new THREE.Color('#b59e54');
  function ribbon(x, z, angle, length, width, start, span, rows, phase, tone, fork) {
    const base = p.length / 3;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const curve = 0.16 * Math.sin(phase);
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, maturity = start + t * span;
      const bend = length * curve * t * t;
      const xx = x + dx * length * t - dz * bend, zz = z + dz * length * t + dx * bend;
      const ridge = Math.sin(Math.PI * maturity);
      const y = bench(xx, zz) + .012 + .027 * ridge;
      const taper = fork ? 1 - .82 * t ** 2 : .13 + .87 * Math.sin(maturity * Math.PI);
      const hw = width * taper * (1 + .095 * Math.sin(15 * t + phase));
      const twist = .28 * Math.sin(7 * t + phase);
      const pool = poolLevel(xx, zz);
      const clr = tone.clone().lerp(tip, .26 * maturity);
      for (let side = -1; side <= 1; side++) {
        const rib = side === 0;
        p.push(xx - side * dz * hw, y + hw * (rib ? .34 : side * twist), zz + side * dx * hw);
        const shine = (.73 + .24 * maturity) * (rib ? 1.16 : 1);
        c.push(clr.r * shine, clr.g * shine, clr.b * shine);
        flex.push(maturity * maturity, pool);
      }
      if (r) {
        const k = base + r * 3;
        idx.push(k - 3, k, k - 2, k, k + 1, k - 2, k - 2, k + 1, k - 1, k + 1, k + 2, k - 1);
      }
    }
    return [x + (dx - dz * curve) * length, z + (dz + dx * curve) * length];
  }
  for (let k = 0; k < 700; k++) {
    const x = (rand() - .5) * 8.96, z = (rand() - .5) * 8.96, y = bench(x, z);
    if (y < -.13 || y > .38 || noise(x * 1.7, z * 1.7) < .15) continue;
    const age = .75 + rand() * .44, fan = rand() * 2 * Math.PI;
    const stems = 7 + Math.floor(rand() * 6);
    for (let j = 0; j < stems; j++) {
      const a = fan + j * 2.4 + (rand() - .5) * .55;
      const len = (.16 + .24 * rand()) * age;
      const wide = (.019 + .014 * rand()) * age;
      const tone = olive.clone().lerp(amber, rand() * .73);
      const forked = j % 3 !== 0, end = forked ? .6 : 1;
      const [xx, zz] = ribbon(x, z, a, len * end, wide, 0, end, forked ? 8 : 14, a, tone, false);
      if (forked) {
        const forkAngle = .31 + .31 * rand();
        for (const sign of [-1, 1])
          ribbon(xx, zz, a + sign * forkAngle, len * (.36 + rand() * .14), wide * .61, end, 1 - end, 6, a, tone, true);
      }
    }
  }
  const fronds = new THREE.BufferGeometry();
  fronds.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  fronds.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  fronds.setAttribute('wetFlex', new THREE.Float32BufferAttribute(flex, 2));
  fronds.setIndex(idx);
  fronds.computeVertexNormals();
  const wrack = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .39, side: THREE.DoubleSide });
  wrack.onBeforeCompile = (s) => {
    s.uniforms.waterMark = level;
    s.uniforms.currentTime = clock;
    s.vertexShader = 'attribute vec2 wetFlex; uniform float waterMark,currentTime;\n' +
      s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float waterAbove = max(waterMark,wetFlex.y) - position.y;
        float freeTip = wetFlex.x * smoothstep(.005,.17,waterAbove);
        float sway = sin(currentTime*1.44 + dot(position.xz,vec2(2.7,.9)));
        transformed += freeTip * vec3(.021*sway,.112+.012*sway,.012*sway);`);
  };
  const seaweed = new THREE.Mesh(fronds, wrack);
  seaweed.receiveShadow = true;
  root.add(seaweed);
}
function cobbles(root) {
  const rand = random(1813);
  for (let variant = 0; variant < 3; variant++) {
    const shape = new THREE.IcosahedronGeometry(1, 2);
    const pos = shape.attributes.position,
      color = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const wear = noise(1.9 * x + variant, 2.1 * z + y);
      const radius = 0.97 + 0.12 * wear;
      pos.setXYZ(i, x * radius, y * radius * (0.89 + 0.07 * z), z * radius);
      const band = Math.exp(-59 * (y + 0.35 * x - 0.21 * z + 0.07 * wear) ** 2);
      const k = 0.79 + 0.17 * wear + 0.28 * band;
      color.push(k, k * 0.97, k * 0.9);
    }
    shape.computeVertexNormals();
    shape.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    const matrices = [],
      shades = [],
      o = new THREE.Object3D();
    for (let i = 0; i < 260; i++) {
      const x = rand() * 9.6 - 4.8,
        z = rand() * 9.6 - 4.8;
      const y = bench(x, z);
      if (y > 0.05 || y < -0.72 || noise(x * 0.74 + 2, z * 0.74) < 0.22) continue;
      const scale = 0.035 + 0.115 * rand() ** 2;
      o.position.set(x, y + 0.03 * scale, z);
      o.rotation.set(rand() * 0.27, rand() * 6.28, rand() * 0.36);
      o.scale.set(scale * (1.1 + rand() * 0.47), scale * (0.45 + 0.34 * rand()), scale);
      o.updateMatrix();
      matrices.push(o.matrix.clone());
      shades.push(new THREE.Color().setHSL(0.08 + rand() * 0.035, 0.07 + rand() * 0.12, 0.2 + rand() * 0.16));
    }
    const stones = new THREE.InstancedMesh(
      shape,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.57 }),
      matrices.length,
    );
    matrices.forEach((m, i) => {
      stones.setMatrixAt(i, m);
      stones.setColorAt(i, shades[i]);
    });
    stones.castShadow = stones.receiveShadow = true;
    root.add(stones);
  }
}

export function buildTide(root, phase, { fromLevel } = {}) {
  const target = [0.66, 0.1, -0.42, 0.4][phase];
  const initial = Number.isFinite(fromLevel) ? fromLevel : target;
  const level = { value: initial },
    clock = { value: 0 };
  const sand = new THREE.Color('#bca789'),
    shale = new THREE.Color('#766f64');
  const slate = new THREE.Color('#535d5e'),
    oxide = new THREE.Color('#946e54');
  const lichens = new THREE.Color('#a09b66');
  const count = (N + 1) ** 2;
  const bed = new Float32Array(count),
    retained = new Float32Array(count);
  const bedColors = new Float32Array(3 * count),
    c = new THREE.Color();
  function substrateColor(x, z, y) {
    const field = noise(0.81 * x, 0.81 * z);
    const s = bedding(x, z);
    const mineral = noise(0.65 * s + 0.95, 0.24 * z + 7);
    const crease = 0.5 + 0.5 * Math.sin(8.4 * s + 0.92 * Math.sin(2.25 * s) + 0.18 * z);
    c.copy(sand)
      .lerp(shale, THREE.MathUtils.smoothstep(y + 0.1 * field, -0.63, -0.06))
      .lerp(slate, clamp(0.23 + 0.35 * mineral + 0.21 * crease, 0, 0.76))
      .lerp(oxide, THREE.MathUtils.smoothstep(mineral, 0.18, 0.83) * 0.53)
      .lerp(lichens, THREE.MathUtils.smoothstep(y + 0.29 * field, 0.48, 0.99) * (0.18 + 0.28 * crease));
    c.multiplyScalar(0.97 + 0.056 * field + 0.065 * noise(x * 3.8, z * 3.8) + 0.058 * crease);
    return c;
  }
  const terrain = grid(
    N,
    (x, z, i) => {
      const y = bench(x, z);
      substrateColor(x, z, y).toArray(bedColors, 3 * i);
      bed[i] = y;
      retained[i] = poolLevel(x, z);
      return y;
    },
    bedColors,
  );
  terrain.setAttribute('poolMark', new THREE.BufferAttribute(retained, 1));
  const rockmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  rockmat.onBeforeCompile = (s) => {
    s.uniforms.tideLevel = level;
    s.uniforms.tideTime = clock;
    s.vertexShader =
      'attribute float poolMark; varying float poolRimLevel; varying vec3 shorePoint;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n shorePoint=position; poolRimLevel=poolMark;',
      );
    s.fragmentShader =
      'varying vec3 shorePoint; varying float poolRimLevel; uniform float tideLevel,tideTime;\n' +
      ripples +
      grainGLSL +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec2 p=shorePoint.xz;
        if(max(abs(p.x),abs(p.y))>5.00001){
          vec3 ray=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
          vec2 uvDir=mix(vec2(-1.),vec2(1.),step(vec2(0.),ray.xz))*max(abs(ray.xz),vec2(.000001));
          vec2 t0=(-5.-p)/uvDir, t1=(5.-p)/uvDir;
          vec2 lo=min(t0,t1), hi=max(t0,t1);
          float nearT=max(lo.x,lo.y);
          if(nearT<0. || nearT>min(hi.x,hi.y)) discard;
          vec3 entry=shorePoint+nearT*ray;
          if(entry.y>tideLevel+seaHeight(entry.xz,tideTime)) discard;
        }
        float fleck=tideGrain(p*19.6);
        float grain=tideGrain(mat2(.8,.6,-.6,.8)*p*61.);
        float speck=(grain-.5)*(1.-smoothstep(.3,1.1,length(fwidth(p))*61.));
        float wet=1.-smoothstep(-.02,.19,shorePoint.y-max(tideLevel,poolRimLevel)+.038*(fleck-.5));
        diffuseColor.rgb*= (.93+.15*fleck+.14*speck)*mix(1.,.59,wet);
        float vein=tideGrain(vec2(6.1*p.x+5.3*p.y,1.7*p.y)+2.3*tideGrain(p));
        diffuseColor.rgb+=vec3(.041,.035,.024)*smoothstep(.84,.96,vein);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor=mix(.87,.33,wet);',
        );
  };
  const rock = new THREE.Mesh(terrain, rockmat);
  rock.castShadow = rock.receiveShadow = true;
  root.add(rock);
  const backfill = new THREE.Mesh(submergedContinuation(terrain, substrateColor), rockmat);
  backfill.receiveShadow = true;
  root.add(backfill);
  const sediment = new THREE.MeshStandardMaterial({
    color: '#706b60',
    roughness: 0.92,
    side: THREE.FrontSide,
  });
  sediment.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 sectionPoint;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n sectionPoint=position;');
    s.fragmentShader =
      'varying vec3 sectionPoint;\n' +
      grainGLSL +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 section=vec2(sectionPoint.x+sectionPoint.z,sectionPoint.y);
        float grains=tideGrain(section*14.6),fold=tideGrain(section*1.04);
        float band=sin(section.y*23.+section.x*1.18+2.7*fold);
        diffuseColor.rgb*=.75+.13*fold+.13*grains+.075*band;
        diffuseColor.rgb+=vec3(.016,.014,.009)*smoothstep(.74,.97,band);`,
      );
  };
  walls(bench, () => BASE, sediment, root);
  const materials = tidalWater(clock, level, phase);
  const waterGeo = grid(N, () => target, null, bed);
  waterGeo.setAttribute('retained', new THREE.BufferAttribute(retained, 1));
  const water = new THREE.Mesh(waterGeo, materials.surface);
  water.renderOrder = 3;
  root.add(water);
  const edge = walls(bench, bench, materials.edge, root);
  const rim = new Float32Array(edge.geometry.attributes.position.count);
  for (let i = 0; i < rim.length; i += 2) rim[i] = 1;
  edge.geometry.setAttribute('rim', new THREE.BufferAttribute(rim, 1));
  // Both end rows start on the bed; their shader lifts the upper row at runtime.
  edge.frustumCulled = false;
  tidalSpindrift(root, phase, clock, level, bed, N, retained);
  specimens(root, level, clock);
  cobbles(root);
  return {
    focus: [-1.17, 0.27, -0.54],
    getLevel: () => level.value,
    update(t) {
      const progress = THREE.MathUtils.smootherstep(t, 0, 3.4);
      level.value = THREE.MathUtils.lerp(initial, target, progress) + 0.008 * Math.sin(t * 0.54);
      clock.value = t;
    },
  };
}
