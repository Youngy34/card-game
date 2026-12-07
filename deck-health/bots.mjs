// Bots for the deck-health duel v0.
//  greedy — plays the card with the best average value assuming the opponent plays any card in
//           their hand evenly (hands sampled from public info). The ladder's reference player:
//           level with 'sound' head to head, and it punishes weak play. 'greedyblind' ignores face-up cards.
//  sound  — solves each clash as a small Bayesian game: samples the opponent's possible hands from
//           what's public (decklist, face-up discards, face-up returned cards), values outcomes by a
//           win-chance table over both deck counts (so lethal is exact), and plays the mixed strategy
//           regret matching converges to. Sensible discards (keep every type, then variety, then weight).
//  blind  — sound, but ignores the opponent's face-up returned cards (treats their hand as unknown).
//  half   — sound, but half its plays are a random card.
//  thumb  — rules-of-thumb player: random type among those held; Pressure plays its fastest,
//           Break its heaviest, Guard any. Sound discards. No reading.
//  heavy / light — always the heaviest / lightest card (lazy). Sound discards.
//  random — random card, random discards, random heal.
import { TYPES, BEATS, clash, movesOf, single, playable, zoneBoost, buffsOf, effCost, buffRank, countBonus, payPick, covers, ZONE_OF, zoneDist, zoneMult, linksIn, isPayoff, fxBonus, fxRank, fxWinner } from './engine.mjs';

// ---- win-chance table over deck counts (health) -------------------------------------------
const DIST = [
  [1, 0.3],
  [2, 0.4],
  [3, 0.3],
];
const MAXH = 40;
const W = [];
for (let a = 0; a <= MAXH; a++) W.push(new Float64Array(MAXH + 1));
for (let s = 0; s <= 2 * MAXH; s++) {
  for (let a = Math.max(0, s - MAXH); a <= Math.min(MAXH, s); a++) {
    const b = s - a;
    let v = 0;
    for (const [d, p] of DIST) {
      v += 0.5 * p * (d > a ? 0 : W[a - d][b]);
      v += 0.5 * p * (d > b ? 1 : W[a][b - d]);
    }
    W[a][b] = v;
  }
}
export function winChance(me, op) {
  return W[Math.min(MAXH, me)][Math.min(MAXH, op)];
}

// Bilinear win chance for fractional (effective) health.
export function winChanceF(me, op) {
  me = Math.max(0, Math.min(MAXH, me)); op = Math.max(0, Math.min(MAXH, op));
  const a = Math.floor(me), b = Math.floor(op), fa = me - a, fb = op - b;
  const a1 = Math.min(MAXH, a + 1), b1 = Math.min(MAXH, b + 1);
  return (1 - fa) * (1 - fb) * W[a][b] + fa * (1 - fb) * W[a1][b] + (1 - fa) * fb * W[a][b1] + fa * fb * W[a1][b1];
}
// Charge-aware state value (−1..1): effective health = deck + k × Charge (unspent Charge is worth k a
// card while the game goes on; a dead player is −1 whatever their Charge).
// ev: { k (my Charge), kOp (theirs), mySuper (I can Super), opSuper }.
export function evOf(v, opts = {}, purpose = 'play') {
  const k = (purpose === 'bank' ? opts.kb : opts.ks) ?? opts.k ?? v.cfg.k ?? 0.4;
  return { k: opts.noSuper && !v.cfg.burstPrice ? 0 : k, kOp: opts.k ?? v.cfg.k ?? 0.4, mySuper: !opts.noSuper, opSuper: true,
    myBurst: !opts.noBurst, opBurst: true, mode: opts.kmode ?? v.cfg.kmode ?? 'health', km: opts.km, bp: opts.bp, kd: opts.kd, sv: opts.sv, kw: opts.kw, mv: opts.mv, noWall: opts.noWall, noIcon: opts.noIcon, su: opts.su,
    bv: opts.bv, cw: opts.cw, wm: opts.wm, noBuff: opts.noBuff, noOpMeter: opts.noOpMeter, noLinks: opts.noLinks, noKd: opts.noKd, kdv: opts.kdv };
}
function stateValue(myDeck, opDeck, myCh, opCh, ev) {
  if (myDeck < 0) return -1;
  if (opDeck < 0) return 1;
  // 'threat': Charge is a threat to the other player's health (it can't keep you alive).
  if (ev.mode === 'threat') return 2 * winChanceF(myDeck - ev.kOp * opCh, opDeck - ev.k * myCh) - 1;
  return 2 * winChanceF(myDeck + ev.k * myCh, opDeck + ev.kOp * opCh) - 1;
}
// Value after a keep-model clash won by side w (0 = me) with +x; the winner Supers if it's worth it.
// Super / Burst subgame after a clash won by side w (0 = me) with +x. S, B: Super used, Burst used.
// Returns my value for given S, B (null = infeasible).
function sbValue(st, w, x, cfg, ev, S, B) {
  const price = cfg.superPrice || 0, bp = cfg.burstPrice, cap = cfg.chargeCap ?? Infinity;
  const add = Math.min(x, cfg.supercap ?? Infinity), me = w === 0;
  const Wd = me ? st.myDeck : st.opDeck, Wc = me ? st.myCh : st.opCh, Ld = me ? st.opDeck : st.myDeck, Lc = me ? st.opCh : st.myCh;
  if (S && !(price && Wc >= price && (me ? ev.mySuper : ev.opSuper))) return null;
  if (B && !(Lc >= bp && (me ? ev.opBurst : ev.myBurst))) return null;
  const loss = B ? 1 : x + 1 + (S ? add : 0);
  const wc = S ? Wc - price : Wc, lc = B ? Lc - bp : Math.min(cap, Lc + 1);
  if (loss > Ld) return me ? 1 : -1;
  return me ? stateValue(Wd, Ld - loss, wc, lc, ev) : stateValue(Ld - loss, Wd, lc, wc, ev);
}
// Value of the subgame for me, both sides choosing well in the rule's order.
function burstGame(st, w, x, cfg, ev) {
  const me = w === 0;
  const winBest = (vs) => (me ? Math.max(...vs) : Math.min(...vs));
  const losBest = (vs) => (me ? Math.min(...vs) : Math.max(...vs));
  const opts = (vs) => vs.filter((u) => u !== null);
  if (cfg.burstOrder === 'loser')
    return losBest(opts([0, 1].map((B) => { const r = opts([0, 1].map((S) => sbValue(st, w, x, cfg, ev, S, B))); return r.length ? winBest(r) : null; })));
  return winBest(opts([0, 1].map((S) => { const r = opts([0, 1].map((B) => sbValue(st, w, x, cfg, ev, S, B))); return r.length ? losBest(r) : null; })));
}
function keepValue(st, w, x, cfg, ev) {
  if (cfg.burstPrice && cfg.bank === 'loserauto') return burstGame(st, w, x, cfg, ev);
  const price = cfg.superPrice || 0;
  const add = Math.min(x, cfg.supercap ?? Infinity);
  // loserauto: a loss also costs the played card, which goes to the loser's Charge (up to the cap).
  const auto = cfg.bank === 'loserauto', cap = cfg.chargeCap ?? Infinity;
  const extra = auto ? 1 : 0;
  const gain = (ch) => (auto && price && ch < cap ? 1 : 0);
  if (w === 0) {
    const L = x + extra, oc = st.opCh + gain(st.opCh);
    const no = L > st.opDeck ? 1 : stateValue(st.myDeck, st.opDeck - L, st.myCh, oc, ev);
    if (!price || !ev.mySuper || st.myCh < price) return no;
    const yes = L + add > st.opDeck ? 1 : stateValue(st.myDeck, st.opDeck - L - add, st.myCh - price, oc, ev);
    return Math.max(no, yes);
  }
  const L = x + extra, mc = st.myCh + gain(st.myCh);
  const no = L > st.myDeck ? -1 : stateValue(st.myDeck - L, st.opDeck, mc, st.opCh, ev);
  if (!price || !ev.opSuper || st.opCh < price) return no;
  const yes = L + add > st.myDeck ? -1 : stateValue(st.myDeck - L - add, st.opDeck, mc, st.opCh - price, ev);
  return Math.min(no, yes);
}

// Value (−1..1) for me of a clash between my card a and their card b.
// Stagger (cfg.stagger): health is deck + stagger pile; each stagger card on a player is valued as a threat of
// cfg.sv (default 0.6) of a card against them. A bot that ignores stagger (cfg.stagger off in its view) still
// counts its stagger cards as health.
function momentumValue(v, a, b, cfg, ev) {
  const A = a.cards ? a.cards[0] : a, B = b.cards ? b.cards[0] : b, L = cfg.track || 4;
  const km = ev.km ?? cfg.km ?? 0.02, bp = ev.bp ?? cfg.bp ?? 0.1, kd = ev.kd ?? cfg.kd ?? 0.03;
  const raw = v.marker - (v.myBurnt ? 0 : A.cost || 0) + (v.opBurnt ? 0 : B.cost || 0);
  const ov = !!cfg.overshoot;
  const oMe = ov ? Math.max(0, -L - raw) : 0, oOp = ov ? Math.max(0, raw - L) : 0; // overshoot costs cards
  const burnMe = !ov && raw < -L, burnOp = !ov && raw > L;
  let m = Math.max(-L, Math.min(L, raw));
  const tie = cfg.tieRule === 'token' ? (v.myToken ? 0 : 1) : m > 0 ? 0 : m < 0 ? 1 : v.lastLoserMe == null ? (v.myToken ? 0 : 1) : v.lastLoserMe ? 0 : 1;
  const r = clash(A, B, 0, 0, { token: true, heal: false }, tie);
  const W = r.w === 0 ? A : B;
  let loss = 1 + W.x;
  if (cfg.zones) { const zb = zoneBoost(v.marker); if (W.type === zb[r.w]) loss++; } // zones read before the reveal (my side = index 0)
  const mode = cfg.stagMode || 'bonus', meW = r.w === 0;
  if (cfg.stagger && mode === 'grey' && W.type === 'P') loss = 1; // the +x goes to the pile instead
  let myLoss = (r.w === 1 ? loss : 0) + oMe, opLoss = (r.w === 0 ? loss : 0) + oOp;
  let myS = v.myStag || 0, opS = v.opStag || 0;
  const myH = v.myDeck + myS, opH = v.opDeck + opS;
  if (cfg.stagger) {
    const cap = cfg.stagCap ?? Infinity;
    const add = (s, deck) => Math.max(s, Math.min(cap, s + Math.min(mode === 'bonus' ? 1 : W.x, deck)));
    if (mode === 'combo') { if (meW) myS = 0; else opS = 0; }
    if (W.type === 'P') { if (meW) opS = add(opS, v.opDeck); else myS = add(myS, v.myDeck); }
    if (W.type === 'B') { if (meW) { opLoss += opS; opS = 0; } else { myLoss += myS; myS = 0; } }
    if (W.type === 'G' && mode !== 'combo') { if (meW) myS = 0; else opS = 0; }
  }
  const meOut = myLoss > myH, opOut = opLoss > opH;
  if (meOut && opOut) return 0;
  if (opOut) return 1;
  if (meOut) return -1;
  if (W.eff === 'absorb') m = Math.max(-L, Math.min(L, m + (r.w === 0 ? 1 : -1)));
  if (!ov && (v.myBurnt || v.opBurnt)) m = 0;
  const sv = cfg.stagger ? (ev.sv ?? cfg.sv ?? (mode === 'combo' ? 0.4 : 0.6)) : 0;
  let val = 2 * winChanceF(myH - myLoss - sv * myS, opH - opLoss - sv * opS) - 1;
  val += km * m - bp * burnMe + bp * burnOp;
  if (W.eff === 'knock') val += r.w === 0 ? kd : -kd;
  return val;
}
// Wall track (1 Dec): value of a clash for me. v.marker: + = towards the opponent's wall. Position is valued at
// kw per step towards their wall (a wall threat), on top of the health-based win chance.
// ---- meter buffs (4 Dec, evening): clash value under --meter all ------------------------------------
// Both players' buffs are public (meters are face up). For each side: pay the cost with the payment heuristic, read
// the buffs left, resolve speed / Parry / token, the hit (+x, count effects, Brace), the wall (push 2, cash +1), then
// both cards join the meters. Health = deck + discard + meter × wm (meter cycles: a card spent now is a card not
// returned later, so mid-game it's worth a card; the immediate out-check uses deck + discard only). The meter state is
// valued on top: bv a distinct buff, plus combo potential cw a counted copy for a finisher in hand (theirs: weighted by
// the chance they hold one). nobuff (ev.noBuff): values everything as if no buffs or effects existed.
// The chance the opponent holds a card that counts each kind of meter card. Returns [[p, count(meter)], ...].
// v1: Command Grab (counts Command Grabs), Rush (counts Jabs). v2: per type, a finisher counting it or that type's Super.
function finisherOdds(v, noLinks) {
  const gone = new Set([...v.opDiscard, ...(v.opChargeCards || [])].map((c) => c.id));
  const pool = (v.opDecklist || v.decklist).filter((c) => !gone.has(c.id));
  const N = Math.max(1, pool.length), h = v.opHandSize;
  const p = (ok) => { const u = pool.filter((c) => !c.plain && ok(c)).length; return u ? 1 - Math.pow(1 - u / N, h) : 0; };
  if (pool.some((c) => c.marks || 'buff' in c)) {
    const out = TYPES.map((t) => [p((c) => c.count === t || (c.marks && c.marks.length >= 3 && c.type === t)), (m) => m.filter((c) => c.type === t).length]);
    // fighters (7 Dec): Link payoffs (Flurry +1 a Link, cashers +2 a Link, Backstab +1 at 2+)
    if (pool.some((c) => c.fx) && !noLinks) out.push([p((c) => c.pay === 'flurry'), linksIn], [p((c) => c.pay === 'cash'), (m) => 2 * linksIn(m)], [p((c) => c.pay === 'backstab'), (m) => (linksIn(m) >= 2 ? 1.5 : 0)]);
    return out;
  }
  return [[p((c) => c.name === 'Command Grab'), (m) => m.filter((c) => c.name === 'Command Grab').length], [p((c) => c.name === 'Rush'), (m) => m.filter((c) => c.name === 'Jab').length]];
}
// ---- positional buffs (5 Dec) ----------------------------------------------------------------------
// Liveness weight of a buff whose zone is d marker steps away: 1 in it, 0.5 one step away, 0.25 otherwise.
const LIVE_W = (d) => (d === 0 ? 1 : d === 1 ? 0.5 : 0.25);
// Marker distribution from a player's side (cfg.zsh = [share |m| = 0, 1, 2], measured from the Sound mirror; each
// non-zero value split evenly between the two sides).
function markerDist(cfg) {
  const [c, a1, a2] = cfg.zsh || [0.45, 0.35, 0.2];
  return [[-2, a2 / 2], [-1, a1 / 2], [0, c], [1, a1 / 2], [2, a2 / 2]];
}
// Meter-value weight of a buff at marker mi (my side): Z0 / C 1; Z1 its liveness; Z2 (1 + liveness) / 2.
function zoneWeight(arm, b, mi) {
  if (!ZONE_OF[b] || (arm !== 'Z1' && arm !== 'Z2')) return 1;
  const p = LIVE_W(zoneDist(b, mi));
  return arm === 'Z1' ? p : (1 + p) / 2;
}
// A buff's weight and its expected size for a bot that ignores the track (+nowall): averaged over the marker distribution.
function blindAvg(cfg, f) { return markerDist(cfg).reduce((s, [m, q]) => s + q * f(m), 0); }
function buffW(cfg, ev, b, mi) {
  const arm = cfg.zb;
  if (ev.noWall && arm) return blindAvg(cfg, (m) => zoneWeight(arm, b, m));
  return zoneWeight(arm, b, mi);
}
function buffK(cfg, ev, b, mi) {
  const arm = cfg.zb;
  if (ev.noWall && arm) return blindAvg(cfg, (m) => zoneMult(arm, b, m));
  return zoneMult(arm, b, mi);
}
// Payment keep weight: liveness at the reveal (all live for +nowall and Z0).
export function payWeight(cfg, ev, mi) {
  const arm = cfg.zb;
  if ((arm !== 'Z1' && arm !== 'Z2') || (ev && ev.noWall)) return null;
  return (b) => zoneWeight(arm, b, mi);
}
function buffSide(v, me, card, ev) {
  const cache = (v._bc ||= new Map());
  const key = (me ? 'm' : 'o') + card.name + (card.plain ? 'p' : '') + (ev.noBuff ? 'n' : '') + (ev.noOpMeter ? 'x' : '') + (ev.noWall ? 'w' : '') + (ev.noLinks ? 'l' : '');
  let s = cache.get(key);
  if (s) return s;
  const meter = (me ? v.myChargeCards : v.opChargeCards) || [];
  if (!me && ev.noOpMeter) {
    // nometer (v2): can't see their meter — assumes it covers any cost and carries no buffs or counts
    const c = card.cost || 0, n = Math.min(c, meter.length);
    s = { short: 0, paidN: n, after: meter.slice(n), buffs: buffsOf([]), rank: card.rank, blind: true };
  } else if (ev.noBuff) {
    const c = card.cost || 0;
    if (card.marks) { const { paid, short } = payPick(meter, c, card, null); const ids = new Set(paid.map((x) => x.id)); s = { short, paidN: paid.length, after: meter.filter((m) => !ids.has(m.id)), buffs: buffsOf([]), rank: card.rank }; }
    else { const n = Math.min(c, meter.length); s = { short: c - n, paidN: n, after: meter.slice(n), buffs: buffsOf([]), rank: card.rank }; }
  } else {
    const c = effCost(card, meter);
    const hand = me ? v.hand.filter((h) => h.id !== card.id) : null;
    const { paid, short } = c ? payPick(meter, c, card, hand, null, payWeight(v.cfg, ev, me ? v.marker : -v.marker), ev.noLinks) : { paid: [], short: 0 };
    const ids = new Set(paid.map((x) => x.id));
    const after = paid.length ? meter.filter((m) => !ids.has(m.id)) : meter;
    const buffs = buffsOf(after);
    s = { short, paidN: paid.length, after, buffs, rank: buffRank(card, buffs), hand };
  }
  cache.set(key, s);
  return s;
}
function meterWorth(after, hand, odds, ev, cfg, mi = 0) {
  if (ev.noBuff) return 0;
  const bv = ev.bv ?? cfg.bv ?? 0.2, cw = ev.cw ?? cfg.cw ?? 0.3;
  // positional buffs: each distinct buff weighted by its chance of being live next clash (mi: the marker after this clash)
  let val = 0;
  for (const b of buffsOf(after)) val += bv * buffW(cfg, ev, b, mi);
  if (hand) {
    // combo potential: the best count a held card would get (v2: finishers count their type; a Super, its type up to
    // its coloured marks; v1: Command Grab counts Command Grabs, Rush counts Jabs)
    let best = 0;
    for (const h of hand) {
      if (h.plain) continue;
      let n = 0;
      if (h.count) n = after.filter((c) => c.type === h.count).length;
      else if (h.marks && h.marks.length >= 3) n = Math.min(h.marks.filter((m) => m === h.type).length, after.filter((c) => c.type === h.type).length);
      else if (!('buff' in h) && h.name === 'Command Grab') n = after.filter((c) => c.name === 'Command Grab').length;
      else if (!('buff' in h) && h.name === 'Rush') n = after.filter((c) => c.name === 'Jab').length;
      else if (h.fx && !ev.noLinks && isPayoff(h)) { const L = linksIn(after); n = h.pay === 'flurry' ? L : h.pay === 'cash' ? 2 * L : L >= 2 ? 1.5 : 0; }
      best = Math.max(best, n);
    }
    val += cw * best;
  } else if (odds) val += cw * Math.max(0, ...odds.map(([p, f]) => p * f(after)));
  return val;
}
function buffValue(v, a, b, cfg, ev) {
  const A = a.cards ? a.cards[0] : a, B = b.cards ? b.cards[0] : b;
  const L = cfg.wallTrack || 2, cap = cfg.meterCap ?? 3, kw = ev.kw ?? cfg.kw ?? 0.03, wm = ev.wm ?? cfg.wm ?? 1;
  const S = [buffSide(v, true, A, ev), buffSide(v, false, B, ev)];
  // fighters (7 Dec): Links after costs; Knockdown (a downed player's Strikes are typeless). +nolinks / +nokd: as if they didn't exist.
  const fx = A.fx || B.fx, kdOn = fx && !ev.noKd, lkOn = fx && !ev.noLinks;
  const dn = kdOn ? [!!v.myDown, !!v.opDown] : [false, false];
  const lk = lkOn ? [linksIn(S[0].after), S[1].blind ? 0 : linksIn(S[1].after)] : [0, 0];
  const r0 = lkOn ? fxRank({ ...A, rank: S[0].rank }, lk[0]) : S[0].rank, r1 = lkOn ? fxRank({ ...B, rank: S[1].rank }, lk[1]) : S[1].rank;
  const t0 = dn[0] && A.type === 'P' ? null : A.type, t1 = dn[1] && B.type === 'P' ? null : B.type;
  let w;
  if (!t0 || !t1) { w = fxWinner(t0, t1, r0, r1); if (w === -1) w = v.myToken ? 0 : 1; }
  else if (A.type !== B.type) w = BEATS[A.type] === B.type ? 0 : 1;
  else if (r0 !== r1) w = r0 < r1 ? 0 : 1;
  else {
    const p0 = S[0].buffs.has('Parry'), p1 = S[1].buffs.has('Parry');
    w = p0 !== p1 ? (p0 ? 0 : 1) : v.myToken ? 0 : 1;
  }
  const meW = w === 0, Wc = meW ? A : B, Lc = meW ? B : A, sw = S[w], sl = S[1 - w];
  let hit = Wc.x + (ev.noBuff || sw.blind ? 0 : countBonus(Wc, sw.after, Lc));
  if (fx && !ev.noBuff && !sw.blind) hit += fxBonus(lkOn ? Wc : { ...Wc, pay: Wc.pay === 'splash' ? 'splash' : null }, lk[w], dn[1 - w]);
  // positional buffs (5 Dec): sizes read at the current zone (+nowall: averaged over where the marker might be)
  const mw = meW ? v.marker : -v.marker, ml = -mw;
  if (sw.buffs.has('Pressure')) hit += buffK(cfg, ev, 'Pressure', mw);
  if (sl.buffs.has('Brace') && hit > 0) hit = Math.max(0, hit - buffK(cfg, ev, 'Brace', ml));
  let myLoss = 1 + S[0].short - S[0].paidN + (meW ? 0 : hit), opLoss = 1 + S[1].short - S[1].paidN + (meW ? hit : 0);
  // the wall (v.marker + = towards their wall). +nowall under the buffs rules (5 Dec): the marker is treated as always
  // at the centre and the track does nothing (no moves, cash, splats or kw); a Grip buff still counts at its average size.
  const blindW = ev.noWall && cfg.zb;
  let m = blindW ? 0 : v.marker;
  if (blindW || cfg.noTrack) {
    if (Wc.type === 'B') { const g = sw.buffs.has('Clinch') ? buffK(cfg, ev, 'Clinch', mw) : 0, add = (cfg.noTrack && cfg.zb === 'C' ? 1 : 0) + g; if (meW) opLoss += add; else myLoss += add; }
  } else if (Wc.type === 'P') {
    m += (sw.buffs.has('Haymaker') ? 2 : 1) * (meW ? 1 : -1);
    if (m > L) { opLoss++; m = L; } else if (m < -L) { myLoss++; m = -L; }
  } else if (Wc.type === 'G') {
    m += meW ? -1 : 1;
    if (m > L) { opLoss++; m = L; } else if (m < -L) { myLoss++; m = -L; }
  } else {
    const cash = Math.abs(m) + (sw.buffs.has('Clinch') ? buffK(cfg, ev, 'Clinch', mw) : 0);
    if (meW) opLoss += cash; else myLoss += cash;
    m = 0;
  }
  // cashers discard their owner's Links (to the discard: still health); a Knockdown win is worth kdv cards to the winner
  let a0 = S[0].after, a1 = S[1].after;
  if (lkOn && A.pay === 'cash' && !A.plain) { const n0 = a0.length; a0 = a0.filter((m) => !(m.link && !m.plain)); myLoss -= n0 - a0.length; }
  if (lkOn && B.pay === 'cash' && !B.plain) { const n1 = a1.length; a1 = a1.filter((m) => !(m.link && !m.plain)); opLoss -= n1 - a1.length; }
  if (kdOn && Wc.kd && !Wc.plain && !dn[1 - w]) { const kv = ev.kdv ?? cfg.kdv ?? 0.6; if (meW) opLoss += kv; else myLoss += kv; }
  // both cards join the meters; overflow returns to the discard
  const myAfter = a0.length >= cap ? [...a0.slice(a0.length - cap + 1), A] : [...a0, A];
  const opAfter = a1.length >= cap ? [...a1.slice(a1.length - cap + 1), B] : [...a1, B];
  myLoss -= a0.length + 1 - myAfter.length; opLoss -= a1.length + 1 - opAfter.length;
  const meOut = myLoss > v.myDeck, opOut = opLoss > v.opDeck;
  if (meOut && opOut) return cfg.lastWinner ? (meW ? 1 : -1) : 0;
  if (opOut) return 1;
  if (meOut) return -1;
  const odds = ev.noBuff || ev.noOpMeter ? null : ev.noLinks ? (v._fon ||= finisherOdds(v, true)) : (v._fo ||= finisherOdds(v));
  const myH = v.myDeck - myLoss + wm * myAfter.length + meterWorth(myAfter, S[0].hand || v.hand, null, ev, cfg, m);
  const opH = v.opDeck - opLoss + wm * opAfter.length + meterWorth(opAfter, null, odds, ev, cfg, -m);
  return 2 * winChanceF(myH, opH) - 1 + (blindW ? 0 : kw * m);
}
function wallValue(v, a, b, cfg, ev) {
  if (cfg.meterAll) return buffValue(v, a, b, cfg, ev);
  let A = a.cards ? a.cards[0] : a, B = b.cards ? b.cards[0] : b;
  const L = cfg.wallTrack || 2;
  // piles (4 Dec): a loaded Feint makes this card speed +2 (public, both sides)
  if (cfg.piles && v.myEffect === 'feint') A = { ...A, rank: A.rank - 2 };
  if (cfg.piles && v.opEffect === 'feint') B = { ...B, rank: B.rank - 2 };
  const kw = ev.kw ?? cfg.kw ?? 0.03;
  // position icons (3 Dec): read from the marker unless this bot ignores the track or the icons
  const mk = cfg.icons && !ev.noWall && !ev.noIcon ? v.marker : null;
  const r = clash(A, B, 0, 0, { token: true, heal: false }, v.myToken ? 0 : 1, mk);
  if (r.w === -3) return dodgeValue(v, A, B, cfg, ev, kw);
  const W = r.w === 0 ? A : B, meW = r.w === 0;
  const hx = W.x + (cfg.hitPlus || 0), wd = cfg.winDiscard ? 1 : 0; // 2 Dec: hit bonus; the winner's card used up
  let myLoss = meW ? wd : 1 + hx, opLoss = meW ? 1 + hx : wd;
  let m = v.marker;
  // nowall under costs (2 Dec, late): value the clash with the track switched off (no moves, cash or splats)
  const blind = ev.noWall && cfg.costs;
  if (blind) m = 0;
  const push = blind ? () => {} : (dir) => { m += dir; if (m > L) { opLoss++; m = L; } else if (m < -L) { myLoss++; m = -L; } };
  if (W.type === 'P') push(meW ? 1 : -1);
  if (W.type === 'G') push(meW ? -1 : 1);
  if (W.type === 'B' && !blind) {
    const onLoser = meW ? m > 0 : m < 0;
    const cash = cfg.wallCash === 'owner' ? (onLoser ? Math.abs(m) : 0) : Math.abs(m);
    if (meW) opLoss += cash; else myLoss += cash;
    if (cash || cfg.wallCash !== 'owner') m = 0;
  }
  // costs and meter (1 Dec, late): pay meter first, the rest in health; then the meter gains (loser's card,
  // Armour absorb), capped. A meter card is valued at mv of a card as a threat to the other player.
  let myM = 0, opM = 0, myS = 0, opS = 0;
  if (cfg.costs) {
    let ca = A.cost || 0, cb = B.cost || 0;
    const cap = cfg.meterCap ?? 3;
    // piles (4 Dec): a loaded Charge takes 2 off a cost
    if (cfg.piles && v.myEffect === 'charge' && ca) ca = Math.max(0, ca - 2);
    if (cfg.piles && v.opEffect === 'charge' && cb) cb = Math.max(0, cb - 2);
    const pa = Math.min(ca, v.myCharge || 0), pb = Math.min(cb, v.opCharge || 0);
    myLoss += ca - pa; opLoss += cb - pb;
    myM = (v.myCharge || 0) - pa; opM = (v.opCharge || 0) - pb;
    if (cfg.piles) {
      // spent meter goes to the discard, which is still health; a losing set-up loads instead of becoming meter
      // (no card lost); meter overflow goes to the discard (no card lost)
      myLoss -= pa; opLoss -= pb;
      if (meW) { if (B.setup || opM >= cap) opLoss -= 1; else opM += 1; }
      else { if (A.setup || myM >= cap) myLoss -= 1; else myM += 1; }
      // value of a loaded set-up (su cards of health): gained by playing one; a loaded Charge is lost if a costed card
      // uses it or a new set-up replaces it (a loaded Feint is used this clash whatever is played)
      const su = ev.su ?? cfg.su ?? 0.3;
      myS = (A.setup ? su : 0) + (v.myEffect === 'charge' && !(A.cost || 0) && !A.setup ? su : 0);
      opS = (B.setup ? su : 0) + (v.opEffect === 'charge' && !(B.cost || 0) && !B.setup ? su : 0);
    } else if (cfg.meterLoser) { if (meW) opM = Math.min(cap, opM + 1); else myM = Math.min(cap, myM + 1); }
    if (cfg.meterArmour && W.type === 'G') { if (meW) myM = Math.min(cap, myM + 1); else opM = Math.min(cap, opM + 1); }
  }
  const meOut = myLoss > v.myDeck, opOut = opLoss > v.opDeck;
  if (meOut && opOut) return cfg.lastWinner ? (meW ? 1 : -1) : 0;
  if (opOut) return 1;
  if (meOut) return -1;
  if (cfg.costs) { const mv = ev.mv ?? cfg.mv ?? 0.5; return 2 * winChanceF(v.myDeck - myLoss + myS - mv * opM, v.opDeck - opLoss + opS - mv * myM) - 1 + kw * m; }
  return 2 * winChance(v.myDeck - myLoss, v.opDeck - opLoss) - 1 + kw * m;
}
// Dodge (2 Dec): the dodger loses their Dodge card; a dodged card comes back, but its cost is spent. No meter, no move.
function dodgeValue(v, A, B, cfg, ev, kw) {
  let myLoss = A.type === 'D' ? 1 : 0, opLoss = B.type === 'D' ? 1 : 0, myM = v.myCharge || 0, opM = v.opCharge || 0;
  if (cfg.costs) {
    const pa = Math.min(A.cost || 0, myM), pb = Math.min(B.cost || 0, opM);
    myLoss += (A.cost || 0) - pa; opLoss += (B.cost || 0) - pb; myM -= pa; opM -= pb;
  }
  const meOut = myLoss > v.myDeck, opOut = opLoss > v.opDeck;
  if (meOut && opOut) return 0;
  if (opOut) return 1;
  if (meOut) return -1;
  const mv = ev.mv ?? cfg.mv ?? 0.5;
  return 2 * winChanceF(v.myDeck - myLoss - mv * opM, v.opDeck - opLoss - mv * myM) - 1 + kw * v.marker;
}
function outcomeValue(v, a, b, cfg, ev) {
  if (cfg && cfg.wall) return wallValue(v, a, b, cfg, ev || {});
  if (cfg && cfg.momentum) return momentumValue(v, a, b, cfg, ev || {});
  if (cfg && cfg.keep) {
    const r = clash(a, b, 0, 0, cfg, v.myToken ? 0 : 1);
    const st = { myDeck: v.myDeck, opDeck: v.opDeck, myCh: v.myCharge || 0, opCh: v.opCharge || 0 };
    return keepValue(st, r.w, r.w === 0 ? (a.x ?? a.cards[0].x) : (b.x ?? b.cards[0].x), cfg, ev || evOf(v));
  }
  const r = clash(a, b, v.myDiscard.length, v.opDiscard.length, cfg, v.myToken ? 0 : 1);
  const meDead = r.dmg[0] > v.myDeck;
  const opDead = r.dmg[1] > v.opDeck;
  if (meDead && opDead) return cfg && cfg.fasterWins && r.first >= 0 ? (r.first === 0 ? 1 : -1) : 0;
  if (meDead) return -1;
  if (opDead) return 1;
  return 2 * winChance(v.myDeck - r.dmg[0] + r.heal[0], v.opDeck - r.dmg[1] + r.heal[1]) - 1;
}

function pickWeighted(items, weights, R) {
  let t = R() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < items.length; i++) {
    t -= weights[i];
    if (t <= 0) return items[i];
  }
  return items[items.length - 1];
}

// Sample the opponent's possible hands.
function sampleHands(v, R, S, blind) {
  const gone = new Set([...v.opDiscard, ...(v.opChargeCards || [])].map((c) => c.id));
  if (blind === 'cheat') return { hands: Array.from({ length: S }, () => v._opHand), pool: v._opHand };
  const known = blind ? [] : v.opKnown;
  for (const c of known) gone.add(c.id);
  const pool = (v.opDecklist || v.decklist).filter((c) => !gone.has(c.id));
  const slots = v.opHandSize - known.length;
  const hands = [];
  for (let s = 0; s < S; s++) {
    const p = pool.slice();
    const h = known.slice();
    for (let k = 0; k < slots && p.length; k++) {
      const j = Math.floor(R() * p.length);
      h.push(p[j]);
      p[j] = p[p.length - 1];
      p.pop();
    }
    hands.push(v.cfg && v.cfg.momentum ? playable(h, v.opBurnt, v.opKnocked) : h);
  }
  return { hands, pool: pool.concat(known) };
}

// Regret matching (CFR+) on me (one type) v opponent (one type per sampled hand).
export function soundStrategy(v, R, opts = {}) {
  const S = opts.samples || 30, T = opts.iters || 200;
  const A = v.hand;
  const { hands } = sampleHands(v, R, S, opts.blind);
  const ids = new Map();
  const opCards = [];
  for (const h of hands) for (const c of h) if (!ids.has(c.id)) { ids.set(c.id, opCards.length); opCards.push(c); }
  const pay = A.map((a) => opCards.map((b) => outcomeValue(v, a, b, v.cfg)));
  const H = hands.map((h) => h.map((c) => ids.get(c.id)));
  const nA = A.length;
  const rMe = new Float64Array(nA), avg = new Float64Array(nA);
  const rOp = H.map((h) => new Float64Array(h.length));
  const sig = new Float64Array(nA);
  for (let t = 1; t <= T; t++) {
    let z = 0;
    for (let i = 0; i < nA; i++) z += rMe[i];
    for (let i = 0; i < nA; i++) sig[i] = z > 0 ? rMe[i] / z : 1 / nA;
    const uMe = new Float64Array(nA);
    for (let s = 0; s < S; s++) {
      const h = H[s], r = rOp[s];
      let zo = 0;
      for (let j = 0; j < h.length; j++) zo += r[j];
      const tau = new Float64Array(h.length);
      for (let j = 0; j < h.length; j++) tau[j] = zo > 0 ? r[j] / zo : 1 / h.length;
      // my values against this sample
      for (let i = 0; i < nA; i++) {
        let u = 0;
        for (let j = 0; j < h.length; j++) u += tau[j] * pay[i][h[j]];
        uMe[i] += u / S;
      }
      // opponent's values (they minimise my value)
      const vo = new Float64Array(h.length);
      let base = 0;
      for (let j = 0; j < h.length; j++) {
        let u = 0;
        for (let i = 0; i < nA; i++) u -= sig[i] * pay[i][h[j]];
        vo[j] = u;
        base += tau[j] * u;
      }
      for (let j = 0; j < h.length; j++) r[j] = Math.max(0, r[j] + vo[j] - base);
    }
    let baseMe = 0;
    for (let i = 0; i < nA; i++) baseMe += sig[i] * uMe[i];
    for (let i = 0; i < nA; i++) rMe[i] = Math.max(0, rMe[i] + uMe[i] - baseMe);
    for (let i = 0; i < nA; i++) avg[i] += t * sig[i];
  }
  const z = avg.reduce((s, x) => s + x, 0);
  return Array.from(avg, (x) => x / z);
}

// Two-sided version: neither player sees the other's hand. My possible hands are sampled the way
// the opponent sees them (my face-up cards + the rest from my unseen pool), with my real hand as one
// of them; theirs likewise. Decks are separate, so the two hands are independent and the opponent's
// mix collapses to one distribution over their cards each iteration (cheap).
function sampleMine(v, R, S) {
  const known = v.hand.filter((c) => v.myKnown.has(c.id));
  const gone = new Set([...v.myDiscard, ...(v.myChargeCards || [])].map((c) => c.id));
  for (const c of known) gone.add(c.id);
  const pool = (v.myDecklist || v.decklist).filter((c) => !gone.has(c.id));
  const out = [v.hand];
  for (let s = 1; s < S; s++) {
    const p = pool.slice(), h = known.slice();
    while (h.length < v.hand.length && p.length) {
      const j = Math.floor(R() * p.length);
      h.push(p[j]); p[j] = p[p.length - 1]; p.pop();
    }
    out.push(v.cfg && v.cfg.momentum ? playable(h, v.myBurnt, v.myKnocked) : h);
  }
  return out;
}
export function sound2Strategy(v, R, opts = {}) {
  const S = opts.samples || 30, T = opts.iters || 300;
  const cfg = v.cfg;
  const mine = sampleMine(v, R, S).map((h) => movesOf(h, cfg));
  const theirs = sampleHands(v, R, S, opts.blind).hands.map((h) => movesOf(h, cfg));
  const idx = (hs) => {
    const m = new Map(), mv = [];
    for (const h of hs) for (const x of h) if (!m.has(x.id)) { m.set(x.id, mv.length); mv.push(x); }
    return { mv, H: hs.map((h) => h.map((x) => m.get(x.id))) };
  };
  const A = idx(mine), B = idx(theirs);
  const ev = evOf(v, opts);
  const pay = A.mv.map((a) => B.mv.map((b) => outcomeValue(v, a, b, cfg, ev)));
  const rA = A.H.map((h) => new Float64Array(h.length));
  const rB = B.H.map((h) => new Float64Array(h.length));
  const avg0 = new Float64Array(A.H[0].length), avgQ = new Float64Array(B.mv.length);
  const rm = (r) => {
    let z = 0;
    for (const x of r) z += x;
    return Array.from(r, (x) => (z > 0 ? x / z : 1 / r.length));
  };
  for (let t = 1; t <= T; t++) {
    const P = new Float64Array(A.mv.length), Q = new Float64Array(B.mv.length);
    const sA = A.H.map((h, s) => { const g = rm(rA[s]); h.forEach((c, i) => (P[c] += g[i] / S)); return g; });
    const sB = B.H.map((h, s) => { const g = rm(rB[s]); h.forEach((c, j) => (Q[c] += g[j] / S)); return g; });
    const uA = A.mv.map((_, a) => { let u = 0; for (let b = 0; b < Q.length; b++) if (Q[b]) u += Q[b] * pay[a][b]; return u; });
    const uB = B.mv.map((_, b) => { let u = 0; for (let a = 0; a < P.length; a++) if (P[a]) u -= P[a] * pay[a][b]; return u; });
    A.H.forEach((h, s) => { let base = 0; h.forEach((c, i) => (base += sA[s][i] * uA[c])); h.forEach((c, i) => (rA[s][i] = Math.max(0, rA[s][i] + uA[c] - base))); });
    B.H.forEach((h, s) => { let base = 0; h.forEach((c, j) => (base += sB[s][j] * uB[c])); h.forEach((c, j) => (rB[s][j] = Math.max(0, rB[s][j] + uB[c] - base))); });
    for (let i = 0; i < avg0.length; i++) avg0[i] += t * sA[0][i];
    if (opts.withQ) for (let b = 0; b < Q.length; b++) avgQ[b] += t * Q[b];
  }
  const z = avg0.reduce((s, x) => s + x, 0);
  const out = { moves: mine[0], probs: Array.from(avg0, (x) => x / z) };
  if (opts.withQ) {
    // the opponent's solved mix over their possible moves, and my real hand's payoffs against each (exploiter)
    const zq = avgQ.reduce((s, x) => s + x, 0);
    out.opMoves = B.mv; out.Q = Array.from(avgQ, (x) => x / zq);
    // U: the opponent playing any card in their (sampled) hand evenly
    const U = new Array(B.mv.length).fill(0);
    for (const h of B.H) for (const j of h) U[j] += 1 / h.length / B.H.length;
    out.U = U;
    out.pay = A.H[0].map((ai) => pay[ai]);
  }
  return out;
}

// Greedy over moves: the move with the best average value, assuming the opponent plays a single card
// evenly, or (with EX on) an EX pair a share e of the time.
export function greedyMove(v, R, { blind = false, allow = 'all', e = 0.15, reader = false, ...rest } = {}) {
  const cfg = v.cfg;
  const ev = evOf(v, rest);
  const { hands } = sampleHands(v, R, 40, blind);
  let mine = movesOf(v.hand, cfg);
  if (allow === 'single') mine = mine.filter((m) => !m.ex);
  if (allow === 'pairfirst' && mine.some((m) => m.ex)) mine = mine.filter((m) => m.ex);
  const theirMoves = hands.map((h) => {
    const ms = movesOf(h, cfg);
    const singles = ms.filter((m) => !m.ex), pairs = ms.filter((m) => m.ex);
    const ep = pairs.length ? e : 0;
    let ws = ms.map((m) => [m, m.ex ? ep / pairs.length : (1 - ep) / singles.length]);
    if (reader) {
      // Reader: weight the opponent's cards by how often they've revealed each type this game (smoothed).
      const cnt = { P: 1, B: 1, G: 1, D: 1 };
      for (const t of v.opPlayed || []) cnt[t]++;
      ws = ws.map(([m, w]) => [m, w * cnt[m.type]]);
      const z = ws.reduce((a, [, w]) => a + w, 0);
      ws = ws.map(([m, w]) => [m, w / z]);
    }
    return ws;
  });
  let best = null, bv = -Infinity;
  for (const a of mine) {
    let u = 0;
    for (const tm of theirMoves) for (const [b, w] of tm) u += w * outcomeValue(v, a, b, cfg, ev);
    if (u > bv) { bv = u; best = a; }
  }
  return best;
}

// ---- discards and heals ---------------------------------------------------------------------
function combos(arr, n) {
  if (n === 0) return [[]];
  if (arr.length < n) return [];
  const out = [];
  for (let i = 0; i <= arr.length - n; i++) for (const rest of combos(arr.slice(i + 1), n - 1)) out.push([arr[i], ...rest]);
  return out;
}
function handScore(h) {
  const types = new Set(h.filter((c) => c.type !== 'D').map((c) => c.type)).size + (h.some((c) => c.type === 'D') ? 0.6 : 0);
  const kinds = new Set(h.map((c) => c.type + c.x)).size;
  const sx = h.reduce((s, c) => s + c.x, 0);
  const sr = h.reduce((s, c) => s + c.rank, 0);
  return 10 * types + 3 * kinds + 0.5 * sx - 0.01 * sr;
}
export function soundDiscard(v, n, R, back) {
  let best = null, bestS = -Infinity;
  for (const d of combos(v.hand, n)) {
    const ids = new Set(d.map((c) => c.id));
    const s = handScore([...v.hand.filter((c) => !ids.has(c.id)), ...(back ? [back] : [])]);
    if (s > bestS) { bestS = s; best = d; }
  }
  return best;
}
export function soundKeep(v, move) {
  let best = move.cards[0], bs = -Infinity;
  for (const c of move.cards) {
    const sc = handScore([...v.hand.filter((h) => !move.cards.some((m) => m.id === h.id)), c]);
    if (sc > bs) { bs = sc; best = c; }
  }
  return best;
}
export function soundHeal(v) {
  return v.myDiscard.slice().sort((a, b) => b.x - a.x || a.rank - b.rank)[0];
}
function randomDiscard(v, n, R) {
  const h = v.hand.slice();
  const out = [];
  for (let k = 0; k < n; k++) out.push(h.splice(Math.floor(R() * h.length), 1)[0]);
  return out;
}
const rnd = (arr, R) => arr[Math.floor(R() * arr.length)];

// ---- exploiter (2 Dec, late) ------------------------------------------------------------------
// Plays Sound's mix, but tallies what the opponent reveals against what Sound expected them to play (E, the sum of
// the solved mix Q's shares), at two levels:
//   - type by board state (marker from their side; with costs, their meter 0 / 1–2 / 3), backed off to the whole
//     memory's type ratio;
//   - card class over the whole memory (type × light / heavy / costed: light = +1–2, heavy = +3 or more, costed =
//     any cost), which catches a player who picks the wrong card within a type (v2, after the first ladder).
// Model weight of an opponent move: Q × (state type ratio) × (class ratio ÷ type ratio), ratios (O + k) / (E + k).
// It plays (1 − λ)·Sound + λ·the best response among Sound's own moves (share ≥ es), λ growing with how far the
// model is from Q (total variation over tv0, full at tv0 + tvs) and with the clashes seen.
// Memory lives on the bot: one game by default; sim.mjs --session keeps the bot for a run of games.
// opts.etype: type-only (v1, as in the first ladder).
const ETYPES = ['P', 'B', 'G', 'D'];
const classOf = (c) => c.type + ((c.cost || 0) > 0 ? 'c' : c.x >= 3 ? 'h' : 'l');
function exploitChooser(opts) {
  const k = opts.ek ?? 2, tv0 = opts.tv0 ?? 0.06, tvs = opts.tvs ?? 0.15, nC = opts.nc ?? 1, es = opts.es ?? 0.03;
  const useClass = !opts.etype, useU = useClass && !opts.nounif;
  // tallies: O (observed) and, for each hypothesis h (0 = Sound's mix Q, 1 = any card evenly U), E[h] (expected)
  const mem = { cells: new Map(), cls: new Map(), pending: null, LQ: 0, LU: 0, pU: 0 };
  const cellOf = (v) => {
    const m = -v.marker; // the marker from the opponent's side (+ = towards my wall)
    if (!v.cfg.costs) return 'm' + m;
    // deck v2 (marks): the type with 2+ cards in their meter (their Super's readiness), or none
    if (v.cfg.marks) { const om = v.opChargeCards || []; return 'm' + m + 't' + (TYPES.find((t) => om.filter((c) => c.type === t).length >= 2) || '-') + (v.opDown ? 'D' : v.myDown ? 'd' : ''); }
    const om = v.opCharge || 0;
    return 'm' + m + 'e' + (om === 0 ? 0 : om >= 3 ? 2 : 1);
  };
  const tally = (key) => { let c = mem.cells.get(key); if (!c) mem.cells.set(key, (c = { O: [0, 0, 0, 0], E: [[0, 0, 0, 0], [0, 0, 0, 0]], n: 0 })); return c; };
  const ctally = (key) => { let c = mem.cls.get(key); if (!c) mem.cls.set(key, (c = { O: 0, E: [0, 0] })); return c; };
  const cardOf = (b) => (b.cards ? b.cards[0] : b);
  return (v, R) => {
    const pc = v.opPlayedCards || [];
    if (mem.pending && pc.length === mem.pending.len + 1) {
      const card = pc[pc.length - 1], t = ETYPES.indexOf(card.type), ck = classOf(card), P = mem.pending;
      for (const key of [P.cell, 'all']) {
        const c = tally(key); c.n++; if (t >= 0) c.O[t]++;
        for (let h = 0; h < 2; h++) for (let i = 0; i < 4; i++) c.E[h][i] += P.tt[h][i];
      }
      ctally(ck).O++;
      for (let h = 0; h < 2; h++) for (const [kk, e] of P.cc[h]) ctally(kk).E[h] += e;
      // which explains their card better: Q or U? (log-likelihood by class; prior 1 in 4 for U)
      mem.LQ += Math.log(Math.max(0.02, P.cc[0].get(ck) || 0));
      mem.LU += Math.log(Math.max(0.02, P.cc[1].get(ck) || 0));
      mem.pU = useU ? 1 / (1 + 3 * Math.exp(mem.LQ - mem.LU)) : 0;
    }
    mem.pending = null;
    const st = sound2Strategy(v, R, { ...opts, withQ: true });
    const bases = [st.Q, st.U];
    const tt = [[0, 0, 0, 0], [0, 0, 0, 0]], cc = [new Map(), new Map()];
    st.opMoves.forEach((b, j) => {
      const t = ETYPES.indexOf(b.type), ck = classOf(cardOf(b));
      for (let h = 0; h < 2; h++) { if (t >= 0) tt[h][t] += bases[h][j]; cc[h].set(ck, (cc[h].get(ck) || 0) + bases[h][j]); }
    });
    const cell = cellOf(v);
    mem.pending = { len: pc.length, cell, tt, cc };
    const g = mem.cells.get('all'), c = mem.cells.get(cell);
    let probs = st.probs;
    if (g && g.n >= 2) {
      // each hypothesis's model: its base reweighted by the state type ratio and the within-type class ratio
      const modelOf = (h) => {
        const rG = g.O.map((o, i) => (o + k) / (g.E[h][i] + k));
        const r = c ? c.O.map((o, i) => (o + k * rG[i]) / (c.E[h][i] + k)) : rG;
        const rC = (ck) => { const x = mem.cls.get(ck); return x ? (x.O + k) / (x.E[h] + k) : 1; };
        const m = bases[h].map((q, j) => {
          const b = st.opMoves[j], t = ETYPES.indexOf(b.type);
          let w = q * (r[t] ?? 1);
          if (useClass && t >= 0) w *= rC(classOf(cardOf(b))) / rG[t];
          return w;
        });
        const z = m.reduce((s, x) => s + x, 0);
        return z > 0 ? m.map((x) => x / z) : bases[h];
      };
      const pU = mem.pU;
      const mQ = modelOf(0), mU = pU > 0.001 ? modelOf(1) : mQ;
      const qm = mQ.map((x, j) => (1 - pU) * x + pU * mU[j]);
      // distance from Q, over classes (types only in v1)
      const dist = new Map();
      st.opMoves.forEach((b, j) => { const key = useClass ? classOf(cardOf(b)) : b.type; dist.set(key, (dist.get(key) || 0) + qm[j] - st.Q[j]); });
      let tv = 0; for (const x of dist.values()) tv += Math.abs(x); tv /= 2;
      const nSeen = c ? c.n : 0;
      const lam = Math.min(1, Math.max(0, (tv - tv0) / tvs)) * ((nSeen + g.n / 2) / (nSeen + g.n / 2 + nC));
      if (lam > 0) {
        const u = st.pay.map((row) => row.reduce((s, p, j) => s + qm[j] * p, 0));
        // best response among the moves Sound itself plays (share ≥ es), so exploiting never reaches for a card
        // Sound rates as a mistake; against a player who looks random (pU ≥ 0.5), any move
        const floor = pU >= 0.5 ? -1 : es;
        let bi = -1; for (let i = 0; i < u.length; i++) if (st.probs[i] >= floor && (bi < 0 || u[i] > u[bi])) bi = i;
        if (bi < 0) { bi = 0; for (let i = 1; i < u.length; i++) if (u[i] > u[bi]) bi = i; }
        probs = st.probs.map((p, i) => (1 - lam) * p + (i === bi ? lam : 0));
      }
    }
    return pickWeighted(st.moves, probs, R);
  };
}

// ---- bots ----------------------------------------------------------------------------------
function makeBase(kind, opts = {}) {
  const sensible = { discard: (v, n, R, back) => soundDiscard(v, n, R, back), heal: (v) => soundHeal(v), keep: (v, m) => soundKeep(v, m) };
  switch (kind) {
    case 'sound1': {
      return {
        kind, ...sensible,
        choose(v, R) {
          if (v.hand.length === 1) return v.hand[0];
          return pickWeighted(v.hand, soundStrategy(v, R, opts), R);
        },
      };
    }
    case 'sound':
    case 'blind': {
      const blind = kind === 'blind';
      return {
        kind, ...sensible,
        choose(v, R) {
          if (v.hand.length === 1) return v.hand[0];
          const st = sound2Strategy(v, R, { ...opts, blind });
          return pickWeighted(st.moves, st.probs, R);
        },
      };
    }
    case 'rtype':
      // 3 Dec: picks a type at random among the types in hand, then the card Sound would play within that type
      // (Sound's mix renormalised inside the type). Measures what the type choice is worth among good play.
      return { kind, ...sensible, choose: (v, R) => {
        const st = sound2Strategy(v, R, opts);
        const types = [...new Set(st.moves.map((m) => m.type))];
        const t = types[Math.floor(R() * types.length)];
        const pr = st.probs.map((p, i) => (st.moves[i].type === t ? p + 1e-9 : 0));
        return pickWeighted(st.moves, pr, R);
      } };
    case 'exploit':
      return { kind, ...sensible, choose: exploitChooser(opts), exploit: true };
    case 'cheat':
      return { kind, ...sensible, choose: (v, R) => pickWeighted(v.hand, soundStrategy(v, R, { ...opts, blind: 'cheat' }), R) };
    case 'rplay':
      return { kind, ...sensible, choose: (v, R) => rnd(v.hand, R) };
    case 'rdisc':
      return {
        kind,
        choose: (v, R) => { const st = sound2Strategy(v, R, opts); return pickWeighted(st.moves, st.probs, R); },
        discard: (v, n, R) => randomDiscard(v, n, R),
        heal: (v, R) => rnd(v.myDiscard, R),
      };
    case 'greedy':
    case 'greedyblind':
      return { kind, ...sensible, choose: (v, R) => greedyMove(v, R, { ...opts, blind: kind === 'greedyblind' }) };
    case 'reader': // Greedy that reads the opponent's habits (type frequencies revealed this game)
      return { kind, ...sensible, choose: (v, R) => greedyMove(v, R, { ...opts, reader: true }) };
    case 'noex': // Greedy that never plays an EX pair
      return { kind, ...sensible, choose: (v, R) => greedyMove(v, R, { allow: 'single' }) };
    case 'alwaysex': // Greedy that always plays an EX pair when it holds one
      return { kind, ...sensible, choose: (v, R) => greedyMove(v, R, { allow: 'pairfirst' }) };
    case 'randomex': // uniform over every legal move, pairs included
      return {
        kind,
        choose: (v, R) => rnd(movesOf(v.hand, v.cfg), R),
        discard: (v, n, R) => randomDiscard(v, n, R),
        heal: (v, R) => rnd(v.myDiscard, R),
        keep: (v, m, R) => rnd(m.cards, R),
      };
    case 'onlyP':
    case 'onlyB':
    case 'onlyG': {
      // Lazy: always a card of one type when held (its fastest), otherwise a random card.
      const t = kind.slice(4);
      return {
        kind, ...sensible,
        choose: (v, R) => {
          const cs = v.hand.filter((c) => c.type === t).sort((a, b) => a.rank - b.rank);
          return cs.length ? cs[0] : rnd(v.hand, R);
        },
      };
    }
    case 'half':
      return {
        kind, ...sensible,
        choose(v, R) {
          if (R() < (opts.noise ?? 0.5)) return rnd(v.hand, R);
          const st = sound2Strategy(v, R, opts);
          return pickWeighted(st.moves, st.probs, R);
        },
      };
    case 'thumb':
      return {
        kind, ...sensible,
        choose(v, R) {
          let types = TYPES.filter((t) => v.hand.some((c) => c.type === t));
          if (v.myDown && types.length > 1) types = types.filter((t) => t !== 'P'); // knocked down: Strikes are dead
          // Dodge rule of thumb (2 Dec): dodge when they can cover a Super from meter; never otherwise
          const dg = v.hand.find((c) => c.type === 'D');
          if (dg && ((v.opCharge || 0) >= 3 || !types.length)) return dg;
          const t = rnd(types, R);
          const cs = v.hand.filter((c) => c.type === t);
          if (t === 'P') return cs.sort((a, b) => a.rank - b.rank)[0];
          if (t === 'B') return cs.sort((a, b) => b.x - a.x || a.rank - b.rank)[0];
          return rnd(cs, R);
        },
      };
    case 'heavy':
      return { kind, ...sensible, choose: (v) => v.hand.slice().sort((a, b) => b.x - a.x || a.rank - b.rank)[0] };
    case 'light':
      return { kind, ...sensible, choose: (v) => v.hand.slice().sort((a, b) => a.x - b.x || a.rank - b.rank)[0] };
    case 'random':
      return {
        kind,
        choose: (v, R) => rnd(v.hand, R),
        discard: (v, n, R) => randomDiscard(v, n, R),
        heal: (v, R) => rnd(v.myDiscard, R),
        keep: (v, m, R) => rnd(m.cards, R),
      };
    case 'cheap':
    case 'commit':
      return { kind, ...sensible, choose: (v) => v.hand[0] }; // replaced in makeBot
    default:
      throw new Error('unknown bot ' + kind);
  }
}

// ---- banking + Super decisions (29 Nov) ---------------------------------------------------------
// A small two-sided solve of the next clash (the sound2 method, fewer samples) for a given next-round
// state, returning my equilibrium value (−1..1). Used to value a bank: it counts the health cost
// (deck one lower), the Charge (k), hand quality (types held) and information (cards the opponent sees).
function solveValue(o, R) {
  const { mine, mineKnown, minePool, theirKnown, theirPool, theirSize, st, cfg, ev, myToken } = o;
  const S = o.S || 8, T = o.T || 40;
  const sample = (known, pool, size) => {
    const p = pool.slice(), h = known.slice();
    while (h.length < size && p.length) { const j = Math.floor(R() * p.length); h.push(p[j]); p[j] = p[p.length - 1]; p.pop(); }
    return h;
  };
  const mineH = [mine];
  for (let s = 1; s < S; s++) mineH.push(sample(mineKnown, minePool, mine.length));
  const theirH = [];
  for (let s = 0; s < S; s++) theirH.push(sample(theirKnown, theirPool, theirSize));
  const idx = (hs) => { const m = new Map(), mv = []; for (const h of hs) for (const c of h) if (!m.has(c.id)) { m.set(c.id, mv.length); mv.push(c); } return { mv, H: hs.map((h) => h.map((c) => m.get(c.id))) }; };
  const A = idx(mineH), B = idx(theirH);
  const tok = myToken ? 0 : 1;
  const pay = A.mv.map((a) => B.mv.map((b) => { const r = clash(a, b, 0, 0, cfg, tok); return keepValue(st, r.w, r.w === 0 ? a.x : b.x, cfg, ev); }));
  // Regret matching with preallocated arrays (hot path).
  const nA = A.mv.length, nB = B.mv.length, SA = A.H.length, SB = B.H.length;
  const rA = A.H.map((h) => new Float64Array(h.length)), rB = B.H.map((h) => new Float64Array(h.length));
  const sA = A.H.map((h) => new Float64Array(h.length)), sB = B.H.map((h) => new Float64Array(h.length));
  const avgB = new Float64Array(nB), avg0 = new Float64Array(A.H[0].length);
  const P = new Float64Array(nA), Q = new Float64Array(nB), uA = new Float64Array(nA), uB = new Float64Array(nB);
  const norm = (r, out) => { let z = 0; for (let i = 0; i < r.length; i++) z += r[i]; for (let i = 0; i < r.length; i++) out[i] = z > 0 ? r[i] / z : 1 / r.length; };
  for (let t = 1; t <= T; t++) {
    P.fill(0); Q.fill(0);
    for (let s = 0; s < SA; s++) { norm(rA[s], sA[s]); const h = A.H[s]; for (let i = 0; i < h.length; i++) P[h[i]] += sA[s][i] / SA; }
    for (let s = 0; s < SB; s++) { norm(rB[s], sB[s]); const h = B.H[s]; for (let j = 0; j < h.length; j++) Q[h[j]] += sB[s][j] / SB; }
    for (let a = 0; a < nA; a++) { let u = 0; const row = pay[a]; for (let b = 0; b < nB; b++) u += Q[b] * row[b]; uA[a] = u; }
    for (let b = 0; b < nB; b++) { let u = 0; for (let a = 0; a < nA; a++) u -= P[a] * pay[a][b]; uB[b] = u; }
    for (let s = 0; s < SA; s++) { const h = A.H[s], g = sA[s], r = rA[s]; let base = 0; for (let i = 0; i < h.length; i++) base += g[i] * uA[h[i]]; for (let i = 0; i < h.length; i++) r[i] = Math.max(0, r[i] + uA[h[i]] - base); }
    for (let s = 0; s < SB; s++) { const h = B.H[s], g = sB[s], r = rB[s]; let base = 0; for (let j = 0; j < h.length; j++) base += g[j] * uB[h[j]]; for (let j = 0; j < h.length; j++) r[j] = Math.max(0, r[j] + uB[h[j]] - base); }
    for (let i = 0; i < avg0.length; i++) avg0[i] += t * sA[0][i];
    for (let b = 0; b < nB; b++) avgB[b] += t * Q[b];
  }
  const z0 = avg0.reduce((s, x) => s + x, 0), zB = avgB.reduce((s, x) => s + x, 0);
  let val = 0;
  A.H[0].forEach((ai, i) => { let u = 0; for (let b = 0; b < nB; b++) if (avgB[b]) u += (avgB[b] / zB) * pay[ai][b]; val += (avg0[i] / z0) * u; });
  return val;
}

// Bank or keep my played card? Value both with a one-round lookahead, averaged over D draws (the same
// draws for both options). Returns { yes, gap } with gap in win-chance points (positive: banking better).
export function bankValue(v, ctx, R, opts = {}) {
  const cfg = v.cfg, ev = evOf(v, opts, 'bank'), hs = cfg.hand || 5, D = opts.D || 6;
  const c = ctx.card, H = v.hand;
  const ids = (a) => new Set(a.map((x) => x.id));
  const goneMine = ids([...v.myDiscard, ...v.myChargeCards, ...H, c]);
  const deckPool = v.myDecklist.filter((x) => !goneMine.has(x.id));
  const opKeeps = !(ctx.role === 'L' && ctx.otherBanked);
  const theirKnown = [...v.opKnown, ...(opKeeps ? [ctx.opCard] : [])];
  const opHeld = v.opHandSize + (opKeeps ? 1 : 0);
  const opDeckNext = v.opDeck - (hs - opHeld);
  const goneOp = ids([...v.opDiscard, ...v.opChargeCards, ...theirKnown]);
  const theirPool = v.opDecklist.filter((x) => !goneOp.has(x.id));
  const knownH = H.filter((x) => v.myKnown.has(x.id));
  const opts2 = (held, known, ch, deckNext) => {
    const gk = ids([...v.myDiscard, ...v.myChargeCards, ...known, ...(ch > v.myCharge ? [c] : [])]);
    return { mineKnown: known, minePool: v.myDecklist.filter((x) => !gk.has(x.id)), theirKnown, theirPool, theirSize: hs,
      st: { myDeck: deckNext, opDeck: opDeckNext, myCh: ch, opCh: v.opCharge }, cfg, ev, myToken: v.myToken };
  };
  const needK = hs - H.length - 1, needB = hs - H.length;
  const oK = opts2([...H, c], [...knownH, c], v.myCharge, v.myDeck - needK);
  const oB = opts2(H, knownH, v.myCharge + 1, v.myDeck - needB);
  let vk = 0, vb = 0;
  for (let d = 0; d < D; d++) {
    const perm = shuffleCopy(deckPool, R);
    vk += needK > perm.length ? -1 : solveValue({ ...oK, mine: [...H, c, ...perm.slice(0, needK)] }, R);
    vb += needB > perm.length ? -1 : solveValue({ ...oB, mine: [...H, ...perm.slice(0, needB)] }, R);
  }
  const gap = ((vb - vk) / D / 2) * 100;
  return { yes: gap > 0, gap };
}
function shuffleCopy(a, R) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

// With Burst: decisions inside the subgame, the other side answering well.
function stOf(v) { return { myDeck: v.myDeck, opDeck: v.opDeck, myCh: v.myCharge, opCh: v.opCharge }; }
export function superValueBurst(v, ctx, opts = {}) {
  const ev = evOf(v, opts), cfg = v.cfg, st = stOf(v);
  const val = (S) => {
    if (cfg.burstOrder === 'loser') return sbValue(st, 0, ctx.x, cfg, ev, S, 0); // asked only when no Burst came
    const r = [0, 1].map((B) => sbValue(st, 0, ctx.x, cfg, ev, S, B)).filter((u) => u !== null);
    return Math.min(...r);
  };
  const gap = ((val(1) - val(0)) / 2) * 100;
  return { yes: gap > 0, gap };
}
export function burstValue(v, ctx, opts = {}) {
  const ev = evOf(v, opts), cfg = v.cfg, st = stOf(v);
  const val = (B) => {
    if (cfg.burstOrder === 'loser') {
      const r = [0, 1].map((S) => sbValue(st, 1, ctx.x, cfg, ev, S, B)).filter((u) => u !== null);
      return Math.min(...r); // the winner then picks what's worst for me
    }
    // winner first: the Super is already decided (its Charge already spent, so add it back for the value)
    const s2 = ctx.superUsed ? { ...st, opCh: st.opCh + (cfg.superPrice || 0) } : st;
    return sbValue(s2, 1, ctx.x, cfg, ev, ctx.superUsed ? 1 : 0, B);
  };
  const gap = ((val(1) - val(0)) / 2) * 100;
  return { yes: gap > 0, gap };
}

// Super or not? Compare the two outcomes directly (lethal exact, Charge valued at k).
export function superValue(v, ctx, opts = {}) {
  const ev = evOf(v, opts), cfg = v.cfg;
  if (cfg.burstPrice && cfg.bank === 'loserauto') return superValueBurst(v, ctx, opts);
  const auto = cfg.bank === 'loserauto', e = auto ? 1 : 0;
  const oc = v.opCharge + (auto && v.opCharge < (cfg.chargeCap ?? Infinity) ? 1 : 0);
  const no = ctx.dmgNo + e > v.opDeck ? 1 : stateValue(v.myDeck, v.opDeck - ctx.dmgNo - e, v.myCharge, oc, ev);
  const yes = ctx.dmgYes + e > v.opDeck ? 1 : stateValue(v.myDeck, v.opDeck - ctx.dmgYes - e, v.myCharge - ctx.price, oc, ev);
  const gap = ((yes - no) / 2) * 100;
  return { yes: gap > 0, gap };
}

// Bots: base kind plus optional modifiers, e.g. 'reader+nobank', 'sound+alwayssuper'.
//   nobank / alwaysbank (whenever legal) / nosuper (never Supers; values its own Charge at 0) / alwayssuper.
// random: banks and Supers half the time. thumb: banks when its hand would miss a type and the card isn't
// its only one of that type (deck 6+); Supers on a heavy win or lethal. Every other bot decides by value.
export function makeBot(kind, opts = {}) {
  const [base, ...mods] = kind.split('+');
  const o = { ...opts };
  if (mods.includes('nosuper')) o.noSuper = true;
  for (const m of mods) if (/^k[\d.]+$/.test(m)) o.k = +m.slice(1); // e.g. 'reader+k1' values its Charge at 1
  for (const m of mods) if (/^kb[\d.]+$/.test(m)) o.kb = +m.slice(2); // Charge value when deciding a bank
  for (const m of mods) if (/^ks[\d.]+$/.test(m)) o.ks = +m.slice(2); // Charge value when playing and Supering
  if (mods.includes('missbank')) o.missBank = true;
  if (mods.includes('threat')) o.kmode = 'threat';
  for (const m of mods) { if (/^km[\d.]+$/.test(m)) o.km = +m.slice(2); if (/^bp[\d.]+$/.test(m)) o.bp = +m.slice(2); }
  if (mods.includes('noburst')) o.noBurst = true;
  for (const m of mods) if (/^sv[\d.]+$/.test(m)) o.sv = +m.slice(2); // value of a stagger card (threat)
  for (const m of mods) if (/^kw[\d.]+$/.test(m)) o.kw = +m.slice(2); // value of a step towards their wall
  for (const m of mods) if (/^mv[\d.]+$/.test(m)) o.mv = +m.slice(2); // value of a meter card (costs on)
  // exploiter dials (2 Dec, late): ekX shrinkage, tvX threshold, tsX ramp, ncX confidence
  for (const m of mods) { if (/^ek[\d.]+$/.test(m)) o.ek = +m.slice(2); if (/^tv[\d.]+$/.test(m)) o.tv0 = +m.slice(2); if (/^ts[\d.]+$/.test(m)) o.tvs = +m.slice(2); if (/^nc[\d.]+$/.test(m)) o.nc = +m.slice(2); if (/^es[\d.]+$/.test(m)) o.es = +m.slice(2); }
  if (mods.includes('etype')) o.etype = true; // exploiter v1: types only
  if (mods.includes('nounif')) o.nounif = true; // exploiter without the 'any card evenly' hypothesis
  if (mods.includes('noicon')) o.noIcon = true; // ignores the position icons (3 Dec)
  const bot = makeBase(base, o);
  bot.kind = kind;
  // Momentum track: rules of thumb (random type; commit with room, play cheap when low), always cheapest, always dearest.
  if (base === 'thumb') {
    const old = bot.choose;
    bot.choose = (v, R) => {
      if (!v.cfg.momentum) return old(v, R);
      const types = TYPES.filter((t) => v.hand.some((c) => c.type === t));
      const t = types[Math.floor(R() * types.length)], cs = v.hand.filter((c) => c.type === t);
      if (v.marker >= 3) return cs.sort((a, b) => b.cost - a.cost)[0];
      if (v.marker <= -1) return cs.sort((a, b) => a.cost - b.cost)[0];
      return cs[Math.floor(R() * cs.length)];
    };
  }
  if (base === 'cheap' || base === 'commit') {
    bot.choose = (v, R) => {
      const best = base === 'cheap' ? Math.min(...v.hand.map((c) => c.cost || 0)) : Math.max(...v.hand.map((c) => c.cost || 0));
      const cs = v.hand.filter((c) => (c.cost || 0) === best);
      return cs[Math.floor(R() * cs.length)];
    };
  }
  if (base === 'random') {
    bot.bankDecide = (v, ctx, R) => R() < 0.5;
    bot.superDecide = (v, ctx, R) => R() < 0.5;
    bot.burstDecide = (v, ctx, R) => R() < 0.5;
  } else if (base === 'thumb') {
    bot.bankDecide = (v, ctx) => {
      const kept = [...v.hand, ctx.card];
      const miss = TYPES.some((t) => !kept.some((h) => h.type === t));
      return miss && v.hand.some((h) => h.type === ctx.card.type) && v.myDeck >= 6;
    };
    bot.superDecide = (v, ctx) => {
      const good = ctx.card.rank >= 5 || ctx.dmgYes + (v.cfg.bank === 'loserauto' ? 1 : 0) > v.opDeck;
      // with Burst (winner first): don't Super into a meter that can Burst
      return good && !(v.cfg.burstPrice && (v.cfg.burstOrder || 'winner') === 'winner' && v.opCharge >= v.cfg.burstPrice);
    };
    bot.burstDecide = (v, ctx) => ctx.superUsed || ctx.winCard.rank >= 5; // Burst a Supered or heavy hit
  } else {
    bot.bankDecide = (v, ctx, R) => bankValue(v, ctx, R, o);
    bot.superDecide = (v, ctx) => superValue(v, ctx, o);
    bot.burstDecide = (v, ctx) => burstValue(v, ctx, o);
  }
  if (mods.includes('missbank')) bot.bankDecide = (v, ctx) => {
    const kept = [...v.hand, ctx.card];
    return TYPES.some((t) => !kept.some((h) => h.type === t)) && v.hand.some((h) => h.type === ctx.card.type);
  };
  // leadbank: bank only with spare health (deck 6+ and at least 3 ahead), and not your only card of a type.
  if (mods.includes('leadbank')) bot.bankDecide = (v, ctx) => v.myDeck >= 6 && v.myDeck - v.opDeck >= 3 && v.hand.some((h) => h.type === ctx.card.type);
  if (mods.includes('nobank')) bot.bankDecide = () => false;
  if (mods.includes('alwaysbank')) bot.bankDecide = () => true;
  if (mods.includes('nosuper') || mods.includes('nospend')) bot.superDecide = () => false; // nospend: banks by value but never Supers
  if (mods.includes('alwayssuper')) bot.superDecide = () => true;
  if (mods.includes('noburst')) bot.burstDecide = () => false;
  if (mods.includes('alwaysburst')) bot.burstDecide = () => true;
  // nozones: chooses as if the track zones didn't exist (the bonuses still apply when it wins)
  if (mods.includes('nozones')) { const ch = bot.choose; bot.choose = (v, R) => ch({ ...v, cfg: { ...v.cfg, zones: false } }, R); }
  // nostagger: chooses as if stagger didn't exist (counts its stagger cards as health; the effects still happen)
  if (mods.includes('nostagger')) { const ch = bot.choose; bot.choose = (v, R) => ch({ ...v, cfg: { ...v.cfg, stagger: false } }, R); }
  // Habits (stagger): throwload — always a Throw when the opponent has 2+ stagger (if held);
  // armourload — always an Armour when you have 2+ stagger (if held). Otherwise the base bot's choice.
  const habit = (t, cond) => { const ch = bot.choose; bot.choose = (v, R) => { const h = v.hand.filter((c) => c.type === t); return cond(v) && h.length ? ch({ ...v, hand: h }, R) : ch(v, R); }; };
  if (mods.includes('throwload')) habit('B', (v) => (v.opStag || 0) >= 2);
  // wall habits: nowall (picks as if there were no track; the track still applies), throwcorner (always a Throw
  // when cornered at your own wall), strikepress (always a Strike when the marker is on their side)
  // Dodge habits (2 Dec): nododge — never a Dodge while holding another card; dodge3 — always a Dodge when they
  // hold 3 meter; dodgecorner — always a Dodge when cornered at your own wall; dodgeany — a Dodge whenever held.
  if (mods.includes('nododge')) { const ch = bot.choose; bot.choose = (v, R) => { const f = v.hand.filter((c) => c.type !== 'D'); return f.length && f.length < v.hand.length ? ch({ ...v, hand: f }, R) : ch(v, R); }; }
  if (mods.includes('dodge3')) habit('D', (v) => (v.opCharge || 0) >= 3);
  if (mods.includes('dodgecorner')) habit('D', (v) => v.marker <= -(v.cfg.wallTrack || 2));
  if (mods.includes('dodgeany')) habit('D', () => true);
  // noknown (2 Dec): picks as if none of the opponent's hand cards were known (measures reading returned cards)
  if (mods.includes('noknown')) { const ch = bot.choose; bot.choose = (v, R) => ch({ ...v, opKnown: [] }, R); }
  // nowall: without costs, picks with the non-wall value code (as simmed on 1 Dec); with costs, picks with the wall
  // value code and the track switched off (fixed 2 Dec, late: the non-wall code ignores costs)
  if (mods.includes('nowall')) { o.noWall = true; const ch = bot.choose; bot.choose = (v, R) => (v.cfg.costs ? ch(v, R) : ch({ ...v, cfg: { ...v.cfg, wall: false } }, R)); }
  if (mods.includes('throwcorner')) habit('B', (v) => v.marker <= -(v.cfg.wallTrack || 2));
  if (mods.includes('strikepress')) habit('P', (v) => v.marker >= 1);
  if (mods.includes('armourload')) habit('G', (v) => (v.myStag || 0) >= 2);
  // meter habits (1 Dec, late): nocost — never a costed card while holding a free one; alwayscost — the dearest
  // costed card the meter covers, whenever there is one. Otherwise the base bot's choice.
  // set-up habits (4 Dec): nosetup — never a set-up card while holding another; alwayssetup — a set-up card whenever
  // held and the effects slot is empty. suX: value of a loaded set-up, in cards of health.
  for (const m of mods) if (/^su[\d.]+$/.test(m)) o.su = +m.slice(2);
  if (mods.includes('nosetup')) { const ch = bot.choose; bot.choose = (v, R) => { const f = v.hand.filter((c) => !c.setup); return f.length && f.length < v.hand.length ? ch({ ...v, hand: f }, R) : ch(v, R); }; }
  if (mods.includes('alwayssetup')) { const ch = bot.choose; bot.choose = (v, R) => { const c = v.hand.filter((x) => x.setup); return c.length && !v.myEffect ? c[0] : ch(v, R); }; }
  if (mods.includes('nocost')) { const ch = bot.choose; bot.choose = (v, R) => { const f = v.hand.filter((c) => !c.cost); return f.length && f.length < v.hand.length ? ch({ ...v, hand: f }, R) : ch(v, R); }; }
  if (mods.includes('alwayscost')) { const ch = bot.choose; bot.choose = (v, R) => { const c = v.hand.filter((x) => x.cost && (x.marks ? covers(x, v.myChargeCards || []) : x.cost <= (v.myCharge || 0))).sort((a, b) => b.cost - a.cost); return c.length ? c[0] : ch(v, R); }; } // v2: covered = every mark payable from meter
  // meter buffs (4 Dec, evening): payment — the heuristic (payPick); random and nobuff pay with random meter cards.
  // bvX: value of a distinct buff in meter (cards of health); cwX: combo potential per counted copy; wmX: a meter card
  // as health; nobuff: values clashes as if no buffs or effects existed.
  for (const m of mods) { if (/^bv[\d.]+$/.test(m)) o.bv = +m.slice(2); if (/^cw[\d.]+$/.test(m)) o.cw = +m.slice(2); if (/^wm[\d.]+$/.test(m)) o.wm = +m.slice(2); }
  if (mods.includes('nobuff')) o.noBuff = true;
  // fighters (7 Dec): nolinks — picks as if Links and Link conditions didn't exist; nokd — as if Knockdown didn't exist
  // (both sides); kdvX — the value of knocking down, in cards; alwayscash — a casher whenever held; kdgrab — Command Grab
  // whenever the opponent is knocked down (if held)
  if (mods.includes('nolinks')) o.noLinks = true;
  if (mods.includes('nokd')) o.noKd = true;
  for (const m of mods) if (/^kdv[\d.]+$/.test(m)) o.kdv = +m.slice(3);
  if (mods.includes('alwayscash')) { const ch = bot.choose; bot.choose = (v, R) => v.hand.find((x) => x.pay === 'cash' && !x.plain) || ch(v, R); }
  if (mods.includes('kdgrab')) { const ch = bot.choose; bot.choose = (v, R) => (v.opDown && v.hand.find((x) => x.name === 'Command Grab' && !x.plain)) || ch(v, R); }
  if (mods.includes('nometer')) o.noOpMeter = true; // v2: ignores what's in the opponent's meter
  // v2 Super habits: superany — always a Super whenever held (any missing marks paid from hand); superready — never a
  // Super the meter can't fully pay (otherwise the base bot's choice)
  if (mods.includes('superany')) { const ch = bot.choose; bot.choose = (v, R) => v.hand.find((x) => (x.cost || 0) >= 3) || ch(v, R); }
  if (mods.includes('superready')) { const ch = bot.choose; bot.choose = (v, R) => { const f = v.hand.filter((x) => !((x.cost || 0) >= 3 && !covers(x, v.myChargeCards || []))); return f.length && f.length < v.hand.length ? ch({ ...v, hand: f }, R) : ch(v, R); }; }
  // alwayssup (4 Dec, evening): always a Super (cost 3+) when held and the meter covers it (Suplex and Bulwark counted);
  // otherwise the base bot's choice. Separates Super timing from alwayscost's blind cost-1 plays.
  if (mods.includes('alwayssup')) { const ch = bot.choose; bot.choose = (v, R) => { const m = v.myChargeCards || []; const pays = m.reduce((s, c) => s + (c.name === 'Bulwark' && !c.plain ? 2 : 1), 0); const c = v.hand.find((x) => (x.cost || 0) >= 3 && (x.marks ? covers(x, m) : effCost(x, m) <= pays)); return c || ch(v, R); }; }
  const randPay = base === 'random' || o.noBuff;
  // payment: the heuristic, keeping live buffs over dead ones under positional buffs (+nowall pays as if all were live)
  bot.pay = (v, c, card, R) => payPick(v.myChargeCards, c, card, v.hand, randPay ? R : null, randPay ? null : payWeight(v.cfg, o, v.marker), o.noLinks);
  return bot;
}
