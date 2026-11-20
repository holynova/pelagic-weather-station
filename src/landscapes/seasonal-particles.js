import { randomSequence } from './earth-mesh.js';
import { weatherBatch } from './weather-sprites.js';

const snowColors = ['#b6d1df', '#fffdf4'];
const rainColors = ['#809eac', '#d7e8eb'];
const frostColors = ['#a7c8d0', '#fff9d8'];

function courtTop(x, z) {
  const slope = Math.abs(z + 3.38) / 1.7;
  if (slope < 1 && Math.abs(x) < 4.74) {
    return (
      3.76 - 1.04 * (1 - (1 - slope) ** 1.48) + 0.133 * (Math.abs(x) / 4.74) ** 5 * (0.35 + 0.65 * slope)
    );
  }
  if (Math.abs(x + 4.49) < 0.265 && Math.abs(z - 0.89) < 3.44) return 2.03;
  return 0.045;
}

export function makeSeasonalParticles(root, id, phase, asset = {}) {
  const rand = randomSequence(9601 + id.charCodeAt(0) * 47 + phase * 673);
  const range = (a, b) => a + (b - a) * rand();
  const ground = asset.groundAt ?? courtTop;
  const canopy = asset.particleCanopy;
  const crown = () => (canopy?.length ? canopy[Math.floor(rand() * canopy.length)] : [0, 2, 0]);
  const batches = [];
  // Scatter in loose colonies. The variation in height and speed lets a gust
  // pass through a group without every speck tracing the same line.
  function colony(centres, spreadX, spreadZ) {
    const [x, z] = centres[Math.floor(rand() * centres.length)];
    return [x + spreadX * (rand() + rand() - 1), z + spreadZ * (rand() + rand() - 1)];
  }
  function layer(options, count, size, sample) {
    const particles = [];
    for (let i = 0; i < count; i++) {
      const [x, y, z, dx, dy, dz, period] = sample(i);
      particles.push([x, y, z, dx, dy, dz, 1 / period, rand(), range(...size), range(0, 6.283), rand()]);
    }
    batches.push(weatherBatch(root, options, particles));
  }
  function snowfall(count, wind) {
    layer({ motion: 'snow', colors: snowColors, opacity: 0.89 }, count, [0.033, 0.116], () => {
      const x = range(-4.88, 4.88),
        z = range(-4.88, 4.88),
        y = ground(x, z);
      const h = range(2.7, 5.35);
      return [x, y + 0.025, z, -wind * range(0.6, 1.55), h, -range(0.03, 0.47), h / range(0.55, 1.03)];
    });
  }
  function rain(count, wind) {
    layer({ motion: 'rain', colors: rainColors, opacity: 0.55 }, count, [0.14, 0.42], () => {
      const x = range(-4.91, 4.91),
        z = range(-4.91, 4.91),
        y = ground(x, z);
      const h = range(3.4, 5.45);
      return [x, y + 0.05, z, -wind * h, h, -0.07 * h, h / range(5.8, 8.5)];
    });
  }
  function splash(count, sites) {
    layer({ motion: 'spray', colors: ['#b0cece', '#f9f6d9'], opacity: 0.8 }, count, [0.022, 0.067], () => {
      const [x, z] = sites();
      const a = range(0, 6.283),
        spread = range(0.09, 0.39);
      return [
        x,
        ground(x, z) + 0.036,
        z,
        Math.cos(a) * spread,
        range(0.06, 0.26),
        Math.sin(a) * spread,
        range(0.28, 0.62),
      ];
    });
  }
  function rings(count, sites, scale) {
    layer({ motion: 'ring', colors: ['#849e9d', '#cfe2cf'], opacity: 0.46 }, count, scale, () => {
      const [x, z] = sites();
      return [x, ground(x, z) + 0.024, z, 0, 0, 0, range(1.8, 3.9)];
    });
  }
  function floaters(count, sites, colors, size, reach = 1.1, shape = 'pollen') {
    layer({ motion: 'pollen', shape, colors, opacity: 0.84 }, count, size, () => {
      const [x, y, z] = sites();
      return [x, y, z, reach * range(0.35, 1.5), range(0.03, 0.57), range(-0.2, 0.45), range(3.9, 8.8)];
    });
  }
  function flying(count, sites) {
    layer({ motion: 'insect', colors: ['#97b99b', '#e8e2b6'] }, count, [0.062, 0.142], () => {
      const [x, y, z] = sites();
      return [x, y + 0.06, z, range(-0.55, 1.05), range(-0.15, 0.21), range(-0.54, 0.56), range(3, 6.5)];
    });
  }
  function shedding(count, sites, shape, colors, sizes, wind) {
    layer({ motion: 'leaf', shape, colors, opacity: 0.98 }, count, sizes, () => {
      const [x, y, z] = sites(),
        dx = range(0.25, 1.6) * wind,
        dz = range(0.06, 0.77);
      const end = ground(Math.min(4.95, x + dx), Math.min(4.95, z + dz));
      return [x, y, z, dx, Math.min(-0.12, end + 0.034 - y), dz, range(3.1, 6.9)];
    });
  }
  function driftingMist(count, sites, colors) {
    layer({ motion: 'mist', colors, opacity: 0.19, aspect: 2.8 }, count, [0.38, 0.91], () => {
      const [x, y, z] = sites();
      return [x, y + 0.15, z, range(0.55, 1.45), range(0.06, 0.28), range(0.06, 0.29), range(4.8, 10.3)];
    });
  }
  function frost(count, sites, wind) {
    layer({ motion: 'frost', colors: frostColors, opacity: 0.91 }, count, [0.026, 0.085], () => {
      const [x, y, z] = sites();
      return [x, y, z, wind * range(0.24, 1.36), range(-0.16, 0.13), range(0.05, 0.44), range(2.4, 6)];
    });
  }
  const lakeSites = [
    [-2.3, 1.35],
    [0.1, 0.85],
    [2.05, 0.83],
    [3.2, 2.5],
    [-1.2, 3.6],
  ];
  const fieldSites = [
    [-3.25, 0.1],
    [0.16, 0.44],
    [2.32, 1.4],
    [-1.75, 2.6],
    [0.94, 3.75],
  ];
  function above(sites, spread, lo, hi) {
    const [x, z] = colony(sites, spread, spread * 0.6);
    return [x, ground(x, z) + range(lo, hi), z];
  }
  if (id === 'lake') {
    const surface = () => above(lakeSites, 1.45, 0.06, 0.23);
    if (phase === 0) {
      driftingMist(68, surface, ['#acc5ce', '#d5e2df']);
      frost(315, surface, 0.95);
      rings(70, () => colony(lakeSites, 1.16, 0.7), [0.08, 0.29]);
    } else if (phase === 1) {
      floaters(490, crown, ['#bba362', '#ece0a3'], [0.021, 0.066], 1.7);
      flying(90, () => above(lakeSites, 0.8, 0.12, 0.68));
    } else if (phase === 2) {
      shedding(375, crown, 'chaff', ['#af7137', '#f4bc6b'], [0.072, 0.185], 1.04);
      floaters(210, crown, ['#ac8855', '#dfc38b'], [0.018, 0.059], 1.1);
    } else {
      snowfall(1880, 0.63);
      driftingMist(42, surface, ['#a4c3d0', '#e0ebea']);
    }
  } else if (id === 'pine') {
    if (phase === 0) {
      shedding(172, crown, 'needle', ['#738348', '#b9a45b'], [0.095, 0.27], 2.4);
      floaters(540, crown, ['#c3ad63', '#f2db9a'], [0.028, 0.083], 2.15);
    } else if (phase === 1) {
      frost(740, crown, 1.5);
      driftingMist(
        55,
        () =>
          above(
            [
              [-3, -1],
              [1.6, -1.25],
              [0.8, 2],
            ],
            1.8,
            0.14,
            0.6,
          ),
        ['#9cb4ad', '#cad9d0'],
      );
    } else if (phase === 2) {
      rain(2550, 0.29);
      splash(480, () => [range(-4.68, 4.68), range(-4.68, 4.68)]);
    } else {
      snowfall(2040, 1.28);
      frost(330, crown, 1.34);
    }
  } else if (id === 'court') {
    if (phase === 0) {
      rain(2250, 0.13);
      const drips = () => [range(-4.56, 4.56), range(-1.65, -1.39)];
      splash(320, drips);
      // Impacts on the three existing tileside pools coincide spatially with their rivulets.
      rings(
        65,
        () =>
          colony(
            [
              [-3.38, -1.56],
              [0.24, -1.54],
              [3.27, -1.52],
            ],
            0.43,
            0.15,
          ),
        [0.09, 0.27],
      );
    } else if (phase === 1) {
      floaters(440, crown, ['#b3b06e', '#f7df97'], [0.024, 0.075], 1.65);
      flying(50, () =>
        above(
          [
            [-2.3, 2.4],
            [-1.5, 0.6],
            [1.1, 2.65],
          ],
          0.94,
          0.24,
          1.4,
        ),
      );
    } else if (phase === 2) {
      shedding(108, crown, 'maple', ['#a9401d', '#e1a54e'], [0.105, 0.245], 1.6);
      floaters(150, crown, ['#b88852', '#d5bc87'], [0.02, 0.057], 1.45);
    } else {
      snowfall(1810, 0.79);
      frost(
        215,
        () =>
          above(
            [
              [-3.55, -2.02],
              [1.83, -1.92],
              [-2.13, 2.03],
            ],
            0.7,
            0.15,
            0.31,
          ),
        0.78,
      );
    }
  } else if (id === 'rice') {
    const paddy = () => above(fieldSites, 1.9, 0.14, 0.4);
    if (phase === 0) {
      driftingMist(78, paddy, ['#a7c7be', '#e2dec2']);
      flying(80, paddy);
      floaters(230, paddy, ['#a6ac76', '#e2da99'], [0.022, 0.055]);
    } else if (phase === 1) {
      floaters(660, paddy, ['#adc46e', '#ecdd8c'], [0.025, 0.071], 1.55);
      flying(126, paddy);
    } else if (phase === 2) {
      shedding(
        480,
        () => above(fieldSites, 1.8, 0.34, 0.81),
        'chaff',
        ['#b0873f', '#f5d58a'],
        [0.065, 0.183],
        1.13,
      );
      floaters(285, paddy, ['#d5af69', '#eee1ae'], [0.02, 0.055], 1.15);
    } else {
      frost(850, () => above(fieldSites, 2.4, 0.03, 0.29), 1.02);
      driftingMist(80, paddy, ['#aabaaf', '#d8dfd0']);
    }
  }
  return (t, dt, camera, renderer) => {
    const canvas = renderer?.domElement;
    for (const update of batches)
      update(t, canvas?.height || 720, Boolean(canvas && canvas.clientWidth < 760));
  };
}
