// Your hands: keys, mouse, gamepad, and what they do to whoever you are.
import { clamp, lerp, angle } from './vec.js'
import { flat, bear, turnDue, turnOver } from './mind.js'
import { HEFTS } from './sim.js'

export const KEYS = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', light: 'Mouse0', heavy: 'Mouse2', guard: 'ShiftLeft', dodge: 'Space', lock: 'KeyQ', flask: 'KeyR', skill: 'KeyF', parry: 'KeyC', use: 'KeyE', lob: 'KeyG', swap: 'KeyX', kick: 'KeyV', rite: 'Digit1', two: 'Digit2', extra: 'KeyT', extra2: 'KeyZ', emote: 'KeyB', menu: 'Escape', map: 'Tab' }
export const NAMES = { fwd: 'Forward', back: 'Back', left: 'Left', right: 'Right', light: 'Light attack', heavy: 'Heavy attack (hold to charge)', guard: 'Guard', dodge: 'Dodge (hold to run)', lock: 'Lock on', flask: 'Drink flask', skill: 'Weapon skill', parry: 'Parry', use: 'Use', lob: 'Use belt item', swap: 'Swap weapon', kick: 'Kick', rite: 'Sing a rite', two: 'Both hands on the weapon', extra: 'Next belt item (boss move 7)', extra2: 'Next rite (boss move 8)', emote: 'Gesture', menu: 'Menu', map: 'Status' }
export const label = c => c.replace(/^Key|^Digit/, '').replace('Mouse0', 'Left click').replace('Mouse2', 'Right click').replace('Mouse1', 'Middle click').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('Escape', 'Esc')
/** what the same things are called on a gamepad */
export const PADS = { light: 'RB', heavy: 'RT', guard: 'LB', parry: 'LT', dodge: 'B', flask: 'X', use: 'A', skill: 'Y', lock: 'Right stick', swap: 'D-pad right', lob: 'D-pad left', rite: 'LB + Y', two: 'LB + D-pad right', extra: 'D-pad up', extra2: 'D-pad down', emote: 'Left stick', menu: 'Menu', map: 'View' }
const PAD = { light: 5, heavy: 7, guard: 4, parry: 6, dodge: 1, flask: 2, use: 0, skill: 3, lock: 11, swap: 15, lob: 14, extra: 12, extra2: 13, emote: 10, menu: 9, map: 8 }

export class Input {
  constructor(el) {
    this.el = el; this.keys = { ...KEYS }; this.down = {}; this.hit = {}; this.up = {}; this.dx = this.dy = 0; this.active = false; this.pad = null; this.usePad = false; this.sens = 1; this.inv = false; this.wheel = 0; this.any = null
    const set = (c, on, e) => { if (this.any && on) { const f = this.any; this.any = null; f(c); e?.preventDefault(); return } for (const k in this.keys) if (this.keys[k] === c) { if (on && !this.down[k]) this.hit[k] = true; if (!on && this.down[k]) this.up[k] = true; this.down[k] = on } this.usePad = false }
    addEventListener('keydown', e => { if (e.repeat) return; if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (this.active && (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Alt') || e.ctrlKey && !e.code.startsWith('Control'))) e.preventDefault(); set(e.code, true, e) }); addEventListener('keyup', e => set(e.code, false)); addEventListener('mousedown', e => { if (this.active || this.any) set('Mouse' + e.button, true, e) }); addEventListener('mouseup', e => set('Mouse' + e.button, false)); addEventListener('contextmenu', e => { if (this.active) e.preventDefault() }); addEventListener('blur', () => { this.down = {} })
    addEventListener('mousemove', e => { if (document.pointerLockElement && this.active) { this.dx += clamp(e.movementX, -200, 200); this.dy += clamp(e.movementY, -200, 200); this.usePad = false } }); addEventListener('wheel', e => { if (this.active) this.wheel += Math.sign(e.deltaY) }, { passive: true })
  }
  /** the button for something, as printed on whatever is in the player's hands */
  name(k) { return this.usePad && PADS[k] || label(this.keys[k]) }
  grab() { if (!document.pointerLockElement) try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => { try { this.el.requestPointerLock()?.catch?.(() => { }) } catch { } }) } catch { } } free() { if (document.pointerLockElement) document.exitPointerLock() }
  poll(dt) {
    let x = (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0), y = (this.down.fwd ? 1 : 0) - (this.down.back ? 1 : 0), lx = this.dx * .0022 * this.sens, ly = this.dy * .0022 * this.sens; this.dx = this.dy = 0; const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard')
    if (g) { const dz = a => Math.abs(a) < .16 ? 0 : (a - Math.sign(a) * .16) / .84, ax = dz(g.axes[0]), ay = dz(g.axes[1]), rx = dz(g.axes[2]), ry = dz(g.axes[3]); if (ax || ay) { x = ax; y = -ay; this.usePad = true } if (rx || ry) { lx += rx * Math.abs(rx) * 3.4 * dt * this.sens; ly += ry * Math.abs(ry) * 2.4 * dt * this.sens; this.usePad = true } this.pd ??= {}; for (const k in PAD) { const on = g.buttons[PAD[k]]?.pressed || (PAD[k] === 7 || PAD[k] === 6) && g.buttons[PAD[k]]?.value > .4; if (on !== !!this.pd[k]) { this.pd[k] = on; if (on) { this.hit[k] = true; this.usePad = true } else this.up[k] = true; this.down[k] = on } } this.flick = Math.abs(rx) > .7 ? Math.sign(rx) : 0; this.g = g } else this.flick = 0
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } return { x, y, lx, ly: this.inv ? -ly : ly, m: Math.min(1, l) }
  }
  rumble(k, ms = 120) { if (!this.usePad) return; try { this.g?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(k), weakMagnitude: clamp(k * .6) }) } catch { } }
  end() { this.hit = {}; this.up = {}; this.wheel = 0 }
}

/** drive a knight from input */
export function steer(a, K, inp, input, eye, dt) {
  const yaw = eye.yaw, wx = -Math.cos(yaw) * inp.x + Math.sin(yaw) * inp.y, wz = Math.sin(yaw) * inp.x + Math.cos(yaw) * inp.y, mv = inp.m > .1, dir = mv ? Math.atan2(wx, wz) : undefined, d = a.def, H = input.hit; a.wishYaw = mv ? dir : null
  if (H.lock) { if (a.lock) a.lock = null; else { const t = eye.find(a); if (t) a.lock = t.id; else { eye.centre(a) } } }
  a.dodgeT = input.down.dodge ? (a.dodgeT || 0) + dt : 0; if (input.up.dodge && (a.lastDodge || 0) < .24) K.press('roll', { dir }); a.lastDodge = a.dodgeT || (input.up.dodge ? a.lastDodge : 0); if (H.light) K.press('l', { behind: input.down.guard }); if (H.heavy) K.press('h'); if (H.rite || H.skill && input.down.guard) K.press('z'); else if (H.skill) K.press('p'); if (H.parry) K.press('parry'); if (H.guard) { const c = a.sim.clock; a.tapped = c - (a.tapT ?? -9) > .35 ? c : -9; a.tapT = c } if (H.flask) K.press('drink'); if (H.lob) K.press('good'); if (H.kick) K.press('kick')
  a.guard = !!input.down.guard && a.st > 0 && !/bow/.test(a.arm.cls) && (!a.busy() || a.is('guardHit') || a.is('q')); const slow = (a.shield?.slow || 1) * HEFTS.pace[a.heft ?? 1], run = a.dodgeT > .24 && mv && a.st > 0 && !a.guard && !a.busy(); a.runs = run ? (a.runs || 0) + dt : 0; if (run) { a.st = Math.max(0, a.st - 11 * dt); if (a.st <= 0) { a.stT = 1; a.dodgeT = 0 } }
  const sp = (run ? d.sprint : a.guard ? d.walk * 1.25 : a.lock ? 3.5 : lerp(d.walk, d.run, clamp((inp.m - .35) / .55))) * slow * (a.chill > 0 ? .75 : 1); a.want = mv ? [wx / inp.m * sp, wz / inp.m * sp] : [0, 0]
  const act = a.act; if (!a.busy()) { const t = a.target(); if (t && !run) a.turnTo(bear(a, t), dt, 2.4); else if (a.guard && !a.lock) a.turnTo(yaw, dt, 1.6); else if (mv) a.turnTo(dir, dt, 2.3) } else if (act && !act.m.free && act.m.hits && act.t < act.m.hits[0].t[0] - .05 && mv && !a.lock) a.turnTo(dir, dt, .5); const t = a.target(); a.look = t && !a.busy() ? bear(a, t) : undefined
  K.update(dt, { heavy: input.down.heavy })
}
/** drive a boss from input: every button is one of its real moves, each with its own wait */
export function lord(a, inp, input, eye, dt) {
  const yaw = eye.yaw, wx = -Math.cos(yaw) * inp.x + Math.sin(yaw) * inp.y, wz = Math.sin(yaw) * inp.x + Math.cos(yaw) * inp.y, mv = inp.m > .1, k = a.def.kit, H = input.hit; for (const c in a.cd) a.cd[c] -= dt; a.want = [0, 0]; if (!a.alive) return
  // aim at whoever is nearest to where you look
  let b = null, bs = 1e9; for (const y of a.sim.foes(a)) { const l = flat(a, y), an = Math.abs(angle(yaw, bear(a, y))), s = l * (1 + an * 2.2); if (s < bs) { bs = s; b = y } } a.lock = b?.id || null; if ((!a.busy() || a.is('broken')) && turnDue(a)) { turnOver(a); return }
  const btn = { light: 'l', heavy: 'h', parry: 'q', use: 'e', flask: 'r', skill: 'f', extra: 'x', extra2: 'c' }; for (const h in btn) if (H[h]) a.want2 = { b: btn[h], t: .45 }; if (H.dodge && !a.busy() && !(a.cd.dash > 0)) { a.cd.dash = 2.6; const d = mv ? Math.atan2(wx, wz) : a.yaw + Math.PI; if (a.moves.sidestep) a.do('sidestep', { r: angle(a.yaw, d) }); else a.push = [Math.sin(d) * 13, Math.cos(d) * 13] }
  if (a.want2) { a.want2.t -= dt; if (!a.busy()) { let n = k[a.want2.b]; if (Array.isArray(n)) n = n[(a.li = (a.li ?? -1) + 1) % n.length]; const m = a.moves[n]; if (m && !(a.cd[n] > 0) && (m.ph || 1) <= a.phase) { a.cd[n] = COOL[a.want2.b] * (a.phase > 1 ? .8 : 1); if (a.phase > 2 && COOL[a.want2.b] >= 8) a.stormT = .6; a.do(n); a.want2 = null } else if (m && a.want2.t < .3) { a.sim.au.play('no'); if ((m.ph || 1) > a.phase) a.sim.ui?.say(m.ph > 2 ? 'This move wakes near the end.' : 'This move wakes once you are hurt.'); a.want2 = null } } if (a.want2 && a.want2.t <= 0) a.want2 = null }
  a.guard = !!(k.guard && input.down.guard && !a.busy()); const run = input.down.guard && !k.guard || input.down.dodge, sp = a.guard ? a.def.walk : run ? a.def.run : a.def.walk * 1.7; if (mv && !a.busy()) { a.want = [wx / inp.m * sp, wz / inp.m * sp] } if (!a.busy()) { const y = b && flat(a, b) < 16 && Math.abs(angle(yaw, bear(a, b))) < 1 ? bear(a, b) : run && mv ? Math.atan2(wx, wz) : yaw; a.turnTo(y, dt, 1.15) } a.look = b ? bear(a, b) : undefined
}
export const COOL = { l: .5, h: 3.5, q: 7, e: 8, r: 13, f: 9, x: 17, c: 20 }
