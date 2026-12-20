// Matemática en mi comunidad — Nivel 1: CTP de Golfito
// Juego web en 3D low-poly (Three.js). Sin compilación: se edita directo.
import * as THREE from './three.module.min.js';

// ---------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------
// Pega aquí la URL de tu Google Apps Script (Hoja de Google) para recibir resultados.
// Vacío = solo se muestra el código de resultados.
const SHEET_URL = '';
const NIVEL = 'N1-GOLFITO';

const HAB = {
  H6: 'Usar π para calcular circunferencias',
  H7: 'Calcular el área de círculos',
  H8: 'Área de figuras compuestas',
  H9: 'Resolver problemas de áreas',
  H10: 'Identificar circunferencias en el entorno',
};

const $ = id => document.getElementById(id);
let yaFallo = false;
function fallo(msg) {
  const el = document.getElementById('error');
  if (!el || yaFallo) return; // conservar el primer error, que es el que explica el problema
  yaFallo = true;
  el.textContent = msg + ' · ' + navigator.userAgent.replace(/.*\((.*?)\).*/, '$1');
  el.classList.remove('hide');
}
addEventListener('error', e => { if (e.message) fallo('Error: ' + e.message + (e.lineno ? ` (línea ${e.lineno})` : '')); });
addEventListener('unhandledrejection', e => { if (e.reason) fallo('Error: ' + (e.reason.message || e.reason)); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => String(Math.round(n * 10000) / 10000).replace('.', ',');

// ---------------------------------------------------------------
// Motor
// ---------------------------------------------------------------
// Teléfonos: menos resolución, sombras más livianas y menos árboles
const MOVIL = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
// Intenta varias configuraciones: algunos teléfonos fallan con la primera
let renderer, errGL = '';
for (const op of [
  { antialias: !MOVIL, powerPreference: 'high-performance' },
  { antialias: false },
  { antialias: false, powerPreference: 'low-power', precision: 'mediump' },
]) {
  try { renderer = new THREE.WebGLRenderer({ canvas: $('cv'), ...op }); break; }
  catch (e) { errGL = e.message; }
}
// Sin WebGL: el juego sigue en "modo ilustrado" (escenas 2D, misma historia y preguntas)
const MODO2D = !renderer || location.hash === '#modo2d';
if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, MOVIL ? 1.25 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
}
if (MODO2D) document.body.classList.add('modo2d');

let scene = new THREE.Scene();
let camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
let baseFov = 55;
let current = { update() {} };
const clock = new THREE.Clock();
let T = 0;

function resize() {
  const w = innerWidth, h = innerHeight;
  if (renderer) renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? baseFov + 22 : baseFov;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

function setScene(s, cam, fov = 55) {
  scene = s; camera = cam; baseFov = fov; resize();
}

if (renderer && !MODO2D) renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  T += dt;
  current.update(dt, T);
  renderer.render(scene, camera);
});

// ---------------------------------------------------------------
// Utilidades 3D
// ---------------------------------------------------------------
const matCache = new Map();
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...o }));
  return matCache.get(k);
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const box = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? M(c) : c, x, y, z, p);
const cyl = (rt, rb, h, seg, c, x, y, z, p) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'string' ? M(c) : c, x, y, z, p);

function ctex(w, h, draw, rep) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.userData = { canvas: c, ctx: g };
  return t;
}
function noiseTex(base, spots, n = 260, size = 128, rep = [1, 1]) {
  return ctex(size, size, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      g.fillStyle = spots[i % spots.length];
      const s = 2 + Math.random() * 5;
      g.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  }, rep);
}
function grassTex(rep, base = '#5c9c49') {
  return ctex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const cs = ['#56943f', '#64a651', '#4e8a3c', '#6aac57'];
    for (let i = 0; i < 2200; i++) { g.fillStyle = cs[i & 3]; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3 + Math.random() * 3); }
  }, [rep, rep]);
}
function signTex(lines, { bg = '#ffffff', fg = '#14213d', w = 512, h = 160, font = 'Baloo 2', size = 54, border } = {}) {
  return ctex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const L = Array.isArray(lines) ? lines : [lines];
    L.forEach((t, i) => {
      const sz = i === 0 ? size : size * 0.62;
      g.font = `800 ${sz}px '${font}', sans-serif`;
      g.fillText(t, w / 2, h / 2 + (i - (L.length - 1) / 2) * size * 0.95);
    });
  });
}
function plane(w, h, mat, x, y, z, p) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  if (p) p.add(m);
  return m;
}
function skyTex(top, bottom) {
  return ctex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
function lights(s, { sun = [-15, 25, 12], range = 25, hemi = 1.05, power = 2.3 } = {}) {
  s.add(new THREE.HemisphereLight('#e4f3ff', '#5d7a4a', hemi));
  const d = new THREE.DirectionalLight('#fff1d8', power);
  d.position.set(...sun);
  d.castShadow = true;
  d.shadow.mapSize.set(MOVIL ? 1024 : 2048, MOVIL ? 1024 : 2048);
  Object.assign(d.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 1, far: 120 });
  d.shadow.bias = -0.0005;
  s.add(d, d.target);
  return d;
}

// ---------------------------------------------------------------
// Personajes
// ---------------------------------------------------------------
function faceTex(skin, hair, fem) {
  return ctex(64, 64, (g) => {
    g.fillStyle = skin; g.fillRect(0, 0, 64, 64);
    g.fillStyle = hair; g.fillRect(0, 0, 64, 12);
    if (fem) { g.fillRect(0, 0, 10, 30); g.fillRect(54, 0, 10, 30); }
    g.fillStyle = hair; g.fillRect(15, 21, 12, 3); g.fillRect(37, 21, 12, 3);
    g.fillStyle = '#1b1b1b'; g.fillRect(18, 27, 7, 9); g.fillRect(39, 27, 7, 9);
    g.fillStyle = '#fff'; g.fillRect(19, 28, 3, 3); g.fillRect(40, 28, 3, 3);
    g.fillStyle = 'rgba(235,110,110,.45)'; g.fillRect(11, 39, 8, 4); g.fillRect(45, 39, 8, 4);
    g.strokeStyle = '#5a2a1a'; g.lineWidth = 3; g.beginPath(); g.arc(32, 40, 6, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  });
}
function makePerson(o) {
  const g = new THREE.Group();
  const skin = M(o.skin);
  const leg = side => {
    const p = new THREE.Group(); p.position.set(side * 0.13, 0.85, 0); g.add(p);
    box(0.22, 0.8, 0.24, o.pants, 0, -0.4, 0, p);
    box(0.24, 0.12, 0.32, o.shoes || '#1d1d24', 0, -0.79, 0.04, p);
    return p;
  };
  const legL = leg(-1), legR = leg(1);
  box(0.62, 0.7, 0.36, o.shirt, 0, 1.2, 0, g);
  if (o.coat) box(0.68, 1.0, 0.4, '#f7f7f7', 0, 1.1, 0, g);
  if (o.skirt) cyl(0.32, 0.4, 0.42, 8, o.pants, 0, 0.78, 0, g);
  if (o.tie) box(0.08, 0.4, 0.02, o.tie, 0, 1.28, 0.19, g);
  if (o.pack) { box(0.5, 0.6, 0.22, o.pack, 0, 1.2, -0.28, g); box(0.4, 0.25, 0.08, '#ffc93c', 0, 1.05, -0.42, g); }
  const arm = side => {
    const p = new THREE.Group(); p.position.set(side * 0.41, 1.5, 0); g.add(p);
    box(0.18, 0.34, 0.2, o.coat ? '#f7f7f7' : o.shirt, 0, -0.15, 0, p);
    box(0.15, 0.38, 0.17, skin, 0, -0.5, 0, p);
    return p;
  };
  const armL = arm(-1), armR = arm(1);
  const hairM = M(o.hair);
  const head = new THREE.Group(); head.position.y = 1.86; g.add(head);
  const faceM = new THREE.MeshStandardMaterial({ map: faceTex(o.skin, o.hair, o.fem), flatShading: true, roughness: 0.9 });
  mesh(new THREE.BoxGeometry(0.52, 0.52, 0.48), [skin, skin, hairM, skin, faceM, hairM], 0, 0, 0, head);
  box(0.56, 0.13, 0.52, o.hair, 0, 0.29, 0, head);
  box(0.56, o.fem ? 0.6 : 0.3, 0.1, o.hair, 0, o.fem ? -0.05 : 0.1, -0.24, head);
  if (o.pony) box(0.15, 0.42, 0.15, o.hair, 0, -0.05, -0.34, head);
  if (o.glasses) { box(0.42, 0.05, 0.02, '#222', 0, 0.06, 0.25, head); }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { g, legL, legR, armL, armR, head, t: 0, talk: false };
}
function animPerson(p, dt, moving, T) {
  p.t += dt * (moving ? 10 : 0);
  const a = moving ? Math.sin(p.t) * 0.65 : 0;
  const k = Math.min(1, dt * 14);
  p.legL.rotation.x += (a - p.legL.rotation.x) * k;
  p.legR.rotation.x += (-a - p.legR.rotation.x) * k;
  if (!p.seated) {
    const talkArm = p.talk ? -0.9 - Math.sin(T * 5) * 0.35 : 0;
    p.armL.rotation.x += (-a * 0.8 - p.armL.rotation.x) * k;
    p.armR.rotation.x += ((p.talk ? talkArm : a * 0.8) - p.armR.rotation.x) * k;
  }
  p.head.rotation.z = p.talk ? Math.sin(T * 3) * 0.05 : 0;
  p.head.position.y = 1.86 + (moving ? Math.abs(Math.sin(p.t)) * 0.03 : Math.sin(T * 2) * 0.006);
}
function seat(p) {
  p.seated = true;
  p.legL.rotation.x = p.legR.rotation.x = -1.5;
  p.armL.rotation.x = p.armR.rotation.x = -1.2;
  p.g.position.y -= 0.36;
}

// Paleta de uniformes y rasgos
const SKINS = ['#8d5a3b', '#b97a50', '#d9a679', '#6e4630', '#c68a5e', '#e8bf98'];
const HAIRS = ['#1d140e', '#2b1c12', '#4a2f1c', '#120d0a', '#6b4425'];

// ---------------------------------------------------------------
// Audio: murmullo de videojuego y efectos
// ---------------------------------------------------------------
let AC = null, muted = false;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type = 'square', vol = 0.04, when = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + when;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
const VOICES = { 'Profe Andrés': 150, 'Sofía': 340, 'Rose Emma': 250, 'Narrador': 210 };
const blip = who => tone((VOICES[who] || 220) * (0.85 + Math.random() * 0.35), 0.06, 'square', 0.025);
const sfx = {
  ok() { [660, 880, 1320].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, i * 0.08)); },
  bad() { tone(160, 0.25, 'sawtooth', 0.04); tone(120, 0.3, 'sawtooth', 0.03, 0.1); },
  tap() { tone(900, 0.08, 'triangle', 0.05); },
  bell() { for (let i = 0; i < 10; i++) tone(1250, 0.09, 'square', 0.03, i * 0.11); },
  step() { tone(90 + Math.random() * 30, 0.05, 'triangle', 0.02); },
};
$('btnSon').onclick = () => {
  muted = !muted;
  $('ondas').style.display = muted ? 'none' : '';
};

// ---------------------------------------------------------------
// Diálogos
// ---------------------------------------------------------------
let dlgSkip = null;
function say(lines) {
  return (async () => {
    for (const [who, text] of lines) await sayOne(who, text);
    $('dlg').classList.add('hide');
    talkers.forEach(p => p.talk = false);
  })();
}
let talkers = [];
let speakerMap = {};
function sayOne(who, text) {
  return new Promise(res => {
    $('dlg').classList.remove('hide');
    $('dlgName').textContent = who;
    $('dlgName').style.background = who === 'Sofía' ? '#d8412f' : who === 'Rose Emma' ? '#1f9d55' : '#1d4fa8';
    $('dlgNext').style.visibility = 'hidden';
    talkers.forEach(p => p.talk = false);
    if (speakerMap[who]) speakerMap[who].talk = true;
    const el = $('dlgText');
    el.textContent = '';
    let i = 0, done = false;
    const iv = setInterval(() => {
      i++;
      el.textContent = text.slice(0, i);
      if (i % 2 === 0 && /\S/.test(text[i - 1] || '')) blip(who);
      if (i >= text.length) finish();
    }, 26);
    function finish() {
      clearInterval(iv); el.textContent = text; done = true;
      $('dlgNext').style.visibility = 'visible';
      if (speakerMap[who]) speakerMap[who].talk = false;
    }
    dlgSkip = () => {
      if (!done) { finish(); return; }
      dlgSkip = null; sfx.tap(); res();
    };
  });
}
$('dlg').addEventListener('click', () => dlgSkip && dlgSkip());
addEventListener('keydown', e => {
  if ((e.key === ' ' || e.key === 'Enter') && dlgSkip && !$('dlg').classList.contains('hide') && $('q').classList.contains('hide')) { e.preventDefault(); dlgSkip(); }
});

// ---------------------------------------------------------------
// Preguntas y puntaje
// ---------------------------------------------------------------
let state = { name: '', sec: '', stage: 0, res: [] };
function parseNum(s) {
  const t = String(s).trim().replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (!/^-?\d*\.?\d+$/.test(t)) return NaN;
  return parseFloat(t);
}
function ask(q) {
  // q: {id, skill, text, fig, type:'choice'|'number', options, answer, tol, unit, hint, sol, tries}
  return new Promise(res => {
    const maxTries = q.tries || (q.type === 'choice' && q.options.length <= 2 ? 1 : 2);
    let tries = 0, finished = false;
    $('q').classList.remove('hide');
    $('qTag').textContent = `${q.skill.replace('H', 'Habilidad ')} · ${HAB[q.skill]}`;
    $('qText').textContent = q.text;
    $('qFig').innerHTML = q.fig || '';
    $('qFb').textContent = ''; $('qFb').className = '';
    $('qGo').classList.add('hide');
    const opts = $('qOpts'); opts.innerHTML = '';
    $('qNum').classList.toggle('hide', q.type !== 'number');
    if (q.type === 'choice') {
      q.options.forEach(o => {
        const b = document.createElement('button');
        b.className = 'opt'; b.textContent = o;
        b.onclick = () => { if (!finished) check(o === q.answer, b); };
        opts.appendChild(b);
      });
    } else {
      $('qIn').value = ''; $('qUnit').textContent = q.unit || '';
      setTimeout(() => { if (matchMedia('(pointer:fine)').matches) $('qIn').focus(); }, 50);
      const go = () => {
        if (finished) return;
        const v = parseNum($('qIn').value);
        if (isNaN(v)) { $('qFb').className = 'bad'; $('qFb').textContent = 'Escribe un número (puedes usar coma decimal).'; return; }
        check(Math.abs(v - q.answer) <= q.tol, null, v);
      };
      $('qCheck').onclick = go;
      $('qIn').onkeydown = e => { if (e.key === 'Enter') go(); };
    }
    function check(ok, btn, val) {
      tries++;
      const fb = $('qFb');
      if (ok) {
        sfx.ok(); finished = true;
        if (btn) btn.classList.add('ok');
        const pts = tries === 1 ? 10 : 5;
        fb.className = 'ok';
        fb.innerHTML = '';
        fb.append(tries === 1 ? '¡Correcto! +10' : '¡Bien! Lo lograste en el segundo intento. +5');
        if (q.sol) { const s = document.createElement('span'); s.className = 'sol'; s.textContent = q.sol; fb.append(s); }
        end(pts, val);
      } else {
        sfx.bad();
        if (btn) btn.classList.add('bad');
        fb.className = 'bad'; fb.innerHTML = '';
        if (tries < maxTries) {
          fb.append('Todavía no. Pista: ' + (q.hint || 'revisa tus cálculos.'));
        } else {
          finished = true;
          fb.append(maxTries === 1 ? 'No es correcto.' : 'No es correcto. Así se resuelve:');
          const s = document.createElement('span'); s.className = 'sol'; s.textContent = q.sol || ''; fb.append(s);
          if (btn) [...opts.children].forEach(b => { if (b.textContent === q.answer) b.classList.add('ok'); });
          end(0, val);
        }
      }
    }
    function end(pts, val) {
      state.res.push({ id: q.id, skill: q.skill, pts, max: 10, stage: state.stage, val: val ?? null });
      snap();
      $('qGo').classList.remove('hide');
      $('qGo').onclick = () => { sfx.tap(); $('q').classList.add('hide'); res(pts); };
    }
  });
}

// ---------------------------------------------------------------
// Calculadora
// ---------------------------------------------------------------
{
  const keys = ['C', '⌫', 'x²', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', 'π', '0', ',', '='];
  let expr = '';
  const disp = $('cDisp');
  const show = () => disp.textContent = expr === '' ? '0' : expr.replace(/\./g, ',').replace(/\*/g, '×').replace(/\//g, '÷');
  const evalE = () => {
    if (!/^[\d+\-*/.() ]+$/.test(expr)) return NaN;
    try { return Function('"use strict";return (' + expr + ')')(); } catch { return NaN; }
  };
  const put = v => { const r = Math.round(v * 1e6) / 1e6; expr = isFinite(r) ? String(r) : ''; if (!isFinite(r)) disp.textContent = 'Error'; else show(); };
  $('cKeys').innerHTML = keys.map(k => `<button class="${'÷×−+x²'.includes(k) ? 'o' : k === '=' ? 'e' : ''}">${k}</button>`).join('');
  $('cKeys').onclick = e => {
    const k = e.target.closest('button')?.textContent; if (!k) return;
    sfx.tap();
    if (k === 'C') expr = '';
    else if (k === '⌫') expr = expr.slice(0, -1);
    else if (k === '=') return put(evalE());
    else if (k === 'x²') { const v = evalE(); return put(v * v); }
    else if (k === 'π') expr += '3.14';
    else expr += { '÷': '/', '×': '*', '−': '-', ',': '.' }[k] || k;
    show();
  };
  $('btnCalc').onclick = () => $('calc').classList.toggle('hide');
}

// ---------------------------------------------------------------
// Toque sobre objetos 3D
// ---------------------------------------------------------------
const ray = new THREE.Raycaster();
let tappables = [];
$('cv').addEventListener('pointerdown', e => {
  if (!tappables.length) return;
  const p = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(p, camera);
  const hit = ray.intersectObjects(tappables, true)[0];
  if (!hit) return;
  let o = hit.object;
  while (o && !o.userData.tap) o = o.parent;
  if (o) o.userData.tap();
});

// Arrastrar para mirar (solo en el aula)
const drag = { yaw: 0, on: false, x: null, target: null };
$('cv').addEventListener('pointerdown', e => { drag.x = e.clientX; drag.target = null; });
addEventListener('pointerup', () => { drag.x = null; });
$('cv').addEventListener('pointermove', e => {
  if (!drag.on || drag.x === null) return;
  drag.yaw = THREE.MathUtils.clamp(drag.yaw - (e.clientX - drag.x) * 0.004, -0.75, 0.75);
  drag.x = e.clientX;
});
setInterval(() => { if (drag.target !== null && drag.x === null) drag.yaw += (drag.target - drag.yaw) * 0.15; }, 30);

// ---------------------------------------------------------------
// Transiciones y HUD
// ---------------------------------------------------------------
let fadeReady = Promise.resolve();
async function fadeTo(text, fn) {
  $('fade').textContent = text || '';
  $('fade').classList.add('on');
  await wait(700);
  let done; fadeReady = new Promise(r => done = r);
  fn(); // la escena se construye de inmediato; su historia espera a fadeReady
  await wait(text ? 1500 : 300);
  $('fade').classList.remove('on');
  await wait(500);
  done();
}
function setStage(n, label) {
  state.stage = n; snap();
  $('hud').classList.remove('hide');
  $('etapa').textContent = `${n} · ${label}`;
}
function mission(html) {
  $('mision').classList.toggle('hide', !html);
  $('mision').innerHTML = html || '';
}

// ---------------------------------------------------------------
// ESCENA 1: Aula del CTP de Golfito
// ---------------------------------------------------------------
function drawBoard(tex, draw) {
  const { ctx: g, canvas: c } = tex.userData;
  g.fillStyle = '#2d5a45'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(255,255,255,.05)';
  for (let i = 0; i < 40; i++) g.fillRect(Math.random() * c.width, Math.random() * c.height, 60, 3);
  g.fillStyle = '#f4f1e6'; g.strokeStyle = '#f4f1e6';
  g.textBaseline = 'top';
  draw(g, c.width, c.height);
  tex.needsUpdate = true;
}
function buildClass() {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#dfeaf2');
  s.add(new THREE.HemisphereLight('#ffffff', '#c9b394', 1.35));
  s.add(new THREE.AmbientLight('#ffffff', 0.45));
  const sun = new THREE.DirectionalLight('#fff4de', 1.6);
  sun.position.set(-12, 9, 4); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
  s.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshStandardMaterial({
    map: ctex(128, 128, (g) => {
      g.fillStyle = '#c99a63'; g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 16) { g.fillStyle = y % 32 ? '#bd8e58' : '#d2a46e'; g.fillRect(0, y, 128, 15); g.fillStyle = '#9c7243'; g.fillRect(0, y + 15, 128, 1); g.fillRect((y * 37) % 128, y, 1, 16); }
    }, [5, 5]), roughness: 0.8,
  }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshBasicMaterial({ color: '#e6e1d4' }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.2; s.add(ceil);
  [-2.5, 2.5].forEach(x => box(1.6, 0.05, 0.6, new THREE.MeshBasicMaterial({ color: '#ffffff' }), x, 4.17, 0, s));

  // Paredes: crema arriba, azul abajo (como el colegio)
  box(14, 4.2, 0.2, '#f3ead7', 0, 2.1, -5.1, s);
  box(14, 1.1, 0.22, '#2f5fb3', 0, 0.55, -5.08, s);
  box(0.2, 4.2, 12, '#f3ead7', -7.1, 2.1, 1, s);
  box(0.22, 1.1, 12, '#2f5fb3', -7.08, 0.55, 1, s);
  box(0.2, 4.2, 12, '#f3ead7', 7.1, 2.1, 1, s);
  box(0.22, 1.1, 12, '#2f5fb3', 7.08, 0.55, 1, s);
  // Ventanas con vista verde
  const vista = new THREE.MeshBasicMaterial({ map: ctex(128, 64, (g) => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#9fd3f5'); gr.addColorStop(1, '#d9f0ff'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64); g.fillStyle = '#3f9150'; g.beginPath(); g.ellipse(30, 64, 50, 26, 0, 0, 7); g.ellipse(100, 64, 45, 32, 0, 0, 7); g.fill(); }) });
  [-3, 0.6, 4.2].forEach(z => {
    const w = plane(2.4, 1.5, vista, -6.98, 2.35, z, s); w.rotation.y = Math.PI / 2;
    box(0.08, 1.6, 0.08, '#e8e8e8', -6.95, 2.35, z, s);
    box(0.08, 0.08, 2.5, '#e8e8e8', -6.95, 2.35, z, s);
    box(0.1, 0.1, 2.55, '#d0d0d0', -6.95, 1.58, z, s);
  });
  box(0.1, 2.4, 1.2, '#8a5a32', 6.98, 1.2, -3, s); // puerta

  // Pizarra
  box(6.4, 2.7, 0.12, '#7a5230', 0, 2.35, -4.98, s);
  const boardTex = ctex(1024, 410, () => {});
  plane(6, 2.4, new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.95 }), 0, 2.35, -4.9, s);
  box(6.2, 0.06, 0.18, '#7a5230', 0, 1.04, -4.88, s);

  // Afiches
  plane(1.5, 1.05, new THREE.MeshStandardMaterial({ map: signTex(['CTP', 'de Golfito'], { bg: '#1d4fa8', fg: '#fff', w: 300, h: 210, size: 70, border: '#d8412f' }) }), -5.2, 2.6, -4.98, s);
  plane(1.3, 1.3, new THREE.MeshStandardMaterial({ map: signTex(['π', '3,14159...'], { bg: '#ffc93c', w: 256, h: 256, size: 130 }) }), 5.1, 2.7, -4.98, s);

  // Escritorio del profe
  box(2.2, 0.1, 1, '#9a6a3e', 3, 0.85, -3.4, s);
  box(2.1, 0.8, 0.08, '#7f5530', 3, 0.42, -3.85, s);
  [-1, 1].forEach(dx => box(0.08, 0.8, 0.9, '#7f5530', 3 + dx, 0.42, -3.4, s));

  // Objetos circulares tocables
  const objs = {};
  const glowable = (group, name, C, d) => {
    group.userData = { name, C, d, measured: false };
    group.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); } });
    tappables.push(group);
    return group;
  };
  // Reloj
  const reloj = new THREE.Group(); reloj.position.set(-3.6, 3.15, -4.95); s.add(reloj);
  const face = cyl(0.45, 0.45, 0.06, 28, '#ffffff', 0, 0, 0.04, reloj); face.rotation.x = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(0.46, 0.05, 6, 28), M('#1d4fa8'), 0, 0, 0.07, reloj);
  box(0.04, 0.3, 0.02, '#222', 0, 0.12, 0.1, reloj);
  const mh = box(0.04, 0.22, 0.02, '#d8412f', 0.08, -0.05, 0.11, reloj); mh.rotation.z = 2.2;
  objs.reloj = glowable(reloj, 'Reloj', 125.6, 40);
  // Plato rojo en el escritorio
  const plato = new THREE.Group(); plato.position.set(2.5, 1.22, -3.3); s.add(plato);
  const pl = cyl(0.33, 0.33, 0.05, 26, '#e0533d', 0, 0, 0, plato); pl.rotation.x = Math.PI / 2 - 0.25;
  const pr = mesh(new THREE.TorusGeometry(0.33, 0.03, 6, 26), M('#f6c3b8'), 0, 0, 0.01, plato); pr.rotation.x = -0.25;
  box(0.25, 0.04, 0.25, '#555', 0, -0.34, -0.05, plato);
  objs.plato = glowable(plato, 'Plato', 78.5, 25);
  // Rueda de bicicleta
  const rueda = new THREE.Group(); rueda.position.set(5.6, 0.75, -4.6); rueda.rotation.y = -0.35; s.add(rueda);
  mesh(new THREE.TorusGeometry(0.66, 0.06, 6, 30), M('#1e1e1e'), 0, 0, 0, rueda);
  mesh(new THREE.TorusGeometry(0.6, 0.025, 4, 30), M('#b9c0c8', { metalness: 0.6 }), 0, 0, 0, rueda);
  for (let i = 0; i < 8; i++) { const sp = box(0.015, 1.2, 0.015, '#c9ced4', 0, 0, 0, rueda); sp.rotation.z = i * Math.PI / 8; }
  cyl(0.06, 0.06, 0.1, 10, '#777', 0, 0, 0, rueda).rotation.x = Math.PI / 2;
  objs.rueda = glowable(rueda, 'Rueda', 207.24, 66);

  // Pupitres y compañeros
  const desk = (x, z) => {
    box(0.9, 0.06, 0.6, '#e2c08d', x, 0.78, z - 0.35, s);
    [[-0.4, -0.6], [0.4, -0.6], [-0.4, -0.1], [0.4, -0.1]].forEach(([dx, dz]) => box(0.05, 0.78, 0.05, '#555b66', x + dx, 0.39, z + dz, s));
    box(0.55, 0.05, 0.5, '#2f5fb3', x, 0.48, z + 0.15, s);
    box(0.55, 0.5, 0.05, '#2f5fb3', x, 0.75, z + 0.42, s);
    [[-0.25, 0], [0.25, 0], [-0.25, 0.4], [0.25, 0.4]].forEach(([dx, dz]) => box(0.04, 0.48, 0.04, '#555b66', x + dx, 0.24, z + dz, s));
  };
  const seats = [[-3, -1], [0, -1], [3, -1], [-3, 1.3], [0, 1.3], [3, 1.3], [-3, 3.6], [3, 3.6], [0, 3.6]];
  seats.forEach(([x, z], i) => {
    desk(x, z);
    if (i === 8 || i === 4) return; // pupitre de Sofía y uno vacío para ver la pizarra
    const fem = i % 2 === 0;
    const p = makePerson({ skin: SKINS[i % SKINS.length], hair: HAIRS[i % HAIRS.length], shirt: '#f8f8f8', pants: '#1f2f5a', skirt: fem, fem, pony: fem && i % 4 === 0, tie: fem ? null : '#1f2f5a' });
    p.g.position.set(x, 0, z + 0.15); p.g.rotation.y = Math.PI; seat(p); s.add(p.g);
  });
  // Libro y cuaderno en el pupitre de Sofía
  box(0.34, 0.03, 0.26, '#ffffff', -0.15, 0.83, 3.25, s);
  box(0.3, 0.04, 0.22, '#d8412f', 0.22, 0.83, 3.2, s);

  const profe = makePerson({ skin: '#c68a5e', hair: '#2a1c12', shirt: '#4a7bc4', pants: '#3a3a48', glasses: true });
  profe.g.position.set(-3.75, 0, -3.9); profe.g.rotation.y = 0.35; s.add(profe.g);

  const cam = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  cam.position.set(0, 1.75, 4.7); cam.lookAt(0, 1.85, -5);
  return { s, cam, boardTex, objs, profe };
}

async function stageClass() {
  tappables = [];
  const C = MODO2D ? buildClass2D() : buildClass();
  if (!MODO2D) setScene(C.s, C.cam, 55);
  setStage(1, 'En clase');
  speakerMap = { 'Profe Andrés': C.profe }; talkers = [C.profe];
  const camBase = MODO2D ? null : C.cam.position.clone();
  drag.yaw = 0; drag.on = !MODO2D;
  current = MODO2D ? { update() {} } : {
    update(dt, T) {
      animPerson(C.profe, dt, false, T);
      const portrait = camera.aspect < 1;
      C.cam.position.set(camBase.x + Math.sin(T * 0.4) * 0.05, portrait ? 2.0 : camBase.y, portrait ? 5.6 : camBase.z);
      const y = drag.yaw;
      C.cam.lookAt(Math.sin(y) * 9.7, 1.85, C.cam.position.z - Math.cos(y) * 9.7);
      Object.values(C.objs).forEach(o => {
        const on = tapOn && !o.userData.measured;
        const e = on ? 0.35 + Math.sin(T * 5) * 0.25 : 0;
        o.traverse(m => { if (m.isMesh) { m.material.emissive.set('#ffd23c'); m.material.emissiveIntensity = e; } });
        o.scale.setScalar(on ? 1 + Math.sin(T * 5) * 0.03 : 1);
      });
    },
  };
  let tapOn = false;
  const tabla = [];
  const board = (extra) => drawBoard(C.boardTex, (g, w) => {
    g.font = "800 60px 'Baloo 2', sans-serif";
    g.fillText('Circunferencia y círculo', 40, 18);
    g.fillRect(40, 92, 640, 5);
    if (extra) extra(g, w);
  });
  const drawTabla = (showRatio) => board(g => {
    g.font = "800 42px Nunito, sans-serif";
    const cols = [40, 290, 500, 700];
    ['Objeto', 'C (cm)', 'd (cm)', 'C ÷ d'].forEach((t, i) => g.fillText(t, cols[i], 112));
    g.fillRect(40, 166, 900, 3);
    tabla.forEach((r, j) => {
      [r.name, fmt(r.C), fmt(r.d), showRatio ? '3,14' : '?'].forEach((t, i) => { g.fillStyle = i === 3 ? '#ffd23c' : '#f4f1e6'; g.fillText(t, cols[i], 182 + j * 66); });
    });
    g.fillStyle = '#f4f1e6';
  });
  board(g => { g.font = "800 46px Nunito"; g.fillText('¿Qué tienen en común', 40, 150); g.fillText('todos los objetos redondos?', 40, 215); });
  await fadeReady;

  await say([
    ['Profe Andrés', '¡Buenas tardes, grupo! Hoy vamos a descubrir un número que se esconde en todo lo que es redondo.'],
    ['Profe Andrés', 'En el aula hay tres objetos circulares: el reloj, el plato rojo de mi escritorio y la rueda de bicicleta.'],
    ['Profe Andrés', 'Sofía, toque cada objeto para medir su circunferencia (C), que es el largo del borde, y su diámetro (d).'],
  ]);

  // Interacción: medir 3 objetos
  tapOn = true;
  drawTabla(false);
  mission('<b>Toca los 3 objetos que brillan</b> para medirlos (0/3)' + (MODO2D ? '' : '<br>Arrastra sobre la pantalla para mirar el aula.'));
  await new Promise(res => {
    Object.values(C.objs).forEach(o => {
      o.userData.tap = () => {
        if (o.userData.measured || !tapOn) return;
        o.userData.measured = true; sfx.ok(); o.marcar?.();
        tabla.push(o.userData);
        drawTabla(false);
        mission(`<b>Toca los 3 objetos que brillan</b> para medirlos (${tabla.length}/3)<br>${o.userData.name}: C = ${fmt(o.userData.C)} cm · d = ${fmt(o.userData.d)} cm`);
        if (tabla.length === 3) { tapOn = false; setTimeout(res, 1200); }
      };
    });
  });
  mission('');
  tappables = [];
  drag.target = 0;

  await say([['Profe Andrés', '¡Muy bien! Ahora divida C entre d en cada objeto. Puede usar la calculadora de arriba a la derecha.']]);
  await ask({
    id: 'c1', skill: 'H6', type: 'choice',
    text: 'Al dividir la circunferencia entre el diámetro (C ÷ d) de los tres objetos, ¿qué número obtienes en todos?',
    options: ['2', '3,14', '4', '6,28'], answer: '3,14',
    hint: 'Prueba con el reloj: 125,6 ÷ 40.',
    sol: '125,6 ÷ 40 = 3,14 · 78,5 ÷ 25 = 3,14 · 207,24 ÷ 66 = 3,14',
  });
  drawTabla(true);
  await say([
    ['Profe Andrés', '¡Exacto! Ese número se llama pi (π). Es irracional: sus decimales nunca terminan. Por eso usamos π ≈ 3,14.'],
    ['Profe Andrés', 'Entonces, en cualquier círculo: C = π · d. Y como el diámetro es el doble del radio, también C = 2 · π · r.'],
  ]);
  board(g => {
    g.font = "800 60px 'Baloo 2'"; g.fillText('C = π · d', 60, 130); g.fillText('C = 2 · π · r', 60, 220);
    g.lineWidth = 5; g.beginPath(); g.arc(800, 220, 120, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(680, 220); g.lineTo(920, 220); g.stroke();
    g.font = "700 34px Nunito"; g.fillText('d', 790, 225); g.fillText('π ≈ 3,14', 60, 320);
  });
  await ask({
    id: 'c2', skill: 'H6', type: 'number',
    text: 'La tapa de una alcantarilla mide 60 cm de diámetro. ¿Cuánto mide su circunferencia? (π ≈ 3,14)',
    answer: 188.4, tol: 0.06, unit: 'cm',
    hint: 'Usa C = π · d, o sea 3,14 · 60.',
    sol: 'C = π · d = 3,14 · 60 = 188,4 cm',
  });
  await say([
    ['Profe Andrés', 'Ahora el área: la superficie que cubre el círculo. Se calcula con A = π · r².'],
    ['Profe Andrés', 'Ojo: r² significa r · r. Si el radio es 3, entonces r² = 9. ¡No es 3 · 2!'],
  ]);
  board(g => {
    g.font = "800 60px 'Baloo 2'"; g.fillText('A = π · r²', 60, 130);
    g.font = "700 38px Nunito"; g.fillText('r² = r · r', 60, 225);
    g.fillStyle = 'rgba(255,210,60,.35)'; g.beginPath(); g.arc(800, 220, 120, 0, 7); g.fill();
    g.fillStyle = '#f4f1e6'; g.lineWidth = 5; g.beginPath(); g.arc(800, 220, 120, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(800, 220); g.lineTo(920, 220); g.stroke(); g.fillText('r', 850, 175);
  });
  await ask({
    id: 'c3', skill: 'H7', type: 'choice',
    text: '¿Cuál es el área de un círculo de radio 10 cm? (π ≈ 3,14)',
    options: ['31,4 cm²', '62,8 cm²', '314 cm²', '628 cm²'], answer: '314 cm²',
    hint: 'Primero 10² = 10 · 10 = 100. Luego multiplica por 3,14.',
    sol: 'A = π · r² = 3,14 · 10² = 3,14 · 100 = 314 cm²',
  });
  await say([['Profe Andrés', 'Y si cortamos el círculo por la mitad, obtenemos un semicírculo. Su área es la mitad: A = (π · r²) ÷ 2.']]);
  board(g => {
    g.font = "800 56px 'Baloo 2'"; g.fillText('Semicírculo', 60, 120);
    g.fillText('A = (π · r²) ÷ 2', 60, 205);
    g.fillStyle = 'rgba(90,220,120,.35)'; g.beginPath(); g.arc(800, 300, 140, Math.PI, 0); g.fill();
    g.fillStyle = '#f4f1e6'; g.lineWidth = 5; g.beginPath(); g.arc(800, 300, 140, Math.PI, 0); g.closePath(); g.stroke();
    g.beginPath(); g.arc(800, 300, 8, 0, 7); g.fill(); g.font = "700 34px Nunito"; g.fillText('centro', 750, 320); g.fillText('r', 860, 255);
  });
  await ask({
    id: 'c4', skill: 'H7', type: 'number',
    text: 'Calcula el área de un semicírculo de radio 4 cm. (π ≈ 3,14)',
    answer: 25.12, tol: 0.06, unit: 'cm²',
    hint: 'π · r² = 3,14 · 16 = 50,24. Ahora divide entre 2.',
    sol: 'A = (3,14 · 4²) ÷ 2 = 50,24 ÷ 2 = 25,12 cm²',
  });
  await say([['Profe Andrés', '¡Excelente trabajo, grupo! Recuerden: lo redondo está en todas partes. De tarea, busquen circunferencias camino a la casa.']]);
  sfx.bell();
  await wait(900);
  await say([['Sofía', 'Hoy voy a la estación del SINAC a ayudarle a mi tía Rose Emma, la veterinaria. ¡Vamos!']]);
  await fadeTo('Salida del CTP de Golfito', () => stageWalk());
}

// ---------------------------------------------------------------
// ESCENA 2: Caminata por Golfito
// ---------------------------------------------------------------
function makeBoat(c1 = '#f2f2f2', c2 = '#2563b8') {
  const shape = new THREE.Shape();
  shape.moveTo(-2.6, -0.75); shape.lineTo(1.6, -0.75); shape.quadraticCurveTo(2.9, -0.4, 3.3, 0); shape.quadraticCurveTo(2.9, 0.4, 1.6, 0.75); shape.lineTo(-2.6, 0.75); shape.lineTo(-2.6, -0.75);
  const b = new THREE.Group();
  const hull = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.55, bevelEnabled: false }), M(c1), 0, 0.2, 0, b); hull.rotation.x = -Math.PI / 2;
  const st = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false }), M(c2), 0, 0.05, 0, b); st.rotation.x = -Math.PI / 2; st.scale.set(1.02, 1.04, 1);
  box(0.5, 0.9, 0.45, '#2b2b2b', -2.85, 0.75, 0, b);
  box(0.3, 0.12, 1.4, '#e04b3b', 0.2, 0.75, 0, b);
  return b;
}
function palm(s, x, z, lean = 1, h = 6) {
  const g = new THREE.Group();
  const n = Math.round(h / 0.75);
  for (let i = 0; i < n; i++) { const t = cyl(0.15, 0.19, 0.8, 6, '#8b6b43', lean * i * i * 0.03, i * 0.75 + 0.4, 0, g); t.rotation.z = -lean * i * 0.05; }
  const tx = lean * n * n * 0.03, ty = n * 0.75 + 0.2;
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2;
    const l = mesh(new THREE.ConeGeometry(0.28, 2.4, 4), M(k % 2 ? '#3c9a4c' : '#2f8240'), tx + Math.cos(a), ty - 0.2, Math.sin(a), g);
    l.rotation.set(Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9);
  }
  g.position.set(x, 0, z); s.add(g);
  return g;
}
function tree(s, x, z, k = 1) {
  const g = new THREE.Group();
  cyl(0.22 * k, 0.35 * k, 4.5 * k, 6, '#6e5236', 0, 2.25 * k, 0, g);
  const greens = ['#2e7d3f', '#3b8f4c', '#266b36', '#4a9a52'];
  for (let i = 0; i < 3; i++) {
    const c = mesh(new THREE.IcosahedronGeometry((1.4 + Math.random() * 0.8) * k, 0), M(greens[(i + Math.round(x)) & 3]), (Math.random() - 0.5) * 1.4 * k, (4.4 + Math.random() * 1.2) * k, (Math.random() - 0.5) * 1.4 * k, g);
    c.rotation.set(Math.random(), Math.random(), 0);
  }
  g.position.set(x, 0, z); s.add(g);
  return g;
}
function hill(s, x, z, r, h, c) {
  const g = new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) if (p.getY(k) > 0.5) { p.setX(k, p.getX(k) + (Math.random() - 0.5) * r * 0.08); p.setZ(k, p.getZ(k) + (Math.random() - 0.5) * r * 0.08); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M(c)); m.scale.y = h / r; m.position.set(x, -0.3, z); s.add(m);
}
function house(s, x, z, wall, roof, rotY = 0) {
  const g = new THREE.Group();
  box(4, 0.8, 4, '#6b5a48', 0, 0.4, 0, g); // base elevada
  box(3.8, 2.4, 3.6, wall, 0, 2, 0, g);
  box(1, 1.6, 0.06, '#7a4b2a', 0.6, 1.6, 1.82, g);
  box(0.9, 0.8, 0.06, '#bfe3f7', -1, 2.2, 1.82, g);
  const r1 = box(4.4, 0.12, 2.4, roof, 0, 3.75, 0.95, g); r1.rotation.x = 0.55;
  const r2 = box(4.4, 0.12, 2.4, roof, 0, 3.75, -0.95, g); r2.rotation.x = -0.55;
  g.position.set(x, 0, z); g.rotation.y = rotY; s.add(g);
  return g;
}
function buildCTP(s) {
  // Fachada inspirada en la foto: portón azul, columnas blancas, techo de teja
  const g = new THREE.Group(); s.add(g);
  box(16, 3.2, 8, '#f4f4f0', 0, 1.6, 9.5, g);
  box(16.05, 1.0, 8.05, '#2850a8', 0, 0.5, 9.5, g);
  const ra = box(16.6, 0.18, 4.7, '#b5523b', 0, 4.05, 7.5, g); ra.rotation.x = -0.45;
  const rb = box(16.6, 0.18, 4.7, '#b5523b', 0, 4.05, 11.5, g); rb.rotation.x = 0.45;
  // Pórtico de entrada
  box(6.2, 0.35, 2.2, '#2850a8', 0, 3.25, 4.6, g);
  const gab = new THREE.Shape(); gab.moveTo(-3.1, 0); gab.lineTo(3.1, 0); gab.lineTo(0, 1.6); gab.lineTo(-3.1, 0);
  mesh(new THREE.ExtrudeGeometry(gab, { depth: 0.2, bevelEnabled: false }), M('#f7f7f2'), 0, 3.42, 3.55, g);
  const fl = box(3.75, 0.28, 0.3, '#2850a8', -1.6, 4.2, 3.62, g); fl.rotation.z = 0.48;
  const fr = box(3.75, 0.28, 0.3, '#2850a8', 1.6, 4.2, 3.62, g); fr.rotation.z = -0.48;
  const rl = box(3.6, 0.12, 2.6, '#b5523b', -1.55, 4.2, 4.8, g); rl.rotation.z = 0.48;
  const rr = box(3.6, 0.12, 2.6, '#b5523b', 1.55, 4.2, 4.8, g); rr.rotation.z = -0.48;
  plane(2.6, 0.32, new THREE.MeshStandardMaterial({ map: signTex('CTP DE GOLFITO', { bg: '#2f3b2f', fg: '#f3e9a8', w: 640, h: 80, size: 54 }) }), 0, 3.68, 3.77, g);
  [-2.4, 2.4].forEach(x => {
    cyl(0.26, 0.28, 2.9, 12, '#fbfbf7', x, 1.6, 3.75, g);
    box(0.7, 0.2, 0.7, '#fbfbf7', x, 0.1, 3.75, g);
    box(0.65, 0.18, 0.65, '#fbfbf7', x, 3.08, 3.75, g);
  });
  // Mural con el escudo
  plane(1.8, 1.5, new THREE.MeshStandardMaterial({
    map: ctex(256, 214, (c) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 214);
      c.fillStyle = '#1d4fa8'; c.fillRect(0, 0, 256, 70); c.fillStyle = '#d8412f'; c.fillRect(0, 70, 256, 40);
      c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(70, 120); c.quadraticCurveTo(130, 40, 200, 70); c.quadraticCurveTo(140, 90, 120, 150); c.fill();
      c.fillStyle = '#14213d'; c.font = "800 26px 'Baloo 2'"; c.textAlign = 'center'; c.fillText('CTP GOLFITO', 128, 190);
    }),
  }), -1.3, 1.6, 5.47, g);
  // Portón y verja azul (abiertos)
  const bars = (x0, x1, z) => {
    box(Math.abs(x1 - x0), 0.08, 0.08, '#2a54b5', (x0 + x1) / 2, 2.1, z, g);
    box(Math.abs(x1 - x0), 0.08, 0.08, '#2a54b5', (x0 + x1) / 2, 0.3, z, g);
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 0.22) box(0.04, 1.9, 0.04, '#2a54b5', x, 1.2, z, g);
  };
  bars(-8, -2.75, 3.75); bars(2.75, 8, 3.75);
  const gateL = new THREE.Group(); gateL.position.set(-2.1, 0, 3.75); gateL.rotation.y = -1.2; g.add(gateL);
  const gateR = new THREE.Group(); gateR.position.set(2.1, 0, 3.75); gateR.rotation.y = 1.2; g.add(gateR);
  [[gateL, 1], [gateR, -1]].forEach(([gg, sgn]) => {
    box(2, 0.08, 0.08, '#2a54b5', sgn * 1, 2.1, 0, gg); box(2, 0.08, 0.08, '#2a54b5', sgn * 1, 0.3, 0, gg);
    for (let i = 0; i <= 9; i++) box(0.04, 1.9, 0.04, '#2a54b5', sgn * i * 0.22, 1.2, 0, gg);
  });
  // Acera y zona verde frente al colegio
  box(30, 0.12, 2.5, '#cfc8b8', 0, 0.06, 2.8, g);
  return g;
}
function clouds(s, n, area) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.25 });
  for (let i = 0; i < n; i++) {
    const c = new THREE.Group();
    const k = 2 + Math.random() * 2.5;
    for (let j = 0; j < 4; j++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(k * (0.6 + Math.random() * 0.5), 0), mat); b.position.set((j - 1.5) * k * 0.9, Math.random() * k * 0.4, (Math.random() - 0.5) * k); b.scale.y = 0.6; c.add(b); }
    c.position.set(area.x0 + Math.random() * (area.x1 - area.x0), area.y + Math.random() * 10, area.z0 + Math.random() * (area.z1 - area.z0));
    g.add(c);
  }
  s.add(g);
  return g;
}
function makeLapa() {
  // Lapa roja (guacamaya), muy común en la zona sur
  const g = new THREE.Group();
  box(0.5, 0.22, 0.22, '#d62d20', 0, 0, 0, g);
  box(0.2, 0.2, 0.2, '#d62d20', 0.32, 0.05, 0, g);
  box(0.1, 0.1, 0.1, '#f1efe6', 0.44, 0.04, 0, g);
  box(0.08, 0.1, 0.08, '#222', 0.5, 0.0, 0, g);
  const tail = box(0.55, 0.05, 0.1, '#d62d20', -0.5, -0.02, 0, g); tail.rotation.z = 0.12;
  const wings = [];
  [-1, 1].forEach(sd => {
    const w = new THREE.Group(); w.position.set(0, 0.05, sd * 0.1); g.add(w);
    box(0.32, 0.04, 0.3, '#d62d20', 0, 0, sd * 0.15, w);
    box(0.3, 0.04, 0.28, '#f2c12e', -0.02, 0, sd * 0.43, w);
    box(0.28, 0.04, 0.26, '#2a62c9', -0.04, 0, sd * 0.68, w);
    wings.push([w, sd]);
  });
  return { g, wings };
}
function flock(s, n, cx, cz, r, h) {
  const birds = [];
  for (let i = 0; i < n; i++) { const b = makeLapa(); b.ph = i * 1.7; b.r = r * (0.8 + i * 0.15); s.add(b.g); birds.push(b); }
  return (T) => birds.forEach((b, i) => {
    const a = T * 0.35 + b.ph;
    b.g.position.set(cx + Math.cos(a) * b.r, h + Math.sin(T * 0.8 + i) * 0.8, cz + Math.sin(a) * b.r);
    b.g.rotation.y = -a - Math.PI;
    b.wings.forEach(([w, sd]) => w.rotation.x = sd * Math.sin(T * 9 + i) * 0.7);
  });
}
const ITEMS = [
  { name: 'Llanta', circle: true, text: '¿El borde de esta llanta tiene forma de circunferencia?', sol: 'Sí. Todos los puntos del borde de la llanta están a la misma distancia del centro.' },
  { name: 'Señal de ALTO', circle: false, text: '¿La señal de ALTO tiene forma de circunferencia?', sol: 'No. La señal de ALTO es un octágono: tiene 8 lados rectos.' },
  { name: 'Tapa de alcantarilla', circle: true, text: '¿El borde de esta tapa de alcantarilla tiene forma de circunferencia?', sol: 'Sí. La tapa es un círculo y su borde es una circunferencia.' },
  { name: 'Señal de CEDA', circle: false, text: '¿La señal de CEDA EL PASO tiene forma de circunferencia?', sol: 'No. Es un triángulo: tiene 3 lados rectos y 3 vértices.' },
  { name: 'Salvavidas', circle: true, text: '¿El salvavidas del muelle tiene forma de circunferencia?', sol: 'Sí. Su borde exterior es una circunferencia: todos sus puntos están a la misma distancia del centro.' },
  { name: 'Rótulo de la pulpería', circle: false, text: '¿El rótulo de la pulpería tiene forma de circunferencia?', sol: 'No. El rótulo es un rectángulo: tiene 4 lados rectos y 4 ángulos rectos.' },
  { name: 'Señal de velocidad', circle: true, text: '¿La señal de velocidad máxima tiene forma de circunferencia?', sol: 'Sí. La señal es un círculo: su borde es una circunferencia.' },
];
function circleMarker() {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.07, 6, 32), new THREE.MeshBasicMaterial({ color: '#ffd23c' }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.08;
  return m;
}
function buildWalk() {
  const s = new THREE.Scene();
  s.background = skyTex('#4ea3e3', '#cfe9f7');
  s.fog = new THREE.Fog('#cfe9f7', 60, 170);
  const sun = lights(s, { range: 22 });

  const grass = new THREE.Mesh(new THREE.PlaneGeometry(240, 260), new THREE.MeshStandardMaterial({ map: grassTex(80), roughness: 1 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(-115.5, 0, -40); grass.receiveShadow = true; s.add(grass);
  // Mar (bahía de Golfito)
  const seaG = new THREE.PlaneGeometry(220, 260, 36, 40);
  const sp = seaG.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, (Math.random() - 0.5) * 0.25);
  seaG.computeVertexNormals();
  const sea = new THREE.Mesh(seaG, new THREE.MeshStandardMaterial({ color: '#1f86ad', flatShading: true, roughness: 0.35, metalness: 0.1 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(116, -0.35, -40); sea.receiveShadow = true; s.add(sea);
  box(1.8, 0.7, 172, '#8c8577', 5.3, 0, -84, s); // muro de la costa

  // Calle
  box(5, 0.05, 104, '#4a4d55', 0, 0.025, -48, s);
  for (let z = 2; z > -98; z -= 4) box(0.15, 0.06, 1.8, '#f2d14a', 0, 0.03, z, s);
  box(1.6, 0.16, 104, '#cfc8b8', -3.3, 0.08, -48, s);
  box(1.6, 0.16, 104, '#cfc8b8', 3.3, 0.08, -48, s);
  box(4, 0.04, 30, '#9b7a52', 0, 0.02, -114, s); // sendero de tierra

  buildCTP(s);

  // Casas de colores al lado izquierdo, cerros verdes detrás
  const walls = ['#f2c14e', '#6cc4a1', '#ef8354', '#7fb3e0', '#f4f1de', '#e07a9a'];
  const roofs = ['#b5523b', '#4f6d7a', '#8a3b2e', '#2e5e4e'];
  for (let i = 0; i < 7; i++) house(s, -9.5, -8 - i * 11, walls[i % walls.length], roofs[i % roofs.length], Math.PI / 2);
  [[-40, 10, 26, 22], [-48, -30, 30, 28], [-42, -70, 28, 24], [-36, -105, 30, 26], [-70, -50, 34, 34]].forEach(([x, z, r, h], i) => hill(s, x, z, r, h, i % 2 ? '#2f7a46' : '#3b8f52'));
  [[80, -10, 30, 18], [95, -60, 36, 24], [70, -120, 34, 20], [120, 20, 30, 16]].forEach(([x, z, r, h], i) => hill(s, x, z, r, h, i % 2 ? '#36804a' : '#2b6f40'));
  for (let z = -4; z > -86; z -= 9) palm(s, -5.2 + (z % 2) * 0.3, z, 0.9, 5);
  for (let z = -10; z > -86; z -= 14) {
    cyl(0.07, 0.09, 4.5, 6, '#55606e', 4.4, 2.25, z, s);
    box(0.9, 0.08, 0.1, '#55606e', 4.0, 4.45, z, s);
    box(0.35, 0.12, 0.25, '#fff7c2', 3.6, 4.38, z, s);
  }

  // Muelle con pangas
  const dock = new THREE.Group(); s.add(dock);
  for (let i = 0; i < 18; i++) box(0.55, 0.15, 3, i % 2 ? '#9a6a3e' : '#8a5c33', 6.3 + i * 0.58, 0.45, -52, dock);
  for (let i = 0; i < 5; i++) for (const dz of [-1.3, 1.3]) cyl(0.13, 0.13, 2.2, 6, '#5e3b1e', 6.5 + i * 2.3, -0.4, -52 + dz, dock);
  const b1 = makeBoat(); b1.position.set(11, -0.25, -56); b1.rotation.y = 0.15; s.add(b1);
  const b2 = makeBoat('#f2f2f2', '#1f9d55'); b2.position.set(13, -0.25, -48); b2.rotation.y = -0.2; s.add(b2);

  // Estación del SINAC y bosque al final
  const st = new THREE.Group(); st.position.set(-8, 0, -93); s.add(st);
  box(6, 0.5, 5, '#6b5a48', 0, 0.25, 0, st);
  box(5.6, 2.6, 4.6, '#a0703f', 0, 1.8, 0, st);
  const sr1 = box(6.6, 0.15, 3, '#2e6b3f', 0, 3.6, 1.15, st); sr1.rotation.x = 0.45;
  const sr2 = box(6.6, 0.15, 3, '#2e6b3f', 0, 3.6, -1.15, st); sr2.rotation.x = -0.45;
  box(1, 1.8, 0.08, '#5a3a20', 1.4, 1.4, 2.33, st);
  const sign = new THREE.Group(); sign.position.set(4.2, 0, -86); s.add(sign);
  [-1.1, 1.1].forEach(x => cyl(0.08, 0.08, 2.6, 6, '#6b4a2a', x, 1.3, 0, sign));
  box(2.8, 1.3, 0.1, '#6b4a2a', 0, 2.1, 0, sign);
  plane(2.6, 1.1, new THREE.MeshStandardMaterial({ map: signTex(['SINAC · MINAE', 'Refugio Nacional de Vida Silvestre', 'Golfito'], { bg: '#2e6b3f', fg: '#fff6d6', w: 520, h: 220, size: 52 }) }), 0, 2.1, 0.06, sign);
  for (let i = 0; i < (MOVIL ? 35 : 70); i++) {
    const x = (Math.random() - 0.5) * 60, z = -90 - Math.random() * 40;
    if (Math.abs(x) < 3.5 || (x < -3 && x > -13 && z > -98)) continue;
    tree(s, x, z, 0.8 + Math.random() * 0.6);
  }
  for (let i = 0; i < (MOVIL ? 8 : 16); i++) tree(s, -14 - Math.random() * 14, -10 - i * 5.2, 0.7 + Math.random() * 0.4);

  // Objetos para examinar (habilidad 10)
  const items = [];
  const add = (info, g, x, z) => {
    g.position.set(x, g.position.y, z); s.add(g);
    const mk = circleMarker(); mk.position.set(x, 0.12, z); s.add(mk);
    items.push({ ...info, g, mk, x, z, done: false });
  };
  // 1. Llanta
  const llanta = new THREE.Group(); llanta.position.y = 0.55;
  mesh(new THREE.TorusGeometry(0.45, 0.17, 8, 24), M('#1e1e1e'), 0, 0, 0, llanta);
  mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 18), M('#9aa1a8', { metalness: 0.5 }), 0, 0, 0, llanta).rotation.x = Math.PI / 2;
  llanta.rotation.y = Math.PI / 2 - 0.3; llanta.rotation.z = 0.15;
  add(ITEMS[0], llanta, -3.8, -14);
  // 2. Señal de ALTO (octágono)
  const alto = new THREE.Group();
  cyl(0.05, 0.05, 2.3, 6, '#8a929c', 0, 1.15, 0, alto);
  const oct = cyl(0.5, 0.5, 0.05, 8, new THREE.MeshStandardMaterial({ color: '#c62828', flatShading: true }), 0, 2.4, 0, alto);
  oct.rotation.x = Math.PI / 2; oct.rotation.y = Math.PI / 8;
  plane(0.75, 0.25, new THREE.MeshBasicMaterial({ map: signTex('ALTO', { bg: '#c62828', fg: '#fff', w: 256, h: 86, size: 70 }) }), 0, 2.4, 0.03, alto);
  add(ITEMS[1], alto, 3.9, -24);
  // 3. Tapa de alcantarilla
  const tapa = new THREE.Group(); tapa.position.y = 0.06;
  cyl(0.55, 0.55, 0.04, 24, '#5d6168', 0, 0, 0, tapa);
  for (let i = -2; i <= 2; i++) box(0.9 - Math.abs(i) * 0.15, 0.02, 0.05, '#45484e', 0, 0.03, i * 0.17, tapa);
  add(ITEMS[2], tapa, 1.1, -34);
  // 4. Señal de CEDA (triángulo)
  const ceda = new THREE.Group();
  cyl(0.05, 0.05, 2.3, 6, '#8a929c', 0, 1.15, 0, ceda);
  const tri = cyl(0.62, 0.62, 0.05, 3, '#ffffff', 0, 2.35, 0, ceda); tri.rotation.x = Math.PI / 2; tri.rotation.y = Math.PI / 2 + Math.PI;
  const tri2 = cyl(0.5, 0.5, 0.06, 3, '#e8e8e8', 0, 2.35, 0.01, ceda); tri2.rotation.x = Math.PI / 2; tri2.rotation.y = Math.PI / 2 + Math.PI;
  const triB = cyl(0.68, 0.68, 0.04, 3, '#c62828', 0, 2.35, -0.02, ceda); triB.rotation.x = Math.PI / 2; triB.rotation.y = Math.PI / 2 + Math.PI;
  add(ITEMS[3], ceda, -3.9, -44);
  // 5. Salvavidas en el muelle
  const salv = new THREE.Group(); salv.position.y = 1.1;
  cyl(0.06, 0.06, 1.6, 6, '#5e3b1e', 0, -0.3, -0.1, salv);
  mesh(new THREE.TorusGeometry(0.4, 0.12, 8, 22), M('#ff6a1a'), 0, 0, 0, salv);
  for (let i = 0; i < 4; i++) { const b = mesh(new THREE.TorusGeometry(0.4, 0.13, 8, 4, 0.35), M('#ffffff'), 0, 0, 0, salv); b.rotation.z = i * Math.PI / 2; }
  add(ITEMS[4], salv, 4.6, -53);
  // 6. Rótulo rectangular
  const rot = new THREE.Group();
  [-0.9, 0.9].forEach(x => cyl(0.06, 0.06, 2.2, 6, '#555', x, 1.1, 0, rot));
  box(2.2, 1, 0.08, '#ffffff', 0, 2.3, 0, rot);
  plane(2.1, 0.9, new THREE.MeshBasicMaterial({ map: signTex(['Pulpería', 'La Bahía'], { bg: '#ffc93c', fg: '#14213d', w: 420, h: 180, size: 64 }) }), 0, 2.3, 0.05, rot);
  add(ITEMS[5], rot, -3.9, -62);
  // 7. Señal de velocidad (círculo)
  const vel = new THREE.Group();
  cyl(0.05, 0.05, 2.3, 6, '#8a929c', 0, 1.15, 0, vel);
  const vc = cyl(0.48, 0.48, 0.05, 28, '#c62828', 0, 2.4, 0, vel); vc.rotation.x = Math.PI / 2;
  plane(0.72, 0.72, new THREE.MeshBasicMaterial({ map: ctex(128, 128, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 64, 0, 7); c.fill(); c.fillStyle = '#14213d'; c.font = "800 64px 'Baloo 2'"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('40', 64, 68); }), transparent: true }), 0, 2.4, 0.03, vel);
  add(ITEMS[6], vel, 3.9, -72);

  const sofia = makePerson({ skin: '#b97a50', hair: '#24160d', shirt: '#ffffff', pants: '#1f2f5a', skirt: true, fem: true, pony: true, pack: '#d8412f' });
  sofia.g.position.set(0, 0, 2); sofia.g.rotation.y = Math.PI; s.add(sofia.g);

  // Vida del pueblo
  clouds(s, 14, { x0: -80, x1: 120, y: 32, z0: -170, z1: 20 });
  const birds = flock(s, 3, 2, -40, 9, 12);
  const npcs = [];
  const pesc = makePerson({ skin: '#8d5a3b', hair: '#1d140e', shirt: '#f08a24', pants: '#2d4f7a' });
  pesc.g.position.set(9, 0.53, -52.4); pesc.g.rotation.y = Math.PI / 2; s.add(pesc.g);
  box(0.5, 0.05, 0.5, '#e8c46a', 0, 0.42, 0, pesc.head); npcs.push(pesc);
  const rod = cyl(0.02, 0.03, 3, 5, '#6b4a2a', 0.2, 1.6, 0.9, pesc.g); rod.rotation.x = 1.0;
  const senora = makePerson({ skin: '#c68a5e', hair: '#3a2617', shirt: '#7fb3e0', pants: '#7fb3e0', skirt: true, fem: true });
  senora.g.position.set(-6.9, 0, -63); senora.g.rotation.y = Math.PI / 2; s.add(senora.g); npcs.push(senora);
  const chico = makePerson({ skin: '#6e4630', hair: '#120d0a', shirt: '#1f9d55', pants: '#333a45' });
  chico.g.position.set(-3.3, 0.16, -30); s.add(chico.g); chico.walkZ = -30; npcs.push(chico);
  const update = (dt, T) => {
    birds(T);
    const pa = seaG.attributes.position;
    for (let i = 0; i < pa.count; i += 1) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, Math.sin(x * 0.35 + T * 1.2) * 0.12 + Math.cos(y * 0.4 + T) * 0.1); }
    pa.needsUpdate = true; seaG.computeVertexNormals();
    chico.g.position.z = -30 + Math.sin(T * 0.25) * 14;
    chico.g.rotation.y = Math.cos(T * 0.25) > 0 ? Math.PI : 0;
    animPerson(chico, dt, true, T); animPerson(pesc, dt, false, T); animPerson(senora, dt, false, T);
    rod.rotation.z = Math.sin(T * 0.7) * 0.05;
  };

  const cam = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
  return { s, cam, sun, sofia, items, update };
}

// Entrada: teclado + joystick táctil
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
const joy = { x: 0, y: 0, id: null };
{
  const el = $('joy'), kn = $('knob');
  const move = e => {
    const r = el.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const L = Math.hypot(dx, dy), max = r.width / 2 - 10;
    if (L > max) { dx *= max / L; dy *= max / L; }
    kn.style.transform = `translate(${dx}px,${dy}px)`;
    joy.x = dx / max; joy.y = dy / max;
  };
  el.addEventListener('pointerdown', e => { joy.id = e.pointerId; el.setPointerCapture(e.pointerId); move(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === joy.id) move(e); });
  const up = () => { joy.id = null; joy.x = joy.y = 0; kn.style.transform = ''; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
const isTouch = matchMedia('(pointer:coarse)').matches;

async function stageWalk() {
  tappables = []; drag.on = false;
  if (MODO2D) return stageWalk2D();
  const W = buildWalk();
  setScene(W.s, W.cam, 55);
  setStage(2, 'Camino al SINAC');
  speakerMap = { 'Sofía': W.sofia }; talkers = [W.sofia];
  const P = W.sofia.g;
  let busy = true, found = 0, near = null, stepT = 0, blocked = false, intro = true;
  P.position.set(0, 0, 5.4);
  const introCam = new THREE.Vector3(3.8, 2.4, -5.5);
  const camOff = () => camera.aspect < 1 ? new THREE.Vector3(0, 6.2, 12) : new THREE.Vector3(0, 5.2, 8.5);
  W.cam.position.copy(introCam);
  const look = new THREE.Vector3(0, 1.5, 4);
  const updMission = () => mission(`<b>Ve a la estación del SINAC</b>, al final de la calle.<br>En el camino, examina los objetos marcados con un anillo amarillo. Circunferencias halladas: <b>${found}/4</b>`);

  current = {
    update(dt, T) {
      let vx = 0, vz = 0;
      if (!busy) {
        if (keys.w || keys.arrowup) vz -= 1;
        if (keys.s || keys.arrowdown) vz += 1;
        if (keys.a || keys.arrowleft) vx -= 1;
        if (keys.d || keys.arrowright) vx += 1;
        vx += joy.x; vz += joy.y;
      }
      if (intro) { vz = P.position.z > 0.2 ? -0.55 : 0; }
      const L = Math.hypot(vx, vz);
      const moving = L > 0.15;
      if (intro && moving) {
        P.position.z += vz * 5.5 * dt; P.rotation.y = Math.PI;
        stepT += dt; if (stepT > 0.36) { stepT = 0; sfx.step(); }
      } else if (moving) {
        const sp = 5.5 * Math.min(1, L) / L;
        P.position.x = THREE.MathUtils.clamp(P.position.x + vx * sp * dt, -4.6, 4.3);
        P.position.z = THREE.MathUtils.clamp(P.position.z + vz * sp * dt, -97, 2.4);
        const target = Math.atan2(vx, vz);
        let d = target - P.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        P.rotation.y += d * Math.min(1, dt * 12);
        stepT += dt; if (stepT > 0.32) { stepT = 0; sfx.step(); }
      }
      animPerson(W.sofia, dt, moving, T);
      W.update(dt, T);
      // Cámara de seguimiento (sin atravesar el colegio)
      if (intro) {
        look.lerp(P.position.clone().add(new THREE.Vector3(0, 1.3, 0)), Math.min(1, dt * 5));
        W.cam.lookAt(look);
      } else {
        const want = P.position.clone().add(camOff());
        if (want.z > 2.8) { want.y += (want.z - 2.8) * 0.55; want.z = 2.8; }
        W.cam.position.lerp(want, Math.min(1, dt * 3));
        look.lerp(P.position.clone().add(new THREE.Vector3(0, 1.2, -3)), Math.min(1, dt * 4));
        W.cam.lookAt(look);
      }
      W.sun.position.set(P.position.x - 18, 26, P.position.z + 4);
      W.sun.target.position.copy(P.position);
      // Marcadores
      near = null;
      W.items.forEach(it => {
        if (!it.done) { it.mk.scale.setScalar(1 + Math.sin(T * 4) * 0.08); it.mk.material.color.set('#ffd23c'); }
        const d = Math.hypot(it.x - P.position.x, it.z - P.position.z);
        if (!it.done && d < 2.6 && (!near || d < near.d)) near = { it, d };
      });
      const show = !busy && near;
      $('act').classList.toggle('hide', !show);
      if (show) $('act').textContent = 'Examinar: ' + near.it.name;
      // Llegada al SINAC
      if (!busy && P.position.z < -88 && !blocked) {
        if (found < 4) {
          blocked = true; busy = true;
          say([['Sofía', `Mmm... el profe dijo que buscáramos circunferencias. Llevo ${found} de 4. Voy a devolverme a revisar los objetos marcados.`]]).then(() => { P.position.z = -84; busy = false; blocked = false; });
        } else {
          busy = true; finish();
        }
      }
    },
  };
  async function examine() {
    if (busy || !near) return;
    const it = near.it; busy = true;
    $('act').classList.add('hide');
    sfx.tap();
    await ask({ id: 'w-' + it.name, skill: 'H10', type: 'choice', text: it.text, options: ['Sí', 'No'], answer: it.circle ? 'Sí' : 'No', sol: it.sol, tries: 1 });
    it.done = true; it.mk.material.color.set('#1f9d55');
    if (it.circle) found++;
    updMission();
    busy = false;
  }
  $('act').onclick = examine;
  if (window.__g) window.__g.walk = { P, items: W.items };
  const onKey = e => { if (e.key.toLowerCase() === 'e') examine(); };
  addEventListener('keydown', onKey);

  await fadeReady;
  await wait(1500);
  await say([['Sofía', '¡Al fin salimos! La estación del SINAC queda al final de esta calle, frente a la bahía. En el camino voy a buscar circunferencias, como dijo el profe.']]);
  intro = false;
  updMission();
  if (isTouch) $('joy').classList.remove('hide'); else $('tecla').classList.remove('hide');
  busy = false;

  async function finish() {
    removeEventListener('keydown', onKey);
    $('joy').classList.add('hide'); $('tecla').classList.add('hide'); $('act').classList.add('hide');
    mission('');
    await say([['Sofía', '¡Encontré las cuatro circunferencias! Ya llegué al Refugio. Mi tía me está esperando.']]);
    await fadeTo('Estación del SINAC · Refugio de Golfito', () => stageSinac());
  }
}

// ---------------------------------------------------------------
// ESCENA 3: Estación del SINAC — el jaguar Namú
// ---------------------------------------------------------------
function makeJaguar() {
  const g = new THREE.Group();
  const spot = new THREE.MeshStandardMaterial({
    flatShading: true, roughness: 0.9,
    map: ctex(256, 256, (c) => {
      const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#c98a2e'); gr.addColorStop(1, '#e7b860');
      c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) {
        const x = Math.random() * 256, y = Math.random() * 256, r = 7 + Math.random() * 7;
        c.fillStyle = '#2a1a0e';
        for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + Math.random(); c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.6 + Math.random() * 1.5, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(170,100,30,.6)'; c.beginPath(); c.arc(x, y, r * 0.55, 0, 7); c.fill();
      }
    }),
  });
  const body = mesh(new THREE.SphereGeometry(1, 12, 8), spot, 0, 1.05, 0, g); body.scale.set(1.55, 0.62, 0.62);
  const chest = mesh(new THREE.SphereGeometry(0.62, 10, 8), spot, 1.05, 1.12, 0, g); chest.scale.set(1, 1.05, 0.95);
  const head = new THREE.Group(); head.position.set(1.65, 1.42, 0); g.add(head);
  const hd = mesh(new THREE.SphereGeometry(0.46, 10, 8), spot, 0, 0, 0, head); hd.scale.set(1, 0.88, 0.95);
  box(0.36, 0.26, 0.4, '#e9cf98', 0.36, -0.1, 0, head);
  box(0.1, 0.09, 0.14, '#3b2318', 0.55, -0.02, 0, head);
  [-1, 1].forEach(sd => {
    mesh(new THREE.ConeGeometry(0.12, 0.2, 4), M('#3b2a1a'), -0.05, 0.38, sd * 0.25, head);
    box(0.04, 0.08, 0.1, '#f2c52a', 0.38, 0.1, sd * 0.17, head);
    box(0.045, 0.05, 0.04, '#111', 0.4, 0.1, sd * 0.17, head);
  });
  [[0.9, 0.35], [0.9, -0.35], [-0.95, 0.35], [-0.95, -0.35]].forEach(([x, z]) => {
    cyl(0.15, 0.13, 0.9, 7, spot, x, 0.45, z, g);
    box(0.28, 0.12, 0.26, '#d9b16a', x + 0.06, 0.06, z, g);
  });
  const tail = new THREE.Group(); tail.position.set(-1.5, 1.15, 0); g.add(tail);
  let parent = tail; const segs = [];
  for (let i = 0; i < 6; i++) {
    const sg = new THREE.Group(); sg.position.x = i ? -0.28 : 0; parent.add(sg);
    const m = cyl(0.08 - i * 0.008, 0.09 - i * 0.008, 0.3, 6, i === 5 ? '#2a1a0e' : spot, -0.14, 0, 0, sg); m.rotation.z = Math.PI / 2;
    sg.rotation.z = -0.25; segs.push(sg); parent = sg;
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { g, head, segs, body };
}
const palateSVG = (extra = '') => `
<svg viewBox="0 0 340 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Paladar del jaguar con semicírculo verde de centro J y dos rectángulos rojos">
  <rect width="340" height="230" fill="#2b2420"/>
  <path d="M40 210 Q30 120 70 70 Q170 -10 270 70 Q310 120 300 210 Z" fill="#c9a68a"/>
  <path d="M85 140 Q170 70 255 140" fill="none" stroke="#b18c70" stroke-width="3"/>
  <path d="M95 160 Q170 105 245 160" fill="none" stroke="#b18c70" stroke-width="3"/>
  ${[0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="${135 + i * 14}" cy="${33 + Math.abs(i - 2.5) * 2}" rx="7" ry="9" fill="#f3ead8"/>`).join('')}
  <path d="M88 70 l-14 -40 l20 30 Z M252 70 l14 -40 l-20 30 Z" fill="#efe2c4"/>
  <path d="M80 125 A90 90 0 0 1 260 125 Z" fill="rgba(70,210,90,.55)" stroke="#2fd04a" stroke-width="4"/>
  <line x1="80" y1="125" x2="260" y2="125" stroke="#3fe0e0" stroke-width="4"/>
  <circle cx="170" cy="125" r="5" fill="#2b48ff"/><circle cx="80" cy="125" r="5" fill="#2b48ff"/><circle cx="260" cy="125" r="5" fill="#2b48ff"/>
  <g font-family="Nunito,sans-serif" font-weight="800" fill="#fff">
    <text x="165" y="117" font-size="15">J</text><text x="62" y="122" font-size="15">G</text><text x="266" y="122" font-size="15">H</text>
    <text x="164" y="28" font-size="15" fill="#7dff8f">Z</text>
    <rect x="186" y="131" width="92" height="20" rx="6" fill="#14213d"/>
    <text x="192" y="146" font-size="14" fill="#3fe0e0">JH = 4,8 cm</text>
  </g>
  <rect x="62" y="132" width="34" height="76" fill="rgba(216,65,47,.25)" stroke="#e03a2a" stroke-width="4"/>
  <rect x="244" y="132" width="34" height="76" fill="rgba(216,65,47,.25)" stroke="#e03a2a" stroke-width="4" transform="rotate(-8 261 170)"/>
  <g font-family="Nunito,sans-serif" font-weight="800" font-size="13" fill="#fff">
    <text x="60" y="226">6,2 cm²</text><text x="236" y="226">6,2 cm²</text>
  </g>
  ${extra}
</svg>`;
const formulaSVG = `
<svg viewBox="0 0 340 90" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Presión de mordida igual a 49 172 dividido entre el área de contacto">
  <rect width="340" height="90" rx="12" fill="#eef3ff"/>
  <g font-family="Nunito,sans-serif" font-weight="800" fill="#14213d">
    <text x="16" y="52" font-size="17">Presión de mordida =</text>
    <text x="232" y="36" font-size="17" text-anchor="middle">49 172</text>
    <line x1="180" y1="46" x2="285" y2="46" stroke="#14213d" stroke-width="3"/>
    <text x="232" y="70" font-size="15" text-anchor="middle">Área de contacto</text>
  </g>
</svg>`;
function buildSinac() {
  const s = new THREE.Scene();
  s.background = skyTex('#7bbde6', '#e2f3d8');
  s.fog = new THREE.Fog('#cfe6c8', 25, 70);
  lights(s, { sun: [-10, 20, 10], range: 16, hemi: 1.1, power: 2.0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: grassTex(40, '#538f40'), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; s.add(ground);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3, 30), new THREE.MeshStandardMaterial({ map: noiseTex('#9b7a52', ['#8a6a45', '#a8885f', '#7a5c3a'], 900, 256, [1, 6]) }));
  path.rotation.x = -Math.PI / 2; path.position.set(-4, 0.02, 8); path.receiveShadow = true; s.add(path);
  for (let i = 0; i < (MOVIL ? 34 : 60); i++) {
    const a = Math.random() * Math.PI * 2, r = 13 + Math.random() * 22;
    const x = Math.cos(a) * r, z = Math.sin(a) * r - 4;
    if (z > 6 && Math.abs(x + 4) < 4) continue;
    if (Math.hypot(x + 8.5, z - 7.5) < 9 || Math.hypot(x - 1, z - 3) < 5) continue;
    tree(s, x, z, 0.9 + Math.random() * 0.7);
  }
  for (let i = 0; i < 26; i++) {
    const b = mesh(new THREE.IcosahedronGeometry(0.5 + Math.random() * 0.5, 0), M(i % 2 ? '#3d8a3f' : '#2f7a36'), (Math.random() - 0.5) * 26, 0.3, -9 - Math.random() * 6, s);
    b.scale.y = 0.7;
  }
  // Estación
  const st = new THREE.Group(); st.position.set(-8, 0, -6); st.rotation.y = 0.5; s.add(st);
  box(6, 0.5, 5, '#6b5a48', 0, 0.25, 0, st);
  box(5.6, 2.6, 4.6, '#a0703f', 0, 1.8, 0, st);
  const r1 = box(6.6, 0.15, 3, '#2e6b3f', 0, 3.6, 1.15, st); r1.rotation.x = 0.45;
  const r2 = box(6.6, 0.15, 3, '#2e6b3f', 0, 3.6, -1.15, st); r2.rotation.x = -0.45;
  plane(2.6, 0.7, new THREE.MeshStandardMaterial({ map: signTex(['SINAC', 'Atención de fauna'], { bg: '#2e6b3f', fg: '#fff6d6', w: 400, h: 110, size: 52 }) }), 0, 2.6, 2.32, st);
  box(1, 1.8, 0.08, '#5a3a20', 1.6, 1.4, 2.33, st);
  // Recinto del jaguar
  const wireTex = ctex(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#c5ccd3'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 32); c.lineTo(32, 0); c.lineTo(64, 32); c.lineTo(32, 64); c.closePath(); c.stroke(); }, [26, 8]);
  wireTex.anisotropy = 8;
  const wireM = new THREE.MeshStandardMaterial({ map: wireTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 });
  const X0 = 1, X1 = 10, Z0 = -9, Z1 = -1.5;
  [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1], [(X0 + X1) / 2, Z1], [(X0 + X1) / 2, Z0], [X0, (Z0 + Z1) / 2], [X1, (Z0 + Z1) / 2]].forEach(([x, z]) => cyl(0.09, 0.09, 2.6, 6, '#7d858f', x, 1.3, z, s));
  const fence = (w, x, z, ry) => { const f = plane(w, 2.4, wireM, x, 1.25, z, s); f.rotation.y = ry; };
  fence(X1 - X0, (X0 + X1) / 2, Z1, 0); fence(X1 - X0, (X0 + X1) / 2, Z0, 0);
  fence(Z1 - Z0, X0, (Z0 + Z1) / 2, Math.PI / 2); fence(Z1 - Z0, X1, (Z0 + Z1) / 2, Math.PI / 2);
  box(1.6, 0.5, 1, '#7a6a58', 8, 0.25, -7.5, s); // roca
  mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.15, 14), M('#5aa0c8'), 3, 0.08, -7.6, s); // bebedero
  // Mesa de trabajo
  box(2, 0.08, 1, '#9a6a3e', -2.4, 0.9, -3.3, s);
  [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]].forEach(([dx, dz]) => box(0.07, 0.9, 0.07, '#6b4a2a', -2.4 + dx, 0.45, -3.3 + dz, s));
  box(0.6, 0.03, 0.42, '#2b2f36', -2.7, 0.96, -3.3, s);
  const lap = box(0.6, 0.4, 0.03, '#2b2f36', -2.7, 1.16, -3.5, s); lap.rotation.x = -0.2;
  box(0.32, 0.02, 0.44, '#f7f2e4', -1.9, 0.95, -3.2, s);

  clouds(s, 8, { x0: -60, x1: 60, y: 30, z0: -70, z1: 0 });
  const birds = flock(s, 2, 0, -14, 7, 10);
  const jag = makeJaguar(); jag.g.position.set(5.5, 0, -5.2); jag.g.rotation.y = -2.5; s.add(jag.g);
  const rose = makePerson({ skin: '#e0b08a', hair: '#5b3a22', shirt: '#6aa36f', pants: '#2e5f4a', coat: true, fem: true, pony: true });
  rose.g.position.set(-0.4, 0, -1.4); rose.g.rotation.y = -0.9; s.add(rose.g);
  const sofia = makePerson({ skin: '#b97a50', hair: '#24160d', shirt: '#ffffff', pants: '#1f2f5a', skirt: true, fem: true, pony: true, pack: '#d8412f' });
  sofia.g.position.set(-3.2, 0, 0.8); sofia.g.rotation.y = 2.2; s.add(sofia.g);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  return { s, cam, jag, rose, sofia, birds };
}
async function stageSinac() {
  tappables = [];
  const S = MODO2D ? buildSinac2D() : buildSinac();
  if (!MODO2D) setScene(S.s, S.cam, 50);
  setStage(3, 'Estación del SINAC');
  speakerMap = { 'Rose Emma': S.rose, 'Sofía': S.sofia }; talkers = [S.rose, S.sofia];
  let focus = 0;
  const shots = [
    { p: new THREE.Vector3(-7, 3.0, 5.2), l: new THREE.Vector3(0.5, 1.2, -2.8) },
    { p: new THREE.Vector3(2.2, 3.3, 2.2), l: new THREE.Vector3(5.5, 0.9, -5.2) },
  ];
  if (!MODO2D) S.cam.position.copy(shots[0].p);
  const look = shots[0].l.clone();
  current = MODO2D ? { update() {} } : {
    update(dt, T) {
      const sh = shots[focus];
      S.cam.position.lerp(sh.p.clone().add(new THREE.Vector3(Math.sin(T * 0.3) * 0.2, 0, 0)), Math.min(1, dt * 1.5));
      look.lerp(sh.l, Math.min(1, dt * 2));
      S.cam.lookAt(look);
      animPerson(S.rose, dt, false, T); animPerson(S.sofia, dt, false, T);
      S.jag.segs.forEach((sg, i) => { sg.rotation.y = Math.sin(T * 1.6 - i * 0.5) * 0.25; sg.rotation.z = -0.22 + Math.sin(T * 1.1 - i * 0.4) * 0.05; });
      S.jag.head.rotation.y = Math.sin(T * 0.5) * 0.35;
      S.birds(T);
      S.jag.body.scale.y = 0.62 + Math.sin(T * 2.2) * 0.012;
    },
  };
  await fadeReady;
  await say([
    ['Rose Emma', '¡Sofía, qué dicha que viniste! Vení, te presento a Namú.'],
  ]);
  focus = 1; await wait(900);
  await say([
    ['Rose Emma', 'Namú es un jaguar que rescatamos herido cerca del Refugio de Golfito. Ya sanó, y queremos devolverlo al bosque.'],
    ['Rose Emma', 'Pero antes tengo que saber si su mordida es fuerte. Los jaguares cazan perforando el cráneo de sus presas con los dientes.'],
  ]);
  focus = 0;
  await say([
    ['Sofía', '¿Y cómo se mide eso, tía?'],
    ['Rose Emma', 'Con matemática. Tomé una imagen del paladar de Namú con algunas medidas. Primero calculamos el área de contacto de su mordida.'],
    ['Rose Emma', 'Las muelas son los dos rectángulos rojos. La parte delantera es el semicírculo verde con centro en J.'],
  ]);
  await ask({
    id: 's1', skill: 'H8', type: 'choice', fig: palateSVG(),
    text: 'En la imagen, el segmento JH mide 4,8 cm. ¿Qué representa JH en el semicírculo verde?',
    options: ['El radio', 'El diámetro', 'La circunferencia'], answer: 'El radio',
    hint: 'J es el centro y H está en el borde.',
    sol: 'JH va del centro J hasta el borde: es el radio. Entonces r = 4,8 cm.',
  });
  await ask({
    id: 's2', skill: 'H7', type: 'number', fig: palateSVG(),
    text: 'Calcula el área del semicírculo verde (el área delantera). Usa π ≈ 3,14 y redondea a dos decimales.',
    answer: 36.1728, tol: 0.06, unit: 'cm²',
    hint: 'A = (π · r²) ÷ 2, con r = 4,8. Primero calcula 4,8² = 23,04.',
    sol: 'A = (3,14 · 4,8²) ÷ 2 = (3,14 · 23,04) ÷ 2 = 72,3456 ÷ 2 ≈ 36,17 cm²',
  });
  await ask({
    id: 's3', skill: 'H8', type: 'choice', fig: palateSVG(),
    text: '¿Cuál es el área total de las muelas (los dos rectángulos rojos)?',
    options: ['6,2 cm²', '12,4 cm²', '12,7 cm²', '38,44 cm²'], answer: '12,4 cm²',
    hint: 'Cada rectángulo mide 6,2 cm². Son dos rectángulos.',
    sol: '6,2 + 6,2 = 12,4 cm²',
  });
  await say([['Rose Emma', '¡Vas muy bien! Ahora suma las dos partes: área de contacto ≈ área de las muelas + área delantera.']]);
  await ask({
    id: 's4', skill: 'H8', type: 'number',
    text: '¿Cuál es el área de contacto aproximada de la mordida de Namú? (área de las muelas + área delantera)',
    answer: 48.5728, tol: 0.12, unit: 'cm²',
    hint: 'Suma 12,4 + 36,17.',
    sol: '12,4 + 36,17 ≈ 48,57 cm²',
  });
  await say([['Rose Emma', 'Último paso. La presión de mordida se calcula con esta fórmula. Si da 1300 o más, Namú está listo para ser libre.']]);
  await ask({
    id: 's5', skill: 'H9', type: 'number', fig: formulaSVG,
    text: 'Calcula la presión de mordida de Namú. Redondea al número entero más cercano.',
    answer: 1012.3, tol: 8, unit: '',
    hint: 'Divide 49 172 entre 48,57. Usa la calculadora.',
    sol: 'Presión = 49 172 ÷ 48,57 ≈ 1012',
  });
  focus = 1;
  await ask({
    id: 's6', skill: 'H9', type: 'choice',
    text: 'La presión de mordida de Namú es aproximadamente 1012. ¿Puede ser liberado?',
    options: ['Sí, está listo para ser libre', 'No, todavía no puede ser libre'], answer: 'No, todavía no puede ser libre',
    sol: '1012 es menor que 1300, por eso Namú todavía no puede ser libre.',
  });
  await say([
    ['Rose Emma', 'Así es. Namú se quedará unas semanas más en rehabilitación para fortalecer su mandíbula. Gracias a tus cálculos lo sabemos.'],
  ]);
  focus = 0;
  await say([['Sofía', '¡Lo que vimos hoy en clase sirvió para cuidar a un jaguar de verdad!']]);
  await fadeTo('', () => showResults());
}

// ---------------------------------------------------------------
// Resultados
// ---------------------------------------------------------------
function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase().slice(-4);
}
function showResults() {
  state.stage = 4; snap();
  if (MODO2D) $('escena2d').innerHTML = '';
  $('hud').classList.add('hide'); mission(''); $('calc').classList.add('hide');
  const by = {};
  Object.keys(HAB).forEach(k => by[k] = { pts: 0, max: 0 });
  state.res.forEach(r => { by[r.skill].pts += r.pts; by[r.skill].max += r.max; });
  const tot = state.res.reduce((a, r) => a + r.pts, 0), max = state.res.reduce((a, r) => a + r.max, 0);
  $('resWho').textContent = `${state.name} · Sección ${state.sec}`;
  $('resTot').textContent = tot;
  $('resMax').textContent = max;
  $('resFilas').innerHTML = Object.entries(by).map(([k, v]) => {
    const pc = v.max ? Math.round(v.pts / v.max * 100) : 0;
    return `<div class="fila"><span>${k.replace('H', 'H')} · ${HAB[k]}</span><div class="barra"><i style="width:${pc}%"></i></div><b>${pc}%</b></div>`;
  }).join('');
  const d = new Date();
  const fecha = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const skills = Object.entries(by).map(([k, v]) => `${k}:${v.max ? Math.round(v.pts / v.max * 100) : 0}`).join(' ');
  const base = `${NIVEL} | ${state.name} | ${state.sec} | ${tot}/${max} | ${skills} | ${fecha}`;
  const code = `${base} | ${hash(base + '|zs')}`;
  $('resCode').textContent = code;
  $('res').classList.remove('hide');
  $('resCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(code); $('resCopy').textContent = '¡Copiado!'; }
    catch { $('resCopy').textContent = 'Selecciona y copia el texto'; }
  };
  $('resOtra').onclick = () => { state = { name: state.name, sec: state.sec, stage: 0, res: [] }; snap(); location.reload(); };
  queueResult({ nivel: NIVEL, nombre: state.name, seccion: state.sec, puntos: tot, maximo: max, habilidades: skills, fecha, codigo: code, detalle: state.res });
}
// Envío a Hoja de Google cuando hay internet; si no, queda en cola
function queueResult(data) {
  let q = [];
  try { q = JSON.parse(localStorage.getItem('zs_pendientes') || '[]'); } catch {}
  q.push(data);
  try { localStorage.setItem('zs_pendientes', JSON.stringify(q)); } catch {}
  flush();
}
async function flush() {
  const msg = $('resEnvio');
  if (!SHEET_URL) { if (msg) msg.textContent = 'Muestra este código a tu docente o envíaselo por mensaje.'; return; }
  let q = [];
  try { q = JSON.parse(localStorage.getItem('zs_pendientes') || '[]'); } catch {}
  if (!q.length) return;
  if (!navigator.onLine) { if (msg) msg.textContent = 'Sin internet: tus resultados se enviarán cuando vuelva la conexión. Mientras tanto, guarda el código.'; return; }
  try {
    for (const item of q) await fetch(SHEET_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(item) });
    localStorage.setItem('zs_pendientes', '[]');
    if (msg) msg.textContent = 'Resultados enviados a tu docente.';
  } catch {
    if (msg) msg.textContent = 'No se pudo enviar ahora; se intentará de nuevo. Guarda el código.';
  }
}
addEventListener('online', flush);

// ---------------------------------------------------------------
// Pantalla de inicio (fondo: el colegio girando)
// ---------------------------------------------------------------
function snap() { window.claude?.hot?.snapshot?.(() => ({ name: state.name, sec: state.sec })); }
function titleScreen() {
  if (MODO2D) { vista2D(panoramaSVG(), true); return; }
  const W = buildWalk();
  W.items.forEach(it => it.mk.visible = false);
  setScene(W.s, W.cam, 50);
  W.sofia.g.position.set(1.0, 0, 1.2); W.sofia.g.rotation.y = Math.PI + 0.35;
  W.sun.position.set(-10, 24, -18);
  current = {
    update(dt, T) {
      const a = T * 0.12;
      W.cam.position.set(2.2 + Math.sin(a) * 1.6, 2.6 + Math.sin(T * 0.3) * 0.2, -9.5 + Math.cos(a) * 1.2);
      W.cam.lookAt(-0.5, 2.4, 3);
      animPerson(W.sofia, dt, false, T);
      W.update(dt, T);
    },
  };
}
function boot(data = {}) {
  if (data.name) $('nom').value = data.name;
  if (data.sec) $('sec').value = data.sec;
  titleScreen();
  $('fIni').addEventListener('submit', async e => {
    e.preventDefault();
    ac();
    state = { name: $('nom').value.trim(), sec: $('sec').value.trim(), stage: 0, res: [] };
    snap();
    $('inicio').classList.add('hide');
    await fadeTo('CTP de Golfito · 7.° año', () => stageClass());
  });
  flush();
}
// Arranque: no esperar las fuentes más de 2,5 s
let booted = false;
function arrancar(data) {
  if (booted) return; booted = true;
  try { boot(data); } catch (e) { fallo('Error al iniciar: ' + e.message); return; }
  $('cargando').classList.add('hide');
  $('btnIni').disabled = false;
}
Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(2500)]).then(() => {
  const h = window.claude?.hot;
  if (h?.ready) { h.ready(arrancar); setTimeout(() => arrancar(h.data ?? {}), 1500); }
  else arrancar(h?.data ?? {});
});

// Ganchos de prueba (solo con #prueba en la dirección)
if (/prueba|modo2d/.test(location.hash)) window.__g = { stageClass, stageWalk, stageSinac, showResults, ask, palateSVG, get state() { return state; }, set state(v) { state = v; }, cam: () => camera, scene: () => scene, cur: () => current };

// ===============================================================
// MODO ILUSTRADO (sin 3D) — para celulares sin WebGL
// Misma historia, diálogos y preguntas, con escenas en SVG.
// ===============================================================
function vista2D(html, scroll = false, fondo = '') {
  const el = $('escena2d');
  el.innerHTML = html;
  el.style.background = fondo;
  el.classList.toggle('scroll', scroll);
  el.scrollLeft = 0;
  return el;
}
// Personaje de frente (pies en 0,0; mide ~210 de alto)
function personaSVG(o, x, y, s = 1, id = '') {
  const L = [];
  L.push(`<rect x="-21" y="-82" width="18" height="78" fill="${o.pants}"/><rect x="3" y="-82" width="18" height="78" fill="${o.pants}"/>`);
  L.push(`<rect x="-24" y="-8" width="23" height="9" rx="3" fill="#1d1d24"/><rect x="1" y="-8" width="23" height="9" rx="3" fill="#1d1d24"/>`);
  if (o.skirt) L.push(`<path d="M-34 -56 L34 -56 L28 -100 L-28 -100 Z" fill="${o.pants}"/>`);
  L.push(`<rect x="-30" y="-152" width="60" height="72" fill="${o.shirt}"/>`);
  if (o.coat) L.push(`<rect x="-33" y="-154" width="66" height="104" fill="#f7f7f7"/><rect x="-1" y="-150" width="2" height="96" fill="#d5d5d5"/><rect x="-14" y="-152" width="28" height="14" fill="${o.shirt}"/>`);
  if (o.tie) L.push(`<rect x="-4" y="-150" width="8" height="42" fill="${o.tie}"/>`);
  if (o.pack) L.push(`<rect x="-26" y="-152" width="7" height="56" fill="${o.pack}"/><rect x="19" y="-152" width="7" height="56" fill="${o.pack}"/>`);
  const manga = o.coat ? '#f7f7f7' : o.shirt;
  L.push(`<g class="brazoL"><rect x="-45" y="-150" width="15" height="36" fill="${manga}"/><rect x="-44" y="-115" width="13" height="38" fill="${o.skin}"/></g>`);
  L.push(`<g class="brazoR"><rect x="30" y="-150" width="15" height="36" fill="${manga}"/><rect x="31" y="-115" width="13" height="38" fill="${o.skin}"/></g>`);
  L.push(`<g class="cabeza"><rect x="-27" y="-208" width="54" height="54" fill="${o.skin}"/><rect x="-29" y="-214" width="58" height="16" fill="${o.hair}"/>`);
  if (o.fem) L.push(`<rect x="-31" y="-210" width="9" height="${o.pony ? 34 : 52}" fill="${o.hair}"/><rect x="22" y="-210" width="9" height="${o.pony ? 34 : 52}" fill="${o.hair}"/>`);
  L.push(`<rect x="-17" y="-193" width="11" height="3" fill="${o.hair}"/><rect x="6" y="-193" width="11" height="3" fill="${o.hair}"/>`);
  L.push(`<rect x="-15" y="-186" width="7" height="10" fill="#1b1b1b"/><rect x="8" y="-186" width="7" height="10" fill="#1b1b1b"/><rect x="-14" y="-185" width="3" height="3" fill="#fff"/><rect x="9" y="-185" width="3" height="3" fill="#fff"/>`);
  if (o.glasses) L.push(`<rect x="-19" y="-189" width="38" height="3" fill="#222"/>`);
  L.push(`<rect x="-24" y="-172" width="8" height="4" fill="rgba(235,110,110,.45)"/><rect x="16" y="-172" width="8" height="4" fill="rgba(235,110,110,.45)"/>`);
  L.push(`<path d="M-7 -168 Q0 -161 7 -168" stroke="#5a2a1a" stroke-width="3" fill="none"/></g>`);
  return `<g ${id ? `id="${id}"` : ''} class="persona" transform="translate(${x} ${y}) scale(${s})">${L.join('')}</g>`;
}
// Personaje de espaldas (compañeros en primer plano)
function espaldaSVG(o, x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-30" y="-152" width="60" height="80" fill="${o.shirt}"/>
    <rect x="-45" y="-150" width="15" height="40" fill="${o.shirt}"/><rect x="30" y="-150" width="15" height="40" fill="${o.shirt}"/>
    <rect x="-27" y="-208" width="54" height="56" fill="${o.hair}"/>${o.pony ? `<rect x="-7" y="-170" width="14" height="30" fill="${o.hair}"/>` : ''}</g>`;
}
// Objeto que reacciona como una persona 3D (para speakerMap)
function hablante(id) {
  return { set talk(v) { document.getElementById(id)?.classList.toggle('habla', !!v); } };
}
function tocables(el, objs) {
  el.querySelectorAll('[data-k]').forEach(g => {
    const o = objs[g.dataset.k];
    if (!o) return;
    o.marcar = () => g.classList.add('hecho');
    g.addEventListener('click', () => o.userData.tap && o.userData.tap());
  });
}

const UNIF = { skin: '#b97a50', hair: '#24160d', shirt: '#ffffff', pants: '#1f2f5a', skirt: true, fem: true, pony: true, pack: '#d8412f' };

function buildClass2D() {
  const planks = Array.from({ length: 6 }, (_, i) => `<line x1="0" y1="${510 + i * 16}" x2="1000" y2="${510 + i * 16}" stroke="#a87a48" stroke-width="2"/>`).join('');
  const comp = [
    { skin: '#8d5a3b', hair: '#1d140e', shirt: '#f8f8f8' },
    { skin: '#d9a679', hair: '#4a2f1c', shirt: '#f8f8f8', pony: true },
  ];
  const el = vista2D(`
  <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet" style="overflow:hidden">
    <rect width="1000" height="600" fill="#f3ead7"/>
    <rect y="0" width="1000" height="40" fill="#e6e1d4"/>
    <rect x="120" y="8" width="180" height="14" fill="#fff"/><rect x="700" y="8" width="180" height="14" fill="#fff"/>
    <rect y="420" width="1000" height="90" fill="#2f5fb3"/>
    <rect y="500" width="1000" height="100" fill="#c99a63"/>${planks}
    <rect x="30" y="170" width="120" height="88" fill="#1d4fa8" stroke="#d8412f" stroke-width="6"/>
    <text x="90" y="210" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="30" fill="#fff">CTP</text>
    <text x="90" y="240" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="18" fill="#fff">de Golfito</text>
    <rect x="800" y="150" width="110" height="110" fill="#ffc93c"/>
    <text x="855" y="215" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="64" fill="#14213d">π</text>
    <text x="855" y="246" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="16" fill="#14213d">3,14159...</text>
    <rect x="272" y="88" width="456" height="198" fill="#7a5230"/>
    <image id="pizarra" x="285" y="100" width="430" height="172" preserveAspectRatio="none"/>
    <rect x="280" y="284" width="440" height="8" fill="#7a5230"/>
    <g data-k="reloj" class="tocable"><circle cx="225" cy="130" r="80" fill="transparent"/><circle cx="225" cy="130" r="44" fill="#fff" stroke="#1d4fa8" stroke-width="9"/>
      <line x1="225" y1="130" x2="225" y2="100" stroke="#222" stroke-width="5"/><line x1="225" y1="130" x2="244" y2="142" stroke="#d8412f" stroke-width="5"/></g>
    ${personaSVG({ skin: '#c68a5e', hair: '#2a1c12', shirt: '#4a7bc4', pants: '#3a3a48', glasses: true }, 175, 520, 1.25, 'p2dProfe')}
    <rect x="680" y="428" width="210" height="16" fill="#9a6a3e"/><rect x="690" y="444" width="190" height="80" fill="#7f5530"/>
    <g data-k="plato" class="tocable"><circle cx="760" cy="395" r="75" fill="transparent"/><rect x="752" y="420" width="16" height="10" fill="#555"/><circle cx="760" cy="390" r="32" fill="#e0533d" stroke="#f6c3b8" stroke-width="5"/></g>
    <g data-k="rueda" class="tocable"><circle cx="925" cy="455" r="85" fill="transparent"/><circle cx="925" cy="455" r="62" fill="none" stroke="#1e1e1e" stroke-width="11"/><circle cx="925" cy="455" r="54" fill="none" stroke="#b9c0c8" stroke-width="3"/>
      ${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 8; return `<line x1="${925 + Math.cos(a) * 54}" y1="${455 + Math.sin(a) * 54}" x2="${925 - Math.cos(a) * 54}" y2="${455 - Math.sin(a) * 54}" stroke="#c9ced4" stroke-width="2"/>`; }).join('')}
      <circle cx="925" cy="455" r="7" fill="#777"/></g>
    <rect x="200" y="545" width="200" height="14" fill="#e2c08d"/><rect x="600" y="545" width="200" height="14" fill="#e2c08d"/>
    ${espaldaSVG(comp[0], 300, 690, 1.45)}${espaldaSVG(comp[1], 700, 690, 1.45)}
  </svg>`, false, 'linear-gradient(#e6e1d4 0 50%, #c99a63 50%)');
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 410;
  const img = el.querySelector('#pizarra');
  const boardTex = { userData: { canvas, ctx: canvas.getContext('2d') }, set needsUpdate(v) { img.setAttribute('href', canvas.toDataURL('image/png')); } };
  const objs = {
    reloj: { userData: { name: 'Reloj', C: 125.6, d: 40, measured: false } },
    plato: { userData: { name: 'Plato', C: 78.5, d: 25, measured: false } },
    rueda: { userData: { name: 'Rueda', C: 207.24, d: 66, measured: false } },
  };
  tocables(el, objs);
  return { boardTex, objs, profe: hablante('p2dProfe') };
}

// ---------- Calle de Golfito (panorama que se desliza) ----------
const PANO_OBJ = [ // posición de cada objeto en el panorama, en el mismo orden que ITEMS
  { x: 440 }, { x: 700 }, { x: 960 }, { x: 1210 }, { x: 1470 }, { x: 1760 }, { x: 2000 },
];
function panoramaSVG() {
  const W = 2400;
  const casa = (x, wall, roof) => `<g transform="translate(${x} 0)"><rect x="0" y="330" width="150" height="20" fill="#6b5a48"/><rect x="8" y="250" width="134" height="82" fill="${wall}"/>
    <path d="M-6 254 L75 205 L156 254 Z" fill="${roof}"/><rect x="88" y="282" width="30" height="50" fill="#7a4b2a"/><rect x="24" y="270" width="40" height="28" fill="#bfe3f7" stroke="#fff" stroke-width="3"/></g>`;
  const palma = (x) => `<g transform="translate(${x} 0)"><path d="M0 420 Q6 330 22 250" stroke="#8b6b43" stroke-width="12" fill="none"/>
    ${[-60, -25, 15, 50, 85].map((a, i) => `<path d="M22 250 q${Math.cos(a * Math.PI / 180) * 45} ${-20 + i * 4} ${Math.cos(a * Math.PI / 180) * 80} ${30 + Math.abs(a) * 0.4}" stroke="${i % 2 ? '#3c9a4c' : '#2f8240'}" stroke-width="12" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
  const arbol = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-8" y="-90" width="16" height="90" fill="#6e5236"/><circle cx="0" cy="-110" r="42" fill="#2e7d3f"/><circle cx="-28" cy="-90" r="30" fill="#3b8f4c"/><circle cx="28" cy="-92" r="32" fill="#266b36"/></g>`;
  const anillo = (x, y) => `<ellipse class="anillo" cx="${x}" cy="${y}" rx="44" ry="11" fill="none" stroke="#ffd23c" stroke-width="6"/>`;
  const o = PANO_OBJ.map(p => p.x);
  return `
  <svg id="pano" viewBox="0 0 ${W} 600" preserveAspectRatio="xMinYMid meet" height="100%">
    <defs><linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4ea3e3"/><stop offset="1" stop-color="#cfe9f7"/></linearGradient></defs>
    <rect width="${W}" height="600" fill="url(#cielo)"/>
    ${[[200, 70], [700, 50], [1250, 80], [1800, 60], [2250, 75]].map(([x, y]) => `<g fill="#fff"><ellipse cx="${x}" cy="${y}" rx="60" ry="18"/><ellipse cx="${x + 30}" cy="${y - 12}" rx="38" ry="16"/></g>`).join('')}
    <path d="M0 300 L0 210 L180 150 L380 205 L560 140 L800 200 L1000 160 L1250 215 L1500 150 L1750 200 L2000 145 L2250 190 L2400 160 L2400 300 Z" fill="#2f7a46"/>
    <path d="M0 300 L0 250 L250 200 L500 250 L760 210 L1050 255 L1300 205 L1600 250 L1900 210 L2200 245 L2400 220 L2400 300 Z" fill="#3b8f52"/>
    <rect y="290" width="${W}" height="120" fill="#1f86ad"/>
    ${Array.from({ length: 40 }, (_, i) => `<rect x="${(i * 137) % W}" y="${305 + (i * 29) % 90}" width="40" height="3" fill="#53b3d4"/>`).join('')}
    <rect x="1330" y="372" width="360" height="12" fill="#8a5c33"/>${[1350, 1430, 1510, 1590, 1670].map(x => `<rect x="${x}" y="384" width="8" height="36" fill="#5e3b1e"/>`).join('')}
    <path d="M1560 345 L1690 345 L1670 365 L1575 365 Z" fill="#f2f2f2"/><rect x="1575" y="358" width="95" height="6" fill="#2563b8"/>
    <path d="M1750 330 L1900 330 L1880 352 L1765 352 Z" fill="#f2f2f2"/><rect x="1765" y="345" width="115" height="6" fill="#1f9d55"/>
    ${personaSVG({ skin: '#8d5a3b', hair: '#1d140e', shirt: '#f08a24', pants: '#2d4f7a' }, 1600, 372, 0.55)}
    <line x1="1620" y1="300" x2="1700" y2="250" stroke="#6b4a2a" stroke-width="3"/>
    <rect y="400" width="${W}" height="40" fill="#5c9c49"/>
    ${casa(520, '#6cc4a1', '#4f6d7a').replace(/translate\(520 0\)/, 'translate(520 70)')}
    ${casa(820, '#ef8354', '#8a3b2e').replace(/translate\(820 0\)/, 'translate(820 70)')}
    ${casa(1060, '#7fb3e0', '#2e5e4e').replace(/translate\(1060 0\)/, 'translate(1060 70)')}
    ${casa(1720, '#f2c14e', '#b5523b').replace(/translate\(1720 0\)/, 'translate(1720 70)')}
    ${casa(1950, '#e07a9a', '#4f6d7a').replace(/translate\(1950 0\)/, 'translate(1950 70)')}
    ${palma(380)}${palma(760)}${palma(1300)}${palma(2100)}
    ${arbol(2190, 430, 1.3)}${arbol(2290, 425, 1.5)}${arbol(2380, 430, 1.4)}${arbol(2240, 400, 1)}
    <g transform="translate(0 0)">
      <rect x="20" y="230" width="320" height="200" fill="#f4f4f0"/><rect x="20" y="380" width="320" height="50" fill="#2850a8"/>
      <path d="M5 236 L180 175 L355 236 Z" fill="#b5523b"/>
      <path d="M95 262 L180 210 L265 262 Z" fill="#f7f7f2" stroke="#2850a8" stroke-width="10" stroke-linejoin="round"/>
      <rect x="92" y="258" width="176" height="14" fill="#2850a8"/>
      <rect x="118" y="241" width="124" height="16" fill="#2f3b2f"/><text x="180" y="254" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="13" fill="#f3e9a8">CTP DE GOLFITO</text>
      <rect x="104" y="272" width="16" height="158" fill="#fbfbf7"/><rect x="240" y="272" width="16" height="158" fill="#fbfbf7"/>
      ${Array.from({ length: 30 }, (_, i) => { const x = 22 + i * 11; return (x > 98 && x < 262) ? '' : `<rect x="${x}" y="340" width="4" height="90" fill="#2a54b5"/>`; }).join('')}
      <rect x="20" y="340" width="80" height="5" fill="#2a54b5"/><rect x="258" y="340" width="82" height="5" fill="#2a54b5"/>
    </g>
    <rect y="436" width="${W}" height="24" fill="#cfc8b8"/>
    <rect y="460" width="${W}" height="110" fill="#4a4d55"/>
    ${Array.from({ length: 30 }, (_, i) => `<rect x="${30 + i * 82}" y="512" width="44" height="6" fill="#f2d14a"/>`).join('')}
    <rect y="570" width="${W}" height="30" fill="#cfc8b8"/>
    <g transform="translate(2150 0)">
      <rect x="0" y="330" width="200" height="20" fill="#6b5a48"/><rect x="10" y="262" width="180" height="70" fill="#a0703f"/><path d="M-10 266 L100 222 L210 266 Z" fill="#2e6b3f"/>
      <rect x="120" y="290" width="30" height="42" fill="#5a3a20"/><rect x="24" y="278" width="80" height="26" fill="#2e6b3f"/><text x="64" y="296" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="15" fill="#fff6d6">SINAC</text>
    </g>
    <g data-i="0" class="tocable">${anillo(o[0], 438)}<circle cx="${o[0]}" cy="408" r="28" fill="none" stroke="#1e1e1e" stroke-width="13"/><circle cx="${o[0]}" cy="408" r="14" fill="#9aa1a8"/></g>
    <g data-i="1" class="tocable">${anillo(o[1], 440)}<rect x="${o[1] - 3}" y="335" width="6" height="105" fill="#8a929c"/>
      <polygon points="${Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + k * Math.PI / 4; return `${o[1] + Math.cos(a) * 32},${320 + Math.sin(a) * 32}`; }).join(' ')}" fill="#c62828" stroke="#fff" stroke-width="3"/>
      <text x="${o[1]}" y="327" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="18" fill="#fff">ALTO</text></g>
    <g data-i="2" class="tocable">${anillo(o[2], 500)}<circle cx="${o[2]}" cy="500" r="26" fill="#5d6168" stroke="#45484e" stroke-width="4"/>${[-12, -4, 4, 12].map(d => `<rect x="${o[2] - 18}" y="${500 + d - 1}" width="36" height="3" fill="#45484e"/>`).join('')}</g>
    <g data-i="3" class="tocable">${anillo(o[3], 440)}<rect x="${o[3] - 3}" y="335" width="6" height="105" fill="#8a929c"/>
      <polygon points="${o[3] - 36},296 ${o[3] + 36},296 ${o[3]},356" fill="#fff" stroke="#c62828" stroke-width="8" stroke-linejoin="round"/></g>
    <g data-i="4" class="tocable">${anillo(o[4], 440)}<rect x="${o[4] - 3}" y="350" width="6" height="90" fill="#5e3b1e"/>
      <circle cx="${o[4]}" cy="340" r="24" fill="none" stroke="#ff6a1a" stroke-width="12"/>${[0, 1, 2, 3].map(k => `<path d="M${o[4] + Math.cos(k * Math.PI / 2 - 0.2) * 24} ${340 + Math.sin(k * Math.PI / 2 - 0.2) * 24} A24 24 0 0 1 ${o[4] + Math.cos(k * Math.PI / 2 + 0.2) * 24} ${340 + Math.sin(k * Math.PI / 2 + 0.2) * 24}" stroke="#fff" stroke-width="13" fill="none"/>`).join('')}</g>
    <g data-i="5" class="tocable">${anillo(o[5], 440)}<rect x="${o[5] - 50}" y="350" width="6" height="90" fill="#555"/><rect x="${o[5] + 44}" y="350" width="6" height="90" fill="#555"/>
      <rect x="${o[5] - 60}" y="310" width="120" height="50" fill="#ffc93c" stroke="#fff" stroke-width="4"/><text x="${o[5]}" y="334" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="20" fill="#14213d">Pulpería</text><text x="${o[5]}" y="352" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="14" fill="#14213d">La Bahía</text></g>
    <g data-i="6" class="tocable">${anillo(o[6], 440)}<rect x="${o[6] - 3}" y="335" width="6" height="105" fill="#8a929c"/>
      <circle cx="${o[6]}" cy="318" r="30" fill="#fff" stroke="#c62828" stroke-width="8"/><text x="${o[6]}" y="328" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="26" fill="#14213d">40</text></g>
    <g id="sofia2d" style="transform:translate(380px,0px)">${personaSVG(UNIF, 0, 452, 0.62, 'p2dSofia')}</g>
  </svg>`;
}
async function stageWalk2D() {
  setStage(2, 'Camino al SINAC');
  const el = vista2D(panoramaSVG(), true);
  speakerMap = { 'Sofía': hablante('p2dSofia') }; talkers = [];
  current = { update() {} };
  const items = ITEMS.map((it, i) => ({ ...it, done: false, i }));
  let found = 0, busy = true;
  const sofia = el.querySelector('#sofia2d');
  const pano = el.querySelector('#pano');
  const svgX = x => x * (pano.getBoundingClientRect().height / 600); // unidades SVG -> píxeles
  const mover = x => { sofia.style.transform = `translate(${x}px,0px)`; };
  const upd = () => mission(`<b>Desliza la calle</b> hacia la derecha y toca los objetos con anillo amarillo. Circunferencias halladas: <b>${found}/4</b>` + (found >= 4 ? '<br><b>¡Listo! Toca la estación del SINAC al final.</b>' : ''));
  el.querySelectorAll('[data-i]').forEach(g => g.addEventListener('click', async () => {
    const it = items[+g.dataset.i];
    if (busy || it.done) return;
    busy = true; sfx.tap();
    mover(PANO_OBJ[it.i].x - 60); sfx.step();
    await wait(700);
    await ask({ id: 'w-' + it.name, skill: 'H10', type: 'choice', text: it.text, options: ['Sí', 'No'], answer: it.circle ? 'Sí' : 'No', sol: it.sol, tries: 1 });
    it.done = true; g.classList.add('hecho');
    if (it.circle) found++;
    upd(); busy = false;
  }));
  const fin = async () => {
    if (busy) return;
    if (found < 4) { busy = true; await say([['Sofía', `Me faltan circunferencias por revisar: llevo ${found} de 4. Voy a buscar los objetos con anillo amarillo.`]]); busy = false; return; }
    busy = true; mover(2190); $('act').classList.add('hide'); mission('');
    await wait(700);
    await say([['Sofía', '¡Encontré las cuatro circunferencias! Ya llegué al Refugio. Mi tía me está esperando.']]);
    await fadeTo('Estación del SINAC · Refugio de Golfito', () => stageSinac());
  };
  el.querySelector('g[transform="translate(2150 0)"]').addEventListener('click', fin);
  $('act').textContent = 'Entrar al SINAC'; $('act').onclick = fin;
  await fadeReady;
  await wait(600);
  await say([['Sofía', '¡Al fin salimos! La estación del SINAC queda al final de esta calle, frente a la bahía. En el camino voy a buscar circunferencias, como dijo el profe.']]);
  upd(); busy = false;
  // El botón para entrar aparece al llegar al final del panorama
  el.addEventListener('scroll', () => { $('act').classList.toggle('hide', el.scrollLeft + el.clientWidth < svgX(2100)); });
  void svgX;
}

function buildSinac2D() {
  const arbol = (x, y, k, c) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-10" y="-120" width="20" height="120" fill="#6e5236"/><circle cx="0" cy="-150" r="55" fill="${c}"/><circle cx="-38" cy="-120" r="38" fill="#3b8f4c"/><circle cx="40" cy="-122" r="40" fill="#266b36"/></g>`;
  const rosetas = Array.from({ length: 22 }, (_, i) => { const x = 690 + (i * 53) % 190, y = 418 + (i * 37) % 52; return `<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#2a1a0e" stroke-width="3" stroke-dasharray="6 3"/>`; }).join('');
  const el = vista2D(`
  <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet" style="overflow:hidden">
    <defs><linearGradient id="cielo2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7bbde6"/><stop offset="1" stop-color="#e2f3d8"/></linearGradient>
    <pattern id="malla" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 11 L11 0 L22 11 L11 22 Z" fill="none" stroke="#c5ccd3" stroke-width="2"/></pattern></defs>
    <rect width="1000" height="600" fill="url(#cielo2)"/>
    ${[[60, 360, 1.3, '#2e7d3f'], [180, 340, 1.1, '#3b8f4c'], [330, 350, 1.4, '#266b36'], [480, 330, 1.2, '#2e7d3f'], [620, 345, 1.5, '#3b8f4c'], [780, 330, 1.3, '#266b36'], [920, 350, 1.5, '#2e7d3f']].map(a => arbol(...a)).join('')}
    <rect y="360" width="1000" height="240" fill="#538f40"/>
    <path d="M120 600 L210 360 L270 360 L300 600 Z" fill="#9b7a52"/>
    <g><rect x="0" y="340" width="230" height="24" fill="#6b5a48"/><rect x="10" y="250" width="210" height="92" fill="#a0703f"/><path d="M-12 256 L115 200 L242 256 Z" fill="#2e6b3f"/>
      <rect x="150" y="285" width="34" height="56" fill="#5a3a20"/><rect x="24" y="268" width="110" height="38" fill="#2e6b3f"/>
      <text x="79" y="286" text-anchor="middle" font-family="Baloo 2" font-weight="800" font-size="18" fill="#fff6d6">SINAC</text><text x="79" y="302" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="11" fill="#fff6d6">Atención de fauna</text></g>
    <rect x="300" y="430" width="140" height="10" fill="#9a6a3e"/><rect x="306" y="440" width="7" height="60" fill="#6b4a2a"/><rect x="427" y="440" width="7" height="60" fill="#6b4a2a"/>
    <rect x="318" y="408" width="50" height="22" fill="#2b2f36"/><rect x="380" y="422" width="34" height="8" fill="#f7f2e4"/>
    <rect x="620" y="300" width="360" height="230" fill="url(#malla)"/>
    ${[620, 740, 860, 980].map(x => `<rect x="${x - 4}" y="292" width="8" height="240" fill="#7d858f"/>`).join('')}
    <rect x="880" y="490" width="80" height="30" rx="8" fill="#7a6a58"/><ellipse cx="680" cy="515" rx="34" ry="9" fill="#5aa0c8"/>
    <g id="jag2d">
      <g class="cola"><path d="M870 440 Q920 420 925 380 Q928 360 915 352" stroke="#d9a03f" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="915" cy="352" r="7" fill="#2a1a0e"/></g>
      <ellipse cx="780" cy="445" rx="100" ry="40" fill="#d9a03f"/>
      ${rosetas}
      ${[[705, 0], [735, 0], [830, 0], [858, 0]].map(([x]) => `<rect x="${x - 9}" y="465" width="18" height="48" fill="#d9a03f"/><rect x="${x - 11}" y="508" width="22" height="9" rx="3" fill="#e9cf98"/>`).join('')}
      <g class="cabezaJ"><circle cx="680" cy="415" r="36" fill="#d9a03f"/><path d="M652 388 l-6 -20 l18 12 Z M700 388 l6 -20 l-18 12 Z" fill="#3b2a1a"/>
        <ellipse cx="660" cy="428" rx="18" ry="13" fill="#e9cf98"/><rect x="648" y="420" width="10" height="8" rx="3" fill="#3b2318"/>
        <rect x="665" y="404" width="9" height="8" fill="#f2c52a"/><rect x="668" y="405" width="4" height="6" fill="#111"/>
        <circle cx="694" cy="396" r="4" fill="#2a1a0e"/><circle cx="700" cy="425" r="4" fill="#2a1a0e"/><circle cx="688" cy="438" r="3" fill="#2a1a0e"/></g>
    </g>
    ${personaSVG(UNIF, 470, 540, 0.95, 'p2dSofiaS')}
    ${personaSVG({ skin: '#e0b08a', hair: '#5b3a22', shirt: '#6aa36f', pants: '#2e5f4a', coat: true, fem: true, pony: true }, 560, 545, 1.0, 'p2dRose')}
  </svg>`, false, 'linear-gradient(#7bbde6 0 50%, #538f40 50%)');
  void el;
  return { rose: hablante('p2dRose'), sofia: hablante('p2dSofiaS') };
}
