// Guardbreakers Branch B playtest page: the UI. Rules and bots are in core.js.
import { TYPES, TYPE_NAME, DEFAULTS, TESTED, RULES_ID, FIGHTERS, LEVELS, DECK_SIZE, decklist, newGame, pick, discard, nextRound, toAct, botAct, makeBot, rng, notes, playBots, health, cashAt } from './core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => (100 * x).toFixed(1) + '%';
const LS = {
  get(k, d) { try { const v = localStorage.getItem('gbB.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  put(k, v) { try { localStorage.setItem('gbB.' + k, JSON.stringify(v)); } catch { /* fine */ } },
};
// Settings from before the wall track (29 Nov) carry keys that no longer exist; keep only today's.
const clean = (s) => { const o = { ...DEFAULTS }; for (const k of Object.keys(DEFAULTS)) if (s && typeof s[k] === typeof DEFAULTS[k]) o[k] = s[k]; return o; };

// ---- app state ---------------------------------------------------------------------------------
const TABS = [['play', 'Play'], ['rules', 'Rules'], ['decks', 'Decks'], ['lab', 'Lab'], ['log', 'Playtest log'], ['settings', 'Settings']];
const U = {
  tab: TABS.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'play',
  prefs: { mode: 'ai', level: 'hard', sides: ['even', 'even'], notes: true, ...LS.get('prefs', {}) },
  settings: clean(LS.get('settings3', {})),
  m: null, marked: new Set(), cover: null, toast: null,
  games: LS.get('games', []), backend: 'connecting', db: null,
  lab: { a: 'hard', b: 'medium', fa: 'even', fb: 'even', n: 100, running: false, done: 0, res: null },
  logConfirm: null, watchSpeed: 900,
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
function record(m) {
  const G = m.G;
  return {
    id: m.id, rules: RULES_ID, startedAt: m.started, finishedAt: Date.now(), mode: m.mode, levels: m.levels, humans: m.humans,
    names: G.players.map((p) => p.name), fighters: G.players.map((p) => p.fighter), settings: G.cfg, seed: G.seed,
    winner: G.winner, rounds: G.round, end: G.outReason, concede: !!m.conceded,
    cashes: cashesOf(G), splats: splatsOn(G), deckEnd: G.players.map((p) => p.deck.length),
    // log: picks as type+speed+x; w winner; mk marker before → after (+ = towards player 2's wall); c cash; sp splat (player); lost [p1, p2]
    log: G.rounds.map((r) => ({ r: r.round, p: r.picks.map((c) => `${c.type}${c.speed}+${c.x}`), w: r.w, why: r.why, mk: [r.markerStart, r.markerEnd], c: r.wall.cash, sp: r.wall.splat, lost: r.lost, deck: r.deckEnd })),
  };
}

// ---- views: cards ---------------------------------------------------------------------------------
function cardFace(c, { button = false, cls = '', act = '', disabled = false } = {}) {
  const tag = button ? 'button' : 'div';
  const a = button ? ` data-act="${act}" data-id="${c.id}"${disabled ? ' disabled' : ''} aria-label="${esc(`${c.name}: ${TYPE_NAME[c.type]}, speed ${c.speed}, +${c.x}`)}"` : '';
  return `<${tag} class="card ${cls}" data-t="${c.type}"${a}>
    <div class="card-band"><span>${TYPE_NAME[c.type]}</span><span>${c.weight}</span></div>
    <div class="card-name">${esc(c.name)}</div>
    <div class="card-stats"><div class="stat speed"><i>Speed</i><b>${c.speed}</b></div><div class="stat"><i>Hit</i><b>+${c.x}</b></div></div>
  </${tag}>`;
}
const back = (label = 'GB') => `<div class="card card-back"><span>${label}</span></div>`;
const mini = (c) => `<span class="mini" data-t="${c.type}"><span>${esc(c.name)}</span><b>${c.speed} · +${c.x}</b></span>`;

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
function hud(G, i, persp) {
  const p = G.players[i], cfg = G.cfg, start = DECK_SIZE - cfg.hand;
  const flags = [], hp = health(G, i), pos = sideOf(G.marker, i);
  if (G.token === i) flags.push('<span class="flag tok">Advantage token</span>');
  if (pos === -cfg.track && cfg.splat) flags.push('<span class="flag wallf">Cornered</span>');
  if (hp <= 3) flags.push('<span class="flag lethal">Low</span>');
  const w = Math.max(0, Math.min(100, (100 * hp) / start));
  return `<section class="hud" aria-label="${esc(p.name)}">
    <div class="hud-head"><span class="hud-name">${esc(p.name)}</span><span class="hud-who">${esc(FIGHTERS[p.fighter].name)}</span><div class="hud-flags">${flags.join('')}</div></div>
    <div class="lifebar"><div class="hp" aria-hidden="true"><div class="hp-fill${hp <= 3 ? ' low' : ''}" style="width:${w}%"></div></div><div class="hp-num">${hp < 0 ? 'Out' : hp}<small> / ${start} deck${G.phase === 'done' ? ' after drawing' : ''}</small></div></div>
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
function damageLine(G, c, i) {
  const P = G.players[i], name = esc(P.name), lost = c.lost[i], th = their(G, i), they = isYou(G, i) ? 'you' : 'they';
  const bits = [];
  if (i !== c.w) bits.push(`${th} ${esc(c.picks[i].name)} is discarded`);
  if (c.fromHand[i]) bits.push(`${they} discard ${c.fromHand[i]} from hand${c.discarded[i].length ? ` (${c.discarded[i].map((x) => esc(x.name)).join(', ')})` : ''}`);
  if (c.overflow?.[i]?.length) bits.push(`${c.overflow[i].length} more come off the top of ${th} deck`);
  return `<div><b>${name}</b><span>${bits.length ? bits.join('; ') : 'nothing'}: ${lost} card${lost === 1 ? '' : 's'} of health.</span></div>`;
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
  const narr = [`<div><b>Track</b><span>${wallLine(G, c)}</span></div>`];
  if (G.phase === 'done' || G.phase === 'over') {
    narr.push(damageLine(G, c, 1 - w));
    if (c.lost[w]) narr.push(damageLine(G, c, w));
    narr.push(`<div><b>Back</b><span>${isYou(G, w) ? 'Your' : poss(G, w)} ${esc(c.picks[w].name)} goes back to ${their(G, w)} hand, face up.</span></div>`);
  }
  let ask = '';
  const me = persp, human = m.humans[me];
  if (G.phase === 'discard' && c.pending.includes(me) && human) {
    const n = c.fromHand[me], why = me === w ? `your Armour backed you into your own wall` : `you lost the clash (+${c.x}${c.wall.hurt[me] ? `, plus ${c.wall.hurt[me]} from the ${c.wall.cash ? 'Throw cash' : 'wall splat'}` : ''})`;
    ask = `<div class="ask"><h3>Discard ${n}</h3><p>Pick ${n} card${n > 1 ? 's' : ''} from your hand to discard (face up): ${why}.${c.fromDeck[me] ? ` ${c.fromDeck[me]} more come off the top of your deck.` : ''}</p>
      <div class="actions"><button class="btn" data-act="discard-go" ${U.marked.size === n ? '' : 'disabled'}>Discard ${U.marked.size}/${n}</button></div></div>`;
  } else if (G.phase !== 'done' && G.phase !== 'over') {
    const who = toAct(G).map((i) => P[i].name).join(', ');
    ask = `<div class="ask"><p>Waiting for ${esc(who)} to discard…</p></div>`;
  }
  const next = G.phase === 'done' && m.mode !== 'watch' ? `<div class="actions"><button class="btn" data-act="next">Next round</button></div>` : '';
  return `<section class="clash" aria-live="polite"><div class="clash-cards">${face(1 - persp)}<span class="vs">VS</span>${face(persp)}</div>
    <div class="outcome"><b>${esc(P[w].name)} wins the clash</b><span>${whyLine(c, G)}</span></div><div class="narr">${narr.join('')}</div>${ask}${next}</section>`;
}
function handView(G, persp) {
  const m = U.m, p = G.players[persp], human = m.humans[persp];
  const hide = m.mode === 'hot' && (G.phase === 'done' || U.cover);
  if (hide) return `<section class="hand-wrap"><div class="row"><h3>${esc(p.name)}'s hand</h3><span class="muted small">Hidden while the device is passed.</span></div></section>`;
  const picking = G.phase === 'pick' && human && !G.picks[persp];
  const discarding = G.phase === 'discard' && human && G.cur.pending.includes(persp);
  const cards = p.hand.map((c) => {
    if (picking) return `<div>${cardFace(c, { button: true, act: 'pick', cls: p.known.has(c.id) ? 'known' : '' })}</div>`;
    if (discarding) return `<div>${cardFace(c, { button: true, act: 'mark', cls: (U.marked.has(c.id) ? 'marked ' : '') + (p.known.has(c.id) ? 'known' : '') })}</div>`;
    return `<div>${cardFace(c, { cls: p.known.has(c.id) ? 'known' : '' })}</div>`;
  });
  const missing = TYPES.filter((t) => !p.hand.some((c) => c.type === t)).map((t) => TYPE_NAME[t]);
  return `<section class="hand-wrap"><div class="row"><h3>${p.name === 'You' ? 'Your hand' : esc(p.name) + "'s hand"}</h3><span class="muted small">${p.hand.filter((c) => p.known.has(c.id)).length} seen by the other player${missing.length ? ` · no ${missing.join(' or ')}` : ''}</span></div>
    <div class="hand">${cards.join('')}</div></section>`;
}
function poolView(G, persp) {
  const op = G.players[1 - persp], gone = new Set([...op.discard, ...op.hand.filter((c) => op.known.has(c.id))].map((c) => c.id));
  const left = decklist(op.fighter).filter((c) => !gone.has(c.id));
  const rows = TYPES.map((t) => `<span class="t" data-t="${t}"><span class="tdot"></span>${TYPE_NAME[t]}</span>${['Fast', 'Mid', 'Heavy'].map((wt) => `<span class="num">${left.filter((c) => c.type === t && c.weight === wt).length}</span>`).join('')}`);
  return `<div class="panel stack" style="gap:8px"><h3>${esc(op.name)}: unseen cards</h3><p class="muted small">In their deck or hidden hand (${left.length}). Their hidden cards (${op.hand.length - op.hand.filter((c) => op.known.has(c.id)).length}) come from these.</p>
    <div class="pool"><span class="h">Type</span><span class="h">Fast</span><span class="h">Mid</span><span class="h">Heavy</span>${rows.join('')}</div></div>`;
}
function logView(G, persp) {
  const P = G.players;
  const rows = G.rounds.slice().reverse().map((r) => {
    const s = r.wall, tag = s.cash ? ` · cash ${s.cash}` : '', sp = s.splat !== null ? ` · ${esc(P[s.splat].name)} splat` : '';
    const mk = (m) => { const v = sideOf(m, persp); return v === 0 ? '0' : v > 0 ? `+${v}` : `${v}`; };
    return `<div class="log-row"><b>${r.round}</b><div class="stack" style="gap:3px"><div class="vsline">${mini(r.picks[0])}<span class="muted small">v</span>${mini(r.picks[1])}</div>
      <span class="small">${esc(P[r.w].name)} won (${r.why})${tag}${sp}. Lost ${r.lost[0]}–${r.lost[1]}; health ${r.deckEnd.map((d) => (d < 0 ? 'out' : d)).join('–')}; marker ${mk(r.markerStart)} → ${mk(r.markerEnd)}.</span></div></div>`;
  });
  return `<div class="panel stack" style="gap:8px"><h3>Round log</h3><p class="muted small">Marker from your side: + is towards ${esc(P[1 - persp].name)}'s wall.</p><div class="log">${rows.join('') || '<p class="muted small">Nothing yet.</p>'}</div></div>`;
}
function overView(G) {
  const m = U.m, w = G.winner, P = G.players;
  const youWon = m.mode === 'ai' ? (w === 0 ? 'You win' : 'Partner wins') : `${esc(P[w]?.name || 'Nobody')} wins`;
  const ca = cashesOf(G), sp = splatsOn(G);
  return `<section class="clash"><div class="ko">K.O.</div><div class="outcome"><b>${youWon}</b><span>${esc(m.conceded ? `${P[1 - w].name} conceded` : G.outReason)} after ${G.round} rounds.</span></div>
    <div class="narr">${[0, 1].map((i) => `<div><b>${esc(P[i].name)}</b><span>${P[i].deck.length} left in deck · ${ca[i]} Throw cash${ca[i] === 1 ? '' : 'es'} won · splatted ${sp[i]} time${sp[i] === 1 ? '' : 's'}</span></div>`).join('')}</div>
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
  const cover = U.cover ? `<div class="overlay" role="dialog" aria-modal="true"><div class="overlay-box"><h2>Pass to ${esc(G.players[U.cover.to].name)}</h2><p class="muted">${{ pick: 'to pick a card', discard: 'to choose discards' }[U.cover.why] || ''}. Your hand shows when you're ready.</p><button class="btn" data-act="uncover">I'm ${esc(G.players[U.cover.to].name)}</button></div></div>` : '';
  return `<div class="table"><div class="board">${board.join('')}</div><aside class="side">${side.join('')}</aside></div>${cover}`;
}

// ---- views: setup ---------------------------------------------------------------------------------
const changedKeys = () => Object.keys(DEFAULTS).filter((k) => U.settings[k] !== DEFAULTS[k]);
const SET_LABEL = { hand: 'hand size', track: 'track length', cashPer: 'Throw cash', splat: 'wall splat' };
function setupView() {
  const p = U.prefs;
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-act="pref" data-k="${key}" data-v="${v}" aria-pressed="${p[key] === v}">${l}</button>`).join('')}</div>`;
  const picker = (side, label) => `<div class="stack" style="gap:8px"><span class="label">${label}</span><div class="fighters">${Object.values(FIGHTERS).map((f) => `<button class="fpick" data-act="side" data-side="${side}" data-v="${f.id}" aria-pressed="${p.sides[side] === f.id}"><strong>${f.name}</strong><span>${esc(f.blurb)}</span></button>`).join('')}</div></div>`;
  const changed = changedKeys();
  return `<div class="setup">
    <div class="stack" style="gap:8px"><h1>Guardbreakers: the wall track</h1><p class="lede">Branch B playtest table. Your deck is your health. A shared marker sits between you: Strikes push it towards the loser's wall, Armour gives ground, and a Throw cashes the distance from the centre. Get pushed off your end and you're splatted.</p></div>
    <div class="grid2">
      <div class="stack" style="gap:8px"><span class="label">Mode</span>${seg('mode', [['ai', 'Against the partner'], ['hot', 'Two players, one device'], ['watch', 'Watch two partners']])}</div>
      ${p.mode !== 'hot' ? `<div class="stack" style="gap:8px"><span class="label">${p.mode === 'watch' ? 'Partner A' : 'Partner'}</span>${seg('level', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}<p class="muted small">${esc(LEVELS[p.level].blurb)}</p></div>` : ''}
      ${p.mode === 'watch' ? `<div class="stack" style="gap:8px"><span class="label">Partner B</span>${seg('watchB', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}</div>` : ''}
    </div>
    <div class="pickers">${picker(0, p.mode === 'ai' ? 'Your fighter' : p.mode === 'hot' ? 'Player 1' : 'Side A')}${picker(1, p.mode === 'ai' ? "Partner's fighter" : p.mode === 'hot' ? 'Player 2' : 'Side B')}</div>
    <div class="row"><label class="check"><input type="checkbox" data-act="notes" ${p.notes ? 'checked' : ''}> Board notes (lethal range, the cash, the walls, the token)</label></div>
    <div class="row"><button class="btn" data-act="start">Start the match</button><span class="muted small">${changed.length ? `Settings changed from the tested version: ${changed.map((k) => SET_LABEL[k]).join(', ')}.` : esc(TESTED)}</span></div>
    <p class="muted small">Partner strength in the sim (even decks): Hard beats Easy about 67 games in 100. Hard punishes habits; Medium can't be exploited but doesn't exploit you either, so it's a poor test of whether you read the board.</p>
  </div>`;
}

// ---- views: rules, decks, lab, log, settings ----------------------------------------------------
function rulesView() {
  const s = U.settings, L = s.track, vals = Array.from({ length: L + 1 }, (_, k) => k * s.cashPer);
  return `<div class="rules"><h1>The rules</h1>
    <p class="lede">The wall track, as simmed on 1 December 2026. Settings can change the track's numbers; these are the current ones.</p>
    <div class="tri"><span class="t" data-t="S">Strike</span> beats <span class="t" data-t="T">Throw</span> beats <span class="t" data-t="A">Armour</span> beats <span class="t" data-t="S">Strike</span></div>
    <h3>Set-up</h3><ul><li>Each player has a ${DECK_SIZE}-card deck: per type, 3 fast (speed 4, +1), 3 mid (speed 3, +2) and 3 heavy (speed 1, +3). A fighter's lean swaps one fast card of its type for a heavy one.</li>
      <li>A track of ${2 * L + 1} spaces lies between the players: a centre and ${L} a side. Each player's wall is the end on their side. The marker starts in the centre.</li>
      <li>Shuffle and draw ${s.hand}. One player, chosen at random, holds the advantage token.</li></ul>
    <h3>Each round</h3><ol>
      <li><b>Draw</b> back up to ${s.hand}. If you need more cards than your deck holds, you're out and you lose.</li>
      <li><b>Pick</b> a card face down; both reveal together.</li>
      <li><b>Who wins:</b> different types follow the triangle. Same type: the faster card (higher speed) wins. An exact speed tie: the advantage token's holder wins, then passes the token to the other player.</li>
      <li><b>The loss:</b> the loser discards their played card, plus the winning card's +x from hand, their choice, face up. If their hand runs out, the rest comes off the top of their deck. The winner's card goes back to their hand, face up.</li>
      <li><b>The track</b> (only the winner moves it):<ul>
        <li><b>Strike win:</b> the marker moves 1 towards the loser's wall. Pressure pushes them back.</li>
        <li><b>Armour win:</b> the marker moves 1 towards the winner's own wall. The hit is absorbed, but you give ground.</li>
        <li><b>Throw win:</b> the loser discards ${s.cashPer === 1 ? '1 more for each step' : `${s.cashPer} more for each step`} the marker is from the centre, on either side (${vals.join(' / ')} from the centre out); then it goes back to the centre. The grab that escapes the corner.</li>
        ${s.splat ? `<li><b>Wall splat:</b> if the marker would go past your end (their Strike, or your own Armour), you take +${s.splat} (from hand, then deck) and it stays at the end.</li>` : '<li><b>No wall splat</b> (set in Settings): the marker just stops at the end.</li>'}
      </ul></li>
    </ol>
    <h3>So</h3><ul><li>A loss costs your played card plus the +x: 2 to 4 cards, more on a Throw cash or a splat.</li><li>Every clash has one loser, so there are no draws.</li><li>Cornered, Armour stops their splatting Strike, but winning with it backs you into your own wall; a Throw gets you out and cashes on them.</li></ul>
  </div>`;
}
function decksView() {
  return `<div class="stack"><h1>Decks</h1><p class="lede">${DECK_SIZE} cards each, no costs: speed against damage is the only trade-off. Speed reads higher = faster.</p>
    ${Object.values(FIGHTERS).map((f) => `<section class="stack" style="gap:10px"><div class="row"><h2>${f.name}</h2><span class="muted">${esc(f.blurb)}</span></div>
      ${TYPES.map((t) => `<div class="cards-grid">${decklist(f.id).filter((c) => c.type === t).map((c) => `<div>${cardFace(c)}</div>`).join('')}</div>`).join('')}</section>`).join('')}</div>`;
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
      <div class="stat-tile"><span class="label">Seat 1 wins</span><b>${pct(r.seat1 / n)}</b><span class="muted small">sides swap seats each game</span></div></div>`;
  }
  return `<div class="stack"><h1>Lab</h1><p class="lede">Partner against partner, many games, with the current settings. Sides swap seats every game. Medium is slow (about a third of a second a game).</p>
    <div class="grid2"><label class="field"><span>Side A partner</span>${opt('a', lv)}</label><label class="field"><span>Side A fighter</span>${opt('fa', fs)}</label>
      <label class="field"><span>Side B partner</span>${opt('b', lv)}</label><label class="field"><span>Side B fighter</span>${opt('fb', fs)}</label>
      <label class="field"><span>Games</span>${opt('n', [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1,000']])}</label></div>
    <div class="row"><button class="btn" data-act="lab-run" ${L.running ? 'disabled' : ''}>${L.running ? 'Running…' : 'Run'}</button>${L.running ? `<button class="btn ghost small" data-act="lab-stop">Stop</button>` : ''}</div>
    ${L.running || L.res ? `<div class="progress"><div style="width:${(100 * L.done) / L.n}%"></div></div>` : ''}${res}</div>`;
}
function logTab() {
  const all = U.games.filter((g) => g.humans?.some(Boolean));
  const gs = all.filter((g) => g.rules === RULES_ID), old = all.length - gs.length;
  const vs = {};
  for (const g of gs.filter((g) => g.mode === 'ai')) { const k = g.levels?.[1] || '?'; const e = (vs[k] ||= { n: 0, w: 0 }); e.n++; if (g.winner === 0) e.w++; }
  const lens = gs.map((g) => g.rounds).sort((a, b) => a - b), med = lens.length ? lens[lens.length >> 1] : 0;
  const ca = gs.reduce((s, g) => s + (g.cashes?.[0] || 0) + (g.cashes?.[1] || 0), 0), sp = gs.reduce((s, g) => s + (g.splats?.[0] || 0) + (g.splats?.[1] || 0), 0);
  const when = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const setTxt = (g) => { const s = g.settings || {}; const d = Object.keys(DEFAULTS).filter((k) => s[k] !== undefined && s[k] !== DEFAULTS[k]); return d.length ? d.map((k) => `${SET_LABEL[k]} ${s[k]}`).join(', ') : 'tested'; };
  const rows = gs.map((g) => `<tr><td>${esc(when(g.finishedAt))}</td><td>${g.mode === 'ai' ? `Partner (${esc(LEVELS[g.levels?.[1]]?.name || '?')})` : 'Two players'}</td><td>${esc(g.fighters.map((f) => FIGHTERS[f]?.name || f).join(' v '))}</td>
    <td>${esc(g.winner >= 0 ? g.names[g.winner] : 'Draw')}${g.concede ? ' (concede)' : ''}</td><td class="r">${g.rounds}</td><td class="r">${(g.cashes || []).join('–')}</td><td class="r">${(g.splats || []).join('–')}</td><td>${esc(setTxt(g))}</td>
    <td>${U.logConfirm === g.id ? `<button class="link" data-act="log-del" data-id="${esc(g.id)}">Delete?</button>` : `<button class="link" data-act="log-ask" data-id="${esc(g.id)}">Remove</button>`}</td></tr>`).join('');
  return `<div class="stack"><h1>Playtest log</h1><p class="lede">Every finished wall-track game with a person in it, with the settings it ran under. ${U.backend === 'db' ? 'Saved to this page: it syncs across devices, and Claude can read it.' : 'Saved in this browser only.'}${old ? ` ${old} earlier game${old === 1 ? '' : 's'} under the 29 November Charge rules ${old === 1 ? 'is' : 'are'} kept but not shown; they're in the JSON copy.` : ''}</p>
    <div class="stats"><div class="stat-tile"><span class="label">Games</span><b>${gs.length}</b></div><div class="stat-tile"><span class="label">Median length</span><b>${med}</b><span class="muted small">rounds</span></div>
      <div class="stat-tile"><span class="label">Cashes / splats</span><b>${gs.length ? (ca / gs.length).toFixed(1) : 0} / ${gs.length ? (sp / gs.length).toFixed(1) : 0}</b><span class="muted small">a game</span></div>
      ${Object.entries(vs).map(([k, e]) => `<div class="stat-tile"><span class="label">You v ${esc(LEVELS[k]?.name || k)}</span><b>${e.w}–${e.n - e.w}</b><span class="muted small">${pct(e.w / e.n)}</span></div>`).join('')}</div>
    <div class="row"><button class="btn ghost small" data-act="log-copy" ${all.length ? '' : 'disabled'}>Copy the log as JSON</button></div>
    ${gs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Against</th><th>Fighters</th><th>Winner</th><th class="r">Rounds</th><th class="r">Cashes</th><th class="r">Splats</th><th>Settings</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">No wall-track games yet. Finish a match on the Play tab.</p>'}</div>`;
}
function settingsView() {
  const s = U.settings;
  const sel = (k, label, opts, note) => `<label class="field"><span>${label}</span><select data-act="set" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${s[k] === v ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="muted small" style="font-weight:400">${note}</span></label>`;
  return `<div class="stack"><h1>Settings</h1><p class="lede">The rules' numbers for new matches. Every logged game records the settings it ran under. ${U.backend === 'db' ? 'Saved to this page.' : 'Saved in this browser.'}</p>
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
  root.innerHTML = `<header class="top"><div class="top-inner"><div class="brand"><b>GUARDBREAKERS</b><span>Playtest table · Branch B, the wall track</span></div>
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
    case 'mark': { const id = +el.dataset.id, n = G.cur.fromHand[persp]; if (U.marked.has(id)) U.marked.delete(id); else if (U.marked.size < n) U.marked.add(id); break; }
    case 'discard-go': discard(G, persp, [...U.marked]); U.marked = new Set(); advance(); return;
    case 'next': nextRound(G); if (m.mode === 'hot') U.cover = { to: 0, why: 'pick' }; advance(); return;
    case 'uncover': m.persp = U.cover.to; U.cover = null; break;
    case 'concede': if (G.phase !== 'over') { G.winner = 1 - persp; G.phase = 'over'; G.outReason = `${G.players[persp].name} conceded`; m.conceded = true; advance(); } return;
    case 'rematch': { U.prefs.sides = G.players.map((p) => p.fighter); startMatch(); return; }
    case 'leave': if (m) clearTimeout(m.timer); U.m = null; U.cover = null; break;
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
    const v = Math.round(+el.value); if (!Number.isFinite(v)) return;
    saveSettings({ ...U.settings, [el.dataset.k]: v }); render();
  }
});

// ---- the lab: partner against partner, in chunks so the page stays responsive -----------------
function runLab() {
  const L = U.lab;
  L.running = true; L.done = 0; L.res = { n: 0, winsA: 0, draws: 0, rounds: 0, cashes: 0, cashCards: 0, splats: 0, self: 0, centre: 0, clashes: 0, seat1: 0 };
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
      for (const x of G.rounds) {
        r.clashes++; if (x.markerStart === 0) r.centre++;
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
