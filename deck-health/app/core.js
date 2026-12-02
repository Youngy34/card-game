// Guardbreakers, Branch B (deck as health): rules engine and partner bots for the playtest page.
// No DOM here, so node can test it (app/test.mjs). Ported from deck-health/engine.mjs and bots.mjs.
// 1 Dec rules: the wall track (Strike pushes, Armour gives ground, Throw cashes the distance from the centre and
// resets; pushed off your end, +1), advantage token.
// 2 Dec: costed cards and meter (claude/app/branch B meter - build prompt (2 Dec).md), ported from the sim's meter
// code (deck mcd_*, --meter). Costed cards off = the 1 Dec page exactly.

export const TYPES = ['S', 'T', 'A'];
const BEATS = { S: 'T', T: 'A', A: 'S' }; // Strike beats Throw, Throw beats Armour, Armour beats Strike
export const TYPE_NAME = { S: 'Strike', T: 'Throw', A: 'Armour' };
export const RULES_ID = 'wall-meter-2dec'; // costed cards on
export const RULES_ID_OFF = 'wall-1dec'; // costed cards off: the 1 Dec wall-track rules
export const RULES_IDS = [RULES_ID, RULES_ID_OFF];
export const rulesId = (cfg) => (cfg.costed ? RULES_ID : RULES_ID_OFF);

// track: steps from the centre to each end (2 = 5 spaces, 3 = 7). cashPer: cards per step on a Throw cash
// (1 = the simmed rule; 2 = printed values 0 / 2 / 4). splat: pushed off your end costs you this many (0 = off).
// costed: the costed deck and meter (off = the 1 Dec no-cost deck, no meter). meter: where meter comes from
// (both = loser + Armour, loser, armour, none). meterCap: the most a meter holds. deckSize: 27, or 30 (one more
// fast card a type).
export const DEFAULTS = { hand: 5, track: 2, cashPer: 1, splat: 1, costed: true, meter: 'both', meterCap: 3, deckSize: 27 };
export const TESTED = 'Tested settings: costed cards, meter from the loser and Armour (cap 3), 5 spaces, Throw cashes 1 a step, wall splat +1, hand of 5, 27-card decks.';
export const METER_FROM = { both: 'Loser + Armour', loser: 'Loser only', armour: 'Armour only', none: 'None' };
export const meterLoser = (cfg) => !!cfg.costed && (cfg.meter === 'both' || cfg.meter === 'loser');
export const meterArmour = (cfg) => !!cfg.costed && (cfg.meter === 'both' || cfg.meter === 'armour');

// ---- fighters and decks -------------------------------------------------------------------------------
// No costs (costed off, 1 Dec): per type 3 fast (speed 4, +1), 3 mid (speed 3, +2), 3 heavy (speed 1, +3) = 27.
// Costed (2 Dec, the sim's mcd_* deck): per type Jab x3 (speed 4, +1), Cross x2 (speed 3, +2), Special x1 (speed 3,
// +3, cost 1), Haymaker x2 (speed 1, +3), Super x1 (speed 4, +4, cost 3) = 27.
// A lean swaps a fast card of its type for a heavy one. A 30-card deck adds one fast card a type.
// Speed reads higher = faster; the engine compares rank (lower = faster), as in the sim (Super and Jab 1, Cross and
// Special 2, Haymaker 4).
export const FIGHTERS = {
  even: { id: 'even', name: 'Even', lean: null, blurb: 'The same nine cards in each type.' },
  grappler: { id: 'grappler', name: 'Grappler', lean: 'T', blurb: 'Leans Throw: one fewer fast Throw, one more heavy one.' },
  striker: { id: 'striker', name: 'Striker', lean: 'S', blurb: 'Leans Strike: one fewer fast Strike, one more heavy one.' },
};
const NAMES = {
  S: { fast: 'Jab', mid: 'Cross', special: 'Uppercut', heavy: 'Haymaker', super: 'Rush Combo' },
  T: { fast: 'Clinch', mid: 'Hip Toss', special: 'Spinning Slam', heavy: 'Suplex', super: 'Command Grab' },
  A: { fast: 'Brace', mid: 'Shoulder In', special: 'Bulwark', heavy: 'Juggernaut', super: 'Unstoppable' },
};
// role: the card's slot in the build prompt's table (Jab, Cross, Special, Haymaker, Super).
const KINDS = {
  fast: { rank: 1, speed: 4, x: 1, cost: 0, weight: 'Fast', role: 'Jab' },
  mid: { rank: 2, speed: 3, x: 2, cost: 0, weight: 'Mid', role: 'Cross' },
  special: { rank: 2, speed: 3, x: 3, cost: 1, weight: 'Special', role: 'Special' },
  heavy: { rank: 4, speed: 1, x: 3, cost: 0, weight: 'Heavy', role: 'Haymaker' },
  super: { rank: 1, speed: 4, x: 4, cost: 3, weight: 'Super', role: 'Super' },
};
export const WEIGHTS = (cfg) => (cfg.costed ? ['Fast', 'Mid', 'Special', 'Heavy', 'Super'] : ['Fast', 'Mid', 'Heavy']);
const deckCfg = (cfg) => ({ costed: DEFAULTS.costed, deckSize: DEFAULTS.deckSize, ...(cfg || {}) });
export function decklist(fighterId, cfg) {
  const f = FIGHTERS[fighterId] || FIGHTERS.even, c = deckCfg(cfg), extra = c.deckSize === 30 ? 1 : 0;
  const out = [];
  let id = 0;
  for (const t of TYPES) {
    const lean = f.lean === t;
    const counts = c.costed
      ? [['fast', (lean ? 2 : 3) + extra], ['mid', 2], ['special', 1], ['heavy', lean ? 3 : 2], ['super', 1]]
      : [['fast', (lean ? 2 : 3) + extra], ['mid', 3], ['heavy', lean ? 4 : 3]];
    for (const [k, n] of counts) {
      const K = KINDS[k];
      for (let j = 0; j < n; j++) out.push({ id: id++, type: t, rank: K.rank, speed: K.speed, x: K.x, cost: c.costed ? K.cost : 0, weight: K.weight, kind: k, role: K.role, heavy: k === 'heavy', name: NAMES[t][k] });
    }
  }
  return out;
}
export const DECK_SIZE = 27;
export const deckSize = (cfg) => (deckCfg(cfg).deckSize === 30 ? 30 : 27);

// ---- random -------------------------------------------------------------------------------------------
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

// ---- the clash ------------------------------------------------------------------------------------------
// w: 0 or 1 (who wins). tok: who holds the advantage token (0/1, relative to a, b).
export function clash(a, b, tok) {
  let w, tokenUsed = false, why;
  if (a.type !== b.type) { w = BEATS[a.type] === b.type ? 0 : 1; why = 'type'; }
  else if (a.rank !== b.rank) { w = a.rank < b.rank ? 0 : 1; why = 'speed'; }
  else { w = tok; tokenUsed = true; why = 'token'; }
  return { w, tokenUsed, why };
}

// ---- the wall track -------------------------------------------------------------------------------------
// G.marker runs -L..+L; + is towards player 1's wall (good for player 0). Only the winner moves it.
// Returns { marker, hurt: [p0, p1], cash, splat (player or null), self, move } for the winning type.
export function wallMove(marker, w, type, cfg) {
  const L = cfg.track, l = 1 - w, toward = (i) => (i === 1 ? 1 : -1);
  const hurt = [0, 0], s = { cash: 0, splat: null, self: false, move: 0 };
  let m = marker;
  const push = (dir) => {
    s.move = dir;
    const n = m + dir;
    if (n > L) { hurt[1] += cfg.splat; s.splat = 1; m = L; } else if (n < -L) { hurt[0] += cfg.splat; s.splat = 0; m = -L; } else m = n;
    if (s.splat !== null && !cfg.splat) s.splat = null; // splat off: the marker just stops at the end
  };
  if (type === 'S') push(toward(l));
  if (type === 'A') { push(toward(w)); if (s.splat === w) s.self = true; }
  if (type === 'T') { s.cash = Math.abs(m) * cfg.cashPer; hurt[l] += s.cash; s.move = -m; m = 0; }
  return { ...s, marker: m, hurt };
}
// What a Throw would cash now, and the space values from the centre out (for the board).
export const cashAt = (marker, cfg) => Math.abs(marker) * cfg.cashPer;

// ---- game state machine -----------------------------------------------------------------------------------
// phases: 'pick' -> 'discard' (whoever owes cards from hand; both can) -> 'done' (round over) -> next round, or 'over'.
export function newGame({ fighters = ['even', 'even'], names = ['Player 1', 'Player 2'], settings = {}, seed = Date.now() } = {}) {
  const cfg = { ...DEFAULTS, ...settings };
  const R = rng(seed);
  const players = [0, 1].map((i) => {
    const deck = shuffle(decklist(fighters[i], cfg), R);
    return { name: names[i], fighter: fighters[i], deck, hand: [], known: new Set(), discard: [], played: [], meter: [] };
  });
  const G = { rules: rulesId(cfg), cfg, seed, R, players, round: 0, token: R() < 0.5 ? 0 : 1, marker: 0, phase: 'start', picks: [null, null], rounds: [], winner: null, cur: null };
  return startRound(G);
}

function startRound(G) {
  const need = G.players.map((p) => G.cfg.hand - p.hand.length);
  const out = G.players.map((p, i) => need[i] > p.deck.length);
  if (out[0] || out[1]) {
    G.winner = out[0] && out[1] ? -1 : out[0] ? 1 : 0;
    G.phase = 'over';
    G.outReason = G.winner >= 0 ? `${G.players[1 - G.winner].name} can't draw back up to ${G.cfg.hand}` : 'both out';
    // Both out (2 Dec, costed rules): the winner of the last clash wins.
    if (G.winner === -1 && G.cfg.costed && G.rounds.length) {
      G.winner = G.rounds[G.rounds.length - 1].w; G.bothOut = true;
      G.outReason = `Both players can't draw back up; ${G.players[G.winner].name} won the last clash`;
    }
    return G;
  }
  G.players.forEach((p, i) => { for (let k = 0; k < need[i]; k++) p.hand.push(p.deck.pop()); });
  G.round++;
  G.picks = [null, null];
  G.phase = 'pick';
  G.cur = { round: G.round, drew: need, deckStart: G.players.map((p) => p.deck.length), tokenStart: G.token, markerStart: G.marker, meterStart: G.players.map((p) => p.meter.length) };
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
  if (r.tokenUsed) G.token = 1 - G.token;
  G.players.forEach((p, i) => {
    p.hand = p.hand.filter((h) => h.id !== G.picks[i].id);
    p.known.delete(G.picks[i].id);
    p.played.push(G.picks[i].type);
  });
  Object.assign(G.cur, { picks: [a, b], w: r.w, why: r.why, tokenUsed: r.tokenUsed, x: G.picks[r.w].x });
  // Costs (2 Dec), paid on reveal, win or lose, before the clash's loss: meter first (spent meter is discarded),
  // then the shortfall from hand (the player's choice, face up: phase 'cost'), then the top of the deck.
  const c = G.cur;
  c.cost = [0, 0]; c.paidMeter = [0, 0]; c.costHand = [0, 0]; c.costDeck = [0, 0]; c.meterSpent = [[], []]; c.costPaid = [[], []]; c.costOverflow = [[], []];
  if (G.cfg.costed) for (let i = 0; i < 2; i++) {
    const P = G.players[i], cost = G.picks[i].cost || 0;
    if (!cost) continue;
    c.cost[i] = cost;
    const m = Math.min(cost, P.meter.length);
    for (let k = 0; k < m; k++) { const s = P.meter.shift(); P.discard.push(s); c.meterSpent[i].push(s); }
    c.paidMeter[i] = m;
    const short = cost - m, nh = Math.min(short, P.hand.length);
    c.costHand[i] = nh; c.costDeck[i] = short - nh;
  }
  c.costPending = [0, 1].filter((i) => c.costHand[i] > 0);
  if (c.costPending.length) { G.phase = 'cost'; return G; }
  return resolve(G);
}
// After costs: the shortfall past the hand comes off the deck, then the clash's loss and the track.
function resolve(G) {
  const c = G.cur, r = { w: c.w, why: c.why, tokenUsed: c.tokenUsed }, [a, b] = c.picks;
  for (let i = 0; i < 2; i++) { const P = G.players[i]; for (let k = 0; k < c.costDeck[i] && P.deck.length; k++) { const d = P.deck.pop(); P.discard.push(d); c.costOverflow[i].push(d); } }
  const w = r.w, l = 1 - w, W = G.players[w], L = G.players[l];
  const cW = c.picks[w], cL = c.picks[l], x = cW.x;
  // The winner's card goes back to their hand, face up; the loser's is discarded, or goes to their meter (loser
  // meter, unless the meter is full: then it's discarded, wasted).
  W.hand.push(cW); W.known.add(cW.id);
  c.meterLoser = null; c.meterWasted = null; c.absorb = null;
  if (meterLoser(G.cfg)) {
    if (L.meter.length < G.cfg.meterCap) { L.meter.push(cL); c.meterLoser = l; } else { L.discard.push(cL); c.meterWasted = l; }
  } else L.discard.push(cL);
  const wall = wallMove(G.marker, w, cW.type, G.cfg);
  G.marker = wall.marker;
  // Cards owed: the loser the +x then any cash or splat; the winner only a splat into their own wall.
  // Each comes from hand first, then the top of the deck.
  const owe = [0, 0];
  owe[l] = x + wall.hurt[l];
  owe[w] = wall.hurt[w];
  const fromHand = [0, 1].map((i) => Math.min(owe[i], G.players[i].hand.length));
  const fromDeck = [0, 1].map((i) => owe[i] - fromHand[i]);
  Object.assign(G.cur, { picks: [a, b], w, why: r.why, tokenUsed: r.tokenUsed, x, wall, owe, fromHand, fromDeck, discarded: [[], []], pending: [0, 1].filter((i) => fromHand[i] > 0) });
  G.phase = G.cur.pending.length ? 'discard' : finish(G);
  return G;
}

// How many cards player i must choose from hand right now (a cost shortfall, or a loss).
export function owed(G, i) {
  if (G.phase === 'cost') return G.cur.costPending.includes(i) ? G.cur.costHand[i] : 0;
  if (G.phase === 'discard') return G.cur.pending.includes(i) ? G.cur.fromHand[i] : 0;
  return 0;
}
// A cost shortfall paid from hand (the player's choice, face up).
function payCost(G, i, ids) {
  const c = G.cur, P = G.players[i];
  if (ids.length !== c.costHand[i]) throw new Error('wrong number of cost discards');
  for (const id of ids) {
    const k = P.hand.findIndex((h) => h.id === id);
    if (k < 0) throw new Error('cost discard not in hand');
    const [d] = P.hand.splice(k, 1);
    P.known.delete(d.id); P.discard.push(d); c.costPaid[i].push(d);
  }
  c.costPending = c.costPending.filter((j) => j !== i);
  if (!c.costPending.length) resolve(G);
  return G;
}

export function discard(G, i, ids) {
  if (G.phase === 'cost' && G.cur.costPending.includes(i)) return payCost(G, i, ids);
  if (G.phase !== 'discard' || !G.cur.pending.includes(i)) throw new Error('not discarding');
  const P = G.players[i];
  if (ids.length !== G.cur.fromHand[i]) throw new Error('wrong number of discards');
  for (const id of ids) {
    const k = P.hand.findIndex((h) => h.id === id);
    if (k < 0) throw new Error('discard not in hand');
    const [c] = P.hand.splice(k, 1);
    P.known.delete(c.id); P.discard.push(c); G.cur.discarded[i].push(c);
  }
  G.cur.pending = G.cur.pending.filter((j) => j !== i);
  if (!G.cur.pending.length) G.phase = finish(G);
  return G;
}
function finish(G) {
  const c = G.cur;
  c.overflow = [[], []];
  for (let i = 0; i < 2; i++) { const P = G.players[i]; for (let k = 0; k < c.fromDeck[i] && P.deck.length; k++) { const d = P.deck.pop(); P.discard.push(d); c.overflow[i].push(d); } }
  // Armour absorb (2 Dec): when your Armour wins, the top card of your discard pile goes to your meter.
  if (meterArmour(G.cfg) && c.picks[c.w].type === 'A') {
    const W = G.players[c.w];
    if (W.discard.length && W.meter.length < G.cfg.meterCap) { const d = W.discard.pop(); W.meter.push(d); c.absorb = { player: c.w, card: d }; }
    else c.absorbMissed = { player: c.w, why: W.discard.length ? 'full' : 'empty' };
  }
  // health lost this clash: the loss (+x, cash, splat), the loser's played card, and any cost paid in health
  c.lost = [0, 1].map((i) => c.owe[i] + (i === c.w ? 0 : 1) + c.costHand[i] + c.costDeck[i]);
  c.meterEnd = G.players.map((p) => p.meter.length);
  c.markerEnd = G.marker;
  c.deckEnd = G.players.map((p) => p.deck.length - Math.max(0, G.cfg.hand - p.hand.length)); // health after drawing up (below 0: out)
  G.rounds.push(c);
  return 'done';
}
// Health shown on the table: the deck, less what the player must draw to refill their hand (between rounds).
export function health(G, i) { const p = G.players[i]; return G.phase === 'done' ? p.deck.length - Math.max(0, G.cfg.hand - p.hand.length) : p.deck.length; }
export function nextRound(G) { if (G.phase !== 'done') throw new Error('round not done'); return startRound(G); }

// What player i can see. marker: + = towards the other player's wall.
export function view(G, i) {
  const me = G.players[i], op = G.players[1 - i];
  return {
    me: i, hand: me.hand.slice(), myKnown: new Set(me.known), myDeck: me.deck.length, myDiscard: me.discard.slice(),
    opDeck: op.deck.length, opKnown: op.hand.filter((c) => op.known.has(c.id)), opHandSize: op.hand.length, opDiscard: op.discard.slice(),
    myMeter: me.meter.slice(), opMeter: op.meter.slice(), // meter piles are face up
    myDecklist: decklist(me.fighter, G.cfg), opDecklist: decklist(op.fighter, G.cfg),
    round: G.round, myToken: G.token === i, opPlayed: op.played.slice(),
    marker: i === 0 ? G.marker : -G.marker,
    cfg: G.cfg,
  };
}

// ---- value function (from bots.mjs) -------------------------------------------------------------------------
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
export function winChance(me, op) { return WT[Math.min(MAXH, me)][Math.min(MAXH, op)]; }
// Interpolated, for fractional health (meter valued at part of a card).
export function winChanceF(me, op) {
  me = Math.max(0, Math.min(MAXH, me)); op = Math.max(0, Math.min(MAXH, op));
  const a = Math.floor(me), b = Math.floor(op), fa = me - a, fb = op - b;
  const a1 = Math.min(MAXH, a + 1), b1 = Math.min(MAXH, b + 1);
  return (1 - fa) * (1 - fb) * WT[a][b] + fa * (1 - fb) * WT[a1][b] + (1 - fa) * fb * WT[a][b1] + fa * fb * WT[a1][b1];
}

// The value of a clash for me (−1..1): health-based win chance after the clash, plus kw for each step the
// marker ends towards their wall (the sim's wallValue; kw 0.03 as in the 1 Dec runs).
// Costed cards (the sim's meter valuation, 1 Dec late): pay meter first, the rest in health; then the meter gains
// (the loser's card, Armour absorb), capped; a meter card is worth MV of a card as a threat to the other player.
const KW = 0.03, MV = 0.5;
export function wallValue(v, a, b, kw = KW, mv = MV) {
  const cfg = v.cfg, r = clash(a, b, v.myToken ? 0 : 1), meW = r.w === 0, W = meW ? a : b;
  const wm = wallMove(v.marker, r.w, W.type, cfg); // marker from my side: + towards their wall, so I am player 0
  let myLoss = (meW ? 0 : 1 + W.x) + wm.hurt[0], opLoss = (meW ? 1 + W.x : 0) + wm.hurt[1];
  let myM = 0, opM = 0;
  if (cfg.costed) {
    const m0 = v.myMeter ? v.myMeter.length : 0, o0 = v.opMeter ? v.opMeter.length : 0, cap = cfg.meterCap;
    const ca = a.cost || 0, cb = b.cost || 0, pa = Math.min(ca, m0), pb = Math.min(cb, o0);
    myLoss += ca - pa; opLoss += cb - pb;
    myM = m0 - pa; opM = o0 - pb;
    if (meterLoser(cfg)) { if (meW) opM = Math.min(cap, opM + 1); else myM = Math.min(cap, myM + 1); }
    if (meterArmour(cfg) && W.type === 'A') { if (meW) myM = Math.min(cap, myM + 1); else opM = Math.min(cap, opM + 1); }
  }
  const meOut = myLoss > v.myDeck, opOut = opLoss > v.opDeck;
  // both out: a draw under the 1 Dec rules; under the costed rules the clash's winner wins
  if (meOut && opOut) return cfg.costed ? (meW ? 1 : -1) : 0;
  if (opOut) return 1;
  if (meOut) return -1;
  if (cfg.costed) return 2 * winChanceF(v.myDeck - myLoss - mv * opM, v.opDeck - opLoss - mv * myM) - 1 + kw * wm.marker;
  return 2 * winChance(v.myDeck - myLoss, v.opDeck - opLoss) - 1 + kw * wm.marker;
}
const outcomeValue = (v, a, b) => wallValue(v, a, b);

// ---- sampling hands from public information -----------------------------------------------------------------
function sampleHands(v, R, S) {
  const gone = new Set([...v.opDiscard, ...(v.opMeter || [])].map((c) => c.id));
  for (const c of v.opKnown) gone.add(c.id);
  const pool = v.opDecklist.filter((c) => !gone.has(c.id));
  const slots = v.opHandSize - v.opKnown.length, hands = [];
  for (let s = 0; s < S; s++) {
    const p = pool.slice(), h = v.opKnown.slice();
    for (let k = 0; k < slots && p.length; k++) { const j = Math.floor(R() * p.length); h.push(p[j]); p[j] = p[p.length - 1]; p.pop(); }
    hands.push(h);
  }
  return hands;
}
function sampleMine(v, R, S) {
  const known = v.hand.filter((c) => v.myKnown.has(c.id));
  const gone = new Set([...v.myDiscard, ...(v.myMeter || []), ...known].map((c) => c.id));
  const pool = v.myDecklist.filter((c) => !gone.has(c.id));
  const out = [v.hand];
  for (let s = 1; s < S; s++) {
    const p = pool.slice(), h = known.slice();
    while (h.length < v.hand.length && p.length) { const j = Math.floor(R() * p.length); h.push(p[j]); p[j] = p[p.length - 1]; p.pop(); }
    out.push(h);
  }
  return out;
}

// Sound (Medium): a two-sided equilibrium of the clash (regret matching), the track in the payoffs.
function soundStrategy(v, R, opts = {}) {
  const S = opts.samples || 30, T = opts.iters || 300;
  const mine = sampleMine(v, R, S), theirs = sampleHands(v, R, S);
  const idx = (hs) => { const m = new Map(), mv = []; for (const h of hs) for (const x of h) if (!m.has(x.id)) { m.set(x.id, mv.length); mv.push(x); } return { mv, H: hs.map((h) => h.map((x) => m.get(x.id))) }; };
  const A = idx(mine), B = idx(theirs);
  const pay = A.mv.map((a) => B.mv.map((b) => outcomeValue(v, a, b)));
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
// Reader (Hard): the best card against the opponent's possible hands, weighting their cards by the types
// they've revealed this game (it punishes habits).
function readerMove(v, R) {
  const hands = sampleHands(v, R, 40);
  const cnt = { S: 1, T: 1, A: 1 };
  for (const t of v.opPlayed) cnt[t]++;
  let best = null, bv = -Infinity;
  for (const a of v.hand) {
    let u = 0;
    for (const h of hands) { const z = h.reduce((s, c) => s + cnt[c.type], 0); for (const b of h) u += (cnt[b.type] / z) * outcomeValue(v, a, b); }
    if (u > bv) { bv = u; best = a; }
  }
  return best;
}
function pickWeighted(items, weights, R) {
  let t = R() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < items.length; i++) { t -= weights[i]; if (t <= 0) return items[i]; }
  return items[items.length - 1];
}

// ---- discards: keep every type, then variety, then weight -----------------------------------------------------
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
function soundDiscard(hand, n) {
  let best = null, bs = -Infinity;
  for (const d of combos(hand, n)) { const ids = new Set(d.map((c) => c.id)); const s = handScore(hand.filter((c) => !ids.has(c.id))); if (s > bs) { bs = s; best = d; } }
  return best;
}

// ---- partner levels ---------------------------------------------------------------------------------------------
export const LEVELS = {
  easy: { name: 'Easy', blurb: 'Rules of thumb: a random type it holds (its fastest Strike, its heaviest Throw, any Armour). Ignores the track and card costs.' },
  medium: { name: 'Medium', blurb: 'Plays the soundest mix for the board (an equilibrium), costs and meter included: hard to exploit, but it never punishes your habits.' },
  hard: { name: 'Hard', blurb: 'Reads you: weights your cards by the types you have shown this game, and plays the best answer for the board, costs and meter included.' },
};
const rnd = (arr, R) => arr[Math.floor(R() * arr.length)];
export function makeBot(level) {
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
  };
}

// Let a bot take whatever decision player i faces now. Returns true if it acted.
export function botAct(G, i, bot, R) {
  if (G.phase === 'pick' && !G.picks[i]) { const c = bot.choose(view(G, i), R); pick(G, i, c.id); return true; }
  const n = owed(G, i); // a cost shortfall or a loss: chosen the same way
  if (n) { discard(G, i, bot.discard(view(G, i), n).map((d) => d.id)); return true; }
  return false;
}
// Who has to act now: [player indexes].
export function toAct(G) {
  if (G.phase === 'pick') return [0, 1].filter((i) => !G.picks[i]);
  if (G.phase === 'discard') return G.cur.pending.slice();
  if (G.phase === 'cost') return G.cur.costPending.slice();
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

// ---- board notes: facts both players can see -----------------------------------------------------------------------
// The smallest +x of each winning type that knocks the defender out (a loss costs the played card, the +x, any cash
// or splat, and defCost: what the defender's own card would cost them in health), or null if no card of that type can.
function lethalBy(G, att, def, defCost = 0) {
  const cfg = G.cfg, d = G.players[def].deck.length, out = {};
  const maxX = Math.max(...decklist(G.players[att].fighter, cfg).map((c) => c.x));
  for (const t of TYPES) {
    let best = null;
    for (let x = 1; x <= maxX; x++) {
      const wm = wallMove(G.marker, att, t, cfg);
      if (1 + x + wm.hurt[def] + defCost > d) { best = x; break; }
    }
    out[t] = best;
  }
  return out;
}
function lethalText(by) {
  const parts = TYPES.filter((t) => by[t] !== null).map((t) => (by[t] === 1 ? `any ${TYPE_NAME[t]} win` : `a ${TYPE_NAME[t]} of +${by[t]} or more`));
  return parts.length ? parts.join(', ') : null;
}
// What a card costs player i now: { cost, meter (paid from meter), health (the shortfall: hand, then deck) }.
export function costNow(G, i, card) {
  const cost = G.cfg.costed ? card.cost || 0 : 0, meter = Math.min(cost, G.players[i].meter.length);
  return { cost, meter, health: cost - meter };
}
export function notes(G, i) {
  const me = G.players[i], op = G.players[1 - i], cfg = G.cfg, out = [];
  const pos = i === 0 ? G.marker : -G.marker; // + = towards their wall
  const kOp = lethalText(lethalBy(G, i, 1 - i));
  if (kOp) out.push({ k: 'good', t: `Lethal: ${kOp} knocks ${op.name} out (${op.deck.length} in their deck).` });
  const kMe = lethalText(lethalBy(G, 1 - i, i));
  if (kMe) out.push({ k: 'bad', t: `In range: ${kMe} from ${op.name} knocks you out (${me.deck.length} in your deck).` });
  if (cfg.costed) {
    // each costed card in hand: what it costs now, and whether paying it changes the lethal range
    const seen = new Set();
    for (const c of me.hand.filter((h) => h.cost)) {
      if (seen.has(c.name)) continue; seen.add(c.name);
      const k = costNow(G, i, c);
      const how = !k.health ? 'your meter covers it'
        : k.meter ? `your meter pays ${k.meter}; the other ${k.health} ${k.health === 1 ? 'comes' : 'come'} from your health (hand first, then deck)`
        : `no meter, so ${k.health === 1 ? 'it comes' : `all ${k.health} come`} from your health (hand first, then deck)`;
      out.push({ k: k.health ? 'warn' : 'good', t: `${c.name} costs ${k.cost}: ${how}.` });
      if (k.health) {
        if (k.health > me.deck.length) out.push({ k: 'bad', t: `Paying for ${c.name} would leave you out: you'd lose unless this clash knocks ${op.name} out too (if both are out, the clash's winner wins).` });
        else {
          const kc = lethalText(lethalBy(G, 1 - i, i, k.health));
          if (kc && kc !== kMe) out.push({ k: 'bad', t: `If you play ${c.name} and lose: ${kc} from ${op.name} knocks you out.` });
        }
      }
    }
    if (meterLoser(cfg)) {
      if (me.meter.length >= cfg.meterCap) out.push({ k: 'warn', t: `Your meter is full (${me.meter.length}/${cfg.meterCap}): if you lose this clash, your card is discarded, not banked.` });
      if (op.meter.length >= cfg.meterCap) out.push({ k: '', t: `${op.name}'s meter is full (${op.meter.length}/${cfg.meterCap}): if they lose this clash, their card is wasted.` });
    }
    if (op.meter.length) out.push({ k: '', t: `${op.name} has ${op.meter.length} meter: their Specials${op.meter.length >= 3 ? ' and Supers' : ''} cost them no health${op.meter.length < 3 ? `; a Super would still cost them ${3 - op.meter.length} from health` : ''}.` });
  }
  const cash = cashAt(G.marker, cfg);
  if (cash) out.push({ k: '', t: `A Throw win, by either player, cashes ${cash} more and sends the marker back to the centre.` });
  else out.push({ k: '', t: 'The marker is in the centre: a Throw win cashes nothing.' });
  if (cfg.splat) {
    if (pos === -cfg.track) out.push({ k: 'bad', t: `You're at your wall: their Strike win, or your own Armour win, splats you for +${cfg.splat}.` });
    if (pos === cfg.track) out.push({ k: 'good', t: `${op.name} is at their wall: your Strike win, or their Armour win, splats them for +${cfg.splat}.` });
  }
  out.push({ k: '', t: G.token === i ? 'You hold the advantage token: you win an exact speed tie.' : `${op.name} holds the advantage token.` });
  return out;
}
