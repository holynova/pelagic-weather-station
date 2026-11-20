import * as T from 'three';

// A packed emitter is static: the GPU advances every trajectory from its birth
// phase. Size is measured in model units for both the orthographic and dive views.
export function particleBank(root, name, count, seedParticle, uniforms, declarations, motion, shape) {
  const origins = new Float32Array(3 * count);
  const seeds = new Float32Array(4 * count);
  const paths = new Float32Array(4 * count);
  for (let i = 0; i < count; i++) {
    const { origin, seed, path } = seedParticle(i);
    origins.set(origin, i * 3);
    seeds.set(seed, i * 4);
    paths.set(path, i * 4);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(origins, 3));
  geometry.setAttribute('seed', new T.BufferAttribute(seeds, 4));
  geometry.setAttribute('path', new T.BufferAttribute(paths, 4));
  const height = { value: 600 };
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, bufferHeight: height },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float bufferHeight;
      attribute vec4 seed, path;
      varying float alpha, kind, spin;
      varying vec3 tint;
      ${declarations}
      void main() {
        vec3 p = position;
        float diameter = .04;
        kind = 0.; spin = seed.w * 6.283185;
        alpha = 1.; tint = vec3(1.);
        ${motion}
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        gl_PointSize = clamp(.5 * diameter * bufferHeight * projectionMatrix[1][1] / max(.01, gl_Position.w), 1.1, 68.);
        if (alpha < .008) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `
      varying float alpha, kind, spin;
      varying vec3 tint;
      void main() {
        vec2 uv = gl_PointCoord * 2. - 1.;
        float d = length(uv);
        float coverage = 1. - smoothstep(.30,1.,d);
        ${shape}
        if (coverage < .005) discard;
        gl_FragColor = vec4(tint, alpha * coverage);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new T.Points(geometry, material);
  cloud.name = name;
  cloud.frustumCulled = false;
  cloud.renderOrder = 6;
  cloud.onBeforeRender = (renderer) => { height.value = renderer.domElement.height; };
  root.add(cloud);
  return cloud;
}
