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
  {
    question: 'Which 1994 prison drama tops IMDb’s Top 250 despite flopping in its original theatrical run?',
    options: ['Goodfellas', 'The Shawshank Redemption', 'Pulp Fiction', 'Forrest Gump'],
    correctIndex: 1,
    fact: 'The Shawshank Redemption earned 7 Oscar nominations and exploded on VHS rentals before becoming a perennial #1.',
  },
  {
    question: 'In Inception, what object does Cobb use as his totem to test whether he is dreaming?',
    options: ['A loaded die', 'A chess piece', 'A spinning top', 'A poker chip'],
    correctIndex: 2,
    fact: 'Mal originally owned the spinning top; Cobb’s true totem is widely theorized to be his wedding ring.',
  },
  {
    question: 'Which movie was the first feature film created entirely with computer animation (CGI) in 1995?',
    options: ['A Bug’s Life', 'Toy Story', 'Shrek', 'Antz'],
    correctIndex: 1,
    fact: 'Pixar’s Toy Story pioneered full-length CGI animation and earned John Lasseter a Special Achievement Oscar.',
  },
  {
    question: 'Which 1997 blockbuster held the #1 all-time box office record for 12 years until Avatar?',
    options: ['Jurassic Park', 'Titanic', 'The Lion King', 'Star Wars'],
    correctIndex: 1,
    fact: 'James Cameron’s Titanic won 11 Academy Awards and was the first film to cross $1 billion worldwide.',
  },
  {
    question: 'Which 2003 fantasy epic swept all 11 of its Academy Award nominations, tying the all-time Oscar record?',
    options: ['Gladiator', 'The Return of the King', 'Avatar', 'Braveheart'],
    correctIndex: 1,
    fact: 'The Lord of the Rings: The Return of the King won 11/11 Oscars, matching Ben-Hur and Titanic.',
  },
  {
    question: 'In Interstellar, how many Earth years pass on the surface for every hour spent on Miller’s ocean planet?',
    options: ['1 year', '7 years', '23 years', '50 years'],
    correctIndex: 1,
    fact: 'Due to gravitational time dilation near Gargantua, 1 hour on Miller’s planet equals 7 years on Earth.',
  },
  {
    question: 'Which actor improvised the famous "You talkin’ to me?" mirror monologue in Taxi Driver?',
    options: ['Al Pacino', 'Robert De Niro', 'Dustin Hoffman', 'Jack Nicholson'],
    correctIndex: 1,
    fact: 'Paul Schrader’s script simply read "Travis looks in the mirror"; De Niro improvised the lines.',
  },
  {
    question: 'In Jurassic Park, roughly how many minutes of the T. rex and dinosaurs on screen were CGI vs. animatronics?',
    options: ['4 minutes CGI', '25 minutes CGI', '45 minutes CGI', '60 minutes CGI'],
    correctIndex: 0,
    fact: 'Only about 4–6 minutes of Jurassic Park used CGI; the rest relied on Stan Winston’s life-size practical animatronics.',
  },
  {
    question: 'Which 2023 phenomenon saw two major studio films open on the exact same July weekend and gross over $2.4B combined?',
    options: ['Dune & Wonka', 'Barbenheimer (Barbie & Oppenheimer)', 'Top Gun & Avatar', 'Spider-Verse & Elemental'],
    correctIndex: 1,
    fact: 'Barbie ($1.44B) and Oppenheimer ($976M) turned July 21, 2023 into a global theatrical event.',
  },
  {
    question: 'Who directed both The Godfather (1972) and Apocalypse Now (1979)?',
    options: ['Martin Scorsese', 'Francis Ford Coppola', 'Brian De Palma', 'Sidney Lumet'],
    correctIndex: 1,
    fact: 'Coppola won Best Picture for both The Godfather and The Godfather Part II within three years.',
  },
];

export const RANK_DECKS: string[][] = [
  ['Parasite (2019)', 'The Godfather (1972)', 'Spirited Away (2001)', 'Mad Max: Fury Road (2015)', 'Mulholland Drive (2001)'],
  ['In the Mood for Love (2000)', 'Alien (1979)', 'Pulp Fiction (1994)', '2001: A Space Odyssey (1968)', 'Whiplash (2014)'],
  ['The Thing (1982)', 'Hereditary (2018)', 'The Shining (1980)', 'Get Out (2017)', 'Psycho (1960)'],
  ['Arrival (2016)', 'Blade Runner (1982)', 'Interstellar (2014)', 'Children of Men (2006)', 'Everything Everywhere All at Once (2022)'],
  ['Martin Scorsese', 'Hayao Miyazaki', 'Denis Villeneuve', 'Céline Sciamma', 'Stanley Kubrick'],
  ['Goodfellas (1990)', 'The Silence of the Lambs (1991)', 'Fargo (1996)', 'The Matrix (1999)', 'Magnolia (1999)'],
  ['Moonlight (2016)', 'Past Lives (2023)', 'Portrait of a Lady on Fire (2019)', 'Aftersun (2022)', 'La La Land (2016)'],
  ['No Country for Old Men (2007)', 'There Will Be Blood (2007)', 'Zodiac (2007)', 'Superbad (2007)', 'Ratatouille (2007)'],
  ['Oppenheimer (2023)', 'Dune: Part Two (2024)', 'Anatomy of a Fall (2023)', 'The Holdovers (2023)', 'Poor Things (2023)'],
  ['Oldboy (2003)', 'Memories of Murder (2003)', 'The Handmaiden (2016)', 'Decision to Leave (2022)', 'Train to Busan (2016)'],
  ['The Dark Knight (2008)', 'Inception (2010)', 'Memento (2000)', 'The Prestige (2006)', 'Dunkirk (2017)'],
  ['Inglourious Basterds (2009)', 'Django Unchained (2012)', 'Kill Bill: Vol. 1 (2003)', 'Reservoir Dogs (1992)', 'Once Upon a Time in Hollywood (2019)'],
  ['Se7en (1995)', 'Fight Club (1999)', 'The Social Network (2010)', 'Gone Girl (2014)', 'Zodiac (2007)'],
  ['Princess Mononoke (1997)', 'My Neighbor Totoro (1988)', 'Howl’s Moving Castle (2004)', 'The Boy and the Heron (2023)', 'Kiki’s Delivery Service (1989)'],
  ['Spider-Man: Into the Spider-Verse (2018)', 'WALL·E (2008)', 'Toy Story (1995)', 'The Iron Giant (1999)', 'Fantastic Mr. Fox (2009)'],
  ['Chinatown (1974)', 'Taxi Driver (1976)', 'Apocalypse Now (1979)', 'Jaws (1975)', 'Dog Day Afternoon (1975)'],
  ['Vertigo (1958)', 'Rear Window (1954)', '12 Angry Men (1957)', 'Sunset Blvd. (1950)', 'Casablanca (1942)'],
  ['Before Sunrise (1995)', 'Eternal Sunshine of the Spotless Mind (2004)', 'Lost in Translation (2003)', 'Punch-Drunk Love (2002)', 'Her (2013)'],
  ['Midsommar (2019)', 'The Lighthouse (2019)', 'The Witch (2015)', 'Talk to Me (2022)', 'It Follows (2014)'],
  ['John Wick (2014)', 'Die Hard (1988)', 'Terminator 2: Judgment Day (1991)', 'The Raid (2011)', 'Mission: Impossible – Fallout (2018)'],
  ['Uncut Gems (2019)', 'Drive (2011)', 'Nightcrawler (2014)', 'Sicario (2015)', 'Prisoners (2013)'],
  ['City of God (2002)', 'La Haine (1995)', 'Pan’s Labyrinth (2006)', 'Cinema Paradiso (1988)', 'The Lives of Others (2006)'],
  ['The Grand Budapest Hotel (2014)', 'Knives Out (2019)', 'Hot Fuzz (2007)', 'The Big Lebowski (1998)', 'In Bruges (2008)'],
  ['Bong Joon-ho', 'Park Chan-wook', 'David Fincher', 'Paul Thomas Anderson', 'Greta Gerwig'],
  ['The Shawshank Redemption (1994)', 'Forrest Gump (1994)', 'The Lion King (1994)', 'Pulp Fiction (1994)', 'Léon: The Professional (1994)'],
  ['Titanic (1997)', 'Jurassic Park (1993)', 'Avatar (2009)', 'Top Gun: Maverick (2022)', 'Avengers: Endgame (2019)'],
  ['Barbie (2023)', 'La La Land (2016)', 'Little Women (2019)', 'Lady Bird (2017)', 'Clueless (1995)'],
  ['The Wolf of Wall Street (2013)', 'Shutter Island (2010)', 'Catch Me If You Can (2002)', 'Inception (2010)', 'The Departed (2006)'],
  ['The Fellowship of the Ring (2001)', 'The Two Towers (2002)', 'The Return of the King (2003)', 'Harry Potter & the Prisoner of Azkaban (2004)', 'Pirates of the Caribbean (2003)'],
  ['Inside Out (2015)', 'Coco (2017)', 'Up (2009)', 'Finding Nemo (2003)', 'The Incredibles (2004)'],
  ['Spider-Man 2 (2004)', 'Logan (2017)', 'The Dark Knight (2008)', 'Into the Spider-Verse (2018)', 'The Batman (2022)'],
  ['Gladiator (2000)', 'Braveheart (1995)', 'Dune (2021)', '300 (2006)', 'The Northman (2022)'],
];

export const RANK_MOVIE_POOL: string[] = [
  'The Godfather (1972)',
  'The Godfather Part II (1974)',
  'Goodfellas (1990)',
  'Pulp Fiction (1994)',
  'Parasite (2019)',
  'Spirited Away (2001)',
  'In the Mood for Love (2000)',
  '2001: A Space Odyssey (1968)',
  'Mulholland Drive (2001)',
  'There Will Be Blood (2007)',
  'No Country for Old Men (2007)',
  'Mad Max: Fury Road (2015)',
  'Blade Runner 2049 (2017)',
  'Whiplash (2014)',
  'Eternal Sunshine of the Spotless Mind (2004)',
  'Portrait of a Lady on Fire (2019)',
  'City of God (2002)',
  'Memories of Murder (2003)',
  'Oldboy (2003)',
  'The Shawshank Redemption (1994)',
  'Taxi Driver (1976)',
  'Chinatown (1974)',
  '12 Angry Men (1957)',
  'Vertigo (1958)',
  'Psycho (1960)',
  'Alien (1979)',
  'The Thing (1982)',
  'The Shining (1980)',
  'Jurassic Park (1993)',
  'The Matrix (1999)',
  'Se7en (1995)',
  'The Silence of the Lambs (1991)',
  'Fargo (1996)',
  'The Truman Show (1998)',
  'Before Sunrise (1995)',
  'La La Land (2016)',
  'Moonlight (2016)',
  'Get Out (2017)',
  'Arrival (2016)',
  'Children of Men (2006)',
  'Pan’s Labyrinth (2006)',
  'The Social Network (2010)',
  'Interstellar (2014)',
  'The Dark Knight (2008)',
  'Spider-Man: Into the Spider-Verse (2018)',
  'Everything Everywhere All at Once (2022)',
  'Aftersun (2022)',
  'Past Lives (2023)',
  'Oppenheimer (2023)',
  'Dune: Part Two (2024)',
  'Barbie (2023)',
  'Titanic (1997)',
  'Forrest Gump (1994)',
  'Inception (2010)',
  'The Wolf of Wall Street (2013)',
  'The Departed (2006)',
  'Good Will Hunting (1997)',
  'The Lord of the Rings: The Return of the King (2003)',
  'Avengers: Endgame (2019)',
  'Top Gun: Maverick (2022)',
  'Gladiator (2000)',
  'Toy Story (1995)',
  'Up (2009)',
  'Ratatouille (2007)',
  'Joker (2019)',
  'Fight Club (1999)',
  'Shutter Island (2010)',
  'The Batman (2022)',
];

export function pickRankDeck(): string[] {
  if (Math.random() < 0.7) {
    return shuffle(pickRandom(RANK_DECKS));
  }
  return shuffle(RANK_MOVIE_POOL).slice(0, 5);
}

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
  {
    title: 'Interstellar',
    aliases: ['interstellar'],
    clues: [
      '2014 · Epic space sci-fi drama',
      'Directed by Christopher Nolan · Astronauts travel through a wormhole near Saturn to save humanity',
      'Clue: "Do not go gentle into that good night," TARS, and a five-dimensional tesseract behind a bookshelf',
    ],
  },
  {
    title: 'Inception',
    aliases: ['inception'],
    clues: [
      '2010 · Sci-fi heist thriller',
      'Directed by Christopher Nolan · Thieves plant an idea deep inside a target’s subconscious',
      'Clue: Folding Paris streets, a rotating hotel hallway fight, and a spinning top',
    ],
  },
  {
    title: 'The Dark Knight',
    aliases: ['dark knight', 'the dark knight'],
    clues: [
      '2008 · Superhero crime thriller',
      'Directed by Christopher Nolan · Gotham’s vigilante faces an agent of chaos in purple',
      'Clue: "Why so serious?" and a pencil disappearing trick',
    ],
  },
  {
    title: 'The Godfather',
    aliases: ['godfather', 'the godfather'],
    clues: [
      '1972 · Crime drama epic',
      'Directed by Francis Ford Coppola · An aging mob patriarch hands his empire to his reluctant youngest son',
      'Clue: A wedding day favor, a severed horse head, and "Leave the gun. Take the cannoli."',
    ],
  },
  {
    title: 'Pulp Fiction',
    aliases: ['pulp fiction'],
    clues: [
      '1994 · Non-linear crime comedy-drama',
      'Directed by Quentin Tarantino · Intertwining stories of Los Angeles hitmen, a boxer, and a gangster’s wife',
      'Clue: A glowing briefcase, a Royale with Cheese, and an adrenaline shot',
    ],
  },
  {
    title: 'Fight Club',
    aliases: ['fight club'],
    clues: [
      '1999 · Satirical psychological drama',
      'Directed by David Fincher · An insomniac office worker teams up with a charismatic soap salesman',
      'Clue: "The first rule..." and Pixies playing as buildings collapse',
    ],
  },
  {
    title: 'The Matrix',
    aliases: ['matrix', 'the matrix'],
    clues: [
      '1999 · Cyberpunk sci-fi action',
      'Directed by the Wachowskis · A computer hacker learns reality is a simulated prison run by machines',
      'Clue: Red pill vs. blue pill, falling green code, and dodging bullets in slow motion',
    ],
  },
  {
    title: 'The Shawshank Redemption',
    aliases: ['shawshank redemption', 'the shawshank redemption', 'shawshank'],
    clues: [
      '1994 · Prison drama',
      'Directed by Frank Darabont · A banker wrongly convicted of murder forms a decades-long friendship behind bars',
      'Clue: A Rita Hayworth poster, a rock hammer inside a Bible, and crawling to freedom in the rain',
    ],
  },
  {
    title: 'Jurassic Park',
    aliases: ['jurassic park'],
    clues: [
      '1993 · Sci-fi adventure thriller',
      'Directed by Steven Spielberg · A billionaire invites experts to preview a cloned-dinosaur island theme park',
      'Clue: Ripples in a cup of water, amber-trapped mosquitoes, and "Clever girl"',
    ],
  },
  {
    title: 'Titanic',
    aliases: ['titanic'],
    clues: [
      '1997 · Historical romance disaster epic',
      'Directed by James Cameron · Two passengers from different social classes fall in love aboard a doomed ocean liner',
      'Clue: The Heart of the Ocean diamond, "I’m flying," and a wooden door in freezing Atlantic water',
    ],
  },
  {
    title: 'La La Land',
    aliases: ['la la land'],
    clues: [
      '2016 · Romantic musical drama',
      'Directed by Damien Chazelle · An aspiring actress and a jazz pianist chase their dreams in Los Angeles',
      'Clue: A highway traffic dance number, purple sunset hills, and a bittersweet "what-if" montage',
    ],
  },
  {
    title: 'The Truman Show',
    aliases: ['truman show', 'the truman show'],
    clues: [
      '1998 · Satirical sci-fi comedy-drama',
      'Directed by Peter Weir · A man doesn’t know his entire life is a 24/7 reality TV broadcast inside a giant dome',
      'Clue: A stage light falls from the sky and "In case I don’t see ya, good afternoon, good evening, and good night"',
    ],
  },
  {
    title: 'Spider-Man: Into the Spider-Verse',
    aliases: ['spider man into the spider verse', 'into the spider verse', 'spider verse'],
    clues: [
      '2018 · Animated superhero adventure',
      'A Brooklyn teenager gets bitten by a radioactive spider and meets alternate-dimension heroes',
      'Clue: Comic-book halftone dots, "What’s Up Danger," and a leap of faith',
    ],
  },
  {
    title: 'Oppenheimer',
    aliases: ['oppenheimer'],
    clues: [
      '2023 · Biographical thriller',
      'Directed by Christopher Nolan · The theoretical physicist who led the Manhattan Project in Los Alamos',
      'Clue: Black-and-white vs. color timelines, Trinity test silence, and a Senate confirmation hearing',
    ],
  },
  {
    title: 'Barbie',
    aliases: ['barbie'],
    clues: [
      '2023 · Fantasy comedy',
      'Directed by Greta Gerwig · A doll leaves a pastel utopia for the real world after sudden existential thoughts',
      'Clue: Flat feet, Mojo Dojo Casa House, and "I’m Just Ken"',
    ],
  },
  {
    title: 'Dune',
    aliases: ['dune', 'dune part one', 'dune part two'],
    clues: [
      '2021 · Sci-fi epic',
      'Directed by Denis Villeneuve · A noble family takes control of a deadly desert planet holding the universe’s rarest resource',
      'Clue: Sandworms, blue eyes, and "Fear is the mind-killer"',
    ],
  },
  {
    title: 'Everything Everywhere All at Once',
    aliases: ['everything everywhere all at once', 'eeaao'],
    clues: [
      '2022 · Absurdist sci-fi action comedy-drama',
      'A stressed laundromat owner must connect with parallel-universe versions of herself to save the multiverse',
      'Clue: Googly eyes, hot dog fingers, and an everything bagel',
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
