// Poses as flat lists of numbers, so they can be keyed, blended and played on any body.
import { v, mul, inv, spin, euler, aim, about, ry, rx, ID, clamp, lerp, TAU } from './vec.js'
import { REST, HERO } from './hum.js'

const CH = [['hp', 3], ['hq', 4], ['sq', 4], ['cq', 4], ['nq', 4], ['dq', 4], ['cL', 4], ['cR', 4], ['fL', 3], ['fR', 3], ['fqL', 4], ['fqR', 4], ['kL', 3], ['kR', 3], ['wp', 3], ['wq', 4], ['sp', 3], ['sr', 4], ['eL', 3], ['eR', 3], ['gL', 1], ['gR', 1], ['tL', 1], ['tR', 1], ['tw', 1]]
export const O = {}; let n = 0; for (const [k, s] of CH) { O[k] = n; n += s } export const N = n
const QS = CH.filter(c => c[1] === 4).map(c => O[c[0]])
export const buf = () => new Float32Array(N)
const put = (a, k, x) => { const o = O[k]; if (typeof x === 'number') a[o] = x; else for (let i = 0; i < x.length; i++) a[o + i] = x[i] }

/** views into a flat pose, in the shape the skeleton solver reads */
export function view(a, o = {}) {
  const g = (k, s) => a.subarray(O[k], O[k] + s), s = { ...o }
  for (const [k, z] of CH) if (!/^(wp|wq|sp|sr|gL|gR|tL|tR|tw)$/.test(k)) s[k] = g(k, z)
  s.w = { p: g('wp', 3), q: g('wq', 4) }; s.s = { p: g('sp', 3), q: g('sr', 4) }; s.arr = a
  for (const k of ['gL', 'gR', 'tL', 'tR']) Object.defineProperty(s, k, { get: () => a[O[k]] }); s.lm = o.lm || 'L'; s.twd = o.twd || 0; return s
}
/** blend b over a by k, into out */
export function mix(a, b, k, out = a, mask) {
  if (k <= 0) { if (out !== a) out.set(a); return out } if (k >= 1 && !mask) { out.set(b); return out }
  for (const q of QS) { if (mask && !mask[q]) { if (out !== a) for (let i = 0; i < 4; i++) out[q + i] = a[q + i]; continue } const m = mask ? k * mask[q] : k, s = a[q] * b[q] + a[q + 1] * b[q + 1] + a[q + 2] * b[q + 2] + a[q + 3] * b[q + 3] < 0 ? -m : m, j = 1 - m; let x = a[q] * j + b[q] * s, y = a[q + 1] * j + b[q + 1] * s, z = a[q + 2] * j + b[q + 2] * s, w = a[q + 3] * j + b[q + 3] * s; const l = Math.hypot(x, y, z, w) || 1; out[q] = x / l; out[q + 1] = y / l; out[q + 2] = z / l; out[q + 3] = w / l }
  for (const [c, z] of CH) { if (z === 4) continue; const o = O[c]; for (let i = o; i < o + z; i++) { const m = mask ? k * mask[i] : k; out[i] = a[i] + (b[i] - a[i]) * m } } return out
}
const maskOf = o => { const m = new Float32Array(N); for (const [k, z] of CH) m.fill(o[k] ?? o.all ?? 0, O[k], O[k] + z); return m }
export const UPPER = maskOf({ sq: .5, cq: 1, nq: 1, dq: 1, cL: 1, cR: 1, wp: 1, wq: 1, sp: 1, sr: 1, eL: 1, eR: 1, gL: 1, gR: 1, tw: 1 }), LEFT = maskOf({ cL: 1, sp: 1, sr: 1, eL: 1, gL: 1, tw: 1 }), ARMS = maskOf({ cL: 1, cR: 1, wp: 1, wq: 1, sp: 1, sr: 1, eL: 1, eR: 1, gL: 1, gR: 1, tw: 1 }), LEGS = maskOf({ fL: 1, fR: 1, fqL: 1, fqR: 1, kL: 1, kR: 1, tL: 1, tR: 1 })

/** short-hand pose -> flat numbers.
 *  h/b/c [pitch,yaw,roll] hips, spine, chest · d [x,y,z] body shift · n [pitch,yaw,roll] extra head · look 0..1 eyes stay forward
 *  w [px,py,pz, dx,dy,dz] weapon grip and point direction · e edge direction or ax swing axis · s [px,py,pz, nx,ny,nz] shield and its face, or l [p, d] second weapon
 *  L/R [x, z, lift, pitch, yaw] feet · tw two hands */
export function enc(o) {
  const a = buf(), E = x => x ? euler(x[0] || 0, x[1] || 0, x[2] || 0) : ID, h = E(o.h), b = E(o.b), c = E(o.c), all = mul(mul(h, b), c)
  put(a, 'hp', o.d || [0, 0, 0]); put(a, 'hq', h); put(a, 'sq', b); put(a, 'cq', c)
  // keep the eyes on what is ahead
  const f = spin(inv(all), [0, 0, 1]), yaw = clamp(Math.atan2(f[0], f[2]) * 57.3, -78, 78) * (o.look ?? .9), pit = clamp(-Math.asin(clamp(f[1], -1, 1)) * 57.3, -45, 45) * (o.look ?? .9) * .8, nn = o.n || [0, 0, 0]
  put(a, 'nq', euler(pit * .45 + nn[0] * .4, yaw * .45 + nn[1] * .4, nn[2] * .4)); put(a, 'dq', euler(pit * .55 + nn[0] * .6, yaw * .55 + nn[1] * .6, nn[2] * .6)); put(a, 'cL', E(o.cl)); put(a, 'cR', E(o.cr))
  const hy = (o.h?.[1] || 0) * .35, foot = (k, d, sg) => { const g = o[k] || d; put(a, 'f' + k, [g[0], HERO.ankle + (g[2] || 0) + (g[3] > 0 ? Math.sin(g[3] / 57.3) * .13 : 0), g[1]]); put(a, 'fq' + k, mul(ry(g[4] ?? sg * 14), rx(g[3] || 0))); put(a, 'k' + k, spin(ry(hy + (g[4] ?? sg * 14) * .6), [sg * .10, 0, 1])); put(a, 't' + k, g[5] ?? Math.max(0, (g[3] || 0) * .8)) }
  foot('L', [.15, .02], 1); foot('R', [-.15, -.02], -1)
  const it = (x, e, ax) => { const d = v.norm([x[3], x[4], x[5]]); return { p: x.slice(0, 3), q: aim(d, e || v.cross(v.norm(ax || [1, 0, 0]), d)) } }
  const w = it(o.w || [-.30, .92, .20, 0, .2, 1], o.e, o.ax); put(a, 'wp', w.p); put(a, 'wq', w.q)
  if (o.l) { const l = it(o.l, o.le, o.lax || (o.ax ? [o.ax[0], -o.ax[1], -(o.ax[2] || 0)] : undefined)); put(a, 'sp', l.p); put(a, 'sr', l.q) } else { const s = o.s || [.30, 1.02, .16, .8, 0, .6]; put(a, 'sp', s.slice(0, 3)); put(a, 'sr', aim(o.su || [0, 1, 0], v.norm([s[3], s[4], s[5]]))) }
  put(a, 'eL', o.eL || REST.eL); put(a, 'eR', o.eR || REST.eR); put(a, 'gL', o.gL ?? 1); put(a, 'gR', o.gR ?? 1); put(a, 'tw', o.tw || 0); return a
}
const PCH = (d0, d1, h0, h1) => { if (d0 * d1 <= 0) return 0; const a = 2 * h1 + h0, b = h1 + 2 * h0; return (a + b) / (a / d0 + b / d1) }
/** poses at given times -> a smooth curve that never overshoots its keys */
export function track(t, a) {
  for (let i = 1; i < a.length; i++) for (const q of QS) { const x = a[i - 1], b = a[i]; if (x[q] * b[q] + x[q + 1] * b[q + 1] + x[q + 2] * b[q + 2] + x[q + 3] * b[q + 3] < 0) for (let j = 0; j < 4; j++) b[q + j] *= -1 }
  const m = a.map(() => buf()); for (let i = 1; i < a.length - 1; i++) { const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i]; for (let c = 0; c < N; c++) m[i][c] = PCH((a[i][c] - a[i - 1][c]) / h0, (a[i + 1][c] - a[i][c]) / h1, h0, h1) }
  return { t, a, m, len: t[t.length - 1] }
}
export function at(C, t, out) {
  const T = C.t; let i = 0; if (t <= T[0]) { out.set(C.a[0]); return out } if (t >= C.len) { out.set(C.a[T.length - 1]); return out } while (t > T[i + 1]) i++
  const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u, A = 2 * u3 - 3 * u2 + 1, B = (u3 - 2 * u2 + u) * h, D = 3 * u2 - 2 * u3, E = (u3 - u2) * h, a = C.a[i], b = C.a[i + 1], m = C.m[i], k = C.m[i + 1]
  for (let c = 0; c < N; c++) out[c] = a[c] * A + m[c] * B + b[c] * D + k[c] * E
  for (const q of QS) { const l = Math.hypot(out[q], out[q + 1], out[q + 2], out[q + 3]) || 1; out[q] /= l; out[q + 1] /= l; out[q + 2] /= l; out[q + 3] /= l } return out
}

// ---- weight. Keys say where a body should be; this says how something heavy gets there
const LEAD = [['hp', .030], ['hq', .040], ['sq', .026], ['cq', .012], ['nq', .034], ['dq', .040], ['sp', -.034], ['sr', -.030], ['wq', -.010], ['eR', .01]], SPRING = { hp: [30, .62], hq: [30, .60], sq: [25, .56], cq: [22, .52], nq: [17, .62], dq: [15, .60], wp: [1, .56], wq: [.92, .50], sp: [15, .52], sr: [14, .50] }
const offs = new Float32Array(N); for (const [k, s] of LEAD) offs.fill(s, O[k], O[k] + CH.find(c => c[0] === k)[1]); const times = [...new Set(offs)]
const lookup = (K, t) => { if (!K) return 0; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return lerp(K[i - 1][1], K[i][1], u * u * (3 - 2 * u) * .6 + u * .4) } return K[K.length - 1][1] }
/** resample a keyed move so that hips lead and hands follow, everything heavy swings past and settles, and feet stay where they are put. stiff: both hands work together (a drawn bow), so leave them exactly on their keys
 *  w: how quickly the weapon answers (a sabre 30, an anchor 16) · go, turn: how the move carries the body · step: plant the feet · airs: [[from, to]] off the ground */
export function flesh(C, o = {}) {
  const HZ = 80, n = Math.max(3, Math.ceil(C.len * HZ) + 1), dt = C.len / (n - 1), D = new Float32Array(n * N), tmp = buf(), beat = clamp(o.beat || 1, .7, 1.7)
  for (let i = 0; i < n; i++) { const t = i * dt, e = clamp(t / .10) * clamp((C.len - t) / .22) * beat; if (o.stiff) { at(C, t, tmp); D.set(tmp, i * N); continue } for (const s of times) { at(C, clamp(t + s * e, 0, C.len), tmp); for (let c = 0; c < N; c++) if (offs[c] === s) D[i * N + c] = tmp[c] } }
  // springs that keep up with steady motion but overrun when it stops
  const W = (o.w || 26) / Math.sqrt(beat); if (!o.stiff) for (const [k, z] of CH) { const sp = SPRING[k]; if (!sp) continue; const w = sp[0] < 2 ? W * sp[0] : Math.min(sp[0], W * 1.25) / Math.sqrt(beat), r = sp[1], S = 3, h = dt / S; for (let c = O[k]; c < O[k] + z; c++) { let y = D[c], q = 0, x0 = D[c]; for (let i = 1; i < n; i++) { const x1 = D[i * N + c], xv = (x1 - x0) / dt; for (let s = 1; s <= S; s++) { const x = x0 + (x1 - x0) * s / S; q += (w * w * (x - y) + 2 * r * w * (xv - q)) * h; y += q * h } x0 = x1; const u = clamp((C.len - i * dt) / .16); D[i * N + c] = x1 + (y - x1) * u } } }
  for (let i = 0; i < n; i++) for (const q of QS) { const a = i * N + q, l = Math.hypot(D[a], D[a + 1], D[a + 2], D[a + 3]) || 1; D[a] /= l; D[a + 1] /= l; D[a + 2] /= l; D[a + 3] /= l }
  let ft = null, falls = null; if (o.step) { ft = new Float32Array(n * 6); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { ft[i * 6 + j] = D[i * N + O.fL + j]; ft[i * 6 + 3 + j] = D[i * N + O.fR + j] } falls = plant(D, n, dt, o, beat) }
  return { D, n, dt, len: C.len, ft, falls }
}
/** walk the feet through a move: each stays put on the ground until the body has left it behind, then takes a proper step */
function plant(D, n, dt, o, beat) {
  const go = i => lookup(o.go, i * dt), yaw = i => lookup(o.turn, i * dt) / 57.29578, want = (i, f) => { const k = Math.min(n - 1, i), a = k * N + O[f], y = yaw(k), c = Math.cos(y), s = Math.sin(y), x = D[a], z = D[a + 2]; return [x * c + z * s, go(k) + z * c - x * s] }, up = (i, f) => D[Math.min(n - 1, i) * N + O[f] + 1]
  const F = ['fL', 'fR'].map((f, j) => ({ f, q: O['fq' + (j ? 'R' : 'L')], t: O['t' + (j ? 'R' : 'L')], W: want(0, f), Y: 0, sw: null })), g0 = HERO.ankle, reach = HERO.leg * .985, ahead = Math.round(.09 * beat / dt), air = i => o.airs?.some(a => i * dt > a[0] && i * dt < a[1]); const out = [], falls = []
  for (let i = 0; i < n; i++) {
    const y = yaw(i), c = Math.cos(y), s = Math.sin(y), g = go(i), row = []
    F.forEach((q, j) => {
      const w = want(i, q.f), h = up(i, q.f), other = F[1 - j]; let lift = 0, extra = 0
      if (air(i) || h > g0 + .20) { q.W = w; q.sw = null; q.free = 1 } else {
        if (q.free) { q.W = w; q.free = 0 }
        if (!q.sw) { const nx = want(i + ahead, q.f), far = Math.hypot(nx[0] - q.W[0], nx[1] - q.W[1]), a2 = want(i + 2, q.f), v2 = Math.hypot(a2[0] - w[0], a2[1] - w[1]) / (2 * dt), th = v2 > .6 ? .26 : .07; if (far > th && (!other.sw || other.sw.u > .55 && far > .45)) q.sw = { from: q.W.slice(), i0: i, len: Math.max(3, Math.round(clamp(.10 + far * .06, .11, .19) * beat / dt)), far, u: 0 } }
        if (q.sw) { const S = q.sw, u = S.u = clamp((i - S.i0) / S.len), to = want(S.i0 + S.len, q.f), k = u * u * (3 - 2 * u); q.W = [lerp(S.from[0], to[0], k), lerp(S.from[1], to[1], k)]; lift = Math.sin(Math.PI * u) * clamp(.03 + S.far * .10, .04, .13); extra = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 26 * (1 - u); if (u >= 1) { if (S.far > .3) falls.push(i * dt); q.sw = null } }
      }
      // back into the body's own space, no further than a leg can reach
      const dx = q.W[0], dz = q.W[1] - g; let x = dx * c - dz * s, z = dx * s + dz * c; const a = i * N, hx = D[a + O.hp] + (j ? -1 : 1) * HERO.thighX, hz = D[a + O.hp + 2], hy = HERO.hipsY - .06 + D[a + O.hp + 1] - g0 - lift, lim = Math.sqrt(Math.max(.01, reach * reach - hy * hy)), rx0 = x - hx, rz0 = z - hz, l = Math.hypot(rx0, rz0)
      if (l > lim && !q.free) { const k = lim / l; x = hx + rx0 * k; z = hz + rz0 * k; q.W = [x * c + z * s, g + z * c - x * s]; if (q.sw) q.sw.from = q.sw.from } if (!q.sw && !q.free && z < hz - .34) extra = Math.max(extra, clamp((hz - .34 - z) / .26) * 34); row.push([x, z, lift, extra])
    }); out.push(row)
  }
  for (let i = 0; i < n; i++) { const e = clamp(i * dt / .06) * clamp((n - 1 - i) * dt / .10); F.forEach((q, j) => { const [x, z, lift, ex] = out[i][j], a = i * N + O[q.f]; D[a] = lerp(D[a], x, e); D[a + 2] = lerp(D[a + 2], z, e); const has = clamp((D[a + 1] - g0) / .08), p = ex * (1 - has) * e; D[a + 1] = Math.max(D[a + 1], g0 + lift * e + Math.sin(p / 57.3) * .13); if (p > .5) { const b = i * N + q.q, r = mul([D[b], D[b + 1], D[b + 2], D[b + 3]], rx(p)); for (let k = 0; k < 4; k++) D[b + k] = r[k]; D[i * N + q.t] = Math.max(D[i * N + q.t], p * .8) } }) }
  return falls
}
/** read a resampled move */
export function read(F, t, out) { const x = clamp(t / F.dt, 0, F.n - 1), i = Math.min(F.n - 2, Math.floor(x)), u = x - i, a = i * N, b = a + N, D = F.D; for (let c = 0; c < N; c++) out[c] = D[a + c] + (D[b + c] - D[a + c]) * u; for (const q of QS) { const l = Math.hypot(out[q], out[q + 1], out[q + 2], out[q + 3]) || 1; out[q] /= l; out[q + 1] /= l; out[q + 2] /= l; out[q + 3] /= l } return out }
/** when something stops the body from travelling, the steps shrink with it */
export function shuffle(F, t, k, out) { if (!F.ft || k >= .99) return; const i = Math.round(clamp(t / F.dt, 0, F.n - 1)) * 6; for (let j = 0; j < 3; j++) { out[O.fL + j] = lerp(F.ft[i + j], out[O.fL + j], k); out[O.fR + j] = lerp(F.ft[i + 3 + j], out[O.fR + j], k) } }

// ---- captured walking and running, read off the hero and turned into poses anyone can wear
export function readClip(h, clip, n = 32) {
  const I = h.I, by = h.by, k = I.kLeg, out = [], A = (b) => mul(h.A[by.get(b)], I.b[b] || ID)
  for (let f = 0; f <= n; f++) {
    const m = h.capture(clip, Math.min(clip.len * f / n, clip.len - 1e-4), false); h.B.forEach((b, i) => { h.A[i] = m.W[b.name] || (h.par[i] >= 0 ? h.A[h.par[i]] : ID); if (h.par[i] < 0) h.P[i] = v.add(b.head, m.hips); else h.place(i) })
    const a = buf(), P = b => h.P[by.get(b)], hq = A('hips'), sq = A('spine'), cq = A('chest'), nq = A('neck'), dq = A('head'), hip = P('hips'), hp = [hip[0] / k, (hip[1] - I.stand) / k, hip[2] / k]
    put(a, 'hp', hp); put(a, 'hq', hq); put(a, 'sq', mul(inv(hq), sq)); put(a, 'cq', mul(inv(sq), cq)); put(a, 'nq', mul(inv(cq), nq)); put(a, 'dq', mul(inv(nq), dq)); put(a, 'cL', ID); put(a, 'cR', ID)
    for (const S of 'LR') {
      const sg = S === 'L' ? 1 : -1, F = P('foot' + S), H = P('thigh' + S), K = P('shin' + S); put(a, 'f' + S, [(F[0] - sg * I.hipW) / k + sg * HERO.thighX, (F[1] - I.ankle) / k + HERO.ankle, F[2] / k]); put(a, 'fq' + S, A('foot' + S)); const d = v.norm(v.sub(F, H)), x = v.sub(K, H), p = v.norm(v.sub(x, v.mul(d, v.dot(x, d)))); put(a, 'k' + S, p)
      const rel = mul(inv(h.A[by.get('foot' + S)]), h.A[by.get('toe' + S)]); put(a, 't' + S, clamp(-2 * Math.atan2(rel[0], rel[3]) * 57.3, -10, 45))
    }
    const cs = v.add(v.add([hp[0], HERO.hipsY + hp[1], hp[2]], spin(hq, [0, HERO.spine, 0])), v.add(spin(sq, [0, HERO.chest, 0]), spin(cq, [0, HERO.armY, 0]))), ms = v.mix(P('armL'), P('armR'), .5), un = p => v.add(cs, v.mul(v.sub(p, ms), 1 / I.kArm))
    for (const [S, pk, qk, g] of [['R', 'wp', 'wq', 'R'], ['L', 'sp', 'sr', 'LW']]) { const G = I.grip[g] || I.grip[S], w = v.add(P('hand' + S), spin(h.A[by.get('hand' + S)], v.sub(G.p, h.H['hand' + S]))); put(a, pk, un(w)); put(a, qk, mul(h.A[by.get('hand' + S)], G.q)); const sh = P('arm' + S), hd = P('hand' + S), el = P('fore' + S), d = v.norm(v.sub(hd, sh)), x = v.sub(el, sh); put(a, 'e' + S, v.norm(v.sub(x, v.mul(d, v.dot(x, d))))) }
    put(a, 'gL', .7); put(a, 'gR', 1); out.push(a)
  }
  for (let f = 1; f < out.length; f++) for (const q of QS) { const a = out[f - 1], b = out[f]; if (a[q] * b[q] + a[q + 1] * b[q + 1] + a[q + 2] * b[q + 2] + a[q + 3] * b[q + 3] < 0) for (let j = 0; j < 4; j++) b[q + j] *= -1 }
  // phase 0 = left foot furthest forward
  let best = 0; for (let f = 0; f < n; f++) if (out[f][O.fL + 2] > out[best][O.fL + 2]) best = f
  const mean = buf(); for (let f = 0; f < n; f++) for (let c = 0; c < N; c++) mean[c] += out[f][c] / n
  for (const q of QS) { const l = Math.hypot(mean[q], mean[q + 1], mean[q + 2], mean[q + 3]) || 1; for (let j = 0; j < 4; j++) mean[q + j] /= l }
  return { f: out, n, off: best / n, mean, len: clip.len, travel: clip.travel }
}
export function cycle(c, u, out) { const x = (((u + c.off) % 1) + 1) % 1 * c.n, i = Math.min(c.n - 1, Math.floor(x)); return mix(c.f[i], c.f[i + 1], x - i, out) }

const t1 = buf(), t2 = buf(), g4 = (a, o) => [a[o], a[o + 1], a[o + 2], a[o + 3]], g3 = (a, o) => [a[o], a[o + 1], a[o + 2]]
/** moving pose. st: standing pose, carry: pose of the arms when running, m: { v speed, a direction, u stride phase, run 0..1, lean, turn } */
export function gaitPose(M, st, carry, m, out) {
  const go = clamp(m.v / .9), run = m.run, back = Math.abs(m.a) > 1.75, sd = Math.abs(Math.sin(m.a))
  cycle(M.walk, m.u, t1); if (run > 0) { cycle(M.run, m.u, t2); mix(t1, t2, run, t1) } mix(st, carry, run * go, out)
  // the captured chest sway carries the arms and weapon along
  const mc = run > .5 ? M.run.mean : M.walk.mean, all = a => mul(mul(g4(a, O.hq), g4(a, O.sq)), g4(a, O.cq)), sw = mul(all(t1), inv(all(mc))), k = go * lerp(.55, .8, run), sway = [sw[0] * k, sw[1] * k, sw[2] * k, 1], l = Math.hypot(...sway), S = sway.map(x => x / l), piv = [0, 1.35, 0]
  for (const [p, q] of [[O.wp, O.wq], [O.sp, O.sr]]) { const a = v.add(piv, spin(S, v.sub(g3(out, p), piv))), b = mul(S, g4(out, q)); for (let i = 0; i < 3; i++) out[p + i] = a[i]; for (let i = 0; i < 4; i++) out[q + i] = b[i] }
  // body from the capture, turned towards the way we are walking
  const amp = go * lerp(1, .62, sd * (1 - run)), dir = back ? m.a - Math.sign(m.a) * Math.PI : m.a, legYaw = dir * lerp(.35, .55, run), H = ry(legYaw * 57.3)
  const hpY = lerp(st[O.hp + 1], t1[O.hp + 1] - .03, go), hq = mul(H, g4(t1, O.hq)), un = ry(-legYaw * 57.3 * .5); for (let i = 0; i < 4; i++) t1[O.hq + i] = hq[i]
  twist(t1, 'sq', un); twist(t1, 'cq', un); mix(out, t1, go * lerp(.7, 1, run), out, BODY)
  out[O.hp] = lerp(st[O.hp], t1[O.hp] * .8, go); out[O.hp + 1] = hpY; out[O.hp + 2] = lerp(st[O.hp + 2], t1[O.hp + 2] + .02 * run, go)
  // feet: their path follows the direction of travel
  const cs = Math.cos(m.a), sn = Math.sin(m.a), fc = back ? Math.cos(dir) : cs, fs = back ? Math.sin(dir) : sn, w = m.wide || 0
  for (const [S, sg] of [['L', 1], ['R', -1]]) {
    const o = O['f' + S], mz = (mc[o + 2]), dx = t1[o] - mc[o], dz = (t1[o + 2] - mz) * amp / Math.max(go, .01), bx = mc[o] + sg * (.03 + w), bz = mz * .5 + sg * .10 * sd, x = bx + dx * .5 + dz * fs, z = bz + dz * fc, y = t1[o + 1]
    out[o] = lerp(st[o], x, go); out[o + 2] = lerp(st[o + 2], z, go); out[o + 1] = lerp(st[o + 1], y, go); const fq = mul(H, g4(t1, O['fq' + S])), a = g4(st, O['fq' + S]), s = a[0] * fq[0] + a[1] * fq[1] + a[2] * fq[2] + a[3] * fq[3] < 0 ? -1 : 1; for (let i = 0; i < 4; i++) out[O['fq' + S] + i] = lerp(a[i], fq[i] * s, go); norm4(out, O['fq' + S])
    const kp = spin(H, g3(t1, O['k' + S])); for (let i = 0; i < 3; i++) out[O['k' + S] + i] = lerp(st[O['k' + S] + i], kp[i], go); out[O['t' + S]] = lerp(st[O['t' + S]], t1[O['t' + S]], go)
  }
  // lean into the run and into turns
  const L = mul(about([Math.cos(m.a), 0, -Math.sin(m.a)], (m.lean || 0) * go), about([0, 0, 1], (m.turn || 0) * -9)), h2 = mul(L, g4(out, O.hq)); for (let i = 0; i < 4; i++) out[O.hq + i] = h2[i]; out[O.hp + 2] += (m.lean || 0) * go * .006 * Math.cos(m.a); return out
}
const norm4 = (a, o) => { const l = Math.hypot(a[o], a[o + 1], a[o + 2], a[o + 3]) || 1; a[o] /= l; a[o + 1] /= l; a[o + 2] /= l; a[o + 3] /= l }
const BODY = maskOf({ hq: 1, sq: .8, cq: .8, nq: .7, dq: .7 })
/** floating figures lean where they go and never touch the ground */
export function glidePose(st, m, t, out) { out.set(st); const k = clamp(m.v / 3), q = mul(about([Math.cos(m.a), 0, -Math.sin(m.a)], 16 * k), g4(st, O.hq)); for (let i = 0; i < 4; i++) out[O.hq + i] = q[i]; out[O.hp + 1] += .05 * Math.sin(t * 1.7); out[O.wp + 1] += .025 * Math.sin(t * 1.7 - .6); out[O.sp + 1] += .025 * Math.sin(t * 1.7 - .8); return out }
/** breathing and weight shifts laid over a standing pose */
export function breathe(a, t, k = 1) { const s = Math.sin(t * 1.9) * k, r = Math.sin(t * .63) * k; a[O.hp + 1] += -.008 + .006 * s; a[O.hp] += .012 * r; a[O.wp + 1] += .010 * s; a[O.sp + 1] += .010 * Math.sin(t * 1.9 - .4) * k; a[O.wp] += .008 * r; const q = mul(g4(a, O.cq), euler(1.6 * s, 1.5 * r, 0)); for (let i = 0; i < 4; i++) a[O.cq + i] = q[i]; return a }
/** add a turn to the chest or hips of a pose */
export function twist(a, k, q) { const r = mul(q, g4(a, O[k])); for (let i = 0; i < 4; i++) a[O[k] + i] = r[i]; return a }
export { TAU }
