# Browser-Test mit drei echten Clients (Desktop, Tablet, Handy) und Screenshots aller Phasen.
# python3 test/screens.py [ausgabeordner]
import json, os, subprocess, sys, time, re, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'test', 'shots')
os.makedirs(OUT, exist_ok=True)
PORT = 3300
env = dict(os.environ, PORT=str(PORT), D20_TURN_SECS='14', D20_TEST_PEEK='1', D20_META_SCALE='0.1', D20_NEXT_MS='120000')  # Regeln-Bildschirm 3 s, Zwischenstand bleibt stehen
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
time.sleep(1.2)
LISTS = {l['n']: l for l in json.load(open(os.path.join(ROOT, 'data', 'lists.json'), encoding='utf-8'))['lists']}
for l in json.load(open(os.path.join(ROOT, 'data', 'custom-lists.json'), encoding='utf-8')): LISTS.setdefault(l['n'], l)  # eigene Listen nehmen an der Abstimmung teil
errors = []

def shot(page, name):
    page.screenshot(path=os.path.join(OUT, name + '.png'), full_page=False)

try:
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        sizes = {'desktop': dict(width=1366, height=900), 'tablet': dict(width=820, height=1180), 'mobile': dict(width=390, height=844)}
        pages = {}
        for k, vp in sizes.items():
            ctx = br.new_context(viewport=vp, device_scale_factor=1, has_touch=(k != 'desktop'))
            pg = ctx.new_page()
            pg.on('dialog', lambda d: d.accept())
            pg.on('pageerror', lambda e, k=k: errors.append(f'{k}: {e}'))
            pg.on('console', lambda m, k=k: m.type == 'error' and 'fonts' not in m.text and 'ERR_TUNNEL' not in m.text and errors.append(f'{k} console: {m.text}'))
            pages[k] = pg
        A, T, M = pages['desktop'], pages['tablet'], pages['mobile']
        A.goto(f'http://localhost:{PORT}/'); A.wait_for_timeout(500)
        for k, pg in pages.items():
            if pg is not A: pg.goto(f'http://localhost:{PORT}/'); pg.wait_for_timeout(300)
            shot(pg, f'01-start-{k}')
        # Raum erstellen
        A.click('button.art:has-text("Einzelspiel")'); A.wait_for_selector('.mcards'); A.fill('#nm', 'Arne')
        A.click('.mcd:has-text("Weißt du sie alle?")'); A.wait_for_selector('.btn.go.big:not([disabled])')
        A.click('button:has-text("Spiel erstellen")')
        A.wait_for_selector('.code'); code = A.inner_text('.code').strip()
        A.click('.advbtn'); A.wait_for_selector('.advp')  # erweiterte Einstellungen für die Lobby-Schritte öffnen
        for pg, nm in ((T, 'Thuy'), (M, 'Ben')):
            pg.goto(f'http://localhost:{PORT}/?room={code}'); pg.fill('#nm', nm); pg.click('button:has-text("Beitreten")'); pg.wait_for_selector('.code')
        A.wait_for_timeout(400)
        shot(A, '02-lobby-desktop'); shot(M, '02-lobby-mobile'); shot(T, '02-lobby-tablet')
        M.screenshot(path=os.path.join(OUT, '02-lobby-mobile-full.png'), full_page=True)
        # Abstimmung
        A.click('.btn.go.big:has-text("starten")'); A.wait_for_selector('.vc'); M.wait_for_selector('.vc'); A.wait_for_timeout(300)
        shot(A, '03-vote-desktop'); shot(M, '03-vote-mobile')
        cards = A.query_selector_all('.vc')
        cards[0].click(); A.wait_for_timeout(200)
        T.query_selector_all('.vc')[0].click(); A.wait_for_timeout(200)
        shot(A, '04-vote-voted-desktop'); shot(M, '04-vote-waiting-mobile')
        M.query_selector_all('.vc')[1].click()
        A.wait_for_selector('.vc.win'); A.wait_for_timeout(500)
        shot(A, '05-vote-result-desktop'); shot(M, '05-vote-result-mobile')
        A.wait_for_selector('.draw'); A.wait_for_timeout(1300)
        shot(A, '06-draw-desktop'); shot(M, '06-draw-mobile')
        A.wait_for_selector('.board', timeout=8000)
        title = A.inner_text('.gtitle').strip()
        L = LISTS[title]
        names = [it['name'].split(' (auch:')[0] for it in L['items']]
        by = {'Arne': A, 'Thuy': T, 'Ben': M}
        def current():
            for pg in (A, T, M):
                if pg.query_selector('#inp:not([disabled])'): return pg
            return None
        # Ein paar Züge: richtig, Tippfehler, falsch, richtig, richtig
        plan = ['ok', 'typo', 'bad', 'ok', 'ok']
        i = 0; shots_taken = set()
        for step in plan:
            pg = None
            for _ in range(80):
                pg = current()
                if pg: break
                A.wait_for_timeout(100)
            if not pg: errors.append('kein aktiver Spieler gefunden'); break
            if False: pass
            elif step == 'bad':
                pg.fill('#inp', 'Atlantis'); pg.keyboard.press('Enter'); pg.wait_for_timeout(180)
                shot(pg, '07b-wrong-' + [k for k, v in pages.items() if v is pg][0])
            else:
                n = names[i]
                if step == 'typo' and len(n) > 6: n = n[:3] + n[4] + n[3] + n[5:]
                pg.fill('#inp', n); pg.keyboard.press('Enter'); i += 1
                pg.wait_for_timeout(250)
                if step == 'ok' and 'ok' not in shots_taken:
                    shots_taken.add('ok')
                    for k, v in pages.items(): shot(v, f'07-correct-{k}')
            A.wait_for_timeout(1600)
        for k, v in pages.items(): shot(v, f'10-game-{k}')
        if 'Ø Antwortzeit' not in (A.get_attribute('.pult-front', 'aria-label') or '') or A.query_selector('.ptb') or A.query_selector('button:has-text("Joker")'): errors.append('Aufzählen: Rangliste nicht nach Ø Zeit, Punkte-Plaketten oder Joker sichtbar')
        # Spielpult: fest unten, Namensschilder aller Spieler, kein Spielverlauf, Feed der falschen Antworten
        for k, v in pages.items():
            if len(v.query_selector_all('.pult .np')) != 3: errors.append(f'Aufzählen ({k}): Spielpult ohne drei Namensschilder')
            if v.query_selector('.hist') or 'Verlauf' in v.inner_text('body'): errors.append(f'Aufzählen ({k}): Spielverlauf noch sichtbar')
            if 'Atlantis' not in v.inner_text('.wfeed'): errors.append(f'Aufzählen ({k}): falsche Antwort fehlt im Feed')
        pb = A.query_selector('.pult').bounding_box()
        if abs(pb['y'] + pb['height'] - 900) > 2: errors.append(f'Aufzählen: Spielpult klebt nicht am unteren Rand (unten bei {pb["y"] + pb["height"]:.0f})')
        M.screenshot(path=os.path.join(OUT, '10-game-mobile-full.png'), full_page=True)
        # Partie beenden: alle antworten falsch
        for _ in range(60):
            if A.query_selector('.winner'): break
            pg = current()
            if pg:
                pg.fill('#inp', 'Atlantis'); pg.keyboard.press('Enter')
            A.wait_for_timeout(700)
        A.wait_for_selector('.winner', timeout=20000); A.wait_for_timeout(900)
        for k, v in pages.items(): shot(v, f'11-result-{k}')
        A.screenshot(path=os.path.join(OUT, '11-result-desktop-full.png'), full_page=True)
        def who(sel):
            for _ in range(120):
                for pg in (A, T, M):
                    if pg.query_selector(sel): return pg
                A.wait_for_timeout(100)
            return None
        def name_of(pg): return [k for k, v in pages.items() if v is pg][0]
        def screen_xy(pg, key):
            # Mittelpunkt des Landes; liegt er außerhalb (gebogene Länder, Nachbar-Klickpunkt in der Nähe),
            # sucht der Test spiralförmig den nächsten Punkt, der wirklich zu diesem Land gehört.
            return pg.evaluate("""k => { const p = GL.test.screen(k); if (!p || GL.keyAt(p[0], p[1], false) === k) return p;
              for (let r = 3; r <= 150; r += 3) for (let a = 0; a < 360; a += 15) {
                const x = p[0] + r * Math.cos(a * Math.PI / 180), y = p[1] + r * Math.sin(a * Math.PI / 180);
                if (GL.keyAt(x, y, false) === k) return [x, y]; }
              return p; }""", key)
        def tap(pg, x, y):
            if pg is A: pg.mouse.click(x, y)
            else: pg.touchscreen.tap(x, y)
        def pick(pg, key, fly=True):
            if fly: pg.evaluate("k => GL.flyTo(k)", key); pg.wait_for_timeout(900)
            x, y = screen_xy(pg, key); tap(pg, x, y); pg.wait_for_timeout(250)
        # ---------- Kartenmodus ----------
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.select_option('select[aria-label="Liste"]', 'opec'); A.wait_for_timeout(150)
        A.click('.advp button:has-text("Auf der Karte")'); A.wait_for_timeout(200)
        shot(A, '14-lobby-karte-desktop')
        A.click('.btn.go.big:has-text("starten")')
        for pg in (A, T, M): pg.wait_for_selector('.globe-cv', timeout=15000)
        A.wait_for_timeout(600)
        for k, v in pages.items(): shot(v, f'15-globus-{k}')
        pg = who('.pult .actbar'); pick(pg, 'NGA')
        shot(pg, f'16-globus-auswahl-{name_of(pg)}')
        if not pg.query_selector('.actbar.sel'): errors.append('Karte: Auswahl wird nicht angezeigt')
        if 'Nigeria' in pg.inner_text('body'): errors.append('Karte: Name des ausgewählten Landes wird vor dem Einloggen angezeigt')
        pg.click('.actbar button:has-text("Einloggen")'); pg.wait_for_timeout(400)
        for k, v in pages.items(): shot(v, f'17-globus-richtig-{k}')
        A.wait_for_timeout(1600)
        pg = who('.pult .actbar'); pick(pg, 'DEU'); pg.click('.actbar button:has-text("Einloggen")'); pg.wait_for_timeout(250)
        shot(pg, f'18-globus-falsch-{name_of(pg)}')
        A.wait_for_timeout(1600)
        pg = who('.pult .actbar')
        pg.evaluate("k => GL.flyTo(k)", 'LIE'); pg.wait_for_timeout(1000)
        x, y = screen_xy(pg, 'LIE'); tap(pg, x, y); pg.wait_for_timeout(250)
        if pg.evaluate("GL.sel") != 'LIE': errors.append('Karte: Kleinstaat-Klickpunkt Liechtenstein nicht auswählbar')
        if 'Liechtenstein' in pg.inner_text('body'): errors.append('Karte: Kleinstaat-Name wird nach der Auswahl angezeigt')
        shot(pg, f'19b-globus-kleinstaat-{name_of(pg)}')
        # Hover zeigt keinen Namen (Desktop): Maus über Brasilien
        A.evaluate("GL.flyTo('BRA')"); A.wait_for_timeout(900); bx, by_ = screen_xy(A, 'BRA'); A.mouse.move(bx, by_); A.wait_for_timeout(200)
        if A.query_selector('.globe-tip') or 'Brasilien' in A.inner_text('body'): errors.append('Karte: Ländername beim Überfahren sichtbar')
        # flache Karte umschalten und zurück
        A.click('.gbtn[data-p]'); A.wait_for_timeout(300); shot(A, '19c-karte-flach-desktop')
        if not A.query_selector('.globe-cv.flat'): errors.append('Karte: Umschalten auf flache Karte fehlt')
        A.click('.gbtn[data-p]'); A.wait_for_timeout(200)
        pg.click('.actbar button:has-text("Einloggen")')
        for _ in range(60):
            if A.query_selector('.winner'): break
            pg = who('.pult .actbar')
            if pg and not A.query_selector('.winner'):
                try: pick(pg, 'DEU'); pg.click('.actbar button:has-text("Einloggen")', timeout=2000)
                except Exception: pass
            A.wait_for_timeout(600)
        A.wait_for_selector('.winner', timeout=20000); A.wait_for_timeout(900)
        A.screenshot(path=os.path.join(OUT, '20-globus-ergebnis-desktop.png'), full_page=True); shot(M, '20-globus-ergebnis-mobile')
        # ---------- Reihenfolge: reihum, Antwort wählen, Stelle wählen, bestätigen; erster Fehler beendet die Runde ----------
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.click('.mcd:has-text("Reihenfolge")'); A.wait_for_timeout(250)
        A.select_option('select[aria-label="Liste"]', 'bevoelkerung'); A.wait_for_timeout(150)
        shot(A, '20b-lobby-reihenfolge-desktop')
        if A.query_selector('.seg button:has-text("Text")'): errors.append('Reihenfolge: Antwortart (Text/Karte) wird noch angeboten')
        if 'Mehrspieler' not in A.inner_text('.ptype'): errors.append('Lobby: Spieltyp „Mehrspieler“ bei drei Spielern fehlt')
        A.click('.btn.go.big:has-text("starten")')
        for pg in (A, T, M): pg.wait_for_selector('.egrid', timeout=15000)
        A.wait_for_timeout(400)
        for k, v in pages.items(): shot(v, f'21-reihenfolge-start-{k}')
        def epeek(): return json.loads(urllib.request.urlopen(f'http://localhost:{PORT}/__peek?code={code}').read())
        def act_page(): a = epeek().get('active'); return next(pg for pg in (A, T, M) if pg.evaluate('V.me') == a)
        def item_of(btn): return int(re.search(r'ePick\((\d+)\)', btn.get_attribute('onclick')).group(1))
        def right_gap(pg, i):
            sol = epeek()['sol']; ch = pg.evaluate('V.e.chain'); return len([j for j in ch if sol.index(j) < sol.index(i)])
        def place(pg, ok=True, drag=False, tag=None):
            btn = pg.query_selector_all('.eopt:not([disabled])')[0]; i = item_of(btn); g = right_gap(pg, i); n = pg.evaluate('V.e.chain.length')
            if not ok: g = n if g == 0 else 0
            if drag: pg.drag_and_drop(f'.eopt[onclick="ePick({i})"]', f'.egap[onclick="ePos({g})"]')
            else:
                (pg.tap if pg is not A else pg.click)(f'.eopt[onclick="ePick({i})"]'); pg.wait_for_timeout(120)
                if tag: shot(pg, f'22-reihenfolge-gewaehlt-{tag}')
                pg.query_selector(f'.egap[onclick="ePos({g})"]').scroll_into_view_if_needed(); (pg.tap if pg is not A else pg.click)(f'.egap[onclick="ePos({g})"]')
            pg.wait_for_timeout(150)
            if not pg.query_selector('.erow.pend'): errors.append(f'Reihenfolge ({name_of(pg)}): vorläufige Auswahl nicht sichtbar')
            if 'noch nicht bestätigt' not in pg.inner_text('.echain'): errors.append('Reihenfolge: vorläufige Auswahl nicht als unbestätigt markiert')
            if tag: shot(pg, f'22-reihenfolge-vorlaeufig-{tag}')
            done0 = pg.evaluate('V.e.done'); pg.click('#econf'); pg.wait_for_timeout(450)
            return i
        played = set(); rounds = 0
        def active_now(): return next((x for x in (A, T, M) if x.query_selector('.eopt:not([disabled])')), None)
        for rnd in range(10):
            if A.query_selector('.winner'): break
            pg = None
            for _ in range(80):
                pg = active_now()
                if pg or A.query_selector('.winner'): break
                A.wait_for_timeout(100)
            if not pg: break
            rounds += 1
            # jeder ordnet einmal richtig ein – die Spieler wechseln sich ab
            seen = []
            for t in range(3):
                pg = act_page(); k = name_of(pg); seen.append(k)
                others = [x for x in (A, T, M) if x is not pg]
                if any(o.query_selector('.eopt:not([disabled])') for o in others): errors.append('Reihenfolge: Spieler, die nicht dran sind, können Antworten wählen')
                n0 = pg.evaluate('V.e.done')
                i = place(pg, True, drag=(pg is A and 'drag' not in played), tag=None if (k in played or rnd) else k); played.add(k)
                if pg is A: played.add('drag')
                pg.wait_for_timeout(250)
                if pg.evaluate('V.e.done') != n0 + 1: errors.append(f'Reihenfolge ({k}): richtige Bestätigung nicht übernommen')
                if pg.query_selector(f'.eopt[onclick="ePick({i})"]'): errors.append(f'Reihenfolge ({k}): eingeordnete Antwort steht noch zur Auswahl')
                if rnd == 0 and t == 0:
                    for kk, v in pages.items(): shot(v, f'24-reihenfolge-eingeordnet-{kk}')
                    xs = pg.evaluate("[...document.querySelectorAll('.echain .erow')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })")
                    if len(set(x[0] for x in xs)) != 1 or any(xs[q][1] <= xs[q-1][1] for q in range(1, len(xs))): errors.append(f'Reihenfolge ({k}): Einträge nicht in einer senkrechten Spalte')
                    if not pg.query_selector('.sortdef'): errors.append(f'Reihenfolge ({k}): Sortierdefinition fehlt')
            if len(set(seen)) != 3: errors.append(f'Reihenfolge: kein Wechsel nach jeder richtigen Antwort ({seen})')
            # Fehler (Tablet und Handy): wer sich vertut, scheidet aus, die anderen spielen weiter; beim zweiten Fehler ist die Runde vorbei
            outs = []
            while len(outs) < 2:
                pg = act_page()
                if pg is A: place(A, True); A.wait_for_timeout(250); continue
                if name_of(pg) in outs: errors.append('Reihenfolge: ausgeschiedener Spieler ist wieder dran'); break
                outs.append(name_of(pg)); place(pg, False); A.wait_for_timeout(400)
                if rnd == 0 and len(outs) == 1:
                    for kk, v in pages.items(): shot(v, f'23-reihenfolge-ausgeschieden-{kk}')
                    if 'scheidet aus' not in A.inner_text('.eev'): errors.append('Reihenfolge: Ausscheiden wird nicht angezeigt')
                    if A.query_selector('.emsg'): errors.append('Reihenfolge: Runde endet schon beim ersten von drei Spielern')
            A.wait_for_selector('.emsg', timeout=4000)
            if rnd == 0:
                for kk, v in pages.items(): shot(v, f'23b-reihenfolge-rundenende-{kk}')
                if 'gewinnt' not in A.inner_text('.emsg'): errors.append('Reihenfolge: Auflösung nennt den Rundensieger nicht')
                M.screenshot(path=os.path.join(OUT, '23b-reihenfolge-rundenende-mobile-full.png'), full_page=True)
            A.wait_for_timeout(300)
            if A.query_selector('.winner'): break
            for x in (A, T, M):
                try:
                    if x.query_selector('.pult button:has-text("Weiter")'): x.click('.pult button:has-text("Weiter")', timeout=1500)
                except Exception: pass
            for _ in range(100):
                if A.query_selector('.winner') or active_now(): break
                A.wait_for_timeout(100)
            A.wait_for_timeout(200)
        A.wait_for_selector('.winner', timeout=20000); A.wait_for_timeout(900)
        A.screenshot(path=os.path.join(OUT, '25-reihenfolge-gewinner-desktop.png'), full_page=True); shot(M, '25-reihenfolge-gewinner-mobile')
        if 'Nochmal spielen' not in A.inner_text('body') or 'Endstand' not in A.inner_text('body'): errors.append('Gewinnerbildschirm ohne „Nochmal spielen“ oder Endstand')
        if '3' not in A.inner_text('.board table') or rounds != 3: errors.append(f'Einzelspiel Reihenfolge: Sieg nach 3 Rundensiegen erwartet ({rounds} Runden)')
        # ---------- Listenansicht Desktop: Top 50 und große offene Liste ----------
        def finish_all():
            for _ in range(80):
                if A.query_selector('.winner'): break
                pg = who('#inp:not([disabled])')
                if pg and not A.query_selector('.winner'):
                    try: pg.fill('#inp', 'Atlantis'); pg.keyboard.press('Enter')
                    except Exception: pass
                A.wait_for_timeout(600)
            A.wait_for_selector('.winner', timeout=20000); A.wait_for_timeout(800)
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.select_option('select[aria-label="Liste"]', 'bevoelkerung'); A.wait_for_timeout(150)
        A.click('button:has-text("Weißt du sie alle?")'); A.wait_for_timeout(150)
        A.click('.seg button:has-text("Text")'); A.wait_for_timeout(150)
        A.click('.btn.go.big:has-text("starten")'); A.wait_for_selector('.rows', timeout=15000)
        L = next(l for l in LISTS.values() if l['id'] == 'bevoelkerung')
        for n in ['China', 'Japan', 'Nigeria', 'Kenia', 'Peru', 'Nepal']:
            pg = who('#inp:not([disabled])'); pg.fill('#inp', n); pg.keyboard.press('Enter'); A.wait_for_timeout(1700)
        shot(A, '26-liste-top50-desktop')
        sh = A.evaluate("document.documentElement.scrollHeight - innerHeight")
        cols = A.evaluate("getComputedStyle(document.querySelector('.rows')).columnCount")
        rb = A.evaluate("document.querySelector('.rows').getBoundingClientRect().bottom")
        if rb > 900: errors.append(f'Top 50: Liste reicht über den Bildschirm hinaus (unten bei {rb:.0f} px, {cols} Spalten)')
        finish_all(); A.screenshot(path=os.path.join(OUT, '27-ergebnis-top50-desktop.png'), full_page=True)
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        # größte Liste in „Weißt du sie alle?“: alle 54 Staaten Afrikas (Mengen über 70 gibt es dort nicht mehr)
        if A.query_selector('select[aria-label="Liste"] option[value="hauptstaedte"]'): errors.append('„Weißt du sie alle?“: Liste mit 194 Einträgen noch wählbar')
        A.select_option('select[aria-label="Liste"]', 'afrika'); A.wait_for_timeout(150)
        A.click('.btn.go.big:has-text("starten")'); A.wait_for_selector('.rows', timeout=15000)
        for n in ['Kenia', 'Ägypten', 'Nigeria', 'Ouagadougou']:
            pg = who('#inp:not([disabled])'); pg.fill('#inp', n); pg.keyboard.press('Enter'); A.wait_for_timeout(1700)
        shot(A, '28-liste-54-desktop')
        if 'von 54 gefunden' not in A.inner_text('.gsub'): errors.append('„Weißt du sie alle?“: Gesamtzahl 54 fehlt im Spielkopf')
        finish_all(); shot(A, '29-ergebnis-54-desktop'); A.screenshot(path=os.path.join(OUT, '29-ergebnis-54-desktop-full.png'), full_page=True)
        shot(M, '29-ergebnis-54-mobile')
        # ---------- Flaggen raten ----------
        def click_ready(pg):
            # die Ansicht wird bei jeder Serverversion neu gezeichnet – Knopf ggf. erneut suchen
            for _ in range(3):
                try:
                    if pg.query_selector('button:has-text("Bereit"):not([disabled])'): pg.click('button:has-text("Bereit"):not([disabled])', timeout=1500)
                    return
                except Exception: pg.wait_for_timeout(100)
        def click_sel(pg, sel):
            # wie click_ready: Knopf nach jedem Neuzeichnen frisch suchen (kein veralteter Element-Verweis)
            for _ in range(3):
                try:
                    if pg.query_selector(sel): pg.click(sel, timeout=1500)
                    return
                except Exception: pg.wait_for_timeout(100)
        def peek():
            return json.loads(urllib.request.urlopen(f'http://localhost:{PORT}/__peek?code={code}').read().decode())
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.click('button:has-text("Flaggen raten")'); A.wait_for_timeout(250)
        shot(A, '30-lobby-flaggenraten-desktop'); M.wait_for_timeout(100); shot(M, '30-lobby-flaggenraten-mobile')
        if A.query_selector('select[aria-label="Liste"]'): errors.append('Flaggen raten: Listenauswahl wird angezeigt, obwohl irrelevant')
        A.click('.btn.go.big:has-text("starten")')
        for pg in (A, T, M): pg.wait_for_selector('.flagimg', timeout=15000)
        A.wait_for_timeout(700)
        for k, v in pages.items(): shot(v, f'31-flaggenraten-offen-{k}')
        if A.query_selector('#ftip') or 'Tipp' in A.inner_text('.fpanel'): errors.append('Flaggen raten: Tipp-Knopf noch vorhanden')
        M.tap('#buzz'); M.wait_for_selector('#inp', timeout=3000); A.wait_for_timeout(300)
        shot(M, '32-flaggenraten-antwort-mobile'); shot(A, '32-flaggenraten-zuschauer-desktop')
        if A.query_selector('#inp') or not A.query_selector('#buzz[disabled]'): errors.append('Flaggen raten: Buzzer nicht gesperrt, während jemand antwortet')
        M.fill('#inp', 'Atlantis'); M.keyboard.press('Enter'); A.wait_for_timeout(400)
        shot(A, '33-flaggenraten-zweite-chance-desktop'); shot(M, '33-flaggenraten-gesperrt-mobile')
        A.keyboard.press('Space'); A.wait_for_selector('#inp', timeout=3000)
        A.fill('#inp', peek()['name']); A.keyboard.press('Enter'); A.wait_for_selector('.sol', timeout=3000)
        try: A.wait_for_selector('.globe-cv.flat', timeout=2900); A.wait_for_timeout(100)  # die Karte wird erst geladen (0,6 bis 2 s)
        except Exception: errors.append('Flaggen raten: Auflösung ohne Karte')
        if A.query_selector('button:has-text("Bereit")'): errors.append('Flaggen raten: nach richtiger Antwort noch „Bereit“ (3 s laufen automatisch)')
        for k, v in pages.items(): shot(v, f'34-flaggenraten-aufloesung-{k}')
        for _ in range(16):
            if A.query_selector('.winner'): break
            for pg in (A, T, M): click_ready(pg)
            A.wait_for_selector('#buzz:not([disabled]), .winner', timeout=12000)
            if A.query_selector('.winner'): break
            A.keyboard.press('Space'); A.wait_for_selector('#inp, .winner', timeout=3000)
            if A.query_selector('#inp'): A.fill('#inp', peek()['name']); A.keyboard.press('Enter')
            A.wait_for_selector('.sol, .winner', timeout=4000); A.wait_for_timeout(200)
        A.wait_for_selector('.winner', timeout=15000); A.wait_for_timeout(800)
        for k, v in pages.items(): shot(v, f'35-flaggenraten-ergebnis-{k}')
        if '13' not in A.inner_text('table'): errors.append('Flaggen raten: Endstand ohne 13 Punkte')
        # ---------- Flaggen zuordnen ----------
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.click('button:has-text("Flaggen zuordnen")'); A.wait_for_timeout(250)
        A.click('.seg button:has-text("Ozeanien")'); A.wait_for_timeout(150)
        if not A.query_selector('.seg button.on:text-is("3")'): errors.append('Flaggen zuordnen: Standard nicht 3 Flaggen pro Runde')
        A.click('.advp button[onclick="st(\'fzr\',3)"]'); A.wait_for_timeout(200)
        shot(A, '36-lobby-zuordnen-desktop'); M.screenshot(path=os.path.join(OUT, '36-lobby-zuordnen-mobile-full.png'), full_page=True)
        A.click('.btn.go.big:has-text("starten")')
        for pg in (A, T, M): pg.wait_for_selector('.fcard', timeout=15000); pg.wait_for_selector('.globe-cv', timeout=15000)
        A.wait_for_timeout(900)
        for k, v in pages.items(): shot(v, f'37-zuordnen-runde-{k}')
        sol = peek()['flags']
        # Desktop: Flagge 1 per Drag-and-drop auf ihr Land
        A.evaluate("k => GL.flyTo(k, 4)", sol[0]['key']); A.wait_for_timeout(1000)
        x, y = screen_xy(A, sol[0]['key']); box = A.query_selector('.globe-cv').bounding_box()
        A.drag_and_drop('.fcard >> nth=0', '.globe-cv', target_position={'x': x - box['x'], 'y': y - box['y']}); A.wait_for_timeout(400)
        if not A.query_selector('.fcard.done'): errors.append('Flaggen zuordnen: Drag-and-drop ordnet nicht zu')
        # Desktop: Flagge 2 auswählen und Land anklicken
        A.click('.fcard >> nth=1'); A.evaluate("k => GL.flyTo(k, 4)", sol[1]['key']); A.wait_for_timeout(1000)
        x, y = screen_xy(A, sol[1]['key']); A.mouse.click(x, y); A.wait_for_timeout(400)
        if not A.query_selector('#buzz[disabled]'): errors.append('Flaggen zuordnen: Buzzer frei, obwohl noch eine Flagge offen ist')
        # Mobil: Flagge antippen, dann Land antippen
        M.tap('.fcard >> nth=2'); M.wait_for_timeout(200)
        M.evaluate("document.querySelector('.globe-cv').scrollIntoView({block: 'center'})"); M.wait_for_timeout(300)
        if not M.query_selector('.pult #buzz'): errors.append('Flaggen zuordnen: Buzzer fehlt im Spielpult (Handy)')
        M.evaluate("k => GL.flyTo(k, 4)", sol[2]['key']); M.wait_for_timeout(1000)
        x, y = screen_xy(M, sol[2]['key']); M.touchscreen.tap(x, y); M.wait_for_timeout(400)
        for k, v in pages.items(): shot(v, f'38-zuordnen-zugeordnet-{k}')
        if len(A.query_selector_all('.fcard.done')) != 2: errors.append(f'Flaggen zuordnen: Desktop hat {len(A.query_selector_all(".fcard.done"))} statt 2 Zuordnungen')
        if len(M.query_selector_all('.fcard.done')) != 1: errors.append('Flaggen zuordnen: Mobil (Antippen) ordnet nicht zu')
        # Sichtbar sein dürfen die Namen nur in der Auswahlliste (alle Länder) und bei den eigenen Zuordnungen
        vis = lambda pg: pg.evaluate("() => { const c = document.body.cloneNode(true); c.querySelectorAll('.optlist,.fst,.fdet').forEach(e => e.remove()); return c.innerText }")
        if any(f['name'] in vis(A) + vis(M) + vis(T) for f in sol): errors.append('Flaggen zuordnen: Ländername vor der Auflösung sichtbar')
        if any(f['name'] in T.inner_text('.ftray') for f in sol): errors.append('Flaggen zuordnen: Tablet sieht fremde Zuordnungen')
        if A.evaluate("Object.keys(GL.colors).length") != 2: errors.append('Flaggen zuordnen: Zuordnungen nicht farbig auf der Karte')
        shot(M, '38b-zuordnen-karte-mobile')
        if not T.query_selector('.pult #buzz[disabled]'): errors.append('Flaggen zuordnen: Buzzer am Tablet frei ohne Zuordnung')
        # Seit v8.2 nur über die Karte: keine Auswahlliste, kein Eingabefeld
        for k, v in pages.items():
            if v.query_selector('.optlist, #optq') or v.query_selector('.fpanel input, .screenp input'): errors.append(f'Flaggen zuordnen ({k}): Auswahlliste oder Eingabefeld vorhanden')
        T.click('.fcard >> nth=1'); T.wait_for_timeout(150)
        if 'Flagge 2 ausgewählt' not in T.inner_text('.fdet') or not T.query_selector('.fcard.on'): errors.append('Flaggen zuordnen: ausgewählte Flagge nicht eindeutig markiert')
        T.evaluate("k => GL.flyTo(k, 4)", sol[1]['key']); T.wait_for_timeout(1000)
        x, y = screen_xy(T, sol[1]['key']); T.touchscreen.tap(x, y); T.wait_for_timeout(400)
        if len(T.query_selector_all('.fcard.done')) != 1: errors.append('Flaggen zuordnen: Tablet ordnet per Antippen auf der Karte nicht zu')
        shot(T, '38d-zuordnen-karte-tablet'); M.screenshot(path=os.path.join(OUT, '38f-zuordnen-mobile-full.png'), full_page=True)
        for z in (4, 7, 10):  # kleine Länder (z. B. Israel) brauchen mehr Zoom, sonst trifft der Klick ein Nachbargebiet
            A.click('.fcard >> nth=2'); A.wait_for_timeout(150); A.evaluate("([k, z]) => GL.flyTo(k, z)", [sol[2]['key'], z]); A.wait_for_timeout(1100)
            x, y = screen_xy(A, sol[2]['key']); A.mouse.click(x, y); A.wait_for_timeout(400)
            if A.query_selector('#buzz:not([disabled])'): break
        if not A.query_selector('#buzz:not([disabled])'): errors.append('Flaggen zuordnen: Buzzer nach vollständiger Zuordnung nicht frei')
        shot(A, '38c-zuordnen-buzzer-frei-desktop')
        A.click('#buzz'); A.wait_for_selector('.sres', timeout=4000); A.wait_for_timeout(1300)
        for k, v in pages.items(): shot(v, f'39-zuordnen-aufloesung-{k}')
        A.screenshot(path=os.path.join(OUT, '39-zuordnen-aufloesung-desktop-full.png'), full_page=True)
        if not all(f['name'] in A.inner_text('.sres') for f in sol): errors.append('Flaggen zuordnen: Auflösung zeigt nicht alle Namen')
        for _ in range(4):
            if A.query_selector('.winner'): break
            for pg in (A, T, M): click_ready(pg)
            A.wait_for_selector('.fcard:not(.ok):not(.bad), .winner', timeout=10000); A.wait_for_timeout(300)
            if A.query_selector('.winner'): break
            for pg in (A, T, M): click_sel(pg, 'button.skip:not(.on)')
            A.wait_for_selector('.sres, .winner, .fcard:not(.done)', timeout=4000); A.wait_for_timeout(300)
        A.wait_for_selector('.winner', timeout=30000); A.wait_for_timeout(1200)
        for k, v in pages.items(): shot(v, f'40-zuordnen-ergebnis-{k}')
        # ---------- Länder raten (Namenseingabe) ----------
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.click('button:has-text("Länder raten")'); A.wait_for_timeout(250)
        A.click('.seg button:has-text("Name")'); A.wait_for_timeout(200)
        shot(A, '41-lobby-laender-desktop'); M.screenshot(path=os.path.join(OUT, '41-lobby-laender-mobile-full.png'), full_page=True)
        if A.query_selector('select[aria-label="Liste"]'): errors.append('Länder raten: Listenauswahl wird angezeigt, obwohl irrelevant')
        A.click('.btn.go.big:has-text("starten")')
        for pg in (A, T, M): pg.wait_for_selector('.gtip', timeout=15000)
        A.wait_for_timeout(600)
        for k, v in pages.items(): shot(v, f'42-laender-tipp1-{k}')
        sol = peek()
        for k, v in pages.items():
            if sol['name'] in v.inner_text('body'): errors.append(f'Länder raten ({k}): Lösung vor der Auflösung sichtbar')
        A.wait_for_selector('.gfi', timeout=14000); A.wait_for_timeout(400)
        for k, v in pages.items(): shot(v, f'43-laender-feed-{k}')
        if A.inner_text('.gfeed') != M.inner_text('.gfeed'): errors.append('Länder raten: Tipp-Feed nicht bei allen gleich')
        M.tap('#buzz'); M.wait_for_selector('#inp', timeout=3000); A.wait_for_timeout(300)
        shot(M, '44-laender-antwort-mobile'); shot(A, '44-laender-zuschauer-desktop')
        if A.query_selector('#inp') or not A.query_selector('#buzz[disabled]'): errors.append('Länder raten: Buzzer nicht gesperrt, während jemand antwortet')
        if not A.query_selector('.gtip.paused'): errors.append('Länder raten: Tippanzeige läuft während der Antwort weiter')
        if 'Ben' not in A.inner_text('.fstate'): errors.append('Länder raten: Zuschauer sehen nicht, wer antwortet')
        M.fill('#inp', 'Kongo'); M.keyboard.press('Enter'); M.wait_for_selector('.fb', timeout=3000); M.wait_for_timeout(200)
        shot(M, '45-laender-mehrdeutig-mobile')
        if 'mehrdeutig' not in M.inner_text('.fb') or not M.query_selector('#inp'): errors.append('Länder raten: mehrdeutige Eingabe nicht als solche behandelt')
        wrong = 'Frankreich' if sol['key'] != 'FRA' else 'Deutschland'
        M.fill('#inp', wrong); M.keyboard.press('Enter'); A.wait_for_selector('.gwrong', timeout=3000); A.wait_for_timeout(300)
        for k, v in pages.items(): shot(v, f'46-laender-vorrecht-{k}')
        if not A.query_selector('#buzz:not([disabled])') or not M.query_selector('#buzz[disabled]'): errors.append('Länder raten: 5-Sekunden-Vorrecht falsch verteilt')
        if wrong not in T.inner_text('.gwrong'): errors.append('Länder raten: falsche Antwort nicht für alle sichtbar')
        A.keyboard.press('Space'); A.wait_for_selector('#inp', timeout=3000)
        A.fill('#inp', sol['name']); A.keyboard.press('Enter'); A.wait_for_selector('.sol', timeout=3000)
        if len(A.query_selector_all('.gfi')) != 5: errors.append('Länder raten: Auflösung zeigt nicht alle fünf Tipps')
        try: A.wait_for_selector('.globe-cv', timeout=2900)
        except Exception: errors.append('Länder raten: Auflösung ohne Karte')
        for k, v in pages.items(): shot(v, f'47-laender-aufloesung-{k}')
        for _ in range(12):
            if A.query_selector('.winner'): break
            for pg in (A, T, M): click_ready(pg)
            A.wait_for_selector('.gtip #buzz:not([disabled]), #buzz:not([disabled]), .winner', timeout=14000)
            if A.query_selector('.winner'): break
            A.keyboard.press('Space'); A.wait_for_selector('#inp, .winner', timeout=3000)
            if A.query_selector('#inp'): A.fill('#inp', peek()['name']); A.keyboard.press('Enter')
            A.wait_for_selector('.sol, .winner', timeout=4000); A.wait_for_timeout(200)
        A.wait_for_selector('.winner', timeout=15000); A.wait_for_timeout(900)
        for k, v in pages.items(): shot(v, f'48-laender-ergebnis-{k}')
        if '3' not in A.inner_text('table'): errors.append('Länder raten: Endstand ohne 3 Punkte')
        # ---------- Länder raten (Globus) ----------
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.click('.advp button:has-text("Auf der Karte")'); A.wait_for_timeout(200)
        A.click('.btn.go.big:has-text("starten")')
        for pg in (A, T, M): pg.wait_for_selector('.gtip', timeout=15000)
        A.wait_for_timeout(900)
        sol = peek()
        T.tap('#buzz'); T.wait_for_selector('.actbar', timeout=3000); T.wait_for_timeout(300)
        pick(T, 'DEU' if sol['key'] != 'DEU' else 'FRA')
        shot(T, '49-laender-globus-auswahl-tablet'); shot(A, '49-laender-globus-zuschauer-desktop')
        if 'Deutschland' in T.inner_text('body') and sol['key'] != 'DEU': errors.append('Länder raten (Globus): Name des ausgewählten Landes sichtbar')
        T.click('.actbar button:has-text("Einloggen")'); A.wait_for_selector('.gwrong', timeout=3000); A.wait_for_timeout(300)
        A.keyboard.press('Space'); A.wait_for_selector('.actbar', timeout=3000); A.wait_for_timeout(900)
        gb = A.query_selector('.globe-cv').bounding_box()
        if gb['y'] < 0 or gb['y'] + gb['height'] > 900 + 2: errors.append(f'Länder raten (Globus): Globus nach dem Buzzern nicht im Bild (y={gb["y"]:.0f}, h={gb["height"]:.0f})')
        pick(A, sol['key']); shot(A, '50-laender-globus-auswahl-desktop')
        if not A.query_selector('.actbar.sel'): errors.append('Länder raten (Globus): Auswahl auf dem Desktop nicht übernommen')
        A.click('.actbar button:has-text("Einloggen")'); A.wait_for_selector('.sol', timeout=3000); A.wait_for_timeout(1400)
        for k, v in pages.items(): shot(v, f'51-laender-globus-aufloesung-{k}')
        A.click('button:has-text("Beenden")'); A.wait_for_selector('.code', timeout=5000); M.wait_for_selector('.code', timeout=5000)
        # Regeln, Statistik am Handy
        M.click('button:has-text("Raum verlassen")')
        M.wait_for_timeout(300)
        if M.query_selector('button:has-text("So wird gespielt")'):
            M.click('button:has-text("So wird gespielt")'); M.wait_for_timeout(300); shot(M, '12-rules-mobile'); M.click('button:has-text("Zurück")')
            M.click('button:has-text("Statistiken")'); M.wait_for_timeout(300); shot(M, '13-stats-mobile')
        # Horizontales Scrollen auf dem Handy ist ein Layoutfehler
        for k, pg in pages.items():
            sw = pg.evaluate('document.documentElement.scrollWidth'); vw = pg.evaluate('window.innerWidth')
            if sw > vw + 1: errors.append(f'{k}: horizontales Scrollen ({sw} > {vw})')
        br.close()
finally:
    srv.terminate()
print('Screenshots in', OUT)
print('Fehler:', errors if errors else 'keine')
sys.exit(1 if errors else 0)
