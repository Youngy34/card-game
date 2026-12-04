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
