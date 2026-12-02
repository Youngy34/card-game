# Real-browser click-through of the built page (Playwright + Chrome).
# Needs python playwright and Chrome at /usr/bin/google-chrome. Build first: node deck-health/app/build.mjs
# python3 deck-health/app/clickthrough.py deck-health/app/dist/guardbreakers-branch-b-playtest.html /tmp/shots
# python3 -I clickthrough.py PAGE.html OUTDIR
import sys, os, random, json
from playwright.sync_api import sync_playwright

PAGE, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
URL = 'file://' + os.path.abspath(PAGE)
errors, notes = [], []
rnd = random.Random(7)

def shot(page, name, full=True):
    page.screenshot(path=os.path.join(OUT, name + '.png'), full_page=full)

def no_sideways(page, label):
    w = page.evaluate('[document.documentElement.scrollWidth, document.documentElement.clientWidth]')
    if w[0] > w[1] + 1:
        errors.append(f'{label}: sideways scroll {w}')
    return w

def tab(page, name):
    page.click(f'[data-act=tab][data-v={name}]')

def setup(page, mode, level=None, watchB=None):
    tab(page, 'play')
    if page.query_selector('[data-act=leave]'):
        page.click('[data-act=leave]')
    page.click(f'[data-act=pref][data-k=mode][data-v={mode}]')
    if level:
        page.click(f'[data-act=pref][data-k=level][data-v={level}]')
    if watchB:
        page.click(f'[data-act=pref][data-k=watchB][data-v={watchB}]')
    page.click('[data-act=start]')

def play_game(page, label, prefer_costed=True, shots=None, max_steps=600):
    """Play until the K.O. screen. Picks a costed card when one is in hand (to exercise costs) half the time."""
    shots = shots if shots is not None else {}
    seen = {'cost_ask': 0, 'discard_ask': 0, 'rounds': 0, 'cover': 0, 'costed_picks': 0}
    for step in range(max_steps):
        if page.query_selector('.ko'):
            break
        if page.query_selector('[data-act=uncover]'):
            seen['cover'] += 1
            if 'cover' in shots and not shots.get('cover_done'):
                shot(page, shots['cover'], full=False); shots['cover_done'] = True
            page.click('[data-act=uncover]'); continue
        picks = page.query_selector_all('[data-act=pick]')
        if picks:
            costed = [b for b in picks if 'costed' in (b.get_attribute('class') or '')]
            choice = rnd.choice(costed) if (prefer_costed and costed and rnd.random() < 0.6) else rnd.choice(picks)
            if choice in costed: seen['costed_picks'] += 1
            if 'pick' in shots and not shots.get('pick_done') and costed:
                shot(page, shots['pick']); shots['pick_done'] = True
            page.evaluate('(id) => document.querySelector(`[data-act=pick][data-id="${id}"]`).click()', choice.get_attribute('data-id')); continue
        marks = page.query_selector_all('[data-act=mark]')
        if marks:
            ask = page.query_selector('.ask h3')
            head = ask.inner_text() if ask else ''
            is_cost = head.lower().startswith('pay')
            seen['cost_ask' if is_cost else 'discard_ask'] += 1
            if is_cost and 'cost' in shots and not shots.get('cost_done'):
                shot(page, shots['cost'] + '-ask')
            # mark cards (in hand order) until the button enables; then, after an optional screenshot, confirm
            page.evaluate('''() => { for (let k = 0; k < 10; k++) { const go = document.querySelector('[data-act=discard-go]');
              if (go && !go.disabled) return; const m = [...document.querySelectorAll('[data-act=mark]')].find((x) => !x.classList.contains('marked')); if (!m) return; m.click(); } }''')
            if is_cost and 'cost' in shots and not shots.get('cost_done'):
                shot(page, shots['cost'] + '-marked')
            page.evaluate("document.querySelector('[data-act=discard-go]').click()")
            if is_cost and 'cost' in shots and not shots.get('cost_done'):
                shots['cost_done'] = True; shots['after_cost'] = True
            continue
        nxt = page.query_selector('[data-act=next]')
        if nxt:
            if shots.get('after_cost') and 'cost' in shots:
                shot(page, shots['cost'] + '-narrated'); shots['after_cost'] = False
            if 'meter' in shots and not shots.get('meter_done'):
                mb = page.query_selector('.meter')
                if mb and page.evaluate("[...document.querySelectorAll('.pip.on')].length") > 0:
                    page.evaluate("[...document.querySelectorAll('.meter')].find((m) => m.querySelector('.pip.on')).click()")
                    shot(page, shots['meter']); shots['meter_done'] = True
                    page.click('.meter[aria-expanded=true]')
                    continue
            seen['rounds'] += 1
            page.evaluate("document.querySelector('[data-act=next]')?.click()"); continue
        page.wait_for_timeout(30)
    else:
        errors.append(f'{label}: no K.O. after {max_steps} steps')
    ko = page.query_selector('.ko') is not None
    notes.append(f'{label}: finished={ko} {json.dumps(seen)}')
    return seen

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])

    def new_page(w, h, mobile=False):
        ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        pg.on('console', lambda m: errors.append(f'console {m.type}: {m.text}') if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
        pg.goto(URL)
        pg.wait_for_selector('.brand')
        return pg

    # ---- desktop: each partner level, every tab, a Lab run, a watched game, costed off
    d = new_page(1280, 900)
    shot(d, 'd-setup')
    for lv in ['easy', 'medium', 'hard']:
        setup(d, 'ai', lv)
        sh = {'pick': 'd-pick', 'cost': 'd-cost', 'meter': 'd-meter'} if lv == 'hard' else {}
        play_game(d, f'desktop v {lv}', shots=sh)
        shot(d, f'd-ko-{lv}')
    setup(d, 'watch', 'hard', 'medium')
    d.select_option('[data-act=speed]', '300')
    d.wait_for_selector('.ko', timeout=120000)
    notes.append('desktop watch: finished=True')
    shot(d, 'd-watch-ko')
    for t in ['rules', 'decks', 'log', 'settings']:
        tab(d, t); d.wait_for_timeout(100); shot(d, f'd-tab-{t}')
    tab(d, 'lab')
    d.select_option('[data-act=lab][data-k=n]', '100')
    d.click('[data-act=lab-run]')
    d.wait_for_function("!document.querySelector('[data-act=lab-stop]') && document.querySelectorAll('.stat-tile').length > 6", timeout=120000)
    shot(d, 'd-tab-lab')
    notes.append('lab: ' + ' | '.join(t.inner_text().replace('\n', ' ') for t in d.query_selector_all('.stat-tile')))
    # costed off
    tab(d, 'settings')
    d.select_option('[data-act=set][data-k=costed]', 'false')
    tab(d, 'rules'); shot(d, 'd-rules-off')
    setup(d, 'ai', 'hard')
    if d.query_selector('.cost-badge') or d.query_selector('.meter'):
        errors.append('costed off: cost badge or meter still shown')
    play_game(d, 'desktop costed off v hard')
    shot(d, 'd-ko-off')
    tab(d, 'log'); shot(d, 'd-log-mixed')
    tab(d, 'settings'); d.click('[data-act=set-reset]')
    # a 30-card, loser-only game to touch the other settings
    d.select_option('[data-act=set][data-k=deckSize]', '30')
    d.select_option('[data-act=set][data-k=meter]', 'loser')
    d.select_option('[data-act=set][data-k=meterCap]', '2')
    setup(d, 'ai', 'easy')
    play_game(d, 'desktop 30 cards, loser only, cap 2 v easy')
    tab(d, 'settings'); d.click('[data-act=set-reset]')
    games = d.evaluate("JSON.parse(localStorage.getItem('gbB.games') || '[]')")
    notes.append('saved games: ' + json.dumps([[g['rules'], g['mode'], g['rounds'], g.get('meter', {}).get('paidMeter'), g.get('meter', {}).get('paidHealth')] for g in games]))
    if games and games[0].get('log'):
        notes.append('a saved round: ' + json.dumps(next((r for g in games for r in g['log'] if r.get('co') and sum(r['co'])), games[0]['log'][0])))

    # ---- phone: two players, then against Hard
    ph = new_page(390, 844, mobile=True)
    setup(ph, 'hot')
    s1 = play_game(ph, 'phone two players', shots={'cover': 'p-cover', 'cost': 'p-hot-cost'})
    no_sideways(ph, 'phone hot K.O.')
    shot(ph, 'p-hot-ko')
    setup(ph, 'ai', 'hard')
    # sideways check during play, at a pick and after a clash
    ph.wait_for_selector('[data-act=pick]')
    no_sideways(ph, 'phone pick'); shot(ph, 'p-pick')
    s2 = play_game(ph, 'phone v hard', shots={'cost': 'p-cost', 'meter': 'p-meter'})
    no_sideways(ph, 'phone v hard K.O.'); shot(ph, 'p-ko')
    for t in ['rules', 'decks', 'lab', 'log', 'settings']:
        tab(ph, t); ph.wait_for_timeout(100); no_sideways(ph, f'phone tab {t}'); shot(ph, f'p-tab-{t}')
    br.close()

print('\n'.join(notes))
print('ERRORS:' if errors else 'no errors', *errors, sep='\n')
