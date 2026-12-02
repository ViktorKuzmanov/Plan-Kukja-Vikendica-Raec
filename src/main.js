// Scene, camera, controls and the user interface.
// What is ON the plot is described in site-config.js — start there.

import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { SITE } from './site-config.js';
import { BUILDERS, buildFruitTree, buildConifer } from './objects.js';
import { TREES } from './trees.js';
import { TEXT } from './i18n.js';

const STORE_LAYOUT = 'kukja-layout-v1';
const STORE_LANG = 'kukja-lang';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};
const $ = (s) => document.querySelector(s);
const rad = THREE.MathUtils.degToRad;

// ── renderer, scene, light ───────────────────────────────────────────────────
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const SKY = 0xbcd6ea;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 180, 520);

const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 1.5;
controls.maxDistance = 400;
controls.zoomToCursor = true;   // zoom toward what you point at, not toward the centre
controls.zoomSpeed = 1.2;
controls.rotateSpeed = 0.7;
controls.panSpeed = 1.2;
const COARSE = matchMedia('(pointer: coarse)').matches;

scene.add(new THREE.HemisphereLight(0xeaf3ff, 0xb5a585, 1.7));
const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
sun.position.set(55, 70, -35); // lights the sides you see from the entrance
sun.castShadow = true;
sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 250 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.05;
scene.add(sun);

// ── ground: surrounding land + the drone photo ───────────────────────────────
{
  const far = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshStandardMaterial({ color: 0x8f9466, roughness: 1 }));
  far.rotation.x = -Math.PI / 2;
  far.position.y = -0.08;
  far.receiveShadow = true;
  scene.add(far);

  const g = SITE.ground;
  const w = g.imageWidthPx * g.metresPerPixel;
  const h = g.imageHeightPx * g.metresPerPixel;
  const tex = new THREE.TextureLoader().load(g.image);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // soft edges so the photo blends into the surrounding land
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, 256, 256);
  c.filter = 'blur(10px)';
  c.fillStyle = '#fff';
  c.fillRect(18, 18, 220, 220);
  const alpha = new THREE.CanvasTexture(cv);

  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, alphaMap: alpha, transparent: true, roughness: 1 }),
  );
  photo.rotation.x = -Math.PI / 2;
  photo.receiveShadow = true;
  scene.add(photo);
}

// ── plot boundary ────────────────────────────────────────────────────────────
const boundary = new THREE.LineLoop(
  new THREE.BufferGeometry().setFromPoints(SITE.boundary.map(([x, z]) => new THREE.Vector3(x, 0.15, z))),
  new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 1.2, gapSize: 0.8 }),
);
boundary.computeLineDistances();
scene.add(boundary);

// Trees traced from the drone photo, as real 3D trees.
const trees = new THREE.Group();
for (const [x, z, kind, r] of TREES) {
  if (kind === 'conifer') continue; // replaced by the full evergreen ring below
  const t = kind === 'sapling' ? buildConifer(r) : buildFruitTree(r);
  t.position.set(x, 0, z);
  trees.add(t);
}

// Evergreen ring: conifers all the way round the fence, no gaps
// (only the entrance is left open). spacing in metres.
{
  const spacing = 1.4, inset = 0.9;
  const pts = SITE.boundary;
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const gate = SITE.objects.find((o) => o.id === 'gate');
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < len; d += spacing) {
      let x = ax + ((bx - ax) * d) / len, z = az + ((bz - az) * d) / len;
      const k = inset / Math.hypot(cx - x, cz - z);
      x += (cx - x) * k; z += (cz - z) * k;
      if (gate && Math.hypot(x - gate.position[0], z - gate.position[1]) < (gate.width || 6) / 2 + 1) continue;
      const t = buildConifer(0.55 + Math.random() * 0.15);
      t.position.set(x, 0, z);
      trees.add(t);
    }
  }
}
scene.add(trees);

// ── objects from the config ──────────────────────────────────────────────────
const saved = JSON.parse(store.get(STORE_LAYOUT) || '{}');
const entries = [];
const labelsEl = $('#labels');

for (const cfg of SITE.objects) {
  const build = BUILDERS[cfg.type];
  if (!build) { console.warn(`Unknown object type "${cfg.type}" for "${cfg.id}"`); continue; }
  const group = build(cfg);
  const entry = { cfg, group, x: cfg.position[0], z: cfg.position[1], rot: cfg.rotation || 0 };
  if (saved[cfg.id]) Object.assign(entry, saved[cfg.id]);
  group.traverse((o) => { o.userData.entry = entry; });
  const el = document.createElement('div');
  el.className = 'label' + (cfg.status === 'planned' ? ' planned' : '');
  labelsEl.appendChild(el);
  entry.label = el;
  entry.subs = (group.userData.anchors || []).map((a) => {
    const sub = document.createElement('div');
    sub.className = 'label sub';
    labelsEl.appendChild(sub);
    return { ...a, el: sub };
  });
  place(entry);
  scene.add(group);
  entries.push(entry);
}

function place(e) {
  e.group.position.set(e.x, 0, e.z);
  e.group.rotation.y = rad(e.rot);
}
const byId = (id) => entries.find((e) => e.cfg.id === id);

// ── language ─────────────────────────────────────────────────────────────────
let lang = store.get(STORE_LANG) || ('mk');
function setLang(l) {
  lang = l;
  store.set(STORE_LANG, l);
  document.documentElement.lang = l;
  document.title = SITE.title[l];
  $('#title').textContent = SITE.title[l];
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = TEXT[l][n.dataset.i18n]; });
  document.querySelectorAll('#lang button').forEach((b) => b.classList.toggle('on', b.dataset.lang === l));
  for (const e of entries) {
    e.label.textContent = e.cfg.name[l];
    for (const sub of e.subs) sub.el.textContent = sub.name[l];
    if (e.cfg.status === 'planned') {
      const s = document.createElement('small');
      s.textContent = TEXT[l].plannedTag.toLowerCase();
      e.label.appendChild(s);
    }
  }
  $('#help').textContent = TEXT[l][walk.on ? 'helpWalk' : 'helpOrbit'];
  refreshSelection();
}
document.querySelectorAll('#lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

// ── camera views ─────────────────────────────────────────────────────────────
let fly = null;
function goTo(pos, target, instant = false) {
  if (instant) {
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
    return;
  }
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...target), k: 0 };
}
function view(name, instant) {
  const house = byId('house') || entries[0];
  const hx = house ? house.x : 0, hz = house ? house.z : 0;
  // directions of the house's own "front" (terrace side) and "right" side
  const a = rad(house ? house.rot : 0);
  const south = [Math.sin(a), Math.cos(a)];
  const east = [Math.cos(a), -Math.sin(a)];
  const gate = byId('gate');
  const k = byId('kitchen');
  const flag = byId('flag');
  // stand in front of the kitchen (its front faces -x of its own frame), a little to one side
  const ka = rad(k ? k.rot : 0);
  const kFront = [-Math.cos(ka), Math.sin(ka)]; // direction the open front faces
  const kRight = [Math.sin(ka), Math.cos(ka)];  // left→right as seen from the front
  const views = {
    flag: flag ? [[flag.x + 15, 2, flag.z + 3], [flag.x, 7.5, flag.z - 3]] : [[0, 5, 0], [0, 0, 0]],
    kitchen: k ? [[k.x + kFront[0] * 6 - kRight[0] * 2.5, 2.4, k.z + kFront[1] * 6 - kRight[1] * 2.5], [k.x, 1.3, k.z]] : [[0, 5, 0], [0, 0, 0]],
    // close orbit view, in front of the house
    overview: [[hx + south[0] * 24 - east[0] * 10, 9, hz + south[1] * 24 - east[1] * 10], [hx, 1, hz]],
    far: [[hx + 55, 48, hz - 38], [hx - 8, 0, hz + 6]],
    top: [[0, 135, 0.01], [0, 0, 0]],
    entrance: gate ? [[gate.x + 2.5, 4.5, gate.z - 6], [hx, 1.5, hz]] : [[hx + 30, 4, hz - 30], [hx, 1.5, hz]],
    start: [[hx + south[0] * 15 - east[0] * 6, 2.5, hz + south[1] * 15 - east[1] * 6], [hx, 1.8, hz]],
    terrace: [[hx + south[0] * 20 - east[0] * 9, 5, hz + south[1] * 20 - east[1] * 9], [hx - east[0] * 2, 1.5, hz - east[1] * 2]],
  };
  if (name === 'top') { setMode('orbit'); goTo(...views[name], instant); return; }
  const [p, t] = views[name];
  if (walk.on) walkTo(p[0], p[2], t, instant);
  else goTo(p, t, instant);
}
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => view(b.dataset.view)));

// ── show / hide switches ─────────────────────────────────────────────────────
$('#t-roof').addEventListener('change', (ev) => {
  for (const e of entries) e.group.userData.setRoofVisible?.(ev.target.checked);
});
function applyVisibility() {
  const planned = $('#t-planned').checked;
  for (const e of entries) e.group.visible = planned || e.cfg.status !== 'planned';
  labelsEl.style.display = $('#t-labels').checked ? '' : 'none';
  boundary.visible = $('#t-boundary').checked;
}
for (const id of ['#t-planned', '#t-labels', '#t-boundary']) $(id).addEventListener('change', applyVisibility);
$('#collapse').addEventListener('click', () => $('#panel').classList.toggle('closed'));
if (innerWidth <= 640) $('#panel').classList.add('closed');
// on a phone: tapping the 3D scene closes the menu
canvas.addEventListener('pointerdown', () => { if (innerWidth <= 640) $('#panel').classList.add('closed'); });

// ── edit layout: drag objects on the ground ──────────────────────────────────
let editing = false;
let selected = null;
let drag = null;
const ray = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const selBox = new THREE.BoxHelper(new THREE.Object3D(), 0xffc400);
selBox.visible = false;
scene.add(selBox);

function pointerRay(ev) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
}
function groundPoint(ev) {
  pointerRay(ev);
  return ray.ray.intersectPlane(groundPlane, new THREE.Vector3());
}
function refreshSelection() {
  $('#sel').hidden = !selected;
  selBox.visible = !!selected && editing;
  if (!selected) return;
  selBox.setFromObject(selected.group);
  $('#sel-name').textContent = selected.cfg.name[lang];
  $('#sel-pos').textContent = `x ${selected.x.toFixed(1)} m · z ${selected.z.toFixed(1)} m · ${Math.round(selected.rot)}°`;
}
function saveLayout() {
  const out = {};
  for (const e of entries) {
    const moved = e.x !== e.cfg.position[0] || e.z !== e.cfg.position[1] || e.rot !== (e.cfg.rotation || 0);
    if (moved) out[e.cfg.id] = { x: e.x, z: e.z, rot: e.rot };
  }
  store.set(STORE_LAYOUT, JSON.stringify(out));
}

$('#t-edit').addEventListener('change', (ev) => {
  editing = ev.target.checked;
  $('#edit-box').hidden = !editing;
  if (!editing) selected = null;
  refreshSelection();
});
canvas.addEventListener('pointerdown', (ev) => {
  if (!editing || walk.on || ev.button !== 0) return;
  pointerRay(ev);
  const hit = ray.intersectObjects(entries.filter((e) => e.group.visible).map((e) => e.group), true)[0];
  selected = hit ? hit.object.userData.entry : null;
  if (selected) {
    const p = groundPoint(ev);
    if (p) {
      drag = { dx: selected.x - p.x, dz: selected.z - p.z };
      controls.enabled = false;
      canvas.setPointerCapture(ev.pointerId);
    }
  }
  refreshSelection();
});
canvas.addEventListener('pointermove', (ev) => {
  if (!drag || !selected) return;
  const p = groundPoint(ev);
  if (!p) return;
  selected.x = Math.round((p.x + drag.dx) * 10) / 10;
  selected.z = Math.round((p.z + drag.dz) * 10) / 10;
  place(selected);
  refreshSelection();
});
function endDrag() {
  if (!drag) return;
  drag = null;
  controls.enabled = true;
  saveLayout();
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

function rotateSelected(deg) {
  if (!selected) return;
  selected.rot = (((selected.rot + deg) % 360) + 360) % 360;
  place(selected);
  refreshSelection();
  saveLayout();
}
$('#rot-l').addEventListener('click', () => rotateSelected(5));
$('#rot-r').addEventListener('click', () => rotateSelected(-5));

$('#copy').addEventListener('click', async () => {
  const text = entries.map((e) => `${e.cfg.id}: position: [${e.x.toFixed(1)}, ${e.z.toFixed(1)}], rotation: ${Math.round(e.rot * 10) / 10},`).join('\n');
  const ta = $('#export');
  ta.hidden = false;
  ta.value = text;
  try {
    await navigator.clipboard.writeText(text);
    $('#copy').textContent = TEXT[lang].copied;
    setTimeout(() => { $('#copy').textContent = TEXT[lang].copy; }, 1500);
  } catch {
    ta.select();
  }
});
$('#reset').addEventListener('click', () => {
  store.del(STORE_LAYOUT);
  for (const e of entries) {
    e.x = e.cfg.position[0];
    e.z = e.cfg.position[1];
    e.rot = e.cfg.rotation || 0;
    place(e);
  }
  refreshSelection();
});


// ── walk mode (like Street View): stand on the ground and look around ────────
const EYE = 1.7;
const walk = {
  on: false, yaw: 0, pitch: 0, pos: new THREE.Vector3(),
  keys: new Set(), joy: { x: 0, y: 0 }, glide: null, turn: null,
  pointers: new Map(), pinch: 0, down: null,
};
camera.rotation.order = 'YXZ';
const forwardDir = () => new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw));
const clampPos = (p) => {
  const r = Math.hypot(p.x, p.z), max = 280;
  if (r > max) { p.x *= max / r; p.z *= max / r; }
  p.y = EYE;
};
function applyWalkCamera() {
  camera.position.copy(walk.pos);
  camera.rotation.set(walk.pitch, walk.yaw, 0);
}
function lookAtAngles(from, to) {
  const d = new THREE.Vector3().subVectors(to, from);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}
function walkTo(x, z, target, instant) {
  const p = new THREE.Vector3(x, EYE, z);
  clampPos(p);
  const a = lookAtAngles(p, new THREE.Vector3(...target));
  const pitch = THREE.MathUtils.clamp(a.pitch, -0.35, 0.35);
  if (instant) { walk.pos.copy(p); walk.yaw = a.yaw; walk.pitch = pitch; applyWalkCamera(); return; }
  let dy = a.yaw - walk.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); // shortest turn
  walk.glide = { p0: walk.pos.clone(), p1: p, k: 0, y0: walk.yaw, dy, pi0: walk.pitch, pi1: pitch };
}
function setMode(mode) {
  const on = mode === 'walk';
  if (on === walk.on) return;
  fly = null;
  if (on) {
    // stand where the camera is (ground level), looking where it was looking
    walk.pos.copy(camera.position);
    clampPos(walk.pos);
    const a = lookAtAngles(camera.position, controls.target);
    walk.yaw = a.yaw;
    walk.pitch = THREE.MathUtils.clamp(a.pitch, -0.35, 0.35);
    camera.fov = 65;
    controls.enabled = false;
    walk.on = true;
    applyWalkCamera();
  } else {
    walk.on = false;
    walk.glide = null;
    const f = forwardDir();
    // step back and up a little so you see yourself in the scene again
    camera.position.copy(walk.pos).addScaledVector(f, -6).setY(5);
    controls.target.copy(walk.pos).addScaledVector(f, 14).setY(0.5);
    camera.fov = 50;
    controls.enabled = true;
    controls.update();
  }
  camera.updateProjectionMatrix();
  document.body.classList.toggle('walking', on);
  document.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  $('#help').textContent = TEXT[lang][on ? 'helpWalk' : 'helpOrbit'];
}
document.querySelectorAll('#mode button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

// look around (drag), pinch = move, tap the ground = walk there
canvas.addEventListener('pointerdown', (ev) => {
  if (!walk.on) return;
  canvas.setPointerCapture(ev.pointerId);
  walk.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  walk.down = walk.pointers.size === 1 ? { x: ev.clientX, y: ev.clientY, t: performance.now(), moved: 0 } : null;
  if (walk.pointers.size === 2) walk.pinch = pinchDist();
});
const pinchDist = () => { const [a, b] = [...walk.pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
canvas.addEventListener('pointermove', (ev) => {
  if (!walk.on || !walk.pointers.has(ev.pointerId)) return;
  const p = walk.pointers.get(ev.pointerId);
  const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
  p.x = ev.clientX; p.y = ev.clientY;
  if (walk.pointers.size === 1) {
    if (walk.down) walk.down.moved += Math.abs(dx) + Math.abs(dy);
    const k = (camera.fov * Math.PI / 180) / innerHeight; // a drag moves the scene with your finger
    walk.yaw += dx * k;
    walk.pitch = THREE.MathUtils.clamp(walk.pitch + dy * k, -1.4, 1.4);
    walk.glide = null;
  } else if (walk.pointers.size === 2) {
    const d = pinchDist();
    walk.pos.addScaledVector(forwardDir(), (d - walk.pinch) * 0.06);
    clampPos(walk.pos);
    walk.pinch = d;
    walk.glide = null;
  }
});
function walkPointerEnd(ev) {
  if (!walk.on || !walk.pointers.has(ev.pointerId)) return;
  walk.pointers.delete(ev.pointerId);
  const d = walk.down;
  walk.down = null;
  if (ev.type === 'pointerup' && d && d.moved < 8 && performance.now() - d.t < 350 && !editing) {
    const g = groundPoint(ev); // tap the ground = glide there (like clicking in Street View)
    if (g && g.distanceTo(walk.pos) < 80) {
      const dir = new THREE.Vector3().subVectors(g, walk.pos).setY(0);
      const stop = g.clone().addScaledVector(dir.normalize(), -0.5); // stop just short of the spot
      walk.glide = { p0: walk.pos.clone(), p1: new THREE.Vector3(stop.x, EYE, stop.z), k: 0, y0: walk.yaw, dy: 0, pi0: walk.pitch, pi1: walk.pitch };
      clampPos(walk.glide.p1);
    }
  }
}
canvas.addEventListener('pointerup', walkPointerEnd);
canvas.addEventListener('pointercancel', walkPointerEnd);
canvas.addEventListener('wheel', (ev) => {
  if (!walk.on) return;
  ev.preventDefault();
  walk.pos.addScaledVector(forwardDir(), -ev.deltaY * 0.02);
  clampPos(walk.pos);
  walk.glide = null;
}, { passive: false });

// keyboard: WASD / arrows, Shift = run
addEventListener('keydown', (ev) => { if (!ev.target.matches?.('input, textarea')) walk.keys.add(ev.code); });
addEventListener('keyup', (ev) => walk.keys.delete(ev.code));
addEventListener('blur', () => walk.keys.clear());

// on-screen joystick (phones)
{
  const joy = $('#joy'), knob = $('#joy i');
  let id = null;
  const set = (ev) => {
    const r = joy.getBoundingClientRect(), R = r.width / 2;
    let x = (ev.clientX - r.left - R) / R, y = (ev.clientY - r.top - R) / R;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    walk.joy.x = x; walk.joy.y = y;
    knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
  };
  joy.addEventListener('pointerdown', (ev) => { id = ev.pointerId; joy.setPointerCapture(id); set(ev); walk.glide = null; });
  joy.addEventListener('pointermove', (ev) => { if (ev.pointerId === id) set(ev); });
  const end = (ev) => { if (ev.pointerId !== id) return; id = null; walk.joy.x = walk.joy.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', end);
  joy.addEventListener('pointercancel', end);
}

let lastT = performance.now();
function updateWalk(dt) {
  if (!walk.on) return;
  const k = walk.keys;
  let fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - walk.joy.y;
  let side = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + walk.joy.x;
  const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
  walk.yaw += turn * 1.6 * dt;
  if (fwd || side) {
    walk.glide = null;
    const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 9 : 4) * dt;
    const f = forwardDir();
    const right = new THREE.Vector3(-f.z, 0, f.x); // 90° clockwise of forward
    walk.pos.addScaledVector(f, THREE.MathUtils.clamp(fwd, -1, 1) * speed);
    walk.pos.addScaledVector(right, THREE.MathUtils.clamp(side, -1, 1) * speed);
    clampPos(walk.pos);
  }
  if (walk.glide) {
    const g = walk.glide;
    g.k = Math.min(1, g.k + dt / 0.7);
    const t = g.k * g.k * (3 - 2 * g.k);
    walk.pos.lerpVectors(g.p0, g.p1, t);
    walk.yaw = g.y0 + g.dy * t;
    walk.pitch = g.pi0 + (g.pi1 - g.pi0) * t;
    if (g.k === 1) walk.glide = null;
  }
  applyWalkCamera();
}

// ── render loop ──────────────────────────────────────────────────────────────
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

const v = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
function updateLabels() {
  const w = innerWidth, h = innerHeight;
  for (const e of entries) {
    v.set(e.x, e.group.userData.labelHeight || 2, e.z).project(camera);
    const show = e.group.visible && v.z < 1 && v.z > -1;
    e.label.style.display = show ? '' : 'none';
    if (show) {
      e.label.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
      e.label.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
    }
    // item labels (sink, oven, ...) appear only when you are close
    for (const sub of e.subs) {
      const wp = sub.local.clone().applyAxisAngle(up, rad(e.rot)).add(new THREE.Vector3(e.x, 0, e.z));
      const near = camera.position.distanceTo(wp) < 16;
      wp.project(camera);
      const vis = near && e.group.visible && wp.z < 1 && wp.z > -1 && $('#t-labels').checked;
      sub.el.style.display = vis ? '' : 'none';
      if (vis) {
        sub.el.style.left = `${(wp.x * 0.5 + 0.5) * w}px`;
        sub.el.style.top = `${(-wp.y * 0.5 + 0.5) * h}px`;
      }
    }
  }
}

function frame() {
  const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  updateWalk(dt);
  for (const e of entries) if (e.group.visible) e.group.userData.animate?.(now / 1000);
  if (fly && !walk.on) {
    fly.k = Math.min(1, fly.k + 0.03);
    const t = fly.k * fly.k * (3 - 2 * fly.k);
    camera.position.lerpVectors(fly.p0, fly.p1, t);
    controls.target.lerpVectors(fly.t0, fly.t1, t);
    if (fly.k === 1) fly = null;
  }
  if (!walk.on) controls.update();
  renderer.render(scene, camera);
  updateLabels();
  requestAnimationFrame(frame);
}

resize();
setLang(lang);
applyVisibility();
view('start', true);
setMode('walk');
view('start', true);
frame();
window.__site = { scene, camera, controls, entries, view, walk, setMode }; // handy in the browser console
