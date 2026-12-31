# Browser-Test „Länderumrisse“ mit zwei echten Clients (Desktop, Handy): leere Fläche, schrittweises Zeichnen,
# Pause beim Buzzern, Fortsetzen an derselben Stelle, letzte Chance, Auflösung. python3 test/screens_umriss.py [ausgabeordner]
import json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'test', 'shots')
os.makedirs(OUT, exist_ok=True)
PORT = 3301
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, PORT=str(PORT), D20_TEST_PEEK='1', D20_NO_FLAGCDN='1', D20_META_SCALE='0.1'), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
time.sleep(1.2)
errors = []
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name + '.png'))
# Anteil der Zeichenfläche mit Strichpixeln (hell) – zeigt, wie viel vom Umriss sichtbar ist
INK = """() => { const c = document.getElementById('olcv'); if (!c) return -1; const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i] > 150 && d[i + 1] > 150) n++; return n; }"""
try:
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A = br.new_context(viewport=dict(width=1366, height=900)).new_page()
        M = br.new_context(viewport=dict(width=390, height=844), has_touch=True).new_page()
        for pg, k in ((A, 'desktop'), (M, 'mobile')):
            pg.on('pageerror', lambda e, k=k: errors.append(f'{k}: {e}'))
        A.goto(f'http://localhost:{PORT}/'); A.click('button.art:has-text("Einzelspiel")'); A.wait_for_selector('.mcards'); A.fill('#nm', 'Arne')
        A.click('.mcd:has-text("Länderumrisse")'); A.wait_for_selector('.btn.go.big:not([disabled])'); A.click('button:has-text("Spiel erstellen")')
        A.wait_for_selector('.code'); code = A.inner_text('.code').strip()
        M.goto(f'http://localhost:{PORT}/?room={code}'); M.fill('#nm', 'Thuy'); M.click('button:has-text("Beitreten")'); M.wait_for_selector('.code')
        peek = lambda: json.loads(urllib.request.urlopen(f'http://localhost:{PORT}/__peek?code={code}').read().decode())
        if A.query_selector('.advp'): errors.append('Lobby: erweiterte Einstellungen ungefragt offen')
        A.click('.advbtn'); A.wait_for_selector('.advp')
        if not A.query_selector('.advp .seg button.on:has-text("30 s")'): errors.append('Lobby: Zeichendauer 30 s (Standard) nicht angezeigt')
        if A.query_selector('.advp button:has-text("Antwortzeit nach dem Buzzer")') is None and 'Antwortzeit nach dem Buzzer' not in A.inner_text('.advp'): errors.append('Lobby: Buzzerzeiten fehlen')
        shot(A, '60-lobby-umrisse-desktop')
        A.click('.btn.go.big:has-text("starten")')
        for pg in (A, M): pg.wait_for_selector('#olcv', timeout=15000)
        A.wait_for_timeout(120)
        ink0 = A.evaluate(INK)
        shot(A, '61-umriss-start-desktop')
        if ink0 > 400: errors.append(f'Start: Zeichenfläche nicht leer ({ink0} Strichpixel)')
        A.wait_for_timeout(3000); ink1 = A.evaluate(INK); A.wait_for_timeout(3000); ink2 = A.evaluate(INK)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'62-umriss-zeichnet-{k}')
        if not (ink2 > ink1 > ink0): errors.append(f'Zeichnung wächst nicht stetig ({ink0} → {ink1} → {ink2})')
        pa, pm = A.inner_text('#olpct'), M.inner_text('#olpct')
        print('Fortschritt', pa, pm, 'Pixel', ink0, ink1, ink2)
        M.tap('#buzz'); M.wait_for_selector('#inp', timeout=3000); A.wait_for_timeout(250)
        inkP = A.evaluate(INK); pctP = A.inner_text('#olpct')
        shot(M, '63-umriss-antwort-mobile'); shot(A, '63-umriss-zuschauer-desktop')
        A.wait_for_timeout(1500)
        if A.evaluate(INK) != inkP or A.inner_text('#olpct') != pctP: errors.append('Während der Antwort wird weitergezeichnet')
        if 'Thuy' not in A.inner_text('.fstate'): errors.append('Zuschauer sehen nicht, wer antwortet')
        sol = peek()
        M.fill('#inp', 'Frankreich' if sol['key'] != 'FRA' else 'Deutschland'); M.keyboard.press('Enter')
        A.wait_for_selector('.gwrong', timeout=3000); A.wait_for_timeout(300)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'64-umriss-vorrecht-{k}')
        if not A.query_selector('#buzz:not([disabled])'): errors.append('Vorrecht: Buzzer des anderen nicht frei')
        # Vorrecht ungenutzt verstreichen lassen; Stand direkt beim Weiterzeichnen ablesen
        A.wait_for_function("() => document.querySelector('.fstate') && document.querySelector('.fstate').innerText.includes('Weiter geht')", timeout=8000)
        pctR = A.inner_text('#olpct')
        print('angehalten bei', pctP, '– nach dem Vorrecht', pctR)
        if int(pctR.split()[-2]) - int(pctP.split()[-2]) > 1: errors.append(f'Nach dem Vorrecht nicht an derselben Stelle fortgesetzt ({pctP} → {pctR})')
        A.wait_for_timeout(2000)
        if A.inner_text('#olpct') == pctR: errors.append('Zeichnung läuft nach dem Vorrecht nicht weiter')
        # bis zur letzten Chance warten
        A.wait_for_function("() => document.querySelector('.fstate') && document.querySelector('.fstate').innerText.includes('vollständig')", timeout=40000)
        A.wait_for_timeout(500)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'65-umriss-letzte-chance-{k}')
        A.keyboard.press('Space'); A.wait_for_selector('#inp', timeout=3000)
        A.fill('#inp', peek()['name']); A.keyboard.press('Enter'); A.wait_for_selector('.sol', timeout=3000); t_sol = time.time(); A.wait_for_timeout(400)
        for pg, k in ((A, 'desktop'), (M, 'mobile')): shot(pg, f'66-umriss-aufloesung-{k}')
        # nach richtiger Antwort nur 3 s Auflösung, dann startet die nächste Runde wieder leer
        A.wait_for_function("() => !document.querySelector('.sol')", timeout=12000)
        if not (2.4 <= time.time() - t_sol <= 4.2): errors.append(f'Auflösung nach richtiger Antwort dauert {time.time() - t_sol:.1f} s statt 3 s')
        A.wait_for_timeout(150)
        ink3 = A.evaluate(INK)
        if ink3 > 400: errors.append(f'Neue Runde beginnt nicht mit leerer Fläche ({ink3})')
        shot(A, '67-umriss-runde2-start-desktop')
        br.close()
finally:
    srv.terminate()
print('Fehler:', errors if errors else 'keine')
sys.exit(1 if errors else 0)
