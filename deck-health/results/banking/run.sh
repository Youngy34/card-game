#!/bin/sh
# Banking + Super runs (29 Nov). Usage: sh results/banking/run.sh  (from deck-health/)
B="--noheal --token --keep"
F="--fa sta1_grappler --fb sta1_striker"
E="--deck sta1_even18"
A0="--bank none --super 0"; A1="--bank winner --super 2"; A2="--bank both --super 2"; A3="--bank both --super 3"; C2="--bank both --super 2 --supercap 2"
o=results/banking
jobs() {
for K in 1; do
for arm in A0 A1 A2 A3; do eval a=\$$arm
  echo "node sim.mjs mirror --bot reader $B $E $a --k $K -n 1000 > $o/reader-even-$arm-k$K.txt"
  echo "node sim.mjs mirror --bot sound $B $E $a --k $K -n 300 > $o/sound-even-$arm-k$K.txt"
done
for arm in A0 A1 A2 A3 C2; do eval a=\$$arm
  echo "node sim.mjs mirror --bot reader $B $E $F $a --k $K -n 1000 > $o/reader-gvs-$arm-k$K.txt"
  echo "node sim.mjs mirror --bot sound $B $E $F $a --k $K -n 300 > $o/sound-gvs-$arm-k$K.txt"
done
done
# decision value against Reader and Sound
for arm in A1 A2 A3; do eval a=\$$arm
  for m in nobank alwaysbank nosuper alwayssuper; do
    echo "node sim.mjs vs reader+$m reader $B $E $a --k 1 -n 500 > $o/dv-reader-even-$arm-$m.txt"
    echo "node sim.mjs vs reader+$m reader $B --fa sta1_grappler --fb sta1_striker $a --k 1 -n 500 > $o/dv-reader-gvs-G-$arm-$m.txt"
    echo "node sim.mjs vs reader+$m reader $B --fa sta1_striker --fb sta1_grappler $a --k 1 -n 500 > $o/dv-reader-gvs-S-$arm-$m.txt"
  done
done
for arm in A1 A2; do eval a=\$$arm
  for m in nobank alwaysbank nosuper alwayssuper; do
    echo "node sim.mjs vs sound+$m sound $B $E $a --k 1 -n 150 > $o/dv-sound-even-$arm-$m.txt"
  done
done
# skill ladder and habits
for arm in A0 A1 A2 A3; do eval a=\$$arm
  echo "node sim.mjs ladder --ref reader --bots random,thumb,onlyP,onlyB,onlyG,heavy,light $B $E $a --k 1 -n 500 > $o/ladder-reader-even-$arm.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb $B $E $a --k 1 -n 150 > $o/ladder-sound-even-$arm.txt"
  echo "node sim.mjs vs greedyblind greedy $B $E $a --k 1 -n 500 > $o/reading-even-$arm.txt"
done
for arm in A0 A2; do eval a=\$$arm
  for side in "sta1_grappler --fb sta1_striker" "sta1_striker --fb sta1_grappler"; do
    tag=$(echo $side | cut -c6); echo "node sim.mjs ladder --ref reader --bots random,thumb $B --fa $side $a --k 1 -n 500 > $o/ladder-reader-gvs-$tag-$arm.txt"
  done
done
# k checks: Reader mirrors and decision value at k = 0.4, 0.75, 1.25
for K in 0.4 0.75 1.25; do
  for arm in A1 A2; do eval a=\$$arm
    echo "node sim.mjs mirror --bot reader $B $E $a --k $K -n 1000 > $o/reader-even-$arm-k$K.txt"
    echo "node sim.mjs mirror --bot reader $B $E $F $a --k $K -n 1000 > $o/reader-gvs-$arm-k$K.txt"
    for m in nobank alwaysbank nosuper alwayssuper; do
      echo "node sim.mjs vs reader+$m reader $B $E $a --k $K -n 500 > $o/dv-reader-even-$arm-$m-k$K.txt"
    done
  done
done
}
jobs | xargs -P ${P:-8} -I{} sh -c "{}"
