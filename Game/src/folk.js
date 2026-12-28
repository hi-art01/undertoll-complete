// Your pockets, your promises, the people you meet, and the ones who come looking for you.
import { CAST, ARMS, SHIELDS, CHARMS, oneHand } from './cast.js'
import * as M from './moves.js'
import { pak, garbed, Human } from './body.js'
import { GOODS, GARB, RITES, TEMPERS, SOULS, OATHS, DROPS, rankOf } from './gear.js'
import { PEOPLE, STALLS, INVADERS, RIVALS, SCRAWLS } from './people.js'
import { sums, costOf, ORIGINS } from './save.js'
import { LEVELS } from './levels.js'
import { companion, flat, bear } from './mind.js'
import { NO } from './solid.js'
import { v } from './vec.js'

const R = Math.random, rr = (a, b) => a + R() * (b - a), RED = '#ff3a28', GOLD = '#ffd080', ILL = { arm: ARMS, shield: SHIELDS, garb: GARB, charm: CHARMS, rite: RITES, temper: TEMPERS }
// everyone who can be met is also somebody the game can stand in a place, or put in a scene
for (const [k, P] of Object.entries(PEOPLE)) CAST[k] = { n: P.n, folk: 1, load: ['who/' + (P.wear.who || 'hero'), ...Object.values(P.wear.gear || {}).map(g => 'gear/' + g)], st: P.wear.stance, body: () => garbed(P.wear), hp: 100, poise: 1e9, pow: 0, walk: 1, run: 1, r: .5, h: 1.85, souls: 0, voice: P.voice[0], moves: st => Object.fromEntries(['bow_', 'touch', 'point', 'sit', 'rise', 'wave'].map(n => [n, M.move(st, n)])) }

export const Folk = {
  folkInit() { this.omen = 60; this.folkUses = []; this.scrawlN = 0 },

  // ---- the belt, the mind, and both hands
  held(id) { const s = this.save; return id === 'urn' ? s.urns : s.goods[id] || 0 },
  setGood(id) { this.save.belt = id; if (this.K && !this.S.me?.bossy) this.K.belt = id },
  nextGood() { const K = this.K, s = this.save; if (!K || this.mode !== 'story') return; const L = Object.keys(GOODS).filter(k => this.held(k) > 0 || k === s.belt), i = L.indexOf(s.belt); this.setGood(L[(i + 1) % L.length] || 'urn'); this.au.play('ui') },
  nextRite() { const K = this.K; if (!K || K.rites.length < 2) return; K.ri = (K.ri + 1) % K.rites.length; this.au.play('ui') },
  bothHands() {
    const a = this.S.me; if (!a || a.busy() && !this.ui.open || a.bossy) return; const A = ARMS[a.load.r]; if (!oneHand(A.cls)) { this.ui.say(A.n + ' already takes both hands.'); return }
    if (this.mode === 'story') { this.save.eq.two = !this.save.eq.two; this.redress() } else if (!this.net.on) { this.arenaLoad.two = !a.load.two; a.equip({ ...a.load, two: !a.load.two, pow: Math.round(a.load.pow * (a.load.two ? 1 / 1.18 : 1.18)) }); this.ui.belt() } this.au.play('clang', a.p, .3)
  },
  cleanse(a) { a.burn = a.chill = a.rot = a.frail = 0; a.build = {} },
  /** what the things on your belt do that only the world can answer for */
  pockets(a) {
    const s = this.save, no = t => { this.ui.say(t); this.au.play('no'); return true }
    a.refuse = id => id === 'ember' && s.kin ? no('You are already burning.') : id === 'rope' && (this.net.on ? no('Not while others walk with you.') : (this.bossOn || this.rival) && no('It will not pull. Something here is holding the other end.')) || false
    a.onUse = id => { const G = GOODS[id]; if (id === 'ember') this.kindle(); else if (id === 'rope') this.S.after(.35, () => this.goBack()); else if (G.tolls) { s.tolls += G.tolls; this.ui.toll(G.tolls); this.au.play('soul', null, .7) } this.keep() }
    a.spent = () => { s.urns = this.K.bombs }
  },
  // ---- burning
  /** a fifth more of you, until you fall. it can be seen from a long way off */
  kindle() { const s = this.save, a = this.S.me; if (s.kin) return; s.kin = true; this.omen = rr(35, 80); this.redress(); if (a) { this.S.after(.1, () => a.heal(Math.round(a.mhp * .25))); this.fx.flash(a.mid(), '#ffb050', 14, 160, .9); this.fx.embers(a.p, 60, .5, '#ffb050'); this.fx.ring(a.p, 4, .8, '#ffb050', 1.5) } this.au.play('rest', a?.p, 1.2); this.ui.card('Kindled', '', 'win', 2.4); if (!s.seen.kin) { s.seen.kin = 1; this.S.after(3, () => this.ui.say('Friends can be called at any fog door now. Others may find you without being called.', 6)) } },
  gutter(m) { const s = this.save; if (!s.kin || m.keepKin && R() < .5) return; if (m.wick && !s.wicked) { s.wicked = 1; return } s.kin = false },

  // ---- promises
  deed(kind, n = 1) { const s = this.save, id = s?.oath?.id; if (this.mode !== 'story' || !s) return; for (const k in OATHS) if (OATHS[k].deed === kind && (k === id || kind === 'find')) { const was = rankOf(s, k); s.oath.pts[k] = (s.oath.pts[k] || 0) + n; const now = rankOf(s, k); if (k === id && now > was) { this.ui.toast([['oath', `${OATHS[k].n}: ${OATHS[k].gives[now]}`]]); this.au.play('holy', null, .6); this.redress() } } },
  owns(k, x) { const s = this.save; return k === 'arm' ? s.arms[x] !== undefined : (s[{ shield: 'shields', garb: 'garbs', charm: 'charms', rite: 'rites', temper: 'tempers' }[k]] || []).includes(x) },
  /** what the fallen leave you */
  spoils(a, boss) {
    const s = this.save, m = sums(s), me = this.S.me, K = this.K; s.slain[a.key] = (s.slain[a.key] || 0) + 1; if (me?.alive && !me.bossy) { if (m.lamp) me.heal(Math.round(me.mhp * m.lamp)); if (m.fellF && K) K.focus = Math.min(K.mfocus, K.focus + m.fellF) } this.deed('fell'); if (boss) return
    const fresh = l => Object.entries(l).every(([k, x]) => !ILL[k] || !this.owns(k, x)); if (a.o.spoil) { this.mark(a.id); if (fresh(a.o.spoil)) { this.loot(a.o.spoil, .9); return } } for (const [p, l] of DROPS[a.key] || []) if (R() < p && fresh(l)) { this.loot(l, .9); break }
  },

  // ---- those who come for you
  folkStep(dt) {
    const S = this.S, me = S.me, s = this.save; if (this.mode !== 'story' || !me) return; if (me.alive && !me.bossy && this.W.veils.length) this.knockWalls(me); const x = this.rival; if (x) { if (!me.alive || S.actors.get(x.id) !== x) this.rival = x.alive ? x : null; else if (x.alive && !this.eye.cut && (flat(x, me) > 34 || x.astray) && !me.busy()) { const p = this.nearBy(me, 9, 13); if (p) { x.astray = false; this.fx.soul(x.p, 30, RED); x.p = p; this.fx.soul(p, 30, RED) } } return }
    const g = Object.keys(RIVALS).find(k => s.folk[k]?.st < 0 && !s.done['foe:' + k]); if (!s.kin && !g || this.net.on || LEVELS[this.level].safe || this.bossOn || this.eye.cut || this.ui.open || !me.alive || me.bossy || this.auto) return; if ((this.omen -= dt) <= 0) { this.omen = rr(200, 380); this.invade(g ? RIVALS[g] : INVADERS.find(i => i.lv === this.level && !s.done['foe:' + i.id])) }
  },
  /** water you should not stand in */
  mireStep(dt) { const m = LEVELS[this.level]?.mire, a = this.S.me; if (this.mode !== 'story' || !m || !a?.alive || a.bossy || a.p[1] > m || a.is('roll') && a.p[1] > m - .2) return; a.stain('rot', dt * .62); if ((this.mireT = (this.mireT || 0) - dt) < 0) { this.mireT = .5; this.fx.p(a.p[0] + rr(-.5, .5), LEVELS[this.level].water + .05, a.p[2] + rr(-.5, .5), 0, .35, 0, 1.1, .05, .16, '#b8d860', .5, 0, 1, { hot: 1.4 }) } if (!this.save.seen.mire) { this.save.seen.mire = 1; this.ui.say('The green water is getting into you. Keep to dry ground, or keep moving. Greenmoss clears it.', 6) } },
  /** walls that are only there because nobody has hit them */
  knockWalls(me) { const h = me.is('roll') || me.act?.m.hits?.some(q => me.act.t > q.t[0] && me.act.t < q.t[1] + .05); if (!h) return; for (const u of this.W.veils) { if (u.done) continue; const dx = me.p[0] - u.p[0], dz = me.p[2] - u.p[2], n = Math.abs(dx * Math.sin(u.yaw) + dz * Math.cos(u.yaw)), w = Math.abs(dx * Math.cos(u.yaw) - dz * Math.sin(u.yaw)); if (w < u.w + .3 && n < (me.is('roll') ? 1.3 : 2.5) && Math.abs(me.p[1] - u.p[1]) < 3) this.S.tell('veil', { id: u.id }) } },
  /** somewhere to stand, not too near and in the open */
  nearBy(a, r0, r1) { const G = this.W.solid; for (let i = 0; i < 60; i++) { const t = R() * 6.283, d = rr(r0, r1), p = [a.p[0] + Math.sin(t) * d, 0, a.p[2] + Math.cos(t) * d], f = p[1] = G.floor(p[0], p[2]); if (f === NO || Math.abs(f - a.p[1]) > 2.5 || G.water > -800 && f < G.water - .4 || G.push(p.slice(), .6) || G.ray(v.add(a.p, [0, 1.2, 0]), v.add(p, [0, 1.2, 0]), .2) < .95) continue; return p } return null },
  async invade(I) {
    if (!I || this.rival) return false; const lv = this.level, me = this.S.me; await this.gear([I.wear]); if (this.level !== lv || this.S.me !== me || !me.alive || this.bossOn || this.rival || this.state !== 'play') return false; const p = this.nearBy(me, 10, 16) || this.nearBy(me, 5, 10); if (!p) { this.omen = 12; return false }
    const t = I.tier ?? LEVELS[lv].tier, ng = this.save.ng, a = this.S.add('foe:' + I.id, 'hero', { p, yaw: Math.atan2(me.p[0] - p[0], me.p[2] - p[2]), name: I.n, tint: I.tint, team: 'still' }); a.equip({ ...I.wear, pow: Math.round(ARMS[I.wear.r].pow * (.62 + .13 * t + .3 * ng) * (I.pow || 1)) }); a.mhp = a.hp = Math.round((560 + 190 * t) * (1 + .6 * ng) * (I.hp || 1)); a.mpoi = a.poi = 30; if (!I.solid) { a.body.ghost(RED, .55); a.ghostly = RED } const K = companion(a, I.sk, { fierce: 1 }); K.flasks = K.mflasks = 2; K.bombs = 0; K.rites = I.rites || []; a.lock = me.id; a.foeOf = I; a.held = true; this.rival = a; this.S.after(2.2, () => a.held = false)
    this.fx.soul(p, 60, RED); this.fx.ring(p, 3, .8, RED, 1.5); this.au.play('warp', p, 1.2); this.au.play('bell', null, .5, 73); this.ui.card(I.n, I.solid ? '' : 'has found you', 'bossin', 3); this.S.after(1.6, () => a.alive && this.ui.say(`${I.n}: “${I.say}”`, 4)); this.ui.track(a, 9); return true
  },
  foeFell(a) {
    const I = a.foeOf, s = this.save; a.deadT = 0; if (this.rival === a) this.rival = null; if (!I) return; this.w.done['foe:' + I.id] = s.done['foe:' + I.id] = 1; this.deed('phantom'); const { good, n, ...g } = I.gives; if (good) g[good] = n || 1; this.S.after(.8, () => this.ui.say(`${I.n}: “${I.part}”`, 4.5)); this.loot({ ...g, ember: 1 }, 2); this.ui.card(I.solid ? 'It is over' : 'The other one fades', I.n, 'win', 4); this.au.play('victory', null, .6); this.slow = 1; this.omen = rr(260, 420); this.keep()
  },
  /** they have what they came for */
  routed() { const a = this.rival; if (!a) return; this.rival = null; a.lock = null; a.held = true; this.S.after(2, () => { if (this.S.actors.get(a.id) !== a) return; if (R() < .6) a.do('bow_'); this.S.after(1.6, () => { this.fx.soul(a.p, 50, RED); a.remove() }) }) },

  // ---- the people you meet
  /** what the people here are made of */
  folkLoad(level) { return Object.entries(PEOPLE).filter(([, P]) => P.at(this.save)?.[0] === level).flatMap(([id]) => CAST[id].load).map(n => pak(n)) },
  /** put everyone who is here just now where they stand */
  folkIn() {
    const s = this.save, W = this.W; for (const u of this.folkUses) { const i = W.uses.indexOf(u); if (i >= 0) W.uses.splice(i, 1) } this.folkUses = []; this.rival = null
    for (const [id, P] of Object.entries(PEOPLE)) { const q = P.at(s); if (!q || q[0] !== this.level) continue; const [, x, z, yaw, sits] = q, stone = P.stone?.(s), a = this.S.add(id, id, { p: [x, W.y(x, z), z], yaw, team: 'knight' }), f = s.folk[id] ??= { st: 0, heard: {} }; a.safe = 1e9; if (P.tint) { a.o.tint = P.tint; a.tint() } if (sits || stone) { a.do('sit'); if (a.act) a.act.t = a.act.m.len; a.seated = true }
      if (stone) { a.body.ghost('#8a8f90', .92); a.body.set('uFlash' in a.body.U[0] ? 'uFlash' : 'uDis', a.body.U[0].uFlash?.value ?? 0); f.stone = 1 } a.think = () => { a.p = a.home.slice(); if (!stone) a.look = this.S.me && flat(a, this.S.me) < 7 ? bear(a, this.S.me) : undefined }
      const u = { kind: 'folk', id, p: [x, W.y(x, z), z], r: 2.5, label: () => stone ? `Listen to ${P.n}` : f.st ? `Speak with ${P.n}` : 'Speak' }; W.uses.push(u); this.folkUses.push(u) }
    this.scrawls()
  },
  /** talking to one of them */
  speak(id) {
    const P = PEOPLE[id], s = this.save, f = s.folk[id], a = this.S.actors.get(id); if (!a) return; if (P.stone?.(s)) { this.ui.talk(P.n, 'Only a minute.', [], { more: P.stall ? [['Take what is in the lap', () => this.ui.shop(id)]] : [] }); return } if (a.seated && !P.at(s)[4]) a.seated = false
    if (!f.st) { f.st = 1; this.keep(); let side = .45; this.scene(P.meet.map((say, i) => ({ say, cam: i % 2 && P.meet.length > 2 ? undefined : this.close(a, { side: side = -side }) })), { face: () => a.p, end: () => { this.chat(id); if (P.oath || P.stall) this.ui.toast([['oath', `${P.n} will be at the Forecourt`]].slice(P.at(s)[0] === 'forecourt' ? 0 : 1)) } }); return } this.chat(id)
  },
  chat(id) {
    const P = PEOPLE[id], s = this.save, f = s.folk[id]; if (!P || !this.S.me?.alive) return; const L = P.ask.filter(t => (!t.if || t.if(s)) && !((t.gift || t.foe || t.pay) && f.heard[t.id])), more = []; if (STALLS[id]) more.push([P.stall, () => this.ui.shop(id)]); if (P.oath) more.push([s.oath.id === P.oath ? `Speak of ${OATHS[P.oath].n}` : `Ask about ${OATHS[P.oath].n}`, () => this.ui.oath(P.oath)]); this.ui.talk(P.n, P.greet(s), L.map(t => [t.q, !f.heard[t.id], () => this.putTo(id, t)]), { more })
  },
  putTo(id, t) {
    const P = PEOPLE[id], s = this.save, f = s.folk[id], a = this.S.actors.get(id); this.ui.closeAll(); this.resume(); if (!a) return; let side = .45; const S = t.say.map((say, i) => ({ say, cam: i % 2 ? undefined : this.close(a, { side: side = -side }) }))
    this.scene(S, { face: () => a.p, end: () => { if (f.heard[t.id] && t.gift) return; f.heard[t.id] = 1; for (const k in t.pay || {}) s.goods[k] -= t.pay[k]; if (t.gift) this.loot(t.gift, .4); if (t.to) f.st = t.to; this.keep(); if (t.foe) { this.turnOn(id, t.foe); return } this.S.after(t.gift ? 1.2 : 0, () => this.chat(id)) } })
  },
  /** someone who was a friend a moment ago */
  turnOn(id, k) { const a = this.S.actors.get(id), i = this.folkUses.findIndex(u => u.id === id); if (i >= 0) { const u = this.folkUses.splice(i, 1)[0], j = this.W.uses.indexOf(u); if (j >= 0) this.W.uses.splice(j, 1) } if (a) { this.fx.soul(a.p, 20, GOLD); a.remove() } this.invade(RIVALS[k]) },
  /** what somebody has to sell */
  stall(who) {
    const s = this.save, K = this.K, room = k => GOODS[k].max - this.held(k), row = ([k, x, cost, when = true]) => {
      if (!when) return null; if (k === 'good') { const by = GOODS[x].pack || 1; return { k, x, by, cost: cost * (x === 'fin' ? 1 : 1), off: room(x) < 1, left: `You have ${this.held(x)} of ${GOODS[x].max}`, f: () => { if (x === 'urn') { s.urns++; if (K) K.bombs = s.urns } else s.goods[x] = Math.min(GOODS[x].max, (s.goods[x] || 0) + by) } } } if (k === 'shard') return { k, x, cost, left: `You have ${s.shards}`, f: () => { s.shards++ } }; if (this.owns(k, x)) return null; return { k, x, cost, f: () => this.loot({ [k]: x }) }
    }, of = G => G.map(([t, f]) => [t, f(s).map(row).filter(Boolean)])
    if (who !== 'maren') return { n: PEOPLE[who].n, say: PEOPLE[who].stone?.(s) ? 'The book is open on the lap, at a page about boats.' : '“' + PEOPLE[who].greet(s) + '”', groups: of(STALLS[who].groups) }
    const c = Math.round(420 * 1.22 ** s.bought), remade = { n: 'Be remade', note: 'Take back every level you have bought and spend them again.', cost: 600 + s.lvl * 60, off: s.lvl < 2, f: () => { const o = ORIGINS[s.origin].at; let t = 0; for (let i = 1; i < s.lvl; i++) t += costOf(i); s.tolls += t; s.lvl = 1; s.at = { ...o }; this.redress(true) } }
    return { n: this.her() ? this.known() ? 'Maren' : 'The Oracle' : 'What Maren left', say: this.her() ? '“' + this.oracleLine() + '”' : 'Her satchel is open by the lantern, with a note on top: “Take what you need. Leave what you can. M.”', groups: [...of([['For the road', () => [['good', 'urn', 90], ['good', 'moss', 70], ['good', 'fin', 45], ['good', 'ember', 750, s.done['boss:stag']]]]]), ['For keeps', [{ k: 'shard', x: 1, cost: c, left: 'She asks more each time', f: () => { s.shards++; s.bought++ } }, ...[['arm', 'nacre', 1200], ['arm', 'gutter', 900], ['arm', 'rostrum', 1200], ['arm', 'longbow', 1200], ['arm', 'moonstaff', 1200], ['rite', 'lance', 900], ['rite', 'ward', 1100]].map(row).filter(Boolean), { ...remade, ic: this.ui.big('heart') }]]] }
  },

  // ---- words on the ground
  scrawls() { const s = this.save; if (this.scrawled === this.W) return; this.scrawled = this.W; for (const [, x, z, t] of SCRAWLS.filter(q => q[0] === this.level)) { const y = this.W.y(x, z), m = this.fx.rune([x, y, z]), id = `${this.level}:~${Math.round(x)},${Math.round(z)}`; this.W.root.add(m); this.W.uses.push({ kind: 'scrawl', p: [x, y, z], r: 1.7, label: () => 'Read what is scratched here', f: () => { this.ui.say('“' + t + '”', 4.5); if (!s.done[id]) { s.done[id] = 1; this.deed('find') } } }) } },
}
void Human; void SOULS