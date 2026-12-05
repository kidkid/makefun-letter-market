// Letter Market — the market engine.
// One job: prices. Every letter is a stock with a price that moves each
// round. A word's sale value is the sum of its letters' prices times a
// length bonus, plus a streak bonus for profitable rounds in a row.
// No DOM here: this module is pure logic, so the page and the tests share it.

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// Opening price of each letter, by Scrabble value: common letters are
// cheap, rare letters are dear. That is the whole "market" a new player
// reads at a glance: E costs $2, Q costs $10.
const BASE_PRICE = {
  A: 2, B: 4, C: 4, D: 3, E: 2, F: 5, G: 3, H: 5, I: 2, J: 8, K: 6, L: 2,
  M: 4, N: 2, O: 2, P: 4, Q: 10, R: 2, S: 2, T: 2, U: 2, V: 5, W: 5, X: 8,
  Y: 5, Z: 10,
};

export const MIN_PRICE = 1;
export const MAX_PRICE = 20;

// Length bonus: longer words pay more per letter, so reaching for a
// 6-letter word is worth more than flipping two 3-letter words.
export function lengthMultiplier(len) {
  if (len <= 3) return 1.0;
  if (len === 4) return 1.2;
  if (len === 5) return 1.4;
  if (len === 6) return 1.6;
  if (len === 7) return 2.0;
  return 2.2;
}

// Streak bonus: +4% per profitable round in a row, capped at +20%.
export function streakMultiplier(streak) {
  return 1 + Math.min(streak, 5) * 0.04;
}

// A tiny seeded RNG (mulberry32) so screenshot presets are reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Market {
  constructor(rng) {
    this.rng = rng || Math.random;
    this.prices = {};
    this.previous = {};
    for (const letter of LETTERS) {
      this.prices[letter] = BASE_PRICE[letter];
      this.previous[letter] = BASE_PRICE[letter];
    }
  }

  price(letter) {
    return this.prices[letter];
  }

  // How a price moved since last round: +1 up, -1 down, 0 flat.
  change(letter) {
    const now = this.prices[letter];
    const before = this.previous[letter];
    return now > before ? 1 : now < before ? -1 : 0;
  }

  // One market tick at the start of a round: every price random-walks
  // by up to 12%, drifts 1.5% down, and mean-reverts 15% toward its
  // opening price — so farming one word cannot inflate its letters
  // forever, and timing (buy low, sell high) is the skill.
  tick() {
    for (const letter of LETTERS) {
      this.previous[letter] = this.prices[letter];
      const move = 1 + (this.rng() * 2 - 1) * 0.12 - 0.015;
      const walked = this.prices[letter] * move;
      const reverted = walked + (BASE_PRICE[letter] - walked) * 0.15;
      this.prices[letter] = Math.max(
        MIN_PRICE,
        Math.min(MAX_PRICE, Math.round(reverted)),
      );
    }
  }

  // Demand shock: letters just sold in a word get pricier next round.
  // The market remembers what you sold.
  demandShock(letters) {
    for (const letter of new Set(letters)) {
      this.previous[letter] = this.prices[letter];
      this.prices[letter] = Math.max(
        MIN_PRICE,
        Math.min(MAX_PRICE, Math.round(this.prices[letter] * 1.1)),
      );
    }
  }

  // What a word is worth right now: letter prices, length bonus, streak.
  wordValue(word, streak) {
    const letters = word.toUpperCase().split('');
    const lettersValue = letters.reduce((sum, l) => sum + this.prices[l], 0);
    const value = lettersValue * lengthMultiplier(letters.length) * streakMultiplier(streak || 0);
    return { lettersValue, value: Math.round(value * 100) / 100 };
  }
}
