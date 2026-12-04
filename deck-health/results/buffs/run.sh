#!/bin/sh
# Meter buffs (4 Dec, evening), steps 4-7, with bv 0.4 (fit: run-fit.sh; 0.6 checked here). From deck-health/.
F="--noheal --token --wall --meter all --lastwinner --piles --deck b30 --bv 0.4"
REF="--noheal --token --wall --meter loser --lastwinner --piles --deck m30_even"
o=results/buffs
jobs() {
  echo "node sim.mjs vs sound+bv0.6 sound $F -n 300 > $o/fit-bv0.6-v-0.4.txt"
  echo "node sim.mjs vs sound sound $REF -n 300 > $o/ref-mirror.txt"
  echo "node sim.mjs vs sound sound $F -n 300 > $o/B-mirror.txt"
  echo "node sim.mjs vs exploit sound $F -n 300 > $o/B-exploit-sound.txt"
  for b in sound+nobuff sound+nocost sound+alwayscost random thumb reader; do echo "node sim.mjs vs $b exploit $F -n 300 > $o/B-$b-exploit.txt"; done
  for k in brace hiptoss clinch cgrab rush haymaker suplex bulwark jab straight parry counter; do echo "node sim.mjs vs sound sound $F --fb b30_plain_$k -n 300 > $o/card-$k.txt"; done
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
