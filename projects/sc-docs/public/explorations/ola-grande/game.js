// Dibujo, cámara, spray, sonido y bucle.
(() => {
const $ = id => document.getElementById(id), cv = $('c'), W = Wave, V = V3, Q = new URLSearchParams(location.search);
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const fail = t => { $('lt').textContent = t; $('bar').style.display = 'none'; throw new Error(t); };
if (!gl) fail('Este navegador no tiene WebGL2.');
if (!gl.getExtension('EXT_color_buffer_float')) fail('Esta tarjeta gráfica no permite color de alto rango.');
gl.getExtension('OES_texture_float_linear');
const MOBILE = matchMedia('(pointer:coarse)').matches;
const SUN = V.norm([-.46, .47, -.76]), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b-a)*k;

// ---------- utilidades GL ----------
function prog(name, vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(name, gl.getShaderInfoLog(s)); fail('Error de shader: ' + name); }
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(name, gl.getProgramInfoLog(p)); fail('Error de enlace: ' + name); }
  const u = {}; let unit = 0;
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type }; if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D) u[k].u = unit++; }
  return { p, u };
}
function use(P, vals) {
  gl.useProgram(P.p); const all = { uSun: SUN, ...vals };
  for (const k in all) { const u = P.u[k], v = all[k]; if (!u) continue;
    switch (u.t) {
      case gl.FLOAT: v.length ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break;
      case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0+u.u); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, u.u); break;
      case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0+u.u); gl.bindTexture(gl.TEXTURE_3D, v); gl.uniform1i(u.l, u.u); break;
    } }
}
function tex(w, h, f, o = {}) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
  if (o.data) gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, o.fmt, o.type, o.data); else gl.texStorage2D(gl.TEXTURE_2D, o.mip ? Math.floor(Math.log2(Math.max(w, h)))+1 : 1, f, w, h);
  const near = o.near; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.rep || o.repS ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); return t;
}
const fbo = (t, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; };
const vao0 = gl.createVertexArray();
const full = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.bindVertexArray(vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); };

// ---------- matrices ----------
const mul4 = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r]*b[c*4+k]; return o; };
function inv4(m) { // Gauss-Jordan
  const a = Array.from({ length: 4 }, (_, r) => [0,1,2,3].map(c => m[c*4+r]).concat([0,1,2,3].map(c => +(c === r))));
  for (let i = 0; i < 4; i++) { let p = i; for (let r = i+1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map(v => v/d); for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((v, k) => v - f*a[i][k]); } }
  const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c*4+r] = a[r][c+4]; return o; }

// ---------- recursos ----------
const X = {}; const wait = () => new Promise(r => setTimeout(r, 0)); const bar = k => $('bar').firstChild.style.width = k*100 + '%';
async function build() {
  const P = {}; for (const [n, vs, fs] of [['water', S.waterVS, S.waterFS], ['sky', S.quadVS, S.skyFS], ['bake', S.quadVS, S.sky], ['wtex', S.quadVS, S.waterTex], ['ftex', S.quadVS, S.foamTex], ['fmap', S.quadVS, S.fmap], ['rider', S.quadVS, S.rider], ['part', S.partVS, S.partFS], ['mblur', S.quadVS, S.mblur], ['down', S.quadVS, S.down], ['up', S.quadVS, S.up], ['final', S.quadVS, S.final]]) { P[n] = prog(n, vs, fs); await wait(); }
  X.P = P; bar(.12);
  // tabla de la ola
  const { NP, NS } = W, li = W.light(SUN), a = new Float32Array(NP*NS*4), b = new Float32Array(NP*NS*4);
  for (let r = 0; r < NP; r++) for (let j = 0; j < NS; j++) { const o = r*NS+j, l = r*NS+Math.max(0, j-1), h = r*NS+Math.min(NS-1, j+1), d = (h-l)/(NS-1); a.set([W.Z[o], W.Y[o], (W.Z[h]-W.Z[l])/d, (W.Y[h]-W.Y[l])/d], o*4); b.set([li.T[o], li.L[o], li.O[o], W.A[o]], o*4); }
  X.li = li; const ft = { near: 1, fmt: gl.RGBA, type: gl.FLOAT }; X.t1 = tex(NS, NP, gl.RGBA32F, { ...ft, data: a }); X.t2 = tex(NS, NP, gl.RGBA32F, { ...ft, data: b });
  // texturas de agua y espuma
  X.w = tex(512, 512, gl.RGBA16F, { mip: 1, rep: 1 }); use(P.wtex, {}); full(fbo(X.w), 512, 512); gl.bindTexture(gl.TEXTURE_2D, X.w); gl.generateMipmap(gl.TEXTURE_2D);
  X.f = tex(1024, 1024, gl.RGBA8, { mip: 1, rep: 1 }); use(P.ftex, {}); full(fbo(X.f), 1024, 1024); gl.bindTexture(gl.TEXTURE_2D, X.f); gl.generateMipmap(gl.TEXTURE_2D);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) for (const t of [X.w, X.f]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  bar(.2); await wait();
  // ruido 3D
  const n = 64, d = new Uint8Array(n*n*n*4), rnd = new Float32Array(32768*3); let sd = 7; const R = () => (sd = (sd*16807) % 2147483647)/2147483647; for (let i = 0; i < rnd.length; i++) rnd[i] = R();
  const at = (x, y, z, f, c) => rnd[(((x%f+f)%f) + ((y%f+f)%f)*f + ((z%f+f)%f)*f*f + f*131)%32768*3 + c], sm = t => t*t*(3-2*t);
  const val = (x, y, z, f) => { x *= f; y *= f; z *= f; const i = x|0, j = y|0, k = z|0, u = sm(x-i), v = sm(y-j), w = sm(z-k), L = lerp; return L(L(L(at(i,j,k,f,0),at(i+1,j,k,f,0),u),L(at(i,j+1,k,f,0),at(i+1,j+1,k,f,0),u),v),L(L(at(i,j,k+1,f,0),at(i+1,j,k+1,f,0),u),L(at(i,j+1,k+1,f,0),at(i+1,j+1,k+1,f,0),u),v),w); };
  const wor = (x, y, z, f) => { x *= f; y *= f; z *= f; const i = x|0, j = y|0, k = z|0; let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const dx = i+a+at(i+a,j+b,k+c,f,0)-x, dy = j+b+at(i+a,j+b,k+c,f,1)-y, dz = k+c+at(i+a,j+b,k+c,f,2)-z, q = dx*dx+dy*dy+dz*dz; if (q < m) m = q; } return 1-Math.min(1, Math.sqrt(m)); };
  for (let z = 0, o = 0; z < n; z++) { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) { const a = x/n, b = y/n, c = z/n;
      d[o] = 255*clamp((val(a,b,c,4)*.55+val(a,b,c,8)*.28+val(a,b,c,16)*.17-.5)*1.5+.5, 0, 1); d[o+1] = 255*clamp((wor(a,b,c,4)*.58+wor(a,b,c,8)*.28+wor(a,b,c,16)*.14)*1.25-.05, 0, 1); d[o+3] = 255; }
    if (z % 8 === 7) { bar(.2+.15*z/n); await wait(); } }
  X.n = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, X.n); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
  // cielo, nubes y costa: una panorámica, a trozos para no bloquear la GPU
  const sw = MOBILE ? 4096 : 8192, sh = sw/8; X.sky = tex(sw, sh, gl.R11F_G11F_B10F, { mip: 1, repS: 1 }); const sf = fbo(X.sky), tx = 16, ty = 4;
  $('lt').textContent = 'Pintando nubes y acantilados'; gl.enable(gl.SCISSOR_TEST); const px = new Float32Array(4);
  for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) { use(P.bake, { uN: X.n }); gl.scissor(i*sw/tx, j*sh/ty, sw/tx, sh/ty); full(sf, sw, sh); gl.readPixels(i*sw/tx, j*sh/ty, 1, 1, gl.RGBA, gl.FLOAT, px); bar(.35+.65*(j*tx+i+1)/(tx*ty)); await wait(); }
  gl.disable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, X.sky); gl.generateMipmap(gl.TEXTURE_2D);
  // malla del mar
  const gx = MOBILE ? 380 : 660, col = [], pr = MOBILE ? 180 : 330, ex = 70;
  for (let i = ex; i > 0; i--) col.push([0, -(Math.exp(i/ex*4.35)-1)*56 - i*.4]); for (let i = 0; i <= pr; i++) col.push([i/pr, 0]); for (let i = 1; i <= ex; i++) col.push([1, (Math.exp(i/ex*4.35)-1)*56 + i*.4]);
  const ny = col.length, vb = new Float32Array((gx+1)*ny*3), ib = new Uint32Array(gx*(ny-1)*6); let o = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i <= gx; i++) { vb[o++] = i/gx*2-1; vb[o++] = col[j][0]; vb[o++] = col[j][1]; }
  o = 0; for (let j = 0; j < ny-1; j++) for (let i = 0; i < gx; i++) { const k = j*(gx+1)+i; ib.set([k, k+1, k+gx+1, k+1, k+gx+2, k+gx+1], o); o += 6; }
  X.sea = gl.createVertexArray(); X.seaN = ib.length; gl.bindVertexArray(X.sea); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW); gl.bindVertexArray(null);
  // espuma persistente
  X.fm = [0, 1].map(() => { const t = tex(1024, 512, gl.RG16F); const f = fbo(t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f }; });
  // partículas
  X.pv = gl.createVertexArray(); X.pb = gl.createBuffer(); gl.bindVertexArray(X.pv); gl.bindBuffer(gl.ARRAY_BUFFER, X.pb); gl.bufferData(gl.ARRAY_BUFFER, NPART*48, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i*16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
}

// ---------- lienzos ----------
let T = null, rs = +Q.get('escala') || (MOBILE ? .6 : .85), vw = 0, vh = 0;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2), cw = Math.max(2, Math.round(innerWidth*dpr)), ch = Math.max(2, Math.round(innerHeight*dpr)), cap = Math.min(1, Math.sqrt(2.1e6/(cw*ch)));
  const w = Math.max(2, Math.round(cw*cap*rs)), h = Math.max(2, Math.round(ch*cap*rs)); if (T && T.w === w && T.h === h) return;
  if (T) { T.tex.forEach(t => gl.deleteTexture(t)); T.rb.forEach(r => gl.deleteRenderbuffer(r)); T.fb.forEach(f => gl.deleteFramebuffer(f)); }
  cv.width = vw = w; cv.height = vh = h; T = { w, h, tex: [], rb: [], fb: [] }; const t = (...a) => { const q = tex(...a); T.tex.push(q); return q; }, fb = (...a) => { const q = fbo(...a); T.fb.push(q); return q; };
  const sm = Math.min(MOBILE ? 2 : 4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0), rb = (f, at) => { const r = gl.createRenderbuffer(); T.rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, sm, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); };
  T.ms = gl.createFramebuffer(); T.fb.push(T.ms); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); rb(gl.RGBA16F, gl.COLOR_ATTACHMENT0); rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  T.c = t(w, h, gl.RGBA16F); T.d = t(w, h, gl.DEPTH_COMPONENT24, { near: 1 }); T.cf = fb(T.c, T.d); T.c2 = t(w, h, gl.RGBA16F); T.c2f = fb(T.c2);
  T.bl = []; let bw = w, bh = h; for (let i = 0; i < 6; i++) { bw = Math.max(2, bw>>1); bh = Math.max(2, bh>>1); const q = t(bw, bh, gl.R11F_G11F_B10F); T.bl.push({ t: q, f: fb(q), w: bw, h: bh }); }
}

// ---------- partículas ----------
const NPART = MOBILE ? 3500 : 9000, pp = new Float32Array(NPART*14), buf = new Float32Array(NPART*12); let pi = 0;
// x y z vx vy vz vida vidaMax tam crece alfa semilla tipo arrastre
function puff(x, y, z, vx, vy, vz, life, size, grow, alpha, type = 0, drag = 1) { const o = pi*14; pi = (pi+1) % NPART; pp[o]=x; pp[o+1]=y; pp[o+2]=z; pp[o+3]=vx; pp[o+4]=vy; pp[o+5]=vz; pp[o+6]=life; pp[o+7]=life; pp[o+8]=size; pp[o+9]=grow; pp[o+10]=alpha; pp[o+11]=Math.random(); pp[o+12]=type; pp[o+13]=drag; }
const rn = (a = 1) => (Math.random()*2-1)*a, acc = {}; const many = (k, r, dt) => { acc[k] = (acc[k]||0) + r*dt*(MOBILE ? .45 : 1); const n = acc[k]|0; acc[k] -= n; return n; };
function emitWave(dt) {
  const e = sim.edge;
  for (const [x0, sg, k] of [[e.x1, 1, 'a'], [e.x2, -1, 'b']]) {
    const near = clamp(1.4 - Math.abs(x0 - cam.p[0])/170, .25, 1);
    const pt = (p, s) => { const x = x0 + sg*p, q = W.phase(x, e); return [x, W.bil(W.Y, q, s)*W.hmod(x), W.bil(W.Z, q, s)]; };
    for (let n = many(k+1, 90*near, dt); n--;) { const p = -4 + Math.random()**1.6*60, q = pt(p, (4.6+rn(.5))/15); puff(q[0], q[1]+.1, q[2], rn(1), 2.5+Math.random()*3, -7+rn(3), 1+Math.random()*1.3, .35, 1.5, .13*(1-p/75), 0, .7); }
    for (let n = many(k+2, 170*near, dt); n--;) { const p = -5 - Math.random()*17, q = pt(p, 7/15); puff(q[0], Math.max(q[1], 0)+.3, q[2]+rn(.6), rn(2.5)-sg*2, 5+Math.random()*9, 1+rn(4.5), 1.1+Math.random()*1.1, .7, 2.1, .30, 0, .9); if (n % 2) puff(q[0], .4, q[2], rn(4), 6+Math.random()*9, rn(6), 1.3, .5, .9, .8, 1, .3); }
    for (let n = many(k+3, 200*near, dt); n--;) { const p = -22 - Math.random()**1.4*95, q = pt(p, (5+Math.random()*7)/15); puff(q[0], q[1], q[2], rn(2), 2+Math.random()*6*(1+p/170), -3+rn(4), 1.6+Math.random()*1.6, 1.4, 3.0, .24*(1+p/170), 0, .8); }
    for (let n = many(k+4, 70*near, dt); n--;) { const p = 3 - Math.random()*14, q = pt(p, (5.4+Math.random()*1.5)/15); puff(q[0], q[1], q[2], rn(1.5), 1+rn(2), 3+rn(2), .9, .35, 1.2, .20, Math.random() < .3 ? 1 : 0, .4); }
  }
}
function emitRider(dt) {
  if (sim.dead > 0) { if (sim.dead > 1.3) for (let n = many('d', 260, dt); n--;) puff(sim.P[0]+rn(1), sim.P[1]+rn(.6), sim.P[2]+rn(1), rn(5), 2+Math.random()*7, rn(5), 1+Math.random(), .5, 1.8, .3, n%3 === 0 ? 1 : 0, 1); return; }
  const r = V.cross(sim.h, sim.n), up = sim.n, tail = V.add(sim.P, sim.h, -.8), sp = V.len(sim.V);
  if (sim.air) { for (let n = many('da', 40*Math.max(0, 1-sim.airT*1.6), dt); n--;) puff(tail[0], tail[1], tail[2], sim.V[0]*.6+rn(1), sim.V[1]*.5+rn(1), sim.V[2]*.6+rn(1), .9, .1, .5, .35, 1, .5); return; }
  const k = clamp(sim.slip/9, 0, 1.3), sd = -sim.side; // el agua sale por fuera del giro
  for (let n = many('r', 60 + 900*k*k, dt); n--;) { const j = Math.random(), a = .5+Math.random()*.7, b = V.add(tail, sim.h, j*1.0-.1), q = 2.2 + k*9*Math.random();
    const v = V.add(V.add(V.add(V.mul(sim.V, .42), r, sd*q*a), up, 1+q*.75*a), sim.h, rn(1)); puff(b[0]+r[0]*sd*.2, b[1]+r[1]*sd*.2+.08, b[2]+r[2]*sd*.2, v[0]+rn(.9), v[1]+rn(.9), v[2]+rn(.9), .5+Math.random()*(.5+k*.8), .10+k*.10, .7+k*1.25, .16+.24*k, n%4 === 0 ? 1 : 0, 1.1); }
  for (let n = many('w', sp*4, dt); n--;) puff(tail[0], tail[1]+.05, tail[2], sim.V[0]*.35+rn(.6), sim.V[1]*.35+1+rn(.4), sim.V[2]*.35-2+rn(.6), .5, .12, .6, .13, 0, 1.2);
}
function splash(P, pw) { for (let i = 0; i < 160*pw+30; i++) { const a = Math.random()*6.28, q = 2+Math.random()*7*pw; puff(P[0]+rn(.5), P[1]+.1, P[2]+rn(.5), sim.V[0]*.5+Math.cos(a)*q, 2+Math.random()*8*pw, sim.V[2]*.4+Math.sin(a)*q, .7+Math.random()*.9, .25, 1.7, .32, i%3 === 0 ? 1 : 0, 1.1); } }
function stepParts(dt) {
  for (let i = 0; i < NPART; i++) { const o = i*14; if (pp[o+6] <= 0) continue; pp[o+6] -= dt; const big = pp[o+12] < .5, k = Math.exp(-dt*pp[o+13]*(big ? 1.5 : .4));
    pp[o+3] *= k; pp[o+4] = pp[o+4]*k - (big ? 5.2 : 9.8)*dt; pp[o+5] = (pp[o+5]+9)*k - 9; // arrastre hacia el viento de tierra
    pp[o] += pp[o+3]*dt; pp[o+1] += pp[o+4]*dt; pp[o+2] += pp[o+5]*dt; pp[o+8] += pp[o+9]*dt; }
}
function packParts(rd) { // primero las de detrás del surfista, luego las de delante
  let a = 0, b = NPART; const f = cam.f, c = cam.p;
  for (let i = 0; i < NPART; i++) { const o = i*14; if (pp[o+6] <= 0) continue; const z = (pp[o]-c[0])*f[0]+(pp[o+1]-c[1])*f[1]+(pp[o+2]-c[2])*f[2]; if (z < .3) continue;
    const t = pp[o+6]/pp[o+7], al = pp[o+10]*Math.min(1, (1-t)*9)*Math.min(1, t*1.7), q = (z > rd ? a++ : --b)*12, big = pp[o+12] < .5;
    buf[q]=pp[o]; buf[q+1]=pp[o+1]; buf[q+2]=pp[o+2]; buf[q+3]=big ? pp[o+8] : pp[o+8]*1.2; buf[q+4]=pp[o+3]-cam.v[0]*.5; buf[q+5]=pp[o+4]; buf[q+6]=pp[o+5]-cam.v[2]*.5; buf[q+7]=al; buf[q+8]=big ? Math.max(.4, pp[o+8]) : .3; buf[q+9]=pp[o+11]; buf[q+10]=big ? .09 : .12; buf[q+11]=pp[o+12]; }
  return [a, b]; }

// ---------- cámara ----------
const cam = { p: [0, 8, 30], v: [0, 0, 0], look: [0, 4, 0], f: [1, 0, 0], r: [0, 0, 1], u: [0, 1, 0], fov: 62, dir: [1, 0], shake: 0, wet: 0, roll: 0 };
let shot = null;
function stepCam(dt) {
  const P = sim.P, v = sim.V; let dx = v[0], dz = v[2]*.55; if (Math.hypot(dx, dz) < 4) { dx = cam.dir[0]; dz = cam.dir[1]; } if (Math.abs(dx) < 3) dx = (Math.sign(cam.dir[0])||1)*3;
  const l = Math.hypot(dx, dz), k = 1-Math.exp(-dt*1.9); cam.dir[0] += (dx/l-cam.dir[0])*k; cam.dir[1] += (dz/l-cam.dir[1])*k; const m = Math.hypot(...cam.dir)||1, d = [cam.dir[0]/m, cam.dir[1]/m]; if (cam.air) { d[0] = lerp(d[0], d[0]*.55, cam.air); d[1] = lerp(d[1], -.84, cam.air); }
  const tb = sim.tube, air = sim.air && !sim.drop ? Math.min(1, sim.airT*1.6) : 0; cam.air = lerp(cam.air||0, air, 1-Math.exp(-dt*3)); const A = cam.air;
  const back = lerp(8.2, 6.2, tb) + A*3.5, high = lerp(2.6, .7, tb) + A*.4 - P[1]*.06, out = lerp(4.6, .6, tb) + A*3.4;
  let q = [P[0]-d[0]*back, P[1]+high, P[2]-d[1]*back*.7+out];
  if (tb > 0) { // dentro del tubo la cámara va por su eje, sin cruzar el labio
    const sg = P[0]-sim.edge.x1 < sim.edge.x2-P[0] ? 1 : -1, x = P[0]-sg*clamp(W.phase(P[0], sim.edge)+17, 3.4, 6.4), p = W.phase(x, sim.edge);
    const zi = W.bil(W.Z, p, 11/W.SEG), zo = Math.min(14, W.bil(W.Z, p, 7/W.SEG)), k = Math.min(1, tb*1.6); q = V.mix(q, [x, clamp(P[1]*.45+1.5, 2, 4), zi+(zo-zi)*.48], k); }
  for (let i = 0; i < 3; i++) { const c = W.closest(q[0], q[1], q[2], sim.edge), mn = lerp(1.7, .8, tb); if (c.d < mn) q = c.f ? V.add(q, c.f.n, Math.min(3, mn-c.d)) : [q[0], q[1]+mn-c.d, q[2]]; }
  const o = cam.p.slice(), s = 1-Math.exp(-dt*(4.2+tb*8)), sx = 1-Math.exp(-dt*(7+tb*8)); if (V.len(V.add(q, o, -1)) > 60) cam.p = q; else cam.p = [lerp(o[0], q[0], sx), lerp(o[1], q[1], s), lerp(o[2], q[2], s)];
  const c = W.closest(...cam.p, sim.edge); if (c.d < .7) cam.p = c.f ? V.add(cam.p, c.f.n, .7-c.d) : [cam.p[0], cam.p[1]+.7-c.d, cam.p[2]];
  const vv = V.mul(V.add(cam.p, o, -1), 1/Math.max(dt, 1e-3)); cam.v = V.len(vv) > 60 ? [0, 0, 0] : vv;
  const L = [P[0]+d[0]*(3+tb*3), P[1]+.9+A*.3-(1-A)*P[1]*.03, P[2]+d[1]*2-(1-tb)*1.1], ks = 1-Math.exp(-dt*9); cam.look = V.len(V.add(L, cam.look, -1)) > 60 ? L : V.mix(cam.look, L, ks);
  cam.fov = lerp(cam.fov, 58+clamp(V.len(v)-10, 0, 16)*.75+tb*12, 1-Math.exp(-dt*3)); cam.shake *= Math.exp(-dt*3.5); cam.roll = lerp(cam.roll, -sim.steer*.05*(sim.air ? 0 : 1), 1-Math.exp(-dt*4));
}
function view() {
  let p = cam.p, look = cam.look, fov = cam.fov; const t = time; if (shot) { p = V.add(sim.P, shot.off); look = V.add(sim.P, shot.look||[0, 1, 0]); if (shot.abs) { p = shot.abs; look = shot.look; } fov = shot.fov||55; }
  const sh = cam.shake + (sim.air ? 0 : V.len(sim.V)*.0005); cam.at = p; let f = V.norm(V.add(look, p, -1)); f = V.norm(V.add(f, [Math.sin(t*31), Math.sin(t*37+1), Math.sin(t*29+2)], sh*.03));
  let r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f); if (cam.roll) { r = V.rot(r, f, cam.roll); u = V.rot(u, f, cam.roll); }
  cam.f = f; cam.r = r; cam.u = u; const asp = vw/vh, ff = asp < 1 ? Math.min(88, fov*1.25) : fov, g = 1/Math.tan(ff*Math.PI/360), A = .12, B = 9000;
  const pr = new Float32Array([g/asp, 0, 0, 0, 0, g, 0, 0, 0, 0, (B+A)/(A-B), -1, 0, 0, 2*A*B/(A-B), 0]), vm = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -V.dot(r, p), -V.dot(u, p), V.dot(f, p), 1]);
  return { vp: mul4(pr, vm), p, g, A, B, asp };
}

// ---------- postura ----------
const po = { cr: .4, lean: 0, arm: 0, tw: 0, pump: 0 };
function pose(dt) {
  const k = 1-Math.exp(-dt*9), a = sim.air ? 1 : 0; po.cr = lerp(po.cr, sim.tube > .3 ? 1 : a ? .35+sim.grab*.65 : clamp(.38+sim.load*.5+(inp.stall ? .15 : 0), 0, 1), k); po.lean = lerp(po.lean, a ? 0 : -sim.steer*.62*clamp(V.len(sim.V)/14, .3, 1.1), k); po.arm = lerp(po.arm, sim.steer, k); po.g = lerp(po.g||0, sim.grab, k);
  const n = V.rot(sim.n, sim.h, po.lean), h = sim.h, r = V.cross(h, n), M = new Float32Array([...h, ...n, ...r]);
  const loc = v => [V.dot(v, h), V.dot(v, n), V.dot(v, r)]; const g = loc([0, 1, 0]), B = V.norm(V.add([0, 1, 0], [clamp(g[0], -.5, .5), 0, clamp(g[2], -.7, .7)], a ? .1 : .42));
  const F = sim.auto.dir && V.dot(h, [1, 0, 0]) < 0 ? 1 : 1, hh = .80-.38*po.cr, J = [], wob = Math.sin(time*5)*.02;
  const pel = V.add([-.10, .06, -.13*F-po.cr*.10*F], B, hh), ch = V.add(pel, V.norm(V.add(V.add(B, [1, 0, 0], .16+.22*po.cr), [0, 0, F], .16+.42*po.cr)), .42), ne = V.add(ch, V.norm(V.add(B, [.5, 0, .55*F], .55+po.cr*.4)), .20), hd = V.add(ne, V.norm(V.add(B, [.7, 0, .25*F], .5)), .16);
  const tw = -.35*F + po.arm*.55, sx = [Math.cos(tw), .06+po.arm*.12, Math.sin(tw)*-1];
  J[0] = pel; J[1] = ch; J[2] = ne; J[3] = hd; J[4] = V.add(pel, [.09, 0, .01]); J[5] = V.add(pel, [-.09, 0, -.01]); J[8] = [.40, .085, -.01]; J[9] = [-.50, .085, -.01];
  const ik = (A, B2, l1, l2, pole) => { const d = V.add(B2, A, -1); let D = Math.min(V.len(d), (l1+l2)*.995); const u = V.norm(d), x = (l1*l1-l2*l2+D*D)/(2*D), y = Math.sqrt(Math.max(0, l1*l1-x*x)), q = V.norm(V.add(pole, u, -V.dot(pole, u))); return V.add(V.add(A, u, x), q, y); };
  J[6] = ik(J[4], J[8], .45, .44, [.45, .1, .9*F]); J[7] = ik(J[5], J[9], .45, .44, [-.05, .1, 1*F]);
  J[10] = V.add(ch, sx, .20); J[11] = V.add(ch, sx, -.20); J[10][1] += .07; J[11][1] += .07;
  const h1 = V.mix(V.add(J[10], [.42, .02+wob-po.arm*.25, .30*F-po.arm*.12]), [.42, .10, .30*F], po.g*.0), h2 = V.mix(V.add(J[11], [-.42, .20-wob+po.arm*.28, -.10*F+po.arm*.1]), [-.02, .06, .28*F], po.g);
  J[14] = h1; J[15] = h2; J[12] = ik(J[10], h1, .29, .27, [0, -.8, -.4*F]); J[13] = ik(J[11], h2, .29, .27, [-.3, -.6, -.4*F]);
  const O = V.add(sim.P, n, .05), wd = q => [O[0]+h[0]*q[0]+n[0]*q[1]+r[0]*q[2], O[1]+h[1]*q[0]+n[1]*q[1]+r[1]*q[2], O[2]+h[2]*q[0]+n[2]*q[1]+r[2]*q[2]];
  const cp = [[[-.95, 0, 0], [.95, .08, 0], .2], [J[0], J[1], .15], [J[2], J[3], .11], [J[4], J[6], .09], [J[6], J[8], .055], [J[5], J[7], .09], [J[7], J[9], .055], [J[10], J[14], .05], [J[11], J[15], .05]];
  return { M, O, J: new Float32Array(J.flat()), F, A: new Float32Array(cp.flatMap(c => wd(c[0]))), B: new Float32Array(cp.flatMap(c => wd(c[1]))), R: new Float32Array(cp.map(c => c[2])) };
}

// ---------- sonido ----------
let au = null; function sound() {
  if (au) return au.c.resume(); const C = window.AudioContext||window.webkitAudioContext; if (!C) return; const c = new C(), n = c.createBuffer(1, c.sampleRate*4, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b*.97+(Math.random()*2-1)*.03; d[i] = b*6+(Math.random()*2-1)*.18; }
  const m = c.createGain(); m.gain.value = .5; m.connect(c.destination); const ch = (type, f, q) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(m); s.start(0, Math.random()*3); return { fl, g }; };
  au = { c, m, sea: ch('lowpass', 420, .3), wind: ch('bandpass', 700, .7), carve: ch('highpass', 1800, .5), on: true };
}
function mix() { if (!au) return; const t = au.c.currentTime, s = (p, v) => p.setTargetAtTime(v, t, .08), d = Math.min(sim.P[0]-sim.edge.x1, sim.edge.x2-sim.P[0]); s(au.sea.g.gain, .35+.75*clamp(1-d/70, 0, 1)); s(au.sea.fl.frequency, lerp(380, 900, clamp(1-d/60, 0, 1))*(1-sim.tube*.55)); s(au.wind.g.gain, .05+V.len(sim.V)*.008+(sim.air ? .12 : 0)); s(au.carve.g.gain, sim.air||sim.dead > 0 ? 0 : clamp(sim.slip/30, 0, .32)); s(au.m.gain, au.on && playing && !paused ? .5 : au.on ? .12 : 0); }

// ---------- mandos ----------
const key = {}, inp = { steer: 0, pump: 0, stall: 0, flip: 0, grab: 0 }, touch = { id: null, x: 0, dx: 0, two: false }; let playing = false, paused = false;
const start = () => { if (!document.body.classList.contains('ready') || playing) return; playing = true; document.body.classList.add('play'); sim.score = 0; sim.spawn(); sound(); };
addEventListener('keydown', e => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (e.repeat) return; key[e.code] = 1; if (!playing) { if (['Space', 'Enter'].includes(e.code)) { start(); $('go').blur(); } return; } if (e.code === 'KeyH') document.body.classList.toggle('clean'); if (e.code === 'KeyM' && au) au.on = !au.on; if (e.code === 'KeyP' || e.code === 'Escape') { paused = !paused; say(paused ? 'En pausa' : '', paused ? 'Pulsa P para seguir' : '', paused ? 1e9 : 1); } });
addEventListener('keyup', e => key[e.code] = 0); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
$('go').addEventListener('click', start);
cv.addEventListener('pointerdown', e => { if (!playing) return; if (touch.id === null) { touch.id = e.pointerId; touch.x = e.clientX; touch.dx = 0; } else touch.two = e.pointerId; });
addEventListener('pointermove', e => { if (e.pointerId === touch.id) touch.dx = clamp((e.clientX-touch.x)/70, -1, 1); }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerId === touch.id) { touch.id = null; touch.dx = 0; } if (e.pointerId === touch.two) touch.two = false; });
function read() { inp.steer = clamp((key.ArrowLeft||key.KeyA ? 1 : 0)-(key.ArrowRight||key.KeyD ? 1 : 0)-touch.dx, -1, 1); inp.pump = key.ArrowUp||key.KeyW||touch.id !== null ? 1 : 0; inp.stall = key.ArrowDown||key.KeyS||touch.two !== false ? 1 : 0; inp.flip = (key.KeyS||key.ArrowDown ? 1 : 0)-(key.KeyW||key.ArrowUp ? 1 : 0); inp.grab = key.Space||touch.two !== false ? 1 : 0; return inp; }
let msgT = 0; function say(a, b, t = 1.7) { const m = $('msg'); m.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; m.append(s); } m.classList.toggle('on', !!a); msgT = t; }

// ---------- fotograma ----------
const sim = new Sim(); let time = 0, pvp = null, fx0 = 0, fp = [0, 0], lastS = null, fade = 1; const FW = 256;
function update(dt) {
  time += dt; const i = playing && !api.auto ? read() : Object.assign(inp, { flip: 0 }, sim.pilot(dt)); sim.step(dt, i);
  for (const e of sim.ev) { if (e.type === 'land') { splash(sim.P, e.power); cam.shake = e.power*.8; cam.wet = Math.max(cam.wet, e.power*.6); } if (e.type === 'trick' && playing) say(e.label, `+${e.v}${e.combo > 1 ? '  ×'+e.combo : ''}`); if (e.type === 'wipe') { cam.shake = 1; cam.wet = 1; if (playing) say(e.why, '', 1.6); } if (e.type === 'spawn') { lastS = null; } }
  sim.ev.length = 0; emitWave(dt); emitRider(dt); stepParts(dt); stepCam(dt); if (sim.slip > 6 && !sim.air) cam.wet = Math.min(.5, cam.wet+dt*.15); cam.wet *= Math.exp(-dt*.45);
  fade = sim.dead > 0 ? clamp(sim.dead/.5, 0, 1) : Math.min(1, fade+dt*2.5); if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on');
  if (playing) { $('score').textContent = sim.score.toLocaleString('es-ES'); $('combo').textContent = sim.tubeT > .5 && sim.tube > .5 ? `En el tubo ${sim.tubeT.toFixed(1)} s` : sim.combo > 1 ? `×${sim.combo}` : ''; } mix();
}
function draw(dt) {
  resize(); const P = X.P, e = [sim.edge.x1, sim.edge.x2], v = view(), ivp = inv4(v.vp), ps = pose(dt);
  // espuma persistente
  const cell = FW/1024, nx = Math.floor((sim.P[0]-FW/2)/cell)*cell; if (!lastS) lastS = [sim.P[0], sim.s]; const fr = W.frame(sim.P[0], sim.s, sim.edge);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); [X.fm[0], X.fm[1]] = [X.fm[1], X.fm[0]]; const tl = V.add(sim.P, sim.h, -.7), st = sim.s - V.dot(sim.h, fr.t)*.7/fr.ds, a0 = Math.hypot(tl[0]-lastS[0]) > 8 ? [tl[0], st] : lastS;
  use(P.fmap, { uT1: X.t1, uT2: X.t2, uEdge: e, uTime: time, uPrev: X.fm[1].t, uWin: [nx, fx0||nx, FW, 0], uDt: dt, uR0: [...a0, 0, 0], uR1: [tl[0], st, fr.ds, .34+sim.load*.45], uWake: sim.air||sim.dead > 0 ? 0 : .72+.28*Math.min(1, sim.load) }); full(X.fm[0].f, 1024, 512); fx0 = nx; lastS = [tl[0], st];
  // cielo y mar
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, vw, vh); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  use(P.sky, { uIVP: ivp, uCam: v.p, uSky: X.sky }); full(T.ms, vw, vh); gl.enable(gl.DEPTH_TEST);
  const rc = V.add(sim.P, sim.n, .7);
  use(P.water, { uVP: v.vp, uCam: v.p, uRider: rc, uT1: X.t1, uT2: X.t2, uW: X.w, uFT: X.f, uF: X.fm[0].t, uSky: X.sky, uEdge: e, uTime: time, uWin: [nx, 0, FW, 0], uCapA: ps.A, uCapB: ps.B, uCapR: ps.R }); gl.bindVertexArray(X.sea); gl.drawElements(gl.TRIANGLES, X.seaN, gl.UNSIGNED_INT, 0); gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.cf); gl.blitFramebuffer(0, 0, vw, vh, 0, 0, vw, vh, gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  use(P.mblur, { uC: T.c, uDepth: T.d, uIVP: ivp, uPVP: pvp||v.vp, uShut: clamp(.0125/Math.max(dt, .004), 0, 1.5), uDt: dt }); full(T.c2f, vw, vh); pvp = v.vp;
  // spray detrás, surfista, spray delante
  const cp0 = cam.p; cam.p = v.p; const [na, nb] = packParts(V.dot(V.add(rc, v.p, -1), cam.f)); cam.p = cp0; gl.bindBuffer(gl.ARRAY_BUFFER, X.pb); gl.bufferData(gl.ARRAY_BUFFER, NPART*48, gl.DYNAMIC_DRAW); if (na) gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, na*12); if (nb < NPART) gl.bufferSubData(gl.ARRAY_BUFFER, nb*48, buf, nb*12); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const parts = (o, n) => { if (!n) return; use(P.part, { uTube: sim.tube, uVP: v.vp, uCam: v.p, uRight: cam.r, uUp: cam.u, uEdge: e, uFT: X.f, uDepth: T.d, uNF: [v.A, v.B], uIVP: ivp, uRes: [vw, vh] }); gl.bindVertexArray(X.pv); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, o*48+i*16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.c2f); gl.viewport(0, 0, vw, vh); parts(0, na);
  const z = V.dot(V.add(rc, v.p, -1), cam.f); if (z > .4) { const cx = V.dot(V.add(rc, v.p, -1), cam.r)/z*v.g/v.asp, cy = V.dot(V.add(rc, v.p, -1), cam.u)/z*v.g, ry = 1.75/z*v.g*1.15, rx = ry/v.asp;
    const x0 = Math.max(-1, cx-rx), x1 = Math.min(1, cx+rx), y0 = Math.max(-1, cy-ry), y1 = Math.min(1, cy+ry); if (x1 > x0 && y1 > y0) { const te = sim.air ? sim.P[1] > 9 ? 1 : .5 : W.bil(X.li.L, W.phase(sim.P[0], sim.edge), sim.s);
      const X0 = Math.round((x0*.5+.5)*vw), Y0 = Math.round((y0*.5+.5)*vh), w = Math.max(1, Math.round((x1-x0)*.5*vw)), h = Math.max(1, Math.round((y1-y0)*.5*vh)); po.lit = lerp(po.lit||0, te, .2);
      use(P.rider, { uIVP: ivp, uCam: v.p, uRP: ps.O, uRM: ps.M, J: ps.J, uLit: po.lit, uPx: 2/(v.g*vh), uSide: ps.F, uDepth: T.d, uSky: X.sky, uBox: [X0/vw*2-1, Y0/vh*2-1, w/vw*2, h/vh*2] }); gl.viewport(X0, Y0, w, h); gl.bindVertexArray(vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.viewport(0, 0, vw, vh); } }
  parts(nb, NPART-nb); gl.disable(gl.BLEND);
  // resplandor y revelado
  let src = T.c2, sw = vw, sh = vh; T.bl.forEach((b, i) => { use(P.down, { uC: src, uTx: [1/sw, 1/sh], uFirst: i ? 0 : 1 }); full(b.f, b.w, b.h); src = b.t; sw = b.w; sh = b.h; });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.bl.length-1; i > 0; i--) { const b = T.bl[i], c = T.bl[i-1]; use(P.up, { uC: b.t, uTx: [1/b.w, 1/b.h] }); full(c.f, c.w, c.h); } gl.disable(gl.BLEND);
  use(P.final, { uC: T.c2, uB: T.bl[0].t, uFT: X.f, uTime: time, uAsp: vw/vh, uWet: cam.wet, uFade: .25+.75*fade }); full(null, vw, vh);
}
// Si va lento baja la resolución; si sobra, la sube
let last = 0, ema = 16, cool = 0, hold = 0, wait2 = 5000, up = false; function loop(t) {
  if (api.manual) return; requestAnimationFrame(loop); const raw = t-last; last = t; if (raw > 400) return; ema += (raw-ema)*.05; cool -= raw; hold -= raw;
  if (cool < 0 && !Q.get('escala')) { if (ema > 21 && rs > .6) { rs = Math.max(.6, rs*.9); wait2 = up ? Math.min(60000, wait2*2) : wait2; up = false; cool = 1600; hold = wait2; } else if (ema < 17.6 && rs < 1 && hold <= 0) { rs = Math.min(1, rs*1.08); up = true; cool = 2500; } else up = false; }
  const dt = clamp(raw/1000, .001, .04); if (!paused) { update(dt); draw(dt); } }
const api = window.__surf = { sim, cam, manual: false, auto: false, start, get ms() { return ema; }, get rs() { return [rs, vw, vh]; }, shot: s => { shot = s; }, run(sec, f, quick) { this.manual = true; const n = Math.round(sec*60); for (let i = 0; i < n; i++) { update(1/60); if (!quick || i > n-20) draw(1/60); if (f && f(sim)) return i/60; } return sec; }, resume() { if (this.manual) { this.manual = false; requestAnimationFrame(loop); } }, X, draw };
const t0 = performance.now(); build().then(() => { for (let i = 0; i < 150; i++) update(1/60); api.load = performance.now()-t0; document.body.classList.add('ready'); requestAnimationFrame(t => { last = t; loop(t); }); }).catch(e => { console.error(e); if (!$('lt').textContent.startsWith('E')) $('lt').textContent = 'No ha arrancado: ' + e.message; });
})();
