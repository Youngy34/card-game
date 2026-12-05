#!/bin/sh
# Positional buffs (5 Dec), phase 2: per arm the Sound mirror, the exploiter ladder and three per-card runs; arm C
# (mirror + random, Thumb, +nobuff). From deck-health/. BV_Z1 / BV_Z2: the fitted bv; ZSH_*: marker shares (|0|,|1|,|2|)
# from the smoke tests, for +nowall's averages. Skips runs whose output file is already there (restart after a stop).
B="--noheal --token --wall --meter all --lastwinner --piles --deck v21c_30"
o=results/zones
bvof() { case $1 in Z1) echo ${BV_Z1:-0.4};; Z2) echo ${BV_Z2:-0.4};; *) echo 0.4;; esac; }
zshof() { case $1 in Z1) echo 0.438,0.362,0.2;; Z2) echo 0.433,0.375,0.193;; *) echo 0.446,0.369,0.185;; esac; }
jobs() {
  for a in Z1 Z2 Z0; do
    F="$B --bv $(bvof $a) --zb $a --zsh $(zshof $a)"
    [ $a != Z0 ] && echo "node sim.mjs vs sound+nowall exploit $F -n 300 > $o/$a-sound+nowall-exploit.txt"
    echo "node sim.mjs vs sound sound $F -n 300 > $o/$a-mirror.txt"
    for b in sound+nometer sound+nobuff random thumb reader; do echo "node sim.mjs vs $b exploit $F -n 300 > $o/$a-$b-exploit.txt"; done
    echo "node sim.mjs vs exploit sound $F -n 300 > $o/$a-exploit-sound.txt"
    for k in jab brace clinch; do echo "node sim.mjs vs sound sound $F --fb v21c_30_plain_$k -n 300 > $o/$a-card-$k.txt"; done
  done
  F="$B --bv 0.4 --zb C"
  echo "node sim.mjs vs sound sound $F -n 300 > $o/C-mirror.txt"
  for b in random thumb sound+nobuff; do echo "node sim.mjs vs $b exploit $F -n 300 > $o/C-$b-exploit.txt"; done
}
jobs | while read -r l; do f=$(echo "$l" | sed "s/.*> //"); [ -s "$f" ] || echo "$l"; done | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
echo done
