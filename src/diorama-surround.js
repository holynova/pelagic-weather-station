import * as T from 'three';

// A matte receiving surface, in tile-relative coordinates so the wider
// marine cutaway and the smaller landscape exhibits share a lighting scale.
export function dioramaSurround(scene, { width, floorY, layer = 0, receiveShadow = true }) {
  const uniforms = {
    floorTint: { value: new T.Color() },
    sourceTint: { value: new T.Color() },
    lightDir: { value: new T.Vector2(-0.8, 0.6) },
    altitude: { value: 0.7 },
    strength: { value: 0.65 },
  };
  const geometry = new T.PlaneGeometry(width * 9, width * 9);
  geometry.rotateX(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 ground;
      void main() {
        ground = (uv - 0.5) * vec2(9.0, -9.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 floorTint, sourceTint;
      uniform vec2 lightDir;
      uniform float altitude, strength;
      varying vec2 ground;
      float footprint(vec2 p) {
        vec2 d = abs(p) - vec2(.483);
        return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .012;
      }
      void main() {
        vec2 p = ground;
        vec2 transverse = vec2(-lightDir.y, lightDir.x);
        vec2 beam = vec2(dot(p, transverse), dot(p, lightDir));
        float feather = 1. - smoothstep(0.68, 2.9, length(p * vec2(.95, 1.05)));
        if (feather <= 0.) discard;
        float broad = exp(-dot(beam - vec2(.1,.55), (beam - vec2(.1,.55)) * vec2(.78,.36)));
        vec2 lightOffset = (beam - vec2(-.34,.28)) * vec2(1.5,.63);
        float grazing = exp(-dot(lightOffset,lightOffset));
        float wash = .83 + .17 * sin(beam.x * 5.4 + .68 * sin(beam.y * 2.3));
        float distanceToBase = max(footprint(p), 0.);
        float contact = exp(-distanceToBase * 26.);
        vec2 projected = p + lightDir * mix(.22,.065,altitude);
        float softShadow = 1. - smoothstep(-.065,.22,footprint(projected));
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) - .5;
        vec3 pigment = floorTint * (.45 + .56 * broad);
        vec3 lit = pigment + sourceTint * strength * (.018 * broad + .093 * grazing * wash);
        lit *= 1. - .47 * softShadow;
        lit *= 1. - .54 * contact;
        gl_FragColor = vec4(lit, feather * .96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += grain / 255.;
      }`,
  });
  const floor = new T.Mesh(geometry, material);
  floor.position.y = floorY;
  floor.layers.set(layer);
  floor.renderOrder = -30;
  scene.add(floor);
  if (receiveShadow) {
    const shadows = new T.ShadowMaterial({ color: 0x17242a, opacity: 0.26, depthWrite: false });
    // Keep roof tiles and branches crisp on the model. Widen the filter only
    // on the exhibition floor, where the high overhangs cast a penumbra.
    shadows.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmask_pars_fragment>', `
        float getShadowMask() {
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vec4 coord = vDirectionalShadowCoord[0];
            vec3 p = coord.xyz / coord.w;
            if (any(lessThan(p, vec3(0.))) || any(greaterThan(p,vec3(1.)))) return 1.;
            vec2 texel = 1. / directionalLightShadows[0].shadowMapSize;
            float depth = p.z + directionalLightShadows[0].shadowBias;
            float lit = 0.;
            for (int i = 0; i < 16; i++) {
              float n = float(i) + .5;
              vec2 disk = sqrt(n / 16.) * vec2(cos(n * 2.4), sin(n * 2.4));
              lit += texture2DCompare(directionalShadowMap[0], p.xy + disk * texel * 21., depth);
            }
            return lit / 16.;
          #else
            return 1.;
          #endif
        }`);
    };
    const receiver = new T.Mesh(geometry, shadows);
    receiver.position.y = floorY + .001;
    receiver.layers.set(layer);
    receiver.renderOrder = -29;
    receiver.receiveShadow = true;
    scene.add(receiver);
  }
  return (ground, light, direction, strength) => {
    uniforms.floorTint.value.set(ground);
    uniforms.sourceTint.value.set(light);
    uniforms.lightDir.value.set(direction.x, direction.z).normalize();
    uniforms.altitude.value = Math.min(1, direction.y / direction.length());
    uniforms.strength.value = strength;
  };
}
