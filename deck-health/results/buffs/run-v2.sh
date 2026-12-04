#!/bin/sh
# Deck v2 (4 Dec, night). From deck-health/. Fit bv (0.2 and 0.6 against 0.4; keep 0.4 unless one wins by more than
# the noise), then the mirror, the exploiter ladder and the per-card runs with the kept value.
B="--noheal --token --wall --meter all --lastwinner --piles --deck v2_30"
o=results/buffs
printf '%s\n' "node sim.mjs vs sound+bv0.2 sound $B --bv 0.4 -n 300 > $o/v2-fit-bv0.2.txt" "node sim.mjs vs sound+bv0.6 sound $B --bv 0.4 -n 300 > $o/v2-fit-bv0.6.txt" | xargs -P 2 -I{} sh -c "{}"
bv=0.4
for x in 0.2 0.6; do w=$(grep -o 'wins [0-9.]*%' $o/v2-fit-bv$x.txt | grep -o '[0-9.]*'); if [ $(echo "$w > 54" | bc) = 1 ]; then bv=$x; fi; done
echo "bv $bv"
F="$B --bv $bv"
jobs() {
  echo "node sim.mjs vs sound sound $F -n 300 > $o/v2-mirror.txt"
  echo "node sim.mjs vs exploit sound $F -n 300 > $o/v2-exploit-sound.txt"
  for b in sound+nobuff sound+nometer sound+alwayssup sound+nocost sound+alwayscost random thumb reader; do echo "node sim.mjs vs $b exploit $F -n 300 > $o/v2-$b-exploit.txt"; done
  for k in jab brace clinch rush cgrab counter; do echo "node sim.mjs vs sound sound $F --fb v2_30_plain_$k -n 300 > $o/v2-card-$k.txt"; done
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
