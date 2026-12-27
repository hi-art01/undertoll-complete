// The camera. It follows on springs, feels for walls before it meets them, keeps you and what you fight in one picture, and takes some of every blow.
import { v, clamp, lerp, damp, angle, ss } from './vec.js'
import { NO } from './solid.js'
import { G } from './look.js'
import { flat, bear } from './mind.js'

/** a spring that never overshoots: x goes to `to` in about T seconds, its speed kept in s[i] */
const glide = (x, to, s, i, T, dt, max = 1e9) => { const w = 2 / T, q = w * dt, e = 1 / (1 + q + .48 * q * q + .235 * q * q * q), d = clamp(x - to, -max * T, max * T), u = (s[i] + w * d) * dt; s[i] = (s[i] - w * u) * e; return x - d + (d + u) * e }
const X = 0, Y = 1, Z = 2, YAW = 3, PITCH = 4, SIDE = 5, WANT = 6, DD = 7, FOV = 8, OFF = 9, HILL = 10
// feelers around the line of sight: turned by, raised by, how much each one counts
const FEEL = [[.20, 0, .5], [-.20, 0, .5], [.46, 0, .2], [-.46, 0, .2], [0, .24, .35]]
// where to feel for walls behind: angles off the line of sight
const SPREAD = [-1.25, -.8, -.4, 0, .4, .8, 1.25]

export class Eye {
  constructor(E, S) { this.E = E; this.S = S; E.eye = this; this.yaw = 0; this.pitch = .16; this.piv = [0, 1.6, 0]; this.fov = 58; this.flickT = 0; this.cut = null; this.reset() }
  reset() { this.s = new Float64Array(11); this.kp = [0, 0, 0]; this.kv = [0, 0, 0]; this.roll = this.rollV = 0; this.peek = [0, 0]; this.fl = 0; this.idle = 9; this.side = .3; this.lean = 1; this.leanT = 0; this.want = 3.8; this.dd = null; this.free = 0; this.tight = 0; this.off = 0; this.hill = 0; this.to = null; this.stare = null; this.was = null; this.rise = this.riseV = this.riseTo = 0; this.thin = 0; this.blind = this.blindT = this.wallT = 0; this.pl = [{ n: [0, 1], g: 9, c: 0, k: 0 }, { n: [0, 1], g: 9, c: 0, k: 0 }]; G.cutK.value.set(0, 0, 0, 0) }
  snap(a) { this.reset(); this.piv = v.add(a.p, [0, 1.5, 0]); this.yaw = a.yaw; this.pitch = .16 }
  /** swing round behind someone */
  centre(a) { this.to = a.yaw }
  /** best foe to fix on, optionally to one side of the current one */
  find(a, side = 0) { let b = null, bs = 1e9; const cur = this.S.actors.get(a.lock); for (const y of this.S.foes(a)) { if (y === cur && side || y.asleep || y.gone) continue; const d = flat(a, y); if (d > (y.def.boss ? 45 : 24)) continue; const an = angle(this.yaw, bear(a, y)); if (side && Math.sign(-an) !== side) continue; if (!side && Math.abs(an) > 1.3 && d > 5) continue; const s = d * (1 + Math.abs(an) * 1.6); if (s < bs && this.S.solid.ray(v.add(a.p, [0, 1.6, 0]), y.mid(), 0, true) > .9) { bs = s; b = y } } return b }
  /** a blow the camera feels: which way, how hard */
  kick(d, k) { k *= this.E.shakeK ?? 1; for (let i = 0; i < 3; i++) this.kv[i] += d[i] * k * 1.5; this.rollV += (d[0] * Math.cos(this.yaw) - d[2] * Math.sin(this.yaw)) * k * .5 }
  /** the lens jumps in and eases back */
  punch(k) { this.jab = Math.max(this.jab || 0, k * (this.E.shakeK ?? 1)) }
  /** lean in on someone for a moment without taking the reins */
  gaze(a, len) { this.stare = { a, t: 0, len } }
  /** a short directed shot; f gets progress and the camera */
  play(len, f, end) { this.stare = null; this.cut = { t: 0, len, f, end } }
  /** where the walls behind you stand: each a line on the ground, by the way it faces and how far off it is */
  walls(dt, o, yaw) {
    const P = this.pl; if ((this.wallT -= dt) <= 0) {
      this.wallT = .07; const X = this.S.solid, F = 4.6, H = SPREAD.map(s => { const y = yaw + Math.PI + s, d = [Math.sin(y), Math.cos(y)], k = X.ray(o, [o[0] + d[0] * F, o[1], o[2] + d[1] * F], .06, false) * F; return k < F - .1 ? [d[0] * k, d[1] * k, Math.max(.3, k)] : null })
      const line = l => { l = l.filter(Boolean); if (!l.length) return null; let W = 0, x = 0, z = 0; for (const [a, b, k] of l) { const w = 1 / (k * k); W += w; x += a * w; z += b * w } x /= W; z /= W; let n; if (l.length > 1) { let A = 0, B = 0, C = 0; for (const [a, b, k] of l) { const w = 1 / (k * k), p = a - x, q = b - z; A += w * p * p; B += w * p * q; C += w * q * q } const t = .5 * Math.atan2(2 * B, A - C); n = [-Math.sin(t), Math.cos(t)] } else { const q = Math.hypot(x, z); n = [-x / q, -z / q] } if (n[0] * x + n[1] * z > 0) n = [-n[0], -n[1]]; return { n, g: Math.max(.42, Math.min(...l.map(([a, b]) => -(n[0] * a + n[1] * b))) - .14) } }
      let a = line(H.slice(0, 4)), b = line(H.slice(3)); if (a && b && a.n[0] * b.n[0] + a.n[1] * b.n[1] > .86) a = b = line(H); a ??= b; b ??= a; if (a) { const f = (p, q) => p.n[0] * q.n[0] + p.n[1] * q.n[1]; if (f(P[0], b) + f(P[1], a) > f(P[0], a) + f(P[1], b) + .01) [a, b] = [b, a] } this.wl = a ? [a, b] : null
    }
    P.forEach((p, i) => { const t = this.wl?.[i]; p.on = !!t; if (t) { const q = p.k < .04 ? 1 : 1 - Math.exp(-11 * dt), x = lerp(p.n[0], t.n[0], q), z = lerp(p.n[1], t.n[1], q), l = Math.hypot(x, z) || 1; p.n = [x / l, z / l]; p.g = lerp(p.g, t.g, q) } p.c = p.n[0] * o[0] + p.n[1] * o[2] - p.g }); return P
  }

  update(dt, a, inp, input) {
    if (this.cut) { G.cutK.value.set(0, 0, 0, 0); this.cut.t += dt; const c = this.cut, k = clamp(c.t / c.len); c.f(k, this.E.cam); if (c.t >= c.len) { this.cut = null; c.end?.() } return }
    const S = this.S, solid = S.solid, s = this.s, big = a.def.boss ? a.def.h / 1.9 : 1, t = a.target()
    if (t && (!t.alive || t.gone || flat(a, t) > (t.def.boss ? 60 : 34))) { a.lock = null; if (a.alive && !t.alive) { const n = this.find(a); if (n && n.awake && flat(a, n) < (n.def.boss ? 30 : 11) && Math.abs(angle(this.yaw, bear(a, n))) < 1.3) a.lock = n.id } }
    // eyes let go of a small foe that has been behind stone for a while
    else if (t && !a.bossy && !t.def.boss) { if ((this.blindT -= dt) <= 0) { this.blindT = .2; this.blind = solid.ray(v.add(a.p, [0, 1.6, 0]), t.mid(), 0, true) < .95 ? this.blind + .2 : 0; if (this.blind > 2.4) { this.blind = 0; a.lock = null } } } else this.blind = 0
    const L = a.lock && !a.bossy ? S.actors.get(a.lock) : null, d = L ? Math.max(.8, flat(a, L)) : 99, afar = L ? clamp((d - 9) / 9) : 0, D = this.dd ?? this.want, moving = inp.m > .3 && a.alive
    this.idle = Math.abs(inp.lx) + Math.abs(inp.ly) > 2e-4 ? 0 : this.idle + dt; this.flickT -= dt; if ((L?.id || null) !== this.was) { this.was = L?.id || null; if (!L) { this.yaw += this.peek[0]; this.pitch = clamp(this.pitch + this.peek[1], -.75, 1.15); this.peek = [0, 0]; s[YAW] = s[PITCH] = 0 } this.to = null }

    // ---- where to look
    let off = 0
    if (L) {
      this.yaw = glide(this.yaw, this.yaw + angle(this.yaw, bear(a, L)), s, YAW, lerp(.40, .19, clamp((d - .8) / 3)) + .13 * afar, dt, lerp(6.5, 3, afar))
      // tilt until the top of them and the ground they stand on are both in frame
      const cy = this.piv[1] + Math.sin(this.pitch) * D, top = Math.max(L.p[1] + (L.lift || 0) + L.def.h * (L.def.huge ? .9 : 1), L.body.mouth ? L.body.mouth().p[1] + .7 : -99), hi = Math.atan2(top - cy, D + d), lo = Math.atan2(L.p[1] + (L.lift || 0) * .5 - cy, D + d); let p = clamp(.17 + .12 * clamp((4 - d) / 3), 0, .40 - hi); p = Math.max(p, -lo - .43); this.pitch = glide(this.pitch, clamp(Math.min(p, .40 - hi), -.40, .62), s, PITCH, .34, dt)
      // a hard flick changes foe, a gentle push peeks past this one
      this.fl = this.fl * Math.exp(-14 * dt) + inp.lx; const f = input.flick || (Math.abs(this.fl) > .19 ? Math.sign(this.fl) : 0) || Math.sign(input.wheel)
      if (f && this.flickT <= 0) { const n = this.find(a, f); if (n) { a.lock = n.id; this.flickT = .35; this.fl = 0; this.peek = [0, 0]; S.au.play('ui') } }
      const e = Math.exp(-(this.idle > .15 + afar * .5 ? lerp(3.2, 1.3, afar) : .4) * dt), reachP = lerp(.7, 1.5, afar), q = lerp(.55, .9, afar); this.peek[0] = clamp(this.peek[0] * e - inp.lx * q, -reachP, reachP); this.peek[1] = clamp(this.peek[1] * e + inp.ly * q, -.35, .5); off = Math.atan2(this.side, D + d) * .85
    } else {
      this.yaw -= inp.lx; this.pitch = clamp(this.pitch + inp.ly, -.75, 1.15); if (this.idle === 0) this.to = null
      if (this.to !== null) { this.yaw = glide(this.yaw, this.yaw + angle(this.yaw, this.to), s, YAW, .16, dt); this.pitch = glide(this.pitch, .16, s, PITCH, .2, dt); if (Math.abs(angle(this.yaw, this.to)) < .01) { this.to = null; s[YAW] = s[PITCH] = 0 } }
      // left alone it drifts round behind you, gently, and lifts its head on the way down a slope
      else if (moving && !input.down.guard) { const pad = input.usePad, k = clamp((this.idle - (pad ? .25 : .7)) / .9); this.yaw += Math.sin(angle(this.yaw, Math.atan2(a.v[0], a.v[1]))) * (pad ? .95 : .5) * k * dt; if (pad && this.idle > 1.6) this.pitch = damp(this.pitch, .16, .8, dt) }
    }
    this.off = glide(this.off, off, s, OFF, .3, dt)
    let hill = 0; if (moving && !a.lift && !L) { const l = Math.hypot(a.v[0], a.v[1]); if (l > 1) { const f = solid.floor(a.p[0] + a.v[0] / l * 2.6, a.p[2] + a.v[1] / l * 2.6); if (f !== NO && Math.abs(f - a.p[1]) < 3) { const q = Math.atan2(f - a.p[1], 2.6) * Math.cos(angle(this.yaw, Math.atan2(a.v[0], a.v[1]))); hill = clamp(q < 0 ? -q * .42 : -q * .30, -.16, .26) } } } this.hill = glide(this.hill, hill, s, HILL, .7, dt)

    // ---- what it hangs from
    const T = v.add(a.p, [0, (a.bossy ? a.def.h * (a.def.huge ? 1.2 : .92) : 1.52 + (a.is('sit') ? -.4 : 0)) + (a.lift || 0) * .7, 0]); if (Math.hypot(T[0] - this.piv[0], T[1] - this.piv[1], T[2] - this.piv[2]) > 4.5) { this.piv = T.slice(); s[X] = s[Y] = s[Z] = 0 }
    if (L) { const q = Math.min(.55, d * .07) / d; T[0] += (L.p[0] - a.p[0]) * q; T[2] += (L.p[2] - a.p[2]) * q } this.piv[0] = glide(this.piv[0], T[0], s, X, .095, dt); this.piv[2] = glide(this.piv[2], T[2], s, Z, .095, dt); this.piv[1] = glide(this.piv[1], T[1], s, Y, .20, dt)
    this.tight = damp(this.tight, clamp((1.9 - D) / 1.2), 3.5, dt); { const w = [this.riseV]; this.rise = glide(this.rise, this.riseTo, w, 0, .42, dt); this.riseV = w[0] }
    const yaw = this.yaw + this.off + this.peek[0], pitch = clamp(this.pitch + this.peek[1] + this.hill + this.rise + (a.bossy ? a.def.huge ? .32 : .2 : 0), -.75, 1.2), base = v.add(this.piv, [0, .22 * this.tight, 0])
    const way = (y, p) => { const c = Math.cos(p); return [-Math.sin(y) * c, Math.sin(p), -Math.cos(y) * c] }, right = [-Math.cos(yaw), 0, Math.sin(yaw)], reach = (o, y, p, l) => solid.ray(o, v.mad(o, way(y, p), l + .3), .22, false) * (l + .3) - .3

    // ---- how far back: more for the tall, the many, and whatever is about to go off
    let want = 3.7; if (a.bossy) want = 2.8 + a.def.h * 1.4; else { let n = 0; for (const y of S.foes(a)) if (y.alive && y.lock === a.id && flat(a, y) < 9) n++; if (L) { want = 3.85 + (L.def.boss ? .55 : 0) + clamp((L.def.h - 2.2) * .62, 0, 2.5); if (L.busy() && (L.act.m.ev || L.act.m.turnover)) want += .55 } want += Math.min(1, Math.max(0, n - 1) * .35) + (a.runs > .3 ? .3 : 0) } this.want = glide(this.want, want * (this.zoom || 1), s, WANT, .55, dt)
    // a wall behind you does not push the eye into your back: it fades, and the eye stays outside it
    const near = Math.min(this.want, L ? 2.9 : 2.6), P = this.walls(dt, base, yaw), past = (o, y, p, h) => { if (h >= near || a.bossy) return h; const q = way(y, p); for (const u of P) { const s = u.on ? -(u.n[0] * q[0] + u.n[1] * q[2]) : 0; if (s > .05 && h > (u.n[0] * o[0] + u.n[1] * o[2] - u.c) / s - .45 - .3 / s) return near } return h }
    // a boss with a wall at its back is seen from above
    if (a.bossy && (this.leanT -= dt) <= 0) { this.leanT = .18; const p0 = pitch - this.rise; let k = reach(base, yaw, p0, this.want), b = 0; if (k < this.want * .7) for (const r of [.25, .5, .75, .95]) { const q = reach(base, yaw, Math.min(1.2, p0 + r), this.want) - r * 1.2 + (r === this.riseTo ? .4 : 0); if (q > k + .4) { k = q; b = r } } this.riseTo = b }
    // the shoulder with more room behind it
    if (!a.bossy && (this.leanT -= dt) <= 0) { this.leanT = .18; { const p0 = pitch - this.rise, up = clamp(.62 - p0, 0, .55), worth = r => Math.min(near, past(base, yaw, p0 + r, reach(base, yaw, p0 + r, this.want))) - r * 1.3 + (r && this.riseTo ? .35 : 0), at = worth(0); this.riseTo = at < 1.7 && up && worth(up) > at + .3 ? up : 0 } const by = k => solid.ray(base, v.mad(base, right, k), .1, false), hug = by(1.1) - by(-1.1); this.hug = damp(this.hug || 0, Math.abs(hug), 6, .18); if (Math.abs(hug) > .12) { this.lean = Math.sign(hug); this.sway = 0 } const r = k => past(base, yaw, pitch, reach(v.mad(base, right, .5 * k), yaw, pitch, this.want)), g = Math.abs(hug) > .12 ? 0 : r(1) - r(-1); if (Math.abs(g) > .7 && Math.sign(g) !== this.lean) { if ((this.sway = (this.sway || 0) + 1) > 2) { this.lean = Math.sign(g); this.sway = 0 } } else this.sway = 0 }
    // a boss is wide: look past its shoulder, never through its back
    let sd = a.bossy ? a.def.huge ? 2.6 : .6 + a.r * 1.1 : this.lean * ((L ? (L.def.huge ? .35 : .52) : .32) + .22 * (this.hug || 0)) * (1 - .6 * this.tight); if (sd) { const m = Math.abs(sd) + .25, k = solid.ray(base, v.mad(base, right, Math.sign(sd) * m), .12, false) * m - .25; sd = Math.sign(sd) * clamp(k, 0, Math.abs(sd)) } this.side = glide(this.side, sd, s, SIDE, .32, dt); const piv = v.mad(base, right, this.side)

    // ---- what is in the way, and what soon will be
    let hard = past(piv, yaw, pitch, reach(piv, yaw, pitch, this.want)); for (const y of S.actors.values()) if (y.def.huge && y !== a && y.alive && !y.gone) { const w = way(yaw, pitch), ox = piv[0] - y.p[0], oz = piv[2] - y.p[2], r = y.r + .35, B = ox * w[0] + oz * w[2], A = w[0] * w[0] + w[2] * w[2], C = ox * ox + oz * oz - r * r; if (C < 0 || B > 0) continue; const q = B * B - A * C; if (q < 0) continue; const l = (-B - Math.sqrt(q)) / A; if (piv[1] + w[1] * l < y.p[1] + y.def.h) hard = Math.min(hard, l - .2) }
    // something narrow passing between: wait for it to pass
    let wait = false; if (hard < this.want - .3 && this.dd > hard + .3) { const back = solid.ray(v.mad(piv, way(yaw, pitch), this.want), piv, .02, true) * this.want; if (back > .25 && this.want - hard - back < 1.5) { this.thin += dt; wait = this.thin < .45 } } else this.thin = Math.max(0, this.thin - dt * 2)
    hard = clamp(hard, .55, this.want); let soft = hard, turn = 0; for (const [y, p, w] of FEEL) { const k = clamp(past(piv, yaw + y, pitch + p, reach(piv, yaw + y, pitch + p, this.want)), .55, this.want); soft = Math.min(soft, lerp(this.want, k, w)); if (y) turn += Math.sign(y) * k * w } if (!L && !a.bossy && moving && this.idle > .4) this.yaw += clamp(turn / this.want, -1, 1) * .3 * dt
    const go = Math.max(soft, Math.min(hard, 1.5)); if (this.dd === null) { this.dd = go; s[DD] = 0 } else if (wait) { s[DD] = 0 } else if (hard < this.dd - .02 && hard < soft + .01) { this.dd = Math.min(glide(this.dd, hard, s, DD, .085, dt), hard + 1.5); this.free = .22 } else if (go < this.dd) { this.dd = glide(this.dd, go, s, DD, .2, dt); this.free = .22 } else if ((this.free -= dt) <= 0) this.dd = glide(this.dd, go, s, DD, .5, dt)
    const w = way(yaw, pitch); let p = v.mad(piv, w, this.dd), out = false; for (const u of P) { const s = u.n[0] * p[0] + u.n[1] * p[2] - u.c; u.k = damp(u.k, u.on && !a.bossy ? clamp((.5 - s) / .35) : 0, 12, dt); if (u.on && s < 0) out = true } G.cutA.value.set(P[0].n[0], 0, P[0].n[1], P[0].c); G.cutB.value.set(P[1].n[0], 0, P[1].n[1], P[1].c); G.cutK.value.set(P[0].k, P[1].k, a.p[1] + .1, this.dd)
    const f = out ? NO : solid.floor(p[0], p[2]); if (f !== NO && p[1] < f + .24) p[1] = f + .24

    // ---- the picture
    let look = v.mad(piv, w, -4), fov = 58 + (a.runs > .3 ? 5 : 0) + (a.act?.n === 'riposte' ? -9 : 0) + (a.busy() && a.act.m.ghost ? 4 : 0) - (a.act?.n === 'c' ? 3 : 0); if (L) { const m = L.aim(), q = v.sub(m, piv), l = v.len(q); look = v.mix(look, v.mad(piv, q, Math.min(1, 6 / l)), .10) }
    if (this.stare) { const g = this.stare; g.t += dt; const k = g.t / g.len; if (k >= 1 || !g.a.alive || g.a.gone) this.stare = null; else { const h = g.a.def.h, m = v.add(g.a.p, [0, h * .6 + (g.a.lift || 0), 0]), n = v.norm([p[0] - m[0], 0, p[2] - m[2]]), l = 1.6 + h * 1.25, q = v.mad(v.add(m, [n[0] * l, -h * .22, n[2] * l]), right, this.lean * (.9 + h * .35)), o = v.mad(m, v.sub(q, m), solid.ray(m, q, .25)), u = ss(0, .26, k) * (1 - ss(.66, 1, k)); if (v.dist(p, m) > l) p = v.mix(p, o, u * .8); look = v.mix(look, m, u); fov -= 8 * u; const e = solid.floor(p[0], p[2]); if (e !== NO && p[1] < e + .24) p[1] = e + .24 } }
    for (let i = 0; i < 3; i++) { this.kv[i] += (-190 * this.kp[i] - 17 * this.kv[i]) * dt; this.kp[i] = clamp(this.kp[i] + this.kv[i] * dt, -.3, .3) } this.rollV += (-160 * this.roll - 15 * this.rollV) * dt; this.roll = clamp(this.roll + this.rollV * dt, -.08, .08)
    const c = this.E.cam; c.position.set(p[0] + this.kp[0], p[1] + this.kp[1], p[2] + this.kp[2]); c.up.set(0, 1, 0); c.lookAt(look[0] + this.kp[0] * .4, look[1] + this.kp[1] * .4, look[2] + this.kp[2] * .4); c.rotateZ(this.roll); this.fov = glide(this.fov, fov, s, FOV, .3, dt); this.jab = (this.jab || 0) * Math.exp(-4.5 * dt); const f1 = this.fov - 11 * this.jab; if (Math.abs(c.fov - f1) > .02) { c.fov = f1; c.updateProjectionMatrix() }
    a.body.sees = this.dd; a.body.root.visible = !a.gone && a.dis < .99 && this.dd > .75 * big
    for (const y of S.actors.values()) if (y !== a) { const dy = p[1] - y.p[1] - (y.lift || 0); y.hide = !y.def.huge && Math.hypot(p[0] - y.p[0], p[2] - y.p[2]) < y.r + .32 && dy < y.def.h + .2 }
    S.au.ear.p = p; S.au.ear.yaw = yaw + Math.PI
  }
}
