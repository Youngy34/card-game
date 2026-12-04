#!/bin/sh
# Deck v2 follow-ups after run-v2.sh: the Super decision now sits in paying from hand, so test it directly.
F="--noheal --token --wall --meter all --lastwinner --piles --deck v2_30 --bv 0.4"
o=results/buffs
until grep -q done $o/run-v2.log; do sleep 20; done
printf '%s\n' "node sim.mjs vs sound+superany exploit $F -n 300 > $o/v2-sound+superany-exploit.txt" "node sim.mjs vs sound+superready exploit $F -n 300 > $o/v2-sound+superready-exploit.txt" | xargs -P 2 -I{} sh -c "{}"
echo done
