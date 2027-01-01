// Living bodies: take what an actor is doing, pose its skeleton, move its cloth and say where its weapon is.
import * as T from 'three'
import { v, mul, inv, spin, slerp, ID, clamp, lerp, damp, ease, euler, rx, ry, rz, aim, turn, fromAxes, angle, TAU } from './vec.js'
import { readPak, spawn } from './pak.js'
import { Hum, HERO } from './hum.js'
import { Drake, gait } from './drake.js'
import { dress, coated, G } from './look.js'
import * as P from './pose.js'
import * as M from './moves.js'

// ---- loading, once per model
const paks = new Map(), geo = new Map()
export const pak = n => { if (!paks.has(n)) paks.set(n, readPak(`assets/${n}.pak`, (m, d) => ({ m, d })).then(p => (geo.set(n, p), p)).catch(e => { paks.delete(n); throw e })); return paks.get(n) }
export const got = n => geo.get(n)
const shared = new Map()
export function mats(p, kind, own) {
  const mk = () => p.mats.map(({ m, d }) => { const x = dress(coated(m, p.name, kind), kind, { grim: kind === 'prop' ? 1 : 0, pal: d.palette ? /^(cinder|rime|wyrm)$/.test(p.name) ? 2 : 1 : 0, leaf: d.sway }); x.name = m.name; return x }); if (own) return mk(); const k = p.name + kind; if (!shared.has(k)) shared.set(k, mk()); return shared.get(k)
}
export function model(n, kind = 'prop', own = false) { const p = got(n); if (!p) throw new Error('not loaded: ' + n); const s = spawn(p, mats(p, kind, own)); s.mats = [...new Set(s.meshes.map(m => m.material))]; s.root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true } }); return s }

/** a figure without what it was modelled holding: every triangle that rides rigidly on a hand and reaches well past it is left out */
const pared = new Map()
function pare(p) {
  if (pared.has(p)) return pared.get(p); const at = Object.fromEntries(p.bones.map((b, i) => [b.name, i])), own = ['handR', 'handL'].map(n => [at[n], p.bones[at[n]]?.head]).filter(x => x[1]), rod = at.weapon, far = .15 * (p.info?.s || 1), kin = new Set(p.bones.map((b, i) => /^(hand|thumb|fing|finb)/.test(b.name) ? i : -1))
  const L = p.geos.map(g => {
    const P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, I = g.index; if (!J) return g; const n = P.count, off = new Uint8Array(n)
    for (let i = 0; i < n; i++) { let w = [0, 0], r = 0; for (let k = 0; k < 4; k++) { const j = J.getComponent(i, k), x = W.getComponent(i, k); own.forEach(([b], e) => { if (j === b || kin.has(j) && p.bones[j].name.endsWith(p.bones[b].name.slice(-1))) w[e] += x }); if (j === rod) r += x } if (r > .5) { off[i] = 1; continue } own.forEach(([, h], e) => { if (w[e] > .86 && Math.hypot(P.getX(i) - h[0], P.getY(i) - h[1], P.getZ(i) - h[2]) > far) off[i] = 1 }) }
    const out = []; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (off[a] + off[b] + off[c] < 1) out.push(a, b, c) } const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(out); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return q
  }); pared.set(p, L); return L
}

let Mo; export async function readMotion() { const p = await pak('who/hero'), h = new Hum(p.bones, p.info); Mo = { walk: P.readClip(h, p.clips.walk), run: P.readClip(h, p.clips.run) } }

/** measurements for figures that were modelled with their own clips, so they can also use every other move */
function describe(p, o) {
  const J = Object.fromEntries(p.bones.map(b => [b.name, b.head])), len = (a, b) => v.dist(J[a], J[b]), b = { chest: ID, hips: ID, spine: ID, neck: ID, head: ID, footL: ID, footR: ID }, I = { ...p.info, kind: 'hum', b, pole: {}, grip: {} }
  for (const S of 'LR') { const a = J['arm' + S], e = J['fore' + S], h = J['hand' + S], d = v.norm(v.sub(h, a)); let q = v.sub(e, a); q = v.sub(q, v.mul(d, v.dot(q, d))); I.pole['arm' + S] = v.len(q) > .03 ? v.norm(q) : [0, 0, -1]; I.pole['leg' + S] = [0, 0, 1]; const f = v.norm(v.sub(h, e)); I.grip[S] = { p: v.mad(h, f, .08 * o.s), q: aim([0, 0, 1], f) } }
  if (o.grip) I.grip.R = { p: v.add(J.handR, o.grip.p), q: o.grip.q }; I.s = o.s
  I.arm = len('armL', 'foreL') + len('foreL', 'handL'); I.kArm = I.arm / HERO.arm; I.leg = len('thighL', 'shinL') + len('shinL', 'footL'); I.kLeg = I.leg / HERO.leg; I.ankle = (J.footL[1] + J.footR[1]) / 2; I.stand = I.ankle + I.leg * .985 + J.hips[1] - J.thighL[1]; I.hipW = len('thighL', 'thighR') / 2; return I
}
const rename = { bell: 'head' }

// ---- hanging cloth: a short chain of points under gravity, wind and the body's own movement
class Cloth {
  constructor(sk, names, o = {}) { this.sk = sk; this.i = names.map(n => sk.by.get(n)); this.H = this.i.map(i => sk.B[i].head); const n = this.H.length, last = v.sub(this.H[n - 1], this.H[n - 2] || v.add(this.H[n - 1], [0, .3, 0])); this.H.push(v.add(this.H[n - 1], v.mul(last, 1))); this.L = this.H.slice(1).map((h, i) => v.dist(h, this.H[i]) * (o.sc || 1)); this.o = { back: 0, stiff: .06, wind: 1, open: 70, ...o }; this.p = null }
  step(w, dt, t, vel) {
    const sk = this.sk, par = sk.par[this.i[0]], A = sk.A[par], O = v.add(sk.P[par], spin(A, v.sub(this.H[0], sk.B[par].head))), n = this.H.length, rest = [O]; for (let k = 1; k < n; k++) rest.push(v.add(rest[k - 1], spin(A, v.sub(this.H[k], this.H[k - 1]))))
    const W = rest.map(w.to); if (!this.p || v.dist(this.p[0], W[0]) > 2.5) { this.p = W.map(x => x.slice()); this.q = W.map(x => x.slice()) }
    const g = G.wind.value, gust = (.5 + .5 * Math.sin(t * 1.3 + W[0][0] * .3)) * this.o.wind, steps = dt > .022 ? 2 : 1, h = Math.min(dt, .05) / steps, back = w.dir([0, 0, -1])
    for (let s = 0; s < steps; s++) {
      this.p[0] = W[0]; for (let k = 1; k < n; k++) { const p = this.p[k], q = this.q[k], d = Math.exp(-2.2 * h), nx = v.add(p, v.mul(v.sub(p, q), d)); this.q[k] = p; const f = .9 + .3 * Math.sin(t * 5.1 + k * 1.3); this.p[k] = v.add(nx, v.mul([g.x * gust * 2.2 * f, -9.5 + g.y * gust, g.z * gust * 2.2 * f], h * h)); this.p[k] = v.mix(this.p[k], W[k], 1 - Math.exp(-this.o.stiff * 60 * h)) }
      for (let it = 0; it < 3; it++) for (let k = 1; k < n; k++) { const d = v.sub(this.p[k], this.p[k - 1]), l = v.len(d) || 1; this.p[k] = v.add(this.p[k - 1], v.mul(d, this.L[k - 1] / l)); const r = v.sub(this.p[k], W[0]), off = v.dot(r, back), min = this.o.back * k; if (this.o.back && off < min) this.p[k] = v.mad(this.p[k], back, min - off); if (this.p[k][1] < w.floor + .04) this.p[k][1] = w.floor + .04 }
    }
    let Q = A, pos = O; const iw = w.inv; for (let k = 0; k < n - 1; k++) { const want = v.norm(iw(v.sub(this.p[k + 1], this.p[k]))), have = v.norm(spin(Q, v.sub(this.H[k + 1], this.H[k]))), c = clamp(v.dot(want, have), -1, 1), ang = Math.acos(c), lim = this.o.open / 57.3, q = ang > lim ? slerp(ID, turn(have, want), lim / ang) : turn(have, want); Q = mul(q, Q); sk.A[this.i[k]] = Q; sk.P[this.i[k]] = pos; pos = v.add(pos, spin(Q, v.sub(this.H[k + 1], this.H[k]))) }
  }
}

const keyAt = (K, t) => { if (!K) return 0; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return lerp(K[i - 1][1], K[i][1], u * u * (3 - 2 * u) * .6 + u * .4) } return K[K.length - 1][1] }
export { keyAt }

class Body {
  /** o.sc: drawn larger or smaller than it was made. o.bare: without the arms it was made with */
  constructor(name, kind = 'who', o = {}) { this.S = model('who/' + name, kind, true); this.root = this.S.root; this.sc = o.sc || 1; if (this.sc !== 1) this.root.scale.setScalar(this.sc); if (o.bare) pare(this.S.P).forEach((g, i) => { this.S.meshes[i].geometry = g }); this.root.rotation.order = 'YXZ'; this.P = this.S.P; this.info = this.P.info; this.U = this.S.mats.map(m => m.userData.U); this.fl = [0, 0, 0]; this.flv = [0, 0, 0]; this.tr = []; this.prev = null; this.sees = 1; this.spins = []; this.fury = 1; if (o.dye) this.stain(this.U, 'uDye', o.dye); if (o.ember) this.stain(this.U, 'uEmber', o.ember); for (const t of o.trim || []) this.hang(...t) }
  stain(L, k, [c, a = .8, i = 1]) { const x = new T.Color(c); for (const u of L) u[k].value.set(x.r * i, x.g * i, x.b * i, a) }
  /** something worn over the figure: what, on which bone, where (as it was modelled, or from the bone itself), turned how, how large */
  hang(n, bone, p, r = [0, 0, 0], s = 1, q = {}) {
    const B = this.S.bones.get(bone), h = this.P.bones.find(b => b.name === bone)?.head; if (!got(n) || !B || !h) return; const M = model(n, 'who', true), U = M.mats.map(m => m.userData.U); M.root.position.set(...(q.rel ? p : v.sub(p, h))); M.root.rotation.set(...r.map(a => a / 57.29578), 'YXZ'); M.root.scale.setScalar(s); B.add(M.root); if (q.dye) this.stain(U, 'uDye', q.dye); if (q.ember) this.stain(U, 'uEmber', q.ember); this.U.push(...U); if (q.spin) this.spins.push([M.root, q.spin])
  }
  set(k, x) { for (const u of this.U) u[k].value = x } color(k, c, i = 1) { for (const u of this.U) u[k].value.set(c).multiplyScalar(i) } ghost(c, k) { const x = new T.Color(c); for (const u of this.U) u.uGhost.value.set(x.r, x.g, x.b, k) }
  /** place the figure in the world for this frame */
  /** nobody can be struck, or seen, before the first moment they stand somewhere */
  to() { return [0, -999, 0] }
  frame(a) { this.fury = a.act?.m.whirl || (a.alive === false ? .1 : a.phase || 1); const q = ry(a.yaw * 57.29578 + (a.spinY || 0)), p = [a.p[0], a.p[1] + (a.lift || 0), a.p[2]]; this.q = q; const iq = inv(q), sc = this.sc; this.to = sc === 1 ? x => v.add(p, spin(q, x)) : x => v.add(p, spin(q, v.mul(x, sc))); this.dir = x => spin(q, x); this.inv = x => spin(iq, x); this.floor = a.p[1]; this.root.position.set(p[0], p[1], p[2]); this.root.rotation.set(0, a.yaw + (a.spinY || 0) / 57.29578, 0) }
  jolt(d, k) { const l = this.inv ? this.inv(d) : d; this.flv = v.add(this.flv, [l[2] * k, 0, -l[0] * k]) }
  springs(dt) { for (const [m, k] of this.spins) m.rotateZ(k * dt * this.fury); for (let i = 0; i < 3; i++) { this.flv[i] += (-230 * this.fl[i] - 15 * this.flv[i]) * dt; this.fl[i] = clamp(this.fl[i] + this.flv[i] * dt, -28, 28) } }
  write(rootName) { const sk = this.sk, B = this.S.bones; for (let i = 0; i < sk.B.length; i++) { const q = sk.R[i], b = this.list[i]; b.quaternion.set(q[0], q[1], q[2], q[3]) } const r = sk.root; this.rb.position.set(r[0], r[1], r[2]) }
  link(sk, root) { this.sk = sk; this.list = sk.B.map(b => this.S.bones.get(b.name)); this.rb = this.S.bones.get(root) }
  world(name) { return this.to(this.sk.P[this.sk.by.get(name)]) }
  /** a glowing print of this instant's pose, left standing in the world */
  echo(c) {
    const to = this.root.parent; if (!to || !this.root.visible) return null; this.prints ??= []; let e = this.prints.find(p => !p.g.parent), seen = []; this.root.updateMatrixWorld(true); this.root.traverseVisible(o => { if (o.isMesh) seen.push(o) })
    if (!e || e.ms.length !== seen.length || e.ms.some((m, i) => m.geometry !== seen[i].geometry)) { if (!e) { if (this.prints.length > 6) return null; e = { g: new T.Group(), U: { uC: { value: new T.Color() }, uA: { value: 1 } } }; e.mat = printMat(e.U); this.prints.push(e) } e.g.clear(); e.sk?.dispose(); e.sk = null; e.ms = seen.map(o => { let m; if (o.isSkinnedMesh) { if (!e.sk) { e.sk = new T.Skeleton(o.skeleton.bones, o.skeleton.boneInverses); e.sk.update = () => { } } m = new T.SkinnedMesh(o.geometry, e.mat); m.bind(e.sk, o.bindMatrix) } else m = new T.Mesh(o.geometry, e.mat); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 14; e.g.add(m); return m }) }
    if (e.sk) T.Skeleton.prototype.update.call(e.sk); seen.forEach((o, i) => { e.ms[i].matrixWorld.copy(o.matrixWorld); if (o.isSkinnedMesh) e.ms[i].bindMatrixInverse.copy(o.bindMatrixInverse) }); e.U.uC.value.set(c); e.U.uA.value = 1; to.add(e.g); return e
  }
  dispose() { for (const e of this.prints || []) { e.g.removeFromParent(); e.sk?.dispose(); e.mat.dispose() } this.root.removeFromParent(); for (const m of this.S.mats) m.dispose(); this.S.skeleton?.dispose() }
}

const printMat = U => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN, vV; void main() {\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvN = normalize(normalMatrix * objectNormal); vec4 q = modelViewMatrix * vec4(transformed, 1.); vV = -normalize(q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec3 vN, vV; void main() { float f = pow(1. - abs(dot(normalize(vN), vV)), 1.8); gl_FragColor = vec4(uC * (.05 + 1.1 * f) * uA, 1.); }' })

const UP = new T.Vector3(0, 1, 0), FORE = new T.Vector3(0, 0, 1); let BS
function bowstring() {
  BS ??= { line: new T.CylinderGeometry(.0017, .0017, 1, 5), lm: new T.MeshStandardMaterial({ color: '#d8d0b4', roughness: .8 }), shaft: new T.CylinderGeometry(.0045, .0045, .80, 6).rotateX(Math.PI / 2).translate(0, 0, .40), sm: new T.MeshStandardMaterial({ color: '#8a6f48', roughness: .7 }), head: new T.ConeGeometry(.012, .06, 4).rotateX(Math.PI / 2).translate(0, 0, .82), hm: new T.MeshStandardMaterial({ color: '#b8c0c4', metalness: .9, roughness: .3 }), vane: new T.PlaneGeometry(.045, .11).translate(0, 0, 0).rotateX(Math.PI / 2).translate(0, 0, .08), vm: new T.MeshStandardMaterial({ color: '#c8d0b8', roughness: .9, side: T.DoubleSide }) }
  const g = new T.Group(), a = new T.Mesh(BS.line, BS.lm), b = new T.Mesh(BS.line, BS.lm), arrow = new T.Group(), v1 = new T.Mesh(BS.vane, BS.vm), v2 = new T.Mesh(BS.vane, BS.vm); v2.rotation.z = Math.PI / 2; arrow.add(new T.Mesh(BS.shaft, BS.sm), new T.Mesh(BS.head, BS.hm), v1, v2); arrow.visible = false; g.add(a, b, arrow); g.traverse(m => { if (m.isMesh) m.castShadow = true }); return { g, a, b, arrow, hum: 0, t: 0, v: new T.Vector3() }
}

/** someone wearing what someone else was: their figure, brought down to a person's height, with nothing in its hands */
export const garbed = o => { const n = o.who && got('who/' + o.who) ? o.who : 'hero', p = got('who/' + n), b = new Human(n, { ...o, sc: 1 / (p.info.s || 1), gs: 1, bare: n !== 'hero', calm: 1 }); b.who = n; return b }

export class Human extends Body {
  /** o: stance, cls weapon class, gear {R,L}, blade [from,to], bladeL, twd, cloth */
  constructor(name, o) {
    super(name, 'who', o); this.o = o; let info = this.info
    if (info.kind === 'baked') { info = this.info = { ...describe({ ...this.P, bones: this.P.bones.map(b => ({ ...b, name: rename[b.name] || b.name })) }, o.fit) }; this.baked = this.P.bakes }
    const bones = this.P.bones.map(b => ({ ...b, name: rename[b.name] || b.name, parent: rename[b.parent] || b.parent })); if (this.baked) for (const [k, n] of Object.entries(rename)) if (this.S.bones.has(k)) this.S.bones.set(n, this.S.bones.get(k))
    this.link(new Hum(bones, info), 'hips'); const known = /^(hips|spine|chest|neck|head|clav.|arm.|fore.|hand.|thigh.|shin.|foot.|toe.|thumb.|fing.|finb.)$/; this.sk.more = new Set(bones.filter(b => !known.test(b.name)).map(b => b.name)); this.legs = this.sk.legs; this.k = (info.s || 1) * this.sc
    this.out = P.buf(); this.cur = P.buf(); this.from = P.buf(); this.act = P.buf(); this.spec = P.view(this.out, { lm: 'LW', twd: o.twd ?? -.28 }); this.u = Math.random(); this.fade = 1; this.t = Math.random() * 20; this.gk = 0; this.items = {}; this.arm(o); this.cloth = []
    const ch = n => bones.filter(b => new RegExp('^' + n + '\\d').test(b.name)).map(b => b.name); const c = ch('cape'), s = ch('skirt'); const sc = this.sc; if (c.length) this.cloth.push(new Cloth(this.sk, c, { sc, back: this.baked ? .10 : .05, stiff: .02, wind: 1.3, open: 100, ...o.cape })); if (s.length) this.cloth.push(new Cloth(this.sk, s, { sc, stiff: .10, wind: .7, open: 34 })); const l = ch('loin'), n = ch('chain'); if (l.length > 1) this.cloth.push(new Cloth(this.sk, l, { sc, stiff: .14, wind: .6, open: 40 })); if (n.length > 1) this.cloth.push(new Cloth(this.sk, n, { sc, stiff: .02, wind: .2, open: 90 }))
    this.wings = bones.some(b => b.name === 'wing1L')
  }
  /** change what is held */
  arm(o) {
    Object.assign(this.o, o); const st = this.st = this.o.stance; this.ps = M.stance(st); this.spec.twd = this.o.twd ?? -.28; for (const it of Object.values(this.items)) it.root.removeFromParent(); this.items = {}; this.gk1 = this.o.gear ? (this.o.gs ?? this.sc) / this.sc : 1; this.spec.twd *= this.gk1
    for (const [H, n] of Object.entries(this.o.gear || {})) { if (!n) continue; const S = model('gear/' + n, 'who', true), hand = H === 'R' ? 'R' : 'L', g = this.info.grip[H === 'L' && this.o.stance !== 'shield' && !this.o.hasShield ? 'LW' : H] || this.info.grip[hand]; S.root.position.set(...v.sub(g.p, this.sk.H['hand' + hand])); S.root.quaternion.set(...g.q); if (this.gk1 !== 1) S.root.scale.setScalar(this.gk1); this.S.bones.get('hand' + hand).add(S.root); this.items[H] = S; for (const m of S.mats) if (!this.U.includes(m.userData.U)) this.U.push(m.userData.U) }
    this.spec.lm = st === 'shield' || this.o.hasShield ? 'L' : 'LW'; this.str = null; if (this.o.gear?.L === 'longbow') { this.str = bowstring(); this.items.L.root.add(this.str.g) }
  }
  /** the string follows the fingers, then sings; an arrow lies on it while it is drawn */
  bend(act, dt) {
    const S = this.str, sk = this.sk, I = this.info, gr = I.grip.LW || I.grip.L, hi = sk.by.get('handL'), q = mul(sk.A[hi], gr.q), o = v.add(sk.P[hi], spin(sk.A[hi], v.sub(gr.p, sk.H.handL))), b = act?.m.bow, on = b && act.t > b[0] && act.t < b[1], rest = [0, 0, -.095]
    let p = rest; if (on) { const n = spin(inv(q), v.sub(sk.G.R, o)); p = v.mix(rest, [n[0], n[1], Math.min(n[2], -.02)], clamp((act.t - b[0]) / .07)); S.hum = 1; S.t = 0 } else if (S.hum > .01) { S.t += dt; S.hum = Math.exp(-S.t * 11); p = [0, 0, rest[2] + .055 * S.hum * Math.sin(S.t * 95)] }
    for (const [m, y] of [[S.a, .808], [S.b, -.808]]) { const d = v.sub(p, [0, y, rest[2]]), l = v.len(d); m.position.set(d[0] / 2, y + d[1] / 2, rest[2] + d[2] / 2); m.quaternion.setFromUnitVectors(UP, S.v.set(d[0] / l, d[1] / l, d[2] / l)); m.scale.set(1, l, 1) }
    S.arrow.visible = !!on; if (on) { const d = v.norm(v.sub([.012, .055, .03], p)); S.arrow.position.set(...p); S.arrow.quaternion.setFromUnitVectors(FORE, S.v.set(...d)) }
  }
  flask(on, S) { if (on === !!this.fk) return; if (this.items.R) this.items.R.root.visible = !on; if (on && S) { const g = this.info.grip.R; S.root.position.set(...v.add(v.sub(g.p, this.sk.H.handR), spin(g.q, [0, -.1, 0]))); S.root.quaternion.set(...g.q); S.root.scale.setScalar(1 / this.sc); this.S.bones.get('handR').add(S.root); this.fk = S } else { this.fk?.root.removeFromParent(); this.fk = null } }
  cut(d = .12) { this.from.set(this.cur); this.fade = 0; this.fd = d; if (this.lastR) { this.fromR = this.lastR.map(q => q.slice()); this.fromRoot = this.lastRoot.slice() } }
  update(a, dt) {
    this.t += dt; this.frame(a); this.springs(dt); const s = this.k * (this.o.pace || 1), sp = Math.hypot(a.mv[0], a.mv[1]) / s, ang = Math.atan2(a.mv[0], a.mv[1]); this.sp = damp(this.sp || 0, sp, 11, dt); const d = angle(this.sa || 0, ang); if (sp > .1) this.sa = (this.sa || 0) + (Math.abs(d) > 2.2 ? d : d * (1 - Math.exp(-13 * dt)))
    const V = this.sp, run = clamp((V - 2.5) / 1.7), st = this.ps, act = a.act, back = Math.abs(angle(0, this.sa || 0)) > 1.75, L = lerp(1.94, 3.49, run); const u0 = this.u; if (this.legs) { this.u += (back ? -1 : 1) * V / L * dt; const f0 = Math.floor(u0 * 2), f1 = Math.floor(this.u * 2); if (f0 !== f1 && V > .5 && !act) a.footfall?.(V, run) }
    const o = this.cur; if (!this.legs) P.glidePose(st.st, { v: V, a: angle(0, this.sa || 0) }, this.t, o); else if (V > .06) P.gaitPose(Mo, st.st, st.run, { v: V, a: angle(0, this.sa || 0), u: this.u, run, lean: 4 + 9 * run, turn: this.tn || 0, wide: this.o.wide || 0 }, o); else o.set(st.st)
    this.tn = damp(this.tn || 0, clamp((a.dyaw || 0) * .35 * clamp(V / 3), -1, 1), 7, dt); P.breathe(o, this.t, this.o.calm ?? 1); if (this.o.manner) this.o.manner(o, this)
    this.gk = damp(this.gk, a.guard && st.guard ? 1 : 0, 16, dt); if (this.gk > .01 && st.guard) P.mix(o, st.guard, this.gk, o, P.UPPER)
    let bake = null; if (act) { const m = act.m; if (m.bake) bake = m; else { if (m.C.D) { const more = m.len - m.C.len, h = m.hang ?? 1.28, pt = more < .05 || act.t < h ? act.t : act.t > h + more ? act.t - more : h + .02 * Math.sin(act.t * 9); P.read(m.C, pt, this.act); if (act.went !== undefined && act.meant > .02) P.shuffle(m.C, act.t, clamp(act.went / act.meant), this.act) } else P.at(m.C, act.t, this.act); const end = m.hold ? 1 : clamp((m.len - act.t) / (m.out || .16)); if (m.up && V > .2) P.mix(o, this.act, end, o, P.UPPER); else P.mix(o, this.act, end, o) } }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / (this.fd || .12)); const k = ease(this.fade); if (k < 1) P.mix(this.from, o, k, o) }
    const out = this.out; out.set(o); const f = this.fl; if (Math.abs(f[0]) + Math.abs(f[2]) > .2) { P.twist(out, 'cq', euler(f[0], 0, f[2])); P.twist(out, 'sq', euler(f[0] * .5, 0, f[2] * .5)); P.twist(out, 'nq', euler(-f[0] * .7, 0, -f[2] * .7)) }
    if (a.look !== undefined && !act?.m.nolook) { const y = clamp(angle(a.yaw, a.look), -1.1, 1.1) * 57.3; this.ly = damp(this.ly || 0, y, 8, dt); if (Math.abs(this.ly) > 1) { P.twist(out, 'nq', ry(this.ly * .35)); P.twist(out, 'dq', ry(this.ly * .4)) } }
    const sk = this.sk; sk.solve(this.spec)
    if (this.wings) { const fl = act?.m.fly ? 1 : 0; this.wf = damp(this.wf || 0, fl, 5, dt); const w = Math.sin(this.t * lerp(2.2, 7.5, this.wf)), A = lerp(9, 34, this.wf); for (const [S, g] of [['L', 1], ['R', -1]]) { sk.local('wing1' + S, mul(ry(g * (a.fold || 0) * 40), rz(g * (A * w + 6)))); sk.local('wing2' + S, rz(g * A * .8 * Math.sin(this.t * lerp(2.2, 7.5, this.wf) - .9))) } sk.done() }
    if (sk.by.has('weapon')) { const i = sk.by.get('weapon'), g = this.info.grip.R; sk.A[i] = mul(sk.A[sk.by.get('handR')], g.q); sk.P[i] = sk.G.R }
    if (sk.by.has('lure1')) { const w = Math.sin(this.t * 2.1) * 7 + this.sp * 4; sk.local('lure1', rx(w)); sk.local('lure2', rx(w * 1.3)); sk.local('lure3', rx(w * 1.4)); sk.place(sk.by.get('bulb')) }
    for (const c of this.cloth) c.step(this, dt, this.t); if (this.str) this.bend(act, dt); if (this.baked) this.places(bake, act, a, dt); else { sk.done(); this.write() }
    if (act?.m.tumble) { const [t0, t1] = act.m.tumble, k = clamp((act.t - t0) / (t1 - t0)), an = TAU * (k * k * (3 - 2 * k) * .5 + k * .5), c = .52 * this.k; const r = act.roll ?? 0; this.root.rotation.set(0, a.yaw, 0); const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.cos(a.yaw + r), 0, -Math.sin(a.yaw + r)), an); this.root.quaternion.premultiply(q); const off = new T.Vector3(0, c, 0).applyQuaternion(q); this.root.position.x -= off.x; this.root.position.y += c - off.y; this.root.position.z -= off.z }
  }
  /** figures with extra bones also need positions written (their weapon is not a child of the hand) */
  places(bake, act, a, dt) {
    const sk = this.sk; let R, root = null, pos = {}
    if (bake) { const c = this.baked[bake.bake], x = clamp((bake.loop ? act.t % c.len : act.t) / c.len) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(x)), u = x - i; R = sk.B.map(() => ID); for (const [b, tr] of Object.entries(c.tr)) { const j = sk.by.get(rename[b] || b); if (tr.r) { const g = k => [0, 1, 2, 3].map(e => tr.r[k * 4 + e] / 32767); R[j] = slerp(g(i), g(i + 1), u) } if (tr.t) pos[j] = [0, 1, 2].map(e => lerp(tr.t[i * 3 + e], tr.t[i * 3 + 3 + e], u)) } }
    else { sk.done(); R = sk.R; const w = sk.by.get('weapon'), pr = sk.par[w]; if (w !== undefined) pos[w] = pr >= 0 ? spin(inv(sk.A[pr]), v.sub(sk.P[w], sk.P[pr])) : sk.P[w]; const h = sk.by.get('hips'), hp = sk.par[h]; pos[h] = hp >= 0 ? v.sub(sk.root, sk.B[hp].head) : sk.root }
    if (this.fade < 1 && this.fromR) { const k = ease(this.fade); R = R.map((q, i) => slerp(this.fromR[i], q, k)); for (const i in this.fromPos) if (pos[i]) pos[i] = v.mix(this.fromPos[i], pos[i], k) } this.lastR = R; this.lastRoot = [0, 0, 0]; this.nowPos = pos; if (this.fade >= 1 || !this.fromPos) this.fromPos = pos
    for (let i = 0; i < R.length; i++) this.list[i].quaternion.set(...R[i]); for (const i in pos) this.list[i].position.set(...pos[i])
    if (bake) { for (let i = 0; i < R.length; i++) { const p = sk.par[i], A = p < 0 ? ID : sk.A[p], q = R[i], at = pos[i] || (p < 0 ? sk.B[i].head : v.sub(sk.B[i].head, sk.B[p].head)); sk.A[i] = p < 0 ? q : mul(A, q); sk.P[i] = p < 0 ? at : v.add(sk.P[p], spin(A, at)) } }
  }
  /** weapon as a line in the world: hand R or L */
  blade(h = {}) {
    const sk = this.sk, I = this.info; if (h.foot) { const p = this.world('footR'); return [p, v.add(p, this.dir([0, -.05, .15 * this.k]))] } if (h.body) { const c = this.world('chest'); return [v.add(c, this.dir([0, -.3 * this.k, .3 * this.k])), v.add(c, this.dir([0, 0, .5 * this.k]))] }
    const S = h.off ? 'L' : 'R', bl = (h.off ? this.o.bladeL : this.o.blade) || [.1, .9]; let g, q, o
    if (S === 'R' && sk.by.has('weapon')) { const i = sk.by.get('weapon'); o = sk.P[i]; q = sk.A[i] } else { const hi = sk.by.get('hand' + S), gr = S === 'L' ? I.grip[this.spec.lm] || I.grip.L : I.grip.R; q = mul(sk.A[hi], gr.q); o = v.add(sk.P[hi], spin(sk.A[hi], v.sub(gr.p, sk.H['hand' + S]))) }
    if (h.off && this.o.hasShield) { const c = this.to(v.add(o, spin(q, [0, 0, .1]))); return [this.to(v.add(o, spin(q, [0, -.3 * this.k, .1]))), this.to(v.add(o, spin(q, [0, .3 * this.k, .1])))] }
    const gk = this.o.gear?.[S] ? this.gk1 : 1; return [this.to(v.add(o, spin(q, [0, bl[0] * gk, (bl[2] || 0) * gk]))), this.to(v.add(o, spin(q, [0, bl[1] * gk, (bl[3] || 0) * gk])))]
  }
  hand(S) { return this.to(this.sk.P[this.sk.by.get('hand' + S)]) } head() { return this.world('head') } mid() { return this.world('chest') }
  /** where it can be hurt: capsules [a, b, radius, multiplier] */
  hurt() { const h = this.world('head'), p = this.world('hips'), r = (this.o.r || .32) * this.k, lo = v.add(p, [0, -.55 * this.k, 0]); return [[lo, h, r, 1]] }
}

// ---- dragons
export class Dragon extends Body {
  constructor(name, o) { super(name, 'who', o); this.o = o; this.link(new Drake(this.P.bones, this.info), 'body'); this.k = 1.25; this.t = Math.random() * 9; this.u = 0; this.pose = { ...REST_D }; this.fade = 1; this.legs = true; this.big = true }
  arm() { } flask() { } cut(d = .3) { this.fromR = this.sk.R.map(q => [...q]); this.fromRoot = [...this.sk.root]; this.fade = 0; this.fd = Math.max(d, .22) }
  update(a, dt) {
    this.t += dt; this.frame(a); this.springs(dt); const sp = Math.hypot(a.mv[0], a.mv[1]); this.sp = damp(this.sp || 0, sp, 6, dt); const go = clamp(this.sp / 1.2), dirn = sp > .1 ? [a.mv[0] / sp, 0, a.mv[1] / sp] : this.dn || [0, 0, 1]; this.dn = dirn; const u0 = this.u; this.u += this.sp / 2.6 * dt + Math.abs(a.dyaw || 0) * .16 * dt; if (Math.floor(u0 * 2) !== Math.floor(this.u * 2) && (go > .3)) a.footfall?.(3, 1)
    const br = Math.sin(this.t * 1.5), act = a.act, look = a.look !== undefined ? clamp(angle(a.yaw, a.look), -1.2, 1.2) * 57.3 : 0; this.ly = damp(this.ly || 0, look, 4, dt); const turning = clamp(Math.abs(a.dyaw || 0) * .8), g2 = Math.max(go, turning)
    let s = { bp: [0, .02 * br + .05 * Math.sin(this.u * TAU * 2) * go, 0], bq: euler(1.2 * br, 0, 2.5 * Math.sin(this.u * TAU) * go), cq: euler(0, this.ly * .18, 0), neck: [8 + 3 * br, this.ly * .55, 0], head: [-4, this.ly * .25, 0], jaw: 4 + 3 * br, tail: [2, -(a.dyaw || 0) * 26], wave: this.t * 1.2 + this.u * TAU, wag: 7, wing: { flap: 16 + 3 * br, sweep: 50, elbow: 58, wrist: 84, back: 16 }, feet: g2 > .02 ? scaleFeet(gait(this.u, 1.0, .34, dirn), g2) : null }
    if (act?.m.pose) { const p = act.m.pose(act.t, this, a), e = act.m.hold ? 1 : clamp((act.m.len - act.t) / .3), i = clamp(act.t / .18), k = ease(Math.min(e, i)); s = blendD(s, p, k) }
    const f = this.fl; s.cq = mul(euler(f[0] * .3, 0, f[2] * .3), s.cq || ID); s.neck = [s.neck[0] + f[0] * .8, s.neck[1], s.neck[2] || 0]; this.sk.solve(s); this.now = s
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fd); const k = ease(this.fade), sk = this.sk; for (let i = 0; i < sk.R.length; i++) sk.R[i] = slerp(this.fromR[i], sk.R[i], k); sk.root = v.mix(this.fromRoot, sk.root, k); for (let i = 0; i < sk.B.length; i++) { const p = sk.par[i]; if (p < 0) { sk.A[i] = sk.R[i]; sk.P[i] = sk.root } else { sk.A[i] = mul(sk.A[p], sk.R[i]); sk.place(i) } } } this.write()
  }
  blade(h) { const b = h.bone || 'jaw', p = this.world(b); if (h.to) return [p, this.world(h.to)]; return [p, v.add(p, this.dir([0, 0, .5]))] }
  head() { return this.world('skull') } mid() { return this.world('chest') } hand(S) { return this.world('fl3' + S) }
  mouth() { const i = this.sk.by.get('skull'); return { p: this.to(v.add(this.sk.P[i], spin(this.sk.A[i], [0, -.25, .9]))), d: this.dir(spin(this.sk.A[i], v.norm([0, -.22, 1]))) } }
  hurt() { const w = n => this.world(n); return [[w('tail1'), w('chest'), 1.05, 1], [w('chest'), w('neck2'), .7, 1], [w('neck3'), v.mix(w('skull'), w('jaw'), .8), .62, 1.35], [w('tail2'), w('tail4'), .4, .8], [w('fl2L'), w('fl3L'), .42, .9], [w('fl2R'), w('fl3R'), .42, .9], [w('hl2L'), w('hl3L'), .42, .9], [w('hl2R'), w('hl3R'), .42, .9]] }
}
const REST_D = {}, scaleFeet = (f, k) => { for (const x in f) { f[x].p = v.mul(f[x].p, k); f[x].q = slerp(ID, f[x].q, k) } return f }
const num = (a, b, k) => a === undefined ? (b === undefined ? 0 : b * k) : b === undefined ? a * (1 - k) : lerp(a, b, k), arr = (a, b, k) => [0, 1, 2].map(i => num(a?.[i], b?.[i], k))
function blendD(a, b, k) {
  if (k <= 0) return a; const o = {}; for (const q of ['bq', 'cq']) o[q] = slerp(a[q] || ID, b[q] || ID, k); for (const q of ['bp', 'neck', 'head', 'tail']) o[q] = arr(a[q], b[q], k); for (const q of ['jaw', 'wave', 'wag', 'curl']) o[q] = num(a[q], b[q] ?? (q === 'wave' ? a.wave : q === 'wag' ? a.wag : 0), k); if (b.air) o.air = b.air * k; const w = (s, x) => ({ ...(s.wing || {}), ...(s['wing' + x] || {}) })
  for (const x of 'LR') { const p = w(a, x), q = w(b, x); o['wing' + x] = {}; for (const n of ['flap', 'sweep', 'elbow', 'wrist', 'back']) o['wing' + x][n] = lerp(p[n] || 0, (b.wing || b['wing' + x]) ? q[n] || 0 : p[n] || 0, k) }
  o.feet = {}; for (const f of ['flL', 'flR', 'hlL', 'hlR']) { const p = a.feet?.[f], q = b.feet?.[f]; o.feet[f] = { p: v.mix(p?.p || [0, 0, 0], q?.p || [0, 0, 0], k), q: slerp(p?.q || ID, q?.q || ID, k) } } return o
}

// ---- figures that only have their own clips
export class Baked extends Body {
  constructor(name, o) { super(name, 'who', o); this.o = o; this.k = this.sc; this.clip = o.idle; this.t = Math.random() * 3; this.fade = 1; this.names = this.P.bones.map(b => b.name); this.heads = Object.fromEntries(this.P.bones.map(b => [b.name, b.head])); this.list = this.names.map(n => this.S.bones.get(n)); this.v3 = new T.Vector3() }
  arm() { } flask() { } cut(d = .15) { this.snap = this.list.map(b => [b.quaternion.clone(), b.position.clone(), b.scale.clone()]); this.fade = 0; this.fd = d }
  update(a, dt) {
    this.frame(a); this.springs(dt); const sp = Math.hypot(a.mv[0], a.mv[1]), act = a.act, want = act ? act.m.bake : sp > .15 ? this.o.walk : a.asleep ? this.o.sleep : this.o.idle; if (want !== this.clip) { this.cut(act ? .1 : .2); this.clip = want; this.t = 0 } const c = this.P.bakes[want]; this.t += dt * (act ? 0 : sp > .15 ? sp / this.o.stride : 1)
    const x = act ? clamp(act.t / c.len) * (c.n - 1) : (this.t / c.len % 1) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(x)), u = x - i, A = this.qa ??= new T.Quaternion(), B = this.qb ??= new T.Quaternion()
    this.names.forEach((n, j) => { const tr = c.tr[n], b = this.list[j]; if (!tr) return; if (tr.r) { A.fromArray(tr.r, i * 4); B.fromArray(tr.r, i * 4 + 4); A.normalize(); B.normalize(); b.quaternion.slerpQuaternions(A, B, u) } if (tr.t) b.position.set(lerp(tr.t[i * 3], tr.t[i * 3 + 3], u), lerp(tr.t[i * 3 + 1], tr.t[i * 3 + 4], u), lerp(tr.t[i * 3 + 2], tr.t[i * 3 + 5], u)); if (tr.s) b.scale.set(lerp(tr.s[i * 3], tr.s[i * 3 + 3], u), lerp(tr.s[i * 3 + 1], tr.s[i * 3 + 4], u), lerp(tr.s[i * 3 + 2], tr.s[i * 3 + 5], u)) })
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fd); const k = ease(this.fade); this.list.forEach((b, j) => { const [q, p, s] = this.snap[j]; b.quaternion.slerpQuaternions(q, A.copy(b.quaternion), k); b.position.lerpVectors(p, this.v3.copy(b.position), k) }) } this.root.updateMatrixWorld(true)
    if (Math.abs(this.fl[0]) + Math.abs(this.fl[2]) > .3) this.root.rotation.set(this.fl[0] / 60, a.yaw, this.fl[2] / 60)
  }
  world(n) { return this.S.bones.get(n).getWorldPosition(this.v3).toArray() }
  blade(h) { return [this.world(h.bone || 'maw'), this.world(h.to || 'pinchL')] } head() { return this.world('eyeL') } mid() { return v.add(this.to([0, .55, 0]), [0, 0, 0]) } hand(S) { return this.world('pinch' + S) }
  hurt() { return [[this.to([-.35, .5, 0]), this.to([.35, .5, 0]), .55 * this.sc, 1]] }
}
