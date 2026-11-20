import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeSeasonalParticles } from './seasonal-particles.js';
import { dioramaSurround } from '../diorama-surround.js';
import { tideSunDirections } from './catalog.js';

function release(group) {
  const materials = new Set(),
    geometries = new Set(),
    textures = new Set();
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
  });
  for (const m of materials) {
    for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
    m.dispose();
  }
  textures.forEach((t) => t.dispose());
  geometries.forEach((g) => g.dispose());
  group.removeFromParent();
}

// Offsets are in model space. Both wide views look inland from the open foreground.
const landscapeViews = {
  ruins: { center: [0, 1.15, 0], wide: [10, 8.75, 15], detail: [7, 5.4, 14] },
  harbor: { center: [0, .72, 0], wide: [10, 10, 15], detail: [7.5, 6, 14] },
  ashwood: { center: [0, 1.20, 0], wide: [9, 9.6, 15], detail: [7, 5.6, 14] },
  isles: { center: [0, 1.30, 0], wide: [11, 8.9, 15], detail: [8, 5.1, 15] },
  grove: { center: [0, 0.90, 0], wide: [9, 9.4, 14], detail: [8, 4.1, 13] },
  orrery: { center: [0, 1.35, 0], wide: [10, 9.2, 15], detail: [6, 6, 16] },
  rice: { center: [0, 1.25, 0], wide: [8, 9.8, 16], detail: [6, 6.8, 16] },
  tide: { center: [0, -0.05, 0], wide: [8.8, 11, 14.6], detail: [6, 15.4, 13] },
};
const sunPaths = {
  isles: [[-6, 5, 4], [-3, 10, 3], [-8, 4, -4], [3, 8, -6]],
  grove: [[-5, 7, 4], [3, 7, -6], [-6, 6, 1], [4, 8, -5]],
  orrery: [[-5, 7, 4], [-6, 9, 2], [-6, 5, -7], [-5, 7, 5]],
  ruins: [[-8, 6, 5], [-4, 9, 4], [-10, 3.5, -3], [4, 8, -6]],
  harbor: [[-6, 7, 5], [-3, 10, 3], [-8, 5, 2], [-4, 8, -5]],
  ashwood: [[-6, 7, 3], [-9, 4, 1], [-3, 9, 5], [-6, 6, 3]],
  tide: tideSunDirections,
  dunes: [[-10, 3, 2], [-3, 12, 2], [-7, 3, -6], [5, 4, -7]],
};

export function stage(host, id) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setClearColor(0, 0);
  host.append(renderer.domElement);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 110);
  const preset = landscapeViews[id];
  const center = new T.Vector3(...(preset?.center ?? [0, 0.8, 0]));
  cam.position.set(...(preset?.wide ?? [12, 12, 12])).add(center);
  const orbit = new OrbitControls(cam, renderer.domElement);
  orbit.target.copy(center);
  orbit.enableDamping = true;
  orbit.enablePan = false;
  orbit.minPolarAngle = 0.18;
  orbit.maxPolarAngle = 1.41;
  orbit.minZoom = 0.8;
  orbit.maxZoom = 9;
  orbit.update();
  const hemi = new T.HemisphereLight(0xf0f6ff, 0x8c8070, 1.52);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffeed4, 2.6);
  sun.castShadow = true;
  sun.shadow.autoUpdate = false;
  let shadowTime = -Infinity;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8.2, right: 8.2, top: 8.2, bottom: -8.2, near: 0.1, far: 46 });
  sun.shadow.normalBias = 0.021;
  sun.shadow.bias = -0.00019;
  scene.add(sun);
  const rim = new T.DirectionalLight(0xc3dce2, 0.56);
  rim.position.set(-2, 5, -8);
  scene.add(rim);
  const pedestal = new T.Group();
  scene.add(pedestal);
  function layer(w, h, y, col) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, w),
      new T.MeshStandardMaterial({ color: col, roughness: 0.56, metalness: 0.15 }),
    );
    m.position.y = y;
    m.receiveShadow = true;
    pedestal.add(m);
  }
  layer(10, 0.07, -1.135, '#665c46');
  layer(9.97, 0.17, -1.255, '#282c2b');
  layer(9.88, 0.06, -1.37, '#171e20');
  const lightFloor = dioramaSurround(scene, { width: 10, floorY: -1.405 });
  const skyColor = new T.Color();
  const groundColor = new T.Color();
  let group,
    asset,
    weather,
    detail = false,
    frame = 0,
    last = 0,
    age = 0,
    goal = null;
  function size() {
    const w = host.clientWidth,
      h = host.clientHeight,
      ar = w / h,
      small = w < 760;
    const fullHeight = id === 'court' || id === 'rice' ? 13.25 : 12.6;
    const height = Math.max(small ? 11.2 : fullHeight, (small ? 15.6 : 19.4) / ar);
    cam.left = (-height * ar) / 2;
    cam.right = -cam.left;
    cam.top = height / 2;
    cam.bottom = -cam.top;
    cam.setViewOffset(w, h, small ? 0 : -w * 0.063, small ? -h * 0.072 : 0, w, h);
    cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  new ResizeObserver(size).observe(host);
  size();
  const offset = new T.Vector3();
  const angle = new T.Spherical();
  function setView(close, orient = true) {
    detail = close;
    const target = close ? new T.Vector3(...asset.focus) : center.clone();
    const inspectionZoom = { lake: 3, pine: 3.4, court: 3.2, dunes: 3.3, tide: 2.85, rice: 4.1, isles: 2.7, grove: 3, orrery: 2.35, ruins: 2.7, harbor: 2.8, ashwood: 3.3 };
    goal = {
      target,
      zoom: close ? inspectionZoom[id] : 1,
      angle: preset && orient
        ? new T.Spherical().setFromVector3(offset.fromArray(close ? preset.detail : preset.wide))
        : null,
    };
  }
  orbit.addEventListener('start', () => {
    goal = null;
  });
  const needle = document.querySelector('#needle');
  function render(now) {
    frame = requestAnimationFrame(render);
    const dt = last ? Math.min((now - last) / 1000, 0.09) : 0;
    last = now;
    age += dt;
    asset?.update?.(age, dt, cam, renderer);
    if (goal) {
      const v = 1 - Math.exp(-dt * 8.3);
      offset.subVectors(cam.position, orbit.target);
      let angularError = 0;
      if (goal.angle) {
        angle.setFromVector3(offset);
        const delta = goal.angle.theta - angle.theta;
        const yaw = Math.atan2(Math.sin(delta), Math.cos(delta));
        const pitch = goal.angle.phi - angle.phi;
        angle.theta += yaw * v;
        angle.phi += pitch * v;
        offset.setFromSpherical(angle);
        angularError = Math.abs(yaw) + Math.abs(pitch);
      }
      orbit.target.lerp(goal.target, v);
      cam.position.copy(orbit.target).add(offset);
      cam.zoom += (goal.zoom - cam.zoom) * v;
      cam.updateProjectionMatrix();
      if (
        orbit.target.distanceTo(goal.target) < 0.001 &&
        Math.abs(goal.zoom - cam.zoom) < 0.0005 &&
        angularError < 0.001
      ) goal = null;
    }
    orbit.update();
    weather?.(age, dt, cam, renderer);
    needle.setAttribute('transform', 'rotate(' + (-orbit.getAzimuthalAngle() * 180) / Math.PI + ' 32 32)');
    // The light and its orthographic shadow projection stay fixed during orbit.
    // Static relief reuses its depth map; foliage and floes refresh as they move.
    const movingShadow = id === 'pine' || id === 'court' || id === 'rice' || id === 'lake' || id === 'isles' || id === 'orrery';
    if (shadowTime === -Infinity || (movingShadow && age - shadowTime >= 1 / 24)) {
      sun.shadow.needsUpdate = true;
      shadowTime = age;
    }
    renderer.render(scene, cam);
  }
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (!document.hidden) frame = requestAnimationFrame(render);
  });
  frame = requestAnimationFrame(render);
  return {
    change(build, i, state) {
      const next = new T.Group();
      const nextAsset = build(next, i, { fromLevel: asset?.getLevel?.() });
      if (group) {
        asset?.dispose?.();
        release(group);
      }
      group = next;
      asset = nextAsset;
      scene.add(group);
      weather = ['lake', 'pine', 'court', 'rice'].includes(id)
        ? makeSeasonalParticles(group, id, i, asset)
        : null;
      const dim = id === 'grove' || (['dunes', 'isles', 'ruins', 'harbor'].includes(id) && i === 3) || (id === 'orrery' && i === 2) || (id === 'ashwood' && i === 1),
        overcast = (id === 'pine' && i === 2) || (id === 'court' && i === 0) ||
          (['ruins', 'harbor'].includes(id) && i === 1) || (id === 'ashwood' && (i === 0 || i === 2));
      const shore = id === 'tide';
      const dir = sunPaths[id]?.[i] ?? (i === 2 ? [-6, 8, 2] : [-7, 10, 5]);
      sun.position.set(...dir);
      sun.color.set(state[4]);
      sun.intensity = dim ? 1.4 : overcast ? 1.35 : 2.65;
      hemi.color.set(dim ? '#a3b9d3' : '#e5eff7').lerp(skyColor.set(state[4]), overcast ? 0.07 : 0.20);
      hemi.groundColor.set(dim ? '#464d63' : shore ? '#697b79' : '#9b8b75');
      hemi.groundColor.lerp(groundColor.set(state[3]), 0.26);
      hemi.intensity = dim ? 0.65 : 1.51;
      rim.color.set(dim ? '#a8c7ed' : '#c4dce4').lerp(skyColor, dim ? 0.05 : 0.31);
      rim.intensity = dim ? 0.4 : overcast ? 0.49 : 0.74;
      lightFloor(groundColor, skyColor, sun.position, dim ? 0.26 : overcast ? 0.39 : 0.85);
      age = 0;
      shadowTime = -Infinity;
      if (detail) setView(true, false);
      asset.update?.(0, 0, cam, renderer);
    },
    setView,
  };
}
