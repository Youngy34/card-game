// Guardbreakers Branch B playtest page: the UI. Rules and bots are in core.js.
import { TYPES, TYPE_NAME, DEFAULTS, FIGHTERS, LEVELS, decklist, newGame, pick, decideSuper, decideBurst, discard, nextRound, toAct, botAct, makeBot, view, rng, damage, notes, canSuper, canBurst, playBots, health } from './core.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => (100 * x).toFixed(1) + '%';
const LS = {
  get(k, d) { try { const v = localStorage.getItem('gbB.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  put(k, v) { try { localStorage.setItem('gbB.' + k, JSON.stringify(v)); } catch { /* fine */ } },
};

// ---- app state ---------------------------------------------------------------------------------
const TABS = [['play', 'Play'], ['rules', 'Rules'], ['decks', 'Decks'], ['lab', 'Lab'], ['log', 'Playtest log'], ['settings', 'Settings']];
const U = {
  tab: TABS.some((t) => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'play',
  prefs: { mode: 'ai', level: 'hard', sides: ['even', 'even'], notes: true, ...LS.get('prefs', {}) },
  settings: { ...DEFAULTS, ...LS.get('settings', {}) },
  m: null, marked: new Set(), sel: null, cover: null, toast: null,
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
    db.doc('settings/match').onSnapshot((snap) => {
      const d = snap.exists ? snap.data() : null;
      if (d && d.settings) { U.settings = { ...DEFAULTS, ...d.settings }; render(); }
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
  U.settings = { ...DEFAULTS, ...s }; LS.put('settings', U.settings);
  if (U.backend === 'db') { try { await U.db.doc('settings/match').set({ settings: U.settings, updatedAt: Date.now() }); } catch { toast('Saved in this browser only'); } }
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
  U.marked = new Set(); U.sel = null; U.cover = mode === 'hot' ? { to: 0, why: 'pick' } : null;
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
  if (G.phase === 'over' && !m.saved) { m.saved = true; saveGame(record(m)); }
  // hot-seat: show the hands only to the player who acts
  if (m.mode === 'hot' && G.phase !== 'over' && G.phase !== 'done') {
    const who = toAct(G).filter((i) => m.humans[i]);
    if (who.length && !who.includes(m.persp)) U.cover = { to: who[0], why: G.phase };
  }
  if (m.mode === 'watch' && G.phase !== 'over') { clearTimeout(m.timer); m.timer = setTimeout(() => { if (U.m === m && G.phase === 'done') { nextRound(G); advance(); } }, U.watchSpeed); }
  render();
}
function record(m) {
  const G = m.G;
  return {
    id: m.id, startedAt: m.started, finishedAt: Date.now(), mode: m.mode, levels: m.levels, humans: m.humans,
    names: G.players.map((p) => p.name), fighters: G.players.map((p) => p.fighter), settings: G.cfg, seed: G.seed,
    winner: G.winner, rounds: G.round, end: G.outReason, concede: !!m.conceded,
    supers: [0, 1].map((i) => G.rounds.filter((r) => r.super && r.w === i).length),
    bursts: [0, 1].map((i) => G.rounds.filter((r) => r.burst && r.w !== i).length),
    deckEnd: G.players.map((p) => p.deck.length),
    log: G.rounds.map((r) => ({ r: r.round, p: r.picks.map((c) => `${c.type}${c.rank}+${c.x}`), w: r.w, why: r.why, s: r.super ? 1 : 0, b: r.burst ? 1 : 0, lost: r.lost, deck: r.deckEnd, ch: r.chargeEnd })),
  };
}

// ---- views: cards ---------------------------------------------------------------------------------
function cardFace(c, { button = false, cls = '', act = '', disabled = false, extra = '' } = {}) {
  const tag = button ? 'button' : 'div';
  const a = button ? ` data-act="${act}" data-id="${c.id}"${disabled ? ' disabled' : ''} aria-label="${esc(`${c.name}: ${TYPE_NAME[c.type]}, speed ${c.rank}, +${c.x}`)}"` : '';
  return `<${tag} class="card ${cls}" data-t="${c.type}"${a}>
    <div class="card-band"><span>${TYPE_NAME[c.type]}</span><span>${c.heavy ? 'Heavy' : 'Light'}</span></div>
    <div class="card-name">${esc(c.name)}</div>
    <div class="card-stats"><div class="stat speed"><i>Speed</i><b>${c.rank}</b></div><div class="stat"><i>Hit</i><b>+${c.x}</b></div></div>${extra}
  </${tag}>`;
}
const back = (label = 'GB') => `<div class="card card-back"><span>${label}</span></div>`;
const mini = (c) => `<span class="mini" data-t="${c.type}"><span>${esc(c.name)}</span><b>${c.rank} · +${c.x}</b></span>`;
function battery(n, cap) {
  return `<span class="battery${n >= cap ? ' full' : ''}" aria-label="Charge ${n} of ${cap}">${Array.from({ length: cap }, (_, k) => `<span class="cell${k < n ? ' on' : ''}"></span>`).join('')}</span>`;
}

// ---- views: the table ------------------------------------------------------------------------------
function hud(G, i, persp) {
  const p = G.players[i], cfg = G.cfg, start = cfg.deckSize - cfg.hand;
  const isMe = i === persp;
  const flags = [], hp = health(G, i);
  if (G.token === i) flags.push('<span class="flag tok">Advantage token</span>');
  if (cfg.burst && p.charge.length >= cfg.burstPrice) flags.push('<span class="flag charge">Can Burst</span>');
  if (p.charge.length >= cfg.superPrice) flags.push('<span class="flag charge">Can Super</span>');
  if (hp <= 3) flags.push('<span class="flag lethal">Low</span>');
  const w = Math.max(0, Math.min(100, (100 * hp) / start));
  return `<section class="hud" aria-label="${esc(p.name)}">
    <div class="hud-head"><span class="hud-name">${esc(p.name)}</span><span class="hud-who">${esc(FIGHTERS[p.fighter].name)}${isMe ? '' : ''}</span><div class="hud-flags">${flags.join('')}</div></div>
    <div class="lifebar"><div class="hp" aria-hidden="true"><div class="hp-fill${hp <= 3 ? ' low' : ''}" style="width:${w}%"></div></div><div class="hp-num">${hp < 0 ? 'Out' : hp}<small> / ${start} deck${G.phase === 'done' ? ' after drawing' : ''}</small></div></div>
    <div class="hud-row">
      <span class="count">${battery(p.charge.length, cfg.chargeCap)} Charge <b>${p.charge.length}</b></span>
      <span class="count">Hand <b>${p.hand.length}</b></span>
      <span class="count">Discards <b>${p.discard.length}</b></span>
      ${p.charge.length ? `<span class="row" style="gap:4px">${p.charge.map(mini).join('')}</span>` : ''}
    </div>
  </section>`;
}
function oppHand(G, i, reveal) {
  const p = G.players[i];
  const cards = p.hand.map((c) => (reveal || p.known.has(c.id) ? cardFace(c, { cls: 'known' }) : back()));
  return `<div class="opp-hand" aria-label="${esc(p.name)}'s hand: ${p.hand.filter((c) => p.known.has(c.id)).length} of ${p.hand.length} seen">${cards.join('')}</div>`;
}
function whyLine(r, G) {
  const [a, b] = r.picks, W = r.picks[r.w], L = r.picks[1 - r.w];
  if (r.why === 'type') return `${TYPE_NAME[W.type]} beats ${TYPE_NAME[L.type]}`;
  if (r.why === 'speed') return `Same type: speed ${W.rank} beats speed ${L.rank}`;
  return `Exact speed tie: the advantage token decides (it passes to ${esc(G.players[1 - r.w].name)})`;
}
function clashView(G, persp) {
  const m = U.m, c = G.cur, P = G.players;
  if (G.phase === 'pick') {
    const mine = G.picks[persp];
    const waiting = toAct(G).filter((i) => i !== persp).map((i) => P[i].name);
    return `<section class="clash" aria-live="polite"><div class="clash-cards">${mine ? cardFace(mine, { cls: 'selected' }) : back('?')}<span class="vs">VS</span>${back('?')}</div>
      <div class="outcome"><b>Round ${G.round}</b><span>${mine ? `You've picked. ${waiting.length ? `Waiting for ${esc(waiting.join(', '))}.` : ''}` : m.humans[persp] ? 'Pick a card. Both cards are revealed together.' : 'Picking…'}</span></div></section>`;
  }
  if (!c || !c.picks) return '';
  const w = c.w, l = 1 - w;
  const top = 1 - persp, bottom = persp;
  const face = (i) => cardFace(c.picks[i], { cls: i === w ? 'won' : 'beaten' });
  const narr = [];
  narr.push(`<div><b>Result</b><span>${esc(P[w].name)} wins: ${whyLine(c, G)}.</span></div>`);
  const d = c.damage || damage(G);
  if (c.super) narr.push(`<div><b>Super</b><span>${esc(P[w].name)} spent ${G.cfg.superPrice} Charge to double the +${c.x} to +${c.x * 2}.</span></div>`);
  if (c.superAsked && !c.super) narr.push(`<div><b>Super</b><span>${esc(P[w].name)} held their Charge.</span></div>`);
  if (c.burst) narr.push(`<div><b>Burst</b><span>${esc(P[l].name)} spent ${G.cfg.burstPrice} Charge: they lose only their played card${c.super ? ', and the Super is cancelled' : ''}.</span></div>`);
  if (c.burstAsked && !c.burst) narr.push(`<div><b>Burst</b><span>${esc(P[l].name)} didn't Burst.</span></div>`);
  if (G.phase === 'done' || G.phase === 'over') {
    if (!c.burst) narr.push(`<div><b>Damage</b><span>${esc(P[l].name)} discards ${d.fromHand} from hand${d.fromDeck ? ` and ${c.overflow.length} off the top of the deck` : ''}${c.discarded?.length ? ` (${c.discarded.map((x) => esc(x.name)).join(', ')})` : ''}; their ${esc(c.picks[l].name)} goes ${esc(c.loserCard)}. They draw ${c.lost} next round.</span></div>`);
    else narr.push(`<div><b>Damage</b><span>${esc(P[l].name)} discards only their ${esc(c.picks[l].name)}. They draw 1 next round.</span></div>`);
    narr.push(`<div><b>Back</b><span>${esc(P[w].name)}'s ${esc(c.picks[w].name)} goes back to their hand, face up.</span></div>`);
  }
  let ask = '';
  const me = persp, human = m.humans[me];
  if (G.phase === 'super' && c.w === me && human) {
    const canB = canBurst(G);
    ask = `<div class="ask charge"><h3>Super?</h3><p>Spend ${G.cfg.superPrice} Charge to make ${esc(P[l].name)} lose ${c.x * 2 + 1} cards instead of ${c.x + 1}.${canB ? ` Their meter is full, so they can Burst it away${G.cfg.burstOrder === 'loser' ? '' : ' and your Charge is still spent'}.` : ''}</p>
      <div class="actions"><button class="btn charge" data-act="super-yes">Super</button><button class="btn ghost" data-act="super-no">Hold the Charge</button></div></div>`;
  } else if (G.phase === 'burst' && c.w !== me && human) {
    const loss = c.super ? c.x * 2 + 1 : c.x + 1;
    ask = `<div class="ask charge"><h3>Burst?</h3><p>${c.super ? `They Supered: you're about to lose ${loss} cards.` : G.cfg.burstOrder === 'loser' && canSuper(G) ? `They can Super after you decide. Without a Burst you lose ${c.x + 1} cards, or ${c.x * 2 + 1} if they Super.` : `You're about to lose ${loss} cards.`} Spend ${G.cfg.burstPrice} Charge to lose only your played card.</p>
      <div class="actions"><button class="btn charge" data-act="burst-yes">Burst</button><button class="btn ghost" data-act="burst-no">Take the hit</button></div></div>`;
  } else if (G.phase === 'discard' && c.w !== me && human) {
    const n = d.fromHand;
    ask = `<div class="ask"><h3>Discard ${n}</h3><p>Pick ${n} card${n > 1 ? 's' : ''} from your hand to discard (face up)${d.fromDeck ? `; ${d.fromDeck} more come off the top of your deck` : ''}. Your played card goes to your Charge${P[me].charge.length >= G.cfg.chargeCap ? ' (full, so it is discarded)' : ''}.</p>
      <div class="actions"><button class="btn" data-act="discard-go" ${U.marked.size === n ? '' : 'disabled'}>Discard ${U.marked.size}/${n}</button></div></div>`;
  } else if (G.phase !== 'done' && G.phase !== 'over') {
    const who = toAct(G).map((i) => P[i].name).join(', ');
    ask = `<div class="ask"><p>Waiting for ${esc(who)}…</p></div>`;
  }
  const next = G.phase === 'done' && m.mode !== 'watch' ? `<div class="actions"><button class="btn" data-act="next">Next round</button></div>` : '';
  const outcome = `${esc(P[w].name)} wins the clash`;
  return `<section class="clash" aria-live="polite"><div class="clash-cards">${face(top)}<span class="vs">VS</span>${face(bottom)}</div>
    <div class="outcome"><b>${outcome}</b><span>${whyLine(c, G)}</span></div><div class="narr">${narr.join('')}</div>${ask}${next}</section>`;
}
function handView(G, persp) {
  const m = U.m, p = G.players[persp], human = m.humans[persp];
  const hide = m.mode === 'hot' && (G.phase === 'done' || U.cover);
  if (hide) return `<section class="hand-wrap"><div class="row"><h3>${esc(p.name)}'s hand</h3><span class="muted small">Hidden while the device is passed.</span></div></section>`;
  const picking = G.phase === 'pick' && human && !G.picks[persp];
  const discarding = G.phase === 'discard' && human && G.cur.w !== persp;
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
  const op = G.players[1 - persp], gone = new Set([...op.discard, ...op.charge, ...op.hand.filter((c) => op.known.has(c.id))].map((c) => c.id));
  const left = decklist(op.fighter, G.cfg.deckSize).filter((c) => !gone.has(c.id));
  const rows = TYPES.map((t) => {
    const l = left.filter((c) => c.type === t && !c.heavy).length, h = left.filter((c) => c.type === t && c.heavy).length;
    return `<span class="t" data-t="${t}"><span class="tdot"></span>${TYPE_NAME[t]}</span><span class="num">${l}</span><span class="num">${h}</span>`;
  });
  return `<div class="panel stack" style="gap:8px"><h3>${esc(op.name)}: unseen cards</h3><p class="muted small">In their deck or hidden hand (${left.length}). Their hidden cards (${op.hand.length - op.hand.filter((c) => op.known.has(c.id)).length}) come from these.</p>
    <div class="pool"><span class="h">Type</span><span class="h">Light</span><span class="h">Heavy</span>${rows.join('')}</div></div>`;
}
function logView(G) {
  const rows = G.rounds.slice().reverse().map((r) => {
    const P = G.players;
    const tag = r.burst ? ' · Burst' : r.super ? ' · Super' : '';
    return `<div class="log-row"><b>${r.round}</b><div class="stack" style="gap:3px"><div class="vsline">${mini(r.picks[0])}<span class="muted small">v</span>${mini(r.picks[1])}</div>
      <span class="small">${esc(P[r.w].name)} won (${r.why === 'type' ? 'type' : r.why === 'speed' ? 'speed' : 'token'})${tag}; ${esc(P[1 - r.w].name)} lost ${r.lost}. Health ${r.deckEnd.map((d) => (d < 0 ? 'out' : d)).join('–')}, Charge ${r.chargeEnd[0]}–${r.chargeEnd[1]}.</span></div></div>`;
  });
  return `<div class="panel stack" style="gap:8px"><h3>Round log</h3><div class="log">${rows.join('') || '<p class="muted small">Nothing yet.</p>'}</div></div>`;
}
function overView(G) {
  const m = U.m, w = G.winner, P = G.players;
  const youWon = m.mode === 'ai' ? (w === 0 ? 'You win' : 'Partner wins') : `${esc(P[w]?.name || 'Nobody')} wins`;
  const sup = [0, 1].map((i) => G.rounds.filter((r) => r.super && r.w === i).length), bur = [0, 1].map((i) => G.rounds.filter((r) => r.burst && r.w !== i).length);
  return `<section class="clash"><div class="ko">K.O.</div><div class="outcome"><b>${youWon}</b><span>${esc(m.conceded ? `${P[1 - w].name} conceded` : G.outReason)} after ${G.round} rounds.</span></div>
    <div class="narr">${[0, 1].map((i) => `<div><b>${esc(P[i].name)}</b><span>${P[i].deck.length} left in deck · ${sup[i]} Super${sup[i] === 1 ? '' : 's'} · ${bur[i]} Burst${bur[i] === 1 ? '' : 's'} · ${P[i].charge.length} Charge unspent</span></div>`).join('')}</div>
    <p class="muted small">${m.saved ? `Saved to the playtest log${U.backend === 'db' ? ' (this page)' : ' (this browser)'}.` : ''}</p>
    <div class="actions"><button class="btn" data-act="rematch">Rematch</button><button class="btn ghost" data-act="leave">New match</button></div></section>`;
}
function tableView() {
  const m = U.m, G = m.G;
  const persp = m.mode === 'hot' ? m.persp : 0;
  const board = [hud(G, 1 - persp, persp), oppHand(G, 1 - persp, m.mode === 'watch' || G.phase === 'over'), G.phase === 'over' ? overView(G) : clashView(G, persp), hud(G, persp, persp), handView(G, persp)];
  const side = [];
  if (U.prefs.notes && G.phase !== 'over') side.push(`<div class="panel stack" style="gap:8px"><h3>Board notes</h3><ul class="notes">${notes(G, persp).map((n) => `<li class="${n.k}">${esc(n.t)}</li>`).join('')}</ul></div>`);
  side.push(poolView(G, persp));
  side.push(logView(G));
  const ctl = m.mode === 'watch' ? `<div class="panel row"><label class="field" style="width:160px"><span>Speed</span><select data-act="speed">${[[1600, 'Slow'], [900, 'Normal'], [300, 'Fast']].map(([v, l]) => `<option value="${v}" ${U.watchSpeed === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><button class="btn ghost small" data-act="leave">Stop</button></div>`
    : G.phase !== 'over' ? `<div class="row"><button class="link" data-act="concede">Concede</button>${m.mode === 'ai' ? `<span class="muted small">${esc(LEVELS[m.levels[1]].blurb)}</span>` : ''}</div>` : '';
  side.push(ctl);
  const cover = U.cover ? `<div class="overlay" role="dialog" aria-modal="true"><div class="overlay-box"><h2>Pass to ${esc(G.players[U.cover.to].name)}</h2><p class="muted">${{ pick: 'to pick a card', discard: 'to choose discards', super: 'to decide on a Super', burst: 'to decide on a Burst' }[U.cover.why] || ''}. Your hand shows when you're ready.</p><button class="btn" data-act="uncover">I'm ${esc(G.players[U.cover.to].name)}</button></div></div>` : '';
  return `<div class="table"><div class="board">${board.join('')}</div><aside class="side">${side.join('')}</aside></div>${cover}`;
}

// ---- views: setup ---------------------------------------------------------------------------------
function setupView() {
  const p = U.prefs;
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-act="pref" data-k="${key}" data-v="${v}" aria-pressed="${p[key] === v}">${l}</button>`).join('')}</div>`;
  const picker = (side, label) => `<div class="stack" style="gap:8px"><span class="label">${label}</span><div class="fighters">${Object.values(FIGHTERS).map((f) => `<button class="fpick" data-act="side" data-side="${side}" data-v="${f.id}" aria-pressed="${p.sides[side] === f.id}"><strong>${f.name}</strong><span>${esc(f.blurb)}</span></button>`).join('')}</div></div>`;
  const s = U.settings, changed = Object.keys(DEFAULTS).filter((k) => s[k] !== DEFAULTS[k]);
  return `<div class="setup">
    <div class="stack" style="gap:8px"><h1>Guardbreakers: deck as health</h1><p class="lede">Branch B playtest table. Your deck is your health: lose a clash and you lose the winner's +x plus the card you played, which goes to your Charge. Spend 3 Charge on a Super when you win, or a Burst when you lose.</p></div>
    <div class="grid2">
      <div class="stack" style="gap:8px"><span class="label">Mode</span>${seg('mode', [['ai', 'Against the partner'], ['hot', 'Two players, one device'], ['watch', 'Watch two partners']])}</div>
      ${p.mode !== 'hot' ? `<div class="stack" style="gap:8px"><span class="label">${p.mode === 'watch' ? 'Partner A' : 'Partner'}</span>${seg('level', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}<p class="muted small">${esc(LEVELS[p.level].blurb)}</p></div>` : ''}
      ${p.mode === 'watch' ? `<div class="stack" style="gap:8px"><span class="label">Partner B</span>${seg('watchB', Object.entries(LEVELS).map(([k, v]) => [k, v.name]))}</div>` : ''}
    </div>
    <div class="pickers">${picker(0, p.mode === 'ai' ? 'Your fighter' : p.mode === 'hot' ? 'Player 1' : 'Side A')}${picker(1, p.mode === 'ai' ? "Partner's fighter" : p.mode === 'hot' ? 'Player 2' : 'Side B')}</div>
    <div class="row"><label class="check"><input type="checkbox" data-act="notes" ${p.notes ? 'checked' : ''}> Board notes (lethal range, full meters, the token)</label></div>
    <div class="row"><button class="btn" data-act="start">Start the match</button><span class="muted small">${changed.length ? `Settings changed from the tested version: ${changed.map(esc).join(', ')}.` : 'Tested settings: price 3, Charge cap 3, Burst on (winner decides first), 24-card decks.'}</span></div>
    <p class="muted small">Partner strength in the sim (even decks): Hard beats Easy about 70 games in 100 and Medium beats Easy about 62; Hard and Medium are level with each other (51%). Hard punishes habits; Medium can't be exploited but doesn't exploit you either.</p>
  </div>`;
}

// ---- views: rules, decks, lab, log, settings ----------------------------------------------------
function rulesView() {
  const s = U.settings;
  return `<div class="rules"><h1>The rules</h1>
    <p class="lede">As simmed on 29 November 2026 (automatic loser Charge, Super, Burst). Settings can change the numbers; these are the current ones.</p>
    <div class="tri"><span class="t" data-t="S">Strike</span> beats <span class="t" data-t="T">Throw</span> beats <span class="t" data-t="A">Armour</span> beats <span class="t" data-t="S">Strike</span></div>
    <h3>Set-up</h3><ul><li>Each player has a ${s.deckSize}-card deck: ${s.deckSize / 3} of each type, half light (+1) and half heavy (+2), speeds 1–${s.deckSize / 3} (lower is faster). A fighter's lean adds +1 to one type.</li><li>Shuffle and draw ${s.hand}. One player, chosen at random, holds the advantage token.</li></ul>
    <h3>Each round</h3><ol>
      <li><b>Draw</b> back up to ${s.hand}. If you need more cards than your deck holds, you're out and you lose.</li>
      <li><b>Pick</b> a card face down; both reveal together.</li>
      <li><b>Who wins:</b> different types follow the triangle. Same type: the faster card (lower speed) wins. An exact speed tie: the advantage token's holder wins, then passes the token to the other player.</li>
      <li><b>Super</b> (the winner, ${s.superPrice} Charge): double the +x. The Charge is spent.</li>
      ${s.burst ? `<li><b>Burst</b> (the loser, ${s.burstPrice} Charge): lose only your played card, with no +x. A Burst cancels a Super, whose Charge is still spent. ${s.burstOrder === 'loser' ? 'The loser decides on a Burst first, then the winner on a Super.' : 'The winner decides on a Super first, then the loser on a Burst.'}</li>` : ''}
      <li><b>Damage:</b> the loser discards the winner's +x (doubled by a Super) from hand, their choice, face up. If their hand runs out, the rest comes off the top of their deck.</li>
      <li><b>Charge:</b> the loser's played card goes to their Charge pile, face up (at most ${s.chargeCap}; over that, it's discarded${s.burst ? ', and on a Burst it is discarded' : ''}).</li>
      <li><b>The winner's card</b> goes back to their hand, face up: the other player knows it while it stays there.</li>
    </ol>
    <h3>So a loss costs</h3><ul><li>the winner's +x plus your played card: 2 cards on a light hit, 3 on a heavy, one more against a lean; a Super adds the +x again${s.burst ? '; a Burst makes it 1' : ''}.</li><li>Every clash has one loser, so there are no draws.</li></ul>
  </div>`;
}
function decksView() {
  const s = U.settings;
  return `<div class="stack"><h1>Decks</h1><p class="lede">${s.deckSize} cards each (change it in Settings). Light cards are speed 1–${s.deckSize / 6}, heavy ${s.deckSize / 6 + 1}–${s.deckSize / 3}.</p>
    ${Object.values(FIGHTERS).map((f) => `<section class="stack" style="gap:10px"><div class="row"><h2>${f.name}</h2><span class="muted">${esc(f.blurb)}</span></div>
      ${TYPES.map((t) => `<div class="cards-grid">${decklist(f.id, s.deckSize).filter((c) => c.type === t).map((c) => `<div>${cardFace(c)}</div>`).join('')}</div>`).join('')}</section>`).join('')}</div>`;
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
      <div class="stat-tile"><span class="label">Supers a game</span><b>${(r.supA / n).toFixed(2)} / ${(r.supB / n).toFixed(2)}</b><span class="muted small">A / B</span></div>
      <div class="stat-tile"><span class="label">Bursts a game</span><b>${(r.burA / n).toFixed(2)} / ${(r.burB / n).toFixed(2)}</b><span class="muted small">A / B</span></div>
      <div class="stat-tile"><span class="label">Seat 1 wins</span><b>${pct(r.seat1 / n)}</b><span class="muted small">sides swap seats each game</span></div></div>`;
  }
  return `<div class="stack"><h1>Lab</h1><p class="lede">Partner against partner, many games, with the current settings. Sides swap seats every game. Medium is slow (about half a second a game).</p>
    <div class="grid2"><label class="field"><span>Side A partner</span>${opt('a', lv)}</label><label class="field"><span>Side A fighter</span>${opt('fa', fs)}</label>
      <label class="field"><span>Side B partner</span>${opt('b', lv)}</label><label class="field"><span>Side B fighter</span>${opt('fb', fs)}</label>
      <label class="field"><span>Games</span>${opt('n', [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1,000']])}</label></div>
    <div class="row"><button class="btn" data-act="lab-run" ${L.running ? 'disabled' : ''}>${L.running ? 'Running…' : 'Run'}</button>${L.running ? `<button class="btn ghost small" data-act="lab-stop">Stop</button>` : ''}</div>
    ${L.running || L.res ? `<div class="progress"><div style="width:${(100 * L.done) / L.n}%"></div></div>` : ''}${res}</div>`;
}
function logTab() {
  const gs = U.games.filter((g) => g.humans?.some(Boolean));
  const vs = {};
  for (const g of gs.filter((g) => g.mode === 'ai')) { const k = g.levels?.[1] || '?'; const e = (vs[k] ||= { n: 0, w: 0 }); e.n++; if (g.winner === 0) e.w++; }
  const lens = gs.map((g) => g.rounds).sort((a, b) => a - b), med = lens.length ? lens[lens.length >> 1] : 0;
  const sup = gs.reduce((s, g) => s + (g.supers?.[0] || 0) + (g.supers?.[1] || 0), 0), bur = gs.reduce((s, g) => s + (g.bursts?.[0] || 0) + (g.bursts?.[1] || 0), 0);
  const when = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const rows = gs.map((g) => `<tr><td>${esc(when(g.finishedAt))}</td><td>${g.mode === 'ai' ? `Partner (${esc(LEVELS[g.levels?.[1]]?.name || '?')})` : 'Two players'}</td><td>${esc(g.fighters.map((f) => FIGHTERS[f]?.name || f).join(' v '))}</td>
    <td>${esc(g.winner >= 0 ? g.names[g.winner] : 'Draw')}${g.concede ? ' (concede)' : ''}</td><td class="r">${g.rounds}</td><td class="r">${(g.supers || []).join('–')}</td><td class="r">${(g.bursts || []).join('–')}</td>
    <td>${U.logConfirm === g.id ? `<button class="link" data-act="log-del" data-id="${esc(g.id)}">Delete?</button>` : `<button class="link" data-act="log-ask" data-id="${esc(g.id)}">Remove</button>`}</td></tr>`).join('');
  return `<div class="stack"><h1>Playtest log</h1><p class="lede">Every finished game with a person in it, with the settings it ran under. ${U.backend === 'db' ? 'Saved to this page: it syncs across devices, and Claude can read it.' : 'Saved in this browser only.'}</p>
    <div class="stats"><div class="stat-tile"><span class="label">Games</span><b>${gs.length}</b></div><div class="stat-tile"><span class="label">Median length</span><b>${med}</b><span class="muted small">rounds</span></div>
      <div class="stat-tile"><span class="label">Supers / Bursts</span><b>${gs.length ? (sup / gs.length).toFixed(1) : 0} / ${gs.length ? (bur / gs.length).toFixed(1) : 0}</b><span class="muted small">a game</span></div>
      ${Object.entries(vs).map(([k, e]) => `<div class="stat-tile"><span class="label">You v ${esc(LEVELS[k]?.name || k)}</span><b>${e.w}–${e.n - e.w}</b><span class="muted small">${pct(e.w / e.n)}</span></div>`).join('')}</div>
    <div class="row"><button class="btn ghost small" data-act="log-copy" ${gs.length ? '' : 'disabled'}>Copy the log as JSON</button></div>
    ${gs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>When</th><th>Against</th><th>Fighters</th><th>Winner</th><th class="r">Rounds</th><th class="r">Supers</th><th class="r">Bursts</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">No games yet. Finish a match on the Play tab.</p>'}</div>`;
}
function settingsView() {
  const s = U.settings;
  const num = (k, label, min, max, note) => `<label class="field"><span>${label}</span><input type="number" min="${min}" max="${max}" step="1" value="${s[k]}" data-act="set" data-k="${k}"><span class="muted small" style="font-weight:400">${note}</span></label>`;
  return `<div class="stack"><h1>Settings</h1><p class="lede">The rules' numbers for new matches. Every logged game records the settings it ran under. ${U.backend === 'db' ? 'Saved to this page.' : 'Saved in this browser.'}</p>
    <div class="grid2">
      <label class="field"><span>Deck size</span><select data-act="set" data-k="deckSize">${[18, 24, 30].map((v) => `<option value="${v}" ${s.deckSize === v ? 'selected' : ''}>${v}${v === 24 ? ' (tested)' : ''}</option>`).join('')}</select><span class="muted small" style="font-weight:400">18 runs 8–9 rounds in the sim; 24 runs 12–14.</span></label>
      ${num('hand', 'Hand size', 3, 7, 'Tested at 5.')}
      ${num('superPrice', 'Super price (Charge)', 1, 6, 'Tested at 3; 2 made it too strong.')}
      ${num('chargeCap', 'Charge cap', 1, 8, 'Tested at 3. A cap above the price lets you hold a Super and a Burst.')}
      <label class="field"><span>Burst</span><select data-act="set" data-k="burst"><option value="true" ${s.burst ? 'selected' : ''}>On</option><option value="false" ${!s.burst ? 'selected' : ''}>Off</option></select></label>
      ${num('burstPrice', 'Burst price (Charge)', 1, 6, 'Tested at 3.')}
      <label class="field"><span>Who decides first</span><select data-act="set" data-k="burstOrder"><option value="winner" ${s.burstOrder === 'winner' ? 'selected' : ''}>The winner (Super, then Burst)</option><option value="loser" ${s.burstOrder === 'loser' ? 'selected' : ''}>The loser (Burst, then Super)</option></select></label>
    </div>
    <div class="row"><button class="btn ghost small" data-act="set-reset">Back to the tested settings</button></div></div>`;
}

// ---- render and events ------------------------------------------------------------------------------
const root = document.getElementById('app');
function render() {
  const conn = { connecting: 'Connecting…', db: '<b>Saved to this page</b> · the log syncs across devices', local: '<b>This browser only</b>', none: 'Not saving' }[U.backend];
  const body = U.tab === 'play' ? (U.m ? tableView() : setupView()) : U.tab === 'rules' ? rulesView() : U.tab === 'decks' ? decksView() : U.tab === 'lab' ? labView() : U.tab === 'log' ? logTab() : settingsView();
  root.innerHTML = `<header class="top"><div class="top-inner"><div class="brand"><b>GUARDBREAKERS</b><span>Playtest table · Branch B, deck as health</span></div>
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
    case 'super-yes': case 'super-no': decideSuper(G, a === 'super-yes'); advance(); return;
    case 'burst-yes': case 'burst-no': decideBurst(G, a === 'burst-yes'); advance(); return;
    case 'mark': { const id = +el.dataset.id, n = G.cur.damage.fromHand; if (U.marked.has(id)) U.marked.delete(id); else if (U.marked.size < n) U.marked.add(id); break; }
    case 'discard-go': discard(G, [...U.marked]); U.marked = new Set(); advance(); return;
    case 'next': nextRound(G); if (m.mode === 'hot') U.cover = { to: m.persp === 0 ? 0 : 0, why: 'pick' }; advance(); return;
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
    const k = el.dataset.k; let v = el.value;
    if (k === 'burst') v = v === 'true'; else if (k !== 'burstOrder') { v = Math.round(+v); if (!Number.isFinite(v)) return; }
    if (k === 'hand') v = Math.max(3, Math.min(7, v));
    saveSettings({ ...U.settings, [k]: v }); render();
  }
});

// ---- the lab: partner against partner, in chunks so the page stays responsive -----------------
function runLab() {
  const L = U.lab;
  L.running = true; L.done = 0; L.res = { n: 0, winsA: 0, draws: 0, rounds: 0, supA: 0, supB: 0, burA: 0, burB: 0, seat1: 0 };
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
        if (x.super) { if (x.w === aSeat) r.supA++; else r.supB++; }
        if (x.burst) { if (x.w !== aSeat) r.burA++; else r.burB++; }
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
