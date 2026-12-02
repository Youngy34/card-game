# Predictions: winner discards (2 Dec 2026), written before any run

Branch B. Base: the wall track with costed cards and loser-only meter (cap 3), as decided on 2 December, both-out
to the last clash's winner (`--lastwinner`, the page's rule). Question (Mark): should the winning card be used up
(discarded face up) instead of going back to hand? Mark: health then ticks down every round like a clock, and the
size of a win and the game length can be re-tuned, so the real question is whether reading is lost.

## Arms

- **C (current):** winner takes their card back face up. 30-card decks (`m30_*`: Jab 4, Cross 2, Special,
  Haymaker 2, Super per type).
- **D0:** winner discards, hits unchanged. Deck size chosen by length probes only (Reader mirror) to land near C's
  length.
- **D1:** winner discards, every hit +1 (`--hitplus 1`), so the margin of a win matches C's. Deck size chosen the
  same way.

Bots: Reader and Sound mirrors, ladders against both, Grappler v Striker, habits (`+nocost`, `+alwayscost`), and a
new modifier `+noknown` (Reader that ignores the opponent's face-up hand cards) to price reading returned cards.

Caveat: the bots' win-chance table assumes only the loser loses cards each round; under D both do. Values are
approximate for D; relative choices should still be sensible.

## Predictions

| Measure | C | D0 | D1 |
|---|---|---|---|
| Length (Reader mirror) | 11.5–12.0 | matched 11–12.5 | matched 11–12.5 |
| Deck size needed | 30 | 36–42 | 39–48 |
| Value of known hand cards (Reader v Reader+noknown) | 53–58% | 50% (nothing is known) | 50% |
| Random v Reader | 22–27% | C + 2 to 6 | C + 2 to 6 |
| Thumb v Reader | 29–34% | C + 2 to 5 | C + 2 to 5 |
| Random / Thumb v Sound | 33–42% | about C, ±4 | about C, ±4 |
| Never costed v Reader | 30–38% | about C | about C |
| Always spend v Reader | 38–46% | about C | about C |
| Comebacks (Reader) | 37–42% | C + 3 to 8 | about C |
| Clashes costing the loser 5+ (Reader) | 20–30% | lower than C | higher than C |
| Both-out games | 2–5% | 4–10% | 4–10% |
| Grappler v Striker | 45–55% | 45–55% | 45–55% |

Reasoning: under C, a winner's card is public and stays in hand, which feeds both the read (Reader samples the
opponent's hand around it) and planning. Under D there is nothing known in hand, so weak players should gain a few
points against Reader. Sound doesn't exploit anyway, so it shows less. D0 shrinks each win's margin by a card,
so leads build slower and comebacks rise; D1 restores the margin but adds total damage, so swing rises.

## Pass bar for "D is as deep as C"

- Random and Thumb against Reader each within 3 points of C.
- Reader+noknown loses no more than 3 points to Reader under C (if reading returned cards is worth little, D loses
  little).
- Habits still punished (never costed and always spend each at least 3 points under 50%).
- Length 11–12.5; Grappler v Striker 45–55%.
