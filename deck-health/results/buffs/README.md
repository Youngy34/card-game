# Meter buffs (4 December, evening)

Write-up: project doc `claude/deck-health meter buffs test (4 Dec).md`. Predictions: `../../PREDICTIONS-buffs.md`
(commit `ecd5a33`, before any code). Code: `4feb082` (rules, deck `b30` and `b30_plain_*`, bots, `trace-buffs.mjs`); `+alwayssup` and the results in `2afb9dd`.

Scripts (from `deck-health/`): `run-fit.sh` (bv 0 and 0.4 against 0.2), `run.sh` (bv 0.6 check, the reference mirror,
the buff mirror, the exploiter ladder, 12 per-card runs), `run-extra.sh` (nobuff seed 2, bv0 and alwayssup against the
exploiter). `smoke-mirror.txt`: the 40-game smoke test (bv 0.2). 600 games a pair, about ±4 points.

Flags: `--noheal --token --wall --meter all --lastwinner --piles --deck b30 --bv 0.4`; per card `--fb b30_plain_<card>`
(side A full deck, side B the plain card). Reference: `--meter loser --deck m30_even` with the rest the same.

New bot modifiers: `+nobuff` (values clashes as if no buffs or effects existed; random payment), `+alwayssup` (a Super
whenever the meter covers it), `+bvX`, `+cwX`, `+wmX`.

## Deck v2 (4 December, night)

Predictions: `../../PREDICTIONS-v2.md` (commit `197c161`). Code: `82d8496` (deck `v2_30` and `v2_30_plain_*`, cost marks,
type-count finishers, Pressure, `+nometer`), plus `+superany` / `+superready` with the results. Scripts: `run-v2.sh` (bv
fit, mirror, exploiter ladder, 6 per-card runs), `run-v2-extra.sh` (the two Super habits). Files `v2-*.txt`;
`v2-smoke-mirror.txt` is the 40-game smoke test. Hand-check: `node trace-buffs.mjs 7 sound sound v2_30`.

Flags: `--noheal --token --wall --meter all --lastwinner --piles --deck v2_30 --bv 0.4`.

## Deck v2.1 check run (4 December, late)

Predictions: `../../PREDICTIONS-v21.md` (`583c6ca`). Code: `fc81147` (deck `v21_30` and `v21_30_plain_*`; Grip as a
meter buff). Script: `run-v21.sh` (no bv refit; 0.4). Files `v21-*.txt`.
