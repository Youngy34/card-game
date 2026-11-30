# Predictions: track zones (30 Nov 2026), written before any run

**Mark's rule (30 November, 18:25–18:31):** the track is split into thirds. On the −4..+4 track:
- **Middle (−1 to +1):** Strikes hit +1, for both players.
- **Ends (2 or more from the middle):**
    - the player the marker is close to overshooting (the one who has spent more) gets +1 hit on Throws;
    - the other player (with room) gets +1 hit on Armour.
- The zone is read from where the marker sits **before** the reveal, so both players know the bonuses when they choose.

**The rest:**
- Momentum track with overshoot (one card per step past your end; no reset).
- **Exact ties on an alternating token** (not the marker).
- **The pricing draft deck** (`claude/deck-health pricing probes and formula (30 Nov).md`), per type. Speed is shown higher = faster.

| Card | Speed | Hit | Cost | Copies |
|---|---|---|---|---|
| Jab | 3 | +1 | 0 | 3 |
| Push Kick | 1 | +2 | 0 | 1 |
| Cross | 3 | +2 | 1 | 2 |
| Haymaker | 1 | +3 | 1 | 1 |
| Flash Kick | 4 | +3 | 3 | 1 |

- **No type effects** (identity comes from the zones).
- **Fighter leans:** the lean type has 2 Jabs and 2 Haymakers instead of 3 and 1.

**Arms:**
- **Z0:** the draft deck with token ties, no zones. The baseline that isolates the zones.
- **Z1:** with zones.

Even mirror and Grappler v Striker, Reader and Sound.

## Reasoning

- **The marker sat within 2 of the middle most of the last test, so the middle zone will be the common case.** That means Strikes boosted for both players most of the time. In a guessing triangle, boosting one option shifts both players' mixes: more Strikes, and more of the Armour that beats them.
- **At an end, the boosted types collide.** The in-debt player's Throw beats the roomy player's Armour, so that player leans Strike, and so on. The mix is lopsided and readable.
- **Spending now also moves the zone.** Going into debt buys boosted Throws, so committing should have upside it lacked before.
- **Unequal, state-dependent options are the skill source the sims keep pointing to.** A random-type player (Thumb) should lose more.

## Predictions

| Measure | Z0 (no zones) | Z1 (zones) |
|---|---|---|
| Length, even | 12.5–14 | 0.5–1.5 shorter than Z0 |
| Share of clashes in the middle zone | – | 55–75% |
| Strike share of plays in the middle | about 33% | 36–45% |
| At an end, in-debt player's Throw share | about 33% | 36–45% |
| At an end, roomy player's Armour share | about 33% | 28–40% (a possible trap) |
| Plays costing 1 or more | 25–40% | 30–45% (spending has upside) |
| **Thumb v Sound** | 25–33% | **at least 3 below Z0** |
| Thumb v Reader | 15–28% | at least 2 below Z0 |
| Always cheapest v Sound / Reader | 40–50 / 25–40% | ≤ 45 / ≤ 35% |
| Habits v Reader (one type; always lightest) | under 10%; under 35% | same |
| Grappler v Striker, Sound and Reader | 45–55 | 45–55 (the Striker might gain in the middle: 2 Haymakers) |
| Comebacks | 20–35% | 20–35% |
| Seat | 47–53 | 47–53 |

**Confidence:**
- about 55% that Thumb against Sound drops by at least 3 (the main test: the zones make reading the state pay);
- about 60% that the boosted Armour at an end is still played at 30% or more, rather than a trap;
- about 70% that length, matchup and seat pass.

## Pass bars

Length 10–15; random ≤25%, Thumb ≤32% v Reader; habits ≤35% v Reader; matchup 45–55% on Sound and Reader; comebacks ≥15%; seat 47–53%; Z1's Thumb v Sound below Z0's.
