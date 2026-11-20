import * as THREE from 'three';

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function surface() {
  return { positions: [], colors: [], indices: [], weights: [] };
}

export function vertex(data, x, y, z, color, gain = 1, weight) {
  const index = data.positions.length / 3;
  data.positions.push(x, y, z);
  data.colors.push(color.r * gain, color.g * gain, color.b * gain);
  if (weight !== undefined) data.weights.push(weight);
  return index;
}

export function strip(data, nextRow, previousRow) {
  for (let i = 0; i < nextRow.length - 1; i++) {
    const a = previousRow[i],
      b = previousRow[i + 1];
    const c = nextRow[i],
      d = nextRow[i + 1];
    data.indices.push(a, c, b, b, c, d);
  }
}

export function addSurface(root, data, material, cast = true) {
  if (!data.positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  if (data.weights.length) geometry.setAttribute('flex', new THREE.Float32BufferAttribute(data.weights, 1));
  geometry.setIndex(data.indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

export function standard(options = {}) {
  return new THREE.MeshStandardMaterial({ roughness: 0.88, vertexColors: true, ...options });
}

export function color(hex) {
  return new THREE.Color(hex);
}
export function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

export function sideProfiles(root, profiles, strata, grain = 0.025) {
  const sides = surface();
  for (const path of profiles) {
    let prev;
    for (let j = 0; j < strata.length; j++) {
      const [portion, baseColor] = strata[j];
      const row = [];
      for (let k = 0; k < path.length; k++) {
        const [x, h, z] = path[k];
        const warp = Math.sin(x * 2.16 + z * 1.4) * 0.014 + Math.sin(x * 5 - z * 3) * 0.006;
        const y = -1.1 + (h + 1.1) * portion + Math.sin(Math.PI * portion) * warp;
        const variation = 1 + grain * (Math.sin(x * 7 + z * 5 + j * 0.4) + Math.sin(x * 17 - z * 9 + j));
        row.push(vertex(sides, x, y, z, baseColor, variation));
      }
      if (prev) strip(sides, row, prev);
      prev = row;
    }
  }
  return addSurface(root, sides, standard({ side: THREE.DoubleSide }));
}
