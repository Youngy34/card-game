#!/bin/sh
# Track zones follow-up (30 Nov): what is knowing the zones worth? From deck-health/: sh results/zones/run2.sh
B="--noheal --token --momentum --overshoot --km 0.08 --tie token --zones"
o=results/zones
jobs() {
for D in draft draft27; do
  echo "node sim.mjs vs sound+nozones sound $B --deck ${D}_even -n 300 > $o/z1-$D-nozones-sound.txt"
  echo "node sim.mjs vs reader+nozones reader $B --deck ${D}_even -n 1000 > $o/z1-$D-nozones-reader.txt"
  echo "node sim.mjs vs reader+nozones sound $B --deck ${D}_even -n 300 > $o/z1-$D-nozonesreader-sound.txt"
  echo "node sim.mjs vs reader sound $B --deck ${D}_even -n 300 > $o/z1-$D-reader-sound.txt"
  echo "node sim.mjs vs reader sound --noheal --token --momentum --overshoot --km 0.08 --tie token --deck ${D}_even -n 300 > $o/z0-$D-reader-sound.txt"
done
echo "node sim.mjs mirror --bot reader $B --deck draft_even -n 2000 > $o/z1-draft-reader-even.txt"
}
jobs | xargs -P 2 -I{} sh -c "{}"
