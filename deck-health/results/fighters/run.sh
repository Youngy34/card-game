#!/bin/sh
# Combo and Grappler fighters (7 Dec) on arm N. From deck-health/. 600 games a pair (-n 300 a seat). Skips finished runs.
# Prefixes: C = Combo mirror, G = Grappler mirror, CG = Combo (side A) v Grappler, GC = Grappler (side A) v Combo.
F="--noheal --token --wall --meter all --lastwinner --piles --bv 0.4 --zb N"
o=results/fighters
CG="--deck combo --fa combo --fb grappler"; GC="--deck grappler --fa grappler --fb combo"
jobs() {
  # 1-2. matchups and the test deck
  echo "node sim.mjs vs sound sound $F --deck combo -n 300 > $o/C-mirror.txt"
  echo "node sim.mjs vs sound sound $F --deck grappler -n 300 > $o/G-mirror.txt"
  echo "node sim.mjs vs sound sound $F $CG -n 300 > $o/CG-sound-sound.txt"
  echo "node sim.mjs vs sound sound $F --deck combo --fa combo --fb v21c_30 -n 300 > $o/Cv21-sound-sound.txt"
  echo "node sim.mjs vs sound sound $F --deck grappler --fa grappler --fb v21c_30 -n 300 > $o/Gv21-sound-sound.txt"
  # 3. skill ladder
  for b in random thumb reader; do
    echo "node sim.mjs vs $b exploit $F --deck combo -n 300 > $o/C-$b-exploit.txt"
    echo "node sim.mjs vs $b exploit $F --deck grappler -n 300 > $o/G-$b-exploit.txt"
    echo "node sim.mjs vs $b exploit $F $CG -n 300 > $o/CG-$b-exploit.txt"
    echo "node sim.mjs vs $b exploit $F $GC -n 300 > $o/GC-$b-exploit.txt"
  done
  echo "node sim.mjs vs exploit sound $F --deck combo -n 300 > $o/C-exploit-sound.txt"
  echo "node sim.mjs vs exploit sound $F --deck grappler -n 300 > $o/G-exploit-sound.txt"
  echo "node sim.mjs vs exploit sound $F $CG -n 300 > $o/CG-exploit-sound.txt"
  echo "node sim.mjs vs exploit sound $F $GC -n 300 > $o/GC-exploit-sound.txt"
  # 4. ignore the mechanic
  echo "node sim.mjs vs sound+nolinks exploit $F --deck combo -n 300 > $o/C-sound+nolinks-exploit.txt"
  echo "node sim.mjs vs sound+nokd exploit $F --deck grappler -n 300 > $o/G-sound+nokd-exploit.txt"
  echo "node sim.mjs vs sound+nolinks exploit $F $CG -n 300 > $o/CG-sound+nolinks-exploit.txt"
  echo "node sim.mjs vs sound+nokd exploit $F $GC -n 300 > $o/GC-sound+nokd-exploit.txt"
  # 5. habits
  echo "node sim.mjs vs sound+alwayscash exploit $F --deck combo -n 300 > $o/C-sound+alwayscash-exploit.txt"
  echo "node sim.mjs vs sound+superany exploit $F --deck combo -n 300 > $o/C-sound+superany-exploit.txt"
  echo "node sim.mjs vs sound+kdgrab exploit $F --deck grappler -n 300 > $o/G-sound+kdgrab-exploit.txt"
  echo "node sim.mjs vs sound+superany exploit $F --deck grappler -n 300 > $o/G-sound+superany-exploit.txt"
  # 6. per card: the full deck (A) v the deck with one card plain (B); and each plain deck in Combo v Grappler
  for k in quickslash flurry enrage bigswing spinningedge backstab divebomb acrobatics uppercut; do
    echo "node sim.mjs vs sound sound $F --deck combo --fa combo --fb combo_plain_$k -n 300 > $o/card-C-$k.txt"
    echo "node sim.mjs vs sound sound $F --deck combo --fa combo_plain_$k --fb grappler -n 300 > $o/cardCG-C-$k.txt"
  done
  for k in suplex piledriver commandgrab giantswing bodysplash lariat thickskin ironcharge; do
    echo "node sim.mjs vs sound sound $F --deck grappler --fa grappler --fb grappler_plain_$k -n 300 > $o/card-G-$k.txt"
    echo "node sim.mjs vs sound sound $F --deck combo --fa combo --fb grappler_plain_$k -n 300 > $o/cardCG-G-$k.txt"
  done
}
jobs | while read -r l; do f=$(echo "$l" | sed "s/.*> //"); [ -s "$f" ] || echo "$l"; done | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
