import * as THREE from 'three';

const N = 312,
  SIDE = 10,
  BASE = -1.1;
const clamp = THREE.MathUtils.clamp;
const fract = (x) => x - Math.floor(x);
function weathering(x, z) {
  const h = (a, b) => fract(Math.sin(a * 32.47 + b * 71.71) * 14721.6);
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = fract(x),
    fz = fract(z);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(h(ix, iz), h(ix + 1, iz), fx),
    THREE.MathUtils.lerp(h(ix, iz + 1), h(ix + 1, iz + 1), fx),
    fz,
  );
}
function noise(x, z) {
  return (
    Math.sin(x * 1.24 + Math.cos(z * 1.12)) * 0.48 +
    Math.cos(z * 1.78 + x * 0.47) * 0.33 +
    Math.sin(x * 3.66 - z * 2.95) * 0.19
  );
}
function bench(x, z) {
  const axes = x * 0.76 + z * 0.65,
    along = -x * 0.65 + z * 0.76;
  const ridge = (a, b, rx, rz) => Math.exp(-(((axes - a) / rx) ** 2 + ((along - b) / rz) ** 2));
  const mass =
    ridge(-1.1, 0.8, 1.7, 4.2) + 0.82 * ridge(2, -1.7, 0.88, 2.6) + 0.63 * ridge(-3.8, -3.7, 1.55, 2.2);
  const strata = Math.sin(axes * 10.3 + along * 0.47 + noise(x * 0.6, z * 0.6) * 1.2);
  const fold = clamp(mass * 1.5, 0, 1);
  const seam = fract(axes * 1.74 + along * 0.047 + noise(x * 0.38, z * 0.38) * 0.23);
  const slip = 0.18 * (2 * seam - 1) - 0.12 * Math.exp(-Math.pow((seam - 0.92) / 0.055, 2));
  const laminations = Math.sin(axes * 47 + along * 0.91 + noise(x * 0.82, z * 0.82) * 2.2);
  const beach = 0.016 * Math.sin(axes * 25.2 - along * 1.8 + 0.53 * Math.sin(along * 4.6));
  const joint = Math.pow(
    1 - Math.abs(2 * fract(along * 0.91 + axes * 0.13 + noise(x * 0.43, z * 0.43) * 0.27) - 1),
    17,
  );
  return (
    -0.61 +
    mass * 1.41 +
    (noise(x, z) * 0.19 +
      strata * 0.072 +
      slip +
      0.022 * Math.tanh(2.7 * laminations) -
      0.13 * joint +
      (weathering(x * 3.5, z * 3.5) - 0.5) * 0.16 +
      (weathering(x * 9, z * 9) - 0.5) * 0.052) *
      fold +
    0.025 * Math.cos(z * 3 + x * 1.3) +
    beach * (1 - fold)
  );
}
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
function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
function specimens(root, waterLevel) {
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
  const p = [],
    c = [],
    idx = [];
  for (let k = 0; k < 700; k++) {
    const x = rand() * 9.65 - 4.825,
      z = rand() * 9.65 - 4.825,
      y = bench(x, z);
    if (y < -0.13 || y > 0.38 || noise(x * 1.7, z * 1.7) < 0.15) continue;
    const stems = 4 + Math.floor(rand() * 4);
    for (let j = 0; j < stems; j++) {
      const a = rand() * 6.28,
        len = 0.115 + rand() * 0.26,
        wide = 0.016 + rand() * 0.018,
        b = p.length / 3;
      const col = new THREE.Color().setHSL(0.19 + rand() * 0.045, 0.34, 0.12 + rand() * 0.11);
      for (let l = 0; l <= 17; l++) {
        const u = l / 17,
          expanded = Math.sin(Math.PI * u);
        const hw = (0.035 + 0.965 * expanded) * wide * (1 + 0.13 * Math.sin(u * 20 + a));
        const xx = x + len * u * Math.cos(a) + Math.sin(u * 5) * 0.03,
          zz = z + len * u * Math.sin(a);
        const yy = bench(xx, zz) + 0.014 + Math.sin(u * 2.8) * 0.045 + (y < waterLevel ? 0.075 * u : 0);
        const turn = 0.3 * Math.sin(u * 6 + a) + 0.4 * u;
        for (let cross = 0; cross < 3; cross++) {
          const side = cross - 1,
            ridge = cross === 1 ? 0.014 * expanded : 0;
          p.push(xx + side * hw * Math.sin(a), yy + ridge + side * hw * turn, zz - side * hw * Math.cos(a));
          const light = cross === 1 ? 1.2 : 0.88 + cross * 0.07;
          c.push(col.r * light, col.g * light, col.b * light);
        }
        if (l) {
          const k = b + l * 3;
          idx.push(k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2);
        }
      }
    }
  }
  const fronds = new THREE.BufferGeometry();
  fronds.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  fronds.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  fronds.setIndex(idx);
  fronds.computeVertexNormals();
  root.add(
    new THREE.Mesh(
      fronds,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.39, side: THREE.DoubleSide }),
    ),
  );
}
export function buildTide(root, phase) {
  const wl = [0.61, 0.15, -0.22, 0.39][phase],
    levels = { value: wl },
    clock = { value: 0 };
  const sand = new THREE.Color('#b99d76'),
    shale = new THREE.Color('#575c5b'),
    wet = new THREE.Color('#3d4745'),
    lichen = new THREE.Color('#818554');
  const count = (N + 1) * (N + 1),
    bedSamples = new Float32Array(count),
    bedColors = new Float32Array(3 * count);
  const c = new THREE.Color();
  const terrain = grid(
    N,
    (x, z, i) => {
      const y = bench(x, z),
        grain = Math.sin(x * 95 + z * 47) * Math.cos(z * 81 - x * 4),
        layer = (1 + Math.cos((x * 0.76 + z * 0.65) * 42 + z * 1.37)) * 0.5;
      c.copy(sand)
        .lerp(shale, clamp((y + 0.53) * 2.4, 0, 1))
        .lerp(wet, 0.48 * clamp(1 - (y - wl) * 3, 0, 1) * clamp((y + 0.5) * 4, 0, 1));
      c.lerp(lichen, clamp((y - 0.34) * 1.8 + noise(x * 1.7, z * 1.7) * 0.6, 0, 0.72));
      c.multiplyScalar(
        0.82 + layer * 0.18 + grain * 0.1 + noise(x * 3, z * 3) * 0.1 + 0.22 * weathering(x * 12, z * 12),
      );
      c.toArray(bedColors, 3 * i);
      bedSamples[i] = y;
      return y;
    },
    bedColors,
  );
  const rockmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
  rockmat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 localPoint;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n localPoint=position;');
    s.fragmentShader =
      'varying vec3 localPoint;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat g=fract(sin(dot(floor(localPoint.xz*138.),vec2(27.3,91.1)))*14714.83); diffuseColor.rgb*=.91+.15*g;',
      );
  };
  const rock = new THREE.Mesh(terrain, rockmat);
  rock.castShadow = true;
  rock.receiveShadow = true;
  root.add(rock);
  const sediment = new THREE.MeshStandardMaterial({
    color: '#716857',
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  sediment.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 pp;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pp=position;');
    s.fragmentShader =
      'varying vec3 pp;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat k=pp.y+sin(pp.x*.7+pp.z*.4)*.065;float bands=sin(k*36.)+sin(k*92.);diffuseColor.rgb*=.72+.15*bands+.12*sin(k*13.);',
      );
  };
  walls(bench, () => BASE, sediment, root);
  const marine = [
    ['#19545c', '#80b1ab'],
    ['#226168', '#a5d1bd'],
    ['#32746f', '#b6d1b6'],
    ['#335862', '#b6a694'],
  ][phase];
  const surf = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: clock,
      level: levels,
      deep: { value: new THREE.Color(marine[0]) },
      skyTone: { value: new THREE.Color(marine[1]) },
    },
    vertexShader: `uniform float time,level; attribute float bed;varying float dep;varying vec3 v;void main(){
      v=position;float w=.018*sin(v.x*3.3+v.z*1.4+time*2.)+.01*sin(v.z*6.-time*2.6+sin(v.x*2.));
      float capillary=.0034*sin(v.x*21.-v.z*13.+sin(v.z*3.4+time*.3)+time*3.7);
      v.y=level+w+capillary;dep=v.y-bed;gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`,
    fragmentShader: `uniform float time;uniform vec3 deep,skyTone;varying float dep;varying vec3 v;
    void main(){if(dep<.001)discard;float x=v.x,z=v.z;float a=sin(z*19.+x*3.2+sin(x*5.+time*.55)*1.3+sin(z*1.8-x*3.1)-time*2.35);
      float b=sin(z*6.2-x*2.42+sin(x*2.9-z*2.+time*.47)*1.04+time*1.45);
      float shimmer=smoothstep(1.30,1.54,a*.69+b*.83)*(.5+.5*sin(x*2.7-z));
      float fringe=(1.-smoothstep(.018,.12,dep))*(.4+.6*smoothstep(-.55,.78,a+b*.37));
      vec3 col=mix(deep,skyTone,.13+shimmer*.4+.035*b);col=mix(col,vec3(.86,.9,.82),fringe*.73);
      gl_FragColor=vec4(col,clamp(.23+dep*.79+shimmer*.14+fringe*.48,.22,.93));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const water = new THREE.Mesh(
    grid(N, () => wl, null, bedSamples),
    surf,
  );
  water.renderOrder = 3;
  root.add(water);
  const edgeMaterial = new THREE.MeshStandardMaterial({
    color: marine[0],
    transparent: true,
    opacity: 0.79,
    roughness: 0.27,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const edge = walls(
    (x, z) => Math.max(bench(x, z), wl),
    (x, z) => bench(x, z),
    edgeMaterial,
    root,
  );
  edge.renderOrder = 2;
  specimens(root, wl);
  return {
    focus: [1.85, 0.3, -0.35],
    update(t) {
      clock.value = t;
      levels.value = wl + 0.009 * Math.sin(t * 0.6);
    },
  };
}
