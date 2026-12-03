#!/bin/sh
# Position icons and the type layer (3 Dec). From deck-health/: sh results/icons/run.sh
B="--noheal --token --wall --meter loser --lastwinner"
I="$B --deck i30_even --icons"; M="$B --deck m30_even"
o=results/icons
jobs() {
  echo "node sim.mjs vs exploit sound $I -n 300 > $o/I-exploit-sound.txt"
  for b in sound+noicon sound+nowall random thumb rtype; do echo "node sim.mjs vs $b exploit $I -n 300 > $o/I-$b-exploit.txt"; done
  for b in sound+noicon sound+nowall; do echo "node sim.mjs vs $b sound $I -n 300 > $o/I-$b-sound.txt"; done
  echo "node sim.mjs vs rtype exploit $M -n 300 > $o/M-rtype-exploit.txt"
  echo "node sim.mjs vs rtype sound $M -n 300 > $o/M-rtype-sound.txt"
}
jobs | xargs -P ${P:-2} -I{} sh -c "{}"
