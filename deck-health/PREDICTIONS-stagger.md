# Predictions: stagger (30 Nov 2026), written before the main runs

Branch B (deck as health). Mark's idea (30 November, evening): one shared resource that the three types build, cash and recover, like the old build / cash / recover tokens.

**Honesty note:** the predictions below are the ones shared with Mark in the plan at 21:5x, copied unchanged. Before committing this file, the code was smoke-tested (200 Reader mirror games and 20 Sound games, plus 50-game checks of the new bots) to make sure it ran. No arm has been run at size.

## The rule

- **Stagger pile:** each player has a face-down stagger pile next to their deck. The count is public.
- **Win only, after the normal loss** (the loser discards their card plus the winner's +x):
    - **Strike wins (build):** the loser moves the top card of their deck to their stagger pile (cap 3 in S1).
    - **Throw wins (cash):** the loser discards their whole stagger pile.
    - **Armour wins (recover):** the winner puts their stagger pile on the bottom of their deck.
    - Mirrors: the winner's effect.
- **Stagger cards are still health.** Assumption for the sim (Mark to confirm): if your deck runs out, you draw from your stagger pile, and you're out only when deck and stagger pile together can't refill your hand. (This matches the earlier "tucked sideways under the deck" version, where those cards stayed drawable.)
- **Base:** momentum track with overshoot; exact ties on an alternating token; the 27-card draft deck (4 Jabs a type); no zones.

## Arms

- **S0:** no stagger (baseline, rerun on the same code).
- **S1:** stagger, cap 3 (main arm).
- **S2:** stagger, no cap (swing check).
- (S3, chip on a losing Strike, dropped by Mark.)

## Bots

- Sound and Reader value each stagger card as a threat of 0.6 of a card against the player holding it (`--sv 0.6`), and a cash as what it removes.
- `+nostagger`: picks as if stagger didn't exist (still counts its stagger cards as health; the effects still happen).
- Habit bots: `+throwload` (always a Throw when the opponent has 2+ stagger, if held), `+armourload` (always an Armour when you have 2+ stagger, if held).
- Added after the smoke test, as a bot check rather than a rule arm: Reader mirrors at `sv` 0.3 and 0.9, because the banking test showed bot behaviour can be mostly a value dial.

## Predictions and pass bars

1. **Type mix follows the state.** With the opponent loaded (2+ stagger), the attacker's Throw rate rises and the defender's Strike rate rises. Pass: each type's rate moves by 10+ points across stagger states, with no type over 55% or under 15% in any state.
2. **Knowing the stagger pays.** Stagger-blind against Reader: 4–8 points worse (zones were worth 5). Against Sound: 1–3 points worse. If it's about 0 against Sound, stagger is just zones again.
3. **Habits punished.** `+throwload` and `+armourload` score 40% or less against Reader; one-type-only stays crushed.
4. **Length:** 1–2 rounds shorter than S0, about 11–12. Bar: 10+.
5. **Stagger flow:** about 3–4 stagger built per player per game, about 40–50% cashed and 30% cleared; the cap is reached in fewer than 20% of games under S1.
6. **Swing:** cashes of 3 at 5% of clashes or fewer; games with one clash worth 40%+ of the loser's losses at 20% or fewer. S2 should fail this.
7. **Unchanged bars:** Grappler v Striker 45–55%; even mirror 50%; comebacks at least 32%; Thumb against Reader at 32% or less (this failed before stagger, so it isn't a stagger bar).

**Not expected:** a bigger skill gap against Sound for Thumb and random. Reported, not judged.
