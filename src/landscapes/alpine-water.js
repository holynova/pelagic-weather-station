import * as T from 'three';

// Reflect the complete visible landscape with the same projection as the viewer.
// The surface plane is transformed with the diorama, including any stage rotation.
export function alpineWater(root, phase, level, relief) {
  const target = new T.WebGLRenderTarget(768, 768, { type: T.HalfFloatType, depthBuffer: true });
  const proj = new T.Matrix4(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    corner = new T.Vector4(),
    normal = new T.Vector3(),
    point = new T.Vector3(),
    eye = new T.Vector3(),
    dir = new T.Vector3(),
    up = new T.Vector3(),
    look = new T.Vector3();
  const mirrorOrtho = new T.OrthographicCamera(),
    mirrorPersp = new T.PerspectiveCamera(),
    view = new T.Vector4(),
    scissor = new T.Vector4();
  const mat = new T.ShaderMaterial({
    uniforms: {
      reflection: { value: target.texture },
      projected: { value: proj },
      clock: { value: 0 },
      ice: { value: phase === 3 ? 1 : 0 },
      lakeColor: { value: new T.Color(['#276774', '#14515c', '#2d525b', '#87abae'][phase]) },
    },
    vertexShader: `
    varying vec4 coord;
    varying vec2 place;
    varying float waterDepth;
    attribute float bedDepth;
    uniform mat4 projected;
    uniform float clock,ice;
    void main(){
      vec3 surface=position;
      vec2 xz=vec2(position.x,-position.y);
      float shelter=smoothstep(.015,.40,bedDepth);
      surface.z+=(1.-ice)*shelter*(.004*sin(xz.x*1.86+xz.y*5.77+clock*.76)+.002*sin(xz.x*4.93-xz.y*3.18-clock*.84));
      vec4 w=modelMatrix*vec4(surface,1.);
      coord=projected*w;
      place=vec2(position.x,-position.y);
      waterDepth=bedDepth;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `
    uniform sampler2D reflection;
    uniform float clock,ice;
    uniform vec3 lakeColor;
    varying vec4 coord;
    varying vec2 place;
    varying float waterDepth;
    void main(){
      vec2 uv=coord.xy/coord.w*.5+.5;
      float warp=sin(dot(place,vec2(1.46,.82))+clock*.22)+.60*sin(dot(place,vec2(-.81,2.03))-clock*.17);
      float swell=sin(dot(place,vec2(2.6,12.4))+warp*1.95+clock*.78);
      float crosswave=sin(dot(place,vec2(-8.66,13.3))+warp*2.25-clock*1.07);
      float hairline=sin(dot(place,vec2(14.1,27.0))+swell*1.93+crosswave*1.32+clock*1.34);
      float flutter=1.-ice*.93;
      uv+=vec2(.0010*(crosswave+.49*hairline),.0019*(swell+.38*crosswave+.18*hairline))*flutter;
      vec4 reflected=texture2D(reflection,clamp(uv,.001,.999));
      // Mineral shallows blend into the darker, light-absorbing central basin.
      float shoal=1.-smoothstep(.02,.68,waterDepth);
      vec3 sky=mix(lakeColor,vec3(.068,.162,.173),.37);
      vec3 mirror=mix(sky,reflected.rgb*vec3(.69,.80,.78),reflected.a);
      float current=.5+.5*sin(place.x*.95+sin(place.y*.87+warp*.54));
      vec3 tint=mix(lakeColor*mix(.68,1.05,current),vec3(.077,.218,.183),shoal*.77*(1.-ice));
      float windLane=smoothstep(-.76,.82,sin(place.x*1.72+place.y*.81+warp*.66-clock*.09));
      float crest=smoothstep(.52,.97,.49*hairline+.33*swell+.18*crosswave);
      float sparkle=crest*crest*(.028+.083*windLane)*(.3+.7*current);
      tint+=vec3(.004,.010,.012)*windLane*(.55+.45*swell);
      vec3 c=mix(tint,mirror,mix(.49,.32,ice))+flutter*sparkle;
      c=mix(c,vec3(.43,.55,.55),ice*.26);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const surface = new T.PlaneGeometry(10, 10, 176, 176),
    verts = surface.attributes.position;
  const depth = new Float32Array(verts.count);
  for (let i = 0; i < depth.length; i++)
    depth[i] = Math.max(0, level - relief(verts.getX(i), -verts.getY(i)));
  surface.setAttribute('bedDepth', new T.BufferAttribute(depth, 1));
  const water = new T.Mesh(surface, mat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = level;
  root.add(water);
  let rendering = false,
    frames = 0,
    lastScene = null;
  water.onBeforeRender = (renderer, scene, cam) => {
    if (rendering || !cam.isCamera || cam.isArrayCamera) return;
    if (lastScene === scene && frames++ % 2 === 1) return;
    lastScene = scene;
    normal.set(0, 0, 1).transformDirection(water.matrixWorld);
    point.setFromMatrixPosition(water.matrixWorld);
    cam.getWorldPosition(eye);
    if (normal.dot(look.subVectors(eye, point)) < 0) return;
    plane.setFromNormalAndCoplanarPoint(normal, point);
    const mirror = cam.isOrthographicCamera ? mirrorOrtho : mirrorPersp;
    cam.getWorldDirection(dir).reflect(normal);
    up.set(0, 1, 0).transformDirection(cam.matrixWorld).reflect(normal);
    eye.addScaledVector(normal, -2 * plane.distanceToPoint(eye));
    mirror.position.copy(eye);
    mirror.up.copy(up);
    mirror.lookAt(look.copy(eye).add(dir));
    mirror.projectionMatrix.copy(cam.projectionMatrix);
    mirror.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    mirror.near = cam.near;
    mirror.far = cam.far;
    mirror.layers.mask = cam.layers.mask;
    mirror.updateMatrixWorld();
    // Replace the near row in homogeneous coordinates. Using the inverse
    // projection here also works for an orthographic exhibit camera.
    plane.applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(mirror.projectionMatrixInverse);
    const denominator = clip.dot(corner);
    if (denominator < 0.00001) return;
    clip.multiplyScalar(2 / denominator);
    const elements = mirror.projectionMatrix.elements;
    elements[2] = clip.x - elements[3];
    elements[6] = clip.y - elements[7];
    elements[10] = clip.z - elements[11];
    elements[14] = clip.w - elements[15];
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    proj.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const previous = renderer.getRenderTarget(),
      face = renderer.getActiveCubeFace(),
      mip = renderer.getActiveMipmapLevel(),
      xr = renderer.xr.enabled,
      shadows = renderer.shadowMap.autoUpdate,
      scissorTest = renderer.getScissorTest();
    renderer.getViewport(view);
    renderer.getScissor(scissor);
    water.visible = false;
    rendering = true;
    try {
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.render(scene, mirror);
    } finally {
      renderer.xr.enabled = xr;
      renderer.shadowMap.autoUpdate = shadows;
      renderer.setRenderTarget(previous, face, mip);
      renderer.setViewport(view);
      renderer.setScissor(scissor);
      renderer.setScissorTest(scissorTest);
      water.visible = true;
      rendering = false;
    }
  };
  mat.addEventListener('dispose', () => target.dispose());
  return (t) => {
    mat.uniforms.clock.value = t;
  };
}
