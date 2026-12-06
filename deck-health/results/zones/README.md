# Positional buffs (5 December)

Write-up: project doc `claude/deck-health positional buffs test (5 Dec).md`. Brief: `claude/deck-health positional buffs -
sim brief (5 Dec).md`. Predictions: `../../PREDICTIONS-zones-buffs.md` (commit `2509dab`, before any code). Code:
`3cb8fc2` (arms, zone-aware bots, stats, trace).

Arms (`--zb`): Z0 (today's rules, buffs everywhere), Z1 (a buff works only in its zone, at double strength), Z2 (works
everywhere, +1 more in its zone), C (no track; a Throw win removes +1; Grip +1 more). Zones from each player's side,
read at the reveal: Pressure press (+1/+2), Grip centre, Guard back (−1/−2).

Flags: `--noheal --token --wall --meter all --lastwinner --piles --deck v21c_30 --bv B --zb ARM --zsh 0.446,0.369,0.185`
(B: 0.4 Z0 and C, 0.6 Z1, 0.8 Z2; `--zsh`: the share of clashes with the marker 0 / 1 / 2 steps from the centre, from
the smoke tests, used only by `+nowall`). Per card `--fb v21c_30_plain_<jab|brace|clinch>`.

Scripts (from `deck-health/`): `run1.sh` (smoke 40 games per arm, the Z0 baseline, the bv fit), `run2.sh` (per arm the
Sound mirror, the exploiter ladder, three per-card runs; arm C). `run2.sh` skips finished runs (it was restarted once
after a time limit stopped it; no run was cut short). 600 games a pair, about ±4 points.

Hand check: `node trace-buffs.mjs <seed> sound sound v21c_30 Z1` (marker and zone each clash, hit with base and bonus).
The mirror's `fired` line labels every buff firing by zone and size (`pressure@press2` etc.); in Z1 every firing is in
its zone.

The Z0 mirror reproduces `../buffs/v21c-mirror.txt` exactly (same seed), so Z0 is today's game.

New bot behaviour (all arms): buffs sized at the current zone for this clash; meter value weights each distinct buff by
its liveness next clash (1 in its zone, 0.5 one step away, 0.25 otherwise; Z2: (1 + that) / 2); payment keeps live buffs
over dead ones. `+nowall` under these rules: the marker treated as always at the centre, no cash, splats or kw; buffs at
their average size and weight over the measured marker spread; pays as if all buffs were live.

## 6 December: arm N (no universal type uses)

Mark's decision (6 December, 14:37): no universal use for any type. Arm N (`--zb N`): no track and no Throw bonus;
Grip (Clinch) = your Throw wins remove +1. Predictions: `../../PREDICTIONS-notypes.md` (`3ba83b5`). Code `a5e33af`.
`run3.sh`: N's mirror, exploiter ladder and per-card runs, plus arm C's missing rungs (Reader, `+nometer`, exploiter v
Sound) and per-card runs. Write-up: project doc `claude/deck-health no type uses test (6 Dec).md`.
