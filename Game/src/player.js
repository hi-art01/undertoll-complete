// Your hands and eyes: keys, mouse, gamepad, the camera and locking on to a foe.
import * as T from 'three'
import { v, clamp, lerp, damp, angle } from './vec.js'
import { NO } from './solid.js'
import { flat, bear } from './mind.js'

export const KEYS = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', light: 'Mouse0', heavy: 'Mouse2', guard: 'ShiftLeft', dodge: 'Space', lock: 'KeyQ', flask: 'KeyR', skill: 'KeyF', parry: 'KeyC', use: 'KeyE', lob: 'KeyG', swap: 'KeyX', kick: 'KeyV', extra: 'KeyT', extra2: 'KeyZ', emote: 'KeyB', menu: 'Escape', map: 'Tab' }
export const NAMES = { fwd: 'Forward', back: 'Back', left: 'Left', right: 'Right', light: 'Light attack', heavy: 'Heavy attack (hold to charge)', guard: 'Guard', dodge: 'Dodge (hold to run)', lock: 'Lock on', flask: 'Drink flask', skill: 'Weapon skill', parry: 'Parry', use: 'Use', lob: 'Throw fire urn', swap: 'Swap weapon', kick: 'Kick', extra: 'Boss move 7', extra2: 'Boss move 8', emote: 'Gesture', menu: 'Menu', map: 'Status' }
export const label = c => c.replace(/^Key|^Digit/, '').replace('Mouse0', 'Left click').replace('Mouse2', 'Right click').replace('Mouse1', 'Middle click').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('Escape', 'Esc')
const PAD = { light: 5, heavy: 7, guard: 4, parry: 6, dodge: 1, flask: 2, use: 0, skill: 3, lock: 11, swap: 15, lob: 14, extra: 12, extra2: 13, emote: 10, menu: 9, map: 8 }

export class Input {
  constructor(el) {
    this.el = el; this.keys = { ...KEYS }; this.down = {}; this.hit = {}; this.up = {}; this.dx = this.dy = 0; this.active = false; this.pad = null; this.usePad = false; this.sens = 1; this.inv = false; this.wheel = 0; this.any = null
    const set = (c, on, e) => { if (this.any && on) { const f = this.any; this.any = null; f(c); e?.preventDefault(); return } for (const k in this.keys) if (this.keys[k] === c) { if (on && !this.down[k]) this.hit[k] = true; if (!on && this.down[k]) this.up[k] = true; this.down[k] = on } this.usePad = false }
    addEventListener('keydown', e => { if (e.repeat) return; if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (this.active && (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Alt') || e.ctrlKey && !e.code.startsWith('Control'))) e.preventDefault(); set(e.code, true, e) }); addEventListener('keyup', e => set(e.code, false)); addEventListener('mousedown', e => { if (this.active || this.any) set('Mouse' + e.button, true, e) }); addEventListener('mouseup', e => set('Mouse' + e.button, false)); addEventListener('contextmenu', e => { if (this.active) e.preventDefault() }); addEventListener('blur', () => { this.down = {} })
    addEventListener('mousemove', e => { if (document.pointerLockElement && this.active) { this.dx += clamp(e.movementX, -200, 200); this.dy += clamp(e.movementY, -200, 200); this.usePad = false } }); addEventListener('wheel', e => { if (this.active) this.wheel += Math.sign(e.deltaY) }, { passive: true })
  }
  grab() { if (!document.pointerLockElement) try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => { try { this.el.requestPointerLock()?.catch?.(() => { }) } catch { } }) } catch { } } free() { if (document.pointerLockElement) document.exitPointerLock() }
  poll(dt) {
    let x = (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0), y = (this.down.fwd ? 1 : 0) - (this.down.back ? 1 : 0), lx = this.dx * .0022 * this.sens, ly = this.dy * .0022 * this.sens; this.dx = this.dy = 0; const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard')
    if (g) { const dz = a => Math.abs(a) < .16 ? 0 : (a - Math.sign(a) * .16) / .84, ax = dz(g.axes[0]), ay = dz(g.axes[1]), rx = dz(g.axes[2]), ry = dz(g.axes[3]); if (ax || ay) { x = ax; y = -ay; this.usePad = true } if (rx || ry) { lx += rx * Math.abs(rx) * 3.4 * dt * this.sens; ly += ry * Math.abs(ry) * 2.4 * dt * this.sens; this.usePad = true } this.pd ??= {}; for (const k in PAD) { const on = g.buttons[PAD[k]]?.pressed || (PAD[k] === 7 || PAD[k] === 6) && g.buttons[PAD[k]]?.value > .4; if (on !== !!this.pd[k]) { this.pd[k] = on; if (on) { this.hit[k] = true; this.usePad = true } else this.up[k] = true; this.down[k] = on } } this.flick = Math.abs(rx) > .7 ? Math.sign(rx) : 0; this.g = g } else this.flick = 0
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } return { x, y, lx, ly: this.inv ? -ly : ly, m: Math.min(1, l) }
  }
  rumble(k, ms = 120) { if (!this.usePad) return; try { this.g?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(k), weakMagnitude: clamp(k * .6) }) } catch { } }
  end() { this.hit = {}; this.up = {}; this.wheel = 0 }
}

export class Eye {
  constructor(E, S) { this.E = E; this.S = S; this.yaw = 0; this.pitch = .16; this.d = 3.8; this.piv = [0, 1.6, 0]; this.fov = 58; this.lockT = 0; this.flickT = 0; this.side = .28; this.cut = null }
  snap(a) { this.piv = v.add(a.p, [0, 1.5, 0]); this.yaw = a.yaw; this.pitch = .16; this.dd = null }
  /** best foe to fix on, optionally to one side of the current one */
  find(a, side = 0) { let b = null, bs = 1e9; const cur = this.S.actors.get(a.lock); for (const y of this.S.foes(a)) { if (y === cur && side || y.asleep || y.gone) continue; const d = flat(a, y); if (d > (y.def.boss ? 45 : 24)) continue; const an = angle(this.yaw, bear(a, y)); if (side && Math.sign(-an) !== side) continue; if (!side && Math.abs(an) > 1.3 && d > 5) continue; const s = d * (1 + Math.abs(an) * 1.6); if (s < bs && this.S.solid.ray(v.add(a.p, [0, 1.6, 0]), y.mid(), 0, true) > .9) { bs = s; b = y } } return b }
  update(dt, a, inp, input) {
    if (this.cut) { this.cut.t += dt; const c = this.cut, k = clamp(c.t / c.len); c.f(k, this.E.cam); if (c.t >= c.len) { this.cut = null; c.end?.() } return } const big = a.def.boss ? a.def.h / 1.9 : 1, t = a.target(); if (t && (!t.alive || t.gone || flat(a, t) > 55)) { a.lock = null; if (a.alive && !t.alive) { const n = this.find(a); if (n && n.awake) a.lock = n.id } }
    const L = a.lock ? this.S.actors.get(a.lock) : null; this.flickT -= dt; if (L && !a.bossy) { const want = bear(a, L), th = L.aim(), h = th[1] - (a.p[1] + 1.5), d = Math.max(2.5, flat(a, L)); this.yaw += angle(this.yaw, want) * (1 - Math.exp(-7.5 * dt)); const p = clamp(.20 - Math.atan2(h * .55, d) * .75, -.42, .55); this.pitch = damp(this.pitch, p, 5, dt); const f = input.flick || (Math.abs(inp.lx) > .055 ? Math.sign(inp.lx) : 0) || Math.sign(input.wheel); if (f && this.flickT <= 0) { const n = this.find(a, f); if (n) { a.lock = n.id; this.flickT = .35; this.S.au.play('ui') } } } else { this.yaw -= inp.lx; this.pitch = clamp(this.pitch + inp.ly, -.75, 1.15); if (inp.m > .3 && !inp.lx && a.alive && !input.down.guard) { const s = Math.sin(angle(this.yaw, Math.atan2(a.v[0], a.v[1]))); this.yaw += s * .55 * dt * (input.usePad ? 1.6 : .5) } }
    const hgt = a.bossy ? a.def.h * .62 : 1.52 + (a.is('sit') ? -.4 : 0), tgt = v.add(a.p, [0, hgt + (a.lift || 0) * .7, 0]); this.piv[0] = damp(this.piv[0], tgt[0], 15, dt); this.piv[2] = damp(this.piv[2], tgt[2], 15, dt); this.piv[1] = damp(this.piv[1], tgt[1], 7, dt)
    const near = L ? flat(a, L) : 99, want = (a.bossy ? 2.6 + a.def.h * 1.35 : L?.def.huge ? 6.4 : L?.def.boss ? 4.5 : 3.7) * (this.zoom || 1), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), dir = [-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp], sd = a.bossy ? 0 : this.side, piv = v.add(this.piv, [-Math.cos(this.yaw) * sd, 0, Math.sin(this.yaw) * sd]); let k = this.S.solid.ray(piv, v.mad(piv, dir, want + .3), .22, false) * (want + .3) - .3; k = clamp(k, .55, want); this.dd = this.dd === null || this.dd === undefined ? k : k < this.dd ? damp(this.dd, k, 30, dt) : damp(this.dd, k, 4, dt); const p = v.mad(piv, dir, this.dd), f = this.S.solid.floor(p[0], p[2]); if (f !== NO && p[1] < f + .22) p[1] = f + .22
    const c = this.E.cam; c.position.set(...p); const look = L && !a.bossy ? v.mix(v.mad(piv, dir, -4), v.add(L.aim(), [0, 0, 0]), .10) : v.mad(piv, dir, -4); c.up.set(0, 1, 0); c.lookAt(...look); this.fov = damp(this.fov, 58 + (a.runs > .3 ? 5 : 0) + (a.act?.n === 'riposte' ? -9 : 0), 5, dt); if (Math.abs(c.fov - this.fov) > .02) { c.fov = this.fov; c.updateProjectionMatrix() } a.body.sees = this.dd; a.body.root.visible = !a.gone && a.dis < .99 && this.dd > .75 * big
    for (const y of this.S.actors.values()) if (y !== a) { const dy = p[1] - y.p[1] - (y.lift || 0); y.hide = !y.def.huge && Math.hypot(p[0] - y.p[0], p[2] - y.p[2]) < y.r + .32 && dy < y.def.h + .2 }
    this.S.au.ear.p = p; this.S.au.ear.yaw = this.yaw + Math.PI
  }
  /** a short directed shot; f gets progress and the camera */
  play(len, f, end) { this.cut = { t: 0, len, f, end } }
}

/** drive a knight from input */
export function steer(a, K, inp, input, eye, dt) {
  const yaw = eye.yaw, wx = -Math.cos(yaw) * inp.x + Math.sin(yaw) * inp.y, wz = Math.sin(yaw) * inp.x + Math.cos(yaw) * inp.y, mv = inp.m > .1, dir = mv ? Math.atan2(wx, wz) : undefined, d = a.def, H = input.hit; a.wishYaw = mv ? dir : null
  if (H.lock) { if (a.lock) a.lock = null; else { const t = eye.find(a); if (t) a.lock = t.id; else { eye.yaw = a.yaw; eye.pitch = .16 } } }
  a.dodgeT = input.down.dodge ? (a.dodgeT || 0) + dt : 0; if (input.up.dodge && (a.lastDodge || 0) < .24) K.press('roll', { dir }); a.lastDodge = a.dodgeT || (input.up.dodge ? a.lastDodge : 0); if (H.light) K.press('l'); if (H.heavy) K.press('h'); if (H.skill) K.press('p'); if (H.parry) K.press('parry'); if (H.flask) K.press('drink'); if (H.lob) K.press('lob'); if (H.kick) K.press('kick')
  a.guard = !!input.down.guard && a.st > 0 && !/bow/.test(a.arm.cls) && (!a.busy() || a.is('guardHit')); const slow = a.shield?.slow || 1, run = a.dodgeT > .24 && mv && a.st > 0 && !a.guard && !a.busy(); a.runs = run ? (a.runs || 0) + dt : 0; if (run) { a.st = Math.max(0, a.st - 11 * dt); if (a.st <= 0) { a.stT = 1; a.dodgeT = 0 } }
  const sp = (run ? d.sprint : a.guard ? d.walk * 1.25 : a.lock ? 3.5 : lerp(d.walk, d.run, clamp((inp.m - .35) / .55))) * slow * (a.chill > 0 ? .75 : 1); a.want = mv ? [wx / inp.m * sp, wz / inp.m * sp] : [0, 0]
  const act = a.act; if (!a.busy()) { const t = a.target(); if (t && !run) a.turnTo(bear(a, t), dt, 2.4); else if (a.guard && !a.lock) a.turnTo(yaw, dt, 1.6); else if (mv) a.turnTo(dir, dt, 2.3) } else if (act && !act.m.free && act.m.hits && act.t < act.m.hits[0].t[0] - .05 && mv && !a.lock) a.turnTo(dir, dt, .5); const t = a.target(); a.look = t && !a.busy() ? bear(a, t) : undefined
  K.update(dt, { heavy: input.down.heavy })
}
/** drive a boss from input: every button is one of its real moves, each with its own wait */
export function lord(a, inp, input, eye, dt) {
  const yaw = eye.yaw, wx = -Math.cos(yaw) * inp.x + Math.sin(yaw) * inp.y, wz = Math.sin(yaw) * inp.x + Math.cos(yaw) * inp.y, mv = inp.m > .1, k = a.def.kit, H = input.hit; for (const c in a.cd) a.cd[c] -= dt; a.want = [0, 0]; if (!a.alive) return
  // aim at whoever is nearest to where you look
  let b = null, bs = 1e9; for (const y of a.sim.foes(a)) { const l = flat(a, y), an = Math.abs(angle(yaw, bear(a, y))), s = l * (1 + an * 2.2); if (s < bs) { bs = s; b = y } } a.lock = b?.id || null; if (a.phase === 1 && a.hp < a.mhp * .5 && !a.busy()) { a.phase = 2; a.haste = 1.1; a.poi = a.mpoi; a.do(a.moves.rage ? 'rage' : 'roar'); a.safe = .6; a.sim.tell('phase', { id: a.id, n: 2 }); return }
  const btn = { light: 'l', heavy: 'h', parry: 'q', use: 'e', flask: 'r', skill: 'f', extra: 'x', extra2: 'c' }; for (const h in btn) if (H[h]) a.want2 = { b: btn[h], t: .45 }; if (H.dodge && !a.busy() && !(a.cd.dash > 0)) { a.cd.dash = 2.6; const d = mv ? Math.atan2(wx, wz) : a.yaw + Math.PI; if (a.moves.sidestep) a.do('sidestep', { r: angle(a.yaw, d) }); else a.push = [Math.sin(d) * 13, Math.cos(d) * 13] }
  if (a.want2) { a.want2.t -= dt; if (!a.busy()) { let n = k[a.want2.b]; if (Array.isArray(n)) n = n[(a.li = (a.li ?? -1) + 1) % n.length]; const m = a.moves[n]; if (m && !(a.cd[n] > 0) && (m.ph || 1) <= a.phase) { a.cd[n] = COOL[a.want2.b] * (a.phase > 1 ? .8 : 1); a.do(n); a.want2 = null } else if (m && a.want2.t < .3) { a.sim.au.play('no'); if ((m.ph || 1) > a.phase) a.sim.ui?.say('This move wakes at half health.'); a.want2 = null } } if (a.want2 && a.want2.t <= 0) a.want2 = null }
  a.guard = !!(k.guard && input.down.guard && !a.busy()); const run = input.down.guard && !k.guard || input.down.dodge, sp = a.guard ? a.def.walk : run ? a.def.run : a.def.walk * 1.7; if (mv && !a.busy()) { a.want = [wx / inp.m * sp, wz / inp.m * sp] } if (!a.busy()) { const y = b && flat(a, b) < 16 && Math.abs(angle(yaw, bear(a, b))) < 1 ? bear(a, b) : run && mv ? Math.atan2(wx, wz) : yaw; a.turnTo(y, dt, 1.15) } a.look = b ? bear(a, b) : undefined
}
export const COOL = { l: .5, h: 3.5, q: 7, e: 8, r: 13, f: 9, x: 17, c: 20 }
