# Removed / discard piles and set-up cards (4 December, morning)

Predictions: `../../PREDICTIONS-piles.md`. Scripts: `run1.sh` (the rule alone at 30), `run3.sh` (set-ups at 27). Run by
hand: the 27 / 26 mirrors (`node sim.mjs vs sound sound $B --deck m27_even -n 300`, B as in `run3.sh`) and the fits
(`node sim.mjs vs sound+su0 sound $B --deck s27_2_even -n 300`, also `su0.6` and `s27_3_even`). 600 games a pair, about ±4 points.

## The pile rule alone

| | Control, 30 | Piles, 30 | Piles, 27 | Piles, 26 |
|---|---|---|---|---|
| Length (Sound mirror, rounds) | 12.7 | 14.1 | 11.8 | 11.2 |
| Swing (a clash costing 5+) | 19.8% | 22.7% | 24.6% | 26.0% |
| Supers a player a game | 1.45 | 2.44 | 2.2 | 2.1 |
| Games with a reshuffle | — | 98% | 92% | 91% |
| exploit v Sound | 52.5% (2 Dec) | 50.0% | 51.2% | — |
| random v exploit | 27.2% (2 Dec) | 22.7% | 22.3% | — |
| Thumb v exploit | 30.2% (2 Dec) | 28.3% | 31.3% | — |
| always spends v exploit | 47.2% (2 Dec) | 45.0% | — | — |
| never spends v exploit | 33.5% (2 Dec) | 31.2% | — | — |

## Set-ups (piles, 27 cards; bots' set-up value su 0.3 — su 0 / 0.6 scored 48.8–52.3% against it, inside the noise)

| | Speed 3 / +1 | Speed 2 / +1 |
|---|---|---|
| Sound against the exploiter (baseline) | 49.7% | 50.2% |
| never sets up | 50.0% | 52.2% |
| always sets up | 51.0% | 46.3% |
| set-ups loaded / used a player a game (Sound mirror) | 0.75 / 0.65 | 0.53 / 0.46 |
| random / Thumb v exploit | 22.3% / 30.2% | 20.3% / 30.2% |
| Length / swing (mirror) | 11.7 / 23.5% | 11.5 / 24.3% |
