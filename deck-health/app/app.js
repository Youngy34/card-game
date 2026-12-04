// Guardbreakers Branch B playtest page: the UI. Rules and bots are in core.js.
import { TYPES, TYPE_NAME, DEFAULTS, TESTED, RULES_ID, RULES_ID_BUFFS, RULES_IDS, FIGHTERS, LEVELS, METER_FROM, WEIGHTS, decklist, deckSize, newGame, pick, discard, owed, nextRound, toAct, botAct, makeBot, rng, notes, playBots, health, cashAt, costNow, meterLoser, meterArmour, meterOwed, payMeter, validPayment, payPick, buffsOf, BUFF_INFO, BUFF_SLOTS, marksText } from './core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => (100 * x).toFixed(1) + '%';
const LS = {
  get(k, d) { try { const v = localStorage.getItem('gbB.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  put(k, v) { try { localStorage.setItem('gbB.' + k, JSON.stringify(v)); } catch { /* fine */ } },
};
// Settings from before the wall track (29 Nov) carry keys that no longer exist; keep only today's. Settings saved
// before 2 Dec have no meter keys, so they get the defaults (costed cards on).
const CHOICES = { hand: [4, 5, 6], track: [2, 3], cashPer: [1, 2], splat: [0, 1, 2], buffs: [true, false], costed: [true, false], meter: Object.keys(METER_FROM), meterCap: [2, 3, 4], deckSize: [27, 30] };
const clean = (s) => { const o = { ...DEFAULTS }; for (const k of Object.keys(DEFAULTS)) if (s && typeof s[k] === typeof DEFAULTS[k] && (!CHOICES[k] || CHOICES[k].includes(s[k]))) o[k] = s[k]; return o; };

// ---- app state ---------------------------------------------------------------------------------
const TABS = [['play', 'Play'], ['rules', 'Rules'], ['decks', 'Decks'], ['lab', 'Lab'], ['log', 'Playtest log'], ['settings', 'Settings']];
const U = {
  tab: TABS.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'play',
  prefs: { mode: 'ai', level: 'hard', sides: ['even', 'even'], notes: true, ...LS.get('prefs', {}) },
  settings: clean(LS.get('settings3', {})),
  m: null, marked: new Set(), cover: null, toast: null,
  games: LS.get('games', []), backend: 'connecting', db: null,
  lab: { a: 'hard', b: 'medium', fa: 'even', fb: 'even', n: 100, running: false, done: 0, res: null },
  logConfirm: null, watchSpeed: 900, meterOpen: [false, false], mpay: null, // mpay: meter cards chosen to pay a cost (buffs rules)
};
let toastTimer = null;
function toast(t) { U.toast = t; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { U.toast = null; render(); }, 2400); }

// ---- saving: the page's database when it has one, this browser otherwise --------------------------
async function connect() {
  let db = null;
  try { db = await globalThis.claude?.use?.('db'); } catch { db = null; }
  if (!db) { U.backend = LS.get('ok', true) ? 'local' : 'none'; render(); return; }
  U.db = db; U.backend = 'db'; render();
  try {
    db.collection('games').orderBy('finishedAt', 'desc').limit(500).onSnapshot((snap) => {
      U.games = snap.docs.map((d) => d.data()); render();
    }, () => { U.backend = 'local'; render(); });
    db.doc('settings/wall').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : null;
      if (d && d.settings) { U.settings = clean(d.settings); render(); }
    }, () => {});
  } catch { U.backend = 'local'; render(); }
}
async function saveGame(rec) {
  if (U.backend === 'db') { try { await U.db.collection('games').doc(rec.id).set(rec); return; } catch { toast("Couldn't save to the page; kept in this browser"); } }
  U.games = [rec, ...U.games].slice(0, 300); LS.put('games', U.games);
}
async function deleteGame(id) {
  if (U.backend === 'db') { try { await U.db.doc('games/' + id).delete(); return; } catch { toast("Couldn't delete"); return; } }
  U.games = U.games.filter((g) => g.id !== id); LS.put('games', U.games); render();
}
async function saveSettings(s) {
  U.settings = clean(s); LS.put('settings3', U.settings);
  if (U.backend === 'db') { try { await U.db.doc('settings/wall').set({ settings: U.settings, updatedAt: Date.now() }); } catch { toast('Saved in this browser only'); } }
}

// ---- a match -------------------------------------------------------------------------------------
function startMatch() {
  const p = U.prefs, mode = p.mode;
  const humans = mode === 'ai' ? [true, false] : mode === 'hot' ? [true, true] : [false, false];
  const levels = mode === 'ai' ? [null, p.level] : mode === 'hot' ? [null, null] : [p.level, p.watchB || p.level];
  const names = mode === 'ai' ? ['You', `Partner (${LEVELS[p.level].name})`] : mode === 'hot' ? ['Player 1', 'Player 2'] : [`${LEVELS[levels[0]].name} A`, `${LEVELS[levels[1]].name} B`];
  const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const G = newGame({ fighters: p.sides, names, settings: U.settings, seed });
  U.m = { G, mode, humans, levels, bots: levels.map((l) => (l ? makeBot(l) : null)), R: rng(seed ^ 0x5bd1e995), id: `g-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, started: Date.now(), persp: 0, saved: false, timer: null };
  U.marked = new Set(); U.cover = mode === 'hot' ? { to: 0, why: 'pick' } : null;
  advance();
}
// Let the bots act until a person has to, or the round is over.
function advance() {
  const m = U.m; if (!m) return;
  const G = m.G;
  let guard = 0;
  while (guard++ < 50 && G.phase !== 'over' && G.phase !== 'done') {
    const who = toAct(G);
    const bots = who.filter((i) => !m.humans[i]);
    if (!bots.length) break;
    for (const i of bots) botAct(G, i, m.bots[i], m.R);
  }
  if (G.phase === 'over') U.cover = null; // nothing left to hide once the game is over
  if (G.phase === 'over' && !m.saved) { m.saved = true; saveGame(record(m)); }
  // hot-seat: show a hand only to the player who acts
  if (m.mode === 'hot' && G.phase !== 'over' && G.phase !== 'done') {
    const who = toAct(G).filter((i) => m.humans[i]);
    if (who.length && !who.includes(m.persp)) U.cover = { to: who[0], why: G.phase };
  }
  if (m.mode === 'watch' && G.phase !== 'over') { clearTimeout(m.timer); m.timer = setTimeout(() => { if (U.m === m && G.phase === 'done') { nextRound(G); advance(); } }, U.watchSpeed); }
  render();
}
const cashesOf = (G) => [0, 1].map((i) => G.rounds.filter((r) => r.wall.cash && r.w === i).length);
const splatsOn = (G) => [0, 1].map((i) => G.rounds.filter((r) => r.wall.splat === i).length);
const sum2 = (G, f) => [0, 1].map((i) => G.rounds.reduce((s, r) => s + f(r, i), 0));
function record(m) {
  if (m.G.cfg.buffs) return recordBuffs(m);
  const G = m.G, cost = !!G.cfg.costed;
  return {
    id: m.id, rules: G.rules, startedAt: m.started, finishedAt: Date.now(), mode: m.mode, levels: m.levels, humans: m.humans,
    names: G.players.map((p) => p.name), fighters: G.players.map((p) => p.fighter), settings: G.cfg, seed: G.seed,
    winner: G.winner, rounds: G.round, end: G.outReason, concede: !!m.conceded,
    cashes: cashesOf(G), splats: splatsOn(G), deckEnd: G.players.map((p) => p.deck.length),
    // costed rules (2 Dec): per player, costed plays, cost paid from meter and from health, meter built from losses and
    // from Armour, cards wasted at the cap, meter left at the end; bothOut: decided by the both-out rule
    ...(cost ? {
      bothOut: !!G.bothOut,
      meter: { costed: sum2(G, (r, i) => (r.cost[i] ? 1 : 0)), paidMeter: sum2(G, (r, i) => r.paidMeter[i]), paidHealth: sum2(G, (r, i) => r.costHand[i] + r.costDeck[i]),
        fromLoss: sum2(G, (r, i) => (r.meterLoser === i ? 1 : 0)), fromArmour: sum2(G, (r, i) => (r.absorb?.player === i ? 1 : 0)), wasted: sum2(G, (r, i) => (r.meterWasted === i ? 1 : 0)), end: G.players.map((p) => p.meter.length) },
    } : {}),
    // log: picks as type+speed+x (+cN for a cost); w winner; mk marker before → after (+ = towards player 2's wall); c cash; sp splat (player); lost [p1, p2]
    // costed rules: co cost [p1, p2]; pm paid from meter; ph paid from health (hand + deck); ml loser's card to meter (player);
    // mw loser's card wasted at the cap (player); ma Armour absorb (player); me meter after the clash
    log: G.rounds.map((r) => ({ r: r.round, p: r.picks.map((c) => `${c.type}${c.speed}+${c.x}${c.cost ? 'c' + c.cost : ''}`), w: r.w, why: r.why, mk: [r.markerStart, r.markerEnd], c: r.wall.cash, sp: r.wall.splat, lost: r.lost, deck: r.deckEnd,
      ...(cost ? { co: r.cost, pm: r.paidMeter, ph: [0, 1].map((i) => r.costHand[i] + r.costDeck[i]), ml: r.meterLoser, mw: r.meterWasted, ma: r.absorb ? r.absorb.player : null, me: r.meterEnd } : {}) })),
  };
}

// Buffs rules record (rules id meter-buffs-4dec). Per player: Supers, costed and finisher plays, marks paid from meter
// and from hand, buffs fired (pressure / guard / grip, by the player whose buff fired). Per round: picks as
// name; w; hit with its parts (n count, pr Pressure, gd Guard, gp Grip); mp meter cards paid; hp paid from hand; me meter
// after (names, oldest first); lost removed [p1, p2]; deck health after drawing.
function recordBuffs(m) {
  const G = m.G;
  return {
    id: m.id, rules: G.rules, startedAt: m.started, finishedAt: Date.now(), mode: m.mode, levels: m.levels, humans: m.humans,
    names: G.players.map((p) => p.name), fighters: G.players.map((p) => p.fighter), settings: G.cfg, seed: G.seed,
    winner: G.winner, rounds: G.round, end: G.outReason, concede: !!m.conceded, bothOut: !!G.bothOut,
    cashes: cashesOf(G), splats: splatsOn(G), deckEnd: G.players.map((p) => p.deck.length + p.discard.length),
    buffs: { supers: sum2(G, (r, i) => (r.cost[i] >= 3 ? 1 : 0)), costed: sum2(G, (r, i) => (r.cost[i] ? 1 : 0)), finishers: sum2(G, (r, i) => (r.picks[i].count ? 1 : 0)),
      paidMeter: sum2(G, (r, i) => r.meterPaid[i].length), paidHand: sum2(G, (r, i) => r.costHand[i] + r.costDeck[i]),
      pressure: sum2(G, (r, i) => (r.w === i ? r.pressure : 0)), guard: sum2(G, (r, i) => (r.w !== i ? r.guard : 0)), grip: sum2(G, (r, i) => (r.w === i ? r.grip : 0)) },
    log: G.rounds.map((r) => ({ r: r.round, p: r.picks.map((c) => c.name), w: r.w, why: r.why, hit: r.hit, n: r.count, pr: r.pressure, gd: r.guard, gp: r.grip,
      mk: [r.markerStart, r.markerEnd], c: r.wall.cash, sp: r.wall.splat, mp: r.meterPaid.map((x) => x.map((c) => c.name)), hp: [0, 1].map((i) => r.costHand[i] + r.costDeck[i]),
      me: r.meterEndCards.map((x) => x.map((c) => c.name)), lost: r.lost, deck: r.deckEnd })),
  };
}

// ---- views: cards ---------------------------------------------------------------------------------
// Buffs rules (4 Dec): cost marks (a coloured mark: a meter card of that type; white: any) and the card's effect.
const marksHtml = (marks) => marks.map((m) => (m === 'W' ? '<span class="mark w" title="Any meter card">Any</span>' : `<span class="mark" data-t="${m}" title="A ${TYPE_NAME[m]} from your meter">${TYPE_NAME[m].slice(0, 1)}</span>`)).join('');
const BUFF_SHORT = { pressure: 'your wins hit +1', grip: 'your Throw wins cash +1', guard: 'hits on you −1' };
const effectText = (c) => (c.buff ? `In meter, ${BUFF_INFO[c.buff].name}: ${BUFF_SHORT[c.buff]}` : c.count ? `+1 for each ${TYPE_NAME[c.count]} in your meter` : '');
function cardFace(c, { button = false, cls = '', act = '', disabled = false } = {}) {
  const tag = button ? 'button' : 'div';
  if (c.marks !== undefined) {
    const a = button ? ` data-act="${act}" data-id="${c.id}"${disabled ? ' disabled' : ''} aria-label="${esc(`${c.name}: ${TYPE_NAME[c.type]}, speed ${c.speed}, +${c.x}${c.marks ? `, costs ${marksText(c.marks)}` : ''}${effectText(c) ? `. ${effectText(c)}` : ''}`)}"` : '';
    return `<${tag} class="card ${cls}${c.cost ? ' costed' : ''}${c.buff ? ' buffcard' : ''}" data-t="${c.type}"${a}>
    <div class="card-band"><span>${TYPE_NAME[c.type]}</span><span>${c.weight}</span></div>
    <div class="card-name${!c.name.includes(' ') && c.name.length >= 10 ? ' long' : ''}">${esc(c.name)}</div>
    ${c.marks ? `<div class="marks" aria-hidden="true"><i>Cost</i>${marksHtml(c.marks)}</div>` : ''}
    ${effectText(c) ? `<div class="effect${c.buff ? ' buff' : ''}">${esc(effectText(c))}</div>` : ''}
    <div class="card-stats"><div class="stat speed"><i>Speed</i><b>${c.speed}</b></div><div class="stat"><i>Hit</i><b>+${c.x}</b></div></div>
  </${tag}>`;
  }
  const a = button ? ` data-act="${act}" data-id="${c.id}"${disabled ? ' disabled' : ''} aria-label="${esc(`${c.name}: ${TYPE_NAME[c.type]}, speed ${c.speed}, +${c.x}${c.cost ? `, cost ${c.cost}` : ''}`)}"` : '';
  return `<${tag} class="card ${cls}${c.cost ? ' costed' : ''}" data-t="${c.type}"${a}>
    <div class="card-band"><span>${TYPE_NAME[c.type]}</span><span>${c.weight}</span></div>
    <div class="card-name">${esc(c.name)}</div>
    ${c.cost ? `<div class="cost-badge" title="Costs ${c.cost}: meter first, then health"><i>Cost</i><b>${c.cost}</b></div>` : ''}
    <div class="card-stats"><div class="stat speed"><i>Speed</i><b>${c.speed}</b></div><div class="stat"><i>Hit</i><b>+${c.x}</b></div></div>
  </${tag}>`;
}
const back = (label = 'GB') => `<div class="card card-back"><span>${label}</span></div>`;
const mini = (c) => `<span class="mini" data-t="${c.type}"><span>${esc(c.name)}</span><b>${c.speed} · +${c.x}</b>${c.marks ? `<span class="marks small-marks">${marksHtml(c.marks)}</span>` : c.cost ? `<em class="mini-cost" title="Cost ${c.cost}">${c.cost}</em>` : ''}${c.buff ? `<em class="mini-buff" title="${esc(BUFF_INFO[c.buff].text)}">${BUFF_INFO[c.buff].name}</em>` : ''}</span>`;

// ---- views: the track ------------------------------------------------------------------------------
// From persp's side: left is your wall, right is theirs. pos + = towards their wall.
const sideOf = (m, persp) => (persp === 0 ? m : -m);
function trackView(G, persp) {
  const cfg = G.cfg, L = cfg.track, P = G.players, op = P[1 - persp];
  const pos = sideOf(G.marker, persp);
  const c = G.cur, settled = c && c.picks && (G.phase === 'done' || G.phase === 'discard' || G.phase === 'over');
  const was = settled && c.markerStart !== G.marker ? sideOf(c.markerStart, persp) : null; // where it was before this clash
  const splat = settled ? c.wall.splat : null;
  const cells = [];
  for (let k = -L; k <= L; k++) {
    const v = Math.abs(k) * cfg.cashPer, here = k === pos, ghost = was !== null && k === was && !here;
    const side = k < 0 ? 'mine' : k > 0 ? 'theirs' : 'centre';
    cells.push(`<div class="cell ${side}${here ? ' here' : ''}${ghost ? ' was' : ''}" aria-label="${k === 0 ? 'Centre' : `${Math.abs(k)} towards ${k < 0 ? 'your' : 'their'} wall`}: a Throw cashes ${v}${here ? ' (the marker is here)' : ''}">
      <span class="cv">${v}</span>${here ? '<span class="mk" aria-hidden="true"></span>' : ''}${ghost ? '<span class="mk ghost" aria-hidden="true"></span>' : ''}</div>`);
  }
  const mySplat = splat === persp, theirSplat = splat === 1 - persp;
  const cash = cashAt(G.marker, cfg);
  const where = pos === 0 ? 'Centre' : `${Math.abs(pos)} towards ${pos < 0 ? 'your' : esc(op.name) + "'s"} wall`;
  const myName = P[persp].name === 'You' ? 'Your wall' : `${esc(P[persp].name)}'s wall`, opName = P[persp].name === 'You' ? 'Their wall' : `${esc(op.name)}'s wall`;
  return `<section class="track" aria-label="The wall track">
    <div class="track-row">
      <div class="wall mine${mySplat ? ' hit' : ''}"><span>${myName}</span>${mySplat ? '<b>Splat</b>' : ''}</div>
      <div class="cells" style="--n:${2 * L + 1}">${cells.join('')}</div>
      <div class="wall theirs${theirSplat ? ' hit' : ''}"><span>${opName}</span>${theirSplat ? '<b>Splat</b>' : ''}</div>
    </div>
    <div class="track-foot"><span><b>Marker:</b> ${where}</span><span><b>A Throw win cashes</b> ${cash}</span></div>
  </section>`;
}

// ---- views: the table ------------------------------------------------------------------------------
// The meter: count / cap with pips; tap (or hover) shows its cards, face up.
function meterView(G, i) {
  const p = G.players[i], cap = G.cfg.meterCap, n = p.meter.length;
  const names = p.meter.map((c) => c.name).join(', ');
  const pips = Array.from({ length: cap }, (_, k) => `<span class="pip${k < n ? ' on' : ''}"></span>`).join('');
  return `<button class="meter${n >= cap ? ' full' : ''}" data-act="meter" data-i="${i}" aria-expanded="${U.meterOpen[i]}" title="${esc(n ? `Meter: ${names}` : 'Meter: empty')}" aria-label="${esc(`${p.name}'s meter: ${n} of ${cap}${n ? ` (${names})` : ''}`)}">
    <span class="meter-lab">Meter</span><span class="pips" aria-hidden="true">${pips}</span><span class="meter-num">${n}<small>/${cap}</small></span></button>`;
}
// Buffs rules: the meter, always face up: three slots, oldest first, and the buffs active now.
function meterRow(G, i) {
  const p = G.players[i], bf = [...buffsOf(p.meter)];
  const slots = [0, 1, 2].map((k) => (p.meter[k] ? mini(p.meter[k]) : '<span class="mini empty">empty</span>')).join('');
  return `<div class="meter-row" aria-label="${esc(p.name)}'s meter, oldest first"><span class="meter-lab">Meter</span><div class="meter-slots">${slots}</div>
    <span class="buffs-on">${bf.length ? bf.map((b) => `<span class="chip buff" title="${esc(BUFF_INFO[b].text)}">${BUFF_INFO[b].name}</span>`).join('') : '<span class="muted small">no buffs</span>'}</span></div>`;
}
function hud(G, i, persp) {
  const p = G.players[i], cfg = G.cfg, start = deckSize(cfg) - cfg.hand;
  if (cfg.buffs) {
    const flags = [], hp = health(G, i), pos = sideOf(G.marker, i);
    if (G.token === i) flags.push('<span class="flag tok">Advantage token</span>');
    if (pos === -cfg.track && cfg.splat) flags.push('<span class="flag wallf">Cornered</span>');
    if (hp <= 3) flags.push('<span class="flag lethal">Low</span>');
    const w = Math.max(0, Math.min(100, (100 * hp) / start));
    return `<section class="hud" aria-label="${esc(p.name)}">
    <div class="hud-head"><span class="hud-name">${esc(p.name)}</span><div class="hud-flags">${flags.join('')}</div></div>
    <div class="lifebar"><div class="hp" aria-hidden="true"><div class="hp-fill${hp <= 3 ? ' low' : ''}" style="width:${w}%"></div></div><div class="hp-num">${hp < 0 ? 'Out' : hp}<small> / ${start}<span class="hp-word"> health${G.phase === 'done' ? ' after drawing' : ''}</span></small></div></div>
    ${meterRow(G, i)}
    <div class="hud-row"><span class="count">Hand <b>${p.hand.length}</b></span><span class="count">Deck <b>${p.deck.length}</b></span><span class="count" title="Still health: shuffled in when the deck runs out">Discard <b>${p.discard.length}</b></span><span class="count" title="Gone for good">Removed <b>${p.removed.length}</b></span></div>
  </section>`;
  }
  const flags = [], hp = health(G, i), pos = sideOf(G.marker, i);
  if (G.token === i) flags.push('<span class="flag tok">Advantage token</span>');
  if (pos === -cfg.track && cfg.splat) flags.push('<span class="flag wallf">Cornered</span>');
  if (hp <= 3) flags.push('<span class="flag lethal">Low</span>');
  const w = Math.max(0, Math.min(100, (100 * hp) / start));
  return `<section class="hud" aria-label="${esc(p.name)}">
    <div class="hud-head"><span class="hud-name">${esc(p.name)}</span><span class="hud-who">${esc(FIGHTERS[p.fighter].name)}</span><div class="hud-flags">${flags.join('')}</div></div>
    <div class="lifebar${cfg.costed ? ' with-meter' : ''}"><div class="hp" aria-hidden="true"><div class="hp-fill${hp <= 3 ? ' low' : ''}" style="width:${w}%"></div></div><div class="hp-num">${hp < 0 ? 'Out' : hp}<small> / ${start}<span class="hp-word"> deck${G.phase === 'done' ? ' after drawing' : ''}</span></small></div>${cfg.costed ? meterView(G, i) : ''}</div>
    ${cfg.costed && U.meterOpen[i] ? `<div class="meter-cards">${p.meter.length ? p.meter.map(mini).join('') : '<span class="muted small">Empty.</span>'}<span class="muted small">Face up; not health.</span></div>` : ''}
    <div class="hud-row"><span class="count">Hand <b>${p.hand.length}</b></span><span class="count">Discards <b>${p.discard.length}</b></span></div>
  </section>`;
}
function oppHand(G, i, reveal) {
  const p = G.players[i];
  const cards = p.hand.map((c) => (reveal || p.known.has(c.id) ? cardFace(c, { cls: 'known' }) : back()));
  return `<div class="opp-hand" aria-label="${esc(p.name)}'s hand: ${p.hand.filter((c) => p.known.has(c.id)).length} of ${p.hand.length} seen">${cards.join('')}</div>`;
}
function whyLine(r, G) {
  const W = r.picks[r.w], L = r.picks[1 - r.w];
  if (r.why === 'type') return `${TYPE_NAME[W.type]} beats ${TYPE_NAME[L.type]}`;
  if (r.why === 'speed') return `Same type: speed ${W.speed} beats speed ${L.speed}`;
  return `Exact speed tie: the advantage token decides (it passes to ${esc(G.players[1 - r.w].name)})`;
}
// Names and verbs that read right for 'You' as well as a named player.
const isYou = (G, i) => G.players[i].name === 'You';
const who = (G, i, you, they) => (isYou(G, i) ? you : `${esc(G.players[i].name)} ${they}`);
const poss = (G, i) => (isYou(G, i) ? 'your' : `${esc(G.players[i].name)}'s`);
const their = (G, i) => (isYou(G, i) ? 'your' : 'their');
function wallLine(G, c) {
  const w = c.w, l = 1 - w, t = c.picks[w].type, s = c.wall;
  if (t === 'T') return s.cash ? `The Throw cashes ${s.cash}: ${who(G, l, 'you discard', 'discards')} ${s.cash} more, and the marker goes back to the centre.` : 'The marker was in the centre, so the Throw cashes nothing.';
  const splatTxt = s.splat !== null ? ` It was already at the end, so ${s.self ? who(G, s.splat, 'you back', 'backs') + ` into ${their(G, s.splat)} own wall` : who(G, s.splat, 'you are', 'is') + ' pushed into the wall'}: splat, +${G.cfg.splat}.` : '';
  if (t === 'S') return `The Strike pushes the marker 1 towards ${poss(G, l)} wall.${splatTxt}`;
  return `The Armour absorbs the hit, but ${who(G, w, 'you give', 'gives')} ground: the marker moves 1 towards ${their(G, w)} own wall.${splatTxt}`;
}
// Cost narration: "Your Rush Combo, cost 3: 2 from meter, 1 from hand (Jab)".
function costLine(G, c, i) {
  if (!c.cost || !c.cost[i]) return '';
  const parts = [];
  if (c.paidMeter[i]) parts.push(`${c.paidMeter[i]} from meter`);
  if (c.costHand[i]) parts.push(`${c.costHand[i]} from hand${c.costPaid[i].length ? ` (${c.costPaid[i].map((x) => esc(x.name)).join(', ')})` : ''}`);
  if (c.costDeck[i]) parts.push(`${c.costDeck[i]} off the top of ${their(G, i)} deck`);
  const Their = isYou(G, i) ? 'Your' : `${esc(G.players[i].name)}'s`;
  const pending = G.phase === 'cost' && c.costPending.includes(i);
  return `<div><b>Cost</b><span>${Their} ${esc(c.picks[i].name)}, cost ${c.cost[i]}: ${parts.join(', ')}${pending ? ' (choosing…)' : ''}.</span></div>`;
}
// Meter gains: the loser's card, Armour absorb.
function meterLines(G, c) {
  const out = [], l = 1 - c.w;
  if (c.meterLoser !== null && c.meterLoser !== undefined) out.push(`${isYou(G, l) ? 'Your' : poss(G, l).replace(/^./, (x) => x.toUpperCase())} ${esc(c.picks[l].name)} goes to ${their(G, l)} meter.`);
  if (c.meterWasted !== null && c.meterWasted !== undefined) out.push(`${isYou(G, l) ? 'Your meter is' : `${esc(G.players[l].name)}'s meter is`} full: ${their(G, l)} ${esc(c.picks[l].name)} is discarded, wasted.`);
  if (c.absorb) out.push(`Armour absorbs: ${their(G, c.absorb.player) === 'your' ? 'your' : 'their'} top discard (${esc(c.absorb.card.name)}) goes to ${their(G, c.absorb.player)} meter.`);
  else if (c.absorbMissed) out.push(c.absorbMissed.why === 'full' ? `Armour absorb: ${who(G, c.absorbMissed.player, 'your meter is', 'has a meter that is')} full, so nothing moves.` : 'Armour absorb: no discards to take.');
  return out.length ? `<div><b>Meter</b><span>${out.join(' ')}</span></div>` : '';
}
function damageLine(G, c, i) {
  const P = G.players[i], name = esc(P.name), lost = c.lost[i], th = their(G, i), they = isYou(G, i) ? 'you' : 'they';
  const bits = [];
  if (i !== c.w) bits.push(`${th} ${esc(c.picks[i].name)} ${c.meterLoser === i ? 'is played (to meter)' : 'is discarded'}`);
  if (c.costHand?.[i] || c.costDeck?.[i]) bits.push(`${c.costHand[i] + c.costDeck[i]} paid in health for ${th} cost`);
  if (c.fromHand[i]) bits.push(`${they} discard ${c.fromHand[i]} from hand${c.discarded[i].length ? ` (${c.discarded[i].map((x) => esc(x.name)).join(', ')})` : ''}`);
  if (c.overflow?.[i]?.length) bits.push(`${c.overflow[i].length} more come off the top of ${th} deck`);
  const txt = bits.length ? bits.join('; ') : 'nothing';
  return `<div><b>${name}</b><span>${txt.charAt(0).toUpperCase() + txt.slice(1)}: ${lost} card${lost === 1 ? '' : 's'} of health.</span></div>`;
}
// Buffs rules narration.
function bCostLine(G, c, i) {
  if (!c.cost || !c.cost[i]) return '';
  const card = c.picks[i], Their = isYou(G, i) ? 'Your' : `${esc(G.players[i].name)}'s`, parts = [];
  if (G.phase === 'meterpay' && c.meterPending.includes(i)) parts.push('choosing which meter cards pay…');
  else {
    if (c.meterPaid[i].length) parts.push(`${c.meterPaid[i].map((x) => esc(x.name)).join(', ')} from meter`);
    if (c.costHand[i]) parts.push(`${c.costHand[i]} from hand${c.costPaid[i].length ? ` (${c.costPaid[i].map((x) => esc(x.name)).join(', ')}, removed)` : G.phase === 'cost' ? ', choosing…' : ''}`);
    if (c.costDeck[i]) parts.push(`${c.costDeck[i]} off the top of ${their(G, i)} deck`);
  }
  const txt = parts.join('; ');
  return `<div><b>Cost</b><span>${Their} ${esc(card.name)} (${esc(marksText(card.marks))}): ${txt}${txt.endsWith('…') ? '' : '.'}</span></div>`;
}
function hitLine(G, c) {
  const W = c.picks[c.w], bits = [`+${W.x} ${esc(W.name)}`];
  if (W.count) bits.push(`+${c.count} for ${c.count === 1 ? 'the' : 'the ' + c.count} ${TYPE_NAME[W.count]}${c.count === 1 ? '' : 's'} in ${their(G, c.w)} meter`);
  if (c.pressure) bits.push('+1 Pressure');
  if (c.guard) bits.push('−1 Guard');
  return `<div><b>Hit</b><span>${bits.join(', ')}: ${c.hit}.</span></div>`;
}
function bDamageLine(G, c, i) {
  const th = their(G, i), they = isYou(G, i) ? 'you' : 'they', bits = [];
  if (c.costHand[i] || c.costDeck[i]) bits.push(`${c.costHand[i] + c.costDeck[i]} for ${th} cost`);
  if (c.fromHand[i]) bits.push(`${they} remove ${c.fromHand[i]} from hand${c.discarded[i].length ? ` (${c.discarded[i].map((x) => esc(x.name)).join(', ')})` : ''}`);
  if (c.overflow?.[i]?.length) bits.push(`${c.overflow[i].length} more off the top of ${th} deck`);
  const txt = bits.length ? bits.join('; ') : 'nothing', lost = c.lost[i];
  return `<div><b>${esc(G.players[i].name)}</b><span>${txt.charAt(0).toUpperCase() + txt.slice(1)}: ${lost} card${lost === 1 ? '' : 's'} removed.</span></div>`;
}
function bMeterLine(G, c) {
  const out = ['Both played cards go to their meters.'];
  for (let i = 0; i < 2; i++) if (c.meterOut[i]) out.push(`${isYou(G, i) ? 'Your' : poss(G, i).replace(/^./, (x) => x.toUpperCase())} ${esc(c.meterOut[i].name)} drops off to ${their(G, i)} discard.`);
  return `<div><b>Meter</b><span>${out.join(' ')}</span></div>`;
}
function meterPayAsk(G, persp) {
  const mo = meterOwed(G, persp), P = G.players[persp];
  if (!U.mpay) U.mpay = new Set(payPick(P.meter, mo.card, P.hand).paid.map((x) => x.id)); // start from the partners' choice
  const chosen = P.meter.filter((x) => U.mpay.has(x.id)), ok = validPayment(mo.marks, P.meter, chosen), short = mo.card.cost - mo.cover;
  const btns = P.meter.map((x) => `<button class="mpay${U.mpay.has(x.id) ? ' on' : ''}" data-act="mpay" data-id="${x.id}" aria-pressed="${U.mpay.has(x.id)}">${mini(x)}</button>`).join('');
  const nm = mo.marks.length;
  return `<div class="ask cost"><h3>Pay from your meter</h3><p>Your ${esc(mo.card.name)} costs ${nm} mark${nm === 1 ? '' : 's'}: ${esc(marksText(mo.marks).replace(/any/g, 'any card'))}. Your meter can pay ${mo.cover} of ${mo.card.cost}: choose which ${mo.cover === 1 ? 'card' : `${mo.cover} cards`}.${short ? ` The other ${short} come${short === 1 ? 's' : ''} from your hand (removed).` : ''} Buff cards you pay with stop working this clash.</p>
    <div class="mpay-row">${btns}</div>
    <div class="actions"><button class="btn" data-act="mpay-go" ${ok ? '' : 'disabled'}>Pay ${chosen.length}/${mo.cover}</button>${ok ? '' : '<span class="muted small">Coloured marks need a card of that type.</span>'}</div></div>`;
}
function clashView(G, persp) {
  const m = U.m, c = G.cur, P = G.players;
  if (G.phase === 'pick') {
    const mine = G.picks[persp];
    const waiting = toAct(G).filter((i) => i !== persp).map((i) => P[i].name);
    return `<section class="clash" aria-live="polite"><div class="clash-cards">${back('?')}<span class="vs">VS</span>${mine ? cardFace(mine, { cls: 'selected' }) : back('?')}</div>
      <div class="outcome"><b>Round ${G.round}</b><span>${mine ? `You've picked. ${waiting.length ? `Waiting for ${esc(waiting.join(', '))}.` : ''}` : m.humans[persp] ? 'Pick a card. Both cards are revealed together.' : 'Picking…'}</span></div></section>`;
  }
  if (!c || !c.picks) return '';
  const w = c.w;
  const face = (i) => cardFace(c.picks[i], { cls: i === w ? 'won' : 'beaten' });
  const B = G.cfg.buffs;
  const narr = B ? [bCostLine(G, c, persp), bCostLine(G, c, 1 - persp)].filter(Boolean) : [costLine(G, c, persp), costLine(G, c, 1 - persp)].filter(Boolean);
  if (B && c.hit !== undefined) narr.push(hitLine(G, c));
  if (c.wall) narr.push(`<div><b>Track</b><span>${B ? wallLine(G, c).replace(/discards? (\d+) more/, (_, n) => `${isYou(G, 1 - c.w) ? 'remove' : 'removes'} ${n} more${c.grip ? (c.wall.cash === 1 ? ' (from Grip)' : ' (1 of them from Grip)') : ''}`) : wallLine(G, c)}</span></div>`);
  if (B && (G.phase === 'done' || G.phase === 'over')) {
    narr.push(bDamageLine(G, c, 1 - w));
    if (c.lost[w]) narr.push(bDamageLine(G, c, w));
    narr.push(bMeterLine(G, c));
  } else if (G.phase === 'done' || G.phase === 'over') {
    narr.push(meterLines(G, c));
    narr.push(damageLine(G, c, 1 - w));
    if (c.lost[w]) narr.push(damageLine(G, c, w));
    narr.push(`<div><b>Back</b><span>${isYou(G, w) ? 'Your' : poss(G, w)} ${esc(c.picks[w].name)} goes back to ${their(G, w)} hand, face up.</span></div>`);
  }
  let ask = '';
  const me = persp, human = m.humans[me];
  if (G.phase === 'meterpay' && c.meterPending.includes(me) && human) {
    ask = meterPayAsk(G, me);
  } else if (B && G.phase === 'cost' && c.costPending.includes(me) && human) {
    const n = c.costHand[me], card = c.picks[me];
    ask = `<div class="ask cost"><h3>Pay ${n} from hand</h3><p>Your ${esc(card.name)} costs ${esc(marksText(card.marks))}: ${c.meterPaid[me].length ? `your meter paid ${c.meterPaid[me].length}` : 'your meter paid none'}. Pick ${n} card${n > 1 ? 's' : ''} from your hand for the rest: any type pays any mark. They're removed.${c.costDeck[me] ? ` ${c.costDeck[me]} more come off the top of your deck.` : ''} The hit comes after.</p>
      <div class="actions"><button class="btn" data-act="discard-go" ${U.marked.size === n ? '' : 'disabled'}>Pay ${U.marked.size}/${n}</button></div></div>`;
  } else if (B && G.phase === 'discard' && c.pending.includes(me) && human) {
    const n = c.fromHand[me], why = me === w ? 'your Armour backed you into your own wall' : `you lost the clash (hit ${c.hit}${c.wall.hurt[me] ? `, plus ${c.wall.hurt[me]} from the ${c.wall.cash ? 'Throw cash' : 'wall splat'}` : ''})`;
    ask = `<div class="ask"><h3>Remove ${n}</h3><p>Pick ${n} card${n > 1 ? 's' : ''} from your hand to remove (gone for good): ${why}.${c.fromDeck[me] ? ` ${c.fromDeck[me]} more come off the top of your deck.` : ''}</p>
      <div class="actions"><button class="btn" data-act="discard-go" ${U.marked.size === n ? '' : 'disabled'}>Remove ${U.marked.size}/${n}</button></div></div>`;
  } else if (G.phase === 'cost' && c.costPending.includes(me) && human) {
    const n = c.costHand[me], card = c.picks[me];
    ask = `<div class="ask cost"><h3>Pay ${n} from hand</h3><p>Your ${esc(card.name)} costs ${c.cost[me]}: ${c.paidMeter[me] ? `your meter paid ${c.paidMeter[me]}` : 'you have no meter'}. Pick ${n} card${n > 1 ? 's' : ''} from your hand to discard (face up) for the rest.${c.costDeck[me] ? ` ${c.costDeck[me]} more come off the top of your deck.` : ''} The clash's loss comes after.</p>
      <div class="actions"><button class="btn" data-act="discard-go" ${U.marked.size === n ? '' : 'disabled'}>Pay ${U.marked.size}/${n}</button></div></div>`;
  } else if (G.phase === 'discard' && c.pending.includes(me) && human) {
    const n = c.fromHand[me], why = me === w ? `your Armour backed you into your own wall` : `you lost the clash (+${c.x}${c.wall.hurt[me] ? `, plus ${c.wall.hurt[me]} from the ${c.wall.cash ? 'Throw cash' : 'wall splat'}` : ''})`;
    ask = `<div class="ask"><h3>Discard ${n}</h3><p>Pick ${n} card${n > 1 ? 's' : ''} from your hand to discard (face up): ${why}.${c.fromDeck[me] ? ` ${c.fromDeck[me]} more come off the top of your deck.` : ''}</p>
      <div class="actions"><button class="btn" data-act="discard-go" ${U.marked.size === n ? '' : 'disabled'}>Discard ${U.marked.size}/${n}</button></div></div>`;
  } else if (G.phase !== 'done' && G.phase !== 'over') {
    const who = toAct(G).map((i) => P[i].name).join(', ');
    ask = `<div class="ask"><p>Waiting for ${esc(who)} to ${G.phase === 'cost' ? 'pay a cost from hand' : G.phase === 'meterpay' ? 'choose which meter cards pay' : B ? 'remove cards' : 'discard'}…</p></div>`;
  }
  const next = G.phase === 'done' && m.mode !== 'watch' ? `<div class="actions"><button class="btn" data-act="next">Next round</button></div>` : '';
  return `<section class="clash" aria-live="polite"><div class="clash-cards">${face(1 - persp)}<span class="vs">VS</span>${face(persp)}</div>
    <div class="outcome"><b>${isYou(G, w) ? 'You win' : `${esc(P[w].name)} wins`} the clash</b><span>${whyLine(c, G)}</span></div><div class="narr">${narr.join('')}</div>${ask}${next}</section>`;
}
function handView(G, persp) {
  const m = U.m, p = G.players[persp], human = m.humans[persp];
  const hide = m.mode === 'hot' && (G.phase === 'done' || U.cover);
  if (hide) return `<section class="hand-wrap"><div class="row"><h3>${esc(p.name)}'s hand</h3><span class="muted small">Hidden while the device is passed.</span></div></section>`;
  const picking = G.phase === 'pick' && human && !G.picks[persp];
  const discarding = human && owed(G, persp) > 0;
  const cards = p.hand.map((c) => {
    if (picking) return `<div>${cardFace(c, { button: true, act: 'pick', cls: p.known.has(c.id) ? 'known' : '' })}</div>`;
    if (discarding) return `<div>${cardFace(c, { button: true, act: 'mark', cls: (U.marked.has(c.id) ? 'marked ' : '') + (G.cfg.buffs ? 'removing ' : '') + (p.known.has(c.id) ? 'known' : '') })}</div>`;
    return `<div>${cardFace(c, { cls: p.known.has(c.id) ? 'known' : '' })}</div>`;
  });
  const missing = TYPES.filter((t) => !p.hand.some((c) => c.type === t)).map((t) => TYPE_NAME[t]);
  // while picking: what each costed card in hand would cost now
  const costTxt = picking && G.cfg.buffs ? [...new Map(p.hand.filter((c) => c.cost).map((c) => [c.name, c])).values()].map((c) => {
    const k = costNow(G, persp, c);
    return `${esc(c.name)}: ${k.health ? `meter pays ${k.meter} of ${k.cost}, ${k.health} from hand` : 'meter pays it all'}`;
  }).join(' · ') : picking && G.cfg.costed ? [...new Map(p.hand.filter((c) => c.cost).map((c) => [c.name, c])).values()].map((c) => {
    const k = costNow(G, persp, c);
    return `${esc(c.name)}: ${k.health ? `${k.health} from health${k.meter ? `, ${k.meter} from meter` : ''}` : 'meter covers it'}`;
  }).join(' · ') : '';
  const seenTxt = G.cfg.buffs ? `${p.hand.length} cards${missing.length ? ` · no ${missing.join(' or ')}` : ''}` : `${p.hand.filter((c) => p.known.has(c.id)).length} seen by the other player${missing.length ? ` · no ${missing.join(' or ')}` : ''}`;
  return `<section class="hand-wrap"><div class="row"><h3>${p.name === 'You' ? 'Your hand' : esc(p.name) + "'s hand"}</h3><span class="muted small">${seenTxt}</span></div>
    ${costTxt ? `<p class="small cost-now"><b>Costs now</b> ${costTxt}</p>` : ''}<div class="hand">${cards.join('')}</div></section>`;
}
function poolView(G, persp) {
  const op = G.players[1 - persp], gone = new Set([...op.discard, ...(op.removed || []), ...op.meter, ...op.hand.filter((c) => op.known.has(c.id))].map((c) => c.id));
  const left = decklist(op.fighter, G.cfg).filter((c) => !gone.has(c.id)), ws = G.cfg.buffs ? BUFF_SLOTS : WEIGHTS(G.cfg);
  const short = { Fast: 'Fast', Mid: 'Mid', Special: 'Spec', Heavy: 'Heavy', Super: 'Super', Light: 'Light', Finisher: 'Fin' };
  const rows = TYPES.map((t) => `<span class="t" data-t="${t}"><span class="tdot"></span>${TYPE_NAME[t]}</span>${ws.map((wt) => `<span class="num">${left.filter((c) => c.type === t && c.weight === wt).length}</span>`).join('')}`);
  return `<div class="panel stack" style="gap:8px"><h3>${esc(op.name)}: unseen cards</h3><p class="muted small">In their deck or hidden hand (${left.length}). Their hidden cards (${op.hand.length - op.hand.filter((c) => op.known.has(c.id)).length}) come from these.${G.cfg.buffs ? ' Their meter, discard and removed cards count as seen; the discard comes back when their deck runs out.' : G.cfg.costed ? ' Meter and discards count as seen.' : ''}</p>
    <div class="pool" style="--cols:${ws.length}"><span class="h">Type</span>${ws.map((wt) => `<span class="h"${wt !== short[wt] ? ` title="${wt}"` : ''}>${short[wt]}</span>`).join('')}${rows.join('')}</div></div>`;
}
function logView(G, persp) {
  const P = G.players;
  if (G.cfg.buffs) {
    const mk = (m) => { const v = sideOf(m, persp); return v === 0 ? '0' : v > 0 ? `+${v}` : `${v}`; };
    const rows = G.rounds.slice().reverse().map((r) => {
      const s = r.wall, tag = s.cash ? ` · cash ${s.cash}` : '', sp = s.splat !== null ? ` · ${esc(P[s.splat].name)} splat` : '';
      const costs = [0, 1].filter((i) => r.cost[i]).map((i) => `${esc(P[i].name)} paid ${r.meterPaid[i].length} from meter${r.costHand[i] + r.costDeck[i] ? `, ${r.costHand[i] + r.costDeck[i]} from hand` : ''}`);
      const fx = [r.count ? `count +${r.count}` : '', r.pressure ? 'Pressure' : '', r.guard ? 'Guard' : '', r.grip ? 'Grip' : ''].filter(Boolean);
      return `<div class="log-row"><b>${r.round}</b><div class="stack" style="gap:3px"><div class="vsline">${mini(r.picks[0])}<span class="muted small">v</span>${mini(r.picks[1])}</div>
        <span class="small">${esc(P[r.w].name)} won (${r.why}), hit ${r.hit}${fx.length ? ` (${fx.join(', ')})` : ''}${tag}${sp}. Removed ${r.lost[0]}–${r.lost[1]}; health ${r.deckEnd.map((d) => (d < 0 ? 'out' : d)).join('–')}; marker ${mk(r.markerStart)} → ${mk(r.markerEnd)}.</span>
        ${costs.length ? `<span class="small muted">${costs.join('; ')}.</span>` : ''}</div></div>`;
    });
    return `<div class="panel stack" style="gap:8px"><h3>Round log</h3><p class="muted small">Marker from your side: + is towards ${esc(P[1 - persp].name)}'s wall.</p><div class="log">${rows.join('') || '<p class="muted small">Nothing yet.</p>'}</div></div>`;
  }
  const rows = G.rounds.slice().reverse().map((r) => {
    const s = r.wall, tag = s.cash ? ` · cash ${s.cash}` : '', sp = s.splat !== null ? ` · ${esc(P[s.splat].name)} splat` : '';
    const mk = (m) => { const v = sideOf(m, persp); return v === 0 ? '0' : v > 0 ? `+${v}` : `${v}`; };
    const costs = r.cost ? [0, 1].filter((i) => r.cost[i]).map((i) => `${esc(P[i].name)} cost ${r.cost[i]} (${r.paidMeter[i]} meter, ${r.costHand[i] + r.costDeck[i]} health)`) : [];
    const gains = [];
    if (r.meterLoser !== null && r.meterLoser !== undefined) gains.push(`${esc(P[r.meterLoser].name)} +1 meter`);
    if (r.meterWasted !== null && r.meterWasted !== undefined) gains.push(`${esc(P[r.meterWasted].name)} wasted (full)`);
    if (r.absorb) gains.push(`${esc(P[r.absorb.player].name)} +1 (Armour)`);
    const mline = r.cost && (costs.length || gains.length) ? `<span class="small muted">${[...costs, ...gains].join('; ')}. Meter ${r.meterEnd.join('–')}.</span>` : '';
    return `<div class="log-row"><b>${r.round}</b><div class="stack" style="gap:3px"><div class="vsline">${mini(r.picks[0])}<span class="muted small">v</span>${mini(r.picks[1])}</div>
      <span class="small">${esc(P[r.w].name)} won (${r.why})${tag}${sp}. Lost ${r.lost[0]}–${r.lost[1]}; health ${r.deckEnd.map((d) => (d < 0 ? 'out' : d)).join('–')}; marker ${mk(r.markerStart)} → ${mk(r.markerEnd)}.</span>${mline}</div></div>`;
  });
  return `<div class="panel stack" style="gap:8px"><h3>Round log</h3><p class="muted small">Marker from your side: + is towards ${esc(P[1 - persp].name)}'s wall.</p><div class="log">${rows.join('') || '<p class="muted small">Nothing yet.</p>'}</div></div>`;
}
function overView(G) {
  const m = U.m, w = G.winner, P = G.players;
  const youWon = m.mode === 'ai' ? (w === 0 ? 'You win' : 'Partner wins') : `${esc(P[w]?.name || 'Nobody')} wins`;
  const ca = cashesOf(G), sp = splatsOn(G);
  return `<section class="clash"><div class="ko">K.O.</div><div class="outcome"><b>${youWon}</b><span>${esc(m.conceded ? `${P[1 - w].name} conceded` : G.outReason)} after ${G.round} rounds.</span></div>
    <div class="narr">${[0, 1].map((i) => `<div><b>${esc(P[i].name)}</b><span>${P[i].deck.length} left in deck · ${ca[i]} Throw cash${ca[i] === 1 ? '' : 'es'} won · splatted ${sp[i]} time${sp[i] === 1 ? '' : 's'}${G.cfg.buffs ? ` · marks paid ${sum2(G, (r, j) => r.meterPaid[j].length)[i]} from meter, ${sum2(G, (r, j) => r.costHand[j] + r.costDeck[j])[i]} from hand` : G.cfg.costed ? ` · costs paid ${sum2(G, (r, j) => r.paidMeter[j])[i]} from meter, ${sum2(G, (r, j) => r.costHand[j] + r.costDeck[j])[i]} from health` : ''}</span></div>`).join('')}</div>
    <p class="muted small">${m.saved ? `Saved to the playtest log${U.backend === 'db' ? ' (this page)' : ' (this browser)'}.` : ''}</p>
    <div class="actions"><button class="btn" data-act="rematch">Rematch</button><button class="btn ghost" data-act="leave">New match</button></div></section>`;
}
function tableView() {
  const m = U.m, G = m.G;
  const persp = m.mode === 'hot' ? m.persp : 0;
  const board = [hud(G, 1 - persp, persp), oppHand(G, 1 - persp, m.mode === 'watch' || G.phase === 'over'), trackView(G, persp), G.phase === 'over' ? overView(G) : clashView(G, persp), hud(G, persp, persp), handView(G, persp)];
  const side = [];
  if (U.prefs.notes && G.phase !== 'over') side.push(`<div class="panel stack" style="gap:8px"><h3>Board notes</h3><ul class="notes">${notes(G, persp).map((n) => `<li class="${n.k}">${esc(n.t)}</li>`).join('')}</ul></div>`);
  side.push(poolView(G, persp));
  side.push(logView(G, persp));
  const ctl = m.mode === 'watch' ? `<div class="panel row"><label class="field" style="width:160px"><span>Speed</span><select data-act="speed">${[[1600, 'Slow'], [900, 'Normal'], [300, 'Fast']].map(([v, l]) => `<option value="${v}" ${U.watchSpeed === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button class="btn ghost small" data-act="leave">Stop</button></div>`
    : G.phase !== 'over' ? `<div class="row"><button class="link" data-act="concede">Concede</button>${m.mode === 'ai' ? `<span class="muted small">${esc(LEVELS[m.levels[1]].blurb)}</span>` : ''}</div>` : '';
  side.push(ctl);
  const cover = U.cover ? `<div class="overlay" role="dialog" aria-modal="true"><div class="overlay-box"><h2>Pass to ${esc(G.players[U.cover.to].name)}</h2><p class="muted">${{ pick: 'to pick a card', discard: G.cfg.buffs ? 'to choose cards to remove' : 'to choose discards', cost: 'to pay a cost from hand', meterpay: 'to choose which meter cards pay a cost' }[U.cover.why] || ''}. Your hand shows when you're ready.</p><button class="btn" data-act="uncover">I'm ${esc(G.players[U.cover.to].name)}</button></div></div>` : '';
  return `<div class="table"><div class="board">${board.join('')}</div><aside class="side">${side.join('')}</aside></div>${cover}`;
}

// ---- views: setup ---------------------------------------------------------------------------------
const changedKeys = () => Object.keys(DEFAULTS).filter((k) => U.settings[k] !== DEFAULTS[k] && !(U.settings.buffs && ['costed', 'meter', 'meterCap', 'deckSize'].includes(k)));
const SET_LABEL = { buffs: 'rules', hand: 'hand size', track: 'track length', cashPer: 'Throw cash', splat: 'wall splat', costed: 'costed cards', meter: 'meter from', meterCap: 'meter cap', deckSize: 'deck size' };
const lc1 = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const setVal = (k, v) => (k === 'buffs' ? (v ? 'meter buffs' : '2 Dec') : k === 'costed' ? (v ? 'on' : 'off') : k === 'meter' ? (METER_FROM[v] ? lc1(METER_FROM[v]) : v) : v);
function setupView() {
  const p = U.prefs;
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-act="pref" data-k="${key}" data-v="${v}" aria-pressed="${p[key] === v}">${l}</button>`).join('')}</div>`;
  const picker = (side, label) => `<div class="stack" style="gap:8px"><span class="label">${label}</span><div class="fighters">${Object.values(FIGHTERS).map((f) => `<button class="fpick" data-act="side" data-side="${side}" data-v="${f.id}" aria-pressed="${p.sides[side] === f.id}"><strong>${f.name}</strong><span>${esc(f.blurb)}</span></button>`).join('')}</div></div>`;
  const changed = changedKeys();
  if (U.settings.buffs) return `<div class="setup">
    <div class="stack" style="gap:8px"><h1>Guardbreakers: meter buffs</h1><p class="lede">Branch B playtest table, deck v2.1 (4 December). Your deck is your health. Every card you play goes to your meter, win or lose; the meter holds your last three cards, and the light cards' buffs work while they sit there. Finishers and Supers cost marks you pay from your meter: a coloured mark needs a card of that type, a white one any card. Whatever the meter can't pay, you pay from your hand. The wall track is as before.</p></div>
    <div class="grid2">
      <div class="stack" style="gap:8px"><span class="label">Mode</span>${seg('mode', [['ai', 'Against the partner'], ['hot', 'Two players, one device'], ['watch', 'Watch two partners']])}</div>
      ${p.mode !== 'hot' ? `<div class="stack" style="gap:8px"><span class="label">${p.mode === 'watch' ? 'Partner A' : 'Partner'}</span>${seg('level', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}<p class="muted small">${esc(LEVELS[p.level].blurb)}</p></div>` : ''}
      ${p.mode === 'watch' ? `<div class="stack" style="gap:8px"><span class="label">Partner B</span>${seg('watchB', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}</div>` : ''}
    </div>
    <p class="muted small">Both players use the same 30-card deck (no fighter leans yet under these rules). The Decks tab shows it.</p>
    <div class="row"><label class="check"><input type="checkbox" data-act="notes" ${p.notes ? 'checked' : ''}> Board notes (buffs, costs, Supers ready, the cash, the walls, the token)</label></div>
    <div class="row"><button class="btn" data-act="start">Start the match</button><span class="muted small">${changed.length ? `Settings changed: ${changed.map((k) => `${SET_LABEL[k]} ${setVal(k, U.settings[k])}`).join(', ')}.` : 'Simmed settings: 5 spaces, Throw cashes 1 a step, wall splat +1, hand of 5.'}</span></div>
    <p class="muted small">Partner strength under these rules (on this page): Hard beats Easy about 81 games in 100. Hard punishes habits; Medium can't be exploited but doesn't exploit you either.</p>
  </div>`;
  return `<div class="setup">
    <div class="stack" style="gap:8px"><h1>Guardbreakers: the wall track${U.settings.costed ? ' and meter' : ''}</h1><p class="lede">Branch B playtest table. Your deck is your health. A shared marker sits between you: Strikes push it towards the loser's wall, Armour gives ground, and a Throw cashes the distance from the centre. Get pushed off your end and you're splatted.${U.settings.costed ? ` Specials and Supers cost meter; whatever your meter can't cover, you pay in health. ${meterLoser(U.settings) ? 'Lose a clash and your card goes to your meter' : ''}${meterLoser(U.settings) && meterArmour(U.settings) ? '; ' : ''}${meterArmour(U.settings) ? `${meterLoser(U.settings) ? 'w' : 'W'}in with Armour and your top discard does` : ''}${U.settings.meter === 'none' ? 'There is no meter: every cost comes from health' : ''}.` : ''}</p></div>
    <div class="grid2">
      <div class="stack" style="gap:8px"><span class="label">Mode</span>${seg('mode', [['ai', 'Against the partner'], ['hot', 'Two players, one device'], ['watch', 'Watch two partners']])}</div>
      ${p.mode !== 'hot' ? `<div class="stack" style="gap:8px"><span class="label">${p.mode === 'watch' ? 'Partner A' : 'Partner'}</span>${seg('level', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}<p class="muted small">${esc(LEVELS[p.level].blurb)}</p></div>` : ''}
      ${p.mode === 'watch' ? `<div class="stack" style="gap:8px"><span class="label">Partner B</span>${seg('watchB', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}</div>` : ''}
    </div>
    <div class="pickers">${picker(0, p.mode === 'ai' ? 'Your fighter' : p.mode === 'hot' ? 'Player 1' : 'Side A')}${picker(1, p.mode === 'ai' ? "Partner's fighter" : p.mode === 'hot' ? 'Player 2' : 'Side B')}</div>
    <div class="row"><label class="check"><input type="checkbox" data-act="notes" ${p.notes ? 'checked' : ''}> Board notes (lethal range, costs, the meter, the cash, the walls, the token)</label></div>
    <div class="row"><button class="btn" data-act="start">Start the match</button><span class="muted small">${changed.length ? `Settings changed from the tested version: ${changed.map((k) => `${SET_LABEL[k]} ${setVal(k, U.settings[k])}`).join(', ')}.` : esc(TESTED)}</span></div>
    <p class="muted small">Partner strength (even decks, costed cards): Hard beats Easy about 66 games in 100. Hard punishes habits; Medium can't be exploited but doesn't exploit you either, so it's a poor test of whether you read the board. Easy ignores card costs.</p>
  </div>`;
}

// ---- views: rules, decks, lab, log, settings ----------------------------------------------------
function rulesBuffsView() {
  const s = U.settings, L = s.track, vals = Array.from({ length: L + 1 }, (_, k) => k * s.cashPer);
  return `<div class="rules"><h1>The rules</h1>
    <p class="lede">Meter buffs with deck v2.1 (simmed 4 December), on the wall track. These are the current settings.</p>
    <div class="tri"><span class="t" data-t="S">Strike</span> beats <span class="t" data-t="T">Throw</span> beats <span class="t" data-t="A">Armour</span> beats <span class="t" data-t="S">Strike</span></div>
    <h3>Set-up</h3><ul><li>Each player has the same 30-card deck: 10 a type (see Decks).</li>
      <li>A track of ${2 * L + 1} spaces lies between the players; each player's wall is the end on their side. The marker starts in the centre.</li>
      <li>Each player has a <b>meter</b> (face up, holds 3), a <b>discard pile</b> (still health) and a <b>removed pile</b> (gone for good).</li>
      <li>Shuffle and draw ${s.hand}. One player, chosen at random, holds the advantage token.</li></ul>
    <h3>Each round</h3><ol>
      <li><b>Draw</b> back up to ${s.hand}. When your deck is empty, shuffle your discard pile in as your new deck. If deck and discard together can't fill your hand, you're out. If both players are out in the same round, the winner of the last clash wins.</li>
      <li><b>Pick</b> a card face down; both reveal together.</li>
      <li><b>Who wins:</b> different types follow the triangle. Same type: the higher speed wins. An exact tie: the advantage token's holder wins, then passes it on.</li>
      <li><b>Pay costs</b> (win or lose). A cost is a set of marks: a <b>coloured mark</b> is paid with a card of that type from your meter, a <b>white mark</b> with any meter card. Pay as many marks from your meter as it can cover, choosing which cards (they go to your discard). Any mark left over is paid with any card from your hand (removed), then the top of your deck.</li>
      <li><b>The hit:</b> the winning card's +x, plus its effect (a finisher: +1 for each card of its type in your meter, counted after paying), plus 1 if the winner has <b>Pressure</b>, less 1 if the loser has <b>Guard</b> (never below 0). The loser removes that many from hand, their choice, then the top of the deck.</li>
      <li><b>The track</b> (only the winner moves it): Strike win, 1 towards the loser's wall; Armour win, 1 towards the winner's own wall; Throw win, the loser removes ${s.cashPer === 1 ? '1 more for each step' : `${s.cashPer} more for each step`} the marker is from the centre (${vals.join(' / ')}), plus 1 with <b>Grip</b>; then it goes back to the centre.${s.splat ? ` Pushed past your end: +${s.splat}.` : ''}</li>
      <li><b>Meter:</b> both played cards go on their owners' meters, newest last. A 4th card sends the oldest to the discard.</li>
    </ol>
    <h3>Buffs</h3><ul><li>A light card's buff works while the card is in your meter, from the next clash. Two of the same buff don't add up. Paying a cost with a buff card gives up the buff for that clash.</li>
      ${Object.values(BUFF_INFO).map((b) => `<li><b>${b.name}:</b> ${b.text}.</li>`).join('')}</ul>
    <h3>So</h3><ul><li>Your buffs are your last three cards. A Super spends three of them; with two of its type in your meter, the meter pays it all.</li>
      <li>Your meter is face up, so a ready Super shows. Paying a missing mark from hand costs a card of health.</li></ul>
  </div>`;
}
function rulesView() {
  if (U.settings.buffs) return rulesBuffsView();
  const s = U.settings, L = s.track, vals = Array.from({ length: L + 1 }, (_, k) => k * s.cashPer), N = deckSize(s), ml = meterLoser(s), ma = meterArmour(s);
  const extra = N === 30 ? ' (30-card decks: one more fast card a type)' : '';
  const deckLine = s.costed
    ? `Each player has a ${N}-card deck: the same cards in each type: Jab ×${N === 30 ? 4 : 3} (speed 4, +1), Cross ×2 (speed 3, +2), Special ×1 (speed 3, +3, <b>cost 1</b>), Haymaker ×2 (speed 1, +3), Super ×1 (speed 4, +4, <b>cost 3</b>). A fighter's lean swaps one Jab of its type for a third Haymaker.`
    : `Each player has a ${N}-card deck: per type, ${N === 30 ? 4 : 3} fast (speed 4, +1), 3 mid (speed 3, +2) and 3 heavy (speed 1, +3). A fighter's lean swaps one fast card of its type for a heavy one.`;
  const gains = [ml ? 'the loser\'s played card goes to their meter instead of the discard pile (discarded as normal if the meter is full)' : '', ma ? 'when your Armour wins, the top card of your discard pile goes to your meter (if there is one and the meter isn\'t full)' : ''].filter(Boolean);
  return `<div class="rules"><h1>The rules</h1>
    <p class="lede">The wall track (simmed 1 December 2026)${s.costed ? ', with costed cards and meter (simmed late on 1 December; on the page from 2 December)' : ', without card costs (Costed cards are off in Settings)'}. These are the current settings${extra}.</p>
    <div class="tri"><span class="t" data-t="S">Strike</span> beats <span class="t" data-t="T">Throw</span> beats <span class="t" data-t="A">Armour</span> beats <span class="t" data-t="S">Strike</span></div>
    <h3>Set-up</h3><ul><li>${deckLine}</li>
      <li>A track of ${2 * L + 1} spaces lies between the players: a centre and ${L} a side. Each player's wall is the end on their side. The marker starts in the centre.</li>
      ${s.costed ? `<li>Each player has a <b>meter</b>: a face-up pile beside their deck, empty at the start, holding at most ${s.meterCap}. Meter cards are not health.</li>` : ''}
      <li>Shuffle and draw ${s.hand}. One player, chosen at random, holds the advantage token.</li></ul>
    <h3>Each round</h3><ol>
      <li><b>Draw</b> back up to ${s.hand}. If you need more cards than your deck holds, you're out and you lose.${s.costed ? ' If both players are out in the same round, the winner of the last clash wins.' : ''}</li>
      <li><b>Pick</b> a card face down; both reveal together.</li>
      ${s.costed ? `<li><b>Pay costs</b> (win or lose): a costed card's cost comes from your meter first (spent meter is discarded); any shortfall comes from your hand, your choice, face up, and then from the top of your deck. Costs are paid before the clash's loss.</li>` : ''}
      <li><b>Who wins:</b> different types follow the triangle. Same type: the faster card (higher speed) wins. An exact speed tie: the advantage token's holder wins, then passes the token to the other player.${s.costed ? ' A Super against a Jab of its type is a tie.' : ''}</li>
      <li><b>The loss:</b> the loser ${ml ? 'puts their played card on their meter (or discards it if the meter is full)' : 'discards their played card'}, and discards the winning card's +x from hand, their choice, face up. If their hand runs out, the rest comes off the top of their deck. The winner's card goes back to their hand, face up.</li>
      <li><b>The track</b> (only the winner moves it):<ul>
        <li><b>Strike win:</b> the marker moves 1 towards the loser's wall. Pressure pushes them back.</li>
        <li><b>Armour win:</b> the marker moves 1 towards the winner's own wall. The hit is absorbed, but you give ground.</li>
        <li><b>Throw win:</b> the loser discards ${s.cashPer === 1 ? '1 more for each step' : `${s.cashPer} more for each step`} the marker is from the centre, on either side (${vals.join(' / ')} from the centre out); then it goes back to the centre. The grab that escapes the corner.</li>
        ${s.splat ? `<li><b>Wall splat:</b> if the marker would go past your end (their Strike, or your own Armour), you take +${s.splat} (from hand, then deck) and it stays at the end.</li>` : '<li><b>No wall splat</b> (set in Settings): the marker just stops at the end.</li>'}
      </ul></li>
      ${s.costed ? `<li><b>Meter:</b> ${gains.length ? gains.join('; and ') + '.' : 'none (set in Settings): every cost is paid in health.'}</li>` : ''}
    </ol>
    <h3>So</h3><ul><li>A loss costs your played card plus the +x: 2 to ${s.costed ? 5 : 4} cards, more on a Throw cash, a splat${s.costed ? ', or a cost paid in health' : ''}.</li>
      ${s.costed ? `<li>A Special or Super is worse than a free card when you pay for it in health, and good when your meter covers it.</li>` : ''}
      <li>Every clash has one loser${s.costed ? '; a game ends with one winner even if both players run out together' : ', so there are no draws'}.</li><li>Cornered, Armour stops their splatting Strike, but winning with it backs you into your own wall; a Throw gets you out and cashes on them.</li></ul>
  </div>`;
}
function decksView() {
  const s = U.settings;
  if (s.buffs) return `<div class="stack"><h1>Decks</h1><p class="lede">Deck v2.1: 30 cards, the same shape in each type, for both players. Speed reads higher = faster. Marks: a coloured mark is a card of that type from your meter; white, any card.</p>
    ${TYPES.map((t) => `<section class="stack" style="gap:10px"><h2>${TYPE_NAME[t]}</h2><div class="cards-grid">${decklist('even', s).filter((c) => c.type === t).filter((c, k, a) => a.findIndex((x) => x.name === c.name) === k).map((c) => `<div class="stack" style="gap:4px">${cardFace(c)}<span class="muted small">×${decklist('even', s).filter((x) => x.name === c.name).length}</span></div>`).join('')}</div></section>`).join('')}</div>`;
  return `<div class="stack"><h1>Decks</h1><p class="lede">${deckSize(s)} cards each${s.costed ? `. Specials (cost 1) and Supers (cost 3) are paid from meter first, then health; every other card is free` : ', no costs: speed against damage is the only trade-off'}. Speed reads higher = faster. These follow the current settings.</p>
    ${Object.values(FIGHTERS).map((f) => `<section class="stack" style="gap:10px"><div class="row"><h2>${f.name}</h2><span class="muted">${esc(f.blurb)}</span></div>
      ${TYPES.map((t) => `<div class="cards-grid">${decklist(f.id, s).filter((c) => c.type === t).map((c) => `<div>${cardFace(c)}</div>`).join('')}</div>`).join('')}</section>`).join('')}</div>`;
}
function labView() {
  const L = U.lab;
  const opt = (k, list) => `<select data-act="lab" data-k="${k}">${list.map(([v, l]) => `<option value="${v}" ${L[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const lv = Object.entries(LEVELS).map(([k, v]) => [k, v.name]), fs = Object.values(FIGHTERS).map((f) => [f.id, f.name]);
  let res = '';
  if (L.res) {
    const r = L.res, n = r.n || 1, wa = (r.winsA + r.draws / 2) / n, ci = 1.96 * Math.sqrt((wa * (1 - wa)) / n);
    res = `<div class="stats">
      <div class="stat-tile"><span class="label">Side A wins</span><b>${pct(wa)}</b><span class="muted small">±${(100 * ci).toFixed(1)} over ${n} games</span></div>
      <div class="stat-tile"><span class="label">Length</span><b>${(r.rounds / n).toFixed(1)}</b><span class="muted small">rounds a game</span></div>
      <div class="stat-tile"><span class="label">Throw cashes</span><b>${(r.cashes / n).toFixed(2)}</b><span class="muted small">a game, ${(r.cashCards / Math.max(1, r.cashes)).toFixed(2)} cards each</span></div>
      <div class="stat-tile"><span class="label">Wall splats</span><b>${(r.splats / n).toFixed(2)}</b><span class="muted small">a game (${(r.self / n).toFixed(2)} into your own wall)</span></div>
      <div class="stat-tile"><span class="label">Marker in the centre</span><b>${pct(r.centre / Math.max(1, r.clashes))}</b><span class="muted small">of clashes</span></div>
      <div class="stat-tile"><span class="label">Seat 1 wins</span><b>${pct(r.seat1 / n)}</b><span class="muted small">sides swap seats each game</span></div>
      ${r.buffs ? `<div class="stat-tile"><span class="label">Supers</span><b>${(r.buffs.sup / n / 2).toFixed(2)}</b><span class="muted small">a player a game, ${pct(r.buffs.supFull / Math.max(1, r.buffs.sup))} paid in full from meter</span></div>
      <div class="stat-tile"><span class="label">Finisher plays</span><b>${(r.buffs.fin / n / 2).toFixed(2)}</b><span class="muted small">a player a game; count 2 on ${pct(r.buffs.fin2 / Math.max(1, r.buffs.fin))}</span></div>
      <div class="stat-tile"><span class="label">Marks paid from hand</span><b>${(r.buffs.hand / n / 2).toFixed(2)}</b><span class="muted small">a player a game (${(r.buffs.meter / n / 2).toFixed(2)} from meter)</span></div>
      <div class="stat-tile"><span class="label">Buffs fired</span><b>${(r.buffs.pr / n).toFixed(1)} · ${(r.buffs.gd / n).toFixed(1)} · ${(r.buffs.gp / n).toFixed(1)}</b><span class="muted small">Pressure · Guard · Grip a game</span></div>
      <div class="stat-tile"><span class="label">Both out</span><b>${pct(r.bothOut / n)}</b><span class="muted small">of games, won by the last clash's winner</span></div>` : ''}
      ${r.costed !== null && !r.buffs ? `<div class="stat-tile"><span class="label">Costed plays</span><b>${pct(r.costed / Math.max(1, r.plays))}</b><span class="muted small">of cards played</span></div>
      <div class="stat-tile"><span class="label">Cost paid from meter</span><b>${pct(r.paidM / Math.max(1, r.paidM + r.paidH))}</b><span class="muted small">${(r.paidH / n / 2).toFixed(2)} from health a player a game</span></div>
      <div class="stat-tile"><span class="label">Meter built</span><b>${((r.builtL + r.builtA) / n / 2).toFixed(2)}</b><span class="muted small">a player a game: ${(r.builtL / n / 2).toFixed(2)} from losses, ${(r.builtA / n / 2).toFixed(2)} from Armour</span></div>
      <div class="stat-tile"><span class="label">Wasted at the cap</span><b>${(r.wasted / n / 2).toFixed(2)}</b><span class="muted small">a player a game</span></div>
      <div class="stat-tile"><span class="label">Both out</span><b>${pct(r.bothOut / n)}</b><span class="muted small">of games, won by the last clash's winner</span></div>` : ''}</div>`;
  }
  return `<div class="stack"><h1>Lab</h1><p class="lede">Partner against partner, many games, with the current settings (${U.settings.buffs ? 'meter buffs, deck v2.1' : U.settings.costed ? `costed cards, meter from ${lc1(METER_FROM[U.settings.meter])}, cap ${U.settings.meterCap}` : 'no card costs'}, ${deckSize(U.settings)}-card decks). Sides swap seats every game. Medium is slow (about a quarter of a second a game).</p>
    <div class="grid2"><label class="field"><span>Side A partner</span>${opt('a', lv)}</label><label class="field"><span>Side A fighter</span>${opt('fa', fs)}</label>
      <label class="field"><span>Side B partner</span>${opt('b', lv)}</label><label class="field"><span>Side B fighter</span>${opt('fb', fs)}</label>
      <label class="field"><span>Games</span>${opt('n', [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1,000']])}</label></div>
    <div class="row"><button class="btn" data-act="lab-run" ${L.running ? 'disabled' : ''}>${L.running ? 'Running…' : 'Run'}</button>${L.running ? `<button class="btn ghost small" data-act="lab-stop">Stop</button>` : ''}</div>
    ${L.running || L.res ? `<div class="progress"><div style="width:${(100 * L.done) / L.n}%"></div></div>` : ''}${res}</div>`;
}
function logTab() {
  const all = U.games.filter((g) => g.humans?.some(Boolean));
  const gs = all.filter((g) => RULES_IDS.includes(g.rules)), old = all.length - gs.length, nc = gs.filter((g) => g.rules === RULES_ID);
  const vs = {};
  for (const g of gs.filter((g) => g.mode === 'ai')) { const k = g.levels?.[1] || '?'; const e = (vs[k] ||= { n: 0, w: 0 }); e.n++; if (g.winner === 0) e.w++; }
  const lens = gs.map((g) => g.rounds).sort((a, b) => a - b), med = lens.length ? lens[lens.length >> 1] : 0;
  const ca = gs.reduce((s, g) => s + (g.cashes?.[0] || 0) + (g.cashes?.[1] || 0), 0), sp = gs.reduce((s, g) => s + (g.splats?.[0] || 0) + (g.splats?.[1] || 0), 0);
  const when = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  // costed-off games (wall-1dec) are compared with the 1 Dec tested settings, so they don't list "costed cards off"
  const setTxt = (g) => { const s = g.settings || {}; const d = Object.keys(DEFAULTS).filter((k) => s[k] !== undefined && s[k] !== DEFAULTS[k] && k !== 'buffs' && !(g.rules !== RULES_ID && ['costed', 'meter', 'meterCap'].includes(k)) && !(g.rules === RULES_ID_BUFFS && ['costed', 'meter', 'meterCap', 'deckSize'].includes(k))); return d.length ? d.map((k) => `${SET_LABEL[k]} ${setVal(k, s[k])}`).join(', ') : 'tested'; };
  const costTxt = (g) => { if (g.buffs) { const b = g.buffs; return `${b.paidMeter[0] + b.paidMeter[1]} / ${b.paidHand[0] + b.paidHand[1]}${g.bothOut ? ' · both out' : ''}`; } const mt = g.meter; if (!mt) return '—'; const pm = mt.paidMeter[0] + mt.paidMeter[1], ph = mt.paidHealth[0] + mt.paidHealth[1]; return `${pm} / ${ph}${g.bothOut ? ' · both out' : ''}`; };
  const rows = gs.map((g) => `<tr><td>${esc(when(g.finishedAt))}</td><td>${g.rules === RULES_ID_BUFFS ? 'Meter buffs' : g.rules === RULES_ID ? 'Costed' : 'No costs'}</td><td>${g.mode === 'ai' ? `Partner (${esc(LEVELS[g.levels?.[1]]?.name || '?')})` : 'Two players'}</td><td>${esc(g.fighters.map((f) => FIGHTERS[f]?.name || f).join(' v '))}</td>
    <td>${esc(g.winner >= 0 ? g.names[g.winner] : 'Draw')}${g.concede ? ' (concede)' : ''}</td><td class="r">${g.rounds}</td><td class="r">${(g.cashes || []).join('–')}</td><td class="r">${(g.splats || []).join('–')}</td><td class="r">${esc(costTxt(g))}</td><td>${esc(setTxt(g))}</td>
    <td>${U.logConfirm === g.id ? `<button class="link" data-act="log-del" data-id="${esc(g.id)}">Delete?</button>` : `<button class="link" data-act="log-ask" data-id="${esc(g.id)}">Remove</button>`}</td></tr>`).join('');
  const ncPaid = nc.reduce((a, g) => { const mt = g.meter; if (mt) { a.m += mt.paidMeter[0] + mt.paidMeter[1]; a.h += mt.paidHealth[0] + mt.paidHealth[1]; } return a; }, { m: 0, h: 0 });
  const nb = gs.filter((g) => g.rules === RULES_ID_BUFFS).length;
  return `<div class="stack"><h1>Playtest log</h1><p class="lede">Every finished wall-track game with a person in it, with the rules and settings it ran under: meter buffs (from 4 December${nb ? `; ${nb} so far` : ''}), costed cards and meter (2 December), or the 1 December no-cost games. Costs m/h: marks or costs paid from meter / from health. ${U.backend === 'db' ? 'Saved to this page: it syncs across devices, and Claude can read it.' : 'Saved in this browser only.'}${old ? ` ${old} earlier game${old === 1 ? '' : 's'} under the 29 November Charge rules ${old === 1 ? 'is' : 'are'} kept but not shown; they're in the JSON copy.` : ''}</p>
    <div class="stats"><div class="stat-tile"><span class="label">Games</span><b>${gs.length}</b></div><div class="stat-tile"><span class="label">Median length</span><b>${med}</b><span class="muted small">rounds</span></div>
      <div class="stat-tile"><span class="label">Cashes / splats</span><b>${gs.length ? (ca / gs.length).toFixed(1) : 0} / ${gs.length ? (sp / gs.length).toFixed(1) : 0}</b><span class="muted small">a game</span></div>
      <div class="stat-tile"><span class="label">Costed games</span><b>${nc.length}</b><span class="muted small">${ncPaid.m + ncPaid.h ? `${pct(ncPaid.m / (ncPaid.m + ncPaid.h))} of cost paid from meter` : 'cost paid: none yet'}</span></div>
      ${Object.entries(vs).map(([k, e]) => `<div class="stat-tile"><span class="label">You v ${esc(LEVELS[k]?.name || k)}</span><b>${e.w}–${e.n - e.w}</b><span class="muted small">${pct(e.w / e.n)}</span></div>`).join('')}</div>
    <div class="row"><button class="btn ghost small" data-act="log-copy" ${all.length ? '' : 'disabled'}>Copy the log as JSON</button></div>
    ${gs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Rules</th><th>Against</th><th>Fighters</th><th>Winner</th><th class="r">Rounds</th><th class="r">Cashes</th><th class="r">Splats</th><th class="r" title="Cost paid from meter / from health, both players">Costs m/h</th><th>Settings</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">No wall-track games yet. Finish a match on the Play tab.</p>'}</div>`;
}
function settingsView() {
  const s = U.settings;
  const sel = (k, label, opts, note) => `<label class="field"><span>${label}</span><select data-act="set" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${s[k] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><span class="muted small" style="font-weight:400">${note}</span></label>`;
  return `<div class="stack"><h1>Settings</h1><p class="lede">The rules' numbers for new matches. Every logged game records the settings it ran under. ${U.backend === 'db' ? 'Saved to this page.' : 'Saved in this browser.'}</p>
    <h3>Rules</h3>
    <div class="grid2">
      ${sel('buffs', 'Rules', [[true, 'Meter buffs, deck v2.1 (4 Dec, being tested)'], [false, 'The 2 Dec rules: costed cards and meter (below)']], 'Meter buffs: every played card goes to meter; buffs while there; cost marks paid from meter, the rest from hand; the discard is still health. The settings under Costs and meter apply only to the 2 Dec rules.')}
    </div>
    <h3>Costs and meter (2 Dec rules only)</h3>
    <div class="grid2">
      ${sel('costed', 'Costed cards', [[true, 'On (tested)'], [false, 'Off: the 1 Dec no-cost deck, no meter']], 'On: Specials cost 1 and Supers cost 3, paid from meter, then health. Off plays exactly as the 1 December page.')}
      ${sel('meter', 'Meter from', Object.entries(METER_FROM).map(([k, l]) => [k, k === 'both' ? `${l} (tested)` : l]), "Loser: the losing card goes to the loser's meter. Armour: an Armour win moves your top discard to your meter. None: costs are paid only in health.")}
      ${sel('meterCap', 'Meter cap', [[2, '2'], [3, '3 (tested)'], [4, '4']], 'The most a meter holds. A losing card that would overfill it is discarded (wasted).')}
      ${sel('deckSize', 'Deck size', [[27, '27 (tested)'], [30, '30: one more Jab a type']], 'The sim suggested 30 cards to bring the costed game back to about 12 rounds.')}
    </div>
    <p class="muted small">In the sim (Hard mirror): loser + Armour, 10.1 rounds, Specials and Supers 28% of plays, 70% of cost paid from meter; loser only, 25% and 63%; no meter, 14% and all from health. On this page, 30-card decks: 11.7 rounds.</p>
    <h3>The track and the hand</h3>
    <div class="grid2">
      ${sel('track', 'Track length', [[2, '5 spaces (tested)'], [3, '7 spaces']], 'A centre and 2 or 3 spaces a side.')}
      ${sel('cashPer', 'Throw cash', [[1, '1 a step: 0 / 1 / 2 (tested)'], [2, '2 a step: 0 / 2 / 4']], 'What a Throw win cashes for each step the marker is from the centre. The bigger cash is the suggested next test.')}
      ${sel('splat', 'Wall splat', [[1, '+1 (tested)'], [2, '+2'], [0, 'Off']], 'What being pushed off your end costs.')}
      ${sel('hand', 'Hand size', [[4, '4'], [5, '5 (tested)'], [6, '6']], 'Cards you draw back up to each round.')}
    </div>
    <p class="muted small">In the sim (Hard mirror): 7 spaces barely changes length (12.1 rounds) and makes splats rare; the 2-a-step cash shortens games to about 11 rounds and makes each cash about 2.6 cards.</p>
    <div class="row"><button class="btn ghost small" data-act="set-reset">Back to the tested settings</button></div></div>`;
}

// ---- render and events ------------------------------------------------------------------------------
const root = document.getElementById('app');
function render() {
  const conn = { connecting: 'Connecting…', db: '<b>Saved to this page</b> · the log syncs across devices', local: '<b>This browser only</b>', none: 'Not saving' }[U.backend];
  const body = U.tab === 'play' ? (U.m ? tableView() : setupView()) : U.tab === 'rules' ? rulesView() : U.tab === 'decks' ? decksView() : U.tab === 'lab' ? labView() : U.tab === 'log' ? logTab() : settingsView();
  root.innerHTML = `<header class="top"><div class="top-inner"><div class="brand"><b>GUARDBREAKERS</b><span>Playtest table · Branch B, ${U.settings.buffs ? 'meter buffs' : `the wall track${U.settings.costed ? ' and meter' : ''}`}</span></div>
    <nav class="tabs" aria-label="Sections">${TABS.map(([k, l]) => `<button class="tab" data-act="tab" data-v="${k}" aria-current="${U.tab === k ? 'page' : 'false'}">${l}${k === 'play' && U.m && U.m.G.phase !== 'over' ? ' ·' : ''}</button>`).join('')}</nav>
    <span class="conn">${conn}</span></div></header><main class="wrap">${body}</main>${U.toast ? `<div class="toast" role="status">${esc(U.toast)}</div>` : ''}`;
}
root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const a = el.dataset.act, m = U.m, G = m?.G;
  const persp = m ? (m.mode === 'hot' ? m.persp : 0) : 0;
  switch (a) {
    case 'tab': U.tab = el.dataset.v; try { history.replaceState(null, '', '#' + U.tab); } catch { /* fine */ } break;
    case 'pref': U.prefs[el.dataset.k] = el.dataset.v; LS.put('prefs', U.prefs); break;
    case 'side': U.prefs.sides = U.prefs.sides.slice(); U.prefs.sides[+el.dataset.side] = el.dataset.v; LS.put('prefs', U.prefs); break;
    case 'start': startMatch(); return;
    case 'pick': pick(G, persp, +el.dataset.id); advance(); return;
    case 'meter': { const i = +el.dataset.i; U.meterOpen[i] = !U.meterOpen[i]; break; }
    case 'mark': { const id = +el.dataset.id, n = owed(G, persp); if (U.marked.has(id)) U.marked.delete(id); else if (U.marked.size < n) U.marked.add(id); break; }
    case 'discard-go': discard(G, persp, [...U.marked]); U.marked = new Set(); advance(); return;
    case 'mpay': { const id = +el.dataset.id; if (!U.mpay) U.mpay = new Set(); if (U.mpay.has(id)) U.mpay.delete(id); else U.mpay.add(id); break; }
    case 'mpay-go': payMeter(G, persp, [...U.mpay]); U.mpay = null; advance(); return;
    case 'next': nextRound(G); if (m.mode === 'hot') U.cover = { to: 0, why: 'pick' }; advance(); return;
    case 'uncover': m.persp = U.cover.to; U.cover = null; break;
    case 'concede': if (G.phase !== 'over') { G.winner = 1 - persp; G.phase = 'over'; G.outReason = `${G.players[persp].name} conceded`; m.conceded = true; advance(); } return;
    case 'rematch': { U.prefs.sides = G.players.map((p) => p.fighter); startMatch(); return; }
    case 'leave': if (m) clearTimeout(m.timer); U.m = null; U.cover = null; U.mpay = null; break;
    case 'lab-run': runLab(); return;
    case 'lab-stop': U.lab.running = false; break;
    case 'log-ask': U.logConfirm = el.dataset.id; break;
    case 'log-del': deleteGame(el.dataset.id); U.logConfirm = null; break;
    case 'log-copy': {
      const text = JSON.stringify(U.games.filter((g) => g.humans?.some(Boolean)), null, 1);
      navigator.clipboard?.writeText(text).then(() => toast('Copied the log'), () => toast("Couldn't copy here"));
      return;
    }
    case 'set-reset': saveSettings({ ...DEFAULTS }); toast('Back to the tested settings'); break;
    default: return;
  }
  render();
});
root.addEventListener('change', (e) => {
  const el = e.target, a = el.dataset.act;
  if (a === 'notes') { U.prefs.notes = el.checked; LS.put('prefs', U.prefs); render(); }
  if (a === 'speed') { U.watchSpeed = +el.value; }
  if (a === 'lab') { U.lab[el.dataset.k] = el.dataset.k === 'n' ? +el.value : el.value; }
  if (a === 'set') {
    const k = el.dataset.k, d = DEFAULTS[k];
    const v = typeof d === 'boolean' ? el.value === 'true' : typeof d === 'number' ? Math.round(+el.value) : el.value;
    if (typeof v === 'number' && !Number.isFinite(v)) return;
    saveSettings({ ...U.settings, [k]: v }); render();
  }
});

// the count a finisher played by player i got (its type in their meter after paying), win or lose
const countAt = (x, i) => { const c = x.picks[i]; if (!c.count) return 0; const paid = new Set(x.meterPaid[i].map((m) => m.id)); return x.meterStart[i].filter((m) => !paid.has(m.id) && m.type === c.count).length; };
// ---- the lab: partner against partner, in chunks so the page stays responsive -----------------
function runLab() {
  const L = U.lab;
  L.running = true; L.done = 0; L.res = { n: 0, winsA: 0, draws: 0, rounds: 0, cashes: 0, cashCards: 0, splats: 0, self: 0, centre: 0, clashes: 0, seat1: 0,
    costed: U.settings.costed && !U.settings.buffs ? 0 : null, plays: 0, paidM: 0, paidH: 0, builtL: 0, builtA: 0, wasted: 0, bothOut: 0,
    buffs: U.settings.buffs ? { sup: 0, supFull: 0, fin: 0, fin2: 0, hand: 0, meter: 0, pr: 0, gd: 0, gp: 0 } : null };
  const base = (Date.now() >>> 0) % 1e6;
  const step = () => {
    if (!L.running) { render(); return; }
    const t0 = performance.now();
    while (L.done < L.n && performance.now() - t0 < 120) {
      const k = L.done, aSeat = k % 2; // side A sits in seat aSeat
      const levels = aSeat === 0 ? [L.a, L.b] : [L.b, L.a], fighters = aSeat === 0 ? [L.fa, L.fb] : [L.fb, L.fa];
      const G = playBots(levels, fighters, U.settings, base * 1000 + k);
      const r = L.res; r.n++; r.rounds += G.round;
      if (G.winner === -1) r.draws++; else if (G.winner === aSeat) r.winsA++;
      if (G.winner === 0) r.seat1++;
      if (G.bothOut) r.bothOut++;
      for (const x of G.rounds) {
        r.clashes++; if (x.markerStart === 0) r.centre++;
        if (r.buffs) {
          const b = r.buffs;
          for (let i = 0; i < 2; i++) { const c = x.picks[i]; if (c.cost >= 3) { b.sup++; if (!(x.costHand[i] + x.costDeck[i])) b.supFull++; } if (c.count) { b.fin++; if (countAt(x, i) >= 2) b.fin2++; } b.hand += x.costHand[i] + x.costDeck[i]; b.meter += x.meterPaid[i].length; }
          b.pr += x.pressure; b.gd += x.guard; b.gp += x.grip;
        }
        if (r.costed !== null) {
          for (let i = 0; i < 2; i++) { r.plays++; if (x.cost[i]) r.costed++; r.paidM += x.paidMeter[i]; r.paidH += x.costHand[i] + x.costDeck[i]; }
          if (x.meterLoser !== null) r.builtL++;
          if (x.absorb) r.builtA++;
          if (x.meterWasted !== null) r.wasted++;
        }
        if (x.wall.cash) { r.cashes++; r.cashCards += x.wall.cash; }
        if (x.wall.splat !== null) { r.splats++; if (x.wall.self) r.self++; }
      }
      L.done++;
    }
    if (L.done >= L.n) L.running = false;
    render();
    if (L.running) setTimeout(step, 0);
  };
  render(); setTimeout(step, 0);
}

render();
connect();
