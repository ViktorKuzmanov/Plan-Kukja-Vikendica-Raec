// Summer kitchen (летна кујна): an open, roofed outdoor kitchen.
//
// Built in its own frame: x runs LEFT → RIGHT as you stand in front of it,
// -z is the back wall, +z is the open front. The modules stand against the
// back wall in the order given by `modules` in site-config.js — reorder that
// list to reorganise the kitchen.

import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const M = {
  slab: mat(0xb9b3a8),
  stone: mat(0x9a948a, { flatShading: true }),
  brick: mat(0xa4533a),
  brickDark: mat(0x7d3f2c),
  plaster: mat(0xe6dfd0),
  wood: mat(0x9b7040),
  woodDark: mat(0x6b4a2e),
  steel: mat(0xb5b9bd, { roughness: 0.35, metalness: 0.8 }),
  iron: mat(0x1e1e20, { roughness: 0.6, metalness: 0.5 }),
  soot: mat(0x151412, { roughness: 1 }),
  cabinet: mat(0x5d7a68),
  roof: mat(0x3a3d42, { roughness: 0.55, metalness: 0.35 }),
  coal: mat(0x2a2220, { roughness: 1 }),
  ember: mat(0xff5a1c, { emissive: 0xff3c00, emissiveIntensity: 1.2, roughness: 0.6 }),
  water: mat(0x6fb6d8, { roughness: 0.1, metalness: 0.2 }),
};

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

const rot = (m, axis, a) => { m.rotation[axis] = a; return m; };

const BH = 0.9;   // counter / base height
const DEPTH = 0.7; // module depth

// Each module is built with its centre at x=0, back at z=0, floor at y=0.
// It returns { group, anchors: [{ at: [x,y,z], name: {mk,en} }] } for the labels.

function sink(w) {
  const g = new THREE.Group();
  // cabinet with two doors
  g.add(box(w, BH - 0.04, DEPTH, M.cabinet, 0, (BH - 0.04) / 2, DEPTH / 2));
  for (const s of [-1, 1]) {
    g.add(box(w / 2 - 0.08, BH - 0.2, 0.02, mat(0x6f8d7a), s * (w / 4), BH / 2 - 0.02, DEPTH + 0.01));
    g.add(box(0.02, 0.18, 0.03, M.steel, s * 0.06, BH / 2 + 0.1, DEPTH + 0.03));
  }
  // worktop with stainless basin on the left, drainer on the right
  g.add(box(w + 0.04, 0.05, DEPTH + 0.05, M.wood, 0, BH, DEPTH / 2 + 0.01));
  g.add(box(0.55, 0.06, 0.42, M.steel, -w * 0.22, BH + 0.03, DEPTH * 0.5));
  g.add(box(0.47, 0.065, 0.34, M.water, -w * 0.22, BH + 0.032, DEPTH * 0.5));
  for (let i = 0; i < 5; i++) g.add(box(0.28, 0.012, 0.012, M.steel, w * 0.27, BH + 0.056, DEPTH * 0.3 + i * 0.07));
  // tap
  g.add(cyl(0.02, 0.025, 0.32, M.steel, -w * 0.22, BH + 0.2, 0.12));
  const spout = box(0.03, 0.03, 0.2, M.steel, -w * 0.22, BH + 0.36, 0.22);
  g.add(spout);
  // shelf with dishes above
  g.add(box(w - 0.1, 0.04, 0.26, M.wood, 0, 1.55, 0.13));
  for (let i = 0; i < 4; i++) g.add(cyl(0.09, 0.07, 0.04, mat(0xf2efe6), -0.45 + i * 0.3, 1.59, 0.13, 14));
  g.add(cyl(0.07, 0.06, 0.12, mat(0xc0553a), w / 2 - 0.2, 1.64, 0.13, 12));
  // water barrel / bucket
  g.add(cyl(0.12, 0.1, 0.22, mat(0x3a6ea5), w / 2 - 0.25, 0.11, DEPTH + 0.25));
  return { group: g, anchors: [{ at: [0, 1.2, 0.3], name: { mk: 'Садопер', en: 'Sink' } }] };
}

function table(w) {
  const g = new THREE.Group();
  const d = DEPTH;
  g.add(box(w, 0.06, d, M.wood, 0, BH, d / 2));
  for (const sx of [-1, 1]) for (const sz of [0.06, d - 0.06]) g.add(box(0.07, BH, 0.07, M.woodDark, sx * (w / 2 - 0.06), BH / 2, sz));
  g.add(box(w - 0.1, 0.03, d - 0.1, M.wood, 0, 0.3, d / 2)); // lower shelf
  // on the table: cutting board, knife, bowl
  g.add(box(0.4, 0.03, 0.28, mat(0xc79a62), -0.12, BH + 0.045, d / 2));
  g.add(box(0.2, 0.012, 0.03, M.steel, -0.12, BH + 0.07, d / 2 + 0.05));
  g.add(cyl(0.12, 0.08, 0.1, mat(0xf2efe6), 0.27, BH + 0.08, d / 2 - 0.05, 14));
  // rail with hanging utensils
  g.add(box(w - 0.1, 0.025, 0.025, M.iron, 0, 1.45, 0.06));
  for (let i = 0; i < 5; i++) g.add(box(0.025, 0.28 + (i % 2) * 0.06, 0.02, M.steel, -0.36 + i * 0.18, 1.3, 0.07));
  // shelf with jars
  g.add(box(w - 0.1, 0.04, 0.22, M.wood, 0, 1.8, 0.11));
  for (let i = 0; i < 4; i++) g.add(cyl(0.05, 0.05, 0.14, mat([0xd9b13b, 0x9a3b2a, 0x6f8d3a, 0xe8dcc0][i], { transparent: true, opacity: 0.85 }), -0.34 + i * 0.22, 1.89, 0.11, 10));
  return { group: g, anchors: [{ at: [0, 1.1, 0.35], name: { mk: 'Мала работна маса', en: 'Small work table' } }] };
}

// stone/brick firebox with a grate, wood store and ash pit below, hood + flue above
function fireplace(w) {
  const g = new THREE.Group();
  const d = DEPTH + 0.1;
  // stone base split in two: wood store (left) and ash pit (right)... one arch in front
  g.add(box(w, 0.1, d, M.stone, 0, 0.05, d / 2));
  g.add(box(0.12, 0.8, d, M.stone, -w / 2 + 0.06, 0.5, d / 2));
  g.add(box(0.12, 0.8, d, M.stone, w / 2 - 0.06, 0.5, d / 2));
  g.add(box(w, 0.1, d, M.stone, 0, 0.85, d / 2));
  g.add(box(w - 0.24, 0.7, 0.05, M.soot, 0, 0.5, 0.03)); // dark inside
  // ash pit: drawer with handle just under the grate
  g.add(box(w - 0.4, 0.2, 0.05, M.iron, 0, 0.72, d - 0.05));
  g.add(box(0.22, 0.03, 0.04, M.steel, 0, 0.72, d - 0.01));
  // firewood stack in the lower store
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
    g.add(rot(cyl(0.05, 0.05, 0.42, M.woodDark, -w / 2 + 0.2 + i * 0.1 + (r % 2) * 0.05, 0.16 + r * 0.1, d - 0.28, 8), 'x', Math.PI / 2));
  }
  // hearth floor + firebox
  g.add(box(w, 0.1, d, M.brickDark, 0, 0.95, d / 2));
  g.add(box(0.14, 0.95, d - 0.1, M.brick, -w / 2 + 0.07, 1.47, d / 2 - 0.05));
  g.add(box(0.14, 0.95, d - 0.1, M.brick, w / 2 - 0.07, 1.47, d / 2 - 0.05));
  g.add(box(w - 0.28, 0.95, 0.1, M.soot, 0, 1.47, 0.07));
  // grate with logs
  g.add(box(w - 0.4, 0.03, d - 0.3, M.iron, 0, 1.02, d / 2));
  for (let i = 0; i < 3; i++) {
    const log = cyl(0.045, 0.045, w - 0.5, M.woodDark, 0, 1.08 + (i === 2 ? 0.08 : 0), 0.22 + i * 0.14, 8);
    log.rotation.z = Math.PI / 2;
    g.add(log);
  }
  g.add(box(0.2, 0.1, 0.1, M.ember, 0, 1.06, 0.3));
  // hood and flue
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.35, w * 0.75, 0.55, 4, 1, false, Math.PI / 4), M.brick);
  hood.position.set(0, 2.2, d * 0.25);
  hood.scale.z = 0.8;
  hood.castShadow = true;
  g.add(hood);
  g.add(box(0.5, 1.0, 0.5, M.brick, 0, 3.0, 0.3));
  g.add(box(0.62, 0.08, 0.62, M.stone, 0, 3.52, 0.3));
  return { group: g, anchors: [{ at: [0, 2.35, 0.5], name: { mk: 'Огниште со пепелјара и дрва', en: 'Fireplace with ash pit & wood' } }] };
}

// charcoal grill: brick base, coal tray, grate on top, small hood
function grill(w) {
  const g = new THREE.Group();
  const d = DEPTH;
  g.add(box(w, BH - 0.2, d, M.brick, 0, (BH - 0.2) / 2, d / 2));
  // wood/charcoal niche
  g.add(box(w * 0.55, 0.45, 0.04, M.soot, 0, 0.35, d + 0.005));
  g.add(box(0.2, 0.18, 0.18, mat(0x1f1a18), -w * 0.12, 0.2, d - 0.1)); // charcoal bag
  // firebox ring
  g.add(box(w, 0.2, 0.08, M.brickDark, 0, BH - 0.1, 0.04));
  g.add(box(w, 0.2, 0.08, M.brickDark, 0, BH - 0.1, d - 0.04));
  g.add(box(0.08, 0.2, d, M.brickDark, -w / 2 + 0.04, BH - 0.1, d / 2));
  g.add(box(0.08, 0.2, d, M.brickDark, w / 2 - 0.04, BH - 0.1, d / 2));
  // coal bed (embers)
  g.add(box(w - 0.16, 0.06, d - 0.16, M.coal, 0, BH - 0.14, d / 2));
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04 + (i % 3) * 0.008, 0), i % 3 === 0 ? M.ember : M.coal);
    c.position.set(-w / 2 + 0.18 + (i % 7) * ((w - 0.36) / 6), BH - 0.07, 0.2 + Math.floor(i / 7) * 0.28);
    g.add(c);
  }
  // grill grate
  g.add(box(w - 0.1, 0.02, d - 0.1, M.iron, 0, BH + 0.16, d / 2));
  for (let i = 0; i < 11; i++) g.add(box(0.012, 0.02, d - 0.1, M.steel, -w / 2 + 0.1 + i * ((w - 0.2) / 10), BH + 0.175, d / 2));
  // skewers and a sausage
  g.add(rot(cyl(0.025, 0.025, 0.28, mat(0x9b3a2a), 0.05, BH + 0.2, d / 2 - 0.1, 8), 'z', Math.PI / 2));
  // hood
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.22, w * 0.62, 0.5, 4, 1, false, Math.PI / 4), M.iron);
  hood.position.set(0, 1.85, d * 0.3);
  hood.scale.z = 0.8;
  hood.castShadow = true;
  g.add(hood);
  g.add(box(0.3, 0.9, 0.3, M.iron, 0, 2.55, 0.2));
  // tool hooks
  g.add(box(w - 0.2, 0.03, 0.03, M.iron, 0, 1.4, 0.05));
  for (let i = 0; i < 3; i++) g.add(box(0.02, 0.3, 0.02, M.steel, -0.25 + i * 0.25, 1.22, 0.07));
  return { group: g, anchors: [{ at: [0, 1.55, 0.5], name: { mk: 'Скара на жар', en: 'Charcoal grill' } }] };
}

// wood-fired oven: brick base with wood store, dome, arched mouth, flue
function oven(w) {
  const g = new THREE.Group();
  const d = DEPTH + 0.3;
  // base with arched wood store
  g.add(box(w, 0.95, d, M.brick, 0, 0.475, d / 2));
  g.add(box(w * 0.55, 0.5, 0.05, M.soot, 0, 0.45, d + 0.005));
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.275, w * 0.275, 0.05, 20, 1, false, 0, Math.PI), M.soot);
  arch.rotation.x = Math.PI / 2;
  arch.rotation.z = Math.PI / 2 * 0; // half-disc facing up
  arch.position.set(0, 0.7, d + 0.005);
  arch.rotation.set(Math.PI / 2, 0, 0);
  g.add(arch);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
    g.add(rot(cyl(0.05, 0.05, 0.4, M.woodDark, -0.3 + i * 0.12, 0.16 + r * 0.1, d - 0.25, 8), 'x', Math.PI / 2));
  }
  // hearth slab + dome
  g.add(box(w, 0.1, d, M.stone, 0, 1.0, d / 2));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.46, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc9a98a, { flatShading: true }));
  dome.position.set(0, 1.05, d / 2 - 0.05);
  dome.scale.set(1, 0.95, d / (w * 0.92));
  dome.castShadow = dome.receiveShadow = true;
  g.add(dome);
  // mouth: dark arch with brick frame + iron door leaning
  g.add(box(0.55, 0.42, 0.06, M.brickDark, 0, 1.3, d - 0.02));
  const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18, 1, false, 0, Math.PI), M.soot);
  mouth.rotation.x = Math.PI / 2;
  mouth.position.set(0, 1.18, d + 0.02);
  g.add(mouth);
  g.add(box(0.4, 0.2, 0.08, M.soot, 0, 1.28, d + 0.02));
  g.add(box(0.36, 0.3, 0.025, M.iron, 0.55, 1.15, d + 0.1));
  // flue
  g.add(cyl(0.12, 0.14, 1.4, M.brickDark, 0, 2.2, 0.35, 12));
  g.add(cyl(0.18, 0.18, 0.05, M.stone, 0, 2.95, 0.35, 12));
  // pizza peel on a hook
  g.add(box(0.28, 0.01, 0.28, M.wood, w / 2 - 0.2, 1.35, 0.05));
  g.add(box(0.03, 0.01, 0.5, M.wood, w / 2 - 0.2, 1.35, 0.4));
  return { group: g, anchors: [{ at: [0, 1.75, 0.6], name: { mk: 'Фурна на дрва', en: 'Wood-fired oven' } }] };
}

const MODULES = {
  sink: { build: sink, width: 1.5 },
  table: { build: table, width: 1.1 },
  fireplace: { build: fireplace, width: 1.3 },
  grill: { build: grill, width: 1.2 },
  oven: { build: oven, width: 1.5 },
};

// config: { modules: ['sink','table','fireplace','grill','oven'], depth }
export function buildSummerKitchen({ modules = ['sink', 'table', 'fireplace', 'grill', 'oven'], depth = 4.6 }) {
  const list = modules.filter((k) => MODULES[k]);
  const total = list.reduce((s, k) => s + MODULES[k].width, 0);
  const W = total + 0.5;
  const HB = 3.0, HF = 2.55; // roof height at the back / at the open front
  const inner = new THREE.Group();

  // floor slab (tiles) with a step at the front
  inner.add(box(W + 0.4, 0.1, depth + 0.4, M.slab, 0, 0.05, 0));
  inner.add(box(W + 0.4, 0.04, depth + 0.4, mat(0xcfc6b4), 0, 0.12, 0));
  // back wall (rendered plaster on stone footing) and two short side wings
  inner.add(box(W, HB, 0.25, M.plaster, 0, HB / 2, -depth / 2 - 0.12));
  inner.add(box(W, 0.5, 0.3, M.stone, 0, 0.25, -depth / 2 - 0.12));
  for (const s of [-1, 1]) inner.add(box(0.25, 1.1, 1.4, M.plaster, s * (W / 2 - 0.12), 0.65, -depth / 2 + 0.7));

  // modules along the back wall, left → right
  const anchors = [];
  const run = new THREE.Group();
  run.position.set(0, 0.13, -depth / 2);
  let x = -total / 2;
  for (const k of list) {
    const def = MODULES[k];
    const { group, anchors: an } = def.build(def.width);
    group.position.x = x + def.width / 2;
    run.add(group);
    for (const a of an) anchors.push({ at: [group.position.x + a.at[0], 0.13 + a.at[1], -depth / 2 + a.at[2]], name: a.name });
    x += def.width;
  }
  inner.add(run);

  // roof on posts: mono-pitch sloping to the front
  const roof = new THREE.Group();
  const slope = Math.atan2(HB - HF, depth);
  const slab = box(W + 0.7, 0.1, Math.hypot(depth, HB - HF) + 0.8, M.roof, 0, (HB + HF) / 2 + 0.1, 0.1);
  slab.rotation.x = slope;
  roof.add(slab);
  // rafters
  for (let i = 0; i <= 6; i++) {
    const r = box(0.08, 0.14, Math.hypot(depth, HB - HF) + 0.7, M.woodDark, -W / 2 + 0.1 + (i * (W - 0.2)) / 6, (HB + HF) / 2 - 0.02, 0.1);
    r.rotation.x = slope;
    roof.add(r);
  }
  inner.add(roof);
  // front posts and a beam
  for (const s of [-1, 1]) inner.add(box(0.16, HF, 0.16, M.woodDark, s * (W / 2 - 0.1), HF / 2 + 0.1, depth / 2 - 0.1));
  inner.add(box(W, 0.16, 0.14, M.woodDark, 0, HF - 0.05, depth / 2 - 0.1));
  // holes for chimneys are implied: flues pass through the roof (they are taller than it)

  // a dining set at the front so you can judge the space: table + two benches
  const dine = new THREE.Group();
  dine.add(box(1.8, 0.06, 0.85, M.wood, 0, 0.78, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) dine.add(box(0.07, 0.78, 0.07, M.woodDark, sx * 0.82, 0.39, sz * 0.36));
  for (const sz of [-1, 1]) {
    dine.add(box(1.8, 0.05, 0.3, M.wood, 0, 0.45, sz * 0.65));
    for (const sx of [-1, 1]) dine.add(box(0.06, 0.45, 0.06, M.woodDark, sx * 0.8, 0.225, sz * 0.65));
  }
  dine.position.set(0, 0.13, 0.4); // under the roof, in the middle, a step from the cooking line
  inner.add(dine);
  anchors.push({ at: [0, 1.2, 0.4], name: { mk: 'Маса за јадење', en: 'Dining table' } });

  // Our frame: x' = left→right, z' = front. In the parent's frame the kitchen's
  // length runs along +z and its front faces -x (towards the house).
  inner.rotation.y = -Math.PI / 2;
  const group = new THREE.Group();
  group.add(inner);
  group.userData.setRoofVisible = (on) => { roof.visible = on; };
  group.userData.labelHeight = HB + 1.2;
  group.userData.anchors = anchors.map((a) => ({
    name: a.name,
    local: new THREE.Vector3(...a.at).applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2),
  }));
  group.userData.footprint = [W, depth];
  return group;
}
