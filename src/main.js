import './style.css';
import {weatherSky} from './sky.js';
import {startWorld} from './world.js';
import {icon} from './icons.js';
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const states=[
{name:'风平浪静',en:'CALM SEAS',wind:3,wave:'0.3',temp:18,amp:.105,rain:0,deep:'#245c66',lit:'#8bc7bb',sun:'#ffead1',sky:'#d7edee',field:'#385356'},
{name:'暴风骤雨',en:'THUNDERSTORM',wind:42,wave:'4.8',temp:12,amp:1.02,rain:1,deep:'#06293c',lit:'#437f94',sun:'#e6decd',sky:'#c8deef',field:'#32464c'},
{name:'夕阳西下',en:'GOLDEN HOUR',wind:8,wave:'0.9',temp:21,amp:.27,rain:0,deep:'#183e53',lit:'#6e8b93',sun:'#ffae64',sky:'#f2b0a1',field:'#664e48'},
{name:'晴空万里',en:'CLEAR SKIES',wind:12,wave:'1.4',temp:26,amp:.42,rain:0,deep:'#106478',lit:'#4dc7cc',sun:'#fff4cf',sky:'#b4ddff',field:'#315562'}];
const $=q=>document.querySelector(q);
function thumbnail(id){
const canvas=document.createElement('canvas');canvas.width=200;canvas.height=144;const c=canvas.getContext('2d');
let seed=35+id*19;const rand=()=>((seed=(seed*16807)%2147483647)-1)/2147483646;
const cols=[['#729495','#f5dcaf','#639c9c','#325f69'],['#283b4c','#819698','#4c7382','#1b3b4c'],['#a05c79','#ffa95f','#c67b69','#534d68'],['#4a9dbb','#b6e2e4','#4cadd0','#276779']][id];
const horizon=86;const sky=c.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,cols[0]);sky.addColorStop(1,cols[1]);c.fillStyle=sky;c.fillRect(0,0,200,horizon);
if(id!==1){const x=id===2?129:146,y=id===2?76:38,r=id===2?12:9;const glow=c.createRadialGradient(x,y,1,x,y,r*3);glow.addColorStop(0,'#fff4c8');glow.addColorStop(.4,'#ffdf9c66');glow.addColorStop(1,'#fff4cf00');c.fillStyle=glow;c.fillRect(0,0,200,horizon);c.fillStyle='#ffedbd';c.beginPath();c.arc(x,y,r,0,7);c.fill()}
for(let i=0;i<(id===1?95:32);i++){const x=rand()*242-22,y=rand()*59+(id===1?0:8);c.fillStyle=id===1?'rgba(28,43,58,.13)':id===2?'rgba(121,82,106,.11)':'rgba(244,248,234,.18)';c.beginPath();c.ellipse(x,y,8+rand()*30,2+rand()*(id===1?10:4),0,0,7);c.fill()}
if(id===1){c.beginPath();c.moveTo(113,24);c.lineTo(98,50);c.lineTo(105,48);c.lineTo(91,73);c.lineTo(113,43);c.lineTo(106,45);c.lineTo(118,24);c.fillStyle='#e8e8cf';c.fill()}
c.beginPath();c.moveTo(0,horizon);for(let x=0;x<=200;x+=3)c.lineTo(x,horizon-3-5*Math.sin(x*.046+id)-3*Math.cos(x*.084)-rand()*2);c.lineTo(200,horizon+2);c.lineTo(0,horizon+2);c.fillStyle=cols[3];c.fill();
const water=c.createLinearGradient(0,horizon,0,144);water.addColorStop(0,cols[2]);water.addColorStop(1,cols[3]);c.fillStyle=water;c.fillRect(0,horizon,200,60);
for(let i=0;i<380;i++){const x=rand()*200,y=horizon+rand()*58;c.strokeStyle=(Math.abs(x-129)<(y-75)*.52&&id===2)?'rgba(255,207,133,.68)':'rgba(197,230,220,.26)';c.lineWidth=(y-horizon)/55+.45;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+rand()*6,y-(id===1?rand()*4:1),x+3+rand()*13,y);c.stroke()}
canvas.className='thumb';canvas.ariaHidden='true';return canvas}
let index=1,world,auto=false,timer=0;let context=null,filter=null,gain=null,sounding=false;
const cards=states.map((w,i)=>{const b=document.createElement('button');b.className='card';b.innerHTML='<span><strong>'+w.name+'</strong><small>'+w.en+'</small></span>';b.prepend(thumbnail(i));b.onclick=()=>{select(i);schedule()};$('#cards').append(b);return b});
const setSky=weatherSky();
function select(i){index=i;const w=states[i];setSky(w.en);for(const [q,v] of [['#weather-title',w.name],['#weather-en',w.en],['#wind',w.wind],['#wave',w.wave],['#temp',w.temp]])$(q).textContent=v;document.documentElement.style.setProperty('--field',w.field);cards.forEach((b,n)=>{b.classList.toggle('selected',n===i);b.setAttribute('aria-pressed',n===i)});world?.set(w);tuneSound()}
function schedule(){clearTimeout(timer);if(auto&&!document.hidden)timer=setTimeout(()=>{select((index+1)%states.length);schedule()},12000)}
$('#autoplay').onclick=()=>{auto=!auto;$('#autoplay').setAttribute('aria-pressed',auto);$('#autoplay [data-icon]').innerHTML=icon(auto?'pause':'play');$('.play-label').textContent=auto?'暂停轮播':'自动轮播';schedule()};
function tuneSound(){if(!context)return;filter.frequency.setTargetAtTime([490,2650,680,970][index],context.currentTime,.7);gain.gain.setTargetAtTime(sounding&&!document.hidden?[.12,.22,.14,.16][index]:0,context.currentTime,.4)}
$('#audio').onclick=async()=>{if(!context){context=new AudioContext();const buffer=context.createBuffer(1,context.sampleRate*7,context.sampleRate);const d=buffer.getChannelData(0);let last=0;for(let i=0;i<d.length;i++){last=last*.86+.14*(Math.random()*2-1);d[i]=last*2.2}const src=context.createBufferSource();src.buffer=buffer;src.loop=true;filter=context.createBiquadFilter();filter.type='lowpass';gain=context.createGain();gain.gain.value=0;src.connect(filter).connect(gain).connect(context.destination);src.start();const swell=context.createOscillator(),depth=context.createGain();swell.frequency.value=.15;depth.gain.value=210;swell.connect(depth).connect(filter.frequency);swell.start()}await context.resume();sounding=!sounding;tuneSound();const b=$('#audio');b.firstElementChild.innerHTML=icon(sounding?'sound':'mute');b.setAttribute('aria-pressed',sounding);b.title=sounding?'关闭环境音':'开启环境音';b.setAttribute('aria-label',b.title)};
document.addEventListener('visibilitychange',()=>{schedule();tuneSound()});
const full=$('#fullscreen');if(!document.fullscreenEnabled)full.hidden=true;full.onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()};document.addEventListener('fullscreenchange',()=>{full.firstElementChild.innerHTML=icon(document.fullscreenElement?'shrink':'expand');full.title=document.fullscreenElement?'退出全屏':'全屏';full.setAttribute('aria-label',full.title)});
select(1);try{world=startWorld($('#world'),states[index])}catch(err){console.error(err);$('#scene-status').hidden=false;$('#scene-status').textContent='三维场景需要 WebGL 2，请在启用硬件加速的浏览器中打开。'}
