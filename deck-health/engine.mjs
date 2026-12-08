// Deck-health duel (Branch B) — v0 engine. Standalone: no imports from the Guardbreakers code.
//
// Rules v0 (see README.md):
//  - Each player: own 20-card deck. Shuffle, draw 5.
//  - Each round: draw up to 5 (if you need more cards than your deck holds, you lose;
//    both at once = draw). Both pick a card face down, reveal.
//  - Different types: Pressure > Break > Guard > Pressure. Same type: lower rank (faster) wins;
//    equal rank = tie, both discard their card.
//  - Loser discards their card + the winner's +x cards from hand (loser's choice, face up).
//  - Winner takes their card back, face up (known to the opponent while it stays in hand).
//  - A winning Guard heals: put one card from your discard pile on the bottom of your deck.

export const TYPES = ['P', 'B', 'G'];
export const BEATS = { P: 'B', B: 'G', G: 'P' };
export const TYPE_NAME = { P: 'Pressure', B: 'Break', G: 'Guard' };

// +x from rank: A–4 light (+0), 5–9 medium (+1), 10–K heavy (+2). Speed = rank (lower is faster).
export function bandX(rank, bands = [4, 9]) {
  return rank <= bands[0] ? 0 : rank <= bands[1] ? 1 : 2;
}

function momDeck(lean) {
  const eff = { P: null, B: 'knock', G: 'absorb' };
  return ['P', 'B', 'G'].flatMap((t) => {
    const nC = t === lean ? 3 : 2, nM = t === lean ? 2 : 3;
    return [...Array(3).fill([t, 2, 1, 0, null]), ...Array(nM).fill([t, 3, 2, 1, null]), ...Array(nC).fill([t, 4, 3, 3, eff[t]])];
  });
}
// Custom momentum decks for pricing: classes [{n, speed, x, cost, eff}] per type (eff applied to all types if 'all', else by type).
export function momCustom(classes, lean = null, leanClass = null) {
  const effOf = { P: null, B: 'knock', G: 'absorb' };
  return ['P', 'B', 'G'].flatMap((t) => classes.flatMap((c, k) => {
    const n = c.n + (lean === t && leanClass != null ? (k === leanClass ? 1 : k === leanClass - 1 ? -1 : 0) : 0);
    const eff = c.eff === 'type' ? effOf[t] : c.eff || null;
    return Array(n).fill([t, c.speed, c.x, c.cost, eff]);
  }));
}
const MB = { n: 3, speed: 2, x: 1, cost: 0 }, MM = { n: 3, speed: 3, x: 2, cost: 1 }, MC = { n: 2, speed: 4, x: 3, cost: 3, eff: 'type' };
// Pricing draft deck (30 Nov), internal ranks (rank 1 = fastest; shown to Mark as speed 5 - rank).
// Per type: Jab (speed 3, +1, cost 0) x3, Push Kick (1, +2, 0) x1, Cross (3, +2, 1) x2, Haymaker (1, +3, 1) x1, Flash Kick (4, +3, 3) x1.
// Lean: the lean type has 2 Jabs and 2 Haymakers.
function draftDeck(lean, jabs = 3) {
  return ['P', 'B', 'G'].flatMap((t) => {
    const l = t === lean;
    return [...Array(l ? jabs - 1 : jabs).fill([t, 2, 1, 0, null]), [t, 4, 2, 0, null], ...Array(2).fill([t, 2, 2, 1, null]), ...Array(l ? 2 : 1).fill([t, 4, 3, 1, null]), [t, 1, 3, 3, null]];
  });
}
// Track zones (Mark, 30 Nov): middle third (|m| <= 1) Strikes +1 for both; at an end, the player who has spent more
// (the marker on the other player's side) gets Throws +1, the player with room gets Armour +1. m: + favours player 0.
export function zoneBoost(m) {
  if (Math.abs(m) <= 1) return ['P', 'P'];
  return m > 0 ? ['G', 'B'] : ['B', 'G'];
}
// No-cost deck for the wall track (1 Dec): speed/hit trade-offs only. Per type: Jab (speed 4, +1) x3,
// Cross (speed 3, +2) x3, Haymaker (speed 1, +3) x3 = 27 cards. Lean: the lean type has 2 Jabs and 4 Haymakers.
function noCostDeck(lean) {
  return ['P', 'B', 'G'].flatMap((t) => {
    const l = t === lean;
    return [...Array(l ? 2 : 3).fill([t, 1, 1, 0, null]), ...Array(3).fill([t, 2, 2, 0, null]), ...Array(l ? 4 : 3).fill([t, 4, 3, 0, null])];
  });
}
// Meter-costed deck (1 Dec, late): per type Jab x3 (speed 4, +1), Cross x2 (speed 3, +2), Special x1 (speed 3, +4,
// cost 1), Haymaker x2 (speed 1, +3), Super x1 (speed 5, +4, cost 2). Lean: 2 Jabs and 3 Haymakers. Ranks as
// elsewhere (lower = faster): Super 0, Jab 1, Cross/Special 2, Haymaker 4.
function meterDeck(lean, sp = [2, 4, 1], su = [0, 4, 2]) {
  return ['P', 'B', 'G'].flatMap((t) => {
    const l = t === lean;
    return [...Array(l ? 2 : 3).fill([t, 1, 1, 0, null]), ...Array(2).fill([t, 2, 2, 0, null]), [t, ...sp, null], ...Array(l ? 3 : 2).fill([t, 4, 3, 0, null]), [t, ...su, null]];
  });
}
// Winner-discards test (2 Dec): meter decks with set counts per type — j Jabs, c Crosses, h Haymakers, plus one
// Special (speed 3, +3, cost 1) and one Super (speed 4, +4, cost 3). Lean: one Jab swapped for a Haymaker.
function meterDeckN(lean, j, c, h) {
  return ['P', 'B', 'G'].flatMap((t) => {
    const l = t === lean;
    return [...Array(l ? j - 1 : j).fill([t, 1, 1, 0, null]), ...Array(c).fill([t, 2, 2, 0, null]), [t, 2, 3, 1, null], ...Array(l ? h + 1 : h).fill([t, 4, 3, 0, null]), [t, 1, 4, 3, null]];
  });
}
// Position icons (3 Dec): the 30-card meter deck with one icon card per type — Strike: a Haymaker 'press' (the
// corner punish), Throw: a Cross 'back' (the escape grab), Armour: a Cross 'centre' (holding ground). 'i30_even'.
// Variants: 'i30_all' — every Haymaker / Cross of that type carries the icon (2 a type).
function iconDeck(all) {
  const ic = { P: [4, 'press'], B: [2, 'back'], G: [2, 'centre'] };
  return meterDeckN(null, 4, 2, 2).reduce((out, c) => {
    const [t, r] = c, [ir, icon] = ic[t];
    const done = out.filter((d) => d[0] === t && d[5]).length;
    out.push(r === ir && c[3] === 0 && (all || done === 0) ? [...c.slice(0, 5), icon] : c);
    return out;
  }, []);
}
// Dodge (2 Dec): a card that avoids every attack. dodgeDeck: per type j Jabs, c Crosses, Special, h Haymakers, Super,
// plus d Dodges in the deck (type 'D', no speed or hit, cost 0).
function dodgeDeck(lean, j, c, h, d) {
  return [...meterDeckN(lean, j, c, h), ...Array(d).fill(['D', 9, 0, 0, null])];
}
const WD_SIZES = { 30: [4, 2, 2], 33: [5, 2, 2], 36: [5, 2, 3], 39: [5, 3, 3], 42: [6, 3, 3], 45: [6, 3, 4], 48: [7, 3, 4], 51: [7, 4, 4] };
const wdDecks = {};
for (const [n, [j, c, h]] of Object.entries(WD_SIZES)) {
  wdDecks[`m${n}_even`] = { tri: meterDeckN(null, j, c, h) };
  wdDecks[`m${n}_grappler`] = { tri: meterDeckN('B', j, c, h) };
  wdDecks[`m${n}_striker`] = { tri: meterDeckN('P', j, c, h) };
}
for (const [nm, j, d] of [['dg30', 3, 3], ['dg33', 4, 3], ['dg32', 4, 2]]) {
  wdDecks[`${nm}_even`] = { tri: dodgeDeck(null, j, 2, 2, d) };
  wdDecks[`${nm}_grappler`] = { tri: dodgeDeck('B', j, 2, 2, d) };
  wdDecks[`${nm}_striker`] = { tri: dodgeDeck('P', j, 2, 2, d) };
}
wdDecks.i30_even = { tri: iconDeck(false) };
// Piles and set-ups (4 Dec): meter decks of other sizes, and set-up decks. Set-up cards replace one Jab: Feint in
// Strike ('your next card is speed +2'), Charge in Armour ('your next costed card costs 2 less'), at rank r
// (speed 5 - r). Names: m{n}_even (n = 24, 26, 27), s{n}_{r}_even.
const PS_SIZES = { 24: [2, 2, 2], 26: [3, 2, 2, 'B'], 27: [3, 2, 2], 30: [4, 2, 2] };
function setupDeck(n, r) {
  const [j, c, h] = PS_SIZES[n];
  const d = meterDeckN(null, j, c, h).map((x) => [...x]);
  for (const [t, su] of [['P', 'feint'], ['G', 'charge']]) {
    const k = d.findIndex((x) => x[0] === t && x[1] === 1 && x[2] === 1 && !x[6]);
    d[k] = [t, r, 1, 0, null, null, su];
  }
  return d;
}
for (const n of [24, 26, 27, 30]) {
  const [j, c, h, drop] = PS_SIZES[n];
  let d = meterDeckN(null, j, c, h);
  if (drop) { const k = d.findIndex((x) => x[0] === drop && x[1] === 1 && x[2] === 1); d = d.filter((_, i) => i !== k); } // 26: one Throw Jab fewer
  if (!wdDecks[`m${n}_even`]) wdDecks[`m${n}_even`] = { tri: d };
  for (const r of [2, 3]) {
    let sd = setupDeck(n, r);
    if (drop) { const k = sd.findIndex((x) => x[0] === drop && x[1] === 1 && x[2] === 1 && !x[6]); sd = sd.filter((_, i) => i !== k); }
    wdDecks[`s${n}_${r}_even`] = { tri: sd };
  }
}
wdDecks.i30_all = { tri: iconDeck(true) };
// ---- meter buffs (4 Dec, evening) ----------------------------------------------------------------
// Named cards: [name, type, speed (higher = faster), hit, cost, copies]. Rank (lower = faster) = 5 - speed.
// Buffs live on cards in meter; effects (Rush, Command Grab, Counter) fire when the card is played.
// A plain card (spec.plain lists names) keeps its stats and loses its buff or effect.
export const BUFF_CARDS = [
  ['Jab', 'P', 4, 1, 0, 3], ['Straight', 'P', 3, 2, 0, 2], ['Haymaker', 'P', 1, 3, 0, 2], ['Rush', 'P', 3, 1, 0, 2], ['Rising Fury', 'P', 4, 4, 3, 1],
  ['Clinch', 'B', 4, 1, 0, 3], ['Hip Toss', 'B', 3, 2, 0, 2], ['Suplex', 'B', 1, 3, 0, 1], ['Command Grab', 'B', 3, 2, 1, 3], ['Giant Swing', 'B', 4, 4, 3, 1],
  ['Brace', 'G', 4, 1, 0, 3], ['Parry', 'G', 3, 2, 0, 2], ['Bulwark', 'G', 1, 3, 0, 2], ['Counter', 'G', 3, 2, 1, 2], ['Unstoppable', 'G', 4, 4, 3, 1],
];
export const PLAIN_KEYS = { jab: 'Jab', straight: 'Straight', haymaker: 'Haymaker', rush: 'Rush', clinch: 'Clinch', hiptoss: 'Hip Toss', suplex: 'Suplex', cgrab: 'Command Grab', brace: 'Brace', parry: 'Parry', bulwark: 'Bulwark', counter: 'Counter' };
wdDecks.b30 = { named: BUFF_CARDS };
for (const [k, nm] of Object.entries(PLAIN_KEYS)) wdDecks[`b30_plain_${k}`] = { named: BUFF_CARDS, plain: [nm] };
export const BUFFS = new Set(['Jab', 'Straight', 'Haymaker', 'Clinch', 'Hip Toss', 'Suplex', 'Brace', 'Parry', 'Bulwark']);
// Deck v2 (4 Dec, night): cards carry their buff explicitly (c.buff: 'Pressure' | 'Clinch' | 'Brace' | null); v1 cards
// are looked up by name. Internal buff names: Clinch = Grip (Throw wins cash +1), Brace = Guard (the hit 1 fewer).
export const buffName = (c) => ('buff' in c ? c.buff : BUFFS.has(c.name) ? c.name : null);
export const hasBuff = (c) => !c.plain && buffName(c) != null;
const EMPTY = new Set();
export function buffsOf(meter) {
  let s = null;
  for (const c of meter) if (hasBuff(c)) (s ||= new Set()).add(buffName(c));
  return s || EMPTY;
}
// Deck v2: [name, type, speed, hit, marks ('' | 'W' | 'PPW' ...), copies, buff, count (type a finisher counts)].
// Costs are marks: W = any meter card; P / B / G = a meter card of that type. Every type has the same shape.
export const V2_CARDS = [
  ['Jab', 'P', 4, 1, '', 3, 'Pressure'], ['Straight', 'P', 3, 2, '', 2], ['Haymaker', 'P', 1, 3, '', 2], ['Rush', 'P', 3, 1, 'W', 2, null, 'P'], ['Rising Fury', 'P', 4, 4, 'PPW', 1],
  ['Clinch', 'B', 4, 1, '', 3, 'Clinch'], ['Hip Toss', 'B', 3, 2, '', 2], ['Suplex', 'B', 1, 3, '', 2], ['Command Grab', 'B', 3, 1, 'W', 2, null, 'B'], ['Giant Swing', 'B', 4, 4, 'BBW', 1],
  ['Brace', 'G', 4, 1, '', 3, 'Brace'], ['Parry', 'G', 3, 2, '', 2], ['Bulwark', 'G', 1, 3, '', 2], ['Counter', 'G', 3, 1, 'W', 2, null, 'G'], ['Unstoppable', 'G', 4, 4, 'GGW', 1],
];
wdDecks.v2_30 = { v2: V2_CARDS };
for (const [k, nm] of Object.entries({ jab: 'Jab', clinch: 'Clinch', brace: 'Brace', rush: 'Rush', cgrab: 'Command Grab', counter: 'Counter' })) wdDecks[`v2_30_plain_${k}`] = { v2: V2_CARDS, plain: [nm] };
// Deck v2.1 (4 Dec, late): Pressure / Guard / Grip 2 copies each plus a plain light card; Grip (Clinch) is now a meter
// buff (one coloured mark on each of your costs can be paid with any card); finishers hit +2.
export const V21_CARDS = [
  ['Jab', 'P', 4, 1, '', 2, 'Pressure'], ['Snap Kick', 'P', 4, 1, '', 1], ['Straight', 'P', 3, 2, '', 2], ['Haymaker', 'P', 1, 3, '', 2], ['Rush', 'P', 3, 2, 'W', 2, null, 'P'], ['Rising Fury', 'P', 4, 4, 'PPW', 1],
  ['Clinch', 'B', 4, 1, '', 2, 'Grip'], ['Shove', 'B', 4, 1, '', 1], ['Hip Toss', 'B', 3, 2, '', 2], ['Suplex', 'B', 1, 3, '', 2], ['Command Grab', 'B', 3, 2, 'W', 2, null, 'B'], ['Giant Swing', 'B', 4, 4, 'BBW', 1],
  ['Brace', 'G', 4, 1, '', 2, 'Brace'], ['Block', 'G', 4, 1, '', 1], ['Parry', 'G', 3, 2, '', 2], ['Bulwark', 'G', 1, 3, '', 2], ['Counter', 'G', 3, 2, 'W', 2, null, 'G'], ['Unstoppable', 'G', 4, 4, 'GGW', 1],
];
wdDecks.v21_30 = { v2: V21_CARDS };
// v2.1 with Clinch reverted to the v2 Grip (Throw wins cash +1; internal buff name 'Clinch'), 2 copies + Shove (Mark, 23:44)
export const V21C_CARDS = V21_CARDS.map((c) => (c[0] === 'Clinch' ? ['Clinch', 'B', 4, 1, '', 2, 'Clinch'] : c));
wdDecks.v21c_30 = { v2: V21C_CARDS };
wdDecks.v21c_30_plain_clinch = { v2: V21C_CARDS, plain: ['Clinch'] };
wdDecks.v21c_30_plain_jab = { v2: V21C_CARDS, plain: ['Jab'] };
wdDecks.v21c_30_plain_brace = { v2: V21C_CARDS, plain: ['Brace'] };
// ---- positional buffs (5 Dec): cfg.zb 'Z0' | 'Z1' | 'Z2' | 'C' -----------------------------------------------
// Zones from a player's own side (mi: the marker from that side, + = towards the opponent's wall), read at the reveal:
// press mi >= 1, centre 0, back mi <= -1. Each buff's size by arm and zone (0 = off):
//   Z0 / C: 1 everywhere (Pressure hit +1, Grip cash +1, Guard hit -1). Z1: 2 in its zone, else 0. Z2: 2 in its zone, else 1.
// Pressure's zone is press, Guard's (internal 'Brace') back, Grip's (internal 'Clinch') the centre.
// Grip's size is added to the cash (Z1 centre: 0 + 2 = 2 flat; Z2: centre 2, elsewhere distance + 1).
export const ZONE_OF = { Pressure: 'press', Brace: 'back', Clinch: 'centre' };
export const zoneName = (mi) => (mi > 0 ? 'press' : mi < 0 ? 'back' : 'centre');
export function zoneDist(buff, mi) { const z = ZONE_OF[buff]; return z === 'press' ? Math.max(0, 1 - mi) : z === 'back' ? Math.max(0, mi + 1) : Math.abs(mi); }
export function zoneMult(arm, buff, mi) {
  if (!ZONE_OF[buff] || (arm !== 'Z1' && arm !== 'Z2')) return 1; // Z0, C, N: buffs work everywhere
  const live = zoneDist(buff, mi) === 0;
  return arm === 'Z1' ? (live ? 2 : 0) : live ? 2 : 1;
}
for (const [k, nm] of Object.entries({ jab: 'Jab', clinch: 'Clinch', brace: 'Brace', rush: 'Rush', cgrab: 'Command Grab', counter: 'Counter' })) wdDecks[`v21_30_plain_${k}`] = { v2: V21_CARDS, plain: [nm] };
// ---- fighters (7 Dec): the Combo and the Grappler on arm N --------------------------------------------------
// [name, type, speed, hit, marks, copies, tags]. Tags: link (a Link mark), flurry (+1 a Link in meter), cash (+2 a Link,
// then discard your Links win or lose), backstab (+1 hit and +1 speed with 2+ Links), kd (Knockdown), splash (+2 while
// the opponent is knocked down), count: 'B' (+1 a Throw in meter), guard (Guard: hits on you -1; internal buff 'Brace').
// Plain: text and cost removed, same speed and hit.
export const COMBO_CARDS = [
  ['Quick Slash', 'P', 4, 1, '', 5, { link: true }], ['Flurry', 'P', 3, 1, '', 3, { pay: 'flurry' }], ['Enrage', 'P', 3, 3, 'P', 2],
  ['Big Swing', 'P', 2, 1, '', 2, { pay: 'cash' }], ['Spinning Edge', 'P', 5, 4, 'PWW', 1],
  ['Backstab', 'B', 3, 2, '', 4, { pay: 'backstab' }], ['Divebomb', 'B', 2, 3, '', 2, { link: true }],
  ['Acrobatics', 'G', 4, 1, '', 3, { link: true }], ['Uppercut', 'G', 2, 1, '', 2, { pay: 'cash' }], ['Block', 'G', 3, 2, '', 6],
];
export const GRAPPLER_CARDS = [
  ['Suplex', 'B', 2, 3, '', 6, { kd: true }], ['Piledriver', 'B', 1, 2, '', 2, { count: 'B', kd: true }], ['Command Grab', 'B', 5, 2, 'G', 3, { kd: true }],
  ['Giant Swing', 'B', 4, 5, 'BWW', 1, { kd: true }], ['Body Splash', 'P', 1, 3, '', 5, { pay: 'splash' }], ['Lariat', 'P', 3, 3, 'B', 2],
  ['Thick Skin', 'G', 4, 1, '', 3, { guard: true }], ['Iron Charge', 'G', 2, 4, 'B', 2], ['Block', 'G', 3, 2, '', 6],
];
const slug = (nm) => nm.toLowerCase().replace(/[^a-z]/g, '');
wdDecks.combo = { fx: COMBO_CARDS };
wdDecks.grappler = { fx: GRAPPLER_CARDS };
for (const [deck, cards] of [['combo', COMBO_CARDS], ['grappler', GRAPPLER_CARDS]])
  for (const c of cards) if (c[4] || c[6]) wdDecks[`${deck}_plain_${slug(c[0])}`] = { fx: cards, plain: [c[0]] };
// Probes (7 Dec, after the main runs): grappler_nokd — no Knockdown on any card (diagnostic); combo_d1 — brief dial
// Uppercut x3, Big Swing x1; combo_d2 — brief dial: the light Link cards (Quick Slash, Acrobatics) +2 hit at speed 3.
wdDecks.grappler_nokd = { fx: GRAPPLER_CARDS.map((c) => (c[6] && c[6].kd ? [...c.slice(0, 6), { ...c[6], kd: false }] : c)) };
wdDecks.combo_d1 = { fx: COMBO_CARDS.map((c) => (c[0] === 'Uppercut' ? [...c.slice(0, 5), 3, c[6]] : c[0] === 'Big Swing' ? [...c.slice(0, 5), 1, c[6]] : c)) };
wdDecks.combo_d2 = { fx: COMBO_CARDS.map((c) => (c[0] === 'Quick Slash' || c[0] === 'Acrobatics' ? [c[0], c[1], 3, 2, ...c.slice(4)] : c)) };
// combo_d3 — calibration only (not a proposal): every +1 Combo card at +2 (Quick Slash, Flurry, Big Swing, Acrobatics, Uppercut).
wdDecks.combo_d3 = { fx: COMBO_CARDS.map((c) => (c[3] === 1 ? [c[0], c[1], c[2], 2, ...c.slice(4)] : c)) };
export const linksIn = (meter) => meter.filter((c) => c.link && !c.plain).length;
export const isPayoff = (c) => !c.plain && (c.pay === 'flurry' || c.pay === 'cash' || c.pay === 'backstab');
// The fighter hit bonus on a winning card: links = Links in the winner's meter after costs; down = the loser is knocked down.
export function fxBonus(c, links, down) {
  if (c.plain) return 0;
  if (c.pay === 'flurry') return links;
  if (c.pay === 'cash') return 2 * links;
  if (c.pay === 'backstab') return links >= 2 ? 1 : 0;
  if (c.pay === 'splash') return down ? 2 : 0;
  return 0;
}
export const fxRank = (c, links) => (!c.plain && c.pay === 'backstab' && links >= 2 ? c.rank - 1 : c.rank);
// Who wins: types t0 / t1 (null = typeless), ranks r0 / r1 (lower = faster). Returns 0, 1, or -1 (exact tie).
export function fxWinner(t0, t1, r0, r1) {
  if (t0 && t1 && t0 !== t1) return BEATS[t0] === t1 ? 0 : 1;
  if (!t0 !== !t1) return t0 ? 0 : 1; // typeless loses to any typed card
  return r0 !== r1 ? (r0 < r1 ? 0 : 1) : -1;
}
// Can the meter pay this card's whole cost (no shortfall)?
export function covers(card, meter) {
  if (!(card.cost || 0)) return true;
  return payPick(meter, effCost(card, meter), card, null).short === 0;
}
// Suplex: costed cards cost 1 less (minimum 1). Read from the meter at the reveal (before paying).
export function effCost(card, meter) {
  const c = card.cost || 0;
  return c && buffsOf(meter).has('Suplex') ? Math.max(1, c - 1) : c;
}
// Speed buffs (rank - 2 = speed + 2): Jab in meter -> your Straights; Straight in meter -> your Strike Haymakers.
export function buffRank(card, buffs) {
  let r = card.rank;
  if (card.name === 'Straight' && buffs.has('Jab')) r -= 2;
  if (card.name === 'Haymaker' && card.type === 'P' && buffs.has('Straight')) r -= 2;
  return r;
}
// Effects, counted on the meter after costs (copies count; a plain Jab is still a Jab for Rush).
export function countBonus(card, meter, loserCard) {
  if (card.plain) return 0;
  if (card.count) return meter.filter((c) => c.type === card.count).length; // v2: +1 for each card of its type
  if (card.name === 'Rush') return meter.filter((c) => c.name === 'Jab').length;
  if (card.name === 'Command Grab') return meter.filter((c) => c.name === 'Command Grab').length;
  if (card.name === 'Counter') return loserCard && (loserCard.cost || 0) > 0 ? 2 : 0;
  return 0;
}
const paysTwo = (c) => buffName(c) === 'Bulwark' && !c.plain;
// Payment heuristic (shared by the engine's bots and the bots' clash values): to cover cost c from meter,
//  1. a Bulwark first when c >= 2 (it pays 2);
//  2. then the cards whose loss hurts least: no buff, or a duplicate of a buff, before a buff; a combo copy (a
//     Command Grab while holding or playing one, a Jab while holding or playing Rush) last; oldest first on ties.
// R given: random cards instead (random and nobuff bots). Returns { paid, short }.
// Deck v2 (marks): coloured marks first, each with the least useful meter card of its type; then white marks with
// the least useful card left. Keep score: a card of the type the played finisher counts (4), of a type a held
// finisher counts (2), of a held Super's type (1); a buff (newest copy only) +1; oldest first. Uncovered marks: short.
function payMarks(meter, marks, played, hand, R, bw, nl) {
  const left = meter.map((card, i) => ({ card, i }));
  const keep = {};
  const add = (t, k) => { keep[t] = Math.max(keep[t] || 0, k); };
  if (!R) {
    if (played && !played.plain && played.count) add(played.count, 4);
    for (const x of hand || []) { if (x.plain) continue; if (x.count) add(x.count, 2); else if (x.marks && x.marks.length >= 3) add(x.type, 1); }
  }
  const newest = new Map();
  meter.forEach((x, i) => { if (hasBuff(x)) newest.set(buffName(x), i); });
  // fighters (7 Dec): keep Links for a Link payoff being played (4) or held (2); nl (+nolinks) ignores Links
  const kl = R || nl ? 0 : played && isPayoff(played) ? 4 : (hand || []).some((x) => isPayoff(x)) ? 2 : 0;
  const score = (o) => (R ? R() : (keep[o.card.type] || 0) + (kl && o.card.link && !o.card.plain ? kl : 0) + (hasBuff(o.card) && newest.get(buffName(o.card)) === o.i ? (bw ? bw(buffName(o.card)) : 1) : 0) + 0.01 * o.i);
  const pick = (ok) => {
    let b = -1, bs = Infinity;
    for (let k = 0; k < left.length; k++) { if (!ok(left[k].card)) continue; const sc = score(left[k]); if (sc < bs) { bs = sc; b = k; } }
    return b < 0 ? null : left.splice(b, 1)[0].card;
  };
  const paid = [];
  let short = 0;
  for (const m of marks) if (m !== 'W') { const c = pick((x) => x.type === m); if (c) paid.push(c); else short++; }
  for (const m of marks) if (m === 'W') { const c = pick(() => true); if (c) paid.push(c); else short++; }
  return { paid, short };
}
// bw (5 Dec, positional buffs): the keep weight of a buff (default 1), so a buff that isn't live is paid first.
export function payPick(meter, c, played, hand, R, bw, nl) {
  if (played && played.marks) {
    // Grip (v2.1, read at the reveal): one coloured mark becomes white
    let marks = played.marks;
    if (buffsOf(meter).has('Grip')) { const k = marks.findIndex((m) => m !== 'W'); if (k >= 0) marks = marks.map((m, i) => (i === k ? 'W' : m)); }
    return payMarks(meter, marks, played, hand, R, bw, nl);
  }
  const left = meter.map((card, i) => ({ card, i }));
  const paid = [];
  let need = c;
  if (R) {
    while (need > 0 && left.length) { const o = left.splice(Math.floor(R() * left.length), 1)[0]; paid.push(o.card); need -= paysTwo(o.card) ? 2 : 1; }
    return { paid, short: Math.max(0, need) };
  }
  // combo copies: for the finisher being played now (4: always kept first), for one held in hand (2)
  const fin = (nm) => (played && played.name === nm && !played.plain ? 4 : hand && hand.some((x) => x.name === nm && !x.plain) ? 2 : 0);
  const kCG = fin('Command Grab'), kRush = fin('Rush');
  const newest = new Map();
  meter.forEach((x, i) => { if (hasBuff(x)) newest.set(buffName(x), i); });
  const score = ({ card, i }) => (card.name === 'Command Grab' ? kCG : 0) + (card.name === 'Jab' ? kRush : 0) + (hasBuff(card) && newest.get(buffName(card)) === i ? (bw ? bw(buffName(card)) : 1) : 0) + 0.01 * i;
  if (need >= 2) { const k = left.findIndex((o) => paysTwo(o.card)); if (k >= 0) { paid.push(left.splice(k, 1)[0].card); need -= 2; } }
  left.sort((a, b) => score(a) - score(b));
  while (need > 0 && left.length) { const o = left.shift(); paid.push(o.card); need -= paysTwo(o.card) ? 2 : 1; }
  return { paid, short: Math.max(0, need) };
}
export const DECKS = {
  ...wdDecks,
  mc_even: { tri: meterDeck(null) },
  mc_grappler: { tri: meterDeck('B') },
  mc_striker: { tri: meterDeck('P') },
  // repricing probes (1 Dec, late): a = Special +3 c1, Super sp5 +3 c2; b = Special +3 c1, Super sp5 +4 c3;
  // c = Special +3 c2... see results/meter/
  mca_even: { tri: meterDeck(null, [2, 3, 1], [0, 3, 2]) },
  mcb_even: { tri: meterDeck(null, [2, 3, 1], [0, 4, 3]) },
  mcc_even: { tri: meterDeck(null, [2, 4, 2], [0, 3, 2]) },
  mcd_even: { tri: meterDeck(null, [2, 3, 1], [1, 4, 3]) },
  // chosen pricing for the meter-source runs: Special speed 3 +3 cost 1; Super speed 4 +4 cost 3
  mcd_grappler: { tri: meterDeck('B', [2, 3, 1], [1, 4, 3]) },
  mcd_striker: { tri: meterDeck('P', [2, 3, 1], [1, 4, 3]) },
  nc_even: { tri: noCostDeck(null) },
  nc_grappler: { tri: noCostDeck('B') },
  nc_striker: { tri: noCostDeck('P') },
  draft_even: { tri: draftDeck(null) },
  draft_grappler: { tri: draftDeck('B') },
  draft_striker: { tri: draftDeck('P') },
  draft27_even: { tri: draftDeck(null, 4) },
  draft27_grappler: { tri: draftDeck('B', 4) },
  draft27_striker: { tri: draftDeck('P', 4) },
  // pricing probes (30 Nov): one change to the momentum deck each
  probe_base: { tri: momCustom([MB, MM, MC]) },
  probe_bx: { tri: momCustom([{ ...MB, x: 2 }, MM, MC]) },
  probe_bs: { tri: momCustom([{ ...MB, speed: 1 }, MM, MC]) },
  probe_mx: { tri: momCustom([MB, { ...MM, x: 3 }, MC]) },
  probe_ms: { tri: momCustom([MB, { ...MM, speed: 2 }, MC]) },
  probe_cc2: { tri: momCustom([MB, MM, { ...MC, cost: 2 }]) },
  probe_cnoeff: { tri: momCustom([MB, MM, { ...MC, eff: null }]) },
  probe_cs: { tri: momCustom([MB, MM, { ...MC, speed: 3 }]) },
  // v0: Pressure = clubs A–8, Break = spades 8–K, Guard = hearts A–3 and 5–7.
  v0: { P: [1, 2, 3, 4, 5, 6, 7, 8], B: [8, 9, 10, 11, 12, 13], G: [1, 2, 3, 5, 6, 7] },
  // Strike v1: every card an attack (Speed, Power, Guard). Families: P = Strike, B = Break, G = Guard.
  strike1: {
    cards: [
      ['Jab', 'P', 6, 1, 0, 3], ['Straight', 'P', 5, 2, 0, 3], ['Check', 'P', 5, 1, 1, 3],
      ['Sweep', 'B', 4, 2, 0, 3], ['Haymaker', 'B', 3, 3, 0, 2], ['Armour Slam', 'B', 2, 2, 1, 2],
      ['Parry', 'G', 2, 1, 1, 3], ['Counter', 'G', 1, 2, 2, 3], ['Fortress', 'G', 1, 1, 3, 2],
    ],
  },
  // Strike v2 as simmed (25 Nov): five cards, the Guard family one card.
  strike2: {
    cards: [
      ['Jab', 'P', 6, 1, 0, 4], ['Straight', 'P', 5, 2, 0, 4],
      ['Sweep', 'B', 4, 2, 1, 4], ['Haymaker', 'B', 3, 3, 0, 4],
      ['Counter', 'G', 1, 1, 2, 8],
    ],
  },
  // First strike v2 candidate (nine cards; lopsided in the balance check).
  strike2nine: {
    cards: [
      ['Jab', 'P', 6, 1, 0, 3], ['Straight', 'P', 5, 2, 0, 3], ['Check', 'P', 5, 1, 1, 2],
      ['Sweep', 'B', 4, 2, 0, 3], ['Haymaker', 'B', 3, 3, 0, 3], ['Armour Slam', 'B', 3, 2, 1, 2],
      ['Parry', 'G', 2, 1, 1, 3], ['Counter', 'G', 1, 2, 2, 3], ['Block', 'G', 2, 1, 2, 2],
    ],
  },
  // Strike v2, six cards: a light card (wins its family's mirror) and a heavy one per family.
  strike2a: {
    cards: [
      ['Jab', 'P', 6, 1, 0, 4], ['Straight', 'P', 5, 2, 0, 4],
      ['Sweep', 'B', 4, 2, 0, 4], ['Haymaker', 'B', 3, 3, 0, 4],
      ['Parry', 'G', 2, 2, 1, 4], ['Counter', 'G', 1, 2, 2, 4],
    ],
  },
  strike2b: {
    cards: [
      ['Jab', 'P', 6, 1, 0, 4], ['Straight', 'P', 5, 2, 0, 4],
      ['Sweep', 'B', 4, 2, 0, 4], ['Haymaker', 'B', 3, 3, 0, 4],
      ['Parry', 'G', 2, 1, 1, 4], ['Counter', 'G', 1, 2, 2, 4],
    ],
  },
  strike2c: {
    cards: [
      ['Jab', 'P', 6, 1, 0, 4], ['Straight', 'P', 5, 2, 0, 4],
      ['Sweep', 'B', 4, 2, 1, 4], ['Haymaker', 'B', 3, 3, 0, 4],
      ['Parry', 'G', 2, 2, 1, 4], ['Counter', 'G', 1, 1, 2, 4],
    ],
  },
  // Strike / Throw / Armour (25 Nov): P = Strike, B = Throw, G = Armour. Explicit [type, speed rank, +x].
  // Even: every type the same — speed 1, 2, 3 at +0 and 5, 6, 7 at +1 (6 cards a type, 18 cards).
  sta_even18: { tri: ['P', 'B', 'G'].flatMap((t) => [[t, 1, 0], [t, 2, 0], [t, 3, 0], [t, 5, 1], [t, 6, 1], [t, 7, 1]]) },
  // Even, 15 cards (quick check for length): speed 1, 2, 3 at +0 and 5, 6 at +1 per type.
  sta_even15: { tri: ['P', 'B', 'G'].flatMap((t) => [[t, 1, 0], [t, 2, 0], [t, 3, 0], [t, 5, 1], [t, 6, 1]]) },
  // Fighters on the even base (25 Nov): the Grappler's Throws and the Striker's Strikes hit +1/+2.
  sta_grappler: { tri: [
    ['P', 1, 0], ['P', 2, 0], ['P', 3, 0], ['P', 5, 1], ['P', 6, 1], ['P', 7, 1],
    ['B', 1, 1], ['B', 2, 1], ['B', 3, 1], ['B', 5, 2], ['B', 6, 2], ['B', 7, 2],
    ['G', 1, 0], ['G', 2, 0], ['G', 3, 0], ['G', 5, 1], ['G', 6, 1], ['G', 7, 1]] },
  sta_striker: { tri: [
    ['P', 1, 1], ['P', 2, 1], ['P', 3, 1], ['P', 5, 2], ['P', 6, 2], ['P', 7, 2],
    ['B', 1, 0], ['B', 2, 0], ['B', 3, 0], ['B', 5, 1], ['B', 6, 1], ['B', 7, 1],
    ['G', 1, 0], ['G', 2, 0], ['G', 3, 0], ['G', 5, 1], ['G', 6, 1], ['G', 7, 1]] },
  // Banking + Super (29 Nov): the 25 Nov decks with every value +1 (light +1, heavy +2; leans +2/+3).
  sta1_even18: { tri: ['P', 'B', 'G'].flatMap((t) => [[t, 1, 1], [t, 2, 1], [t, 3, 1], [t, 5, 2], [t, 6, 2], [t, 7, 2]]) },
  sta1_grappler: { tri: ['P', 'B', 'G'].flatMap((t) => { const l = t === 'B' ? 1 : 0; return [[t, 1, 1 + l], [t, 2, 1 + l], [t, 3, 1 + l], [t, 5, 2 + l], [t, 6, 2 + l], [t, 7, 2 + l]]; }) },
  sta1_striker: { tri: ['P', 'B', 'G'].flatMap((t) => { const l = t === 'P' ? 1 : 0; return [[t, 1, 1 + l], [t, 2, 1 + l], [t, 3, 1 + l], [t, 5, 2 + l], [t, 6, 2 + l], [t, 7, 2 + l]]; }) },
  // 24-card versions (29 Nov, loser Charge): 8 a type, light speed 1-4 (+1), heavy 5-8 (+2); leans +1.
  sta1_even24: { tri: ['P', 'B', 'G'].flatMap((t) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => [t, r, r <= 4 ? 1 : 2])) },
  sta1_grappler24: { tri: ['P', 'B', 'G'].flatMap((t) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => [t, r, (r <= 4 ? 1 : 2) + (t === 'B' ? 1 : 0)])) },
  sta1_striker24: { tri: ['P', 'B', 'G'].flatMap((t) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => [t, r, (r <= 4 ? 1 : 2) + (t === 'P' ? 1 : 0)])) },
  // Momentum track (30 Nov): [type, speed, +x, cost, effect]. Per type: 3 basic (speed 2, +1, cost 0), 3 mid (3, +2, 1),
  // 2 committed (4, +3, 3). Committed effects: Strike none, Throw 'knock', Armour 'absorb'. Leans: 3 committed, 2 mid.
  mom_even24: { tri: momDeck(null) },
  mom_grappler24: { tri: momDeck('B') },
  mom_striker24: { tri: momDeck('P') },
  // Quick-check variants (not adopted): 18 cards (one light Pressure and one light Guard out).
  v0_18: { P: [1, 2, 3, 5, 6, 7, 8], B: [8, 9, 10, 11, 12, 13], G: [1, 2, 5, 6, 7] },
};

export function makeDecklist(spec, cfg = {}) {
  const out = [];
  let id = 0;
  if (spec.v2) {
    const plain = new Set(spec.plain || []);
    for (const [name, type, speed, x, marks, n, buff = null, count = null] of spec.v2)
      for (let k = 0; k < n; k++) out.push({ id: id++, name, type, rank: 5 - speed, x, cost: marks.length, marks: marks ? marks.split('') : null, buff, count, eff: null, ...(plain.has(name) ? { plain: true } : {}) });
    return out;
  }
  if (spec.fx) {
    const plain = new Set(spec.plain || []);
    for (const [name, type, speed, x, marks, n, t = {}] of spec.fx)
      for (let k = 0; k < n; k++) {
        const p = plain.has(name);
        out.push({ id: id++, name, type, rank: 5 - speed, x, cost: p ? 0 : marks.length, marks: !p && marks ? marks.split('') : null, buff: !p && t.guard ? 'Brace' : null,
          count: !p && t.count ? t.count : null, link: !p && !!t.link, pay: p ? null : t.pay || null, kd: !p && !!t.kd, eff: null, fx: true, ...(p ? { plain: true } : {}) });
      }
    return out;
  }
  if (spec.named) {
    const plain = new Set(spec.plain || []);
    for (const [name, type, speed, x, cost, n] of spec.named)
      for (let k = 0; k < n; k++) out.push({ id: id++, name, type, rank: 5 - speed, x, cost, eff: null, ...(plain.has(name) ? { plain: true } : {}) });
    return out;
  }
  if (spec.tri) {
    for (const [type, rank, x, cost, eff, icon, setup] of spec.tri) out.push({ id: id++, type, rank, x: x + (type === 'P' ? cfg.strikePlus || 0 : 0) + ((cfg.typePlus || {})[type] || 0), cost: cost || 0, eff: eff || null, ...(icon ? { icon } : {}), ...(setup ? { setup } : {}) });
    return out;
  }
  if (spec.cards) {
    // Strike cards: rank = 7 - speed (lower is faster, as elsewhere), x = power - 1 (for the weight stats).
    for (const [name, type, spd, pow, grd, n] of spec.cards)
      for (let k = 0; k < n; k++) out.push({ id: id++, name, type, spd, pow, grd, rank: 7 - spd, x: pow - 1 });
    return out;
  }
  for (const t of TYPES)
    for (const r of spec[t] || []) {
      // guard1: every Guard is the same card — no speed, no +x.
      if (cfg.guard1 && t === 'G') out.push({ id: id++, type: t, rank: 0, x: 0 });
      else out.push({ id: id++, type: t, rank: r, x: bandX(r, cfg.bands) });
    }
  return out;
}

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

export function shuffle(arr, R) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// A move: one card, or (with cfg.ex) an EX pair of two cards of one type.
// { cards, type, rank (speed: the fastest card's), x (the heaviest card's), ex }
export function single(c) {
  return { cards: [c], type: c.type, rank: c.rank, x: c.x, ex: false, id: c.id };
}
export function pair(c1, c2) {
  return { cards: [c1, c2], type: c1.type, rank: Math.min(c1.rank, c2.rank), x: Math.max(c1.x, c2.x), ex: true, id: c1.id * 100 + c2.id + 10000 };
}
export function movesOf(hand, cfg = {}) {
  const out = hand.map(single);
  if (cfg.ex)
    for (let i = 0; i < hand.length; i++)
      for (let j = i + 1; j < hand.length; j++)
        if (hand[i].type === hand[j].type && !(cfg.guard1 && hand[i].type === 'G')) out.push(pair(hand[i], hand[j]));
  return out;
}
const asMove = (m) => (m.cards ? m : single(m));

// Pure clash resolution. a, b: moves (or cards). discA/discB: discard-pile sizes (for the Guard heal).
// Returns { w: 0 | 1 | -1 (tie), dmg: [d0, d1], heal: [h0, h1] }. dmg counts every card each side loses.
// Strike resolution: higher Speed hits first (equal: both at once). A hit costs the defender Power cards
// from hand; Power more than the card's Guard breaks it (discarded; it doesn't hit if it hadn't yet).
export function strikeClash(a, b) {
  const A = a.cards ? a.cards[0] : a, B = b.cards ? b.cards[0] : b;
  const took = [0, 0], broken = [false, false];
  const hit = (att, i) => { took[i] += att.pow; if (att.pow > (i === 0 ? A : B).grd) broken[i] = true; };
  if (A.spd > B.spd) { hit(A, 1); if (!broken[1]) hit(B, 0); }
  else if (B.spd > A.spd) { hit(B, 0); if (!broken[0]) hit(A, 1); }
  else { hit(A, 1); hit(B, 0); }
  const dmg = [took[0] + (broken[0] ? 1 : 0), took[1] + (broken[1] ? 1 : 0)];
  const w = dmg[0] < dmg[1] ? 0 : dmg[1] < dmg[0] ? 1 : -1;
  return { w, dmg, took, broken, heal: [0, 0], strike: true };
}

// Strike v2 (Mark, 25 Nov): any hit costs your played card; damage on top is Power minus Guard (min 0)
// from hand; Power more than Guard stuns (no hit back). A card never hit returns to hand.
// first: who hit first (0, 1, or -1 for both at once) — decides a double knock-out.
export function strike2Clash(a, b) {
  const A = a.cards ? a.cards[0] : a, B = b.cards ? b.cards[0] : b;
  const took = [0, 0], hitBy = [false, false], stunned = [false, false];
  const card = [A, B];
  const hit = (att, i) => {
    hitBy[i] = true;
    took[i] += Math.max(0, att.pow - card[i].grd);
    if (att.pow > card[i].grd) stunned[i] = true;
  };
  let first = -1;
  if (A.spd > B.spd) { first = 0; hit(A, 1); if (!stunned[1]) hit(B, 0); }
  else if (B.spd > A.spd) { first = 1; hit(B, 0); if (!stunned[0]) hit(A, 1); }
  else { hit(A, 1); hit(B, 0); }
  const dmg = [took[0] + (hitBy[0] ? 1 : 0), took[1] + (hitBy[1] ? 1 : 0)];
  const w = dmg[0] < dmg[1] ? 0 : dmg[1] < dmg[0] ? 1 : -1;
  return { w, dmg, took, broken: hitBy, stunned, first, heal: [0, 0], strike: true };
}

// Position icons (3 Dec): a card with icon 'press' / 'back' / 'centre' becomes speed 5 (rank 0) while the marker is
// on the opponent's side / on its owner's side / at the centre. mk: the marker from a's side (+ = a pressing);
// null = icons off (also how a bot ignores them).
export const ICON_RANK = 0;
export function iconOn(icon, mk) { return icon === 'press' ? mk > 0 : icon === 'back' ? mk < 0 : icon === 'centre' ? mk === 0 : false; }
const iconMove = (m, mk) => { const c = m.cards[0]; return c.icon && iconOn(c.icon, mk) ? { ...m, rank: Math.min(m.rank, ICON_RANK), iconOn: true } : m; };
export const iconStats = { on: 0, off: 0, onWin: 0, offWin: 0, spotClashes: 0 };
export function clash(a, b, discA = 1, discB = 1, cfg = {}, tok, mk = null) {
  if (cfg.strike2) return strike2Clash(a, b);
  if (cfg.strike) return strikeClash(a, b);
  a = asMove(a); b = asMove(b);
  if (mk != null) { a = iconMove(a, mk); b = iconMove(b, -mk); }
  // Dodge (2 Dec): avoids every attack; no winner (w = -3). dodge[i]: player i dodged.
  if (a.type === 'D' || b.type === 'D') return { w: -3, dodge: [a.type === 'D', b.type === 'D'], dmg: [0, 0], heal: [0, 0] };
  const heal = cfg.heal !== false;
  const nA = a.cards.length, nB = b.cards.length;
  // guard1: two Guards meeting — nothing happens (w = -2), both cards go back.
  if (cfg.guard1 && a.type === 'G' && b.type === 'G') {
    // 'fatigue' variant: both discard their Guard (a tie). Default: nothing happens.
    if (cfg.guardMirror === 'fatigue') return { w: -1, dmg: [1, 1], heal: [0, 0] };
    return { w: -2, dmg: [0, 0], heal: [0, 0] };
  }
  let w;
  if (a.type !== b.type) w = BEATS[a.type] === b.type ? 0 : 1;
  else if (a.ex !== b.ex) w = a.ex ? 0 : 1;
  else if (a.rank !== b.rank) w = a.rank < b.rank ? 0 : 1;
  else w = -1;
  // Advantage token: an exact speed tie goes to the holder (tok: 0 or 1, relative to a and b).
  let tokenUsed = false;
  if (w === -1 && cfg.token && (tok === 0 || tok === 1)) { w = tok; tokenUsed = true; }
  if (w === -1) return { w, dmg: [nA, nB], heal: [0, 0] };
  const win = w === 0 ? a : b;
  // keep (29 Nov): the loser loses only the winner's +x; both played cards go back (or are banked).
  const dmg = cfg.keep ? (w === 0 ? [0, win.x] : [win.x, 0]) : w === 0 ? [nA - 1, nB + win.x] : [nA + win.x, nB - 1];
  const h = [0, 0];
  if (heal && win.type === 'G' && (w === 0 ? discA : discB) > 0) h[w] = 1;
  return { w, dmg, heal: h, tokenUsed };
}

export function newGame(spec, R, cfg = {}) {
  const hand = cfg.hand || 5;
  const specs = cfg.specs || [spec, spec];
  const players = [0, 1].map((i) => {
    const deck = shuffle(makeDecklist(specs[i], cfg), R);
    const p = { deck, hand: [], known: new Set(), discard: [], healedBottom: [], played: [], charge: [], stag: [], recyc: [], effect: null, reshuffles: 0, setups: 0, setupsUsed: 0 };
    for (let i = 0; i < hand; i++) p.hand.push(p.deck.pop());
    return p;
  });
  return { players, spec, cfg, handSize: hand, round: 0, decklist: makeDecklist(specs[0], cfg),
    decklists: specs.map((sp) => makeDecklist(sp, cfg)), token: R() < 0.5 ? 0 : 1,
    marker: cfg.startMarker || 0, burnt: [0, 0], knocked: [0, 0], lastLoser: null, fired: cfg.meterAll ? {} : null, down: [false, false] };
}

// What player i can see.
export function view(g, i) {
  const me = g.players[i], op = g.players[1 - i];
  return {
    me: i,
    hand: me.hand.slice(),
    myKnown: new Set(me.known),
    myDeck: me.deck.length + (g.cfg.piles ? me.recyc.length : 0),
    myDiscard: g.cfg.piles ? [...me.discard, ...me.recyc, ...(me.effect ? [me.effect] : [])] : me.discard.slice(),
    opDeck: op.deck.length + (g.cfg.piles ? op.recyc.length : 0),
    opKnown: op.hand.filter((c) => op.known.has(c.id)),
    opHandSize: op.hand.length,
    opDiscard: g.cfg.piles ? [...op.discard, ...op.recyc, ...(op.effect ? [op.effect] : [])] : op.discard.slice(),
    decklist: g.decklists[i],
    myDecklist: g.decklists[i],
    opDecklist: g.decklists[1 - i],
    round: g.round,
    myToken: g.token === i,
    opPlayed: op.played.slice(), // types the opponent has revealed this game (public)
    opPlayedCards: (op.playedCards || []).slice(), // the cards they revealed, in order (public; 2 Dec, late)
    // momentum track (public): marker from my side (+ favours me), restrictions this clash, who lost last
    marker: i === 0 ? g.marker : -g.marker, myBurnt: g.burnt[i], opBurnt: g.burnt[1 - i], myKnocked: g.knocked[i], opKnocked: g.knocked[1 - i],
    lastLoserMe: g.lastLoser == null ? null : g.lastLoser === i,
    myDown: !!(g.down && g.down[i]), opDown: !!(g.down && g.down[1 - i]), // Knockdown (7 Dec): knocked down for this clash (public)
    myCharge: me.charge.length, opCharge: op.charge.length, // Charge piles are face up
    // piles (4 Dec): the discard (recyc) is still health; loaded set-ups are public
    myEffect: me.effect ? me.effect.setup : null, opEffect: op.effect ? op.effect.setup : null,
    myStag: me.stag.length, opStag: op.stag.length, // stagger piles (face down; counts are public)
    myChargeCards: me.charge.slice(), opChargeCards: op.charge.slice(),
    _opHand: op.hand.slice(), // hidden: only the 'cheat' diagnostic bot reads this
    cfg: g.cfg,
  };
}

// Plays one game. bots: [bot0, bot1] with choose(view, R) -> card, discard(view, n, R) -> [cards], heal(view, R) -> card.
// Returns a record with the winner (0, 1, or -1 for a draw), rounds and per-round logs for stats.
export function playGame(spec, bots, R, cfg = {}) {
  const g = newGame(spec, R, cfg);
  const log = [];
  const cap = cfg.cap || 200;
  while (g.round < cap) {
    // Health drop over the last clash (4 Dec): deck + hand (+ discard and loaded set-up under piles), for swing stats
    const health = (p) => p.deck.length + p.hand.length + (cfg.piles ? p.recyc.length + (p.effect ? 1 : 0) : 0);
    if (log.length && log[log.length - 1].H0) { const e = log[log.length - 1]; e.Hdrop = g.players.map((p, i) => e.H0[i] - health(p)); }
    // Draw step.
    const need = g.players.map((p) => g.handSize - p.hand.length);
    // stagger (30 Nov): stagger cards are still health — if your deck runs out, you draw from your stagger pile
    const out = g.players.map((p, i) => need[i] > p.deck.length + (cfg.stagger ? p.stag.length : 0) + (cfg.piles ? p.recyc.length : 0));
    if (out[0] || out[1]) {
      let winner = out[0] && out[1] ? -1 : out[0] ? 1 : 0;
      if (winner === -1 && cfg.overshoot && log.length) { const o = log[log.length - 1].mom?.overshoot; if (o && (o[0] > 0) !== (o[1] > 0)) winner = o[0] > 0 ? 1 : 0; }
      if (winner === -1 && cfg.lastWinner && log.length && log[log.length - 1].res.w >= 0) winner = log[log.length - 1].res.w; // both out: the last clash's winner wins (2 Dec page rule)
      if (winner === -1 && cfg.fasterWins && log.length) {
        const f = log[log.length - 1].res.first;
        if (f === 0 || f === 1) winner = f;
      }
      closeMeters(g);
      return { winner, rounds: g.round, log, g };
    }
    g.players.forEach((p, i) => {
      // meter buffs (4 Dec): Hip Toss in meter — draw up to 6 (you're only out if you can't reach 5)
      const extra = cfg.meterAll && buffsOf(p.charge).has('Hip Toss') ? 1 : 0;
      for (let k = 0; k < need[i] + extra; k++) {
        if (!p.deck.length && cfg.piles && p.recyc.length) { p.deck = shuffle(p.recyc, R); p.recyc = []; p.reshuffles++; } // piles: the discard becomes the deck
        if (k >= need[i] && !p.deck.length) break;
        if (p.deck.length) { p.hand.push(p.deck.pop()); if (k >= need[i]) g.fired && (g.fired.hipToss = (g.fired.hipToss || 0) + 1); }
        else { p.hand.push(p.stag.pop()); p.stagDrawn = (p.stagDrawn || 0) + 1; }
      }
    });
    g.round++;
    const views = [view(g, 0), view(g, 1)];
    const missing = views.map((v) => TYPES.filter((t) => !v.hand.some((c) => c.type === t)).length);
    if (cfg.momentum) views.forEach((v, i) => { v.fullHand = v.hand; v.hand = playable(v.hand, g.burnt[i], g.knocked[i]); });
    const H0 = g.players.map(health);
    const picks = [asMove(bots[0].choose(views[0], R)), asMove(bots[1].choose(views[1], R))];
    g.players.forEach((p, i) => { p.played.push(picks[i].type); (p.playedCards ||= []).push(picks[i].cards ? picks[i].cards[0] : picks[i]); });
    if (cfg.meterAll) {
      const entry = { H0, T0: g.players.map((p, i) => H0[i] + p.charge.length), round: g.round, picks: picks.slice(), hands: views.map((v) => v.hand), wallBefore: g.marker, missing,
        opKnownCount: views.map((v) => v.opKnown.length), deckBefore: g.players.map((p) => p.deck.length + p.recyc.length) };
      resolveMeterAll(g, bots, picks, entry, R, cfg);
      log.push(entry);
      continue;
    }
    let mom = null;
    const entry0Feint = [false, false];
    const boost = cfg.zones ? zoneBoost(g.marker) : null; // zone read before the reveal
    const shown = [...picks]; // cards as played (the log keeps these; the zone bonus is in res.boosted)
    if (cfg.momentum) mom = momentumPay(g, picks, cfg);
    // Feint (4 Dec): a loaded Feint makes this card speed +2 (rank - 2), then goes to the discard
    if (cfg.piles) g.players.forEach((p, i) => { if (p.effect && p.effect.setup === 'feint') { picks[i] = { ...picks[i], rank: picks[i].rank - 2 }; p.recyc.push(p.effect); p.effect = null; p.setupsUsed++; entry0Feint[i] = true; } });
    const res = clash(picks[0], picks[1], g.players[0].discard.length, g.players[1].discard.length, cfg, mom ? mom.tieTo : g.token, cfg.icons ? g.marker : null);
    if (cfg.icons) picks.forEach((m, i) => { const c = m.cards ? m.cards[0] : m; if (!c.icon) return; const on = iconOn(c.icon, i === 0 ? g.marker : -g.marker); iconStats[on ? 'on' : 'off']++; if (res.w === i) iconStats[on ? 'onWin' : 'offWin']++; });
    if (boost && res.w >= 0 && picks[res.w].type === boost[res.w]) { picks[res.w] = { ...picks[res.w], x: picks[res.w].x + 1 }; res.boosted = true; }
    if (mom) mom.boost = boost;
    if (res.tokenUsed && (!cfg.momentum || cfg.tieRule === 'token')) g.token = 1 - g.token;
    const entry = {
      H0,
      T0: cfg.piles ? g.players.map((p, i) => H0[i] + p.charge.length) : null, // cards left incl. meter (comebacks, 4 Dec)
      round: g.round,
      picks: shown,
      hands: views.map((v) => v.hand),
      res,
      deckBefore: g.players.map((p) => p.deck.length + p.stag.length), // health (stagger cards count)
      stagBefore: g.players.map((p) => p.stag.length),
      wallBefore: g.marker,
      missing,
      opKnownCount: views.map((v) => v.opKnown.length),
      mom,
    };
    if (res.strike) {
      g.players.forEach((p, i) => {
        const c = picks[i].cards[0];
        p.hand = p.hand.filter((h) => h.id !== c.id);
        p.known.delete(c.id);
      });
      g.players.forEach((p, i) => {
        const n = Math.min(res.took[i], p.hand.length);
        if (n > 0) {
          const ds = bots[i].discard(view(g, i), n, R);
          for (const d of ds) {
            const idx = p.hand.findIndex((c) => c.id === d.id);
            if (idx < 0) throw new Error('discard not in hand');
            p.hand.splice(idx, 1); p.known.delete(d.id); p.discard.push(d);
          }
        }
      });
      g.players.forEach((p, i) => {
        const c = picks[i].cards[0];
        if (res.broken[i]) p.discard.push(c);
        else { p.hand.push(c); p.known.add(c.id); }
      });
      log.push(entry);
      continue;
    }
    // Remove played cards from hands.
    g.players.forEach((p, i) => {
      const ids = new Set(picks[i].cards.map((c) => c.id));
      p.hand = p.hand.filter((c) => !ids.has(c.id));
      for (const id of ids) p.known.delete(id);
    });
    if (cfg.costs) payCosts(g, picks, entry, bots, R);
    if (res.w === -3) {
      // Dodge: the dodger's card is used up (discarded); a dodged card goes back to its owner's hand face up (any
      // cost stays spent). Dodge v Dodge: both discarded. No meter, no marker move, token unchanged.
      g.players.forEach((p, i) => {
        if (res.dodge[i]) p.discard.push(...picks[i].cards);
        else for (const c of picks[i].cards) { p.hand.push(c); p.known.add(c.id); }
      });
      log.push(entry);
      continue;
    }
    if (cfg.keep && res.w >= 0) {
      resolveKeep(g, bots, picks, res, entry, R, cfg);
      log.push(entry);
      continue;
    }
    if (res.w === -1) {
      g.players.forEach((p, i) => p.discard.push(...picks[i].cards));
    } else if (res.w === -2) {
      g.players.forEach((p, i) => { for (const c of picks[i].cards) { p.hand.push(c); p.known.add(c.id); } });
    } else {
      const w = res.w, l = 1 - w;
      const W = g.players[w], L = g.players[l];
      // Winner's card back, face up (an EX winner keeps one of the two, their choice; the other is discarded).
      let back = picks[w].cards[0];
      if (picks[w].ex) {
        back = bots[w].keep ? bots[w].keep(view(g, w), picks[w], R) : picks[w].cards[0];
        W.discard.push(...picks[w].cards.filter((c) => c.id !== back.id));
      }
      // winDiscard (2 Dec): the winner's card is used up too (discarded face up), not taken back.
      if (cfg.winDiscard) W.discard.push(back);
      else if (cfg.piles && back.setup) loadSetup(W, back);
      else { W.hand.push(back); W.known.add(back.id); }
      // Loser: card(s) + x from hand.
      if (cfg.meterLoser) {
        // meter (1 Dec, late): the loser's played card goes to their meter (discarded if full)
        const cap = cfg.meterCap ?? 3;
        if (cfg.piles && picks[l].cards[0].setup) loadSetup(L, picks[l].cards[0]);
        else if (L.charge.length < cap) { L.charge.push(...picks[l].cards); entry.meterLoser = l; } else { (cfg.piles ? L.recyc : L.discard).push(...picks[l].cards); entry.meterWasted = l; }
      } else L.discard.push(...picks[l].cards);
      let xHand = picks[w].x + (cfg.hitPlus || 0); // hitPlus (2 Dec): every hit +N
      // stagger 'grey' (1 Dec): a winning Strike's +x goes from the top of the loser's deck to their stagger pile
      // instead of discards (any shortfall from hand).
      if (cfg.stagger && cfg.stagMode === 'grey' && picks[w].type === 'P') {
        const k = Math.min(xHand, L.deck.length);
        for (let j = 0; j < k; j++) L.stag.push(L.deck.pop());
        entry.greyBuilt = k; xHand -= k;
      }
      const n = Math.min(xHand, L.hand.length);
      if (n > 0) {
        const lv = view(g, l);
        const ds = bots[l].discard(lv, n, R);
        if (ds.length !== n) throw new Error('bad discard count');
        for (const d of ds) {
          const idx = L.hand.findIndex((c) => c.id === d.id);
          if (idx < 0) throw new Error('discard not in hand');
          L.hand.splice(idx, 1);
          L.known.delete(d.id);
          L.discard.push(d);
        }
        entry.discarded = ds;
      }
      if (res.heal[w]) {
        const hv = view(g, w);
        const hc = bots[w].heal(hv, R);
        const idx = W.discard.findIndex((c) => c.id === hc.id);
        if (idx < 0) throw new Error('heal not in discard');
        W.discard.splice(idx, 1);
        W.deck.unshift(hc); // bottom of deck (deck top = end of array)
        entry.healed = hc;
      }
      if (cfg.stagger) staggerAfter(g, picks, res, entry, cfg);
      if (cfg.costs) for (let k = n; k < xHand && L.deck.length; k++) L.discard.push(L.deck.pop()); // +x past the hand comes off the deck
      if (cfg.wall) wallAfter(g, picks, res, entry, cfg, bots, R);
      if (cfg.meterArmour && picks[w].type === 'G' && W.discard.length && W.charge.length < (cfg.meterCap ?? 3)) { W.charge.push(W.discard.pop()); entry.meterArmour = w; } // Armour absorbs: a discard to meter
      if (cfg.momentum) momentumAfter(g, picks, res, entry, cfg, bots, R);
    }
    log.push(entry);
  }
  closeMeters(g);
  return { winner: -1, rounds: g.round, log, g, capped: true };
}

// ---- keep model + banking + Super (29 Nov) ----------------------------------------------------
// After the reveal: (1) the winner may Super (spend cfg.superPrice Charge: the loser discards 2x the +x,
// or +x plus at most cfg.supercap); (2) the loser discards from hand (not the played card), the rest off
// the top of the deck; (3) the winner may bank their played card, then (4) the loser (cfg.bank 'both').
// A bank is legal only if you could still draw back up to the hand size next round.
// Bot hooks: superDecide(view, ctx, R) and bankDecide(view, ctx, R) return true/false or { yes, gap }.
function decide(bot, fn, v, ctx, R) {
  if (!bot[fn]) return { yes: false };
  const r = bot[fn](v, ctx, R);
  return typeof r === 'object' ? r : { yes: !!r };
}
function resolveKeep(g, bots, picks, res, entry, R, cfg) {
  if (cfg.bank === 'loserauto' && cfg.burstPrice) return resolveBurst(g, bots, picks, res, entry, R, cfg);
  const w = res.w, l = 1 - w, W = g.players[w], L = g.players[l];
  const cW = picks[w].cards[0], cL = picks[l].cards[0];
  const x = picks[w].x;
  let dmg = x;
  entry.decisions = [];
  const price = cfg.superPrice || 0;
  if (price && W.charge.length >= price) {
    const add = Math.min(x, cfg.supercap ?? Infinity);
    const ctx = { x, dmgNo: x, dmgYes: x + add, price, card: cW };
    const d = decide(bots[w], 'superDecide', view(g, w), ctx, R);
    entry.decisions.push({ kind: 'super', player: w, yes: d.yes, gap: d.gap, x, heavy: cW.rank >= 5, oppDeck: L.deck.length, full: cfg.chargeCap != null && W.charge.length >= cfg.chargeCap });
    if (d.yes) { W.discard.push(...W.charge.splice(0, price)); dmg = x + add; entry.superUsed = { player: w, extra: add, x, lethal: x <= L.deck.length && x + add > L.deck.length }; }
  }
  entry.dmg = dmg;
  const nh = Math.min(dmg, L.hand.length);
  if (nh > 0) {
    const ds = bots[l].discard(view(g, l), nh, R, cL); // cL comes back unless banked
    if (ds.length !== nh) throw new Error('bad discard count');
    for (const d of ds) {
      const idx = L.hand.findIndex((c) => c.id === d.id);
      if (idx < 0) throw new Error('discard not in hand');
      L.hand.splice(idx, 1); L.known.delete(d.id); L.discard.push(d);
    }
    entry.discarded = ds;
  }
  for (let k = nh; k < dmg && L.deck.length; k++) L.discard.push(L.deck.pop());
  entry.overflow = dmg - nh;
  // loserauto (Mark, 29 Nov 12:48): the loser's played card always goes to their Charge (discarded if
  // Charge is at cfg.chargeCap); the winner's card goes back to hand. No bank decisions.
  if (cfg.bank === 'loserauto') {
    if (cfg.chargeCap == null || L.charge.length < cfg.chargeCap) L.charge.push(cL);
    else { L.discard.push(cL); entry.wasted = l; }
    W.hand.push(cW); W.known.add(cW.id);
    entry.dmg = dmg + 1; // health lost: the discards plus the played card
    entry.banked = [false, false];
    entry.charge = g.players.map((p) => p.charge.length);
    entry.deckAfter = g.players.map((p) => p.deck.length);
    return;
  }
  const banked = [false, false];
  const mayBank = [cfg.bank === 'winner' || cfg.bank === 'both', cfg.bank === 'both'];
  for (const [i, role, c] of [[w, 'W', cW], [l, 'L', cL]]) {
    const P = g.players[i];
    if (!mayBank[role === 'W' ? 0 : 1]) continue;
    const legal = g.handSize - P.hand.length <= P.deck.length; // banking means drawing one more next round
    if (!legal) continue;
    const kept = [...P.hand, c];
    const missing = TYPES.some((t) => !kept.some((h) => h.type === t));
    const ctx = { role, card: c, otherBanked: banked[1 - i], opCard: i === w ? cL : cW };
    const d = decide(bots[i], 'bankDecide', view(g, i), ctx, R);
    entry.decisions.push({ kind: 'bank', player: i, role, yes: d.yes, gap: d.gap, missing, deck: P.deck.length });
    if (d.yes) { P.charge.push(c); banked[i] = true; }
  }
  entry.banked = banked;
  for (const [i, c] of [[w, cW], [l, cL]]) if (!banked[i]) { g.players[i].hand.push(c); g.players[i].known.add(c.id); }
  entry.charge = g.players.map((p) => p.charge.length);
  entry.deckAfter = g.players.map((p) => p.deck.length);
}

// ---- Burst (29 Nov, afternoon): with loser Charge, the loser may spend cfg.burstPrice Charge to lose only
// their played card (discarded, no +x). A Burst cancels a Super (whose Charge is still spent).
// cfg.burstOrder 'winner' (default): the winner decides on a Super, then the loser on a Burst.
// 'loser': the loser decides on a Burst first, then the winner on a Super (skipped after a Burst).
function resolveBurst(g, bots, picks, res, entry, R, cfg) {
  const w = res.w, l = 1 - w, W = g.players[w], L = g.players[l];
  const cW = picks[w].cards[0], cL = picks[l].cards[0];
  const x = picks[w].x, price = cfg.superPrice || 0, bp = cfg.burstPrice;
  const add = Math.min(x, cfg.supercap ?? Infinity);
  entry.decisions = [];
  let sup = false, burst = false;
  const canB = () => L.charge.length >= bp;
  const askSuper = () => {
    if (!(price && W.charge.length >= price)) return;
    const ctx = { x, dmgNo: x, dmgYes: x + add, price, card: cW, burstOrder: cfg.burstOrder || 'winner' };
    const d = decide(bots[w], 'superDecide', view(g, w), ctx, R);
    entry.decisions.push({ kind: 'super', player: w, yes: d.yes, gap: d.gap, x, heavy: cW.rank >= 5, oppDeck: L.deck.length, oppCanBurst: canB(), full: W.charge.length >= (cfg.chargeCap ?? Infinity) });
    if (d.yes) { W.discard.push(...W.charge.splice(0, price)); sup = true; }
  };
  const askBurst = () => {
    if (!canB()) return;
    const ctx = { x, add, superUsed: sup, card: cL, winCard: cW, burstOrder: cfg.burstOrder || 'winner', winnerCanSuper: !!(price && W.charge.length >= price) };
    const d = decide(bots[l], 'burstDecide', view(g, l), ctx, R);
    entry.decisions.push({ kind: 'burst', player: l, yes: d.yes, gap: d.gap, x, heavy: cW.rank >= 5, superUsed: sup, deck: L.deck.length });
    if (d.yes) { L.discard.push(...L.charge.splice(0, bp)); burst = true; }
  };
  if ((cfg.burstOrder || 'winner') === 'loser') { askBurst(); if (!burst) askSuper(); } else { askSuper(); askBurst(); }
  if (sup) entry.superUsed = { player: w, extra: add, x, burst, lethal: !burst && x + 1 <= L.deck.length && x + 1 + add > L.deck.length };
  if (burst) entry.burst = { player: l, vsSuper: sup, saved: x + (sup ? add : 0) };
  let dmg = 0;
  if (!burst) {
    dmg = sup ? x + add : x;
    const nh = Math.min(dmg, L.hand.length);
    if (nh > 0) {
      const ds = bots[l].discard(view(g, l), nh, R);
      if (ds.length !== nh) throw new Error('bad discard count');
      for (const d of ds) {
        const idx = L.hand.findIndex((c) => c.id === d.id);
        if (idx < 0) throw new Error('discard not in hand');
        L.hand.splice(idx, 1); L.known.delete(d.id); L.discard.push(d);
      }
      entry.discarded = ds;
    }
    for (let k = nh; k < dmg && L.deck.length; k++) L.discard.push(L.deck.pop());
    if (cfg.chargeCap == null || L.charge.length < cfg.chargeCap) L.charge.push(cL);
    else { L.discard.push(cL); entry.wasted = l; }
  } else L.discard.push(cL);
  W.hand.push(cW); W.known.add(cW.id);
  entry.dmg = dmg + 1;
  entry.banked = [false, false];
  entry.charge = g.players.map((p) => p.charge.length);
  entry.deckAfter = g.players.map((p) => p.deck.length);
}

// ---- momentum track (30 Nov) ---------------------------------------------------------------------
// The marker (g.marker, + favours player 0) runs -L..+L. On reveal it moves the difference in cost towards
// whoever spent less. Past your end you're Burnt Out next clash (basics only, lose exact ties), then it resets to 0.
// Exact speed ties go to the side the marker favours; at 0, to the last clash's loser.
// Committed effects on a win: 'knock' (the loser can't Throw next clash), 'absorb' (marker 1 towards the winner).
export function playable(hand, burnt, knocked) {
  let h = hand;
  if (burnt) { const b = h.filter((c) => !c.cost); if (b.length) h = b; }
  if (knocked) { const n = h.filter((c) => c.type !== 'B'); if (n.length) h = n; }
  return h;
}
function momentumPay(g, picks, cfg) {
  const L = cfg.track || 4;
  const cost = picks.map((p, i) => (g.burnt[i] ? 0 : p.cards[0].cost || 0)); // a burnt-out player's card is free (it can only be a basic, unless none was held)
  const before = g.marker;
  let m = before - cost[0] + cost[1];
  // overshoot (Mark, 30 Nov 08:47): past your end you discard one card per step over; no burnout, no reset
  const overshoot = cfg.overshoot ? [Math.max(0, -L - m), Math.max(0, m - L)] : [0, 0];
  const burnNow = cfg.overshoot ? [false, false] : [m < -L, m > L];
  m = Math.max(-L, Math.min(L, m));
  g.marker = m;
  // tie rule: 'marker' (default) — the side the marker favours; 'token' — an alternating token (passes when used)
  const tieTo = cfg.tieRule === 'token' ? g.token : m > 0 ? 0 : m < 0 ? 1 : g.lastLoser != null ? g.lastLoser : g.token;
  return { cost, before, after: m, burnNow, overshoot, tieTo, burntActive: g.burnt.slice(), knockedActive: g.knocked.slice() };
}
function momentumAfter(g, picks, res, entry, cfg, bots, R) {
  const L = cfg.track || 4, mom = entry.mom, w = res.w, l = 1 - w;
  const eff = picks[w].cards[0].eff;
  const knocked = [0, 0];
  if (eff === 'knock') knocked[l] = 1;
  if (eff === 'absorb') g.marker = Math.max(-L, Math.min(L, g.marker + (w === 0 ? 1 : -1)));
  if (mom.burntActive[0] || mom.burntActive[1]) g.marker = 0; // a burnout has run its clash
  g.burnt = mom.burnNow.map((b) => (b ? 1 : 0));
  g.knocked = knocked;
  g.lastLoser = l;
  // overshoot discards: from hand (the overshooter's choice), then off the top of the deck
  for (let i = 0; i < 2; i++) {
    const o = mom.overshoot[i];
    if (!o) continue;
    const P = g.players[i], nh = Math.min(o, P.hand.length);
    if (nh > 0) {
      const ds = bots[i].discard(view(g, i), nh, R);
      for (const d of ds) { const k = P.hand.findIndex((c) => c.id === d.id); if (k < 0) throw new Error('overshoot discard not in hand'); P.hand.splice(k, 1); P.known.delete(d.id); P.discard.push(d); }
    }
    for (let k = nh; k < o && P.deck.length; k++) P.discard.push(P.deck.pop());
  }
  mom.tieByMarker = !!res.tokenUsed;
  mom.end = g.marker;
  mom.eff = eff;
}

// ---- stagger (Mark, 30 Nov) ---------------------------------------------------------------------
// Win only, after the normal loss. Strike wins: the loser moves the top card of their deck to their stagger
// pile (face down; up to cfg.stagCap). Throw wins: the loser discards their whole stagger pile. Armour wins:
// the winner puts their stagger pile on the bottom of their deck. Stagger cards still count as health.
function staggerAfter(g, picks, res, entry, cfg) {
  const w = res.w, l = 1 - w, W = g.players[w], L = g.players[l], t = picks[w].type;
  const cap = cfg.stagCap ?? Infinity, mode = cfg.stagMode || 'bonus';
  const s = { build: 0, cash: 0, clear: 0, who: null };
  if (mode === 'bonus') {
    // 30 Nov: Strike builds 1, Throw cashes, Armour recovers the winner's pile
    if (t === 'P' && L.stag.length < cap && L.deck.length) { L.stag.push(L.deck.pop()); s.build = 1; s.who = l; }
    if (t === 'B' && L.stag.length) { s.cash = L.stag.length; s.who = l; L.discard.push(...L.stag); L.stag = []; }
    if (t === 'G' && W.stag.length) { s.clear = W.stag.length; s.who = w; W.deck.unshift(...W.stag); W.stag = []; }
  } else if (mode === 'grey') {
    // 1 Dec, build / cash / recover: Strike's +x already went to the pile (in the loss step); Throw cashes; Armour recovers
    if (t === 'P') { s.build = entry.greyBuilt || 0; s.who = l; }
    if (t === 'B' && L.stag.length) { s.cash = L.stag.length; s.who = l; L.discard.push(...L.stag); L.stag = []; }
    if (t === 'G' && W.stag.length) { s.clear = W.stag.length; s.who = w; W.deck.unshift(...W.stag); W.stag = []; }
  } else if (mode === 'combo') {
    // 1 Dec, combo: Strike wins also move +x cards to the loser's pile; Throw wins cash it;
    // whoever wins a clash puts their own pile back under their deck (they've broken out)
    if (W.stag.length) { s.clear = W.stag.length; s.clearer = w; W.deck.unshift(...W.stag); W.stag = []; }
    if (t === 'P') { const k = Math.min(picks[w].x, L.deck.length, cap - L.stag.length); for (let j = 0; j < k; j++) L.stag.push(L.deck.pop()); s.build = Math.max(0, k); s.who = l; }
    if (t === 'B' && L.stag.length) { s.cash = L.stag.length; s.who = l; L.discard.push(...L.stag); L.stag = []; }
  }
  s.after = g.players.map((p) => p.stag.length);
  entry.stag = s;
}

// ---- meter buffs (4 Dec, evening): --meter all ------------------------------------------------------
// Costs on reveal (Suplex discount and Bulwark's pay-2 on the meter at the reveal; the player picks the cards, which
// go to the discard; the shortfall is removed from hand, then deck, then discard). Then buffs read the meter after
// paying: speed buffs, Parry (exact ties; both or neither -> the token, which passes), count effects, Brace (the hit
// 1 fewer, minimum 0), Haymaker (Strike wins push 2), Clinch (Throw wins cash +1). Both played cards then join their
// meters (cap; the oldest to the discard). Meter isn't health. Buff life is logged per meter card (p.mlog).
function removeN(g, i, n, bots, R) {
  const P = g.players[i], nh = Math.min(n, P.hand.length);
  if (nh > 0) {
    const ds = bots[i].discard(view(g, i), nh, R);
    if (ds.length !== nh) throw new Error('bad discard count');
    for (const d of ds) { const k = P.hand.findIndex((c) => c.id === d.id); if (k < 0) throw new Error('discard not in hand'); P.hand.splice(k, 1); P.known.delete(d.id); P.discard.push(d); }
  }
  let k = nh;
  for (; k < n && (P.deck.length || P.recyc.length); k++) P.discard.push(P.deck.length ? P.deck.pop() : P.recyc.pop());
  return k;
}
const fire = (g, k, n = 1) => { g.fired[k] = (g.fired[k] || 0) + n; };
function meterLeave(g, P, c, how) {
  const e = P.minfo.get(c.id);
  if (!e) return;
  P.minfo.delete(c.id);
  // active clashes: spent on reveal in round r -> not active that round; pushed out after round r -> active through r
  const active = how === 'spent' ? g.round - e.in - 1 : g.round - e.in;
  P.mlog.push({ name: c.name, buff: hasBuff(c), active, how });
}
export function closeMeters(g) {
  if (!g.cfg.meterAll) return;
  for (const P of g.players) for (const c of P.charge) meterLeave(g, P, c, 'end');
}
function resolveMeterAll(g, bots, picks, entry, R, cfg) {
  const P = g.players, cards = picks.map((m) => (m.cards ? m.cards[0] : m)), cap = cfg.meterCap ?? 3;
  const arm = cfg.zb || null, mk0 = g.marker, side = (i) => (i === 0 ? mk0 : -mk0); // zones read at the reveal
  P.forEach((p, i) => { p.hand = p.hand.filter((c) => c.id !== cards[i].id); p.known.delete(cards[i].id); p.minfo ||= new Map(); p.mlog ||= []; });
  entry.meterBefore = P.map((p) => p.charge.length);
  entry.meterCards = P.map((p) => p.charge.slice());
  entry.cost = [0, 0]; entry.paidMeter = [0, 0]; entry.paidHealth = [0, 0];
  // 1. costs
  for (let i = 0; i < 2; i++) {
    const p = P[i], printed = cards[i].cost || 0;
    if (!printed) continue;
    const c = effCost(cards[i], p.charge);
    if (c < printed) fire(g, 'suplex');
    // v2.1 Grip: count uses, and uses that saved a card from hand (the shortfall without Grip minus with it)
    let rawShort = null;
    if (cards[i].marks && buffsOf(p.charge).has('Grip') && cards[i].marks.some((m) => m !== 'W')) { fire(g, 'grip'); rawShort = payMarks(p.charge, cards[i].marks, cards[i], p.hand).short; }
    const pk = bots[i].pay ? bots[i].pay(view(g, i), c, cards[i], R) : payPick(p.charge, c, cards[i], p.hand);
    for (const x of pk.paid) {
      const k = p.charge.findIndex((m) => m.id === x.id);
      if (k < 0) throw new Error('paid card not in meter');
      p.charge.splice(k, 1); p.recyc.push(x); meterLeave(g, p, x, 'spent');
      if (buffName(x) === 'Bulwark' && !x.plain && c >= 2) fire(g, 'bulwark2');
    }
    const short = pk.short;
    if (rawShort != null && rawShort > short) fire(g, 'gripSaved', rawShort - short);
    if (short) removeN(g, i, short, bots, R);
    entry.cost[i] = c; entry.paidMeter[i] = pk.paid.length; entry.paidHealth[i] = short;
  }
  // 2. the clash, on the buffs left after paying
  const bf = P.map((p) => buffsOf(p.charge));
  // positional buffs: per player, each distinct zone buff in meter after paying, and whether it's in its zone
  if (arm) for (let i = 0; i < 2; i++) for (const b of bf[i]) if (ZONE_OF[b]) { fire(g, 'in_' + b); if (zoneDist(b, side(i)) === 0) fire(g, 'live_' + b); }
  // fighters (7 Dec): conditions read after costs — Links in meter, Knockdown (a downed player's Strikes have no type)
  const down = g.down || [false, false], links = P.map((p) => linksIn(p.charge));
  const etype = cards.map((c, i) => (down[i] && c.type === 'P' ? null : c.type));
  const rk = cards.map((c, i) => fxRank({ ...c, rank: buffRank(c, bf[i]) }, links[i]));
  cards.forEach((c, i) => { if (!c.fx && rk[i] !== c.rank) fire(g, c.name === 'Straight' ? 'jabSpeed' : 'straightSpeed'); });
  let w, tokenUsed = false, parry = false;
  if (!etype[0] || !etype[1]) { w = fxWinner(etype[0], etype[1], rk[0], rk[1]); if (w === -1) { w = g.token; tokenUsed = true; g.token = 1 - g.token; } }
  else if (cards[0].type !== cards[1].type) w = BEATS[cards[0].type] === cards[1].type ? 0 : 1;
  else if (rk[0] !== rk[1]) {
    w = rk[0] < rk[1] ? 0 : 1;
    if ((cards[0].rank < cards[1].rank ? 0 : cards[0].rank > cards[1].rank ? 1 : -1) !== w) fire(g, 'speedFlip'); // a speed buff changed the result
  } else {
    const pa = bf.map((b) => b.has('Parry'));
    if (pa[0] !== pa[1]) { w = pa[0] ? 0 : 1; parry = true; fire(g, 'parry'); if (w !== g.token) fire(g, 'parryFlip'); }
    else { w = g.token; tokenUsed = true; g.token = 1 - g.token; }
  }
  const l = 1 - w, Wc = cards[w], Lc = cards[l];
  // 3. the hit: +x, count effects, Brace
  const fxb = fxBonus(Wc, links[w], down[l]);
  const bonus = countBonus(Wc, P[w].charge, Lc) + fxb;
  let hit = Wc.x + bonus;
  if (bonus - fxb && !Wc.plain) fire(g, Wc.name === 'Rush' ? 'rush' : Wc.name === 'Command Grab' ? 'cgrab' : 'counter');
  // v2: Jab's Pressure, the hit +1 (Guard can cancel it). Positional buffs (5 Dec): the size by arm and zone.
  if (bf[w].has('Pressure')) { const k = zoneMult(arm, 'Pressure', side(w)); if (k) { hit += k; fire(g, 'pressure'); if (arm) fire(g, 'pressure@' + zoneName(side(w)) + k); } }
  const gk = bf[l].has('Brace') ? zoneMult(arm, 'Brace', side(l)) : 0;
  const braced = gk > 0 && hit > 0;
  if (braced) { const cut = Math.min(gk, hit); hit -= cut; fire(g, 'brace'); if (arm) fire(g, 'brace@' + zoneName(side(l)) + gk); }
  // combos: the count on each played finisher (win or lose), for the stats
  entry.combo = cards.map((c, i) => (!c.plain && (c.count || ((c.name === 'Rush' || c.name === 'Command Grab') && !('buff' in c))) ? { name: c.name, n: countBonus(c, P[i].charge, null), won: i === w } : null));
  const took = removeN(g, l, hit, bots, R);
  // 4. the wall
  entry.pushN = Wc.type === 'P' && bf[w].has('Haymaker') ? 2 : 1;
  entry.cashPlus = Wc.type === 'B' && bf[w].has('Clinch') ? zoneMult(arm, 'Clinch', side(w)) : 0;
  if (entry.pushN === 2) fire(g, 'haymakerPush');
  if (entry.cashPlus) { fire(g, 'clinchCash'); if (arm) fire(g, 'clinch@' + zoneName(side(w)) + entry.cashPlus); }
  const res = { w, tokenUsed, parry, dmg: w === 0 ? [0, hit] : [hit, 0], heal: [0, 0], hit, bonus, braced };
  entry.res = res; entry.dmg = took;
  if (cfg.noTrack) {
    // arm C (5 Dec): no track. A Throw win removes +1 (Grip: +1 more); not part of the hit, so Guard doesn't cut it.
    // arm N (6 Dec): no track and no type bonus; only Grip's +1 on a Throw win.
    const hurt = [0, 0];
    if (Wc.type === 'B') { hurt[l] = (arm === 'C' ? 1 : 0) + entry.cashPlus; if (hurt[l]) removeN(g, l, hurt[l], bots, R); }
    entry.wall = { cash: hurt[l], splat: null, self: false, hurt, after: 0, flat: true };
  } else wallAfter(g, picks, res, entry, cfg, bots, R);
  // after-clash effects (fighters): a casher discards its owner's Links, win or lose (to the discard: still health)
  entry.cashDisc = [0, 0];
  cards.forEach((c, i) => {
    if (c.plain || c.pay !== 'cash') return;
    const ls = P[i].charge.filter((m) => m.link && !m.plain);
    for (const m of ls) { P[i].charge.splice(P[i].charge.indexOf(m), 1); P[i].recyc.push(m); meterLeave(g, P[i], m, 'spent'); }
    entry.cashDisc[i] = ls.length;
  });
  // 5. both played cards join their meters
  P.forEach((p, i) => {
    p.charge.push(cards[i]); p.minfo.set(cards[i].id, { in: g.round });
    while (p.charge.length > cap) { const o = p.charge.shift(); p.recyc.push(o); meterLeave(g, p, o, 'pushed'); }
  });
  entry.charge = P.map((p) => p.charge.length);
  // Knockdown: a winning Knockdown card knocks the loser down for the next clash, unless they're down now; the old marker clears
  const kd = !!(Wc.kd && !Wc.plain && !down[l]);
  entry.fx = { down: down.slice(), links, etype, kd, w, fxb, hit, ranks: rk, cards };
  g.down = [false, false];
  if (kd) { g.down[l] = true; fire(g, 'knockdown'); }
}

// Piles (4 Dec): a set-up card goes face up to its owner's effects area (one slot; an unused one goes to the discard).
function loadSetup(P, c) { if (P.effect) P.recyc.push(P.effect); P.effect = c; P.setups++; }

// ---- costs and meter (1 Dec, late) ----------------------------------------------------------------
// A costed card is paid on reveal, win or lose: meter first (spent meter is discarded), then the shortfall from
// hand (the player's choice, via bot.discard), then the top of the deck. Meter lives in p.charge (face up).
function payCosts(g, picks, entry, bots, R) {
  const cfg = g.cfg;
  entry.cost = [0, 0]; entry.paidMeter = [0, 0]; entry.paidHealth = [0, 0];
  entry.meterBefore = g.players.map((p) => p.charge.length);
  for (let i = 0; i < 2; i++) {
    const P = g.players[i];
    let c = picks[i].cards.reduce((s, x) => s + (x.cost || 0), 0);
    if (!c) continue;
    // Charge (4 Dec): a loaded Charge takes 2 off this cost, then goes to the discard
    if (cfg.piles && P.effect && P.effect.setup === 'charge') { c = Math.max(0, c - 2); P.recyc.push(P.effect); P.effect = null; P.setupsUsed++; entry.chargeUsed = i; }
    entry.cost[i] = c;
    const m = Math.min(c, P.charge.length);
    for (let k = 0; k < m; k++) (cfg.piles ? P.recyc : P.discard).push(P.charge.shift()); // piles: spent meter to the discard (shortfall is removed)
    let short = c - m;
    const nh = Math.min(short, P.hand.length);
    if (nh > 0) {
      const ds = bots[i].discard(view(g, i), nh, R);
      for (const d of ds) { const k = P.hand.findIndex((h) => h.id === d.id); if (k < 0) throw new Error('cost discard not in hand'); P.hand.splice(k, 1); P.known.delete(d.id); P.discard.push(d); }
    }
    for (let k = nh; k < short && P.deck.length; k++) P.discard.push(P.deck.pop());
    entry.paidMeter[i] = m; entry.paidHealth[i] = short;
  }
}

// ---- wall track (Mark, 1 Dec) -------------------------------------------------------------------
// A shared marker on -L..+L (cfg.wallTrack, default 2 = 5 spaces); g.marker + = towards player 1's wall.
// Only the winner moves it, after the normal loss: Strike win, 1 towards the loser's wall; Armour win, 1 towards
// the winner's own wall; Throw win, the loser discards 1 more per step the marker is from the centre (either side),
// then it returns to the centre. cfg.wallCash 'owner': a Throw cashes only when the marker is on the loser's side.
// Pushed off your end: you take +1 (from hand, then the deck), and the marker stays at the end.
function wallAfter(g, picks, res, entry, cfg, bots, R) {
  const L = cfg.wallTrack || 2, w = res.w, l = 1 - w, t = picks[w].type;
  const toward = (i) => (i === 1 ? 1 : -1); // direction of player i's wall
  const hurt = [0, 0];
  const s = { cash: 0, splat: null, self: false };
  const push = (dir) => {
    const m = g.marker + dir;
    if (m > L) { hurt[1]++; s.splat = 1; g.marker = L; } else if (m < -L) { hurt[0]++; s.splat = 0; g.marker = -L; } else g.marker = m;
  };
  // meter buffs (4 Dec): Haymaker in meter — a Strike win pushes 2 (one splat at most); Clinch — a Throw win cashes +1
  if (t === 'P') push((entry.pushN || 1) * toward(l));
  if (t === 'G') { push(toward(w)); if (s.splat === w) s.self = true; }
  if (t === 'B') {
    const onLoser = Math.sign(g.marker) === toward(l);
    const cash = (cfg.wallCash === 'owner' ? (onLoser ? Math.abs(g.marker) : 0) : Math.abs(g.marker)) + (entry.cashPlus || 0);
    if (cash) { hurt[l] += cash; s.cash = cash; g.marker = 0; } else if (cfg.wallCash !== 'owner') g.marker = 0;
  }
  for (let i = 0; i < 2; i++) {
    const o = hurt[i]; if (!o) continue;
    if (cfg.meterAll) { removeN(g, i, o, bots, R); continue; } // deck, then the discard (piles)
    const P = g.players[i], nh = Math.min(o, P.hand.length);
    if (nh > 0) {
      const ds = bots[i].discard(view(g, i), nh, R);
      for (const d of ds) { const k = P.hand.findIndex((c) => c.id === d.id); if (k < 0) throw new Error('wall discard not in hand'); P.hand.splice(k, 1); P.known.delete(d.id); P.discard.push(d); }
    }
    for (let k = nh; k < o && P.deck.length; k++) P.discard.push(P.deck.pop());
  }
  s.hurt = hurt; s.after = g.marker;
  entry.wall = s;
}
