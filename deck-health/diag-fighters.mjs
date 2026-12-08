// Diagnostic (7 Dec): average hit per won clash by side, clash win share, Guard cuts, Link bonus per game.
// node diag-fighters.mjs deckA deckB games
import { DECKS, playGame, rng } from './engine.mjs';
import { makeBot } from './bots.mjs';
const [a, b, n = '100'] = process.argv.slice(2);
const S = [0, 1].map(() => ({ wins: 0, hit: 0, base: 0, fxb: 0, guarded: 0, clashes: 0 }));
for (let seat = 0; seat < 2; seat++) {
  const R = rng(11 + seat);
  for (let k = 0; k < +n; k++) {
    const specs = seat === 0 ? [DECKS[a], DECKS[b]] : [DECKS[b], DECKS[a]];
    const cfg = { heal: false, token: true, wall: true, meterAll: true, costs: true, meterCap: 3, lastWinner: true, piles: true, zb: 'N', noTrack: true, marks: true, bv: 0.4, specs };
    const g = playGame(DECKS[a], [makeBot('sound'), makeBot('sound')], R, cfg);
    for (const e of g.log) {
      if (!e.fx) continue;
      for (let i = 0; i < 2; i++) S[seat === 0 ? i : 1 - i].clashes++;
      const side = seat === 0 ? e.fx.w : 1 - e.fx.w, s = S[side];
      s.wins++; s.hit += e.fx.hit; s.base += e.fx.cards[e.fx.w].x; s.fxb += e.fx.fxb; if (e.res.braced) s.guarded++;
    }
  }
}
S.forEach((s, i) => console.log(`${i ? b : a}: wins ${(100 * s.wins / s.clashes).toFixed(1)}% of clashes; per win: printed hit ${(s.base / s.wins).toFixed(2)}, fighter bonus ${(s.fxb / s.wins).toFixed(2)}, final hit ${(s.hit / s.wins).toFixed(2)}; hits cut by Guard ${(100 * s.guarded / s.wins).toFixed(1)}%`));
