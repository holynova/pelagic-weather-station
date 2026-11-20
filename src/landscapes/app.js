import { atlas } from './catalog.js';
import { stage } from './stage.js';
import { ambientControl } from '../ambient-control.js';
import { icon } from '../icons.js';

const builders = {
  lake: () => import('./alpine.js').then((m) => m.buildLake),
  pine: () => import('./alpine.js').then((m) => m.buildPine),
  court: () => import('./courtyard.js').then((m) => m.buildCourtyard),
  tide: () => import('./tide.js').then((m) => m.buildTide),
  rice: () => import('./terraces.js').then((m) => m.buildTerraces),
  isles: () => import('./sky-isles.js').then((m) => m.buildIsles),
  grove: () => import('./moon-grove.js').then((m) => m.buildGrove),
  orrery: () => import('./star-orrery.js').then((m) => m.buildOrrery),
  ruins: () => import('./buried-city.js').then((m) => m.buildBuriedCity),
  harbor: () => import('./frozen-harbor.js').then((m) => m.buildFrozenHarbor),
  ashwood: () => import('./ash-forest.js').then((m) => m.buildAshForest),
  dunes: () => import('./dunes.js').then((m) => m.buildDunes),
};
const $ = (s) => document.querySelector(s);
export async function start(id) {
  const info = atlas[id],
    build = await builders[id]();
  $('.viewport').setAttribute('aria-label', info.title + '三维观测窗口');
  $('#world').setAttribute('aria-label', '可旋转和缩放的' + info.title + '三维模型');
  $('.eyebrow').innerHTML = '<em></em>' + info.title + ' <span>/ ' + info.en + '</span>';
  const note = document.createElement('p');
  note.className = 'scene-note';
  $('.instruments').replaceWith(note);
  $('.view-selector').innerHTML =
    '<button type="button" data-view="wide" aria-pressed="true">全景</button><button type="button" data-view="detail" aria-pressed="false">细看</button>';
  $('.deck-head h2').innerHTML =
    '<span data-icon="sliders"></span>' + info.cycle + ' <small>' + info.cycleEn + '</small>';
  $('.weather-deck').setAttribute('aria-label', info.cycle);
  const ambience = ambientControl(id);
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  const full = $('#fullscreen');
  full.hidden = !document.fullscreenEnabled;
  full.onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  document.addEventListener('fullscreenchange', () => {
    full.firstElementChild.innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand');
    full.title = document.fullscreenElement ? '退出全屏' : '全屏';
    full.setAttribute('aria-label', full.title);
  });
  $('#weather-title').setAttribute('aria-live', 'polite');
  const scene = stage($('#world'), id);
  let current = -1,
    timer,
    auto = false;
  const cards = info.phases.map(([label, en, , field], i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card';
    const thumb = new Image();
    thumb.className = 'thumb';
    thumb.alt = '';
    thumb.style.backgroundColor = field;
    thumb.src = '/previews/' + id + '-' + i + '.webp';
    btn.innerHTML = '<span><strong>' + label + '</strong><small>' + en + '</small></span>';
    btn.prepend(thumb);
    $('#cards').append(btn);
    btn.onclick = () => {
      select(i);
      schedule();
    };
    return btn;
  });
  function select(i) {
    if (i === current) return;
    const state = info.phases[i];
    scene.change(build, i, state);
    current = i;
    ambience.setPhase(i);
    $('#weather-title').textContent = state[0];
    $('#weather-en').textContent = state[1];
    note.textContent = state[2];
    document.documentElement.style.setProperty('--field', state[3]);
    cards.forEach((b, j) => {
      b.classList.toggle('selected', j === i);
      b.setAttribute('aria-pressed', j === i);
    });
  }
  function schedule() {
    clearTimeout(timer);
    if (auto && !document.hidden)
      timer = setTimeout(() => {
        select((current + 1) % 4);
        schedule();
      }, 12000);
  }
  $('#autoplay').onclick = () => {
    auto = !auto;
    $('#autoplay').setAttribute('aria-pressed', auto);
    $('#autoplay [data-icon]').innerHTML = icon(auto ? 'pause' : 'play');
    $('.play-label').textContent = auto ? '暂停轮播' : '自动轮播';
    schedule();
  };
  document.addEventListener('visibilitychange', schedule);
  const views = Array.from(document.querySelectorAll('[data-view]'));
  views.forEach(
    (b) =>
      (b.onclick = () => {
        scene.setView(b.dataset.view === 'detail');
        views.forEach((v) => v.setAttribute('aria-pressed', v === b));
      }),
  );
  select(0);
  document.body.classList.remove('loading-landscape');
  $('#scene-status').hidden = true;
}
