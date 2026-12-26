// What goes on in everyone's head: a knight's hands (yours or a companion's), the Still, and the bosses.
import { v, clamp, lerp, angle, TAU } from './vec.js'
import { NO } from './solid.js'
const R = Math.random, rr = (a, b) => a + R() * (b - a), flat = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]), bear = (a, b) => Math.atan2(b.p[0] - a.p[0], b.p[2] - a.p[2])

/** turns button presses into sword work: buffering, chains, stamina, charging, critical blows */
export class Knight {
  constructor(a) { this.a = a; a.knight = this; this.q = null; this.combo = 0; this.comboT = 0; this.focus = 60; this.mfocus = 100; this.flasks = 4; this.mflasks = 4; this.held = 0; this.rolled = 9; this.bombs = 5; a.sip = () => this.sip(); a.dealt = (h, y) => this.dealt(h, y); a.throwIt = () => this.lob() }
  press(n, o = {}) { this.q = { n, o, t: .38 } }
  cost(k) { const s = this.a.arm.st; return { l: s, h: s * 1.45, c: s * 1.9, r: s * 1.15, d: s * .9, p: s * 1.3, roll: 21 * (this.a.rollK || 1), hop: 12, parry: 12, kick: 14 }[k] || 0 }
  pay(k) { const a = this.a; if (a.st <= 1) return false; a.st = Math.max(0, a.st - this.cost(k)); a.stT = a.st <= 0 ? 1.15 : .55; return true }
  /** a foe laid open in front, or unaware with its back turned */
  crit() { const a = this.a; let best = null, bd = 9; for (const y of a.sim.foes(a)) { const d = flat(a, y) - y.r; if (d > 1.75 || Math.abs(angle(a.yaw, bear(a, y))) > 1.1 || (y.lift || 0) > 1) continue; const o = y.act?.m.open, open = o && y.act.t > o[0] && y.act.t < o[1]; const back = !y.def.boss && !y.hero && y.key !== 'mimic' && !open && Math.abs(angle(y.yaw, bear(y, a))) > 2.25 && !(y.act && y.act.m.hits && y.busy()); if ((open || back) && d < bd) { bd = d; best = { y, back } } } return best }
  update(dt, hold = {}) {
    const a = this.a; this.comboT -= dt; this.rolled += dt; if (a.is('roll')) this.rolled = 0; if (this.q && (this.q.t -= dt) <= 0) this.q = null; if (!a.alive) { this.q = null; return }
    // holding a heavy blow gathers it
    if (a.act?.n === 'h' && hold.heavy && !this.spent) { const m = a.act.m, h0 = (m.hits?.[0]?.t[0] ?? m.cast ?? .5) - .11; if (a.act.t >= h0) { a.act.t = h0; this.held += dt; if (R() < .5) a.sim.fx.p(...v.add(a.body.blade({})[1], [rr(-.3, .3), rr(-.3, .3), rr(-.3, .3)]), 0, .6, 0, .35, .04, .005, a.arm.trail, 1, 0, 1, { hot: 4 }); if (this.held > .5) { this.held = 0; this.spent = true; const p = a.body.blade({})[1]; a.sim.fx.p(...p, 0, 0, 0, .3, .1, .9, a.arm.trail, 1, 6, 1, { hot: 5 }); a.sim.au.play('charge', a.p, .7); a.st = Math.max(0, a.st - this.cost('l') * .5); a.do('c') } } } else this.held = 0
    if (!this.q) return; const { n, o } = this.q, act = a.act, m = act?.m, busy = a.busy(), can = !busy || (m && /^(l|h|c|r|d|p|drink|lob|parry|guardHit)/.test(act.n) && (n === 'roll' || n === 'hop') && (act.t < (m.hits?.[0]?.t[0] ?? m.cast ?? .3) - .10 || act.t > (m.hits?.[m.hits.length - 1]?.t[1] ?? m.cast ?? .3) + .10)) || (act?.n === 'guardHit') || (n === 'roll' && (act?.n === 'stagger' && act.t > .40 || /^hit/.test(act?.n) && act.t > .2)) || (act?.n === 'roll' && n === 'l' && act.t > .46)
    if (!can) return; if (act && /^(knock|stagger|broken|sit|rise|push|pick|touch|riposte|die|fall)/.test(act.n) && busy && !(act.n === 'stagger' && n === 'roll')) return
    if (n === 'roll' || n === 'hop') { if (this.pay(n)) { const moving = o.dir !== undefined; if (moving) { const lockd = a.target(); if (n === 'roll') { a.yaw = o.dir; a.do('roll', { r: 0 }) } else a.do('hop') } else a.do('hop') } }
    else if (n === 'l') { const c = this.crit(); if (c && !/bow|staff/.test(a.arm.cls)) { a.face(c.y, 9, 9); a.yaw = bear(a, c.y); a.lock ??= null; const t = a.lock; a.do('riposte', { x: c.y.id }); if (a.act) a.act.back = c.back; if (c.y.own && !c.y.def.boss) c.y.act && (c.y.act.t = Math.min(c.y.act.t, .3)); a.safe = 1.1 } else { let k; if (a.runs > .25) k = 'r'; else if (this.rolled < .28) k = 'd'; else { k = 'l' + (this.comboT > 0 ? this.combo % a.moves.nl : 0) } if (!this.pay(k[0])) { this.q = null; return } this.aim(); a.do(k); this.combo = k[0] === 'l' ? (this.comboT > 0 ? this.combo + 1 : 1) : 1; const mm = a.act.m; this.comboT = mm.len / (a.haste || 1) + .35 } }
    else if (n === 'h') { if (!this.pay('h')) { this.q = null; return } this.aim(); this.spent = false; this.held = 0; a.do('h'); this.combo = 0 }
    else if (n === 'p') { const c = a.arm.cls === 'colossal' || a.arm.cls === 'great' ? 45 : 38; if (this.focus < c) { a.me && a.sim.ui?.say('Not enough resolve. Land blows to gather it.'); this.q = null; return } if (!this.pay('p')) { this.q = null; return } this.focus -= c; this.aim(); a.do('p') }
    else if (n === 'parry') { if (this.pay('parry')) a.do('parry') } else if (n === 'drink') { if (this.flasks > 0) { a.do('drink') } else a.me && a.sim.ui?.say('The flask is empty. Rest at a Lantern.') } else if (n === 'lob') { if (this.bombs > 0) { this.aim(); a.do('lob') } else a.me && a.sim.ui?.say('No fire urns left.') } else if (a.moves[n]) a.do(n, o)
    this.q = null
  }
  aim() { const a = this.a, t = a.target(); if (t) a.yaw += angle(a.yaw, bear(a, t)) * .7; else if (a.wishYaw !== undefined && a.wishYaw !== null) a.yaw = a.wishYaw; else if (!a.me) return; else { let b = null, bd = 3.4; for (const y of a.sim.foes(a)) { const d = flat(a, y) - y.r; if (d < bd && Math.abs(angle(a.yaw, bear(a, y))) < .9) { bd = d; b = y } } if (b) a.yaw = bear(a, b) } }
  sip() { const a = this.a; if (!a.own) return; this.flasks--; a.sim.au.play('sip', a.p, .8); a.heal(Math.round((120 + a.mhp * .28) * (a.brim || 1) * (1 + .12 * (this.flaskUp || 0)))) }
  lob() { const a = this.a; if (!a.own) return; this.bombs--; const t = a.target(), aim = t ? t.mid() : v.add(a.p, v.mul(a.fwd, 9)); a.sim.bolts(a, { kind: 'ember', n: 1, sp: 13, mv: 1.5 * 58 / Math.max(20, a.pow), lob: 1, blast: 2 }, t ? aim : [aim[0], a.p[1] + .4, aim[2]]) }
  dealt(h, y) { const a = this.a; this.focus = Math.min(this.mfocus, this.focus + (h.crit ? 20 : 7)); if (a.lowK && a.hp < a.mhp * .5) h.dmg *= a.lowK; if (h.shot && a.shotK) h.dmg *= a.shotK; if (h.fx === 'holy' && y.team === 'still') h.dmg *= 1.10; if (h.crit && a.spur) a.heal(Math.round(a.mhp * .08)); a.sim.stats && a.me && (a.sim.stats.dealt += h.dmg) }
}

/** a companion who fights like a careful player */
export function companion(a, skill = .8) {
  const K = a.knight || new Knight(a); let seen = '', wait = 0, side = R() < .5 ? 1 : -1, sideT = 0; a.bot = true; a.lure = 0
  a.think = dt => {
    if (!a.own || !a.alive) return; const S = a.sim; let t = a.target(); if (!t || !t.alive || R() < dt * .25) { t = S.foes(a).filter(y => !y.asleep && flat(a, y) < 26).sort((x, y) => flat(a, x) + (x.def.boss ? -4 : 0) - flat(a, y) - (y.def.boss ? -4 : 0))[0]; a.lock = t?.id || null } wait -= dt; sideT -= dt; if (sideT < 0) { side = R() < .5 ? 1 : -1; sideT = rr(1.2, 3) }
    a.guard = false; a.want = [0, 0]; const run = a.def.run
    const flee = (y) => K.press('roll', { dir: y }); if (!t) { const l = S.me && S.me !== a && S.me.alive ? S.me : null; if (l && flat(a, l) > 3.2 + (a.slot || 0)) { const y = bear(a, l), f = flat(a, l) > 8 ? run : a.def.walk * 1.5; a.want = [Math.sin(y) * f, Math.cos(y) * f]; a.turnTo(y, dt, 1.6) } K.update(dt); return }
    const d = flat(a, t) - t.r, y = bear(a, t), act = t.act; a.turnTo(y, dt, 1.4)
    // see the blow coming
    if (!a.busy() || /^(stagger|hit|l\d|h|d|r)$|^hit/.test(a.act.n) && a.act.t > .2) for (const f of S.foes(a)) { const act = f.act; if (!act?.m.hits) continue; const d = flat(a, f) - f.r, y = bear(a, f); if (d > 9) continue; const hs = act.m.hits; for (let i = 0; i < hs.length; i++) { const key = f.id + f.seq + ':' + i, r = (act.m.rate || 1) / (act.m.slow || 1) * (f.haste || 1), lead = (hs[i].t[0] - act.t) / r; if (seen.includes(key + ' ') || lead < 0 || lead > .14) continue; seen = seen.slice(-120) + key + ' '; const reach = (f.body.o?.blade?.[1] || 2) + 2.2 + (act.m.go ? 3.5 : 0); if (d < reach && R() < skill) { const away = d < 2.5 && R() < .55 ? y + side * 1.9 : y + Math.PI + side * .8; if (a.st > 24) flee(away); else a.guard = true } } }
    if (!a.busy()) for (const s of S.shots) { const x = S.actors.get(s.by); if (!x || x.team === a.team || s.bot === a.id) continue; const q = [a.p[0] - s.p[0], a.p[2] - s.p[2]], l = Math.hypot(...q), sp = Math.hypot(s.v[0], s.v[2]) || 1; if (l / sp > .2 || (q[0] * s.v[0] + q[1] * s.v[2]) / l / sp < .8) continue; s.bot = a.id; if (R() < skill) flee(Math.atan2(s.v[0], s.v[2]) + side * 1.7) }
    for (const z of S.zones) if (!z.done && z.t > z.d - .5 && S.actors.get(z.by)?.team !== a.team && Math.hypot(a.p[0] - z.p[0], a.p[2] - z.p[2]) < z.r + .3 && !a.busy() && R() < dt * 9 * skill) flee(Math.atan2(a.p[0] - z.p[0], a.p[2] - z.p[2]) || rr(0, 6)); for (const n of S.novas) if (n.x.team !== a.team) { const l = Math.hypot(a.p[0] - n.p[0], a.p[2] - n.p[2]) - n.r; const k = 'n' + n.x.seq + n.t0; if (l > .3 && l < 2.0 && !a.busy() && R() < dt * 14 * skill) flee(Math.atan2(n.p[0] - a.p[0], n.p[2] - a.p[2])) }
    const low = a.hp < a.mhp * .42, threat = act && act.m.hits && t.busy(), rng = /bow|staff/.test(a.arm.cls), near = rng ? 11 : (a.arm.blade[1] || 1) + .75, open = act?.m.open && act.t > act.m.open[0] && act.t < act.m.open[1]
    const parch = low && K.flasks > 0; if (parch && !a.busy()) { if (d > 4.6 || !threat && t.busy() && R() < dt * 5) { if (!(act?.m.ev && d < 9 && act.t < 1)) K.press('drink') } else { const u = y + Math.PI + side * .5; a.want = [Math.sin(u) * run, Math.cos(u) * run]; a.turnTo(u, dt, 2); if (a.stuck > .4) side = -side; if (d < 3 && a.st > 45 && R() < dt * 2) flee(u); K.update(dt); return } } if (open && !rng) { if (d < 1.6) K.press('l') ; const f = run; if (d > 1.2) a.want = [Math.sin(y) * f, Math.cos(y) * f]; K.update(dt); return }
    const want = low && K.flasks > 0 ? 8 : threat && !rng ? near + 1.6 : near; if (!a.busy()) { const s = d > want + .5 ? (d > 6 ? run : a.def.walk * 1.7) : d < want - 1 ? -a.def.walk * 1.4 : 0, st = d < near + 4 ? side * a.def.walk * .8 : 0; a.want = [Math.sin(y) * s + Math.cos(y) * st, Math.cos(y) * s - Math.sin(y) * st]; if (d <= near + .15 && wait <= 0 && a.st > 50 && !parch && (!threat || act.t > act.m.hits[act.m.hits.length - 1].t[1] || act.m.hits[0].t[0] - act.t > .75)) { if (K.focus > 50 && R() < .25) K.press('p'); else K.press(R() < .22 ? 'h' : 'l'); K.n = (K.n || 0) + 1; if (K.n > 2 + R() * 2) { K.n = 0; wait = rr(.5, 1.5) } } if (rng && d < 24 && wait <= 0 && a.st > 25) { K.press(R() < .25 ? 'h' : 'l'); wait = rr(.2, .9) } } K.update(dt)
  }; return K
}

/** everything that wants you dead */
export function enemy(a) {
  const d = a.def; a.st0 = 0; let gcd = rr(.3, 1), side = R() < .5 ? 1 : -1, sideT = 0, look = R() * .5, lost = 0, wander = null, wt = rr(1, 4), detour = 0, dw = 1, greeted = false, chain = 0; a.lost = 0
  a.aggro = (y, k = 1) => { if (!y || y.team === a.team) return; a.hate ??= {}; a.hate[y.id] = (a.hate[y.id] || 0) + k; if (!a.lock) { a.lock = y.id; a.awake = true; a.call?.() } } ; a.wake = y => { if (!a.asleep) return; a.asleep = false; a.gone = false; if (y) a.aggro(y, 5); if (a.moves.wake) a.do('wake') }
  a.call = () => { for (const b of a.sim.team(a.team)) if (b !== a && !b.lock && !b.asleep && !b.def.boss && flat(a, b) < 8.5) { b.lock = a.lock; b.awake = true } }
  a.think = dt => {
    if (!a.own || !a.alive) return; const S = a.sim; a.want = [0, 0]; if (a.held) return; let t = a.target(); look -= dt; gcd -= dt; sideT -= dt; for (const k in a.cd) a.cd[k] -= dt
    if (a.asleep) { if (d.chest) return; for (const y of S.foes(a)) if (y.hero && flat(a, y) < (a.o.wakeAt || 4)) { a.wake(y); a.lock = y.id; if (a.moves.rise) { a.do('rise'); S.au.play('grunt', a.p, 1, d.voice); S.fx.dust(a.p, 12, .6) } a.call(); break } return }
    if (look <= 0) { look = .35; let best = null, bs = 0; for (const y of S.foes(a)) { const l = flat(a, y); if (y.key === 'hero' && l < (a.lock ? 30 : d.sight || 40)) { if (!a.lock && !d.boss) { const an = Math.abs(angle(a.yaw, bear(a, y))); if (an > 1.25 && l > 4.5 || S.solid.ray(v.add(a.p, [0, 1.5, 0]), v.add(y.p, [0, 1.3, 0]), 0, true) < .98) continue } const s = 20 / (l + 4) + (a.hate?.[y.id] || 0) * .012 + (y.id === a.lock ? 1 : 0); if (s > bs) { bs = s; best = y } } } if (best && best.id !== a.lock) { if (!a.lock) { a.call(); if (!d.boss) S.au.play('grunt', a.p, .8, d.voice) } a.lock = best.id; t = best } if (a.hate) for (const k in a.hate) a.hate[k] *= .97 }
    if (t && !t.alive) { a.lock = null; t = null; a.guard = false }
    // nobody about: stand, pace or go home
    if (!t) { a.guard = false; if (d.boss) return; const h = Math.hypot(a.home[0] - a.p[0], a.home[2] - a.p[2]); if (a.o.still && h < 1) { a.turnTo(a.homeYaw, dt, .4); return } wt -= dt; if (wt <= 0) { wt = rr(3, 8); const an = R() * TAU, r = (a.o.roam ?? 2.5) * R(); wander = h > 6 ? [a.home[0], a.home[2]] : [a.home[0] + Math.sin(an) * r, a.home[2] + Math.cos(an) * r] } if (wander && !a.busy()) { const dx = wander[0] - a.p[0], dz = wander[1] - a.p[2], l = Math.hypot(dx, dz); if (l < .5 || a.stuck > .8) wander = null; else { const y = Math.atan2(dx, dz), s = h > 9 ? d.run * .6 : d.walk * .8; a.turnTo(y, dt, .5); a.want = [Math.sin(a.yaw) * s, Math.cos(a.yaw) * s] } } return }
    const far = flat(a, t), l = Math.max(0, far - a.r - t.r + .35), y = bear(a, t), home = Math.hypot(t.p[0] - a.home[0], t.p[2] - a.home[2]); if (!d.boss && !a.o.hunt && home > (a.o.leash || 32)) { lost += dt; if (lost > 2) { a.lock = null; lost = 0; a.hp = Math.min(a.mhp, a.hp + a.mhp * .5) } } else lost = 0
    if (d.boss && a.phase === 1 && a.hp < a.mhp * .55) { if (a.busy() && !/broken/.test(a.act.n)) return; a.phase = 2; a.poi = a.mpoi; a.haste = 1.1; a.do(a.moves.rage ? 'rage' : 'roar'); a.safe = .6; S.tell('phase', { id: a.id, n: 2 }); gcd = 0; return }
    if (a.busy()) { if (a.act.m.hits || a.act.m.ev) gcd = Math.max(gcd, d.boss ? ((a.phase > 1 ? .15 : .45) + R() * .4) * (a.calm?.() || 1) : rr(.4, 1.3)); return }
    a.look = undefined; const off = Math.abs(angle(a.yaw, y)); a.turnTo(y, dt, off > 1.2 ? 1.2 : .9)
    // pick a move that fits the distance
    if (gcd <= 0 && off < (d.huge ? .9 : .7)) {
      const busyFoes = d.boss ? 0 : S.team(a.team).filter(b => b !== a && b.lock === a.lock && b.act?.m.hits && b.busy()).length; if (busyFoes < 2 && !(d.boss && a.waitTurn?.())) {
        const heal = t.is?.('drink'), list = []; let sum = 0; for (const [n, r] of Object.entries(d.ai)) { const m = a.moves[n]; if (!m || a.cd[n] > 0 || (m.ph || 1) > a.phase || l < r[0] || l > r[1] || (a.o.no || []).includes(n)) continue; if (d.far && l > 5 && S.solid.ray(v.add(a.p, [0, 1.5, 0]), v.add(t.p, [0, 1.2, 0]), 0, true) < .98) continue; let w = r[2]; if (heal && r[1] > 6) w *= 3; if (n === a.lastM) w *= .35; if (d.drake && /tail/.test(n)) w *= Math.abs(angle(a.yaw + Math.PI, y)) < 1.4 ? 4 : .4; sum += w; list.push([n, w, r]) }
        if (list.length) { let k = R() * sum, c = list[0]; for (const e of list) { k -= e[1]; if (k <= 0) { c = e; break } } a.guard = false; a.cd[c[0]] = Math.max(c[2][3] || 0, a.moves[c[0]].cd || 0) * (a.phase > 1 ? .75 : 1); a.lastM = c[0]; a.do(c[0]); return }
        if (d.drake && off < .7 && l < 3 && a.cd.tail <= 0) { a.do('tail'); return }
      } gcd = .12
    }
    // shuffle: close in, circle, or keep away
    if (sideT <= 0) { side = R() < .5 ? 1 : -1; sideT = rr(1, 3.2); chain = R() } const keep = d.keep || 2, closing = l > keep + .4 || (gcd < .2 && !d.far && l > 1.5), hurry = l > keep + (d.boss ? 5 : 3.5) || a.phase > 1 && l > keep + 2; let s = 0, st = 0
    if (d.far && l < keep * .55) { s = -d.walk * 1.5; st = side * d.walk } else if (closing) { s = hurry ? d.run : d.walk * (d.boss ? 1.35 : 1.15); st = hurry ? 0 : side * d.walk * .25 } else { s = l < keep * .5 ? -d.walk * .8 : 0; st = side * d.walk * (chain < .7 ? .75 : 0) }
    if (a.stuck > .35) { detour = rr(.5, 1.1); dw = -dw; a.stuck = 0 } if (detour > 0) { detour -= dt; st = dw * d.run * .7; s *= .3 } const q = a.chill > 0 ? .7 : 1; a.want = [(Math.sin(y) * s + Math.cos(y) * st) * q, (Math.cos(y) * s - Math.sin(y) * st) * q]
    a.guard = !!(d.guardy && l < 6 && (t.act?.m.hits && t.busy() && chain < d.guardy || a.guard && gcd > .3 && chain < d.guardy)) ; if (!greeted && d.boss) greeted = true
  }
}
export { flat, bear }
