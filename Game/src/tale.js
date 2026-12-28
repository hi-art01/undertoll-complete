// The story as it happens: scenes, the figures in them, echoes of old hours, and the end.
import * as T from 'three'
import { pak, Human } from './body.js'
import { CAST, movesOf } from './cast.js'
import * as M from './moves.js'
import { LEVELS } from './levels.js'
import { NO } from './solid.js'
import { flat, bear } from './mind.js'
import { TINTS, give } from './save.js'
import { v, clamp, lerp, angle, ease, TAU } from './vec.js'
import { ALLY_SAY } from './people.js'
import { WAKE, REWAKE, ARRIVE, MEET, FIRES, GATE, BOSS, SLEPT, ECHOES, TOPICS, STONE, FRIEND, CHOICE, END, greet } from './words.js'

import { PEOPLE } from './people.js'
const R = Math.random, SEA = '#7fe8d8', GOLD = '#ffd89a', reading = t => clamp(1.6 + t.length * .054, 2.6, 8), dir = (y, d = 1) => [Math.sin(y) * d, 0, Math.cos(y) * d]
/** how each voice murmurs: pitch, and how rough */
const VOICE = { 'The Oracle': [430, 0], Maren: [430, 0], 'A daughter': [450, 0], 'King Osmund': [120, 1], 'Bell Warden': [58, 1], 'The Buried': [70, 1], 'Redhorn Reaver': [88, 1], 'The Reaver': [88, 1], 'Oathbound Stag': [96, 1], 'Ashen Regent': [128, 0], 'The Regent': [128, 0], 'Pale Cantor': [240, 0], 'The Cantor': [240, 0], 'Vesper Seraph': [340, 0], 'Mother Vesper': [340, 0], 'Mother of Whichs': [290, 1], 'The nurse': [290, 0], Ona: [300, 0], 'Ona, Moon Reader': [300, 0] }
const packs = who => who === 'hero' ? ['who/hero', 'gear/sunblade', 'gear/dawnshield', 'gear/longbow'] : CAST[who].load || ['who/' + who]
for (const e of ECHOES) { const L = LEVELS[e.at]; L.load = [...new Set([...(L.load || []), ...packs(e.who[0][0])])] }
/** the light at the end */
const DAWN = { fogA: '#4a4a58', fogB: '#d8a888', fog: .0055, fall: .10, base: -5, sunPow: 3, dir: [.45, .20, -.87], halo: '#ffb070', rim: '#ffd0a0', wet: .3, grim: .3, tint: '#e8dccc', top: '#38507c', mid: '#c89a88', moon: '#fff0d8', moonS: .10, cloud: .55, stars: .1, sun: '#ffd8a8', sunK: 3.6, amb: 1.5, env: 1.3, sky: '#8a90a8', ground: '#4a3a30', grade: { exposure: 1.5, sat: 1.12 } }
const EVEN = { fogA: '#241c30', fogB: '#8a4a4a', fog: .006, fall: .10, base: -4, sunPow: 4, dir: [-.55, .14, .74], halo: '#e07038', rim: '#e0a070', wet: .4, grim: .4, tint: '#d8c0b0', top: '#121838', mid: '#6a4058', moon: '#ffd0a0', moonS: .09, cloud: .7, stars: .9, sun: '#ffb070', sunK: 3.0, amb: 1.2, env: 1.15, sky: '#5a4a68', ground: '#2a1c18', grade: { exposure: 1.5, sat: 1.12 } }

export const Tale = {
  taleInit() { this.tale = null; this.shades = []; this.dues = []; this.spots = [] },

  // ---- playing a scene
  /** shots one after another, each { len, cam(k, t) → { p, at, fov }, say: [who, words], on, dark }. a shot with no camera carries on with the last one */
  scene(shots, o = {}) {
    const me = this.S.me; if (!me || this.state !== 'play' || this.eye.cut) return false; let t = 0, last = null
    for (const s of shots) { s.len ??= s.say ? reading(s.say[1]) : 2.4; s.t0 = t; t += s.len; if (s.cam) { last = s; s.run = s.len } else if (last) last.run += s.len }
    const C = this.tale = { shots, i: -1, o, len: t, kept: [], hold: 0, at: this.level }; me.lock = null; me.guard = false; me.v = [0, 0]; me.safe = Math.max(me.safe || 0, t + 2); this.ui.closeAll(); if (!this.net.on) for (const y of this.S.actors.values()) if ((!y.hero || y.team === 'still') && y.own && !y.held && !y.def.folk) { y.held = true; C.kept.push(y) }
    this.ui.film(true); this.eye.play(t, (k, cam) => this.shotAt(C, cam), () => this.sceneEnd(C)); C.cut = this.eye.cut; this.shotAt(C, this.E.cam); return true
  },
  shotAt(C, cam) {
    const t = C.cut ? C.cut.t : 0; while (C.i < 0 || C.i < C.shots.length - 1 && t >= C.shots[C.i + 1].t0) { const s = C.shots[++C.i]; s.on?.(); if (s.cam) { C.cam = s; this.tick = 9 } const w = s.say || []; this.ui.line(w[0], w[1]); if (w[1]) { const [f, r] = VOICE[w[0]] || Object.values(PEOPLE).find(p => p.n === w[0])?.voice || [170, 0]; if (w[0]) this.au.play('speak', null, .5, [f, clamp(Math.round(w[1].length / 9), 2, 9), r]) } }
    const s = C.shots[C.i], c = C.cam; this.E.fx.dark = s.dark === 'full' ? 1 : s.dark === 'in' ? 1 - clamp((t - s.t0) / 1.3) : s.dark === 'out' ? clamp((t - s.t0 - s.len + 1.2) / 1.1) : 0; if (!c) return
    const q = c.cam(clamp((t - c.t0) / c.run), t - c.t0), p = q.p.slice(), f = this.W.solid.floor(p[0], p[2]); if (f !== NO && p[1] < f + .3 && !q.low) p[1] = f + .3; const w = .012; cam.position.set(p[0] + w * Math.sin(t * .9), p[1] + w * Math.sin(t * 1.27 + 1), p[2] + w * Math.sin(t * .73 + 2)); cam.up.set(0, 1, 0); cam.lookAt(...q.at); const F = q.fov || 44; if (Math.abs(cam.fov - F) > .01) { cam.fov = F; cam.updateProjectionMatrix() }
  },
  sceneEnd(C) {
    if (this.tale !== C) return; this.tale = null; this.dropScene(C); const me = this.S.me; if (!C.o.dark) this.E.fx.dark = 0
    if (me) { me.safe = Math.min(me.safe || 0, 1); const to = C.o.face?.(); if (to) me.yaw = Math.atan2(to[0] - me.p[0], to[2] - me.p[2]); this.eye.fov = this.E.cam.fov; this.eye.snap(me) } C.o.end?.()
  },
  dropScene(C) { this.ui.film(false); for (const y of C.kept) y.held = false; for (const g of this.shades) if (!g.stay) g.to = 1 },
  /** a press moves to the next line; holding it, or Esc, leaves the scene */
  turn(H) { const C = this.tale, cut = this.eye.cut, s = C.shots[C.i], n = C.shots[C.i + 1]; if (H.menu) cut.t = C.len; else if (cut.t - s.t0 > .3) cut.t = n ? n.t0 : C.len },
  /** show something once things have calmed down */
  later(t, f) { this.dues.push({ t, f }) },
  /** a new place, or the same one begun again: nothing old is still going on */
  hush() { this.tale = null; this.homing = false; this.homes = null; this.dues.length = 0; for (const g of this.shades) g.B.dispose(); this.shades.length = 0; this.ui.film(false); this.choosing = false; this.ending = false; this.song = null; for (const q of this.spots) { const i = this.W?.uses.indexOf(q.u) ?? -1; if (i >= 0) this.W.uses.splice(i, 1); this.E.lamps.delete(q.l) } this.spots = [] },

  taleStep(dt) {
    const C = this.tale, me = this.S.me, D = this.input.down
    if (C && this.eye.cut !== C.cut) { this.tale = null; this.dropScene(C); this.E.fx.dark = 0; C.o.end?.() } else if (C) { C.hold = D.use || D.light || D.dodge ? C.hold + dt : 0; if (C.hold > .75 || C.out || me && !me.alive) this.eye.cut.t = C.len }
    const calm = me?.alive && !me.bossy && !this.eye.cut && !this.bossOn && !this.fallen && !this.auto && !this.ui.open; for (let i = 0; i < this.dues.length; i++) { const d = this.dues[i]; if ((d.t -= dt) <= 0 && calm) { this.dues.splice(i, 1); d.f(); break } }
    this.shadeStep(dt); this.bellStep(dt); if (!me || this.mode !== 'story') return
    for (const q of this.spots) { const near = Math.hypot(q.e.p[0] - me.p[0], q.e.p[1] - me.p[2]); if (near < 24 && !q.pre) { q.pre = 1; for (const w of q.e.who) packs(w[0]).map(pak) } }
    if (this.level === 'under' && calm && !this.save.seen.slept && this.w.done['boss:sovereign'] && Math.hypot(me.p[0], me.p[2] + 64) < 7.5) this.slept()
    // nobody has decided about the bell yet: it can still be done, by going back to the rope
    if (this.level === 'under' && calm && !this.save.end && !this.ending && !this.dues.length && this.save.done['boss:warden'] && Math.hypot(me.p[0], me.p[2] + 106) < 5) this.choose()
  },

  // ---- cameras that find somewhere clear to stand
  open(c, y, d, h) { let b = y, s = -1; for (const o of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1]) { const k = Math.min(1, this.S.solid.ray(c, v.add(c, [Math.sin(y + o) * d, h, Math.cos(y + o) * d]), .3)) - Math.abs(o) * .07; if (k > s + .02) { s = k; b = y + o } } return b },
  /** slowly around something. c: a point, or what gives one */
  orbit(c, o = {}) {
    const { d = 4.6, h = .5, y = 0, turn = .22, near = .9, fov = 42, up = 0, side = 0 } = o, at = () => typeof c === 'function' ? c() : c; let Y = null
    return k => { const q = at(); Y ??= this.open(q, y, d, h); const a = Y + turn * (k - .5), r = d * lerp(1, near, ease(k)), p = v.add(q, [Math.sin(a) * r, h, Math.cos(a) * r]), l = this.S.solid.ray(q, p, .22), e = [Math.cos(a) * side, up, -Math.sin(a) * side]; return { p: l < 1 ? v.mix(q, p, Math.max(.25, l - .04)) : p, at: v.add(q, e), fov } }
  },
  /** from one place to another */
  dolly(a, b, to, to2 = to, fov = 44) { return k => { const e = ease(k); return { p: v.mix(a, b, e), at: v.mix(to, to2, e), fov } } },
  /** someone's face */
  close(g, o = {}) { const h = g.h || g.def?.h || 1.8, hat = (g.who || g.key) === 'oracle' ? -.09 : .03, P = () => { const p = g.at?.p || g.p; return [p[0], p[1] + h * (g.low ? .56 : .88), p[2]] }, yaw = g.at?.yaw ?? g.yaw; return this.orbit(P, { d: h * .62 + 1.0, h: h * hat, y: yaw + (o.side ?? .5), fov: 32, turn: .12, near: .94, ...o, side: -Math.sign(o.side ?? .5) * .15 * h }) },

  // ---- figures made of what the sea remembers
  shade(who, x, z, yaw, o = {}) {
    const k = who === 'hero' ? null : CAST[who], B = k ? k.body() : new Human('hero', { stance: 'caster', calm: 1.3, ...o.wear }), y = o.y ?? this.W.y(x, z), g = { who, B, at: { p: [x, y, z], yaw, mv: [0, 0], guard: !!o.guard, dyaw: 0, act: null }, dis: 1, to: o.thin ?? .10, h: (k?.h || 1.85) * (o.s || 1), low: o.pose === 'sit', t: R() * 9, stay: o.stay, c: o.c || SEA }
    if (o.s) B.root.scale.setScalar(o.s); if (o.tint) for (const m of B.S.mats) m.color?.set('#ffffff').lerp(new T.Color(o.tint), .55); B.ghost(g.c, o.solid ?? .8); B.color('uDisCol', g.c, 1.2); B.set('uDis', 1); B.root.traverse(m => { if (m.isMesh) m.castShadow = false }); this.E.scene.add(B.root); this.shades.push(g); if (o.pose) this.gesture(g, o.pose, 1); B.update(g.at, .016); return g
  },
  gesture(g, n, end) { const st = g.B.o.stance || 'caster', m = (CAST[g.who]?.moves ? movesOf(g.who, CAST[g.who].st)[n] : null) || (g.B.legs !== undefined && g.B.o.stance ? M.move(st, n) : null); if (!m) return; g.at.act = { n, m, t: end ? m.len : 0 }; g.B.cut(.25) },
  shadeStep(dt) {
    const cp = this.E.cam.position; for (let i = this.shades.length - 1; i >= 0; i--) {
      const g = this.shades[i], A = g.at; g.t += dt; const far = Math.hypot(A.p[0] - cp.x, A.p[2] - cp.z) > 46; g.dis = g.dis < g.to ? Math.min(g.to, g.dis + dt * .75) : Math.max(g.to, g.dis - dt * .75); if (g.dis >= 1 && g.to >= 1) { g.B.dispose(); this.shades.splice(i, 1); continue } g.B.root.visible = !far; if (far) continue
      if (A.act) { A.act.t += dt; if (A.act.t >= A.act.m.len) { if (A.act.m.hold) A.act.t = A.act.m.len; else { A.act = null; g.B.cut(.25) } } }
      if (g.face !== undefined && !g.walk) A.yaw += angle(A.yaw, g.face) * Math.min(1, dt * 3.2); if (g.walk) { const [x, z, s] = g.walk, d = Math.hypot(x - A.p[0], z - A.p[2]); if (d < .1) { g.walk = null; A.mv = [0, 0] } else { A.yaw += angle(A.yaw, Math.atan2(x - A.p[0], z - A.p[2])) * Math.min(1, dt * 5); const e = Math.min(d, s * dt); A.p[0] += (x - A.p[0]) / d * e; A.p[2] += (z - A.p[2]) / d * e; A.p[1] = this.W.y(A.p[0], A.p[2]); A.mv = [0, s] } }
      g.B.set('uDis', g.dis + .03 * Math.sin(g.t * 1.7)); g.B.update(A, dt); if (R() < dt * (g.to >= 1 ? 40 : 3)) this.fx.soul(v.add(A.p, [0, 0, 0]), 1, g.c)
    }
  },
  /** the great bell swings while someone keeps it swinging */
  bellStep(dt) { const b = this.W?.bell; if (!b || this.level !== 'under') return; const s = this.toll ??= { k: 1, t: 0 }, going = s.set ?? (this.w?.end || this.save?.end ? 0 : 1); s.k += clamp(going - s.k, -dt * .12, dt * .5); s.t += dt; b.rotation.z = .16 * s.k * Math.sin(s.t * 1.15) },

  // ---- coming to a place
  arrival(at) {
    const s = this.save, L = this.level, first = !s.seen['in:' + L], W = this.W, me = this.S.me; s.seen['in:' + L] = 1; this.toll = null; this.stones(); if (L === 'forecourt') this.hubLook(); if (this.epi) { const k = this.epi; this.epi = null; return this.epilogue(k) }
    if (L === 'strand') { if (first && at === null && !Object.keys(s.lamps).length) this.wake(); return }
    if (L === 'forecourt') { const n = this.w.seals.length; if (!s.seen.met) { s.seen.met = 1; s.seen.fires = n; if (!n && !s.end) this.meetHer() } else if (n > (s.seen.fires || 0) && !s.end) { s.seen.fires = n; this.fireOut(n) } return }
    if (!first || !ARRIVE[L]) return; const [a, b] = ARRIVE[L], P = (x, h, z) => [x, W.y(x, z) + h, z], F = { brook: [this.dolly(P(1, 5.5, 51), P(-3, 6.8, 47), P(-6, 1.4, 25), P(-7, 1.4, 21), 50), this.dolly(P(7, 1.6, -48.5), P(4, 2.2, -53), P(2, 5, -84), P(2, 8, -84), 50)], fen: [this.dolly(P(0, 2.6, 72), P(-4, 2, 66), P(-14, 1.6, 54), P(-14, 1.6, 52), 50), this.dolly(P(4, 2.2, -28.6), P(2, 3.2, -33), P(0, 2.6, -56), P(0, 3.6, -57), 46)], ebb: [this.dolly(P(0, 3, 90), P(3, 2.4, 85), P(9, 1, 68), P(9, 1.4, 67), 52), this.dolly(P(6, 3, 24), P(4, 5, 16), P(0, 5, -30), P(0, 9, -40), 50)], mere: [this.dolly(P(0, 2.2, 94), P(0, 2.2, 87.5), P(0, 2.6, 70), P(0, 2.4, 66), 50), this.dolly(P(-1.5, .9, 76.5), P(.6, 1.1, 75.5), P(-6, 3.4, 70), P(-6, 3.8, 70), 50)], road: [this.dolly(P(-14, 8, 15), P(-11, 6, 11), P(-8, 1, -6), P(-8, 1, -7), 50), this.dolly(P(22.5, 1.1, 46), P(24.5, 1.3, 44), P(33, 1.8, 34), P(33, 1.6, 34), 44)], watch: [this.dolly(P(3, 5, 60), P(7, 6.5, 54), P(26, 7, 16), P(26, 8, 16), 48), this.dolly(P(3, 2, 17), P(1, 2.6, 13), P(0, 5.5, -8), P(0, 7, -8), 52)], under: [this.dolly(P(.6, 1.2, 88), P(0, 2.0, 92), P(1, 3.2, 112), P(.5, 3.6, 112), 50), this.dolly(P(-5, 2.8, 71), P(-3.4, 2.4, 67.5), P(0, 2.7, 60), P(0, 3.0, 60), 46)] }[L]
    this.scene([{ len: 2.6, cam: F[0], dark: 'in' }, { say: a }, { cam: F[1], say: b }, { len: 1.6, cam: this.orbit(() => v.add(me.p, [0, 1.3, 0]), { d: 3.6, y: me.yaw + Math.PI + .5, turn: -.5, h: .35, fov: 50 }) }])
  },
  wake() {
    const me = this.S.me, W = this.W, ng = this.save.ng > 0, w = ng ? REWAKE : WAKE, P = (x, h, z) => [x, Math.max(W.y(x, z), .1) + h, z], lie = () => { me.start({ n: 'dieA' }); if (me.act) me.act.t = me.act.m.len }, face = () => v.add(me.p, [0, .35, 0]), up = () => { me.do('rise'); this.au.play('bell', null, .7, 98) }
    lie(); this.au.play('bell', null, .5, 98); const sea = this.dolly([5, 1.5, 104.5], [3, 1.9, 107], [40, 4, 150], [40, 3.4, 150], 44), far = [31, 1.1, 139], light = this.fx.flames([{ p: far, s: 1.1, c: '#ffd9a0' }]), dim = () => light.parent && light.removeFromParent(), wreck = this.dolly(P(3, .5, 97), P(5, .8, 95), [14, 1.8, 87], [15, 2.4, 86], 42), ashore = this.dolly([.5, 1.9, 126], [0, 2.3, 121], [0, 1.2, 100], [0, 2.4, 90], 44), rise = () => { dim(); for (const [i, [x, z]] of [[-3.4, 114], [1.8, 116], [5.4, 111.5], [-7, 110], [-.6, 109]].entries()) { const g = this.shade(i % 2 ? 'pilgrim' : 'undead', x, z, Math.PI, { thin: .2 }); g.walk = [x * .8, z - 16, .8 + (i % 3) * .12] } }
    if (ng) return this.scene([{ say: w[0], dark: 'in', cam: sea }, { say: w[1], cam: this.orbit(face, { d: 2.6, h: .7, y: 2.2, fov: 40 }) }, { len: 2.6, on: up, cam: this.orbit(() => v.add(me.p, [0, 1.2, 0]), { d: 3.4, h: .3, y: me.yaw + 2.4, turn: .5, fov: 46 }) }], { end: dim })
    this.scene([{ say: w[0], dark: 'full' }, { say: w[1], dark: 'in', cam: sea, on: () => this.S.after(4.4, dim) }, { say: w[2], cam: wreck }, { say: w[3], cam: ashore, on: rise }, { say: w[4], on: () => { for (const g of this.shades) if (!g.stay) g.to = g.dis = 1 }, cam: this.orbit(face, { d: 2.4, h: .8, y: 2.0, fov: 38 }) }, { len: 3.2, on: up, cam: this.orbit(() => v.add(me.p, [0, 1.2, 0]), { d: 3.4, h: .3, y: me.yaw + 2.4, turn: .6, fov: 46 }) }], { end: dim })
  },
  her() { return this.S.actors.get('oracle') },
  meetHer() {
    const W = this.W, a = this.her(), me = this.S.me, m = MEET; if (!a) return; const g = W.gateM.root.position
    this.scene([{ len: 2.8, dark: 'in', cam: this.dolly([5, 5.5, 26], [2, 3.4, 17], [0, 2.5, 0], [0, 2.2, -4], 48) }, { say: m[0], cam: this.close(a, { side: .4 }), on: () => a.do('bow_') }, { say: m[1], cam: this.dolly([-3.5, 1.9, -3], [-5.2, 1.7, -5], [-8, 1.7, -8.5], [-8, 1.8, -8.5], 38) }, { say: m[2], cam: this.dolly([-3, 3.0, -14], [3, 3.4, -13], [g.x, g.y + 2.8, g.z], [g.x, g.y + 2.6, g.z], 50) }, { say: m[3], cam: this.close(a, { side: -.35 }) }], { face: () => a.p }); void me
  },
  fireOut(n) {
    const W = this.W, a = this.her(), k = this.w.seals[n - 1], i = ['ash', 'ember', 'frost'].indexOf(k), p = W.seals[i], w = FIRES[Math.min(3, n)], c = { ash: '#ff9a40', ember: '#ff5a24', frost: '#8fd4ff' }[k]; if (!p || !a) return; const m = this.fx.flames([{ p, s: 1.5, c }]), l = W.lamp([p[0], p[1] + 1, p[2]], c, 40, 14)
    const out = () => { if (!m.parent) return; m.removeFromParent(); l.on = 0; this.au.play('breath', null, .8); this.fx.embers(p, 40, .5, c); this.fx.dust(p, 12, .4) }
    this.scene([{ len: 2.6, dark: 'in', cam: this.dolly([p[0] + 1.8, p[1] + .8, p[2] + 5], [p[0] + 1.2, p[1] + .5, p[2] + 3.6], p, v.add(p, [0, .5, 0]), 42) }, { len: 1.8, on: out }, { say: w[0], cam: this.close(a, { side: .4 }) }, { say: w[1], cam: n < 3 ? this.dolly([-17, 1.2, 9], [-19, .8, 11], [-34, -4, 26], [-36, -4.5, 30], 50) : this.dolly([-3, 3.0, -14], [3, 3.4, -13], [0, 4, -29], [0, 3.6, -29], 50) }], { face: () => a.p, end: out })
  },
  gateScene(y0) { this.scene([{ len: 3.4, cam: this.dolly([2.6, y0 + 1.1, -19.5], [1.6, y0 + 1.4, -21], [0, y0 + 2.8, -29], [0, y0 + 2.4, -29], 52) }, { len: 2.4, cam: this.dolly([-1.4, y0 + 4.4, -25.4], [-.5, y0 + 3.6, -26], [.2, y0 + 1.2, -30], [0, y0 + .6, -31], 58) }, { say: GATE[0], cam: this.dolly([0, y0 + 2.3, -20.5], [0, y0 + 2.2, -24.5], [0, y0 + 2.2, -30], [0, y0 + 1.6, -31], 48) }]) },
  /** what the hub looks like now: the sea climbs a step for every fire, and the last light is a different one */
  hubLook() { const W = this.W, n = this.w.seals.length, e = this.save.end; if (W.sea) W.sea.position.y = e ? -9 : -9 + 1.9 * n; if (e) this.E.mood(e === 'still' ? DAWN : EVEN) },

  // ---- the great ones
  /** the first meeting. returns false if there is no time for one */
  bossMeet(b, list, go) {
    const D = BOSS[b.id], me = this.S.me, a = list[0], h = a.def.h, z = list[1] || a, w = D?.meet; if (!w || this.net.on || !me) return false; const mid = q => () => [q.p[0], q.p[1] + q.def.h * .5, q.p[2]], toMe = q => Math.atan2(me.p[0] - q.p[0], me.p[2] - q.p[2]), big = h > 3.6 || a.def.huge, dr = !!a.def.drake, far = dr ? 1.45 : 1, hi = dr ? h * .42 : 0, roar = () => { for (const q of list) if (q.alive) q.do(q.moves.roar ? 'roar' : 'wake'); this.ui.card(list.length > 1 ? b.name : a.def.n, list.length > 1 ? '' : a.def.title, 'bossin', 2.6) }
    const near = (q, s) => big ? this.orbit(mid(q), { d: h * 1.25 + 1, h: -h * .22, y: toMe(q) + s, fov: 44, up: h * .16, turn: .2 }) : this.close(q, { side: s, y: toMe(q) + s * .6 }), S = [{ cam: this.orbit(mid(a), { d: clamp(h * 2.2, 5.5, 12) * far, h: -h * .16, up: hi, y: toMe(a) + .75, fov: 44, turn: .3 }), say: w[0] }]
    if (w[1]) S.push({ cam: near(z, w[1][0] === z.def.n && z !== a ? .5 : -.5), say: w[1] }); S.push({ len: 2.5, on: roar, cam: this.orbit(mid(a), { d: clamp(h * 1.9, 4.6, 11) * far, h: h * .12, up: hi, y: toMe(a) + .12, near: .82, fov: 48, turn: .12 }) })
    let done = 0; return this.scene(S, { face: () => a.p, end: () => { if (!done++) go() } })
  },
  /** what they say afterwards */
  bossPart(b) {
    const D = BOSS[b.id], w = D?.part, me = this.S.me; if (!w || !me) return; const A = b.ids.map(i => this.S.actors.get(i)), at = i => { const a = A[i]; const p = a ? a.p : [b.who[i][1], 0, b.who[i][2]]; return [p[0], this.W.y(p[0], p[2]), p[2]] }, p = at(0), toMe = q => Math.atan2(me.p[0] - q[0], me.p[2] - q[2]), wide = this.orbit([p[0], p[1] + 1.6, p[2]], { d: 6, h: 1.1, y: toMe(p) + .6, fov: 46, turn: .4 })
    if (/ember|rime|basalt/.test(b.id)) { const g = this.shade(b.who[0][0], p[0], p[2], toMe(p), { c: GOLD }), up = () => { g.to = 1; this.fx.soul(v.add(p, [0, 1.5, 0]), 60, GOLD); this.au.play('breath', null, .7) }; return this.scene([{ len: 2.2, cam: this.orbit([p[0], p[1] + 3, p[2]], { d: 14, h: .4, y: toMe(p) + .6, fov: 48, turn: .5 }) }, { say: w[0], on: () => this.S.after(1.2, up) }]) }
    if (b.id === 'colossus') { const G = [[-1.7, -.4], [-.6, .5], [.7, .3], [1.8, -.5], [0, -1.4]].map(([x, z]) => this.shade('hero', p[0] + x, p[2] + z, toMe(p) + (R() - .5) * .5, { c: GOLD })); return this.scene([{ len: 2, cam: wide }, { say: w[0], on: () => this.gesture(G[1], 'bow_') }, { say: w[1], cam: this.close(G[1], { side: .5 }) }, { say: w[2], cam: this.close(G[2], { side: -.5 }) }]) }
    const G = b.who.map(([k], i) => { const q = at(i); return this.shade(k, q[0], q[2], toMe(q), { c: GOLD }) }), who = n => G.find((g, i) => CAST[b.who[i][0]].n === n) || G[0], S = [{ len: 1.8, cam: wide }]; let was = null; for (const l of w) { const g = who(l[0]); S.push({ say: l, cam: g !== was ? this.close(g, { side: was ? -.45 : .45 }) : undefined }); was = g } this.scene(S)
  },
  /** the king, and who he was waiting for */
  async kingPart(b) {
    const me = this.S.me, w = BOSS.sovereign.part; await Promise.all(packs('oracle').map(pak)); if (this.state !== 'play' || this.level !== 'under' || !this.S.me) return; const a = this.S.actors.get(b.ids[0]), p = a ? a.p : [b.x, 0, b.z], y = Math.atan2(me.p[0] - p[0], me.p[2] - p[2]), k = this.shade('sovereign', p[0], p[2], y, { c: GOLD, s: .8, pose: 'sit' }), q = v.add(p, dir(y + .9, 4.6)), g = this.shade('oracle', q[0], q[2], Math.atan2(p[0] - q[0], p[2] - q[2]), { c: GOLD }); g.dis = g.to = .99; const both = v.mix(v.add(p, [0, 1.5, 0]), v.add(q, [0, 1.3, 0]), .5), t = v.add(p, dir(y + .9, 2.4)), hers = Math.atan2(p[0] - q[0], p[2] - q[2])
    this.scene([{ len: 1.8, cam: this.orbit([p[0], p[1] + 1.5, p[2]], { d: 6, h: 1.0, y: y + .4, fov: 46 }) }, { say: w[0], cam: this.close(k, { side: -.3 }) }, { say: w[1], on: () => { g.to = .10; g.walk = [t[0], t[2], 1.1]; k.face = y + .9 }, cam: this.orbit(both, { d: 5, h: .7, y: y + .1, fov: 44 }) }, { say: w[2], cam: this.close(k, { side: -.8, y: y + .1 }) }, { say: w[3], cam: this.close(g, { side: -.5, y: hers - .5 }) }, { say: w[4], len: 3.4, on: () => this.gesture(k, 'sit', 1), cam: this.close(k, { side: -.8, y: y + .1, d: 1.9, fov: 30 }) }, { say: w[5], cam: this.orbit(() => v.add(me.p, [0, 1.25, 0]), { d: 2.3, h: .2, y: me.yaw + .5, fov: 36 }) }])
  },
  slept() {
    const s = this.save, me = this.S.me, w = SLEPT; s.seen.slept = 1; const p = [-2.6, -62.6], g = this.shade('hero', p[0], p[1], 1.0, { pose: 'sit', tint: TINTS[s.tint], thin: .06 }), c = () => v.add(g.at.p, [0, .9, 0])
    this.scene([{ len: 1.8, cam: this.orbit(() => v.add(me.p, [0, 1.3, 0]), { d: 3.4, h: .4, y: me.yaw + .4, fov: 44 }) }, { say: w[0], cam: this.orbit(c, { d: 3.6, h: .6, y: 1.3, fov: 40 }) }, { say: w[1], cam: this.close(g, { side: .35 }), on: () => this.au.play('bell', null, .35, 73) }, { say: w[2], on: () => { this.gesture(g, 'rise'); g.low = false; g.walk = [-.6, -70, 1.5] }, cam: this.orbit(c, { d: 4.4, h: .9, y: 2.4, fov: 46 }) }, { say: w[3], dark: 'out', cam: this.orbit(() => v.add(me.p, [0, 1.3, 0]), { d: 2.4, h: .2, y: me.yaw + .3, fov: 36 }) }])
  },

  // ---- echoes: an hour that is still standing where it happened
  echoSpots() {
    const s = this.save; s.echo ??= {}; for (const e of ECHOES) { if (e.at !== this.level || s.echo[e.id]) continue; const [x, z] = e.p, y = this.W.y(x, z), w = e.who[0], o = w[4] || {}, g = this.shade(w[0], x + w[1], z + w[2], this.toward(e, 0), { ...o, thin: .42, stay: true, solid: 1 }), q = { e, g, l: this.W.lamp([x, y + 1.3, z], SEA, 9, 7, .3) }; q.u = { kind: 'echo', p: [x, y, z], r: 2.7, q, label: () => 'Listen', off: () => q.gone }; this.W.uses.push(q.u); this.spots.push(q) }
  },
  toward(e, i) { const w = e.who[i], t = w[3]; if (typeof t === 'number' && Number.isInteger(t) && e.who[t] && t !== i) { const o = e.who[t]; return Math.atan2(o[1] - w[1], o[2] - w[2]) } return t },
  async hear(q) {
    if (q.busy || q.gone) return; q.busy = 1; const e = q.e, s = this.save, me = this.S.me; await Promise.all(e.who.flatMap(w => packs(w[0])).map(pak)); q.busy = 0; if (this.state !== 'play' || this.eye.cut || this.S.me !== me || !this.spots.includes(q)) return
    const [x, z] = e.p, y = this.W.y(x, z), G = e.who.map((w, i) => { if (!i) { q.g.to = .10; q.g.stay = false; q.g.B.ghost(SEA, .8); return q.g } return this.shade(w[0], x + w[1], z + w[2], this.toward(e, i), w[4] || {}) }), c = [x, y + 1.25, z], b = Math.atan2(me.p[0] - x, me.p[2] - z); G.forEach((g, i) => { g.name = (e.who[i][4] || {}).as || (e.who[i][0] === 'oracle' ? 'Maren' : CAST[e.who[i][0]]?.n) })
    for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6]) { const d = v.add([x, y, z], dir(b + o, 3.7)), f = this.W.solid.floor(d[0], d[2]); if (f !== NO && Math.abs(f - y) < 1 && !this.W.solid.push([d[0], f, d[2]], .4)) { me.p = [d[0], f, d[2]]; break } } me.yaw = Math.atan2(x - me.p[0], z - me.p[2]); this.au.play('holy', null, .5)
    const S = [{ len: 1.7, cam: this.orbit(c, { d: 5, h: .8, y: b + 1.0, fov: 42, turn: .3 }) }]; let was = null; e.say.forEach(([i, t, act], n) => { const g = G[i], cam = i < 0 ? this.orbit(c, { d: 5.6, h: 1.4, y: b - .9, fov: 44, turn: .35 }) : i === was ? undefined : n % 3 === 2 && G.length > 1 ? this.orbit(c, { d: 4.2, h: .3, y: g.at.yaw + .8, fov: 38 }) : this.close(g, { side: n % 2 ? -.6 : .6 }); S.push({ say: [i < 0 ? '' : g.name, t], cam, on: act ? () => this.gesture(g, act) : undefined }); was = i })
    this.scene(S, { end: () => this.heard(q) })
  },
  heard(q) {
    const s = this.save, e = q.e; if (q.gone) return; q.gone = 1; q.l.on = 0; s.echo[e.id] = 1; const n = Object.keys(s.echo).length, all = ECHOES.length, t = LEVELS[this.level].tier, l = [['charm', `Echo remembered: ${e.n} (${n} of ${all})`]]; this.ui.toast(l); this.loot({ tolls: 180 * (t + 1) }, .8); if (n >= 5 && !s.charms.includes('knot')) this.loot({ charm: 'knot' }, 1.8); if (n >= all && !s.charms.includes('ribbon')) this.loot({ charm: 'ribbon' }, 2.6); this.deed('find'); this.keep()
  },

  // ---- talking
  talk() { const s = this.save; s.heard ??= {}; const L = TOPICS.filter(t => !t.if || t.if(s, this)); this.ui.talk(this.known() ? 'Maren' : 'The Oracle', greet(s), L.map(t => [t.q, !s.heard[t.id], () => this.ask(t)]), { more: [['Trade', () => this.ui.shop()], ...(Object.values(s.souls).some(n => n > 0) ? [['Show her the Remembrances', () => this.ui.remember()]] : [])] }) },
  known() { const s = this.save; return !!(s.heard?.daughter || s.done['boss:sovereign'] || s.end) },
  ask(t) { const a = this.her(), s = this.save; this.ui.closeAll(); this.resume(); if (!a) return; const n = this.known(); let side = .45; const S = t.say.map(([w, x], i) => ({ say: [n ? 'Maren' : w, x], cam: i % 2 ? undefined : this.close(a, { side: side = -side }) })); this.scene(S, { face: () => a.p, end: () => { s.heard[t.id] = 1; this.keep(); this.talk() } }) },
  /** the statues that used to be friends */
  stones() { if (this.level !== 'forecourt') return; for (const [k, x, z] of [['aldous', -8, -8], ['ona', -10.5, 9]]) { const [n, f] = STONE[k], y = this.W.y(x, z); this.W.uses.push({ kind: 'stone', p: [x, y, z], r: 2.1, label: () => 'Listen to the statue', who: k, say: () => [n, f(this.save)] }) } },
  hearStone(u) { const [n, t] = u.say(), me = this.S.me, d = Math.atan2(me.p[0] - u.p[0], me.p[2] - u.p[2]); this.scene([{ say: [n, t], cam: this.orbit([u.p[0], u.p[1] + 1.95, u.p[2]], { d: 2.5, h: -.1, y: d + .5, fov: 38, turn: .2 }) }], u.who === 'aldous' && this.save.done['boss:stag'] ? { end: () => { const mine = this.save.oath.id === 'answer'; this.ui.talk(n, mine ? 'A question a day, and never the same one. You are doing well.' : 'There used to be some of us who answered. It is all in the wrist.', [], { more: [[mine ? 'Speak of The Answerers' : 'Ask about The Answerers', () => this.ui.oath('answer')]] }) } } : {}) },
  friendSay(i) { const n = this.friend?.name, w = FRIEND[n] || ALLY_SAY[n]; if (w) this.ui.say(`${n}: “${w[i]}”`, 5) },

  // ---- the end
  finale(b) {
    const me = this.S.me; if (!me || this.ending) return; const a = this.S.actors.get(b.ids[0]), p = a ? a.p : [b.x, 0, b.z], w = BOSS.warden.part, c = () => { this.ending = false; this.choose() }, G = this.shade('warden', p[0], p[2], Math.atan2(me.p[0] - p[0], me.p[2] - p[2]), { c: GOLD, pose: 'sit' }); this.ending = true
    if (!this.scene([{ len: 2.2, cam: this.orbit([0, 5.5, -108], { d: 13, h: -2.6, y: .25, fov: 46, turn: .3 }) }, { say: w[0], cam: this.close(G, { side: .5 }) }, { say: w[1], cam: this.orbit([p[0], this.W.y(p[0], p[2]) + 1.6, p[2]], { d: 6.5, h: .9, y: Math.atan2(me.p[0] - p[0], me.p[2] - p[2]) + .7, fov: 42 }) }, { len: 2, on: () => G.to = 1, cam: this.orbit(() => v.add(me.p, [0, 1.3, 0]), { d: 2.6, h: .1, y: me.yaw + .4, fov: 36 }) }], { end: c })) c()
  },
  choose() { this.choosing = true; const [t, n, a, b] = CHOICE; this.ui.choose(t, n, [[...a, () => this.settle('still')], [...b, () => this.settle('rope')]]) },
  settle(kind) {
    const s = this.save, me = this.S.me, W = this.W, w = END[kind].below; this.choosing = false; this.epi = kind; s.end = kind; s.ended++; this.keep(); this.ui.closeAll(); this.resume(); if (!me) return this.goHome()
    const y = W.y(0, -105.5); me.stop?.(); me.p = [0, y, -105.5]; me.yaw = Math.PI; const bell = [0, y + 6.4, -110.5], T0 = this.toll ??= { k: 1, t: 0 }; this.song = kind === 'still' ? 'none' : 'title'; this.au.music(this.song); const quiet = () => { const G = [['fallen', -5, -92, .4], ['undead', 4, -90, -.3], ['pilgrim', 1, -94, .1]].map(([k, x, z, a]) => this.shade(k, x, z, a, { c: GOLD })); G.forEach((g, i) => { this.S.after(.8 + i * .5, () => this.gesture(g, 'sit')) }) }
    const S = kind === 'still' ? [{ len: 2.2, on: () => { T0.set = 0; this.au.play('bell', null, 1, 73) }, cam: this.dolly([5, y + 1.4, -99], [3.4, y + 1.7, -101], bell, bell, 48) }, { say: w[0], cam: this.orbit(() => v.add(me.p, [0, 1.35, 0]), { d: 2.7, h: .1, y: Math.PI - .6, fov: 38 }) }, { say: w[1], on: quiet, cam: this.dolly([0, y + 3.4, -99], [0, y + 2.4, -98], [0, y + .9, -91], [0, y + .8, -91], 46) }, { say: w[2], dark: 'out' }]
      : [{ say: w[0], on: () => me.do('touch'), cam: this.orbit(() => v.add(me.p, [0, 1.35, 0]), { d: 2.7, h: .1, y: Math.PI - .6, fov: 38 }) }, { say: w[1], on: () => { me.do('push'); T0.k = 1.5; T0.set = 0; this.S.after(.7, () => { this.au.play('bell', null, 1.2, 98); this.fx.ring([0, y + .1, -108], 16, 2, '#7fe8d8', 1.6); this.E.bump(.4) }) }, cam: this.dolly([6, y + 1.2, -98], [5, y + 1.6, -99], bell, [0, y + 5, -110], 50) }, { say: w[2], on: quiet, dark: 'out', cam: this.dolly([0, y + 3.4, -99], [0, y + 2.4, -98], [0, y + .9, -91], [0, y + .8, -91], 46) }]
    if (!this.scene(S, { dark: 1, end: () => this.goHome() })) this.goHome()
  },
  goHome(n = 0) {
    if (this.net.on && !this.net.host) { this.ui.say('Waiting for the others at the bell.', 6); this.net.send('want', { level: 'forecourt', at: 'hub' }, this.net.hostId); return }
    // the one who leads waits a while for the others to make up their minds
    if (this.net.on && n < 60 && [...this.net.peers.keys()].some(i => !this.homes?.has(i))) { this.homing = true; if (!n) this.ui.say('Waiting for the others at the bell.', 6); this.S.after(.5, () => this.homing && this.goHome(n + 1)); return } this.homing = false; this.go('forecourt', 'hub') },
  epilogue(kind) {
    const W = this.W, me = this.S.me, w = END[kind].above, a = this.her(), last = () => { this.E.fx.dark = .55; this.ui.finale(() => { this.song = null; this.E.fx.dark = 0 }) }; let g; this.song = 'title'; const boats = (l, s) => l.forEach(([x, z], i) => this.S.after(s + i * 1.1, () => { if (this.level === 'forecourt') this.fx.flames([{ p: [x, -8.2, z], s: 1.7, c: '#ffd9a0' }]) })), put = (x, z, yaw) => { me.p = [x, W.y(x, z), z]; me.yaw = yaw }
    if (kind === 'still') {
      a?.remove(); const y = W.y(0, -18), q = [1.4, -19.5]; put(-.8, -18.6, Math.PI * .9); g = this.shade('oracle', q[0], q[1], Math.PI * .92, { c: GOLD, solid: .25, thin: 0 }); g.dis = 0; const go = () => { g.to = 1; this.fx.soul(g.at.p, 60, GOLD); this.au.play('holy', null, 1) }, both = [.4, y + 1.5, -19]
      return this.scene([{ len: 2.6, dark: 'in', cam: this.dolly([3, y + 2.2, -8], [1.6, y + 2.0, -11], [.4, y + 2, -24], [.4, y + 2, -24], 46) }, { say: w[0], cam: this.close(g, { side: .55 }) }, { len: 1.6 }, { say: w[1] }, { say: w[2], on: () => { g.at.yaw = Math.atan2(me.p[0] - q[0], me.p[2] - q[1]) }, cam: this.orbit(both, { d: 3.8, h: .2, y: .3, fov: 40 }) }, { say: w[3], cam: this.close(g, { side: -.5, y: -.9 }) }, { say: w[4] }, { len: 3, on: go, cam: this.orbit(both, { d: 5, h: .8, y: .2, fov: 44 }) }, { say: w[5], len: 6.5, dark: 'out', on: () => boats([[47, 52]], 1.4), cam: this.dolly([3, y + 2.6, 12], [6, y + 3.8, 17], [44, -5, 56], [44, -3, 56], 44) }], { dark: 1, end: last })
    }
    if (!a) return last(); put(a.p[0] - 2.2, a.p[2] + 1.6, bear(me, a)); me.yaw = bear(me, a); this.scene([{ len: 2.6, dark: 'in', on: () => this.S.after(1, () => this.au.play('bell', null, .6, 98)), cam: this.dolly([5, 5.5, 26], [3, 3.4, 15], [4, 2.5, 0], [8, 2.2, -6], 48) }, { say: w[0], cam: this.close(a, { side: .4 }) }, { say: w[1], cam: this.close(a, { side: -.4 }) }, { say: w[2] }, { say: w[3], len: 7.5, dark: 'out', on: () => boats([[-37, 52], [-46, 47], [-31, 60]], .8), cam: this.dolly([-9, 3.4, 12], [-12, 4.6, 16], [-38, -5, 52], [-38, -3, 52], 44) }], { dark: 1, end: last, face: () => a.p })
  },
}
void flat; void TAU; void give
