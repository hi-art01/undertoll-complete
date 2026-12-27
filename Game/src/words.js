// Everything anyone says. A line is [who, words]; nobody in particular is ''.
const O = 'The Oracle', M = 'Maren', K = 'King Osmund'

/** waking on the shore, and waking there again */
export const WAKE = [['', 'There was a bell that rang once a day, at dusk, to bring the boats home.'], ['', 'One evening nobody rang it. There was fog, and the king\'s daughter was on the last ferry.'], ['', 'So he had it rung again, and would not let it stop. He thought she might still hear it.'], ['', 'She did. So did everyone else the sea had ever taken.'], ['', 'That was sixty years ago.']]
export const REWAKE = [['', 'There was a bell. You know this part.'], ['', 'It is ringing again.']]

/** the first sight of each place */
export const ARRIVE = {
  mere: [['', 'Gallowmere, where they buried the ringers.'], ['', 'Four hundred of them, standing up. They had refused to go on, and the king wanted them ready in case they changed their minds.']],
  road: [['', 'The Redhorns came down out of the hills when the bell began.'], ['', 'They were the only people on this coast who could sleep through it.']],
  watch: [['', 'From Highwatch you can see every boat that comes in.'], ['', 'They saw hers. They thought somebody would ring.']],
  under: [['', 'It was never a gate. It is a lid.'], ['', 'This is the abbey of the last bell, the way the water has kept it.']],
}
export const MEET = [[O, 'You are breathing. How old-fashioned.'], [O, 'Come and stand by the light. Mind the statues. They were friends of mine, and they only meant to sit down for a minute.'], [O, 'Behind me is a gate, and behind the gate is the bell. Three fires hold it shut: one past Gallowmere, one off the Redhorn Road, one up at Highwatch.'], [O, 'I would like you to put them out. Ask me why when you are less wet.']]
export const FIRES = [null, [[O, 'That is one. Can you hear it? It is clearer now.'], [O, 'The water has come up a step to listen. Do not mind it. It is only curious.']], [[O, 'Two.'], [O, 'I used to count the strokes to get to sleep. I have got as far as thirty-one million.']], [[O, 'That is all of them. The gate will move for you now.'], [O, 'Go down slowly. The stairs remember being a street. Keep left, that was the baker.']]]
export const GATE = [[O, 'It was never locked, you know. It was only that nobody wanted to be the one.']]

/** each boss: what is said when you meet, and when it is over */
export const BOSS = {
  stag: { meet: [['Oathbound Stag', 'Nobody passes. That was the whole of the promise.'], ['Oathbound Stag', 'Go back to the water. It was kinder to you than I will be.']], part: [['Oathbound Stag', 'Is he coming up the road? No. I would have heard him.'], ['Oathbound Stag', 'Tell him I was standing.']] },
  colossus: { meet: [['', 'They were buried standing, so that they would be ready.'], ['The Buried', 'WE SAID NO.']], part: [['A ringer', 'We can put our arms down now.'], ['A ringer', 'There were four hundred and one of us on the roll. He never found the last.'], ['A ringer', 'We never told him, either.']] },
  ash: { meet: [['Ashen Regent', 'This flame is the only quiet left in the world.'], ['Pale Cantor', 'Leave it lit. Please. I cannot sing over the bell and you as well.']], part: [['Ashen Regent', 'Fire drinks sound. That was all it was for. One quiet room.'], ['Pale Cantor', 'Now you will hear it properly. Listen.'], ['Pale Cantor', 'Oh. It is only asking someone to come home.']] },
  reaver: { meet: [['Redhorn Reaver', 'Speak up. I can\'t hear you. I can\'t hear anything. Best sixty years of my life.']], part: [['Redhorn Reaver', 'What is that? That, there. Is that birds?']] },
  ember: { meet: [['', 'They gave the king\'s own hearth to a dragon, so that nobody could ever carry it off.']], part: [['', 'The rift breathes out. A long way down, the bell is a little louder.']] },
  frost: { meet: [['Vesper Seraph', 'I taught her to sing. Did she tell you? She was always flat on the high note.'], ['Vesper Seraph', 'If this fire goes out you will have to go down there. And then what happens to her?']], part: [['Vesper Seraph', 'She is up past her bedtime, isn\'t she. She always is.'], ['Vesper Seraph', 'Tell her the high note was fine. It was always fine.']] },
  rime: { meet: [['', 'The cold came in the first winter of the bell. It lay down here, and would not be called off.']], part: [['', 'One hillside thaws. It is a start.']] },
  witch: { meet: [['Mother of Whichs', 'I nursed her from a baby. I can make you another one.'], ['Mother of Whichs', 'I can make you as many as you like.']], part: [['Mother of Whichs', 'He set a place at the table for every one I made. He was so pleased.'], ['Mother of Whichs', 'None of them ever ate.']] },
  sovereign: { meet: [[K, 'Is it dusk? I cannot tell from down here.'], [K, 'She is late. She is only late.']], part: [[K, 'You have sand on you. You came up from the shore. Is she there?'], [M, 'Papa. I have been home for ages.'], [K, 'Then why is it still ringing?'], [M, 'Because nobody told it to stop.'], [K, 'Oh.'], [K, 'You, with the rope on your hands. There were four hundred and one on the roll.']] },
  warden: { meet: [['Bell Warden', 'YOU PUT IT DOWN.'], ['Bell Warden', 'I PICKED IT UP.']], part: [['Bell Warden', 'IS IT MORNING?'], ['Bell Warden', 'THEN YOU TAKE IT. MY ARMS ARE TIRED.']] },
}
/** the room below the bell */
export const SLEPT = [['', 'You know this room. You sat down here, just for a minute. You had been up since the night before.'], ['', 'When you woke it was dark, with fog against the glass, and nobody had rung the bell.'], ['', 'You took the small boat out to look for her. You did not tell anyone why.'], ['', 'Four hundred people were asked who had the evening watch. Not one of them would say your name.']]

/** what is left of an hour, if you stand where it happened. who: [figure, x, z, looks at (or turn), dress]; say: [index of the speaker or -1, words, what they do] */
const pl = { s: .74 }
export const ECHOES = [
  { id: 'ferry', at: 'strand', p: [-20, 90], n: 'The Last Ferry', who: [['oracle', .9, 0, 1], ['hero', -.9, .2, 0, { as: 'Ferryman' }]], say: [[1, 'Fog is down. We wait for the bell, miss. We always wait for the bell.', 'point'], [0, 'It is only late. It will go any minute.'], [1, 'Any minute.'], [-1, 'They waited until it was too dark to see each other.']] },
  { id: 'oath', at: 'strand', p: [-14, -42], n: 'Keep the Road', who: [['stag', -1.1, .3, 1, pl], ['sovereign', 1.1, 0, 0, { ...pl, as: K }]], say: [[1, 'Keep the road until I come back up it.'], [0, 'And if you do not come back?'], [1, 'Then keep it longer.']] },
  { id: 'only', at: 'forecourt', p: [-17, -13], n: 'Only a Minute', who: [['hero', -1.3, 0, 1, { as: 'Aldous', wear: { stance: 'shield', gear: { R: 'sunblade', L: 'dawnshield' }, hasShield: true } }], ['hero', 1.2, .3, 0, { as: 'Merrow', wear: { stance: 'bow', gear: { L: 'longbow' } } }], ['witch', 0, -1.5, 3, { as: 'Ona' }]], say: [[0, 'We wait here for the king. He said he would be back by morning.'], [1, 'Which morning?'], [2, 'Sit down. It is only a minute.']] },
  { id: 'rung', at: 'mere', p: [-1.5, 71], n: 'Rung Out', who: [['hero', -1.5, .7, 3, { as: 'A ringer', pose: 'sit' }], ['hero', 0, 1.1, 3, { as: 'A ringer', pose: 'sit' }], ['hero', 1.5, .7, 3, { as: 'A ringer', pose: 'sit' }], ['regent', 0, -1.7, 1, { ...pl, as: 'The Regent' }]], say: [[3, 'Ring, and you can all go home.'], [1, 'We went and looked, my lord. We looked at what was coming up the beach.'], [3, 'Then which of you had the evening watch?'], [-1, 'Nobody spoke. He asked four hundred times.']] },
  { id: 'roll', at: 'mere', p: [-37, 24], n: 'The Roll', who: [['hero', -1, 0, 1, { as: 'The clerk' }], ['regent', 1.2, .2, 0, { ...pl, as: 'The Regent' }]], say: [[1, 'Count them again.'], [0, 'Four hundred, my lord. I have counted four times.'], [1, 'The roll says four hundred and one.'], [0, 'There is a bed made up, and nobody in it.', 'bow_']] },
  { id: 'hymn', at: 'mere', p: [-26, 57], n: 'The Low Hymn', who: [['cantor', 0, 0, .6, { ...pl, as: 'The Cantor' }]], say: [[0, 'If I sing low enough, they will not hear the other thing.'], [0, 'I only stop to breathe.'], [0, 'It is when I breathe that they move.']] },
  { id: 'ears', at: 'road', p: [-37, 42], n: 'Ash for the Ears', who: [['orcsword', -1.1, 0, 1, { as: 'A young Redhorn' }], ['reaver', 1.1, 0, 0, { s: .85, as: 'The Reaver' }]], say: [[0, 'And how will we hear our names?'], [1, 'I will hit you.'], [0, 'And if we are sad?'], [1, 'I will hit you softly.']] },
  { id: 'hearth', at: 'road', p: [13, -59], n: 'The King\'s Own Hearth', who: [['regent', 0, 0, 1, { ...pl, as: 'The Regent' }], ['hero', 1.6, 1.2, 0, { as: 'A porter', pose: 'sit' }]], say: [[0, 'It has been lit since his wedding. Be careful with it.'], [1, 'And you want it given to a dragon.'], [0, 'I want it somewhere nobody will ever be kind enough to bring it back.']] },
  { id: 'lesson', at: 'watch', p: [-12, 86], n: 'A Singing Lesson', who: [['oracle', 1, 0, 1, { as: M }], ['seraph', -1.2, .1, 0, { ...pl, as: 'Mother Vesper' }]], say: [[1, 'Again. From the breath, not the throat.'], [0, 'What is it for? The bell is louder.'], [1, 'The bell says where home is. Somebody ought to say you are welcome.']] },
  { id: 'evening', at: 'watch', p: [43, 34], n: 'The Evening Watch', who: [['hero', -.8, 0, 2.6, { as: 'First watchman', wear: { stance: 'shield', gear: { R: 'sunblade', L: 'dawnshield' }, hasShield: true } }], ['hero', .9, .1, 2.9, { as: 'Second watchman' }]], say: [[0, 'There is a ferry out in that.'], [1, 'They will ring for it.'], [0, 'They have not rung.'], [1, 'Somebody will.']] },
  { id: 'table', at: 'under', p: [-24, 55], n: 'A Place at the Table', who: [['oracle', -.7, -.4, 2, { as: 'A daughter' }], ['oracle', .6, -.6, 3, { as: 'A daughter' }], ['witch', -1.4, 1.4, 3, { as: 'The nurse' }], ['sovereign', 1.7, 1.4, 1, { ...pl, as: K }]], say: [[2, 'This one has her laugh, sire.'], [3, 'And the last one had her eyes.'], [3, 'Set another place.']] },
  { id: 'ninth', at: 'under', p: [26, 69], n: 'The Ninth Night', who: [['hero', -1, 0, 1, { as: 'The new ringer' }], ['sovereign', 1.1, .2, 0, { ...pl, as: K }]], say: [[1, 'Are your arms tired?'], [0, 'Not yet, sire.'], [1, 'When they are, say so, and I will find somebody else.'], [-1, 'He never said so.']] },
]

/** things to ask by the lantern. if: when it can be asked, given the save */
const has = (s, b) => s.done['boss:' + b]
export const TOPICS = [
  { id: 'who', q: 'Who are you?', say: [[O, 'I keep the lantern. People who come up from the beach like to see one.'], [O, 'I came up from the beach myself. A while ago now. I was the first.']] },
  { id: 'bell', q: 'What is the bell?', say: [[O, 'It used to ring once, at dusk, so the boats could find the harbour.'], [O, 'Now it rings the way you call a name in an empty house.']] },
  { id: 'hands', q: 'What happened to my hands?', say: [[O, 'Let me see. Rope burns. Both palms, in the same place.'], [O, 'You did one thing, every day, for a very long time.'], [O, 'And then one day I suppose you didn\'t.']] },
  { id: 'fires', q: 'Why put out the fires?', say: [[O, 'Fire drinks sound. Three good fires around a gate, and you could almost sleep.'], [O, 'His friends lit them, to shut him in with it. They were being kind.'], [O, 'It has been sixty years of everyone being kind.']] },
  { id: 'king', q: 'Tell me about the king.', if: s => s.seals.length > 0, say: [[O, 'Osmund. He was funny, if you can believe it. He did voices.'], [O, 'He had one daughter, and he checked the ferry times twice.']] },
  { id: 'ringers', q: 'Who was the last ringer?', if: s => has(s, 'colossus'), say: [[O, 'Four hundred and one on the roll, and four hundred hanged. Nobody ever found the other one.'], [O, 'I used to wonder about them a great deal.'], [O, 'I am not angry. I only wanted to ask what they were doing.']] },
  { id: 'vesper', q: 'Vesper sent you a message.', if: s => has(s, 'frost'), say: [[O, 'She said the high note was fine?'], [O, 'It was not fine. It was awful. She used to hold on to the furniture.'], [O, 'Oh, that is just like her.']] },
  { id: 'daughter', q: 'You are his daughter.', if: s => s.seals.length > 1, say: [[M, 'Yes. Maren. Hello.'], [M, 'I was the first one that bell ever brought home. He was already behind the gate by then. Nobody could tell him.'], [M, 'When it stops, so do I. I would like you to know that before you go down.'], [M, 'And I would like you to go down.']] },
  { id: 'afraid', q: 'Are you afraid?', if: (s, g) => s.seals.length > 2 && s.heard?.daughter, say: [[M, 'I was on that boat for a very long time.'], [M, 'The dark was all right. The cold was all right. The only part I minded was not knowing if anyone had noticed.']] },
  { id: 'after', q: 'I rang it. Was that right?', if: s => s.end === 'rope', say: [[M, 'I heard it. Once, and then I made my supper.'], [M, 'That is all it was ever supposed to be.']] },
]
/** what she says when you walk up */
export const greet = s => { const d = s.done, n = s.seals.length; return s.end === 'rope' ? 'The evening one was lovely. You are getting better at it.' : d['boss:sovereign'] ? 'I went down and saw him. Thank you. There is only the bell now.' : n >= 3 ? 'All three out. Go down slowly. The stairs remember being a street.' : n === 2 ? 'Two fires out. Can you hear it better now? I am sorry. That is how it works.' : n === 1 ? 'One fire. The water has already come up a step. It is only curious.' : d['boss:stag'] ? 'The Stag kept that road for sixty years. He would want to know who was second.' : 'You are breathing. How old-fashioned.' }

/** the ones who sat down: what they say if you stop to listen */
export const STONE = {
  aldous: ['Dawnwatch Aldous', s => s.end ? 'Quiet, isn\'t it. I might actually sleep.' : ['Still here. Only resting the arm.', 'I heard a fire go out. Either that is very good, or I should get up.', 'If you are ever stuck, shout at the fog door. I will come. I will complain, but I will come.', 'Go on, then. We will be right behind you. In a manner of speaking.'][s.seals.length]],
  ona: ['Ona, Moon Reader', s => s.end ? 'I have finished the page. It was about a boat.' : ['I am reading. It is a very long page.', 'You are standing in my light. No, stay. It is nice to have something in it.', 'The girl never sits down. Have you noticed? She is afraid she will like it.', 'The last line is about you, I think. I will not spoil it.'][s.seals.length]],
}
/** friends who answer at a fog door: arriving, and after */
export const FRIEND = { 'Dawnwatch Aldous': ['For the dawn, then. Whenever that is.', 'Good. Same again tomorrow.'], 'Merrow of the Reeds': ['I will stand at the back. That is a professional opinion.', 'Nobody tell them I was crouching.'], 'Old Brannagh': ['I have killed bigger. I have also drowned.', 'There. Cut it up small and it will keep all winter.'] }

/** the end, both ways: below, and then above */
export const CHOICE = ['The rope is still swinging.', 'It is warm where he held it. Up above, a girl with a lantern is listening.', ['Let it be still', 'The bell stops. Everyone it woke can rest, and so can she.'], ['Take up the rope', 'Ring it once, at dusk, the way it was meant. Somebody has to stay and do it.']]
export const END = {
  still: { below: [['', 'You hold the rope until it has nothing left to say.'], ['', 'All along the drowned road, the ones who had been listening put down what they were holding.'], ['', 'Some of them sit. One of them laughs.']], above: [[M, 'Listen.'], [M, 'No. I don\'t hear it either.'], [M, 'You were asleep, weren\'t you? That night. I worked it out from your hands.'], [M, 'It was late, and it was warm. I would have been asleep too.'], [M, 'Thank you for coming to get me.'], ['', 'It is morning. Down at the harbour, somebody is untying a boat.']] },
  rope: { below: [['', 'You wind the rope twice around your hand. It fits. It always did.'], ['', 'One stroke. Not to call anyone. Only to say where the shore is.'], ['', 'All along the drowned road, the ones who had been listening lie down and sleep.']], above: [[M, 'That was the evening one. One, and no more.'], [M, 'I know it was you. I think I always did. You are the only one who ever came back to say so.'], [M, 'You can come up in between, you know. I will keep the lantern lit.'], ['', 'Every evening a bell rings once, under the water, and the boats come home.']] },
}

/** the story so far, for the journal: shown once each is known */
export const STORY = [
  [() => 1, 'You woke on a beach with no memory of lying down. A bell is ringing somewhere under the land. People who listen to it for too long stop moving. They are called the Still.'],
  [s => s.seen.met, 'A girl with a lantern keeps the Forecourt, the last lit place. She wants three fires put out, so that the gate behind her will open.'],
  [s => has(s, 'stag'), 'The Oathbound Stag was told to keep the road until the king came back up it. He kept it for sixty years.'],
  [s => has(s, 'colossus'), 'King Osmund hanged four hundred ringers for refusing to go on. There were four hundred and one on the roll. Nobody ever found the last.'],
  [s => has(s, 'ash'), 'Fire drinks sound. The Regent lit his in the Basilica to have one quiet room.'],
  [s => has(s, 'ember'), 'The second fire was the king\'s own hearth. It was given to a dragon so that nobody could be kind enough to bring it back.'],
  [s => has(s, 'frost'), 'Vesper taught the king\'s daughter to sing, and kept the third fire so that the girl would not have to say goodbye to anyone.'],
  [s => s.heard?.daughter || has(s, 'sovereign'), 'The girl with the lantern is Maren, the king\'s daughter. She was the first one the bell brought home. She will last as long as it rings, and not a day longer.'],
  [s => has(s, 'witch'), 'Her old nurse made copies of her for the king, one after another. He set a place at the table for each.'],
  [s => has(s, 'sovereign'), 'The king never knew she had come home. He does now.'],
  [s => s.seen.slept, 'You were the four hundred and first ringer. You fell asleep on the evening watch. You rowed out into the fog to look for her, and the sea kept you for sixty years.'],
  [s => s.end === 'still', 'You let the bell fall silent. Maren went with it. She said thank you.'],
  [s => s.end === 'rope', 'You took up the rope. The bell rings once, every evening, and Maren keeps a lantern lit for you.'],
]
/** where to go now */
export const next = s => { const f = [['ash', 'Ash, in the Basilica beyond Gallowmere'], ['ember', 'Ember, in the rift past the Redhorn Road'], ['frost', 'Frost, on the walls of Highwatch']].filter(([k]) => !s.seals.includes(k)).map(x => x[1]); return s.end ? 'The bell is settled. Rest at the Forecourt Lantern to begin the next cycle, look for echoes you missed, or walk the Long Toll at the statue with the bow.' : !has(s, 'stag') ? 'Follow the road inland from the wreck, up past the broken chapel, to the oath circle on the hill.' : f.length ? `Put out the ${f.length === 3 ? 'three fires' : f.length === 2 ? 'two fires that are left' : 'last fire'}: ${f.join('; ')}. Take them in any order.` : !s.open ? 'Open the Drowned Gate, at the back of the Forecourt.' : !has(s, 'witch') ? 'Go down through the Drowned Gate, and follow the lights.' : !has(s, 'sovereign') ? 'Go on through the abbey to the throne.' : !has(s, 'warden') ? 'Go on past the last Lantern, to the bell.' : 'The rope is still swinging. Go down to the bell and decide what to do with it.' }
