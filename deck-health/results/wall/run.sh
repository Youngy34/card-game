#!/bin/sh
# Wall track runs (1 Dec). From deck-health/: sh results/wall/run.sh
B="--noheal --token --wall"
o=results/wall
jobs() {
for A in w wa wo; do
  case $A in w) sf="";; wa) sf="--plus G:1";; wo) sf="--wallcash owner";; esac
  E="--deck nc_even"; F="--deck nc_even --fa nc_grappler --fb nc_striker"
  echo "node sim.mjs mirror --bot reader $B $sf $E -n 4000 > $o/$A-reader-even.txt"
  echo "node sim.mjs mirror --bot sound $B $sf $E -n 600 > $o/$A-sound-even.txt"
  echo "node sim.mjs mirror --bot reader $B $sf $F -n 4000 > $o/$A-reader-gvs.txt"
  echo "node sim.mjs mirror --bot sound $B $sf $F -n 400 > $o/$A-sound-gvs.txt"
  echo "node sim.mjs ladder --ref reader --bots random,thumb,onlyP,onlyB,onlyG,heavy,light $B $sf $E -n 1000 > $o/$A-ladder-reader.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb $B $sf $E -n 200 > $o/$A-ladder-sound.txt"
  echo "node sim.mjs vs reader sound $B $sf $E -n 300 > $o/$A-reader-sound.txt"
  echo "node sim.mjs vs reader+nowall reader $B $sf $E -n 2000 > $o/$A-blind-reader.txt"
  echo "node sim.mjs vs sound+nowall sound $B $sf $E -n 300 > $o/$A-blind-sound.txt"
  echo "node sim.mjs ladder --ref reader --bots reader+throwcorner,reader+strikepress $B $sf $E -n 2000 > $o/$A-habits-reader.txt"
done
for KW in 0 0.08; do echo "node sim.mjs mirror --bot reader $B --kw $KW --deck nc_even -n 4000 > $o/w-reader-even-kw$KW.txt"; done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
