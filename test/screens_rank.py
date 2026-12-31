# Browser-Test: „Zuordnen“ (vollständige Auswahlliste, Desktop Drag-and-drop/Klick, Handy Antippen, Filter),
# „Luftlinie“ im Duell (abwechselnd einordnen, nur Städtepaare ohne Entfernungen, Fehler entscheidet, Verlängerung,
# Punktwert je Spiel), Regelkarten mit festen Beispielen und „Weißt du sie alle?“ – mit zwei echten Clients
# (Desktop 1366 px, Handy 390 px).
# python3 test/screens_rank.py [ausgabeordner]
import json, os, re, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'test', 'shots')
os.makedirs(OUT, exist_ok=True)
PORT = 3303
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, PORT=str(PORT), D20_NO_FLAGCDN='1', D20_META_SCALE='0.3', D20_TEST_PEEK='1', D20_NEXT_MS='120000'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
time.sleep(1.2)
errors = []
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name + '.png'))
def click_sel(pg, sel):
    for _ in range(3):
        try:
            if pg.query_selector(sel): pg.click(sel, timeout=1500)
            return
        except Exception: pg.wait_for_timeout(100)
def no_hscroll(pg, k, where):
    sw = pg.evaluate('document.documentElement.scrollWidth'); vw = pg.evaluate('window.innerWidth')
    if sw > vw + 1: errors.append(f'{where} ({k}): horizontales Scrollen ({sw} > {vw})')
try:
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A = br.new_context(viewport=dict(width=1366, height=900)).new_page()
        M = br.new_context(viewport=dict(width=390, height=844), has_touch=True).new_page()
        for pg, k in ((A, 'desktop'), (M, 'mobile')): pg.on('pageerror', lambda e, k=k: errors.append(f'{k}: {e}')); pg.on('dialog', lambda d: d.accept())
        # ---------- Regelseite: feste Beispiele ----------
        A.goto(f'http://localhost:{PORT}/'); A.click('button:has-text("So wird gespielt")'); A.wait_for_selector('.rmode')
        ex = A.query_selector_all('.rmode .ex')
        if len(ex) != 8: errors.append(f'Regelseite: {len(ex)} statt 8 Beispiele')
        t1 = A.inner_text('.panel')
        A.click('button:has-text("Zurück")'); A.click('button:has-text("So wird gespielt")'); A.wait_for_selector('.rmode')
        if A.inner_text('.panel') != t1: errors.append('Regelseite: Beispiele ändern sich beim erneuten Öffnen')
        if 'Weißt du sie alle?' not in t1 or 'Aufzählen' in t1: errors.append('Regelseite: alter Modusname')
        A.wait_for_timeout(700); A.evaluate("window.scrollTo(0, document.querySelectorAll('.rmode')[2].offsetTop - 20)"); A.wait_for_timeout(200); shot(A, '90-regeln-beispiele-desktop')
        M.goto(f'http://localhost:{PORT}/'); M.click('button:has-text("So wird gespielt")'); M.wait_for_selector('.rmode'); M.wait_for_timeout(200)
        M.evaluate("window.scrollTo(0, document.querySelectorAll('.rmode')[3].offsetTop - 10)"); shot(M, '90-regeln-luftlinie-mobile')
        no_hscroll(M, 'mobile', 'Regelseite')
        # ---------- Raum ----------
        A.goto(f'http://localhost:{PORT}/'); A.click('button.art:has-text("Duell")'); A.wait_for_selector('.mcards'); A.fill('#nm', 'Arne')
        A.click('.mcd:has-text("Zuordnen")'); A.wait_for_selector('.btn.go.big:not([disabled])'); A.click('button:has-text("Duell erstellen")')
        A.wait_for_selector('.code'); code = A.inner_text('.code').strip()
        M.goto(f'http://localhost:{PORT}/?room={code}'); M.fill('#nm', 'Thuy'); M.click('button:has-text("Beitreten")'); M.wait_for_selector('.code')
        txt = A.inner_text('body')
        if 'Weißt du sie alle?' not in txt or 'Aufzählen' in txt: errors.append('Lobby: „Weißt du sie alle?“ fehlt oder „Aufzählen“ noch sichtbar')
        for m in ('Zuordnen', 'Luftlinie'):
            if not A.query_selector(f'.mcd:has-text("{m}")'): errors.append(f'Lobby: Modus {m} fehlt')
        # ---------- Zuordnen ----------
        A.click('.advbtn'); A.wait_for_selector('.advp')
        A.select_option('select[aria-label="Liste"]', 'tourismus'); A.wait_for_timeout(150)
        A.click('.advp button:has-text("Top 20")'); A.wait_for_timeout(150)
        shot(A, '91-lobby-zuordnen-desktop')
        if A.query_selector('.advp button:has-text("Auf der Karte")'): errors.append('Lobby Zuordnen: Antwortart sichtbar, obwohl nicht nötig')
        if not M.query_selector('.mcd.on:has-text("Zuordnen")'): errors.append('Lobby: Modus beim Mitspieler nicht synchron')
        A.click('button:has-text("Duell starten")')
        for pg in (A, M): pg.wait_for_selector('.intro .mcard', timeout=8000)
        A.wait_for_timeout(500); A.evaluate("document.getElementById('mcard').classList.add('flip')"); A.wait_for_timeout(900); shot(A, '92-kachel-zuordnen-regeln-desktop')
        if not A.query_selector('.mc-back .ex'): errors.append('Kachel Zuordnen: Beispiel fehlt auf der Rückseite')
        for pg in (A, M): click_sel(pg, '.intro button.skip')
        for pg in (A, M): pg.wait_for_selector('.optlist .opt', timeout=10000)
        A.wait_for_timeout(300)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'93-zuordnen-start-{k}')
        opts = [e.inner_text().strip() for e in A.query_selector_all('.optlist .opt .on-n')]
        if len(opts) != 20 or len(set(opts)) != 20: errors.append(f'Auswahlliste: {len(opts)} Einträge statt 20 (oder Dubletten)')
        if opts != sorted(opts, key=lambda s: s.lower().replace('ä', 'a').replace('ö', 'o').replace('ü', 'u')): errors.append('Auswahlliste nicht alphabetisch')
        if opts != [e.inner_text().strip() for e in M.query_selector_all('.optlist .opt .on-n')]: errors.append('Auswahlliste bei beiden nicht gleich')
        if len(A.query_selector_all('.kslot')) != 5: errors.append('Nicht 5 Plätze je Runde')
        # Desktop: zwei Einträge per Drag-and-drop, dann per Klick in die freien Plätze
        A.drag_and_drop('.optlist .opt >> nth=0', '.kslot >> nth=0'); A.wait_for_timeout(250)
        A.drag_and_drop('.optlist .opt >> nth=1', '.kslot >> nth=1'); A.wait_for_timeout(250)
        if len(A.query_selector_all('.kslot.full')) != 2: errors.append(f'Drag-and-drop: {len(A.query_selector_all(".kslot.full"))} statt 2 Plätze belegt')
        if not A.query_selector('button:has-text("Fertig")[disabled]'): errors.append('„Fertig“ schon vor vollständiger Zuordnung aktiv')
        for s in range(3):
            A.click('.optlist .opt:not(.used):not(.solved) >> nth=0'); A.wait_for_timeout(200)
        if len(A.query_selector_all('.kslot.full')) != 5: errors.append('Auswahl aus der Liste füllt die freien Plätze nicht')
        if len(A.query_selector_all('.optlist .opt')) != 20 or len(A.query_selector_all('.optlist .opt.used')) != 5: errors.append('Auswahlliste nicht vollständig (belegte Einträge müssen sichtbar bleiben)')
        shot(A, '94-zuordnen-voll-desktop')
        # Ändern: Platz 1 antippen, dann einen belegten Eintrag wählen → er wandert (kein Eintrag doppelt)
        a1 = A.inner_text('.kslot >> nth=1 >> .knm')
        A.click('.kslot >> nth=0'); A.wait_for_timeout(150); A.click(f'.optlist .opt:has-text("{a1}")'); A.wait_for_timeout(300)
        if A.inner_text('.kslot >> nth=0 >> .knm') != a1: errors.append('Wählen eines belegten Eintrags für einen anderen Platz funktioniert nicht')
        if len(set(e.inner_text() for e in A.query_selector_all('.kslot .knm:not(.free)'))) != len(A.query_selector_all('.kslot .knm:not(.free)')): errors.append('Ein Eintrag liegt doppelt')
        while len(A.query_selector_all('.kslot.full')) < 5:
            A.click('.optlist .opt:not(.used):not(.solved) >> nth=0'); A.wait_for_timeout(200)
        # Handy: Filter und Antippen
        M.fill('#optq', 'ien'); M.wait_for_timeout(250)
        vis = [e for e in M.query_selector_all('.optlist .opt') if e.is_visible()]
        if not vis or len(vis) >= 20: errors.append(f'Filter der Auswahlliste wirkt nicht ({len(vis)} sichtbar)')
        shot(M, '95-zuordnen-filter-mobile')
        vis[0].tap(); M.wait_for_timeout(250)
        if M.input_value('#optq') != '': errors.append('Filter bleibt nach der Auswahl stehen')
        for s in range(4):
            M.tap('.optlist .opt:not(.used):not(.solved) >> nth=0'); M.wait_for_timeout(250)
        if len(M.query_selector_all('.kslot.full')) != 5: errors.append('Handy: Zuordnung per Antippen unvollständig')
        M.screenshot(path=os.path.join(OUT, '95-zuordnen-voll-mobile-full.png'), full_page=True)
        no_hscroll(M, 'mobile', 'Zuordnen')
        if '5/5' not in A.inner_text('.pult-front'): errors.append('Fortschritt des Mitspielers nicht sichtbar')
        A.click('button:has-text("Fertig")'); A.wait_for_timeout(300)
        if M.query_selector('.kslot.ok, .kslot.bad'): errors.append('Auflösung vor dem Fertig aller Spieler')
        M.tap('button:has-text("Fertig")'); A.wait_for_selector('.kslot.rev', timeout=4000); A.wait_for_timeout(400)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'96-zuordnen-aufloesung-{k}')
        if len(A.query_selector_all('.kslot.ok, .kslot.bad')) != 5: errors.append('Auflösung zeigt nicht ✓/✗ je Platz')
        for r in range(3):
            for pg in (A, M): click_sel(pg, 'button:has-text("Bereit"):not([disabled])')
            A.wait_for_selector('.optlist .opt', timeout=6000); M.wait_for_selector('.optlist .opt', timeout=6000); A.wait_for_timeout(200)
            if r == 0:
                solved = A.query_selector_all('.optlist .opt.solved')
                if len(solved) != 5 or 'Platz' not in solved[0].inner_text(): errors.append(f'Runde 2: {len(solved)} statt 5 vergebene Einträge mit Platz')
                if A.query_selector('.optlist .opt.solved:not([disabled])'): errors.append('Vergebene Einträge sind noch wählbar')
                shot(A, '97-zuordnen-runde2-desktop')
            for pg in (A, M):
                while len(pg.query_selector_all('.kslot.full')) < 5:
                    pg.click('.optlist .opt:not(.used):not(.solved) >> nth=0'); pg.wait_for_timeout(120)
                pg.click('button:has-text("Fertig")')
            A.wait_for_selector('.kslot.rev', timeout=4000); A.wait_for_timeout(300)
        for pg in (A, M): click_sel(pg, 'button:has-text("Bereit"):not([disabled])')
        A.wait_for_selector('.winner', timeout=6000); A.wait_for_timeout(600)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'98-zuordnen-ergebnis-{k}')
        if 'Punkte im Spiel' not in A.inner_text('body') or len(A.query_selector_all('.zrank .rw')) != 20: errors.append('Ergebnis ohne Punkte oder komplette Rangliste')
        if 'bekommt 1 Punkt' not in A.inner_text('.duelbar') and 'keine Punkte' not in A.inner_text('.duelbar'): errors.append('Zwischenstand: Punkt von Spiel 1 fehlt')
        # ---------- Luftlinie im Duell: abwechselnd, nur Städtepaare ----------
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.click('.mcd:has-text("Zuordnen")'); A.wait_for_timeout(200); A.click('.mcd:has-text("Luftlinie")'); A.wait_for_timeout(250)
        shot(A, '100-lobby-luftlinie-desktop')
        A.click('button:has-text("Duell starten")')
        for pg in (A, M): pg.wait_for_selector('.intro .mcard', timeout=8000)
        A.wait_for_timeout(400); shot(A, '101-kachel-luftlinie-desktop')
        M.evaluate("document.getElementById('mcard').classList.add('flip')"); M.wait_for_timeout(900); shot(M, '101-kachel-luftlinie-regeln-mobile')
        if 'Städte A bis E' not in M.inner_text('.mc-back'): errors.append('Kachel Luftlinie: Beispiel mit erfundenen Städten fehlt')
        if '12 Städtepaare' not in M.inner_text('.mc-back'): errors.append('Kachel Luftlinie: 12 Städtepaare nicht genannt')
        for pg in (A, M): click_sel(pg, '.intro button.skip')
        for pg in (A, M): pg.wait_for_selector('.egrid', timeout=10000)
        A.wait_for_timeout(300)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'102-luftlinie-start-{k}')
        epeek = lambda: json.loads(urllib.request.urlopen(f'http://localhost:{PORT}/__peek?code={code}').read())
        def act(): a = epeek()['active']; return A if A.evaluate('V.me') == a else M
        KM = re.compile(r'\d[\d.]* km')
        def nokm(where):
            for pg, k in ((A, 'desktop'), (M, 'mobile')):
                if KM.search(pg.inner_text('.stage')): errors.append(f'Luftlinie ({k}, {where}): Entfernung vor der Auflösung sichtbar')
        for pg, k in ((A, 'desktop'), (M, 'mobile')):
            if len(pg.query_selector_all('.eopt')) != 12: errors.append(f'Luftlinie ({k}): nicht genau 12 Städtepaare zur Auswahl')
            if not pg.query_selector('.erow.ref'): errors.append(f'Luftlinie ({k}): Referenz fehlt')
            if pg.query_selector('.globe-cv, #globeslot'): errors.append(f'Luftlinie ({k}): Karte angezeigt')
        nokm('Start')
        def put(pg, ok=True, shotname=None):
            sol = epeek()['sol']; btn = pg.query_selector_all('.eopt:not([disabled])')[0]
            i = int(re.search(r'ePick\((\d+)\)', btn.get_attribute('onclick')).group(1)); ch = pg.evaluate('V.e.chain')
            g = len([j for j in ch if sol.index(j) < sol.index(i)])
            if not ok: g = len(ch) if g == 0 else 0
            tap = pg.tap if pg is M else pg.click
            tap(f'.eopt[onclick="ePick({i})"]'); pg.wait_for_timeout(120)
            gap = pg.query_selector(f'.egap[onclick="ePos({g})"]'); gap.scroll_into_view_if_needed(); tap(f'.egap[onclick="ePos({g})"]'); pg.wait_for_timeout(150)
            if not pg.query_selector('.erow.pend'): errors.append('Luftlinie: vorläufige Auswahl nicht sichtbar')
            if shotname: shot(pg, shotname)
            pg.click('#econf'); pg.wait_for_timeout(400)
        P1 = act(); k1 = 'desktop' if P1 is A else 'mobile'; O1 = M if P1 is A else A
        if 'größere Distanz' not in P1.inner_text('.echain') or 'kleinere Distanz' not in P1.inner_text('.echain'): errors.append('Luftlinie: Einordnungsbereiche „größere/kleinere Distanz“ fehlen')
        if O1.query_selector('.eopt:not([disabled])'): errors.append('Luftlinie: wer nicht dran ist, kann Paare wählen')
        seq = []
        for n in range(4):
            pg = act(); seq.append(pg is A); put(pg, True, f'103-luftlinie-vorlaeufig-{"desktop" if pg is A else "mobile"}' if n < 2 else None)
        if seq != [seq[0], not seq[0], seq[0], not seq[0]]: errors.append(f'Luftlinie: Spieler wechseln nicht nach jeder richtigen Antwort ({seq})')
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'104-luftlinie-vier-{k}')
        nokm('nach vier Paaren')
        if len(A.query_selector_all('.echain .erow')) != 5 or len(A.query_selector_all('.eopt')) != 8: errors.append('Luftlinie: eingeordnete Paare stehen nicht links bzw. noch rechts zur Auswahl')
        M.screenshot(path=os.path.join(OUT, '105-luftlinie-mobile-full.png'), full_page=True); no_hscroll(M, 'mobile', 'Luftlinie')
        L1 = act(); put(L1, False); A.wait_for_selector('.emsg', timeout=4000); M.wait_for_selector('.emsg', timeout=4000); A.wait_for_timeout(300)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'106-luftlinie-fehler-{k}')
        W1 = M if L1 is A else A
        if 'gewinnt' not in A.inner_text('.emsg') or '+1 Punkt' not in A.inner_text('.emsg'): errors.append('Luftlinie: Auflösung nennt Sieger oder Punktwert von Spiel 1 nicht')
        if len(A.query_selector_all('.esol .erow')) != 13 or not KM.search(A.inner_text('.esol')): errors.append('Luftlinie: Auflösung zeigt nicht alle 13 Strecken mit Entfernung')
        kms = [int(e.inner_text().replace('.', '').replace(' km', '')) for e in A.query_selector_all('.esol .erow .lkm')]
        if kms != sorted(kms, reverse=True): errors.append(f'Luftlinie: Auflösung nicht nach Entfernung sortiert (größte oben) {kms}')
        for pg in (A, M): click_sel(pg, '.pult button:has-text("Weiter")')
        for pg in (A, M): pg.wait_for_selector('.intro .mcard, .egrid:not(.rev)', timeout=8000)
        for pg in (A, M): click_sel(pg, '.intro button.skip')
        for pg in (A, M): pg.wait_for_selector('.egrid:not(.rev)', timeout=8000)
        if 'Spiel 2' not in A.inner_text('.gsub') or '2 Punkte' not in A.inner_text('.gsub'): errors.append('Luftlinie: Spiel 2 mit 2 Punkten nicht angezeigt')
        if act() is P1: errors.append('Luftlinie: in Spiel 2 beginnt nicht der andere Spieler')
        # alle 12 richtig, beide noch dabei → Verlängerung mit neuer Aufgabe
        for n in range(12): put(act(), True)
        A.wait_for_selector('.eev.ext', timeout=4000); A.wait_for_timeout(300)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'107-luftlinie-verlaengerung-{k}')
        if len(A.query_selector_all('.eopt')) != 12 or len(A.query_selector_all('.echain .erow')) != 1: errors.append('Luftlinie: Verlängerung ohne neue Aufgabe')
        L2 = act(); put(L2, False); A.wait_for_selector('.emsg', timeout=4000); A.wait_for_timeout(300)
        pts = A.evaluate('V.P.pts'); w1, w2 = str(W1.evaluate('V.me')), str((M if L2 is A else A).evaluate('V.me'))
        exp = {w1: 1}; exp[w2] = exp.get(w2, 0) + 2
        if any(pts.get(k, 0) != v for k, v in exp.items()) or sum(pts.values()) != 3: errors.append('Luftlinie: Punkte falsch (Spiel 1 = 1, Spiel 2 = 2) – ' + json.dumps(pts))
        for pg, k in ((A, 'desktop'), (M, 'mobile')): no_hscroll(pg, k, 'Luftlinie Auflösung')
        A.click('.gtop button:has-text("Beenden")'); A.wait_for_selector('.code', timeout=5000)
        # ---------- „Weißt du sie alle?“: Spielansicht ----------
        A.click('.mcd:has-text("Luftlinie")'); A.wait_for_timeout(200); A.click('.mcd:has-text("Weißt du sie alle?")'); A.wait_for_timeout(250)
        A.select_option('select[aria-label="Liste"]', 'nordostsee'); A.wait_for_timeout(150)
        if A.query_selector("button[onclick*=\"st('n'\"]"): errors.append('Lobby: Einstellung „Einträge“ noch sichtbar')
        A.click('button:has-text("Duell starten")')
        for pg in (A, M): pg.wait_for_selector('.intro .mcard', timeout=8000)
        for pg in (A, M): click_sel(pg, '.intro button.skip')
        A.wait_for_selector('.rows', timeout=10000); A.wait_for_timeout(1200)
        shot(A, '108-weisstdusiealle-desktop')
        if 'Weißt du sie alle?' not in A.inner_text('.gsub') or 'von 14 gefunden' not in A.inner_text('.gsub'): errors.append('„Weißt du sie alle?“: Modusname oder Gesamtzahl fehlt im Spielkopf')
        br.close()
finally:
    srv.terminate()
print('Fehler:', errors if errors else 'keine')
sys.exit(1 if errors else 0)
