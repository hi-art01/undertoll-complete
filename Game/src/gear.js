// Everything that can be carried, worn, burned, sung or sworn. Only lists: what they do is written where it happens.

/** arms beyond the first eleven. art: the weapon's own great move. crit: how much deeper it opens a foe already open. wt: weight */
export const MORE_ARMS = {
  gutter: { n: 'Gutter Knife', cls: 'dagger', gear: 'gutter', pow: 35, poi: 8, st: 10, wt: 1.5, crit: 1.55, up: { dex: 1.2 }, blade: [.05, .46], trail: '#e0b8a0', fx: 'bleed', art: 'slip', skill: 'Slip Knife', note: 'For gutting fish, and for the quiet moment behind a shield. Nothing opens an open foe deeper.' },
  wintertooth: { n: 'Winter\'s Tooth', cls: 'dagger', gear: 'wintertooth', pow: 38, poi: 10, st: 11, wt: 2, crit: 1.45, up: { dex: .8, res: .7 }, blade: [.06, .58], trail: '#9fe0ff', fx: 'frost', art: 'flurryice', skill: 'First Frost', note: 'It fell from the Rime Dragon\'s jaw and has not thawed since. Neither will whoever it bites.' },
  needle: { n: 'Saint\'s Needle', cls: 'rapier', gear: 'needle', pow: 43, poi: 12, st: 13, wt: 3, crit: 1.25, up: { dex: 1.0, res: .4 }, blade: [.12, 1.16], trail: '#ffeeb8', fx: 'holy', art: 'litany', skill: 'Litany', note: 'It once stitched shrouds shut. It thrusts quickly, and can thrust from behind a raised shield.' },
  undertow: { n: 'Undertow', cls: 'uchi', gear: 'undertow', pow: 58, poi: 20, st: 18, wt: 5.5, crit: 1.1, up: { dex: 1.1, str: .25 }, blade: [.14, 1.26], twd: -.20, trail: '#a0d8ff', fx: 'bleed', art: 'drawn', skill: 'Drawn Tide', note: 'A long curved blade for two hands. By the time you see it move, it has gone back.' },
  vigil: { n: 'Vigil', cls: 'uchi', gear: 'vigil', pow: 68, poi: 26, st: 21, wt: 8, crit: 1.1, up: { dex: .7, str: .5, res: .6 }, blade: [.16, 1.44], twd: -.24, trail: '#46ffe0', fx: 'moon', art: 'drawn', skill: 'Drawn Tide', note: 'The First Ringer kept watch with it for as long as there was anyone to keep watch for.' },
  eelfangs: { n: 'Eel Fangs', cls: 'twin', gear: 'eelfangs', both: 1, pow: 36, poi: 11, st: 15, wt: 5, up: { dex: 1.1 }, blade: [.08, .82], bladeL: [.08, .82], trail: '#b8d860', fx: 'rot', art: 'waltz', skill: 'Eel Waltz', note: 'One for each hand. What they bite goes on spoiling long after you have walked away.' },
  talons: { n: 'Vesper Talons', cls: 'twin', gear: 'talons', both: 1, pow: 42, poi: 13, st: 16, wt: 5, up: { dex: .8, res: .6 }, blade: [.08, .96], bladeL: [.08, .96], trail: '#ffd8f0', fx: 'holy', art: 'waltz', skill: 'Talon Waltz', note: 'Grown, not forged. They remember every step of her dance, and will teach you some of them.' },
  winnow: { n: 'Winnow', cls: 'sword', gear: 'winnow', pow: 57, poi: 24, st: 18, wt: 6, up: { str: .7, dex: .6 }, blade: [.16, 1.06], trail: '#e8d090', art: 'winnow', skill: 'Threshing Wind', note: 'A miller\'s hook, sharpened long past need. It sorts what is heavy from what blows away.' },
  oathspire: { n: 'Oathspire', cls: 'lance', gear: 'oathspire', pow: 62, poi: 28, st: 21, wt: 9, up: { str: .7, res: .5 }, blade: [.35, 1.86], trail: '#ffe0a0', fx: 'holy', art: 'joust', skill: 'March of Oaths', note: 'The Stag\'s lance. Slow to draw back, but it keeps its promise a long way from your hand.' },
  bill: { n: 'Gallows Bill', cls: 'pole', gear: 'bill', pow: 64, poi: 28, st: 21, wt: 8.5, up: { str: .7, dex: .5 }, blade: [.85, 1.72, .04, .14], twd: -.45, trail: '#c8d0c0', art: 'hook', skill: 'Cut Down', note: 'Made to bring down the hanged. Its hook drags a foe to where the blade is waiting.' },
  cinderwake: { n: 'Cinderwake', cls: 'great', gear: 'cinderwake', pow: 80, poi: 36, st: 26, wt: 13, up: { str: .8, res: .5 }, blade: [.24, 1.72], twd: -.28, trail: '#ff9040', fx: 'fire', art: 'verdict', skill: 'Ashen Verdict', note: 'The King\'s own fire went into it when he would not go out. Neither will it.' },
  clapper: { n: 'The Clapper', cls: 'colossal', gear: 'clapper', pow: 120, poi: 68, st: 41, wt: 22, up: { str: 1.2, res: .3 }, blade: [.85, 1.72, 0, 0], fat: .5, twd: -.45, trail: '#46ffe0', art: 'knell', skill: 'Last Service', note: 'The tongue of the Deep Bell. It has only ever said one word, and everyone has heard it.' },
  whichwood: { n: 'Whichwood Rod', cls: 'staff', gear: 'whichwood', pow: 52, poi: 15, st: 17, wt: 3, up: { res: 1.55 }, blade: [.4, 1.2], trail: '#c088ff', fx: 'void', orb: 'void', art: 'grudges', skill: 'Five Grudges', note: 'Cut from the tree the Witch grew out of. Its bolts hold a grudge, and turn after whoever they are meant for.' },
}
/** weights of the first arms, and what they lacked */
export const OLD_ARMS = { nacre: { wt: 4 }, sunblade: { wt: 5 }, rostrum: { wt: 11 }, votive: { wt: 10 }, trident: { wt: 8 }, scythe: { wt: 7.5 }, anchor: { wt: 19 }, maul: { wt: 20 }, waraxe: { wt: 7 }, moonstaff: { wt: 4 }, longbow: { wt: 4 } }

export const MORE_SHIELDS = {
  buckler: { n: 'Tollhand Buckler', gear: 'buckler', guard: .66, stab: .36, parry: .12, wt: 1.5, note: 'Barely a shield. But there is all the time in the world to turn a blow aside with it, and nothing to carry.' },
  lychgate: { n: 'Lychgate Door', gear: 'lychgate', guard: 1, stab: .92, slow: .86, wt: 16, poise: 12, note: 'A graveyard door with the hinges still on. Very little gets past it. Neither do you, quickly.' },
}
export const OLD_SHIELDS = { helm: { wt: 5 }, aegis: { wt: 11 }, dawnshield: { wt: 4 } }

export const MORE_CHARMS = {
  lead: { n: 'Leaden Heart', note: 'You are much harder to stagger.' }, gull: { n: 'Gull Feather', note: 'You can carry a quarter more before it slows you.' }, well: { n: 'Well Stone', note: 'You can keep one more Rite in mind.' }, glass: { n: 'Tideglass Bead', note: 'Rites and weapon skills cost a fifth less resolve.' }, gaff: { n: 'Gaffer\'s Hook', note: 'Blows against an open or unaware foe go a third deeper.' }, lamprey: { n: 'Lamprey Ring', note: 'Each foe you fell gives back a little health.' },
  salt: { n: 'Salt Ward', note: 'Rot, frost and bleeding take hold of you much more slowly.' }, choir: { n: 'Choir Button', note: 'Resolve gathers slowly on its own.' }, drum: { n: 'Drummer\'s Tooth', note: 'Gathered and leaping heavy blows deal a sixth more.' }, coin: { n: 'Ferryman\'s Coin', note: 'When you fall, half of your Tolls stay with you.' }, turtle: { n: 'Turtle Clasp', note: 'A blow struck back from behind your guard deals a third more.' }, wick: { n: 'Trimmed Wick', note: 'You stay Kindled the first time you fall. It holds again once you rest.' },
}

/** clothes the drowned have left behind. who: the figure. def: share of a blow it turns. res: the same against fire, frost, storm, holy, void, rot, bleed. poise: how hard you are to stagger */
export const GARB = {
  mail: { n: 'Pilgrim\'s Mail', who: 'hero', wt: 8, def: .06, poise: 8, res: {}, note: 'What you came ashore in. It has kept out worse than this.' },
  watchman: { n: 'Watchman\'s Plate', who: 'fallen', wt: 14, def: .15, poise: 18, res: { holy: .2, bleed: .2 }, note: 'Dawnwatch plate, gone dark. Good against edges, and heavy on a stair.' },
  revenant: { n: 'Revenant\'s Rags', who: 'undead', wt: 7, def: .08, poise: 10, res: { frost: .25, rot: .3, bleed: .3 }, note: 'There is nobody in it now. The cold hardly notices anyone who wears it.' },
  votary: { n: 'Rime Votary\'s Robe', who: 'elf', wt: 3, def: .02, poise: 3, res: { frost: .5, void: .15, fire: -.1 }, rite: 1.08, note: 'Woven in a room without a fire. Rites come a little stronger to the wearer.' },
  whichweeds: { n: 'Which\'s Weeds', who: 'witch', wt: 2.5, def: .01, poise: 2, res: { void: .45, moon: .3 }, rite: 1.14, note: 'The hat is not optional. Rites come stronger. So do rumours.' },
  hide: { n: 'Redhorn Hide', who: 'orcsword', wt: 11, def: .12, poise: 22, res: { fire: .25, frost: .15 }, note: 'You put it on, and the face comes with it. The Redhorns say that is how it is meant to work.' },
  hunter: { n: 'Redhorn Hunter\'s Hide', who: 'orcbow', wt: 8, def: .09, poise: 12, res: { fire: .15, rot: .2 }, shot: 1.08, note: 'A quiver on the back and a wolf\'s patience. Arrows fly a little harder.' },
  march: { n: 'Plate of the March', who: 'stag', wt: 18, def: .20, poise: 30, res: { holy: .3, storm: .1 }, note: 'Taken off the Oathbound Stag. The antlers still turn toward whoever is lying.' },
  ashen: { n: 'Ashen Regalia', who: 'regent', wt: 17, def: .18, poise: 24, res: { fire: .5 }, note: 'The Regent wore it beside a fire for a hundred years. It has forgotten how to burn.' },
  habit: { n: 'Cantor\'s Habit', who: 'cantor', wt: 4, def: .04, poise: 5, res: { holy: .35, void: .2 }, rite: 1.10, note: 'Hymns are sewn into the hem, so that he would never have to look anything up.' },
  wings: { n: 'Vesper Raiment', who: 'seraph', wt: 6, def: .06, poise: 8, res: { holy: .4, storm: .2 }, stam: 1.08, note: 'They will not lift you. But everything feels a little less heavy with them behind you.' },
  cinders: { n: 'Robes of the Sovereign', who: 'sovereign', wt: 15, def: .17, poise: 22, res: { fire: .4, void: .2 }, rite: 1.05, note: 'A king\'s mantle, burned at every edge and never once put down.' },
  warlord: { n: 'Warlord\'s Trophies', who: 'reaver', wt: 20, def: .22, poise: 38, res: { fire: .3, bleed: .2 }, note: 'Everything the Reaver ever took, worn all at once.' },
}

/** songs that can be sung with any weapon in hand. cost: resolve. cast: the gesture. ev: what comes of it */
export const RITES = {
  lance: { n: 'Moonlance', cost: 16, res: 8, cast: 'castR', rate: 1.35, note: 'One bright bolt, thrown fast and straight.', ev: [{ t: .42, do: 'bolt', kind: 'moon', sp: 27, mv: 1.5 }] },
  hail: { n: 'Handful of Hail', cost: 18, res: 9, cast: 'castL', rate: 1.2, from: 'L', note: 'Five shards of ice in a fan. Cruel up close, and cold everywhere.', ev: [{ t: .42, do: 'bolt', kind: 'frost', n: 5, spread: 26, sp: 19, mv: .52, from: 'L' }] },
  coal: { n: 'Censer Coal', cost: 20, res: 9, cast: 'castR', rate: 1.1, note: 'A coal thrown in a high arc. It bursts, and the ground goes on burning.', ev: [{ t: .42, do: 'bolt', kind: 'censer', sp: 13, mv: 1.5, lob: 1, blast: 2.3 }] },
  mend: { n: 'Mending Hymn', cost: 45, res: 10, cast: 'castUp', rate: 1.05, note: 'Gives back a third of your health, and as much to anyone who stands with you.', ev: [{ t: .72, do: 'hymn', k: .34 }] },
  ward: { n: 'Lantern Ward', cost: 30, res: 11, cast: 'castUp', rate: 1.25, note: 'For a short while, blows land on you only half as hard.', ev: [{ t: .72, do: 'ward', dur: 9 }] },
  bones: { n: 'Grave Row', cost: 26, res: 12, cast: 'plant', rate: 1.15, note: 'Bones break out of the ground in a line, and throw back whoever stands on them.', ev: [{ t: .80, do: 'zone', kind: 'bone', at: 'line', n: 7, r: 1.3, delay: .10, gap: .07, line: 1.7, mv: 1.05 }] },
  ferry: { n: 'Ferryman\'s Step', cost: 18, res: 12, cast: 'castL', rate: 1.7, note: 'You are over there now, behind whoever you were looking at.', ev: [{ t: .40, do: 'warp', to: 'behind' }] },
  benison: { n: 'Benison of Edges', cost: 32, res: 13, cast: 'castUp', rate: 1.2, note: 'Your arms and those of your friends strike a fifth harder for a while.', ev: [{ t: .72, do: 'bless', k: 1.2, dur: 30 }] },
  mire: { n: 'Mire Breath', cost: 26, res: 13, cast: 'castL', rate: 1.1, note: 'A pool of rot that stays where you left it. What wades through it spoils.', ev: [{ t: .42, do: 'zone', kind: 'rot', at: 'target', n: 1, r: 3.0, delay: .35, dur: 7, mv: .55 }] },
  spear: { n: 'Dawnspear', cost: 30, res: 15, cast: 'castR', rate: .95, note: 'A spear of old morning. The Still cannot look at it, and it goes through more than one of them.', ev: [{ t: .42, do: 'bolt', kind: 'light', sp: 25, mv: 2.5, pierce: 1, big: 1 }] },
  pyre: { n: 'Pyre Ring', cost: 34, res: 16, cast: 'plant', rate: 1.1, note: 'Fire stands up all around you, and stays standing.', ev: [{ t: .80, do: 'nova', kind: 'fire', r: 6.5, mv: 1.3 }, { t: .84, do: 'zone', kind: 'fire', at: 'ring', n: 9, r: 1.1, delay: .2, dur: 5, mv: .5, spread: 3.2 }] },
  grudge: { n: 'Three Grudges', cost: 36, res: 18, cast: 'castAll', rate: 1.55, note: 'Three slow, dark orbs that never lose sight of whoever they are for.', ev: [{ t: 1.35, do: 'bolt', kind: 'orb', n: 3, spread: 80, sp: 6.5, home: 2.6, mv: 1.35, life: 7 }] },
  storm: { n: 'Stormcall', cost: 40, res: 20, cast: 'castUp', rate: 1, note: 'Lightning looks for whoever you are looking at, five times.', ev: [{ t: .72, do: 'zone', kind: 'storm', at: 'target', n: 5, r: 1.5, delay: .5, gap: .24, follow: 1, mv: 1.1 }] },
  still: { n: 'Hour of the Still', cost: 48, res: 24, cast: 'castAll', rate: 1.35, note: 'The bell answers for you. Everything near is struck, chilled, and for a moment forgets what it was doing.', ev: [{ t: 1.35, do: 'nova', kind: 'toll', r: 9, mv: 1.9, bell: 1, poi: 120, fx: 'frost' }] },
}
/** how many rites a mind can hold */
export const slotsOf = (res, more = 0) => Math.min(5, (res >= 8 ? 1 : 0) + (res >= 14 ? 1 : 0) + (res >= 20 ? 1 : 0) + (res >= 28 ? 1 : 0) + more)

/** small things for the belt. max: how many fit. kind: throw, coat, use */
export const GOODS = {
  urn: { n: 'Fire Urn', max: 12, kind: 'throw', cost: 120, c: '#ff8a40', note: 'Oil and a rag in a clay jar. It bursts and burns.' },
  fin: { n: 'Throwing Fin', max: 24, kind: 'throw', cost: 40, c: '#c8d0d0', pack: 4, note: 'Sharp, quick and quiet. A handful will open a wound.' },
  jar: { n: 'Storm Jar', max: 8, kind: 'throw', cost: 220, c: '#90e0ff', note: 'There is weather in it. It hits hard, and knocks the balance out of whoever it hits.' },
  rotpot: { n: 'Rot Pot', max: 8, kind: 'throw', cost: 180, c: '#b0d050', note: 'Do not smell it to check. It leaves a pool that spoils whatever stands in it.' },
  pitch: { n: 'Burning Pitch', max: 6, kind: 'coat', fx: 'fire', cost: 260, c: '#ff8a40', note: 'For a minute, your weapon burns.' },
  brine: { n: 'Storm Brine', max: 6, kind: 'coat', fx: 'storm', cost: 260, c: '#90e0ff', note: 'For a minute, your weapon crackles, and shakes a foe\'s balance.' },
  tallow: { n: 'Saint\'s Tallow', max: 6, kind: 'coat', fx: 'holy', cost: 240, c: '#ffe2a0', note: 'For a minute, your weapon shines, and burns the Still.' },
  venom: { n: 'Fen Venom', max: 6, kind: 'coat', fx: 'rot', cost: 300, c: '#b0d050', note: 'For a minute, your weapon spoils whatever it cuts.' },
  moss: { n: 'Greenmoss', max: 12, kind: 'use', cost: 60, c: '#8fd070', note: 'Bitter. Clears rot, frost and bleeding, and keeps rot away for a while.' },
  kelp: { n: 'Quickening Kelp', max: 8, kind: 'use', cost: 150, c: '#70d8a0', note: 'Chew it. For a minute your breath comes back much faster.' },
  dew: { n: 'Choir Dew', max: 6, kind: 'use', cost: 280, c: '#a8c0ff', note: 'Gathered from bells at dawn. Gives back sixty resolve.' },
  ember: { n: 'Kindling', max: 12, kind: 'use', cost: 700, c: '#ffb060', note: 'Burn it and you are Kindled: a fifth more health until you fall, friends can hear you call, and so can your enemies.' },
  rope: { n: 'Homeward Rope', max: 6, kind: 'use', cost: 200, c: '#d8c090', note: 'Pull, and you are back at the last Lantern you rested at, with everything you were carrying.' },
  purse: { n: 'Drowned Purse', max: 99, kind: 'use', cost: 0, tolls: 400, c: '#d8c890', note: 'Somebody was saving this. Open it for 400 Tolls.' },
  coffer: { n: 'Captain\'s Coffer', max: 99, kind: 'use', cost: 0, tolls: 2000, c: '#ffd880', note: 'Somebody was saving this for a very long time. Open it for 2000 Tolls.' },
}

/** what the lesser ones leave behind: how often, and what. the first that comes up is the one you get */
export const DROPS = {
  undead: [[.02, { garb: 'revenant' }], [.09, { moss: 1 }], [.07, { purse: 1 }], [.04, { urn: 1 }]], pilgrim: [[.03, { rite: 'coal' }], [.12, { urn: 1 }], [.06, { purse: 1 }]], fallen: [[.03, { shield: 'buckler' }], [.025, { garb: 'watchman' }], [.07, { shard: 1 }], [.07, { tallow: 1 }], [.06, { purse: 1 }]],
  orcsword: [[.03, { garb: 'hide' }], [.03, { arm: 'waraxe' }], [.08, { pitch: 1 }], [.05, { shard: 1 }]], orcaxe: [[.03, { charm: 'drum' }], [.10, { kelp: 1 }], [.08, { shard: 1 }]], orcbow: [[.035, { garb: 'hunter' }], [.14, { fin: 4 }], [.05, { shard: 1 }]], elf: [[.035, { garb: 'votary' }], [.10, { dew: 1 }], [.06, { shard: 1 }]], mimic: [[1, { ember: 1, purse: 2 }]],
  husk: [[.03, { arm: 'bill' }], [.10, { purse: 1 }], [.06, { pitch: 1 }]], fenling: [[.12, { rotpot: 1 }], [.10, { moss: 2 }], [.04, { shard: 1 }]], fenwitch: [[.03, { garb: 'whichweeds' }], [.12, { venom: 1 }], [.08, { dew: 1 }]], ringman: [[.09, { shard: 1 }], [.08, { tallow: 1 }]], tidemage: [[.12, { brine: 1 }], [.09, { dew: 1 }], [.08, { shard: 2 }]], duelist: [[.04, { arm: 'undertow' }], [.12, { shard: 1 }], [.06, { ember: 1 }]], giant: [[1, { shard: 3, coffer: 1 }]], crab: [[1, { shard: 3 }]],
}

/** ways to temper an arm. fx: what its blows carry. up: how it grows with you. k: its plain strength */
export const TEMPERS = {
  keen: { n: 'Keen', k: .97, up: { dex: .55 }, note: 'Grows much more with Dexterity.' }, stout: { n: 'Stout', k: .97, up: { str: .55 }, note: 'Grows much more with Strength.' }, moonlit: { n: 'Moonlit', k: .94, up: { res: .7 }, fx: 'moon', c: '#a8c0ff', note: 'Grows with Resonance. Its blows carry cold light.' },
  ember: { n: 'Ember', k: 1.0, up: { str: .15, res: .15 }, fx: 'fire', c: '#ff9040', note: 'Its blows burn.' }, rime: { n: 'Rime', k: .97, up: { dex: .15, res: .2 }, fx: 'frost', c: '#9fe0ff', note: 'Its blows chill, and enough of them bite deep.' }, gale: { n: 'Gale', k: .98, up: { dex: .25 }, fx: 'storm', c: '#90e0ff', note: 'Its blows shake a foe\'s balance.' },
  dawn: { n: 'Dawn', k: .98, up: { res: .35 }, fx: 'holy', c: '#ffe2a0', note: 'Its blows burn the Still.' }, red: { n: 'Red', k: .95, up: { dex: .25 }, fx: 'bleed', c: '#e06050', note: 'Its wounds bleed, and enough of them open into one.' }, mire: { n: 'Mire', k: .93, up: { dex: .2 }, fx: 'rot', c: '#b8d860', note: 'Its wounds rot.' },
}

/** what is left of the great ones. gives: what it can be made into, by whom */
export const SOULS = {
  stag: { n: 'Remembrance of the March', tolls: 2500, note: 'He is still standing guard in it.', gives: [['arm', 'oathspire'], ['garb', 'march']] }, colossus: { n: 'Remembrance of the Tomb-Mountain', tolls: 3500, note: 'It is very heavy, for something with no weight.', gives: [['arm', 'maul'], ['rite', 'bones']] },
  reaver: { n: 'Remembrance of the Ember Road', tolls: 3000, note: 'It laughs if you hold it close to a fire.', gives: [['garb', 'warlord'], ['rite', 'coal']] }, regent: { n: 'Remembrance of the Last Flame', tolls: 3500, note: 'Somebody asked him to keep a fire in. Nobody came back to say he could stop.', gives: [['garb', 'ashen'], ['rite', 'pyre']] },
  cantor: { n: 'Remembrance of the Pale Song', tolls: 3000, note: 'You nearly know the tune.', gives: [['garb', 'habit'], ['rite', 'mend']] }, cinder: { n: 'Remembrance of the Rift', tolls: 5000, note: 'Hunger, mostly.', gives: [['charm', 'drum'], ['temper', 'ember']] }, rime: { n: 'Remembrance of the Long Winter', tolls: 6000, note: 'Very quiet. Very cold. Not unkind.', gives: [['arm', 'wintertooth'], ['rite', 'hail']] },
  seraph: { n: 'Remembrance of the Evening Star', tolls: 5000, note: 'She is dancing in it, and does not know that anyone is watching.', gives: [['arm', 'talons'], ['garb', 'wings']] }, witch: { n: 'Remembrance of Which', tolls: 5500, note: 'Or is it?', gives: [['arm', 'whichwood'], ['garb', 'whichweeds'], ['rite', 'grudge']] }, sovereign: { n: 'Remembrance of the Last King', tolls: 7000, note: 'He would still like to be asked.', gives: [['arm', 'cinderwake'], ['garb', 'cinders']] }, warden: { n: 'Remembrance of the Deep Bell', tolls: 12000, note: 'It is nearly time.', gives: [['arm', 'clapper'], ['rite', 'still']] },
  miller: { n: 'Remembrance of the Hollow Mill', tolls: 3000, note: 'Flour, dust, and a door he should have opened.', gives: [['arm', 'winnow'], ['charm', 'gaff']] }, lure: { n: 'Remembrance of the Great Lure', tolls: 4000, note: 'A small, warm light. Do not walk toward it.', gives: [['arm', 'eelfangs'], ['rite', 'mire']] }, twins: { n: 'Remembrance of Two Captains', tolls: 5000, note: 'They finish each other\'s sentences.', gives: [['arm', 'needle'], ['garb', 'watchman']] },
  basalt: { n: 'Remembrance of the Standing Storm', tolls: 8000, note: 'It has been about to rain for a thousand years.', gives: [['rite', 'storm'], ['temper', 'gale']] }, ringer: { n: 'Remembrance of the First Ringer', tolls: 15000, note: 'Somebody had to go first.', gives: [['arm', 'vigil'], ['charm', 'wick']] },
}

/** who you might swear to. gives: what each rank adds. by: what raises it */
export const OATHS = {
  answer: { n: 'The Answerers', of: 'Aldous', deed: 'parry', by: 'Parry blows.', at: [0, 20, 60, 150], gives: ['A parry gives back more resolve.', 'Your answer to a parry deals a tenth more.', 'The moment to parry is a little longer.', 'A perfect parry heals you twice as much.'], note: 'They say the bell asks a question every time it rings, and that somebody ought to answer.' },
  dawn: { n: 'The Dawnwatch', of: 'Corvane', deed: 'phantom', by: 'Beat those who invade you.', at: [0, 2, 5, 9], gives: ['Blows that carry holy light deal more.', 'You are harder to stagger.', 'You turn aside a little more of every blow.', 'You stay Kindled when you fall, one time in two.'], note: 'What is left of the watch. Nobody has relieved them, so they are still on duty.' },
  tide: { n: 'The Undertow', of: 'Ysolt', deed: 'fell', by: 'Fell the Still.', at: [0, 60, 180, 400], gives: ['Foes you fell give back a little resolve.', 'They leave a tenth more Tolls.', 'Rites strike a tenth harder.', 'You can keep one more Rite in mind.'], note: 'They do not think the sea is cruel. They think it is late, and in a hurry.' },
  wick: { n: 'The Lanternwrights', of: 'Brannagh', deed: 'find', by: 'Find what is hidden: chests, false walls, echoes and messages.', at: [0, 12, 30, 55], gives: ['The Float Flask gives back more.', 'Coatings on your weapon last half as long again.', 'Things thrown from the belt hit a quarter harder.', 'One more sip in the flask.'], note: 'Somebody has to go round and light them.' },
}
export const rankOf = (s, id = s.oath?.id) => { if (!id || !OATHS[id]) return -1; const n = s.oath.pts?.[id] || 0; return OATHS[id].at.filter(a => n >= a).length - 1 }

/** starting points beyond the first four */
export const MORE_ORIGINS = {
  duelist: { n: 'Tide Duelist', note: 'A long curved blade and no shield. Everything depends on when.', arms: ['undertow'], shield: null, at: { vig: 10, end: 12, str: 9, dex: 14, res: 5 } },
  knife: { n: 'Gutter Knife', note: 'A knife, a very small shield, and a pocketful of fins. Gets behind people.', arms: ['gutter'], shield: 'buckler', goods: { fin: 12, moss: 3 }, at: { vig: 9, end: 11, str: 7, dex: 16, res: 7 } },
  novice: { n: 'Choir Novice', note: 'A needle, a light, and two rites already learned by heart.', arms: ['needle'], shield: 'buckler', rites: ['lance', 'mend'], garb: 'habit', at: { vig: 9, end: 9, str: 7, dex: 11, res: 14 } },
  deserter: { n: 'Watch Deserter', note: 'Old plate, a good shield and a bad conscience. Hard to move.', arms: ['waraxe'], shield: 'dawnshield', garb: 'watchman', at: { vig: 14, end: 12, str: 13, dex: 6, res: 5 } },
  nobody: { n: 'Nobody', note: 'You remember nothing, own nothing, and are good at nothing. For those who have done this before.', arms: ['gutter'], shield: null, garb: 'revenant', plain: 1, at: { vig: 9, end: 9, str: 9, dex: 9, res: 9 } },
}
