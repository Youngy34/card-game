# Predictions: Burst (29 Nov 2026), written before any run

Base: automatic loser Charge, Super price 3, Charge cap 3, 24-card decks (L3c, `claude/deck-health loser Charge test (29 Nov).md`).

## Rules to sim

- **Burst:** when you lose, spend 3 Charge to lose only your played card: no +x discards. Your played card is discarded (not added to Charge).
- **A Burst cancels the whole Super;** the winner's Charge is still spent.
- **Order (main arm, BW):** the winner decides on a Super first, then the loser decides on a Burst, knowing whether a Super came.
- **Comparison arm (BL):** the loser decides on a Burst first, then the winner decides on a Super (pointless after a Burst).
- **Baseline:** L3c (no Burst).

## The arithmetic

- With a cap of 3 and a Burst price of 3, you can only Burst with a full meter, when your losing card would have been wasted anyway. So a Burst costs exactly the 3 Charge.
- **A Burst saves x cards:** 1 on a light hit, 2 on a heavy hit, 3 on a lean heavy hit. Against a Supered hit it saves 2x: 4 on a heavy, 6 on a lean heavy.
- **A Super gains x.** So 3 Charge buys about the same either way (about 2 cards on a heavy), except a Burst against a Super, which is worth double.
- **Winner first:** Supering into a full meter invites a Burst and wastes 3 Charge, so Supers should go mainly on a loser with under 3 Charge. That's the clearly bad Super the last test lacked.

## Predictions

| Measure | BW (winner first) | BL (loser first) |
|---|---|---|
| Length, even / fighters | 13–14.5 / 11.5–13 (L3c 12.5–12.9 / 11.1–11.3) | 12.5–14 / 11–12.5 |
| Supers a game | 1.0–1.4 (L3c 1.6–1.9) | 1.3–1.8 |
| Bursts a game | 0.8–1.5 | 0.8–1.5 |
| Supers into a loser who can Burst | under 15% of such chances | – |
| Bursts against a Supered hit | at least 90% when it happens (rare) | – |
| Bursts on a plain light hit | under 20% | under 25% |
| **Always Super (first chance)** | **costs 4–8 (passes)** | costs 1–3 (fails, as in L3c) |
| Never Super | costs 3–10 | costs 5–12 |
| **Never Burst** | **costs 3–8** | costs 3–8 |
| **Always Burst (whenever able)** | **costs 3–8** | costs 3–8 |
| Comebacks | 2–5 above L3c | 2–5 above L3c |
| First clash's winner wins | 54–58% | 54–58% |
| Grappler v Striker, Sound and Reader | 45–55 | 45–55 |
| Random / Thumb v Reader | 17–22 / 28–34 | similar |
| Seat | 47–53 | 47–53 |

- **Mark's test:** judged by decision value (the bot's gaps hinge on k). Each of the Super and the Burst passes if never-X costs at least 3 and always-X costs at least 3, plus clear and close calls in the bot's log.
- **Confidence:** about 55% that the Super passes all three parts under BW, and about 50% for the Burst. About 70% that BW beats BL on Mark's test.
- **Main risks:**
    - a full meter on the trailer shuts the Super down (Supers under 0.8 a game);
    - Burst makes games stall (length over 15);
    - Burst becomes a reflex whenever you're full (always-Burst costs under 3).

## Pass bars (as before)

Length 10–15; random ≤25%, Thumb ≤32%, habits ≤35% v Reader; matchup 45–55% on Sound and Reader; never-X and always-X each cost at least 3, for the Super and the Burst; comebacks at least 15%; seat 47–53%.
