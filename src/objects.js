// Builders for every object "type" used in site-config.js.
// To invent a new type: write a function that returns a THREE.Group centred on
// its own origin, and add it to BUILDERS at the bottom.

import * as THREE from 'three';
import { buildHouse, buildShed } from './house.js';
import { buildSummerKitchen } from './kitchen.js';
import { buildFlag } from './flag.js';

const mat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildPool({ length = 8, width = 4, deck = 1.5 }) {
  const g = new THREE.Group();
  g.add(box(length + 2 * deck, 0.12, width + 2 * deck, mat(0xd8d2c4), 0, 0.06, 0));
  g.add(box(length + 0.3, 0.14, width + 0.3, mat(0xf4f4f0), 0, 0.07, 0)); // coping
  const water = box(length, 0.15, width, mat(0x2fa8d8, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.9 }), 0, 0.075, 0);
  water.castShadow = false;
  g.add(water);
  g.userData.labelHeight = 1.5;
  return g;
}

function buildParking({ spots = 3 }) {
  const g = new THREE.Group();
  const w = spots * 2.5, d = 5;
  g.add(box(w, 0.06, d, mat(0x77797c), 0, 0.03, 0));
  for (let i = 0; i <= spots; i++) {
    g.add(box(0.1, 0.07, d - 0.4, mat(0xffffff), -w / 2 + i * 2.5 + (i === 0 ? 0.05 : i === spots ? -0.05 : 0), 0.035, 0));
  }
  g.userData.labelHeight = 1.5;
  return g;
}

function buildGate({ width = 6, height = 1.8 }) {
  const g = new THREE.Group();
  const green = mat(0x1f5a3a, { roughness: 0.6 });
  for (const x of [-width / 2, width / 2]) g.add(box(0.14, height + 0.2, 0.14, green, x, (height + 0.2) / 2, 0));
  for (const y of [0.15, height / 2, height]) g.add(box(width, 0.08, 0.06, green, 0, y, 0));
  for (let i = 1; i < 4; i++) g.add(box(0.08, height, 0.06, green, -width / 2 + (i * width) / 4, height / 2 + 0.05, 0));
  const meshPanel = box(width, height - 0.15, 0.02, mat(0x1f5a3a, { transparent: true, opacity: 0.35 }), 0, height / 2 + 0.08, 0);
  meshPanel.castShadow = false;
  g.add(meshPanel);
  g.userData.labelHeight = height + 1;
  return g;
}

// Flat paved/gravel/grass rectangle: { length, width, color }
function buildArea({ length = 10, width = 3, color = '#8d8d8d' }) {
  const g = new THREE.Group();
  g.add(box(length, 0.05, width, mat(color), 0, 0.025, 0));
  g.userData.labelHeight = 1.5;
  return g;
}

// Simple block for anything not modelled yet: { size: [w, h, d], color }
function buildBox({ size = [3, 2.5, 3], color = '#b08a5a' }) {
  const g = new THREE.Group();
  g.add(box(size[0], size[1], size[2], mat(color), 0, size[1] / 2, 0));
  g.userData.labelHeight = size[1] + 1;
  return g;
}

function buildTree({ height = 5 }) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, height * 0.35, 8), mat(0x6b4a2e));
  trunk.position.y = height * 0.175;
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(height * 0.35, 1), mat(0x4f7a3a));
  crown.position.y = height * 0.65;
  crown.scale.y = 1.15;
  trunk.castShadow = crown.castShadow = true;
  g.add(trunk, crown);
  g.userData.labelHeight = height + 0.8;
  return g;
}


// Vegetable garden: { length, width, rows, crops: ['tomato','cucumber','bean',...] }
// Rows run along the length. A flower border runs along the front (+z) edge.
function buildGarden({ length = 12, width = 7, rows = 5, crops = ['tomato', 'cucumber', 'bean', 'pepper', 'cabbage'] }) {
  const g = new THREE.Group();
  const soil = box(length, 0.06, width, mat(0x7a5236), 0, 0.03, 0);
  soil.castShadow = false;
  g.add(soil);
  const leaf = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true });
  const stakeMat = mat(0xb08a5a);
  const pipe = mat(0x111111, { roughness: 0.5 });
  const sphere = (r, m, x, y, z, sy = 1) => {
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m);
    o.position.set(x, y, z); o.scale.y = sy; o.castShadow = true; return o;
  };
  const usable = width - 1.6; // leave room for the flower border
  for (let i = 0; i < rows; i++) {
    const z = -width / 2 + 0.6 + (usable * (i + 0.5)) / rows;
    const crop = crops[i % crops.length];
    // raised bed + drip pipe
    g.add(box(length - 0.8, 0.12, 0.6, mat(0x6a4630), 0, 0.09, z));
    g.add(box(length - 0.8, 0.03, 0.03, pipe, 0, 0.17, z + 0.2));
    const step = crop === 'cabbage' ? 0.6 : crop === 'cucumber' ? 0.7 : 0.5;
    for (let x = -length / 2 + 0.7; x <= length / 2 - 0.7; x += step) {
      if (crop === 'tomato' || crop === 'bean') {
        const h = crop === 'bean' ? 1.9 : 1.4;
        g.add(box(0.03, h, 0.03, stakeMat, x, h / 2, z));
        const c = leaf(crop === 'bean' ? 0x5f8a3a : 0x4c7a34);
        for (let k = 0; k < 3; k++) g.add(sphere(0.18, c, x + (rnd() - 0.5) * 0.15, 0.35 + k * h * 0.28, z + (rnd() - 0.5) * 0.15, 1.3));
        if (crop === 'tomato' && rnd() > 0.4) g.add(sphere(0.05, mat(0xd8322a, { roughness: 0.4 }), x + 0.12, 0.5 + rnd() * 0.4, z + 0.1));
      } else if (crop === 'cabbage') {
        g.add(sphere(0.28, leaf(0x6f9a7a), x, 0.32, z, 0.7));
      } else if (crop === 'pepper') {
        g.add(sphere(0.2, leaf(0x3f7030), x, 0.4, z, 1.1));
      } else { // cucumber: low spreading leaves
        g.add(sphere(0.3, leaf(0x55883a), x, 0.22, z, 0.45));
        if (rnd() > 0.5) g.add(sphere(0.1, leaf(0xc9b04a), x + 0.2, 0.18, z + 0.15));
      }
    }
  }
  // flower border (chrysanthemums) on the path side
  const fl = [0xe0602a, 0xf2c230, 0xc0305a, 0xe8902a];
  const fz = width / 2 - 0.5;
  for (let x = -length / 2 + 0.6; x <= length / 2 - 0.6; x += 1.1) {
    g.add(sphere(0.3, leaf(0x3d6a2c), x, 0.25, fz, 0.8));
    g.add(sphere(0.24, leaf(fl[Math.floor(rnd() * fl.length)]), x, 0.42, fz, 0.6));
    if (rnd() > 0.5) g.add(box(0.03, 1.2, 0.03, stakeMat, x + 0.5, 0.6, fz - 0.3));
  }
  g.add(box(length - 0.6, 0.03, 0.03, pipe, 0, 0.1, fz + 0.4));
  g.userData.labelHeight = 2.5;
  return g;
}

// Vineyard of young vines: { length, width, rows, spacing }
// Rows run along the length; each vine has a stake, and each row a drip pipe.
function buildVineyard({ length = 36, width = 18, rows = 7, spacing = 1.2 }) {
  const g = new THREE.Group();
  const stakeMat = mat(0xb08a5a);
  const pipe = mat(0x111111, { roughness: 0.5 });
  const leafCols = [0x6f8f3a, 0x8a9a3c, 0x9c8a3a, 0x5f7f34];
  const gap = width / rows;
  for (let i = 0; i < rows; i++) {
    const z = -width / 2 + gap * (i + 0.5);
    const ridge = box(length, 0.1, 0.7, mat(0x8a6a48), 0, 0.05, z);
    ridge.castShadow = false;
    g.add(ridge);
    g.add(box(length, 0.03, 0.03, pipe, 0, 0.12, z + 0.15));
    for (let x = -length / 2 + 0.6; x <= length / 2 - 0.6; x += spacing) {
      g.add(box(0.025, 0.9, 0.025, stakeMat, x, 0.45, z));
      const v = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 + rnd() * 0.08, 0),
        new THREE.MeshStandardMaterial({ color: leafCols[Math.floor(rnd() * leafCols.length)], roughness: 1, flatShading: true }));
      v.position.set(x + 0.05, 0.35 + rnd() * 0.15, z);
      v.scale.y = 1.3;
      v.castShadow = true;
      g.add(v);
    }
  }
  g.userData.labelHeight = 2;
  return g;
}

export const BUILDERS = {
  vineyard: buildVineyard,
  garden: buildGarden,
  house: buildHouse,
  shed: buildShed,
  summerKitchen: buildSummerKitchen,
  pool: buildPool,
  parking: buildParking,
  gate: buildGate,
  area: buildArea,
  box: buildBox,
  tree: buildTree,
  flag: buildFlag,
};

// ── Detailed trees (used for the trees traced from the drone photo) ──────────
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Bumpy blob of leaves: an icosahedron with its corners pushed in/out a bit.
function leafBlob(radius, color) {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.18 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7) + 0.08 * Math.sin(v.y * 5.3);
    p.setXYZ(i, v.x * k, v.y * k * 0.85, v.z * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

const bark = new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 1 });

// Round fruit tree. r = crown radius in metres as seen from above.
export function buildFruitTree(r = 1) {
  const g = new THREE.Group();
  const h = 1.2 + r * 1.6;           // total height
  const trunkH = h * 0.38;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06 + r * 0.04, 0.1 + r * 0.06, trunkH, 7), bark);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  g.add(trunk);
  const base = new THREE.Color().setHSL(0.24 + rnd() * 0.06, 0.45 + rnd() * 0.15, 0.27 + rnd() * 0.08);
  const blobs = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + rnd();
    const d = i === 0 ? 0 : r * (0.35 + rnd() * 0.25);
    const c = base.clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.08);
    const b = leafBlob(r * (i === 0 ? 0.75 : 0.5 + rnd() * 0.15), c);
    b.position.set(Math.cos(a) * d, trunkH + r * 0.55 + (i === 0 ? r * 0.2 : rnd() * r * 0.4), Math.sin(a) * d);
    b.rotation.y = rnd() * 6;
    g.add(b);
  }
  g.rotation.y = rnd() * Math.PI * 2;
  return g;
}

// Narrow conifer (cypress / thuja) like the ones planted along the fence.
export function buildConifer(r = 0.6) {
  const g = new THREE.Group();
  const h = 1.4 + r * 0.8 + rnd() * 0.4; // about 2 m tall
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.4, 6), bark);
  trunk.position.y = 0.2;
  g.add(trunk);
  const col = new THREE.Color().setHSL(0.36 + rnd() * 0.08, 0.3 + rnd() * 0.15, 0.24 + rnd() * 0.06);
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const rad = r * (1 - t * 0.7) * (0.95 + rnd() * 0.1);
    const lh = (h / layers) * 1.6;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(rad, lh, 9),
      new THREE.MeshStandardMaterial({ color: col.clone().offsetHSL(0, 0, t * 0.05), roughness: 1, flatShading: true }));
    cone.position.y = 0.3 + t * h * 0.78 + lh / 2;
    cone.rotation.y = rnd() * 6;
    cone.castShadow = cone.receiveShadow = true;
    g.add(cone);
  }
  return g;
}
