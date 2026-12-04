# Removed / discard piles and set-up cards (4 December, morning)

Written before the main runs (a 40-game smoke test only checked the code works).

## The rules (`--piles`)

On top of the leading rules (wall track, loser-only meter cap 3, 30 cards, Specials 1 and Supers 3, the winner's
card returns, both-out to the last clash's winner):
- **Removed** (gone for good): damage (+x, splats, cashes) and any cost you can't pay with meter.
- **Discard** (still yours): spent meter, meter overflow, used set-ups. When your deck is empty, shuffle your discard in.
- **You're out** when you can't refill from deck and discard together.
- **Set-up cards** (deck `s{n}_{r}_even`, each replacing a Jab): after the clash, win or lose, the card goes to your
  effects area (one slot; a new one sends the old one to the discard unused). Feint (Strike): your next card is speed
  +2. Charge (Armour): your next costed card costs 2 less. Used: to the discard. Two prices: speed 3 / +1 (r = 2) and
  speed 2 / +1 (r = 3).
- Bots: health = deck + discard; spent meter counts as health back; a loaded set-up is worth `su` cards (fitted).

## Predictions

| | Prediction |
|---|---|
| Length, Sound mirror, 30 cards | control about 12–13; piles 14–16 (losses lose the played card only until its meter is spent) |
| Games with a reshuffle | most (60–100%) |
| Swing (a clash costing 5+) | about the same or a little lower |
| Always spends meter, against the exploiter | punished less than now (it was 47%): 47–50% |
| Never spends | still punished (it was 33.5%) |
| Random / Thumb against the exploiter | about as now (27% / 30%) at the same length; lower if games are longer |
| Deck size to bring length back to about 12–13 | 24–26 |
| Charge at speed 2 | close to break-even: never set up costs 2–6 points; always set up costs 2–6 |
| Charge at speed 3 | a bit strong: never set up costs 5–10 |
| Feint | weak at either price (speed +2 only matters in same-type clashes, about a third) |

Pass bars for set-ups: never set up costs 3–10 points and always set up costs 3+ (a decision, not a reflex or a trap).
