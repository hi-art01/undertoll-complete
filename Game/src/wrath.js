// What the greater ones keep back: the moves they only show as a fight turns, and what each turn looks like.
import * as M from './moves.js'

// ---- words moves are written in
export const X = (st, n, parts, o) => M.combo(st, n, parts, o), U = (st, n, base, o) => M.custom(st, n, base, o)
export const quake = (t, r, mv = .8, o = {}) => ({ t, do: 'quake', r, mv, ...o }), bolt = (t, kind, o = {}) => ({ t, do: 'bolt', kind, ...o }), zone = (t, kind, o = {}) => ({ t, do: 'zone', kind, ...o }), nova = (t, kind, o = {}) => ({ t, do: 'nova', kind, ...o }), warp = (t, to, o = {}) => ({ t, do: 'warp', to, ...o })
/** a standing ray that sweeps: arms, a0 to a1 degrees, wait before it bites */
export const beam = (t, kind, o = {}) => ({ t, do: 'beam', kind, arms: 1, a0: 0, a1: 0, wait: .7, dur: 2, r: .34, len: 26, mv: .6, ...o })
/** everything nearby is dragged in */
export const vortex = (t, kind, o = {}) => ({ t, do: 'vortex', kind, dur: 2, r: 15, pull: 3.6, ...o })
/** lines drawn through the air that part a moment later */
export const rift = (t, kind, o = {}) => ({ t, do: 'rift', kind, n: 5, len: 11, r: .55, delay: .9, gap: .13, mv: .9, ...o })
export const rays = (t, kind, arms, n, o = {}) => zone(t, kind, { at: 'rays', arms, n, line: 2.2, r: 1.2, delay: .55, gap: .14, mv: .9, ...o }), fan = (t, kind, arms, n, o = {}) => zone(t, kind, { at: 'fan', arms, n, spread: 56, line: 1.9, r: 1.15, delay: .22, gap: .10, mv: .8, ...o }), rings = (t, kind, list, o = {}) => zone(t, kind, { at: 'rings', rings: list, r: 1.5, delay: .7, gap: .4, mv: 1, ...o })
const HOLY = '#ffe0a0', FIRE = '#ff8a30', TEAL = '#46ffe0', ICE = '#9fe0ff', ROSE = '#ffd8f0'
/** down on one knee, then back up as something worse. what breaks out of them comes at 2.1 seconds */
export const rouse = (st, n, ev, o = {}) => ({ ...U(st, n, 'rouse'), turnover: 1, ev, ...o })

export const WRATH = {
  stag: { edge: 'holy', at: [.66, .32], lines: ['The oath takes light.', 'It will not lie down. It swore.'], storm: { every: 3.4, e: zone(0, 'light', { at: 'target', n: 2, r: 1.5, delay: 1.0, spread: 3.4, mv: .8 }) },
    moves: st => ({
      a3: X(st, 'a3', [['bash', 1.2, .58, { mv: .6, poi: 50 }], ['reap', 1.25, .58], ['crash', 1.2, undefined, { mv: 1.6, knock: 1 }]], { ev: m => [quake(m.quakes[0], 3, .8, { c: HOLY })], cd: 6 }),
      oath: { ...U(st, 'oath', 'plant'), ph: 2, cd: 13, ev: [quake(.80, 2.6, .8, { c: HOLY }), rays(.86, 'light', 6, 4)] },
      gallop: { ...U(st, 'gallop', 'charge'), ghost: 1, ph: 2, cd: 9, hits: [{ t: [.55, 1.25], body: 1, mv: 1.4, knock: 1, rad: .5, poi: 60 }], next: 'leap' },
      halo: { ...U(st, 'halo', 'castAll'), ph: 3, cd: 17, ev: [rings(1.35, 'light', [10, 7.4, 4.8, 2.2], { gap: .46 }), nova(3.2, 'light', { r: 8, mv: .7 })], len: 3.6, can: 3.3 },
      turn2: rouse(st, 'turn2', [quake(2.08, 3, .8, { c: HOLY }), nova(2.12, 'light', { r: 12, mv: .7 })]), turn3: rouse(st, 'turn3', [quake(2.08, 3.4, .9, { c: HOLY }), nova(2.12, 'light', { r: 14, mv: .7 }), rays(2.2, 'light', 8, 4)]),
    }), ai: { a3: [0, 3.2, 2.5, 5], oath: [0, 12, 2.5, 13], gallop: [5, 15, 3.5, 9], halo: [0, 14, 3, 17] }, links: { a1: ['a2', 'a3'], a2: ['a1', 'leap'], charge: ['a3', 'charge'], leap: ['a2'], a3: ['light'] }, kit: { f: 'a3', x: 'oath', c: 'halo' }, names: { a3: 'Antler & Hoof', oath: 'Spokes of Light', gallop: 'March Unending', halo: 'Closing Halo' } },
  reaver: { edge: 'fire', at: [.64, .30], lines: ['The Reaver laughs, and the road catches.', 'Nothing left in it but the fire.'], storm: { every: 3.8, e: zone(0, 'fire', { at: 'target', n: 2, r: 1.4, delay: .95, spread: 3.2, dur: 1.6, mv: .6 }) },
    moves: st => ({
      a3: X(st, 'a3', [['reap', 1.15, .58], ['whirl', 1.1, .72, { mv: 1.1 }], ['crash', 1.12, undefined, { mv: 1.6, knock: 1 }]], { ev: m => [quake(m.quakes[0], 3, .8, { c: FIRE })], cd: 6 }),
      road: X(st, 'road', [['crash', 1.28, undefined, { mv: 1.6, knock: 1 }]], { ev: m => [quake(m.quakes[0], 2.6, .8, { c: FIRE }), fan(m.quakes[0] + .04, 'fire', 3, 6, { dur: 2, spread: 48 })], cd: 9, ph: 2 }),
      frenzy: X(st, 'frenzy', [['slashA', .95, .56, { mv: .7 }], ['slashB', .85, .50, { mv: .7 }], ['slashA', .85, .56, { mv: .7 }], ['slashB', .85, .50, { mv: .7 }], ['whirl', .95, .72, { mv: 1 }], ['crash', 1.1, undefined, { mv: 1.6, knock: 1 }]], { ev: m => [quake(m.quakes[0], 3.4, .9, { c: FIRE }), rays(m.quakes[0] + .05, 'fire', 7, 3, { dur: 1.4, delay: .3 })], ghost: 1, cd: 14, ph: 3 }),
      turn2: rouse(st, 'turn2', [quake(2.08, 3, .8, { c: FIRE }), nova(2.12, 'fire', { r: 11, mv: .7 }), { t: 1.5, do: 'buff', k: 1.12, dur: 18 }]), turn3: rouse(st, 'turn3', [quake(2.08, 3.6, .9, { c: FIRE }), nova(2.12, 'fire', { r: 14, mv: .7 }), rays(2.2, 'fire', 8, 4, { dur: 2 }), { t: 1.5, do: 'buff', k: 1.12, dur: 60 }]),
    }), ai: { a3: [0, 3.6, 2.5, 5], road: [2, 14, 3, 9], frenzy: [0, 4, 3.5, 14] }, links: { a1: ['a2', 'leap'], a2: ['a1', 'a3'], dash: ['a1', 'a2'], leap: ['a2', 'road'], a3: ['toss', 'dash'], road: ['leap', 'dash'] }, kit: { x: 'road', c: 'frenzy' }, names: { a3: 'Hamstring', road: 'Ember Road', frenzy: 'Red Harvest' } },
  colossus: { at: [.64, .30], lines: ['The mountain remembers how to be angry.', 'Every grave it ever swallowed answers.'], storm: { every: 3.4, e: zone(0, 'bone', { at: 'target', n: 2, r: 1.5, delay: 1.0, spread: 3.5, mv: .8 }) },
    moves: st => ({
      drag: X(st, 'drag', [['gsUp', 1.5, .86, { mv: 1.2, knock: 1 }], ['gsC', 1.4, undefined, { mv: 1.5, knock: 1 }]], { ev: m => [fan(m.hits[0].t[0] + .06, 'bone', 3, 4, { r: 1.3, line: 2.3, delay: .15, spread: 60 }), quake(m.quakes[0], 5, .9)], cd: 9 }),
      tomb: { ...U(st, 'tomb', 'plant'), slow: 1.2, ph: 2, cd: 13, ev: [quake(.80, 4.6, 1), rings(.90, 'bone', [4.2, 7, 9.8, 12.6], { r: 1.55, delay: .45, gap: .30, fill: .85 })] },
      avalanche: X(st, 'avalanche', [['crash', 1.5, .90, { mv: 1.4, knock: 1 }], ['crash', 1.35, .90, { mv: 1.4, knock: 1 }], ['crash', 1.55, undefined, { mv: 1.8, knock: 1 }]], { ev: m => [quake(m.quakes[0], 5, .9), quake(m.quakes[1], 5, .9), quake(m.quakes[2], 6.5, 1.2), nova(m.quakes[2] + .04, 'dust', { r: 16, mv: .8 }), rays(m.quakes[2] + .1, 'bone', 8, 4, { r: 1.3, line: 2.5 })], cd: 15, ph: 3 }),
      turn2: rouse(st, 'turn2', [quake(2.08, 6, .9), nova(2.12, 'dust', { r: 14, mv: .6 })]), turn3: rouse(st, 'turn3', [quake(2.08, 7, 1), nova(2.12, 'dust', { r: 18, mv: .6 }), rings(2.2, 'bone', [5, 8.5, 12], { r: 1.6, delay: .5, gap: .34 })]),
    }), ai: { drag: [2, 8, 2.5, 9], tomb: [0, 14, 2.5, 13], avalanche: [0, 8, 3, 15] }, links: { a1: ['a2', 'stomp'], a2: ['a1', 'drag'], stomp: ['a2', 'spin'], leap: ['a1'], drag: ['spin'] }, kit: { x: 'tomb', c: 'avalanche' }, names: { drag: 'Turned Earth', tomb: 'Ring of Graves', avalanche: 'Avalanche' } },
  regent: { edge: 'fire', at: [.64, .30], lines: ['The last flame is offered a throne.', 'Ash, and the shape of a king inside it.'], storm: { every: 3.6, e: zone(0, 'fire', { at: 'target', n: 3, r: 1.3, delay: 1.0, spread: 4, dur: 1.4, mv: .6 }) },
    moves: st => ({
      a4: X(st, 'a4', [['lunge', 1.2, .68, { mv: 1.2, reach: 1.5 }], ['whirl', 1.1, .72, { mv: 1.1 }], ['crash', 1.15, undefined, { mv: 1.6, knock: 1 }]], { ev: m => [quake(m.quakes[0], 3.2, .9, { c: FIRE }), fan(m.quakes[0] + .05, 'fire', 3, 4, { dur: 1.4 })], ghost: 1, cd: 8, ph: 2 }),
      pyre: { ...U(st, 'pyre', 'plant'), ph: 2, cd: 13, ev: [quake(.80, 3, .9, { c: FIRE }), rays(.86, 'fire', 8, 4, { dur: 1.6, delay: .5 }), rays(1.5, 'fire', 8, 4, { dur: 1.6, delay: .7, turn: 22.5 })] },
      brand: X(st, 'brand', [['slashA', 1.15, .60], ['slashB', 1.05, .56], ['spin', 1.15, undefined, { mv: 1.4 }]], { ev: m => m.hits.map((h, i) => bolt(h.t[0] + .05, 'wave', { n: i < 2 ? 3 : 8, spread: i < 2 ? 46 : 360, sp: 14, mv: .7 })), cd: 11, ph: 3 }),
      turn2: rouse(st, 'turn2', [quake(2.08, 3.4, .8, { c: FIRE }), nova(2.12, 'fire', { r: 12, mv: .7 })]), turn3: rouse(st, 'turn3', [quake(2.08, 4, .9, { c: FIRE }), nova(2.12, 'fire', { r: 15, mv: .7 }), nova(2.6, 'fire', { r: 15, mv: .7 })]),
    }), ai: { a4: [2, 8, 3.5, 8], pyre: [0, 10, 2.5, 13], brand: [0, 9, 3, 11] }, links: { a1: ['a3', 'a2'], a2: ['a1', 'wave'], a3: ['a2', 'plant'], wave: ['a2', 'leap'], leap: ['a3', 'brand'] }, kit: { x: 'pyre', c: 'brand' }, names: { a4: 'Three Decrees', pyre: 'Wheel of the Pyre', brand: 'Brand of Kings' } },
  cantor: { edge: 'holy', at: [.62, .30], lines: ['The hymn turns to its second verse.', 'It is singing for you now.'], storm: { every: 3.6, e: zone(0, 'light', { at: 'target', n: 2, r: 1.4, delay: 1.05, spread: 3.4, mv: .8 }) },
    moves: st => ({
      a3: X(st, 'a3', [['reap', 1.2, .58], ['spin', 1.05, .80, { mv: 1.1 }], ['whirl', 1.1, undefined, { mv: 1.3, knock: 1 }]], { ghost: 1, cd: 7, ph: 2 }),
      dirge: { ...U(st, 'dirge', 'castAll'), len: 4.6, can: 4.3, ph: 2, cd: 15, ev: [beam(1.0, 'light', { arms: 2, a0: 30, a1: 165, dur: 2.3, wait: .9, mv: .7 })] },
      requiem: { ...U(st, 'requiem', 'castAll'), ph: 3, cd: 17, ev: [rings(1.35, 'light', [9.5, 7, 4.5, 2], { gap: .42 }), bolt(1.5, 'light', { n: 7, spread: 200, sp: 6.5, home: 2.1, mv: .5 })] },
      turn2: rouse(st, 'turn2', [nova(2.12, 'light', { r: 12, mv: .7 })]), turn3: rouse(st, 'turn3', [nova(2.12, 'light', { r: 14, mv: .7 }), bolt(2.3, 'light', { n: 8, spread: 360, sp: 6, home: 2, mv: .5 })]),
    }), ai: { a3: [0, 3.6, 3, 7], dirge: [3, 14, 2.5, 15], requiem: [0, 16, 3, 17] }, links: { a1: ['a2', 'slip'], a2: ['choir'], choir: ['slip', 'toss'], a3: ['slip'] }, kit: { x: 'dirge', c: 'requiem' }, names: { a3: 'Second Verse', dirge: 'Dirge', requiem: 'Requiem' } },
  seraph: { edge: 'holy', at: [.66, .33], lines: ['She opens the rest of her wings.', 'The last star decides to fall.'], storm: { every: 3.0, e: rift(0, 'light', { n: 2, delay: 1.0, gap: .25, mv: .8 }) },
    moves: st => { const tw = m => ({ ...m, hits: m.hits.flatMap(h => [h, { ...h, off: 1, mv: (h.mv || 1) * .7 }]) }); return {
      a3: tw(X(st, 'a3', [['lunge', 1.05, .66, { mv: 1.1, reach: 1.7 }], ['whirl', .95, .70], ['reap', .95, .58], ['crash', 1.05, undefined, { mv: 1.5, knock: 1 }]], { ev: m => [quake(m.quakes[0], 3, .8, { c: ROSE })], ghost: 1, cd: 9, ph: 2 })),
      shear: { ...U(st, 'shear', 'castR'), ph: 2, cd: 9, ghost: 1, ev: [rift(.42, 'light', { n: 7 })], next: 'a2' },
      prism: { ...U(st, 'prism', 'castAll'), len: 4.8, can: 4.4, ph: 2, cd: 16, fly: 1, lift: [[.1, 0], [.9, 2.8], [4.0, 2.8], [4.5, 0]], ev: [beam(1.0, 'light', { arms: 3, a0: 0, a1: 130, dur: 2.4, wait: .9, mv: .7, flat: 7 })] },
      nocturne: { ...U(st, 'nocturne', 'castAll'), len: 5.0, can: 4.6, ph: 3, cd: 21, fly: 1, lift: [[.1, 0], [.9, 4], [3.9, 4], [4.4, 0]], ev: [rift(1.2, 'light', { n: 8, gap: .16 }), bolt(2.0, 'feather', { n: 9, spread: 80, sp: 16, mv: .5, above: 1 }), bolt(2.5, 'feather', { n: 9, spread: 80, sp: 16, mv: .5, above: 1 }), rift(3.0, 'light', { n: 6, gap: .10 }), quake(4.38, 4, 1, { c: ROSE }), nova(4.42, 'light', { r: 14, mv: .8 })] },
      turn2: rouse(st, 'turn2', [nova(2.12, 'light', { r: 12, mv: .7 })], { fly: 1 }), turn3: rouse(st, 'turn3', [nova(2.12, 'light', { r: 14, mv: .7 }), rift(2.3, 'light', { n: 8 })], { fly: 1 }),
    } }, ai: { a3: [1, 8, 3.5, 9], shear: [3, 16, 3, 9], prism: [3, 14, 2.5, 16], nocturne: [0, 18, 3, 21] }, links: { a1: ['flurry', 'slip'], a2: ['a1', 'slip'], flurry: ['a2', 'dive'], dive: ['a1', 'a3'], a3: ['slip', 'shear'], slip: ['flurry'] }, kit: { c: 'nocturne' }, names: { a3: 'Falling Quartet', shear: 'Shear', prism: 'Prism', nocturne: 'Nocturne' } },
  sovereign: { edge: 'fire', at: [.68, .34], lines: ['The crown takes light again.', 'He will burn the sky before he kneels.'], storm: { every: 4.2, e: zone(0, 'meteor', { at: 'target', n: 1, r: 1.9, delay: 1.35, mv: 1.1, dur: 1.4 }) },
    moves: st => ({
      a3: X(st, 'a3', [['rise', 1.25, .60, { mv: 1.1 }], ['whirl', 1.12, .72, { mv: 1.1 }], ['crash', 1.2, undefined, { mv: 1.7, knock: 1 }]], { ev: m => [quake(m.quakes[0], 3.4, .9, { c: FIRE }), fan(m.quakes[0] + .05, 'fire', 5, 4, { dur: 1.6, spread: 110 })], cd: 8, ph: 2 }),
      sunder: { ...U(st, 'sunder', 'castL'), slow: 1, len: 4.4, can: 4.1, ph: 2, cd: 15, ev: [beam(.42, 'fire', { arms: 1, from: 'L', a0: -70, a1: 70, wait: .9, dur: 1.7, r: .5, mv: .9 })], hang: .60 },
      crown: { ...U(st, 'crown', 'plant'), len: 3.0, can: 2.6, hang: 1.2, ph: 3, cd: 18, ev: [quake(.80, 4, 1, { c: FIRE }), rings(.86, 'fire', [3.4, 6.2, 9, 11.8], { delay: .45, gap: .28, dur: .6 }), rings(2.2, 'fire', [10.4, 7.6, 4.8, 2], { delay: .7, gap: .28, dur: .6 })] },
      turn2: rouse(st, 'turn2', [quake(2.08, 4, .9, { c: FIRE }), nova(2.12, 'fire', { r: 13, mv: .7 })]), turn3: rouse(st, 'turn3', [quake(2.08, 4.4, .9, { c: FIRE }), nova(2.12, 'fire', { r: 16, mv: .7 }), rays(2.25, 'fire', 10, 5, { dur: 1.6 })]),
    }), ai: { a3: [0, 4.2, 3, 8], sunder: [3, 16, 2.5, 15], crown: [0, 13, 3, 18] }, links: { a1: ['a2', 'thrust'], a2: ['a1', 'plant'], thrust: ['a2', 'a3'], wave: ['thrust', 'leap'], leap: ['a1', 'a3'], a3: ['souls'] }, kit: {}, names: { a3: 'Unbowed', sunder: 'Lantern\'s Glare', crown: 'Coronation' } },
  witch: { at: [.66, .32], lines: ['"Which of us did you come for?"', '"All of us, then."'], storm: { every: 3.2, e: rift(0, 'void', { n: 2, delay: 1.05, gap: .2, mv: .8 }) },
    moves: st => ({
      cross: { ...U(st, 'cross', 'castAll'), len: 5.0, can: 4.6, ph: 2, cd: 16, ev: [beam(.95, 'void', { arms: 4, a0: 20, a1: 150, dur: 2.8, wait: .9, mv: .65 })] },
      stitch: { ...U(st, 'stitch', 'castR'), ph: 2, cd: 8, ev: [rift(.42, 'void', { n: 6 })], next: 'a1b' },
      eclipse: { ...U(st, 'eclipse', 'castAll'), len: 4.6, can: 4.2, ph: 3, cd: 20, ev: [vortex(.8, 'void', { dur: 2.5, pull: 3.4 }), rings(1.35, 'void', [10, 7.4, 4.8, 2.2], { gap: .42, delay: .8 }), nova(3.5, 'void', { r: 13, mv: .8 })] },
      turn2: rouse(st, 'turn2', [nova(2.12, 'void', { r: 11, mv: .7 }), bolt(2.3, 'orb', { n: 6, spread: 360, sp: 5, home: 1.7, mv: .8, life: 5 })]), turn3: rouse(st, 'turn3', [nova(2.12, 'void', { r: 14, mv: .7 }), rift(2.3, 'void', { n: 8 })]),
    }), ai: { cross: [0, 14, 2.5, 16], stitch: [3, 22, 3, 8], eclipse: [0, 16, 3, 20] }, links: { a1b: ['stitch', 'orbs'], slip: ['a1', 'star'], spin: ['slip'], orbs: ['rain'] }, kit: { c: 'cross' }, names: { cross: 'Crossed Out', stitch: 'Loose Stitches', eclipse: 'The Wrong Moon' } },
  warden: { edge: 'storm', at: [.68, .35], lines: ['The bell is struck from the inside.', 'The deep has come up to listen.'], storm: { every: 5.4, e: zone(0, 'toll', { at: 'target', n: 2, r: 1.7, delay: 1.05, spread: 4, mv: .9 }) },
    moves: st => ({
      undertow: { ...U(st, 'undertow', 'castAll'), slow: 1.15, len: 3.3, can: 3.0, ph: 2, cd: 14, ev: [vortex(.7, 'toll', { dur: 2.2, pull: 4.2, r: 18 }), nova(3.0, 'toll', { r: 9, mv: 1.0, bell: 1 })], next: 'slam' },
      spokes: X(st, 'spokes', [['crash', 1.6, undefined, { mv: 1.9, knock: 1 }]], { ev: m => [quake(m.quakes[0], 5, 1, { c: TEAL }), rays(m.quakes[0] + .06, 'toll', 6, 5, { r: 1.4, line: 2.5 })], cd: 11, ph: 2 }),
      maelstrom: X(st, 'maelstrom', [['spin', 1.55, .80, { mv: 1.2, knock: 1 }], ['spin', 1.25, .80, { mv: 1.2, knock: 1 }], ['spin', 1.25, .80, { mv: 1.2, knock: 1 }], ['crash', 1.6, undefined, { mv: 2, knock: 1 }]], { ev: m => [vortex(.3, 'toll', { dur: 3.0, pull: 3.0, r: 16 }), quake(m.quakes[0], 7, 1.2, { c: TEAL }), nova(m.quakes[0] + .04, 'toll', { r: 18, mv: .9, bell: 1 })], cd: 18, ph: 3 }),
      turn2: rouse(st, 'turn2', [quake(2.08, 6, .9, { c: TEAL }), nova(2.12, 'toll', { r: 16, mv: .7, bell: 1 })]), turn3: rouse(st, 'turn3', [quake(2.08, 7, 1, { c: TEAL }), nova(2.12, 'toll', { r: 20, mv: .7, bell: 1 }), nova(2.7, 'toll', { r: 20, mv: .7, bell: 1 }), rays(2.3, 'toll', 8, 5, { r: 1.5, line: 2.6 })]),
    }), ai: { undertow: [4, 18, 2.5, 18], spokes: [0, 12, 2.5, 14], maelstrom: [0, 9, 3, 20] }, links: { a1: ['a2'], a2: ['sweep'], sweep: ['slam'] }, kit: {}, names: { undertow: 'Undertow', spokes: 'Helm of the Deep', maelstrom: 'Maelstrom' } },
}
// ---- the dragons, by their poses
const drake = (kind, c) => ({ at: [.66, .33], lines: { fire: ['It has stopped playing with its food.', 'The rift opens in its chest.'], ice: ['The air itself begins to crack.', 'Winter, all of it, at once.'], storm: ['Every hair on your arms stands up.', 'The sea has been waiting sixty years for this weather.'] }[kind], storm: { every: 4, e: zone(0, kind, { at: 'target', n: 3, r: 1.7, delay: 1.05, spread: 4, dur: 1.4, mv: .9 }) },
  moves: (st, m) => ({
    wheel: { ...m.breath, len: 4.9, can: 4.5, cd: 15, ph: 2, turn: [[1.05, 0], [3.7, 360]], ev: [{ t: .15, do: 'inhale', dur: .8 }, { t: 1.05, do: 'breath', dur: 2.7, kind, len: 11, ang: 17, mv: .42 }], pose: t => m.breath.pose(t < 1.6 ? t : t < 3.9 ? 1.6 + (t - 1.6) * .1 : 2.4 + (t - 3.9) * 1.7) },
    wrath: { ...m.pounce, len: 3.0, can: 2.6, cd: 13, ph: 2, lift: [[.62, 0], [.95, 1.6], [1.25, 0]], go: [[.6, 0], [1.25, 1.2]], ev: [quake(1.26, 6.5, 1.1, { c, big: 1 }), rays(1.32, kind, 8, 5, { r: 1.4, line: 2.5, r0: 3.4, delay: .4, dur: 1.4 }), rays(1.9, kind, 8, 5, { r: 1.4, line: 2.5, r0: 3.4, delay: .6, dur: 1.4, turn: 22.5 })] },
    turn2: { ...m.roar, turnover: 1, ev: [{ t: .9, do: 'gust', r: 10, push: 10 }, nova(2.1, kind, { r: 13, mv: .7 })] }, turn3: { ...m.roar, len: 3.2, turnover: 1, ev: [{ t: .9, do: 'gust', r: 10, push: 10 }, nova(2.1, kind, { r: 16, mv: .7 }), rings(2.2, kind, [6, 9, 12], { r: 1.7, delay: .6, gap: .3, dur: 1 })], next: 'sky' },
  }), ai: { wheel: [0, 9, 3, 15], wrath: [0, 11, 3, 13] }, links: { bite: ['claw', 'tail'], claw: ['chomp', 'tail'], chomp: ['claw'], pounce: ['claw', 'pounce'], tail: ['bite', 'breath'], gust: ['pounce'] }, kit: { c: 'wrath' }, names: { wheel: { fire: 'Wheel of Embers', ice: 'Wheel of Frost', storm: 'Wheel of Storms' }[kind], wrath: { fire: 'Rift Quake', ice: 'Glacier Break', storm: 'Thunderhead' }[kind] } })
WRATH.cinder = drake('fire', FIRE); WRATH.rime = drake('ice', ICE); WRATH.basalt = drake('storm', '#7ad4ff')
