// Guardbreakers, Branch B (deck as health): rules engine and partner bots for the playtest page.
// No DOM here, so node can test it (app/test.mjs). Ported from deck-health/engine.mjs and bots.mjs
// (29 Nov rules: automatic loser Charge, Super, Burst, 24-card decks).

export const TYPES = ['S', 'T', 'A'];
export const BEATS = { S: 'T', T: 'A', A: 'S' }; // Strike beats Throw, Throw beats Armour, Armour beats Strike
export const TYPE_NAME = { S: 'Strike', T: 'Throw', A: 'Armour' };

export const DEFAULTS = {
  hand: 5, deckSize: 24, superPrice: 3, chargeCap: 3, burst: true, burstPrice: 3, burstOrder: 'winner', token: true,
};

// ---- fighters ----------------------------------------------------------------------------------
// Each type: half light (speed 1..n/2, +1), half heavy (+2). A fighter's lean adds +1 to one type.
export const FIGHTERS = {
  even: { id: 'even', name: 'Even', lean: null, blurb: 'No lean: every type hits +1 light, +2 heavy.' },
  grappler: { id: 'grappler', name: 'Grappler', lean: 'T', blurb: 'Throws hit +1 harder (+2 light, +3 heavy).' },
  striker: { id: 'striker', name: 'Striker', lean: 'S', blurb: 'Strikes hit +1 harder (+2 light, +3 heavy).' },
};
const LIGHT = { S: ['Jab', 'Snap Kick', 'Elbow', 'Backfist'], T: ['Clinch', 'Hip Toss', 'Leg Sweep', 'Snap Throw'], A: ['Brace', 'Shoulder In', 'Iron Guard', 'Low Wall'] };
const HEAVY = { S: ['Haymaker', 'Roundhouse', 'Uppercut', 'Spinning Heel'], T: ['Suplex', 'Piledriver', 'Powerbomb', 'Giant Swing'], A: ['Juggernaut', 'Rampart', 'Bull Rush', 'Fortress'] };
export function decklist(fighterId, size = 24) {
  const f = FIGHTERS[fighterId] || FIGHTERS.even;
  const per = Math.round(size / 3), half = Math.floor(per / 2);
  const out = [];
  let id = 0;
  for (const t of TYPES)
    for (let s = 1; s <= per; s++) {
      const heavy = s > half;
      const x = (heavy ? 2 : 1) + (f.lean === t ? 1 : 0);
      const names = heavy ? HEAVY[t] : LIGHT[t];
      const name = names[(heavy ? s - half - 1 : s - 1) % names.length];
      out.push({ id: id++, type: t, rank: s, x, heavy, name });
    }
  return out;
}

// ---- random -------------------------------------------------------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, R) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

// ---- the clash ----------------------------------------------------------------------------------
// w: 0 or 1 (who wins), tokenUsed. tok: who holds the advantage token (0/1, relative to a, b).
export function clash(a, b, tok) {
  let w, tokenUsed = false, why;
  if (a.type !== b.type) { w = BEATS[a.type] === b.type ? 0 : 1; why = 'type'; }
  else if (a.rank !== b.rank) { w = a.rank < b.rank ? 0 : 1; why = 'speed'; }
  else { w = tok; tokenUsed = true; why = 'token'; }
  return { w, tokenUsed, why };
}

// ---- game state machine -------------------------------------------------------------------------
// phases: 'pick' -> ('super' | 'burst' in rule order) -> 'discard' -> 'done' (round over) -> next round, or 'over'.
export function newGame({ fighters = ['even', 'even'], names = ['Player 1', 'Player 2'], settings = {}, seed = Date.now() } = {}) {
  const cfg = { ...DEFAULTS, ...settings };
  const R = rng(seed);
  const players = [0, 1].map((i) => {
    const deck = shuffle(decklist(fighters[i], cfg.deckSize), R);
    return { name: names[i], fighter: fighters[i], deck, hand: [], known: new Set(), discard: [], charge: [], played: [] };
  });
  const G = { cfg, seed, R, players, round: 0, token: R() < 0.5 ? 0 : 1, phase: 'start', picks: [null, null], rounds: [], winner: null, cur: null };
  return startRound(G);
}

export function startRound(G) {
  const need = G.players.map((p) => G.cfg.hand - p.hand.length);
  const out = G.players.map((p, i) => need[i] > p.deck.length);
  if (out[0] || out[1]) {
    // With one loser a clash, only one player can be out (a Burst or a Super can't knock both out).
    G.winner = out[0] && out[1] ? -1 : out[0] ? 1 : 0;
    G.phase = 'over';
    G.outReason = G.winner >= 0 ? `${G.players[1 - G.winner].name} can't draw back up to ${G.cfg.hand}` : 'both out';
    return G;
  }
  G.players.forEach((p, i) => { for (let k = 0; k < need[i]; k++) { const c = p.deck.pop(); p.hand.push(c); } });
  G.round++;
  G.picks = [null, null];
  G.phase = 'pick';
  G.cur = { round: G.round, drew: need, deckStart: G.players.map((p) => p.deck.length), chargeStart: G.players.map((p) => p.charge.length), tokenStart: G.token, notes: [] };
  return G;
}

export function pick(G, i, cardId) {
  if (G.phase !== 'pick') throw new Error('not picking');
  const c = G.players[i].hand.find((h) => h.id === cardId);
  if (!c) throw new Error('card not in hand');
  G.picks[i] = c;
  if (G.picks[0] && G.picks[1]) reveal(G);
  return G;
}

function reveal(G) {
  const [a, b] = G.picks;
  const r = clash(a, b, G.token);
  const w = r.w, l = 1 - w;
  if (r.tokenUsed) G.token = 1 - G.token;
  G.players.forEach((p, i) => {
    p.hand = p.hand.filter((h) => h.id !== G.picks[i].id);
    p.known.delete(G.picks[i].id);
    p.played.push(G.picks[i].type);
  });
  const x = G.picks[w].x;
  Object.assign(G.cur, { picks: [a, b], w, why: r.why, tokenUsed: r.tokenUsed, x, super: false, burst: false, superAsked: false, burstAsked: false });
  G.phase = nextDecision(G);
  return G;
}

export const canSuper = (G) => G.cur && G.players[G.cur.w].charge.length >= G.cfg.superPrice && G.cfg.superPrice > 0;
export const canBurst = (G) => G.cur && G.cfg.burst && G.players[1 - G.cur.w].charge.length >= G.cfg.burstPrice;
function nextDecision(G) {
  const c = G.cur;
  const order = G.cfg.burstOrder === 'loser' ? ['burst', 'super'] : ['super', 'burst'];
  for (const d of order) {
    if (d === 'super' && !c.superAsked && !c.burst && canSuper(G)) return 'super';
    if (d === 'burst' && !c.burstAsked && canBurst(G)) return 'burst';
  }
  return toDiscard(G);
}
export function decideSuper(G, yes) {
  if (G.phase !== 'super') throw new Error('no Super to decide');
  const c = G.cur, W = G.players[c.w];
  c.superAsked = true;
  if (yes) { W.discard.push(...W.charge.splice(0, G.cfg.superPrice)); c.super = true; }
  G.phase = nextDecision(G);
  return G;
}
export function decideBurst(G, yes) {
  if (G.phase !== 'burst') throw new Error('no Burst to decide');
  const c = G.cur, L = G.players[1 - c.w];
  c.burstAsked = true;
  if (yes) { L.discard.push(...L.charge.splice(0, G.cfg.burstPrice)); c.burst = true; }
  G.phase = nextDecision(G);
  return G;
}
// How many cards the loser discards from hand, and how many more come off the deck.
export function damage(G) {
  const c = G.cur, L = G.players[1 - c.w];
  if (c.burst) return { fromHand: 0, fromDeck: 0, total: 0 };
  const total = c.super ? c.x * 2 : c.x;
  const fromHand = Math.min(total, L.hand.length);
  return { fromHand, fromDeck: total - fromHand, total };
}
function toDiscard(G) {
  const d = damage(G);
  G.cur.damage = d;
  return d.fromHand > 0 ? 'discard' : finish(G);
}
export function discard(G, ids) {
  if (G.phase !== 'discard') throw new Error('not discarding');
  const L = G.players[1 - G.cur.w];
  if (ids.length !== G.cur.damage.fromHand) throw new Error('wrong number of discards');
  G.cur.discarded = [];
  for (const id of ids) {
    const k = L.hand.findIndex((h) => h.id === id);
    if (k < 0) throw new Error('discard not in hand');
    const [c] = L.hand.splice(k, 1);
    L.known.delete(c.id); L.discard.push(c); G.cur.discarded.push(c);
  }
  G.phase = finish(G);
  return G;
}
function finish(G) {
  const c = G.cur, w = c.w, l = 1 - w, W = G.players[w], L = G.players[l];
  const cW = c.picks[w], cL = c.picks[l];
  c.overflow = [];
  for (let k = 0; k < (c.damage?.fromDeck || 0) && L.deck.length; k++) { const d = L.deck.pop(); L.discard.push(d); c.overflow.push(d); }
  // The loser's played card goes to their Charge pile (discarded on a Burst, or if Charge is full).
  if (c.burst) { L.discard.push(cL); c.loserCard = 'discarded (Burst)'; }
  else if (L.charge.length < G.cfg.chargeCap) { L.charge.push(cL); c.loserCard = 'to Charge'; }
  else { L.discard.push(cL); c.loserCard = 'discarded (Charge full)'; }
  W.hand.push(cW); W.known.add(cW.id);
  c.lost = (c.burst ? 1 : c.x * (c.super ? 2 : 1) + 1);
  c.deckEnd = G.players.map((p) => p.deck.length - Math.max(0, G.cfg.hand - p.hand.length)); // health after drawing up (below 0: out)
  c.chargeEnd = G.players.map((p) => p.charge.length);
  G.rounds.push(c);
  return 'done';
}
// Health shown on the table: the deck, less what the player must draw to refill their hand (between rounds).
export function health(G, i) { const p = G.players[i]; return G.phase === 'done' ? p.deck.length - Math.max(0, G.cfg.hand - p.hand.length) : p.deck.length; }
export function nextRound(G) { if (G.phase !== 'done') throw new Error('round not done'); return startRound(G); }

// What player i can see (the sim's view, so the bots work unchanged).
export function view(G, i) {
  const me = G.players[i], op = G.players[1 - i];
  return {
    me: i, hand: me.hand.slice(), myKnown: new Set(me.known), myDeck: me.deck.length, myDiscard: me.discard.slice(),
    opDeck: op.deck.length, opKnown: op.hand.filter((c) => op.known.has(c.id)), opHandSize: op.hand.length, opDiscard: op.discard.slice(),
    myDecklist: decklist(me.fighter, G.cfg.deckSize), opDecklist: decklist(op.fighter, G.cfg.deckSize),
    round: G.round, myToken: G.token === i, opPlayed: op.played.slice(),
    myCharge: me.charge.length, opCharge: op.charge.length, myChargeCards: me.charge.slice(), opChargeCards: op.charge.slice(),
    cfg: simCfg(G.cfg),
  };
}
// The sim's names for the same rules.
export function simCfg(cfg) {
  return { keep: true, bank: 'loserauto', token: true, heal: false, hand: cfg.hand, superPrice: cfg.superPrice, chargeCap: cfg.chargeCap,
    burstPrice: cfg.burst ? cfg.burstPrice : 0, burstOrder: cfg.burstOrder, kmode: 'threat', k: 0.6 };
}

// ---- value function (from bots.mjs) -------------------------------------------------------------
const DIST = [[1, 0.3], [2, 0.4], [3, 0.3]];
const MAXH = 40;
const WT = [];
for (let a = 0; a <= MAXH; a++) WT.push(new Float64Array(MAXH + 1));
for (let s = 0; s <= 2 * MAXH; s++)
  for (let a = Math.max(0, s - MAXH); a <= Math.min(MAXH, s); a++) {
    const b = s - a;
    let v = 0;
    for (const [d, p] of DIST) { v += 0.5 * p * (d > a ? 0 : WT[a - d][b]); v += 0.5 * p * (d > b ? 1 : WT[a][b - d]); }
    WT[a][b] = v;
  }
export function winChanceF(me, op) {
  me = Math.max(0, Math.min(MAXH, me)); op = Math.max(0, Math.min(MAXH, op));
  const a = Math.floor(me), b = Math.floor(op), fa = me - a, fb = op - b;
  const a1 = Math.min(MAXH, a + 1), b1 = Math.min(MAXH, b + 1);
  return (1 - fa) * (1 - fb) * WT[a][b] + fa * (1 - fb) * WT[a1][b] + (1 - fa) * fb * WT[a][b1] + fa * fb * WT[a1][b1];
}
function evOf(v, opts = {}) {
  const k = opts.k ?? v.cfg.k ?? 0.6;
  return { k, kOp: k, mySuper: !opts.noSuper, opSuper: true, myBurst: !opts.noBurst, opBurst: true };
}
// Charge counted as a threat to the other player's health (it can't keep you alive).
function stateValue(myDeck, opDeck, myCh, opCh, ev) {
  if (myDeck < 0) return -1;
  if (opDeck < 0) return 1;
  return 2 * winChanceF(myDeck - ev.kOp * opCh, opDeck - ev.k * myCh) - 1;
}
// Super / Burst subgame after a clash won by side w (0 = me) with +x. Returns my value (null = not possible).
function sbValue(st, w, x, cfg, ev, S, B) {
  const price = cfg.superPrice || 0, bp = cfg.burstPrice, cap = cfg.chargeCap ?? Infinity, me = w === 0;
  const Wd = me ? st.myDeck : st.opDeck, Wc = me ? st.myCh : st.opCh, Ld = me ? st.opDeck : st.myDeck, Lc = me ? st.opCh : st.myCh;
  if (S && !(price && Wc >= price && (me ? ev.mySuper : ev.opSuper))) return null;
  if (B && !(bp && Lc >= bp && (me ? ev.opBurst : ev.myBurst))) return null;
  const loss = B ? 1 : x + 1 + (S ? x : 0);
  const wc = S ? Wc - price : Wc, lc = B ? Lc - bp : Math.min(cap, Lc + 1);
  if (loss > Ld) return me ? 1 : -1;
  return me ? stateValue(Wd, Ld - loss, wc, lc, ev) : stateValue(Ld - loss, Wd, lc, wc, ev);
}
function subgame(st, w, x, cfg, ev) {
  const me = w === 0, ok = (vs) => vs.filter((u) => u !== null);
  const winBest = (vs) => (me ? Math.max(...vs) : Math.min(...vs));
  const losBest = (vs) => (me ? Math.min(...vs) : Math.max(...vs));
  if (cfg.burstOrder === 'loser')
    return losBest(ok([0, 1].map((B) => { const r = ok([0, 1].map((S) => sbValue(st, w, x, cfg, ev, S, B))); return r.length ? winBest(r) : null; })));
  return winBest(ok([0, 1].map((S) => { const r = ok([0, 1].map((B) => sbValue(st, w, x, cfg, ev, S, B))); return r.length ? losBest(r) : null; })));
}
function outcomeValue(v, a, b, ev) {
  const r = clash(a, b, v.myToken ? 0 : 1);
  const st = { myDeck: v.myDeck, opDeck: v.opDeck, myCh: v.myCharge, opCh: v.opCharge };
  return subgame(st, r.w, r.w === 0 ? a.x : b.x, v.cfg, ev);
}

// ---- sampling hands from public information -----------------------------------------------------
function sampleHands(v, R, S, blind) {
  const gone = new Set([...v.opDiscard, ...v.opChargeCards].map((c) => c.id));
  const known = blind ? [] : v.opKnown;
  for (const c of known) gone.add(c.id);
  const pool = v.opDecklist.filter((c) => !gone.has(c.id));
  const slots = v.opHandSize - known.length, hands = [];
  for (let s = 0; s < S; s++) {
    const p = pool.slice(), h = known.slice();
    for (let k = 0; k < slots && p.length; k++) { const j = Math.floor(R() * p.length); h.push(p[j]); p[j] = p[p.length - 1]; p.pop(); }
    hands.push(h);
  }
  return hands;
}
function sampleMine(v, R, S) {
  const known = v.hand.filter((c) => v.myKnown.has(c.id));
  const gone = new Set([...v.myDiscard, ...v.myChargeCards, ...known].map((c) => c.id));
  const pool = v.myDecklist.filter((c) => !gone.has(c.id));
  const out = [v.hand];
  for (let s = 1; s < S; s++) {
    const p = pool.slice(), h = known.slice();
    while (h.length < v.hand.length && p.length) { const j = Math.floor(R() * p.length); h.push(p[j]); p[j] = p[p.length - 1]; p.pop(); }
    out.push(h);
  }
  return out;
}

// Sound: a two-sided equilibrium of the clash (regret matching), Super and Burst in the payoffs.
export function soundStrategy(v, R, opts = {}) {
  const S = opts.samples || 30, T = opts.iters || 300, ev = evOf(v, opts);
  const mine = sampleMine(v, R, S), theirs = sampleHands(v, R, S);
  const idx = (hs) => { const m = new Map(), mv = []; for (const h of hs) for (const x of h) if (!m.has(x.id)) { m.set(x.id, mv.length); mv.push(x); } return { mv, H: hs.map((h) => h.map((x) => m.get(x.id))) }; };
  const A = idx(mine), B = idx(theirs);
  const pay = A.mv.map((a) => B.mv.map((b) => outcomeValue(v, a, b, ev)));
  const rA = A.H.map((h) => new Float64Array(h.length)), rB = B.H.map((h) => new Float64Array(h.length));
  const avg0 = new Float64Array(A.H[0].length);
  const rm = (r) => { let z = 0; for (const x of r) z += x; return Array.from(r, (x) => (z > 0 ? x / z : 1 / r.length)); };
  for (let t = 1; t <= T; t++) {
    const P = new Float64Array(A.mv.length), Q = new Float64Array(B.mv.length);
    const sA = A.H.map((h, s) => { const g = rm(rA[s]); h.forEach((c, i) => (P[c] += g[i] / S)); return g; });
    const sB = B.H.map((h, s) => { const g = rm(rB[s]); h.forEach((c, j) => (Q[c] += g[j] / S)); return g; });
    const uA = A.mv.map((_, a) => { let u = 0; for (let b = 0; b < Q.length; b++) if (Q[b]) u += Q[b] * pay[a][b]; return u; });
    const uB = B.mv.map((_, b) => { let u = 0; for (let a = 0; a < P.length; a++) if (P[a]) u -= P[a] * pay[a][b]; return u; });
    A.H.forEach((h, s) => { let base = 0; h.forEach((c, i) => (base += sA[s][i] * uA[c])); h.forEach((c, i) => (rA[s][i] = Math.max(0, rA[s][i] + uA[c] - base))); });
    B.H.forEach((h, s) => { let base = 0; h.forEach((c, j) => (base += sB[s][j] * uB[c])); h.forEach((c, j) => (rB[s][j] = Math.max(0, rB[s][j] + uB[c] - base))); });
    for (let i = 0; i < avg0.length; i++) avg0[i] += t * sA[0][i];
  }
  const z = avg0.reduce((s, x) => s + x, 0);
  return { cards: mine[0], probs: Array.from(avg0, (x) => x / z) };
}
// Reader: the best card against the opponent's possible hands, weighting their cards by the types
// they've revealed this game (it punishes habits).
export function readerMove(v, R, opts = {}) {
  const ev = evOf(v, opts), hands = sampleHands(v, R, 40);
  const cnt = { S: 1, T: 1, A: 1 };
  for (const t of v.opPlayed) cnt[t]++;
  let best = null, bv = -Infinity;
  for (const a of v.hand) {
    let u = 0;
    for (const h of hands) { const z = h.reduce((s, c) => s + cnt[c.type], 0); for (const b of h) u += (cnt[b.type] / z) * outcomeValue(v, a, b, ev); }
    if (u > bv) { bv = u; best = a; }
  }
  return best;
}
function pickWeighted(items, weights, R) {
  let t = R() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < items.length; i++) { t -= weights[i]; if (t <= 0) return items[i]; }
  return items[items.length - 1];
}

// ---- discards: keep every type, then variety, then weight ---------------------------------------
function combos(arr, n) {
  if (n === 0) return [[]];
  if (arr.length < n) return [];
  const out = [];
  for (let i = 0; i <= arr.length - n; i++) for (const rest of combos(arr.slice(i + 1), n - 1)) out.push([arr[i], ...rest]);
  return out;
}
function handScore(h) {
  const types = new Set(h.map((c) => c.type)).size, kinds = new Set(h.map((c) => c.type + c.x)).size;
  return 10 * types + 3 * kinds + 0.5 * h.reduce((s, c) => s + c.x, 0) - 0.01 * h.reduce((s, c) => s + c.rank, 0);
}
export function soundDiscard(hand, n) {
  let best = null, bs = -Infinity;
  for (const d of combos(hand, n)) { const ids = new Set(d.map((c) => c.id)); const s = handScore(hand.filter((c) => !ids.has(c.id))); if (s > bs) { bs = s; best = d; } }
  return best;
}

// ---- Super and Burst decisions --------------------------------------------------------------------
// gap: win-chance points by which doing it beats not doing it (the partner's own view).
export function superChoice(v, x, opts = {}) {
  const ev = evOf(v, opts), cfg = v.cfg, st = { myDeck: v.myDeck, opDeck: v.opDeck, myCh: v.myCharge, opCh: v.opCharge };
  const val = (S) => {
    if (cfg.burstOrder === 'loser' || !cfg.burstPrice) return sbValue(st, 0, x, cfg, ev, S, 0);
    return Math.min(...[0, 1].map((B) => sbValue(st, 0, x, cfg, ev, S, B)).filter((u) => u !== null));
  };
  const gap = ((val(1) - val(0)) / 2) * 100;
  return { yes: gap > 0, gap };
}
export function burstChoice(v, x, superUsed, opts = {}) {
  const ev = evOf(v, opts), cfg = v.cfg, st = { myDeck: v.myDeck, opDeck: v.opDeck, myCh: v.myCharge, opCh: v.opCharge };
  const val = (B) => {
    if (cfg.burstOrder === 'loser') return Math.min(...[0, 1].map((S) => sbValue(st, 1, x, cfg, ev, S, B)).filter((u) => u !== null));
    const s2 = superUsed ? { ...st, opCh: st.opCh + (cfg.superPrice || 0) } : st; // the Super's Charge is already spent
    return sbValue(s2, 1, x, cfg, ev, superUsed ? 1 : 0, B);
  };
  const gap = ((val(1) - val(0)) / 2) * 100;
  return { yes: gap > 0, gap };
}

// ---- partner levels -------------------------------------------------------------------------------
export const LEVELS = {
  easy: { name: 'Easy', blurb: 'Rules of thumb: a random type it holds; Supers heavy wins and lethal, but not into a full meter; Bursts Supered or heavy hits.' },
  medium: { name: 'Medium', blurb: 'Plays the soundest mix (an equilibrium): hard to exploit, but it never punishes your habits.' },
  hard: { name: 'Hard', blurb: 'Reads you: weights your cards by the types you have shown this game, and plays the best answer.' },
};
const rnd = (arr, R) => arr[Math.floor(R() * arr.length)];
export function makeBot(level) {
  const thumb = level === 'easy';
  return {
    level,
    choose(v, R) {
      if (v.hand.length === 1) return v.hand[0];
      if (level === 'medium') { const st = soundStrategy(v, R); return pickWeighted(st.cards, st.probs, R); }
      if (level === 'hard') return readerMove(v, R);
      const types = TYPES.filter((t) => v.hand.some((c) => c.type === t));
      const t = rnd(types, R), cs = v.hand.filter((c) => c.type === t);
      if (t === 'S') return cs.sort((a, b) => a.rank - b.rank)[0];
      if (t === 'T') return cs.sort((a, b) => b.x - a.x || a.rank - b.rank)[0];
      return rnd(cs, R);
    },
    discard: (v, n) => soundDiscard(v.hand, n),
    superDecide(v, ctx) {
      if (!thumb) return superChoice(v, ctx.x);
      const lethal = ctx.x * 2 + 1 > v.opDeck;
      const good = ctx.card.heavy || lethal;
      return { yes: good && !(v.cfg.burstPrice && v.cfg.burstOrder !== 'loser' && v.opCharge >= v.cfg.burstPrice) };
    },
    burstDecide(v, ctx) {
      if (!thumb) return burstChoice(v, ctx.x, ctx.superUsed);
      return { yes: ctx.superUsed || ctx.winCard.heavy };
    },
  };
}

// Let a bot take whatever decision player i faces now. Returns true if it acted.
export function botAct(G, i, bot, R) {
  if (G.phase === 'pick' && !G.picks[i]) { const c = bot.choose(view(G, i), R); pick(G, i, c.id); return true; }
  const c = G.cur;
  if (G.phase === 'super' && c.w === i) { const d = bot.superDecide(view(G, i), { x: c.x, card: c.picks[i] }); c.superGap = d.gap; decideSuper(G, d.yes); return true; }
  if (G.phase === 'burst' && c.w !== i) { const d = bot.burstDecide(view(G, i), { x: c.x, superUsed: c.super, winCard: c.picks[c.w] }); c.burstGap = d.gap; decideBurst(G, d.yes); return true; }
  if (G.phase === 'discard' && c.w !== i) { discard(G, bot.discard(view(G, i), c.damage.fromHand).map((d) => d.id)); return true; }
  return false;
}
// Who has to act now: [player indexes]. In 'pick', both until each has picked.
export function toAct(G) {
  if (G.phase === 'pick') return [0, 1].filter((i) => !G.picks[i]);
  if (G.phase === 'super') return [G.cur.w];
  if (G.phase === 'burst' || G.phase === 'discard') return [1 - G.cur.w];
  return [];
}

// A whole game between two bots (Lab and tests).
export function playBots(levels, fighters, settings, seed) {
  const G = newGame({ fighters, settings, seed, names: levels.map((l, i) => `${LEVELS[l].name} ${i + 1}`) });
  const bots = levels.map(makeBot), R = rng(seed ^ 0x9e3779b9);
  let guard = 0;
  while (G.phase !== 'over' && guard++ < 2000) {
    if (G.phase === 'done') { nextRound(G); continue; }
    for (const i of toAct(G)) botAct(G, i, bots[i], R);
  }
  return G;
}

// Board notes: facts both players can see.
export function notes(G, i) {
  const me = G.players[i], op = G.players[1 - i], cfg = G.cfg, out = [];
  const opFull = cfg.burst && op.charge.length >= cfg.burstPrice, myFull = cfg.burst && me.charge.length >= cfg.burstPrice;
  // A loss costs the winner's +x plus the played card, so a +x win knocks out a player with fewer than x + 1 in their deck.
  const maxX = (f) => 2 + (FIGHTERS[f].lean ? 1 : 0);
  const lethal = (attacker, defender, canS) => {
    const d = defender.deck.length, need = d, needS = Math.ceil(d / 2), mx = maxX(attacker.fighter);
    if (need <= mx) return need <= 1 ? 'any win' : `a win of +${need} or more`;
    if (canS && needS <= mx) return `a Supered win of +${needS} or more`;
    return null;
  };
  const kOp = lethal(me, op, me.charge.length >= cfg.superPrice);
  if (kOp) out.push({ k: 'good', t: `Lethal: ${kOp} knocks ${op.name} out (${op.deck.length} in their deck)${opFull ? ', unless they Burst' : ''}.` });
  const kMe = lethal(op, me, op.charge.length >= cfg.superPrice);
  if (kMe) out.push({ k: 'bad', t: `In range: ${kMe} from ${op.name} knocks you out (${me.deck.length} in your deck)${myFull ? ', unless you Burst' : ''}.` });
  if (opFull) out.push({ k: '', t: `${op.name}'s meter is full: they can Burst a hit, and they can Super if they win.` });
  else if (op.charge.length >= cfg.superPrice) out.push({ k: '', t: `${op.name} can Super if they win.` });
  if (myFull) out.push({ k: '', t: `Your meter is full: your next losing card is wasted unless you spend it.` });
  out.push({ k: '', t: G.token === i ? 'You hold the advantage token: you win an exact speed tie.' : `${op.name} holds the advantage token.` });
  return out;
}
