const MOOD_LABELS = {
  any: 'All Cinema',
  indie: 'Indie & A24',
  horror: 'Horror & Thriller',
  classics: 'Classics & Noir',
  scifi: 'Sci-Fi & Mind-Benders',
  new: 'New Releases',
};

const EMOJI_CATEGORIES = [
  {
    id: 'recent',
    label: '🕘',
    title: 'Recent',
    items: [],
  },
  {
    id: 'cinema',
    label: '🎬',
    title: 'Cinema',
    items: [
      ['🎬', 'clapper movie film'],
      ['🍿', 'popcorn cinema snack'],
      ['🎥', 'camera movie'],
      ['🎞️', 'film frames strip'],
      ['📽️', 'projector movie'],
      ['🎭', 'theater drama masks'],
      ['🎟️', 'ticket admission'],
      ['🎫', 'ticket'],
      ['⭐', 'star rating'],
      ['🌟', 'glowing star'],
      ['🏆', 'trophy oscar award'],
      ['🥇', 'gold medal first'],
      ['📺', 'tv screen'],
      ['🎧', 'headphones soundtrack score'],
      ['🎼', 'music score'],
      ['🕯️', 'candle horror gothic'],
      ['🔪', 'knife slasher thriller'],
      ['👻', 'ghost horror'],
      ['🛸', 'ufo scifi alien'],
      ['🚀', 'rocket space scifi'],
      ['🕵️', 'detective noir mystery'],
      ['💔', 'broken heart tragedy'],
      ['🥀', 'wilted flower romance drama'],
      ['🎨', 'art cinematography'],
    ],
  },
  {
    id: 'smileys',
    label: '😀',
    title: 'Smileys',
    items: [
      ['😀', 'grinning happy'],
      ['😂', 'laughing tears joy'],
      ['🤣', 'rofl laughing'],
      ['😊', 'smiling blush'],
      ['😍', 'heart eyes love'],
      ['🤩', 'star struck amazed'],
      ['😎', 'cool sunglasses'],
      ['🤔', 'thinking hmm'],
      ['🤨', 'raised eyebrow'],
      ['😏', 'smirk'],
      ['😮', 'open mouth surprised'],
      ['🤯', 'mind blown shocked'],
      ['😱', 'scream scared horror'],
      ['😳', 'flushed'],
      ['🥺', 'pleading puppy eyes'],
      ['😭', 'crying sobbing sad'],
      ['😢', 'cry tear'],
      ['😤', 'angry huff'],
      ['🙄', 'eye roll'],
      ['😴', 'sleeping bored'],
      ['🤢', 'nauseated gross'],
      ['💀', 'skull dead'],
      ['🫠', 'melting'],
      ['🫡', 'salute respect'],
    ],
  },
  {
    id: 'reactions',
    label: '👏',
    title: 'Reactions',
    items: [
      ['👏', 'clap applause standing ovation'],
      ['🙌', 'raising hands'],
      ['👍', 'thumbs up agree'],
      ['👎', 'thumbs down disagree'],
      ['🔥', 'fire peak masterpiece'],
      ['💯', '100 agree'],
      ['❤️', 'red heart love'],
      ['🖤', 'black heart'],
      ['👀', 'eyes watching'],
      ['🙏', 'pray please thanks'],
      ['🤝', 'handshake deal'],
      ['✌️', 'peace'],
      ['🤞', 'crossed fingers'],
      ['🤌', 'italian hand perfection'],
      ['🫶', 'heart hands'],
      ['⚡', 'lightning'],
      ['💥', 'boom explosion action'],
      ['❄️', 'cold'],
      ['🚩', 'red flag'],
      ['✅', 'check yes'],
      ['❌', 'cross no'],
      ['❓', 'question'],
      ['❗', 'exclamation'],
      ['💬', 'speech bubble'],
    ],
  },
];

const appEl = document.getElementById('app');
const homeView = document.getElementById('home-view');
const chatView = document.getElementById('chat-view');
const onlineCountEl = document.getElementById('online-count');
const themeBtn = document.getElementById('theme-btn');
const soundBtn = document.getElementById('sound-btn');
const moodGrid = document.getElementById('mood-grid');
const spoilerToggle = document.getElementById('spoiler-toggle');
const spoilerHint = document.getElementById('spoiler-hint');
const startBtn = document.getElementById('start-btn');

const youBadge = document.getElementById('you-badge');
const strangerBadge = document.getElementById('stranger-badge');
const gamesToggle = document.getElementById('games-toggle');
const gamesDrawer = document.getElementById('games-drawer');
const reportBtn = document.getElementById('report-btn');
const chatScroll = document.getElementById('chat-scroll');
const statusBanner = document.getElementById('status-banner');
const icebreakerCard = document.getElementById('icebreaker-card');
const icebreakerText = document.getElementById('icebreaker-text');
const askAnotherBtn = document.getElementById('ask-another-btn');
const gameSlot = document.getElementById('game-slot');
const messagesList = document.getElementById('messages-list');
const composer = document.getElementById('composer');
const msgInput = document.getElementById('msg-input');
const emojiBtn = document.getElementById('emoji-btn');
const emojiPicker = document.getElementById('emoji-picker');
const emojiSearch = document.getElementById('emoji-search');
const emojiTabs = document.getElementById('emoji-tabs');
const emojiGrid = document.getElementById('emoji-grid');
const sendBtn = document.getElementById('send-btn');
const skipBtn = document.getElementById('skip-btn');

let selectedMood = localStorage.getItem('tc_mood') || 'any';
let spoilerFree = localStorage.getItem('tc_spoiler_free') !== 'false';
let soundEnabled = localStorage.getItem('tc_sound') !== 'false';
let themeMode = localStorage.getItem('tc_theme') || 'auto';
let browserId = localStorage.getItem('tc_browser_id') || '';
let recentEmojis = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem('tc_recent_emoji') || '[]');
    return Array.isArray(raw) ? raw.slice(0, 16) : [];
  } catch {
    return [];
  }
})();
let activeEmojiTab = recentEmojis.length > 0 ? 'recent' : 'cinema';
let socket = null;
let reconnectTimer = null;
let reconnectDelay = 800;

function syncViewportHeight() {
  const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  document.documentElement.style.setProperty('--h', `${h}px`);
}
syncViewportHeight();
window.addEventListener('resize', syncViewportHeight);
window.visualViewport?.addEventListener('resize', syncViewportHeight);

function applyTheme() {
  if (themeMode === 'dark' || themeMode === 'light') {
    document.documentElement.dataset.theme = themeMode;
  } else {
    delete document.documentElement.dataset.theme;
  }
  const labels = { auto: 'Theme: Auto', dark: 'Theme: Dark', light: 'Theme: Light' };
  themeBtn.textContent = labels[themeMode] || 'Theme: Auto';
}
applyTheme();

themeBtn.addEventListener('click', () => {
  const order = ['auto', 'dark', 'light'];
  themeMode = order[(order.indexOf(themeMode) + 1) % order.length];
  localStorage.setItem('tc_theme', themeMode);
  applyTheme();
});

function playChime(freq = 660) {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    setTimeout(() => void ctx.close(), 220);
  } catch {
    // Ignore audio errors before user gesture
  }
}

function updateSoundUi() {
  soundBtn.textContent = soundEnabled ? 'Sound: On' : 'Sound: Off';
  soundBtn.setAttribute('aria-pressed', String(soundEnabled));
}
updateSoundUi();

soundBtn.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  localStorage.setItem('tc_sound', String(soundEnabled));
  updateSoundUi();
});

function updateMoodUi() {
  for (const btn of moodGrid.querySelectorAll('.mood-chip')) {
    const active = btn.dataset.mood === selectedMood;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}
updateMoodUi();

moodGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.mood-chip');
  if (!btn) return;
  selectedMood = btn.dataset.mood || 'any';
  localStorage.setItem('tc_mood', selectedMood);
  updateMoodUi();
});

spoilerToggle.checked = spoilerFree;
function updateSpoilerHint() {
  spoilerHint.textContent = spoilerFree ? 'Keep major endings safe' : 'Spoilers welcome';
}
updateSpoilerHint();

spoilerToggle.addEventListener('change', () => {
  spoilerFree = spoilerToggle.checked;
  localStorage.setItem('tc_spoiler_free', String(spoilerFree));
  updateSpoilerHint();
});

function showView(view, state) {
  appEl.dataset.view = view;
  appEl.dataset.state = state;
  homeView.hidden = view !== 'home';
  chatView.hidden = view !== 'chat';
  if (view !== 'chat') closeEmojiPicker();
}

function scrollToBottom() {
  chatScroll.scrollTop = chatScroll.scrollHeight;
}

function autoResizeInput() {
  msgInput.style.height = 'auto';
  msgInput.style.height = `${Math.min(msgInput.scrollHeight, 120)}px`;
}
msgInput.addEventListener('input', autoResizeInput);

function appendMessage(line) {
  const row = document.createElement('div');
  row.className = `msg-row ${line.sender}`;
  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  bubble.textContent = line.text;
  row.appendChild(bubble);
  messagesList.appendChild(row);
  scrollToBottom();
}

function setStatus(text, showWiden = false) {
  statusBanner.replaceChildren();
  const span = document.createElement('span');
  span.textContent = text;
  statusBanner.appendChild(span);

  if (showWiden) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'link-btn';
    btn.textContent = 'Anyone is fine';
    btn.addEventListener('click', () => {
      sendWs({ type: 'widen' });
      setStatus('Looking for any cinephile worldwide…', false);
    });
    statusBanner.appendChild(btn);
  }
}

function setComposerEnabled(enabled, placeholder) {
  msgInput.disabled = !enabled;
  sendBtn.disabled = !enabled;
  emojiBtn.disabled = !enabled;
  msgInput.placeholder = placeholder;
  if (!enabled) {
    closeEmojiPicker();
  } else {
    msgInput.focus();
  }
}

/* EMOJI PICKER */
function renderEmojiPicker() {
  emojiTabs.replaceChildren();
  for (const cat of EMOJI_CATEGORIES) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = `emoji-tab${cat.id === activeEmojiTab ? ' active' : ''}`;
    tab.textContent = cat.label;
    tab.title = cat.title;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(cat.id === activeEmojiTab));
    tab.addEventListener('click', () => {
      activeEmojiTab = cat.id;
      emojiSearch.value = '';
      renderEmojiPicker();
    });
    emojiTabs.appendChild(tab);
  }

  const query = emojiSearch.value.trim().toLowerCase();
  let list = [];
  if (query) {
    for (const cat of EMOJI_CATEGORIES) {
      if (cat.id === 'recent') continue;
      for (const [char, keywords] of cat.items) {
        if (keywords.includes(query)) list.push(char);
      }
    }
  } else if (activeEmojiTab === 'recent') {
    list = recentEmojis;
  } else {
    const found = EMOJI_CATEGORIES.find((c) => c.id === activeEmojiTab);
    list = found ? found.items.map(([char]) => char) : [];
  }

  emojiGrid.replaceChildren();
  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'emoji-empty';
    empty.textContent = query
      ? 'No matching emoji.'
      : 'No recent emoji yet — pick one from Cinema or Smileys!';
    emojiGrid.appendChild(empty);
    return;
  }

  for (const char of list) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'emoji-item';
    item.textContent = char;
    item.addEventListener('click', () => insertEmoji(char));
    emojiGrid.appendChild(item);
  }
}

function insertEmoji(char) {
  if (msgInput.disabled) return;
  const start = msgInput.selectionStart ?? msgInput.value.length;
  const end = msgInput.selectionEnd ?? msgInput.value.length;
  const next = msgInput.value.slice(0, start) + char + msgInput.value.slice(end);
  if (next.length <= 1000) {
    msgInput.value = next;
    const cursor = start + char.length;
    msgInput.setSelectionRange(cursor, cursor);
    autoResizeInput();
  }
  recentEmojis = [char, ...recentEmojis.filter((x) => x !== char)].slice(0, 16);
  localStorage.setItem('tc_recent_emoji', JSON.stringify(recentEmojis));
  msgInput.focus();
}

function openEmojiPicker() {
  if (emojiBtn.disabled) return;
  emojiPicker.hidden = false;
  emojiBtn.setAttribute('aria-expanded', 'true');
  renderEmojiPicker();
  emojiSearch.focus();
}

function closeEmojiPicker() {
  emojiPicker.hidden = true;
  emojiBtn.setAttribute('aria-expanded', 'false');
}

emojiBtn.addEventListener('click', () => {
  if (emojiPicker.hidden) openEmojiPicker();
  else closeEmojiPicker();
});

emojiSearch.addEventListener('input', renderEmojiPicker);

document.addEventListener('click', (e) => {
  if (emojiPicker.hidden) return;
  if (!emojiPicker.contains(e.target) && !emojiBtn.contains(e.target)) {
    closeEmojiPicker();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !emojiPicker.hidden) {
    closeEmojiPicker();
    msgInput.focus();
  }
});

function renderGame(game) {
  gameSlot.replaceChildren();
  if (!game) return;

  const card = document.createElement('div');
  card.className = 'game-card';

  const eyebrow = document.createElement('div');
  eyebrow.className = 'card-eyebrow';
  const titleSpan = document.createElement('span');
  const labels = {
    hottake: '🎬 Hot Take',
    trivia: '🍿 Movie Trivia',
    rank: '🎞️ Blind Ranking',
    guess: '🔍 Guess the Film',
  };
  titleSpan.textContent = labels[game.kind] || 'Game';

  const eyebrowActions = document.createElement('div');
  eyebrowActions.className = 'eyebrow-actions';

  const newBtn = document.createElement('button');
  newBtn.type = 'button';
  newBtn.className = 'link-btn';
  newBtn.textContent = 'New round';
  newBtn.addEventListener('click', () => sendWs({ type: 'game_start', kind: game.kind }));

  const hideBtn = document.createElement('button');
  hideBtn.type = 'button';
  hideBtn.className = 'link-btn muted-link';
  hideBtn.textContent = 'Hide';
  hideBtn.addEventListener('click', () => gameSlot.replaceChildren());

  eyebrowActions.append(newBtn, hideBtn);
  eyebrow.append(titleSpan, eyebrowActions);
  card.appendChild(eyebrow);

  if (game.kind === 'hottake') {
    const h = document.createElement('h3');
    h.textContent = game.prompt;
    card.appendChild(h);

    const actions = document.createElement('div');
    actions.className = 'game-actions';
    for (const [val, label] of [
      ['agree', 'Agree'],
      ['nuanced', 'It depends'],
      ['disagree', 'Disagree'],
    ]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `game-btn${game.myVote === val ? ' selected' : ''}`;
      btn.textContent = label;
      btn.disabled = game.revealed;
      btn.addEventListener('click', () =>
        sendWs({ type: 'game_action', action: { type: 'hottake_vote', stance: val } }),
      );
      actions.appendChild(btn);
    }
    card.appendChild(actions);

    const status = document.createElement('p');
    status.className = 'hint-text';
    if (game.revealed) {
      status.textContent = `You: ${game.myVote} · Stranger: ${game.partnerVote}`;
    } else if (game.myVote) {
      status.textContent = game.partnerVoted ? 'Revealing…' : 'Locked in. Waiting for stranger…';
    } else {
      status.textContent = game.partnerVoted ? 'Stranger already voted!' : 'Pick your stance secretly.';
    }
    card.appendChild(status);
  } else if (game.kind === 'trivia') {
    const h = document.createElement('h3');
    h.textContent = game.question;
    card.appendChild(h);

    const actions = document.createElement('div');
    actions.className = 'game-actions';
    game.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      let cls = 'game-btn';
      if (game.revealed) {
        if (idx === game.correctIndex) cls += ' correct';
        else if (idx === game.myPick) cls += ' wrong';
      } else if (idx === game.myPick) {
        cls += ' selected';
      }
      btn.className = cls;
      btn.textContent = opt;
      btn.disabled = game.revealed;
      btn.addEventListener('click', () =>
        sendWs({ type: 'game_action', action: { type: 'trivia_pick', optionIndex: idx } }),
      );
      actions.appendChild(btn);
    });
    card.appendChild(actions);

    const info = document.createElement('p');
    info.className = 'hint-text';
    if (game.revealed) {
      const pPick = game.partnerPick !== null ? game.options[game.partnerPick] : '—';
      info.textContent = `Stranger picked: ${pPick}. ${game.fact || ''}`;
    } else {
      info.textContent = game.myPick !== null ? 'Waiting for stranger…' : 'Pick an answer.';
    }
    card.appendChild(info);
  } else if (game.kind === 'rank') {
    const h = document.createElement('h3');
    h.textContent = game.completed
      ? 'Final Rankings'
      : `Round ${game.round}/${game.totalRounds}: Place "${game.currentItem}"`;
    card.appendChild(h);

    if (game.completed && game.partnerBoard) {
      const cmp = document.createElement('div');
      cmp.className = 'rank-compare';
      const colYou = document.createElement('div');
      colYou.className = 'rank-col';
      const colStr = document.createElement('div');
      colStr.className = 'rank-col';

      const hYou = document.createElement('div');
      hYou.className = 'rank-col-title';
      hYou.textContent = 'You';
      colYou.appendChild(hYou);

      const hStr = document.createElement('div');
      hStr.className = 'rank-col-title';
      hStr.textContent = 'Stranger';
      colStr.appendChild(hStr);

      game.myBoard.forEach((item, i) => {
        const s1 = document.createElement('div');
        s1.className = 'rank-slot';
        s1.textContent = `#${i + 1} ${item ?? ''}`;
        colYou.appendChild(s1);
        const s2 = document.createElement('div');
        s2.className = 'rank-slot';
        s2.textContent = `#${i + 1} ${game.partnerBoard[i] ?? ''}`;
        colStr.appendChild(s2);
      });
      cmp.append(colYou, colStr);
      card.appendChild(cmp);
    } else {
      const grid = document.createElement('div');
      grid.className = 'rank-grid';
      game.myBoard.forEach((item, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'game-btn';
        btn.textContent = item ? `#${i + 1} ${item}` : `#${i + 1} — Tap to place here`;
        btn.disabled = Boolean(item) || game.myBoard.filter(Boolean).length >= game.round;
        btn.addEventListener('click', () =>
          sendWs({ type: 'game_action', action: { type: 'rank_place', slot: i } }),
        );
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    }
  } else if (game.kind === 'guess') {
    const h = document.createElement('h3');
    h.textContent = game.answer ? `Answer: ${game.answer}` : 'Guess the Film';
    card.appendChild(h);

    const cluesStack = document.createElement('div');
    cluesStack.className = 'clues-stack';
    for (const clue of game.clues) {
      const p = document.createElement('div');
      p.className = 'rank-slot';
      p.textContent = clue;
      cluesStack.appendChild(p);
    }
    card.appendChild(cluesStack);

    if (!game.answer) {
      const form = document.createElement('form');
      form.className = 'guess-form';
      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = 'Type movie title…';
      const go = document.createElement('button');
      go.type = 'submit';
      go.className = 'game-btn';
      go.textContent = 'Guess';
      form.append(input, go);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = input.value.trim();
        if (!val) return;
        sendWs({ type: 'game_action', action: { type: 'guess_submit', guess: val } });
        input.value = '';
      });
      card.appendChild(form);

      const tools = document.createElement('div');
      tools.className = 'game-actions';
      if (game.revealedClues < game.maxClues) {
        const clueBtn = document.createElement('button');
        clueBtn.type = 'button';
        clueBtn.className = 'game-btn';
        clueBtn.textContent = 'Reveal next clue';
        clueBtn.addEventListener('click', () =>
          sendWs({ type: 'game_action', action: { type: 'guess_clue' } }),
        );
        tools.appendChild(clueBtn);
      }
      const giveUp = document.createElement('button');
      giveUp.type = 'button';
      giveUp.className = 'game-btn';
      giveUp.textContent = 'Reveal answer';
      giveUp.addEventListener('click', () =>
        sendWs({ type: 'game_action', action: { type: 'guess_reveal' } }),
      );
      tools.appendChild(giveUp);
      card.appendChild(tools);

      if (game.lastWrongGuess) {
        const miss = document.createElement('p');
        miss.className = 'hint-text';
        miss.textContent = `Not "${game.lastWrongGuess}" — try again.`;
        card.appendChild(miss);
      }
    } else {
      const res = document.createElement('p');
      res.className = 'hint-text';
      res.textContent =
        game.solvedBy === 'you'
          ? 'You got it first!'
          : game.solvedBy === 'stranger'
            ? 'Stranger guessed it!'
            : 'Answer revealed.';
      card.appendChild(res);
    }
  }

  gameSlot.appendChild(card);
  scrollToBottom();
}

function sendWs(payload) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function connectSocket(onOpenJoin = false) {
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    if (onOpenJoin && socket.readyState === WebSocket.OPEN) {
      sendWs({ type: 'join', mood: selectedMood, spoilerFree });
    }
    return;
  }

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const qs = browserId ? `?id=${encodeURIComponent(browserId)}` : '';
  socket = new WebSocket(`${proto}//${location.host}/ws${qs}`);

  socket.addEventListener('open', () => {
    reconnectDelay = 800;
    if (onOpenJoin) {
      sendWs({ type: 'join', mood: selectedMood, spoilerFree });
    }
  });

  socket.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }

    switch (msg.type) {
      case 'hello':
        browserId = msg.browserId;
        localStorage.setItem('tc_browser_id', browserId);
        onlineCountEl.textContent = Number(msg.online).toLocaleString();
        youBadge.textContent = `You (${msg.country})`;
        break;

      case 'online':
        onlineCountEl.textContent = Number(msg.online).toLocaleString();
        break;

      case 'waiting':
        showView('chat', 'wait');
        messagesList.replaceChildren();
        gameSlot.replaceChildren();
        icebreakerCard.hidden = true;
        gamesDrawer.hidden = true;
        gamesToggle.hidden = true;
        reportBtn.hidden = true;
        strangerBadge.textContent = 'Waiting…';
        strangerBadge.classList.remove('dimmed');
        skipBtn.textContent = 'Leave';
        skipBtn.classList.remove('next-mode');
        setComposerEnabled(false, 'One moment…');
        setStatus(
          `Looking for a ${MOOD_LABELS[msg.mood] || 'cinema'} fan (${msg.spoilerFree ? 'spoiler-free' : 'spoilers ok'})…`,
          msg.mood !== 'any',
        );
        break;

      case 'matched':
        showView('chat', 'chat');
        messagesList.replaceChildren();
        gameSlot.replaceChildren();
        gamesDrawer.hidden = true;
        gamesToggle.hidden = false;
        reportBtn.hidden = false;
        icebreakerCard.hidden = false;
        icebreakerText.textContent = msg.icebreaker;
        strangerBadge.textContent = `Stranger (${msg.partnerCountry})`;
        strangerBadge.classList.remove('dimmed');
        skipBtn.textContent = 'Skip';
        skipBtn.classList.remove('next-mode');
        setComposerEnabled(true, 'Say hi or drop your Top 4…');
        setStatus(
          msg.resumed
            ? `Back in your chat (${MOOD_LABELS[msg.mood] || 'All Cinema'}).`
            : `Connected (${MOOD_LABELS[msg.mood] || 'All Cinema'} · ${msg.spoilerFree ? 'Spoiler-free' : 'Spoilers ok'}).`,
          false,
        );
        if (Array.isArray(msg.recentMessages)) {
          for (const line of msg.recentMessages) appendMessage(line);
        }
        if (msg.activeGame) {
          renderGame(msg.activeGame);
        }
        if (!msg.resumed) playChime(740);
        break;

      case 'chat':
        appendMessage(msg.line);
        if (msg.line.sender === 'stranger') playChime(520);
        break;

      case 'icebreaker':
        icebreakerText.textContent = msg.text;
        break;

      case 'game_state':
        renderGame(msg.game);
        break;

      case 'partner_left':
        appEl.dataset.state = 'left';
        gamesToggle.hidden = true;
        gamesDrawer.hidden = true;
        strangerBadge.classList.add('dimmed');
        skipBtn.textContent = 'Next';
        skipBtn.classList.add('next-mode');
        setComposerEnabled(false, 'They left');
        setStatus(
          msg.reason === 'disconnected'
            ? 'Their connection dropped. Press Next to find another cinephile.'
            : 'They skipped. Press Next to find another cinephile.',
          false,
        );
        break;

      case 'banned':
        showView('chat', 'left');
        setComposerEnabled(false, 'Banned');
        setStatus(msg.reason || 'You have been temporarily banned.', false);
        break;

      case 'error':
        setStatus(msg.message || 'Something went wrong.', false);
        break;
    }
  });

  socket.addEventListener('close', () => {
    socket = null;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      const stillWaiting = appEl.dataset.view === 'chat' && appEl.dataset.state === 'wait';
      connectSocket(stillWaiting);
    }, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 1.8, 12000);
  });
}

// Initial passive connection for live online count & instant session restore
connectSocket(false);

startBtn.addEventListener('click', () => {
  showView('chat', 'wait');
  connectSocket(true);
});

composer.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = msgInput.value.trim();
  if (!text) return;
  sendWs({ type: 'chat', text });
  msgInput.value = '';
  autoResizeInput();
  closeEmojiPicker();
});

msgInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    composer.requestSubmit();
  }
});

skipBtn.addEventListener('click', () => {
  const state = appEl.dataset.state;
  if (state === 'wait') {
    sendWs({ type: 'skip' });
    showView('home', 'idle');
    return;
  }
  if (state === 'left') {
    sendWs({ type: 'join', mood: selectedMood, spoilerFree });
    return;
  }
  sendWs({ type: 'skip' });
  sendWs({ type: 'join', mood: selectedMood, spoilerFree });
});

askAnotherBtn.addEventListener('click', () => {
  sendWs({ type: 'next_icebreaker' });
});

gamesToggle.addEventListener('click', () => {
  gamesDrawer.hidden = !gamesDrawer.hidden;
});

gamesDrawer.addEventListener('click', (e) => {
  const btn = e.target.closest('.game-choice');
  if (!btn) return;
  gamesDrawer.hidden = true;
  sendWs({ type: 'game_start', kind: btn.dataset.game });
});

reportBtn.addEventListener('click', () => {
  sendWs({ type: 'report' });
  reportBtn.hidden = true;
  appEl.dataset.state = 'left';
  skipBtn.textContent = 'Next';
  skipBtn.classList.add('next-mode');
  setComposerEnabled(false, 'Reported');
  setStatus('Report submitted. Press Next to find another cinephile.', false);
});
