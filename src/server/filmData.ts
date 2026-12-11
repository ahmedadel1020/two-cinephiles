import type { MoodId } from '../shared/types.js';

export const MOOD_LABELS: Record<MoodId, string> = {
  any: 'All Cinema',
  indie: 'Indie & A24',
  horror: 'Horror & Thriller',
  classics: 'Classics & Noir',
  scifi: 'Sci-Fi & Mind-Benders',
  new: 'New Releases',
};

export const ICEBREAKERS: string[] = [
  "What's a movie you walked into blind that completely floored you?",
  "If you could erase one film from memory just to watch it for the first time again, which one?",
  "What's your comfort movie that you've rewatched at least five times?",
  "Which director's filmography could you marathon on a rainy weekend?",
  "What's the best needle-drop (song cue) in cinema history?",
  "A movie everyone loves that just didn't click for you—and why?",
  "What's the best theater experience you've ever had with a crowd?",
  "Pick one film from the last 5 years you think will be considered a masterpiece in 2050.",
  "What's an underrated performance that deserved an Oscar nomination?",
  "Which movie ending still haunts you days later?",
  "What's your favorite opening 10 minutes of any film?",
  "Which foreign-language film do you recommend to almost everyone?",
  "What's the scariest non-horror movie you've ever seen?",
  "What's your go-to 90-minute tight movie recommendation?",
];

export const HOT_TAKES: string[] = [
  'Intermissions should return for every theatrical release over 150 minutes.',
  'A 95-minute tight thriller almost always beats a bloated 3-hour epic.',
  'Spoilers rarely ruin a truly great film—execution matters more than surprise.',
  'Practical effects age infinitely better than photorealistic CGI.',
  'Voice-over narration is underrated when used with style (Goodfellas, Sunset Blvd).',
  'Streaming algorithms are quietly killing mid-budget original movies.',
  'Film scores have become too ambient—cinema needs memorable melodies again.',
  'Watching a movie on a phone should count as a felony in Letterboxd.',
  'Most remakes are pointless, except when the original had a flawed execution.',
  'Black-and-white cinematography still hits harder for noir and psychological drama.',
  'Comedy is the hardest genre to sustain and deserves way more awards respect.',
  'Post-credits scenes trained audiences to treat endings like commercials.',
];

export interface TriviaItem {
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  fact: string;
}

export const TRIVIA_BANK: TriviaItem[] = [
  {
    question: 'Which 2019 film was the first non-English-language winner of the Academy Award for Best Picture?',
    options: ['Roma', 'Parasite', 'Drive My Car', 'Oldboy'],
    correctIndex: 1,
    fact: 'Bong Joon-ho’s Parasite won 4 Oscars at the 92nd Academy Awards, including Best Picture and Best Director.',
  },
  {
    question: 'In Stanley Kubrick’s 2001: A Space Odyssey, roughly how many minutes pass before the first line of spoken dialogue?',
    options: ['5 minutes', '12 minutes', '25 minutes', '40 minutes'],
    correctIndex: 2,
    fact: 'About 25 minutes pass during the "Dawn of Man" sequence before any dialogue is spoken.',
  },
  {
    question: 'Which Alfred Hitchcock film was edited to look like a single continuous take using hidden cuts?',
    options: ['Vertigo', 'Rope', 'Rear Window', 'Dial M for Murder'],
    correctIndex: 1,
    fact: 'Rope (1948) used 10-minute camera magazine reels joined with hidden pans across backs and furniture.',
  },
  {
    question: 'Who composed the iconic score for Spirited Away, Princess Mononoke, and My Neighbor Totoro?',
    options: ['Ryuichi Sakamoto', 'Joe Hisaishi', 'Yoko Kanno', 'Toru Takemitsu'],
    correctIndex: 1,
    fact: 'Joe Hisaishi has scored nearly all of Hayao Miyazaki’s feature films since Nausicaä (1984).',
  },
  {
    question: 'Which film popularized the bullet-time 360-degree camera rig effect in 1999?',
    options: ['Fight Club', 'The Matrix', 'Dark City', 'eXistenZ'],
    correctIndex: 1,
    fact: 'The Matrix used an array of 120 still cameras triggered sequentially around the actors.',
  },
  {
    question: 'Which French New Wave director made Breathless (À bout de souffle) in 1960?',
    options: ['François Truffaut', 'Jean-Luc Godard', 'Agnès Varda', 'Éric Rohmer'],
    correctIndex: 1,
    fact: 'Godard famously used jump cuts to break classical continuity editing rules.',
  },
  {
    question: 'In Mad Max: Fury Road, roughly what percentage of the action effects were captured practically on set?',
    options: ['About 30%', 'About 50%', 'Over 80%', '100%'],
    correctIndex: 2,
    fact: 'George Miller relied heavily on real stunts and modified desert vehicles, reserving CGI mostly for rig removal and duststorms.',
  },
  {
    question: 'Which cinematographer shot Blade Runner 2049, No Country for Old Men, and 1917?',
    options: ['Emmanuel Lubezki', 'Roger Deakins', 'Hoyte van Hoytema', 'Robert Richardson'],
    correctIndex: 1,
    fact: 'Roger Deakins finally won his first Oscar for Blade Runner 2049 after 13 prior nominations.',
  },
];

export const RANK_DECKS: string[][] = [
  ['Parasite (2019)', 'The Godfather (1972)', 'Spirited Away (2001)', 'Mad Max: Fury Road (2015)', 'Mulholland Drive (2001)'],
  ['In the Mood for Love (2000)', 'Alien (1979)', 'Pulp Fiction (1994)', '2001: A Space Odyssey (1968)', 'Whiplash (2014)'],
  ['The Thing (1982)', 'Hereditary (2018)', 'The Shining (1980)', 'Get Out (2017)', 'Psycho (1960)'],
  ['Arrival (2016)', 'Blade Runner (1982)', 'Interstellar (2014)', 'Children of Men (2006)', 'Everything Everywhere All at Once (2022)'],
  ['Martin Scorsese', 'Hayao Miyazaki', 'Denis Villeneuve', 'Céline Sciamma', 'Stanley Kubrick'],
];

export interface GuessFilmItem {
  title: string;
  aliases: string[];
  clues: [string, string, string];
}

export const GUESS_BANK: GuessFilmItem[] = [
  {
    title: 'Parasite',
    aliases: ['parasite'],
    clues: [
      '2019 · South Korean dark comedy thriller',
      'Directed by Bong Joon-ho · A family infiltrates a wealthy household one job at a time',
      'Clue: A scholar’s rock, a basement bunker, and ram-don (chapaguri)',
    ],
  },
  {
    title: 'The Shining',
    aliases: ['shining', 'the shining'],
    clues: [
      '1980 · Psychological horror',
      'Directed by Stanley Kubrick · Winter caretakers in an isolated Colorado hotel',
      'Clue: Room 237, a hedge maze, and "All work and no play..."',
    ],
  },
  {
    title: 'Arrival',
    aliases: ['arrival'],
    clues: [
      '2016 · Cerebral sci-fi drama',
      'Directed by Denis Villeneuve · A linguist tries to decode an alien language',
      'Clue: Twelve obsidian shells hover above Earth; time is non-linear',
    ],
  },
  {
    title: 'Whiplash',
    aliases: ['whiplash'],
    clues: [
      '2014 · Psychological music drama',
      'Directed by Damien Chazelle · An ambitious jazz drummer clashes with his abusive teacher',
      'Clue: "Not quite my tempo."',
    ],
  },
  {
    title: 'Spirited Away',
    aliases: ['spirited away', 'sen to chihiro'],
    clues: [
      '2001 · Japanese animated fantasy',
      'Directed by Hayao Miyazaki · A 10-year-old girl enters a spirit bathhouse after her parents turn into pigs',
      'Clue: No-Face, a paper-bird chase, and a train gliding over shallow water',
    ],
  },
  {
    title: 'In the Mood for Love',
    aliases: ['in the mood for love', 'fa yeung nin wah'],
    clues: [
      '2000 · Hong Kong romantic drama',
      'Directed by Wong Kar-wai · Two neighbors in 1962 suspect their spouses are having an affair',
      'Clue: Slow-motion noodle runs, cheongsams, and whispers into a tree hollow at Angkor Wat',
    ],
  },
  {
    title: 'Get Out',
    aliases: ['get out'],
    clues: [
      '2017 · Social thriller / horror',
      'Directed by Jordan Peele · A Black photographer visits his white girlfriend’s family estate',
      'Clue: A teacup spoon stir, the Sunken Place, and a camera flash',
    ],
  },
  {
    title: 'Oldboy',
    aliases: ['oldboy', 'old boy'],
    clues: [
      '2003 · South Korean neo-noir thriller',
      'Directed by Park Chan-wook · Imprisoned in a private hotel-like room for 15 years without explanation',
      'Clue: Live octopus at a sushi bar and a side-scrolling hammer hallway fight',
    ],
  },
];

export function pickRandom<T>(arr: readonly T[], exclude?: T): T {
  if (arr.length === 0) {
    throw new Error('Cannot pick from empty array');
  }
  if (arr.length === 1 || exclude === undefined) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  const filtered = arr.filter((x) => x !== exclude);
  const pool = filtered.length > 0 ? filtered : arr;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
