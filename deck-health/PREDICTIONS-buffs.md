# Meter buffs (4 December, evening) — predictions and pass bars

Written before any code or run. Brief: `claude/deck-health meter buffs - sim brief (4 Dec).md` (project doc).

## The rules (`--meter all`, on top of `--noheal --token --wall --lastwinner --piles`, 30-card deck `b30`)

- After the clash, **both** played cards go to their owners' meters (cap 3, the oldest to the discard). The winner's
  card no longer comes back to hand.
- A card's buff is active while it's in meter, from the next clash. The same buff doesn't stack.
- Costs are paid on reveal from meter (the player picks which cards, to the discard); the rest removed from hand, then
  the deck. **All buffs read the meter after costs are paid** (so paying with a buff gives it up this clash), except
  the cost itself: Suplex's discount and Bulwark's "pays 2" apply to the payment.
- Count effects count meter after costs, before the played card joins. Copies count (two Jabs = Rush +2).
- Meter isn't health (it doesn't count for the refill check).
- **Rulings I had to make (not in the brief):** Clinch's "cash +1" means every Throw win cashes |marker| + 1, so at
  least 1. Brace takes 1 off the whole hit (+x and count bonuses), not off cash or splats. Haymaker's push 2 is one
  splat at most. Hip Toss: draw up to 6, but you're only out if you can't reach 5. A Parry tie-win doesn't pass the
  token; a token tie-win does. A made-plain Jab still counts for Rush (Rush's count is Rush's effect).

## Reasoning before numbers

1. **Meter is always full.** Every card goes in, so after round 3 both players hold 3 nearly all the time. A Super is
   always affordable; the decision is only "these three buffs, or a +4 at speed 4".
2. **Spending is health-neutral.** Meter cycles anyway (overflow goes to the discard), so spending 3 returns 3 now and
   the next two plays refill it without overflow. Net zero. The pile rule's "a Super is half a health decision" is
   gone. This is the winner-discards lesson again: when meter is cheap, timing stops mattering.
3. **Brace is the outlier.** "Remove 1 fewer" on every loss, while it sits in meter. Three copies at Jab stats, about
   45% coverage of a game, about 3 losses softened = about 3 cards a game. Near even, a card of health is worth about
   4 points of win rate.
4. **Counter's +2 almost never fires.** Armour beats Strike, and the only costed Strike is Rising Fury. Otherwise it
   needs a Counter v Counter tie won on the token.
5. **Speed buffs (Jab, Straight) and Parry only matter in same-type clashes** where the right card is held: the
   "type-wide bonuses wash out" pattern. Expect ~0.
6. **Combos need a card in hand at the right time** from a hand that now turns over fully each round. Stacking to 2
   copies needs two of the last three cards to be the same name: rare without planning, and Sound only plans one
   clash ahead plus the meter weight.
7. **Hands get more random** (no returned winner): about 35% missing a type at the reveal, as in winner-discards. More
   luck pulls skill gaps in; the meter and buffs add decisions random gets wrong (random payment, unstacked CG).
8. **Always-spend fires almost every turn** (8 costed cards; about 80% of 5-card hands hold one, and meter covers it),
   so it plays Command Grab and Counter blind and is very readable. It should be punished harder than before (45%).

## Predictions

| Measure | Reference (piles, m30, meter loser) | Prediction |
|---|---|---|
| Length, Sound mirror | 14.1 | 12–15 |
| Swing (a clash costing 5+) | 22.7% | 22–30% |
| Supers a player a game | 2.4 | **2.5–3.5** (higher: meter always covers) |
| Costed plays a player a game | 4.65 | 4.5–6.5 |
| Hands missing a type at the reveal | (25% in C) | 30–40% |
| Buff life in meter | — | about 2–2.7 clashes; most pushed out, 20–35% spent |
| Rush: count 1+ / 2+ | — | 30–45% / 3–12% of plays |
| Command Grab: count 1+ / 2+ | — | 15–30% / 3–12% of plays |
| Comebacks (behind on removed cards after round 6, then won) | measured fresh | within 5 points of the reference |
| Exploiter v Sound | 50.0% | 47–55% |
| Random v exploiter | 22.7% | 20–26% |
| Thumb v exploiter | 28.3% | 26–33% |
| Reader v exploiter | — | 35–45% |
| Never spends v exploiter | 31.2% | **36–44%** (costs 6–14): buffs give unspent meter a use |
| Always spends v exploiter | 45.0% | **35–44%** (costs 6–15) |
| Ignores buffs (nobuff) v exploiter | — | **45–48%** (costs 2–5): at risk of missing the bar |
| bv fit | — | 0.2 or 0.4 best; 0 within 4 points (inside noise) |

**Per card** (Sound full deck v Sound with that card plain; "worth" = full deck's win rate − 50):

| Card | Prediction |
|---|---|
| **Brace** | **8–15: too strong** |
| Hip Toss | 2–6 |
| Clinch | 2–5 |
| Command Grab | 1–4 |
| Rush | 1–4 (about level with Command Grab per card, not below it) |
| Haymaker | 0–3 |
| Suplex, Bulwark | 0–2 (meter is free, so cheaper Supers save little) |
| Jab, Straight, Parry, Counter | −1 to 2: **flag as ≤ 0** (cut or rework) |

**Read on Claude's sketch predictions:** I differ on three. Brace is strongest, not Hip Toss or Command Grab. Supers
rise, not fall. Always-spend is punished more than 3–8. I agree that ignoring buffs is the bar most at risk.

## Pass bars

1. **Buffs pay:** `sound+nobuff` v exploiter ≤ 47% (costs 3+). The main bar.
2. **Spending is a decision:** never spends and always spends each cost 3+ points.
3. **Skill:** random ≤ 25% and Thumb ≤ 32% against the exploiter.
4. **No dead or broken card:** every per-card value between 0 and 8 (with ±4 noise, a single run outside counts as a
   flag, not a verdict).
5. **Length 11–15; Supers ≤ 3 a player a game** (more is spam).
