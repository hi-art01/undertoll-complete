// Lost? A lit Lantern leans toward the next thing to be done, and its sparks drift that way along the road.
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), flat3 = p => [p[0], p[2]]
/** how far a point is from the piece of road between two places */
const off = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0; return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t) }

/** the next place worth walking to, by how the journey stands: every way into it */
export function goal(W, w) {
  const b = W.bosses.find(b => !b.down && !b.optional), to = k => W.uses.find(u => u.kind === 'gate' && u.to === k)?.p; if (b) return [flat3(b.g || b.p), ...b.back ? [b.back.slice(0, 2)] : []]
  if (W.seals) { const k = [['ash', 'mere'], ['ember', 'road'], ['frost', 'watch']].find(([s]) => !w.seals.includes(s)), p = k ? to(k[1]) : W.uses.find(u => u.kind === 'seal')?.p; return p ? [flat3(p)] : [] }
  const p = to('forecourt'); return p ? [flat3(p)] : []
}
/** the road from one point to another, as corners, keeping clear of doors that are still barred */
export function road(W, from, to) {
  const N = W.L.nodes, shut = W.uses.filter(u => u.kind === 'door' && !u.done).map(u => flat3(u.p)), L = W.L.links.filter(([a, b]) => !shut.some(p => off(p, N[a], N[b]) < 3)); if (!L.length) return [from, to]
  const at = p => { let q = L[0], d = 1e9; for (const l of L) { const e = off(p, N[l[0]], N[l[1]]) - Math.min(N[l[0]][3], N[l[1]][3]) * .5; if (e < d) { d = e; q = l } } return q }, A = at(from), B = at(to); if (A === B) return [from, to]
  const D = {}, P = {}, open = new Set(Object.keys(N)); for (const k of open) D[k] = 1e9; for (const k of A) D[k] = far(from, N[k])
  while (open.size) { let k = null; for (const q of open) if (k === null || D[q] < D[k]) k = q; open.delete(k); if (D[k] > 1e8) break; for (const [a, b] of L) { const q = a === k ? b : b === k ? a : null; if (q && open.has(q) && D[k] + far(N[k], N[q]) < D[q]) { D[q] = D[k] + far(N[k], N[q]); P[q] = k } } }
  let k = D[B[0]] + far(N[B[0]], to) < D[B[1]] + far(N[B[1]], to) ? B[0] : B[1]; if (D[k] > 1e8) return null; const out = [to]; while (k) { out.unshift([N[k][0], N[k][1]]); k = P[k] } out.unshift(from); return out
}
/** the point so many metres along it */
export function along(R, s) { for (let i = 1; i < R.length; i++) { const l = far(R[i - 1], R[i]); if (s <= l || i === R.length - 1) { const t = l ? Math.min(1, s / l) : 1; return [R[i - 1][0] + (R[i][0] - R[i - 1][0]) * t, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t] } s -= l } return R[0] }
export const length = R => { let s = 0; for (let i = 1; i < R.length; i++) s += far(R[i - 1], R[i]); return s }
