// node deck-health/app/test.mjs — checks the page's engine against the sim (same rules, same bots).
import { playBots, decklist, newGame, pick, decideSuper, decideBurst, discard, nextRound, toAct, damage, view } from './core.js';
const lv = process.argv[2] || 'hard', n = +(process.argv[3] || 300);
let rounds = 0, supers = 0, bursts = 0, w0 = 0, bad = 0;
for (let s = 1; s <= n; s++) {
  const G = playBots([lv, lv], ['even', 'even'], {}, s * 7919);
  if (G.phase !== 'over') bad++;
  rounds += G.round; if (G.winner === 0) w0++;
  for (const r of G.rounds) { if (r.super) supers++; if (r.burst) bursts++; }
  // invariants: every card is somewhere exactly once
  for (const p of G.players) { const ids = [...p.deck, ...p.hand, ...p.discard, ...p.charge].map((c) => c.id); if (new Set(ids).size !== 24 || ids.length !== 24) bad++; }
}
console.log(`${lv} mirror, ${n} games: rounds ${(rounds / n).toFixed(1)}, Supers ${(supers / n).toFixed(2)} a game, Bursts ${(bursts / n).toFixed(2)}, seat 1 ${(100 * w0 / n).toFixed(1)}%, problems ${bad}`);
console.log('decks:', ['even', 'grappler', 'striker'].map((f) => f + ' ' + decklist(f).map((c) => c.type + c.rank + '+' + c.x).join(' ')).join('\n'));
