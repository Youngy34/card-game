#!/bin/sh
# Stagger follow-up (1 Dec): build / cash / recover (grey) v combo. From deck-health/: sh results/stagger/run2.sh
B="--noheal --token --momentum --overshoot --km 0.08 --tie token"
o=results/stagger
jobs() {
for A in g g1 c; do
  case $A in g) sf="--stagger --stagmode grey";; g1) sf="--stagger --stagmode grey --strikeplus 1";; c) sf="--stagger --stagmode combo";; esac
  E="--deck draft27_even"; F="--deck draft27_even --fa draft27_grappler --fb draft27_striker"
  echo "node sim.mjs mirror --bot reader $B $sf $E -n 4000 > $o/$A-reader-even.txt"
  echo "node sim.mjs mirror --bot sound $B $sf $E -n 600 > $o/$A-sound-even.txt"
  echo "node sim.mjs mirror --bot reader $B $sf $F -n 4000 > $o/$A-reader-gvs.txt"
  echo "node sim.mjs mirror --bot sound $B $sf $F -n 400 > $o/$A-sound-gvs.txt"
  echo "node sim.mjs ladder --ref reader --bots random,thumb,cheap,commit,onlyP,onlyB,onlyG,heavy,light $B $sf $E -n 1000 > $o/$A-ladder-reader.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb,cheap $B $sf $E -n 200 > $o/$A-ladder-sound.txt"
  echo "node sim.mjs vs reader sound $B $sf $E -n 300 > $o/$A-reader-sound.txt"
  echo "node sim.mjs vs reader+nostagger reader $B $sf $E -n 2000 > $o/$A-blind-reader.txt"
  echo "node sim.mjs vs sound+nostagger sound $B $sf $E -n 300 > $o/$A-blind-sound.txt"
  echo "node sim.mjs ladder --ref reader --bots reader+throwload,reader+armourload $B $sf $E -n 2000 > $o/$A-habits-reader.txt"
done
for SV in 0.3 0.9; do echo "node sim.mjs mirror --bot reader $B --stagger --stagmode grey --strikeplus 1 --sv $SV --deck draft27_even -n 4000 > $o/g1-reader-even-sv$SV.txt"; done
for SV in 0.2 0.6; do echo "node sim.mjs mirror --bot reader $B --stagger --stagmode combo --sv $SV --deck draft27_even -n 4000 > $o/c-reader-even-sv$SV.txt"; done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
