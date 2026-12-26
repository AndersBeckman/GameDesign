// The 3D garden: an island on a moonlit lake. Reads the run state, never changes it.
import * as THREE from '../vendor/three.module.min.js';
import { N, W, H, col, row, inPlay, hidden, isTired, quietAwake } from './engine.js';
import { Flower, bakedFlower, paint, tint, merge, petal, ball, color as C } from './flowers.js';

const V3 = THREE.Vector3, GAP = 1.12;
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const hash = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const noise = (x, z) => Math.sin(x * 1.7 + z * .6) * .5 + Math.sin(z * 2.1 - x * .8 + 2) * .3 + Math.sin(x * 4.3 + z * 3.7) * .2;
const lerp = (a, b, t) => a + (b - a) * t, ease = t => 1 - Math.pow(1 - t, 3);
const back = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
export const at = (n, y = 0) => new V3((col(n) - 3) * GAP, y, (row(n) - 4) * GAP);

// The page is always beige paper. Each season only changes the tint washed over the trees, ground and sky.
const PALETTES = [
  { paper: '#f4ead8', wash: '#efc3bd', water: '#dfe3dc', moss: '#ece2c6', leaf: '#e79fb0', drift: '#e58fa6' },
  { paper: '#f4ecd9', wash: '#c9d9b8', water: '#d5e3dc', moss: '#e4e3c0', leaf: '#8fb583', drift: '#a9b84a' },
  { paper: '#f5e8d2', wash: '#efc48f', water: '#e2ded0', moss: '#efdfb8', leaf: '#e0904a', drift: '#d9803c' },
  { paper: '#f1ebe0', wash: '#bccbd9', water: '#d6dfe4', moss: '#edebe4', leaf: '#a9bfd2', drift: '#9fb6cc' },
  // the seven islands
  { paper: '#f6efdf', wash: '#d9c9e6', water: '#e2dfe6', moss: '#efe6d2', leaf: '#b7a1d6', drift: '#c9b6e6' },
  { paper: '#eef0e6', wash: '#a9c6c9', water: '#c3dbdb', moss: '#e3e0cc', leaf: '#86aeb0', drift: '#a8c8cc' },
  { paper: '#f7ebdd', wash: '#f2b7a4', water: '#bfe0da', moss: '#f3e3cc', leaf: '#ee9a86', drift: '#f0a08c' },
  { paper: '#edece6', wash: '#aab9cf', water: '#cbd6e0', moss: '#dfe3dc', leaf: '#93a8c4', drift: '#9db8d6' },
  { paper: '#f8ebcf', wash: '#f0b56a', water: '#eadcb8', moss: '#f3dba6', leaf: '#d98a5a', drift: '#e8b060' },
  { paper: '#f1ead6', wash: '#c2b27e', water: '#d8dcc6', moss: '#ddd6ae', leaf: '#9a9a52', drift: '#c48a48' },
  { paper: '#eeeeea', wash: '#b4c4cc', water: '#c6d6dc', moss: '#e4e3d8', leaf: '#8fa9b2', drift: '#dfe6ea' },
].map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, C(v)])));
const INK = '#5b4c42';

function softDot(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, a]) => g.addColorStop(o, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// A blot of wet paint with an uneven, darker rim.
function blotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'), im = x.createImageData(192, 192);
  for (let i = 0; i < 192 * 192; i++) { const u = i % 192 / 96 - 1, v = Math.floor(i / 192) / 96 - 1, a = Math.atan2(v, u), R = .74 + Math.sin(a * 3 + 1) * .07 + Math.sin(a * 5) * .05 + Math.sin(a * 11 + 2) * .025, d = Math.hypot(u, v) / R; const body = d < 1 ? .42 + .2 * noise(u * 4, v * 4) + .45 * Math.pow(d, 9) : 0, k = Math.min(1, Math.max(0, (1 - d) * 22)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * Math.max(0, body) * k; }
  x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, 2);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 200);
  const glowTex = blotTex(), dotTex = softDot([[0, .9], [.6, .8], [.72, .95], [.8, 0], [1, 0]]);
  const glow = (color, size, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity: op, transparent: true, depthWrite: false })); s.scale.setScalar(size); return s; };
  const mesh = (g, m, parent = scene, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const M = (x, y, z, s = 1, ry = 0, sy = s) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new V3(s, sy, s));

  // ---- the page: everything is drawn to `rt`, then inked. Lines come from depth and colour steps, shade becomes hatching.
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(4, 4) });
  const sheet = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const ink = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { m: { value: rt.texture }, z: { value: rt.depthTexture }, px: { value: new THREE.Vector2() }, k: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D m,z;uniform vec2 px;uniform float k;
      float h(vec2 q){q=fract(q*vec2(.1031,.1030));q+=dot(q,q.yx+33.33);return fract((q.x+q.y)*q.x*43.);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float d(vec2 q){float v=texture2D(z,q).x;return .2*200./(200.+.1-(v*2.-1.)*(200.-.1));}
      vec3 g(vec2 q){return pow(texture2D(m,q).rgb,vec3(.4545));}
      void main(){vec2 s=gl_FragCoord.xy/k; // css pixels, so lines look the same on every screen
        vec2 q=u+px*k*(vec2(n(s*.045),n(s*.045+40.))-.5)*2.2; // an unsteady hand
        vec2 e=px*k*.8;vec3 c=g(q),a=g(q+vec2(e.x,0.)),b=g(q-vec2(e.x,0.)),t=g(q+vec2(0.,e.y)),o=g(q-vec2(0.,e.y));
        float z0=d(q),zz=abs(d(q+vec2(e.x,0.))+d(q-vec2(e.x,0.))-2.*z0)+abs(d(q+vec2(0.,e.y))+d(q-vec2(0.,e.y))-2.*z0);
        float away=smoothstep(26.,40.,z0);float line=(1.-.6*away)*max(smoothstep(.006,.02,zz/z0),smoothstep(.13,.42,length(a-b)+length(t-o)));
        float grain=n(s*.9)*.5+n(s*2.1)*.5,cloud=n(s*.02)*.6+n(s*.06)*.4;
        float mx=max(c.r,max(c.g,c.b)),sat=(mx-min(c.r,min(c.g,c.b)))/max(mx,.01),lum=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(lum),c,1.+.25*smoothstep(.25,.5,sat));c=mix(c,vec3(1.),sat*(cloud-.35)*.32);        // pigment pools and thins
        c*=1.-.07*(grain-.5)*(1.+sat*2.);             // and settles in the paper's tooth
        float shade=smoothstep(.84,.7,lum)*smoothstep(.42,.24,sat); // only grey-ish shade is hatched, never petals
        float hatch=smoothstep(.62,.95,abs(fract((s.x+s.y*.8+n(s*.05)*5.)*.16)*2.-1.));
        c=mix(c,mix(c+.07,c*.8,hatch),shade*.55*(1.-away));
        c=mix(c,mix(vec3(.36,.29,.25),c*.55,smoothstep(.2,.5,sat)),line*(.45+.55*n(s*.35))*(.85-.25*sat));
        gl_FragColor=vec4(c,1.);}` });
  sheet.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink));

  // ---- light
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe6d6c4, 2.35); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xfff4e6, 1.25); moon.position.set(-3.2, 12, -2.2); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -8.5, right: 8.5, top: 9, bottom: -9, near: 1, far: 26 }); moon.shadow.bias = -.002; moon.shadow.normalBias = .03; moon.shadow.radius = 5;
  scene.add(moon);

  // ---- sky, moon, hills
  const pal = Object.fromEntries(Object.entries(PALETTES[0]).map(([k, v]) => [k, v.clone()])); let target = PALETTES[0];
  const time = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: pal.paper }, c: { value: pal.wash } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 a,c;
      float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float y=p.y,w=n(vec2(p.x*4.,y*9.))*.6+n(vec2(p.x*9.+3.,y*21.))*.4;gl_FragColor=vec4(mix(a,c,smoothstep(.62,.1,y+w*.34)*(.45+.5*w)),1.);
        #include <colorspace_fragment>
      }` })); scene.add(sky);
  const moonDisc = new THREE.Group(); moonDisc.position.set(7, 15, -58); scene.add(moonDisc);
  { const d = glow('#e9a24f', 15, .9), e = glow('#e2674a', 11.5, .55); e.material.rotation = 2; moonDisc.add(d, e); }
  const hills = [0, 1, 2].map(k => {
    const g = new THREE.BufferGeometry(), p = [], ix = [], R = 56 - k * 9, n = 90;
    for (let i = 0; i <= n; i++) { const a = -2.2 + i / n * 4.4, h = (1.8 + noise(a * 5 + k * 9, k) * 1.5 + noise(a * 16, k * 3) * .4) * (1.5 - k * .32) + 1; p.push(Math.sin(a) * R, -1.3, -Math.cos(a) * R, Math.sin(a) * R, Math.max(.2, h), -Math.cos(a) * R); if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); scene.add(m); return m;
  });

  // ---- lake
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { g: { value: 1 }, t: time, w: { value: pal.water }, a: { value: pal.paper } },
    vertexShader: 'varying vec3 p;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 p;uniform float t,g;uniform vec3 w,a;
      void main(){vec2 q=p.xz;float far=smoothstep(14.,50.,length(q-cameraPosition.xz));
        float b=sin(q.x*.5+sin(q.y*.4)*1.5)*sin(q.y*.35+q.x*.15);vec3 k=mix(a,w,.55+.35*b);
        float dash=smoothstep(.35,.6,sin(q.x*.9+floor(q.y*1.6)*2.4+t*.12)*sin(q.x*.37+floor(q.y*1.6)*5.1));
        float line=smoothstep(.055,.0,abs(fract(q.y*1.6+sin(q.x*2.2+t*.3)*.05)-.5))*dash*(1.-far);
        k=mix(k,vec3(.3,.25,.21),line*.33);gl_FragColor=vec4(mix(k,a,far*.6),1.);
        #include <colorspace_fragment>
      }` })); lake.position.y = -1.05; scene.add(lake);

  // ---- island
  const mossMat = paint(), grassMat = paint({ side: THREE.FrontSide }), earthMat = paint({ wash: .3 }), leafMat = paint({ wash: .85 }), propMat = paint({ wash: .4 });
  /** One island: small for the 5x7 garden, big for the 7x9 one. */
  let rockG;
  function buildIsland(big) {
  const isle = new THREE.Group(), dx = 0, dz = big ? GAP : 0;
  const A = 3.35 + dx, B0 = 4.1 + dz, B1 = 5.7 + dz; // half width, front depth, back depth
  const out = (x, z) => [x * (1 + dx / 3), z + Math.sign(z) * dz * Math.min(1, Math.abs(z) / 3)]; // move a prop out with the shore
  const edge = a => { const c = Math.cos(a), s = Math.sin(a), b = s < 0 ? B1 : B0, e = 3.4; return Math.pow(Math.pow(Math.abs(c) / A, e) + Math.pow(Math.abs(s) / b, e), -1 / e) * (1 + noise(c * 4, s * 4) * .035); };
  const ground = (x, z) => { const inside = Math.max(Math.abs(x) - 2.6 - dx, z - 3.6 - dz, -z - 3.8 - dz, 0); return noise(x * 1.2, z * 1.2) * .035 + Math.min(1, inside) * .14 + (z < -4 - dz ? (-4 - dz - z) * .16 : 0); };
  { const seg = 96, rings = 26, p = [], c = [], ix = []; const lo = C('#d8cfb8'), hi = C('#ffffff'), k = new THREE.Color();
    for (let r = 0; r <= rings; r++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, t = r / rings, R = edge(a) * t, x = Math.cos(a) * R, z = Math.sin(a) * R; p.push(x, ground(x, z) - Math.pow(t, 14) * .16, z); k.copy(lo).lerp(hi, .8 + noise(x * 2.3, z * 2.3) * .33 + (hash(r * 97 + i % seg) - .5) * .12); k.multiplyScalar(1.05 - Math.pow(t, 8) * .18); c.push(k.r, k.g, k.b); }
    for (let r = 0; r < rings; r++) for (let i = 0; i < seg; i++) { const a = r * (seg + 1) + i, b = a + seg + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, mossMat, isle, false);
    const ep = [], ec = [], ei = [], H = 10, layers = ['#6f9a72', '#a5705c', '#8a5a58', '#9c6a5e', '#6d4757', '#4a3350'].map(C);
    for (let j = 0; j <= H; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, t = j / H, R = edge(a) * (.998 + (j ? .02 : 0) + Math.sin(Math.min(1, t * 5) * Math.PI) * .02 - t * t * .1 + (hash(i % seg * 7 + j * 31) - .5) * .02 * (j ? 1 : 0)), x = Math.cos(a) * R, z = Math.sin(a) * R; ep.push(x, lerp(ground(x, z) - .13, -1.3, t), z); const q = Math.min(4.99, t * 5 + noise(a * 6, t * 3) * .5 + .1), f = Math.max(0, Math.floor(q)); k.copy(layers[f]).lerp(layers[f + 1], Math.max(0, q - f)); ec.push(k.r, k.g, k.b); }
    for (let j = 0; j < H; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ei.push(a, a + 1, b, b, a + 1, b + 1); }
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); e.setAttribute('color', new THREE.Float32BufferAttribute(ec, 3)); e.setIndex(ei); e.computeVertexNormals(); mesh(e, earthMat, isle, false); }

  // ---- trees, cottage, ferns, mushrooms, rocks, lily pads
  const blob = (r, seed) => { const g = new THREE.SphereGeometry(r, 22, 15), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), q = 1 + (Math.sin(v.x * 9 / r * .6 + seed) + Math.sin(v.y * 8 / r * .6 + seed * 2) + Math.sin(v.z * 9 / r * .6)) * .045; p.setXYZ(i, v.x * q, v.y * q * .86, v.z * q); } g.computeVertexNormals(); return tint(g, (x, y, z) => C('#b8a7a0').lerp(C('#ffffff'), Math.min(1, Math.max(0, y / r * .6 + .55 + noise(x * 5 + seed, z * 5) * .14)))); };
  const trunks = [], crowns = [];
  const tree = (x, z, s, seed) => {
    [x, z] = out(x, z);     const y = ground(x, z) - .05, h = 1.5 * s, L = (hash(seed) - .5) * .5, curve = new THREE.CatmullRomCurve3([new V3(x, y, z), new V3(x + L * .6, y + h * .5, z), new V3(x + L * .3, y + h, z)]);
    const g = new THREE.TubeGeometry(curve, 10, .13 * s, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - y) / h, c = curve.getPoint(Math.min(1, Math.max(0, t))), k = 1.35 - t * .8 + Math.pow(Math.max(0, 1 - t * 5), 2); p.setX(i, c.x + (p.getX(i) - c.x) * k); p.setZ(i, c.z + (p.getZ(i) - c.z) * k); } g.computeVertexNormals();
    trunks.push({ geo: tint(g, (a, b) => C('#4b3148').lerp(C('#a97864'), (b - y) / h)) });
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, q = i ? .52 * s : 0; crowns.push({ geo: blob((i ? .5 : .72) * s, seed + i), matrix: M(x + L * .3 + Math.cos(a) * q, y + h + .25 * s + (i % 3) * .2 * s, z + Math.sin(a) * q * .8) }); }
  };
  tree(-2.5, -4.75, 1.15, 1); tree(2.75, -4.6, .95, 5); tree(.6, -5.1, .8, 9); tree(-1.0, -5.25, .62, 13);
  const wood = mesh(merge(trunks), propMat, isle), crown = mesh(merge(crowns), leafMat, isle); crown.receiveShadow = false; isle.userData.trees = [wood, crown];
  { // cottage with lit windows
    const g = isle.userData.house = new THREE.Group(); const [hx, hz] = out(1.62, -4.5); g.position.set(hx, ground(hx, hz) - .03, hz); g.rotation.y = -.25; g.scale.setScalar(.92); isle.add(g);
    const wall = tint(new THREE.CylinderGeometry(.42, .47, .62, 14).translate(0, .31, 0), (x, y) => C('#a08a96').lerp(C('#fff0dc'), y / .62));
    const roofG = new THREE.ConeGeometry(.68, .78, 16, 6), rp = roofG.attributes.position; for (let i = 0; i < rp.count; i++) { const t = (rp.getY(i) + .39) / .78; rp.setX(i, rp.getX(i) * (1 - Math.sin(t * Math.PI) * .22) + t * t * .12); rp.setZ(i, rp.getZ(i) * (1 - Math.sin(t * Math.PI) * .22)); } roofG.computeVertexNormals();
    const roof = tint(roofG, (x, y, z, i) => C('#6d2f5c').lerp(C('#e56a7d'), (y + .39) / .78 * .7 + (i % 2) * .16));
    mesh(merge([{ geo: wall }, { geo: roof, matrix: M(0, .98, 0) }, { geo: tint(new THREE.CylinderGeometry(.06, .07, .34, 8), () => C('#a5705c')), matrix: M(.3, 1.08, -.1) }, { geo: tint(new THREE.BoxGeometry(.2, .36, .06), () => C('#5a3350')), matrix: M(-.12, .18, .44) }]), propMat, g);
    const lit = new THREE.MeshBasicMaterial({ color: '#edb45c' }); for (const [x, y, z, r, a] of [[.2, .36, .425, .075, .42], [-.4, .36, .22, .07, -1.05]]) { const w = mesh(new THREE.CircleGeometry(r, 14), lit, g, false); w.position.set(x, y, z); w.rotation.y = a;  }
  }
  const props = [], leaves = [];
  const fern = part => petal({ len: part, wid: .055, curl: -1.1, fat: .7, tip: .8, cup: .3, colors: ['#1f6a52', '#48ad78', '#b0eda0'] });
  const f1 = fern(.5); for (const [x, z, s] of [[-2.98, -3.4, .9], [3, 3.45, .9], [-3.05, 2.9, .7], [-.2, -4.35, .7]].map(([x, z, s]) => [...out(x, z), s])) for (let i = 0; i < 9; i++) leaves.push({ geo: f1, matrix: M(x, ground(x, z), z, s * (.8 + hash(i + x) * .4)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.95 + hash(i * 3 + z) * .4, i * .7, 0, 'YXZ'))) });
  mesh(merge(leaves), propMat, isle);
  const cap = tint(new THREE.SphereGeometry(.13, 14, 8, 0, 7, 0, 1.7).scale(1, .75, 1), (x, y, z) => C('#7a4fd0').lerp(C('#8ff0ff'), y / .1)), stalk = tint(new THREE.CylinderGeometry(.028, .042, .2, 8).translate(0, .1, 0), () => C('#efe6ff'));
  const shrooms = [[3.02, 1.2, .9], [3.1, 1.5, .6], [-3.05, -1.2, .8]].map(([x, z, s]) => [...out(x, z), s]);
  for (const [x, z, s] of shrooms) { const y = ground(x, z); props.push({ geo: stalk, matrix: M(x, y, z, s) }, { geo: cap, matrix: M(x, y + .19 * s, z, s) }); }
  rockG ??= (() => { const g = new THREE.SphereGeometry(.3, 16, 11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), q = 1 + noise(v.x * 9, v.z * 9 + v.y * 6) * .16; p.setXYZ(i, v.x * q * 1.1, v.y * q * .8, v.z * q); } g.computeVertexNormals(); return tint(g, (x, y, z) => y > .1 + noise(x * 12, z * 12) * .05 ? C('#7fbf87') : C('#544e74').lerp(C('#aaa6c6'), y / .5 + .55)); })();
  for (const [x, z, s] of [[-2.9, 3.75, .8], [2.6, 3.9, .7], [3, -1.6, .5], [-3.6, 4.7, .9], [3.9, 3.9, 1.1], [4.2, -2, .8], [-4.1, -.8, .7]].map(([x, z, s]) => [...out(x, z), s])) props.push({ geo: rockG, matrix: M(x, Math.abs(x) > 3.4 + dx || z > 4.2 + dz ? -1 : ground(x, z), z, s, x) });
  mesh(merge(props), propMat, isle);
  const pads = []; const padG = tint(new THREE.CircleGeometry(.4, 20, .3, 5.8).rotateX(-Math.PI / 2), (x, y, z) => C('#1d6b56').lerp(C('#7fd594'), Math.hypot(x, z) / .4));
  for (let i = 0; i < 9; i++) { const a = hash(i) * 6.28, r = 1.2 + hash(i + 50) * .7, x = Math.cos(a) * (3.9 + dx) * r, z = Math.sin(a) * (5.2 + dz) * r; pads.push({ geo: padG, matrix: M(x, -1.03, z, .5 + hash(i + 9) * .8, i) }); }
  mesh(merge(pads), propMat, isle, false);
  for (const [x, z, s] of [[-4.2, 1.6, .8], [4.3, -5, .8]].map(([x, z, s]) => [...out(x, z), s])) { const l = bakedFlower('lotus'); l.position.set(x, -1.04, z); l.scale.setScalar(s); l.castShadow = false; isle.add(l); }
  { // grass
    const b = petal({ len: .2, wid: .014, curl: .35, cup: 0, U: 2, V: 4, colors: ['#a59a80', '#c4b998'] }), tuft = merge([0, 1, 2, 3].map(i => ({ geo: b, matrix: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-1.15 + i * .12, i * 1.7, 0, 'YXZ')) }))), spots = [];
    for (let i = 0; spots.length < (big ? 130 : 100) && i < 9000; i++) { const x = (hash(i) - .5) * A * 2.1, z = (hash(i + 9000) - .5) * B1 * 2; if (Math.hypot(x, z) > edge(Math.atan2(z, x)) * .96) continue; const cx = Math.round(x / GAP) * GAP, cz = Math.round(z / GAP) * GAP; if (Math.abs(x) < 2.6 + dx && Math.abs(z) < 3.7 + dz && (Math.hypot(x - cx, z - cz) < .4 || hash(i + 99) < .75)) continue; spots.push([x, z, i]); }
    const nn = tuft.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); // light grass like the ground it stands on
    const g = new THREE.InstancedMesh(tuft, grassMat, spots.length); spots.forEach(([x, z, i], k) => g.setMatrixAt(k, M(x, ground(x, z) - .01, z, .6 + hash(i + 3) * .7, i))); g.receiveShadow = true; g.frustumCulled = false; isle.add(g);
  }
  return isle;
  }
  const quietCap = tint(new THREE.SphereGeometry(.13, 14, 8, 0, 7, 0, 1.7).scale(1, .75, 1), (x, y) => C('#4a78b8').lerp(C('#b4d4f0'), y / .1)), quietStalk = tint(new THREE.CylinderGeometry(.028, .042, .2, 8).translate(0, .1, 0), () => C('#eef2f4'));
  const isles = {}; let big = false, growing = false, isle;
  function setBoard(b, animate) {
    if (isle && big === b) return;
    if (isle) scene.remove(isle);
    big = b; isle = isles[b] ??= buildIsland(b); scene.add(isle); const from = shot.play; lake.material.uniforms.g.value = b ? 1.12 : 1; lastOrbs = ''; frame(); dress();
    if (!animate || calm) { isle.scale.setScalar(1); return; }
    growing = true; anim(1.5, t => { const to = shot.goal; if (t === 1) growing = false; const k = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; shot.play = { p: from.p.clone().lerp(to.p, k), l: to.l, oy: lerp(from.oy, to.oy, k) }; isle.scale.set(lerp(.8, 1, ease(t)), 1, lerp(.8, 1, ease(t))); });
  }

  // ---- each campaign island has its own landmarks
  let themeNo = 0, themeG = null; const themes = {};
  const seaMat = paint({ wash: .8 }), solid = (g, lo, hi, top = 1) => tint(g, (x, y) => C(lo).lerp(C(hi), Math.min(1, Math.max(0, y / top))));
  function makeTheme(i) {
    const g = new THREE.Group(), L = [], put = (geo, x, y, z, s = 1, ry = 0, sy = s) => L.push({ geo, matrix: M(x, y, z, s, ry, sy) });
    const tubeOf = (pts, r, lo, hi) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), 24, r, 8), () => C(lo).lerp(C(hi), .5));
    if (i === 1) for (const [a, b, h, z] of [[-2.9, -.2, 1.5, -6], [.1, 2.9, 1.2, -5.8]]) { // axon arches wrapped in myelin
      const c = new THREE.CatmullRomCurve3([[a, 0, z], [a + .3, h, z], [b - .3, h, z], [b, 0, z]].map(p => new V3(...p))); L.push({ geo: tint(new THREE.TubeGeometry(c, 40, .07, 8), () => C('#8a6cc4')) });
      for (let k = 0; k < 7; k++) { const part = new THREE.CatmullRomCurve3([.03, .065, .1].map(d => c.getPoint(k / 7 + d))); L.push({ geo: tint(new THREE.TubeGeometry(part, 6, .17, 10), () => C('#f6ecd6')) }); }
    }
    if (i === 2) for (let k = 0; k < 13; k++) { const a = hash(k + 3) * 6.28, r = 1.14 + hash(k + 40) * .5; put(rockG, Math.cos(a) * 3.6 * r, -1, Math.sin(a) * 6 * r, 1 + hash(k) * 1.6, k, 1.4 + hash(k + 7) * 2.4); }
    if (i === 2) for (const [x, z, s] of [[-2.2, -6, 2.2], [0, -6.3, 1.5], [2.3, -6, 2.6]]) put(rockG, x, .15, z, s, x, s * 1.6);
    if (i === 3) for (let k = 0; k < 17; k++) { // corals
      const back = k < 6, a = hash(k + 5) * 6.28, x = back ? -2.8 + k * 1.1 : Math.cos(a) * 4.1, z = back ? -5.9 - hash(k) * .5 : Math.sin(a) * 6.8, col = ['#e8785a', '#f0a090', '#d8628a', '#e9a24f'][k % 4], s = back ? 1.2 : .9;
      for (let j = 0; j < 5; j++) { const w = (j - 2) * .16; put(tubeOf([[0, 0, 0], [w, .35, (j % 2) * .1], [w * 2.2, .75 + hash(k * 9 + j) * .35, (j % 3 - 1) * .16]], .055, col, '#fff0e4'), x, back ? .1 : -1.05, z, s, k); }
    }
    if (i === 4) for (const [x, z, s] of [[-2.7, -5.8, 2], [-1.4, -6.4, 2.6], [.3, -6, 1.5], [1.5, -6.3, 2.3], [2.7, -5.7, 1.7], [-4.2, 2, 1.6], [4.2, 0, 1.8]]) { const y = Math.abs(x) > 3.4 ? -1.05 : .1; put(quietStalk, x, y, z, s * 1.6); put(quietCap, x, y + .32 * s, z, s * 1.9); }
    if (i === 5) { const d = solid(new THREE.SphereGeometry(1, 24, 12), '#e0a860', '#fbe3b0'); for (const [x, z, s, h] of [[-2, -6.2, 1.5, .8], [.6, -6.6, 1.7, 1.1], [2.6, -6, 1.1, .7], [-4.6, -2, 1.1, .5], [4.7, 2.5, 1.2, .5]]) put(d, x, Math.abs(x) > 3.4 ? -1.1 : 0, z, s, 0, h);
      const c = solid(new THREE.CapsuleGeometry(.12, .7, 6, 10).translate(0, .45, 0), '#7d9a5c', '#b9cc8a'), arm = solid(new THREE.CapsuleGeometry(.075, .26, 6, 8).translate(0, .2, 0), '#7d9a5c', '#b9cc8a', .4); for (const [x, z, s] of [[-2.9, -5.1, 1.1], [-.6, -5.7, 1.3], [1.9, -5.4, 1]]) { put(c, x, .1, z, s); put(arm, x + .22 * s, .5 * s, z, s); put(arm, x - .2 * s, .36 * s, z, s); } }
    if (i === 6) { const cone = solid(new THREE.ConeGeometry(.55, 1.2, 12, 3).translate(0, 1, 0), '#7f7f3e', '#c9c486', 1.6), stem = solid(new THREE.CylinderGeometry(.07, .1, .6, 7).translate(0, .2, 0), '#6d4a34', '#a97864'); for (const [x, z, s] of [[-3, -5.5, 1], [-1.9, -6.2, 1.4], [-.4, -6.4, 1.1], [.9, -6.2, 1.5], [2, -6.4, 1], [3, -5.6, 1.2]]) { put(cone, x, .1, z, s); put(stem, x, .1, z, s); put(cone, x, .1 + .55 * s, z, s * .72); } }
    if (i === 7) { // lighthouse, a jetty and little boats
      put(solid(new THREE.CylinderGeometry(.24, .4, 1.9, 16, 5).translate(0, .95, 0), '#e8ded0', '#ffffff', 1.9), 2.75, .1, -5.1, .8); for (const y of [.45, 1.1]) put(solid(new THREE.CylinderGeometry(.345 - y * .06, .37 - y * .06, .28, 16), '#cf6a5a', '#cf6a5a'), 2.75, .1 + y * .8, -5.1, .8); put(solid(new THREE.ConeGeometry(.34, .36, 16), '#b85a4c', '#e08a78', .2), 2.75, 2.02, -5.1, .8);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .28, 12), new THREE.MeshBasicMaterial({ color: '#f3c25c' })); lamp.position.set(2.75, 1.73, -5.1); lamp.scale.setScalar(.8); g.add(lamp);
      const hull = solid(new THREE.SphereGeometry(.5, 16, 8, 0, 7, Math.PI / 2, Math.PI / 2).scale(1, .5, .45).translate(0, .25, 0), '#8a6a58', '#c9a88c', .3), mast = solid(new THREE.CylinderGeometry(.02, .02, 1, 5).translate(0, .7, 0), '#6d4a34', '#6d4a34'), sail = solid(new THREE.ConeGeometry(.32, .8, 3).scale(1, 1, .1).translate(.05, .85, 0), '#e6ddd0', '#ffffff'); for (const [x, z, r] of [[-4.6, 2.6, .5], [4.6, -2.6, -.4], [-1.9, -7.6, .2]]) for (const q of [hull, mast, sail]) put(q, x, -1.05, z, 1, r);
      g.userData.fog = [0, 1, 2, 3, 4, 5].map(k => { const f = glow('#ffffff', 4.4, .5); f.material.rotation = k; f.position.set(0, 1.1, -5 + k * 2); g.add(f); return f; });
    }
    if (L.length) mesh(merge(L.map(({ geo, matrix }) => ({ geo, matrix }))), seaMat, g); return g;
  }
  function dress() {
    if (themeG) scene.remove(themeG); themeG = themeNo ? themes[themeNo] ??= makeTheme(themeNo) : null; if (themeG) scene.add(themeG);
    if (isle) { isle.userData.trees.forEach(t => { t.visible = !themeNo; }); isle.userData.house.visible = !themeNo; }
  }
  const setTheme = i => { themeNo = i; lastOrbs = ''; dress(); };

  // ---- neurons
  const spots = new THREE.InstancedMesh(tint(new THREE.SphereGeometry(.15, 18, 9, 0, 7, 0, 1.6).scale(1, .35, 1), () => C('#fffaf0')), new THREE.MeshLambertMaterial({ color: '#fffaf0' }), N), orbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.06, 12, 9), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  spots.receiveShadow = true; scene.add(spots, orbs);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .35, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, depthTest: false })); ring.renderOrder = 5; ring.visible = false; scene.add(ring);

  // ---- roots
  const curves = {}, curve = k => curves[k] ??= (() => { const [a, b] = k.split('-').map(Number), p = at(a, .07), q = at(b, .07), d = q.clone().sub(p), s = new V3(-d.z, 0, d.x).normalize(), w = (hash(a * 31 + b) - .5) * .3; return new THREE.CatmullRomCurve3([p, p.clone().addScaledVector(d, .3).addScaledVector(s, w).setY(.12), p.clone().addScaledVector(d, .7).addScaledVector(s, -w * .8).setY(.11), q]); })();
  const HUE = { daisy: '#b9a6e0', poppy: '#ee8a4a', bluebell: '#86a5e6', dandelion: '#ecc95e', rose: '#e46a85', lotus: '#eba3c6', starlily: '#7cc9bd', iris: '#a48fdc', aster: '#8495d8', twin: '#eda3b6', hush: '#a9c4d4', dahlia: '#e06a94', plum: '#efb9c5', forget: '#86b2e6' }, BUD = 1.5, HEART = 1.35, OLD = .85;
  const RAD = [0, .034, .062, .098], tubes = {}, tube = (k, r) => tubes[k + r] ??= new THREE.TubeGeometry(curve(k), 16, r, 7);
  // Roots are ink; idle ones fade like old pencil. New ones are sage, and the aimed spark is a wet coral stroke.
  const rootMats = [1, 2, 3].flatMap(l => [0, 1].map(idle => new THREE.MeshLambertMaterial({ color: idle ? '#c9b8a2' : ['#97816c', '#7f6957', '#6a5547'][l - 1] })));
  const restMat = new THREE.MeshLambertMaterial({ color: '#8fb2c4' }), sheathMat = new THREE.MeshLambertMaterial({ color: '#f6ecd6' }), sheaths = {};
  /** Myelin: three pale wraps with gaps between them. */
  const sheath = k => sheaths[k] ??= [.06, .38, .7].map(a => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .12, .24].map(d => curve(k).getPoint(a + d))), 8, .135, 9));
  const arcDot = new THREE.SphereGeometry(.045, 8, 6), arcMat = new THREE.MeshBasicMaterial({ color: '#8a5fb0' }), arcG = new THREE.Group(); scene.add(arcG);
  const newMat = new THREE.MeshLambertMaterial({ color: '#86ab7c' });
  const flow = new THREE.ShaderMaterial({ uniforms: { t: time }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float t;void main(){float d=fract(u.x*2.-t*1.4),k=smoothstep(.4,1.,d)*smoothstep(1.,.95,d);gl_FragColor=vec4(mix(vec3(.75,.12,.07),vec3(.95,.5,.22),k),1.);
      #include <colorspace_fragment>
    }` });
  const flowBack = flow.clone(); flowBack.uniforms = { t: { get value() { return -time.value; } } };
  const budLeaf = petal({ len: .17, wid: .045, curl: -.6, colors: ['#1f6a52', '#5cc08a', '#c4f5b0'] });

  // ---- live things
  const links = new Map(), buds = new Map(), stones = new Map(), dews = new Map(), grown = new Map(), hearts = new Map(), caps = new Map(), routeG = new THREE.Group(); scene.add(routeG);
  const anims = new Set();
  const anim = (dur, fn) => new Promise(ok => { const a = { t: 0, dur, fn, ok }; anims.add(a); fn(0); });
  const pop = (o, s = 1) => anim(.55, t => o.scale.setScalar(Math.max(.001, back(t) * s)));

  // ---- particles
  const PN = 260, pp = new Float32Array(PN * 3).fill(-50), pc = new Float32Array(PN * 3), pv = [...Array(PN)].map(() => ({ v: new V3(), life: 0, g: 0 })); let pi = 0;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const parts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .17, map: dotTex, vertexColors: true, transparent: true, depthWrite: false })); parts.frustumCulled = false; scene.add(parts);
  const burst = (p, color, n = 16, sp = 1.8, g = 2.4) => { if (calm) n = Math.min(n, 8); const c = C(color); for (let i = 0; i < n; i++) { const q = pv[pi], a = Math.random() * 6.28, u = Math.random(); q.v.set(Math.cos(a) * sp * u, sp * (.6 + Math.random() * .8), Math.sin(a) * sp * u); q.life = q.max = .6 + Math.random() * .6; q.g = g; q.c = c; p.toArray(pp, pi * 3); pi = (pi + 1) % PN; } };
  const DN = 26, dp = new Float32Array(DN * 3), dg = new THREE.BufferGeometry(); for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - .5) * 11; dp[i * 3 + 1] = Math.random() * 5; dp[i * 3 + 2] = (Math.random() - .5) * 13; } dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const drift = new THREE.Points(dg, new THREE.PointsMaterial({ size: .1, map: dotTex, transparent: true, opacity: .8, depthWrite: false })); drift.frustumCulled = false; scene.add(drift); let season = 0;

  const orb = new THREE.Group(); orb.add(new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), new THREE.MeshBasicMaterial({ color: '#d9573f' })), glow('#e8784a', 1.1, .8)); orb.visible = false; scene.add(orb);
  const moth = new THREE.Group(); { const w = petal({ len: .4, wid: .16, cup: .1, fat: .55, colors: ['#d8c06a', '#7fb59a', '#bfe0cc'] }); for (const s of [1, -1]) { const g = new THREE.Group(), m = mesh(w, propMat, g, false); m.rotation.y = s * 1.35; g.userData.s = s; moth.add(g); } moth.add(glow('#9fcfb8', 1.1, .5)); moth.visible = false; scene.add(moth); }

  const keep = (map, ids, make, drop = o => scene.remove(o)) => { for (const [k, o] of map) if (!ids.has(k)) { map.delete(k); drop(o); } for (const k of ids) if (!map.has(k)) { const o = make(k); map.set(k, o); scene.add(o); } };
  let lastOrbs = '';
  function sync(S, ui = {}) {
    setBoard(!!S.big, true);
    const inRoute = {}; S.path.forEach((n, i) => { if (i) inRoute[Math.min(S.path[i - 1], n) + '-' + Math.max(S.path[i - 1], n)] = S.path[i - 1] < n; });
    for (const [k, o] of links) if (!S.links[k]) { links.delete(k); scene.remove(o); }
    for (const k in S.links) {
      const e = S.links[k], isNew = S.added.includes(k), rest = isTired(S, k), wrap = S.rule === 'myelin' && e.l === 3, sig = [e.l, !!e.idle, isNew, rest, wrap].join(); let o = links.get(k);
      if (o?.userData.sig === sig) continue;
      const g = tube(k, RAD[e.l]), m = isNew ? newMat : rest ? restMat : rootMats[(e.l - 1) * 2 + (e.idle ? 1 : 0)];
      if (!o) { o = new THREE.Group(); o.userData.m = mesh(g, m, o); scene.add(o); links.set(k, o); if (isNew && !calm) { const own = o.userData.m.geometry = g.clone(), n = g.index.count; anim(.35, t => own.setDrawRange(0, Math.floor(n * ease(t) / 6) * 6)); burst(at(+k.split('-')[1], .1), '#86ab7c', 5, .8); } }
      else { o.userData.m.geometry = g; o.userData.m.material = m; }
      while (o.children.length > 1) o.remove(o.children[1]);
      if (wrap) for (const g of sheath(k)) mesh(g, sheathMat, o);
      else if (e.l > 1) for (let i = 0; i < (e.l - 1) * 2; i++) { const l = mesh(budLeaf, propMat, o, false), t = .25 + i * (.5 / Math.max(1, (e.l - 1) * 2 - 1)); l.position.copy(curve(k).getPoint(t)); l.position.y += RAD[e.l] * .5; l.rotation.set(-.5, i * 2.7 + hash(i + k.length), 0, 'YXZ'); }
      o.userData.sig = sig;
    }
    routeG.clear(); for (const k in inRoute) routeG.add(new THREE.Mesh(tube(k, RAD[S.links[k].l] + .028), inRoute[k] ? flow : flowBack));
    keep(buds, new Set(S.buds.map(b => b.id)), id => { const b = S.buds.find(b => b.id === id), f = new Flower(b.type), o = f.root; o.userData = { f, n: b.n, type: b.type }; o.position.copy(at(b.n, .06)); o.rotation.y = hash(id) * 6; f.setOpen(b.type === 'rose' && b.need < 2 ? .35 : .06); const g = glow(C(HUE[b.type]), 1.05, .6); g.position.y = f.head.position.y + .08; g.material.rotation = id; g.material.depthTest = false; o.add(g); o.userData.glow = g; o.scale.setScalar(BUD); if (!calm) pop(o, BUD); return o; });
    keep(grown, new Set(S.grown.map((g, i) => S.grown.findLastIndex(x => x.n === g.n) === i ? g.n + ':' + g.type : null).filter(Boolean)), id => { const [n, type] = id.split(':'), o = bakedFlower(type); o.position.copy(at(+n, .03)); o.position.x += (hash(+n) > .5 ? .34 : -.34); o.position.z -= .3; o.rotation.y = hash(+n + 5) * 6; o.scale.setScalar(OLD); if (!calm) pop(o, OLD); return o; });
    keep(stones, new Set(S.stones), n => { const o = new THREE.Mesh(rockG, propMat); o.castShadow = o.receiveShadow = true; o.position.copy(at(n, .1)); o.rotation.y = n; if (!calm) pop(o, 1.25); o.scale.setScalar(1.25); return o; });
    keep(dews, new Set(S.dew), n => { const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 12), new THREE.MeshPhongMaterial({ color: '#6fb3cf', emissive: '#1f4a5c', shininess: 90, specular: '#fff' })), glow('#8cc4da', .8, .55)); o.position.copy(at(n, .3)); return o; });
    keep(hearts, new Set(S.hearts), n => { const f = new Flower('heart'), o = f.root; f.setOpen(.85); f.head.add(Object.assign(glow('#f0a45a', 1.6, .6), {})); f.head.children.at(-1).position.y = .2; f.head.children.at(-1).material.depthTest = false; o.position.copy(at(n, .05)); o.userData.f = f; o.scale.setScalar(HEART); if (!calm) pop(o, HEART); return o; });
    for (const b of S.buds) buds.get(b.id).visible = !hidden(S, b);
    keep(caps, new Set(S.quiet || []), n => { const o = new THREE.Group(); mesh(quietStalk, seaMat, o); mesh(quietCap, seaMat, o).position.y = .19; o.position.copy(at(n, .02)); return o; });
    for (const [n, o] of caps) { const up = quietAwake(S, n); o.scale.set(up ? 2.3 : 1.7, up ? 2.3 : .8, up ? 2.3 : 1.7); }
    arcG.clear(); for (const b of S.buds) { const o = b.pair && S.buds.find(o => o.pair === b.pair && o.id > b.id); if (o) for (let i = 1; i < 14; i++) { const t = i / 14, d = new THREE.Mesh(arcDot, arcMat); d.position.copy(at(b.n, .5)).lerp(at(o.n, .5), t); d.position.y += Math.sin(t * Math.PI) * .7; arcG.add(d); } }
    const sel = ui.sel ?? (S.path.length > 1 ? S.path[S.path.length - 1] : null); ring.visible = sel != null && !ui.busy; if (sel != null) ring.position.copy(at(sel, .16)); ring.material.color.set(ui.sel == null ? '#d9573f' : '#5f8a5a');
    const mark = JSON.stringify([S.big, S.path, S.stones, S.hearts, S.buds.map(b => hidden(S, b) ? -1 : b.n), S.dew, Object.keys(S.links)]);
    if (mark !== lastOrbs) { lastOrbs = mark; const joined = new Set(Object.keys(S.links).flatMap(k => k.split('-').map(Number)));
      for (let n = 0; n < N; n++) { const live = inPlay(S, n), hide = !live || S.stones.includes(n) || S.hearts.includes(n), full = hide || S.quiet?.includes(n) || S.buds.some(b => b.n === n && !hidden(S, b)) || S.dew.includes(n), p = at(n); spots.setMatrixAt(n, M(p.x, .01, p.z, hide ? .001 : 1)); orbs.setMatrixAt(n, M(p.x, .08, p.z, full || !joined.has(n) ? .001 : 1.1)); orbs.setColorAt(n, C(S.path.includes(n) ? '#d9573f' : INK)); }
      spots.instanceMatrix.needsUpdate = orbs.instanceMatrix.needsUpdate = orbs.instanceColor.needsUpdate = true; }
  }

  async function bloom(o, big) {
    o.visible = true; arcG.clear(); const { f, n, type } = o.userData, p = at(n, .06 + f.head.position.y * BUD); const col = HUE[type];
    burst(p, col, 18 + big * 8, 2 + big * .3); if (type === 'dandelion') burst(p, '#d9b65a', 20, 1.4, .2);
    await anim(.6, t => { f.setOpen(.06 + .94 * Math.min(1.08, back(t))); o.scale.setScalar(BUD * (1 + Math.sin(t * Math.PI) * .3)); o.userData.glow.material.opacity = .6 + Math.sin(t * Math.PI) * .35; o.userData.glow.scale.setScalar(1.05 + ease(t) * .8); });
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
        await anim(calm ? .06 : .15, t => { orb.position.copy(c.getPoint(up ? t : 1 - t)); orb.position.y += .12; if (!calm && Math.random() < .7) burst(orb.position, '#e8784a', 1, .5, 1); });
        on('step', i);
        if (ev.dew.includes(b)) { const d = dews.get(b); if (d) { burst(at(b, .3), '#7fbfd8', 14); scene.remove(d); dews.delete(b); } on('dew'); }
        if (ev.quiet?.includes(b)) { burst(at(b, .4), '#8fb8e0', 16, 1.2, .4); on('dew'); }
        const f = ev.blooms.find(x => x.n === b), h = ev.hits.find(x => x.n === b), o = byNode(b);
        if (f && o) { on('bloom', f); waits.push(bloom(o, f.mult)); await anim(.16, () => { }); }
        if (h && o) { on('hit', h); burst(at(b, .5), '#e46a85', 10); waits.push(anim(.4, t => o.userData.f.setOpen(.06 + .29 * ease(t)))); }
      }
      orb.visible = false; burst(orb.position, '#e8784a', 8, 1);
    }
    if (ev.moth != null) { const o = byNode(ev.moth), q = at(ev.moth, .9); moth.visible = true; await anim(1.1, t => { moth.position.set(q.x + (1 - ease(t)) * 4, q.y + 2 * (1 - t) + Math.sin(t * 14) * .15, q.z - (1 - ease(t)) * 3); }); on('bloom', ev.blooms.find(b => b.n === ev.moth)); if (o) waits.push(bloom(o, 1)); anim(.9, t => { moth.position.set(q.x - t * 4, q.y + t * 3, q.z - t * 2); if (t === 1) moth.visible = false; }); }
    await Promise.all(waits);
    if (ev.wilts.length) { on('wilt', ev.wilts); await Promise.all(ev.wilts.map(w => { const o = buds.get(w.id); if (!o) return; burst(at(w.n, .4), '#a8998a', 8, .7, 3); return anim(.65, t => { o.rotation.z = t * 1.1; o.scale.setScalar(BUD * (1 - t * .55)); o.userData.glow.material.opacity = .5 * (1 - t); }); })); }
  }

  // ---- camera: `play` frames the board between the top bar and the controls; `title` looks across the lake
  let W0 = 1, H0 = 1, pad = { top: 90, bottom: 220 }, view = 'title', mix = 1; const shot = { title: null, play: null };
  function frame() {
    const c = new THREE.PerspectiveCamera(36, W0 / H0, .1, 200), dir = new V3(0, Math.sin(.97), Math.cos(.97)), pts = []; const hx = 2 * GAP + .46, hz = (big ? 4 : 3) * GAP; for (const x of [-hx, hx]) pts.push(new V3(x, 1.55, -hz), new V3(x, 0, -hz), new V3(x, 0, hz + .3)); // 1.55: room for the back row's flowers
    let lo = 5, hi = 60, off = 0;
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; c.position.copy(dir).multiplyScalar(d); c.lookAt(0, 0, 0); c.updateMatrixWorld(); let mx = 0, y0 = 9, y1 = -9; for (const p of pts) { const q = p.clone().project(c); mx = Math.max(mx, Math.abs(q.x)); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } const fit = mx < .97 && (y1 - y0) / 2 * H0 < H0 - pad.top - pad.bottom - 30; off = (y0 + y1) / 2 * H0 / 2; if (fit) hi = d; else lo = d; }
    const wantY = (pad.top + 30 + (H0 - pad.bottom)) / 2, haveY = H0 / 2 - off;
    shot.goal = { p: dir.clone().multiplyScalar(hi), l: new V3(0, 0, 0), oy: haveY - wantY }; if (!growing) shot.play = shot.goal;
    const wide = W0 / H0 > 1; moonDisc.position.x = wide ? 22 : 7; shot.title = { p: new V3(wide ? -3 : -1.6, 2.6, wide ? 13 : 17.5), l: new V3(0, wide ? 1.6 : 3.1, -4), oy: 0 };
  }
  function resize(p) { if (p) pad = p; W0 = canvas.clientWidth || 1; H0 = canvas.clientHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(W0, H0, false); rt.setSize(Math.round(W0 * ratio), Math.round(H0 * ratio)); ink.uniforms.px.value.set(1 / rt.width, 1 / rt.height); ink.uniforms.k.value = ratio; cam.aspect = W0 / H0; frame(); }
  const setView = v => { if (v === view) return; view = v; const from = mix, to = v === 'title' ? 1 : 0; anim(calm ? .01 : 1.6, t => { mix = lerp(from, to, t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); }); };

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new V3(0, 1, 0), -.12), hit = new V3();
  /** Board node under a screen point, or -1. Drags use a tighter radius so diagonals are easy. */
  function pick(x, y, r = .6) {
    const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), cam);
    if (!ray.ray.intersectPlane(plane, hit)) return -1;
    const c = Math.round(hit.x / GAP) + 3, w = Math.round(hit.z / GAP) + 4, m = big ? 0 : 1; if (c < 1 || c >= W - 1 || w < m || w >= H - m) return -1;
    const n = w * W + c; return Math.hypot(hit.x - at(n).x, hit.z - at(n).z) / GAP < r ? n : -1;
  }
  const project = (n, y = 1.05) => { const p = at(n, y).project(cam); return [(p.x + 1) / 2 * W0, (1 - p.y) / 2 * H0]; };
  const budTop = id => { const o = buds.get(id); return o ? project(o.userData.n, o.userData.f.head.position.y * BUD + .62) : null; };

  /** The bud, flower, dewdrop or stone drawn under a screen point (flowers stand taller than their spot). */
  function thingAt(x, y) {
    const b = canvas.getBoundingClientRect(); x -= b.left; y -= b.top; let best = null, bd = 30;
    const near = (o, h, info) => { const p = o.position.clone(); p.y += h; p.project(cam); const sx = (p.x + 1) / 2 * W0, sy = (1 - p.y) / 2 * H0, d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = { ...info, x: sx, y: sy }; } };
    for (const [n, o] of caps) near(o, .4, { kind: 'quiet', n });
    for (const [id, o] of buds) { if (!o.visible) continue; const i = { kind: 'bud', id, n: o.userData.n, type: o.userData.type }; near(o, o.userData.f.head.position.y * BUD, i); near(o, 0, i); }
    for (const [id, o] of grown) { const [n, type] = id.split(':'); near(o, .3, { kind: 'grown', n: +n, type }); }
    for (const [n, o] of dews) near(o, 0, { kind: 'dew', n }); for (const [n, o] of stones) near(o, .15, { kind: 'stone', n }); for (const [n, o] of hearts) near(o, .1, { kind: 'heart', n });
    return best;
  }

  function setSeason(i, now) { season = i < 4 ? i : 0; target = PALETTES[i]; if (now) for (const k in pal) pal[k].copy(target[k]); }
  let last = 0, slow = 0, seen = 0, lite = null; const cbs = [];
  function tick(ms) {
    requestAnimationFrame(tick); if (document.hidden) { last = ms; return; }
    const raw = (ms - last) / 1000, dt = Math.min(.1, raw); last = ms; time.value += calm ? dt * .2 : dt; const t = time.value;
    // Step quality down once or twice on phones that can't hold the frame rate.
    if (++seen > 40 && raw < .3) { slow = slow * .95 + raw * .05; if (slow > .03 && seen > 120) { seen = 0; slow = 0; lite?.(); if (ratio > 1.25) { ratio = 1.25; resize(); } else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; moon.castShadow = false; } } }
    for (const a of anims) { a.t = Math.min(1, a.t + dt / a.dur); a.fn(a.t); if (a.t >= 1) { anims.delete(a); a.ok(); } }
    for (const k in pal) pal[k].lerp(target[k], Math.min(1, dt * 1.5));
    mossMat.color.copy(pal.moss); grassMat.color.setScalar(1); leafMat.color.copy(pal.leaf); drift.material.color.copy(pal.drift); hills.forEach((h, i) => h.material.color.copy(pal.wash).lerp(pal.paper, .62 - i * .24));
    for (const [id, o] of buds) { o.userData.f.head.rotation.z = Math.sin(t * 1.4 + id) * .05; o.userData.f.head.rotation.x = .16 + Math.sin(t * 1.1 + id * 2) * .04; }
    for (const [, o] of hearts) { o.userData.f.setOpen(.82 + Math.sin(t * 2) * .1); o.userData.f.head.children.at(-1).scale.setScalar(1.6 + Math.sin(t * 2) * .07); }
    for (const [n, o] of dews) o.position.y = .3 + Math.sin(t * 2 + n) * .04;
    themeG?.userData.fog?.forEach((f, k) => { f.position.x = Math.sin(t * .13 + k * 2.1) * 2.6; });
    ring.scale.setScalar(1 + Math.sin(t * 5) * .07);
    if (moth.visible) moth.children.forEach(g => g.userData.s && (g.rotation.z = g.userData.s * (.2 + Math.sin(t * 22) * .7)));
    for (let i = 0; i < PN; i++) { const q = pv[i]; if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) { pp[i * 3 + 1] = -50; continue; } q.v.y -= q.g * dt; pp[i * 3] += q.v.x * dt; pp[i * 3 + 1] += q.v.y * dt; pp[i * 3 + 2] += q.v.z * dt; const k = Math.pow(1 - q.life / q.max, 3), a = pal.moss; pc[i * 3] = lerp(q.c.r, a.r, k); pc[i * 3 + 1] = lerp(q.c.g, a.g, k); pc[i * 3 + 2] = lerp(q.c.b, a.b, k); }
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
    const fly = season === 1; for (let i = 0; i < DN; i++) { dp[i * 3] += (Math.sin(t * .7 + i) * .25 + (fly ? 0 : .12)) * dt; dp[i * 3 + 1] += (fly ? Math.sin(t * .9 + i * 2) * .25 : -.32 - hash(i) * .2) * dt; if (dp[i * 3 + 1] < -.9) { dp[i * 3 + 1] = 5; dp[i * 3] = (Math.random() - .5) * 11; } } dg.attributes.position.needsUpdate = true;
    const a = shot.play, b = shot.title, sway = calm ? 0 : 1; cam.position.lerpVectors(a.p, b.p, mix); cam.position.x += Math.sin(t * .22) * lerp(0, .9, mix) * sway; cam.position.y += Math.sin(t * .31) * .06 * mix * sway; cam.fov = lerp(36, W0 > H0 ? 40 : 46, mix); cam.lookAt(new V3().lerpVectors(a.l, b.l, mix)); cam.setViewOffset(W0, H0, 0, lerp(a.oy, b.oy, mix), W0, H0); cam.updateMatrixWorld();
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(sheet, flat); for (const f of cbs) f();
  }

  /** Portraits for the flower book, rendered once from the real models. */
  let shots; function portraits(types) {
    if (shots) return shots;
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(200, 200, false);
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, .1, 20); s.add(new THREE.HemisphereLight(0xffffff, 0xe6d6c4, 2.35)); const l = new THREE.DirectionalLight(0xfff4e6, 1.25); l.position.set(-2, 4, 2); s.add(l); shots = {};
    for (const k of types) { const m = bakedFlower(k); s.add(m); const box = new THREE.Box3().setFromObject(m), q = box.getCenter(new V3()), d = box.getBoundingSphere(new THREE.Sphere()).radius; c.position.set(q.x, q.y + d * 2.3, q.z + d * 3.2); c.lookAt(q); r.render(s, c); shots[k] = r.domElement.toDataURL('image/png'); s.remove(m); }
    r.dispose(); r.forceContextLoss(); return shots;
  }
  setBoard(false); resize(); requestAnimationFrame(ms => { last = ms; tick(ms); });
  return { sync, fire, pick, thingAt, setBoard, setTheme, onLite: f => { lite = f; }, project, budTop, setView, setSeason, resize, portraits, onFrame: f => cbs.push(f), celebrate: () => { for (let i = 0; i < 6; i++) setTimeout(() => burst(at(38 + Math.floor(Math.random() * 5) - 2, 1), ['#e46a85', '#ecc95e', '#7cc9bd', '#b9a6e0'][i % 4], 24, 2.6), i * 130); }, wake: () => { last = performance.now(); }, stats: () => renderer.info.render };
}
