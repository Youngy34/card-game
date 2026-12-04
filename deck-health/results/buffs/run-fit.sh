#!/bin/sh
# Meter buffs (4 Dec, evening), step 3: fit bv (bots' value of a distinct buff in meter) head to head against bv 0.2.
F="--noheal --token --wall --meter all --lastwinner --piles --deck b30"
o=results/buffs
jobs() {
  echo "node sim.mjs vs sound+bv0 sound $F -n 300 > $o/fit-bv0.txt"
  echo "node sim.mjs vs sound+bv0.4 sound $F -n 300 > $o/fit-bv0.4.txt"
}
jobs | xargs -P ${P_JOBS:-2} -I{} sh -c "{}"
