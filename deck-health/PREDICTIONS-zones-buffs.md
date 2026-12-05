# Positional buffs (5 December): predictions and pass bars

Written before any code or run. Brief: project doc `claude/deck-health positional buffs - sim brief (5 Dec).md`.
Base: deck `v21c_30` (v2.1 with Clinch = Grip, Throw wins cash +1) on the meter-buffs rules. 600 games a pair, about ±4.

## The arms

Zones read from each player's own side at the reveal (the marker before this clash moves it): press +1/+2, centre 0,
back −1/−2.

| Arm | Pressure (Jab) | Grip (Clinch) | Guard (Brace) |
|---|---|---|---|
| Z0 | winning hit +1 | Throw wins cash +1 | a hit on you −1 |
| Z1 | +2 while pressing, else nothing | centre: cash 2 flat; else nothing | −2 while backed up, else nothing |
| Z2 | +1, +2 while pressing | +1, centre: cash 2 | −1, −2 while backed up |
| C | as Z0 | Throw wins remove +1 more | as Z0 |

C has no track; every Throw win removes +1.

## Claude's reasoning before running

- **Where the marker sits.** Throw wins (about a third of decided clashes) reset it, Strike and Armour wins walk it.
  Guess: centre 40–50% of clashes, one step 30–38%, the end 15–25%. So each player is pressing about 27% of the
  time, backed up 27%, centre 45%.
- **What Z1 really changes.** Pressure and Guard are type-blind: when live they raise or cut the stakes of *every*
  win, not of one type. That's mostly "what a guess pays", which has washed out every time. The parts that are new
  card choices: which meter card to pay with (a live buff or a dead one), which light card to put into meter, and
  where a win leaves the marker for the next clash. Grip is the only type-shaped one (centre Throws). So I expect
  less than the brief's 4–8: a real but modest gain, likely under the 5-point bar.
- **Z2** keeps today's everywhere-buffs and adds a zone bonus on top, so most of the buff value is position-blind:
  smaller track skill than Z1, and stronger buffs than Z0 (Pressure is strictly better than now).
- **Damage.** Z1 Pressure fires much less (live about 27% of the time) but at +2; less total buff damage than Z0, so
  games a little longer. Z2 adds damage, so a little shorter.

## Predictions

| Measure | Z0 | Z1 | Z2 | C |
|---|---|---|---|---|
| **Ignoring the track (`+nowall` v exploiter)** | **47–51% (cost 0–3)** | **43–48% (cost 2–7)** | **45–50% (cost 0–5)** | — |
| Ignoring the opponent's meter (`+nometer`) | 48–52% | 46–51% | 48–51% | — |
| Ignoring buffs (`+nobuff`) | 38–44% | 38–45% | 36–42% | 38–44% |
| Random / Thumb v exploiter | 14–18% / 22–27% | 14–18% / 22–27% | 14–18% / 22–27% | 14–19% / 22–28% |
| Reader v exploiter | 42–48% | 41–48% | 42–48% | — |
| Length (Sound mirror) | 14–15 | 14–15.5 | 13.5–14.5 | 14–15.5 |
| One clash removes 5+ | 7–9% | 7–10% | 8–11% | 6–9% |
| Comebacks | 26–32% | 26–32% | 25–30% | 26–32% |
| Supers a player a game | 1.7–2.0 | 1.7–2.0 | 1.7–2.0 | 1.7–2.0 |
| Pressure fired a game | ~4.2 | 1.5–2.5 | 4–4.5 | ~4.2 |
| Cards removed by the track a game | 4.3–5.2 | 4.5–5.5 | 4.5–5.5 | (Throw +1s) 4–5 |
| Sound's Strike share, back v press swing | 6–12 pts | Z0 + 0–6 | Z0 + 0–4 | — |
| Jab plain (Pressure) | +6 to +10 | +3 to +7 | +8 to +12 | — |
| Brace plain (Guard) | +3 to +6 | +2 to +6 | +4 to +8 | — |
| Clinch plain (Grip) | +0 to +4 | 0 to +4 | +1 to +5 | — |
| Best bv | 0.4 | 0.6 | 0.4–0.6 | — |

**Main call:** the main bar (ignoring the track costs 5+) passes in at least one arm: **about 40% likely**; my central
guess is about 4 in Z1 and 2 in Z2. The type-mix bar (swing at least 5 points bigger than Z0): about 40% likely.
The per-card bar fails in Z2 (Jab too strong) and probably passes in Z1.

**Arm C:** length, ladder and `+nobuff` within the noise of Z0; that would confirm the track is flavour without the link.

## Pass bars (from the brief)

1. **Main:** ignoring the track costs **5+ points** against the exploiter in at least one arm.
2. **Wider skill:** random ≤ 18% and Thumb ≤ 27% against the exploiter.
3. **Per card:** no buff card at +8 or more, or at 0 or less.
4. **Shape:** comebacks 22%+; length 12–16 rounds; one clash 5+ on at most 10%.
5. **Position matters:** Sound's Strike-share swing between back and press is at least 5 points bigger than Z0's.
