# Real-browser click-through of the meter-buffs rules (4 Dec), Playwright + Chrome. Build first: node deck-health/app/build.mjs
# python3 -I deck-health/app/clickthrough-buffs.py deck-health/app/dist/guardbreakers-branch-b-playtest.html /tmp/shots-buffs
import sys, os, random, json
from playwright.sync_api import sync_playwright

PAGE, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
URL = 'file://' + os.path.abspath(PAGE)
errors, notes = [], []
rnd = random.Random(11)

def shot(page, name, full=True):
    page.screenshot(path=os.path.join(OUT, name + '.png'), full_page=full)

def no_sideways(page, label):
    w = page.evaluate('[document.documentElement.scrollWidth, document.documentElement.clientWidth]')
    if w[0] > w[1] + 1:
        errors.append(f'{label}: sideways scroll {w}')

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

def play_game(page, label, shots=None, max_steps=800):
    shots = shots if shots is not None else {}
    seen = {'mpay': 0, 'mpay_toggled': 0, 'cost_ask': 0, 'remove_ask': 0, 'rounds': 0, 'cover': 0, 'costed_picks': 0}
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
            choice = rnd.choice(costed) if (costed and rnd.random() < 0.6) else rnd.choice(picks)
            if choice in costed: seen['costed_picks'] += 1
            if 'pick' in shots and not shots.get('pick_done') and costed:
                shot(page, shots['pick']); shots['pick_done'] = True
            page.evaluate('(id) => document.querySelector(`[data-act=pick][data-id="${id}"]`).click()', choice.get_attribute('data-id')); continue
        mp = page.query_selector_all('[data-act=mpay]')
        if mp:
            seen['mpay'] += 1
            if 'mpay' in shots and not shots.get('mpay_done'):
                shot(page, shots['mpay']); shots['mpay_done'] = True; shots['after_mpay'] = True
            # exercise the toggle: switch the first card off and on again, checking the button state follows
            ok0 = page.evaluate("!document.querySelector('[data-act=mpay-go]').disabled")
            if not ok0:
                errors.append(f'{label}: the suggested meter payment was not legal')
            page.evaluate("document.querySelector('[data-act=mpay]').click()")
            off = page.evaluate("!document.querySelector('[data-act=mpay-go]').disabled")
            page.evaluate("document.querySelector('[data-act=mpay]').click()")
            seen['mpay_toggled'] += 1
            if off and ok0:
                # dropping a card from a legal payment that covers the most must make it illegal
                errors.append(f'{label}: payment still legal with a card dropped')
            page.evaluate("document.querySelector('[data-act=mpay-go]').click()"); continue
        marks = page.query_selector_all('[data-act=mark]')
        if marks:
            ask = page.query_selector('.ask h3')
            head = ask.inner_text() if ask else ''
            is_cost = head.lower().startswith('pay')
            seen['cost_ask' if is_cost else 'remove_ask'] += 1
            if is_cost and 'cost' in shots and not shots.get('cost_done'):
                shot(page, shots['cost'] + '-ask')
            page.evaluate('''() => { for (let k = 0; k < 10; k++) { const go = document.querySelector('[data-act=discard-go]');
              if (go && !go.disabled) return; const m = [...document.querySelectorAll('[data-act=mark]')].find((x) => !x.classList.contains('marked')); if (!m) return; m.click(); } }''')
            page.evaluate("document.querySelector('[data-act=discard-go]').click()")
            if is_cost and 'cost' in shots and not shots.get('cost_done'):
                shots['cost_done'] = True; shots['after_cost'] = True
            continue
        nxt = page.query_selector('[data-act=next]')
        if nxt:
            if shots.get('after_cost') and 'cost' in shots:
                shot(page, shots['cost'] + '-narrated'); shots['after_cost'] = False
            if shots.get('after_mpay') and 'mpay' in shots:
                shot(page, shots['mpay'] + '-narrated'); shots['after_mpay'] = False
            if 'buffs' in shots and not shots.get('buffs_done') and page.query_selector('.chip.buff'):
                shot(page, shots['buffs']); shots['buffs_done'] = True
            seen['rounds'] += 1
            page.evaluate("document.querySelector('[data-act=next]')?.click()"); continue
        page.wait_for_timeout(30)
    else:
        errors.append(f'{label}: no K.O. after {max_steps} steps')
    notes.append(f"{label}: finished={page.query_selector('.ko') is not None} {json.dumps(seen)}")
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

    d = new_page(1280, 900)
    shot(d, 'd-setup')
    for lv in ['easy', 'medium', 'hard']:
        setup(d, 'ai', lv)
        sh = {'pick': 'd-pick', 'cost': 'd-cost', 'mpay': 'd-mpay', 'buffs': 'd-buffs'} if lv == 'hard' else {}
        play_game(d, f'desktop v {lv}', shots=sh)
        shot(d, f'd-ko-{lv}')
    setup(d, 'watch', 'hard', 'medium')
    d.select_option('[data-act=speed]', '300')
    d.wait_for_selector('.ko', timeout=180000)
    notes.append('desktop watch: finished=True')
    shot(d, 'd-watch-ko')
    for t in ['rules', 'decks', 'log', 'settings']:
        tab(d, t); d.wait_for_timeout(100); shot(d, f'd-tab-{t}')
    tab(d, 'lab')
    d.select_option('[data-act=lab][data-k=n]', '50')
    d.click('[data-act=lab-run]')
    d.wait_for_function("!document.querySelector('[data-act=lab-stop]') && document.querySelectorAll('.stat-tile').length > 6", timeout=180000)
    shot(d, 'd-tab-lab')
    notes.append('lab: ' + ' | '.join(t.inner_text().replace('\n', ' ') for t in d.query_selector_all('.stat-tile')))
    # the 2 Dec rules still play
    tab(d, 'settings')
    d.select_option('[data-act=set][data-k=buffs]', 'false')
    setup(d, 'ai', 'hard')
    if d.query_selector('.marks'):
        errors.append('2 Dec rules: marks still shown')
    play_game(d, 'desktop 2 Dec rules v hard')
    tab(d, 'settings'); d.click('[data-act=set-reset]')
    tab(d, 'log'); shot(d, 'd-log-mixed')
    games = d.evaluate("JSON.parse(localStorage.getItem('gbB.games') || '[]')")
    notes.append('saved games: ' + json.dumps([[g['rules'], g['mode'], g['rounds'], g.get('buffs', {}).get('paidMeter'), g.get('buffs', {}).get('paidHand')] for g in games]))
    gb = [g for g in games if g['rules'] == 'meter-buffs-4dec']
    if gb:
        notes.append('a saved round: ' + json.dumps(next((r for r in gb[0]['log'] if sum(len(x) for x in r['mp'])), gb[0]['log'][0])))

    ph = new_page(390, 844, mobile=True)
    setup(ph, 'hot')
    play_game(ph, 'phone two players', shots={'cover': 'p-cover', 'mpay': 'p-hot-mpay'})
    no_sideways(ph, 'phone hot K.O.')
    shot(ph, 'p-hot-ko')
    setup(ph, 'ai', 'hard')
    ph.wait_for_selector('[data-act=pick]')
    no_sideways(ph, 'phone pick'); shot(ph, 'p-pick')
    play_game(ph, 'phone v hard', shots={'mpay': 'p-mpay', 'cost': 'p-cost', 'buffs': 'p-buffs'})
    no_sideways(ph, 'phone v hard K.O.'); shot(ph, 'p-ko')
    for t in ['rules', 'decks', 'lab', 'log', 'settings']:
        tab(ph, t); ph.wait_for_timeout(100); no_sideways(ph, f'phone tab {t}'); shot(ph, f'p-tab-{t}')
    br.close()

print('\n'.join(notes))
print('ERRORS:' if errors else 'no errors', *errors, sep='\n')
