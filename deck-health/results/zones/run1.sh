#!/bin/sh
# Positional buffs (5 Dec), phase 1: smoke (40 games, Sound mirror) per arm; the baseline (+nowall v the exploiter on
# Z0); bv fit for Z1 and Z2 (0.6 and 0.8 against 0.4). From deck-health/.
F="--noheal --token --wall --meter all --lastwinner --piles --deck v21c_30 --bv 0.4"
o=results/zones
jobs() {
  for a in Z0 Z1 Z2 C; do echo "node sim.mjs vs sound sound $F --zb $a -n 20 > $o/smoke-$a.txt"; done
  echo "node sim.mjs vs sound+nowall exploit $F --zb Z0 -n 300 > $o/Z0-sound+nowall-exploit.txt"
  for a in Z1 Z2; do for b in 0.6 0.8; do echo "node sim.mjs vs sound+bv$b sound $F --zb $a -n 300 > $o/fit-$a-bv$b.txt"; done; done
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
