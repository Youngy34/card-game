#!/bin/sh
# Burst runs (29 Nov). From deck-health/: sh results/burst/run.sh
B="--noheal --token --keep --bank loserauto --kmode threat --super 3 --chargecap 3 --burst 3"
E="--deck sta1_even24"; F="--deck sta1_even24 --fa sta1_grappler24 --fb sta1_striker24"
FG="--deck sta1_even24 --fa sta1_grappler24 --fb sta1_striker24"; FS="--deck sta1_even24 --fa sta1_striker24 --fb sta1_grappler24"
o=results/burst
jobs() {
for ord in winner loser; do
  echo "node sim.mjs mirror --bot reader $B --burstorder $ord $E --k 0.6 -n 2000 > $o/reader-even-$ord.txt"
  echo "node sim.mjs mirror --bot reader $B --burstorder $ord $F --k 0.6 -n 2000 > $o/reader-gvs-$ord.txt"
  echo "node sim.mjs mirror --bot sound $B --burstorder $ord $E --k 0.6 -n 300 > $o/sound-even-$ord.txt"
  echo "node sim.mjs mirror --bot sound $B --burstorder $ord $F --k 0.6 -n 300 > $o/sound-gvs-$ord.txt"
  for m in nosuper alwayssuper noburst alwaysburst; do
    echo "node sim.mjs vs reader+$m reader $B --burstorder $ord $E --k 0.6 -n 1000 > $o/dv-reader-even-$ord-$m.txt"
    echo "node sim.mjs vs sound+$m sound $B --burstorder $ord $E --k 0.6 -n 150 > $o/dv-sound-even-$ord-$m.txt"
  done
  echo "node sim.mjs ladder --ref reader --bots random,thumb,onlyP,onlyB,onlyG,heavy,light $B --burstorder $ord $E --k 0.6 -n 1000 > $o/ladder-reader-even-$ord.txt"
done
echo "node sim.mjs mirror --bot sound $B $F --k 0.6 -n 600 --seed 11 > $o/sound-gvs-winner-extra.txt"
for m in nosuper alwayssuper noburst alwaysburst; do
  echo "node sim.mjs vs reader+$m reader $B $FG --k 0.6 -n 1000 > $o/dv-reader-gvs-G-$m.txt"
  echo "node sim.mjs vs reader+$m reader $B $FS --k 0.6 -n 1000 > $o/dv-reader-gvs-S-$m.txt"
  echo "node sim.mjs vs sound+$m sound $B $FG --k 0.6 -n 100 > $o/dv-sound-gvs-G-$m.txt"
  echo "node sim.mjs vs sound+$m sound $B $FS --k 0.6 -n 100 > $o/dv-sound-gvs-S-$m.txt"
done
echo "node sim.mjs ladder --ref sound --bots random,thumb $B $E --k 0.6 -n 150 > $o/ladder-sound-even-winner.txt"
echo "node sim.mjs ladder --ref reader --bots random,thumb $B --deck sta1_even24 --fa sta1_grappler24 --fb sta1_striker24 --k 0.6 -n 1000 > $o/ladder-reader-gvs-g-winner.txt"
echo "node sim.mjs ladder --ref reader --bots random,thumb $B --deck sta1_even24 --fa sta1_striker24 --fb sta1_grappler24 --k 0.6 -n 1000 > $o/ladder-reader-gvs-s-winner.txt"
echo "node sim.mjs vs greedyblind greedy $B $E --k 0.6 -n 1000 > $o/reading-even-winner.txt"
for K in 0.3 1; do
  echo "node sim.mjs mirror --bot reader $B $E --k $K -n 2000 > $o/reader-even-winner-k$K.txt"
  echo "node sim.mjs mirror --bot sound $B $E --k $K -n 300 > $o/sound-even-winner-k$K.txt"
  for m in nosuper alwayssuper noburst alwaysburst; do
    echo "node sim.mjs vs reader+$m reader $B $E --k $K -n 1000 > $o/dv-reader-even-winner-$m-k$K.txt"
    echo "node sim.mjs vs sound+$m sound $B $E --k $K -n 150 > $o/dv-sound-even-winner-$m-k$K.txt"
  done
done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
