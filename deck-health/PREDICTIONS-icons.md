# Position icons and the type layer (3 December, morning)

Written before any run. Rules: the leading rules (`--noheal --token --wall --meter loser --lastwinner`).

## Position icons (`--deck i30_even --icons`)

One card per type carries an icon and is **speed 5 (the fastest card in the game) while its spot holds**:
- Strike: one Haymaker (+3), **press** (marker on the opponent's side): the corner punish;
- Throw: one Cross (+2), **back** (marker on your own side): the escape grab;
- Armour: one Cross (+2), **centre**: holding ground.

Bots read the icons from the marker; `+noicon` ignores them; `+nowall` ignores the track and the icons.

| Against the exploiter | Prediction | Bar |
|---|---|---|
| ignores the icons (sound+noicon) | 42–46% | ≤ 42.5% (icons worth 5+ points) |
| ignores the track and icons (sound+nowall) | 40–45% | ≤ 42.5% |
| random | 25–28% | — |
| Thumb | 28–32% | — |
| exploit v Sound | 48–53% | 46–54% |

Why: an icon card in its spot wins every same-type clash, so the right card within a type changes with position; a
player who ignores it plays the wrong card in the spot (and over-values the icon card out of it). Expect most of the
gain to come from the Strike 'press' Haymaker (+3, now fastest). Risk: too strong (always right in spot = a reflex,
the Haymaker swing).

## The type layer (`rtype`: a random type among those held, then Sound's card within that type)

| | Prediction | Warning |
|---|---|---|
| rtype v exploit, no icons | 38–43% (type choice worth 5–10 points) | ≥ 46% |
| rtype v Sound, no icons | 42–47% | — |
| rtype v exploit, icons | 37–42% | — |
