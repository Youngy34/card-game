# Predictions: banking + Super (29 Nov 2026), written before any run

Brief: `claude/deck-health banking and Super - sim brief (29 Nov).md` (Branch B only).

## The arithmetic that drives everything

- A bank costs **1 health** (one extra draw) and gives **1 Charge**.
- A Super at price 2 turns **2 Charge into +x extra damage**.
    - Even deck: light +1, heavy +2. So a pair of banks buys **-1 net (light) or 0 net (heavy)** in raw cards.
    - Fighters: the lean's heavy is +3, so **+1 net**; lean light +2 is break-even; off-lean is as the even deck.
    - Price 3: -2 / -1 on the even deck; break-even on a lean heavy.
- **So on the even deck the Super never repays its banks in raw cards.** Its value has to come from lethal timing, from the threat changing the opponent's play, and from what banking does to the hand (digging for a missing type, removing a known card).
- **Self-consistent k:** if Supers go on heavy wins, a Charge returns about 1 card x the share that gets spent (~0.6-0.8). Banking's true net cost is then only ~0.2-0.4 cards, so most banks are near break-even in reality, but the bot sees -(1 - k) cards: about -0.6 at k = 0.4, which is roughly -3 to -4 win-chance points in mid-game.
- **The cap as written can't bind:** the biggest card is +3, and doubling it adds +3. A2-cap with "adds at most +3" is identical to A2 on these decks. **I'll run a cap of +2 instead** (binds only on the lean's heavy: 6 becomes 5) and state that A2-cap(+3) = A2.

## Predictions

| Measure | Claude (29 Nov, brief) | Mine | Why I differ |
|---|---|---|---|
| A0 length even / fighters | 16-17 / 12-14 | **agree** | same card counts as 25 Nov |
| A2 length | even 13-15; fighters 11-13 | **even 14.5-16.5; fighters 11.5-13.5** | fewer banks than the brief expects |
| Banks per player per game | A1 ~1.5; A2 ~2.5 | **A1 0.6-1.5; A2 0.8-2.0**; winner makes at least 65% of A2's banks | a bank is -0.6 card to the bot; the loser can least afford it |
| Bank rate when missing a type | 60-75% | **25-60%** (not compulsory) | the loser already digs with its discards; one missing type still leaves a 2-of-3 guess |
| Supers per game (A2, price 2) | 1-1.5; heavy at least 60% | **0.5-1.2**; heavy at least 60% at k >= 0.4, lower at k = 0.25 | needs 2 banks first; at k = 0.25 light Supers look good to the bot |
| Mark's test (A2, all logged decisions) | close 20-35%, clear-good 25-40%, clear-bad 25-40% | **close 8-20%, clear-good 8-20%, clear-bad 50-75%** | every round's routine "don't bank" is a clear call |
| ... Super decisions alone | - | clear-good at least 50%, **clear-bad under 10%** | spending only ever adds damage; the only cost is waiting |
| Never bank / never Super v Reader | 4-8 each | **even 0-3 each (likely fails the 3-point bar); fighters 1-5** | the investment is near break-even |
| Always bank / always Super v Reader | 5-12 each | **always bank at least 20 (passes); always Super 0-3 (likely fails)** | always bank burns a card a round; a light Super is only mildly worse |
| Random / Thumb v reference | 18-23 / 25-31 | **random 8-17** (random banking burns health); **Thumb 24-32** | |
| Grappler v Striker (Sound, Reader) | 45-55 every arm; uncapped could tilt 2-4 to Striker | **agree 45-55**; no predicted tilt (both leans are +2/+3) | |
| Comebacks | A2 at least A0 minus 3 | **agree, and both-can-bank within 2 of winner-only** | the trailer can't afford to invest |
| Swing (>= 40% of the loser's total in one clash) | Supers push it up; cap brings it back | **even deck: 0% in every arm** (max hit 4 cards); **fighters A2: 5-25% of games**; cap +3 = A2; cap +2 brings it to ~0 | |
| A3 v A2 | 0.6-1 Supers; more never-Super cost | **0.2-0.6 Supers; never-Super cost about 0** | a price-3 Super returns less than it costs |
| Winner-only v both | similar skill; both gives more comebacks and close calls | **similar skill; the loser's extra decisions are mostly clear-bad, not close** | |
| Reading layer (greedyblind v greedy) | - | **16-24 points** (more cards stay face up under keep) | |
| Seat | 47-53 | agree | |

## Confidence

- **About 30%** that A2 at price 2 passes every bar on the even mirror; **about 45%** on Grappler v Striker.
- Main risk is the opposite of the brief's: not "banking becomes compulsory" but **banking and the Super being too weak to matter**, because 2 health buys at most 2 damage.
- Second risk: Mark's test shares **hinge on k** (the bot's price for Charge). The decision-value tests (never-X / always-X against Reader and Sound) don't depend on k in the same way, so they are the ground truth.
- The logged gaps are the bot's own one-round view: banking's value to hand quality is counted for the next clash only, so persistence of a stale hand is undercounted. The never-bank cost checks whether that matters.

## Pass bars (from the brief, unchanged)

- length 10-15;
- random <= 25%, Thumb <= 32%, habits <= 35% against Reader;
- matchup 45-55% on Sound and Reader;
- never-X costs 3-10 and always-X at least 3, for banking and the Super;
- close calls at least 15% and clear calls (good + bad) at least 30% of decisions;
- comebacks at least 15%;
- seat 47-53%.
