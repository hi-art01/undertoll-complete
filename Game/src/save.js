// What you carry, how strong it makes you, and remembering it between sittings.
import { ARMS, SHIELDS, CHARMS } from './cast.js'
import { clamp } from './vec.js'

export const ORIGINS = {
  tide: { n: 'Tidewalker', note: 'A quick sabre that opens wounds, and a ship\'s wheel for a shield. The steadiest start.', arms: ['nacre'], shield: 'helm', at: { vig: 11, end: 11, str: 9, dex: 12, res: 7 } },
  whaler: { n: 'Whaler', note: 'A leviathan\'s saw, swung in both hands. Slow, wide, and hard to argue with.', arms: ['rostrum'], shield: null, at: { vig: 13, end: 12, str: 13, dex: 7, res: 5 } },
  moon: { n: 'Moon Reader', note: 'Cold light from a safe distance. Fragile when cornered.', arms: ['moonstaff', 'nacre'], shield: null, at: { vig: 9, end: 10, str: 6, dex: 9, res: 16 } },
  reed: { n: 'Reedwarden', note: 'A longbow, and a sabre for when that fails.', arms: ['longbow', 'nacre'], shield: null, at: { vig: 9, end: 12, str: 7, dex: 15, res: 7 } },
}
export const ATTR = { vig: ['Vigor', 'More health'], end: ['Endurance', 'More stamina'], str: ['Strength', 'Heavy arms hit harder'], dex: ['Dexterity', 'Swift arms and bows hit harder'], res: ['Resonance', 'Spells hit harder, more resolve'] }
export const TINTS = { none: null, tide: '#6fc8d0', ember: '#e08a60', moss: '#8fb070', dusk: '#a088d8', bone: '#e8dcc0', blood: '#b84a48' }

export const fresh = (name, origin, tint) => { const o = ORIGINS[origin]; return { v: 1, name, origin, tint, lvl: 1, at: { ...o.at }, tolls: 0, shards: 1, arms: Object.fromEntries(o.arms.map(a => [a, 0])), shields: o.shield ? [o.shield] : [], charms: [], eq: { r: [o.arms[0], o.arms[1] || null], cur: 0, l: o.shield, c: [null, null] }, flask: 4, brew: 0, urns: 3, lamps: {}, done: {}, seals: [], open: false, place: { level: 'strand', lamp: null }, lost: null, ng: 0, time: 0, deaths: 0, bought: 0, seen: {}, ended: 0, echo: {}, heard: {} } }

export const costOf = lvl => Math.round(90 + 42 * lvl + 4.6 * lvl ** 2.05)
export const upCost = k => [1, 2, 2, 3, 3, 4, 5, 6, 7, 8][k]
const grow = (x, a = 5, soft = 25) => x <= soft ? (x - a) * .019 : (soft - a) * .019 + (x - soft) * .009
/** numbers a set of choices adds up to */
export function sums(s, arm = s.eq.r[s.eq.cur]) {
  const A = ARMS[arm] || ARMS.nacre, has = c => s.eq.c.includes(c), at = s.at, hp = 300 + 17 * Math.min(20, Math.max(-5, at.vig - 10)) + 9 * Math.max(0, at.vig - 30); let k = 1; for (const n in A.up) k += A.up[n] * grow(at[n])
  return { mhp: Math.round(hp * (has('heart') ? 1.18 : 1)), mst: Math.round(100 + 1.8 * Math.min(30, at.end - 10)), pow: Math.round(A.pow * (1 + .10 * (s.arms[arm] || 0)) * k * 10) / 10, mfocus: 100 + 2 * Math.max(0, at.res - 10), stK: has('tide') ? 1.25 : 1, rollK: has('eel') ? .78 : 1, iplus: has('eel') ? .06 : 0, brim: has('brim') ? 1.3 : 1, lowK: has('ember') ? 1.12 : 0, shotK: has('mirror') ? 1.18 : 0, spur: has('spur'), moth: has('moth') ? 1.33 : 1, tooth: has('tooth'), wardK: has('knot') ? 1.5 : 0, ribbon: has('ribbon') }
}
export const loadOf = s => ({ r: s.eq.r[s.eq.cur], l: s.eq.l, pow: sums(s).pow })
/** put those numbers on an actor */
export function wear(a, K, s, full) {
  const m = sums(s), f = a.mhp ? a.hp / a.mhp : 1; a.mhp = m.mhp; a.hp = full ? m.mhp : Math.max(1, Math.round(m.mhp * f)); a.mst = m.mst; if (full) a.st = a.mst; for (const k of ['stK', 'rollK', 'iplus', 'brim', 'lowK', 'shotK', 'spur', 'wardK', 'ribbon']) a[k] = m[k]; a.flaskUp = s.brew; if (K) { K.mfocus = m.mfocus; K.mflasks = s.flask; if (full) K.flasks = s.flask; K.bombs = s.urns }
}
/** what a find is called, for the notice on screen */
export function give(s, loot) {
  const out = []; for (const [k, x] of Object.entries(loot || {})) {
    if (k === 'tolls' && x) { s.tolls += x; out.push(['tolls', x + ' Tolls']) } else if (k === 'shard') { s.shards += x; out.push(['shard', `Tide Shard${x > 1 ? ' ×' + x : ''}`]) } else if (k === 'urn') { s.urns = Math.min(12, s.urns + x); out.push(['urn', `Fire Urn ×${x}`]) } else if (k === 'flask') { s.flask = Math.min(12, s.flask + x); out.push(['flask', 'Float Flask: one more sip']) }
    else if (k === 'arm') { if (s.arms[x] === undefined) { s.arms[x] = 0; if (!s.eq.r[1]) s.eq.r[1] = x; out.push(['arm', ARMS[x].n]) } else { s.shards += 2; out.push(['shard', 'Tide Shard ×2']) } } else if (k === 'shield') { if (!s.shields.includes(x)) { s.shields.push(x); s.eq.l ??= x; out.push(['shield', SHIELDS[x].n]) } else { s.shards += 1; out.push(['shard', 'Tide Shard']) } } else if (k === 'charm') { if (!s.charms.includes(x)) { s.charms.push(x); const i = s.eq.c.indexOf(null); if (i >= 0) s.eq.c[i] = x; out.push(['charm', CHARMS[x].n]) } else { s.shards += 1; out.push(['shard', 'Tide Shard']) } }
    else if (k === 'seal') { if (!s.seals.includes(x)) { s.seals.push(x); s.brew++ } out.push(['seal', { ash: 'The Ash fire is out', ember: 'The Ember fire is out', frost: 'The Frost fire is out' }[x]]) }
  } return out
}
/** begin again, with everything you know */
export function again(s) { s.ng++; s.done = Object.fromEntries(Object.entries(s.done).filter(([k]) => k.startsWith('got:'))); s.seals = []; s.open = false; s.lamps = {}; s.lost = null; s.seen = { tut: 1 }; s.heard = {}; s.end = null; s.place = { level: 'strand', lamp: null } }

const KEY = 'undertoll.save.', SET = 'undertoll.settings'
/** the browser's memory, or our own for this sitting if it keeps none (some private windows) */
const mem = new Map(), box = { get(k) { if (mem.has(k)) return mem.get(k); try { return localStorage.getItem(k) } catch { return null } }, put(k, x) { try { localStorage.setItem(k, x); mem.delete(k); return true } catch { mem.set(k, x); return false } }, del(k) { mem.delete(k); try { localStorage.removeItem(k) } catch { } } }
export const store = {
  works: () => box.put('undertoll.try', '1') && (box.del('undertoll.try'), true),
  list: () => [0, 1, 2].map(i => { try { return JSON.parse(box.get(KEY + i)) } catch { return null } }), put: (i, s) => box.put(KEY + i, JSON.stringify(s)), del: i => box.del(KEY + i),
  settings() { let s = {}; try { s = JSON.parse(box.get(SET)) || {} } catch { } return { q: 'medium', all: .8, music: .55, fx: .9, sens: 1, inv: false, numbers: true, shake: 1, keys: {}, name: '', last: 0, ...s } }, keep: s => box.put(SET, JSON.stringify(s)),
}
export { clamp }
