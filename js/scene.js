// The 3D garden: an island on a moonlit lake. Reads the run state, never changes it.
import * as THREE from '../vendor/three.module.min.js';
import { N, W, H, col, row } from './engine.js';
import { Flower, bakedFlower, paint, tint, merge, petal, ball, color as C } from './flowers.js';

const V3 = THREE.Vector3, GAP = 1.12;
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const hash = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const noise = (x, z) => Math.sin(x * 1.7 + z * .6) * .5 + Math.sin(z * 2.1 - x * .8 + 2) * .3 + Math.sin(x * 4.3 + z * 3.7) * .2;
const lerp = (a, b, t) => a + (b - a) * t, ease = t => 1 - Math.pow(1 - t, 3);
const back = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
export const at = (n, y = 0) => new V3((col(n) - 3) * GAP, y, (row(n) - 4) * GAP);

// Each season repaints sky, water, moss and trees.
const PALETTES = [
  { top: '#1b1d52', mid: '#6d4f96', low: '#f2a0a8', water: '#28406f', shine: '#ffb9c4', moss: '#5fb585', leaf: '#f79ac0', sun: '#ffd9e4', hill: '#51427f', drift: '#ffc2da' },
  { top: '#0b2350', mid: '#1f6390', low: '#7fd9c4', water: '#124a66', shine: '#a6f5df', moss: '#4fb06a', leaf: '#46b47c', sun: '#e2f4ff', hill: '#1c4c70', drift: '#e6ff9a' },
  { top: '#2a1846', mid: '#8c4166', low: '#ffb067', water: '#4a3560', shine: '#ffc487', moss: '#a3a552', leaf: '#f5883b', sun: '#ffdcb0', hill: '#5d3560', drift: '#ffa04a' },
  { top: '#0e1b42', mid: '#4668a6', low: '#d3e4ff', water: '#2f5583', shine: '#eaf4ff', moss: '#b7d3ea', leaf: '#dcecff', sun: '#e8f0ff', hill: '#4c6796', drift: '#ffffff' },
].map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, C(v)])));

function softDot(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, a]) => g.addColorStop(o, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, 2);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 200);
  const glowTex = softDot([[0, 1], [.18, .55], [.5, .13], [1, 0]]), dotTex = softDot([[0, 1], [.35, .9], [.6, .2], [1, 0]]);
  const glow = (color, size, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity: op, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s; };
  const mesh = (g, m, parent = scene, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const M = (x, y, z, s = 1, ry = 0, sy = s) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new V3(s, sy, s));

  // ---- light
  const hemi = new THREE.HemisphereLight(0xb9c4ff, 0x5a4a7c, 1.9); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xffffff, 2.1); moon.position.set(-6, 11, -3.5); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -8.5, right: 8.5, top: 9, bottom: -9, near: 1, far: 26 }); moon.shadow.bias = -.002; moon.shadow.normalBias = .03; moon.shadow.radius = 5;
  scene.add(moon);
  const warm = new THREE.PointLight(0xffb45a, 2.2, 5, 1.6); scene.add(warm);

  // ---- sky, moon, hills
  const pal = Object.fromEntries(Object.entries(PALETTES[0]).map(([k, v]) => [k, v.clone()])); let target = PALETTES[0];
  const time = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: pal.top }, b: { value: pal.mid }, c: { value: pal.low }, t: time },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 a,b,c;uniform float t;
      float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float y=p.y;vec3 k=mix(c,b,smoothstep(-.02,.2,y));k=mix(k,a,smoothstep(.14,.6,y));
        float cl=n(vec2(p.x*5.+t*.012,y*22.))*.6+n(vec2(p.x*12.-t*.01,y*50.))*.4;k=mix(k,mix(c,vec3(1),.25),smoothstep(.55,.85,cl)*.4*smoothstep(.45,.05,y));
        vec2 g=vec2(atan(p.x,p.z)*40.,y*50.);vec2 i=floor(g);float s=h(i);vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6;
        k+=step(.93,s)*smoothstep(.13,.0,length(o))*smoothstep(.1,.35,y)*(.6+.4*sin(t*2.+s*90.));gl_FragColor=vec4(k,1.);
        #include <colorspace_fragment>
      }` })); scene.add(sky);
  const moonDisc = new THREE.Group(); moonDisc.position.set(7, 15, -58); scene.add(moonDisc);
  { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const g = x.createRadialGradient(100, 95, 10, 128, 128, 126); g.addColorStop(0, '#fff6dc'); g.addColorStop(.7, '#fbdfb8'); g.addColorStop(1, '#e8b598'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill();
    x.globalAlpha = .22; x.fillStyle = '#b87a80'; for (const [a, b, r] of [[90, 90, 26], [150, 70, 15], [165, 140, 34], [95, 165, 20], [130, 200, 13], [60, 135, 11], [195, 100, 10]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); d.material.map.colorSpace = THREE.SRGBColorSpace; d.scale.setScalar(10); moonDisc.add(glow('#ffd9b0', 30, .38), d); }
  const hills = [0, 1, 2].map(k => {
    const g = new THREE.BufferGeometry(), p = [], ix = [], R = 56 - k * 9, n = 90;
    for (let i = 0; i <= n; i++) { const a = -2.2 + i / n * 4.4, h = (1.8 + noise(a * 5 + k * 9, k) * 1.5 + noise(a * 16, k * 3) * .4) * (1.5 - k * .32) + 1; p.push(Math.sin(a) * R, -1.3, -Math.cos(a) * R, Math.sin(a) * R, Math.max(.2, h), -Math.cos(a) * R); if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); scene.add(m); return m;
  });

  // ---- lake
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { g: { value: 1 }, t: time, w: { value: pal.water }, s: { value: pal.shine }, h: { value: pal.low } },
    vertexShader: 'varying vec3 p;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 p;uniform float t,g;uniform vec3 w,s,h;
      float a(vec2 q){return sin(q.x+sin(q.y*1.3+t*.5))*sin(q.y*1.7+sin(q.x*.7-t*.4));}
      void main(){vec2 q=p.xz;float d=length(q-cameraPosition.xz);float r=length(q*vec2(1.15,.86))/g;
        float n=a(q*vec2(.9,2.6)+t*.15)*.6+a(q*vec2(2.1,5.7)-t*.2)*.4;
        vec3 k=mix(w*.62,w*1.25,smoothstep(-.8,.9,n));k=mix(k,h,smoothstep(16.,62.,d)*.75);
        float ring=sin(r*5.5-t*1.1+n*.8);k+=s*smoothstep(.86,1.,ring)*smoothstep(8.2,5.,r)*.045;
        k+=s*smoothstep(.62,.9,n)*(.06+.8*exp(-pow((q.x-2.-n)*.22,2.))*smoothstep(3.,-12.,q.y));
        gl_FragColor=vec4(k,1.);
        #include <colorspace_fragment>
      }` })); lake.position.y = -1.05; scene.add(lake);

  // ---- island
  const mossMat = paint({ glow: .13, rim: .1 }), grassMat = paint({ glow: .3, rim: 0, side: THREE.FrontSide }), earthMat = paint({ glow: .14, rim: .3 }), leafMat = paint({ glow: .26, rim: .55, rimColor: 0xfff0ff }), propMat = paint({ glow: .24, rim: .4 });
  /** One island: small for the 5x7 garden, big for the 7x9 one. */
  let rockG;
  function buildIsland(big) {
  const isle = new THREE.Group(), dx = big ? GAP : 0, dz = big ? GAP : 0;
  const A = 3.35 + dx, B0 = 4.1 + dz, B1 = 5.7 + dz; // half width, front depth, back depth
  const out = (x, z) => [x * (1 + dx / 3), z + Math.sign(z) * dz * Math.min(1, Math.abs(z) / 3)]; // move a prop out with the shore
  const edge = a => { const c = Math.cos(a), s = Math.sin(a), b = s < 0 ? B1 : B0, e = 3.4; return Math.pow(Math.pow(Math.abs(c) / A, e) + Math.pow(Math.abs(s) / b, e), -1 / e) * (1 + noise(c * 4, s * 4) * .035); };
  const ground = (x, z) => { const inside = Math.max(Math.abs(x) - 2.6 - dx, z - 3.6 - dz, -z - 3.8 - dz, 0); return noise(x * 1.2, z * 1.2) * .035 + Math.min(1, inside) * .14 + (z < -4 - dz ? (-4 - dz - z) * .16 : 0); };
  { const seg = 96, rings = 26, p = [], c = [], ix = []; const lo = C('#7d8f86'), hi = C('#ffffff'), k = new THREE.Color();
    for (let r = 0; r <= rings; r++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, t = r / rings, R = edge(a) * t, x = Math.cos(a) * R, z = Math.sin(a) * R; p.push(x, ground(x, z) - Math.pow(t, 14) * .16, z); k.copy(lo).lerp(hi, .55 + noise(x * 2.3, z * 2.3) * .33 + (hash(r * 97 + i % seg) - .5) * .12); k.multiplyScalar(1.05 - Math.pow(t, 8) * .18); c.push(k.r, k.g, k.b); }
    for (let r = 0; r < rings; r++) for (let i = 0; i < seg; i++) { const a = r * (seg + 1) + i, b = a + seg + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, mossMat, isle, false);
    const ep = [], ec = [], ei = [], H = 10, layers = ['#6f9a72', '#a5705c', '#8a5a58', '#9c6a5e', '#6d4757', '#4a3350'].map(C);
    for (let j = 0; j <= H; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, t = j / H, R = edge(a) * (.998 + (j ? .02 : 0) + Math.sin(Math.min(1, t * 5) * Math.PI) * .02 - t * t * .1 + (hash(i % seg * 7 + j * 31) - .5) * .02 * (j ? 1 : 0)), x = Math.cos(a) * R, z = Math.sin(a) * R; ep.push(x, lerp(ground(x, z) - .13, -1.3, t), z); const q = Math.min(4.99, t * 5 + noise(a * 6, t * 3) * .5 + .1), f = Math.max(0, Math.floor(q)); k.copy(layers[f]).lerp(layers[f + 1], Math.max(0, q - f)); ec.push(k.r, k.g, k.b); }
    for (let j = 0; j < H; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ei.push(a, a + 1, b, b, a + 1, b + 1); }
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(ec, 3)); e.setIndex(ei); e.computeVertexNormals(); mesh(e, earthMat, isle, false); }

  // ---- trees, cottage, ferns, mushrooms, rocks, lily pads
  const blob = (r, seed) => { const g = new THREE.SphereGeometry(r, 22, 15), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), q = 1 + (Math.sin(v.x * 9 / r * .6 + seed) + Math.sin(v.y * 8 / r * .6 + seed * 2) + Math.sin(v.z * 9 / r * .6)) * .045; p.setXYZ(i, v.x * q, v.y * q * .86, v.z * q); } g.computeVertexNormals(); return tint(g, (x, y, z) => C('#7d6c98').lerp(C('#ffffff'), Math.min(1, Math.max(0, y / r * .6 + .55 + noise(x * 5 + seed, z * 5) * .14)))); };
  const trunks = [], crowns = [];
  const tree = (x, z, s, seed) => {
    [x, z] = out(x, z); if (big) s *= 1.15;
    const y = ground(x, z) - .05, h = 1.5 * s, L = (hash(seed) - .5) * .5, curve = new THREE.CatmullRomCurve3([new V3(x, y, z), new V3(x + L * .6, y + h * .5, z), new V3(x + L * .3, y + h, z)]);
    const g = new THREE.TubeGeometry(curve, 10, .13 * s, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - y) / h, c = curve.getPoint(Math.min(1, Math.max(0, t))), k = 1.35 - t * .8 + Math.pow(Math.max(0, 1 - t * 5), 2); p.setX(i, c.x + (p.getX(i) - c.x) * k); p.setZ(i, c.z + (p.getZ(i) - c.z) * k); } g.computeVertexNormals();
    trunks.push({ geo: tint(g, (a, b) => C('#4b3148').lerp(C('#a97864'), (b - y) / h)) });
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, q = i ? .52 * s : 0; crowns.push({ geo: blob((i ? .5 : .72) * s, seed + i), matrix: M(x + L * .3 + Math.cos(a) * q, y + h + .25 * s + (i % 3) * .2 * s, z + Math.sin(a) * q * .8) }); }
  };
  tree(-2.5, -4.75, 1.15, 1); tree(2.75, -4.6, .95, 5); tree(.6, -5.1, .8, 9); tree(-1.0, -5.25, .62, 13);
  mesh(merge(trunks), propMat, isle); const crown = mesh(merge(crowns), leafMat, isle); crown.receiveShadow = false;
  { // cottage with lit windows
    const g = new THREE.Group(); const [hx, hz] = out(1.62, -4.5); g.position.set(hx, ground(hx, hz) - .03, hz); g.rotation.y = -.25; g.scale.setScalar(big ? 1.1 : .92); isle.add(g);
    const wall = tint(new THREE.CylinderGeometry(.42, .47, .62, 14).translate(0, .31, 0), (x, y) => C('#a08a96').lerp(C('#fff0dc'), y / .62));
    const roofG = new THREE.ConeGeometry(.68, .78, 16, 6), rp = roofG.attributes.position; for (let i = 0; i < rp.count; i++) { const t = (rp.getY(i) + .39) / .78; rp.setX(i, rp.getX(i) * (1 - Math.sin(t * Math.PI) * .22) + t * t * .12); rp.setZ(i, rp.getZ(i) * (1 - Math.sin(t * Math.PI) * .22)); } roofG.computeVertexNormals();
    const roof = tint(roofG, (x, y, z, i) => C('#6d2f5c').lerp(C('#e56a7d'), (y + .39) / .78 * .7 + (i % 2) * .16));
    mesh(merge([{ geo: wall }, { geo: roof, matrix: M(0, .98, 0) }, { geo: tint(new THREE.CylinderGeometry(.06, .07, .34, 8), () => C('#a5705c')), matrix: M(.3, 1.08, -.1) }, { geo: tint(new THREE.BoxGeometry(.2, .36, .06), () => C('#5a3350')), matrix: M(-.12, .18, .44) }]), propMat, g);
    const lit = new THREE.MeshBasicMaterial({ color: '#ffd987' }); for (const [x, y, z, r, a] of [[.2, .36, .425, .075, .42], [-.4, .36, .22, .07, -1.05]]) { const w = mesh(new THREE.CircleGeometry(r, 14), lit, g, false); w.position.set(x, y, z); w.rotation.y = a; const s = glow('#ffb84d', .75, .7); s.position.set(x * 1.15, y, z * 1.2); g.add(s); }
  }
  const props = [], leaves = [];
  const fern = part => petal({ len: part, wid: .055, curl: -1.1, fat: .7, tip: .8, cup: .3, colors: ['#1f6a52', '#48ad78', '#b0eda0'] });
  const f1 = fern(.5); for (const [x, z, s] of [[-2.95, -3.4, 1], [3, -3.3, .9], [-3, 3.3, .85], [2.95, 3.45, 1], [-3.05, .4, .6], [3.05, -.6, .65], [-.2, -4.35, .8], [-3.05, -1.7, .5]].map(([x, z, s]) => [...out(x, z), s])) for (let i = 0; i < 9; i++) leaves.push({ geo: f1, matrix: M(x, ground(x, z), z, s * (.8 + hash(i + x) * .4)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.95 + hash(i * 3 + z) * .4, i * .7, 0, 'YXZ'))) });
  mesh(merge(leaves), propMat, isle);
  const cap = tint(new THREE.SphereGeometry(.13, 14, 8, 0, 7, 0, 1.7).scale(1, .75, 1), (x, y, z) => C('#7a4fd0').lerp(C('#8ff0ff'), y / .1)), stalk = tint(new THREE.CylinderGeometry(.028, .042, .2, 8).translate(0, .1, 0), () => C('#efe6ff'));
  const shrooms = [[-2.95, 2.5, 1.1], [-3.1, 2.75, .7], [-2.8, 2.85, .55], [3.02, 1.9, 1], [2.88, 2.2, .6], [2.95, -2.3, .8], [-2.95, -2.5, .9], [-3.1, -2.25, .5]].map(([x, z, s]) => [...out(x, z), s]);
  for (const [x, z, s] of shrooms) { const y = ground(x, z); props.push({ geo: stalk, matrix: M(x, y, z, s) }, { geo: cap, matrix: M(x, y + .19 * s, z, s) }); const g = glow('#7fd8ff', .8 * s, .42); g.position.set(x, y + .22 * s, z); isle.add(g); }
  rockG ??= (() => { const g = new THREE.SphereGeometry(.3, 16, 11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), q = 1 + noise(v.x * 9, v.z * 9 + v.y * 6) * .16; p.setXYZ(i, v.x * q * 1.1, v.y * q * .8, v.z * q); } g.computeVertexNormals(); return tint(g, (x, y, z) => y > .1 + noise(x * 12, z * 12) * .05 ? C('#7fbf87') : C('#544e74').lerp(C('#aaa6c6'), y / .5 + .55)); })();
  for (const [x, z, s] of [[-2.9, 3.75, .8], [2.6, 3.9, .7], [3, -1.6, .5], [-3.6, 4.7, .9], [3.9, 3.9, 1.1], [4.2, -2, .8], [-4.1, -.8, .7]].map(([x, z, s]) => [...out(x, z), s])) props.push({ geo: rockG, matrix: M(x, Math.abs(x) > 3.4 + dx || z > 4.2 + dz ? -1 : ground(x, z), z, s, x) });
  mesh(merge(props), propMat, isle);
  const pads = []; const padG = tint(new THREE.CircleGeometry(.4, 20, .3, 5.8).rotateX(-Math.PI / 2), (x, y, z) => C('#1d6b56').lerp(C('#7fd594'), Math.hypot(x, z) / .4));
  for (let i = 0; i < 26; i++) { const a = hash(i) * 6.28, r = 1.2 + hash(i + 50) * .7, x = Math.cos(a) * (3.9 + dx) * r, z = Math.sin(a) * (5.2 + dz) * r; pads.push({ geo: padG, matrix: M(x, -1.03, z, .5 + hash(i + 9) * .8, i) }); }
  mesh(merge(pads), propMat, isle, false);
  for (const [x, z, s] of [[-4.2, 1.6, .9], [4.15, .7, .75], [-3.9, -5.4, 1.1], [4.7, -5, .8]].map(([x, z, s]) => [...out(x, z), s])) { const l = bakedFlower('lotus'); l.position.set(x, -1.04, z); l.scale.setScalar(s); l.castShadow = false; isle.add(l); }
  { // grass
    const b = petal({ len: .2, wid: .014, curl: .35, cup: 0, U: 2, V: 4, colors: ['#c9dccb', '#ffffff'] }), tuft = merge([0, 1, 2, 3].map(i => ({ geo: b, matrix: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.15 + i * .12, i * 1.7, 0, 'YXZ')) }))), spots = [];
    for (let i = 0; spots.length < (big ? 800 : 520) && i < 9000; i++) { const x = (hash(i) - .5) * A * 2.1, z = (hash(i + 9000) - .5) * B1 * 2; if (Math.hypot(x, z) > edge(Math.atan2(z, x)) * .96) continue; const cx = Math.round(x / GAP) * GAP, cz = Math.round(z / GAP) * GAP; if (Math.abs(x) < 2.6 + dx && Math.abs(z) < 3.7 + dz && (Math.hypot(x - cx, z - cz) < .34 || hash(i + 99) < .62)) continue; spots.push([x, z, i]); }
    const nn = tuft.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); // light grass like the ground it stands on
    const g = new THREE.InstancedMesh(tuft, grassMat, spots.length); spots.forEach(([x, z, i], k) => g.setMatrixAt(k, M(x, ground(x, z) - .01, z, .6 + hash(i + 3) * .7, i))); g.receiveShadow = true; g.frustumCulled = false; isle.add(g);
  }
  return isle;
  }
  const isles = {}; let big = false, growing = false, isle;
  function setBoard(b, animate) {
    if (isle && big === b) return;
    if (isle) scene.remove(isle);
    big = b; isle = isles[b] ??= buildIsland(b); scene.add(isle); const from = shot.play; lake.material.uniforms.g.value = b ? 1.25 : 1; lastOrbs = ''; frame();
    if (!animate || calm) { isle.scale.setScalar(1); return; }
    growing = true; anim(1.5, t => { const to = shot.goal; if (t === 1) growing = false; const k = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; shot.play = { p: from.p.clone().lerp(to.p, k), l: to.l, oy: lerp(from.oy, to.oy, k) }; isle.scale.set(lerp(.8, 1, ease(t)), 1, lerp(.8, 1, ease(t))); });
  }

  // ---- neurons
  const spots = new THREE.InstancedMesh(tint(new THREE.SphereGeometry(.2, 18, 9, 0, 7, 0, 1.6).scale(1, .42, 1), (x, y) => C('#4a4580').lerp(C('#a49ee8'), y / .085)), propMat, N), orbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 12, 9), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  spots.receiveShadow = true; scene.add(spots, orbs);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .35, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, depthTest: false })); ring.renderOrder = 5; ring.visible = false; scene.add(ring);

  // ---- roots
  const curves = {}, curve = k => curves[k] ??= (() => { const [a, b] = k.split('-').map(Number), p = at(a, .07), q = at(b, .07), d = q.clone().sub(p), s = new V3(-d.z, 0, d.x).normalize(), w = (hash(a * 31 + b) - .5) * .3; return new THREE.CatmullRomCurve3([p, p.clone().addScaledVector(d, .3).addScaledVector(s, w).setY(.12), p.clone().addScaledVector(d, .7).addScaledVector(s, -w * .8).setY(.11), q]); })();
  const BUD = 1.5, HEART = 1.35, OLD = .85;
  const RAD = [0, .034, .062, .098], tubes = {}, tube = (k, r) => tubes[k + r] ??= new THREE.TubeGeometry(curve(k), 16, r, 7);
  const rootMats = [1, 2, 3].flatMap(l => [0, 1].map(idle => new THREE.MeshLambertMaterial({ color: ['#8f86e8', '#9d8df1', '#b59cff'][l - 1], emissive: ['#4636a0', '#5a44c8', '#7a52e8'][l - 1], emissiveIntensity: idle ? .15 : .75, transparent: !!idle, opacity: idle ? .62 : 1 })));
  const newMat = new THREE.MeshLambertMaterial({ color: '#a8f0c0', emissive: '#2f9a78', emissiveIntensity: .7 });
  const flow = new THREE.ShaderMaterial({ uniforms: { t: time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){float d=fract(u.x*2.-t*1.6);float k=smoothstep(.45,1.,d)*smoothstep(1.,.96,d);gl_FragColor=vec4(mix(vec3(1.,.66,.2),vec3(1.,.97,.8),k),1.);}' });
  const flowBack = flow.clone(); flowBack.uniforms = { t: { get value() { return -time.value; } } };
  const budLeaf = petal({ len: .17, wid: .045, curl: -.6, colors: ['#1f6a52', '#5cc08a', '#c4f5b0'] });

  // ---- live things
  const links = new Map(), buds = new Map(), stones = new Map(), dews = new Map(), grown = new Map(), hearts = new Map(), routeG = new THREE.Group(); scene.add(routeG);
  const anims = new Set();
  const anim = (dur, fn) => new Promise(ok => { const a = { t: 0, dur, fn, ok }; anims.add(a); fn(0); });
  const pop = (o, s = 1) => anim(.55, t => o.scale.setScalar(Math.max(.001, back(t) * s)));

  // ---- particles
  const PN = 420, pp = new Float32Array(PN * 3).fill(-50), pc = new Float32Array(PN * 3), pv = [...Array(PN)].map(() => ({ v: new V3(), life: 0, g: 0 })); let pi = 0;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const parts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .17, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); parts.frustumCulled = false; scene.add(parts);
  const burst = (p, color, n = 26, sp = 1.8, g = 2.4) => { if (calm) n = Math.min(n, 8); const c = C(color); for (let i = 0; i < n; i++) { const q = pv[pi], a = Math.random() * 6.28, u = Math.random(); q.v.set(Math.cos(a) * sp * u, sp * (.6 + Math.random() * .8), Math.sin(a) * sp * u); q.life = q.max = .6 + Math.random() * .6; q.g = g; q.c = c; p.toArray(pp, pi * 3); pi = (pi + 1) % PN; } };
  const DN = 70, dp = new Float32Array(DN * 3), dg = new THREE.BufferGeometry(); for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - .5) * 11; dp[i * 3 + 1] = Math.random() * 5; dp[i * 3 + 2] = (Math.random() - .5) * 13; } dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const drift = new THREE.Points(dg, new THREE.PointsMaterial({ size: .1, map: dotTex, transparent: true, opacity: .8, depthWrite: false })); drift.frustumCulled = false; scene.add(drift); let season = 0;

  const orb = new THREE.Group(); orb.add(new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), new THREE.MeshBasicMaterial({ color: '#fffbe0' })), glow('#ffcf60', 1.5)); orb.visible = false; scene.add(orb);
  const moth = new THREE.Group(); { const w = petal({ len: .4, wid: .16, cup: .1, fat: .55, colors: ['#eafff0', '#a5f5d0', '#e8ffe0'] }); for (const s of [1, -1]) { const g = new THREE.Group(), m = mesh(w, propMat, g, false); m.rotation.y = s * 1.35; g.userData.s = s; moth.add(g); } moth.add(glow('#a5f5d0', 1.1, .7)); moth.visible = false; scene.add(moth); }

  const keep = (map, ids, make, drop = o => scene.remove(o)) => { for (const [k, o] of map) if (!ids.has(k)) { map.delete(k); drop(o); } for (const k of ids) if (!map.has(k)) { const o = make(k); map.set(k, o); scene.add(o); } };
  let lastOrbs = '';
  function sync(S, ui = {}) {
    setBoard(!!S.big, true);
    const inRoute = {}; S.path.forEach((n, i) => { if (i) inRoute[Math.min(S.path[i - 1], n) + '-' + Math.max(S.path[i - 1], n)] = S.path[i - 1] < n; });
    for (const [k, o] of links) if (!S.links[k]) { links.delete(k); scene.remove(o); }
    for (const k in S.links) {
      const e = S.links[k], isNew = S.added.includes(k), sig = e.l + '|' + !!e.idle + isNew; let o = links.get(k);
      if (o?.userData.sig === sig) continue;
      const g = tube(k, RAD[e.l]), m = isNew ? newMat : rootMats[(e.l - 1) * 2 + (e.idle ? 1 : 0)];
      if (!o) { o = new THREE.Group(); o.userData.m = mesh(g, m, o); scene.add(o); links.set(k, o); if (isNew && !calm) { const own = o.userData.m.geometry = g.clone(), n = g.index.count; anim(.35, t => own.setDrawRange(0, Math.floor(n * ease(t) / 6) * 6)); burst(at(+k.split('-')[1], .1), '#a8f0c0', 6, .8); } }
      else { o.userData.m.geometry = g; o.userData.m.material = m; }
      while (o.children.length > 1) o.remove(o.children[1]);
      if (e.l > 1) for (let i = 0; i < (e.l - 1) * 2; i++) { const l = mesh(budLeaf, propMat, o, false), t = .25 + i * (.5 / Math.max(1, (e.l - 1) * 2 - 1)); l.position.copy(curve(k).getPoint(t)); l.position.y += RAD[e.l] * .5; l.rotation.set(-.5, i * 2.7 + hash(i + k.length), 0, 'YXZ'); }
      o.userData.sig = sig;
    }
    routeG.clear(); for (const k in inRoute) routeG.add(new THREE.Mesh(tube(k, RAD[S.links[k].l] + .028), inRoute[k] ? flow : flowBack));
    keep(buds, new Set(S.buds.map(b => b.id)), id => { const b = S.buds.find(b => b.id === id), f = new Flower(b.type), o = f.root; o.userData = { f, n: b.n, type: b.type }; o.position.copy(at(b.n, .06)); o.rotation.y = hash(id) * 6; f.setOpen(b.type === 'rose' && b.need < 2 ? .35 : .06); const g = glow(C(({ daisy: '#c9b6ff', poppy: '#ff8a4c', bluebell: '#7fa8ff', dandelion: '#ffe27a', rose: '#ff5d86', lotus: '#ffb3dc', starlily: '#7ffff0' })[b.type]), 1.25, .5); g.position.y = f.head.position.y + .1; g.material.depthTest = false; o.add(g); o.userData.glow = g; o.scale.setScalar(BUD); if (!calm) pop(o, BUD); return o; });
    keep(grown, new Set(S.grown.map((g, i) => S.grown.findLastIndex(x => x.n === g.n) === i ? g.n + ':' + g.type : null).filter(Boolean)), id => { const [n, type] = id.split(':'), o = bakedFlower(type); o.position.copy(at(+n, .03)); o.position.x += (hash(+n) > .5 ? .34 : -.34); o.position.z -= .3; o.rotation.y = hash(+n + 5) * 6; o.scale.setScalar(OLD); if (!calm) pop(o, OLD); return o; });
    keep(stones, new Set(S.stones), n => { const o = new THREE.Mesh(rockG, propMat); o.castShadow = o.receiveShadow = true; o.position.copy(at(n, .1)); o.rotation.y = n; if (!calm) pop(o, 1.25); o.scale.setScalar(1.25); return o; });
    keep(dews, new Set(S.dew), n => { const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 12), new THREE.MeshPhongMaterial({ color: '#8fe6ff', emissive: '#2a86b8', shininess: 160, specular: '#fff', transparent: true, opacity: .82 })), glow('#8fe6ff', .95, .7)); o.position.copy(at(n, .3)); return o; });
    keep(hearts, new Set(S.hearts), n => { const f = new Flower('heart'), o = f.root; f.setOpen(.85); f.head.add(Object.assign(glow('#ffb04a', 1.7, .26), {})); f.head.children.at(-1).position.y = .2; f.head.children.at(-1).material.depthTest = false; o.position.copy(at(n, .05)); o.userData.f = f; o.scale.setScalar(HEART); if (!calm) pop(o, HEART); return o; });
    warm.position.copy(at(S.path[0], .9));
    const sel = ui.sel ?? (ui.mode === 'spark' ? S.path[S.path.length - 1] : null); ring.visible = sel != null && !ui.busy; if (sel != null) ring.position.copy(at(sel, .16)); ring.material.color.set(ui.mode === 'spark' ? '#ffd36e' : '#b8ffd0');
    const mark = JSON.stringify([S.big, S.path, S.stones, S.hearts, S.buds.map(b => b.n), S.dew, Object.keys(S.links)]);
    if (mark !== lastOrbs) { lastOrbs = mark; const joined = new Set(Object.keys(S.links).flatMap(k => k.split('-').map(Number)));
      for (let n = 0; n < N; n++) { const live = S.big || (col(n) > 0 && col(n) < W - 1 && row(n) > 0 && row(n) < H - 1), hide = !live || S.stones.includes(n) || S.hearts.includes(n), full = hide || S.buds.some(b => b.n === n) || S.dew.includes(n), p = at(n); spots.setMatrixAt(n, M(p.x, .01, p.z, hide ? .001 : 1)); orbs.setMatrixAt(n, M(p.x, .13, p.z, full ? .001 : joined.has(n) ? 1.15 : .85)); orbs.setColorAt(n, C(S.path.includes(n) ? '#ffe08a' : joined.has(n) ? '#d8c8ff' : '#8f95e0')); }
      spots.instanceMatrix.needsUpdate = orbs.instanceMatrix.needsUpdate = orbs.instanceColor.needsUpdate = true; }
  }

  async function bloom(o, big) {
    const { f, n, type } = o.userData, p = at(n, .06 + f.head.position.y * BUD); const col = { daisy: '#e6dcff', poppy: '#ff9a4c', bluebell: '#9fc0ff', dandelion: '#ffe88a', rose: '#ff6d92', lotus: '#ffbfe2', starlily: '#a9fff0' }[type];
    burst(p, col, 34 + big * 14, 2 + big * .3); if (type === 'dandelion') burst(p, '#ffffff', 26, 1.4, .2);
    await anim(.6, t => { f.setOpen(.06 + .94 * Math.min(1.08, back(t))); o.scale.setScalar(BUD * (1 + Math.sin(t * Math.PI) * .3)); o.userData.glow.material.opacity = .5 + Math.sin(t * Math.PI) * .5; });
    await anim(.3, t => o.scale.setScalar(lerp(BUD, OLD, t)));
  }
  const byNode = n => [...buds.values()].find(o => o.userData.n === n);
  /** Animate one turn's events. `on(kind, data)` lets the page play sounds and count up. */
  async function fire(ev, on) {
    ring.visible = false; const waits = [];
    if (ev.path.length > 1) {
      orb.visible = true; routeG.clear(); on('launch');
      for (let i = 1; i < ev.path.length; i++) {
        const a = ev.path[i - 1], b = ev.path[i], c = curve(Math.min(a, b) + '-' + Math.max(a, b)), up = a < b;
        await anim(calm ? .06 : .15, t => { orb.position.copy(c.getPoint(up ? t : 1 - t)); orb.position.y += .12; if (!calm && Math.random() < .7) burst(orb.position, '#ffcf60', 1, .5, 1); });
        on('step', i);
        if (ev.dew.includes(b)) { const d = dews.get(b); if (d) { burst(at(b, .3), '#8fe6ff', 18); scene.remove(d); dews.delete(b); } on('dew'); }
        const f = ev.blooms.find(x => x.n === b), h = ev.hits.find(x => x.n === b), o = byNode(b);
        if (f && o) { on('bloom', f); waits.push(bloom(o, f.mult)); await anim(.16, () => { }); }
        if (h && o) { on('hit', h); burst(at(b, .5), '#ff6d92', 12); waits.push(anim(.4, t => o.userData.f.setOpen(.06 + .29 * ease(t)))); }
      }
      orb.visible = false; burst(orb.position, '#ffcf60', 10, 1);
    }
    if (ev.moth != null) { const o = byNode(ev.moth), q = at(ev.moth, .9); moth.visible = true; await anim(1.1, t => { moth.position.set(q.x + (1 - ease(t)) * 4, q.y + 2 * (1 - t) + Math.sin(t * 14) * .15, q.z - (1 - ease(t)) * 3); }); on('bloom', ev.blooms.find(b => b.n === ev.moth)); if (o) waits.push(bloom(o, 1)); anim(.9, t => { moth.position.set(q.x - t * 4, q.y + t * 3, q.z - t * 2); if (t === 1) moth.visible = false; }); }
    await Promise.all(waits);
    if (ev.wilts.length) { on('wilt', ev.wilts); await Promise.all(ev.wilts.map(w => { const o = buds.get(w.id); if (!o) return; burst(at(w.n, .4), '#8a7a9a', 10, .7, 3); return anim(.65, t => { o.rotation.z = t * 1.1; o.scale.setScalar(BUD * (1 - t * .55)); o.userData.glow.material.opacity = .5 * (1 - t); }); })); }
  }

  // ---- camera: `play` frames the board between the top bar and the controls; `title` looks across the lake
  let W0 = 1, H0 = 1, pad = { top: 90, bottom: 220 }, view = 'title', mix = 1; const shot = { title: null, play: null };
  function frame() {
    const c = new THREE.PerspectiveCamera(36, W0 / H0, .1, 200), dir = new V3(0, Math.sin(.97), Math.cos(.97)), pts = []; const hx = (big ? 3 : 2) * GAP + .46, hz = (big ? 4 : 3) * GAP; for (const x of [-hx, hx]) pts.push(new V3(x, 1.55, -hz), new V3(x, 0, -hz), new V3(x, 0, hz + .3)); // 1.55: room for the back row's flowers
    let lo = 5, hi = 60, off = 0;
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; c.position.copy(dir).multiplyScalar(d); c.lookAt(0, 0, 0); c.updateMatrixWorld(); let mx = 0, y0 = 9, y1 = -9; for (const p of pts) { const q = p.clone().project(c); mx = Math.max(mx, Math.abs(q.x)); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } const fit = mx < .97 && (y1 - y0) / 2 * H0 < H0 - pad.top - pad.bottom - 30; off = (y0 + y1) / 2 * H0 / 2; if (fit) hi = d; else lo = d; }
    const wantY = (pad.top + 30 + (H0 - pad.bottom)) / 2, haveY = H0 / 2 - off;
    shot.goal = { p: dir.clone().multiplyScalar(hi), l: new V3(0, 0, 0), oy: haveY - wantY }; if (!growing) shot.play = shot.goal;
    const wide = W0 / H0 > 1; moonDisc.position.x = wide ? 22 : 7; shot.title = { p: new V3(wide ? -3 : -1.6, 2.6, wide ? 13 : 17.5), l: new V3(0, wide ? 1.6 : 3.1, -4), oy: 0 };
  }
  function resize(p) { if (p) pad = p; W0 = canvas.clientWidth || 1; H0 = canvas.clientHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(W0, H0, false); cam.aspect = W0 / H0; frame(); }
  const setView = v => { if (v === view) return; view = v; const from = mix, to = v === 'title' ? 1 : 0; anim(calm ? .01 : 1.6, t => { mix = lerp(from, to, t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); }); };

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new V3(0, 1, 0), -.12), hit = new V3();
  /** Board node under a screen point, or -1. Drags use a tighter radius so diagonals are easy. */
  function pick(x, y, r = .6) {
    const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), cam);
    if (!ray.ray.intersectPlane(plane, hit)) return -1;
    const c = Math.round(hit.x / GAP) + 3, w = Math.round(hit.z / GAP) + 4, m = big ? 0 : 1; if (c < m || c >= W - m || w < m || w >= H - m) return -1;
    const n = w * W + c; return Math.hypot(hit.x - at(n).x, hit.z - at(n).z) / GAP < r ? n : -1;
  }
  const project = (n, y = 1.05) => { const p = at(n, y).project(cam); return [(p.x + 1) / 2 * W0, (1 - p.y) / 2 * H0]; };
  const budTop = id => { const o = buds.get(id); return o ? project(o.userData.n, o.userData.f.head.position.y * BUD + .62) : null; };

  /** The bud, flower, dewdrop or stone drawn under a screen point (flowers stand taller than their spot). */
  function thingAt(x, y) {
    const b = canvas.getBoundingClientRect(); x -= b.left; y -= b.top; let best = null, bd = big ? 26 : 32;
    const near = (o, h, info) => { const p = o.position.clone(); p.y += h; p.project(cam); const sx = (p.x + 1) / 2 * W0, sy = (1 - p.y) / 2 * H0, d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = { ...info, x: sx, y: sy }; } };
    for (const [id, o] of buds) { const i = { kind: 'bud', id, n: o.userData.n, type: o.userData.type }; near(o, o.userData.f.head.position.y * BUD, i); near(o, 0, i); }
    for (const [id, o] of grown) { const [n, type] = id.split(':'); near(o, .3, { kind: 'grown', n: +n, type }); }
    for (const [n, o] of dews) near(o, 0, { kind: 'dew', n }); for (const [n, o] of stones) near(o, .15, { kind: 'stone', n }); for (const [n, o] of hearts) near(o, .1, { kind: 'heart', n });
    return best;
  }

  function setSeason(i, now) { season = i % 4; target = PALETTES[season]; if (now) for (const k in pal) pal[k].copy(target[k]); }
  let last = 0, slow = 0, seen = 0, lite = null; const cbs = [];
  function tick(ms) {
    requestAnimationFrame(tick); if (document.hidden) { last = ms; return; }
    const raw = (ms - last) / 1000, dt = Math.min(.1, raw); last = ms; time.value += calm ? dt * .2 : dt; const t = time.value;
    // Step quality down once or twice on phones that can't hold the frame rate.
    if (++seen > 40 && raw < .3) { slow = slow * .95 + raw * .05; if (slow > .03 && seen > 120) { seen = 0; slow = 0; lite?.(); if (ratio > 1.25) { ratio = 1.25; resize(); } else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; moon.castShadow = false; } } }
    for (const a of anims) { a.t = Math.min(1, a.t + dt / a.dur); a.fn(a.t); if (a.t >= 1) { anims.delete(a); a.ok(); } }
    for (const k in pal) pal[k].lerp(target[k], Math.min(1, dt * 1.5));
    mossMat.color.copy(pal.moss); grassMat.color.copy(pal.moss).multiplyScalar(1.12); leafMat.color.copy(pal.leaf); moon.color.copy(pal.sun); drift.material.color.copy(pal.drift); hills.forEach((h, i) => h.material.color.copy(pal.hill).lerp(pal.low, .55 - i * .25));
    for (const [id, o] of buds) { o.userData.f.head.rotation.z = Math.sin(t * 1.4 + id) * .05; o.userData.f.head.rotation.x = .16 + Math.sin(t * 1.1 + id * 2) * .04; }
    for (const [, o] of hearts) { o.userData.f.setOpen(.82 + Math.sin(t * 2) * .1); o.userData.f.head.children.at(-1).scale.setScalar(1.7 + Math.sin(t * 2) * .12); }
    for (const [n, o] of dews) o.position.y = .3 + Math.sin(t * 2 + n) * .04;
    warm.intensity = 2.2 + Math.sin(t * 2) * .35; ring.scale.setScalar(1 + Math.sin(t * 5) * .07);
    if (moth.visible) moth.children.forEach(g => g.userData.s && (g.rotation.z = g.userData.s * (.2 + Math.sin(t * 22) * .7)));
    for (let i = 0; i < PN; i++) { const q = pv[i]; if (q.life <= 0) continue; q.life -= dt; q.v.y -= q.g * dt; pp[i * 3] += q.v.x * dt; pp[i * 3 + 1] += q.v.y * dt; pp[i * 3 + 2] += q.v.z * dt; const k = Math.max(0, q.life / q.max); pc[i * 3] = q.c.r * k; pc[i * 3 + 1] = q.c.g * k; pc[i * 3 + 2] = q.c.b * k; }
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
    const fly = season === 1; for (let i = 0; i < DN; i++) { dp[i * 3] += (Math.sin(t * .7 + i) * .25 + (fly ? 0 : .12)) * dt; dp[i * 3 + 1] += (fly ? Math.sin(t * .9 + i * 2) * .25 : -.32 - hash(i) * .2) * dt; if (dp[i * 3 + 1] < -.9) { dp[i * 3 + 1] = 5; dp[i * 3] = (Math.random() - .5) * 11; } } dg.attributes.position.needsUpdate = true;
    const a = shot.play, b = shot.title, sway = calm ? 0 : 1; cam.position.lerpVectors(a.p, b.p, mix); cam.position.x += Math.sin(t * .22) * lerp(.12, .9, mix) * sway; cam.position.y += Math.sin(t * .31) * .06 * sway; cam.fov = lerp(36, W0 > H0 ? 40 : 46, mix); cam.lookAt(new V3().lerpVectors(a.l, b.l, mix)); cam.setViewOffset(W0, H0, 0, lerp(a.oy, b.oy, mix), W0, H0); cam.updateMatrixWorld();
    renderer.render(scene, cam); for (const f of cbs) f();
  }

  /** Portraits for the flower book, rendered once from the real models. */
  let shots; function portraits(types) {
    if (shots) return shots;
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(200, 200, false);
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, .1, 20); s.add(new THREE.HemisphereLight(0xdfe4ff, 0x6a5a86, 2)); const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(-2, 4, 2); s.add(l); shots = {};
    for (const k of types) { const m = bakedFlower(k); s.add(m); const box = new THREE.Box3().setFromObject(m), q = box.getCenter(new V3()), d = box.getBoundingSphere(new THREE.Sphere()).radius; c.position.set(q.x, q.y + d * 2.3, q.z + d * 3.2); c.lookAt(q); r.render(s, c); shots[k] = r.domElement.toDataURL('image/png'); s.remove(m); }
    r.dispose(); r.forceContextLoss(); return shots;
  }
  setBoard(false); resize(); requestAnimationFrame(ms => { last = ms; tick(ms); });
  return { sync, fire, pick, thingAt, setBoard, onLite: f => { lite = f; }, project, budTop, setView, setSeason, resize, portraits, onFrame: f => cbs.push(f), celebrate: () => { for (let i = 0; i < 6; i++) setTimeout(() => burst(at(38 + Math.floor(Math.random() * 5) - 2, 1), ['#ff9ac0', '#ffe07a', '#a9fff0', '#b59cff'][i % 4], 24, 2.6), i * 130); }, wake: () => { last = performance.now(); }, stats: () => renderer.info.render };
}
