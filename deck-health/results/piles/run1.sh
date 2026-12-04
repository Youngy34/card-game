#!/bin/sh
# Phase 1 (4 Dec): the pile rule alone at 30 cards, against the control. From deck-health/.
C="--noheal --token --wall --meter loser --lastwinner --deck m30_even"
P="$C --piles"
o=results/piles
jobs() {
  echo "node sim.mjs vs sound sound $C -n 300 > $o/C30-mirror.txt"
  echo "node sim.mjs vs sound sound $P -n 300 > $o/P30-mirror.txt"
  echo "node sim.mjs vs exploit sound $P -n 300 > $o/P30-exploit-sound.txt"
  for b in random thumb sound+alwayscost sound+nocost; do echo "node sim.mjs vs $b exploit $P -n 300 > $o/P30-$b-exploit.txt"; done
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
