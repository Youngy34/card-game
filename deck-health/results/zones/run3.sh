#!/bin/sh
# No universal type uses (6 Dec): arm N (no track, no Throw bonus; Grip = Throw wins remove +1) in full, plus the
# rungs and per-card runs arm C lacked on 5 December. From deck-health/. Skips finished runs.
F="--noheal --token --wall --meter all --lastwinner --piles --deck v21c_30 --bv 0.4"
o=results/zones
jobs() {
  echo "node sim.mjs vs sound sound $F --zb N -n 300 > $o/N-mirror.txt"
  for b in random thumb reader sound+nobuff sound+nometer; do echo "node sim.mjs vs $b exploit $F --zb N -n 300 > $o/N-$b-exploit.txt"; done
  echo "node sim.mjs vs exploit sound $F --zb N -n 300 > $o/N-exploit-sound.txt"
  for k in jab brace clinch; do echo "node sim.mjs vs sound sound $F --zb N --fb v21c_30_plain_$k -n 300 > $o/N-card-$k.txt"; done
  for b in reader sound+nometer; do echo "node sim.mjs vs $b exploit $F --zb C -n 300 > $o/C-$b-exploit.txt"; done
  echo "node sim.mjs vs exploit sound $F --zb C -n 300 > $o/C-exploit-sound.txt"
  for k in jab brace clinch; do echo "node sim.mjs vs sound sound $F --zb C --fb v21c_30_plain_$k -n 300 > $o/C-card-$k.txt"; done
}
jobs | while read -r l; do f=$(echo "$l" | sed "s/.*> //"); [ -s "$f" ] || echo "$l"; done | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
