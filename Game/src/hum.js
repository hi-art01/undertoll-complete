// One body language for every humanoid. A "spec" says where the hips, chest, feet and hands should be in the hero's own metres;
// the solver fits it to any skeleton, whatever its proportions or the pose it was modelled in.
import { v, mul, inv, spin, slerp, clamp, ID, fromAxes, aim, about, euler, ry, rx } from './vec.js'

export const HERO = { hipsY: 1.05, spine: .109, chest: .241, armY: .088, armX: .172, neck: .193, thighX: .117, thighY: .06, ankle: .123, leg: .869, arm: .555 }
export const REST = { hp: [0, -.02, 0], hq: ID, sq: ID, cq: ID, nq: ID, dq: ID, fL: [.14, .123, .02], fR: [-.14, .123, -.02], fqL: ry(10), fqR: ry(-10), kL: [.12, 0, 1], kR: [-.12, 0, 1], eL: [.35, -.3, -.9], eR: [-.35, -.3, -.9], w: { p: [-.30, .92, .12], q: ID }, s: { p: [.32, .92, .10], q: ID }, gL: 1, gR: 1 }
const perp = (a, d) => { const s = v.sub(a, v.mul(d, v.dot(a, d))); return v.len(s) < 1e-4 ? v.norm(v.cross(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])) : v.norm(s) }
const frame = (d, s) => fromAxes(d, s, v.cross(d, s))

/** forward kinematics and two-bone limbs over bones that rest unrotated */
export class Skel {
  constructor(bones) {
    this.B = bones; this.by = new Map(bones.map((b, i) => [b.name, i])); this.H = Object.fromEntries(bones.map(b => [b.name, b.head]))
    this.par = bones.map(b => b.parent ? this.by.get(b.parent) : -1); this.A = bones.map(() => ID); this.P = bones.map(b => b.head); this.R = bones.map(() => ID); this.root = [0, 0, 0]; this.limb = {}
  }
  lim(k, a, b, c, pole) { const A = this.H[a], M = this.H[b], C = this.H[c], d = v.norm(v.sub(C, A)), s = perp(pole, d), n = v.cross(d, s), l1 = v.len(v.sub(M, A)), l2 = v.len(v.sub(C, M)), f = u => frame(u, v.norm(v.cross(n, u))); this.limb[k] = { a: this.by.get(a), b: this.by.get(b), c: this.by.get(c), l1, l2, f1: inv(f(v.norm(v.sub(M, A)))), f2: inv(f(v.norm(v.sub(C, M)))) } }
  set(i, q) { this.A[i] = q; const p = this.par[i]; if (p >= 0) this.P[i] = v.add(this.P[p], spin(this.A[p], v.sub(this.B[i].head, this.B[p].head))) }
  /** turn a bone relative to its parent */
  local(n, q) { const i = this.by.get(n); this.set(i, mul(this.A[this.par[i]], q)) }
  place(i) { const p = this.par[i]; this.P[i] = v.add(this.P[p], spin(this.A[p], v.sub(this.B[i].head, this.B[p].head))); return this.P[i] }
  reach(k, target, pole) {
    const L = this.limb[k], o = this.place(L.a); let d = v.sub(target, o); const D = clamp(v.len(d), Math.abs(L.l1 - L.l2) + .01, (L.l1 + L.l2) * .998); d = v.norm(d)
    const x = (L.l1 * L.l1 - L.l2 * L.l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - x * x)), s = perp(pole, d), k1 = v.add(o, v.add(v.mul(d, x), v.mul(s, h))), e = v.mad(o, d, D), n = v.cross(d, s)
    const f = u => frame(u, v.norm(v.cross(n, u)))
    this.A[L.a] = mul(f(v.norm(v.sub(k1, o))), L.f1); this.P[L.b] = k1; this.A[L.b] = mul(f(v.norm(v.sub(e, k1))), L.f2); this.P[L.c] = e
    return v.norm(v.sub(e, k1))
  }
  done(root = 'hips') { for (let i = 0; i < this.B.length; i++) { const p = this.par[i]; this.R[i] = p < 0 ? this.A[i] : mul(inv(this.A[p]), this.A[i]) } this.root = this.P[this.by.get(root)]; return this }
  worldOf(name) { const i = this.by.get(name); return { p: this.P[i], q: this.A[i] } }
  point(name, p) { const i = this.by.get(name); return v.add(this.P[i], spin(this.A[i], v.sub(p, this.B[i].head))) }
}

export class Hum extends Skel {
  constructor(bones, info) {
    super(bones); this.I = info; this.legs = this.by.has('thighL'); this.toes = this.by.has('toeL')
    for (const S of 'LR') { this.lim('arm' + S, 'arm' + S, 'fore' + S, 'hand' + S, info.pole['arm' + S]); if (this.legs) this.lim('leg' + S, 'thigh' + S, 'shin' + S, 'foot' + S, info.pole['leg' + S]) }
    this.ib = Object.fromEntries(Object.entries(info.b).map(([k, q]) => [k, inv(q)])); this.ig = Object.fromEntries(Object.entries(info.grip).map(([k, g]) => [k, inv(g.q)]))
  }  /** solve a spec into bone rotations (this.R, in parent space) and the hips position (this.root) */
  solve(s) {
    const I = this.I, by = this.by, k = I.kLeg, hq = s.hq || ID, sq = mul(hq, s.sq || ID), cq = mul(sq, s.cq || ID), nq = mul(cq, s.nq || ID), dq = mul(nq, s.dq || ID), hp = s.hp || [0, 0, 0]
    const ih = by.get('hips'); this.P[ih] = [hp[0] * k, I.stand + hp[1] * k, hp[2] * k]; this.A[ih] = mul(hq, this.ib.hips)
    this.set(by.get('spine'), mul(sq, this.ib.spine)); this.set(by.get('chest'), mul(cq, this.ib.chest)); this.set(by.get('neck'), mul(nq, this.ib.neck)); this.set(by.get('head'), mul(dq, this.ib.head))
    const ic = by.get('chest')
    for (const S of 'LR') { const i = by.get('clav' + S), c = s['c' + S]; this.set(i, c ? mul(mul(cq, c), this.ib.chest) : this.A[ic]) }
    // where the hero's shoulders would be, so hands keep their place relative to the chest
    const cs = v.add(v.add([hp[0], HERO.hipsY + hp[1], hp[2]], spin(hq, [0, HERO.spine, 0])), v.add(spin(sq, [0, HERO.chest, 0]), spin(cq, [0, HERO.armY, 0]))), ms = v.mix(this.place(by.get('armL')), this.place(by.get('armR')), .5), ka = I.kArm, fit = p => v.add(ms, v.mul(v.sub(p, cs), ka))
    const unfit = p => v.add(cs, v.mul(v.sub(p, ms), 1 / ka)); this.fit = fit; this.unfit = unfit
    const hand = (S, it, grip, pole) => {
      const g = I.grip[grip] || I.grip[S], A = mul(it.q, this.ig[grip] || this.ig[S]), ih2 = by.get('hand' + S), G = fit(it.p), wrist = v.sub(G, spin(A, v.sub(g.p, this.H['hand' + S])))
      const u = this.reach('arm' + S, wrist, pole), f = by.get('fore' + S)
      // share the wrist's twist with the forearm
      const rel = mul(A, inv(this.A[f])), tw = v.dot(rel, u); let q = [u[0] * tw, u[1] * tw, u[2] * tw, rel[3]]; const l = Math.hypot(...q); if (l > 1e-4) { if (q[3] < 0) q = q.map(x => -x); q = q.map(x => x / l); this.A[f] = mul(slerp(ID, q, .5), this.A[f]) }
      this.A[ih2] = A; this.G = this.G || {}; this.G[S] = G; return A
    }
    hand('R', s.w || REST.w, s.rm || 'R', s.eR || REST.eR)
    let L = s.s || REST.s, lm = s.lm || 'L'
    if (s.two !== undefined) { lm = 'LW'; L = { p: v.add(s.w.p, spin(s.w.q, [0, s.two / ka, 0])), q: s.twq ? mul(s.w.q, s.twq) : s.w.q } }
    const tw = s.arr ? s.arr[s.arr.length - 1] : 0; if (tw > .01) { const p2 = v.add(s.w.p, spin(s.w.q, [0, s.twd / ka, 0])); L = tw > .99 ? { p: p2, q: s.w.q } : { p: v.mix(L.p, p2, tw), q: slerp(L.q, s.w.q, tw) } }
    hand('L', L, lm, s.eL || REST.eL)
    if (this.legs) for (const S of 'LR') {
      const f = s['f' + S] || REST['f' + S], sg = S === 'L' ? 1 : -1, foot = by.get('foot' + S)
      this.reach('leg' + S, [sg * I.hipW + (f[0] - sg * HERO.thighX) * k, I.ankle + (f[1] - HERO.ankle) * k, f[2] * k], s['k' + S] || REST['k' + S]); this.A[foot] = mul(s['fq' + S] || ID, this.ib['foot' + S])
      if (this.toes) { const t = by.get('toe' + S); this.A[t] = s['t' + S] ? mul(this.A[foot], about(spin(inv(I.b['foot' + S]), [1, 0, 0]), -s['t' + S])) : this.A[foot] }
    }
    if (I.hands) for (const [S, sg] of [['L', -1], ['R', 1]]) {
      const g = s['g' + S] ?? 1, h = this.A[by.get('hand' + S)], c = about([0, 0, 1], sg * 72 * g), d = about([0, 0, 1], sg * 95 * g)
      this.A[by.get('fing' + S)] = mul(h, c); this.A[by.get('finb' + S)] = mul(h, mul(c, d)); this.A[by.get('thumb' + S)] = mul(h, mul(about([0, 1, 0], -sg * 34 * g), about([0, 0, 1], sg * 40 * g)))
    }
    for (let i = 0; i < this.B.length; i++) { const n = this.B[i].name; if (/^(cape|skirt)/.test(n) || this.more?.has(n)) this.A[i] = this.A[this.par[i]] || ID }
    return this.done()
  }
  /** use captured motion directly: turns away from the bind pose, for the skeleton it was recorded on */
  capture(c, t, loop = true) {
    const n = c.n, f = loop ? ((t / c.len) % 1 + 1) % 1 * (n - 1) : clamp(t / c.len) * (n - 1), i = Math.min(n - 2, Math.floor(f)), u = f - i, m = c.order.length, W = {}
    c.order.forEach((nm, j) => { const a = (i * m + j) * 4, b = a + m * 4; W[nm] = slerp([c.q[a], c.q[a + 1], c.q[a + 2], c.q[a + 3]], [c.q[b], c.q[b + 1], c.q[b + 2], c.q[b + 3]], u) })
    return { hips: [0, 1, 2].map(k => c.hips[i * 3 + k] * (1 - u) + c.hips[i * 3 + 3 + k] * u), W }
  }
}
export { aim, euler }