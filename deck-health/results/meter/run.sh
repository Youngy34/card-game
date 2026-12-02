#!/bin/sh
# Meter sources on the wall track (1 Dec, late). From deck-health/: sh results/meter/run.sh
# Arms: --meter none (costs paid in health only) | loser | armour | both. Deck mcd_* (Special speed 3 +3 cost 1;
# Super speed 4 +4 cost 3). Pricing probes for decks mc/mca/mcb/mcc/mcd: probes.txt.
B="--noheal --token --wall"
o=results/meter
jobs() {
for A in none loser armour both; do
  E="--meter $A --deck mcd_even"; F="--meter $A --deck mcd_even --fa mcd_grappler --fb mcd_striker"
  echo "node sim.mjs mirror --bot reader $B $E -n 3000 > $o/$A-reader-even.txt"
  echo "node sim.mjs mirror --bot sound $B $E -n 400 > $o/$A-sound-even.txt"
  echo "node sim.mjs mirror --bot reader $B $F -n 2000 > $o/$A-reader-gvs.txt"
  echo "node sim.mjs mirror --bot sound $B $F -n 300 > $o/$A-sound-gvs.txt"
  echo "node sim.mjs ladder --ref reader --bots random,thumb,reader+nocost,reader+alwayscost,reader+mv0,reader+nowall $B $E -n 1000 > $o/$A-ladder-reader.txt"
  echo "node sim.mjs ladder --ref sound --bots random,thumb,sound+nocost $B $E -n 150 > $o/$A-ladder-sound.txt"
  echo "node sim.mjs vs reader sound $B $E -n 200 > $o/$A-reader-sound.txt"
done
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
