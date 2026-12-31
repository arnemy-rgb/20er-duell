# Browser-Test „Duell mit Glücksrad“ mit drei echten Clients (Desktop, Tablet, Handy): Auswahlmenü mit erweiterten
# Einstellungen, Lobby, Glücksrad, Veto mit zweitem Drehen, Regeln-Bildschirm, Spiele mit steigendem Punktwert,
# Zwischenstand, Gewinnerbildschirm; dazu ein Einzelspiel mit Regeln. python3 test/screens_duel.py [ausgabeordner]
import json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'test', 'shots')
os.makedirs(OUT, exist_ok=True)
PORT = 3302
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, PORT=str(PORT), D20_TEST_PEEK='1', D20_NO_FLAGCDN='1', D20_FLAG_SCALE='0.5', D20_NEXT_MS='120000'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
time.sleep(1.2)
errors = []
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name + '.png'))
try:
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A = br.new_context(viewport=dict(width=1366, height=900)).new_page()
        T = br.new_context(viewport=dict(width=820, height=1180), has_touch=True).new_page()
        M = br.new_context(viewport=dict(width=390, height=844), has_touch=True).new_page()
        pages = {'desktop': A, 'tablet': T, 'mobile': M}
        for k, pg in pages.items(): pg.on('pageerror', lambda e, k=k: errors.append(f'{k}: {e}'))
        # Handy: Hauptmenü und Auswahlmenü (Duell mit drei Modi, erweiterte Einstellungen), dann Einzelspiel
        M.goto(f'http://localhost:{PORT}/'); M.wait_for_selector('button.art'); shot(M, '68-hauptmenue-mobile')
        if not M.query_selector('button.art:has-text("Duell")') or not M.query_selector('button.art:has-text("Einzelspiel")'): errors.append('Hauptmenü: Duell oder Einzelspiel fehlt')
        M.tap('button.art:has-text("Duell")'); M.wait_for_selector('.mcards')
        for m in ['Weißt du sie alle?', 'Flaggen zuordnen', 'Länder raten', 'Länderumrisse']: M.tap(f'.mcd:has(b:text-is("{m}"))'); M.wait_for_timeout(150)
        M.screenshot(path=os.path.join(OUT, '68-auswahl-duell-mobile-full.png'), full_page=True)
        M.tap('.advbtn'); M.wait_for_selector('.advp'); M.wait_for_timeout(200)
        t = ' | '.join(M.eval_on_selector_all('.advp h4, .advp .advl b', 'es => es.map(e => e.innerText)'))
        for w in ['Timer', 'Buzzer', 'Zeit je Flagge', 'Zeit je Zug', 'Antwortzeit nach dem Buzzer', 'Kartenansicht', 'Listenlänge', 'Spiele im Duell']:
            if w not in t: errors.append('Erweiterte Einstellungen (Handy): fehlt ' + w)
        for w in ['Zeichendauer', 'Kontinente', 'Leben', 'Plätze']:
            if w in t: errors.append('Erweiterte Einstellungen (Handy): irrelevante Einstellung sichtbar: ' + w)
        M.screenshot(path=os.path.join(OUT, '68-auswahl-erweitert-mobile-full.png'), full_page=True)
        sw = M.evaluate('document.documentElement.scrollWidth')
        if sw > 391: errors.append(f'Auswahlmenü (Handy): horizontales Scrollen ({sw})')
        M.tap('.seg button:has-text("Einzelspiel")'); M.wait_for_timeout(200); M.tap('.mcd:has-text("Luftlinie")'); M.wait_for_timeout(200)
        if len(M.query_selector_all('.mcd.on')) != 1: errors.append('Einzelspiel: mehr als ein Modus gewählt')
        shot(M, '68-auswahl-einzelspiel-mobile')
        A.goto(f'http://localhost:{PORT}/'); A.click('button.art:has-text("Duell")'); A.wait_for_selector('.mcards'); A.fill('#nm', 'Arne')
        # nur die beiden Länder-Modi (schnell durchspielbar), erweiterte Einstellungen: Glücksrad, 3 Spiele
        if len(A.query_selector_all('.mcd.on')) != 8: errors.append('Auswahlmenü: nicht alle acht Modi vorgewählt')
        for m in ['Weißt du sie alle?', 'Reihenfolge', 'Luftlinie', 'Flaggen raten', 'Flaggen zuordnen', 'Schätzen']: A.click(f'.mcd:has(b:text-is("{m}"))'); A.wait_for_timeout(150)
        if A.query_selector('.advp'): errors.append('Auswahlmenü: erweiterte Einstellungen ungefragt offen')
        shot(A, '69-auswahl-duell-desktop')
        A.click('.advbtn'); A.wait_for_selector('.advp')
        if not A.query_selector('.advp button.on:has-text("Glücksrad")'): errors.append('Auswahlmenü: Glücksrad ist nicht Standard')
        A.click('.advp button[onclick="st(\'dr\',3)"], .advp button[onclick="dset(\'dr\',3)"]'); A.wait_for_timeout(250)
        shot(A, '69-auswahl-erweitert-desktop')
        A.click('.advbtn'); A.wait_for_timeout(200)
        if A.query_selector('.advp'): errors.append('Auswahlmenü: erweiterte Einstellungen lassen sich nicht schließen')
        if '1 geändert' not in A.inner_text('.advbtn'): errors.append('Auswahlmenü: geänderte Einstellungen nicht gezählt (' + A.inner_text('.advbtn') + ')')
        A.click('.advbtn'); A.wait_for_selector('.advp')
        if not A.query_selector('.advp button.on:has-text("Glücksrad")') or not A.query_selector('.advp button.on[onclick="dset(\'dr\',3)"]'): errors.append('Auswahlmenü: Änderungen nach erneutem Öffnen verloren')
        A.wait_for_selector('.btn.go.big:not([disabled])'); A.click('button:has-text("Duell erstellen")')
        A.wait_for_selector('.code'); code = A.inner_text('.code').strip()
        for pg, nm in ((T, 'Thuy'), (M, 'Ben')):
            pg.goto(f'http://localhost:{PORT}/?room={code}'); pg.fill('#nm', nm); pg.click('button:has-text("Beitreten")'); pg.wait_for_selector('.code')
        peek = lambda: json.loads(urllib.request.urlopen(f'http://localhost:{PORT}/__peek?code={code}').read().decode())
        A.wait_for_timeout(300)
        shot(A, '70-lobby-gluecksrad-desktop'); M.screenshot(path=os.path.join(OUT, '70-lobby-gluecksrad-mobile-full.png'), full_page=True)
        if '3 Spiele' not in A.inner_text('.ptype') or 'Mehrspieler' not in A.inner_text('.ptype'): errors.append('Lobby: Spielanzahl oder Spieltyp fehlt')
        for pg in (T, M):
            t = pg.inner_text('.chg') if pg.query_selector('.chg') else ''
            if 'Spiele im Duell: 3' not in t: errors.append('Lobby: geänderte Einstellungen beim Mitspieler nicht sichtbar (' + t + ')')
            if pg.query_selector('.advp'): errors.append('Lobby Mitspieler: erweiterte Einstellungen ungefragt offen')
        M.click('.advbtn'); M.wait_for_selector('.advp'); M.wait_for_timeout(200)
        if not M.query_selector('.advp button.on:has-text("Glücksrad")[disabled]'): errors.append('Lobby Mitspieler: Einstellungen nicht synchron oder nicht schreibgeschützt')
        M.screenshot(path=os.path.join(OUT, '70b-lobby-einstellungen-gast-mobile-full.png'), full_page=True); M.click('.advbtn')
        if A.query_selector('.seg button:has-text("Best of")'): errors.append('Lobby: alte Einstellung „Best of“')
        A.click('button:has-text("Duell mit Glücksrad starten")')
        for pg in pages.values(): pg.wait_for_selector('svg.wheel', timeout=8000)
        A.wait_for_timeout(1800)
        for k, pg in pages.items(): shot(pg, f'71-gluecksrad-dreht-{k}')
        A.wait_for_selector('button:has-text("Veto")', timeout=8000); A.wait_for_timeout(300)
        first = A.inner_text('.wbox .sol')
        for k, pg in pages.items(): shot(pg, f'72-veto-{k}')
        # zwei von drei Spielern legen Veto ein → genau ein zweites Drehen
        T.click('button:has-text("Spielen")'); A.click('button:has-text("Veto")'); M.click('button:has-text("Veto")')  # mit dem zweiten Veto steht das Ergebnis fest
        A.wait_for_function("() => document.body.innerText.includes('dreht ein letztes Mal')", timeout=5000)
        A.wait_for_timeout(1200); shot(A, '73-zweites-drehen-desktop')
        A.wait_for_function("() => document.body.innerText.includes('verbindlich')", timeout=9000); A.wait_for_timeout(300)
        shot(A, '74-ergebnis-nach-veto-desktop')
        if A.query_selector('button:has-text("Veto")'): errors.append('Nach dem zweiten Drehen gibt es erneut ein Veto')
        # Modus-Kachel: fährt herein (Vorderseite), dreht sich nach 4 s, Regeln mit Zahlentimer; Überspringen erst, wenn alle zustimmen
        A.wait_for_selector('.intro .mcard', timeout=8000); t0 = time.time(); A.wait_for_timeout(1300)
        for k, pg in pages.items(): shot(pg, f'75-kachel-vorne-{k}')
        if A.query_selector('.mcard.flip'): errors.append('Kachel: Rückseite schon vor 4 s')
        txt = A.inner_text('.mc-front')
        for w in ['Glücksrad', 'Spiel 1 von 3', '1 Punkt', 'Arne', 'Thuy', 'Ben']:
            if w not in txt: errors.append('Kachel vorne: fehlt ' + w)
        A.wait_for_selector('.mcard.flip', timeout=8000)
        if not (3.2 <= time.time() - t0 <= 5.2): errors.append(f'Kachel dreht sich nicht nach etwa 4 s ({time.time() - t0:.1f} s)')
        A.wait_for_timeout(1300)
        for k, pg in pages.items(): shot(pg, f'75-kachel-regeln-{k}')
        M.screenshot(path=os.path.join(OUT, '75-kachel-regeln-mobile-full.png'), full_page=True)
        rem = int(A.inner_text('#rclk'))
        if not (20 <= rem <= 25): errors.append(f'Regeln: Zahlentimer {rem} statt ca. 23')
        if len(A.query_selector_all('.mc-rules li')) < 4: errors.append('Regeln: zu wenige Stichpunkte')
        A.click('.intro button.skip'); A.wait_for_timeout(600)
        if not A.query_selector('.intro'): errors.append('Kachel: ein Spieler allein hat übersprungen')
        if not M.query_selector('.intro .sk.y'): errors.append('Kachel: Zustimmung beim Mitspieler nicht sichtbar')
        shot(M, '75-kachel-zustimmung-mobile')
        T.click('.intro button.skip'); M.click('.intro button.skip')
        def play_round(winner):
            for pg in pages.values(): pg.wait_for_selector('#buzz', timeout=15000)
            for _ in range(12):
                if A.query_selector('.duelbar') or A.query_selector('.winner'): break
                winner.wait_for_selector('#buzz:not([disabled]), .duelbar, .winner', timeout=15000)
                if winner.query_selector('.duelbar') or winner.query_selector('.winner'): break
                winner.keyboard.press('Space') if winner is A else winner.tap('#buzz')
                winner.wait_for_selector('#inp, .duelbar, .winner', timeout=3000)
                if winner.query_selector('#inp'): winner.fill('#inp', peek()['name']); winner.keyboard.press('Enter')
                A.wait_for_selector('.sol, .duelbar, .winner', timeout=4000); A.wait_for_timeout(250)
                for pg in pages.values():
                    try:
                        if pg.query_selector('.sol button:has-text("Bereit"):not([disabled])'): pg.click('.sol button:has-text("Bereit"):not([disabled])', timeout=1500)
                    except Exception: pass
            A.wait_for_selector('.duelbar, .winner', timeout=15000); A.wait_for_timeout(500)
        play_round(A)
        for k, pg in pages.items(): shot(pg, f'76-zwischenstand-{k}')
        if '1 Punkt' not in A.inner_text('.duelbar') or 'Arne gewinnt Spiel 1' not in A.inner_text('.duelbar'): errors.append('Zwischenstand: Punkt von Spiel 1 fehlt')
        if 'Spiel 2 (2 Punkte)' not in A.inner_text('.duelbar'): errors.append('Zwischenstand: Punktwert des nächsten Spiels fehlt')
        for pg in pages.values(): pg.click('.duelbar button:has-text("Weiter")')
        for rnd, winner in ((2, M), (3, A)):
            A.wait_for_selector('button:has-text("Veto")', timeout=12000)
            for pg in (A, T): pg.click('button:has-text("Spielen")')  # zwei von drei dafür: ein Veto ist nicht mehr möglich, die Abstimmung endet
            A.wait_for_selector('.intro .mcard', timeout=10000)
            if f'Spiel {rnd}' not in A.inner_text('.intro') or f'{rnd} Punkte' not in A.inner_text('.intro'): errors.append(f'Kachel Spiel {rnd}: Spielnummer oder Punktwert falsch')
            for pg in pages.values(): pg.click('.intro button.skip')
            play_round(winner)
            if rnd == 2:
                shot(M, '77-zwischenstand-spiel2-mobile')
                if 'Ben gewinnt Spiel 2' not in A.inner_text('.duelbar') or '2 Punkte' not in A.inner_text('.duelbar'): errors.append('Zwischenstand: 2 Punkte für Spiel 2 fehlen')
            if rnd == 3: break
            for pg in pages.values():
                try: pg.click('.duelbar button.go:not([disabled])', timeout=2000)
                except Exception: pass
        A.wait_for_function("() => typeof V != 'undefined' && V && V.ph == 'ende'", timeout=15000); A.wait_for_timeout(600)
        for k, pg in pages.items(): shot(pg, f'78-gewinnerbildschirm-{k}')
        if 'Arne gewinnt das Duell' not in A.inner_text('.winner') or 'Revanche' not in A.inner_text('body'): errors.append('Gewinnerbildschirm: erwartet Arne und Revanche')
        if '4' not in A.inner_text('.board table') or '2' not in A.inner_text('.board table'): errors.append('Gewinnerbildschirm: Endstand nicht 4 : 2 (1 + 3 gegen 2)')
        T.click('body'); M.click('body'); A.wait_for_timeout(300)
        if A.evaluate('V.ph') != 'ende': errors.append('Gewinnerbildschirm: Klicks ändern das Spielende')
        # Einzelspiel: Regeln vor dem Start
        A.click('button:has-text("Zur Lobby")'); A.wait_for_selector('.code')
        A.click('button.art:has-text("Einzelspiel")'); A.wait_for_timeout(200); A.click('.mcd:has-text("Länderumrisse")'); A.wait_for_timeout(200)
        shot(A, '79-lobby-einzelspiel-desktop')
        A.click('button:has-text("Spiel starten")'); A.wait_for_selector('.intro .mcard', timeout=8000); A.wait_for_timeout(1500)
        shot(A, '80-kachel-einzelspiel-desktop'); shot(M, '80-kachel-einzelspiel-mobile')
        if 'Länderumrisse' not in A.inner_text('.mc-front') or 'Einzelspiel' not in A.inner_text('.mc-front'): errors.append('Kachel Einzelspiel: Titel oder Spielart fehlt')
        A.wait_for_selector('.mcard.flip', timeout=8000); A.wait_for_timeout(1300); shot(A, '81-kachel-regeln-umrisse-desktop'); shot(M, '81-kachel-regeln-umrisse-mobile')
        for k, pg in pages.items():
            sw = pg.evaluate('document.documentElement.scrollWidth'); vw = pg.evaluate('window.innerWidth')
            if sw > vw + 1: errors.append(f'{k}: horizontales Scrollen ({sw} > {vw})')
        br.close()
finally:
    srv.terminate()
print('Fehler:', errors if errors else 'keine')
sys.exit(1 if errors else 0)
