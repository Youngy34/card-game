# Combo and Grappler fighters (7 December): predictions and pass bars

Written and committed before any code or run. Brief: `claude/deck-health fighters - Combo and Grappler sim brief (7 Dec).md`.
Base: arm N (`--zb N`, commit `b0c3bae`). Reference deck `v21c_30` on arm N. 600 games a pair, both seats (about ±4).

## Rules added on top of arm N

- **Typeless:** loses to any typed card; two typeless cards compare speed (ties to the token).
- **Precedence:** "can't" wins; effects read printed cards and apply at once; else the token holder's effect applies and the token passes.
- **Clash order:** reveal → pay costs → read conditions (Links / Throws in meter, Knockdown, Thick Skin) → winner → hit →
  after-clash effects (casher discards) → played cards to meter (overflow to discard) → set or clear Knockdown.
- **Link:** a mark only; payoff cards count Links in meter after costs.
- **Knockdown:** a winning Knockdown card makes the opponent's Strikes typeless next clash. No re-knockdown during the
  Knockdown clash. The marker clears after that clash.
- **Guard (Thick Skin):** in meter, hits on you −1 (part of the hit, not below 0); doesn't stack.

## Predictions

| Measure | Prediction |
|---|---|
| Combo v Grappler (Sound v Sound) | Grappler 52–60% |
| Mirrors | 50% ± noise; seat split within 5 points |
| Each fighter v `v21c_30` | 45–55% |
| Length | 13–15 rounds in all three pairings |
| One clash removes 5+ | Combo mirror 7–11%, Grappler mirror 5–9%, Combo v Grappler 6–10% |
| Skill | random ≤ 18%, Thumb ≤ 27% v exploiter in every pairing |
| Ignoring the mechanic (`+nolinks`, `+nokd`) | costs 5–12 points |
| Knockdowns | 2–4 a game; Grappler wins 55–65% of Knockdown clashes; Command Grab in 15–30% of them, its A paid from hand at least half the time |
| Cashers | 60%+ played with 2+ Links; always-cash loses 5+ points |
| Link cards played with no payoff in hand | 20–40% of Link plays |
| Per card | each +2 to +8; Thick Skin +4 to +7; Body Splash the biggest Grappler card |
| Supers | 1–2 a player a game |

## Pass bars

1. Each fighter 45–55% v the test deck; Combo v Grappler 42–58%.
2. Length 12–16; comebacks 22%+; one clash 5+ ≤ 10% in every pairing.
3. Random ≤ 18%, Thumb ≤ 27% v the exploiter in every pairing.
4. Ignoring the fighter's mechanic costs 5+ points.
5. No card at +8 or more, or at 0 or less.
6. Every type 15%+ of each fighter's plays.
7. No habit bot within 3 points of sound play.

## Dials if a bar fails (one at a time)

- Grappler too strong: Knockdown off Piledriver first; Command Grab ×2; Thick Skin ×2.
- Combo too weak v Grappler: Uppercut ×3, Big Swing ×1.
- Swing too high: cashers +1 a Link plus +1 base; Piledriver capped at +4.
- Link cards dead too often: Link lights to +2 at speed 3, or one more Flurry.
- Supers automatic or never used: S S W / T T W, or W W W.
- Games too long: 27-card decks.
