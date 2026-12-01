# Predictions: the wall track (1 Dec 2026), written before the main runs

Branch B. Mark's rule (1 Dec, 09:40–10:21), replacing card costs and the momentum track's spending.

**Honesty note:** before this file, the code was smoke-tested with Reader runs of 100–300 games (mirror, Armour +1, owner cash, stagger-blind, two habits, Grappler v Striker) and 20 Sound mirror games. Seen: length about 12, cash about 1.4 cards, Reader's mix swings strongly with the marker, always Striking when ahead scored 27% against Reader in 200 games. Nothing at size, nothing blind against Sound.

The stopped 1 Dec stagger runs (build / cash / recover without the Strike buff) are filed in `results/stagger/partial-g-stopped/`. That comparison was dropped when Mark moved to the wall track.

## The rule

- **Track:** 5 spaces, a centre and 2 a side. Each player's wall is the end on their side. One shared marker, starting at the centre.
- **No card costs.** Exact ties on an alternating token.
- **Only the winner moves the marker,** after the normal loss (the loser discards their card plus the winner's +x):
    - **Strike win:** 1 towards the loser's wall.
    - **Armour win:** 1 towards the winner's own wall (absorbed, but pushed back).
    - **Throw win:** the loser discards 1 more for each step the marker is from the centre, on either side; then the marker returns to the centre.
- **Pushed off your end** (either way): you take +1 (from hand, then the deck), and the marker stays at the end.

## Deck (no costs, so trade-offs only)

Per type, 9 cards (27 in all): Jab (speed 4, +1) ×3, Cross (speed 3, +2) ×3, Haymaker (speed 1, +3) ×3. Fighter leans: the lean type has 2 Jabs and 4 Haymakers.

## Arms

- **W:** the rule as written.
- **WA:** W with every Armour card +1 hit (Armour pays with position).
- **WO:** W but a Throw cashes only when the marker is on the loser's side (and only then resets), as a check on snowballing.
- **Bots:** Sound and Reader value each step of the marker towards the opponent's wall at 0.03 (`--kw`); check at 0 and 0.08. `+nowall` picks as if there were no track. Habits: `+throwcorner` (always a Throw when at your own wall), `+strikepress` (always a Strike when the marker is on their side).

## Predictions and pass bars

| # | Measure | Prediction | Bar |
|---|---|---|---|
| 1 | Track-blind v Sound (points lost) | 2–5 in W and WA | ≥2 to count as a skill source |
| 2 | Track-blind v Reader | 4–10 | – |
| 3 | Habits v Reader | throwcorner 40–48%; strikepress ≤35% | ≤45% for at least one |
| 4 | Sound's type mix: largest move across marker positions | ≥10 points | ≥10 |
| 5 | No type over 55% or under 15% in any position (Sound) | pass | – |
| 6 | Overall type rates (Sound) | W: Strike highest (it gains ground for free), 36–42%; WA closer to even | no type under 25% |
| 7 | Length (Reader / Sound) | W 11–13; WA 10.5–12.5 | 10–15 |
| 8 | Cash size | 1.3–1.6 cards on average | report: under 2 is a warning (stagger lesson) |
| 9 | Clashes costing the loser 5+ | 6–12% | ≤12% |
| 10 | Snowball: comebacks | W ≥ WO + 2 | comebacks ≥32% |
| 11 | Grappler v Striker | 45–55% | 45–55% |
| 12 | Thumb v Reader / random v Reader | 28–35% / 20–26% | report |
