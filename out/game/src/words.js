// The word list: every blend is hand-picked, with its two source words, a one-line clue
// (the definition of the blend), and a difficulty tier (1 easy, 2 medium, 3 hard).
// A game takes 3 from tier 1, 3 from tier 2 and 2 from tier 3, so the rounds get harder
// as they go. Each row: [blend, first word, second word, clue, tier].

const BLENDS = [
  ['brunch', 'breakfast', 'lunch', 'the late-morning meal', 1],
  ['smog', 'smoke', 'fog', 'hazy city air', 1],
  ['motel', 'motor', 'hotel', 'a roadside sleep stop', 1],
  ['spork', 'spoon', 'fork', 'one utensil, two jobs', 1],
  ['podcast', 'ipod', 'broadcast', 'a show you download and hear', 1],
  ['blog', 'web', 'log', 'an online diary', 1],
  ['email', 'electronic', 'mail', 'letters at light speed', 1],
  ['vlog', 'video', 'blog', 'a diary you watch', 1],
  ['sitcom', 'situation', 'comedy', 'thirty minutes of funny trouble', 1],
  ['romcom', 'romantic', 'comedy', 'love, with jokes', 1],
  ['frenemy', 'friend', 'enemy', 'a pal you can\'t quite trust', 1],
  ['hangry', 'hungry', 'angry', 'angry because dinner is late', 1],
  ['staycation', 'stay', 'vacation', 'a holiday at home', 1],
  ['glamping', 'glamorous', 'camping', 'camping with a proper bed', 1],
  ['chillax', 'chill', 'relax', 'to unwind, twice over', 1],
  ['froyo', 'frozen', 'yogurt', 'ice cream\'s lighter cousin', 1],
  ['webinar', 'web', 'seminar', 'a seminar on your screen', 2],
  ['emoticon', 'emotion', 'icon', 'a feeling in punctuation', 2],
  ['workaholic', 'work', 'alcoholic', 'can\'t switch off, ever', 2],
  ['cyborg', 'cybernetic', 'organism', 'part human, part machine', 2],
  ['edutainment', 'education', 'entertainment', 'learning that feels like play', 2],
  ['docudrama', 'documentary', 'drama', 'a true story, acted out', 2],
  ['dramedy', 'drama', 'comedy', 'tears and laughs in one show', 2],
  ['biopic', 'biography', 'picture', 'a life story on film', 2],
  ['netiquette', 'network', 'etiquette', 'good manners online', 2],
  ['netizen', 'internet', 'citizen', 'a citizen of the web', 2],
  ['malware', 'malicious', 'software', 'software up to no good', 2],
  ['freeware', 'free', 'software', 'software that costs nothing', 2],
  ['camcorder', 'camera', 'recorder', 'film it and keep it', 2],
  ['modem', 'modulator', 'demodulator', 'the box that talks to the internet', 2],
  ['pixel', 'picture', 'element', 'the tiniest dot of a picture', 2],
  ['telethon', 'television', 'marathon', 'a very long charity broadcast', 2],
  ['ginormous', 'gigantic', 'enormous', 'very, very big', 3],
  ['guesstimate', 'guess', 'estimate', 'a rough number, roughly', 3],
  ['fantabulous', 'fantastic', 'fabulous', 'wonderfully over the top', 3],
  ['chortle', 'chuckle', 'snort', 'a laugh that snorts', 3],
  ['slithy', 'lithe', 'slimy', 'smooth and slimy at once', 3],
  ['frumious', 'fuming', 'furious', 'furious and fuming', 3],
  ['galumph', 'gallop', 'triumph', 'to bound along proudly', 3],
  ['snark', 'snide', 'remark', 'a comment with teeth', 3],
  ['zedonk', 'zebra', 'donkey', 'stripes, with a stubborn streak', 3],
  ['liger', 'lion', 'tiger', 'the biggest cat of all', 3],
  ['tigon', 'tiger', 'lion', 'a liger, the other way round', 3],
  ['beefalo', 'beef', 'buffalo', 'a cow with a wild side', 3],
  ['dorgi', 'dachshund', 'corgi', 'a royal sausage dog', 3],
  ['cockapoo', 'cocker', 'poodle', 'a very good boy, twice over', 3],
  ['doomscroll', 'doom', 'scrolling', 'bad news, one swipe after another', 3],
  ['bingewatch', 'binge', 'watch', 'one more episode, at 3 a.m.', 3],
  ['photobomb', 'photo', 'bomb', 'ruining a picture, on purpose', 3],
];

/** Fisher-Yates shuffle of a copy, driven by the seeded random function. */
function shuffled(list, random) {
  const out = list.slice();
  for (let index = out.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const held = out[index];
    out[index] = out[other];
    out[other] = held;
  }
  return out;
}

/**
 * One game's eight rounds: the first three from tier 1, the next three from tier 2,
 * the last two from tier 3, each tier shuffled by the seed. The same seed always
 * deals the same eight rounds in the same order.
 */
export function pickGameWords(random) {
  const byTier = [[], [], []];
  for (const row of BLENDS) byTier[row[4] - 1].push(row);
  const picked = [
    ...shuffled(byTier[0], random).slice(0, 3),
    ...shuffled(byTier[1], random).slice(0, 3),
    ...shuffled(byTier[2], random).slice(0, 2),
  ];
  return picked.map((row) => ({
    blend: row[0].toUpperCase(),
    first: row[1].toUpperCase(),
    second: row[2].toUpperCase(),
    clue: row[3],
    tier: row[4],
  }));
}
