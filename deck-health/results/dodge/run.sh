#!/bin/sh
# Dodge (2 Dec). From deck-health/: sh results/dodge/run.sh
# Arms: C (no Dodge, 30) | DG30 (3 Dodges replace a Jab a type, 30) | DG33 (3 Dodges added, 33).
B="--noheal --token --wall --meter loser --lastwinner"
o=results/dodge
jobs() {
for A in C DG30 DG33; do
  case $A in C) N=m30;; DG30) N=dg30;; DG33) N=dg33;; esac
  X="--deck ${N}_even"; F="$X --fa ${N}_grappler --fb ${N}_striker"
  echo "node sim.mjs mirror --bot reader $B $X -n 3000 > $o/$A-reader-even.txt"
  echo "node sim.mjs mirror --bot sound $B $X -n 400 > $o/$A-sound-even.txt"
  echo "node sim.mjs mirror --bot reader $B $F -n 2000 > $o/$A-reader-gvs.txt"
  echo "node sim.mjs mirror --bot sound $B $F -n 300 > $o/$A-sound-gvs.txt"
  if [ $A = C ]; then
    echo "node sim.mjs ladder --ref reader --bots random,thumb $B $X -n 1000 > $o/$A-ladder-reader.txt"
    echo "node sim.mjs ladder --ref sound --bots random,thumb $B $X -n 150 > $o/$A-ladder-sound.txt"
  else
    echo "node sim.mjs ladder --ref reader --bots random,thumb,reader+nododge,reader+dodge3,reader+dodgeany $B $X -n 1000 > $o/$A-ladder-reader.txt"
    echo "node sim.mjs ladder --ref sound --bots random,thumb $B $X -n 150 > $o/$A-ladder-sound.txt"
    echo "node sim.mjs ladder --ref sound --bots sound+nododge,sound+dodgeany $B $X -n 200 > $o/$A-ladder-sound-habits1.txt"
    echo "node sim.mjs ladder --ref sound --bots sound+dodge3,sound+dodgecorner $B $X -n 200 > $o/$A-ladder-sound-habits2.txt"
    echo "node sim.mjs mirror --bot sound $B --fa ${N}_even --fb m30_even -n 400 > $o/$A-v-plain-sound.txt"
    echo "node sim.mjs mirror --bot reader $B --fa ${N}_even --fb m30_even -n 2000 > $o/$A-v-plain-reader.txt"
  fi
done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
