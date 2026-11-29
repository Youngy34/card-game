#!/bin/sh
# Automatic loser Charge runs (29 Nov). From deck-health/: sh results/loser-charge/run.sh
B="--noheal --token --keep --bank loserauto --kmode threat"
E="--deck sta1_even24"; F="--deck sta1_even24 --fa sta1_grappler24 --fb sta1_striker24"
E18="--deck sta1_even18"; F18="--deck sta1_even18 --fa sta1_grappler --fb sta1_striker"
L0="--super 0 --chargecap 0"; L2="--super 2"; L3="--super 3"; L3c="--super 3 --chargecap 3"; L2c="--super 2 --chargecap 2"
o=results/loser-charge
jobs() {
for arm in L0 L2 L3 L3c L2c; do eval a=\$$arm
  echo "node sim.mjs mirror --bot reader $B $E $a --k 0.6 -n 2000 > $o/reader-even-$arm.txt"
  echo "node sim.mjs mirror --bot reader $B $F $a --k 0.6 -n 2000 > $o/reader-gvs-$arm.txt"
  echo "node sim.mjs mirror --bot sound $B $E $a --k 0.6 -n 300 > $o/sound-even-$arm.txt"
  echo "node sim.mjs mirror --bot sound $B $F $a --k 0.6 -n 300 > $o/sound-gvs-$arm.txt"
done
echo "node sim.mjs mirror --bot reader $B $E18 $L3c --k 0.6 -n 2000 > $o/reader-even18-L3c.txt"
echo "node sim.mjs mirror --bot reader $B $F18 $L3c --k 0.6 -n 2000 > $o/reader-gvs18-L3c.txt"
echo "node sim.mjs mirror --bot sound $B $E18 $L3c --k 0.6 -n 300 > $o/sound-even18-L3c.txt"
for arm in L2 L3 L3c L2c; do eval a=\$$arm
  for m in nosuper alwayssuper; do
    echo "node sim.mjs vs reader+$m reader $B $E $a --k 0.6 -n 1000 > $o/dv-reader-even-$arm-$m.txt"
    echo "node sim.mjs vs sound+$m sound $B $E $a --k 0.6 -n 150 > $o/dv-sound-even-$arm-$m.txt"
  done
done
for m in nosuper alwayssuper; do
  echo "node sim.mjs vs reader+$m reader $B --deck sta1_even24 --fa sta1_grappler24 --fb sta1_striker24 $L3c --k 0.6 -n 1000 > $o/dv-reader-gvs-G-L3c-$m.txt"
  echo "node sim.mjs vs reader+$m reader $B --deck sta1_even24 --fa sta1_striker24 --fb sta1_grappler24 $L3c --k 0.6 -n 1000 > $o/dv-reader-gvs-S-L3c-$m.txt"
  echo "node sim.mjs vs sound+$m sound $B --deck sta1_even24 --fa sta1_grappler24 --fb sta1_striker24 $L3c --k 0.6 -n 100 > $o/dv-sound-gvs-G-L3c-$m.txt"
  echo "node sim.mjs vs sound+$m sound $B --deck sta1_even24 --fa sta1_striker24 --fb sta1_grappler24 $L3c --k 0.6 -n 100 > $o/dv-sound-gvs-S-L3c-$m.txt"
done
for arm in L0 L2 L3c; do eval a=\$$arm
  echo "node sim.mjs ladder --ref reader --bots random,thumb,onlyP,onlyB,onlyG,heavy,light $B $E $a --k 0.6 -n 1000 > $o/ladder-reader-even-$arm.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb $B $E $a --k 0.6 -n 150 > $o/ladder-sound-even-$arm.txt"
  echo "node sim.mjs vs greedyblind greedy $B $E $a --k 0.6 -n 1000 > $o/reading-even-$arm.txt"
done
for side in "sta1_grappler24 --fb sta1_striker24" "sta1_striker24 --fb sta1_grappler24"; do
  tag=$(echo $side | cut -c6); echo "node sim.mjs ladder --ref reader --bots random,thumb $B --deck sta1_even24 --fa $side $L3c --k 0.6 -n 1000 > $o/ladder-reader-gvs-$tag-L3c.txt"
done
for K in 0.3 1; do
  echo "node sim.mjs mirror --bot reader $B $E $L3c --k $K -n 2000 > $o/reader-even-L3c-k$K.txt"
  echo "node sim.mjs mirror --bot reader $B $F $L3c --k $K -n 2000 > $o/reader-gvs-L3c-k$K.txt"
  echo "node sim.mjs mirror --bot sound $B $E $L3c --k $K -n 300 > $o/sound-even-L3c-k$K.txt"
  for m in nosuper alwayssuper; do
    echo "node sim.mjs vs reader+$m reader $B $E $L3c --k $K -n 1000 > $o/dv-reader-even-L3c-$m-k$K.txt"
    echo "node sim.mjs vs sound+$m sound $B $E $L3c --k $K -n 150 > $o/dv-sound-even-L3c-$m-k$K.txt"
  done
done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
