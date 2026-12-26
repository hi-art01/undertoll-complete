// Dragon bodies: a long neck and tail, two wings and four stepping legs, driven by one small spec.
import { v, mul, inv, spin, slerp, euler, rx, ry, rz, ID, TAU, clamp, ease, lerp, turn } from './vec.js'
import { Skel } from './hum.js'

export class Drake extends Skel {
  constructor(bones, info) {
    super(bones); this.I = info; for (const s of 'LR') { this.lim('fl' + s, 'fl1' + s, 'fl2' + s, 'fl3' + s, [s === 'L' ? .3 : -.3, .2, -1]); this.lim('hl' + s, 'hl1' + s, 'hl2' + s, 'hl3' + s, [s === 'L' ? .3 : -.3, .2, 1]) }
    this.rest = { flL: this.H.fl3L, flR: this.H.fl3R, hlL: this.H.hl3L, hlR: this.H.hl3R }; this.tails = bones.filter(b => /^tail/.test(b.name)).length
  }
  /** s: bp body shift, bq body turn, cq chest, neck [pitch,yaw,roll], head [..], jaw, tail [pitch,yaw], wave, wing {flap,sweep,elbow,wrist}, or wingL/wingR, feet {flL..} offsets, footq */
  solve(s = {}) {
    const S = this.I.s, by = this.by, ib = by.get('body'); this.P[ib] = v.add(this.H.body, v.mul(s.bp || [0, 0, 0], S)); this.A[ib] = s.bq || ID; this.local('chest', s.cq || ID)
    const n = s.neck || [0, 0, 0], h = s.head || [0, 0, 0]; for (let i = 1; i < 4; i++) this.local('neck' + i, euler(n[0] / 3 * (s.curl ? [1.6, .2, -.8][i - 1] * s.curl + (1 - s.curl) : 1), n[1] / 3, (n[2] || 0) / 3))
    this.local('skull', euler(h[0], h[1], h[2] || 0)); this.local('jaw', rx(s.jaw || 0))
    const tl = s.tail || [0, 0], w = s.wave || 0; for (let i = 1; i <= this.tails; i++) this.local('tail' + i, euler(tl[0] / this.tails, tl[1] / this.tails + (s.wag ?? 7) * Math.sin(w - i * .8), 0))
    for (const [k, sg] of [['L', 1], ['R', -1]]) { const g = { flap: 0, sweep: 0, elbow: 0, wrist: 0, ...(s.wing || {}), ...(s['wing' + k] || {}) }; this.local('wing1' + k, mul(ry(sg * g.sweep), rz(sg * g.flap))); this.local('wing2' + k, mul(rz(-sg * g.elbow), ry(sg * (g.back || 0)))); this.local('wing3' + k, mul(rz(-sg * g.wrist), ry(sg * (g.back || 0)))) }
    for (const k of ['flL', 'flR', 'hlL', 'hlR']) { const f = s.feet?.[k], fore = k[0] === 'f', sg = k[2] === 'L' ? 1 : -1; if (s.air) { for (let j = 1; j < 4; j++) this.local(k.slice(0, 2) + j + k[2], rx((fore ? [38, -58, 46] : [52, -78, 60])[j - 1] * s.air)); continue } this.reach(k, v.add(this.rest[k], v.mul(f?.p || [0, 0, 0], S)), [sg * .3, .2, fore ? -1 : 1]); this.A[by.get(k.slice(0, 2) + 3 + k[2])] = f?.q || ID }
    return this.done('body')
  }
}
/** four-legged step pattern; u counts strides, dir is where the body is going in its own frame */
export function gait(u, len = .9, lift = .35, dir = [0, 0, 1], st = .62) {
  const o = {}; for (const [k, ph] of [['flL', 0], ['hlR', .08], ['flR', .5], ['hlL', .58]]) { let x = ((u + ph) % 1 + 1) % 1, z, y = 0, q = ID; if (x < st) z = .5 - x / st; else { const m = (x - st) / (1 - st); z = ease(m) - .5; y = Math.sin(Math.PI * m) * lift; q = rx(34 * Math.sin(Math.PI * m)) } o[k] = { p: [dir[0] * z * len, y, dir[2] * z * len], q } } return o
}