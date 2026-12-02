# Deck-health: winner discards test (2 Dec 2026, evening)

Branch B. Mark's question: should the winning card be used up (discarded face up) rather than going back to hand?
His view: health then ticks down every round like a clock, and the size of a win and the game length can be
re-tuned, so the real question is whether reading is lost.

Sim code: `deck-health` branch of `Youngy34/card-game`, folder `deck-health/`. Predictions `PREDICTIONS-windiscard.md`
(`3a3e941`, before any run), code `79d197b`, results `results/windiscard/` (rerun with `run.sh`, about 15 minutes on
2 cores).

## The arms

All on the current Branch B rules: the wall track, costed cards (Special speed 3, +3, cost 1; Super speed 4, +4,
cost 3), meter from the loser only (cap 3), both out = the last clash's winner wins.

- **C (current):** the winner takes their card back face up. 30-card decks (per type: Jab ×4, Cross ×2, Special,
  Haymaker ×2, Super).
- **D0:** the winner's card is discarded too; hits unchanged. **36-card decks** (Jab ×5, Cross ×2, Haymaker ×3),
  picked by length probes alone (33 cards: 11.3 rounds; 36: 12.3).
- **D1:** the winner's card is discarded; every hit +1, so a win's margin matches C's. **39-card decks** (Jab ×5,
  Cross ×3, Haymaker ×3; 39: 11.4 rounds; 42: 12.5).

New bot modifier `+noknown`: Reader that ignores the opponent's face-up hand cards, to price reading returned cards.

## Verdict

**Mark's worry is right, and the read is bigger than I predicted: under the current rules, knowing the
opponent's returned cards is worth about 14 points to a good player.** Winner-discards removes it entirely. But
the overall skill gap doesn't shrink: against Reader it widens in D0 and narrows only slightly in D1. **What
does break is the meter's timing decision:** always spending when the meter covers it goes from punished (41%) to
harmless (50–52%).

- **Reading returned cards (C):** Reader ignoring them scores 36.4% against Reader (predicted 42–47%). In D nothing
  is known, so it's 49–50% by construction.
- **Skill ladder against Reader:** C random 24.3%, Thumb 28.5%. **D0 wider:** 20.8 / 24.5%. **D1 a little
  narrower:** 26.5 / 30.3%. Against Sound the three are level within noise (±5.5).
    - Likely reason D0 widens: each win is worth a card less, so the track carries more of the damage, and Reader
      plays it (Strike 47% of plays against 41% in C; wall splats 1.2 a game against 0.5). The skill moves from
      reading hands to pressing the corner.
- **The meter's timing decision is weakened in both D versions:** always spending when covered scores 49.8% (D0)
  and 52.5% (D1) against Reader, against 41.3% in C. Likely reason: a Super that wins comes back in C, so meter is
  the scarce resource and spending it well pays again and again; in D the Super is gone after one use, so waiting
  only risks losing it to a discard. (Checked: in C the punishment is about the same against a Reader that ignores
  known cards, 57.5% against 65.5%, so it isn't the read on a visible Super.)
- **Never playing costed cards:** C 28.3%, D0 30.9%, D1 39.3% (the +1 on every hit makes basics relatively better).
- **Hands are more random:** a hand is missing a type at the reveal 35% of the time in D, against 25% in C.
- **Comebacks:** C 43.5%, D0 37.7% (lower), D1 48.9% (higher).
- **Swing is lower in both:** clashes costing the loser 5+ fall from 26.2% to 20.8% (D0) and 18.8% (D1).
- **Both out together:** 1.7% of games in C, 4.5–4.6% in D (the winner also spends a card each round).
- **Grappler v Striker:** 44–52% everywhere (C's Sound run 44.0% ±5.6, at the edge of noise).

**My read:** keep the winner's card coming back. Winner-discards swaps one strong source of skill (reading the
hand) for another the game already has (the track), and it costs the meter decision that was just built. D0 is the
better of the two D versions if the clock feel is wanted: deeper against Reader, but spending meter becomes
automatic.

## Results

| Measure | C (current, 30) | D0 (discard, 36) | D1 (discard +1, 39) |
|---|---|---|---|
| Length (Reader / Sound) | 11.8 / 12.7 | 12.3 / 13.1 | 11.4 / 12.1 |
| Reader+noknown v Reader | **36.4%** | 48.9% | 49.8% |
| Random / Thumb v Reader | 24.3 / 28.5% | **20.8 / 24.5%** | 26.5 / 30.3% |
| Random / Thumb v Sound (±5.5) | 35.3 / 37.0% | 36.3 / 34.0% | 38.0 / 40.3% |
| Never costed v Reader | 28.3% | 30.9% | 39.3% |
| Always spend when covered, v Reader | **41.3%** | 49.8% | 52.5% |
| Never costed v Sound (±5.5) | 39.0% | 39.3% | 39.7% |
| Reader v Sound | 44.8% | 49.5% | 48.3% |
| Costed plays (Reader / Sound) | 23.9 / 20.8% | 20.6 / 19.8% | 18.5 / 16.2% |
| Cost paid from meter (Reader) | 66% | 79% | 76% |
| Costed share by meter held 0 / 1 / 2 / 3 (Reader) | 13 / 22 / 28 / 42% | 6 / 17 / 24 / 47% | 6 / 16 / 22 / 38% |
| Hands missing a type (Reader) | 25.3% | 35.1% | 35.6% |
| Type mix, Reader (S / T / A) | 41 / 28 / 31 | 47 / 27 / 26 | 44 / 25 / 31 |
| Type mix, Sound (S / T / A) | 37 / 29 / 35 | 39 / 31 / 31 | 36 / 28 / 36 |
| Wall splats a game (Reader) | 0.50 | 1.21 | 0.83 |
| Comebacks (Reader / Sound) | 43.5 / 43.8% | 37.7 / 34.0% | 48.9 / 49.0% |
| Clashes costing the loser 5+ (Reader / Sound) | 26.2 / 19.3% | 20.8 / 16.9% | 18.8 / 15.2% |
| Both out (Reader, valued as draws) | 1.7% | 4.5% | 4.6% |
| Grappler v Striker (Reader / Sound) | 51.4 / 44.0% | 52.4 / 48.0% | 51.0 / 51.7% |

(Reader mirrors 3,000 games, Sound 400; Grappler v Striker 2,000 / 300; ladders against Reader 2,000 games, against
Sound 300. Both-out rates from Reader mirrors run without the last-winner rule, `bothout-draws.txt`.)

## Predictions against results

| Prediction | Result | |
|---|---|---|
| Length matched 11–12.5 | 11.4–12.3 | pass |
| Deck size D0 36–42, D1 39–48 | 36, 39 | pass |
| Reading returned cards worth 3–8 points (C) | about 14 | **miss** (far bigger) |
| Random / Thumb v Reader: D + 2 to 6 | D0 −3.5 / −4.0; D1 +2.2 / +1.8 | **D0 opposite**; D1 pass (low) |
| Random / Thumb v Sound about C ±4 | within 3.3 | pass |
| Never costed about C | D0 pass; D1 +11 | D1 miss |
| Always spend about C | +8.5 and +11 | **miss** |
| Comebacks D0 up 3–8, D1 about C | D0 −6, D1 +5 | miss |
| Swing: D0 lower, D1 higher | both lower | D1 miss |
| Both out 4–10% in D | 4.5–4.6% | pass |
| Grappler v Striker 45–55 | 44–52 | pass (C Sound at the edge) |

**Pass bar for "D is as deep as C":** ladder within 3 points: D0 passes (wider), D1 passes. Reading returned cards
worth ≤3 points: **fails** (14). Habits punished by 3+: never costed passes in both; **always spend fails in both**.
Length and matchup pass.

## Caveats

- The bots' win-chance table assumes only the loser loses cards each round; under D both do, so their valuations
  are approximate there.
- D's bigger decks keep 2 costed cards a type, so costed cards are a slightly smaller share of the deck (17% at 36,
  15% at 39, against 20% at 30).
