#!/usr/bin/env node
// Deck-health duel sim.
//   node deck-health/sim.mjs mirror [-n 1000] [--seed 1] [--deck v0] [--bot sound]
//   node deck-health/sim.mjs vs A B [-n 400]        (A against B, both seats; A's win rate)
//   node deck-health/sim.mjs ladder [-n 400]        (every bot against sound)
// Options: --noheal (Guard heal off), --bands 4,9 (rank cut-offs for +0/+1/+2)
import { iconStats, DECKS, TYPES, BUFFS, playGame, rng, covers, hasBuff, isPayoff } from './engine.mjs';
import { makeBot } from './bots.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const N = +opt('-n', 400);
const SEED = +opt('--seed', 1);
let deckName = opt('--deck', 'v0');
let spec = DECKS[deckName];
const cfg = { heal: !args.includes('--noheal'), ex: args.includes('--ex'), guard1: args.includes('--guard1'), guardMirror: opt('--gmirror', 'bounce'), strike: args.includes('--strike'), strike2: args.includes('--strike2'), token: args.includes('--token') };
if (cfg.strike2) { cfg.fasterWins = true; if (deckName === 'v0') { deckName = opt('--sdeck', 'strike2'); spec = DECKS[deckName]; } }
if (cfg.strike && deckName === 'v0') { deckName = 'strike1'; spec = DECKS.strike1; }
// Banking + Super (29 Nov): --keep (loser loses only +x; both cards go back) --bank none|winner|both
// --super 0|2|3 (price) --supercap N (doubling adds at most N) --k 0.4 (bots' value of a Charge)
if (args.includes('--keep')) cfg.keep = true;
cfg.bank = opt('--bank', 'none');
cfg.superPrice = +opt('--super', 0);
if (opt('--supercap')) cfg.supercap = +opt('--supercap');
cfg.k = +opt('--k', 0.4);
if (opt('--kmode')) cfg.kmode = opt('--kmode');
if (opt('--chargecap') != null) cfg.chargeCap = +opt('--chargecap');
if (opt('--burst')) cfg.burstPrice = +opt('--burst'); // Burst price (loserauto only)
cfg.burstOrder = opt('--burstorder', 'winner');
// Momentum track (30 Nov): --momentum [--track 4] [--km 0.02 --bp 0.1 --kd 0.03]
if (args.includes('--momentum')) { cfg.momentum = true; cfg.track = +opt('--track', 4); cfg.km = +opt('--km', 0.02); cfg.bp = +opt('--bp', 0.1); cfg.kd = +opt('--kd', 0.03); if (args.includes('--overshoot')) cfg.overshoot = true; if (opt('--tie')) cfg.tieRule = opt('--tie'); if (args.includes('--zones')) cfg.zones = true; if (args.includes('--stagger')) { cfg.stagger = true; if (opt('--stagcap') != null) cfg.stagCap = +opt('--stagcap'); if (opt('--sv') != null) cfg.sv = +opt('--sv'); cfg.stagMode = opt('--stagmode', 'bonus'); } if (opt('--strikeplus')) cfg.strikePlus = +opt('--strikeplus'); } // health (default) | threat
// Wall track (1 Dec): --wall [--walltrack 2] [--wallcash owner] [--kw 0.03] [--plus G:1]
// Position icons (3 Dec): --icons (decks i30_even / i30_all)
if (args.includes('--icons')) cfg.icons = true;
// Piles and set-ups (4 Dec): --piles (damage and cost shortfalls removed; spent meter, meter overflow and used set-ups to a discard that's still health)
if (args.includes('--piles')) cfg.piles = true;
if (opt('--su') != null) cfg.su = +opt('--su'); // bots' value of a loaded set-up (default 0.3 cards)
if (args.includes('--wall')) { cfg.wall = true; cfg.wallTrack = +opt('--walltrack', 2); if (opt('--wallcash')) cfg.wallCash = opt('--wallcash'); if (opt('--kw') != null) cfg.kw = +opt('--kw'); }
// Meter (1 Dec, late): --meter none|loser|armour|both turns on card costs (paid on reveal: meter, then hand, then
// deck) and sets where meter comes from; --metercap 3; --mv 0.5 (bots' value of a meter card)
if (opt('--meter')) { const m = opt('--meter'); cfg.costs = true; cfg.meterLoser = m === 'loser' || m === 'both'; cfg.meterArmour = m === 'armour' || m === 'both'; cfg.meterCap = +opt('--metercap', 3); if (opt('--mv') != null) cfg.mv = +opt('--mv'); }
// Meter buffs (4 Dec, evening): --meter all — both played cards go to meter; buffs active while in meter (deck b30).
// --bv 0.2 (bots' value of a distinct buff), --cw 0.3 (combo potential per counted copy), --wm 1 (a meter card as health)
// Deck v2 (4 Dec, night): decks v2_30 / v2_30_plain_*; cfg.marks switches the exploiter's board cell to meter types
if ([deckName, opt('--fa'), opt('--fb')].some((d) => d && DECKS[d] && (DECKS[d].v2 || DECKS[d].fx))) cfg.marks = true;
if (opt('--kdv') != null) cfg.kdv = +opt('--kdv'); // fighters (7 Dec): bots' value of a Knockdown, in cards
if (opt('--meter') === 'all') { cfg.meterAll = true; if (opt('--bv') != null) cfg.bv = +opt('--bv'); if (opt('--cw') != null) cfg.cw = +opt('--cw'); if (opt('--wm') != null) cfg.wm = +opt('--wm'); }
// Winner discards (2 Dec): --windiscard (the winner's card is used up too) --hitplus N (every hit +N)
// --lastwinner (if both are out, the last clash's winner wins)
// Positional buffs (5 Dec): --zb Z0|Z1|Z2|C (C: no track, a Throw win removes +1); --zsh c,a1,a2 (the share of clashes
// with |marker| 0, 1, 2 from the Sound mirror, for +nowall's averages)
// N (6 Dec): no track and no type bonus (Grip: Throw wins remove +1)
if (opt('--zb')) { cfg.zb = opt('--zb'); if (cfg.zb === 'C' || cfg.zb === 'N') cfg.noTrack = true; }
if (opt('--zsh')) cfg.zsh = opt('--zsh').split(',').map(Number);
if (args.includes('--windiscard')) cfg.winDiscard = true;
if (opt('--hitplus') != null) cfg.hitPlus = +opt('--hitplus');
if (args.includes('--lastwinner')) cfg.lastWinner = true;
if (opt('--plus')) cfg.typePlus = Object.fromEntries(opt('--plus').split(',').map((kv) => { const [k, v] = kv.split(':'); return [k, +v]; }));
if (opt('--bands')) cfg.bands = opt('--bands').split(',').map(Number);
const pos = args.filter((a, i) => !a.startsWith('-') && !(i > 0 && args[i - 1].startsWith('-')));
const cmd = pos[0] || 'mirror';
const REF = opt('--ref', 'greedy');

const pct = (x) => (100 * x).toFixed(1) + '%';
const ci = (p, n) => (196 * Math.sqrt((p * (1 - p)) / n)).toFixed(1);

// --fa / --fb: decks for side A and side B (fighters). Side A's deck follows side A's bot across seats.
const FA = opt('--fa'), FB = opt('--fb');
function run(kindA, kindB, n, seed, seat = 0) {
  const R = rng(seed);
  const games = [];
  const c = { ...cfg };
  if (FA || FB) {
    const sa = DECKS[FA || deckName], sb = DECKS[FB || deckName];
    c.specs = seat === 0 ? [sa, sb] : [sb, sa];
  }
  if (opt('--startA')) c.startMarker = (seat === 0 ? 1 : -1) * +opt('--startA'); // side A starts with this much room
  // --session (2 Dec, late): the same bot objects play the whole run, so a bot with memory (exploit) learns across games
  const sess = args.includes('--session') ? (seat === 0 ? [makeBot(kindA), makeBot(kindB)] : [makeBot(kindB), makeBot(kindA)]) : null;
  for (let k = 0; k < n; k++) {
    const bots = sess || (seat === 0 ? [makeBot(kindA), makeBot(kindB)] : [makeBot(kindB), makeBot(kindA)]);
    games.push(playGame(spec, bots, R, c));
  }
  return games;
}

function vs(a, b, n, seed) {
  const g0 = run(a, b, n, seed, 0), g1 = run(a, b, n, seed + 7777, 1);
  let w = 0, d = 0, rounds = 0;
  for (const g of g0) { if (g.winner === 0) w++; else if (g.winner === -1) d++; rounds += g.rounds; }
  for (const g of g1) { if (g.winner === 1) w++; else if (g.winner === -1) d++; rounds += g.rounds; }
  const tot = 2 * n;
  const tp = [{ P: 0, B: 0, G: 0, n: 0 }, { P: 0, B: 0, G: 0, n: 0 }]; // [side A, side B]
  for (const [gs, sideOfSeat0] of [[g0, 0], [g1, 1]])
    for (const g of gs) for (const e of g.log) for (let i = 0; i < 2; i++) {
      const side = i === 0 ? sideOfSeat0 : 1 - sideOfSeat0;
      tp[side][e.picks[i].type]++; tp[side].n++;
    }
  const mix = (t) => ['P', 'B', 'G'].map((k) => (100 * t[k] / t.n).toFixed(0) + '%').join(' / ');
  const ch = [{ banks: 0, supers: 0 }, { banks: 0, supers: 0 }];
  for (const [gs, sideOfSeat0] of [[g0, 0], [g1, 1]])
    for (const g of gs) for (const e of g.log) {
      for (const d of e.decisions || []) if (d.kind === 'bank' && d.yes) ch[d.player === 0 ? sideOfSeat0 : 1 - sideOfSeat0].banks++;
      if (e.superUsed) ch[e.superUsed.player === 0 ? sideOfSeat0 : 1 - sideOfSeat0].supers++;
      if (e.burst) ch[e.burst.player === 0 ? sideOfSeat0 : 1 - sideOfSeat0].bursts = (ch[e.burst.player === 0 ? sideOfSeat0 : 1 - sideOfSeat0].bursts || 0) + 1;
    }
  // costs / piles stats (4 Dec): Supers (cost 3+) and costed plays a game per side, swing (clashes where a player's
  // health drops 5+), set-ups loaded / used a game per side, games with a reshuffle
  let pstats = '';
  if (cfg.costs) {
    const S = [{ sup: 0, cost: 0, set: 0, used: 0 }, { sup: 0, cost: 0, set: 0, used: 0 }];
    let clashes = 0, big = 0, resh = 0;
    for (const [gs, sideOfSeat0] of [[g0, 0], [g1, 1]])
      for (const g of gs) {
        for (const e of g.log) {
          for (let i = 0; i < 2; i++) { const side = i === 0 ? sideOfSeat0 : 1 - sideOfSeat0, c = e.picks[i].cards ? e.picks[i].cards[0].cost || 0 : 0; if (c >= 3) S[side].sup++; if (c) S[side].cost++; }
          if (e.Hdrop) { clashes++; if (Math.max(...e.Hdrop) >= 5) big++; }
        }
        g.g.players.forEach((p, i) => { const side = i === 0 ? sideOfSeat0 : 1 - sideOfSeat0; S[side].set += p.setups || 0; S[side].used += p.setupsUsed || 0; });
        if (g.g.players.some((p) => p.reshuffles)) resh++;
      }
    const f = (x) => (x / tot).toFixed(2);
    pstats = `\n  Supers a game A ${f(S[0].sup)}, B ${f(S[1].sup)}; costed A ${f(S[0].cost)}, B ${f(S[1].cost)}; swing (5+) ${(100 * big / Math.max(1, clashes)).toFixed(1)}%` +
      (cfg.piles ? `; set-ups a game A ${f(S[0].set)} (used ${f(S[0].used)}), B ${f(S[1].set)} (used ${f(S[1].used)}); games with a reshuffle ${(100 * resh / tot).toFixed(0)}%` : '');
  }
  if (cfg.costs && cfg.piles) pstats += '\n' + buffStats([[g0, 0], [g1, 1]], tot);
  if (cfg.meterAll && [...g0, ...g1].some((g) => g.log.some((e) => e.fx && e.fx.cards.some((c) => c.fx)))) pstats += '\n' + fighterStats([[g0, 0], [g1, 1]], tot);
  const chs = cfg.keep && cfg.bank !== 'none' && cfg.superPrice ? `; banks a game A ${(ch[0].banks / tot).toFixed(2)}, B ${(ch[1].banks / tot).toFixed(2)}; Supers A ${(ch[0].supers / tot).toFixed(2)}, B ${(ch[1].supers / tot).toFixed(2)}${cfg.burstPrice ? `; Bursts A ${((ch[0].bursts || 0) / tot).toFixed(2)}, B ${((ch[1].bursts || 0) / tot).toFixed(2)}` : ''}` : '';
  return { chs: chs + pstats, a, b, win: (w + d / 2) / tot, draws: d / tot, rounds: rounds / tot, n: tot, mixA: mix(tp[0]), mixB: mix(tp[1]) };
}

// Meter-buff stats (4 Dec, evening). sets: [[games, side of seat 0]]. Comebacks: after round 6, the player with
// more cards removed (fewer left in deck + hand + discard + meter) went on to win. Hands missing a type at the reveal.
// With --meter all: buff life in meter (clashes active; spent / pushed out / still there at the end), count effects
// on Rush and Command Grab, and how often each buff or effect changed something.
function buffStats(sets, tot) {
  let behind = 0, comeback = 0, miss = 0, handsN = 0, rcl = 0, r5 = 0, r4 = 0;
  const life = {}, combo = {}, comboWin = {}, fired = {};
  let handPaid = 0, supHeld = 0, supReady = 0, supPlays = 0, supFull = 0;
  let rounds = 0;
  for (const [gs] of sets) for (const g of gs) {
    rounds += g.rounds;
    const e7 = g.log[6];
    if (e7 && e7.T0 && g.winner >= 0 && e7.T0[0] !== e7.T0[1]) { behind++; const b = e7.T0[0] < e7.T0[1] ? 0 : 1; if (g.winner === b) comeback++; }
    for (const e of g.log) for (let i = 0; i < 2; i++) { handsN++; if (e.missing && e.missing[i] > 0) miss++; }
    for (let k = 0; k + 1 < g.log.length; k++) { const a = g.log[k].T0, b = g.log[k + 1].T0; if (!a || !b) continue; rcl++; const d = Math.max(a[0] - b[0], a[1] - b[1]); if (d >= 5) r5++; if (d >= 4) r4++; }
    if (!cfg.meterAll) continue;
    for (const e of g.log) for (const c of e.combo || []) if (c) { const k = (combo[c.name] ||= [0, 0, 0, 0, 0]), kw = (comboWin[c.name] ||= [0, 0]); k[Math.min(3, c.n)]++; k[4]++; if (c.n >= 1) { kw[1]++; if (c.won) kw[0]++; } }
    // v2: marks paid from hand; Super readiness (holding a Super, is the meter able to pay all of it?); Supers paid in full from meter
    for (const e of g.log) for (let i = 0; i < 2; i++) {
      handPaid += e.paidHealth ? e.paidHealth[i] : 0;
      const m = e.meterCards ? e.meterCards[i] : [];
      for (const h of e.hands[i]) if ((h.cost || 0) >= 3) { supHeld++; if (covers(h, m)) supReady++; }
      const pc = e.picks[i].cards ? e.picks[i].cards[0] : e.picks[i];
      if ((pc.cost || 0) >= 3) { supPlays++; if (!e.paidHealth || !e.paidHealth[i]) supFull++; }
    }
    for (const p of g.g.players) for (const r of p.mlog || []) { const x = (life[r.name] ||= { n: 0, act: 0, spent: 0, pushed: 0, end: 0, buff: r.buff }); x.n++; x.act += r.active; x[r.how]++; }
    for (const [k, n] of Object.entries(g.g.fired || {})) fired[k] = (fired[k] || 0) + n;
  }
  const out = [`  comebacks (behind on cards left after round 6, then won) ${pct(comeback / Math.max(1, behind))} of ${behind}; hands missing a type at the reveal ${pct(miss / Math.max(1, handsN))}; swing by cards removed (one clash removes 5+ / 4+ from a player) ${pct(r5 / Math.max(1, rcl))} / ${pct(r4 / Math.max(1, rcl))}`];
  if (!cfg.meterAll) return out.join('\n');
  const bufN = Object.entries(life).filter(([, x]) => x.buff);
  const agg = bufN.reduce((s, [, x]) => ({ n: s.n + x.n, act: s.act + x.act, spent: s.spent + x.spent, pushed: s.pushed + x.pushed, end: s.end + x.end }), { n: 0, act: 0, spent: 0, pushed: 0, end: 0 });
  const lf = (x) => `${(x.act / x.n).toFixed(2)} clashes, spent ${pct(x.spent / x.n)} / pushed ${pct(x.pushed / x.n)} / end ${pct(x.end / x.n)}`;
  out.push(`  buff cards in meter: ${lf(agg)} (${agg.n}); every card: ${lf(Object.values(life).reduce((s, x) => ({ n: s.n + x.n, act: s.act + x.act, spent: s.spent + x.spent, pushed: s.pushed + x.pushed, end: s.end + x.end }), { n: 0, act: 0, spent: 0, pushed: 0, end: 0 }))}`);
  out.push(`  by card: ${Object.entries(life).sort((a, b) => b[1].n - a[1].n).map(([nm, x]) => `${nm} ${(x.act / x.n).toFixed(1)}/${pct(x.spent / x.n)}sp`).join(', ')}`);
  out.push(`  marks paid from hand ${(handPaid / tot / 2).toFixed(2)} a player a game; Super held and ready from meter ${pct(supReady / Math.max(1, supHeld))} of ${supHeld} hand-rounds; Supers paid in full from meter ${pct(supFull / Math.max(1, supPlays))} of ${supPlays}`);
  for (const nm of Object.keys(combo)) { const c = combo[nm]; out.push(`  ${nm}: ${(c[4] / tot / 2).toFixed(2)} plays a player a game; count 0 / 1 / 2 / 3+: ${[0, 1, 2, 3].map((k) => pct(c[k] / Math.max(1, c[4]))).join(' / ')}; count 1+ ${pct((c[1] + c[2] + c[3]) / Math.max(1, c[4]))}, 2+ ${pct((c[2] + c[3]) / Math.max(1, c[4]))}; wins when counting ${pct(comboWin[nm][0] / Math.max(1, comboWin[nm][1]))}`); }
  out.push(`  fired a game: ${Object.entries(fired).sort().map(([k, n]) => `${k} ${(n / tot).toFixed(2)}`).join(', ')}`);
  if (cfg.zb) out.push(zoneStats(sets, tot, fired));
  return out.join('\n');
}
// Fighters (7 Dec): per side (A = the first bot's deck). Links when a casher is played (after costs), cashers' win rate,
// Flurry v casher plays, Backstab loaded, Link plays with no payoff in hand; Knockdowns, the up player's win rate in
// Knockdown clashes, what the downed player plays, Command Grab in Knockdown clashes (A paid from hand); Piledriver's
// count; each costed card's share paid fully from meter; cards removed paying from hand.
function fighterStats(sets, tot) {
  const mk = () => ({ cash: [0, 0, 0, 0], cashWin: 0, flurry: 0, flurryL: 0, back: 0, backLoaded: 0, linkPlays: 0, linkDead: 0, kd: 0, kdCl: 0, kdWin: 0,
    downPlay: { P: 0, B: 0, G: 0 }, cgKd: 0, cgKdHand: 0, pile: 0, pileN: 0, costed: {}, handPaid: 0, cashDisc: 0, plays: 0, typeless: 0 });
  const A = [mk(), mk()];
  for (const [gs, s0] of sets) for (const g of gs) for (const e of g.log) {
    const f = e.fx; if (!f) continue;
    for (let i = 0; i < 2; i++) {
      const S = A[i === 0 ? s0 : 1 - s0], c = f.cards[i], won = f.w === i;
      S.plays++; S.handPaid += e.paidHealth ? e.paidHealth[i] : 0; S.cashDisc += e.cashDisc ? e.cashDisc[i] : 0;
      if (!c.fx) continue;
      if (c.pay === 'cash') { S.cash[Math.min(3, f.links[i])]++; if (won) S.cashWin++; }
      if (c.pay === 'flurry') { S.flurry++; S.flurryL += f.links[i]; }
      if (c.pay === 'backstab') { S.back++; if (f.links[i] >= 2) S.backLoaded++; }
      if (c.link) { S.linkPlays++; if (!e.hands[i].some((h) => h.id !== c.id && isPayoff(h))) S.linkDead++; }
      if (c.count === 'B') { S.pile++; S.pileN += e.combo && e.combo[i] ? e.combo[i].n : 0; }
      if (c.cost) { const k = (S.costed[c.name] ||= [0, 0]); k[0]++; if (!e.paidHealth[i]) k[1]++; }
      if (won && f.kd) S.kd++;
      if (f.down[i]) { S.downPlay[c.type]++; if (!f.etype[i]) S.typeless++; }
      if (f.down[1 - i]) { S.kdCl++; if (won) S.kdWin++; if (c.name === 'Command Grab') { S.cgKd++; if (e.paidHealth[i]) S.cgKdHand++; } }
    }
  }
  const q = (a, b) => pct(a / Math.max(1, b)), pg = (x) => (x / tot).toFixed(2);
  return A.map((S, k) => {
    const nc = S.cash.reduce((a, b) => a + b, 0), dp = S.downPlay.P + S.downPlay.B + S.downPlay.G;
    const lines = [`  fighters side ${k ? 'B' : 'A'}:`];
    if (nc + S.flurry + S.back + S.linkPlays) lines.push(`    cashers ${pg(nc)} a game, Links 0 / 1 / 2 / 3: ${S.cash.map((x) => q(x, nc)).join(' / ')} (2+ ${q(S.cash[2] + S.cash[3], nc)}), win ${q(S.cashWin, nc)}; Links discarded by cashers ${pg(S.cashDisc)} a game; Flurry ${pg(S.flurry)} a game (avg Links ${(S.flurryL / Math.max(1, S.flurry)).toFixed(2)}) v cashers ${pg(nc)}; Backstab ${pg(S.back)} a game, loaded ${q(S.backLoaded, S.back)}; Link plays ${pg(S.linkPlays)} a game, no payoff in hand ${q(S.linkDead, S.linkPlays)}`);
    if (S.kd || S.kdCl || S.pile) lines.push(`    Knockdowns ${pg(S.kd)} a game; wins ${q(S.kdWin, S.kdCl)} of Knockdown clashes (${pg(S.kdCl)} a game); Command Grab in ${q(S.cgKd, S.kdCl)} of them, A paid from hand ${q(S.cgKdHand, S.cgKd)}; Piledriver ${pg(S.pile)} a game, avg count ${(S.pileN / Math.max(1, S.pile)).toFixed(2)}`);
    if (dp) lines.push(`    when knocked down (${pg(dp)} a game) plays Throw ${q(S.downPlay.B, dp)} / Armour ${q(S.downPlay.G, dp)} / typeless Strike ${q(S.downPlay.P, dp)}`);
    lines.push(`    costed cards paid fully from meter: ${Object.entries(S.costed).map(([n, [a, b]]) => `${n} ${q(b, a)} of ${pg(a)}`).join(', ') || 'none'}; cards removed paying from hand ${pg(S.handPaid)} a game`);
    return lines.join('\n');
  }).join('\n');
}
// Positional buffs (5 Dec): where the marker sits, the type mix by zone (both players pooled, from each player's side),
// cards removed by the track (cash + splats; arm C: the flat Throw +1s), and each zone buff's live share while in meter.
function zoneStats(sets, tot, fired) {
  const at = [0, 0, 0], mix = { back: { P: 0, B: 0, G: 0, n: 0 }, centre: { P: 0, B: 0, G: 0, n: 0 }, press: { P: 0, B: 0, G: 0, n: 0 } };
  let clashes = 0, track = 0, cashN = 0, splatN = 0, decided = 0, trackDecided = 0;
  for (const [gs] of sets) for (const g of gs) {
    for (const e of g.log) {
      clashes++;
      const m0 = e.wallBefore ?? 0;
      at[Math.min(2, Math.abs(m0))]++;
      for (let i = 0; i < 2; i++) { const mi = i === 0 ? m0 : -m0, z = mi > 0 ? 'press' : mi < 0 ? 'back' : 'centre', t = e.picks[i].type; mix[z][t]++; mix[z].n++; }
      const s = e.wall;
      if (s && s.hurt) { track += s.hurt[0] + s.hurt[1]; if (s.cash) cashN++; if (s.splat != null) splatN++; }
    }
    // games the track decided: the loser's last removal came from the track alone (the hit alone wouldn't have finished them)
    // games the track decided: without the last clash's track removals the loser would still have had 5 cards to draw from
    if (g.winner >= 0) { decided++; const e = g.log[g.log.length - 1], l = 1 - g.winner, P = g.g.players[l]; const h = P.deck.length + P.recyc.length + P.hand.length; if (e && e.wall && e.wall.hurt && e.wall.hurt[l] > 0 && h < 5 && h + e.wall.hurt[l] >= 5) trackDecided++; }
  }
  const sh = (r) => ['P', 'B', 'G'].map((t) => ({ P: 'S', B: 'T', G: 'A' }[t] + ' ' + pct(r[t] / Math.max(1, r.n)))).join(' / ') + ` (${r.n})`;
  const sw = (mix.press.P / Math.max(1, mix.press.n) - mix.back.P / Math.max(1, mix.back.n)) * 100;
  const live = ['Pressure', 'Brace', 'Clinch'].map((b) => `${b === 'Brace' ? 'Guard' : b === 'Clinch' ? 'Grip' : b} ${pct((fired['live_' + b] || 0) / Math.max(1, fired['in_' + b] || 0))} of ${((fired['in_' + b] || 0) / tot).toFixed(2)} clash-players a game`).join(', ');
  return `  zones (${cfg.zb}): marker |0| ${pct(at[0] / clashes)}, |1| ${pct(at[1] / clashes)}, |2| ${pct(at[2] / clashes)}; type mix back ${sh(mix.back)}; centre ${sh(mix.centre)}; press ${sh(mix.press)}; Strike swing press − back ${sw.toFixed(1)} pts
  zones: cards removed by the track ${(track / tot).toFixed(2)} a game (cashes ${(cashN / tot).toFixed(2)}, splats ${(splatN / tot).toFixed(2)} a game); games the track decided (the loser survives without the last clash's track removal) ${pct(trackDecided / Math.max(1, decided))}; buffs live in meter: ${live}`;
}
function mirrorStats(kind, n, seed) {
  let games;
  if (FA || FB) {
    const g0 = run(kind, kind, Math.ceil(n / 2), seed, 0), g1 = run(kind, kind, Math.floor(n / 2), seed + 7777, 1);
    g0.forEach((g) => (g.sideA = 0)); g1.forEach((g) => (g.sideA = 1));
    games = g0.concat(g1);
  } else games = run(kind, kind, n, seed);
  const rounds = games.map((g) => g.rounds).sort((a, b) => a - b);
  const q = (p) => rounds[Math.floor(p * (rounds.length - 1))];
  let tokenUses = 0;
  let bounces = 0, bothLose = 0, lostSum = 0;
  const perCard = {};
  let seat0 = 0, draws = 0, ties = 0, clashes = 0, heals = 0, capped = 0;
  const xPlays = [0, 0, 0, 0, 0, 0, 0, 0], typePlays = { P: 0, B: 0, G: 0, D: 0 };
  const within = {}; // type -> {light, heavy, other, n}
  let missingHands = 0, hands = 0, comebacks = 0, decided = 0, streakSum = 0;
  let exMoves = 0, exWins = 0, exLosses = 0, exTies = 0;
  let knownSum = 0, dmgSum = 0, decidedClashes = 0, loserLost = 0, winnerLost = 0, healsW = 0;
  for (const g of games) {
    if (g.capped) capped++;
    if (g.winner === 0) seat0++;
    if (g.winner === -1) draws++;
    let behind4 = false, streak = 0, best = 0, last = null;
    for (const e of g.log) {
      clashes++;
      if (e.res.w === -1) ties++;
      if (e.res.w === -2) bounces++;
      if (e.res.tokenUsed) tokenUses++;
      if (e.res.strike) {
        if (e.res.dmg[0] > 0 && e.res.dmg[1] > 0) bothLose++;
        lostSum += e.res.dmg[0] + e.res.dmg[1];
        for (let i = 0; i < 2; i++) {
          const nm = e.picks[i].cards[0].name;
          const pc = (perCard[nm] ||= { n: 0, win: 0, tie: 0, broken: 0 });
          pc.n++;
          if (e.res.w === i) pc.win++; else if (e.res.w === -1) pc.tie++;
          if (e.res.broken[i]) pc.broken++;
        }
      }
      if (e.healed) heals++;
      if (e.res.w >= 0) { decidedClashes++; dmgSum += e.dmg ?? e.res.dmg[1 - e.res.w]; }
      if (g.winner >= 0) { const dd = (i) => (e.dmg != null ? (e.res.w === 1 - i ? e.dmg : 0) : e.res.dmg[i]); loserLost += dd(1 - g.winner); winnerLost += dd(g.winner); if (e.healed && e.res.w === g.winner) healsW++; }
      for (let i = 0; i < 2; i++) {
        const c = e.picks[i];
        xPlays[c.x]++;
        if (c.ex) { exMoves++; if (e.res.w === i) exWins++; else if (e.res.w === -1) exTies++; else exLosses++; }
        typePlays[c.type]++;
        hands++;
        if (e.missing[i] > 0) missingHands++;
        knownSum += e.opKnownCount[i];
        const same = e.hands[i].filter((h) => h.type === c.type);
        const xs = new Set(same.map((h) => h.x));
        if (xs.size >= 2) {
          const w = (within[c.type] ||= { light: 0, heavy: 0, mid: 0, n: 0 });
          const lo = Math.min(...xs), hi = Math.max(...xs);
          w.n++;
          if (c.x === lo) w.light++;
          else if (c.x === hi) w.heavy++;
          else w.mid++;
        }
      }
      if (g.winner >= 0) {
        const wd = e.deckBefore[g.winner], ld = e.deckBefore[1 - g.winner];
        if (ld - wd >= 4) behind4 = true;
      }
      if (e.res.w >= 0) {
        streak = e.res.w === last ? streak + 1 : 1;
        last = e.res.w;
        best = Math.max(best, streak);
      } else { streak = 0; last = null; }
    }
    streakSum += best;
    if (g.winner >= 0) { decided++; if (behind4) comebacks++; }
  }
  const plays = xPlays.reduce((s, x) => s + x, 0);
  const mean = rounds.reduce((s, x) => s + x, 0) / n;
  const out = [];
  out.push(`${kind} mirror, ${n} games, deck ${deckName}${FA ? ' fa ' + FA : ''}${FB ? ' fb ' + FB : ''}, keep ${cfg.keep ? 'on' : 'off'}, bank ${cfg.bank}, super ${cfg.superPrice}${cfg.supercap != null ? ' cap ' + cfg.supercap : ''}, k ${cfg.k}, heal ${cfg.heal ? 'on' : 'off'}, EX ${cfg.ex ? 'on' : 'off'}, guard1 ${cfg.guard1 ? 'on' : 'off'}, strike ${cfg.strike2 ? 'v2' : cfg.strike ? 'v1' : 'off'}, token ${cfg.token ? 'on' : 'off'}, seed ${seed}`);
  out.push(`  rounds: mean ${mean.toFixed(1)}, median ${q(0.5)}, p10 ${q(0.1)}, p90 ${q(0.9)}, min ${rounds[0]}, max ${rounds[n - 1]}${capped ? `, capped ${capped}` : ''}`);
  out.push(`  seat 1 wins ${pct(seat0 / n)} (±${ci(seat0 / n, n)}), draws ${pct(draws / n)}`);
  if (cfg.strike || cfg.strike2) {
    out.push(`  cards lost per clash (both players) ${(lostSum / clashes).toFixed(2)}; both lose cards in ${pct(bothLose / clashes)} of clashes; equal losses ${pct(ties / clashes)}`);
    const tot = Object.values(perCard).reduce((s, c) => s + c.n, 0);
    for (const [nm, c] of Object.entries(perCard).sort((a, b) => b[1].n - a[1].n))
      out.push(`    ${nm.padEnd(12)} ${pct(c.n / tot).padStart(6)} of plays; loses fewer ${pct(c.win / c.n).padStart(6)}, equal ${pct(c.tie / c.n).padStart(6)}, broken ${pct(c.broken / c.n).padStart(6)}`);
  }
  if (cfg.token) out.push(`  token decides ${pct(tokenUses / clashes)} of clashes (${(tokenUses / n).toFixed(2)} a game)`);
  if (cfg.guard1) out.push(`  Guard mirrors (nothing happens) ${pct(bounces / clashes)} of clashes`);
  out.push(`  ties ${pct(ties / clashes)} of clashes; heals ${(heals / n).toFixed(2)} a game; longest win streak ${(streakSum / n).toFixed(1)} on average`);
  out.push(`  plays by weight: +0 ${pct(xPlays[0] / plays)}, +1 ${pct(xPlays[1] / plays)}, +2 ${pct(xPlays[2] / plays)}`);
  if (cfg.ex) out.push(`  EX pairs: ${pct(exMoves / plays)} of moves (${(exMoves / n).toFixed(2)} a game); they win ${pct(exWins / Math.max(1, exMoves))}, lose ${pct(exLosses / Math.max(1, exMoves))}, tie ${pct(exTies / Math.max(1, exMoves))}`);
  out.push(`  plays by type: ${TYPES.map((t) => `${t} ${pct(typePlays[t] / plays)}`).join(', ')}${typePlays.D ? `, Dodge ${pct(typePlays.D / plays)}` : ''}`);
  for (const t of TYPES) if (within[t]) {
    const w = within[t];
    out.push(`  ${t} played while holding 2+ weights of it (${w.n}): lightest ${pct(w.light / w.n)}, heaviest ${pct(w.heavy / w.n)}${w.mid ? `, middle ${pct(w.mid / w.n)}` : ''}`);
  }
  out.push(`  hands missing a type at reveal ${pct(missingHands / hands)}; opponent's known cards ${(knownSum / hands).toFixed(2)} a round on average`);
  out.push(`  damage per decided clash ${(dmgSum / decidedClashes).toFixed(2)}; per decided game the loser lost ${(loserLost / decided).toFixed(1)} cards, the winner ${(winnerLost / decided).toFixed(1)} (and healed ${(healsW / decided).toFixed(1)})`);
  out.push(`  comebacks (winner was 4+ cards behind at some point) ${pct(comebacks / decided)}`);
  if (FA || FB) {
    const aw = games.filter((g) => g.winner === g.sideA).length + games.filter((g) => g.winner === -1).length / 2;
    out.push(`  side A (${FA || deckName}) wins ${pct(aw / n)} (±${ci(aw / n, n)}) over both seats`);
  }
  if (cfg.keep) out.push(chargeStats(games, () => true));
  if (cfg.momentum) out.push(momStats(games));
  if (cfg.momentum) out.push(stagStats(games));
  if (cfg.wall) out.push(wallStats(games));
  if (cfg.costs) out.push(meterStats(games));
  if (games.some((g) => g.log.some((e) => e.res.w === -3)) || /^dg/.test(deckName)) out.push(dodgeStats(games));
  if (cfg.bank === 'loserauto') out.push(autoStats(games));
  return out.join('\n');
}

// Banking / Super stats. mine(g, i): whether seat i's decisions count (the reference player's).
function classify(gap) {
  return gap >= 3 ? 'clearGood' : gap >= 1 ? 'leanGood' : gap > -1 ? 'close' : gap > -3 ? 'leanBad' : 'clearBad';
}
function momStats(games) {
  const n = games.length;
  let plays = 0, byCost = { 0: 0, 1: 0, 3: 0 }, burn = 0, tieM = 0, clashes = 0, absM = 0, knocks = 0, absorbs = 0, effWins = 0;
  const commitAt = {}; // marker before (from the player's side) -> [committed, plays]
  let burnWinner = 0, burnGames = 0, sameType = 0, ovEv = 0, ovCards = 0, atEnd = 0;
  for (const g of games) {
    let burnedIn = [false, false];
    for (const e of g.log) {
      if (!e.mom) continue;
      clashes++;
      absM += Math.abs(e.mom.after);
      if (e.mom.tieByMarker) tieM++;
      if (e.picks[0].type === e.picks[1].type) sameType++;
      if (e.mom.burnNow[0]) { burn++; burnedIn[0] = true; } if (e.mom.burnNow[1]) { burn++; burnedIn[1] = true; }
      if (e.mom.overshoot) for (const o of e.mom.overshoot) if (o) { ovEv++; ovCards += o; }
      if (Math.abs(e.mom.after) >= (cfg.track || 4)) atEnd++;
      if (e.mom.eff === 'knock') knocks++; if (e.mom.eff === 'absorb') absorbs++;
      for (let i = 0; i < 2; i++) {
        const c = e.picks[i].cards[0]; plays++; byCost[c.cost || 0]++;
        const k = Math.max(-4, Math.min(4, i === 0 ? e.mom.before : -e.mom.before));
        const a = (commitAt[k] ||= [0, 0]); a[1]++; if ((c.cost || 0) === 3) a[0]++;
      }
    }
    for (let i = 0; i < 2; i++) if (burnedIn[i] && g.winner >= 0) { burnGames++; if (g.winner === i) burnWinner++; }
  }
  const pc = (x) => pct(x / Math.max(1, plays));
  // zones: type shares by role (middle / end with room / end in debt), measured on the marker before the clash
  const role = { mid: { P: 0, B: 0, G: 0, n: 0 }, room: { P: 0, B: 0, G: 0, n: 0 }, debt: { P: 0, B: 0, G: 0, n: 0 } };
  let zClash = { mid: 0, end: 0 }, boostedWins = 0, wins = 0, cost1 = 0;
  for (const g of games) for (const e of g.log) {
    if (!e.mom) continue;
    const m0 = e.mom.before;
    if (Math.abs(m0) <= 1) zClash.mid++; else zClash.end++;
    if (e.res.boosted) boostedWins++;
    if (e.res.w >= 0) wins++;
    for (let i = 0; i < 2; i++) {
      const mi = i === 0 ? m0 : -m0, k = Math.abs(mi) <= 1 ? 'mid' : mi > 0 ? 'room' : 'debt';
      role[k][e.picks[i].type]++; role[k].n++;
      if ((e.picks[i].cards[0].cost || 0) >= 1) cost1++;
    }
  }
  const sh = (r) => r.n ? ['P', 'B', 'G'].map((t) => ({ P: 'S', B: 'T', G: 'A' }[t] + ' ' + pct(r[t] / r.n))).join(' / ') + ` (${r.n})` : 'none';
  const zl = `\n  zones: middle ${pct(zClash.mid / Math.max(1, zClash.mid + zClash.end))} of clashes; boosted wins ${pct(boostedWins / Math.max(1, wins))}; plays costing 1+ ${pct(cost1 / Math.max(1, plays))}; type mix — middle ${sh(role.mid)}; end with room ${sh(role.room)}; end in debt ${sh(role.debt)}`;
  return `  momentum: plays basic ${pc(byCost[0])}, mid ${pc(byCost[1])}, committed ${pc(byCost[3])}; burnouts ${(burn / n).toFixed(2)} a game (a player who burned out won ${pct(burnWinner / Math.max(1, burnGames))} of ${burnGames}); ties decided by the marker ${pct(tieM / clashes)} of clashes; same type ${pct(sameType / clashes)}; mean |marker| ${(absM / clashes).toFixed(2)}; knockdowns ${(knocks / n).toFixed(2)}, absorbs ${(absorbs / n).toFixed(2)} a game; overshoots ${(ovEv / n).toFixed(2)} a game (${(ovCards / n).toFixed(2)} cards); marker at an end ${pct(atEnd / clashes)} of clashes
${zl}
  committed share by marker before the clash (your side +): ${Object.keys(commitAt).map(Number).sort((a, b) => a - b).map((k) => `${k > 0 ? '+' : ''}${k}: ${pct(commitAt[k][0] / commitAt[k][1])}`).join(', ')}`;
}
// Wall stats (1 Dec): cashes, splats, marker states, type mix by position (from each player's side).
function wallStats(games) {
  const n = games.length, L = cfg.wallTrack || 2;
  let cashes = 0, cashCards = 0, splats = 0, selfSplats = 0, wins = 0, clashes = 0, big5 = 0;
  const cashSize = {}, atPos = {}, mix = {};
  const add = (k, t) => { const r = (mix[k] ||= { P: 0, B: 0, G: 0, n: 0 }); r[t]++; r.n++; };
  for (const g of games) for (const e of g.log) {
    clashes++;
    const m0 = e.wallBefore ?? 0;
    atPos[Math.abs(m0)] = (atPos[Math.abs(m0)] || 0) + 1;
    // + = marker towards your opponent's wall. g.marker + is towards player 1's wall, so player 0 reads it as is
    // (same as view()). Fixed 1 Dec evening: this line had the sign flipped, so tables before then are mirrored.
    for (let i = 0; i < 2; i++) { const mi = i === 0 ? m0 : -m0; add(mi, e.picks[i].type); }
    if (e.res.w >= 0) {
      wins++;
      const s = e.wall || {};
      if (s.cash) { cashes++; cashCards += s.cash; cashSize[s.cash] = (cashSize[s.cash] || 0) + 1; }
      if (s.splat != null) { if (s.self) selfSplats++; else splats++; }
      const l = 1 - e.res.w; if (e.res.dmg[l] + (s.hurt ? s.hurt[l] : 0) >= 5) big5++;
    }
  }
  const sh = (r) => r ? ['P', 'B', 'G'].map((t) => ({ P: 'S', B: 'T', G: 'A' }[t] + ' ' + pct(r[t] / r.n))).join(' / ') + ` (${r.n})` : 'none';
  const keys = Object.keys(mix).map(Number).sort((a, b) => a - b);
  return `  wall: cashes ${(cashes / n).toFixed(2)} a game (${(cashCards / Math.max(1, cashes)).toFixed(2)} cards each; sizes ${Object.entries(cashSize).map(([k, c]) => k + ': ' + c).join(', ')}); wall splats ${(splats / n).toFixed(2)} a game, self (Armour into own wall) ${(selfSplats / n).toFixed(2)}; clashes costing the loser 5+ ${pct(big5 / Math.max(1, wins))}
  marker before the clash: ${Object.keys(atPos).sort().map((k) => `|${k}| ${pct(atPos[k] / clashes)}`).join(', ')}
  type mix by marker (your side, + = towards their wall): ${keys.map((k) => `${k > 0 ? '+' : ''}${k}: ${sh(mix[k])}`).join('; ')}`;
}
// Meter stats (1 Dec, late): costed plays, how they were paid, meter flow, swing.
// Dodge stats (2 Dec)
function dodgeStats(games) {
  const n = games.length;
  let dodges = 0, both = 0, vCosted = 0, vSuper = 0, vFree = 0, costWasted = 0, costWastedH = 0, opM3 = 0, cornered = 0, inCentre = 0, discardedUnplayed = 0, heldEnd = 0;
  const byOpMeter = {}; // opponent's meter before -> { plays, dodges }
  for (const g of games) {
    for (const e of g.log) {
      for (let i = 0; i < 2; i++) {
        const om = e.meterBefore ? e.meterBefore[1 - i] : 0, held = e.hands[i].some((c) => c.type === 'D');
        if (held) { const r = (byOpMeter[om] ||= { held: 0, dodges: 0 }); r.held++; if (e.picks[i].type === 'D') r.dodges++; }
      }
      if (e.res.w !== -3) continue;
      if (e.res.dodge[0] && e.res.dodge[1]) { both++; dodges += 2; continue; }
      const d = e.res.dodge[0] ? 0 : 1, o = 1 - d, c = e.picks[o].cards ? e.picks[o].cards[0] : e.picks[o];
      dodges++;
      if (c.cost) { vCosted++; if (c.cost >= 3) vSuper++; costWasted += c.cost; costWastedH += e.paidHealth ? e.paidHealth[o] : 0; } else vFree++;
      if ((e.meterBefore ? e.meterBefore[o] : 0) >= 3) opM3++;
      const mk = d === 0 ? e.wallBefore : -e.wallBefore; // from the dodger's side
      if (mk <= -2) cornered++; if (mk === 0) inCentre++;
    }
    for (const p of g.g.players) { const played = new Set(); for (const e of g.log) for (let i = 0; i < 2; i++) if (e.picks[i].type === 'D') played.add((e.picks[i].cards ? e.picks[i].cards[0] : e.picks[i]).id); discardedUnplayed += p.discard.filter((c) => c.type === 'D' && !played.has(c.id)).length; heldEnd += p.hand.filter((c) => c.type === 'D').length; }
  }
  const single = dodges - 2 * both;
  const keys = Object.keys(byOpMeter).map(Number).sort((a, b) => a - b);
  return `  dodge: ${(dodges / n / 2).toFixed(2)} played a player a game (Dodge v Dodge ${(both / n).toFixed(2)} a game); of single dodges: v a costed card ${pct(vCosted / Math.max(1, single))} (v a Super ${pct(vSuper / Math.max(1, single))}), v a free card ${pct(vFree / Math.max(1, single))}; they had 3 meter ${pct(opM3 / Math.max(1, single))}; dodger cornered ${pct(cornered / Math.max(1, single))}, at the centre ${pct(inCentre / Math.max(1, single))}
  dodge: cost wasted by the dodged player ${(costWasted / n / 2).toFixed(2)} a player a game (${(costWastedH / n / 2).toFixed(2)} of it health); Dodges lost unplayed (discards/costs) ${(discardedUnplayed / n / 2).toFixed(2)}, in hand at the end ${(heldEnd / n / 2).toFixed(2)}
  dodge rate when holding one, by their meter: ${keys.map((k) => `${k}: ${pct(byOpMeter[k].dodges / byOpMeter[k].held)} (${byOpMeter[k].held})`).join('; ')}`;
}
function meterStats(games) {
  const n = games.length;
  let plays = 0, costed = 0, costSum = 0, paidM = 0, paidH = 0, builtL = 0, builtA = 0, wasted = 0, big5 = 0, clashes = 0, endMeter = 0;
  const byMeter = {}; // meter before -> { plays, costed }
  for (const g of games) {
    for (const e of g.log) {
      clashes++;
      for (let i = 0; i < 2; i++) {
        plays++;
        const mb = e.meterBefore ? e.meterBefore[i] : 0, c = (e.picks[i].cards ? e.picks[i].cards[0] : e.picks[i]).cost || 0;
        const r = (byMeter[mb] ||= { plays: 0, costed: 0 }); r.plays++;
        if (c) { costed++; r.costed++; costSum += c; }
      }
      if (e.paidMeter) for (let i = 0; i < 2; i++) { paidM += e.paidMeter[i]; paidH += e.paidHealth[i]; }
      if (e.meterLoser != null) builtL++;
      if (e.meterArmour != null) builtA++;
      if (e.meterWasted != null) wasted++;
      if (e.res.w >= 0) {
        const l = 1 - e.res.w, s = e.wall || {};
        const lossL = 1 + e.picks[e.res.w].x + (s.hurt ? s.hurt[l] : 0) + (e.paidHealth ? e.paidHealth[l] : 0);
        if (lossL >= 5) big5++;
      }
    }
    endMeter += g.g.players[0].charge.length + g.g.players[1].charge.length;
  }
  const per = (x) => (x / n / 2).toFixed(2);
  const keys = Object.keys(byMeter).map(Number).sort((a, b) => a - b);
  return `  meter: costed plays ${pct(costed / plays)} (cost ${(costSum / Math.max(1, costed)).toFixed(2)} each); cost paid from meter ${pct(paidM / Math.max(1, paidM + paidH))}, from health ${pct(paidH / Math.max(1, paidM + paidH))} (${per(paidH)} cards a player a game)
  meter built a player a game: from losses ${per(builtL)}, from Armour ${per(builtA)}; wasted at the cap ${per(wasted)}; unspent at the end ${per(endMeter)}
  clashes costing the loser 5+ (loss, wall, cost) ${pct(big5 / clashes)}
  costed share of plays by meter held: ${keys.map((k) => `${k}: ${pct(byMeter[k].costed / byMeter[k].plays)} (${byMeter[k].plays})`).join('; ')}`;
}
// Stagger stats (30 Nov). Also run on no-stagger arms for the swing and loss figures.
function stagStats(games) {
  const n = games.length;
  let builds = 0, cashes = 0, cashCards = 0, clears = 0, clearCards = 0, capGames = 0, drawn = 0, cash3 = 0, wins = 0, swing40 = 0, decided = 0;
  let built = 0, big5 = 0, bigSum = 0, anyStag = 0, handsN = 0;
  const cashSize = {};
  // type mix by stagger state before the clash, from each player's side: neither / they're loaded (2+) / I'm loaded / both
  const st = {}; const add = (k, t) => { const r = (st[k] ||= { P: 0, B: 0, G: 0, n: 0 }); r[t]++; r.n++; };
  for (const g of games) {
    let capHit = false;
    const taken = [0, 0], biggest = [0, 0];
    for (const e of g.log) {
      if (e.res.w >= 0) wins++;
      if (e.stagBefore) { handsN++; if (e.stagBefore[0] || e.stagBefore[1]) anyStag++; }
      if (e.stagBefore) for (let i = 0; i < 2; i++) {
        const me = e.stagBefore[i] >= 2, op = e.stagBefore[1 - i] >= 2;
        add(me && op ? 'both' : me ? 'meLoaded' : op ? 'opLoaded' : 'neither', e.picks[i].type);
      }
      let lossL = 0;
      if (e.res.w >= 0) { const l = 1 - e.res.w; lossL = e.res.dmg[l]; }
      const s = e.stag;
      if (s) {
        if (s.build) { builds++; built += s.build; }
        if (s.cash) { cashes++; cashCards += s.cash; cashSize[s.cash] = (cashSize[s.cash] || 0) + 1; if (s.cash >= 3) cash3++; lossL += s.cash; }
        if (s.clear) { clears++; clearCards += s.clear; }
        if (s.after && cfg.stagCap != null && s.after.some((x) => x >= cfg.stagCap)) capHit = true;
      }
      if (e.res.w >= 0) { const l = 1 - e.res.w; taken[l] += lossL; biggest[l] = Math.max(biggest[l], lossL); if (lossL >= 5) big5++; }
    }
    bigSum += Math.max(biggest[0], biggest[1]);
    if (capHit) capGames++;
    drawn += (g.g.players[0].stagDrawn || 0) + (g.g.players[1].stagDrawn || 0);
    if (g.winner >= 0) { decided++; const L = 1 - g.winner; if (taken[L] > 0 && biggest[L] >= 0.4 * taken[L]) swing40++; }
  }
  const sh = (r) => r ? ['P', 'B', 'G'].map((t) => ({ P: 'S', B: 'T', G: 'A' }[t] + ' ' + pct(r[t] / r.n))).join(' / ') + ` (${r.n})` : 'none';
  const head = `  swing: games where one clash (incl. a cash) was 40%+ of the loser's clash losses ${pct(swing40 / Math.max(1, decided))}; clashes costing the loser 5+ cards ${pct(big5 / Math.max(1, wins))}; biggest clash loss in a game ${(bigSum / n).toFixed(2)} on average`;
  if (!cfg.stagger) return head;
  return `${head}
  stagger: ${(builds / n / 2).toFixed(2)} builds per player a game (${(built / n / 2).toFixed(2)} cards); hands with any stagger on someone ${pct(anyStag / Math.max(1, handsN))}; cashes ${(cashes / n).toFixed(2)} a game (${(cashCards / Math.max(1, cashes)).toFixed(2)} cards each; ${(cashCards / Math.max(1, built)).toFixed(2)} of built cards cashed); clears ${(clears / n).toFixed(2)} a game (${(clearCards / Math.max(1, clears)).toFixed(2)} each; ${(clearCards / Math.max(1, built)).toFixed(2)} of built cleared); cash sizes ${Object.entries(cashSize).map(([k, c]) => k + ': ' + c).join(', ')}; cashes of 3+ ${pct(cash3 / Math.max(1, wins))} of decided clashes; games where someone reached the cap ${pct(capGames / n)}; stagger cards drawn from the pile ${(drawn / n).toFixed(2)} a game
  type mix by stagger (2+ = loaded): neither ${sh(st.neither)}; opponent loaded ${sh(st.opLoaded)}; I'm loaded ${sh(st.meLoaded)}; both ${sh(st.both)}`;
}
function autoStats(games) {
  const n = games.length;
  let wasted = 0, firstWin = 0, firstN = 0, fullOpp = 0, fullYes = 0, lightOpp = 0, lightYes = 0, heavyOpp = 0, heavyYes = 0;
  const gapF = { full: [0, 0], notFull: [0, 0] };
  for (const g of games) {
    for (const e of g.log) {
      if (e.wasted != null) wasted++;
      for (const d of e.decisions || []) if (d.kind === 'super') {
        if (d.full) { fullOpp++; if (d.yes) fullYes++; }
        if (d.heavy) { heavyOpp++; if (d.yes) heavyYes++; } else { lightOpp++; if (d.yes) lightYes++; }
        if (d.gap != null) { const k = d.full ? 'full' : 'notFull'; gapF[k][0] += d.gap; gapF[k][1]++; }
      }
    }
    const f = g.log.find((e) => e.res.w >= 0);
    if (f && g.winner >= 0) { firstN++; if (f.res.w === g.winner) firstWin++; }
  }
  let bursts = 0, burstVsSuper = 0, saved = 0, bOpp = { sup: [0, 0], heavy: [0, 0], light: [0, 0] }, sOpp = { can: [0, 0], cannot: [0, 0] }, supersBurst = 0;
  for (const g of games) for (const e of g.log) {
    if (e.burst) { bursts++; saved += e.burst.saved; if (e.burst.vsSuper) burstVsSuper++; }
    if (e.superUsed && e.superUsed.burst) supersBurst++;
    for (const d of e.decisions || []) {
      if (d.kind === 'burst') { const k = d.superUsed ? 'sup' : d.heavy ? 'heavy' : 'light'; bOpp[k][1]++; if (d.yes) bOpp[k][0]++; }
      if (d.kind === 'super' && d.oppCanBurst != null) { const k = d.oppCanBurst ? 'can' : 'cannot'; sOpp[k][1]++; if (d.yes) sOpp[k][0]++; }
    }
  }
  const r = (a) => `${pct(a[0] / Math.max(1, a[1]))} (${a[1]})`;
  const bl = cfg.burstPrice ? `\n  Burst: ${(bursts / n).toFixed(2)} a game (${pct(burstVsSuper / Math.max(1, bursts))} against a Super), ${(saved / Math.max(1, bursts)).toFixed(2)} cards saved each; Burst taken v a Supered hit ${r(bOpp.sup)}, v a plain heavy ${r(bOpp.heavy)}, v a plain light ${r(bOpp.light)}; Super taken when the loser could Burst ${r(sOpp.can)}, could not ${r(sOpp.cannot)}; Supers cancelled by a Burst ${(supersBurst / n).toFixed(2)} a game` : '';
  return `  loser Charge: wasted to the cap ${(wasted / n / 2).toFixed(2)} a player a game; first clash's winner wins the game ${pct(firstWin / Math.max(1, firstN))}; Super taken on heavy wins ${pct(heavyYes / Math.max(1, heavyOpp))} (${heavyOpp}), light wins ${pct(lightYes / Math.max(1, lightOpp))} (${lightOpp}), with a full meter ${pct(fullYes / Math.max(1, fullOpp))} (${fullOpp}); mean gap full ${(gapF.full[0] / Math.max(1, gapF.full[1])).toFixed(1)}, not full ${(gapF.notFull[0] / Math.max(1, gapF.notFull[1])).toFixed(1)}${bl}`;
}
function chargeStats(games, mine) {
  const n = games.length;
  const cls = { bank: {}, super: {}, burst: {}, all: {} };
  const add = (k, c) => { cls[k][c] = (cls[k][c] || 0) + 1; cls[k].n = (cls[k].n || 0) + 1; };
  let banks = 0, opp = { W: 0, L: 0 }, did = { W: 0, L: 0 }, miss = [0, 0], missOpp = [0, 0];
  let superKill = 0, supers = 0, superOpp = 0, superHeavy = 0, extra = 0, superLethal = 0, superByX = {};
  const gapSum = { heavy: [0, 0], light: [0, 0] };
  let unspent = 0, unspentW = 0, unspentL = 0, chAt = { 5: [0, 0], 10: [0, 0], 15: [0, 0] };
  let bigSum = 0, bigMax = 0, swing40 = 0, rounds = 0, players = 0;
  const bankGap = [0, 0, 0, 0], bg = { W: [0, 0], L: [0, 0] };
  for (const g of games) {
    rounds += g.rounds;
    let big = 0;
    const taken = [0, 0], biggest = [0, 0];
    for (const e of g.log) {
      if (e.res.w >= 0) {
        const l = 1 - e.res.w, d = e.dmg ?? e.res.dmg[l];
        taken[l] += d; biggest[l] = Math.max(biggest[l], d); big = Math.max(big, d);
      }
      if (e.superUsed) { supers++; extra += e.superUsed.extra; if (e.superUsed.lethal) superKill++; }
      for (const r of [5, 10, 15]) if (e.round === r && e.charge) { chAt[r][0] += e.charge[0] + e.charge[1]; chAt[r][1] += 2; }
      for (const d of e.decisions || []) {
        if (d.kind === 'bank' && d.yes) banks++;
        if (!mine(g, d.player)) continue;
        if (d.kind === 'bank') {
          opp[d.role]++; if (d.yes) did[d.role]++;
          missOpp[d.missing ? 1 : 0]++; if (d.yes) miss[d.missing ? 1 : 0]++; if (d.gap != null) { bankGap[d.missing ? 1 : 0] += d.gap; bg[d.role][0] += d.gap; bg[d.role][1]++; }
        } else if (d.kind === 'burst') {
        } else {
          superOpp++;
          if (d.yes) { if (d.heavy) superHeavy++; superByX[d.x] = (superByX[d.x] || 0) + 1; }
          if (d.gap != null) { const k = d.heavy ? 'heavy' : 'light'; gapSum[k][0] += d.gap; gapSum[k][1]++; }
        }
        if (d.gap != null) { const c = classify(d.gap); add(d.kind, c); add('all', c); }
      }
    }
    bigSum += big; bigMax = Math.max(bigMax, big);
    if (g.winner >= 0 && taken[1 - g.winner] > 0 && biggest[1 - g.winner] >= 0.4 * taken[1 - g.winner]) swing40++;
    const p = g.g.players;
    unspent += p[0].charge.length + p[1].charge.length; players += 2;
    if (g.winner >= 0) { unspentW += p[g.winner].charge.length; unspentL += p[1 - g.winner].charge.length; }
  }
  const sh = (o) => (o && o.n ? ['clearGood', 'leanGood', 'close', 'leanBad', 'clearBad'].map((c) => `${c} ${pct((o[c] || 0) / o.n)}`).join(', ') + ` (${o.n})` : 'none');
  const out = [];
  if (cfg.bank !== 'loserauto') out.push(`  banks ${(banks / players).toFixed(2)} per player per game; bank rate as winner ${pct(did.W / Math.max(1, opp.W))} (${opp.W}), as loser ${pct(did.L / Math.max(1, opp.L))} (${opp.L}); when the kept hand would miss a type ${pct(miss[1] / Math.max(1, missOpp[1]))} (${missOpp[1]}), otherwise ${pct(miss[0] / Math.max(1, missOpp[0]))}; mean bank gap missing ${(bankGap[1] / Math.max(1, missOpp[1])).toFixed(1)}, not ${(bankGap[0] / Math.max(1, missOpp[0])).toFixed(1)}, winner ${(bg.W[0] / Math.max(1, bg.W[1])).toFixed(1)}, loser ${(bg.L[0] / Math.max(1, bg.L[1])).toFixed(1)}`);
  const sp = Object.values(superByX).reduce((a, b) => a + b, 0);
  out.push(`  Supers ${(supers / n).toFixed(2)} a game (taken at ${pct(sp / Math.max(1, superOpp))} of ${superOpp} chances); on heavy cards ${pct(superHeavy / Math.max(1, sp))}; by +x ${Object.entries(superByX).map(([x, c]) => `+${x} ${pct(c / sp)}`).join(', ')}; mean gap heavy ${(gapSum.heavy[0] / Math.max(1, gapSum.heavy[1])).toFixed(1)}, light ${(gapSum.light[0] / Math.max(1, gapSum.light[1])).toFixed(1)}`);
  out.push(`  Supers that turned a survivable hit into a knock-out ${pct(superKill / Math.max(1, supers))}; ${cfg.bank === 'loserauto' ? `extra damage per Super ${(extra / Math.max(1, supers)).toFixed(2)}` : `damage bought per banked card ${(extra / Math.max(1, banks)).toFixed(2)}`}; Charge held at round 5/10/15 ${[5, 10, 15].map((r) => (chAt[r][0] / Math.max(1, chAt[r][1])).toFixed(2)).join(' / ')}; unspent at the end ${(unspent / players).toFixed(2)} a player (winner ${(unspentW / n).toFixed(2)}, loser ${(unspentL / n).toFixed(2)})`);
  out.push(`  biggest single-clash loss ${(bigSum / n).toFixed(2)} on average, max ${bigMax}; games where one clash was 40%+ of the loser's clash losses ${pct(swing40 / n)}`);
  if (cfg.bank !== 'loserauto') out.push(`  Mark's test — bank: ${sh(cls.bank)}`);
  out.push(`  Mark's test — Super: ${sh(cls.super)}`);
  if (cfg.burstPrice) out.push(`  Mark's test — Burst: ${sh(cls.burst)}`);
  if (cfg.bank !== 'loserauto') out.push(`  Mark's test — all: ${sh(cls.all)}`);
  return out.join('\n');
}

if (cmd === 'mirror') {
  console.log(mirrorStats(opt('--bot', 'sound'), N, SEED));
} else if (cmd === 'vs') {
  const r = vs(pos[1], pos[2], N, SEED);
  console.log(`${r.a}${FA ? ' (' + FA + ')' : ''} v ${r.b}${FB ? ' (' + FB + ')' : ''}: ${r.a} wins ${pct(r.win)} (±${ci(r.win, r.n)}), draws ${pct(r.draws)}, rounds ${r.rounds.toFixed(1)}, ${r.n} games; plays Strike/Throw/Armour — A ${r.mixA}, B ${r.mixB}${r.chs}`);
  if (cfg.icons) { const I = iconStats, t = I.on + I.off; console.log(`  icon cards: ${t} plays, ${(100 * I.on / Math.max(1, t)).toFixed(0)}% in their spot; win ${(100 * I.onWin / Math.max(1, I.on)).toFixed(0)}% in spot, ${(100 * I.offWin / Math.max(1, I.off)).toFixed(0)}% out of spot`); }
} else if (cmd === 'ladder') {
  const bots = (opt('--bots', 'random,thumb,half,blind,heavy,light')).split(',');
  for (const b of bots) {
    const r = vs(b, REF, N, SEED);
    console.log(`${b.padEnd(11)} v ${REF}: ${pct(r.win)} (±${ci(r.win, r.n)}), draws ${pct(r.draws)}, rounds ${r.rounds.toFixed(1)}, ${r.n} games${r.chs}`);
  }
}
