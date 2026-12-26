// Procedural flowers: every petal, stem and leaf is one small mesh with painted vertex colours.
import * as THREE from '../vendor/three.module.min.js';

// Watercolour paint: colour thins toward paper white in soft pools and gathers darker toward the edges.
// `wash` is how much of the colour is left: 1 for flowers, little for the pencil-drawn scenery.
export function paint({ wash = 1, lift = 0, side = THREE.DoubleSide, color = 0xffffff, ...rest } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side, color, ...rest });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float pool = .5 + .25 * sin(vAt.x * 13. + sin(vAt.z * 9.) * 2.) + .25 * sin(vAt.z * 11. + vAt.y * 7. + sin(vAt.x * 6.) * 2.);
        diffuseColor.rgb = mix(vec3(.93, .86, .74), diffuseColor.rgb, ${wash.toFixed(3)} * (.8 + .2 * pool));`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${lift.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => `wash${wash}|${lift}`;
  return m;
}
export const flowerMat = paint({ wash: .95, lift: .3 });

const C = h => new THREE.Color(h);
export function tint(geo, fn) { // fn(x,y,z) -> THREE.Color
  const p = geo.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) fn(p.getX(i), p.getY(i), p.getZ(i), i).toArray(a, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
export function merge(list) { // [{geo, matrix}] -> one geometry
  let nv = 0, ni = 0;
  for (const { geo } of list) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
  const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3), I = new Uint32Array(ni);
  let v = 0, i = 0;
  for (const { geo, matrix } of list) {
    const g = matrix ? geo.clone().applyMatrix4(matrix) : geo, n = g.attributes.position.count;
    P.set(g.attributes.position.array, v * 3); Nn.set(g.attributes.normal.array, v * 3); Cc.set(g.attributes.color.array, v * 3);
    if (g.index) for (let k = 0; k < g.index.count; k++) I[i++] = g.index.getX(k) + v; else for (let k = 0; k < n; k++) I[i++] = k + v;
    v += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  out.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}

/** A petal reaching along +z from its base. curl bends it up (+) or down (-); cup folds the sides up. */
function petal({ len, wid, fat = .6, tip = .8, curl = 0, cup = .3, notch = 0, colors, U = 6, V = 9 }) {
  const pos = [], col = [], idx = [], cs = colors.map(C), t = new THREE.Color();
  let y = 0, z = 0;
  for (let j = 0; j <= V; j++) {
    const v = j / V, a = curl * v * v;
    if (j) { z += Math.cos(a) * len / V; y += Math.sin(a) * len / V; }
    const w = wid * (.16 * (1 - v) + Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, fat))), tip));
    for (let i = 0; i <= U; i++) {
      const u = i / U * 2 - 1, zz = z - notch * len * v * v * v * (1 - Math.abs(u)) + (j === V ? 0 : -.05 * len * u * u * v);
      pos.push(u * w, y + cup * w * u * u + .012 * Math.sin(u * 9) * v, zz);
      const k = Math.min(.999, v) * (cs.length - 1), q = Math.floor(k);
      t.copy(cs[q]).lerp(cs[q + 1], k - q).multiplyScalar(1 - .16 * Math.pow(1 - Math.abs(u), 4) * (1 - v * .5));
      col.push(t.r, t.g, t.b);
    }
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const ball = (r, lo, hi, sy = 1, d = 12) => tint(new THREE.SphereGeometry(r, d, d * .7 | 0).scale(1, sy, 1), (x, y) => C(lo).lerp(C(hi), Math.min(1, Math.max(0, y / r / sy * .5 + .5))));
const seeds = (r, n, size, lo, hi) => { // sunflower-spiral dome of tiny beads
  const b = ball(size, lo, hi, 1, 6), list = [{ geo: ball(r, lo, lo, .55) }];
  for (let i = 0; i < n; i++) { const a = i * 2.39996, q = r * Math.sqrt(i / n); list.push({ geo: b, matrix: new THREE.Matrix4().makeTranslation(Math.cos(a) * q, r * .55 * Math.sqrt(1 - q * q / r / r * .9), Math.sin(a) * q) }); }
  return merge(list);
};

// open/shut are petal angles above the horizon. ring = [count, petal, open, shut, spin, lift]
const SPEC = {
  daisy: { stem: .34, rings: [[13, { len: .36, wid: .062, fat: .75, tip: .55, curl: -.35, colors: ['#8f7fc4', '#d9cdf0', '#f6efff'] }, .12, 1.42, 0], [13, { len: .3, wid: .055, fat: .75, tip: .55, curl: -.2, colors: ['#8a78c2', '#cfc0ec', '#efe6fb'] }, .34, 1.45, .24]], center: () => seeds(.115, 34, .02, '#e8932a', '#ffe07a') },
  poppy: { stem: .4, rings: [[4, { len: .4, wid: .27, fat: .62, tip: .6, curl: .5, cup: .35, colors: ['#5a1430', '#ff5a2c', '#ff8a3c', '#ffc46b'] }, .42, 1.3, 0], [4, { len: .34, wid: .24, fat: .62, tip: .6, curl: .55, cup: .4, colors: ['#5a1430', '#ff6d34', '#ffa04e', '#ffd384'] }, .68, 1.38, .78]], center: () => seeds(.08, 22, .02, '#3b1430', '#ffd36e') },
  bluebell: { stem: .62, bells: true },
  dandelion: { stem: .46, puff: true },
  rose: { stem: .4, rings: [[5, { len: .36, wid: .2, fat: .66, tip: .55, curl: -.25, cup: .3, colors: ['#8e1244', '#ff4f7e', '#ff8fae'] }, .32, 1.2, 0], [5, { len: .32, wid: .185, fat: .66, tip: .55, curl: .1, cup: .5, colors: ['#8e1244', '#f7406f', '#ff7fa2'] }, .72, 1.3, .63], [4, { len: .29, wid: .16, fat: .66, tip: .55, curl: .25, cup: .7, colors: ['#7d0d3b', '#e83163', '#ff6c93'] }, 1.05, 1.42, .2], [3, { len: .26, wid: .12, fat: .66, tip: .55, curl: .5, cup: .9, colors: ['#6a0a32', '#d92556', '#ff5a85'] }, 1.28, 1.5, .8]], center: () => ball(.06, '#7d0d3b', '#d92556', 1.6) },
  lotus: { stem: .12, pad: true, rings: [[9, { len: .46, wid: .115, fat: .72, tip: .8, curl: .5, cup: .5, colors: ['#f3e3b0', '#e9a3c4', '#cf5c95'] }, .12, 1.25, 0], [8, { len: .4, wid: .105, fat: .72, tip: .8, curl: .5, cup: .5, colors: ['#f3e3b0', '#efb4d0', '#d9709f'] }, .5, 1.35, .35], [6, { len: .32, wid: .09, fat: .72, tip: .8, curl: .4, cup: .6, colors: ['#f6ebc4', '#f3c6db', '#e089b0'] }, .9, 1.45, .1]], center: () => seeds(.075, 18, .017, '#e8a93a', '#fff0a0') },
  starlily: { stem: .5, rings: [[3, { len: .5, wid: .12, fat: .7, tip: .85, curl: -.95, cup: .3, colors: ['#f0d878', '#2fa79b', '#7fd0c4', '#cdeee6'] }, .52, 1.4, 0], [3, { len: .5, wid: .14, fat: .7, tip: .85, curl: -.85, cup: .3, colors: ['#f0d878', '#27968c', '#6cc5ba', '#c0e8e0'] }, .4, 1.38, 1.05]], stamens: true, center: () => ball(.04, '#5fe8d2', '#fff6b8', 1.5) },
  iris: { stem: .5, rings: [[3, { len: .44, wid: .17, fat: .6, tip: .7, curl: -1.3, cup: .2, colors: ['#f0c850', '#6f4fb0', '#9478cf', '#b9a3e6'] }, .5, 1.4, 0], [3, { len: .38, wid: .15, fat: .6, tip: .7, curl: .5, cup: .6, colors: ['#5b3f98', '#8a6cc4', '#c6b4ee'] }, 1.15, 1.48, 1.05]], center: () => ball(.045, '#e8a93a', '#fff0a0', 1.5) },
  aster: { stem: .38, rings: [[17, { len: .36, wid: .04, fat: .8, tip: .5, curl: -.2, colors: ['#3d4f94', '#5b6fb5', '#93a4de'] }, .15, 1.42, 0], [15, { len: .28, wid: .036, fat: .8, tip: .5, curl: 0, colors: ['#4a5ca3', '#7688cc', '#a9b7ea'] }, .5, 1.45, .2]], center: () => seeds(.095, 26, .02, '#d99a2a', '#ffe58a') },
  twin: { stem: .5, bells: { n: 2, lo: '#d8628a', hi: '#ffd9e2' } },
  hush: { stem: .42, rings: [[4, { len: .4, wid: .26, fat: .62, tip: .6, curl: .5, cup: .35, colors: ['#4d6474', '#8aa8bb', '#b9d0dc', '#dfeaf0'] }, .4, 1.3, 0], [4, { len: .32, wid: .22, fat: .62, tip: .6, curl: .55, cup: .4, colors: ['#4d6474', '#9db8c9', '#cfe0e8'] }, .72, 1.38, .78]], center: () => seeds(.08, 22, .02, '#44596a', '#e8f1c0') },
  dahlia: { stem: .42, rings: [[12, { len: .4, wid: .08, fat: .75, tip: .7, curl: .3, cup: .9, colors: ['#7d1545', '#d8517f', '#f7a8c0'] }, .1, 1.3, 0], [11, { len: .34, wid: .075, fat: .75, tip: .7, curl: .3, cup: .9, colors: ['#7d1545', '#cf4676', '#f394b2'] }, .42, 1.36, .28], [9, { len: .28, wid: .065, fat: .75, tip: .7, curl: .3, cup: 1, colors: ['#6d0f3a', '#c53a6b', '#ec7da0'] }, .78, 1.42, .1], [6, { len: .2, wid: .05, fat: .75, tip: .7, curl: .3, cup: 1, colors: ['#5c0b30', '#b42e5e', '#e0668d'] }, 1.15, 1.48, .4]], center: () => ball(.04, '#8a1a48', '#f0b050', 1.3) },
  plum: { stem: .36, rings: [[5, { len: .33, wid: .2, fat: .55, tip: .5, curl: .25, cup: .4, colors: ['#c4607c', '#eab0bd', '#fbe6ea'] }, .25, 1.3, 0], [5, { len: .25, wid: .15, fat: .55, tip: .5, curl: .3, cup: .5, colors: ['#c4607c', '#f0bfca', '#fff0f2'] }, .65, 1.38, .63]], stamens: true, center: () => ball(.045, '#c04a68', '#f2d060') },
  forget: { stem: .4, rings: [[5, { len: .33, wid: .19, fat: .5, tip: .45, curl: -.1, cup: .15, colors: ['#f7f3e0', '#5f94d6', '#8fbcec'] }, .18, 1.35, 0]], center: () => ball(.075, '#e0a030', '#ffe27a', .7) },
  heart: { stem: .05, rings: [[8, { len: .5, wid: .13, fat: .7, tip: .8, curl: .7, cup: .4, colors: ['#8c2f2a', '#d95f45', '#f0a366'] }, .15, 1.2, 0], [7, { len: .4, wid: .12, fat: .7, tip: .8, curl: .7, cup: .5, colors: ['#9c3a2c', '#e07a4c', '#f4bd7c'] }, .6, 1.3, .4]], center: () => ball(.15, '#e0913a', '#f8dc96') },
};
const LEAF = { fat: .7, tip: .8, cup: .35, colors: ['#1f6a52', '#3fa56f', '#93dc8f'] };
const cache = {};
const part = (id, make) => cache[id] ??= make();

export class Flower {
  constructor(type) {
    const sp = SPEC[type];
    this.type = type; this.root = new THREE.Group(); this.head = new THREE.Group(); this.petals = [];
    const add = (geo, to = this.root) => { const m = new THREE.Mesh(geo, flowerMat); m.castShadow = true; to.add(m); return m; };
    const h = sp.stem, lean = .07;
    add(part(type + 'stem', () => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [lean, h * .5, 0], [0, h, 0]].map(p => new THREE.Vector3(...p))), 8, .022, 6), (x, y) => C('#1f6a52').lerp(C('#7cc77c'), y / h))));
    if (h > .3) for (const a of [.6, 3.6]) { const l = add(part('leaf', () => petal({ len: .3, wid: .075, curl: -.9, ...LEAF }))); l.rotation.set(-.75, a, 0, 'YXZ'); l.position.y = h * .18; }
    if (sp.pad) add(part('pad', () => tint(new THREE.CylinderGeometry(.42, .38, .03, 24, 1, false, .3, 5.8), (x, y, z) => C('#1d6b56').lerp(C('#6fcf8c'), Math.hypot(x, z) / .42)))).position.y = .06;
    this.head.position.y = h; this.root.add(this.head);
    const hinge = (geo, spin, open, shut, lift = 0) => {
      const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.rotation.y = spin; g.position.y = lift;
      add(geo, g); this.head.add(g); this.petals.push({ g, open, shut });
    };
    if (sp.rings) {
      sp.rings.forEach(([n, p, open, shut, off], r) => { const geo = part(type + r, () => petal(p)); for (let i = 0; i < n; i++) hinge(geo, off + i / n * Math.PI * 2, open + (i % 3 - 1) * .05, shut, r * .012); });
      this.heart = add(part(type + 'c', sp.center), this.head); this.heart.position.y = type === 'heart' ? .16 : .02;
      if (type !== 'heart' && !sp.pad) for (let i = 0; i < 5; i++) { const s = add(part('sepal', () => petal({ len: .17, wid: .04, curl: .5, ...LEAF })), this.head); s.rotation.set(-.35, i * 1.257, 0, 'YXZ'); s.position.y = -.02; }
    }
    if (sp.stamens) for (let i = 0; i < 6; i++) { const s = add(part('stamen', () => merge([{ geo: tint(new THREE.CylinderGeometry(.006, .006, .26, 5).translate(0, .13, 0), () => C('#eafff0')) }, { geo: ball(.022, '#ffb53d', '#ffe07a', 1.4, 6), matrix: new THREE.Matrix4().makeTranslation(0, .27, 0) }])), this.head); s.rotation.set(.5, i * 1.047, 0, 'YXZ'); }
    if (sp.bells) {
      const nb = sp.bells.n || 6, bell = part(type + 'bell', () => { const pts = []; for (let i = 0; i <= 10; i++) { const v = i / 10; pts.push(new THREE.Vector2(.015 + .085 * Math.sin(Math.min(1, v * 1.5) * Math.PI / 2) + .06 * Math.pow(v, 6), -v * .2)); } return tint(new THREE.LatheGeometry(pts, 14), (x, y) => C(sp.bells.lo || '#4a5fe0').lerp(C(sp.bells.hi || '#b9d2ff'), Math.pow(-y / .2, 1.4))); });
      const clap = part('clap', () => ball(.022, '#ffd36e', '#fff2bd', 1, 6));
      for (let i = 0; i < nb; i++) {
        const two = nb === 2, g = new THREE.Group(), a = two ? i * Math.PI : i * 2.2, y = two ? .04 : -.4 + i * .08, q = two ? .15 : i === 5 ? .02 : .13;
        g.position.set(Math.cos(a) * q, y, Math.sin(a) * q); g.rotation.z = -Math.cos(a) * .4; g.rotation.x = Math.sin(a) * .4;
        add(bell, g); add(clap, g).position.y = -.2; g.userData.s = two ? 1.55 : 1; this.head.add(g); this.petals.push({ g, bell: 1 });
      }
    }
    if (sp.puff) {
      const wisp = part('wisp', () => { const l = [{ geo: tint(new THREE.CylinderGeometry(.004, .004, .22, 4).translate(0, .11, 0), () => C('#c9a24a')) }]; for (let i = 0; i < 5; i++) l.push({ geo: petal({ len: .1, wid: .014, colors: ['#d9a53a', '#e8c86a'], cup: 0 }), matrix: new THREE.Matrix4().makeTranslation(0, .22, 0).multiply(new THREE.Matrix4().makeRotationY(i * 1.257)).multiply(new THREE.Matrix4().makeRotationX(-.5)) }); return merge(l); });
      add(part('puffc', () => ball(.06, '#c98a2a', '#ffe27a')), this.head);
      for (let i = 0; i < 26; i++) { const y = 1 - i / 25 * 1.6, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), g = new THREE.Group(); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); add(wisp, g); this.head.add(g); this.petals.push({ g, puff: 1 }); }
    }
    this.setOpen(0);
  }
  setOpen(t) {
    this.t = t;
    if (this.heart && this.type !== 'heart') this.heart.scale.setScalar(.3 + .7 * t); // tucked away while the bud is shut
    for (const p of this.petals) {
      if (p.bell) p.g.scale.setScalar((.5 + .5 * t) * p.g.userData.s); else if (p.puff) p.g.scale.set(1, .35 + .65 * t, 1).multiplyScalar(.75 + .25 * t);
      else { p.g.rotation.x = -(p.shut + (p.open - p.shut) * t); const s = .85 + .15 * t; p.g.scale.set(s * (1.35 - .35 * t), s, s); }
    }
  }
}
/** Fully open flower as a single mesh, cheap enough to plant dozens of. */
export function bakedFlower(type) {
  const geo = part('baked' + type, () => {
    const f = new Flower(type), list = []; f.setOpen(1); f.root.updateMatrixWorld(true);
    f.root.traverse(o => o.isMesh && list.push({ geo: o.geometry, matrix: o.matrixWorld }));
    return merge(list);
  });
  const m = new THREE.Mesh(geo, flowerMat); m.castShadow = true;
  return m;
}
export { petal, ball, C as color };
