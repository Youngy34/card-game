// node deck-health/app/test.mjs [level] [games] — plays bot mirrors through playBots and checks the page's engine
// against the sim: length, cashes, splats, and that every card is accounted for.
import { playBots, DECK_SIZE } from './core.js';
const lv = process.argv[2] || 'hard', n = +(process.argv[3] || 300);
let rounds = 0, cashes = 0, cashCards = 0, splats = 0, centre = 0, clashes = 0, w0 = 0, bad = 0;
for (let s = 1; s <= n; s++) {
  const G = playBots([lv, lv], ['even', 'even'], {}, s * 7919);
  if (G.phase !== 'over') bad++;
  rounds += G.round; if (G.winner === 0) w0++;
  for (const r of G.rounds) {
    clashes++;
    if (r.markerStart === 0) centre++;
    if (r.wall.cash) { cashes++; cashCards += r.wall.cash; }
    if (r.wall.splat !== null) splats++;
  }
  for (const p of G.players) { const ids = [...p.deck, ...p.hand, ...p.discard].map((c) => c.id); if (new Set(ids).size !== DECK_SIZE || ids.length !== DECK_SIZE) bad++; }
}
console.log(`${lv} mirror, ${n} games: rounds ${(rounds / n).toFixed(1)}, cashes ${(cashes / n).toFixed(2)} a game at ${(cashCards / Math.max(1, cashes)).toFixed(2)}, splats ${(splats / n).toFixed(2)}, marker in the centre ${(100 * centre / clashes).toFixed(1)}%, seat 1 ${(100 * w0 / n).toFixed(1)}%, problems ${bad}`);
