#!/bin/sh
# Meter buffs (4 Dec, evening): follow-ups after run.sh. nobuff again (seed 2) because the first run sat on the bar;
# bv0 against the exploiter; alwayssup (always a Super when covered) to separate Super timing from blind cost-1 plays.
F="--noheal --token --wall --meter all --lastwinner --piles --deck b30 --bv 0.4"
o=results/buffs
until grep -q done $o/run.log; do sleep 20; done
jobs() {
  echo "node sim.mjs vs sound+nobuff exploit $F -n 300 --seed 2 > $o/B-sound+nobuff-exploit-s2.txt"
  echo "node sim.mjs vs sound+bv0 exploit $F -n 300 > $o/B-sound+bv0-exploit.txt"
  echo "node sim.mjs vs sound+alwayssup exploit $F -n 300 > $o/B-sound+alwayssup-exploit.txt"
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
