#!/bin/sh
# Deck v2.1 check run (4 Dec, late). From deck-health/. bv 0.4 (as fitted for v2).
F="--noheal --token --wall --meter all --lastwinner --piles --deck v21_30 --bv 0.4"
o=results/buffs
jobs() {
  echo "node sim.mjs vs sound sound $F -n 300 > $o/v21-mirror.txt"
  echo "node sim.mjs vs exploit sound $F -n 300 > $o/v21-exploit-sound.txt"
  for b in sound+nobuff sound+nometer sound+superany sound+superready sound+nocost sound+alwayscost random thumb reader; do echo "node sim.mjs vs $b exploit $F -n 300 > $o/v21-$b-exploit.txt"; done
  for k in jab brace clinch rush cgrab counter; do echo "node sim.mjs vs sound sound $F --fb v21_30_plain_$k -n 300 > $o/v21-card-$k.txt"; done
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
