// What you carry, how strong it makes you, and remembering it between sittings.
import { ARMS, SHIELDS, CHARMS, oneHand } from './cast.js'
import { GARB, RITES, GOODS, TEMPERS, SOULS, MORE_ORIGINS, slotsOf, rankOf } from './gear.js'
import { HEFTS } from './sim.js'
import { clamp } from './vec.js'

export const ORIGINS = {
  tide: { n: 'Tidewalker', note: 'A quick sabre that opens wounds, and a ship\'s wheel for a shield. The steadiest start.', arms: ['nacre'], shield: 'helm', at: { vig: 11, end: 11, str: 9, dex: 12, res: 7 } },
  whaler: { n: 'Whaler', note: 'A leviathan\'s saw, swung in both hands. Slow, wide, and hard to argue with.', arms: ['rostrum'], shield: null, at: { vig: 13, end: 12, str: 13, dex: 7, res: 5 } },
  moon: { n: 'Moon Reader', note: 'Cold light from a safe distance, and a Rite to turn the first blow. Fragile when cornered.', rites: ['ward'], arms: ['moonstaff', 'nacre'], shield: null, at: { vig: 9, end: 10, str: 6, dex: 9, res: 16 } },
  reed: { n: 'Reedwarden', note: 'A longbow, and a sabre for when that fails.', arms: ['longbow', 'nacre'], shield: null, at: { vig: 9, end: 12, str: 7, dex: 15, res: 7 } },
}
Object.assign(ORIGINS, MORE_ORIGINS)
export const ATTR = { vig: ['Vigor', 'More health'], end: ['Endurance', 'More stamina, and you can carry more'], str: ['Strength', 'Heavy arms hit harder'], dex: ['Dexterity', 'Swift arms and bows hit harder'], res: ['Resonance', 'Stronger rites, and more of them in mind'] }
export const TINTS = { none: null, tide: '#6fc8d0', ember: '#e08a60', moss: '#8fb070', dusk: '#a088d8', bone: '#e8dcc0', blood: '#b84a48' }

/** what came with the second telling. older journeys pick these up the first time they are opened */
const LATER = o => ({ goods: { ...(o?.goods || {}) }, belt: 'urn', garbs: ['mail', ...(o?.garb ? [o.garb] : [])], rites: [...(o?.rites || [])], mind: [...(o?.rites || [])], inf: {}, tempers: [], souls: {}, kin: false, oath: { id: null, pts: {} }, folk: {}, cs: 2, slain: {} })
export function mend(s) { if (!s) return s; const L = LATER(ORIGINS[s.origin]); for (const k in L) s[k] ??= L[k]; s.v = 2; s.eq.g ??= 'mail'; s.eq.two ??= false; s.cs = Math.max(s.cs, 2 + Math.min(2, (s.seals?.length ? 1 : 0) + (s.seals?.length >= 3 ? 1 : 0))); while (s.eq.c.length < s.cs) s.eq.c.push(null); return s }
export const fresh = (name, origin, tint) => { const o = ORIGINS[origin]; return mend({ ...LATER(o), v: 2, name, origin, tint, lvl: 1, at: { ...o.at }, tolls: 0, shards: 1, arms: Object.fromEntries(o.arms.map(a => [a, 0])), shields: o.shield ? [o.shield] : [], charms: [], eq: { r: [o.arms[0], o.arms[1] || null], cur: 0, l: o.shield, c: [null, null], g: o.garb || 'mail', two: false }, flask: o.plain ? 3 : 4, brew: 0, urns: o.plain ? 0 : 3, lamps: {}, done: {}, seals: [], open: false, place: { level: 'strand', lamp: null }, lost: null, ng: 0, time: 0, deaths: 0, bought: 0, seen: {}, ended: 0, echo: {}, heard: {} }) }

export const costOf = lvl => Math.round(90 + 42 * lvl + 4.6 * lvl ** 2.05)
export const upCost = k => [1, 2, 2, 3, 3, 4, 5, 6, 7, 8][k]
const grow = (x, a = 5, soft = 25) => x <= soft ? (x - a) * .019 : (soft - a) * .019 + (x - soft) * .009
/** numbers a set of choices adds up to */
export function sums(s, arm = s.eq.r[s.eq.cur]) {
  const A = ARMS[arm] || ARMS.nacre, X = TEMPERS[s.inf[arm]], G = GARB[s.eq.g] || GARB.mail, two = s.eq.two && oneHand(A.cls), has = c => s.eq.c.slice(0, s.cs).includes(c), at = s.at, hp = 300 + 17 * Math.min(20, Math.max(-5, at.vig - 10)) + 9 * Math.max(0, at.vig - 30), O = s.oath?.id, rank = rankOf(s); let k = 1; const up = { ...A.up }; for (const n in X?.up || {}) up[n] = (up[n] || 0) + X.up[n]; for (const n in up) k += up[n] * grow(at[n]); const oath = (id, r) => O === id && rank >= r
  const sh = oneHand(A.cls) && !two ? SHIELDS[s.eq.l] : null, other = ARMS[s.eq.r[1 - s.eq.r.indexOf(arm)]], cap = (34 + 1.1 * Math.max(0, at.end - 10) + .7 * Math.max(0, at.str - 10)) * (has('gull') ? 1.25 : 1), wt = G.wt + (A.wt || 4) + (sh?.wt || 0) + (other && other !== A ? (other.wt || 4) * .35 : 0), full = wt / cap, heft = full <= .38 ? 0 : full <= .74 ? 1 : full <= 1 ? 2 : 3
  return { heft, wt, cap, armour: G.def + (oath('dawn', 2) ? .05 : 0), res: G.res, mpoi: 22 + G.poise + (has('lead') ? 18 : 0) + (sh?.poise || 0) + (oath('dawn', 1) ? 10 : 0), saltK: has('salt') ? .55 : 1, thrift: has('glass') ? .8 : 1, critK: has('gaff') ? 1.33 : 1, drumK: has('drum') ? 1.16 : 0, backK: has('turtle') ? 1.33 : 0, hush: has('choir') ? 1.1 : 0, lamp: has('lamprey') ? .035 : 0, coin: has('coin'), wick: has('wick'), hurl: 58 * (1 + .018 * (s.lvl - 1)), throwK: oath('wick', 2) ? 1.25 : 1, coatK: oath('wick', 1) ? 1.5 : 1, dawnK: oath('dawn', 0) ? 1.12 : 0, wardP: oath('answer', 1) ? .1 : 0, wardT: oath('answer', 2) ? .03 : 0, wardH: oath('answer', 3) ? 2 : 1, fellF: oath('tide', 0) ? 5 : 0, keepKin: oath('dawn', 3), slots: slotsOf(at.res, (has('well') ? 1 : 0) + (oath('tide', 3) ? 1 : 0)), moreFlask: oath('wick', 3) ? 1 : 0,
    ritePow: Math.round(50 * (1 + 1.6 * grow(at.res)) * (1 + .09 * (s.arms[arm] || 0)) * (A.cls === 'staff' ? 1.2 : 1) * (G.rite || 1) * (oath('tide', 2) ? 1.1 : 1) * 10) / 10,
    mhp: Math.round(hp * (has('heart') ? 1.18 : 1) * (s.kin ? 1.2 : 1)), mst: Math.round((100 + 1.8 * Math.min(30, at.end - 10)) * (G.stam || 1)), pow: Math.round(A.pow * (1 + .10 * (s.arms[arm] || 0)) * k * (X?.k || 1) * (two ? 1.18 : 1) * 10) / 10, mfocus: 100 + 2 * Math.max(0, at.res - 10), stK: (has('tide') ? 1.25 : 1) * HEFTS.wind[heft], rollK: has('eel') ? .78 : 1, iplus: (has('eel') ? .06 : 0) + HEFTS.iplus[heft], brim: (has('brim') ? 1.3 : 1) * (oath('wick', 0) ? 1.12 : 1), lowK: has('ember') ? 1.12 : 0, shotK: (has('mirror') ? 1.18 : 1) * (G.shot || 1) - (has('mirror') || G.shot ? 0 : 1), spur: has('spur'), moth: (has('moth') ? 1.33 : 1) * (oath('tide', 1) ? 1.1 : 1), tooth: has('tooth'), wardK: has('knot') ? 1.5 : oath('answer', 0) ? 1.25 : 0, ribbon: has('ribbon') }
}
export const loadOf = s => ({ r: s.eq.r[s.eq.cur], l: s.eq.l, pow: sums(s).pow, g: s.eq.g, x: s.inf[s.eq.r[s.eq.cur]], two: s.eq.two && oneHand(ARMS[s.eq.r[s.eq.cur]]?.cls) || undefined })
/** put those numbers on an actor */
export function wear(a, K, s, full) {
  const m = sums(s), f = a.mhp ? a.hp / a.mhp : 1; a.mhp = m.mhp; a.hp = full ? m.mhp : Math.max(1, Math.round(m.mhp * f)); a.mst = m.mst; if (full) a.st = a.mst; for (const k of ['stK', 'rollK', 'iplus', 'brim', 'lowK', 'shotK', 'spur', 'wardK', 'ribbon', 'heft', 'armour', 'res', 'saltK', 'thrift', 'critK', 'drumK', 'backK', 'hush', 'lamp', 'hurl', 'throwK', 'coatK', 'dawnK', 'wardP', 'wardT', 'wardH', 'fellF', 'ritePow']) a[k] = m[k]; const pk = a.mpoi ? a.poi / a.mpoi : 1; a.mpoi = m.mpoi; a.poi = m.mpoi * (full ? 1 : pk); a.flaskUp = s.brew; if (K) { K.mfocus = m.mfocus; K.mflasks = s.flask + m.moreFlask; if (full) K.flasks = K.mflasks; else K.flasks = Math.min(K.flasks, K.mflasks); K.bombs = s.urns; K.goods = s.goods; K.belt = s.belt; K.rites = s.mind.slice(0, m.slots) }
}
/** what a find is called, for the notice on screen */
export function give(s, loot) {
  const out = []; for (const [k, x] of Object.entries(loot || {})) {
    if (k === 'tolls' && x) { s.tolls += x; out.push(['tolls', x + ' Tolls']) } else if (k === 'shard') { s.shards += x; out.push(['shard', `Tide Shard${x > 1 ? ' ×' + x : ''}`]) } else if (k === 'urn') { s.urns = Math.min(12, s.urns + x); out.push(['urn', `Fire Urn ×${x}`]) } else if (k === 'flask') { s.flask = Math.min(12, s.flask + x); out.push(['flask', 'Float Flask: one more sip']) }
    else if (k === 'arm') { if (s.arms[x] === undefined) { s.arms[x] = 0; if (!s.eq.r[1]) s.eq.r[1] = x; out.push(['arm', ARMS[x].n]) } else { s.shards += 2; out.push(['shard', 'Tide Shard ×2']) } } else if (k === 'shield') { if (!s.shields.includes(x)) { s.shields.push(x); s.eq.l ??= x; out.push(['shield', SHIELDS[x].n]) } else { s.shards += 1; out.push(['shard', 'Tide Shard']) } } else if (k === 'charm') { if (!s.charms.includes(x)) { s.charms.push(x); const i = s.eq.c.indexOf(null); if (i >= 0) s.eq.c[i] = x; out.push(['charm', CHARMS[x].n]) } else { s.shards += 1; out.push(['shard', 'Tide Shard']) } }
    else if (GOODS[k]) { const G = GOODS[k], n = Math.min(x, Math.max(0, G.max - (s.goods[k] || 0))); s.goods[k] = (s.goods[k] || 0) + n; if (n) out.push(['good:' + k, G.n + (n > 1 ? ' ×' + n : '')]); else { const t = Math.round(G.cost * x * .3) || 50; s.tolls += t; out.push(['tolls', t + ' Tolls']) } } else if (k === 'garb') { if (!s.garbs.includes(x)) { s.garbs.push(x); out.push(['garb', GARB[x].n]) } else { s.shards += 2; out.push(['shard', 'Tide Shard ×2']) } } else if (k === 'rite') { if (!s.rites.includes(x)) { s.rites.push(x); if (s.mind.length < sums(s).slots) s.mind.push(x); out.push(['rite', RITES[x].n]) } else { s.shards += 1; out.push(['shard', 'Tide Shard']) } }
    else if (k === 'temper') { if (!s.tempers.includes(x)) { s.tempers.push(x); out.push(['temper', TEMPERS[x].n + ' temper']) } else { s.shards += 1; out.push(['shard', 'Tide Shard']) } } else if (k === 'soul') { s.souls[x] = (s.souls[x] || 0) + 1; out.push(['soul', SOULS[x].n]) }
    else if (k === 'seal') { if (!s.seals.includes(x)) { s.seals.push(x); s.brew++ } out.push(['seal', { ash: 'The Ash fire is out', ember: 'The Ember fire is out', frost: 'The Frost fire is out' }[x]]); const was = s.cs; mend(s); if (s.cs > was) out.push(['charm', 'You can wear one more charm']) }
  } return out
}
/** begin again, with everything you know */
export function again(s) { s.ng++; s.done = Object.fromEntries(Object.entries(s.done).filter(([k]) => k.startsWith('got:'))); s.seals = []; s.open = false; s.lamps = {}; s.lost = null; s.seen = { tut: 1 }; s.heard = {}; s.folk = {}; s.end = null; s.place = { level: 'strand', lamp: null } }

const KEY = 'undertoll.save.', SET = 'undertoll.settings'
/** the browser's memory, or our own for this sitting if it keeps none (some private windows) */
const mem = new Map(), box = { get(k) { if (mem.has(k)) return mem.get(k); try { return localStorage.getItem(k) } catch { return null } }, put(k, x) { try { localStorage.setItem(k, x); mem.delete(k); return true } catch { mem.set(k, x); return false } }, del(k) { mem.delete(k); try { localStorage.removeItem(k) } catch { } } }
export const store = {
  works: () => box.put('undertoll.try', '1') && (box.del('undertoll.try'), true),
  list: () => [0, 1, 2].map(i => { try { return mend(JSON.parse(box.get(KEY + i))) } catch { return null } }), put: (i, s) => box.put(KEY + i, JSON.stringify(s)), del: i => box.del(KEY + i),
  settings() { let s = {}; try { s = JSON.parse(box.get(SET)) || {} } catch { } return { q: 'medium', all: .8, music: .55, fx: .9, sens: 1, inv: false, numbers: true, shake: 1, keys: {}, name: '', last: 0, ...s } }, keep: s => box.put(SET, JSON.stringify(s)),
}
export { clamp }
