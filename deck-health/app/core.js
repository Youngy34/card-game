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
export const RULES_ID_BUFFS = 'meter-buffs-4dec'; // meter buffs, deck v2.1 (4 Dec, late)
export const RULES_IDS = [RULES_ID_BUFFS, RULES_ID, RULES_ID_OFF];
export const rulesId = (cfg) => (cfg.buffs ? RULES_ID_BUFFS : cfg.costed ? RULES_ID : RULES_ID_OFF);

// track: steps from the centre to each end (2 = 5 spaces, 3 = 7). cashPer: cards per step on a Throw cash
// (1 = the simmed rule; 2 = printed values 0 / 2 / 4). splat: pushed off your end costs you this many (0 = off).
// costed: the costed deck and meter (off = the 1 Dec no-cost deck, no meter). meter: where meter comes from
// (both = loser + Armour, loser, armour, none). meterCap: the most a meter holds. deckSize: 27, or 30 (one more
// fast card a type).
// buffs (4 Dec, late): the meter-buffs rules and deck v2.1 (on by default); costed / meter / meterCap / deckSize then
// don't apply (the buffs deck is 30 cards, meter cap 3).
export const DEFAULTS = { hand: 5, track: 2, cashPer: 1, splat: 1, buffs: true, costed: true, meter: 'both', meterCap: 3, deckSize: 27 };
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
  if (cfg && cfg.buffs) return buffsDeck();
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
export const deckSize = (cfg) => (cfg && cfg.buffs ? 30 : deckCfg(cfg).deckSize === 30 ? 30 : 27);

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
    return { name: names[i], fighter: cfg.buffs ? 'even' : fighters[i], deck, hand: [], known: new Set(), discard: [], removed: [], played: [], meter: [] };
  });
  const G = { rules: rulesId(cfg), cfg, seed, R, players, round: 0, token: R() < 0.5 ? 0 : 1, marker: 0, phase: 'start', picks: [null, null], rounds: [], winner: null, cur: null };
  return startRound(G);
}

function startRound(G) {
  if (G.cfg.buffs) return bStartRound(G);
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
  if (G.picks[0] && G.picks[1]) (G.cfg.buffs ? bReveal : reveal)(G);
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
  if (G.phase === 'meterpay') return 0; // a meter choice (meterOwed), not hand discards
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
  if (G.cfg.buffs) return bDiscard(G, i, ids);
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
export function health(G, i) {
  const p = G.players[i], h = p.deck.length + (G.cfg.buffs ? p.discard.length : 0); // buffs: the discard is still health
  return G.phase === 'done' ? h - Math.max(0, G.cfg.hand - p.hand.length) : h;
}
// Player i's pending meter choice under the buffs rules: { card, marks, cover } or null.
export function meterOwed(G, i) {
  if (G.phase !== 'meterpay' || !G.cur.meterPending.includes(i)) return null;
  const card = G.cur.picks[i];
  return { card, marks: card.marks, cover: maxCover(card.marks, G.players[i].meter) };
}
export function nextRound(G) { if (G.phase !== 'done') throw new Error('round not done'); return startRound(G); }

// What player i can see. marker: + = towards the other player's wall.
export function view(G, i) {
  if (G.cfg.buffs) return bView(G, i);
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
const outcomeValue = (v, a, b) => (v.cfg.buffs ? buffsValue(v, a, b) : wallValue(v, a, b));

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
    pay: (v, card) => payPick(v.myMeter, card, v.hand).paid, // buffs rules: which meter cards pay a cost
  };
}

// Let a bot take whatever decision player i faces now. Returns true if it acted.
export function botAct(G, i, bot, R) {
  if (G.phase === 'pick' && !G.picks[i]) { const c = bot.choose(view(G, i), R); pick(G, i, c.id); return true; }
  if (G.phase === 'meterpay' && G.cur.meterPending.includes(i)) {
    const v = view(G, i), card = G.cur.picks[i], ch = bot.pay(v, card);
    // the heuristic covers as many marks as possible; if it isn't a legal choice for any reason, take the first legal one
    payMeter(G, i, (validPayment(card.marks, v.myMeter, ch) ? ch : payments(card.marks, v.myMeter)[0]).map((x) => x.id));
    return true;
  }
  const n = owed(G, i); // a cost shortfall or a loss: chosen the same way
  if (n) { discard(G, i, bot.discard(view(G, i), n).map((d) => d.id)); return true; }
  return false;
}
// Who has to act now: [player indexes].
export function toAct(G) {
  if (G.phase === 'pick') return [0, 1].filter((i) => !G.picks[i]);
  if (G.phase === 'discard') return G.cur.pending.slice();
  if (G.phase === 'cost') return G.cur.costPending.slice();
  if (G.phase === 'meterpay') return G.cur.meterPending.slice();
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
  if (G.cfg.buffs) return bCostNow(G, i, card);
  const cost = G.cfg.costed ? card.cost || 0 : 0, meter = Math.min(cost, G.players[i].meter.length);
  return { cost, meter, health: cost - meter };
}
export function notes(G, i) {
  if (G.cfg.buffs) return bNotes(G, i);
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

// ==== meter buffs (4 Dec, late): deck v2.1, Clinch's Grip as cash +1 ===========================================
// Ported from the sim (deck-health/engine.mjs resolveMeterAll, payMarks; bots.mjs buffValue), deck v21c_30.
// - Both played cards go to their owners' meters, win or lose (cap 3; a 4th sends the oldest to the discard).
// - A light card's buff is active while it's in meter, from the next clash; the same buff doesn't stack.
// - Costs are marks: W any meter card, S / T / A a meter card of that type. Paid on reveal, win or lose: the player
//   picks the meter cards (as many marks as the meter can cover must be covered); the rest from hand (any card,
//   removed), then the deck. Buffs and counts read the meter after paying.
// - The pile rule: damage and costs paid in health are removed; spent meter and meter overflow go to the discard,
//   which is still health and is shuffled in when the deck runs out. Out when you can't refill from deck and discard.
// - Both out: the last clash's winner wins.
const BUFFS_CARDS = [
  // [type, name, slot, speed, hit, marks, copies, buff, count]
  ['S', 'Jab', 'Light', 4, 1, '', 2, 'pressure'], ['S', 'Snap Kick', 'Light', 4, 1, '', 1], ['S', 'Straight', 'Mid', 3, 2, '', 2], ['S', 'Haymaker', 'Heavy', 1, 3, '', 2], ['S', 'Rush', 'Finisher', 3, 2, 'W', 2, null, 'S'], ['S', 'Rising Fury', 'Super', 4, 4, 'SSW', 1],
  ['T', 'Clinch', 'Light', 4, 1, '', 2, 'grip'], ['T', 'Shove', 'Light', 4, 1, '', 1], ['T', 'Hip Toss', 'Mid', 3, 2, '', 2], ['T', 'Suplex', 'Heavy', 1, 3, '', 2], ['T', 'Command Grab', 'Finisher', 3, 2, 'W', 2, null, 'T'], ['T', 'Giant Swing', 'Super', 4, 4, 'TTW', 1],
  ['A', 'Brace', 'Light', 4, 1, '', 2, 'guard'], ['A', 'Block', 'Light', 4, 1, '', 1], ['A', 'Parry', 'Mid', 3, 2, '', 2], ['A', 'Bulwark', 'Heavy', 1, 3, '', 2], ['A', 'Counter', 'Finisher', 3, 2, 'W', 2, null, 'A'], ['A', 'Unstoppable', 'Super', 4, 4, 'AAW', 1],
];
export const BUFF_INFO = {
  pressure: { name: 'Pressure', text: 'when you win a clash, your hit is +1' },
  grip: { name: 'Grip', text: 'your Throw wins cash +1 (even from the centre)' },
  guard: { name: 'Guard', text: 'when you lose a clash, the hit on you is 1 less (never below 0)' },
};
export const BUFF_SLOTS = ['Light', 'Mid', 'Heavy', 'Finisher', 'Super'];
let BUFFS_DECK = null;
function buffsDeck() {
  if (!BUFFS_DECK) {
    BUFFS_DECK = [];
    let id = 0;
    for (const [type, name, slot, speed, x, marks, n, buff = null, count = null] of BUFFS_CARDS)
      for (let k = 0; k < n; k++) BUFFS_DECK.push({ id: id++, type, name, weight: slot, kind: slot.toLowerCase(), speed, rank: 5 - speed, x, cost: marks.length, marks: marks ? marks.split('') : null, buff, count, heavy: slot === 'Heavy' });
  }
  return BUFFS_DECK.map((c) => ({ ...c }));
}
export function buffsOf(meter) { const s = new Set(); for (const c of meter) if (c.buff) s.add(c.buff); return s; }
export const countOf = (card, meter) => (card.count ? meter.filter((c) => c.type === card.count).length : 0);
// Which marks a set of meter cards can cover, coloured marks first (an assignment exists iff, for each type, the
// type's cards fill its coloured marks first and the rest fit the white marks).
function coverage(marks, cards) {
  const col = {}, have = {}; let white = 0;
  for (const m of marks) if (m === 'W') white++; else col[m] = (col[m] || 0) + 1;
  for (const c of cards) have[c.type] = (have[c.type] || 0) + 1;
  let used = 0, spare = 0;
  for (const t of TYPES) { const k = Math.min(col[t] || 0, have[t] || 0); used += k; spare += (have[t] || 0) - k; }
  const w = Math.min(white, spare);
  return { covered: used + w, fits: spare <= white }; // fits: every card in the set has a mark to pay
}
// The most marks the meter can cover.
export const maxCover = (marks, meter) => coverage(marks, meter).covered;
// Is this choice of meter cards a legal payment? It must cover as many marks as the meter can, with no card spare.
export function validPayment(marks, meter, chosen) {
  const k = coverage(marks, chosen);
  return k.fits && chosen.length === k.covered && k.covered === maxCover(marks, meter);
}
// All legal payments (meter holds at most 3 cards, so this is tiny).
export function payments(marks, meter) {
  const out = [], n = meter.length;
  for (let mask = 0; mask < 1 << n; mask++) { const ch = meter.filter((_, i) => mask & (1 << i)); if (validPayment(marks, meter, ch)) out.push(ch); }
  return out;
}
// The partners' payment (the sim's heuristic): coloured marks first, each with the least useful meter card of its
// type; then white marks with the least useful card left. Keep score: a card of the type the played finisher counts
// (4), of a type a held finisher counts (2), of a held Super's type (1); a buff, newest copy only (+1); oldest first.
// R: random instead.
export function payPick(meter, played, hand, R) {
  const marks = played.marks || [], left = meter.map((card, i) => ({ card, i })), keep = {};
  const add = (t, k) => { keep[t] = Math.max(keep[t] || 0, k); };
  if (!R) {
    if (played.count) add(played.count, 4);
    for (const x of hand || []) { if (x.count) add(x.count, 2); else if (x.marks && x.marks.length >= 3) add(x.type, 1); }
  }
  const newest = new Map();
  meter.forEach((x, i) => { if (x.buff) newest.set(x.buff, i); });
  const score = (o) => (R ? R() : (keep[o.card.type] || 0) + (o.card.buff && newest.get(o.card.buff) === o.i ? 1 : 0) + 0.01 * o.i);
  const pickOne = (ok) => {
    let b = -1, bs = Infinity;
    for (let k = 0; k < left.length; k++) { if (!ok(left[k].card)) continue; const sc = score(left[k]); if (sc < bs) { bs = sc; b = k; } }
    return b < 0 ? null : left.splice(b, 1)[0].card;
  };
  const paid = [];
  let short = 0;
  for (const m of marks) if (m !== 'W') { const c = pickOne((x) => x.type === m); if (c) paid.push(c); else short++; }
  for (const m of marks) if (m === 'W') { const c = pickOne(() => true); if (c) paid.push(c); else short++; }
  return { paid, short };
}
const SPAREFIRST = (P) => (P.deck.length ? P.deck.pop() : P.discard.pop()); // past the hand: the deck, then the discard
function bStartRound(G) {
  const need = G.players.map((p) => G.cfg.hand - p.hand.length);
  const out = G.players.map((p, i) => need[i] > p.deck.length + p.discard.length);
  if (out[0] || out[1]) {
    G.winner = out[0] && out[1] ? -1 : out[0] ? 1 : 0;
    G.phase = 'over';
    G.outReason = G.winner >= 0 ? `${G.players[1 - G.winner].name} can't draw back up to ${G.cfg.hand}` : 'both out';
    if (G.winner === -1 && G.rounds.length) {
      G.winner = G.rounds[G.rounds.length - 1].w; G.bothOut = true;
      G.outReason = `Both players can't draw back up; ${G.players[G.winner].name} won the last clash`;
    }
    return G;
  }
  const reshuffled = [false, false];
  G.players.forEach((p, i) => {
    for (let k = 0; k < need[i]; k++) {
      if (!p.deck.length) { p.deck = shuffle(p.discard, G.R); p.discard = []; p.reshuffles = (p.reshuffles || 0) + 1; reshuffled[i] = true; }
      p.hand.push(p.deck.pop());
    }
  });
  G.round++;
  G.picks = [null, null];
  G.phase = 'pick';
  G.cur = { round: G.round, drew: need, reshuffled, tokenStart: G.token, markerStart: G.marker, meterStart: G.players.map((p) => p.meter.slice()), healthStart: G.players.map((p) => p.deck.length + p.discard.length + p.hand.length) };
  return G;
}
function bReveal(G) {
  const c = G.cur;
  c.picks = G.picks.slice();
  G.players.forEach((p, i) => { p.hand = p.hand.filter((h) => h.id !== c.picks[i].id); p.known.delete(c.picks[i].id); p.played.push(c.picks[i].type); });
  // the winner is known at the reveal (costs don't change it), so the page shows it while costs are paid
  const r = clash(c.picks[0], c.picks[1], G.token);
  if (r.tokenUsed) G.token = 1 - G.token;
  Object.assign(c, { w: r.w, why: r.why, tokenUsed: r.tokenUsed, x: c.picks[r.w].x });
  c.cost = c.picks.map((k) => k.cost || 0);
  c.meterPaid = [[], []]; c.short = [0, 0]; c.costHand = [0, 0]; c.costDeck = [0, 0]; c.costPaid = [[], []]; c.costOverflow = [[], []];
  // a meter choice is needed only when there's more than one legal payment; otherwise it's paid at once
  c.meterPending = [];
  for (let i = 0; i < 2; i++) {
    if (!c.cost[i]) continue;
    const P = G.players[i], opts = payments(c.picks[i].marks, P.meter);
    if (opts.length > 1) c.meterPending.push(i); else payFromMeter(G, i, opts[0] || []);
  }
  if (c.meterPending.length) { G.phase = 'meterpay'; return G; }
  return afterMeter(G);
}
function payFromMeter(G, i, cards) {
  const c = G.cur, P = G.players[i];
  for (const x of cards) { const k = P.meter.findIndex((m) => m.id === x.id); if (k < 0) throw new Error('paid card not in meter'); P.meter.splice(k, 1); P.discard.push(x); c.meterPaid[i].push(x); }
  c.short[i] = c.cost[i] - coverage(c.picks[i].marks, cards).covered;
}
// The meter payment chosen by player i (card ids from their meter).
export function payMeter(G, i, ids) {
  if (G.phase !== 'meterpay' || !G.cur.meterPending.includes(i)) throw new Error('not paying from meter');
  const P = G.players[i], chosen = ids.map((id) => P.meter.find((m) => m.id === id));
  if (chosen.some((x) => !x) || !validPayment(G.cur.picks[i].marks, P.meter, chosen)) throw new Error('not a legal payment');
  payFromMeter(G, i, chosen);
  G.cur.meterPending = G.cur.meterPending.filter((j) => j !== i);
  if (!G.cur.meterPending.length) afterMeter(G);
  return G;
}
function afterMeter(G) {
  const c = G.cur;
  for (let i = 0; i < 2; i++) { const n = Math.min(c.short[i], G.players[i].hand.length); c.costHand[i] = n; c.costDeck[i] = c.short[i] - n; }
  c.costPending = [0, 1].filter((i) => c.costHand[i] > 0);
  if (c.costPending.length) { G.phase = 'cost'; return G; }
  return bResolve(G);
}
function bResolve(G) {
  const c = G.cur, P = G.players;
  for (let i = 0; i < 2; i++) for (let k = 0; k < c.costDeck[i] && (P[i].deck.length || P[i].discard.length); k++) { const d = SPAREFIRST(P[i]); P[i].removed.push(d); c.costOverflow[i].push(d); }
  const w = c.w, l = 1 - w, Wc = c.picks[w];
  const bf = P.map((p) => buffsOf(p.meter));
  const count = countOf(Wc, P[w].meter), pressure = bf[w].has('pressure') ? 1 : 0;
  let hit = Wc.x + count + pressure;
  const guard = bf[l].has('guard') && hit > 0 ? 1 : 0;
  hit -= guard;
  const wall = wallMove(G.marker, w, Wc.type, G.cfg);
  const grip = Wc.type === 'T' && bf[w].has('grip') ? 1 : 0;
  if (grip) { wall.cash += 1; wall.hurt[l] += 1; }
  G.marker = wall.marker;
  const owe = [0, 0];
  owe[l] = hit + wall.hurt[l];
  owe[w] = wall.hurt[w];
  const fromHand = [0, 1].map((i) => Math.min(owe[i], P[i].hand.length));
  const fromDeck = [0, 1].map((i) => owe[i] - fromHand[i]);
  Object.assign(c, { hit, count, pressure, guard, grip, wall, owe, fromHand, fromDeck, discarded: [[], []], buffsAtClash: bf.map((s) => [...s]), pending: [0, 1].filter((i) => fromHand[i] > 0) });
  G.phase = c.pending.length ? 'discard' : bFinish(G);
  return G;
}
function bDiscard(G, i, ids) {
  const c = G.cur, P = G.players[i];
  const cost = G.phase === 'cost' && c.costPending.includes(i);
  if (!cost && (G.phase !== 'discard' || !c.pending.includes(i))) throw new Error('not discarding');
  const n = cost ? c.costHand[i] : c.fromHand[i];
  if (ids.length !== n) throw new Error('wrong number of discards');
  for (const id of ids) {
    const k = P.hand.findIndex((h) => h.id === id);
    if (k < 0) throw new Error('discard not in hand');
    const [d] = P.hand.splice(k, 1);
    P.known.delete(d.id); P.removed.push(d); (cost ? c.costPaid : c.discarded)[i].push(d);
  }
  if (cost) { c.costPending = c.costPending.filter((j) => j !== i); if (!c.costPending.length) bResolve(G); return G; }
  c.pending = c.pending.filter((j) => j !== i);
  if (!c.pending.length) G.phase = bFinish(G);
  return G;
}
function bFinish(G) {
  const c = G.cur, P = G.players;
  c.overflow = [[], []];
  for (let i = 0; i < 2; i++) for (let k = 0; k < c.fromDeck[i] && (P[i].deck.length || P[i].discard.length); k++) { const d = SPAREFIRST(P[i]); P[i].removed.push(d); c.overflow[i].push(d); }
  // both played cards join their meters; a 4th sends the oldest to the discard
  c.meterOut = [null, null];
  for (let i = 0; i < 2; i++) { P[i].meter.push(c.picks[i]); if (P[i].meter.length > 3) { const o = P[i].meter.shift(); P[i].discard.push(o); c.meterOut[i] = o; } }
  // removed this clash (gone for good): the loss, any cash or splat, and any cost paid in health
  c.lost = [0, 1].map((i) => c.owe[i] + c.costHand[i] + c.costDeck[i]);
  c.meterEnd = P.map((p) => p.meter.length);
  c.meterEndCards = P.map((p) => p.meter.slice());
  c.markerEnd = G.marker;
  c.deckEnd = P.map((p) => p.deck.length + p.discard.length - Math.max(0, G.cfg.hand - p.hand.length)); // health after drawing up
  G.rounds.push(c);
  return 'done';
}
function bView(G, i) {
  const me = G.players[i], op = G.players[1 - i];
  return {
    me: i, hand: me.hand.slice(), myKnown: new Set(me.known), myDeck: me.deck.length + me.discard.length, myDiscard: [...me.discard, ...me.removed],
    opDeck: op.deck.length + op.discard.length, opKnown: [], opHandSize: op.hand.length, opDiscard: [...op.discard, ...op.removed],
    myMeter: me.meter.slice(), opMeter: op.meter.slice(), myDecklist: buffsDeck(), opDecklist: buffsDeck(),
    round: G.round, myToken: G.token === i, opPlayed: op.played.slice(), marker: i === 0 ? G.marker : -G.marker, cfg: G.cfg,
  };
}
// ---- the partners' value of a clash under the buffs rules (the sim's buffValue; bv 0.4, cw 0.3, wm 1, kw 0.03) ----
const BV = 0.4, CW = 0.3;
function bSide(v, me, card) {
  const cache = (v._bc ||= new Map()), key = (me ? 'm' : 'o') + card.name;
  let s = cache.get(key);
  if (s) return s;
  const meter = me ? v.myMeter : v.opMeter;
  const hand = me ? v.hand.filter((h) => h.id !== card.id) : null;
  const { paid, short } = card.cost ? payPick(meter, card, hand) : { paid: [], short: 0 };
  const ids = new Set(paid.map((x) => x.id)), after = paid.length ? meter.filter((m) => !ids.has(m.id)) : meter;
  s = { short, paidN: paid.length, after, buffs: buffsOf(after), hand };
  cache.set(key, s);
  return s;
}
function finisherOdds(v) {
  const gone = new Set([...v.opDiscard, ...v.opMeter].map((c) => c.id));
  const pool = v.opDecklist.filter((c) => !gone.has(c.id)), N = Math.max(1, pool.length), h = v.opHandSize;
  return TYPES.map((t) => { const u = pool.filter((c) => c.count === t || (c.marks && c.marks.length >= 3 && c.type === t)).length; return [u ? 1 - Math.pow(1 - u / N, h) : 0, t]; });
}
function meterWorth(after, hand, odds) {
  let val = BV * buffsOf(after).size;
  const n = (t) => after.filter((c) => c.type === t).length;
  if (hand) {
    let best = 0;
    for (const h of hand) { if (h.count) best = Math.max(best, n(h.count)); else if (h.marks && h.marks.length >= 3) best = Math.max(best, Math.min(h.marks.filter((m) => m === h.type).length, n(h.type))); }
    val += CW * best;
  } else if (odds) val += CW * Math.max(0, ...odds.map(([p, t]) => p * n(t)));
  return val;
}
export function buffsValue(v, a, b, kw = KW) {
  const L = v.cfg.track, S = [bSide(v, true, a), bSide(v, false, b)];
  const r = clash(a, b, v.myToken ? 0 : 1), w = r.w, meW = w === 0, Wc = meW ? a : b, sw = S[w], sl = S[1 - w];
  let hit = Wc.x + countOf(Wc, sw.after) + (sw.buffs.has('pressure') ? 1 : 0);
  if (sl.buffs.has('guard') && hit > 0) hit--;
  let myLoss = 1 + S[0].short - S[0].paidN + (meW ? 0 : hit), opLoss = 1 + S[1].short - S[1].paidN + (meW ? hit : 0);
  const wm = wallMove(v.marker, w, Wc.type, v.cfg);
  myLoss += wm.hurt[0]; opLoss += wm.hurt[1];
  if (Wc.type === 'T' && sw.buffs.has('grip')) { if (meW) opLoss++; else myLoss++; }
  const join = (after, card) => (after.length >= 3 ? [...after.slice(after.length - 2), card] : [...after, card]);
  const myAfter = join(S[0].after, a), opAfter = join(S[1].after, b);
  myLoss -= S[0].after.length + 1 - myAfter.length; opLoss -= S[1].after.length + 1 - opAfter.length; // overflow back to the discard
  const meOut = myLoss > v.myDeck, opOut = opLoss > v.opDeck;
  if (meOut && opOut) return meW ? 1 : -1;
  if (opOut) return 1;
  if (meOut) return -1;
  const odds = (v._fo ||= finisherOdds(v));
  const myH = v.myDeck - myLoss + myAfter.length + meterWorth(myAfter, S[0].hand, null);
  const opH = v.opDeck - opLoss + opAfter.length + meterWorth(opAfter, null, odds);
  return 2 * winChanceF(myH, opH) - 1 + kw * wm.marker;
}
// ---- board notes under the buffs rules ---------------------------------------------------------------------
// What a card costs player i now: { cost, meter (marks the meter covers), health (the rest, from hand then deck) }.
function bCostNow(G, i, card) {
  if (!card.cost) return { cost: 0, meter: 0, health: 0 };
  const m = maxCover(card.marks, G.players[i].meter);
  return { cost: card.cost, meter: m, health: card.cost - m };
}
export const marksText = (marks) => marks.map((m) => (m === 'W' ? 'any' : TYPE_NAME[m])).join(' + ');
function bNotes(G, i) {
  const me = G.players[i], op = G.players[1 - i], out = [];
  const pos = i === 0 ? G.marker : -G.marker;
  const hp = (p) => p.deck.length + p.discard.length;
  const bfMe = buffsOf(me.meter), bfOp = buffsOf(op.meter);
  const bl = (s) => [...s].map((k) => BUFF_INFO[k].name).join(', ');
  out.push({ k: bfMe.size ? 'good' : '', t: bfMe.size ? `Your buffs now: ${[...bfMe].map((k) => `${BUFF_INFO[k].name} (${BUFF_INFO[k].text})`).join('; ')}. Paying a cost with a buff card gives it up for this clash.` : 'You have no buffs in your meter.' });
  if (bfOp.size) out.push({ k: 'warn', t: `${op.name}'s buffs: ${bl(bfOp)}.${bfOp.has('guard') ? ' Your hits on them are 1 less.' : ''}${bfOp.has('pressure') ? ' Their winning hits are 1 more.' : ''}${bfOp.has('grip') ? ' Their Throw wins cash 1 more.' : ''}` });
  // the meter's types: Supers ready, finisher counts
  const ty = (p) => TYPES.map((t) => [t, p.meter.filter((c) => c.type === t).length]);
  // a Super ready from their meter, if they may still hold it (not in their meter, discard or removed pile)
  const gone = new Set([...op.discard, ...op.removed, ...op.meter].map((c) => c.id));
  const opReady = ty(op).filter(([t, n]) => n >= 2 && buffsDeck().some((c) => c.type === t && c.cost >= 3 && !gone.has(c.id))).map(([t]) => t);
  if (opReady.length) out.push({ k: 'warn', t: `${op.name}'s meter has ${opReady.map((t) => `2+ ${TYPE_NAME[t]}`).join(' and ')}: if they hold their ${opReady.map((t) => BUFFS_CARDS.find((c) => c[0] === t && c[2] === 'Super')[1]).join(' / ')}, their meter pays it all; their ${opReady.map((t) => TYPE_NAME[t]).join(' / ')} finisher would count 2.` });
  const seen = new Set();
  for (const c of me.hand.filter((h) => h.cost)) {
    if (seen.has(c.name)) continue; seen.add(c.name);
    const k = bCostNow(G, i, c), cnt = c.count ? me.meter.filter((x) => x.type === c.count).length : null;
    const how = !k.health ? 'your meter pays it all' : k.meter ? `your meter pays ${k.meter}; ${k.health} from your hand (removed)` : `all ${k.health} from your hand (removed)`;
    const fin = cnt === null ? '' : cnt ? ` ${cnt} ${TYPE_NAME[c.count]}${cnt > 1 ? 's' : ''} in your meter: +${c.x + Math.min(cnt, me.meter.length - 1)} if you pay its mark with another type${me.meter.length - 1 < cnt ? '' : ''}.` : ` No ${TYPE_NAME[c.count]}s in your meter: it hits +${c.x}.`;
    out.push({ k: k.health ? 'warn' : 'good', t: `${c.name} (${marksText(c.marks)}): ${how}.${fin}` });
    if (k.health > hp(me)) out.push({ k: 'bad', t: `Paying for ${c.name} would leave you out unless this clash knocks ${op.name} out too.` });
  }
  const cash = cashAt(G.marker, G.cfg);
  out.push({ k: '', t: cash ? `A Throw win cashes ${cash} more (${cash + 1} with Grip) and sends the marker back to the centre.` : 'The marker is in the centre: a Throw win cashes nothing (1 with Grip).' });
  if (G.cfg.splat) {
    if (pos === -G.cfg.track) out.push({ k: 'bad', t: `You're at your wall: their Strike win, or your own Armour win, splats you for +${G.cfg.splat}.` });
    if (pos === G.cfg.track) out.push({ k: 'good', t: `${op.name} is at their wall: your Strike win, or their Armour win, splats them for +${G.cfg.splat}.` });
  }
  out.push({ k: '', t: `Health: you ${hp(me)} (deck ${me.deck.length} + discard ${me.discard.length}), ${op.name} ${hp(op)}.` });
  out.push({ k: '', t: G.token === i ? 'You hold the advantage token: you win an exact speed tie.' : `${op.name} holds the advantage token.` });
  return out;
}
