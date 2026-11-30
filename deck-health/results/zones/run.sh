#!/bin/sh
# Track zones runs (30 Nov). From deck-health/: sh results/zones/run.sh
B="--noheal --token --momentum --overshoot --km 0.08 --tie token"
o=results/zones
jobs() {
for Z in z0 z1; do
  zf=""; [ $Z = z1 ] && zf="--zones"
  for D in draft draft27; do
    E="--deck ${D}_even"; F="--deck ${D}_even --fa ${D}_grappler --fb ${D}_striker"
    echo "node sim.mjs mirror --bot reader $B $zf $E -n 2000 > $o/$Z-$D-reader-even.txt"
    echo "node sim.mjs mirror --bot sound $B $zf $E -n 300 > $o/$Z-$D-sound-even.txt"
    echo "node sim.mjs ladder --ref reader --bots random,thumb,cheap,commit,onlyP,onlyB,onlyG,heavy,light $B $zf $E -n 1000 > $o/$Z-$D-ladder-reader.txt"
    echo "node sim.mjs ladder --ref sound --bots random,thumb,cheap $B $zf $E -n 200 > $o/$Z-$D-ladder-sound.txt"
    echo "node sim.mjs mirror --bot reader $B $zf $F -n 2000 > $o/$Z-$D-reader-gvs.txt"
    echo "node sim.mjs mirror --bot sound $B $zf $F -n 600 > $o/$Z-$D-sound-gvs.txt"
  done
  echo "node sim.mjs vs greedyblind greedy $B $zf --deck draft27_even -n 1000 > $o/$Z-draft27-reading.txt"
done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
