# makefun-letter-market

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/kidkid/makefun-letter-market/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/kidkid/makefun-letter-market/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Letter Market** — a word game where letters are stocks. Buy low, spell high.

## The twist

Every letter is a stock with a live price that moves each round: common
letters are cheap (E costs $2), rare letters are dear (Q costs $10). You buy
letters, spell one word a round, and sell the word for its letters' value
times a length bonus. The letters you sell get pricier — the market
remembers what you sold. Turn **$120 into $500 in 10 rounds**.

## The rules, in three sentences

1. Letters are stocks — every letter has a price that moves each round.
2. Buy letters, spell a word, sell it for its letters' value × a length bonus. One sale a round.
3. Turn $120 into $500 in 10 rounds. Sold letters get pricier — the market remembers.

## How it plays

- **Buy:** click a letter on the market board (or watch its ▲/▼ move first).
- **Spell:** click your hand letters — or just type — to build a word. The live
  value shows the math: letters × length bonus × streak bonus.
- **Sell:** Enter (or the SELL WORD button). A 6-letter word pays 1.6× its
  letters; a profitable streak adds up to +20%.
- **Next round:** N. Prices random-walk; skipping a sale resets your streak.
- **Hint:** H costs $5 and names the best word your hand can spell right now.
- **Sell back:** the SELL BACK MODE button lets you dump a hand letter at its
  current price when the market turns against you.

Feedback is always on screen: cash, net worth, goal progress to $500, round,
streak, every letter's price and its move, the word's live value, and a log of
what just happened.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No install, no network: `game/` is plain static files. `main.ts` (Node 22,
standard library only) hands the game in — it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game (see `shots.json`
for the states): the title/how-to screen, a round in progress, a big sale,
and the win screen.

## Files

- `game/index.html` — the page
- `game/styles.css` — the stock-ticker look
- `game/game.js` — state, actions, rendering, screenshot presets
- `game/market.js` — the market engine: prices, ticks, demand shocks, word value
- `game/words.js` — the word list a sale must match
- `main.ts` — the hand-in program
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit

---

<sub>Entered on [make.fun](https://make.fun/?ref=silver-stork-64-9431&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
