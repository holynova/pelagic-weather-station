import './style.css';
import './landscapes/atlas.css';
import { atlas } from './landscapes/catalog.js';

const choice = new URLSearchParams(location.search).get('scene');
const id = Object.hasOwn(atlas, choice) ? choice : 'ocean';
const collection = atlas[id]?.collection ?? 'nature';
const collectionLink = document.querySelector('#collection-nav [data-collection="' + collection + '"]');
collectionLink.setAttribute('aria-current', 'true');
collectionLink.href = id === 'ocean' ? location.pathname : '?scene=' + id;
const nav = document.querySelector('#atlas-nav');
for (const [key, title] of [['ocean', '远海渔船'], ...Object.entries(atlas).map(([k, v]) => [k, v.title])]) {
  if ((atlas[key]?.collection ?? 'nature') !== collection) continue;
  const link = document.createElement('a');
  link.href = key === 'ocean' ? location.pathname : '?scene=' + key;
  link.textContent = title;
  if (key === id) link.setAttribute('aria-current', 'page');
  nav.append(link);
}
if (id === 'ocean') import('./main.js');
else {
  document.body.classList.add('landscape', 'loading-landscape');
  document.title = atlas[id].title + ' · 微景观测站';
  document.querySelector('.identity b').textContent = '微景观测站';
  document.querySelector('.identity small').textContent = 'LANDSCAPE OBSERVATORY';
  document.querySelector('#scene-status').textContent = '正在构建' + atlas[id].title + '…';
  import('./landscapes/app.js')
    .then((m) => m.start(id))
    .catch((err) => {
      console.error(err);
      const status = document.querySelector('#scene-status');
      status.hidden = false;
      status.textContent = '场景加载失败，请检查连接，并确认浏览器支持 WebGL 2。';
    });
}
requestAnimationFrame(() => {
  const current = nav.querySelector('[aria-current]');
  nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
});
