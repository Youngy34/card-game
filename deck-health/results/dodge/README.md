# Deck-health: Dodge test (2 Dec 2026, late)

Branch B. Mark asked to test the Dodge as discussed on 2 December. Sim code: `deck-health` branch of
`Youngy34/card-game`, folder `deck-health/`. Predictions `PREDICTIONS-dodge.md` (`e156409`, with the code; written
after two small pilot runs used to check the code, which it records), results `results/dodge/` (rerun with
`run.sh`, about 25 minutes on 2 cores).

## The rules as simmed

Current Branch B rules: the wall track, costed cards (Special speed 3, +3, cost 1; Super speed 4, +4, cost 3), meter
from the loser only (cap 3), winners take their card back, both out = the last clash's winner wins.

- **Dodge:** a card in the deck. It avoids every attack, so nobody wins the clash.
- The dodger's card is discarded (used up). The dodged card goes back to its owner's hand face up; any cost paid for
  it stays spent. No meter, no marker move, the token stays.
- Dodge v Dodge: both discarded.

**Arms:**
- **C:** no Dodge, 30 cards (per type Jab ×4, Cross ×2, Special, Haymaker ×2, Super).
- **DG30:** 3 Dodges replace one Jab per type (30 cards). The clean test: is a Dodge worth more than a Jab?
- **DG33:** 3 Dodges added to the 30 (33 cards).

**Bots:** Sound is the main lens (it solves each clash, so it can respect a Dodge and play around it). Reader assumes
the opponent plays any card evenly, so it under-rates the Super threat and rarely dodges. Discards treat a held
Dodge as worth a bit over half a type for hand variety. Habits: `+nododge`, `+dodgeany` (dodge whenever holding one),
`+dodge3` (always dodge when they have 3 meter), `+dodgecorner` (always dodge when cornered).

## Verdict

**The Dodge works as designed but doesn't earn its place.** A sound player uses it at the right moments, but
having it is worth about nothing, it doesn't deter Supers, and a Dodge is a slightly worse card to have in the deck
than the Jab it replaces.

- **Used at the right times:** Sound plays about 0.45 Dodges a game. It dodges 3% of the time it holds one when the
  opponent has no meter, rising to 22% when they have 3. About a quarter of its dodges catch a Super.
- **But the option is worth nothing:** Sound that never dodges scores 51.5% (DG30) and 52.8% (DG33) against Sound.
  Dodging when they have 3 meter isn't clearly right either (47.5% / 54.8%). Only dodging whenever you hold one is
  punished (45.0% / 40.6%).
- **Why:** most Super costs are paid from meter, the Super comes back to hand, and the Dodge costs a card for sure.
  So a correct dodge roughly breaks even, and about 63% of dodges hit a free card (a wasted card).
- **It doesn't deter Supers:** costed plays are 20.4% (DG30) against 20.8% without Dodges (Sound).
- **A Dodge is slightly worse than a Jab:** a DG30 deck against the plain deck scores 48.8% (Sound, ±4.9) and 46.4%
  (Reader, ±2.2). (DG33 against the plain deck scores 58–60%, but that's mostly 3 extra cards of health.)
- **Mostly discard fodder:** of 3 Dodges, about 1.65 a player a game are lost to discards and costs without being
  played (2.1 for Reader).
- **Hands miss a type more often:** 33% against 25%, because a Dodge takes up a hand slot.
- **Fine elsewhere:** length 11.9 (Reader, DG30; DG33 adds about 2 rounds), Grappler v Striker 49–51%, comebacks
  and swing about the same. The ladder widens against Reader (random 19.7% against 24.3%, because random play throws
  Dodges away); Thumb and the Sound ladder are unchanged within noise.

**If the Dodge is ever wanted,** it needs a bigger payoff for a correct read. The obvious lever is the counter-hit
version (a dodged costed card is discarded), which was set aside in favour of the simpler rule. Otherwise, leave it
out.

## Results

| Measure | C | DG30 | DG33 |
|---|---|---|---|
| Length (Reader / Sound) | 11.8 / 12.7 | 11.9 / 13.4 | 13.7 / 15.3 |
| Dodges played a player a game (Reader / Sound) | — | 0.15 / 0.46 | 0.16 / 0.48 |
| Sound's dodge rate holding one, their meter 0 / 1 / 2 / 3 | — | 3 / 6 / 13 / 22% | 5 / 6 / 11 / 21% |
| Single dodges v a Super / v a free card (Sound) | — | 26 / 63% | 27 / 65% |
| Cost wasted by the dodged player, a player a game (Sound) | — | 0.40 (0.08 health) | 0.42 (0.09 health) |
| Dodges lost unplayed, of 3 (Reader / Sound) | — | 2.14 / 1.66 | 2.12 / 1.59 |
| sound+nododge v sound (±4.9) | — | 51.5% | 52.8% |
| sound+dodgeany v sound | — | 45.0% | 40.6% |
| sound+dodge3 v sound | — | 47.5% | 54.8% |
| sound+dodgecorner v sound | — | 48.0% | 47.5% |
| reader+nododge / dodge3 / dodgeany v reader | — | 48.4 / 51.6 / 50.0% | 47.2 / 53.3 / 47.9% |
| Dodge deck v plain 30 (Reader / Sound) | — | 46.4 / 48.8% | 58.2 / 60.3% |
| Costed plays (Reader / Sound) | 23.9 / 20.8% | 24.8 / 20.4% | 22.5 / 19.1% |
| Hands missing a type (Reader) | 25.3% | 32.4% | 32.2% |
| Random / Thumb v Reader | 24.3 / 28.5% | 19.7 / 27.9% | 18.9 / 26.0% |
| Random / Thumb v Sound (±5.5) | 35.3 / 37.0% | 36.8 / 39.0% | 41.0 / 37.7% |
| Comebacks (Reader / Sound) | 43.5 / 43.8% | 43.2 / 46.5% | 47.2 / 48.5% |
| Clashes costing the loser 5+ (Reader / Sound) | 26.2 / 19.3% | 26.3 / 18.7% | 23.8 / 17.0% |
| Grappler v Striker (Reader / Sound) | 51.4 / 44.0% | 50.7 / 49.0% | 50.5 / 50.0% |

(Reader mirrors 3,000 games, Sound 400; Grappler v Striker 2,000 / 300; ladders against Reader 2,000, against Sound
300 (habits 400); deck v deck 2,000 Reader / 400 Sound.)

## Predictions against results

| Prediction | Result | |
|---|---|---|
| Dodges a game: Sound 0.3–0.8, Reader under 0.3 | 0.44–0.48, 0.15–0.16 | pass |
| Sound's dodge rate at 3 meter at least 3× the rate at 0 | about 7× (DG30), 4× (DG33) | pass |
| 20–40% of single dodges catch a Super | 22–27% | pass |
| 1–2 of 3 Dodges lost unplayed | 1.6–1.7 (Sound), 2.1 (Reader) | pass (Reader just over) |
| Never dodging 45–50% | 51.5–52.8% | **miss** (worth nothing) |
| Dodging whenever held 35–45% | 40.6–45.0% | pass |
| Always dodging at 3 meter 44–50% | 47.5 / 54.8% | DG33 over |
| Dodge deck v plain: DG30 45–52, DG33 50–56% | 46–49, 58–60% | DG33 over (extra health) |
| Costed plays C − 0 to 3 points | −0.4 to −1.7 | pass |
| Length: DG30 +0–0.5, DG33 +0.5–1.5 | +0.1, +1.9 | DG33 over |
| Ladder within 3 points of C | random v Reader −4.6 / −5.4; others within 3 | random v Reader wider |
| Grappler v Striker 45–55% | 49–51% | pass |

**Pass bar for "the Dodge earns its place":** played 0.3+ a game, mostly when they have meter: pass. **Never
dodging costs 3+ points: fails** (it costs nothing). Dodging whenever held costs 5+: passes, just (5.0 and 9.4).
Ladder not narrower: pass. Length 11–13: DG30 passes, DG33 fails against Sound (15.3). Matchup: pass.

## Caveats

- Reader can't see the Super threat (it assumes even play), so the Sound figures are the ones to trust here.
- DG33 against the plain deck mixes the Dodge with 3 extra cards of health; it doesn't isolate the Dodge.
