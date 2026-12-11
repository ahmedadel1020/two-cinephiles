const MOOD_LABELS = {
  any: 'All cinema',
  indie: 'Indie & A24',
  horror: 'Horror',
  classics: 'Classics & Noir',
  scifi: 'Sci-Fi',
  new: 'New releases',
};

const EMOJI_CATEGORIES = [
  { id: 'recent', label: '🕘', title: 'Recent', items: [] },
  {
    id: 'cinema',
    label: '🎬',
    title: 'Cinema',
    items: [
      ['🎬', 'clapper board movie film'],
      ['🍿', 'popcorn cinema snack'],
      ['🎥', 'movie camera'],
      ['🎞️', 'film frames strip'],
      ['📽️', 'film projector'],
      ['🎭', 'performing arts theater masks'],
      ['🎟️', 'admission ticket'],
      ['🎫', 'ticket'],
      ['⭐', 'star rating'],
      ['🌟', 'glowing star'],
      ['🏆', 'trophy award oscar'],
      ['🥇', 'first place gold'],
      ['📺', 'television'],
      ['🎧', 'headphones soundtrack'],
      ['🎼', 'musical score'],
      ['🕯️', 'candle horror gothic'],
      ['🔪', 'kitchen knife thriller'],
      ['👻', 'ghost horror'],
      ['🛸', 'flying saucer scifi'],
      ['🚀', 'rocket space scifi'],
      ['🕵️', 'detective noir mystery'],
      ['💔', 'broken heart tragedy'],
      ['🥀', 'wilted flower drama'],
      ['🎨', 'artist palette cinematography'],
    ],
  },
  {
    id: 'smileys',
    label: '😀',
    title: 'Smileys',
    items: [
      ['😀', 'grinning face'],
      ['😂', 'face with tears of joy'],
      ['🤣', 'rolling on the floor laughing'],
      ['😊', 'smiling face with smiling eyes'],
      ['😍', 'smiling face with heart-eyes'],
      ['🤩', 'star-struck'],
      ['😎', 'smiling face with sunglasses'],
      ['🤔', 'thinking face'],
      ['🤨', 'face with raised eyebrow'],
      ['😏', 'smirking face'],
      ['😮', 'face with open mouth'],
      ['🤯', 'exploding head mind blown'],
      ['😱', 'face screaming in fear'],
      ['😳', 'flushed face'],
      ['🥺', 'pleading face'],
      ['😭', 'loudly crying face'],
      ['😢', 'crying face'],
      ['😤', 'face with steam from nose'],
      ['🙄', 'face with rolling eyes'],
      ['😴', 'sleeping face'],
      ['🤢', 'nauseated face'],
      ['💀', 'skull dead'],
      ['🫠', 'melting face'],
      ['🫡', 'saluting face'],
    ],
  },
  {
    id: 'reactions',
    label: '👏',
    title: 'Reactions',
    items: [
      ['👏', 'clapping hands applause'],
      ['🙌', 'raising hands'],
      ['👍', 'thumbs up'],
      ['👎', 'thumbs down'],
      ['🔥', 'fire peak'],
      ['💯', 'hundred points'],
      ['❤️', 'red heart'],
      ['🖤', 'black heart'],
      ['👀', 'eyes watching'],
      ['🙏', 'folded hands'],
      ['🤝', 'handshake'],
      ['✌️', 'victory hand'],
      ['🤞', 'crossed fingers'],
      ['🤌', 'pinched fingers perfection'],
      ['🫶', 'heart hands'],
      ['⚡', 'high voltage'],
      ['💥', 'collision boom'],
      ['❄️', 'snowflake cold'],
      ['🚩', 'triangular flag red flag'],
      ['✅', 'check mark'],
      ['❌', 'cross mark'],
      ['❓', 'question mark'],
      ['❗', 'exclamation mark'],
      ['💬', 'speech balloon'],
    ],
  },
  {
    id: 'world',
    label: '🌍',
    title: 'World & Vibes',
    items: [
      ['🌍', 'globe europe africa'],
      ['🌎', 'globe americas'],
      ['🌏', 'globe asia australia'],
      ['🌙', 'crescent moon night'],
      ['☀️', 'sun'],
      ['🌧️', 'rain'],
      ['☕', 'hot beverage coffee'],
      ['🍷', 'wine glass'],
      ['🍕', 'pizza'],
      ['🕰️', 'mantelpiece clock'],
      ['📖', 'open book script'],
      ['✍️', 'writing hand'],
    ],
  },
];

const appEl = document.getElementById('app');
const onlineCountEl = document.getElementById('online-count');
const globeOnlineEl = document.getElementById('globe-online');
const soundBtn = document.getElementById('sound-btn');
const soundIconOn = document.getElementById('sound-icon-on');
const soundIconOff = document.getElementById('sound-icon-off');

const wireCanvas = document.getElementById('wire-canvas');
const youFlagEl = document.getElementById('you-flag');
const youCodeEl = document.getElementById('you-code');
const youLabelEl = document.getElementById('you-label');
const themFlagEl = document.getElementById('them-flag');
const themCodeEl = document.getElementById('them-code');
const fromLabelEl = document.getElementById('from-label');
const playOpenBtn = document.getElementById('play-open');
const playOpenLabelEl = document.getElementById('play-open-label');
const reportBtn = document.getElementById('report-btn');

const globeCanvas = document.getElementById('globe-canvas');
const moodGrid = document.getElementById('mood-grid');
const spoilerToggle = document.getElementById('spoiler-toggle');
const spoilerLabel = document.getElementById('spoiler-label');
const startBtn = document.getElementById('start-btn');

const logEl = document.getElementById('log');

const playStrip = document.getElementById('play');
const pickerEl = document.getElementById('picker');
const findInput = document.getElementById('find');
const emojiTabs = document.getElementById('emoji-tabs');
const emojiGrid = document.getElementById('emoji-grid');
const emojiNameEl = document.getElementById('emoji-name');

const sayForm = document.getElementById('say');
const replyBarEl = document.getElementById('reply-bar');
const replyBarWhoEl = document.getElementById('reply-bar-who');
const replyBarTextEl = document.getElementById('reply-bar-text');
const replyCancelBtn = document.getElementById('reply-cancel');
const skipBtn = document.getElementById('skip');
const textInput = document.getElementById('text');
const smileBtn = document.getElementById('smile');
const sendBtn = document.getElementById('send');

function safeGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, val) {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // Ignore storage errors in strict privacy browsers
  }
}

let selectedMood = safeGet('tc_mood') || 'any';
let spoilerFree = safeGet('tc_spoiler_free') !== 'false';
let soundEnabled = safeGet('tc_sound') !== 'false';
let browserId = safeGet('tc_browser_id') || '';
let recentEmojis = (() => {
  try {
    const raw = JSON.parse(safeGet('tc_recent_emoji') || '[]');
    return Array.isArray(raw) ? raw.slice(0, 16) : [];
  } catch {
    return [];
  }
})();
let activeEmojiTab = recentEmojis.length > 0 ? 'recent' : 'cinema';
let socket = null;
let reconnectTimer = null;
let reconnectDelay = 800;
let wsKeepAliveTimer = null;

/* VIEWPORT HEIGHT */
function syncViewportHeight() {
  const vv = window.visualViewport;
  if (vv) {
    document.documentElement.style.setProperty('--h', `${vv.height}px`);
    document.documentElement.style.setProperty('--top', `${vv.offsetTop}px`);
  } else {
    document.documentElement.style.setProperty('--h', `${window.innerHeight}px`);
    document.documentElement.style.setProperty('--top', '0px');
  }
  if (appEl.dataset.view === 'chat') {
    scrollToBottom();
  }
  drawWire();
}
window.addEventListener('resize', syncViewportHeight);
window.visualViewport?.addEventListener('resize', syncViewportHeight);
window.visualViewport?.addEventListener('scroll', syncViewportHeight);

function getCssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/* CURVED THREAD WIRE CANVAS */
let wireAnimPhase = 0;
function drawWire() {
  const rect = wireCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dpr = window.devicePixelRatio || 1;
  wireCanvas.width = Math.round(rect.width * dpr);
  wireCanvas.height = Math.round(rect.height * dpr);
  const ctx = wireCanvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  const w = rect.width;
  const h = rect.height;
  const view = appEl.dataset.view;
  const state = appEl.dataset.state;
  const d = view === 'home' ? 56 : 40;
  const yStart = d / 2;
  const xStart = d - 2;
  const xEnd = w - d + 2;
  const sagY = view === 'home' ? h - 14 : h - 16;

  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = getCssVar('--thread') || '#e5262b';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';

  if (view === 'chat' && state === 'wait') {
    const progress = 0.42 + 0.08 * Math.sin(wireAnimPhase);
    const tipX = xStart + (xEnd - xStart) * progress;
    const tipY = yStart + (sagY - yStart) * 0.65;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(xStart, yStart);
    ctx.quadraticCurveTo(xStart + (tipX - xStart) * 0.45, sagY, tipX, tipY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (view === 'chat' && state === 'left') {
    const snapX = xStart + (xEnd - xStart) * 0.52;
    const snapY = sagY - 6;
    ctx.beginPath();
    ctx.moveTo(xStart, yStart);
    ctx.bezierCurveTo(
      xStart + 36,
      sagY + 4,
      snapX - 36,
      sagY - 2,
      snapX,
      snapY,
    );
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(snapX, snapY, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Connected or home view: smooth hanging red thread
  ctx.beginPath();
  ctx.moveTo(xStart, yStart);
  ctx.bezierCurveTo(
    xStart + (xEnd - xStart) * 0.25,
    sagY,
    xStart + (xEnd - xStart) * 0.75,
    sagY,
    xEnd,
    yStart,
  );
  ctx.stroke();
}

/* 3D DOTTED GLOBE CANVAS */
(function initGlobe() {
  const ctx = globeCanvas.getContext('2d');
  if (!ctx) return;

  const points = [];
  const N = 520;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    // Simple deterministic continent-like mask so globe has organic dot clusters
    const lon = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const wave = Math.sin(lon * 2.1 + y * 2.6) + Math.cos(lon * 3.4 - y * 1.9);
    if (wave > -0.25) {
      points.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r });
    }
  }

  // Cinema hubs (lat, lon in radians)
  const hubs = [
    [0.71, -1.29], // NYC
    [0.59, -2.06], // LA
    [0.9, -0.02],  // London
    [0.85, 0.04],  // Paris
    [0.52, 0.54],  // Cairo
    [0.62, 2.44],  // Tokyo
    [0.65, 2.21],  // Seoul
    [-0.41, -0.81], // Sao Paulo
    [0.33, 1.27],  // Mumbai
    [0.91, 0.23],  // Berlin
  ].map(([lat, lon]) => ({
    x: Math.cos(lat) * Math.cos(lon),
    y: Math.sin(lat),
    z: Math.cos(lat) * Math.sin(lon),
  }));

  const arcs = [
    [0, 2],
    [1, 5],
    [3, 4],
    [4, 8],
    [6, 1],
    [7, 9],
  ];

  let rotY = 0.4;
  let dragging = false;
  let lastX = 0;

  globeCanvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    globeCanvas.setPointerCapture(e.pointerId);
  });
  globeCanvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.008;
    lastX = e.clientX;
  });
  globeCanvas.addEventListener('pointerup', () => {
    dragging = false;
  });
  globeCanvas.addEventListener('pointercancel', () => {
    dragging = false;
  });

  function project(p, angle, radius, cx, cy) {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const x1 = p.x * cosA - p.z * sinA;
    const z1 = p.x * sinA + p.z * cosA;
    const tilt = 0.22;
    const y2 = p.y * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z2 = p.y * Math.sin(tilt) + z1 * Math.cos(tilt);
    return { sx: cx + x1 * radius, sy: cy - y2 * radius, z: z2 };
  }

  let tick = 0;
  function frame() {
    tick += 0.016;
    if (!dragging) rotY += 0.0035;
    if (appEl.dataset.view === 'chat' && appEl.dataset.state === 'wait') {
      wireAnimPhase += 0.08;
      drawWire();
    }

    if (appEl.dataset.view === 'home') {
      const size = 280;
      const dpr = window.devicePixelRatio || 1;
      if (globeCanvas.width !== size * dpr) {
        globeCanvas.width = size * dpr;
        globeCanvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const radius = 116;
      const dotColor = getCssVar('--dim') || '#9c958d';
      const threadColor = getCssVar('--thread') || '#e13b2d';
      const goldColor = getCssVar('--gold') || '#eab349';

      // Land dots
      ctx.fillStyle = dotColor;
      for (const p of points) {
        const pr = project(p, rotY, radius, cx, cy);
        if (pr.z < -0.15) continue;
        ctx.globalAlpha = pr.z > 0 ? 0.55 + pr.z * 0.35 : 0.16;
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, pr.z > 0 ? 1.55 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated cinema arcs (crimson & marquee gold)
      ctx.lineWidth = 1.6;
      arcs.forEach(([aIdx, bIdx], i) => {
        const arcColor = i % 2 === 0 ? threadColor : goldColor;
        ctx.strokeStyle = arcColor;
        ctx.fillStyle = arcColor;
        const a = hubs[aIdx];
        const b = hubs[bIdx];
        const pa = project(a, rotY, radius, cx, cy);
        const pb = project(b, rotY, radius, cx, cy);
        if (pa.z < -0.1 && pb.z < -0.1) return;

        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        const mLen = Math.hypot(mx, my, mz) || 1;
        const lift = 1.28;
        const pm = project(
          { x: (mx / mLen) * lift, y: (my / mLen) * lift, z: (mz / mLen) * lift },
          rotY,
          radius,
          cx,
          cy,
        );

        ctx.globalAlpha = 0.72 + 0.25 * Math.sin(tick * 2 + i);
        ctx.beginPath();
        ctx.moveTo(pa.sx, pa.sy);
        ctx.quadraticCurveTo(pm.sx, pm.sy, pb.sx, pb.sy);
        ctx.stroke();

        if (pa.z > 0) {
          ctx.beginPath();
          ctx.arc(pa.sx, pa.sy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (pb.z > 0) {
          ctx.beginPath();
          ctx.arc(pb.sx, pb.sy, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* SOUND */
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
  soundBtn.setAttribute('aria-pressed', String(soundEnabled));
  soundIconOn.hidden = !soundEnabled;
  soundIconOff.hidden = soundEnabled;
}
updateSoundUi();

soundBtn.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  safeSet('tc_sound', String(soundEnabled));
  updateSoundUi();
});

/* MOOD & SPOILER SWITCH */
function updateMoodUi() {
  for (const btn of moodGrid.querySelectorAll('.mood-pill')) {
    const active = btn.dataset.mood === selectedMood;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}
updateMoodUi();

moodGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.mood-pill');
  if (!btn) return;
  selectedMood = btn.dataset.mood || 'any';
  safeSet('tc_mood', selectedMood);
  updateMoodUi();
});

function updateSpoilerUi() {
  spoilerToggle.setAttribute('aria-checked', String(spoilerFree));
  spoilerLabel.textContent = spoilerFree ? 'Spoiler-free' : 'Spoilers ok';
}
updateSpoilerUi();

spoilerToggle.addEventListener('click', () => {
  spoilerFree = !spoilerFree;
  safeSet('tc_spoiler_free', String(spoilerFree));
  updateSpoilerUi();
});

/* VIEW & COMPOSER HELPERS */
function showView(view, state) {
  appEl.dataset.view = view;
  appEl.dataset.state = state;
  document.documentElement.classList.toggle('chat-open', view === 'chat');
  if (view !== 'chat') {
    closePicker();
    playStrip.hidden = true;
    playOpenBtn.setAttribute('aria-expanded', 'false');
  }
  syncViewportHeight();
  requestAnimationFrame(drawWire);
}

function scrollToBottom() {
  logEl.scrollTop = logEl.scrollHeight;
}

function autoResizeInput() {
  textInput.style.height = 'auto';
  textInput.style.height = `${Math.min(textInput.scrollHeight, 120)}px`;
}
textInput.addEventListener('input', autoResizeInput);

let activeReply = null;
let roomScores = { you: 0, stranger: 0 };
const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '🔥', '🍿', '💀', '👏'];

function updateScoreUi(scores) {
  if (scores && typeof scores.you === 'number' && typeof scores.stranger === 'number') {
    roomScores = { you: scores.you, stranger: scores.stranger };
  }
  const total = roomScores.you + roomScores.stranger;
  playOpenLabelEl.textContent = total > 0 ? `Games · ${roomScores.you}–${roomScores.stranger}` : 'Games';
}

function setActiveReply(line) {
  if (!line || textInput.disabled) {
    activeReply = null;
    replyBarEl.hidden = true;
    return;
  }
  activeReply = { id: line.id, sender: line.sender, text: line.text };
  replyBarWhoEl.textContent = `Replying to ${line.sender === 'you' ? 'yourself' : 'stranger'}`;
  replyBarTextEl.textContent = line.text;
  replyBarEl.hidden = false;
  textInput.focus();
}

replyCancelBtn.addEventListener('click', () => setActiveReply(null));

function renderReactionsList(container, messageId, reactions) {
  container.replaceChildren();
  if (!Array.isArray(reactions) || reactions.length === 0) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  for (const r of reactions) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `react-pill${r.mine ? ' mine' : ''}`;
    pill.textContent = r.count > 1 ? `${r.emoji} ${r.count}` : r.emoji;
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!textInput.disabled) {
        sendWs({ type: 'react', messageId, emoji: r.emoji });
      }
    });
    container.appendChild(pill);
  }
}

function appendMessage(line) {
  const row = document.createElement('div');
  row.className = `msg-row${line.sender === 'you' ? ' me' : ''}`;
  row.dataset.msgId = line.id;

  const main = document.createElement('div');
  main.className = 'msg-main';

  const bubble = document.createElement('div');
  bubble.className = 'msg';

  if (line.replyTo) {
    const quote = document.createElement('button');
    quote.type = 'button';
    quote.className = 'msg-quote';
    const qWho = document.createElement('span');
    qWho.className = 'msg-quote-who';
    qWho.textContent = line.replyTo.sender === 'you' ? 'You' : 'Stranger';
    const qText = document.createElement('span');
    qText.className = 'msg-quote-text';
    qText.textContent = line.replyTo.text;
    quote.append(qWho, qText);
    quote.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetRow = logEl.querySelector(`.msg-row[data-msg-id="${CSS.escape(line.replyTo.id)}"]`);
      const targetBubble = targetRow?.querySelector('.msg');
      if (targetBubble) {
        targetBubble.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetBubble.classList.add('flash');
        setTimeout(() => targetBubble.classList.remove('flash'), 900);
      }
    });
    bubble.appendChild(quote);
  }

  const textNode = document.createElement('span');
  textNode.textContent = line.text;
  bubble.appendChild(textNode);

  const actions = document.createElement('div');
  actions.className = 'msg-actions';

  const reactBtn = document.createElement('button');
  reactBtn.type = 'button';
  reactBtn.className = 'msg-act';
  reactBtn.title = 'React';
  reactBtn.setAttribute('aria-label', 'React to message');
  reactBtn.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0"/><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"/></svg>';

  const replyBtn = document.createElement('button');
  replyBtn.type = 'button';
  replyBtn.className = 'msg-act';
  replyBtn.title = 'Reply';
  replyBtn.setAttribute('aria-label', 'Reply to message');
  replyBtn.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';

  actions.append(reactBtn, replyBtn);
  main.append(bubble, actions);
  row.appendChild(main);

  const reactBar = document.createElement('div');
  reactBar.className = 'react-bar';
  reactBar.hidden = true;
  for (const emoji of QUICK_REACTIONS) {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.className = 'react-choice';
    choice.textContent = emoji;
    choice.addEventListener('click', (e) => {
      e.stopPropagation();
      reactBar.hidden = true;
      row.classList.remove('actions-open');
      if (!textInput.disabled) {
        sendWs({ type: 'react', messageId: line.id, emoji });
      }
    });
    reactBar.appendChild(choice);
  }
  row.appendChild(reactBar);

  const reactsBox = document.createElement('div');
  reactsBox.className = 'msg-reacts';
  renderReactionsList(reactsBox, line.id, line.reactions);
  row.appendChild(reactsBox);

  reactBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (textInput.disabled) return;
    const willOpen = reactBar.hidden;
    for (const bar of logEl.querySelectorAll('.react-bar')) bar.hidden = true;
    reactBar.hidden = !willOpen;
  });

  replyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    reactBar.hidden = true;
    row.classList.remove('actions-open');
    setActiveReply(line);
  });

  bubble.addEventListener('click', (e) => {
    e.stopPropagation();
    if (textInput.disabled) return;
    const isOpen = row.classList.contains('actions-open');
    for (const r of logEl.querySelectorAll('.msg-row.actions-open')) {
      r.classList.remove('actions-open');
    }
    for (const bar of logEl.querySelectorAll('.react-bar')) bar.hidden = true;
    if (!isOpen) row.classList.add('actions-open');
  });

  logEl.appendChild(row);
  scrollToBottom();
}

function appendSystem(text, showWiden = false) {
  const sys = document.createElement('div');
  sys.className = 'sys';
  const span = document.createElement('span');
  span.textContent = text;
  sys.appendChild(span);

  if (showWiden) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'under';
    btn.textContent = 'Anyone is fine';
    btn.addEventListener('click', () => {
      sendWs({ type: 'widen' });
      sys.replaceChildren();
      const s = document.createElement('span');
      s.textContent = 'Looking for any cinephile worldwide…';
      sys.appendChild(s);
    });
    sys.appendChild(btn);
  }

  logEl.appendChild(sys);
  scrollToBottom();
}

function appendIcebreakerCard(text) {
  const card = document.createElement('div');
  card.className = 'card';

  const p = document.createElement('p');
  p.textContent = text;
  const says = document.createElement('span');
  says.className = 'says';
  says.textContent = 'You both see this prompt.';

  const foot = document.createElement('div');
  foot.className = 'card-foot';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'under';
  btn.textContent = 'Ask another';
  btn.addEventListener('click', () => sendWs({ type: 'next_icebreaker' }));
  foot.appendChild(btn);

  card.append(p, says, foot);
  logEl.appendChild(card);
  scrollToBottom();
}

function setComposerEnabled(enabled, placeholder) {
  textInput.disabled = !enabled;
  sendBtn.disabled = !enabled;
  smileBtn.disabled = !enabled;
  textInput.placeholder = placeholder;
  if (!enabled) {
    closePicker();
    setActiveReply(null);
  } else if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    textInput.focus();
  }
}

/* EMOJI PICKER */
function renderPicker() {
  emojiTabs.replaceChildren();
  for (const cat of EMOJI_CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = cat.label;
    btn.title = cat.title;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-current', String(cat.id === activeEmojiTab));
    btn.addEventListener('click', () => {
      activeEmojiTab = cat.id;
      findInput.value = '';
      renderPicker();
    });
    emojiTabs.appendChild(btn);
  }

  const query = findInput.value.trim().toLowerCase();
  let entries = [];
  if (query) {
    for (const cat of EMOJI_CATEGORIES) {
      if (cat.id === 'recent') continue;
      for (const pair of cat.items) {
        if (pair[1].includes(query)) entries.push(pair);
      }
    }
  } else if (activeEmojiTab === 'recent') {
    entries = recentEmojis.map((c) => [c, 'recently used']);
  } else {
    const cat = EMOJI_CATEGORIES.find((c) => c.id === activeEmojiTab);
    entries = cat ? cat.items : [];
  }

  emojiGrid.replaceChildren();
  emojiNameEl.textContent = '';

  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = query ? 'No matching emoji' : 'No recent emoji yet';
    emojiGrid.appendChild(empty);
    return;
  }

  for (const [char, desc] of entries) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = char;
    btn.addEventListener('mouseenter', () => {
      emojiNameEl.textContent = desc;
    });
    btn.addEventListener('click', () => insertEmoji(char));
    emojiGrid.appendChild(btn);
  }
}

function insertEmoji(char) {
  if (textInput.disabled) return;
  const start = textInput.selectionStart ?? textInput.value.length;
  const end = textInput.selectionEnd ?? textInput.value.length;
  const next = textInput.value.slice(0, start) + char + textInput.value.slice(end);
  if (next.length <= 1000) {
    textInput.value = next;
    const pos = start + char.length;
    textInput.setSelectionRange(pos, pos);
    autoResizeInput();
  }
  recentEmojis = [char, ...recentEmojis.filter((x) => x !== char)].slice(0, 16);
  safeSet('tc_recent_emoji', JSON.stringify(recentEmojis));
  textInput.focus();
}

function openPicker() {
  if (smileBtn.disabled) return;
  pickerEl.hidden = false;
  smileBtn.setAttribute('aria-expanded', 'true');
  renderPicker();
  findInput.focus();
}

function closePicker() {
  pickerEl.hidden = true;
  smileBtn.setAttribute('aria-expanded', 'false');
}

smileBtn.addEventListener('click', () => {
  if (pickerEl.hidden) openPicker();
  else closePicker();
});

findInput.addEventListener('input', renderPicker);

document.addEventListener('click', (e) => {
  if (!pickerEl.hidden && !pickerEl.contains(e.target) && !smileBtn.contains(e.target)) {
    closePicker();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !pickerEl.hidden) {
    closePicker();
    textInput.focus();
  }
});

/* GAMES RENDERER */
function renderGame(game) {
  if (!game) return;

  const existing = logEl.querySelector(`.card[data-game-id="${CSS.escape(game.id)}"]`);
  const card = existing || document.createElement('div');
  card.className = 'card mine';
  card.dataset.gameId = game.id;
  card.replaceChildren();

  const eyebrow = document.createElement('div');
  eyebrow.className = 'card-eyebrow';
  const labels = {
    hottake: 'Hot take',
    trivia: 'Movie trivia',
    rank: 'Blind ranking',
    guess: 'Guess the film',
    rps: 'Rock paper scissors',
  };
  const titleSpan = document.createElement('span');
  titleSpan.textContent = labels[game.kind] || 'Game';

  const footBtns = document.createElement('span');
  footBtns.style.display = 'inline-flex';
  footBtns.style.gap = '12px';

  const newBtn = document.createElement('button');
  newBtn.type = 'button';
  newBtn.className = 'under';
  newBtn.textContent = 'New round';
  newBtn.addEventListener('click', () => sendWs({ type: 'game_start', kind: game.kind }));

  const hideBtn = document.createElement('button');
  hideBtn.type = 'button';
  hideBtn.className = 'under';
  hideBtn.textContent = 'Hide';
  hideBtn.addEventListener('click', () => card.remove());

  footBtns.append(newBtn, hideBtn);
  eyebrow.append(titleSpan, footBtns);
  card.appendChild(eyebrow);

  if (game.kind === 'trivia' || game.kind === 'guess' || game.kind === 'rps') {
    const scorePill = document.createElement('div');
    scorePill.className = 'score-pill';
    scorePill.textContent = `Score · You ${roomScores.you} – ${roomScores.stranger} Them`;
    card.appendChild(scorePill);
  }

  if (game.kind === 'hottake') {
    const p = document.createElement('p');
    p.textContent = game.prompt;
    card.appendChild(p);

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

    const says = document.createElement('span');
    says.className = 'says';
    if (game.revealed) {
      says.textContent = `You: ${game.myVote} · Stranger: ${game.partnerVote}`;
    } else if (game.myVote) {
      says.textContent = game.partnerVoted ? 'Revealing…' : 'Locked in. Waiting for them…';
    } else {
      says.textContent = game.partnerVoted ? 'They already picked!' : 'You both vote secretly.';
    }
    card.appendChild(says);
  } else if (game.kind === 'trivia') {
    const p = document.createElement('p');
    p.textContent = game.question;
    card.appendChild(p);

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

    const says = document.createElement('span');
    says.className = 'says';
    if (game.revealed) {
      const pPick = game.partnerPick !== null ? game.options[game.partnerPick] : '—';
      says.textContent = `They picked: ${pPick}. ${game.fact || ''}`;
    } else {
      says.textContent = game.myPick !== null ? 'Waiting for them…' : 'Pick an answer.';
    }
    card.appendChild(says);
  } else if (game.kind === 'rank') {
    const p = document.createElement('p');
    p.textContent = game.completed
      ? 'Final Rankings'
      : `Round ${game.round}/${game.totalRounds}: ${game.currentItem}`;
    card.appendChild(p);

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
      hStr.textContent = 'Them';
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
        btn.textContent = item ? `#${i + 1} ${item}` : `#${i + 1} — Place here`;
        btn.disabled = Boolean(item) || game.myBoard.filter(Boolean).length >= game.round;
        btn.addEventListener('click', () =>
          sendWs({ type: 'game_action', action: { type: 'rank_place', slot: i } }),
        );
        grid.appendChild(btn);
      });
      card.appendChild(grid);
    }
  } else if (game.kind === 'guess') {
    const p = document.createElement('p');
    p.textContent = game.answer ? game.answer : 'Guess the film';
    card.appendChild(p);

    const cluesStack = document.createElement('div');
    cluesStack.className = 'clues-stack';
    for (const clue of game.clues) {
      const row = document.createElement('div');
      row.className = 'rank-slot';
      row.textContent = clue;
      cluesStack.appendChild(row);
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
        clueBtn.textContent = 'Next clue';
        clueBtn.addEventListener('click', () =>
          sendWs({ type: 'game_action', action: { type: 'guess_clue' } }),
        );
        tools.appendChild(clueBtn);
      }
      const giveUp = document.createElement('button');
      giveUp.type = 'button';
      giveUp.className = 'game-btn';
      giveUp.textContent = 'Reveal';
      giveUp.addEventListener('click', () =>
        sendWs({ type: 'game_action', action: { type: 'guess_reveal' } }),
      );
      tools.appendChild(giveUp);
      card.appendChild(tools);

      if (game.lastWrongGuess) {
        const miss = document.createElement('span');
        miss.className = 'says';
        miss.textContent = `Not "${game.lastWrongGuess}" — try again.`;
        card.appendChild(miss);
      }
    } else {
      const says = document.createElement('span');
      says.className = 'says';
      says.textContent =
        game.solvedBy === 'you'
          ? 'You got it first!'
          : game.solvedBy === 'stranger'
            ? 'They guessed it first!'
            : 'Answer revealed.';
      card.appendChild(says);
    }
  } else if (game.kind === 'rps') {
    const p = document.createElement('p');
    p.textContent = 'Rock, Paper, Scissors';
    card.appendChild(p);

    const choices = [
      ['rock', '🪨 Rock'],
      ['paper', '📄 Paper'],
      ['scissors', '✂️ Scissors'],
    ];
    const labelOf = Object.fromEntries(choices);

    const actions = document.createElement('div');
    actions.className = 'game-actions';
    for (const [val, label] of choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      let cls = 'game-btn';
      if (game.revealed && game.myPick === val) {
        cls += game.outcome === 'win' ? ' correct' : game.outcome === 'lose' ? ' wrong' : ' selected';
      } else if (game.myPick === val) {
        cls += ' selected';
      }
      btn.className = cls;
      btn.textContent = label;
      btn.disabled = game.revealed;
      btn.addEventListener('click', () =>
        sendWs({ type: 'game_action', action: { type: 'rps_pick', choice: val } }),
      );
      actions.appendChild(btn);
    }
    card.appendChild(actions);

    const says = document.createElement('span');
    says.className = 'says';
    if (game.revealed) {
      const resultText =
        game.outcome === 'win' ? 'You win!' : game.outcome === 'lose' ? 'They win!' : 'Tie!';
      says.textContent = `${resultText} You: ${labelOf[game.myPick]} · Them: ${labelOf[game.partnerPick]}`;
    } else if (game.myPick) {
      says.textContent = game.partnerPicked ? 'Revealing…' : 'Locked in. Waiting for them…';
    } else {
      says.textContent = game.partnerPicked ? 'They already picked!' : 'Pick your move secretly.';
    }
    card.appendChild(says);
  }

  if (!existing) {
    logEl.appendChild(card);
    scrollToBottom();
  }
}

/* WEBSOCKET CLIENT */
function sendWs(payload) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function updateOnlineCounts(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 0) return;
  const formatted = num.toLocaleString();
  onlineCountEl.textContent = formatted;
  globeOnlineEl.textContent = formatted;
}

const regionNames = (() => {
  try {
    return typeof Intl !== 'undefined' && Intl.DisplayNames
      ? new Intl.DisplayNames(['en'], { type: 'region' })
      : null;
  } catch {
    return null;
  }
})();

function countryName(code) {
  if (!code || code === 'FILM') return 'Stranger';
  try {
    return (regionNames && regionNames.of(code)) || code;
  } catch {
    return code;
  }
}

function setDiscAvatar(imgEl, codeEl, country, fallbackText) {
  const valid = typeof country === 'string' && /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'T1';
  if (valid) {
    imgEl.onerror = () => {
      imgEl.hidden = true;
      codeEl.hidden = false;
      codeEl.textContent = country;
    };
    imgEl.src = `/flags/${country.toLowerCase()}.svg`;
    imgEl.alt = countryName(country);
    imgEl.hidden = false;
    codeEl.hidden = true;
    return;
  }
  imgEl.hidden = true;
  imgEl.removeAttribute('src');
  codeEl.hidden = false;
  codeEl.textContent = fallbackText;
}

async function refreshOnlineCount() {
  try {
    const res = await fetch('/online', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (typeof data.o === 'number') {
      updateOnlineCounts(data.o);
    }
    if (typeof data.me === 'string' && data.me) {
      setDiscAvatar(youFlagEl, youCodeEl, data.me, 'YOU');
      youLabelEl.textContent = 'You';
    }
  } catch {
    // Ignore transient network errors during wake-up
  }
}

let pendingJoin = false;

function connectSocket(onOpenJoin = false) {
  if (onOpenJoin) pendingJoin = true;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    if (pendingJoin && socket.readyState === WebSocket.OPEN) {
      pendingJoin = false;
      sendWs({ type: 'join', mood: selectedMood, spoilerFree });
    }
    return;
  }

  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const qs = browserId ? `?id=${encodeURIComponent(browserId)}` : '';
  socket = new WebSocket(`${proto}//${location.host}/ws${qs}`);

  socket.addEventListener('open', () => {
    reconnectDelay = 800;
    if (wsKeepAliveTimer) clearInterval(wsKeepAliveTimer);
    wsKeepAliveTimer = setInterval(() => {
      sendWs({ type: 'ping' });
    }, 25_000);
    if (pendingJoin) {
      pendingJoin = false;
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
        safeSet('tc_browser_id', browserId);
        updateOnlineCounts(msg.online);
        setDiscAvatar(youFlagEl, youCodeEl, msg.country, 'YOU');
        youLabelEl.textContent = 'You';
        break;

      case 'online':
        updateOnlineCounts(msg.online);
        break;

      case 'waiting':
        pendingJoin = false;
        showView('chat', 'wait');
        logEl.replaceChildren();
        updateScoreUi({ you: 0, stranger: 0 });
        playStrip.hidden = true;
        playOpenBtn.hidden = true;
        reportBtn.hidden = true;
        setDiscAvatar(themFlagEl, themCodeEl, '', '');
        fromLabelEl.textContent = 'Waiting';
        skipBtn.textContent = 'Leave';
        setComposerEnabled(false, 'One moment');
        appendSystem(
          `Looking for a ${MOOD_LABELS[msg.mood] || 'cinema'} fan (${msg.spoilerFree ? 'spoiler-free' : 'spoilers ok'}).`,
          msg.mood !== 'any',
        );
        break;

      case 'matched':
        pendingJoin = false;
        showView('chat', 'chat');
        logEl.replaceChildren();
        updateScoreUi(msg.scores || { you: 0, stranger: 0 });
        playStrip.hidden = true;
        playOpenBtn.setAttribute('aria-expanded', 'false');
        playOpenBtn.hidden = false;
        reportBtn.hidden = false;
        setDiscAvatar(themFlagEl, themCodeEl, msg.partnerCountry, '★');
        fromLabelEl.textContent = countryName(msg.partnerCountry);
        skipBtn.textContent = 'Skip';
        setComposerEnabled(true, 'Say something');
        appendSystem(
          msg.resumed
            ? `Back in your chat (${MOOD_LABELS[msg.mood] || 'All cinema'}).`
            : `You found someone to talk ${MOOD_LABELS[msg.mood] || 'movies'} with. Say hi, or start with this:`,
          false,
        );
        appendIcebreakerCard(msg.icebreaker);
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

      case 'reaction': {
        const targetRow = logEl.querySelector(`.msg-row[data-msg-id="${CSS.escape(msg.messageId)}"]`);
        const reactsBox = targetRow?.querySelector('.msg-reacts');
        if (reactsBox) {
          renderReactionsList(reactsBox, msg.messageId, msg.reactions);
        }
        break;
      }

      case 'icebreaker':
        appendIcebreakerCard(msg.text);
        break;

      case 'game_state':
        if (msg.scores) updateScoreUi(msg.scores);
        renderGame(msg.game);
        break;

      case 'partner_left':
        if (appEl.dataset.state === 'left') break;
        showView('chat', 'left');
        playOpenBtn.hidden = true;
        playStrip.hidden = true;
        skipBtn.textContent = 'Next';
        setComposerEnabled(false, 'They left');
        appendSystem(
          msg.reason === 'disconnected'
            ? 'Their connection dropped. Press Next to find someone else.'
            : 'They skipped. Press Next to find someone else.',
          false,
        );
        break;

      case 'banned':
        showView('chat', 'left');
        setComposerEnabled(false, 'Banned');
        appendSystem(msg.reason || 'You have been temporarily banned.', false);
        break;

      case 'error':
        appendSystem(msg.message || 'Something went wrong.', false);
        break;
    }
  });

  socket.addEventListener('close', () => {
    socket = null;
    if (wsKeepAliveTimer) {
      clearInterval(wsKeepAliveTimer);
      wsKeepAliveTimer = null;
    }
    if (appEl.dataset.view === 'home') {
      void refreshOnlineCount();
    }
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      const stillWaiting = appEl.dataset.view === 'chat' && appEl.dataset.state === 'wait';
      connectSocket(stillWaiting);
    }, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 1.8, 12000);
  });
}

// Initial HTTP fallback + passive WS connect + draw wire
void refreshOnlineCount();
setInterval(() => {
  if (appEl.dataset.view === 'home') {
    void refreshOnlineCount();
  }
}, 15_000);
connectSocket(false);
requestAnimationFrame(drawWire);

startBtn.addEventListener('click', () => {
  showView('chat', 'wait');
  connectSocket(true);
});

sayForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = textInput.value.trim();
  if (!text) return;
  const payload = { type: 'chat', text };
  if (activeReply) payload.replyToId = activeReply.id;
  sendWs(payload);
  textInput.value = '';
  setActiveReply(null);
  autoResizeInput();
  closePicker();
});

document.addEventListener('click', () => {
  for (const r of logEl.querySelectorAll('.msg-row.actions-open')) {
    r.classList.remove('actions-open');
  }
  for (const bar of logEl.querySelectorAll('.react-bar')) bar.hidden = true;
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeReply) {
    setActiveReply(null);
  }
});

textInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sayForm.requestSubmit();
  }
});

skipBtn.addEventListener('click', () => {
  const state = appEl.dataset.state;
  if (state === 'wait') {
    pendingJoin = false;
    sendWs({ type: 'skip' });
    showView('home', 'idle');
    return;
  }
  if (state === 'left' || state === 'chat') {
    showView('chat', 'wait');
    logEl.replaceChildren();
    playStrip.hidden = true;
    playOpenBtn.hidden = true;
    reportBtn.hidden = true;
    setDiscAvatar(themFlagEl, themCodeEl, '', '');
    fromLabelEl.textContent = 'Waiting';
    skipBtn.textContent = 'Leave';
    setComposerEnabled(false, 'One moment');
    connectSocket(true);
    return;
  }
  connectSocket(true);
});

playOpenBtn.addEventListener('click', () => {
  const open = !playStrip.hidden;
  playStrip.hidden = open;
  playOpenBtn.setAttribute('aria-expanded', String(!open));
});

playStrip.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-game]');
  if (!btn) return;
  playStrip.hidden = true;
  playOpenBtn.setAttribute('aria-expanded', 'false');
  const game = btn.dataset.game;
  if (game === 'question') {
    sendWs({ type: 'next_icebreaker' });
    return;
  }
  sendWs({ type: 'game_start', kind: game });
});

reportBtn.addEventListener('click', () => {
  sendWs({ type: 'report' });
  reportBtn.hidden = true;
  showView('chat', 'left');
  skipBtn.textContent = 'Next';
  setComposerEnabled(false, 'Reported');
  appendSystem('Report submitted. Press Next to find someone else.', false);
});
