# Branch B: Combo and Grappler test (7–8 December)

**Branch B (deck as health).** First sim of the two fighters, on arm N. Brief: `claude/deck-health fighters - Combo and Grappler sim brief (7 Dec).md`.

Predictions committed first (`deck-health/PREDICTIONS-combo-grappler.md`, `21d8e3d`). Code `6698710`, main results `2bfa326`, probes `9569719`, write-up `0d65604`. Raw output: `deck-health/results/fighters/`.

## Verdict

**The Grappler works. The Combo is too weak.**
- **The Grappler beats the Combo 72–28** (bar 42–58). The Combo also loses to the test deck (33%). The Grappler lands at 55% against it.
- **It's damage, not reads.** The Combo wins about half its clashes against the Grappler. But each win removes 2.0 cards, against the Grappler's 2.8.
- **Links barely help:** +0.3 a win. Thick Skin cuts 30% of the Combo's winning hits and takes that back.
- **Knockdown works as a skill layer:** ignoring it costs 10–11 points. Against the Combo it's worth 13 points to the Grappler.
- **Thick Skin is the strongest card in either deck:** +8 in the mirror, +13.5 against the Combo.
- **Piledriver is dead:** it's played 0.1 times a game.
- **Skill holds in the even pairings:** random 12–14%, Thumb 22–28%. Cashing is a real timing decision (always cashing costs 24 points).
- **Size of the fix:** with every +1 Combo card at +2, the Combo gets 45% against the Grappler and 49% against the test deck.

## Results (Sound v Sound, 600 games, about ±4)

| Pairing | Win | Rounds | 5+ clash |
|---|---|---|---|
| Combo mirror | 52% | **17.6** | 2.6% |
| Grappler mirror | 52% | 14.2 | 7.8% |
| Combo v Grappler | **Combo 28%** | 15.2 | 6.5% |
| Combo v test deck | **Combo 33%** | 16.6 | 3.0% |
| Grappler v test deck | Grappler 55% | 14.9 | 6.1% |

- **Comebacks:** 27–31% in every pairing.
- **Supers a player a game:** Combo 1.1–1.6, Grappler 1.0–1.2.
- **Type mix, Strike / Throw / Armour:**
    - Combo: mirror 36 / 28 / 36; v Grappler 45 / 32 / 22.
    - Grappler: mirror 31 / 36 / 33; v Combo 22 / 34 / 44.

### Why the Combo loses (120 games a pairing)

| | Clashes won | Cards a win |
|---|---|---|
| Combo v Grappler | 49% v 51% | 2.0 v 2.8 |
| Combo v test deck | 52% v 48% | 1.9 v 2.5 |

- The Combo's printed hits average 1.7, the Grappler's 2.6.
- Link bonuses add 0.3 a win.
- Thick Skin cuts 30% of the Combo's winning hits. A +1 hit becomes 0.

### Skill ladder against the exploiter

The baseline is Sound, worked out as 100 minus "exploiter v Sound".

**Mirrors:**

| | Combo | Grappler |
|---|---|---|
| Sound | 52% | 52% |
| Random | 14% | 12% |
| Thumb | **28%** | 22% |
| Reader | 41% | 35% |
| Ignores the mechanic | 47% (−5) | 41% (−11) |

**Combo v Grappler** (the bot plays the named side):

| | Combo side | Grappler side |
|---|---|---|
| Sound | 33% | 73% |
| Random | 6% | **19%** |
| Thumb | 12% | **33%** |
| Reader | 27% | 61% |
| Ignores the mechanic | 30% (−3) | 63% (−10) |

The Grappler side's misses come from the 72% matchup. Against its own baseline, random loses 54 points and Thumb 40.

**Habits** (mirror, against the exploiter; Sound 52%):

| Habit | Cost |
|---|---|
| Combo: always cash | −24.5 |
| Combo: always Super | −6.0 |
| Grappler: always Super | **−2.4** |
| Grappler: Command Grab whenever they're down | **−3.0** |

### Combo mechanics

- **Cashers:** 0.6–0.8 a game.
    - Played with 2+ Links: 69% in the mirror, 53% against the Grappler.
    - They win 40% in the mirror and 33% against the Grappler.
- **Flurry** 0.5–0.9 a game. **Backstab** 2.6–3.2 a game, loaded 41–51% of the time.
- **Link cards played with no payoff in hand:** 13–15%.

### Grappler mechanics

- **Knockdowns:** 1.8–2.0 a game.
- **The Grappler wins** 59% of Knockdown clashes in the mirror, 70% against the Combo and 66% against the test deck.
- **The knocked-down player plays** Throw 40%, Armour 54–60%, dead Strike 0–6%.
- **Command Grab** is played in 18–24% of Knockdown clashes. Its A is paid from hand 52–62% of the time.
- **Piledriver:** 0.05–0.1 plays a game, average count 1.2–1.7.

### Costs

Share paid fully from meter:
- **Combo:** Enrage 91–95%, Spinning Edge 49–66%.
- **Grappler:** Command Grab 63–74%, Iron Charge 63–70%, Lariat 59–64%, Giant Swing 40–58%.

Cards removed paying from hand, a player a game: Combo 0.5–1.0, Grappler 2.3–2.8.

### Per card

Points the card adds. About ±4 in the mirror and ±5.5 against the other fighter.

| Combo | Mirror | v Grappler |
|---|---|---|
| Quick Slash | +4.5 | +0.5 |
| Acrobatics | +5.0 | −5.2 |
| Divebomb | +3.8 | −0.2 |
| Flurry | +1.0 | −3.9 |
| Big Swing | −0.3 | −4.4 |
| Uppercut | +5.2 | −5.0 |
| Backstab | +3.7 | +3.3 |
| Enrage* | −2.5 | −2.9 |
| Spinning Edge* | −6.8 | −3.4 |

| Grappler | Mirror | v Combo |
|---|---|---|
| Thick Skin | **+8.0** | **+13.5** |
| Body Splash | +3.0 | +7.7 |
| Suplex | −0.7 | +4.5 |
| Command Grab† | +1.7 | +3.2 |
| Piledriver | −1.0 | +2.2 |
| Giant Swing† | −3.5 | +3.9 |
| Lariat* | −4.5 | +0.7 |
| Iron Charge* | −0.8 | −3.3 |

- \* Cost only, no text. "Plain" makes the card free, so a minus is the price of the cost, not a weak card.
- † Plain removes both the cost and Knockdown.

### Probes (after the main runs, one change each)

| Change | Combo v Grappler | Combo v test deck |
|---|---|---|
| None | 28% | 33% |
| Grappler with no Knockdown | 41% | — |
| Dial: Uppercut ×3, Big Swing ×1 | 30% | 34% |
| Dial: Quick Slash and Acrobatics +2 at speed 3 | 38% | 34% |
| Calibration only: every +1 Combo card at +2 | **45%** | **49%** |

The speed-3 +2 dial mostly helps against Thick Skin: a +2 hit survives the cut. It does almost nothing against the test deck.

## Predictions against results

**Hits:**
- Mirrors even (52%, 52%).
- Grappler v test deck (55%).
- Grappler mirror length (14.2) and swing (7.8%); Combo v Grappler swing (6.5%).
- Grappler: ignoring Knockdown costs 10–11 points.
- Grappler mirror: wins 59% of Knockdown clashes.
- Command Grab in 18–24% of Knockdown clashes, paid from hand more than half the time.
- Cashers with 2+ Links in the mirror (69%); always cashing loses 5+ points.
- Supers 1–2 a game.

**Misses:**
- **Combo v Grappler 28%** (predicted Grappler 52–60%). I expected Knockdown to be the edge. It's worth 13 points, but the base damage gap is bigger.
- **Combo v test deck 33%** (predicted 45–55%).
- **Combo mirror: 17.6 rounds** (predicted 13–15), with swing 2.6% (predicted 7–11%). Soft hits mean long, steady games.
- **Ignoring Links** costs 5 points in the mirror (at the bottom of the range) and 3 against the Grappler.
- **Knockdowns 1.8–2.0 a game,** just under the predicted 2–4.
- **Against the Combo, the Grappler wins 70% of Knockdown clashes** (predicted 55–65%).
- **Link cards with no payoff in hand: 13–15%** (predicted 20–40%). This is better than expected.
- **Thick Skin is the biggest Grappler card, not Body Splash** (+8 / +13.5; predicted +4 to +7).
- **Thumb 28% in the Combo mirror,** just over the ≤ 27% call.

## Pass bars

| Bar | Result |
|---|---|
| 1. Each v test 45–55%; Combo v Grappler 42–58% | **Fail:** Combo 33%, matchup 28% |
| 2. Length 12–16, comebacks 22%+, 5+ ≤ 10% | **Fail on length:** Combo mirror 17.6. The rest pass. |
| 3. Random ≤ 18%, Thumb ≤ 27% | **Narrow fail:** Thumb 28% (Combo mirror); Grappler side 19% / 33% (from the matchup) |
| 4. Ignoring the mechanic costs 5+ | Grappler pass (11, 10). Combo on the line (5.0), **fails v Grappler (2.7)** |
| 5. No card +8 or more, or 0 or less | **Fail:** Thick Skin; Big Swing, Suplex and Piledriver in the mirror; most Combo Link cards v Grappler |
| 6. Every type 15%+ | Pass (lowest 22%: Combo Armour and Grappler Strike, in Combo v Grappler) |
| 7. No habit within 3 of Sound | **Fail on the Grappler:** always Super −2.4, Command Grab on a knockdown −3.0 |

## What it means

1. **The Combo's trouble is damage per win.** It wins its share of clashes, but each win is worth about a third less.
    - Links don't close the gap. They're spent by costs and pushed out of a 3-card meter.
    - Its mirror runs slow for the same reason.
    - Most of the Combo's other misses (Links' low value against the Grappler, negative Link cards there) follow from this.
2. **Guard hurts small hits most.** −1 off a +1 hit is the whole hit. Thick Skin is accidentally the anti-Combo card: worth 13.5 points there, 8 in the mirror.
3. **Knockdown does what it should.**
    - Knowing it is worth about 11 points.
    - Knocked-down players almost never waste a dead Strike.
    - The Grappler presses with Command Grab about one Knockdown clash in five.
4. **But Knockdown's value depends on the opponent.** It's worth 13 points against a Strike-heavy fighter. The mark on Suplex is worth about nothing in the mirror (−0.7). This is the "only matters in some matchups" pattern you've wanted to avoid.
5. **Piledriver loses to Suplex.** It's slower with a smaller base hit, and it needs 2 Throws in meter just to match Suplex.
6. **The Grappler's Super is close to automatic** (always Super costs only 2.4). The Combo's isn't (6.0).
7. **Cashers give the good / bad / unsure timing you asked for.** Always cashing costs 24 points.

## Claude's read

**Fix the Combo's damage first, then re-test.** The calibration says the Combo needs about +0.5 printed hit a card on average. That's what moved it to 45% and 49%. I wouldn't adopt "every +1 at +2" as it stands: it's a blunt check, not a design.

**Speed matters too.** The brief's dial (+2 at speed 3) gained 9 points against the Grappler, but only 1 against the test deck. Dropping to speed 3 costs the Strike and Armour races the light cards used to win. So I'd raise hits without slowing the cards.

Three options of about the right size:
- **A. Light Links +2, still at speed 4** (Quick Slash, Acrobatics), plus Flurry +2. That's 11 cards, close to the calibration's 15, and adds no new text.
- **B. Bigger payoffs:** cashers +3 a Link. This puts the damage where the Links are, which is the Combo's identity. It adds swing, and the mirror's 2.6% has room for it. It doesn't help the light cards against Thick Skin, though.
- **C. Link cards that hit on their own,** e.g. "+1 hit while you have a Link in meter". This is on theme, but it's another number rider.

I lean to **A plus Thick Skin ×2** (the brief's Grappler dial). Thick Skin is the one card over the bar everywhere. My guess is the low-to-mid 40s against the Grappler and mid 40s against the test deck. I'm not confident: neither change has been simmed in this form.

**Smaller fixes for the Grappler:**
- **Piledriver:** speed 2 (level with Suplex). Then it's the better Suplex once 1+ Throw is in meter.
- **Giant Swing's Super:** cost T T W (the brief's dial), so it isn't automatic.

**Rules note:** I read "a win during the Knockdown clash doesn't knock down again" as "the downed player can't be knocked down again". A downed player who wins with a Knockdown card does knock the other player down. Tell me if you meant no Knockdowns at all in that clash.

**Bot note:** the Knockdown value in the bots' judgement made no difference (0.2 and 1.2 both within noise of 50%), so it stayed at 0.6.

## Next steps

1. **Mark:** pick the Combo fix (A, B or C), and whether Thick Skin goes to ×2 now.
2. **Claude:** re-run the matchups, the test deck and the Combo mirror on your pick. Then rerun the per-card runs only if those pass.
3. **Mark:** any view on Knockdown's matchup dependence? One option is to leave it, since Grapplers are meant to bully Strikers.

**Sim code:** `--noheal --token --wall --meter all --lastwinner --piles --bv 0.4 --zb N` with `--deck combo|grappler`, `--fa / --fb` for cross pairings, and `*_plain_<card>` decks. Scripts: `results/fighters/run.sh`, `results/fighters/probes.sh`, `trace-fighters.mjs`, `diag-fighters.mjs`.
