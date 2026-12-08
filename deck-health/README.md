# Deck-health duel (Branch B) — v0 sim

A small standalone sim for Branch B of Guardbreakers ("deck as health"). Nothing here imports or changes the Guardbreakers (Branch A) code; it lives only in this folder on the `deck-health` branch (cut from `v23`).

```
node deck-health/sim.mjs mirror --bot greedy -n 1000          # length, card use, seat, ties
node deck-health/sim.mjs ladder -n 400 [--ref greedy|sound]    # each bot against the reference, both seats
node deck-health/sim.mjs vs thumb greedy -n 400
options: --deck v0|v0_18   --noheal   --bands 4,9   --seed N   --bots a,b,c
```

## Rules v0

- Each player has their own 20-card deck. Shuffle, draw 5.
- **Each round:** draw up to 5. If you need more cards than your deck holds, you lose (both at once: a draw). Both play a card face down and reveal.
- **Different types:** Pressure beats Break, Break beats Guard, Guard beats Pressure.
- **Same type:** the lower rank (faster) wins. Equal rank: a tie, and both discard their card.
- **The loser** discards their card plus the winner's +x cards from hand (their choice, face up, in order).
- **The winner** takes their card back, face up. It stays known while it's in their hand.
- **A winning Guard heals:** put one card from your discard pile on the bottom of your deck.
- **+x from rank:** A–4 = +0, 5–9 = +1, 10–K = +2. Speed is the rank, so lighter cards are faster.
- **Health:** your deck count. A loss costs 1 + the winner's +x cards; if that's more than your deck, you're out.

**Deck v0 (each player):** Pressure A–8 (four +0, four +1); Break 8–K (8, 9 at +1; 10–K at +2); Guard A, 2, 3 (+0) and 5, 6, 7 (+1).

## Bots

| Bot | Plays | Discards / heals |
|---|---|---|
| `greedy` (reference) | The card with the best average outcome, assuming the opponent plays any card in their hand evenly. It samples their possible hands from public info. Outcomes are valued by a win-chance table over both deck counts, so lethal is exact. | Keep every type, then variety, then weight; heal the heaviest |
| `sound` | Equilibrium of the clash as a two-sided hidden-hand game (regret matching). Same value table. | as greedy |
| `sound1` | First version: assumed the opponent can see its hand (too cautious). Kept for the record. | as greedy |
| `greedyblind` / `blind` | greedy / sound, ignoring the opponent's face-up returned cards | as greedy |
| `thumb` | Rules of thumb: a random type among those held; Pressure fastest, Break heaviest, Guard any | as greedy |
| `half` | sound, but half its plays random | as greedy |
| `heavy` / `light` | Always the heaviest / lightest card | as greedy |
| `random` | Random card | random |
| `rplay`, `rdisc`, `cheat` | Diagnostics: random plays only, random discards only, sees the opponent's hand | |

## Results (24 Nov 2026)

Predictions and bars were written first: see `PREDICTIONS.md`. Raw output is in `results/`.

| Measure | Bar | Result | |
|---|---|---|---|
| Length (greedy mirror, 1000 games) | mean 10–15 | mean 15.3, median 15 (p10 11, p90 20); sound mirror 17.8 | **miss** (just over) |
| Seat 1 win rate | 47–53% | 47.2% ±3.1 (greedy), 49.5% (sound1) | pass (no first player exists) |
| Light / heavy share of plays | each ≥20% | +0 28%, +1 48%, +2 24% | pass |
| Random v reference | ≤30% | 18.6% v greedy; 36.6% v sound | pass v greedy, fail v sound |
| Thumb v reference | ≤42% | 25.9% v greedy; 41.7% v sound | pass |
| Lazy (heavy / light) v reference | ≤40% | 9.4% / 8.6% v greedy | pass |
| Face-up returned card | predicted 1–4 points | 16 points v greedy (greedyblind 33.8%) | miss (worth far more) |
| Double-out draws | ≤3% | 0–0.8% | pass |

Quick checks (not adopted): an 18-card deck (`v0_18`) brings length to 12.7 with the ladder unchanged (random 18.7%, thumb 29.2%). Turning the heal off barely shortens games (15.0) and makes random a little stronger (22.2%).

## EX pairs (24 Nov 2026, late evening) — `--ex`

**Rule:**
- Instead of one card, play two of the same type as one move, with the faster card's speed and the heavier card's +x.
- An EX beats any single card of the same type. EX against EX: the faster wins.
- The extra card is always lost. Win: take back one of the two, your choice, and discard the other. Lose: discard both, plus the winner's +x.

Predictions: `PREDICTIONS-ex.md`. Bots: `noex` (Greedy, never pairs), `alwaysex` (Greedy, pairs whenever it can), `randomex` (uniform over every move).

| Measure | Bar | v0 | EX |
|---|---|---|---|
| EX share of moves | 10–25% | — | **20.4%** (4.7 a game; wins 60%, 43% of them meet the same type) |
| Never EX v Greedy | costs 3–10 | — | **44.2%: costs 6** |
| Always EX v Greedy | costs ≥3 | — | **34.1%: costs 16** |
| Length (Greedy mirror) | ≤ v0 | 15.3 | **11.4** (median 11, p10 9, p90 14) |
| +2 share of plays | — | 24% | **30%**; heavy Break chosen 63% (v0 25%) |
| +0 share | ≥20% | 28% | 17% of moves as singles; 23% of cards played (light cards go into pairs) |
| Random / Thumb v Greedy | ≤20% / ≤30% | 18.6% / 25.9% | **18.2% / 26.8%** |
| Face-up cards worth | — | 16 points | 9 points (greedyblind 41.1%) |
| Seat | 47–53% | 47.2% | 51.5% |
| Sound v Greedy | 45–55% | 49.6% | 46.3% ±6.9 (200 games) |

## Guard rework (24 Nov 2026, ~22:40) — `--guard1 [--gmirror fatigue]`

**Rule (on top of EX):**
- Guards do no damage. All Guards are the same card: no speed, no +x, heal 1 on a win.
- EX pairs are for attacks only.
- Guard against Guard: nothing happens (`bounce`, the default) or both discard their Guard (`fatigue`).

Predictions: `PREDICTIONS-guard.md`.

**Bounce stalls:**
- Greedy mirror: 22% of games hit the 200-round cap; Guard mirrors are 80% of clashes.
- Sound mirror (80 games): Guards 53% of plays, Guard mirrors 35% of clashes, mean 21 rounds, 2 games capped, 45% of hands missing a type.
- Guards only leave the hand by losing to a Break, so they clog hands.

**Fatigue** (Greedy, 600-game mirror; ladder 400 a seat):

| Measure | v0 + EX | Fatigue |
|---|---|---|
| Length | 11.4 | 13.2 |
| Plays by type | P 26 / B 42 / G 33% | P 40 / B 32 / G 28% |
| Random / Thumb v Greedy | 18.2 / 26.8% | 20.6 / 31.2% |
| Never EX v Greedy | 44.2% | 49.9%: EX worth about 0 |
| Always EX v Greedy | 34.1% | 25.1% |
| Face-up cards (greedyblind) | 41.1% | 44.0% |
| Seat | 51.5% | 51.5% |

EX pairs by type: v0 + EX had Guard pairs (26% of pairs, winning 57%) and Break pairs winning 65%. Under fatigue, Break pairs win 53%.

## Strike v1 (24 Nov 2026, ~23:45) — `--strike` (deck `strike1`)

**Rule:** every card is an attack with Speed, Power and Guard. The higher Speed hits first (equal: both at once). A hit costs the defender Power cards from hand. Power more than Guard breaks the card (discarded, and it doesn't hit if it hadn't yet). A surviving card returns to hand. Predictions: `PREDICTIONS-strike.md`.

**Results** (Greedy mirror 1,000 games; ladder 400 a seat):

| Measure | Bar | Result |
|---|---|---|
| Length | 10–15 | **8.5** (p10 7, p90 10): fail |
| Cards lost per clash | ~3.3 predicted | 4.24; both lose cards in 63% |
| Draws | ≤5% | **7.8%**: fail |
| Every card ≥4% of plays, 35–65% results | | **fail:** Counter 34%, Straight 31%, Haymaker 17%; Parry 0%, Armour Slam 0.5%, Fortress 0.9% |
| Random / Thumb v Greedy | ≤20 / ≤30% | 6.5% / 19.5% (mostly from knowing which cards are bad) |
| Seat | 47–53% | 45.8% with 7.8% draws (seat 2 46.4%): no seat edge |
| Comebacks from 4+ behind | | 13% (v0 29%) |

**Head to head** (cards lost by the row card minus the column card; negative = row card better). Average net: Straight −1.11, Counter −0.67, Haymaker −0.33, Sweep −0.11, Check 0.00, Jab 0.11, Fortress 0.22, Armour Slam 0.44, Parry 1.44.

**Cause:**
- Power is both damage and breaking.
- Guard only saves the 1 card that would break. You still take the full Power, so a high Guard doesn't protect.
- Low-Power cards just lose.
- Exceed separates Armor (cuts damage) from Guard (stun resistance); v1 dropped Armor.

## Strike v2 (25 Nov 2026, ~07:30) — `--strike2` (deck `strike2`)

**Rule (Mark):**
- Any hit costs your played card.
- Damage on top is Power minus Guard (min 0) from hand.
- Power more than Guard stuns (no hit back).
- A card that was never hit returns to hand.
- Both out in the same clash: the faster hit wins.

Predictions: `PREDICTIONS-strike2.md`. Balance tools: `balance.mjs` (solves the card-against-card game) and `search.mjs` (stat search).

**Deck:** Jab 6/1/0 ×4, Straight 5/2/0 ×4, Sweep 4/2/1 ×4, Haymaker 3/3/0 ×4, Counter 1/1/2 ×8 (Speed/Power/Guard).

| Measure | Bar | Result |
|---|---|---|
| Length | 10–15 | **12.3** (p10 10, p90 14): pass |
| Draws | ≤3% | **10.7%**: fail. Every draw is the same card meeting itself at equal Speed in the last clash. |
| Both lose cards | ≤45% | **64%**: fail |
| Card use ≥5% | | Straight 28%, Sweep 26%, Jab 25%, Counter 18%, **Haymaker 3%**: fail |
| Random / Thumb v Greedy | ≤20 / ≤30% | 17.0% / 9.4%: pass |
| Lazy v Greedy | ≤40% | heaviest 0.7%; **lightest 40.9%** (always Jab, then Counter): fail. Greedy doesn't punish a predictable player. |
| Seat | 47–53% | 42.6% (seat 2 46.7%, draws 10.7%): probably noise; recheck |
| Comebacks from 4+ behind | | 9.5% |

**Static mix, by variant (J / St / Sw / H / C):**

| Variant | Mix |
|---|---|
| As simmed | 3 / 22 / 10 / 13 / 51% |
| Counter 1/2/2 | 3 / 21 / 6 / 27 / 44% |
| Haymaker 3/3/1 | 0 / 40 / 0 / 20 / 40% |

## Strike / Throw / Armour (25 Nov 2026, ~08:30) — `--noheal --token` (decks `v0`, `sta_even18`, `sta_even15`)

**Rule:**
- Strike beats Throw, Throw beats Armour, Armour beats Strike (v0's P, B and G slots).
- The faster card wins every mirror.
- An exact speed tie goes to the advantage token's holder, who then passes it.
- No heal, no EX. Every clash has one loser.

Predictions: `PREDICTIONS-sta.md`. Lazy bots `onlyP`, `onlyB`, `onlyG`: always a card of that type when held.

| Measure (Greedy) | A: uneven, 20 | B: even, 18 | Even, 15 (quick) |
|---|---|---|---|
| Length | **14.7** | **16.8** (fail) | 13.9 |
| Plays Strike / Throw / Armour | 35 / 40 / 24% | 33 / 33 / 33% | 33 / 33 / 33% |
| Random v Greedy | 21.1% | 23.8% | 26.3% |
| Thumb v Greedy | 25.6% | 31.0% | 33.3% |
| Worst "always one type" | 23.3% (Strike) | 18.8% | 18.5% |
| Always heaviest / lightest | 7.6 / 13.4% | 8.4 / 15.6% | — |
| Face-up cards worth | 19 points | 14 points | — |
| Comebacks from 4+ behind | 24.7% | 18.6% | 13.0% |
| Token decides | 6.6% of clashes | 6.5% | — |
| Draws | 0 | 0 | 0 |
| Seat | 50.7% | 46.7%; recheck runs 47.1 / 48.4 / 50.3%; random bots 51.1%: noise | 47.8% |

## Grappler v Striker (25 Nov 2026, ~08:50) — `--fa sta_grappler --fb sta_striker --noheal --token`

**Fighters:** even base (18 cards, 6 per type). The Grappler's Throws and the Striker's Strikes hit +1/+2 instead of +0/+1. Predictions: `PREDICTIONS-fighters.md`. New bot `reader`: Greedy that weights the opponent's cards by the types they've revealed this game, so it punishes habits. Engine: per-player decks (`cfg.specs`), `opPlayed` in the view.

| Measure | Greedy | Sound (equilibrium) | Reader |
|---|---|---|---|
| Grappler's win rate | 42.7% ±2.4 (biased, see below) | **48.8% ±4.4** (500 games, two runs: 54.2, 43.8) | **49.3% ±2.8** |
| Grappler plays Strike / Throw / Armour | 25 / 42 / 33% | 31 / 29–30 / 38–40% | 33 / 28 / 39% |
| Striker plays Strike / Throw / Armour | 54 / 27 / 19% | 36 / 35–36 / 28–29% | 48 / 31 / 21% |
| Length | 12.3 | 13.5–14.0 | 13.1 |

**Against each reference:**

| Player | v Greedy | v Sound | v Reader |
|---|---|---|---|
| Always Strike (as the Striker) | **51.9%** | 42.5% | **6.9%** |
| Always Throw (as the Grappler) | 3.5% | — | 1.3% |
| Random as the Grappler / as the Striker | 19.6 / 22.0% | — | 19.8 / 23.5% |
| Thumb as the Grappler / as the Striker | 28.1 / 31.0% | — | 29.9 / 32.1% |

- **Mirrors (Greedy):**
    - Grappler mirror: 12.7 rounds, Throws 47.5% of plays; always Throw 20.7%.
    - Striker mirror: 12.7 rounds, Strikes 47%; always Strike 20.0%.
- **Bots:** Reader v Greedy (even base) 44.5%; Reader v Sound 59.2% ±8.8 (120 games).

**Greedy is biased in uneven matchups.** It assumes the opponent plays every card in hand evenly, so it never expects a lean. The Greedy Grappler keeps throwing into the Striker's Strikes. Use Sound or Reader for matchups.

## Banking + Super (29 Nov 2026) — `--keep --bank none|winner|both --super 0|2|3 [--supercap N] [--k 1] [--kmode health|threat]`

Brief: `claude/deck-health banking and Super - sim brief (29 Nov).md`. Predictions (committed first): `PREDICTIONS-banking.md`. Decks `sta1_even18`, `sta1_grappler`, `sta1_striker` (the 25 Nov decks, every value +1). All runs `--noheal --token --keep`. Outputs in `results/banking/` (`run.sh` reruns the lot; `tune/` holds the bot-tuning and bank-rule probes).

**Engine:** `--keep` = the loser discards the winner's +x from hand (not the played card; the rest off the deck); both played cards go back face up unless banked. Order: winner's Super, loser's discard, winner's bank, loser's bank. A bank is legal only if you can still draw up to 5.

**Bots:** Charge enters the value as effective health (deck + k x Charge; `--kmode threat` counts it against the other player's health instead). Super: compare both outcomes (lethal exact). Bank: one-round lookahead, a small two-sided solve of the next clash averaged over 6 draws (health cost, Charge, hand types, cards the opponent sees). Modifiers: `+nobank`, `+alwaysbank`, `+nosuper`, `+alwayssuper`, `+nospend`, `+missbank`, `+leadbank`, `+kX`, `+kbX`, `+ksX`, `+threat`. Random banks/Supers half the time; Thumb banks to dig for a missing type and Supers on heavy wins or lethal.

**Reference k = 1** (the brief's 0.25-0.6 never banks; k = 1 beat k = 0.4 by 60-40 with Reader). Arms: A0 none, A1 winner-only price 2, A2 both price 2, A3 both price 3, C2 both price 2 cap +2 (a cap of +3 can't bind: the biggest card is +3).

| Even mirror | A0 | A1 | A2 | A3 |
|---|---|---|---|---|
| Length, Reader / Sound | 14.3 / 16.8 | 10.9 / 11.9 | 9.3 / 10.0 | 10.5 / 11.2 |
| Banks per player per game (Reader) | 0 | 2.2 | 3.1 | 3.3 |
| Supers a game; on heavy | - | 1.3; 87% | 1.6; 91% | 0.7; 87% (88% are kills) |
| Bot decisions close / clear (good+bad), Reader | - | 59 / 24% | 62 / 24% | 65 / 25% |
| Comebacks, Reader / Sound | 33 / 18% | 18 / 12% | 20 / 16% | 16 / 15% |
| One clash 40%+ of the loser's losses | 0% | 3% | 19-21% | 13-16% |
| Random / Thumb v Reader | 11 / 36% | 10 / 38% | 15 / 35% | 13 / 51% |
| Random / Thumb v Sound | 29 / 38% | 28 / 43% | 28 / 47% | 23 / 54% |
| Reading layer (greedyblind v greedy) | 26% | 31% | 36% | 31% |

**Decision value (k = 1), the lazy player's win rate:**

| | v Reader A1 | v Reader A2 | v Sound A1 | v Sound A2 |
|---|---|---|---|---|
| never bank | 35.8 | 39.0 | 51.7 | **62.0** |
| always bank | 58.0 | 41.4 | 34.3 | 24.7 |
| never Super | 35.8 | 42.5 | 48.7 | 56.3 |
| always Super | 47.1 | 47.7 | 52.3 | 50.3 |

- **Against Sound nothing beats never banking** (v `sound+nobank`: k 0.6 51%, k 0.8 47%, threat k 0.6 47%, threat k 1 30%, dig-only 50%, bank-when-ahead 45%).
- **Against Reader, banking pays through the Super** (banks + Supers v never bank 56.5%; same banks, never Super 31.6%): Reader doesn't stop handing a Charged player heavy wins.
- **k decides the bot's banking**: Reader banks 0.05 / 0.25 / 3.1 / 5.1 a game at k 0.4 / 0.75 / 1 / 1.25; close calls 4 / 17 / 62 / 23%.
- Grappler v Striker (Grappler's win rate, both seats), Reader / Sound: A0 47.0 / 45.3, A1 50.7 / 50.7, A2 52.7 / 47.7, A3 49.0 / 48.7, C2 48.7 / 47.0. Fighter length A0 12.8 / 13.7, A2 8.5 / 8.5.
- The keep rule changes the base game: hands missing a type 5% (v 20% before), heavy cards kept, 2.2-2.6 known cards in hand (v 1.1).

## Automatic loser Charge (29 Nov 2026, afternoon) — `--keep --bank loserauto --super 3 --chargecap 3 --kmode threat --k 0.6`

Mark's proposal: **the loser's played card always goes to their Charge pile** (discarded if Charge is at the cap); the winner keeps their card. A loss costs x + 1 cards. Super as before (spend the price to double the +x). Predictions: `PREDICTIONS-loser-charge.md`. Decks `sta1_*24` (8 a type, light 1–4, heavy 5–8) and `sta1_*` (18). Outputs `results/loser-charge/` (`run.sh`). Reference k = 0.6, Charge valued as a threat (k 0.3 and 0.6 tie with Reader; k 1 loses 42%, 1.5 38%).

| 24 cards, even (Reader / Sound) | L0 no Super | L2 | L3 | **L3c** (3, cap 3) | L2c |
|---|---|---|---|---|---|
| Length | 14.5 / 14.0 | 11.3 / 12.1 | 12.2 / 12.8 | **12.5 / 12.9** | 11.7 / 12.2 |
| Supers a game; on heavy | – | 3.1; 96% | 2.1; 96% | 1.9; 95% | 2.8; 96% |
| Never Super, win rate v Reader / Sound | – | 28 / 33 | 37 / 36 | **36 / 41–48** | 30 / 33 |
| Always Super (first chance) | – | 49 / 49 | 50 / 49 | **47 / 47–50** | 51 / 53 |
| Comebacks | 32 / 33% | 40 / 42% | 39 / 37% | 35 / 38% | 36 / 39% |

- Fighters (L3c): 11.1 / 11.3 rounds; Grappler 49.1% (Reader), **46.9% ±3.3** (Sound, 900 games). Never Super costs 11–14 (Reader), about 9 (Sound); always Super 0–2.
- 18-card decks: 8.6 / 8.9 rounds (even), 7.7 (fighters): too short.
- Skill (L3c): random / Thumb v Reader 19 / 32%, v Sound 32 / 38% (L0 38 / 36%: Sound doesn't exploit). Habits ≤4% v Reader. Reading worth about 10 points (greedyblind 39.5–41%).
- No swing over 40% in a clash on 24 cards. First clash's winner wins 56–59% (L0 57–59%). Charge wasted to the cap 1.6–2.2 a player a game.
- Bot gaps on Super decisions hinge on k (k 0.3: all good or close; k 1: 82% clear-bad), so judge by decision value: **heavy and lethal Supers are clearly good; light Supers are only mildly bad (always Supering costs 2–3).**

## Burst (29 Nov 2026, late afternoon) — `... --super 3 --chargecap 3 --burst 3 --burstorder winner|loser`

On top of automatic loser Charge (L3c, 24 cards): **when you lose, spend 3 Charge to lose only your played card** (discarded; no +x). A Burst cancels a Super (its Charge still spent). BW: the winner decides on a Super first, then the loser on a Burst. BL: the loser first. Predictions: `PREDICTIONS-burst.md`. Outputs `results/burst/` (`run.sh`). Reference k = 0.6 (beat k 0.3, 1 and 1.5 by 4–6 with Reader).

| Even, 24 cards (Reader / Sound) | L3c (no Burst) | **BW** | BL |
|---|---|---|---|
| Length | 12.5 / 12.9 | **13.9 / 14.3** | 13.8 / 14.3 |
| Supers a game | 1.9 / 1.6 | 1.6 / 1.2 | 1.6 / 1.3 |
| Bursts a game | – | 1.05 / 1.29 | 1.04 / 1.31 |
| Never Super, win rate | 36 / 41–48 | 43 / 41 | 42 / 46 |
| Always Super | 47 / 47–50 | 47 / 52 | 48 / 43 |
| Never Burst | – | 45 / 47 | 46 / 43 |
| Always Burst (whenever able) | – | 47 / 48 | 47 / 51 |

- BW: Super taken into a loser who could Burst 2% (Reader) / 3% (Sound), otherwise 42–58%. Bursts: v a Supered hit 100% (rare), a plain heavy hit 77–81%, a plain light hit 10–13%; 1.8 cards saved each.
- Fighters (BW): 12.3 / 12.6 rounds; Grappler 47.6% (Reader), 49.9% (Sound, 900 games). Never Super costs about 4 / 7, never Burst 3 / 7, always Super 1 / 2.5, always Burst 3 / −1.
- k checks (BW, k 0.3 / 1): never Super 43 / 52 (Reader), 47 / 51 (Sound); always Super 50 / 50, 54 / 50; never Burst 50 / 40, 47 / 49; always Burst 49 / 50, 48 / 52. At k 1 the bots barely Super (0.4–0.5 a game).
- Skill (BW): random / Thumb v Reader 18 / 32%, v Sound 30 / 38%; habits ≤2%; first clash's winner wins 56–58%; no 40%+ swings; reading worth about 16 points (greedyblind 34%).

## Playtest page (29 Nov 2026, evening) — `deck-health/app/`

A playable page for the current Branch B rules (automatic loser Charge, Super, Burst, 24-card decks), built on the look of the Branch A playtest page (`v23` branch) with everything old stripped out (range, Overdrive, combos, zones, heat, the old fighters, the deck editor).

- `core.js`: the rules as a step-by-step state machine, and the partner bots ported from `bots.mjs` (Easy = Thumb, Medium = Sound, Hard = Reader). No DOM.
- `app.js`, `styles.css`: the page. Tabs: Play (against the partner, two players on one device, or watch two partners), Rules, Decks, Lab (partner v partner), Playtest log (the page's database, else this browser; Copy as JSON), Settings (deck size, hand, Super price, Charge cap, Burst on/off, price and order).
- `test.mjs`: `node deck-health/app/test.mjs hard 1000` checks the page's engine against the sim (Hard mirror: 13.8 rounds, 1.59 Supers, 1.02 Bursts a game; sim 13.9 / 1.57 / 1.05) and that every card is accounted for.
- `build.mjs`: `node deck-health/app/build.mjs` writes `app/dist/guardbreakers-branch-b-playtest.html`. Published at https://claude.ai/artifact/LwXJ1aoe2LNYN7sZQntXrM (database declared: `games/<id>`, `settings/match`).
- Partner strength (sim, even decks, Burst rules): Hard v Easy 70%, Medium v Easy 62%, Hard v Medium 51%.

## Momentum track (30 Nov 2026) — `--momentum [--track 4]`, decks `mom_even24`, `mom_grappler24`, `mom_striker24`

Rules: `claude/deck-health momentum track - rules sketch (30 Nov).md`. Predictions: `PREDICTIONS-momentum.md`. Outputs `results/momentum/` (`run.sh`; `tune/` for the bots' prices). Every card has a cost (basic 0, mid 1, committed 3); on reveal the marker moves the difference towards whoever spent less; past your end you're Burnt Out next clash (basics only, lose ties), then the marker returns to 0; exact ties go to the marker's side (at 0, the last clash's loser). Committed effects: Suplex knocks down (no Throw next clash), Juggernaut moves the marker 1 your way. The loser discards their card plus +x. Bots value a step of room at 0.02 (about 1 point) and a burnout at 0.1 (no tuned price beat these).

| Even, 24 cards (Reader / Sound) | Current version (Burst) | Momentum ±4 | Momentum ±5 |
|---|---|---|---|
| Length | 13.9 / 14.3 | 12.9 / 13.3 | 12.9 / 13.4 |
| Thumb v the reference | 32.1 / 37.7% | **28.2 / 31.7%** | 26.5 / 30.7% |
| Random v the reference | 18.3 / 30.3% | 21.4 / 36.7% | 24.6 / 33.7% |
| Always cheapest / always dearest | – | 23.4 / 14.8% (Reader); **50.7** / 32.0% (Sound) | 22.7 / 14.5%; 51.0 / 32.0% |
| Plays: basic / mid / committed | – | 50 / 34 / 16% ; 58 / 28 / 14% | 50 / 35 / 16% ; 58 / 27 / 15% |
| Burnouts a game | – | 0.85 / 0.88 (burner won 40 / 32%) | 0.58 / 0.82 |
| Ties decided by the marker | token 5% | 12 / 14% of clashes | 12.5 / 14% |
| Comebacks | 35 / 33% | 32 / 34% | 33 / 38% |

- Grappler v Striker (lean = 3 committed of the lean type): Reader 49.6%, Sound 50.2% (900 games). Fighter length 12.8 / 13.2.
- Habits v Reader: one type 1.5–2.5%, always heaviest 18%, always lightest (basics in hand order) 35%. Reading worth about 15 points (greedyblind 34.6%). Reader v Sound 51%.
- Committed share by the marker before the clash: Reader flat (14–20% everywhere); Sound 8–11% from −3 to +3 but 30–32% at −4 (burning out resets your debt to 0).

## Overshoot instead of burnout (30 Nov 2026) — `--momentum --overshoot --km 0.08`

Mark's rule: spending past your end costs one card per step over (hand, then deck); the marker stays at the end; no burnout, no reset. Predictions: `PREDICTIONS-overshoot.md`. Outputs `results/overshoot/` (`run.sh`; `tune/`: a step of room priced at 0.08 beat 0.02 by 58–42, so the reference uses 0.08).

| Even (Reader / Sound) | Burnout | **Overshoot** |
|---|---|---|
| Length | 12.9 / 13.3 | 13.8 / 13.5 |
| Thumb v the reference | 28.2 / 31.7% | **12.8 / 17.0%** |
| Random v the reference | 21.4 / 36.7% | **7.8 / 14.8%** |
| Always cheapest | 23.4 / 50.7% | 35.2 / **45.8%** (±4) |
| Always dearest | 14.8 / 32.0% | 2.1 / 4.2% |
| Always lightest v Reader | 35% | **43%** |
| Plays basic / mid / committed | 50 / 34 / 16% ; 58 / 28 / 14% | 68 / 27 / 5% ; 70 / 24 / 6% |
| Burnouts / overshoots a game | 0.85 / – | – / 1.05 (1.6 cards) ; 0.94 |
| Marker at an end | – | 20 / 16% of clashes |
| Ties decided by the marker | 12 / 14% | 18 / 19% |
| Comebacks | 32 / 34% | 27 / 25% |
| Draws (both out after an overshoot) | 0 | 2.3 / 1.3% |

- Grappler v Striker: Reader 49.2%, Sound 53.3% ±4 (600). Habits: one type 0.5–0.6%, always heaviest 2.5%. Reading worth about 12 points. Reader v Sound 52%.
- Committed share by marker: low everywhere (3–8%) except deep in debt (−3/−4: 12–13% Reader, 20–24% Sound).

## Pricing probes (30 Nov 2026) — `results/pricing/`, decks `probe_*`

Reader v Reader, 2,000 games a seat, overshoot rules (`--momentum --overshoot --km 0.08`). Side A's deck (or start) has one change; side A's win rate:

| Change for side A | Ties on the marker | Ties on an alternating token (`--tie token`) |
|---|---|---|
| none | 50.6% | 48.3% |
| starts 1 / 2 / 4 steps up the track | 64.3 / 71.0 / 80.0% | 52.7 / 54.5 / 63.7% |
| basics +1 hit | 72.3% | 74.5% |
| basics 1 faster | 67.5% | 66.5% |
| mids +1 hit | 68.0% | 74.4% |
| mids 1 faster | 54.6% | 64.1% |
| committed cost 2 (not 3) | 55.6% | 58.1% |
| committed 1 faster | 51.6% | 55.3% |
| committed without their effect | 48.0% | 47.8% |

- Ties on the marker make its side sticky: if both play cheap, it never moves, and the side it favours wins every identical-card mirror. One step is worth about 14 points. With token ties a step is worth about 2–3 points.
- Also: a double knock-out after an overshoot now goes against the player who overshot.

## Track zones (30 Nov 2026) — `--momentum --overshoot --km 0.08 --tie token --zones`, decks `draft_*`, `draft27_*`

Mark's rule: the zone is read from the marker before the reveal. In the middle (|m| ≤ 1), Strikes +1 hit for both. At an end, the player who has spent more gets Throws +1 and the player with room gets Armour +1. A bonus counts only when the boosted card wins. Bot modifier `+nozones` picks as if there were no zones.

- Decks: the pricing draft deck (`draft_*`, 24 cards) and a 4-Jab version (`draft27_*`, 27 cards).
- Predictions: `PREDICTIONS-zones.md`. Runs: `results/zones/run.sh` (Z0 against Z1) and `run2.sh` (what knowing the zones is worth).
- **Results:**
    - Each zone gets a type lean. Sound leans to the counter of the boosted type (middle: Armour 36–38%); Reader leans into the boosted type.
    - Knowing the zones is worth about 5 points against Reader and 0 against Sound.
    - Thumb v Sound doesn't move (main prediction missed: Sound can't punish ignoring the zones).
    - Games are 1.6–1.8 rounds shorter; use 27 cards.
    - Matchup 47–51%.
- Write-up: project doc `claude/deck-health track zones test (30 Nov).md`.

## Combo and Grappler fighters (7–8 Dec 2026) — `--zb N --deck combo|grappler [--fa X --fb Y]`

Brief: `claude/deck-health fighters - Combo and Grappler sim brief (7 Dec).md`. Predictions (committed first): `PREDICTIONS-combo-grappler.md`. Full write-up: `results/fighters/REPORT.md` (also `claude/deck-health fighters test (8 Dec).md` in the project).

New rules (engine): typeless Strikes while knocked down; Knockdown marker (no re-knockdown of a downed player; clears after one clash); Links counted after costs; Flurry, cashers (Big Swing, Uppercut; discard your Links win or lose), Backstab, Body Splash, Piledriver (count 'B'); Thick Skin = Guard (internal 'Brace'). Bots: `+nolinks`, `+nokd`, `+kdvX`, `+alwayscash`, `+kdgrab`.

| Measure | Bar | Result |
|---|---|---|
| Combo v Grappler | 42–58% | **Combo 28.3%** |
| v test deck `v21c_30` | 45–55% | Combo **33.2%**, Grappler 55.0% |
| Length | 12–16 | Combo mirror **17.6**, Grappler 14.2, CvG 15.2 |
| Random / Thumb v exploiter | ≤18 / ≤27 | mirrors 13.7 / **28.3** (Combo), 11.5 / 21.8 (Grappler) |
| Ignore the mechanic | 5+ | Links 5.0 (mirror), **2.7** (v Grappler); Knockdown 11.0, 10.3 |
| Per card | +0 to +8 | **Thick Skin +8.0 / +13.5**; Piledriver dead (0.1 plays a game) |
| Probe: every +1 Combo card at +2 (calibration) | — | Combo 45.0% v Grappler, 49.3% v test |
