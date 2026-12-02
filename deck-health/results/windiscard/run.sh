#!/bin/sh
# Winner discards (2 Dec). From deck-health/: sh results/windiscard/run.sh
# Arms: C current (winner takes the card back; 30 cards) | D0 winner discards (36 cards, length-matched)
# | D1 winner discards, every hit +1 (39 cards, length-matched). All: wall track, costed cards, loser-only meter,
# both out = the last clash's winner wins.
B="--noheal --token --wall --meter loser --lastwinner"
o=results/windiscard
jobs() {
for A in C D0 D1; do
  case $A in C) X="--deck m30_even"; N=30;; D0) X="--windiscard --deck m36_even"; N=36;; D1) X="--windiscard --hitplus 1 --deck m39_even"; N=39;; esac
  F="$X --fa m${N}_grappler --fb m${N}_striker"
  echo "node sim.mjs mirror --bot reader $B $X -n 3000 > $o/$A-reader-even.txt"
  echo "node sim.mjs mirror --bot sound $B $X -n 400 > $o/$A-sound-even.txt"
  echo "node sim.mjs mirror --bot reader $B $F -n 2000 > $o/$A-reader-gvs.txt"
  echo "node sim.mjs mirror --bot sound $B $F -n 300 > $o/$A-sound-gvs.txt"
  echo "node sim.mjs ladder --ref reader --bots random,thumb,reader+nocost,reader+alwayscost,reader+noknown $B $X -n 1000 > $o/$A-ladder-reader.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb,sound+nocost $B $X -n 150 > $o/$A-ladder-sound.txt"
  echo "node sim.mjs vs reader sound $B $X -n 200 > $o/$A-reader-sound.txt"
done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
