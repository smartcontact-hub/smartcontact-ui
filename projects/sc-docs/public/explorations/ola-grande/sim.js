// Física del surfista y reglas del juego. Sin DOM ni WebGL: se puede probar en Node.
(function (root) {
  const W = root.Wave;
  const V = {
    add: (a, b, k = 1) => [a[0]+b[0]*k, a[1]+b[1]*k, a[2]+b[2]*k], mul: (a, k) => [a[0]*k, a[1]*k, a[2]*k],
    dot: (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len: a => Math.hypot(a[0], a[1], a[2]),
    cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; },
    mix: (a, b, k) => [a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k, a[2]+(b[2]-a[2])*k],
    rot(v, k, a) { const c = Math.cos(a), s = Math.sin(a), d = V.dot(v, k)*(1-c), x = V.cross(k, v); return [v[0]*c+x[0]*s+k[0]*d, v[1]*c+x[1]*s+k[1]*d, v[2]*c+x[2]*s+k[2]*d]; },
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  class Sim {
    constructor() { this.t = 0; this.edge = { x1: -70, x2: 150 }; this.ev = []; this.score = 0; this.combo = 1; this.best = 0; this.steer = 0; this.auto = { dir: 1, up: false, t: 0, tube: 0 }; this.spawn(); }
    spawn() {
      const x = this.edge.x1 + 62, s = .66, q = W.point(x, s, this.edge), f = W.frame(x, s, this.edge);
      this.P = q; this.s = s; this.n = f.n; this.h = V.norm([1, f.t[1]*.7, f.t[2]*.7]); this.V = V.mul(this.h, 14);
      this.air = false; this.airT = 0; this.dead = 0; this.tube = 0; this.tubeT = 0; this.spin = 0; this.flip = 0; this.load = 0; this.grab = 0; this.safe = 1.5; this.combo = 1; this.lit = 0; this.slip = 0; this.auto.dir = 1;
    }
    emit(type, d) { this.ev.push({ type, ...d }); }
    die(why) { if (this.dead > 0) return; this.dead = 2.2; this.combo = 1; this.air = false; this.tube = 0; this.emit('wipe', { why }); }
    points(n, label) { const v = Math.round(n*this.combo); this.score += v; this.best = Math.max(this.best, this.score); this.emit('trick', { label, v, combo: this.combo }); this.combo = Math.min(8, this.combo+1); this.comboT = 9; }
    pilot(dt) { // surfea solo: para la portada y para probar
      const a = this.auto, p = this.P, e = this.edge, i = { steer: 0, pump: 1, stall: 0, flip: 0, grab: 0 }; a.t += dt;
      if (this.air) { a.up = false; i.steer = a.spin || 0; i.grab = 1; if (Math.abs(this.spin) > (a.goal || 0) - .5) i.steer = 0; return i; }
      if (a.dir > 0 && e.x2 - p[0] < 62) a.dir = -1;
      if (a.dir < 0 && p[0] - e.x1 < 50) { a.dir = 1; }
      let ang; const d = p[0]-e.x1;
      if (a.t > (a.next || 9)) { a.t = 0; const r = Math.random(); a.next = 8 + Math.random()*5; if (r < .55 && a.dir > 0) a.tube = 9; else if (r < .8 && d > 40) a.dir = -a.dir; }
      if (a.tube > 0 && a.dir > 0) { a.tube -= dt; ang = clamp((3.6 - p[1])*.2, -.7, .7); i.stall = d > 1 ? 1 : 0; i.pump = d < -3 ? 1 : 0; if (d < -13) a.tube = 0; }
      else {
        if (p[1] < 1.6 && !a.up) { a.up = true; a.jump = Math.random() < .6; a.spin = Math.random() < .5 ? 1 : -1; a.goal = Math.PI*(1 + (Math.random()*2|0)); }
        if (p[1] > (a.jump ? 12.6 : 8.6)) a.up = false;
        ang = a.up ? (a.jump ? 1.25 : .95) : -.85;
      }
      const f = W.frame(p[0], this.s, e), up = V.mul(f.t, -1), want = V.add([Math.cos(ang)*a.dir, 0, 0], up, Math.sin(ang));
      const side = V.dot(V.cross(this.h, want), f.n); i.steer = clamp(side*2.4 + (V.dot(this.h, want) < 0 ? Math.sign(side||1) : 0), -1, 1);
      return i;
    }
    step(dt, inp) {
      this.t += dt; const e = this.edge, P = this.P;
      const d1 = P[0]-e.x1, d2 = e.x2-P[0];
      const base = this.dead > 0 ? 5 : 7.5;
      e.x1 += clamp(base + 1 + (d1 > 46 ? .22 : .05)*(d1-46), 3, 19)*dt; e.x2 += clamp(base + .10*(125-d2), 2, 17)*dt;
      if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 1;
      if (this.dead > 0) { this.dead -= dt; this.wreck(dt); if (this.dead <= 0) { this.spawn(); this.emit('spawn', {}); } return; }
      this.safe -= dt; this.steer += (inp.steer - this.steer)*Math.min(1, dt*9); this.grab += ((this.air && inp.grab ? 1 : 0) - this.grab)*Math.min(1, dt*8);
      const N = 4, k = dt/N; for (let i = 0; i < N && this.dead <= 0; i++) this.air ? this.fly(k, inp) : this.ride(k, inp);
      this.checkTube(dt);
      if (P[2] < -17 && !this.air) this.die('Te has quedado detrás de la ola');
    }
    ride(dt, inp) {
      const e = this.edge; let c = W.closest(this.P[0], this.P[1], this.P[2], e, this.s); if (!c.f) return this.die('Fuera de la ola');
      const n = c.f.n, up = V.mul(c.f.t, -1), y = this.P[1];
      this.h = V.norm(V.add(this.h, n, -V.dot(this.h, n))); this.n = n; this.s = c.s;
      const u = V.mul(up, W.flow(y)*.22); let rel = V.add(this.V, u, -1); const sp = V.len(this.V);
      const turn = this.steer*(2.9 - clamp(sp-14, 0, 12)*.06)*dt;
      this.h = V.rot(this.h, n, turn); rel = V.rot(rel, n, turn*.9);
      const r = V.cross(this.h, n), vf = V.dot(rel, this.h), vl = V.dot(rel, r);
      let g = [0, -W.G, 0]; g = V.add(g, n, -V.dot(g, n));
      let a = V.add(g, r, -vl*8); a = V.add(a, this.h, -vf*Math.abs(vf)*.013 - (inp.stall ? Math.max(0, vf-5.5)*1.5 : 0));
      const drive = inp.pump ? 5.2 : 2.6; if (vf < 27 && !inp.stall) a = V.add(a, this.h, drive*(vf < 11 ? 1.7 : 1));
      if (this.P[2] > 21) a[2] -= (this.P[2]-21)*1.1; // la ola alcanza al que se queda delante
      this.slip = Math.abs(vl)*.5 + Math.abs(this.steer)*Math.max(0, sp-5)*.42; this.side = Math.sign(this.steer) || 1; this.load += (clamp(Math.abs(this.steer)*sp/16, 0, 1) - this.load)*dt*8;
      this.V = V.add(this.V, a, dt); this.P = V.add(this.P, this.V, dt);
      c = W.closest(this.P[0], this.P[1], this.P[2], e, this.s); if (!c.f) return this.die('Fuera de la ola');
      const k = c.s*W.SEG, vn = V.dot(this.V, c.f.n);
      const rise = V.dot(this.V, V.mul(c.f.t, -1)), lip = c.q[1] > 7.4 && rise > 1.8 && c.p > -12;
      this.rise = Math.max(rise, (this.rise||0) - 12*dt); if (lip && (k < 8.6 || (c.d > .02 && this.V[1] > 5 && k < 10.4))) return this.launch(inp);
      if (c.f.n[1] < -.12 && c.d > -.4) { this.air = true; this.airT = 0; this.spin = this.flip = 0; this.drop = true; this.up = c.f.n; this.V = V.add(this.V, c.f.n, 1.5); return; }
      this.P = V.add(this.P, c.f.n, -c.d); this.V = V.add(this.V, c.f.n, -vn); this.s = c.s; this.n = c.f.n;
      const v = V.len(this.V); if (v > 30) this.V = V.mul(this.V, 30/v);
      if (this.safe < 0 && c.p < -27 && k > 3.5 && k < 14) this.die('Te ha tragado la espuma');
    }
    launch(inp) {
      this.air = true; this.drop = false; this.airT = 0; this.spin = this.flip = 0; this.up = this.n; this.V[1] = clamp(Math.max(this.V[1], this.rise*.95) + 1.2, 6.5, 11.5);
      this.y0 = this.P[1]; const tf = 2*this.V[1]/8.6 + .35; this.V[2] = (5.2 - this.P[2])/tf; this.V[0] *= .92; this.emit('launch', {});
    }
    fly(dt, inp) {
      this.airT += dt; this.V[1] -= (this.drop ? 9.8 : 8.6)*dt; this.P = V.add(this.P, this.V, dt); this.slip = 0; this.load *= .98;
      const w = this.steer*6.0*dt, fl = (inp.flip || 0)*5.6*dt; this.spin += w; this.flip += fl;
      let up = this.up;
      this.h = V.rot(this.h, up, w); if (fl) { const r = V.cross(this.h, up); this.h = V.rot(this.h, r, fl); up = V.rot(up, r, fl); }
      if (!fl) { const want = V.norm(V.mix([0, 1, 0], this.V[1] < 0 ? [0, .55, .8] : [0, 1, 0], .8)); const q = V.dot(up, want) > -.2 ? 2.8 : 5; up = V.norm(V.mix(up, want, Math.min(1, q*dt))); }
      this.h = V.norm(V.add(this.h, up, -V.dot(this.h, up)));
      if (this.V[1] < 0 && Math.abs(inp.steer) < .2 && !fl) { // al bajar sin tocar nada, la tabla busca la dirección de avance
        let d = V.norm(V.add(this.V, up, -V.dot(this.V, up))); if (V.dot(d, this.h) < 0) d = V.mul(d, -1); this.h = V.norm(V.mix(this.h, d, Math.min(1, 5*dt))); }
      this.up = up; this.n = up;
      const c = W.closest(this.P[0], this.P[1], this.P[2], this.edge); this.s = c.s;
      if (this.airT < .12 || c.d > 0.02) return; if (!c.f) return this.die('Fuera de la ola');
      const n = c.f.n, vn = V.dot(this.V, n); if (vn > 0) return;
      const hv = V.norm(V.add(this.V, n, -vn)), al = V.dot(V.norm(V.add(this.h, n, -V.dot(this.h, n))), hv), big = this.airT > .5;
      if (this.safe < 0 && (V.dot(up, n) < .12 || (big && Math.abs(al) < .38))) return this.die('Mal aterrizaje');
      this.air = false; this.P = V.add(this.P, n, -c.d); const sp = V.len(this.V); this.V = V.mul(hv, Math.max(10, sp*.93)); if (al < 0) this.h = V.mul(this.h, -1); this.n = n; this.s = c.s; this.load = 1;
      this.emit('land', { power: Math.min(1, -vn/12) });
      if (!this.drop && this.airT > .55) {
        const half = Math.round(Math.abs(this.spin)/Math.PI), fl2 = Math.round(Math.abs(this.flip)/(2*Math.PI)); const name = [];
        if (fl2) name.push(fl2 > 1 ? 'Doble mortal' : 'Mortal'); if (half) name.push(half*180 + '°'); if (this.grab > .5) name.push('con agarre'); if (!half && !fl2) name.unshift('Aéreo');
        this.points(100 + this.airT*90 + half*130 + fl2*450 + (this.grab > .5 ? 80 : 0), name.join(' '));
      }
    }
    checkTube() {
      const p = W.phase(this.P[0], this.edge), dt = 1/60; let inside = false;
      if (!this.air && p < 4 && p > -28 && this.P[2] < 12 && this.P[2] > 0 && this.P[1] < 9.5) {
        const tip = W.bil(W.Z, p, 7/W.SEG), ty = W.bil(W.Y, p, 6/W.SEG); inside = this.P[2] < tip - .3 && this.P[1] < ty + 2; }
      if (inside) { this.tubeT += dt; this.tube = Math.min(1, this.tube + dt*3); if (this.tubeT > .5) this.score += 4*this.combo; }
      else { this.tube = Math.max(0, this.tube - dt*2); if (this.tubeT > .9 && this.tube === 0) { this.points(200*this.tubeT, `Tubo ${this.tubeT.toFixed(1)} s`); } if (this.tube === 0) this.tubeT = 0; }
    }
    wreck(dt) {
      this.V = V.mul(this.V, 1 - dt*1.6); this.V[1] -= 9*dt; this.P = V.add(this.P, this.V, dt);
      const c = W.closest(this.P[0], this.P[1], this.P[2], this.edge); if (c.d < 0 && c.f) { this.P = V.add(this.P, c.f.n, -c.d*.5); this.V = V.add(this.V, c.f.n, 9*dt + .2); }
      this.h = V.norm(V.rot(this.h, [.3, .5, .8], 4*dt)); this.n = V.norm(V.rot(this.n, [.3, .5, .8], 4*dt)); this.h = V.norm(V.add(this.h, this.n, -V.dot(this.h, this.n)));
    }
  }
  root.Sim = Sim; root.V3 = V;
})(typeof window !== 'undefined' ? window : globalThis);
