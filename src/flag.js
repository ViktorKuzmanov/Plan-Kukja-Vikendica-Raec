// The Macedonian flag on a tall pole, waving in the wind.
// { height: pole height, length: flag length (its height is half of that) }
// The flag flies toward the local +x side of the pole.

import * as THREE from 'three';

// Drawn on a 280 × 140 grid (the official 1 : 2 proportion), centred on the sun.
function flagTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1120;
  cv.height = 560;
  const c = cv.getContext('2d');
  c.scale(4, 4);
  c.translate(140, 70);
  c.fillStyle = '#d20000';
  c.fillRect(-140, -70, 280, 140);

  // eight rays widening from the sun to the edges
  c.fillStyle = '#ffe600';
  const rays = [
    [[-140, -70], [-105, -70]], [[-15, -70], [15, -70]], [[105, -70], [140, -70]],
    [[140, -15], [140, 15]], [[140, 70], [105, 70]], [[15, 70], [-15, 70]],
    [[-105, 70], [-140, 70]], [[-140, 15], [-140, -15]],
  ];
  for (const [a, b] of rays) {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(...a);
    c.lineTo(...b);
    c.fill();
  }

  // the sun, separated from the rays by a thin red ring
  c.beginPath();
  c.arc(0, 0, 22.5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#d20000';
  c.lineWidth = 5;
  c.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildFlag({ height = 12, length = 6 }) {
  const g = new THREE.Group();
  const h = length / 2;
  const metal = new THREE.MeshStandardMaterial({ color: 0xd5d8dc, roughness: 0.35, metalness: 0.5 });
  const add = (geo, material, y) => {
    const m = new THREE.Mesh(geo, material);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.CylinderGeometry(0.45, 0.55, 0.3, 20), new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.9 }), 0.15);
  add(new THREE.CylinderGeometry(0.06, 0.12, height, 12), metal, height / 2);
  add(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: 0.3, metalness: 0.6 }), height + 0.12);

  // cloth: a finely divided sheet whose points are moved on every frame
  const geo = new THREE.PlaneGeometry(length, h, 64, 32);
  geo.translate(length / 2, 0, 0); // left edge on the pole
  const tex = flagTexture();
  const cloth = add(geo, new THREE.MeshStandardMaterial({
    map: tex, side: THREE.DoubleSide, roughness: 0.75,
    emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18, // keeps the colours bright on the shaded side
  }), height - h / 2 - 0.05);
  cloth.position.x = 0.08;
  cloth.frustumCulled = false;

  const pos = geo.attributes.position;
  const rest = pos.array.slice();
  g.userData.animate = (t) => {
    const gust = 0.85 + 0.15 * Math.sin(t * 0.7) * Math.sin(t * 1.9); // the wind is not steady
    for (let i = 0; i < pos.count; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1];
      const u = x / length; // 0 at the pole, 1 at the free end
      const v = y / h;      // -0.5 bottom, 0.5 top
      const big = Math.sin(u * 9 - t * 5.2 + v * 1.6);
      const small = Math.sin(u * 17 - t * 8.3 - v * 3.5);
      const z = u * gust * length * (0.085 * big + 0.025 * small);
      const droop = u * u * length * (0.06 + 0.05 * (1 - gust));
      pos.setXYZ(
        i,
        x * (0.96 - 0.02 * (1 - gust)), // folds make the flag look a little shorter
        y - droop + u * 0.025 * length * Math.sin(u * 7 - t * 4.1),
        z,
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  g.userData.animate(0);
  g.userData.labelHeight = height + 1;
  return g;
}
