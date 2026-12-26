// What bursts out of the ground: a ribcage closing, a stand of ice, spires from the sea bed. Each is one mesh, made once and reused.
import * as T from 'three'
import { lerp, rng, TAU } from './vec.js'

const rgb = h => new T.Color(h), LOOK = {
  bone: { cols: ['#2a2318', '#97896a', '#efe4c6'], rough: .72, glow: .0, flat: false },
  ice: { cols: ['#123c5c', '#58b4dc', '#f2fcff'], rough: .10, glow: .42, flat: true },
  toll: { cols: ['#060d0f', '#123c3c', '#8affea'], rough: .42, glow: 1.6, flat: false },
}
/** one tapering body from the ground up. at: foot, out: which way it leans, prof: thickness along it */
function grow(G, cols, { at, h, w, sides, rings, out, lean, bend, prof, twist = 0, sq = 1 }) {
  const n0 = G.p.length / 3, c = new T.Color(); let x = at[0], z = at[1], y = -.18
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, r = w * prof(t), a0 = twist * t; for (let j = 0; j < sides; j++) { const a = j / sides * TAU + a0, cx = Math.cos(a) * r, cz = Math.sin(a) * r * sq, f = Math.atan2(out[0], out[1]); G.p.push(x + cx * Math.cos(f) + cz * Math.sin(f), y, z - cx * Math.sin(f) + cz * Math.cos(f)); if (t < .5) c.lerpColors(cols[0], cols[1], t * 2); else c.lerpColors(cols[1], cols[2], (t - .5) * 2); const k = .88 + .24 * ((j * 7 + i * 3) % 5) / 5; G.c.push(c.r * k, c.g * k, c.b * k) }
    const s = lean + bend * t, d = h / rings; x += out[0] * Math.sin(s) * d; z += out[1] * Math.sin(s) * d; y += Math.cos(s) * d
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = n0 + i * sides + j, b = n0 + i * sides + (j + 1) % sides; G.i.push(a, a + sides, b, b, a + sides, b + sides) }
}
function make(kind, seed) {
  const L = LOOK[kind], R = rng(seed * 977 + kind.length), rr = (a, b) => lerp(a, b, R()), cols = L.cols.map(rgb), G = { p: [], c: [], i: [] }
  if (kind === 'bone') {
    const n = 7, a0 = R() * TAU; for (let k = 0; k < n; k++) { const a = a0 + k / n * TAU + rr(-.12, .12), o = [Math.sin(a), Math.cos(a)], d = rr(.66, .84); grow(G, cols, { at: [o[0] * d, o[1] * d], h: rr(1.5, 2.1), w: rr(.10, .135), sides: 7, rings: 10, out: o, lean: rr(.25, .45), bend: -rr(1.6, 2.1), sq: .62, prof: t => (1 - t ** 2.4) * (1.15 - .35 * t) * (1 + .13 * Math.exp(-((t - .32) ** 2) * 160) + .10 * Math.exp(-((t - .66) ** 2) * 200)) + .012 }) }
    for (let k = 0; k < 3; k++) { const a = R() * TAU, d = k ? .26 : 0, o = [Math.sin(a), Math.cos(a)]; grow(G, cols, { at: [o[0] * d, o[1] * d], h: k ? rr(1.0, 1.4) : 2.3, w: k ? .10 : .16, sides: 6, rings: 8, out: o, lean: k ? .3 : 0, bend: rr(-.3, .3), twist: 1.4, prof: t => (1 - t) ** .75 * (1 + .12 * Math.sin(t * 30)) + .008 }) }
  } else if (kind === 'ice') {
    for (let k = 0; k < 10; k++) { const a = k * 2.4 + rr(-.3, .3), d = k ? Math.sqrt(k / 10) * .82 : 0, o = [Math.sin(a), Math.cos(a)]; grow(G, cols, { at: [o[0] * d, o[1] * d], h: (k ? rr(.75, 1.7) * (1.15 - d * .5) : 2.35), w: k ? rr(.10, .20) : .25, sides: 6, rings: 4, out: o, lean: d * rr(.35, .8), bend: 0, sq: rr(.7, 1), prof: t => t < .8 ? 1 - t * .22 : (1 - t) / .2 * .82 + .004 }) }
  } else {
    for (let k = 0; k < 8; k++) { const a = k * 2.4 + rr(-.3, .3), d = k ? Math.sqrt(k / 8) * .78 : 0, o = [Math.sin(a), Math.cos(a)]; grow(G, cols, { at: [o[0] * d, o[1] * d], h: k ? rr(.9, 1.7) : 2.3, w: k ? rr(.12, .19) : .24, sides: 8, rings: 10, out: o, lean: d * .5, bend: rr(-.5, .5), twist: rr(2, 3.4), sq: .7, prof: t => (1 - t) ** .85 * (1 + .16 * Math.sin(t * 24 + k)) + .008 }) }
  }
  // broken ground thrown up around the foot
  const dark = [cols[0], cols[0], cols[1]]; for (let k = 0; k < 9; k++) { const a = R() * TAU, d = rr(.72, 1.08), o = [Math.sin(a), Math.cos(a)]; grow(G, dark, { at: [o[0] * d, o[1] * d], h: rr(.26, .46), w: rr(.08, .17), sides: 5, rings: 2, out: o, lean: rr(.3, 1), bend: .3, prof: t => 1 - t * .82 }) }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(G.c, 3)); g.setIndex(G.i); if (L.flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g
}
const MADE = {}, MAT = {}
export const shardMat = kind => MAT[kind] ??= (() => { const L = LOOK[kind], m = new T.MeshStandardMaterial({ vertexColors: true, roughness: L.rough, metalness: 0, side: T.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat fr = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5); totalEmissiveRadiance += vColor.rgb * vColor.rgb * ${L.glow.toFixed(2)} + vColor.rgb * fr * ${(L.glow * .9 + .08).toFixed(2)};`) }; m.customProgramCacheKey = () => 'shard-' + kind; return m })()
/** a cluster about one metre in radius */
export const shards = (kind, i = 0) => MADE[kind + i] ??= make(kind, i + 1)
