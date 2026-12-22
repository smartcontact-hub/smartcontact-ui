// Forma de la ola. Un solo sitio: la física (CPU) y el dibujo (GPU) leen la misma tabla.
// Ejes: x a lo largo de la cresta, y arriba, z hacia la playa. El marco viaja con la ola.
// p = metros hasta el borde que rompe (positivo: pared abierta, negativo: ya ha roto).
// s = 0..1 recorre el perfil de atrás hacia delante, pasando por el labio y el interior del tubo.
(function (root) {
  const PMIN = -160, PMAX = 100, NP = 261, NS = 256, SEG = 15;
  const G = 9.8, C = 15;
  const F = [70, 0];
  const K = [
    [-160, [[-70,0],[-42,.2],[-21,.5],[-7,.9],[1,1.1],[6,1.1],[9.5,1],[12,.8],[13.2,.6],[14.2,.5],[15.2,.3],[16.4,.15],[18,.05],[22,-.2],[38,-.2],F]],
    [-70, [[-70,0],[-42,1],[-21,2],[-7,3.3],[1,3.8],[6,3.7],[9.5,3.3],[12,2.6],[13.2,2],[14.2,1.5],[15.2,1],[16.4,.5],[18,.1],[22,-.3],[38,-.4],F]],
    [-36, [[-70,0],[-42,1.6],[-21,4.8],[-6.5,7.6],[2,8.5],[7,8],[11,6],[13.6,3.4],[14.5,2.4],[15.2,1.7],[15.9,1.1],[16.8,.5],[18,0],[21.5,-.7],[37,-.6],F]],
    [-20, [[-70,0],[-42,1.8],[-21,5.8],[-6,9.9],[1.4,11.6],[6.5,11],[11.4,7.9],[14.6,-.2],[12.6,4.8],[8.8,8.2],[3.2,7.2],[2.2,3.6],[6.4,.1],[17.5,-1.1],[36,-.8],F]],
    [-7, [[-70,0],[-42,1.8],[-21,6.2],[-6.5,11.1],[.6,13],[5.5,12.6],[10.2,9.2],[13.4,.2],[11.2,6.4],[7.6,10],[2,8.6],[.9,4.3],[5.4,.3],[16.5,-1.2],[36,-.8],F]],
    [2, [[-70,0],[-42,1.8],[-21,6.2],[-7,11.3],[-.4,13.3],[3.2,13.2],[6.2,11.9],[8.2,9.6],[6.9,10.6],[4.8,11],[1.9,8.8],[1.6,4.6],[6,.7],[15.5,-1.3],[35,-.8],F]],
    [12, [[-70,0],[-42,1.8],[-21,6.2],[-7.6,11.2],[-1.2,13.2],[1.2,13.5],[2.8,13.3],[3.8,12.7],[3.3,12.1],[2.7,11.2],[2.3,9],[3.2,5],[7.4,1.1],[16,-1.2],[35,-.8],F]],
    [35, [[-70,0],[-42,1.8],[-21,6.2],[-8,11],[-1.8,12.8],[-.2,13],[.8,12.9],[1.5,12.6],[2,12],[2.5,11],[3.2,9.2],[5,5.6],[9,1.6],[17,-1],[35,-.8],F]],
    [100, [[-70,0],[-42,1.6],[-22,5.2],[-9,8.7],[-2,9.8],[.2,9.8],[1.4,9.6],[2.5,9.25],[3.6,8.75],[4.8,8.1],[6.6,6.9],[10,4.4],[15,1.5],[22,-.4],[38,-.6],F]],
  ];
  const herm = (a, b, ta, tb, u) => {
    const u2 = u * u, u3 = u2 * u;
    return (2*u3 - 3*u2 + 1) * a + (u3 - 2*u2 + u) * ta + (3*u2 - 2*u3) * b + (u3 - u2) * tb;
  };
  function pointsAt(p) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], h = b[0] - a[0], u = Math.min(1, Math.max(0, (p - a[0]) / h));
    const slope = (j, q, c) => { // pendiente monótona: sin rebotes entre claves
      if (j <= 0 || j >= K.length - 1) return 0;
      const d0 = (K[j][1][q][c] - K[j-1][1][q][c]) / (K[j][0] - K[j-1][0]);
      const d1 = (K[j+1][1][q][c] - K[j][1][q][c]) / (K[j+1][0] - K[j][0]);
      return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
    };
    return a[1].map((_, q) => [0, 1].map(c => herm(a[1][q][c], b[1][q][c], slope(i, q, c) * h, slope(i + 1, q, c) * h, u)));
  }
  const Z = new Float32Array(NP * NS), Y = new Float32Array(NP * NS), A = new Float32Array(NP * NS);
  for (let r = 0; r < NP; r++) {
    const P = pointsAt(PMIN + r * (PMAX - PMIN) / (NP - 1));
    const kn = [0]; for (let i = 1; i < P.length; i++) kn.push(kn[i-1] + Math.sqrt(Math.hypot(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1])) + 1e-4);
    const tan = P.map((_, i) => [0, 1].map(c => {
      if (i === 0 || i === P.length - 1) return c === 0 ? 5 : 0;
      const h0 = kn[i]-kn[i-1], h1 = kn[i+1]-kn[i];
      return ((P[i][c]-P[i-1][c])/h0*h1 + (P[i+1][c]-P[i][c])/h1*h0) / (h0+h1);
    }));
    for (let j = 0; j < NS; j++) {
      const k = j / (NS - 1) * SEG, i = Math.min(SEG - 1, k | 0), u = k - i, h = kn[i+1] - kn[i];
      Z[r*NS+j] = herm(P[i][0], P[i+1][0], tan[i][0]*h, tan[i+1][0]*h, u);
      Y[r*NS+j] = herm(P[i][1], P[i+1][1], tan[i][1]*h, tan[i+1][1]*h, u);
    }
    A[r*NS+NS-1] = 70;
    for (let j = NS - 2; j >= 0; j--) A[r*NS+j] = A[r*NS+j+1] - Math.hypot(Z[r*NS+j+1]-Z[r*NS+j], Y[r*NS+j+1]-Y[r*NS+j]);
  }

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function bil(T, p, s) {
    const fr = clamp((p - PMIN) / (PMAX - PMIN), 0, 1) * (NP - 1), fs = clamp(s, 0, 1) * (NS - 1);
    const r = Math.min(NP - 2, fr | 0), j = Math.min(NS - 2, fs | 0), a = fr - r, b = fs - j, o = r * NS + j;
    return (T[o]*(1-b) + T[o+1]*b)*(1-a) + (T[o+NS]*(1-b) + T[o+NS+1]*b)*a;
  }
  // Variación a lo largo de la cresta (idéntica en el shader)
  const hmod = x => .95 + .06*Math.sin(x*.031) + .04*Math.sin(x*.077 + 1);
  function phase(x, e) {
    const a = x - e.x1, b = e.x2 - x, k = 14, h = clamp(.5 + .5*(b - a)/k, 0, 1);
    const m = b*(1-h) + a*h - k*h*(1-h);
    return clamp(m + 2*Math.sin(x*.21) + 1.2*Math.sin(x*.53), PMIN, PMAX);
  }
  function point(x, s, e) { const p = phase(x, e); return [x, bil(Y, p, s) * hmod(x), bil(Z, p, s)]; }
  function frame(x, s, e) {
    const d = .004, s0 = clamp(s - d, 0, 1), s1 = clamp(s + d, 0, 1);
    const a = point(x, s0, e), b = point(x, s1, e), c = point(x - .3, s, e), f = point(x + .3, s, e);
    let ty = b[1]-a[1], tz = b[2]-a[2]; const l = Math.hypot(ty, tz) || 1e-6; ty /= l; tz /= l;
    const xy = (f[1]-c[1])/.6, xz = (f[2]-c[2])/.6;
    let n = [ty*xz - tz*xy, tz, -ty]; const m = Math.hypot(...n); // Ps x Px
    return { n: n.map(v => v/m), t: [0, ty, tz], ds: l/(s1 - s0) };
  }
  // Punto más cercano del perfil a (y,z), con distancia firmada (positiva: fuera del agua)
  function closest(x, y, z, e, near) {
    const p = phase(x, e), hm = hmod(x);
    if (z > 70 || z < -70) return { s: z > 0 ? 1 : 0, d: y, p };
    let best = 1e9, bs = 0;
    const lo = near == null ? 0 : Math.max(0, near - .09), hi = near == null ? 1 : Math.min(1, near + .09), st = 1/(NS-1);
    let pz = bil(Z, p, lo), py = bil(Y, p, lo)*hm;
    for (let s = lo; s < hi - 1e-6; s += st) {
      const qz = bil(Z, p, s + st), qy = bil(Y, p, s + st)*hm, dz = qz-pz, dy = qy-py;
      const u = clamp(((z-pz)*dz + (y-py)*dy)/(dz*dz + dy*dy + 1e-9), 0, 1);
      const D = (z-pz-dz*u)**2 + (y-py-dy*u)**2;
      if (D < best) { best = D; bs = s + st*u; }
      pz = qz; py = qy;
    }
    const f = frame(x, bs, e), q = point(x, bs, e);
    const side = (y-q[1])*f.n[1] + (z-q[2])*f.n[2];
    return { s: bs, d: Math.sqrt(best)*(side < 0 ? -1 : 1), p, f, q };
  }
  const flow = y => Math.sqrt(Math.max(C*C - 2*G*y, 20));

  // Luz precalculada: cuánta agua atraviesa el sol (turquesa), sombra directa y cielo visible
  function light(sun) {
    const T = new Float32Array(NP*NS), L = new Float32Array(NP*NS), O = new Float32Array(NP*NS);
    const trace = (r, z0, y0, dz, dy) => {
      const ts = []; let pc = 0, ps = 0;
      for (let j = 0; j < NS; j += 2) {
        const o = r*NS + Math.min(j, NS-1), z = Z[o]-z0, y = Y[o]-y0, c = z*dy - y*dz, t = z*dz + y*dy;
        if (j && (c > 0) !== (pc > 0)) { const h = ps + (t-ps)*pc/(pc-c); if (h > 0) ts.push(h); }
        pc = c; ps = t;
      }
      return ts.sort((a, b) => a - b);
    };
    for (let r = 0; r < NP; r += 2) for (let j = 0; j < NS; j++) {
      const o = r*NS+j, a = r*NS+Math.max(0,j-1), b = r*NS+Math.min(NS-1,j+1);
      let tz = Z[b]-Z[a], ty = Y[b]-Y[a]; const l = Math.hypot(tz, ty)||1; tz/=l; ty/=l;
      const nz = -ty, ny = tz, zi = Z[o]-nz*.06, yi = Y[o]-ny*.06, zo = Z[o]+nz*.12, yo = Y[o]+ny*.12;
      let tt = 0, ll = 0;
      for (let q = -1; q <= 1; q++) {
        const dy = sun[1]*(1+q*.07), dz = sun[2], m = Math.hypot(dy, dz), h = trace(r, zi, yi, dz/m, dy/m);
        let w = h.length ? h[0] : 0; for (let i = 1; i+1 < h.length; i += 2) w += h[i+1]-h[i];
        w *= 1/m; tt += Math.exp(-w*.17)/3; ll += Math.exp(-Math.max(0,w-.35)*2)/3;
      }
      let vis = 0; for (let q = 0; q < 7; q++) {
        const an = (q+.5)/7*Math.PI, dz = Math.cos(an), dy = Math.sin(an);
        if (dz*nz + dy*ny > 0 && trace(r, zo, yo, dz, dy).length === 0) vis += Math.sin(an);
      }
      T[o] = tt; L[o] = ll; O[o] = clamp(vis/4.5, .06, 1);
    }
    for (let r = 1; r < NP; r += 2) for (let j = 0; j < NS; j++) for (const M of [T, L, O]) M[r*NS+j] = (M[(r-1)*NS+j] + M[(r+1)*NS+j])/2;
    return { T, L, O };
  }
  root.Wave = { PMIN, PMAX, NP, NS, SEG, G, C, Z, Y, A, bil, hmod, phase, point, frame, closest, flow, light };
})(typeof window !== 'undefined' ? window : globalThis);
