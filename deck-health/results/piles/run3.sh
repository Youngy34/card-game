#!/bin/sh
# Phase 3 (4 Dec): set-ups on 27-card decks (piles rule), two prices; bots' set-up value su 0.3 (fit runs: fit-*.txt).
B="--noheal --token --wall --meter loser --lastwinner --piles"
o=results/piles
jobs() {
  echo "node sim.mjs vs exploit sound $B --deck m27_even -n 300 > $o/P27-exploit-sound.txt"
  echo "node sim.mjs vs random exploit $B --deck m27_even -n 300 > $o/P27-random-exploit.txt"
  echo "node sim.mjs vs thumb exploit $B --deck m27_even -n 300 > $o/P27-thumb-exploit.txt"
  for r in 2 3; do
    D="$B --deck s27_${r}_even"
    echo "node sim.mjs vs sound sound $D -n 300 > $o/S27_$r-mirror.txt"
    echo "node sim.mjs vs exploit sound $D -n 300 > $o/S27_$r-exploit-sound.txt"
    for b in sound+nosetup sound+alwayssetup random thumb; do echo "node sim.mjs vs $b exploit $D -n 300 > $o/S27_$r-$b-exploit.txt"; done
  done
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
