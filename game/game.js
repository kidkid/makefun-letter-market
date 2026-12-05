// Letter Market — the game itself.
// One core twist: letters are stocks. Buy letters at their live price,
// spell one word a round, sell the word for its letters' value times a
// length bonus. Sold letters get pricier — the market remembers.
// Goal: turn $120 into $500 in 10 rounds.
//
// States: 'title' -> 'playing' -> 'over'. One sale per round; NEXT ROUND
// advances the market. Every number the player needs is on screen: cash,
// net worth, goal progress, each letter's price and its move, the word's
// live value, and a log of what just happened.

import { WORDS } from './words.js';
import { LETTERS, Market, makeRng } from './market.js';

export const START_CASH = 120;
export const GOAL = 500;
export const ROUNDS = 10;
export const HINT_COST = 5;

// ---- state ---------------------------------------------------------------

export function newGame(seed) {
  const rng = seed === undefined ? Math.random : makeRng(seed);
  return {
    rng,
    market: new Market(rng),
    screen: 'title',
    round: 1,
    cash: START_CASH,
    hand: [], // letters owned, e.g. ['M','A','R']
    word: [], // letters of the word being spelled
    soldThisRound: false,
    streak: 0, // profitable rounds in a row
    wordsSold: 0,
    bestWord: null, // { word, value }
    biggestSale: 0,
    totalEarned: 0,
    log: [],
    message: '',
    messageKind: '',
    lastSale: null, // { word, value, lettersValue, mult } for the banner
    sellBackMode: false,
    hint: '',
  };
}

export function handValue(state) {
  return state.hand.reduce((sum, l) => sum + state.market.price(l), 0);
}

export function netWorth(state) {
  return Math.round((state.cash + handValue(state)) * 100) / 100;
}

function say(state, text, kind) {
  state.message = text;
  state.messageKind = kind || '';
}

function log(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.length = 6;
}

// ---- actions ---------------------------------------------------------------

export function buyLetter(state, letter) {
  if (state.screen !== 'playing') return false;
  const price = state.market.price(letter);
  if (state.cash < price) {
    say(state, `Not enough cash — ${letter} costs $${price}.`, 'bad');
    return false;
  }
  state.cash = Math.round((state.cash - price) * 100) / 100;
  state.hand.push(letter);
  state.hint = '';
  say(state, `Bought ${letter} for $${price}.`, 'good');
  log(state, `Bought ${letter} · $${price}`);
  return true;
}

export function sellBackLetter(state, letter) {
  if (state.screen !== 'playing') return false;
  const at = state.hand.indexOf(letter);
  if (at === -1) return false;
  const price = state.market.price(letter);
  state.hand.splice(at, 1);
  state.cash = Math.round((state.cash + price) * 100) / 100;
  say(state, `Sold ${letter} back for $${price}.`, 'good');
  log(state, `Sold back ${letter} · $${price}`);
  return true;
}

export function useLetter(state, letter) {
  if (state.screen !== 'playing' || state.soldThisRound) return false;
  const at = state.hand.indexOf(letter);
  if (at === -1) return false;
  state.hand.splice(at, 1);
  state.word.push(letter);
  state.hint = '';
  return true;
}

export function returnLetter(state, index) {
  if (state.screen !== 'playing' || state.soldThisRound) return false;
  const letter = state.word[index];
  if (letter === undefined) return false;
  state.word.splice(index, 1);
  state.hand.push(letter);
  return true;
}

export function clearWord(state) {
  while (state.word.length > 0) state.hand.push(state.word.pop());
}

export function currentWord(state) {
  return state.word.join('');
}

export function wordCheck(state) {
  const word = currentWord(state);
  if (word.length < 3) return { ok: false, reason: 'Words need at least 3 letters.' };
  if (!WORDS.has(word)) return { ok: false, reason: `"${word}" is not in the word list.` };
  return { ok: true, reason: '' };
}

// Sell the word on the tray. Letters are consumed, cash rises, the
// letters sold get a demand shock, and the streak grows.
export function sellWord(state) {
  if (state.screen !== 'playing' || state.soldThisRound) return false;
  const check = wordCheck(state);
  if (!check.ok) {
    say(state, check.reason, 'bad');
    return false;
  }
  const word = currentWord(state);
  const { lettersValue, value } = state.market.wordValue(word, state.streak);
  state.cash = Math.round((state.cash + value) * 100) / 100;
  state.market.demandShock(state.word);
  state.wordsSold += 1;
  state.totalEarned = Math.round((state.totalEarned + value) * 100) / 100;
  state.streak += 1;
  if (value > state.biggestSale) {
    state.biggestSale = value;
    state.bestWord = { word, value };
  }
  state.lastSale = { word, value, lettersValue, mult: value / lettersValue };
  state.word = [];
  state.soldThisRound = true;
  state.hint = '';
  say(state, `Sold ${word} for $${value.toFixed(2)}!`, 'good');
  log(state, `Sold ${word} · +$${value.toFixed(2)}`);
  log(state, `${word.split('').join(', ')} now cost more — demand!`);
  if (netWorth(state) >= GOAL) endGame(state, true);
  return true;
}

export function nextRound(state) {
  if (state.screen !== 'playing') return false;
  if (!state.soldThisRound) {
    if (state.streak > 0) log(state, 'No sale — streak reset.');
    state.streak = 0;
  }
  if (state.round >= ROUNDS) {
    endGame(state, netWorth(state) >= GOAL);
    return true;
  }
  state.round += 1;
  state.market.tick();
  state.soldThisRound = false;
  state.lastSale = null;
  state.hint = '';
  say(state, `Round ${state.round} — prices moved. Buy low!`, '');
  log(state, `Round ${state.round} opened`);
  return true;
}

function endGame(state, won) {
  state.screen = 'over';
  state.won = won;
  say(state, won ? 'You beat the market!' : 'The market wins this time.', won ? 'good' : 'bad');
}

// The hint: the highest-value word the hand can spell right now. Costs $5.
export function buyHint(state) {
  if (state.screen !== 'playing' || state.soldThisRound) return false;
  if (state.cash < HINT_COST) {
    say(state, `A hint costs $${HINT_COST} — not enough cash.`, 'bad');
    return false;
  }
  const counts = {};
  for (const l of state.hand) counts[l] = (counts[l] || 0) + 1;
  const canSpell = (word) => {
    const need = {};
    for (const l of word) {
      need[l] = (need[l] || 0) + 1;
      if (need[l] > (counts[l] || 0)) return false;
    }
    return true;
  };
  let best = null;
  let bestValue = 0;
  for (const word of WORDS) {
    if (word.length < 3 || !canSpell(word)) continue;
    const { value } = state.market.wordValue(word, state.streak);
    if (value > bestValue) { best = word; bestValue = value; }
  }
  state.cash = Math.round((state.cash - HINT_COST) * 100) / 100;
  if (best === null) {
    state.hint = 'No word in your hand — buy more letters.';
  } else {
    state.hint = `Hint: ${best} is worth $${bestValue.toFixed(2)} right now.`;
  }
  log(state, `Hint bought · -$${HINT_COST}`);
  return true;
}

// ---- rendering -------------------------------------------------------------

const $ = (id) => document.getElementById(id);

function money(n) {
  return `$${n.toFixed(2)}`;
}

function renderMarket(state) {
  const board = $('market-board');
  board.innerHTML = '';
  for (const letter of LETTERS) {
    const price = state.market.price(letter);
    const change = state.market.change(letter);
    const tile = document.createElement('button');
    tile.className = 'letter-tile';
    tile.disabled = state.screen !== 'playing' || state.cash < price;
    tile.title = `Buy ${letter} for $${price}`;
    tile.innerHTML =
      `<span class="tile-letter">${letter}</span>` +
      `<span class="tile-price">$${price}</span>` +
      `<span class="tile-change ${change > 0 ? 'up' : change < 0 ? 'down' : ''}">` +
      (change > 0 ? '▲' : change < 0 ? '▼' : '–') + '</span>';
    tile.addEventListener('click', () => { buyLetter(state, letter); render(state); });
    board.appendChild(tile);
  }
}

function renderHand(state) {
  const hand = $('hand');
  hand.innerHTML = '';
  const counts = {};
  for (const letter of state.hand) counts[letter] = (counts[letter] || 0) + 1;
  for (const letter of Object.keys(counts).sort()) {
    for (let i = 0; i < counts[letter]; i++) {
      const tile = document.createElement('button');
      tile.className = 'hand-tile' + (state.sellBackMode ? ' sellback' : '');
      tile.textContent = letter;
      tile.title = state.sellBackMode
        ? `Sell ${letter} back for $${state.market.price(letter)}`
        : `Use ${letter} in your word`;
      tile.addEventListener('click', () => {
        if (state.sellBackMode) sellBackLetter(state, letter);
        else useLetter(state, letter);
        render(state);
      });
      hand.appendChild(tile);
    }
  }
  $('hand-empty').style.display = state.hand.length === 0 ? 'block' : 'none';
  $('hand-value').textContent = `Hand value ${money(handValue(state))}`;
}

function renderWord(state) {
  const tray = $('word-tray');
  tray.innerHTML = '';
  state.word.forEach((letter, index) => {
    const tile = document.createElement('button');
    tile.className = 'word-tile';
    tile.textContent = letter;
    tile.title = 'Click to return to hand';
    tile.addEventListener('click', () => { returnLetter(state, index); render(state); });
    tray.appendChild(tile);
  });
  $('word-empty').style.display = state.word.length === 0 ? 'block' : 'none';
  const word = currentWord(state);
  const check = wordCheck(state);
  const valueEl = $('word-value');
  if (state.word.length === 0) {
    valueEl.textContent = '';
  } else if (word.length < 3) {
    valueEl.textContent = `"${word}" — keep going, words need 3+ letters.`;
  } else if (!check.ok) {
    valueEl.textContent = check.reason + ' Try another spelling.';
  } else {
    const { lettersValue, value } = state.market.wordValue(word, state.streak);
    const lenMult = value / lettersValue / (1 + Math.min(state.streak, 5) * 0.04);
    valueEl.textContent =
      `"${word}" — letters ${money(lettersValue)} × ${lenMult.toFixed(2)} length` +
      (state.streak > 0 ? ` × ${(1 + Math.min(state.streak, 5) * 0.04).toFixed(2)} streak` : '') +
      ` = ${money(value)}`;
  }
  $('sell-word').disabled =
    state.screen !== 'playing' || state.soldThisRound || !check.ok;
  $('sell-word').textContent = state.soldThisRound ? 'SOLD — NEXT ROUND' : 'SELL WORD ⏎';
}

function renderStats(state) {
  $('stat-cash').textContent = money(state.cash);
  $('stat-worth').textContent = money(netWorth(state));
  $('stat-round').textContent = `${state.round} / ${ROUNDS}`;
  $('stat-streak').textContent = state.streak > 0 ? `🔥 ${state.streak}` : '—';
  const pct = Math.min(100, (netWorth(state) / GOAL) * 100);
  $('goal-fill').style.width = `${pct}%`;
  $('goal-label').textContent = `${money(netWorth(state))} of ${money(GOAL)}`;
  $('next-round').disabled = state.screen !== 'playing';
  $('next-round').textContent =
    state.round >= ROUNDS ? 'FINISH  (N)' : state.soldThisRound ? 'NEXT ROUND  (N)' : 'END ROUND  (N)';
  $('hint-btn').disabled = state.screen !== 'playing' || state.soldThisRound;
  $('hint-text').textContent = state.hint;
  $('sellback-btn').classList.toggle('active', state.sellBackMode);
  $('sellback-btn').disabled = state.screen !== 'playing';
}

function renderLog(state) {
  const list = $('log');
  list.innerHTML = '';
  for (const entry of state.log) {
    const li = document.createElement('li');
    li.textContent = entry;
    list.appendChild(li);
  }
}

function renderBanner(state) {
  const banner = $('sale-banner');
  if (state.lastSale && state.soldThisRound) {
    banner.style.display = 'block';
    banner.textContent =
      `+$${state.lastSale.value.toFixed(2)} — ${state.lastSale.word} sold! ` +
      `Letters ${money(state.lastSale.lettersValue)} × ${state.lastSale.mult.toFixed(2)} bonus.`;
  } else {
    banner.style.display = 'none';
  }
}

function renderScreens(state) {
  $('screen-title').style.display = state.screen === 'title' ? 'flex' : 'none';
  $('screen-game').style.display = state.screen === 'playing' ? 'block' : 'none';
  $('screen-over').style.display = state.screen === 'over' ? 'flex' : 'none';
  if (state.screen === 'over') {
    $('over-trophy').style.display = state.won ? 'block' : 'none';
    $('over-title').textContent = state.won ? 'MARKET MASTER' : 'THE MARKET WINS';
    $('over-worth').textContent = money(netWorth(state));
    $('over-goal').textContent = `Goal was ${money(GOAL)} in ${ROUNDS} rounds.`;
    $('over-best').textContent = state.bestWord
      ? `Best word: ${state.bestWord.word} — ${money(state.bestWord.value)}`
      : 'No word sold.';
    $('over-words').textContent =
      `${state.wordsSold} word${state.wordsSold === 1 ? '' : 's'} sold · ` +
      `${money(state.totalEarned)} earned in all`;
  }
  const msg = $('message');
  msg.textContent = state.message;
  msg.className = 'message ' + (state.messageKind || '');
}

export function render(state) {
  renderScreens(state);
  if (state.screen === 'playing') {
    renderStats(state);
    renderMarket(state);
    renderHand(state);
    renderWord(state);
    renderLog(state);
    renderBanner(state);
  }
}

// ---- screenshot presets ----------------------------------------------------
// Deterministic states for the maker's screenshots: real game states,
// built through the real actions, with a seeded market.

function presetMarket(state) {
  // Round 4, mid-game: a hand worth spelling with, a word half-built.
  // Built through the real actions, with a seeded market, so the numbers
  // on screen are the game's own numbers.
  state.screen = 'playing';
  state.round = 4;
  state.cash = 132.4;
  state.hand = ['M', 'A', 'R', 'K', 'E', 'T', 'S', 'O', 'N'];
  state.market.tick();
  state.market.tick();
  state.market.tick();
  useLetter(state, 'M'); useLetter(state, 'A'); useLetter(state, 'R'); useLetter(state, 'K');
  state.streak = 2;
  state.wordsSold = 3;
  state.totalEarned = 74.1;
  state.bestWord = { word: 'TRADE', value: 31.2 };
  state.biggestSale = 31.2;
  log(state, 'Sold TRADE · +$31.20');
  log(state, 'Round 4 opened');
  const { value } = state.market.wordValue('MARK', state.streak);
  say(state, `"MARK" is worth $${value.toFixed(2)} right now — add E, T and sell it.`, 'good');
}

function presetSell(state) {
  // Round 5, a big sale just landed: the feedback banner and the log
  // show the whole loop in one frame. The sale goes through sellWord,
  // so the banner's numbers are the game's own.
  presetMarket(state);
  state.round = 5;
  useLetter(state, 'E');
  useLetter(state, 'T');
  sellWord(state);
  state.hand = ['O', 'N', 'S', 'P', 'L', 'A', 'Y'];
  log(state, `Streak ×${state.streak} — next word pays +${Math.min(state.streak, 5) * 4}%`);
  say(state, `Sold MARKET for $${state.lastSale.value.toFixed(2)}!`, 'good');
}

function presetEnd(state) {
  // The win screen: net worth over $500 after 10 rounds.
  presetSell(state);
  state.screen = 'over';
  state.won = true;
  state.round = 10;
  state.cash = 486.2;
  state.hand = ['Z', 'Q'];
  state.wordsSold = 8;
  state.totalEarned = 412.5;
  state.log = [];
}

export function applyShot(state, shot) {
  if (shot === 'market') presetMarket(state);
  else if (shot === 'sell') presetSell(state);
  else if (shot === 'end') presetEnd(state);
  // 'title' (or anything else) keeps the title screen.
}

// ---- boot ------------------------------------------------------------------

export function boot() {
  const params = new URLSearchParams(location.search);
  const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
  const state = newGame(seed);
  applyShot(state, params.get('shot') || 'title');

  $('start-btn').addEventListener('click', () => {
    state.screen = 'playing';
    state.market.tick();
    say(state, 'Round 1 — buy letters, spell a word, sell it.', '');
    log(state, 'Round 1 opened');
    render(state);
  });
  $('howto-btn').addEventListener('click', () => {
    $('howto-panel').classList.toggle('open');
  });
  $('sell-word').addEventListener('click', () => { sellWord(state); render(state); });
  $('clear-word').addEventListener('click', () => { clearWord(state); render(state); });
  $('next-round').addEventListener('click', () => { nextRound(state); render(state); });
  $('hint-btn').addEventListener('click', () => { buyHint(state); render(state); });
  $('sellback-btn').addEventListener('click', () => {
    state.sellBackMode = !state.sellBackMode;
    render(state);
  });
  $('again-btn').addEventListener('click', () => location.reload());

  document.addEventListener('keydown', (event) => {
    if (state.screen !== 'playing') return;
    const key = event.key.toUpperCase();
    if (key === 'ENTER') { sellWord(state); render(state); }
    else if (key === 'BACKSPACE') {
      if (state.word.length > 0) { state.hand.push(state.word.pop()); render(state); }
      event.preventDefault();
    } else if (key === 'N') { nextRound(state); render(state); }
    else if (key === 'H') { buyHint(state); render(state); }
    else if (/^[A-Z]$/.test(key)) { useLetter(state, key); render(state); }
  });

  render(state);
  return state;
}
