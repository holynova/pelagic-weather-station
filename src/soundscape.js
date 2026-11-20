// Continuous air/water underneath individually placed, non-looping field sounds.
// Each phase sets the colour and level of both beds and the recurrence of two cues.
const cue = (name, min, max) => ({ name, min, max });
const mix = (airHz, airGain, detailHz, detailGain, ...cues) =>
  ({ airHz, airGain, detailHz, detailGain, cues });

const profiles = {
  ruins: [
    mix(570, .19, 2060, .10, cue('sand', 2.8, 5.5), cue('looseSign', 6.2, 12)),
    mix(980, .34, 2430, .21, cue('sand', 1.5, 3.1), cue('looseSign', 3.4, 7.8)),
    mix(425, .14, 1340, .075, cue('railCooling', 3.6, 8.2), cue('slip', 6, 10)),
    mix(310, .12, 1030, .052, cue('signalRelay', 4.4, 8.7), cue('railCooling', 7, 15)),
  ],
  harbor: [
    mix(510, .18, 1290, .09, cue('icePressure', 4, 8), cue('hull', 6.4, 14)),
    mix(870, .32, 2310, .21, cue('snow', 1.9, 4.1), cue('rigging', 5.5, 11)),
    mix(365, .16, 960, .09, cue('icePressure', 1.9, 4.6), cue('lap', 3.7, 7.9)),
    mix(275, .13, 820, .05, cue('hull', 6.7, 12.8), cue('ice', 6.3, 13.5)),
  ],
  ashwood: [
    mix(470, .17, 1360, .10, cue('ashSift', 2.6, 5.9), cue('wood', 7, 15)),
    mix(325, .15, 1730, .10, cue('cinder', 1.4, 3.6), cue('ashSift', 4.7, 9.8)),
    mix(690, .17, 2340, .21, cue('rain', 1, 2.6), cue('rill', 3.3, 7.1)),
    mix(440, .12, 1580, .06, cue('leaves', 3.9, 7.3), cue('songbird', 6.6, 13.8)),
  ],
  isles: [
    mix(540, .20, 1750, .10, cue('cloudfall', 3.1, 5.2), cue('songbird', 7.5, 16)),
    mix(810, .34, 2350, .16, cue('cloudfall', 2.5, 4.3), cue('skywind', 4.7, 9)),
    mix(490, .15, 1540, .09, cue('cloudfall', 3.8, 6), cue('skywind', 6, 13)),
    mix(320, .16, 1080, .06, cue('startrail', 4.1, 9), cue('cloudfall', 7, 12)),
  ],
  grove: [
    mix(390, .13, 1080, .05, cue('dew', 2.4, 5.1), cue('cricket', 6.2, 11)),
    mix(620, .16, 1870, .11, cue('spores', 1.5, 3.5), cue('dew', 3.4, 7.2)),
    mix(350, .15, 1160, .08, cue('mycelium', 3.6, 6.8), cue('spores', 2.5, 5)),
    mix(260, .11, 810, .04, cue('dew', 5.6, 11), cue('mycelium', 8.2, 15)),
  ],
  orrery: [
    mix(400, .14, 1340, .05, cue('escapement', 1.4, 2.7), cue('brass', 5.5, 10)),
    mix(510, .17, 1810, .07, cue('escapement', .85, 1.65), cue('startrail', 5.1, 9)),
    mix(215, .19, 790, .045, cue('eclipse', 4.9, 7.8), cue('escapement', 3, 6.2)),
    mix(325, .12, 1130, .045, cue('brass', 5, 9.5), cue('escapement', 3.2, 6)),
  ],
  ocean: [
    mix(400, .22, 1750, .10, cue('lap', 2.2, 4.5), cue('rigging', 6, 14)),
    mix(960, .40, 2400, .30, cue('breaker', 2.2, 3.9), cue('rain', .8, 1.9)),
    mix(520, .24, 1600, .09, cue('wash', 3.4, 6.2), cue('gull', 9, 18)),
    mix(740, .26, 1950, .13, cue('wash', 2.8, 5.3), cue('rigging', 6, 13)),
  ],
  lake: [
    mix(530, .13, 1280, .13, cue('rill', 1.2, 3.1), cue('ice', 5, 12)),
    mix(640, .16, 1720, .08, cue('lap', 2.5, 5), cue('songbird', 4, 12)),
    mix(690, .19, 2270, .09, cue('leaves', 2.1, 5), cue('lap', 4, 8)),
    mix(380, .15, 810, .05, cue('ice', 5, 11), cue('snow', 6, 13)),
  ],
  pine: [
    mix(830, .25, 1830, .14, cue('needles', 2.3, 5.8), cue('wood', 7, 16)),
    mix(410, .14, 1540, .05, cue('needles', 4.8, 9), cue('songbird', 8, 15)),
    mix(1010, .25, 2990, .28, cue('rain', .8, 1.8), cue('needles', 2.8, 6.5)),
    mix(460, .16, 1150, .07, cue('snow', 3.5, 8), cue('wood', 7, 15)),
  ],
  court: [
    mix(710, .17, 2580, .19, cue('eaves', .6, 1.8), cue('rain', 1.1, 2.8)),
    mix(570, .13, 1880, .07, cue('cicada', 3.1, 7), cue('songbird', 5, 12)),
    mix(690, .15, 2110, .10, cue('leaves', 2.4, 5.7), cue('leafFall', 1.5, 5)),
    mix(350, .10, 1030, .04, cue('snow', 5.2, 11), cue('eaves', 8, 15)),
  ],
  tide: [
    mix(570, .27, 1450, .15, cue('breaker', 3.1, 5.5), cue('gull', 10, 21)),
    mix(480, .21, 1780, .13, cue('shingle', 2.2, 5), cue('rill', 2.1, 4.5)),
    mix(450, .15, 1190, .07, cue('pool', 1.5, 4.1), cue('gull', 9, 19)),
    mix(610, .25, 1630, .13, cue('wash', 2.5, 5.2), cue('shingle', 4, 9)),
  ],
  rice: [
    mix(530, .15, 1290, .13, cue('rill', 1.1, 3.4), cue('frog', 3.5, 8)),
    mix(690, .17, 2170, .10, cue('blades', 2.2, 4.6), cue('cicada', 4, 8)),
    mix(780, .18, 1610, .12, cue('grain', 1.8, 4.4), cue('cricket', 3.8, 8)),
    mix(390, .13, 920, .05, cue('stubble', 4, 9), cue('songbird', 11, 19)),
  ],
  dunes: [
    mix(610, .17, 2010, .09, cue('sand', 3.1, 6.3), cue('slip', 8, 17)),
    mix(840, .21, 2980, .14, cue('sand', 1.8, 4.5), cue('slip', 5, 11)),
    mix(530, .18, 1620, .12, cue('slip', 3, 7), cue('sand', 4.1, 8)),
    mix(380, .23, 1050, .09, cue('duneWind', 3.2, 7), cue('sand', 5, 12)),
  ],
};
const submerged = mix(185, .32, 290, .10, cue('bubbles', 2.2, 5.4), cue('hull', 7, 15));
const between = (a, b) => a + Math.random() * (b - a);

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 4.37), ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let low = 0, mid = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      low = .994 * low + .006 * white;
      mid = .90 * mid + .10 * white;
      data[i] = .24 * white + 1.2 * mid + 2.55 * low;
    }
    // Cross the loop seam in the waveform itself; the two ears use independent noise.
    const seam = Math.round(ctx.sampleRate * .025);
    for (let j = 0; j < seam; j++) {
      const k = data.length - seam + j, u = j / seam;
      data[k] = data[k] * (1 - u) + data[j] * u;
    }
  }
  return buffer;
}

export function createSoundscape(ctx, sceneId, destination = ctx.destination) {
  const phases = profiles[sceneId] || profiles.ocean;
  const noise = noiseBuffer(ctx);
  const output = ctx.createBiquadFilter();
  output.type = 'lowpass';
  output.frequency.value = Math.min(12500, ctx.sampleRate * .46);
  output.Q.value = .5;
  output.connect(destination);
  const voices = new Set();
  let phase = -1, immersed = false, disposed = false, current, due = [];
  let nextGust = 0;

  function bed(type, rate, pan) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    const level = ctx.createGain(), stereo = ctx.createStereoPanner();
    source.buffer = noise;
    source.loop = true;
    source.loopStart = .025;
    source.playbackRate.value = rate;
    filter.type = type;
    filter.Q.value = type === 'bandpass' ? .65 : .55;
    level.gain.value = 0;
    stereo.pan.value = pan;
    source.connect(filter).connect(level).connect(stereo).connect(output);
    source.start(0, between(0, noise.duration));
    return { source, filter, level, stereo };
  }
  const air = bed('lowpass', .91, -.15);
  const detail = bed('bandpass', 1.21, .18);

  function voice(source, filter, at, duration, attack, volume, pan) {
    const env = ctx.createGain(), stereo = ctx.createStereoPanner();
    stereo.pan.value = Math.max(-1, Math.min(1, pan));
    env.gain.value = .00001;
    env.gain.setValueAtTime(.00001, at);
    env.gain.linearRampToValueAtTime(volume, at + attack);
    env.gain.exponentialRampToValueAtTime(.00001, at + duration);
    source.connect(filter).connect(env).connect(stereo).connect(output);
    const item = { source, filter, env, stereo };
    voices.add(item);
    source.onended = () => {
      for (const node of [source, filter, env, stereo]) node.disconnect();
      voices.delete(item);
    };
    source.start(at, ...(source.buffer ? [between(0, noise.duration)] : []));
    source.stop(at + duration + .02);
  }

  function breath(at, duration, attack, hz, endHz, q, level, pan) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    source.buffer = noise;
    source.loop = true;
    source.loopStart = .025;
    source.playbackRate.value = between(.84, 1.18);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    filter.Q.value = q;
    voice(source, filter, at, duration, attack, level, pan);
  }

  function call(at, duration, attack, pitches, level, pan, shape = 'sine') {
    const source = ctx.createOscillator(), filter = ctx.createBiquadFilter();
    source.type = shape;
    source.frequency.setValueAtTime(pitches[0], at);
    for (let i = 1; i < pitches.length; i++) {
      source.frequency.exponentialRampToValueAtTime(pitches[i], at + duration * i / (pitches.length - 1));
    }
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(7600, Math.max(...pitches) * 2.6);
    filter.Q.value = .55;
    voice(source, filter, at, duration, attack, level, pan);
  }

  function event(name, at) {
    const p = between(-.74, .74), d = between(.83, 1.19);
    function spray(n, spacing, frequency, strength) {
      for (let i = 0; i < n; i++) {
        const t = at + spacing * (i + between(0, .45)), hz = frequency * between(.6, 1.37);
        breath(t, between(.028, .094), .004, hz, hz * .67, .8, strength * between(.45, 1.15), p + between(-.17,.17));
      }
    }
    function drops(n, pitch, surface) {
      for (let i = 0; i < n; i++) {
        const t = at + i * between(.066, .15), hz = pitch * between(.7, 1.40);
        // A water cavity rings upwards briefly; contact on tile adds a drier tap.
        call(t, .086 * d, .003, [hz * .72, hz, hz * 1.15], surface ? .030 : .021, p);
        breath(t, .045, .002, surface ? 2200 : 1450, 680, .8, surface ? .27 : .14, p);
      }
    }
    switch (name) {
      case 'looseSign':
        breath(at, .72 * d, .075, 580, 830, 5.1, .23, p);
        call(at + .31, .42, .007, [440 * d, 403 * d], .018, p, 'triangle');
        break;
      case 'railCooling':
        for (const [ratio, duration, level] of [[1, 1.22, .016], [2.63, .41, .006]]) {
          const hz = 312 * d * ratio;
          call(at, duration, .003, [hz, hz * .994], level, p);
        }
        break;
      case 'signalRelay':
        breath(at, .041, .002, 2360, 820, 1.8, .25, p);
        call(at + .012, .27, .035, [126, 124], .016, p, 'triangle');
        breath(at + .31, .05, .002, 1480, 610, 1.4, .21, p);
        break;
      case 'icePressure':
        breath(at, 1.9 * d, .35, 155, 67, 1.5, .40, p);
        call(at + .21, .82 * d, .008, [1100 * d, 429 * d, 192], .022, -p);
        spray(4, .075, 2330, .19);
        break;
      case 'ashSift':
        breath(at, 1.65 * d, .42, 1930, 1230, 1.1, .29, p);
        spray(4, .13, 1570, .11);
        break;
      case 'cinder':
        spray(5, .09, 2390, .25);
        breath(at + .12, .31, .014, 520, 220, 1.2, .25, p);
        break;
      case 'cloudfall':
        breath(at, 2.9 * d, .6, 1510, 750, .55, .34, p);
        breath(at + .29, 2.4 * d, .49, 3100, 1500, .7, .15, p * .72);
        break;
      case 'skywind':
        breath(at, 3.2 * d, .86, 520, 840, 2.9, .30, p);
        break;
      case 'startrail': {
        const hz = between(780, 1100);
        call(at, 1.6, .16, [hz, hz * .96], .014, p);
        call(at + .17, 1.25, .17, [hz * 1.5, hz * 1.47], .008, -p);
        break;
      }
      case 'dew':
        drops(1, 1320, false);
        call(at + .08, .67, .012, [760 * d, 740 * d], .010, -p * .55);
        break;
      case 'spores':
        spray(7, .13, 2310, .105);
        breath(at + .20, 1.35, .42, 1430, 770, 1.4, .17, p);
        break;
      case 'mycelium':
        for (let i = 0; i < 3; i++) {
          const hz = 164.81 * [1, 1.5, 2][i];
          call(at + i * .28, 1.75 - i * .18, .26, [hz * .985, hz], .023 - i * .005, p * (i - 1));
        }
        break;
      case 'escapement':
        for (let i = 0; i < 2; i++) {
          const t = at + i * .21, hz = i ? 650 : 805;
          breath(t, .058, .002, 2480, 1170, 1.4, .30, p);
          call(t, .15, .002, [hz, hz * .996], .015, p, 'triangle');
        }
        break;
      case 'brass':
        for (const [ratio, length, gain] of [[1, 1.8, .020], [2.42, .78, .008], [3.85, .32, .004]]) {
          const hz = 330 * d * ratio;
          call(at, length, .008, [hz, hz * .997], gain, p);
        }
        break;
      case 'eclipse':
        call(at, 3.6, .88, [77, 73.4, 78], .030, p, 'triangle');
        breath(at + .38, 2.7, .72, 370, 190, 2.3, .26, -p);
        break;
      case 'breaker':
      case 'wash':
      case 'lap': {
        const large = name === 'breaker', small = name === 'lap';
        const length = (large ? 3.4 : small ? 1.07 : 2.6) * d;
        breath(at, length, length * .24, large ? 170 : 330, 820, .52, large ? .54 : .33, p);
        breath(at + .18 * length, length * .85, length * .15, small ? 900 : 1950, 820, .68, large ? .47 : .30, p * .55);
        if (small) drops(2, 610, false);
        break;
      }
      case 'rain': spray(9, .085, 2950, .30); break;
      case 'eaves': drops(Math.floor(between(2, 5)), 1140, true); break;
      case 'rill': drops(4, 790, false); break;
      case 'pool': drops(2, 580, false); break;
      case 'bubbles': drops(4, 350, false); break;
      case 'shingle':
        breath(at, 1.55 * d, .25, 1620, 750, .7, .28, p);
        spray(11, .075, 1380, .24); break;
      case 'thunder':
        breath(at, 5.6 * d, .17, 99, 48, .6, 1.09, p * .37);
        breath(at + .49, 3.7, .48, 170, 62, 1.3, .67, -p * .3); break;
      case 'songbird':
      case 'gull': {
        const gull = name === 'gull', n = gull ? 2 : Math.floor(between(2, 5));
        const hz = (gull ? 890 : 2440) * d;
        for (let i = 0; i < n; i++) {
          const base = hz * between(.85, 1.12), length = (gull ? .55 : .17) * between(.77, 1.13);
          call(at + i * (gull ? .68 : .24), length, length * .17,
            [base * .72, base * 1.12, base, base * (gull ? .58 : .88)], gull ? .024 : .018, p, 'triangle');
        }
        break;
      }
      case 'frog':
        for (let i = 0; i < 6; i++) {
          const hz = 175 * d;
          call(at + .051 * i, .07, .015, [hz * .78, hz * 1.3, hz], .029, p, 'sawtooth');
        }
        break;
      case 'cicada':
      case 'cricket': {
        const cicada = name === 'cicada', hz = (cicada ? 3180 : 3860) * d;
        const count = cicada ? 18 : 9;
        for (let i = 0; i < count; i++) {
          const atPulse = at + i * (cicada ? .059 : .047) + (cicada ? 0 : Math.floor(i / 3) * .18);
          breath(atPulse, cicada ? .115 : .065, .012, hz * .95, hz, cicada ? 8 : 22,
            (cicada ? .32 : .22) * (.38 + .62 * Math.sin(Math.PI * (i + 1) / (count + 1))), p);
        }
        break;
      }
      case 'ice':
        spray(3, .065, 3200, .31);
        call(at + .04, .71 * d, .011, [875 * d, 334 * d, 180], .025, p); break;
      case 'wood':
      case 'rigging':
      case 'hull': {
        const base = (name === 'hull' ? 89 : name === 'wood' ? 213 : 350) * d;
        breath(at, .92 * d, .14, base, base * 1.26, 4.1, .34, p);
        for (let i = 0; i < 4; i++)
          call(at + .064 * i, .095, .012, [base, base * between(1.03, 1.22)], .011, p, 'triangle');
        break;
      }
      case 'snow':
        breath(at, 1.51 * d, .14, 1520, 740, .67, .31, p);
        spray(4, .097, 1130, .10); break;
      case 'grain':
      case 'stubble':
      case 'leafFall':
        spray(name === 'leafFall' ? 3 : 9, .066, name === 'grain' ? 2140 : 1610, .23);
        breath(at, .96 * d, .21, 1470, 830, .85, .24, p); break;
      case 'leaves':
      case 'blades':
      case 'needles': {
        const hz = (name === 'blades' ? 2250 : name === 'needles' ? 1350 : 1800) * d;
        breath(at, 2.4 * d, .64, hz * .64, hz, 1.05, .41, p);
        breath(at + .45, 1.5 * d, .26, hz * 1.52, hz * .84, 1.35, .24, p + .22);
        break;
      }
      case 'sand':
      case 'slip':
      case 'duneWind': {
        const hz = (name === 'duneWind' ? 360 : name === 'slip' ? 1170 : 2640) * d;
        breath(at, 2.45 * d, .67, hz, hz * .62, name === 'duneWind' ? 2.3 : .82, .41, p);
        if (name === 'slip') spray(10, .079, 2600, .17);
        break;
      }
    }
  }

  function setBeds(now, fade) {
    const strength = between(.72, 1.26);
    air.filter.frequency.setTargetAtTime(current.airHz * between(.77, 1.22), now, fade);
    air.level.gain.setTargetAtTime(current.airGain * strength, now, fade);
    detail.filter.frequency.setTargetAtTime(current.detailHz * between(.86, 1.20), now, fade);
    detail.level.gain.setTargetAtTime(current.detailGain * between(.64, 1.35), now, fade);
    detail.stereo.pan.setTargetAtTime(between(-.38, .38), now, fade);
  }
  function fadeEvents(now) {
    for (const v of voices) {
      const gain = v.env.gain;
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
      else { const level = gain.value; gain.cancelScheduledValues(now); gain.setValueAtTime(level, now); }
      gain.setTargetAtTime(.00001, now, .043);
      v.source.stop(now + .25);
    }
  }
  function update() {
    if (disposed || !current || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now >= nextGust) { setBeds(now, between(.64, 1.5)); nextGust = now + between(1.4, 3.8); }
    for (let i = 0; i < due.length; i++) {
      if (due[i] > now + .22) continue;
      const item = current.cues[i], t = Math.max(now + .015, due[i]);
      event(item.name, t);
      due[i] = t + between(item.min, item.max);
    }
  }
  function changeMix() {
    const now = ctx.currentTime;
    fadeEvents(now);
    current = immersed ? submerged : phases[phase];
    output.frequency.setTargetAtTime(immersed ? 710 : Math.min(12500, ctx.sampleRate * .46), now, .34);
    setBeds(now, .37);
    nextGust = now + 2;
    due = current.cues.map((c, i) => now + (i ? between(1.1, 2.6) : between(.25, .75)));
  }
  const timer = setInterval(update, 160);
  return {
    setPhase(index) {
      if (disposed || !phases[index] || phase === index) return;
      phase = index;
      changeMix();
    },
    triggerThunder() {
      if (disposed || sceneId !== 'ocean' || phase !== 1 || immersed || ctx.state !== 'running') return;
      event('thunder', ctx.currentTime + between(1.05, 1.9));
    },
    setUnderwater(on) {
      if (disposed || sceneId !== 'ocean' || immersed === Boolean(on)) return;
      immersed = Boolean(on);
      if (phase >= 0) changeMix();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearInterval(timer);
      for (const v of voices) {
        v.source.onended = null;
        v.source.stop();
        for (const n of [v.source, v.filter, v.env, v.stereo]) n.disconnect();
      }
      voices.clear();
      for (const b of [air, detail]) {
        b.source.stop();
        for (const n of [b.source, b.filter, b.level, b.stereo]) n.disconnect();
      }
      output.disconnect();
    },
  };
}
