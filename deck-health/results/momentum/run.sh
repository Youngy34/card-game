#!/bin/sh
# Momentum track runs (30 Nov). From deck-health/: sh results/momentum/run.sh
B="--noheal --token --momentum"
E="--deck mom_even24"; F="--deck mom_even24 --fa mom_grappler24 --fb mom_striker24"
o=results/momentum
jobs() {
for T in 4 5; do
  echo "node sim.mjs mirror --bot reader $B --track $T $E -n 2000 > $o/reader-even-t$T.txt"
  echo "node sim.mjs mirror --bot sound $B --track $T $E -n 300 > $o/sound-even-t$T.txt"
  echo "node sim.mjs ladder --ref reader --bots random,thumb,cheap,commit $B --track $T $E -n 1000 > $o/ladder-reader-even-t$T.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb,cheap,commit $B --track $T $E -n 150 > $o/ladder-sound-even-t$T.txt"
done
echo "node sim.mjs mirror --bot reader $B $F -n 2000 > $o/reader-gvs-t4.txt"
echo "node sim.mjs mirror --bot sound $B $F -n 300 > $o/sound-gvs-t4.txt"
echo "node sim.mjs mirror --bot sound $B $F -n 600 --seed 11 > $o/sound-gvs-t4-extra.txt"
echo "node sim.mjs ladder --ref reader --bots onlyP,onlyB,onlyG,heavy,light $B $E -n 1000 > $o/habits-reader-even-t4.txt"
echo "node sim.mjs vs greedyblind greedy $B $E -n 1000 > $o/reading-even-t4.txt"
echo "node sim.mjs vs reader sound $B $E -n 150 > $o/reader-v-sound-t4.txt"
for side in "mom_grappler24 --fb mom_striker24" "mom_striker24 --fb mom_grappler24"; do
  tag=$(echo $side | cut -c5); echo "node sim.mjs ladder --ref reader --bots random,thumb $B --deck mom_even24 --fa $side -n 1000 > $o/ladder-reader-gvs-$tag.txt"
done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
