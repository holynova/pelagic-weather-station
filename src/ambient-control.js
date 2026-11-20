import { icon } from './icons.js';
import { createSoundscape } from './soundscape.js';

const preferenceKey = 'observatory-ambient-sound';

export function ambientControl(sceneId, initialPhase = 0) {
  const button = document.querySelector('#audio');
  const Context = window.AudioContext || window.webkitAudioContext;
  let phase = initialPhase, submerged = false, wanted = false;
  let ctx, output, voice, suspendTimer;

  // Keep the visitor's choice when a scene link navigates within this tab.
  try { wanted = sessionStorage.getItem(preferenceKey) === 'on'; } catch {}
  function playing() {
    return Boolean(wanted && !document.hidden && ctx?.state === 'running' && voice);
  }
  function paint() {
    const on = playing();
    const glyph = button.querySelector('[data-icon]');
    glyph.dataset.icon = on ? 'sound' : 'mute';
    glyph.innerHTML = icon(glyph.dataset.icon);
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? '关闭环境音' : '开启环境音';
    button.setAttribute('aria-label', button.title);
  }
  function volume(value, fade) {
    const param = output.gain, now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, fade);
  }
  function apply() {
    clearTimeout(suspendTimer);
    if (!Context) return;
    if (!wanted || document.hidden) {
      if (ctx && ctx.state !== 'closed') {
        volume(0, 0.018);
        if (document.hidden) ctx.suspend().catch(() => {});
        else suspendTimer = setTimeout(() => {
          if (!wanted && ctx) ctx.suspend().catch(() => {});
        }, 140);
      }
      paint();
      return;
    }
    if (!ctx) {
      ctx = new Context();
      output = ctx.createGain();
      output.gain.value = 0;
      output.connect(ctx.destination);
      ctx.onstatechange = paint;
    }
    // Start resume inside the click handler, including when autoplay was blocked on navigation.
    const activeContext = ctx;
    ctx.resume().then(() => {
      if (ctx !== activeContext || !wanted || document.hidden || ctx.state !== 'running') return;
      if (!voice) {
        voice = createSoundscape(ctx, sceneId, output);
        voice.setPhase(phase);
        voice.setUnderwater(submerged);
      }
      volume(1, 0.12);
      paint();
    }).catch(paint);
  }
  function restoreOnGesture(event) {
    if (wanted && ctx?.state !== 'running' && !button.contains(event.target)) apply();
  }
  button.hidden = !Context;
  button.onclick = () => {
    wanted = !playing();
    try { sessionStorage.setItem(preferenceKey, wanted ? 'on' : 'off'); } catch {}
    apply();
  };
  document.addEventListener('click', restoreOnGesture);
  document.addEventListener('visibilitychange', apply);
  window.addEventListener('pagehide', () => {
    clearTimeout(suspendTimer);
    voice?.dispose();
    voice = null;
    if (ctx) {
      ctx.onstatechange = null;
      ctx.close().catch(() => {});
      ctx = null;
    }
  });
  window.addEventListener('pageshow', (event) => { if (event.persisted) apply(); });
  paint();
  if (wanted) apply();
  return {
    setPhase(index) {
      phase = index;
      voice?.setPhase(index);
    },
    setUnderwater(value) {
      submerged = value;
      voice?.setUnderwater(value);
    },
    triggerThunder() {
      if (playing()) voice.triggerThunder();
    },
  };
}
