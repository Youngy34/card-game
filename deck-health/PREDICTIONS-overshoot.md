# Predictions: overshoot instead of burnout (30 Nov 2026), written before any run

Mark (30 November, 08:47): **if your spending would push the marker past your end, it stops there and you discard one card for each step it overshot** (from hand, then off the top of your deck). The track is never reset. No burnout state.

Everything else is as in the momentum test (`claude/deck-health momentum track test (30 Nov).md`): costs 0 / 1 / 3, the difference rule, a ±4 track, ties to the marker's side (at 0, to the last clash's loser), Suplex knockdown, Juggernaut +1 step, the loser discards their card plus +x.

**Baseline:** the burnout version from that test (`results/momentum/*-t4`).

## Reasoning

- **At your own end, every point you overspend costs a card.**
    - A Haymaker against a Jab costs 3 cards up front for at most 2 extra damage, so near your end committing should be clearly bad except for lethal.
    - The burnout version let you reset to 0 instead.
- **Room becomes valuable.** A player pinned at their end can't spend without paying, and their opponent has up to 8 steps to use. So the bots' price for a step should matter more, and commitment should depend on the marker.
- **The bots now see the real cost:** overshoot is counted as health, with no tuned burnout price.
- **What it can't change:** a committed card's trade against a balanced player (2 extra damage, against losing mirrors and handing over room). It only changes the price of room.

## Predictions

| Measure | Burnout version (Reader / Sound) | Prediction |
|---|---|---|
| **Always cheapest v Sound** | **50.7%** | **40–48%** |
| Always cheapest v Reader | 23.4% | ≤ 25% |
| Always dearest v Reader / Sound | 14.8 / 32.0% | under 10% / under 25% |
| Thumb v Sound / Reader | 31.7 / 28.2% | 28–34% / 25–30% |
| Random v Reader / Sound | 21.4 / 36.7% | 15–22% / 28–36% |
| Committed share near your own end (marker −2 to −4) | 15–30% | under 8% |
| Committed share with room (+2 to +4) | 10–20% | 15–30% |
| Overshoot events a game | (burnouts 0.85) | 0.2–0.6 |
| Cards lost to overshoot a game | – | 0.3–1.2 |
| Clashes with the marker at an end | – | 15–30% |
| Mean distance of the marker from 0 | 1.9–2.1 | 2.3–3.2 |
| Ties decided by the marker | 12–14% | 12–16% |
| Length, even / fighters | 12.9–13.3 | 12–14 |
| Comebacks | 32–34% | 28–36% |
| Grappler v Striker | 50% | 45–55 |
| Seat | 48–53 | 47–53 |

**Confidence:**
- about 45% that always-cheapest against Sound drops below 46% (the main test);
- about 75% that commitment becomes clearly state-dependent (much lower near your own end);
- about 70% that every other pass bar holds.

**If always-cheapest stays near 50% against Sound:** room still isn't worth enough, and the committed trade stays even at equilibrium. The next lever would be initiative (the marker's side is 1 faster in same-type clashes), which Mark chose not to test yet.

## Pass bars

Length 10–15; random ≤25%, Thumb ≤32% v Reader; habits ≤35% v Reader; matchup 45–55% on Sound and Reader; comebacks at least 15%; seat 47–53%; always-cheapest and always-dearest each lose at least 3 points to Sound (the spend is a real decision both ways).
