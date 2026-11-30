# Predictions: the momentum track (30 Nov 2026), written before any run

Rules: `claude/deck-health momentum track - rules sketch (30 Nov).md`.

- **Base:** triangle; same type, the faster card wins; deck as health (draw up to 5). The loser discards their played card plus the winner's +x; the winner's card goes back face up.
- **Costs:** basic 0, mid 1, committed 3. On reveal the marker (track −4..+4) moves the difference towards whoever spent less.
- **Burnout:** past your end, you're Burnt Out next clash (basics only, and you lose ties); then the marker returns to 0.
- **Ties:** go to the side the marker favours; at 0, to the last clash's loser.
- **Committed effects:** Haymaker none; Suplex knocks down (the loser can't Throw next clash); Juggernaut moves the marker 1 towards the winner.
- **Removed:** Charge, Super, Burst, the advantage token.

**Decks (24, per type):**
- 3 basic (speed 2, +1), 3 mid (speed 3, +2), 2 committed (speed 4, +3).
- **Fighter leans:** 3 committed and 2 mid in the lean type.

**Baseline:** the current version (loser Charge, Super 3, cap 3, Burst, winner first, 24 cards), from `results/burst/`.

## The arithmetic

- **A loss costs 2 (basic), 3 (mid) or 4 (committed) cards.** Mixed play averages about 2.7, so a 19-card deck behind the hand lasts about 7 losses: **11–14 rounds.**
- **Copies make exact ties common.** About a third of same-type clashes are the same card, so the marker decides ties in roughly 8–12% of clashes. The token decided 5% in the baseline.
- **Committing into a same-type clash loses to the cheaper card.** Committing only pays when it wins on type, so the type read and the spend read are joined.
- **The cost:** a committed card against a basic hands the opponent 3 of their 4 steps of room.

## Predictions

| Measure | Prediction |
|---|---|
| Length, even / fighters | 11–14 / 10–13 |
| Committed cards, share of plays (Sound, Reader) | 15–30% |
| Burnouts a game | 0.2–1.0 |
| Clashes decided by the marker (exact ties) | 8–14% |
| Mean distance of the marker from 0 | 1–2.5 |
| **Thumb v Sound** | **30–36% (baseline 38%)** |
| **Thumb v Reader** | **25–30% (baseline 32%)** |
| Random v Reader / Sound | 12–20% / 22–30% |
| Always the cheapest card, v Reader | 30–45% (a real cost to never committing) |
| Always the most expensive card, v Reader | under 20% (burns out) |
| Habits (one type) v Reader | under 10% |
| Reading layer (greedyblind v greedy) | worth 10–18 points |
| Grappler v Striker, Sound and Reader | 45–55 |
| Comebacks | 25–40% |
| First clash's winner wins | 54–60% |
| Seat | 47–53 |
| ±5 track | fewer burnouts (about half), Thumb v Sound within 2 of ±4 |

**Confidence:**
- about 55% that Thumb against Sound drops by at least 4 points from the baseline. That's the main test: does reading the state now pay?
- about 65% that length and matchup pass;
- about 50% that burnout lands in a useful range (not never, not every game).

**Main risks:**
- **The bots may undervalue room on the track.** It's a soft, long-term value; the bot's price for a step is tuned by head-to-head play.
- **Committed cards might be rarely right.** They lose mirrors and hand over room, so the game could collapse into basics and mids.
- **Exact ties on the marker** could make the marker too strong.

## Pass bars

Length 10–15; random ≤25%, Thumb ≤32% v Reader; matchup 45–55% on Sound and Reader; habits ≤35% v Reader; comebacks at least 15%; seat 47–53%; Thumb v Sound lower than the baseline's 38%; burnout between 0.1 and 1.5 a game.
