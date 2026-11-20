// Short gravity waves ride the FFT swell. At four metres per model unit the
// wavelengths below span 1.3–4.5 m. Wind shear splits their crests into groups.
const components = [
  [1.12, 0.37, 0.018, 1.9],
  [0.84, 0.83, 0.012, 4.15],
  [0.63, 0.14, 0.008, 0.63],
  [0.46, 1.1, 0.005, 2.36],
  [0.33, -0.22, 0.003, 5.62],
].map(([length, angle, amplitude, phase]) => {
  const k = (2 * Math.PI) / length;
  return {
    x: Math.cos(angle) * k,
    z: Math.sin(angle) * k,
    amplitude,
    phase,
    frequency: Math.sqrt((9.81 * k) / 4),
  };
});

export function shortWaveHeight(x, z, time, amplitude) {
  const envelope = 0.68 + 0.32 * Math.sin(0.61 * x - 0.38 * z - 0.29 * time);
  let height = 0;
  for (const w of components)
    height += w.amplitude * Math.sin(w.x * x + w.z * z - w.frequency * time + w.phase);
  return amplitude * envelope * height;
}

const terms = components
  .map((w) => {
    const direction = 'vec2(' + w.x.toFixed(8) + ',' + w.z.toFixed(8) + ')';
    return `{
    vec2 k=${direction};
    float phase=dot(p,k)-${w.frequency.toFixed(8)}*time+${w.phase.toFixed(6)};
    sum+=${w.amplitude.toFixed(6)}*vec3(sin(phase),cos(phase)*k);
  }`;
  })
  .join('\n');

// Height and analytic x/z derivatives. The same coefficients feed buoyancy.
export const shortWaveGLSL = `
vec3 windWave(vec2 p, float strength) {
  vec3 sum=vec3(0.);
  ${terms}
  const vec2 groupK=vec2(.61,-.38);
  float groupPhase=dot(p,groupK)-.29*time;
  float envelope=.68+.32*sin(groupPhase);
  return strength*vec3(envelope*sum.x,envelope*sum.yz+sum.x*.32*cos(groupPhase)*groupK);
}`;
