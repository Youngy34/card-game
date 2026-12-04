// node deck-health/app/test.mjs [levelA[:levelB]] [games] [key=value ...]
// Plays bot games through playBots and checks the page's engine against the sim: length, cashes, splats, the meter
// measures (costed plays, cost paid from meter, meter built, wasted at the cap, both-out games), and that every card
// is accounted for (deck, hand, discard, meter). With two levels, prints A's win rate (seats swap each game).
//   node test.mjs hard 2000                       Hard mirror, tested settings (costed, meter from both, cap 3)
//   node test.mjs hard 2000 meter=loser           loser-only meter
//   node test.mjs hard 2000 costed=false          the 1 Dec wall track (no costs)
//   node test.mjs easy:hard 2000                  Easy against Hard
//   (buffs=false switches off the default meter-buffs rules; the 2 Dec checks then run as before)
import { playBots, deckSize, DEFAULTS } from './core.js';
const [la, lb = la] = (process.argv[2] || 'hard').split(':'), n = +(process.argv[3] || 300);
const settings = {};
for (const kv of process.argv.slice(4)) {
  const [k, v] = kv.split('=');
  settings[k] = v === 'true' ? true : v === 'false' ? false : Number.isFinite(+v) ? +v : v;
}
const cfg = { ...DEFAULTS, ...settings }, size = deckSize(cfg);
let rounds = 0, cashes = 0, cashCards = 0, splats = 0, centre = 0, clashes = 0, seat1 = 0, winsA = 0, draws = 0, bad = 0;
let plays = 0, costed = 0, paidM = 0, paidH = 0, builtL = 0, builtA = 0, wasted = 0, bothOut = 0, big5 = 0;
// buffs rules (4 Dec): Supers, marks paid from meter / hand, finisher counts, buffs firing, a clash removing 5+
const B = { sup: 0, fin: 0, finCount: [0, 0, 0, 0], pressure: 0, guard: 0, grip: 0, mpaid: 0, hpaid: 0, supFull: 0, resh: 0, rem5: 0 };
for (let s = 1; s <= n; s++) {
  const aSeat = la === lb ? 0 : s % 2;
  const G = playBots(aSeat === 0 ? [la, lb] : [lb, la], ['even', 'even'], settings, s * 7919);
  if (G.phase !== 'over') bad++;
  rounds += G.round;
  if (G.winner === 0) seat1++;
  if (G.winner === -1) draws++; else if (G.winner === aSeat) winsA++;
  if (G.bothOut) bothOut++;
  if (cfg.buffs) {
    for (const r of G.rounds) {
      clashes++;
      if (r.markerStart === 0) centre++;
      if (r.wall.cash) { cashes++; cashCards += r.wall.cash; }
      if (r.wall.splat !== null) splats++;
      for (let i = 0; i < 2; i++) {
        const c = r.picks[i]; plays++;
        if (c.cost) { costed++; B.mpaid += r.meterPaid[i].length; B.hpaid += r.costHand[i] + r.costDeck[i]; }
        if (c.cost >= 3) { B.sup++; if (!(r.costHand[i] + r.costDeck[i])) B.supFull++; }
        if (c.count) B.fin++;
      }
      if (r.picks[r.w].count) B.finCount[Math.min(3, r.count)]++;
      B.pressure += r.pressure; B.guard += r.guard; B.grip += r.grip;
      if (Math.max(...r.lost) >= 5) B.rem5++;
    }
    for (const p of G.players) {
      B.resh += p.reshuffles ? 1 : 0;
      const ids = [...p.deck, ...p.hand, ...p.discard, ...p.removed, ...p.meter].map((c) => c.id);
      if (new Set(ids).size !== size || ids.length !== size) bad++;
      if (p.meter.length > 3) bad++;
    }
    continue;
  }
  for (const r of G.rounds) {
    clashes++;
    if (r.markerStart === 0) centre++;
    if (r.wall.cash) { cashes++; cashCards += r.wall.cash; }
    if (r.wall.splat !== null) splats++;
    for (let i = 0; i < 2; i++) { plays++; if (r.cost[i]) costed++; paidM += r.paidMeter[i]; paidH += r.costHand[i] + r.costDeck[i]; }
    if (r.meterLoser !== null) builtL++;
    if (r.absorb) builtA++;
    if (r.meterWasted !== null) wasted++;
    if (r.lost[1 - r.w] >= 5) big5++;
  }
  // every card is somewhere exactly once
  for (const p of G.players) {
    const ids = [...p.deck, ...p.hand, ...p.discard, ...p.meter].map((c) => c.id);
    if (new Set(ids).size !== size || ids.length !== size) bad++;
    if (p.meter.length > cfg.meterCap) bad++;
  }
}
const pct = (x) => (100 * x).toFixed(1) + '%', per = (x) => (x / n / 2).toFixed(2);
const label = la === lb ? `${la} mirror` : `${la} v ${lb}`;
console.log(`${label}, ${n} games, settings ${JSON.stringify(settings)}:`);
console.log(`  rounds ${(rounds / n).toFixed(2)}; cashes ${(cashes / n).toFixed(2)} a game at ${(cashCards / Math.max(1, cashes)).toFixed(2)}; splats ${(splats / n).toFixed(2)}; marker in the centre ${pct(centre / clashes)}; seat 1 ${pct(seat1 / n)}; draws ${draws}`);
if (la !== lb) console.log(`  ${la} wins ${pct((winsA + draws / 2) / n)} (±${(196 * Math.sqrt(0.25 / n)).toFixed(1)})`);
if (cfg.buffs) {
  const fw = B.finCount.reduce((a, b) => a + b, 0);
  console.log(`  Supers ${per(B.sup)} a player a game (${pct(B.supFull / Math.max(1, B.sup))} paid in full from meter); costed plays ${per(costed)}; finisher plays ${per(B.fin)}; marks paid from meter ${per(B.mpaid)}, from hand ${per(B.hpaid)} a player a game`);
  console.log(`  finisher wins by count 0/1/2: ${B.finCount.slice(0, 3).map((x) => pct(x / Math.max(1, fw))).join(' / ')}; fired a game: Pressure ${(B.pressure / n).toFixed(2)}, Guard ${(B.guard / n).toFixed(2)}, Grip ${(B.grip / n).toFixed(2)}; a clash removing 5+ ${pct(B.rem5 / clashes)}; reshuffles ${per(B.resh)}; both out ${pct(bothOut / n)}`);
} else if (cfg.costed) {
  console.log(`  costed plays ${pct(costed / plays)}; cost paid from meter ${pct(paidM / Math.max(1, paidM + paidH))} (from health ${per(paidH)} a player a game)`);
  console.log(`  meter built a player a game: from losses ${per(builtL)}, from Armour ${per(builtA)}; wasted at the cap ${per(wasted)}; both out ${pct(bothOut / n)}; clashes costing the loser 5+ ${pct(big5 / clashes)}`);
}
console.log(`  problems ${bad}`);
if (bad) process.exitCode = 1;
