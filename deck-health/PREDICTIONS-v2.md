# Meter buffs, deck v2 (4 December, night): predictions and pass bars

Written before any code or run. Sketch: project doc `claude/deck-health meter buffs - deck v2 sketch (4 Dec).md`, with
Claude's picks taken (Mark, 21:16): Throw keeps Grip (cash +1), finishers cost a white mark, Supers cost own + own +
white, no reading Counter. Reference: deck v1 (`results/buffs/`, `PREDICTIONS-buffs.md`).

## The rules (`--meter all --marks`, deck `v2_30`)

- As deck v1 (every played card to meter, cap 3; buffs while in meter; costs on reveal; counts after paying).
- **Costs are marks.** White: any meter card. Coloured: a meter card of that type. Uncovered marks: any card from hand
  (removed), then the deck.
- **Per type:** light ×3 (speed 4, +1, the type's buff), middle ×2 (3, +2), heavy ×2 (1, +3), finisher ×2 (3, +1,
  white mark, +1 for each card of its type in your meter), Super ×1 (4, +4, own + own + white).
- **Buffs:** Jab Pressure (when you win, the hit +1); Clinch Grip (Throw wins cash +1); Brace Guard (when you lose, the
  hit −1, minimum 0). Same buff doesn't stack; Pressure and Guard cancel.

## Reasoning

1. **Super gating:** two of the last three cards share a given type about 1 in 4 by chance (a third of plays each). A
   planner gets there more, but it shows. Paying a missing mark from hand costs about 3.5–4 points a card, so one short
   is sometimes worth it, two short rarely.
2. **Finishers fire:** paid with a white mark (off-type if possible), so the count is whatever of its type is left.
   With a third of plays per type, about 1 on average, more when planned. At count 0 it's a weak card.
3. **Bigger buffs:** Pressure and Guard each fire on about half of all clashes while active (Brace was worth +3.7 with
   the same reach). Three copies each, about half a play per card a game.
4. **No dominated cards,** so random and Thumb lose less to "bad cards" than in v1; the gap should narrow a little.
5. **Super timing becomes a read:** a Super is ready only when two cards of its type sit in meter, which the opponent
   sees. Always Supering when ready should be punishable by an opponent who leans to the counter.

## Predictions (600 games a pair, about ±4)

| Measure | v1 | Prediction |
|---|---|---|
| Length (Sound mirror) | 15.7 | 13.5–15.5 |
| One clash removes 5+ | 4.4% | 4–8% |
| Supers a player a game | 2.9 | **1.3–2.2** |
| Marks paid from hand, a player a game | — | 0.5–1.5 |
| Finisher plays a player a game | 0.64 (Rush + CG) | 0.8–1.6 |
| Finisher count 1+ / 2+ | CG 8% / 0% | 55–75% / **15–35%** |
| Strike share of plays (Sound) | 37% | 36–42% |
| Comebacks | 35% | 30–36% |
| Exploiter v Sound | 51% | 47–55% |
| Random / Thumb v exploiter | 16% / 23% | 17–24% / 24–31% |
| Reader v exploiter | 40% | 35–45% |
| Ignores buffs v exploiter | 47% | **42–46%** (costs 4–8) |
| Ignores the opponent's meter | — | 44–48% (costs 2–6) |
| Never spends | 32% | 34–42% (costs 8–16) |
| Always spends (dearest covered costed card) | 24% | 40–47% (costs 3–10) |
| Always Supers when ready | 52% | **44–48%** (costs 2–6) |
| bv fit | 0.4 best | 0.4 or 0.6 |

**Per card** (full deck v that card plain): Jab (Pressure) +3 to +6; Brace (Guard) +3 to +5; Clinch (Grip) +1 to +4;
each finisher +2 to +6 (a plain finisher is a speed 3, +1 card with a cost: near dead).

## Pass bars

1. Ignoring buffs costs 4+.
2. Always Supering when ready costs 3+ (the Super is a decision, not a reflex); never spending costs 3+.
3. Ignoring the opponent's meter costs 3+ (the meter is a read).
4. Finisher count 2+ on 15%+ of finisher plays.
5. Supers ≤ 2.5 a player a game; length 11–15.5.
6. Random ≤ 25%, Thumb ≤ 32% against the exploiter.
7. No card ≤ 0 or ≥ 8 (single runs outside are flags, not verdicts).
