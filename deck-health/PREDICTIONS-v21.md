# Deck v2.1 check run (4 December, late): predictions and pass bars

Written before any code or run. Deck v2.1 (Mark, 22:44, "keep as is"), changes from v2:
- Pressure (Jab) and Guard (Brace) 2 copies each; the third light card plain (Snap Kick, Block).
- Clinch's buff becomes **Grip (meter):** one coloured mark on each of your costs can be paid with any card (read at
  the reveal, like v1's Suplex). Clinch 2 copies + Shove (plain).
- Finishers hit +2 base (Rush, Command Grab, Counter: speed 3, +2, white mark, +1 for each card of its type in meter).

**Correction before running:** only Supers carry coloured marks, so Grip only ever helps Supers (it turns own + own +
white into own + white + white). It doesn't fire on finishers, as Claude said in chat.

Bots as in v2, bv 0.4 (not refitted). Same flags with `--deck v21_30`.

## Predictions (600 games a pair, about ±4)

| Measure | v2 | Prediction |
|---|---|---|
| Length | 14.9 | 14–15.5 |
| Supers a player a game | 1.7 | 1.7–2.3 (Grip readies more) |
| Super ready from meter when held | 16% | 18–28% |
| Finisher plays a player a game | 0.9 | 1.2–2.0 |
| Strike share (Sound) | 37% | 35–40% |
| Random / Thumb v exploiter | 14% / 22% | 13–19% / 20–27% |
| Ignores buffs | 39.8% | 41–46% (costs 4–9; fewer buff copies) |
| Ignores the opponent's meter | 45.7% | 44–49% |
| Supers whenever held (from hand) | 36.7% | 36–44% |
| Supers only when ready | 50.0% | 47–53% |
| Always spends | 18.8% | 28–42% (finishers less bad) |
| Never spends | 44.8% | 38–45% (finishers worth more) |

**Per card:** Jab (Pressure ×2) +5 to +8; Brace (Guard ×2) +4 to +6; Clinch (Grip ×2) **+0 to +3, likely the
weakest**; each finisher +2 to +5.

## Pass bars

1. Jab and Brace each between +3 and +8 (no longer too strong, still worth having).
2. Each finisher +2 or more; always spending costs less than 20 points.
3. Ignoring buffs costs 4+; ignoring the meter 3+; Supering whenever held costs 3+.
4. Random ≤ 25%, Thumb ≤ 32%; length 11–15.5; Supers ≤ 2.5.
5. Clinch (Grip) worth +2 or more; if not, Throw's buff needs a different job.
