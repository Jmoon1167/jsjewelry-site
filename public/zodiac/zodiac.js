// Zodiac page. One 3D coin is used twice: it turns with the scroll in the introduction, and by hand in the viewer.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadSilverCoin } from './silver.js';

const COINS = ['snake', 'goat', 'tiger'];   // finished coins: each is a folder of the same name
const HOME = document.getElementById('tale').dataset.coin;   // the coin this page is about
const pageOf = id => id === COINS[0] ? '/zodiac/' : `/zodiac/${id}/`;
const ANIMALS = [['Rat', '鼠'], ['Ox', '牛'], ['Tiger', '虎'], ['Rabbit', '兔'], ['Dragon', '龍'], ['Snake', '蛇'], ['Horse', '馬'], ['Goat', '羊'], ['Monkey', '猴'], ['Rooster', '雞'], ['Dog', '狗'], ['Pig', '豬']];
const $ = id => document.getElementById(id), root = document.documentElement, all = s => document.querySelectorAll(s);

// ---- the twelve ----
const oct = (r, c) => `<polygon class="oct ${c}" points="${[...Array(8)].map((_, i) => { const a = (i + .5) * Math.PI / 4; return (50 + r * Math.cos(a)).toFixed(2) + ',' + (50 + r * Math.sin(a)).toFixed(2); }).join(' ')}"/>`;
$('animals').innerHTML = ANIMALS.map(([name, sign]) => {
  const id = name.toLowerCase();
  return COINS.includes(id)
    ? `<li><a href="${id === HOME ? `#${id}" data-open` : `${pageOf(id)}"`}><img src="/zodiac/${id}/thumb.webp" width="500" height="500" alt=""><span class="name">${name}</span></a></li>`
    : `<li><svg viewBox="0 0 100 100" aria-hidden="true">${oct(50, '')}${oct(44, 'in')}<text x="50" y="62.5">${sign}</text></svg><span class="name">${name}</span></li>`;
}).join('');
document.querySelector('.tabs').innerHTML = COINS.map(c => `<button type="button" data-coin="${c}">${c}</button>`).join('');

// ---- renderer ----
let renderer = null, live = root.classList.contains('live');
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (err) { live = false; root.classList.remove('live'); $('loading').textContent = '3D view is not available in this browser'; }
if (renderer) start();

function start() {
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.05, 100);
const canvas = renderer.domElement, controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enabled: false, enableDamping: true, dampingFactor: .08, enablePan: false, rotateSpeed: .8, zoomSpeed: .9, autoRotateSpeed: 1.6 });

let needs = true;
const requestRender = () => { needs = true; };
const loads = {}, silver = {}; let current = null, lightAngle = 0, viewing = false;
function load(name) {
  return loads[name] ||= loadSilverCoin(renderer, '/zodiac/' + name + '/', requestRender).then(s => {
    silver[name] = s; s.setLight(lightAngle); scene.add(s.group); show(); return s;
  });
}
function show() { for (const k in silver) silver[k].group.visible = (k === (viewing ? current : HOME)); requestRender(); }
function setLight(a) { for (const k in silver) silver[k].setLight(a); }
const failed = err => { console.error(err); $('loading').textContent = 'Model could not load'; root.classList.remove('live'); live = false; };

// ---- introduction: one pose per scene; the coin keeps turning the same way round ----
//            turn           tilt  size  roll   centre of interest  light
const POSES = [
  { az: -.44,            el: .13,  s: 1,    roll: .05,  ty: 0,   light: .58, sway: .18 },
  { az: .2,              el: .04,  s: 1.62, roll: 0,    ty: .14, light: .15, sway: .3 },
  { az: Math.PI - .26,   el: .06,  s: 1,    roll: 0,    ty: 0,   light: -.1, sway: .4 },
  { az: Math.PI * 1.5 + .3, el: .1, s: 1.02, roll: -.3, ty: 0,   light: .4, sway: .18 },
];
const tale = $('tale'), box = $('coin3d'), scenes = [...all('.scene')], scrim = document.querySelector('.scrim');
const mix = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const narrow = () => innerWidth <= 920;
const head = document.querySelector('body > header');
let W = 1, H = 1, tops = [], at = null, sharp = 1, slow = 0;
function measure() {
  if (viewing) return fit();
  root.style.setProperty('--hd', head.offsetHeight + 'px');
  W = box.clientWidth || 1; H = box.clientHeight || 1;
  tops = scenes.map(s => s.querySelector('.say').offsetTop);   // where the words start: on phones the coin sits above them
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * sharp); renderer.setSize(W, H, false);
  camera.aspect = W / H; requestRender();
}
function storyAt() { return clamp((scrollY - tale.offsetTop) / (tale.offsetHeight - H) * (POSES.length - 1), 0, POSES.length - 1); }
function drawStory(now, dt) {
  const goal = storyAt();
  at = at === null ? goal : mix(at, goal, 1 - Math.exp(-dt / 110));
  if (Math.abs(at - goal) < .0005) at = goal;
  const i = Math.min(Math.floor(at), POSES.length - 2), f = at - i, e = smooth(f, .16, .84), a = POSES[i], b = POSES[i + 1], p = {};
  for (const k in a) p[k] = mix(a[k], b[k], e);
  scenes.forEach((el, n) => { const d = Math.abs(at - n), o = 1 - smooth(d, .2, .42); el.style.opacity = o; el.style.transform = `translateY(${(n - at) * 46}px)`; el.classList.toggle('on', o > .5); });
  const t = now / 1000, az = p.az + Math.sin(t * .42) * .07, el = p.el + Math.sin(t * .31) * .025;
  setLight(p.light + Math.sin(t * .5) * p.sway);
  const small = narrow(), HD = Math.max(head.getBoundingClientRect().bottom, 0), clear = (small ? mix(tops[i], tops[i + 1], e) : H) - HD;
  const base = small ? Math.min(W * .84, clear * .9) : Math.min(W * .47, clear * .86);
  const cx = small ? W / 2 : W * .5 + Math.min(W, 1280) * .235, cy = HD + clear * .5;
  scrim.style.opacity = clamp((p.s - 1) / .5, 0, 1);
  const size = base * (1 + (p.s - 1) * (small ? .7 : 1)), dist = H / (size * .9239 * Math.tan(THREE.MathUtils.degToRad(12)));
  camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  camera.up.set(0, 1, 0);
  camera.position.set(Math.sin(az) * Math.cos(el) * dist, p.ty + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(0, p.ty, 0); camera.rotateZ(p.roll); camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  // slower phones: trade a little sharpness for smooth turning
  slow = dt > 30 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 24 && sharp > .5) { sharp *= .8; slow = 0; measure(); }
}

// ---- viewer ----
const VIEWS = { front: [0, 0, 1], back: [0, 0, -1], edge: [0, -1, .13], angle: [0, -.72, .69] };
let fitDist = 6, tween = null;
function fit() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5)); renderer.setSize(w, h, false); camera.aspect = w / h;
  // keep the piece in the clear area between the title and the controls
  const top = document.querySelector('.vhead').getBoundingClientRect().bottom, bottom = document.querySelector('.vfoot').getBoundingClientRect().top;
  const clear = Math.max(bottom - top, h * .3);
  camera.setViewOffset(w, h, 0, -Math.round((top + bottom) / 2 - h / 2), w, h);
  fitDist = 1.12 * h / (Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * Math.min(clear, w) * .94);
  controls.minDistance = fitDist * .22; controls.maxDistance = fitDist * 2.2;
  camera.updateProjectionMatrix(); requestRender();
}
function goView(name, instant) {
  const dir = new THREE.Vector3(...VIEWS[name]).normalize();
  if (instant) { tween = null; camera.up.set(0, 1, 0); camera.position.copy(dir).multiplyScalar(fitDist); controls.target.set(0, 0, 0); controls.update(); return requestRender(); }
  tween = { t0: performance.now(), fromDir: camera.position.clone().normalize(), toDir: dir, fromLen: camera.position.length(), toLen: fitDist };
}
function stepTween(now) {
  if (!tween) return false;
  const k = clamp((now - tween.t0) / 650, 0, 1), e = k * k * (3 - 2 * k), d = tween.fromDir.clone().lerp(tween.toDir, e);
  if (d.lengthSq() < 1e-4) d.set(Math.sin(e * Math.PI), 0, Math.cos(e * Math.PI) * (tween.fromDir.z >= 0 ? 1 : -1));   // straight flip front to back
  camera.position.copy(d.normalize().multiplyScalar(mix(tween.fromLen, tween.toLen, e))); camera.lookAt(0, 0, 0);
  if (k >= 1) tween = null;
  return true;
}
function showCoin(name) {
  current = name;
  all('[data-coin]').forEach(b => b.setAttribute('aria-pressed', b.dataset.coin === name));
  $('specname').textContent = name[0].toUpperCase() + name.slice(1);
  if (!silver[name]) $('loading').classList.remove('done');
  load(name).then(() => { if (current === name) { $('loading').classList.add('done'); show(); } }).catch(failed);
}

// ---- switching between the two; #snake, #goat or #tiger opens the viewer, and links to coins that are not ready yet open this page's coin ----
let pushed = false, opener = null, back = 0;
const wanted = () => { const h = location.hash.slice(1).toLowerCase(); return ANIMALS.some(a => a[0].toLowerCase() === h) ? (COINS.includes(h) ? h : HOME) : null; };
function route() {
  const name = wanted();
  if (name) {
    if (location.hash !== '#' + name) setHash('replaceState', name);
    if (!viewing) {
      back = scrollY; viewing = true; root.classList.add('viewing'); $('stage').append(canvas);
      canvas.style.touchAction = 'none'; controls.enabled = true; lightAngle = 0; $('light').value = 0; setLight(0);
      fit(); goView('front', true); $('close').focus({ preventScroll: true });
    }
    showCoin(name);
  } else {
    if (viewing || !canvas.isConnected) {
      const was = viewing; viewing = false; root.classList.remove('viewing'); controls.enabled = false; controls.autoRotate = false; $('spin').setAttribute('aria-pressed', false); tween = null;
      box.append(canvas); canvas.style.touchAction = 'auto'; pushed = false;
      if (was) { scrollTo(0, back); opener && opener.focus({ preventScroll: true }); }
    }
    measure(); show();
    if (live) load(HOME).then(() => box.classList.add('ready')).catch(failed);
  }
}
function setHash(how, name) { try { history[how](null, '', name ? '#' + name : location.pathname + location.search); } catch (e) { /* some preview frames refuse this */ } }
all('[data-open]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); opener = a; setHash('pushState', a.getAttribute('href').slice(1)); pushed = true; route(); }));
function close() { if (pushed) { history.back(); } else { setHash('replaceState', ''); route(); } }
$('close').addEventListener('click', close);
addEventListener('keydown', e => { if (e.key === 'Escape' && viewing) close(); });
addEventListener('popstate', route); addEventListener('hashchange', route);
all('[data-coin]').forEach(b => b.addEventListener('click', () => { setHash('replaceState', b.dataset.coin); route(); }));
all('[data-view]').forEach(b => b.addEventListener('click', () => goView(b.dataset.view)));
$('spin').addEventListener('click', () => { controls.autoRotate = !controls.autoRotate; $('spin').setAttribute('aria-pressed', controls.autoRotate); });
$('light').addEventListener('input', e => { lightAngle = THREE.MathUtils.degToRad(+e.target.value); setLight(lightAngle); requestRender(); });
controls.addEventListener('change', requestRender); controls.addEventListener('start', () => { tween = null; });
addEventListener('resize', () => { if (viewing) { const k = camera.position.length() / fitDist; fit(); camera.position.setLength(fitDist * k); controls.update(); } else measure(); });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(now - last, 100); last = now;
  if (viewing) {
    const moved = stepTween(now) | controls.update();
    if (needs || moved || controls.autoRotate) { needs = false; renderer.render(scene, camera); }
  } else if (live && tale.getBoundingClientRect().bottom > 0) drawStory(now, dt);
}
route();
document.fonts && document.fonts.ready.then(measure);
requestAnimationFrame(frame);
}
