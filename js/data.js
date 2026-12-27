// All game content lives here: flowers, boons, powers, upgrades, milestones, trials.

export const FLOWERS = {
  daisy:     { name: 'Moondaisy',    pts: 1, turns: 0,  unlock: 0,  weight: 10, color: '#f6f1ff', text: 'A gentle, plain bloom.' },
  poppy:     { name: 'Sunpoppy',     pts: 1, turns: 0,  unlock: 0,  weight: 5,  color: '#ff8a4c', text: 'Gives +3 energy on your next turn.' },
  bluebell:  { name: 'Chimebell',    pts: 1, turns: 0,  unlock: 0,  weight: 5,  color: '#7fa8ff', text: 'Its chime gives every other bud +1 turn.' },
  dandelion: { name: 'Wishpuff',     pts: 1, turns: 0,  unlock: 10, weight: 4,  color: '#ffe27a', text: 'Scatters seeds: +2 roots on your next turn.' },
  rose:      { name: 'Velvet rose',  pts: 4, turns: 2,  unlock: 25, weight: 4,  color: '#ff5d86', text: 'Needs two sparks to open. Worth 4.' },
  lotus:     { name: 'Glass lotus',  pts: 2, turns: 0,  unlock: 45, weight: 3,  color: '#ffb3dc', text: 'Thickens every root touching it to the maximum.' },
  starlily:  { name: 'Star lily',    pts: 5, turns: -1, unlock: 75, weight: 2,  color: '#a9fff0', text: 'Rare and impatient. Worth 5.' },
  // Island natives: each grows on its own island, then joins Four Seasons once that island is behind you.
  iris:      { name: 'Sheath iris',   pts: 2, turns: 0, isle: 1, weight: 4, color: '#8a6cc4', text: 'Thickens every root this spark crossed to the maximum.' },
  aster:     { name: 'Rest aster',    pts: 1, turns: 0, isle: 2, weight: 4, color: '#5b6fb5', text: 'No bud ages this turn.' },
  twin:      { name: 'Twinflower',    pts: 1, turns: 0, isle: 3, weight: 4, color: '#e58fa6', text: 'Sends a root to the nearest bud that isn’t joined yet.' },
  hush:      { name: 'Hush poppy',    pts: 1, turns: 0, isle: 4, weight: 4, color: '#9db8c9', text: 'Calms the most urgent bud: it waits 3 turns longer.' },
  dahlia:    { name: 'Wonder dahlia', pts: 1, turns: 0, isle: 5, weight: 4, color: '#d8517f', text: 'A surprise: worth anything from 1 to 6 points.' },
  plum:      { name: 'Plum blossom',  pts: 1, turns: 0, isle: 6, weight: 4, color: '#eab0bd', text: 'Clears up to 5 idle thin roots. Each gives +1 energy next turn.' },
  forget:    { name: 'Forget-me-not', pts: 2, turns: 0, isle: 7, weight: 4, color: '#6fa3dc', text: 'Remembers: repeats the ability of the last flower you opened.' },
};
export const COMMON = Object.keys(FLOWERS).filter(f => !FLOWERS[f].isle);

// The prestige campaign. Each island changes one rule, taken from how real neurons work.
export const ISLES = [
  { rule: 'myelin', name: 'Myelin Isle', idea: 'Saltatory conduction', native: 'iris', flowers: ['daisy', 'poppy', 'iris'], goal: { stat: 'bloom', n: 36 }, turns: 0,
    text: 'Fully thick roots are free to cross, but thin ones cost 4. Build a fast highway.',
    science: 'Many nerve fibers are wrapped in myelin, a fatty sheath with small gaps called nodes of Ranvier. The signal is renewed only at the gaps, so it seems to leap from one to the next. That is faster and takes less energy.' },
  { rule: 'refractory', name: 'Refractory Shoals', idea: 'The refractory period', native: 'aster', flowers: ['daisy', 'bluebell', 'dandelion', 'aster'], goal: { stat: 'bloom', n: 42 }, turns: 0,
    text: 'A root that just carried a spark must rest for a turn. Keep a second way open.',
    science: 'Right after a neuron fires, its sodium channels need a moment to reset, and for about a millisecond it can’t fire again. This limits how fast it can signal, and helps the signal travel one way instead of turning back.' },
  { rule: 'hebb', name: 'Hebb’s Reef', idea: 'Hebbian learning', native: 'twin', flowers: ['daisy', 'poppy', 'dandelion', 'twin'], goal: { stat: 'bloom', n: 28 }, turns: 1,
    text: 'A dotted arc joins two buds that open only when one spark reaches both. The roots between them then turn thick.',
    science: 'In 1949 Donald Hebb proposed that when one neuron keeps helping another to fire, their connection grows stronger. Carla Shatz later put it as “cells that fire together wire together”. Long-term potentiation, seen in real synapses, fits the idea.' },
  { rule: 'quiet', name: 'The Quiet Atoll', idea: 'Inhibition', native: 'hush', flowers: ['daisy', 'poppy', 'lotus', 'hush'], goal: { stat: 'bloom', n: 42 }, turns: -1,
    text: 'Buds are hasty here. Passing a blue quiet cap costs 2 extra energy, but no bud ages that turn. The cap then rests for 4 turns.',
    science: 'Not every neuron says “go”. Roughly one in five neurons in the cortex is inhibitory, and most of those use a messenger called GABA to calm their neighbors. Without enough of this brake, activity can run away, as in a seizure.' },
  { rule: 'dopamine', name: 'Dopamine Dunes', idea: 'Reward prediction error', native: 'dahlia', flowers: ['daisy', 'poppy', 'bluebell', 'rose', 'dahlia'], goal: { stat: 'score', n: 100 }, turns: -1,
    text: 'A flower you haven’t opened lately is worth 4 points. Open the same kind again and it is expected, so it pays less. Chase surprises.',
    science: 'Many dopamine neurons don’t signal reward itself. Wolfram Schultz and colleagues found they fire when a reward is better than expected, stay level when it was fully predicted, and dip when an expected reward doesn’t come.' },
  { rule: 'prune', name: 'Pruning Wood', idea: 'Synaptic pruning', native: 'plum', flowers: ['daisy', 'bluebell', 'lotus', 'rose', 'plum'], goal: { stat: 'bloom', n: 42 }, turns: -1,
    text: 'The wood starts overgrown with thin roots, and you can grow only 1 a turn. What you don’t use soon fades. Choose what to keep.',
    science: 'A young brain makes far more synapses than it will keep. Through childhood and adolescence, connections that are used tend to be strengthened, while many that are not are cleared away, partly by immune cells called microglia.' },
  { rule: 'memory', name: 'Hippocampus Harbor', idea: 'Place cells', native: 'forget', flowers: ['daisy', 'poppy', 'bluebell', 'starlily', 'forget'], goal: { stat: 'bloom', n: 36 }, turns: 0,
    text: 'Fog hides each bud after the turn it sprouts, and lifts only on its last turn. Remember where they are.',
    science: 'In 1971 John O’Keefe and Jonathan Dostrovsky described neurons in the rat hippocampus that fire when the animal is in one particular place. Together, such place cells act as a map that helps us find our way and remember where things happened.' },
];

// What each prestige leaves you with, for good. The n-th prestige grants the n-th perk.
export const PERKS = [
  { name: 'Spare petal',    icon: 'petal',  text: '+1 heart petal.' },
  { name: 'Early roots',    icon: 'sprout', text: '+2 roots on the first turn.' },
  { name: 'Deep pockets',   icon: 'can',    text: 'Hold up to 4 charges of each power.' },
  { name: 'Warm wake',      icon: 'sun',    text: '+1 energy every turn.' },
  { name: 'Nectar sense',   icon: 'drop',   text: 'Earn half as much nectar again.' },
  { name: 'Old growth',     icon: 'root',   text: 'Start with four medium roots around the heart.' },
  { name: 'Second nature',  icon: 'star',   text: 'Choose a boon before the first turn.' },
];
// The bar for the first prestige. Each later one needs the current island won.
export const PRESTIGE_BAR = [
  { stat: 'blooms', goal: 300, name: 'Open 300 flowers' },
  { stat: 'season', goal: 4,   name: 'Turn 4 seasons in one garden' },
  { stat: 'firstSet', goal: 12, name: 'Earn 2 stars or more in the first 12 trials' },
];

// Picked one at a time each time the season turns. They last for the run.
export const BOONS = {
  deep:    { name: 'Deep roots',    max: 2, icon: 'root',  text: 'Idle roots last 1 turn longer before thinning.' },
  bright:  { name: 'Bright heart',  max: 3, icon: 'sun',   text: '+1 energy every turn.' },
  thumb:   { name: 'Green thumb',   max: 2, icon: 'sprout',text: 'Grow 1 more root every turn.' },
  fertile: { name: 'Fertile soil',  max: 1, icon: 'soil',  text: 'New roots start at medium thickness.' },
  patience:{ name: 'Slow dusk',     max: 2, icon: 'moon',  text: 'New buds wait 1 turn longer.' },
  sister:  { name: 'Sister heart',  max: 1, icon: 'heart', text: 'A second heart appears. Sparks can start from either.' },
  weave:   { name: 'Woven roots',   max: 1, icon: 'weave', text: 'Roots may cross each other.' },
  encore:  { name: 'Encore',        max: 1, icon: 'star',  text: 'Open 2 or more flowers in one spark and the other buds do not age. Then it rests for 2 turns.' },
  moth:    { name: 'Luna moth',     max: 1, icon: 'moth',  text: 'Every 5 turns a moth opens the bud closest to wilting.' },
  dew:     { name: 'Heavy dew',     max: 1, icon: 'drop',  text: 'Dewdrops appear twice as often and give +3 energy.' },
  mend:    { name: 'Spring rain',   max: 2, icon: 'rain',  text: 'Restore one lost heart petal right away.' },
};

// From the second year of Four Seasons every season brings weather, and later years bring more at once.
export const WEATHER = {
  drought: { name: 'Drought',   icon: 'sun',    text: '2 less energy each turn, and no new dew.' },
  frost:   { name: 'Cold snap', icon: 'snow',   text: 'Idle roots thin 1 turn sooner.' },
  gale:    { name: 'Gale',      icon: 'soil',   text: 'Each turn the wind wears down your 2 thickest idle roots.' },
  haze:    { name: 'Heat haze', icon: 'heat',   text: 'New buds wait 1 turn less.' },
  bramble: { name: 'Brambles',  icon: 'weave',  text: '3 extra stones block the way until the season ends.' },
  rush:    { name: 'Wild growth', icon: 'sprout', text: '1 more bud grows at a time.' },
};

export const POWERS = {
  water: { name: 'Watering can', icon: 'can',    text: 'Tap a bud to give it 3 more turns.' },
  sun:   { name: 'Sunbeam',      icon: 'sun',    text: 'Every root costs just 1 energy this turn, so one spark can reach far.' },
  seeds: { name: 'Seed packet',  icon: 'sprout', text: 'Tap a bud. Medium roots race all the way to it, however far.' },
};

// Bought with nectar in the greenhouse. Permanent; switched off in Daily and Trials so scores stay fair.
export const UPGRADES = {
  petals: { name: 'Hardy heart', icon: 'petal',  cost: [60, 280], text: '+1 heart petal, so one more bud can wilt.' },
  spark:  { name: 'Warmer heart', icon: 'sun', cost: [100, 420], text: '+1 energy every turn.' },
  tools:  { name: 'Tool shed', icon: 'can',    cost: [40, 220], text: 'Start with +1 charge of every power.' },
  gift:   { name: 'Head start', icon: 'sprout',   cost: [240],     text: 'Choose a boon before the first turn.' },
  choice: { name: 'Keen eye', icon: 'star',     cost: [160],     text: 'Choose from 4 boons instead of 3.' },
  pond:   { name: 'Dew pond', icon: 'pond',     cost: [80, 260], text: 'Dew falls more often, and 1 more drop can lie in the garden.' },
  look:   { name: 'Second look', icon: 'swap',  cost: [140, 360], text: 'Once more per garden, swap the boons on offer for new ones.' },
};
// What the first greenhouse charged. Older saves are paid the difference for what they already own (see store.js).
export const OLD_COST = { petals: [40, 140], spark: [60, 200], tools: [30, 110], gift: [120], choice: [90] };

// stat = counter in the profile. Reward is nectar, or a flower when `flower` is set.
export const MILESTONES = [
  { id: 'b10',  stat: 'blooms',  goal: 10,  name: 'First bed',        flower: 'dandelion', nectar: 10 },
  { id: 'b25',  stat: 'blooms',  goal: 25,  name: 'Green fingers',    flower: 'rose',      nectar: 15 },
  { id: 'b45',  stat: 'blooms',  goal: 45,  name: 'Water garden',     flower: 'lotus',     nectar: 20 },
  { id: 'b75',  stat: 'blooms',  goal: 75,  name: 'Night bloomer',    flower: 'starlily',  nectar: 25 },
  { id: 'b200', stat: 'blooms',  goal: 200, name: 'Head gardener',    nectar: 80 },
  { id: 'b500', stat: 'blooms',  goal: 500, name: 'Keeper of the lake', nectar: 200 },
  { id: 'c2',   stat: 'combo',   goal: 2,   name: 'Two in one spark', nectar: 10 },
  { id: 'c3',   stat: 'combo',   goal: 3,   name: 'Three in one spark', nectar: 40 },
  { id: 's2',   stat: 'season',  goal: 2,   name: 'Reach autumn',     nectar: 20 },
  { id: 's3',   stat: 'season',  goal: 3,   name: 'Reach winter',     nectar: 30 },
  { id: 's4',   stat: 'season',  goal: 4,   name: 'See a second spring', nectar: 60 },
  { id: 'd25',  stat: 'dew',     goal: 25,  name: 'Drink 25 dewdrops', nectar: 30 },
  { id: 't12',  stat: 'stars',   goal: 12,  name: 'Earn 12 trial stars', nectar: 40 },
  { id: 't36',  stat: 'stars',   goal: 36,  name: 'Earn 36 trial stars', nectar: 150 },
  { id: 't72',  stat: 'stars',   goal: 72,  name: 'Perfect every trial', nectar: 250 },
  // Beating par: `charge` is a lasting extra charge of that power at the start of every garden, kept through a prestige.
  { id: 'u1',   stat: 'under',   goal: 1,   name: 'Under par',         nectar: 40, charge: 'water' },
  { id: 'u3',   stat: 'under',   goal: 3,   name: 'Under par three times', nectar: 80, charge: 'sun' },
  { id: 'u5',   stat: 'under',   goal: 5,   name: 'Master of trials',  nectar: 150, charge: 'seeds' },
  { id: 'i1',   stat: 'isles',   goal: 1,   name: 'Win your first island', nectar: 40 },
  { id: 'i7',   stat: 'isles',   goal: 7,   name: 'Win all seven islands', nectar: 300 },
  { id: 'dy5',  stat: 'dailies', goal: 5,   name: 'Play 5 daily gardens', nectar: 50 },
  { id: 'all',  stat: 'kinds',   goal: 7,   name: 'Grow all 7 common flowers', nectar: 60 },
];

export const MODES = {
  isle: { name: 'The Archipelago', text: 'Seven islands, each with a rule borrowed from real neurons.' },
  endless: { name: 'Four Seasons', text: 'The garden grows with every season, and so does the challenge.' },
  daily:   { name: 'Daily Garden', text: 'The same garden for everyone today. 20 turns, best score counts.' },
  trials:  { name: 'Trials',       text: 'Small puzzles. Open every bud in as few turns as you can.' },
  zen:     { name: 'Stillwater',   text: 'Nothing wilts and nothing ends. Just grow.' },
};

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

// Rows of the small 5x7 board. H heart, # stone, * dew, letters are buds. `par` is checked by tools/trials.test.mjs.
const K = { d: 'daisy', p: 'poppy', b: 'bluebell', w: 'dandelion', r: 'rose', l: 'lotus', s: 'starlily' };
const T = (name, par, rows) => {
  const t = { name, par, buds: [], stones: [], dew: [], heart: 38 };
  rows.split(' ').join('').split('').forEach((c, i) => {
    const n = (Math.floor(i / 5) + 1) * 7 + i % 5 + 1; // trials sit on the inner 5x7 of the 7x9 grid
    if (c === 'H') t.heart = n; else if (c === '#') t.stones.push(n); else if (c === '*') t.dew.push(n);
    else if (K[c]) t.buds.push({ n, type: K[c] });
  });
  return t;
};
export const TRIALS = [
  T('First light',   1, '..... ..... ..d.. ..... ..H.. ..... .....'),
  T('Two friends',   2, '..... ..... d...d ..... ..H.. ..... .....'),
  T('In a row',      3, '..d.. ..d.. ..... ..... ..H.. ..... .....'),
  T('Stepping stone',3, '..... ..d.. .###. ..... ..H.. ..... .....'),
  T('Morning dew',   3, '..d.. ..*.. ..... ..*.. ..H.. ..... .....'),
  T('Poppy first',   4, 'd.... ..... ...p. ..... ..H.. ..... ....d'),
  T('Velvet',        5, '..... .r... ..... ..... ..H.. ..... ...r.'),
  T('Seed wind',     4, 'd...d ..... ..w.. ..... ..H.. ..... .....'),
  T('The gate',      6, '..d.d ##.## ..... .*... ..H.. ..... d....'),
  T('Lotus road',    5, 'd.d.d ..... ..l.. ..... ..H.. ..... .....'),
  T('Four corners',  6, 'd...d ..... ..... ..H.. ..... ..... d...d'),
  T('Long night',    10, 'r...s .#.#. ..w.. .#*#. ..H.. ..... p...r'),
  // Second set: opens once the first twelve all have 2 stars or more (see FIRST_SET).
  T('Zigzag',        6, 'd...d .#.#. d...d .#.#. ..H.. ..... .....'),
  T('Garden wall',   7, '.d.d. #.#.# ..... ..p.. ..H.. #.#.# .d.d.'),
  T('Rose window',   7, '..r.. .#.#. r...r ..... ..H.. ..... .....'),
  T('Dew ladder',    4, 'd.... *.... .*... #.*.. ..H.. ....# d...d'),
  T('Lily leap',     8, 's...s ..... .#.#. ..*.. ..H.. .#.#. s...s'),
  T('Wind and wheel',11, 'w.d.w ..... d.#.d ..... ..H.. ..... w.d.w'),
  T('Lotus crossing',8, 'd.l.d #...# ..... .#.#. ..H.. ..... d.l.d'),
  T('Three roses',   7, 'r...r ..... .#.#. ..p.. ..H.. ..... ..r..'),
  T('Bell tower',    6, '..b.. .#d#. ..d.. .#d#. ..H.. ..... b...b'),
  T('The long way',  7, '#d#d# ..... #.#.# ..... H.... ..... d.#.d'),
  T('Full bloom',    9, 'd.p.d ..... b.l.b ..... ..H.. ..... d.w.d'),
  T('Night garden',  12, 'd.s.d #.*.# r...r .#.#. ..H.. *...* d.l.d'),
];
export const FIRST_SET = 12;
export const UNDER_NECTAR = 15; // for each turn under par, once per trial. tools/under.mjs finds which pars can be beaten.
