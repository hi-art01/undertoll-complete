// Playing with others: keeping everyone's world in step, taking a boss's seat, and the arena where one of you is the boss.
import { pak } from './body.js'
import { CAST, ARMS, SHIELDS } from './cast.js'
import { Knight, enemy, companion } from './mind.js'
import { ARENAS, HOME, LEVELS } from './levels.js'
import { G } from './look.js'
import { wear, loadOf, store, TINTS } from './save.js'
import { v, clamp, TAU } from './vec.js'
import { NO } from './solid.js'
import { openDoor } from './net.js'

const f2 = x => Math.round(x * 100) / 100, f3 = x => Math.round(x * 1000) / 1000, nap = t => new Promise(r => setTimeout(r, t)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
const BOTS = [['Aldous', { r: 'sunblade', l: 'dawnshield' }, '#e8c878'], ['Merrow', { r: 'longbow', l: null }, '#8fb070'], ['Brannagh', { r: 'rostrum', l: null }, '#a0b0c0']], safeLoad = l => ({ r: own(ARMS, l?.r) ? l.r : 'nacre', l: own(SHIELDS, l?.l) ? l.l : null, pow: clamp(+l?.pow || 0, 0, 2000) || undefined })
/** how strong an arena knight is; one set of numbers for everyone, so only skill differs */
export const KNIGHT = { hp: 620, pow: 1.4, flasks: 3, bombs: 3 }
/** boss health by number of knights, found by letting the game play itself */
export const LORD = { hp: [0, .62, 2.1, 4.6, 7.4, 9.6], pow: [0, .86, 1.04, 1.24, 1.4, 1.5], own: { stag: 1.15, reaver: 1.15, cinder: 1.15, colossus: 1.05, seraph: .85 } }

export const Versus = {
  versusInit() { this.cfg = { boss: 'warden', arena: HOME.warden, lord: 1, bots: 2, hard: 1 }; this.arenaLoad = { r: 'nacre', l: 'helm' }; this.arms = new Map(); this.door = null; this.over = false; this.frozen = false; this.tally = {}; this.guest = false },
  names() { const n = this.net, o = { [n.id]: this.set.name || 'You' }; for (const p of n.peers.values()) o[p.id] = p.n; return o },
  botName(i) { return BOTS[i][0] },
  place() { return this.mode + ':' + (this.mode === 'arena' ? this.cfg.arena : this.level) },
  heroOf(id = this.net.id) { return this.S.actors.get('p' + id) },

  // ---- opening and finding rooms
  async host(name) { this.door = await openDoor(); this.set.name = name; await this.net.enter({ name }); this.guest = false; this.ui.room() },
  async join(code, name, where) { if (!/^[A-Z]{4}$/.test(code)) throw new Error('A room code is four letters.'); this.set.name = name; await this.net.enter({ code, name, where }); this.guest = true; this.door = null; if (!this.pick()) { const w = () => { this.pick(); this.ui.room(); const g = this.waiting; this.waiting = null; g?.() }; this.ui.closeAll(); this.ui.newGame(0, w) } else this.ui.room() },
  /** the journey you bring along to someone else's world */
  pick() { const L = store.list(), i = L[this.set.last] ? this.set.last : L.findIndex(Boolean); if (i < 0) return null; if (!this.save || this.slot !== i) { this.slot = i; this.save = L[i] } return this.save },
  versusLeave() { this.seat = 0; this.frozen = false; this.over = false; this.guest = false; this.friend = null; this.bossOn = null; this.fallen = null; this.waiting = null; this.net.leave(); this.ui.bossBars(null); this.ui.hint(''); this.ui.prompt(''); this.ui.kit.replaceChildren() },
  versusWire() {
    const S = this.S, on = S.on, net = this.net, show = on.hurt; on.hurt = (d, me) => { if (d.dmg && d.by) this.tally[d.by] = (this.tally[d.by] || 0) + d.dmg; show(d, me) }
    net.get = (k, d, from) => { try { if (own(HEAR, k)) HEAR[k].call(this, d || {}, from); else if (this.state === 'play' && own(on, k)) { if (k === 'act') { const a = S.actors.get(d.id); if (a && !a.own) a.asleep = false } on[k](d, false) } } catch (e) { console.warn('message', k, e) } }
    net.came = m => { this.ui.toast([['charm', `${m.n} has arrived`]]); this.ui.roomDraw?.(); if (!net.host) return; if (this.mode === 'story' && this.state === 'play') { const a = this.heroOf(); net.send('go', { level: this.level, at: this.bossOn || !a?.alive ? null : [f2(a.p[0]), f2(a.p[2]), f2(a.yaw)], w: this.wireWorld() }, m.id) } else if (this.lobbyOn()) net.send('lobby', this.cfg, m.id); if (this.lobbyOn()) this.ui.lobbyShow() }
    net.left = (id, p) => { this.ui.toast([['charm', `${p?.n || 'Someone'} has gone`]]); this.arms.delete(id); this.ui.roomDraw?.(); if (this.seat === id) this.seat = 0; if (this.cfg.lord === id) { this.cfg.lord = 0; if (net.host) this.adopt('boss') } if (net.host && this.bossOn) for (const i of this.bossOn.ids) { const a = S.actors.get(i); if (a?.seatId === id) this.adopt(i) } const a = S.actors.get('p' + id); if (a) { this.fx.soul(a.p, 30, '#ffd080'); a.remove() } if (this.lobbyOn()) this.ui.lobbyShow() }
    net.over = why => this.versusOver(why)
    on.fight = () => { const n = ['3', '2', '1']; n.forEach((t, i) => S.after(i * .75, () => { this.ui.card(t, '', 'count', .6); this.au.play('ui', null, 1.4) })); S.after(2.25, () => { this.frozen = false; this.tally = {}; this.began = S.clock; this.ui.card('Fight', '', 'bossin', 1.2); this.au.play('bell', null, .8, 110); const b = S.actors.get('boss'); if (b) { b.held = false; b.safe = 0; if (b.own && !b.bossy) b.do(b.moves.roar ? 'roar' : 'wake') } }) }
    on.over = d => { if (this.over) return; this.over = true; const mine = (d.win === 'boss') === !!S.me?.bossy; if (!net.on) this.slow = 1.5; this.ui.card(d.win === 'boss' ? 'The knights have fallen' : 'The boss has fallen', mine ? 'Victory' : 'Defeat', mine ? 'win' : 'dead', 4); this.au.play(mine ? 'victory' : 'death', null, 1); S.after(4.6, () => { this.input.active = false; this.ui.result(d) }) }
  },
  /** the room closed under us */
  async versusOver(why) { if (!this.guest) { for (const a of [...this.S.actors.values()]) if (a.hero && !a.own) a.remove(); this.ui.say(why); return } this.guest = false; this.keep(); while (this.state === 'load') await nap(100); await this.toTitle(); this.ui.tell(why, 'The room is gone') },
  /** the game takes back a fighter whose player left */
  adopt(id) { const a = this.S.actors.get(id); if (!a) return; a.own = true; a.pname = null; a.seatId = 0; a.lock = null; if (!a.think) enemy(a); a.held = this.frozen; this.ui.bossBars(this.ui.bossL.map(b => this.S.actors.get(b.id)).filter(Boolean)) },

  // ---- keeping step
  wireWorld() { const w = this.w; return { lamps: w.lamps, done: w.done, seals: w.seals, open: w.open, ng: w.ng } },
  shout(ask, to) { if (!this.net.on || this.mode !== 'story') return; const a = this.heroOf(); if (!a) return; this.net.send('hero', { lv: this.place(), n: a.name, tint: this.save.tint, load: a.load, p: a.p.map(f2), y: f2(a.yaw), hp: a.hp, mhp: a.mhp, up: a.alive, gone: !!a.gone, ask: ask ? 1 : 0 }, to); if (ask && this.net.host) this.net.send('state', this.stateNow()) },
  stateNow() { const S = this.S, W = this.W; return { lv: this.place(), left: W.foes.filter(f => S.actors.get(f.id)?.alive).map(f => f.id), awake: [...S.actors.values()].filter(a => !a.hero && !a.asleep).map(a => a.id), b: this.bossOn ? { id: this.bossOn.id, l: this.bossOn.ids.map(i => { const a = S.actors.get(i); return a ? [i, a.hp, a.mhp, a.alive ? 1 : 0, a.phase, a.seatId || 0] : [i, 0, 1, 0, 1, 0] }) } : null, w: this.wireWorld(), seat: this.seat } },
  /** where my fighters are, twenty times a second */
  report(dt) {
    this.rt = (this.rt || 0) - dt; if (this.rt > 0) return; this.rt = Math.max(-.02, this.rt) + .05; this.rn = (this.rn || 0) + 1; const l = [], S = this.S; let i = 0
    for (const a of S.actors.values()) { i++; if (!a.own || a.rest || a.key === 'oracle' || a.gone) continue; const live = a.hero || a.act || a.lock || Math.abs(a.v[0]) + Math.abs(a.v[1]) > .02; if (!live && (this.rn + i) % 24) continue; l.push([a.id, f2(a.p[0]), f2(a.p[1]), f2(a.p[2]), f3(a.yaw), f2(a.v[0]), f2(a.v[1]), (a.guard ? 1 : 0) | (a.asleep ? 2 : 0), a.lock || 0, a.hp, a.mhp]) } if (l.length) this.net.send('s', { t: f3(S.clock), l })
  },

  // ---- taking a boss's seat in the story
  setSeat(id) { if (!this.net.host) return; this.seat = id; this.net.send('seat', { id }); this.seatSaid(id) },
  seatSaid(id) { this.seat = id; const n = this.names()[id]; this.ui.toast([['seal', id ? `${id === this.net.id ? 'You have' : n + ' has'} the bosses now` : 'The game plays the bosses again']]) },
  seatTake(a) { const me = this.S.me; if (!me || me === a) return; me.lock = null; me.gone = true; me.guard = false; me.want = [0, 0]; me.v = [0, 0]; if (me.act) me.stop(); this.S.tell('gone', { id: me.id, on: 1 }); this.S.me = a; this.auto = null; a.me = a.bossy = true; a.lock = null; a.cd = {}; this.ui.kitShow(a); this.ui.kit.classList.remove('awake'); this.ui.belt(); this.eye.cut = null; this.eye.snap(a); this.S.after(3.2, () => this.S.me === a && this.ui.say('You are the boss now. Your moves are on the right.', 5)) },
  seatBack() { const a = this.S.me, h = this.heroOf(); if (!a?.bossy || !h || a === h) return; a.me = a.bossy = false; this.S.me = h; h.gone = false; h.safe = 1.5; const f = this.W.solid.floor(a.p[0], a.p[2]); if (f !== NO) h.p = [a.p[0], f, a.p[2]]; h.lock = null; this.S.tell('gone', { id: h.id, on: 0 }); this.fx.soul(h.p, 30, '#ffd080'); this.ui.belt(); this.eye.snap(h); this.shout() },

  // ---- boss mode: choosing
  lobbyOn() { const t = this.ui.stack[this.ui.stack.length - 1]; return !!t?.o.lobby },
  lobby() {
    const net = this.net; if (net.on && !net.host) return; if (this.mode === 'story') this.keep(); if (this.cfg.lord && !this.names()[this.cfg.lord]) this.cfg.lord = 0; if (net.on && !this.lobbyOn() && net.size > 1 && !this.over) this.cfg.bots = 0; if (this.state === 'play') this.idle(); this.mode = 'arena'; if (net.on) { net.send('lobby', this.cfg); this.armSend() } this.ui.lobbyShow()
  },
  cfgSend() { if (this.net.on && this.net.host) this.net.send('cfg', this.cfg) },
  armSend() { this.net.send('arm', { r: this.arenaLoad.r, l: this.arenaLoad.l }) },
  leaveLobby() { if (this.net.on) { if (!this.net.host) return; this.net.send('room', {}); this.mode = 'title'; this.ui.room() } else if (this.W?.L.name !== LEVELS.strand.name || this.W.foes.length && this.W.L.cast.length) this.toTitle(); else { this.mode = 'title'; this.ui.title() } },
  leaveArena() { if (this.net.on && !this.net.host) { this.net.leave(); this.toTitle() } else if (this.net.on) { this.over = true; this.lobby() } else this.toTitle() },
  /** the place stays, everyone leaves: a slow look around behind the menus */
  idle() { const S = this.S, m = S.me, c = (this.mode === 'arena' && this.W.L.center ? [this.W.L.center[0], 0, this.W.L.center[1]] : m ? m.p : [0, 0, 0]).slice(); c[1] = this.W.y(c[0], c[2]) + 1.6; S.clear(); this.flasks.clear(); S.me = null; this.K = null; this.fallen = null; this.bossOn = null; this.friend = null; this.frozen = false; this.over = false; this.eye.cut = null; this.wisps.length = 0; Object.assign(this.E.fx, { grey: 0, dark: 0, red: 0, redTo: 0 }); this.ui.show(false); this.ui.bossBars(null); this.ui.prompt(''); this.ui.closeAll(); this.input.active = false; this.input.free(); this.state = 'title'; this.au.music('title'); this.view = t => { const a = t * .05, d = [Math.sin(a) * 9, 1.2, Math.cos(a) * 9], k = Math.max(.15, this.W.solid.ray(c, v.add(c, d), .3) - .05), e = this.E.cam; e.position.set(c[0] + d[0] * k, c[1] + d[1], c[2] + d[2] * k); e.lookAt(...c); if (e.fov !== 52) { e.fov = 52; e.updateProjectionMatrix() } } },

  // ---- boss mode: the fight
  startArena() {
    const net = this.net, c = this.cfg; if (!net.host) return; this.arms.set(net.id, this.arenaLoad); const k = Object.entries(this.names()).filter(([i]) => +i !== c.lord).map(([i, n]) => ['p' + i, n, safeLoad(this.arms.get(+i)), +i, null]); for (let i = 0; i < Math.min(c.bots, 3); i++) k.push(['b' + i, BOTS[i][0], BOTS[i][1], 0, BOTS[i][2]]); if (!k.length) return; const d = { cfg: { ...c }, k: k.slice(0, 5), lord: c.lord ? this.names()[c.lord] : null }; net.send('arena', d); net.flush(); this.arenaGo(d)
  },
  async arenaGo(d) {
    while (this.state === 'load') await nap(80); if (this.mode === 'story') this.keep(); this.state = 'load'; this.mode = 'arena'; this.over = false; this.frozen = true; this.fallen = null; this.friend = null; this.bossOn = null; this.called = false; this.readyT = 0; this.ready = new Set([this.net.id]); const cfg = this.cfg = d.cfg, C = CAST[cfg.boss], A = ARENAS[cfg.arena], S = this.S, net = this.net, ui = this.ui; ui.closeAll(); ui.hint(''); ui.prompt(''); ui.bossBars(null); ui.kit.replaceChildren()
    await ui.veil(C.n, A.name, 'Watch for the glint before a blow. That is the moment to move.'); await this.enter({ ...A, cast: [cfg.boss] }, [this.gear(d.k.map(q => q[2]))]); S.tier = 2; const c = A.center || [0, 0], n = d.k.length, lord = !!cfg.lord && cfg.lord === net.id, at = (x, z) => { let k = 1, f = NO; while (k > 0 && ((f = this.W.solid.floor(c[0] + x * k, c[1] + z * k)) === NO || this.W.solid.push([c[0] + x * k, f, c[1] + z * k], .7))) k -= .1; return f === NO ? [c[0], this.W.y(...c), c[1]] : [c[0] + x * k, f, c[1] + z * k] }
    const b = S.add('boss', cfg.boss, { p: at(0, -7), yaw: 0, own: cfg.lord ? lord : net.host, hpk: LORD.hp[n] * (LORD.own[cfg.boss] || 1) * (cfg.lord ? 1 : cfg.hard ** .7) * (3000 / C.hp) ** .85 * .62, pow: LORD.pow[n] * (60 / C.pow) ** .7 * (cfg.lord ? 1 : cfg.hard) }); enemy(b); b.mpoi = b.poi = C.poise * (1 + .5 * (n - 1)); b.held = true; b.safe = 1e9; b.pname = d.lord; if (cfg.lord) b.seatId = cfg.lord
    d.k.forEach(([id, name, load, who, tint], i) => { const p = at((i - (n - 1) / 2) * 2.2, 8), mine = who === net.id, a = S.add(id, 'hero', { p, yaw: Math.atan2(b.p[0] - p[0], b.p[2] - p[2]), name, tint, own: who ? mine : net.host }); a.equip({ ...load, pow: Math.round(ARMS[load.r].pow * KNIGHT.pow) }); a.mhp = a.hp = KNIGHT.hp; if (mine) { a.me = true; S.me = a; const K = this.K = new Knight(a); K.flasks = K.mflasks = KNIGHT.flasks; K.bombs = KNIGHT.bombs } else if (!who && net.host) { const K = companion(a, .72); K.flasks = K.mflasks = KNIGHT.flasks; K.bombs = 0; a.slot = i } })
    if (lord) { S.me = b; b.me = b.bossy = true; this.K = null; ui.kitShow(b); ui.kit.classList.remove('awake') } for (const a of S.actors.values()) if (a !== S.me && a.own && a.hero) { const t = a.think; a.think = q => { if (this.frozen) { a.want = [0, 0]; return } t(q) } }
    await this.warm(); this.eye.snap(S.me); for (let i = 0; i < 3; i++) { S.step(.016) } this.eye.update(.016, S.me, { x: 0, y: 0, lx: 0, ly: 0, m: 0 }, { down: {}, hit: {}, up: {}, wheel: 0 }); this.state = 'play'; ui.belt(); ui.show(true); ui.bossBars([b]); this.resume(); ui.unveil(); ui.card(C.n, C.title === C.n ? '' : C.title, 'bossin', 3); this.au.music(C.theme, .75); this.intro(null, b, lord ? S.actors.get(d.k[0][0]) : S.me); net.send('ready', {}, net.hostId)
  },
  versusStep(dt) {
    if (this.mode !== 'arena' || !this.net.host) return; const S = this.S; if (this.frozen) { this.readyT += dt; if (!this.called && this.readyT > 3.2 && (this.readyT > 25 || [...this.net.peers.keys()].every(i => this.ready.has(i)))) { this.called = true; S.tell('fight', {}) } return } if (this.over) return
    const b = S.actors.get('boss'), K = [...S.actors.values()].filter(a => a.hero), win = !b?.alive ? 'knights' : !K.some(a => a.alive) ? 'boss' : null; if (!win) return; const names = Object.fromEntries(K.map(a => [a.id, a.name])); names.boss = b?.pname ? `${b.def.n} (${b.pname})` : b.def.n; S.tell('over', { win, t: S.clock - (this.began || S.clock), rows: Object.entries(names).map(([id, n]) => ({ n, d: this.tally[id] || 0 })).sort((a, b) => b.d - a.d) })
  },
}

// ---- what others tell us
const HEAR = {
  s(d, from) { if (this.state !== 'play' || !Array.isArray(d.l)) return; const S = this.S, t = this.net.clock(from, d.t, S.clock); for (const e of d.l) { const a = S.actors.get(e[0]); if (!a || a.own) continue; a.buf.push({ t, p: [e[1], e[2], e[3]], y: e[4], v: [e[5], e[6]], g: !!(e[7] & 1), l: e[8] || null }); if (a.buf.length > 24) a.buf.shift(); if (!(e[7] & 2)) a.asleep = false; if (a.alive) { a.hp = e[9]; a.mhp = e[10] } } },
  async hero(d, from) {
    const id = 'p' + from, S = this.S; if (this.state !== 'play' || this.mode !== 'story' || d.lv !== this.place()) return; const load = safeLoad(d.load); await this.gear([load]); if (this.state !== 'play' || d.lv !== this.place() || !this.net.peers.has(from)) return; let a = S.actors.get(id), tint = TINTS[d.tint] || null
    if (!a) { a = S.add(id, 'hero', { p: d.p, yaw: d.y, own: false, name: this.net.peers.get(from).n, tint }); a.equip(load); this.fx.soul(a.p, 30, '#ffd080') } else { a.o.tint = tint; a.equip(load) } a.mhp = d.mhp; a.hp = d.hp; a.gone = d.gone; if (d.up && !a.alive) { a.alive = true; a.stop(); a.p = d.p.slice(); a.buf.length = 0; a.dis = 0 } else if (!d.up && a.alive) { a.alive = false; a.start({ n: 'dieA' }); a.act.t = a.act.m.len * .98 } if (d.ask) this.shout(0, from)
  },
  sync(d, from) { if (this.net.host && this.state === 'play' && this.mode === 'story') this.net.send('state', this.stateNow(), from) },
  state(d) {
    if (this.state !== 'play' || this.net.host || d.lv !== this.place()) return; const S = this.S, W = this.W, left = new Set(d.left), up = new Set(d.awake); for (const f of W.foes) { const a = S.actors.get(f.id); if (!a) continue; if (!left.has(f.id)) a.remove(); else if (up.has(f.id)) a.asleep = false } this.seat = d.seat || 0; Object.assign(this.w, d.w); for (const id in d.w.lamps) if (W.lanterns[id]) W.lit(id, true); for (const u of W.uses) if (u.id && u.set && !u.done && this.w.done[`${this.level}:${u.id}`]) u.set(true); for (const b of W.bosses) if (!b.down && this.w.done['boss:' + b.id]) { this.clearWay(b); for (const i of b.ids || []) S.actors.get(i)?.remove() }
    if (d.b && !this.bossOn) { const b = W.bosses.find(b => b.id === d.b.id); if (b && !b.down) { b.on = true; this.bossOn = b; for (const [i, hp, mhp, up, ph, seat] of d.b.l) { const a = S.actors.get(i); if (!a) continue; a.held = false; a.safe = 0; a.hp = hp; a.mhp = mhp; a.phase = ph; a.seatId = seat; if (seat) a.pname = this.names()[seat]; if (!up) a.remove() } this.ui.bossBars(b.ids.map(i => S.actors.get(i)).filter(Boolean)) } }
  },
  go(d, from) { if (from !== this.net.hostId || !own(LEVELS, d.level)) return; const f = () => { this.w = structuredClone({ ...this.save, ...d.w }); this.ui.closeAll(); this.go(d.level, d.at, { w: this.w }) }; if (this.mode !== 'story' && !this.pick()) { this.waiting = f; return } if (!this.save) this.pick(); f() },
  want(d, from) { if (!this.net.host || this.state !== 'play' || this.mode !== 'story' || !own(LEVELS, d.level)) return; if (this.bossOn) { this.net.send('say', { t: 'Not while a boss stands.' }, from); return } if (d.level === this.level) this.S.tell('wipe', { at: d.at }); else this.go(d.level, d.at) },
  say(d) { this.ui.say(String(d.t).slice(0, 90)) }, refoe() { if (this.net.host && this.state === 'play' && this.mode === 'story') this.refoe() },
  stir(d) { const m = this.S.actors.get(d.id); if (this.net.host && m?.asleep) m.wake(this.S.actors.get(d.by)) }, seat(d, from) { if (from === this.net.hostId) this.seatSaid(d.id) },
  room(d, from) { if (from !== this.net.hostId) return; if (this.state === 'play') this.idle(); this.mode = 'title'; this.ui.room() },
  async lobby(d, from) { if (from !== this.net.hostId) return; while (this.state === 'load') await nap(80); this.cfg = d; if (this.mode === 'story') this.keep(); if (this.state === 'play') this.idle(); this.mode = 'arena'; this.ui.lobbyShow(); this.armSend() },
  cfg(d, from) { if (from !== this.net.hostId) return; this.cfg = d; if (this.lobbyOn()) this.ui.lobbyShow() }, arm(d, from) { this.arms.set(from, safeLoad(d)) },
  arena(d, from) { if (from === this.net.hostId && own(CAST, d.cfg?.boss) && own(ARENAS, d.cfg?.arena)) this.arenaGo({ ...d, k: d.k.map(([id, n, l, w, t]) => [id, n, safeLoad(l), w, t]) }) }, ready(d, from) { this.ready?.add(from) },
}
void wear; void loadOf; void G; void TAU; void pak
