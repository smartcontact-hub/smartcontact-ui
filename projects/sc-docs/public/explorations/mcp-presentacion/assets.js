// Assets del mundo del MCP del Design System. Todo se modela por código: geometría, texturas y sombreadores.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Colores del DS (primitivos y de rol) que usa el mundo.
export const C = {
  white: 0xf7f8fa, stone: 0xeceff3, stone2: 0xdadfe6, mist: 0xa6b4c7,
  ink: 0x181d26, navy: 0x1b273d, navy2: 0x243452, blue: 0x1464fe, blue2: 0x0d4fd4,
  sky: 0xabceff, tint: 0xeef4ff, glow: 0x7db3ff, warn: 0xea580c, leaf: 0x2f5b3d
};

// Los 111 colores por rol del DS en tema claro (fondo, borde, texto e icono), resueltos desde los tokens.
export const ROLE = ['#1b273d', '#243452', '#131b2b', '#ffffff', '#dadfe6', '#181d26', '#eceff3', '#aeb6c2', '#f87171', '#8f97a3', '#4f5663', '#6f7784', '#0d4fd4', '#15803d', '#a16207', '#dc2626', '#6d28d9', '#2f3642', '#f7f8fa', '#edf0f5', '#d2d9e3', '#a6b4c7', '#1464fe', '#0a3ba0', '#16a34a', '#f0fdf4', '#eab308', '#fefce8', '#b91c1c', '#991b1b', '#fef2f2', '#fee2e2', '#fecaca', '#eef4ff', '#8b5cf6', '#7c3aed', '#f5f3ff', '#ede9fe', '#ddd6fe', '#798eab', '#4d6990', '#bbf7d0', '#fef08a', '#abceff', '#c6ccd6'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rnd = rng(20261213);

// Ruido de valor 3D, para dar forma irregular a rocas y cipreses.
const ih = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440670441); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = (t) => t * t * (3 - 2 * t);
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = sm(x - xi), v = sm(y - yi), w = sm(z - zi), L = (a, b, t) => a + (b - a) * t, c = (a, b, d) => ih(xi + a, yi + b, zi + d);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => noise3(x, y, z) * 0.62 + noise3(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.28 + noise3(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.1;

export function displace(geo, amp, freq, seed = 0, squash = 0.6) {
  const p = geo.attributes.position, v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); n.set(v.x, v.y * squash, v.z);
    if (n.lengthSq() < 1e-8) continue;
    n.normalize(); v.addScaledVector(n, (fbm(v.x * freq + seed, v.y * freq, v.z * freq) - 0.5) * 2 * amp); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Texturas pintadas en canvas.
function canvasTex(w, h, draw, repeat = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4;
  return t;
}
function plaster(g, w, h, base) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) {
    const x = rnd() * w, y = rnd() * h, r = 12 + rnd() * 70, a = 0.035 * rnd();
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rnd() < 0.55 ? `rgba(40,50,70,${a})` : `rgba(255,255,255,${a * 2.2})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(30,40,60,${0.05 * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 1.3, 1.3); }
}
export const plasterTex = (base = '#f2f3f5', repeat = 0.5) => canvasTex(512, 512, (g, w, h) => plaster(g, w, h, base), repeat);
export function tileTex() {
  return canvasTex(512, 512, (g, w, h) => {
    plaster(g, w, h, '#f1f3f6');
    g.strokeStyle = 'rgba(110,128,160,0.22)'; g.lineWidth = 2.2;
    for (let i = 0; i <= 4; i++) { const p = i * w / 4; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  });
}
export function cloudTex() {
  const t = canvasTex(256, 256, (g) => {
    for (let i = 0; i < 30; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 62, x = 128 + Math.cos(a) * d * 1.25, y = 136 + Math.sin(a) * d * 0.6, r = 26 + rnd() * 44;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}
export function haloTex() {
  const t = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
// Una pantalla de aplicación con piezas del DS: cabecera, menú, campos, tabla y botón principal.
export function screenTex(kind = 'app') {
  return canvasTex(1024, 640, (g, w, h) => {
    const r = (x, y, ww, hh, c, rad = 10) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, ww, hh, rad); g.fill(); };
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    r(0, 0, w, 64, '#1b273d', 0); r(24, 20, 24, 24, '#1464fe', 6); r(64, 26, 150, 12, '#a6b4c7', 6);
    r(0, 64, 200, h - 64, '#f7f8fa', 0);
    for (let i = 0; i < 6; i++) r(24, 100 + i * 46, i === 1 ? 150 : 120, 14, i === 1 ? '#1464fe' : '#c6ccd6', 7);
    r(240, 96, 320, 26, '#181d26', 8);
    if (kind === 'error') { r(240, 140, 520, 54, '#fef2f2', 10); r(262, 160, 300, 14, '#dc2626', 7); }
    else { r(240, 140, 360, 14, '#8f97a3', 7); }
    for (let i = 0; i < 2; i++) { g.strokeStyle = '#dadfe6'; g.lineWidth = 3; g.beginPath(); g.roundRect(240 + i * 370, 220, 340, 56, 10); g.stroke(); r(258 + i * 370, 242, 140, 12, '#aeb6c2', 6); }
    for (let i = 0; i < 4; i++) { r(240, 310 + i * 56, 710, 40, i % 2 ? '#ffffff' : '#f7f8fa', 8); r(256, 324 + i * 56, 180, 12, '#4f5663', 6); r(520, 324 + i * 56, 120, 12, '#8f97a3', 6); r(800, 320 + i * 56, 90, 20, i === 0 ? '#eef4ff' : '#f0fdf4', 10); }
    r(w - 230, h - 76, 190, 48, '#1464fe', 10); r(w - 190, h - 58, 110, 12, '#ffffff', 6);
    r(w - 430, h - 76, 180, 48, '#ffffff', 10); g.strokeStyle = '#dadfe6'; g.lineWidth = 3; g.beginPath(); g.roundRect(w - 430, h - 76, 180, 48, 10); g.stroke();
  });
}

export function makeMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    plaster: std({ color: 0xffffff, map: plasterTex('#f4f5f7', 0.5), roughness: 0.9, envMapIntensity: 0.55 }),
    floor: std({ color: 0xffffff, map: tileTex(), roughness: 0.82, envMapIntensity: 0.5 }),
    stone: std({ color: 0xffffff, map: plasterTex('#e2e7ee', 0.6), roughness: 0.92, envMapIntensity: 0.5 }),
    rock: std({ color: 0xa9b7cb, roughness: 1, flatShading: true, envMapIntensity: 0.45 }),
    blue: std({ color: C.blue, roughness: 0.38, envMapIntensity: 0.7 }),
    navy: std({ color: C.navy, roughness: 0.5, envMapIntensity: 0.6 }),
    ink: new THREE.MeshPhysicalMaterial({ color: 0x0e1420, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2 }),
    plastic: new THREE.MeshPhysicalMaterial({ color: 0xf6f8fb, roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.18, envMapIntensity: 0.9 }),
    glow: std({ color: 0xcfe2ff, emissive: 0x4f94ff, emissiveIntensity: 2.6, roughness: 0.3 }),
    leaf: std({ color: C.leaf, roughness: 0.95, flatShading: true, envMapIntensity: 0.4 }),
    warn: std({ color: C.warn, roughness: 0.55, envMapIntensity: 0.5 }),
    dim: std({ color: 0xc9cfd8, roughness: 0.95, envMapIntensity: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xd8e7ff, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.4 }),
    wrong: [0xea580c, 0x8b5cf6, 0xa16207, 0x9aa2ae, 0xd946ef, 0x0f766e].map((c) => std({ color: c, roughness: 0.6 })),
    time: { value: 0 }
  };
  // Los cipreses se mecen con el viento: el vértice se desplaza más cuanto más alto está.
  M.leaf.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = M.time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float k = smoothstep(0.0, 4.0, position.y);
      transformed.x += sin(uTime * 1.1 + wp.x * 0.35 + wp.z * 0.2) * 0.06 * k;
      transformed.z += cos(uTime * 0.9 + wp.x * 0.2) * 0.04 * k;`);
  };
  return M;
}

const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const rbox = (w, h, d, r = 0.06, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export function shadows(o, cast = true, receive = true) {
  o.traverse((m) => { if (m.isMesh) { const mt = m.material, lit = mt.emissive && mt.emissive.getHex() !== 0; m.castShadow = cast && !mt.transparent && !lit; m.receiveShadow = receive; } });
  return o;
}

// Isla flotante: suelo de losas con filo azul y roca debajo.
// Texturas fotográficas (Poly Haven, CC0): estuco en muros y losas en el suelo, aclaradas para que manden los colores del DS.
export function realTextures(M, t, aniso = 4) {
  const prep = (x, rep, srgb) => { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rep, rep); x.anisotropy = aniso; x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.needsUpdate = true; return x; };
  M.plaster.map = prep(t.estuco, 0.45, true); M.plaster.normalMap = prep(t.estucoN, 0.45, false); M.plaster.normalScale.set(0.6, 0.6);
  M.stone.map = prep(t.estuco.clone(), 0.7, true); M.stone.normalMap = prep(t.estucoN.clone(), 0.7, false); M.stone.normalScale.set(0.5, 0.5); M.stone.color.set(0xe4e9f0);
  M.floor.map = prep(t.losas, 1, true); M.floor.normalMap = prep(t.losasN, 1, false); M.floor.normalScale.set(0.8, 0.8);
  [M.plaster, M.stone, M.floor].forEach((m) => { m.needsUpdate = true; });
}

export function island(M, r = 10, { depth = r * 0.8, seed = 1 } = {}) {
  const g = new THREE.Group();
  const fm = M.floor.clone(), rep = M.floor.normalMap ? r / 2.5 : r / 2;
  fm.map = M.floor.map.clone(); fm.map.repeat.set(rep, rep);
  if (M.floor.normalMap) { fm.normalMap = M.floor.normalMap.clone(); fm.normalMap.repeat.set(rep, rep); }
  const top = mesh(new THREE.CylinderGeometry(r, r, 0.7, 112), [M.stone, fm, M.stone], 0, -0.35, 0);
  top.receiveShadow = true; g.add(top);
  const lip = mesh(new THREE.CylinderGeometry(r + 0.04, r + 0.04, 0.12, 112, 1, true), M.blue, 0, -0.1, 0); g.add(lip);
  const pts = [];
  for (let i = 16; i >= 0; i--) { const t = i / 16; pts.push([Math.max(0.25, r * (1 - Math.pow(t, 1.5)) * (0.93 + 0.06 * Math.cos(t * 8 + seed))), -0.68 - t * depth]); }
  g.add(mesh(displace(lathe(pts, 56), r * 0.065, 0.3, seed * 3.7), M.rock));
  return g;
}

// Arco de piedra: un solo contorno en U invertida, extruido con bisel.
export function archShape(w, h, ow, oh) {
  const s = new THREE.Shape(), hw = ow / 2, sp = oh - hw;
  s.moveTo(-w / 2, 0); s.lineTo(-hw, 0); s.lineTo(-hw, sp); s.absarc(0, sp, hw, Math.PI, 0, true); s.lineTo(hw, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  return s;
}
export function arch(M, { w = 7, h = 8.5, d = 1.4, ow = 3.6, oh = 6.2, bevel = 0.06, trim = true, mat = null } = {}) {
  const g = new THREE.Group();
  const geo = new THREE.ExtrudeGeometry(archShape(w, h, ow, oh), { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 40 });
  geo.translate(0, 0, -d / 2);
  g.add(mesh(geo, mat || M.plaster));
  if (trim) {
    g.add(mesh(rbox(w + 0.5, 0.42, d + 0.5, 0.06), M.stone, 0, h + 0.2, 0));
    const pw = (w - ow) / 2;
    [-1, 1].forEach((s) => g.add(mesh(rbox(pw + 0.28, 0.42, d + 0.28, 0.05), M.stone, s * (ow / 2 + pw / 2), 0.21, 0)));
    g.add(mesh(rbox(Math.max(0.3, ow * 0.13), Math.max(0.4, ow * 0.2), d + 0.12, 0.05), M.blue, 0, oh + Math.max(0.12, ow * 0.06), 0));
  }
  return shadows(g);
}

export function stairs(M, n = 4, w = 5, rise = 0.22, run = 0.5) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) g.add(mesh(rbox(w, rise * (i + 1), run, 0.03), M.stone, 0, rise * (i + 1) / 2, -i * run));
  return shadows(g);
}

export function column(M, h = 3) {
  const g = new THREE.Group();
  g.add(mesh(rbox(0.62, 0.2, 0.62, 0.04), M.stone, 0, 0.1, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.26, h - 0.4, 28), M.plaster, 0, h / 2, 0));
  g.add(mesh(rbox(0.6, 0.2, 0.6, 0.04), M.stone, 0, h - 0.1, 0));
  return shadows(g);
}

// Ciprés en su maceta.
export function cypress(M, h = 4.5, seed = 1) {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([Math.max(0.015, h * 0.15 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), 0.65) * (1 - t * 0.3)), t * h]); }
  const crown = mesh(displace(lathe(pts, 12), 0.16, 1.5, seed * 5.3, 0.3), M.leaf, 0, 0.45, 0);
  g.add(crown);
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.6, 24), M.stone, 0, 0.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.08, 24), M.blue, 0, 0.58, 0));
  return shadows(g);
}

// El agente: el chat (ChatGPT o Claude) como un robot de contact center, con cascos y micro.
export function agent(M) {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.42; g.add(body);
  body.add(mesh(lathe([[0, 0], [0.24, 0.02], [0.38, 0.1], [0.45, 0.28], [0.46, 0.5], [0.42, 0.7], [0.3, 0.84], [0.14, 0.9], [0, 0.91]], 56), M.plastic));
  const belt = mesh(new THREE.TorusGeometry(0.458, 0.04, 12, 64), M.blue, 0, 0.38, 0); belt.rotation.x = Math.PI / 2; body.add(belt);
  const chest = mesh(new THREE.CircleGeometry(0.075, 24), M.glow, 0, 0.6, 0.445); chest.rotation.x = -0.12; body.add(chest);
  const jet = mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 32), M.glow, 0, -0.02, 0); jet.rotation.x = Math.PI / 2; body.add(jet);
  body.add(mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.18, 24), M.navy, 0, 0.97, 0));
  const head = new THREE.Group(); head.position.y = 1.36; body.add(head);
  head.add(mesh(rbox(0.94, 0.68, 0.76, 0.26, 6), M.plastic));
  head.add(mesh(rbox(0.76, 0.44, 0.14, 0.13, 5), M.ink, 0, -0.01, 0.33));
  const eyeGeo = new THREE.CapsuleGeometry(0.055, 0.1, 6, 14);
  const eyes = [-0.17, 0.17].map((x) => { const e = mesh(eyeGeo, M.glow, x, 0.01, 0.405); head.add(e); return e; });
  [-1, 1].forEach((s) => { const cup = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.13, 32), M.blue, s * 0.5, 0, 0); cup.rotation.z = Math.PI / 2; head.add(cup); });
  head.add(mesh(new THREE.TorusGeometry(0.52, 0.035, 10, 48, Math.PI), M.navy));
  const boom = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.53, -0.08, 0.06), new THREE.Vector3(-0.48, -0.3, 0.3), new THREE.Vector3(-0.2, -0.33, 0.45)]);
  head.add(mesh(new THREE.TubeGeometry(boom, 24, 0.022, 8), M.navy));
  head.add(mesh(new THREE.SphereGeometry(0.055, 16, 12), M.navy, -0.2, -0.33, 0.45));
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.47, 0.68, 0);
    a.add(mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 14), M.plastic, 0, -0.22, 0));
    a.add(mesh(new THREE.SphereGeometry(0.1, 18, 14), M.blue, 0, -0.46, 0));
    a.rotation.z = s * 0.18; body.add(a); return a;
  });
  shadows(g);
  return { g, body, head, eyes, arms };
}

// El núcleo del MCP: esfera de luz con borde de Fresnel y un remolino de ruido.
export function orbMaterial(time) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x), f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x), f.y), f.z); }
      void main(){
        float fr = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.2);
        vec3 q = vP * 2.4 + vec3(0.0, uTime * 0.35, uTime * 0.2);
        float sw = n(q + n(q * 1.7) * 1.6);
        vec3 deep = vec3(0.05, 0.31, 0.83), core = vec3(0.49, 0.70, 1.0), hot = vec3(0.92, 0.96, 1.0);
        vec3 c = mix(deep, core, smoothstep(0.25, 0.85, sw));
        c = mix(c, hot, fr * 0.9);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
}

// La torre del MCP: el servidor, como un faro que alumbra el mundo.
export function tower(M, h = 13, time) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(3.0, 3.2, 0.6, 72), M.stone, 0, 0.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.5, 72), M.stone, 0, 0.85, 0));
  const sh = h * 0.7, base = 1.1;
  g.add(mesh(lathe([[1.75, 0], [1.62, 0.35], [1.42, sh * 0.55], [1.2, sh], [0.001, sh]], 72), M.plaster, 0, base, 0));
  for (let i = 1; i <= 3; i++) { const f = i / 4, b = mesh(new THREE.TorusGeometry(1.62 - 0.42 * f + 0.02, 0.06, 10, 72), M.blue, 0, base + sh * f, 0); b.rotation.x = Math.PI / 2; g.add(b); }
  g.add(mesh(rbox(0.7, 1.4, 0.2, 0.08), M.navy, 0, base + 0.75, 1.62));
  const top = base + sh;
  g.add(mesh(new THREE.CylinderGeometry(1.95, 1.5, 0.36, 64), M.stone, 0, top + 0.18, 0));
  const rail = mesh(new THREE.TorusGeometry(1.82, 0.04, 8, 72), M.navy, 0, top + 0.98, 0); rail.rotation.x = Math.PI / 2; g.add(rail);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 6), M.navy, Math.cos(a) * 1.82, top + 0.66, Math.sin(a) * 1.82)); }
  const cy = top + 1.4;
  g.add(mesh(new THREE.CylinderGeometry(1.05, 1.05, 2.0, 48, 1, true), M.glass, 0, cy, 0));
  const orb = mesh(new THREE.IcosahedronGeometry(0.62, 5), orbMaterial(time), 0, cy, 0); g.add(orb);
  const rings = [0, 1].map((i) => { const r = mesh(new THREE.TorusGeometry(0.86 + i * 0.12, 0.028, 8, 72), M.glow, 0, cy, 0); r.rotation.x = 1.2 + i * 0.6; g.add(r); return r; });
  g.add(mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.14, 48), M.navy, 0, cy + 1.05, 0));
  g.add(mesh(new THREE.ConeGeometry(1.38, 1.25, 64), M.navy, 0, cy + 1.72, 0));
  g.add(mesh(new THREE.SphereGeometry(0.15, 18, 14), M.blue, 0, cy + 2.42, 0));
  shadows(g);
  return { g, orb, rings, orbY: cy };
}

// El repo: un archivo clásico con columnas, frontón y puerta azul.
export function archive(M) {
  const g = new THREE.Group();
  [[6.6, 4.6], [6.2, 4.2], [5.8, 3.8]].forEach(([w, d], i) => g.add(mesh(rbox(w, 0.25, d, 0.04), M.stone, 0, 0.125 + i * 0.25, 0)));
  const y0 = 0.75;
  g.add(mesh(rbox(4.8, 3.2, 2.6, 0.05), M.plaster, 0, y0 + 1.6, -0.45));
  g.add(mesh(rbox(1.0, 1.9, 0.12, 0.04), M.blue, 0, y0 + 0.95, 0.86));
  for (let i = 0; i < 4; i++) { const c = column(M, 3.2); c.position.set(-2.25 + i * 1.5, y0, 1.35); g.add(c); }
  g.add(mesh(rbox(5.9, 0.5, 3.9, 0.05), M.stone, 0, y0 + 3.45, 0));
  g.add(mesh(rbox(5.9, 0.12, 0.06, 0.02), M.blue, 0, y0 + 3.45, 1.96));
  const tri = new THREE.Shape(); tri.moveTo(-3.0, 0); tri.lineTo(3.0, 0); tri.lineTo(0, 1.05); tri.closePath();
  const ped = new THREE.ExtrudeGeometry(tri, { depth: 3.7, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
  ped.translate(0, 0, -1.85); g.add(mesh(ped, M.plaster, 0, y0 + 3.7, 0));
  return shadows(g);
}

// La doc: una estela con el fichero que se publica, líneas de texto en tinta y azul.
export function stele(M) {
  const g = new THREE.Group();
  g.add(mesh(rbox(3.0, 0.5, 1.4, 0.06), M.stone, 0, 0.25, 0));
  g.add(mesh(rbox(2.4, 3.4, 0.4, 0.08), M.plaster, 0, 2.2, 0));
  g.add(mesh(rbox(1.6, 0.24, 0.06, 0.03), M.blue, -0.2, 3.4, 0.21));
  [2.95, 2.62, 2.29, 1.96, 1.63, 1.3].forEach((y, i) => g.add(mesh(rbox(i % 3 === 2 ? 1.1 : 1.8, 0.1, 0.05, 0.02), i === 3 ? M.blue : M.navy, i % 3 === 2 ? -0.35 : 0, y, 0.21)));
  return shadows(g);
}

export function bubble(M) {
  const g = new THREE.Group();
  g.add(mesh(rbox(1.6, 1.0, 0.45, 0.3, 6), M.plastic));
  const tail = mesh(new THREE.ConeGeometry(0.18, 0.45, 20), M.plastic, -0.45, -0.6, 0); tail.rotation.z = 0.6; g.add(tail);
  [-0.4, 0, 0.4].forEach((x) => g.add(mesh(new THREE.SphereGeometry(0.11, 18, 14), M.blue, x, 0, 0.24)));
  return shadows(g);
}

export function lens(M) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(0.5, 0.09, 16, 56), M.navy));
  g.add(mesh(new THREE.CircleGeometry(0.5, 48), M.glass));
  const hnd = mesh(new THREE.CapsuleGeometry(0.08, 0.6, 6, 14), M.blue, 0.58, -0.58, 0); hnd.rotation.z = Math.PI / 4; g.add(hnd);
  return shadows(g);
}

export function screen(M, w = 2.2, h = 1.375, map = null, frame = null) {
  const g = new THREE.Group();
  g.add(mesh(rbox(w + 0.16, h + 0.16, 0.12, 0.08), frame || M.navy));
  const face = mesh(new THREE.PlaneGeometry(w, h), map ? new THREE.MeshBasicMaterial({ map, toneMapped: false }) : M.stone, 0, 0, 0.065);
  g.add(face); g.userData.face = face;
  return shadows(g);
}

export function pedestal(M, h = 1.1, mat = null) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.18, 40), M.stone, 0, 0.09, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.6, h - 0.3, 40), mat || M.plaster, 0, 0.18 + (h - 0.3) / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.14, 40), M.stone, 0, h - 0.05, 0));
  return shadows(g);
}

export function halo(tex, color = 0x9cc4ff, size = 3) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.set(size, size, 1);
  return s;
}

// Mar de nubes: muchas bolas planas que miran siempre a cámara, con luz arriba, sombra abajo y niebla propia.
export function cloudSea(n, tex, { fog, light = [1, 1, 1], dark = [0.62, 0.71, 0.84], spread }) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const off = new Float32Array(n * 3), dat = new Float32Array(n * 4), r = rng(77);
  for (let i = 0; i < n; i++) {
    const p = spread(r, i);
    off.set([p[0], p[1], p[2]], i * 3); dat.set([p[3], 0.55 + r() * 0.4, r() * 6.28, r()], i * 4);
  }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3));
  geo.setAttribute('aDat', new THREE.InstancedBufferAttribute(dat, 4));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uMap: { value: tex }, uTime: { value: 0 }, uWrap: { value: new THREE.Vector2(-130, 260) }, uFog: { value: new THREE.Vector3(...fog.color) }, uNear: { value: fog.near }, uFar: { value: fog.far }, uLight: { value: new THREE.Vector3(...light) }, uDark: { value: new THREE.Vector3(...dark) } },
    vertexShader: `attribute vec3 aOff; attribute vec4 aDat; uniform float uTime; uniform vec2 uWrap; varying vec2 vUv; varying float vA; varying float vD;
      void main(){
        vec3 c = aOff;
        c.x = uWrap.x + mod(aOff.x - uWrap.x + uTime * 0.35, uWrap.y);
        c.y += sin(uTime * 0.21 + aDat.w * 6.28) * 0.35;
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        float an = (aDat.z - 3.14) * 0.05, cs = cos(an), sn = sin(an);
        vec2 q = position.xy * vec2(aDat.x * 1.7, aDat.x);
        mv.xy += vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
        vUv = uv; vA = aDat.y; vD = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uFog; uniform float uNear; uniform float uFar; uniform vec3 uLight; uniform vec3 uDark; varying vec2 vUv; varying float vA; varying float vD;
      void main(){
        vec4 t = texture2D(uMap, vUv);
        float a = t.a * vA * smoothstep(3.0, 16.0, vD);
        if (a < 0.004) discard;
        vec3 c = mix(uDark, uLight, smoothstep(0.15, 0.8, vUv.y) * 0.85 + t.a * 0.25);
        c = mix(c, uFog, smoothstep(uNear, uFar, vD));
        gl_FragColor = vec4(c, a);
      }`
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 2;
  return m;
}
