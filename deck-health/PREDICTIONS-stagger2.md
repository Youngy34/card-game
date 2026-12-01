# Predictions: stagger as build / cash / recover v combo (1 Dec 2026), written before the main runs

Branch B. Follows `PREDICTIONS-stagger.md` (30 Nov), where stagger as a 1-card bonus was too small. Mark (1 Dec, 07:30) agreed to compare two fixes side by side.

**Honesty note:** before this file, each arm was smoke-tested with 300 Reader mirror games to check the code. Seen: grey length 16.0 (14.6 with Strike +1), combo 12.9; grey Throw play 41% (35% with Strike +1). Nothing against Sound, no blind or habit runs.

## Arms (all: momentum track with overshoot, token ties, the 27-card draft deck, no zones)

- **G, build / cash / recover ("grey"):** a winning Strike's +x goes from the top of the loser's deck to their stagger pile instead of discards (the loser still discards their played card). Throw wins also discard the loser's pile. Armour wins put the winner's pile under their deck. No cap.
- **G1:** G with every Strike card +1 hit.
- **C, combo:** Strike wins deal normal damage and also move +x cards from the top of the loser's deck to their pile. Throw wins also discard the loser's pile. **Whoever wins a clash puts their own pile back under their deck.** No cap.
- **Reference:** S0 (no stagger) and S1 (1-card bonus, cap 3) from 30 Nov, same code (S1 rerun matches exactly).
- **Rule kept from 30 Nov (Mark to confirm):** stagger cards still count as health; if your deck runs out you draw from your pile.
- **Bots:** stagger valued as a threat of 0.6 a card (G) or 0.4 (C, since it's cleared by any win); value checks at 0.3/0.9 (G1) and 0.2/0.6 (C).

## Claude's call before the runs

**G1 should beat C on skill;** C should be clearer and livelier but add little against strong play (its state lasts a clash or two, so it mostly reprices one guess).

## Predictions and pass bars

| # | Measure | G / G1 | C | Bar |
|---|---|---|---|---|
| 1 | Stagger-blind v Sound (points lost) | 2–5 | 0–2 | ≥2 to count as a skill source |
| 2 | Stagger-blind v Reader | 5–10 | 3–6 | – |
| 3 | Loaded habits (always Throw into 2+, always Armour on 2+) v Reader | ≤45% | 46–50% | ≤45% |
| 4 | Sound's type mix: largest move across stagger states | ≥10 points | 5–10 | ≥10 |
| 5 | No type over 55% or under 15% in any state (Sound) | pass | pass | – |
| 6 | Length (Reader / Sound) | G 15.5–16.5 (fails); G1 14–15 | 12.5–13.5 | 10–15 |
| 7 | Strike play rate (Sound) | G under 30%; G1 30–36% | 33–38% | no type under 25% overall |
| 8 | Cashes of 3+ | 3–8% of clashes | 1–4% | ≤8% |
| 9 | Grappler v Striker | 45–55% | 45–55% | 45–55% |
| 10 | Comebacks | ≥32% | ≥32% | ≥32% |
| 11 | Thumb v Reader (not a stagger bar) | 32–37% | 32–37% | report only |
