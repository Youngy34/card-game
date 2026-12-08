#!/bin/sh
# Probes after the main runs (7 Dec): how much of the Grappler's edge is Knockdown, and the brief's two Combo dials, one
# at a time (d1: Uppercut x3, Big Swing x1; d2: Quick Slash and Acrobatics +2 hit at speed 3; d3: calibration, every +1 card at +2). From deck-health/.
F="--noheal --token --wall --meter all --lastwinner --piles --bv 0.4 --zb N"
o=results/fighters/probes
mkdir -p $o
jobs() {
  echo "node sim.mjs vs sound sound $F --deck combo --fa combo --fb grappler_nokd -n 300 > $o/CG-nokd-rule.txt"
  for d in d1 d2 d3; do
    echo "node sim.mjs vs sound sound $F --deck combo --fa combo_$d --fb grappler -n 300 > $o/CG-$d.txt"
    echo "node sim.mjs vs sound sound $F --deck combo --fa combo_$d --fb v21c_30 -n 300 > $o/Cv21-$d.txt"
  done
}
jobs | while read -r l; do f=$(echo "$l" | sed "s/.*> //"); [ -s "$f" ] || echo "$l"; done | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
