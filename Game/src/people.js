// The people still walking about: who they are, where they can be found, what they say, sell and swear to, and those who come for you.
const has = (s, b) => !!s.done['boss:' + b], met = (s, id) => (s.folk[id]?.st || 0) > 0, st = (s, id) => s.folk[id]?.st || 0

/** wear: what they look like. at: where they are just now, given the save: [level, x, z, turn, seated], or nothing. meet: the first time. greet: every other time */
export const PEOPLE = {
  pell: {
    n: 'Pell', wear: { who: 'orcbow', stance: 'caster', calm: 1.3 }, voice: [190, 1], stall: 'Look at what he has',
    at: s => !met(s, 'pell') ? ['road', 6.4, 93.6, -2.1, 1] : ['forecourt', 9.5, 14.5, -2.5, 1],
    meet: [['Pell', 'Easy. I am not with them. Well. I am with them. But I am not with them about this.'], ['Pell', 'Sixty years with ash in my ears. Then one morning a bit fell out, and I heard a bird, and I sat down and cried like an egg.'], ['Pell', 'So I sell things now. You meet people. Come and find me by the statues, I hear it is dry there.']],
    greet: s => s.end ? 'Hear that? No, neither do I. Lovely. Buy something.' : s.seals.length > 2 ? 'Going down, are you? Buy something heavy. For luck.' : has(s, 'reaver') ? 'You knocked the old man over. Good. Did he hear anything, at the end?' : 'Everything here fell off something. Usually somebody.',
    ask: [
      { id: 'ash', q: 'What was it like, the quiet?', say: [['Pell', 'You know when you hold your breath, and it is all right, and then it is not?'], ['Pell', 'Like that. For sixty years. I asked him how we would hear our names, and he said he would hit us.'], ['Pell', 'He did, too. Very reliable.']] },
      { id: 'birds', q: 'He asked if it was birds.', if: s => has(s, 'reaver'), say: [['Pell', 'He did not.'], ['Pell', 'He did? He asked about the birds?'], ['Pell', 'Here. Take this. No, take it, I have got something in my eye.']], gift: { charm: 'gull', purse: 2 } },
      { id: 'mill', q: 'Have you been to Copperbrook?', say: [['Pell', 'Once. Nice place. Everybody indoors.'], ['Pell', 'There is an old smith stuck up behind the mill, shouting about whales. I would have gone and helped, but there is a very large miller on the doorstep.']] },
    ],
  },
  brannagh: {
    n: 'Old Brannagh', wear: { who: 'hero', stance: 'great', gear: { R: 'rostrum' }, blade: [.2, 1.44], calm: 1.2 }, tint: '#a0b0c0', voice: [105, 1], stall: 'Ask about edges', oath: 'wick',
    at: s => !met(s, 'brannagh') ? ['brook', -36, -52.5, .4] : ['forecourt', 16, -3.6, -1.18],
    meet: [['Old Brannagh', 'Is he dead? The miller? He had better be dead. I have been sharpening things for a week.'], ['Old Brannagh', 'I smith a bit. I light lanterns a bit. Whales, mostly, before. There is nobody left to do the lanterns, you see, so I do the lanterns.'], ['Old Brannagh', 'I will be where it is dry. Bring me something blunt.']],
    greet: s => s.end ? 'One bell. That is about right. A man can work to one bell.' : st(s, 'brannagh') > 1 ? 'You find them faster than I light them. Keep on.' : 'If it has an edge I can improve it. If it has not, I can tell you why.',
    ask: [
      { id: 'mill', q: 'What happened in Copperbrook?', say: [['Old Brannagh', 'The drowned came up the brook in the night. Slowly. They are always so slow.'], ['Old Brannagh', 'Everybody ran up to the mill, because it has the good door. And he had it barred. And they knocked.'], ['Old Brannagh', 'He is a decent man. He only waited until he was sure it was them. It got quiet, while he was making sure.']] },
      { id: 'lanterns', q: 'Who lights the Lanterns?', say: [['Old Brannagh', 'There were nine of us. Lanternwrights. It is not a grand word, it only means you have a ladder.'], ['Old Brannagh', 'Anything hidden, anything somebody left behind: find it, and it is as good as a lit wick. Somebody wanted it found.']] },
      { id: 'drown', q: 'You said you had drowned.', say: [['Old Brannagh', 'I did. The once.'], ['Old Brannagh', 'It is very like being told off. You only think: yes, all right, I know.']] },
      { id: 'wick', q: 'I found what you asked for.', if: s => s.goods.dew >= 0 && (s.oath.pts.wick || 0) >= 20 && st(s, 'brannagh') < 2, say: [['Old Brannagh', 'You have been into every cupboard on this coast, haven\'t you.'], ['Old Brannagh', 'Here. It was for the ninth lantern. I never found out where the ninth lantern was.']], gift: { charm: 'wick' }, to: 2 },
    ],
  },
  ysolt: {
    n: 'Sister Ysolt', wear: { who: 'cantor', stance: 'caster', calm: 1.4 }, voice: [310, 0], stall: 'Ask to be taught', oath: 'tide',
    at: s => !met(s, 'ysolt') ? ['fen', 33, 37, -1.9] : ['forecourt', -4.6, -13.6, .35, st(s, 'ysolt') === 3],
    stone: s => s.seals.length >= 3 && st(s, 'ysolt') < 2 && !s.end,
    meet: [['Sister Ysolt', 'Hush. She is nearly asleep.'], ['Sister Ysolt', 'I sing, and the big one out there does not get up. That has been my whole week. And, I think, my whole year.'], ['Sister Ysolt', 'You could stop her, I suppose. I never thought of asking anybody. Then I could teach someone something other than lullabies.']],
    greet: s => s.end ? 'I slept. Eight hours. I had forgotten that you wake up afterwards.' : st(s, 'ysolt') >= 2 ? 'I am much more awake. Thank you. It is awful.' : s.seals.length > 1 ? 'I might sit down. Only for a minute. It is a nice step.' : s.seals.length ? 'It is louder since you put the fire out. I keep losing my place in the verse.' : 'A Rite is only a song that somebody meant. Stand up straight.',
    ask: [
      { id: 'lure', q: 'What is the Great Lure?', say: [['Sister Ysolt', 'A pilgrim. They all carry a light, to be found by. She carried hers further out than anyone, and people came to it.'], ['Sister Ysolt', 'She was so pleased. She thought she was helping. She has been helping for sixty years, and the fen is full of them.']] },
      { id: 'tide', q: 'What do you believe in?', say: [['Sister Ysolt', 'The tide. It comes in. It goes out. Nobody has ever had to hang four hundred people to make it do that.']] },
      { id: 'sleepy', q: 'You look tired.', if: s => s.seals.length > 0 && st(s, 'ysolt') < 2, say: [['Sister Ysolt', 'It is the bell. I used to sing over it. Now there is one fire fewer, and it comes in underneath.'], ['Sister Ysolt', 'There is a dew that collects inside bells, at dawn. Choir Dew. Three of those, and I could stay on my feet. I would not ask, only the others here all said it would be a minute.']] },
      { id: 'dew', q: 'I brought you three Choir Dew.', if: s => s.seals.length > 0 && st(s, 'ysolt') < 2 && (s.goods.dew || 0) >= 3, say: [['Sister Ysolt', 'Oh, that is cold. Oh, that is horrible. Thank you.'], ['Sister Ysolt', 'This one I have never taught to anyone. I was saving it for somebody who came back.']], pay: { dew: 3 }, gift: { rite: 'spear', charm: 'choir' }, to: 2 },
    ],
  },
  corvane: {
    n: 'Corvane', wear: { who: 'fallen', stance: 'shield', gear: { R: 'needle', L: 'dawnshield' }, hasShield: true, blade: [.12, 1.16], calm: 1.1 }, tint: '#e8d8b0', voice: [150, 0], stall: 'Ask what the watch can spare', oath: 'dawn',
    at: s => st(s, 'corvane') < 0 || s.end && st(s, 'corvane') < 2 ? null : !met(s, 'corvane') ? ['watch', -11.5, 65, 1.9, 1] : ['forecourt', -12.5, -2.5, 1.16],
    meet: [['Corvane', 'Halt. Who goes there? Sorry. Nobody has gone there for some time.'], ['Corvane', 'Corvane, of the Dawnwatch. I had the wall, the night of the ferry. We saw it. We said, somebody will ring.'], ['Corvane', 'Somebody had the evening watch at the bell, and slept through it. Four hundred and one on the roll. I mean to find that one, and ask them something.']],
    greet: s => st(s, 'corvane') >= 2 ? 'Good evening. It is a good evening, isn\'t it. I keep noticing.' : s.seen.slept ? 'You went down there. You have an odd look. Did you find the name?' : has(s, 'colossus') ? 'Four hundred, all accounted for. So the last one walked away. I will know them by their hands.' : 'All quiet on the north side. All quiet on every side. I do not care for it.',
    ask: [
      { id: 'ask', q: 'What would you ask them?', say: [['Corvane', 'I used to have a speech.'], ['Corvane', 'These days I think I would only say: did you hear them calling, as well? Or was that just me?']] },
      { id: 'captains', q: 'Who are the two on the ice wall?', if: s => s.seen['in:watch'], say: [['Corvane', 'Captain Ansel and Captain Orrin. One had the first watch and one had the second, and neither has ever been relieved.'], ['Corvane', 'They finish each other\'s sentences now. I do not think either of them has noticed there is no first half.']] },
      { id: 'truth', q: 'It was me. I had the evening watch.', if: s => s.seen.slept && st(s, 'corvane') === 1, warn: 1, say: [['', 'He does not say anything for quite a long time.'], ['Corvane', 'I was on the wall. I saw the lights of it. I said, somebody will.'], ['Corvane', 'I have been looking for you for sixty years, so that it would be somebody\'s fault.'], ['Corvane', 'Sit down. You look worse than I do.']], gift: { charm: 'salt', temper: 'dawn', tolls: 4000 }, to: 2 },
      { id: 'lie', q: 'I found nothing.', if: s => s.seen.slept && st(s, 'corvane') === 1, say: [['Corvane', 'No.'], ['Corvane', 'Show me your hands.']], foe: 'corvane', to: -1 },
    ],
  },
  ferryman: {
    n: 'The Ferryman', wear: { who: 'undead', stance: 'caster', calm: 1.7 }, tint: '#c8d8d0', voice: [90, 1], stall: 'See what floated up',
    at: s => ['ebb', 9.5, 71.5, -2.2, 1],
    meet: [['The Ferryman', 'Mind the rope. It is not attached to anything, but mind it.'], ['The Ferryman', 'So this is where she came down. I have been wondering for sixty years. You cannot see much from underneath.'], ['The Ferryman', 'I waited for the bell. We always wait for the bell. I would do it differently now. I would go by the smell of the chimneys.']],
    greet: s => s.end ? 'Tide will be in by evening. A proper one. I might see if she floats.' : 'Tide is out. Never seen it this far out. I keep thinking it is taking a run-up.',
    ask: [
      { id: 'girl', q: 'Do you remember a girl?', say: [['The Ferryman', 'Front of the boat. Red scarf. She said it was only late.'], ['The Ferryman', 'She talked to me all the way down. So I would not be frightened. Is she all right?']] },
      { id: 'tell', q: 'She keeps a lantern now.', if: s => s.folk.ferryman?.heard?.girl, say: [['The Ferryman', 'Course she does.'], ['The Ferryman', 'Give her this. No. You keep it. She will only worry about where I got it.']], gift: { charm: 'coin', rite: 'ferry' }, to: 2 },
      { id: 'out', q: 'What is out there?', say: [['The Ferryman', 'Weather. It was meant to come in that night, and somebody rang a bell at it, and it stopped. It is still there, stopped, about a mile up. It has scales.'], ['The Ferryman', 'And past that is a tower. There is someone in it, who was there before there was anything to ring.']] },
    ],
  },
}

/** what each will part with. each row: [kind, which, price, when]. an arm, a charm, clothes, a rite or a temper is sold once */
export const STALLS = {
  pell: { groups: [['For the belt', s => [['good', 'fin', 40], ['good', 'urn', 110], ['good', 'moss', 60], ['good', 'rope', 180], ['good', 'kelp', 150], ['good', 'pitch', 260], ['good', 'jar', 220], ['good', 'rotpot', 180, has(s, 'lure')], ['good', 'brine', 260, s.seals.length > 0], ['good', 'venom', 300, has(s, 'lure')], ['good', 'ember', 700]]], ['Arms and clothes', s => [['shield', 'buckler', 700], ['arm', 'undertow', 2600], ['arm', 'bill', 2800, s.seals.length > 0], ['garb', 'hunter', 1600], ['garb', 'hide', 2400], ['garb', 'revenant', 900], ['charm', 'lead', 2200], ['charm', 'drum', 3800, has(s, 'reaver')]]]] },
  brannagh: { groups: [['For edges', s => [['shard', 1, 800 + 250 * s.seals.length], ['temper', 'keen', 1500], ['temper', 'stout', 1500], ['temper', 'moonlit', 2400], ['temper', 'red', 3200, s.seals.length > 0], ['temper', 'rime', 3600, s.seals.length > 1]]], ['Arms', s => [['arm', 'waraxe', 1800], ['arm', 'rostrum', 1500], ['shield', 'lychgate', 2600], ['arm', 'trident', 1800], ['charm', 'turtle', 2600]]]] },
  ysolt: { groups: [['Rites', s => [['rite', 'lance', 700], ['rite', 'ward', 900], ['rite', 'mend', 1400], ['rite', 'coal', 1400], ['rite', 'benison', 2000], ['rite', 'hail', 2000, s.seals.length > 0], ['rite', 'mire', 2600, has(s, 'lure')], ['rite', 'pyre', 3600, s.seals.length > 1]]], ['Other things', s => [['good', 'dew', 280], ['good', 'moss', 60], ['garb', 'votary', 1800], ['garb', 'habit', 2600, s.seals.length > 0], ['charm', 'well', 3000]]]] },
  corvane: { groups: [['From the stores', () => [['good', 'tallow', 240], ['good', 'ember', 600], ['shield', 'dawnshield', 1800], ['garb', 'watchman', 2200], ['temper', 'gale', 3600], ['charm', 'spur', 3000]]]] },
  ferryman: { groups: [['Out of the mud', () => [['shard', 1, 1600], ['good', 'ember', 500], ['good', 'dew', 240], ['good', 'jar', 200], ['charm', 'glass', 4200], ['charm', 'lamprey', 4200], ['temper', 'mire', 4000]]]] },
}

/** those who come through when you are Kindled. lv: where. sk: how good they are. hp, pow: against what is usual there */
export const INVADERS = [
  { id: 'wrenna', n: 'Tollhand Wrenna', lv: 'strand', wear: { r: 'gutter', l: 'buckler', g: 'revenant' }, sk: .55, hp: .8, say: 'Everybody pays.', part: 'Put it. On my account.', gives: { shield: 'buckler', tolls: 500 } },
  { id: 'dutch', n: 'Barrow, Who Knocked', lv: 'brook', wear: { r: 'waraxe', two: true, g: 'mail' }, tint: '#c0b090', sk: .6, say: 'Let me IN.', part: 'Oh. It opens inward.', gives: { charm: 'gaff', tolls: 900 } },
  { id: 'hob', n: 'Hob, Rung Out', lv: 'mere', wear: { r: 'maul', g: 'watchman' }, tint: '#a0a890', sk: .55, hp: 1.15, say: 'Three hundred and ninety-nine, and me.', part: 'Tell him. He counted right.', gives: { temper: 'stout', tolls: 1400 } },
  { id: 'sabb', n: 'Eel-Mother Sabb', lv: 'fen', wear: { r: 'eelfangs', g: 'whichweeds' }, tint: '#a8c070', rites: ['mire'], sk: .68, say: 'You smell warm.', part: 'My babies will be so hungry.', gives: { good: 'venom', n: 3, tolls: 1800 } },
  { id: 'ashear', n: 'Ashear the Deaf', lv: 'road', wear: { r: 'waraxe', l: 'aegis', g: 'hide' }, tint: '#d0a080', sk: .66, hp: 1.1, say: 'WHAT?', part: 'WHAT DID YOU SAY?', gives: { garb: 'hide', tolls: 1800 } },
  { id: 'shadow', n: 'The Third Captain', lv: 'watch', wear: { r: 'needle', l: 'dawnshield', g: 'watchman' }, tint: '#c8d8f0', sk: .74, say: 'You are not on the list.', part: 'Then who. Is on. The list.', gives: { charm: 'turtle', tolls: 2600 } },
  { id: 'ninth', n: 'A Daughter, the Ninth', lv: 'under', wear: { r: 'whichwood', g: 'whichweeds' }, tint: '#d8b8e8', rites: ['grudge', 'ferry'], sk: .72, say: 'He said I had her laugh.', part: 'Did I? Did I have her laugh?', gives: { rite: 'grudge', tolls: 4000 } },
  { id: 'ister', n: 'Ister, Low Water', lv: 'ebb', wear: { r: 'undertow', g: 'wings' }, tint: '#a0d0e0', rites: ['storm', 'ferry'], sk: .82, say: 'Finally. Somebody with feet.', part: 'Lovely. Again tomorrow?', gives: { temper: 'red', tolls: 6000 } },
]
/** a grudge, settled anywhere */
export const RIVALS = { corvane: { id: 'corvane', tier: 4, n: 'Corvane of the Dawnwatch', wear: { r: 'needle', l: 'dawnshield', g: 'watchman', x: 'dawn' }, tint: '#e8d8b0', rites: ['spear'], sk: .85, hp: 1.25, solid: 1, say: 'Did you hear them calling, as well?', part: 'I only wanted. To ask.', gives: { arm: 'needle', garb: 'watchman', tolls: 3000 } } }
/** friends whose names are written by a fog door */
export const ALLIES = {
  brannagh: { n: 'Old Brannagh', load: { r: 'rostrum' }, tint: '#a0b0c0', if: s => met(s, 'brannagh') }, ysolt: { n: 'Sister Ysolt', load: { r: 'moonstaff', g: 'habit' }, tint: null, rites: ['mend'], if: s => met(s, 'ysolt') && !PEOPLE.ysolt.stone(s) }, corvane: { n: 'Corvane', load: { r: 'needle', l: 'dawnshield', g: 'watchman' }, tint: '#e8d8b0', rites: ['spear'], if: s => (s.folk.corvane?.st || 0) > 0 }, pell: { n: 'Pell', load: { r: 'longbow', g: 'hunter' }, tint: null, if: s => met(s, 'pell') },
}
export const ALLY_SAY = { 'Sister Ysolt': ['I know a hymn for this. I do not know a second one.', 'There. Breathe out.'], Corvane: ['The watch is here. All of it.', 'Relieved. For once.'], Pell: ['If it turns round, I was never here.', 'Anyone want its boots?'] }

/** what a passer-by might have scratched on the ground: [level, x, z, words] */
export const SCRAWLS = [
  ['strand', -38, 88, 'Try looking behind.'], ['strand', 8, 62, 'Sleeping one ahead. Then: another.'], ['strand', 1, -76, 'Be wary of promise.'], ['mere', 0, 97, 'Ground ahead. Therefore: up.'], ['mere', -30, 50, 'Praise the silence!'], ['mere', 38, 52, 'Chest ahead. Probably chest.'], ['road', 20, 28, 'If only I had a longer arm.'], ['road', -34, 20, 'Archer. In short: archer.'], ['watch', 24, 14, 'Try falling. (Do not try falling.)'], ['watch', -46, 60, 'Dragon? Then: no thank you.'], ['under', -2, 84, 'Keep left. That was the baker.'], ['under', 22, -28, 'Still a king.'],
  ['brook', 5, 72, 'Doors ahead. Therefore: knocking.'], ['brook', 2, -38, 'Be wary of flour.'], ['fen', 8, 79, 'Try not standing.'], ['fen', 2, -16, 'Light ahead. Then: no light.'], ['ebb', 1, 98, 'Tide ahead. Eventually.'], ['ebb', -20, 57, 'Praise the crab!'],
]