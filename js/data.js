// All game content lives here: flowers, boons, powers, upgrades, milestones, trials.

export const FLOWERS = {
  daisy:     { name: 'Moondaisy',    pts: 1, turns: 0,  unlock: 0,  weight: 10, color: '#f6f1ff', text: 'A gentle, plain bloom.' },
  poppy:     { name: 'Sunpoppy',     pts: 1, turns: 0,  unlock: 0,  weight: 5,  color: '#ff8a4c', text: 'Gives +3 energy on your next turn.' },
  bluebell:  { name: 'Chimebell',    pts: 1, turns: 0,  unlock: 0,  weight: 5,  color: '#7fa8ff', text: 'Its chime gives every other bud +1 turn.' },
  dandelion: { name: 'Wishpuff',     pts: 1, turns: 0,  unlock: 10, weight: 4,  color: '#ffe27a', text: 'Scatters seeds: +2 roots on your next turn.' },
  rose:      { name: 'Velvet rose',  pts: 4, turns: 2,  unlock: 25, weight: 4,  color: '#ff5d86', text: 'Needs two sparks to open. Worth 4.' },
  lotus:     { name: 'Glass lotus',  pts: 2, turns: 0,  unlock: 45, weight: 3,  color: '#ffb3dc', text: 'Thickens every root touching it to the maximum.' },
  starlily:  { name: 'Star lily',    pts: 5, turns: -1, unlock: 75, weight: 2,  color: '#a9fff0', text: 'Rare and impatient. Worth 5.' },
};

// Picked one at a time each time the season turns. They last for the run.
export const BOONS = {
  deep:    { name: 'Deep roots',    max: 2, icon: 'root',  text: 'Idle roots last 1 turn longer before thinning.' },
  bright:  { name: 'Bright heart',  max: 3, icon: 'sun',   text: '+1 energy every turn.' },
  thumb:   { name: 'Green thumb',   max: 2, icon: 'sprout',text: 'Grow 1 more root every turn.' },
  fertile: { name: 'Fertile soil',  max: 1, icon: 'soil',  text: 'New roots start at medium thickness.' },
  patience:{ name: 'Slow dusk',     max: 2, icon: 'moon',  text: 'New buds wait 1 turn longer.' },
  sister:  { name: 'Sister heart',  max: 1, icon: 'heart', text: 'A second golden heart appears. Sparks can start from either.' },
  weave:   { name: 'Woven roots',   max: 1, icon: 'weave', text: 'Roots may cross each other.' },
  encore:  { name: 'Encore',        max: 1, icon: 'star',  text: 'Open 2 or more flowers in one spark and the other buds do not age.' },
  moth:    { name: 'Luna moth',     max: 1, icon: 'moth',  text: 'Every 5 turns a moth opens the bud closest to wilting.' },
  dew:     { name: 'Heavy dew',     max: 1, icon: 'drop',  text: 'Dewdrops appear twice as often and give +3 energy.' },
  mend:    { name: 'Spring rain',   max: 9, icon: 'rain',  text: 'Restore one lost heart petal right away.' },
};

export const POWERS = {
  water: { name: 'Watering can', icon: 'can',    text: 'Tap a bud to give it 3 more turns.' },
  sun:   { name: 'Sunbeam',      icon: 'sun',    text: 'Every root costs just 1 energy this turn, so one spark can reach far.' },
  seeds: { name: 'Seed packet',  icon: 'sprout', text: 'Tap a bud. Medium roots race all the way to it, however far.' },
};

// Bought with nectar in the greenhouse. Permanent; switched off in Daily and Trials so scores stay fair.
export const UPGRADES = {
  petals: { name: 'Hardy heart',  cost: [40, 140], text: '+1 heart petal, so one more bud can wilt.' },
  spark:  { name: 'Warmer heart', cost: [60, 200], text: '+1 energy every turn.' },
  tools:  { name: 'Tool shed',    cost: [30, 110], text: 'Start with +1 charge of every power.' },
  gift:   { name: 'Head start',   cost: [120],     text: 'Choose a boon before the first turn.' },
  choice: { name: 'Keen eye',     cost: [90],      text: 'Choose from 4 boons instead of 3.' },
};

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
  { id: 't36',  stat: 'stars',   goal: 36,  name: 'Perfect every trial', nectar: 150 },
  { id: 'dy5',  stat: 'dailies', goal: 5,   name: 'Play 5 daily gardens', nectar: 50 },
  { id: 'all',  stat: 'kinds',   goal: 7,   name: 'Grow all 7 flowers', nectar: 60 },
];

export const MODES = {
  endless: { name: 'Four Seasons', text: 'The garden grows with every season, and so does the challenge.' },
  daily:   { name: 'Daily Garden', text: 'The same garden for everyone today. 20 turns, best score counts.' },
  trials:  { name: 'Trials',       text: 'Twelve hand-sized puzzles. Open every bud in as few turns as you can.' },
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
];
