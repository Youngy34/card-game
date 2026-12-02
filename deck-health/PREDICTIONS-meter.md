# Predictions: meter sources on the wall track (1 Dec, late evening)

Written before any run. Mark's question: costed cards paid from a meter, with any shortfall paid in health
(so nothing is locked out). Where should meter come from?

## Rules as simmed

- Base: the wall track as simmed on 1 Dec (W): 5 spaces, Strike pushes, Armour gives ground, Throw cashes the
  distance and resets, splat +1; token ties; hand 5.
- **Costs:** a costed card is paid on reveal, win or lose: meter first (spent meter is discarded), any
  shortfall from hand (the player's choice), then the top of the deck. Meter cards are not health (as on 29 Nov).
- **Meter cap 3.**
- **Arms (meter sources):**
    - **M0:** no meter; every cost is paid in health (the baseline Mark called "betting health for health").
    - **ML:** the loser's played card goes to their meter (discarded if full).
    - **MA:** when your Armour wins, move the top card of your discard pile to your meter.
    - **MLA:** both.
- **Deck `mc_*` (27 cards), per type:** Jab ×3 (speed 4, +1), Cross ×2 (speed 3, +2), **Special ×1 (speed 3, +4,
  cost 1)**, Haymaker ×2 (speed 1, +3), **Super ×1 (speed 5, +4, cost 2)**. Leans: the lean type has 2 Jabs and
  3 Haymakers. Priced so that paying from health is about break-even or a little worse: cost 1 ≈ +2 hit when you
  win about half the time.
- **Bots:** Sound and Reader value a meter card at 0.5 of a card (as a threat to the other player), plus the
  wall value 0.03 a step. Habits: `+nocost` (never plays a costed card while holding another), `+alwayscost`
  (plays its dearest costed card whenever the meter covers it), `+mv0` (doesn't value meter).

## Reasoning

- Supply: ML offers a meter card on every loss, about 6 a player a game; MA only on Armour wins, about 2; MLA
  about 8. Demand: 6 of 27 cards cost (22%), average cost 1.5, so playing them at their deck rate needs about
  4 meter a player a game. So ML and MLA are mostly meter-funded and will waste some at the cap; MA is short
  and pays about half from health.
- With meter, a costed card is cheaper than its health price, so bots play them more than in M0.
- Armour absorb gives Armour a second payoff, so Armour plays rise a little in MA and MLA.
- Loser meter is a comeback flow (as on 29 Nov).
- Costed cards hit harder, so games get a little shorter, most in the meter-rich arms.

## Predictions

| Measure | M0 | ML | MA | MLA |
|---|---|---|---|---|
| Length (Reader) | 11–12 | 10.5–11.5 | 11–12 | 10.5–11.5 |
| Costed share of plays (Sound) | 10–18% | 20–30% | 15–24% | 22–32% |
| Share of cost paid from health | 100% | 10–25% | 40–60% | 5–20% |
| Meter built a player a game | 0 | 4–6 | 1.5–2.5 | 5–7 |
| Meter wasted at the cap, a game | 0 | 1–2 | ~0 | 1–3 |
| Armour share (Sound) | 33–36% | 33–36% | +2–5 on ML | +2–5 on ML |
| Comebacks | as W (39–41%) | +2–5 | about as M0 | +2–5 |
| Never costed v Reader (`reader+nocost`) | 47–50% | 42–47% | 44–49% | 42–47% |
| Always costed when meter covers it v Reader | n/a | 45–50% | 45–50% | 45–50% |
| Clashes costing a player 5+ (Reader) | ≤12% | ≤15% | ≤13% | ≤15% |
| Thumb / random v Reader | ≤36 / ≤28 | same | same | same |
| Grappler v Striker | 45–55 | 45–55 | 45–55 | 45–55 |

## Pass bars

- Length at least 10.5 (Reader).
- Costed cards played 12–35% of plays, and not a reflex: `alwayscost` scores ≤48% against Reader in some arm.
- Not playing costed cards costs ≥3 points against Reader (they're worth having).
- The track still drives the mix: Sound's type mix moves ≥10 points with the marker.
- Skill ladder intact: Thumb ≤36, random ≤28 against Reader.
- Grappler v Striker 45–55.
