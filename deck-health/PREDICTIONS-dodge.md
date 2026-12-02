# Predictions: the Dodge (2 Dec 2026), written before the main runs

Branch B, current rules: the wall track, costed cards, loser-only meter (cap 3), winners take their card back,
both out = the last clash's winner wins. Two pilot runs were made while building (200 Reader-mirror and 100
Sound-mirror games on `dg30`) to check the code; they showed Reader hardly dodges (0.14 a game) and Sound does
(0.45 a game, 23% of the time it holds one when the opponent has 3 meter). Predictions below are for the main runs.

## The Dodge (Mark and Claude, 2 Dec)

- A card in the deck (type D). Avoids every attack: nobody wins.
- The dodger's card is discarded (used up). The dodged card goes back to its owner's hand face up; any cost paid
  for it stays spent. No meter, no marker move, the token stays.
- Dodge v Dodge: both discarded.

## Arms

- **C:** no Dodge, 30 cards (`m30_*`).
- **DG30:** 3 Dodges replace one Jab per type, 30 cards (`dg30_*`).
- **DG33:** 3 Dodges added to the 30, 33 cards (`dg33_*`).
- Plus **deck v deck:** a Dodge deck against the plain 30 (`--fa dg30_even --fb m30_even`, and `dg33` v `m30`).

Bots: Sound is the main lens (it solves the clash, so it can respect a Dodge and play around it); Reader assumes
the opponent plays any card evenly, so it under-rates the Super threat and will rarely dodge. Habits: `+nododge`,
`+dodge3` (always dodge when they have 3 meter), `+dodgecorner`, `+dodgeany` (dodge whenever holding one). Thumb dodges
when they have 3 meter.

## Predictions

| Measure | Prediction |
|---|---|
| Dodges played a player a game (Sound / Reader) | 0.3–0.8 / under 0.3 |
| Dodge rate with their meter at 3 against 0 (Sound) | at least 3× |
| Single dodges that hit a Super (Sound) | 20–40% |
| Dodges lost unplayed (as discard fodder) | 1–2 of 3 a player a game |
| sound+nododge v sound | 45–50% (the Dodge option worth 0–5 points) |
| sound+dodgeany v sound | 35–45% (habit punished) |
| sound+dodge3 v sound | 44–50% |
| Dodge deck v plain deck (Sound), DG30 / DG33 | 45–52% / 50–56% |
| Costed plays (Sound) | C − 0 to 3 points |
| Length (Reader) | DG30 C + 0–0.5; DG33 C + 0.5–1.5 |
| Random / Thumb v Sound and v Reader | within 3 of C |
| Grappler v Striker | 45–55% |

## Pass bar for "the Dodge earns its place"

- Sound plays it at least 0.3 a game, mostly when the opponent has meter.
- Never dodging costs at least 3 points against Sound; dodging whenever held costs at least 5.
- The skill ladder is no more than 3 points narrower than C.
- Length 11–13, Grappler v Striker 45–55%.
