#!/bin/sh
# Stagger runs (30 Nov). From deck-health/: sh results/stagger/run.sh
B="--noheal --token --momentum --overshoot --km 0.08 --tie token"
o=results/stagger
jobs() {
for A in s0 s1 s2; do
  sf=""; [ $A = s1 ] && sf="--stagger --stagcap 3"; [ $A = s2 ] && sf="--stagger"
  E="--deck draft27_even"; F="--deck draft27_even --fa draft27_grappler --fb draft27_striker"
  echo "node sim.mjs mirror --bot reader $B $sf $E -n 4000 > $o/$A-reader-even.txt"
  echo "node sim.mjs mirror --bot sound $B $sf $E -n 600 > $o/$A-sound-even.txt"
  echo "node sim.mjs mirror --bot reader $B $sf $F -n 4000 > $o/$A-reader-gvs.txt"
  echo "node sim.mjs mirror --bot sound $B $sf $F -n 600 > $o/$A-sound-gvs.txt"
  echo "node sim.mjs ladder --ref reader --bots random,thumb,cheap,commit,onlyP,onlyB,onlyG,heavy,light $B $sf $E -n 1000 > $o/$A-ladder-reader.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb,cheap $B $sf $E -n 200 > $o/$A-ladder-sound.txt"
  echo "node sim.mjs vs reader sound $B $sf $E -n 300 > $o/$A-reader-sound.txt"
done
for A in s1 s2; do
  sf="--stagger"; [ $A = s1 ] && sf="--stagger --stagcap 3"
  E="--deck draft27_even"
  echo "node sim.mjs vs reader+nostagger reader $B $sf $E -n 2000 > $o/$A-blind-reader.txt"
  echo "node sim.mjs vs sound+nostagger sound $B $sf $E -n 300 > $o/$A-blind-sound.txt"
  echo "node sim.mjs vs reader+nostagger sound $B $sf $E -n 300 > $o/$A-blindreader-sound.txt"
  echo "node sim.mjs ladder --ref reader --bots reader+throwload,reader+armourload,thumb+throwload,thumb+armourload $B $sf $E -n 2000 > $o/$A-habits-reader.txt"
  echo "node sim.mjs ladder --ref sound --bots reader+throwload,reader+armourload $B $sf $E -n 300 > $o/$A-habits-sound.txt"
done
for SV in 0.3 0.9; do
  echo "node sim.mjs mirror --bot reader $B --stagger --stagcap 3 --sv $SV --deck draft27_even -n 4000 > $o/s1-reader-even-sv$SV.txt"
done
}
jobs | xargs -P ${P:-4} -I{} sh -c "{}"
