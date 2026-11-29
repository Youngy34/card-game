# Predictions: automatic loser Charge (29 Nov 2026), written before any run

Mark's proposal (29 Nov, 12:48): **the loser's played card always goes to their Charge pile; the winner keeps their card in hand.** No banking decision; the decision is when to spend it (the Super).

## Rules to sim

- Triangle, speed, advantage token, deck as health, draw up to 5 as before. Every card at least +1 (the `sta1` values).
- **Loss:** the loser discards the winner's +x from hand (their choice, not the played card) and **their played card goes to their Charge pile.** So a loss costs x + 1 cards of health. The winner's card goes back to hand, face up.
- **Super:** the winner may spend the price in Charge to double the +x (the played-card part isn't doubled). Overflow off the top of the deck.
- **Cap (some arms):** Charge holds at most the cap; a losing card that would go over it is discarded instead.
- **Decks:** 18 cards (the `sta1` decks) and **24 cards** (8 a type: light speed 1–4, heavy 5–8; leans +1 as before).

## Arms

| Arm | Price | Cap | Decks |
|---|---|---|---|
| L0, baseline | no Super (losing card discarded) | – | 24 |
| L2 | 2 | none | 24 |
| L3 | 3 | none | 24 |
| **L3c (leading)** | 3 | 3 | 24, and 18 for length |
| L2c | 2 | 2 | 24 |

Even mirror and Grappler v Striker (both seats), Sound and Reader. Bot: Charge valued as a threat to the other player (`--kmode threat`; Charge isn't health), k tuned by head-to-head play and checked either side.

## The arithmetic

- A loss costs about 2.6 cards (light 2, heavy 3; heavy about 60% of plays). With 19 cards behind the hand (24-card deck) the loser goes out after about 7 losses: **about 11–13 rounds.** With 18 cards: about 8–10 (too short).
- Each player loses about 5–7 clashes, so **5–7 Charge a game each.** Price 2 with no cap gives up to about 3 Supers each: a reflex risk. Price 3 with a cap of 3 makes waiting cost something (a full meter wastes the next loss).
- A Super adds x: +1 light, +2 heavy (+3 a lean heavy). Charge is free, so the only cost of a Super is spending it on this win rather than a bigger one.

## Predictions

| Measure | Prediction |
|---|---|
| Length, L3c 24 cards | even 11–13, fighters 10–12; 18 cards 8–10 (fails) |
| Length, L0 24 cards | even 13–15, fighters 12–14 |
| Supers a game (both players) | L3c 1.5–2.5; L3 1.5–2.5; L2 3–4.5; L2c 3–4 |
| Supers on heavy cards | L3c 55–70% (the cap pushes some light Supers); L3 70–85% |
| Charge wasted to the cap | L3c 1–2 a player a game |
| Mark's test, Super decisions (L3c) | clear-good 30–45%, close 15–30%, clear-bad 20–35% (bot gaps; k-dependent) |
| Never Super v Sound / Reader (L3c) | costs 8–14 points |
| Always Super (first chance) v Sound / Reader (L3c) | costs 2–6 (about 55% to clear the 3-point bar); costs more in L2 |
| Comebacks | L3c 3–8 points above L0 (meter goes to the trailer) |
| Rubber band | the first clash's winner wins the game 52–60% (L0 a bit higher) |
| Random / Thumb v Sound | about 20–26 / 30–36 (hand gaps are back) |
| Habits v Reader | under 10% |
| Grappler v Striker, Sound and Reader | 45–55 every arm |
| Swing (one clash 40%+ of the loser's losses) | even 0–5%, fighters 5–15% |
| Hands missing a type at reveal | back to 15–20% |
| Seat | 47–53 |

**Confidence:** about 50% that L3c passes Mark's test for the Super (clear good, clear bad and unsure times, never-Super 3–10+, always-Super at least 3). Main risks: always-Super costs under 3 (spending is a reflex), or the meter makes losing early too cheap.

## Pass bars (as the banking test)

Length 10–15; random ≤25%, Thumb ≤32%, habits ≤35% v Reader; matchup 45–55% on Sound and Reader; never-Super costs at least 3 and always-Super at least 3; close calls at least 15% and clear calls at least 30% of Super decisions; comebacks at least 15%; seat 47–53%.
