import * as T from 'three';

// Only the vessel, navigation buoy and birds enter this pass. The water shader
// supplies the weather sky anywhere the reflected scene has zero coverage.
export function seaReflection(scene, renderer, objects, lights) {
  const layer = 3;
  for (const root of objects) root.traverse((o) => o.layers.enable(layer));
  for (const light of lights) light.layers.enable(layer);
  const mirror = new T.OrthographicCamera();
  mirror.layers.set(layer);
  const target = new T.WebGLRenderTarget(512, 256, { type: T.HalfFloatType });
  const matrix = new T.Matrix4(),
    look = new T.Vector3(),
    direction = new T.Vector3();
  const surfacePlane = new T.Plane(new T.Vector3(0, 1, 0), 0.035);
  const clipping = new T.Plane(),
    plane = new T.Vector4(),
    corner = new T.Vector4();
  let last = -Infinity;
  function draw(camera, time) {
    if (time - last < 1 / 24) return;
    last = time;
    camera.updateMatrixWorld();
    const aspect = renderer.domElement.width / Math.max(renderer.domElement.height, 1);
    const w = Math.min(768, Math.max(256, Math.round(renderer.domElement.width * 0.52)));
    target.setSize(w, Math.max(128, Math.round(w / aspect)));
    mirror.position.copy(camera.position);
    mirror.position.y *= -1;
    camera.getWorldDirection(direction);
    direction.y *= -1;
    mirror.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    mirror.up.y *= -1;
    mirror.lookAt(look.copy(mirror.position).add(direction));
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    clipping.copy(surfacePlane).applyMatrix4(mirror.matrixWorldInverse);
    plane.set(clipping.normal.x, clipping.normal.y, clipping.normal.z, clipping.constant);
    corner.set(Math.sign(plane.x), Math.sign(plane.y), 1, 1).applyMatrix4(mirror.projectionMatrixInverse);
    const divisor = plane.dot(corner);
    if (divisor < 0.00001) return;
    plane.multiplyScalar(2 / divisor);
    const e = mirror.projectionMatrix.elements;
    e[2] = plane.x - e[3];
    e[6] = plane.y - e[7];
    e[10] = plane.z - e[11];
    e[14] = plane.w - e[15];
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    matrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const previous = renderer.getRenderTarget(),
      updateShadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    try {
      renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = updateShadows;
    }
  }
  return { texture: target.texture, matrix, draw };
}
