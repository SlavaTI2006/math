/* ============================================================
   Math Quest — Levels 1, 2 & 3
   1: Add & Subtract   2: Multiply   3: Divide
   Pure HTML/CSS/JS. No build step, no dependencies.
   ============================================================ */

'use strict';

/* ---------------- Level definitions ---------------- */
const LEVELS = {
  1: {
    id: 1,
    label: 'Level 1 · Add & Subtract',
    shortLabel: 'Level 1',
    duration: 100,
    maxAnswerLength: 4,
    makeProblem: makeAddSubtractProblem,
  },
  2: {
    id: 2,
    label: 'Level 2 · Multiply',
    shortLabel: 'Level 2',
    duration: 100,
    maxAnswerLength: 5,
    makeProblem: makeMultiplyProblem,
  },
  3: {
    id: 3,
    label: 'Level 3 · Divide',
    shortLabel: 'Level 3',
    duration: 100,
    maxAnswerLength: 4,
    makeProblem: makeDivideProblem,
  },
};

const RULES = {
  pointsPerCorrect: 10,
  streakBonus: 2,         // extra points per streak step
  streakBonusCap: 5,
  lowTimeThreshold: 15,   // seconds, starts the red warning
};

const bestKey = (levelId) => `mathQuest.level${levelId}.best`;

/* ---------------- DOM ---------------- */
const $ = (id) => document.getElementById(id);

const el = {
  hud: $('hud'),
  hudLevel: $('hudLevel'),
  hudScore: $('hudScore'),
  hudStreak: $('hudStreak'),
  hudStreakValue: $('hudStreakValue'),
  hudTimer: $('hudTimer'),
  timebar: $('timebar'),
  timebarFill: $('timebarFill'),

  screenHome: $('screenHome'),
  screenGame: $('screenGame'),
  screenResult: $('screenResult'),

  level1Btn: $('level1Btn'),
  level2Btn: $('level2Btn'),
  level3Btn: $('level3Btn'),
  bestScore1: $('bestScore1'),
  bestScore2: $('bestScore2'),
  bestScore3: $('bestScore3'),

  gameCard: $('gameCard'),
  feedback: $('feedback'),
  expression: $('expression'),
  answer: $('answer'),
  checkBtn: $('checkBtn'),

  resultEyebrow: $('resultEyebrow'),
  resultLevel: $('resultLevel'),
  resultScore: $('resultScore'),
  statCorrect: $('statCorrect'),
  statWrong: $('statWrong'),
  statAccuracy: $('statAccuracy'),
  statBest: $('statBest'),
  againBtn: $('againBtn'),
  homeBtn: $('homeBtn'),

  muteBtn: $('muteBtn'),
};

/* ---------------- State ---------------- */
const state = {
  running: false,
  level: LEVELS[1],
  score: 0,
  streak: 0,
  bestStreak: 0,
  correct: 0,
  attempts: 0,
  current: null,      // { parts, value }
  deadline: 0,        // ms timestamp
  timerId: null,
  muted: readMuted(),
};

/* ---------------- Persistence ---------------- */
function readMuted() {
  try { return localStorage.getItem('mathQuest.muted') === '1'; } catch { return false; }
}

function readBest(levelId) {
  try { return Number(localStorage.getItem(bestKey(levelId))) || 0; } catch { return 0; }
}

function saveBest(levelId, value) {
  try { localStorage.setItem(bestKey(levelId), String(value)); } catch { /* ignore */ }
}

/* ---------------- Audio (tiny WebAudio blips) ---------------- */
let audioCtx = null;

function tone(freq, duration, type = 'sine', gain = 0.06) {
  if (state.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    const now = audioCtx.currentTime;

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    amp.gain.setValueAtTime(0, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch { /* audio is a nice-to-have */ }
}

const sfx = {
  correct() { tone(660, 0.1); setTimeout(() => tone(990, 0.14), 70); },
  wrong() { tone(220, 0.18, 'triangle', 0.07); },
  tick() { tone(880, 0.05, 'square', 0.025); },
  end() { [520, 420, 330].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.06), i * 130)); },
};

/* ---------------- Problem generation ---------------- */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Level 1 — build a left-to-right expression such as "12 - 5 + 31".
 * Only + and - are used, and the running value never goes negative,
 * so a learner can solve it step by step.
 */
function makeAddSubtractProblem() {
  const parts = [];
  let value = randInt(4, 40);
  parts.push({ n: value, op: null });

  const steps = Math.random() < 0.55 ? 3 : 2; // how many numbers in total

  for (let i = 1; i < steps; i++) {
    const canSubtract = value > 4;
    const useMinus = canSubtract && Math.random() < 0.48;

    if (useMinus) {
      const n = randInt(1, Math.min(35, value - 1));
      value -= n;
      parts.push({ n, op: '-' });
    } else {
      const n = randInt(1, Math.min(40, 99 - value));
      value += n;
      parts.push({ n, op: '+' });
    }
  }

  return { parts, value };
}

/**
 * Level 2 — multiplication only.
 * Mostly classic times tables (6 × 7), sometimes three factors (3 × 4 × 5).
 * Factors stay between 2 and 12 so the products are mentally reachable.
 */
function makeMultiplyProblem() {
  const parts = [];

  if (Math.random() < 0.6) {
    // Two factors: 2..12 × 2..12
    const a = randInt(2, 12);
    const b = randInt(2, 12);
    parts.push({ n: a, op: null }, { n: b, op: '×' });
    return { parts, value: a * b };
  }

  // Three factors: keep it friendly — 2..5 × 2..6 × 2..6
  const a = randInt(2, 5);
  const b = randInt(2, 6);
  const c = randInt(2, 6);
  parts.push({ n: a, op: null }, { n: b, op: '×' }, { n: c, op: '×' });
  return { parts, value: a * b * c };
}

/**
 * Level 3 — division only, always giving whole numbers.
 * Built backwards from a known quotient so nothing has a remainder:
 *   two numbers:  42 ÷ 6
 *   three numbers: 72 ÷ 4 ÷ 3
 */
function makeDivideProblem() {
  const parts = [];

  if (Math.random() < 0.6) {
    // divisor 2..12, quotient 2..12 → dividend up to 144
    const b = randInt(2, 12);
    const quotient = randInt(2, 12);
    const dividend = b * quotient;
    parts.push({ n: dividend, op: null }, { n: b, op: '÷' });
    return { parts, value: quotient };
  }

  // Three numbers: pick the divisors first, multiply them for the start.
  // Kept small so the opening number stays friendly (max 4 × 5 × 8 = 160).
  const b = randInt(2, 5);
  const c = randInt(2, 5);
  const quotient = randInt(2, 8);
  const dividend = b * c * quotient;
  parts.push({ n: dividend, op: null }, { n: b, op: '÷' }, { n: c, op: '÷' });
  return { parts, value: quotient };
}

const OP_GLYPH = { '+': '+', '-': '\u2212', '×': '×', '÷': '÷' };
const OP_CLASS = {
  '+': 'op op--plus',
  '-': 'op op--minus',
  '×': 'op op--times',
  '÷': 'op op--divide',
};

function renderProblem(problem) {
  const frag = document.createDocumentFragment();

  for (const part of problem.parts) {
    if (part.op) {
      const op = document.createElement('span');
      op.className = OP_CLASS[part.op];
      op.textContent = OP_GLYPH[part.op];
      frag.appendChild(op);
    }

    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = String(part.n);
    frag.appendChild(num);
  }

  el.expression.replaceChildren(frag);
}

/* ---------------- Screens ---------------- */
function showScreen(name) {
  el.screenHome.hidden = name !== 'home';
  el.screenGame.hidden = name !== 'game';
  el.screenResult.hidden = name !== 'result';
}

function showHud(visible) {
  el.hud.hidden = !visible;
  el.timebar.hidden = !visible;
}

/* ---------------- Game flow ---------------- */
function startGame(levelId) {
  const level = LEVELS[levelId];
  if (!level) return;

  state.level = level;
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.correct = 0;
  state.attempts = 0;
  state.running = true;
  state.deadline = Date.now() + level.duration * 1000;

  el.hudLevel.textContent = level.shortLabel;
  el.answer.maxLength = String(level.maxAnswerLength);

  updateScoreUi();
  updateStreakUi();
  el.hudTimer.textContent = String(level.duration);
  el.hudTimer.classList.remove('is-low');
  el.timebarFill.style.width = '100%';
  el.timebarFill.classList.remove('is-low');

  showHud(true);
  showScreen('game');

  nextProblem();
  startTimer();

  // Focus the input after the screen transition so mobile keyboards behave.
  requestAnimationFrame(() => el.answer.focus({ preventScroll: true }));
}

function nextProblem() {
  state.current = state.level.makeProblem();
  renderProblem(state.current);
  el.answer.value = '';
  el.answer.disabled = false;
  el.answer.classList.remove('flash-good', 'flash-bad', 'shake');
  setFeedback('', '');
}

function setFeedback(text, kind) {
  el.feedback.textContent = text;
  el.feedback.classList.toggle('is-good', kind === 'good');
  el.feedback.classList.toggle('is-bad', kind === 'bad');
}

function submitAnswer() {
  if (!state.running || !state.current) return;

  const raw = el.answer.value.trim();
  if (raw === '') {
    shakeInput();
    return;
  }

  const value = Number(raw);
  if (!Number.isFinite(value)) {
    shakeInput();
    return;
  }

  state.attempts += 1;

  if (value === state.current.value) {
    handleCorrect();
  } else {
    handleWrong();
  }
}

function handleCorrect() {
  state.correct += 1;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);

  const bonus = Math.min(state.streak - 1, RULES.streakBonusCap) * RULES.streakBonus;
  state.score += RULES.pointsPerCorrect + bonus;

  updateScoreUi();
  updateStreakUi();

  el.answer.classList.remove('shake');
  el.answer.classList.add('flash-good');
  el.answer.disabled = true;
  setFeedback(bonus > 0 ? `Nice! +${RULES.pointsPerCorrect + bonus} 🔥` : 'Correct! ✓', 'good');
  sfx.correct();

  setTimeout(() => {
    if (!state.running) return;
    nextProblem();
    el.answer.focus({ preventScroll: true });
  }, 260);
}

function handleWrong() {
  state.streak = 0;
  updateStreakUi();

  el.answer.classList.remove('flash-good');
  el.answer.classList.add('flash-bad');
  shakeInput();
  setFeedback('Not quite — try again', 'bad');
  sfx.wrong();

  setTimeout(() => {
    el.answer.classList.remove('flash-bad');
    el.answer.value = '';
    if (state.running) el.answer.focus({ preventScroll: true });
  }, 700);
}

function shakeInput() {
  el.answer.classList.remove('shake');
  // Force reflow so the animation can restart on rapid repeats.
  void el.answer.offsetWidth;
  el.answer.classList.add('shake');
}

/* ---------------- Timer ---------------- */
function startTimer() {
  stopTimer();
  const duration = state.level.duration;
  let lastWhole = duration;

  state.timerId = setInterval(() => {
    const remainingMs = state.deadline - Date.now();
    const remaining = Math.max(0, remainingMs / 1000);

    el.hudTimer.textContent = String(Math.ceil(remaining));
    el.timebarFill.style.width = `${(remaining / duration) * 100}%`;

    const low = remaining <= RULES.lowTimeThreshold;
    el.hudTimer.classList.toggle('is-low', low);
    el.timebarFill.classList.toggle('is-low', low);

    const whole = Math.ceil(remaining);
    if (whole !== lastWhole) {
      lastWhole = whole;
      if (low && whole > 0) sfx.tick();
    }

    if (remainingMs <= 0) endGame();
  }, 100);
}

function stopTimer() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

/* ---------------- End of round ---------------- */
function endGame() {
  if (!state.running) return;
  state.running = false;
  stopTimer();

  el.hudTimer.textContent = '0';
  el.hudTimer.classList.add('is-low');
  el.timebarFill.style.width = '0%';
  el.answer.disabled = true;
  sfx.end();

  const attempts = state.attempts;
  const accuracy = attempts === 0 ? 0 : Math.round((state.correct / attempts) * 100);

  const previousBest = readBest(state.level.id);
  const isNewBest = state.score > previousBest;
  if (isNewBest) saveBest(state.level.id, state.score);
  const best = Math.max(previousBest, state.score);

  el.resultEyebrow.textContent = isNewBest && state.score > 0
    ? 'New best score!'
    : "Time's up!";
  el.resultLevel.textContent = state.level.label;
  el.resultScore.textContent = String(state.score);
  el.statCorrect.textContent = String(state.correct);
  el.statWrong.textContent = String(attempts - state.correct);
  el.statAccuracy.textContent = `${accuracy}%`;
  el.statBest.textContent = String(best);

  el.againBtn.textContent = `Play again · ${state.level.shortLabel}`;

  showHud(false);
  showScreen('result');

  setTimeout(() => el.againBtn.focus({ preventScroll: true }), 250);
}

function goHome() {
  state.running = false;
  stopTimer();
  showHud(false);
  showScreen('home');
  updateHomeBests();
}

/* ---------------- UI updates ---------------- */
function updateScoreUi() {
  el.hudScore.textContent = `${state.score} pts`;
}

function updateStreakUi() {
  if (state.streak >= 2) {
    el.hudStreak.hidden = false;
    el.hudStreakValue.textContent = String(state.streak);
  } else {
    el.hudStreak.hidden = true;
  }
}

function updateHomeBests() {
  const best1 = readBest(1);
  const best2 = readBest(2);
  const best3 = readBest(3);
  el.bestScore1.textContent = best1 > 0 ? `Best: ${best1} pts` : 'No score yet';
  el.bestScore2.textContent = best2 > 0 ? `Best: ${best2} pts` : 'No score yet';
  el.bestScore3.textContent = best3 > 0 ? `Best: ${best3} pts` : 'No score yet';
}

function updateMuteUi() {
  el.muteBtn.setAttribute('aria-pressed', String(state.muted));
  el.muteBtn.setAttribute('aria-label', state.muted ? 'Sound off' : 'Sound on');
  el.muteBtn.title = state.muted ? 'Sound off' : 'Sound on';
  el.muteBtn.textContent = state.muted ? '🔇' : '🔊';
}

function toggleMute() {
  state.muted = !state.muted;
  try { localStorage.setItem('mathQuest.muted', state.muted ? '1' : '0'); } catch { /* ignore */ }
  updateMuteUi();
}

/* ---------------- Events ---------------- */
el.level1Btn.addEventListener('click', () => startGame(1));
el.level2Btn.addEventListener('click', () => startGame(2));
el.level3Btn.addEventListener('click', () => startGame(3));
el.againBtn.addEventListener('click', () => startGame(state.level.id));
el.homeBtn.addEventListener('click', goHome);
el.checkBtn.addEventListener('click', submitAnswer);
el.muteBtn.addEventListener('click', toggleMute);

el.answer.addEventListener('input', () => {
  // Digits only: avoids accidental letters and stray spaces.
  el.answer.value = el.answer.value.replace(/[^\d-]/g, '');

  if (el.answer.classList.contains('flash-bad')) {
    el.answer.classList.remove('flash-bad');
    setFeedback('', '');
  }
});

el.answer.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitAnswer();
  }
});

// Keep the keyboard focus on the answer field during a round.
document.addEventListener('keydown', (e) => {
  if (!state.running) return;
  if (e.key === 'Enter' && document.activeElement !== el.answer) {
    submitAnswer();
  }
});

// Pause the clock if the player switches tabs mid-round, so nobody loses
// time to a background tab. The timer resumes with the remaining budget.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (!state.running) return;
  if (document.hidden) {
    hiddenAt = Date.now();
    stopTimer();
  } else if (hiddenAt) {
    const pausedFor = Date.now() - hiddenAt;
    state.deadline += pausedFor;
    hiddenAt = 0;
    startTimer();
  }
});

/* ---------------- Boot ---------------- */
updateMuteUi();
updateHomeBests();
showScreen('home');
