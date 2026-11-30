#!/bin/sh
# Overshoot runs (30 Nov). From deck-health/: sh results/overshoot/run.sh
B="--noheal --token --momentum --overshoot --km 0.08"
E="--deck mom_even24"; F="--deck mom_even24 --fa mom_grappler24 --fb mom_striker24"
o=results/overshoot
jobs() {
echo "node sim.mjs mirror --bot reader $B $E -n 2000 > $o/reader-even.txt"
echo "node sim.mjs mirror --bot sound $B $E -n 300 > $o/sound-even.txt"
echo "node sim.mjs mirror --bot reader $B $F -n 2000 > $o/reader-gvs.txt"
echo "node sim.mjs mirror --bot sound $B $F -n 600 > $o/sound-gvs.txt"
echo "node sim.mjs ladder --ref reader --bots random,thumb,cheap,commit,onlyP,onlyB,onlyG,heavy,light $B $E -n 1000 > $o/ladder-reader-even.txt"
echo "node sim.mjs ladder --ref sound --bots cheap,commit $B $E -n 300 > $o/ladder-sound-cheap-commit.txt"
echo "node sim.mjs ladder --ref sound --bots random,thumb $B $E -n 150 > $o/ladder-sound-even.txt"
echo "node sim.mjs vs greedyblind greedy $B $E -n 1000 > $o/reading-even.txt"
echo "node sim.mjs vs reader sound $B $E -n 150 > $o/reader-v-sound.txt"
echo "node sim.mjs ladder --ref reader --bots random,thumb $B --deck mom_even24 --fa mom_grappler24 --fb mom_striker24 -n 1000 > $o/ladder-reader-gvs-g.txt"
echo "node sim.mjs ladder --ref reader --bots random,thumb $B --deck mom_even24 --fa mom_striker24 --fb mom_grappler24 -n 1000 > $o/ladder-reader-gvs-s.txt"
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
