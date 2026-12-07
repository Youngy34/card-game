// Clash-by-clash trace for the fighter rules (7 Dec): node trace-fighters.mjs [deckA] [deckB] [seed] [botA] [botB]
import { DECKS, playGame, rng } from './engine.mjs';
import { makeBot } from './bots.mjs';
const [a = 'combo', b = 'grappler', seed = '3', ba = 'random', bb = 'random'] = process.argv.slice(2);
const cfg = { heal: false, token: true, wall: true, meterAll: true, costs: true, meterCap: 3, lastWinner: true, piles: true, zb: 'N', noTrack: true, marks: true, bv: 0.4, specs: [DECKS[a], DECKS[b]] };
const g = playGame(DECKS[a], [makeBot(ba), makeBot(bb)], rng(+seed), cfg);
const nm = (c) => `${c.name}${c.cost ? '(' + c.marks.join('') + ')' : ''}`;
for (const e of g.log.slice(0, +(process.argv[7] || 30))) {
  const f = e.fx, m = e.meterCards.map((x) => x.map((c) => c.name.split(' ')[0] + (c.link ? '*' : '')).join(','));
  console.log(`r${e.round} ${nm(f.cards[0])} v ${nm(f.cards[1])} | down ${f.down} | meter0 [${m[0]}] meter1 [${m[1]}] | paid meter ${e.paidMeter} hand ${e.paidHealth} | links ${f.links} | types ${f.etype.map((t) => t || '-')} ranks ${f.ranks} | w ${f.w}${e.res.tokenUsed ? ' (token)' : ''} hit ${f.hit} (bonus ${f.fxb}${e.res.braced ? ', guarded' : ''}) removed ${e.dmg} | cashDisc ${e.cashDisc} | KD ${f.kd}`);
}
console.log('winner', g.winner, 'rounds', g.rounds);
