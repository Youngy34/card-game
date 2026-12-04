#!/usr/bin/env node
// Meter buffs (4 Dec, evening): trace one game clash by clash, for checking each buff and effect by hand.
//   node deck-health/trace-buffs.mjs [seed] [botA] [botB]
import { DECKS, playGame, rng } from './engine.mjs';
import { makeBot } from './bots.mjs';

const [seed = 1, A = 'sound', B = 'sound', deck = 'b30'] = process.argv.slice(2); // deck v2: v2_30
const cfg = { heal: false, token: true, wall: true, wallTrack: 2, costs: true, meterAll: true, meterCap: 3, lastWinner: true, piles: true, bv: 0.4, marks: !!DECKS[deck].v2 };
const g = playGame(DECKS[deck], [makeBot(A), makeBot(B)], rng(+seed), cfg);
const nm = (c) => `${c.name}${c.plain ? '*' : ''}`;
const T = { P: 'S', B: 'T', G: 'A' };
for (const e of g.log) {
  const r = e.res;
  console.log(`R${e.round} marker ${e.wallBefore} | meters ${e.meterCards.map((m) => '[' + m.map(nm).join(', ') + ']').join(' v ')}`);
  console.log(`   hands ${e.hands.map((h) => h.map(nm).join(', ')).join('  ||  ')}`);
  console.log(`   play ${e.picks.map((p) => `${nm(p.cards[0])} (${T[p.type]} sp${5 - p.cards[0].rank} +${p.cards[0].x}${p.cards[0].marks ? ' [' + p.cards[0].marks.join('') + ']' : p.cards[0].cost ? ' c' + p.cards[0].cost : ''})`).join(' v ')}; cost ${e.cost} paid meter ${e.paidMeter} short ${e.paidHealth}`);
  console.log(`   -> P${r.w} wins${r.tokenUsed ? ' (token)' : ''}${r.parry ? ' (Parry)' : ''}; hit ${r.hit} (bonus ${r.bonus}${r.braced ? ', braced' : ''}); push ${e.pushN} cash+ ${e.cashPlus}; wall ${JSON.stringify(e.wall)}; T0 ${e.T0}`);
}
console.log(`winner ${g.winner}, rounds ${g.rounds}; fired ${JSON.stringify(g.g.fired)}`);
