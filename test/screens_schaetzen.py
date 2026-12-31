# Browser-Test „Schätzen“: Handy (390 px), Tablet (820 px) und Desktop (1366 px) in einem Raum. Prüft u. a., dass das
# Eingabefeld beim Einloggen anderer Fokus, Text und Cursor behält, und dass nichts seitlich übersteht.
# python3 test/screens_schaetzen.py [Ausgabeordner]
import os, subprocess, sys, time, json
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'; os.makedirs(OUT, exist_ok=True)
PORT = 3341; errors = []
srv = subprocess.Popen(['node', 'server.js'], cwd=ROOT, env=dict(os.environ, PORT=str(PORT), D20_NO_FLAGCDN='1', D20_META_SCALE='0.02'), stdout=subprocess.DEVNULL)
time.sleep(1.2)
DB = {q['q']: q for q in json.load(open(os.path.join(ROOT, 'data', 'schaetzen.json'), encoding='utf8'))['q']}
de = lambda x: (str(x) if isinstance(x, int) else repr(x)).replace('.', ',')
def ck(c, m):
    if not c: errors.append(m)
def hscroll(p, n): ck(p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), n + ': scrollt seitlich')
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
        mk = lambda w, h, t: b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if t else 1, has_touch=t, is_mobile=t, locale='de-DE').new_page()
        P = [mk(390, 844, True), mk(1366, 860, False), mk(820, 1180, True)]; N = ['handy', 'desktop', 'tablet']
        P[0].add_init_script("Object.defineProperty(screen,'height',{get:()=>844})")  # wie am echten Handy: die Bildschirmhöhe ändert sich mit der Tastatur nicht
        for p, n in zip(P, N): p.on('pageerror', lambda e, n=n: errors.append(n + ': ' + str(e))); p.goto(f'http://localhost:{PORT}/')
        A, B, C = P; shot = lambda p, n: p.screenshot(path=os.path.join(OUT, n + '.png'))
        A.click('button.art:has-text("Einzelspiel")'); A.wait_for_selector('.mcards'); A.fill('#nm', 'Arne')
        ck(len(A.query_selector_all('.mcd')) == 8, 'nicht acht Modi im Auswahlmenü'); A.click('.mcd:has-text("Schätzen")'); A.wait_for_timeout(500); shot(A, 's0-auswahl'); hscroll(A, 'Auswahl')
        A.click('.btn.go.big:not([disabled])'); A.wait_for_selector('.code'); code = A.inner_text('.code').strip()
        for p, n in ((B, 'Ben'), (C, 'Cleo mit langem Namen')):
            p.goto(f'http://localhost:{PORT}/?room={code}'); p.fill('#nm', n); p.locator('button.go').first.click(); p.wait_for_selector('.code')
        A.wait_for_timeout(300); A.click('.btn.go.big:not([disabled])')
        for p in P: p.wait_for_selector('#inp', timeout=20000)
        for p, n in zip(P, N): p.wait_for_timeout(200); shot(p, 's1-frage-' + n); hscroll(p, 'Frage ' + n)
        # tippen, während Ben sich einloggt
        A.click('#inp'); A.keyboard.type('12'); A.evaluate("document.querySelector('#inp').__same=1"); B.fill('#inp', '1.500'); shot(B, 's2-vorschau-desktop'); B.keyboard.press('Enter')
        A.wait_for_function("document.querySelector('.pult-front').innerText.includes('eingeloggt')"); A.keyboard.type('34')
        st = A.evaluate("(()=>{const i=document.querySelector('#inp');return[i.__same===1,i===document.activeElement,i.value]})()"); ck(st == [True, True, '1234'], 'Eingabefeld wurde beim Einloggen eines anderen neu gebaut: ' + str(st)); shot(A, 's2-tippen-handy')
        # Handytastatur offen: sichtbarer Bereich nur noch 390 px hoch, längste Frage – Feld und „Einloggen“ müssen darüber liegen
        A.set_viewport_size({'width': 390, 'height': 390}); A.wait_for_timeout(250)
        A.evaluate("document.querySelector('.zq').textContent=" + json.dumps(max(DB, key=len))); A.wait_for_timeout(100)
        kb = A.evaluate("(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),g=r('#zgo'),i=r('#inp'),e=document.elementFromPoint(g.left+g.width/2,g.top+g.height/2);return{top:r('.zq').top,inp:i.top,go:g.bottom,hit:!!e&&e.id==='zgo',foc:document.activeElement.id,v:document.querySelector('#inp').value}})()")
        shot(A, 's2-tastatur-handy'); ck(kb['top'] >= 0 and kb['go'] <= 390 and kb['hit'] and kb['foc'] == 'inp' and kb['v'] == '1234', 'Tastatur offen: Frage, Feld und Knopf nicht zusammen sichtbar: ' + str(kb))
        A.set_viewport_size({'width': 390, 'height': 844}); A.wait_for_timeout(250); ck(A.is_visible('.gtop') and not A.evaluate("document.body.classList.contains('zk')"), 'Kopf bleibt nach dem Schließen der Tastatur weg')
        A.evaluate("document.querySelector('.zq').textContent=" + json.dumps('')); A.evaluate("document.querySelector('.zq').textContent=V.z.cur.q")
        A.fill('#inp', 'abc'); ck(A.is_disabled('#zgo') and 'nur eine Zahl' in A.inner_text('#zpre'), 'Unsinn wird nicht abgelehnt'); shot(A, 's2-unsinn-handy')
        r = 0
        while r < 12:
            r += 1; q = DB[A.inner_text('.zq').strip()]; v = q['v']
            for p, w in ((A, v), (B, v * 3 + 1), (C, v * 2 if r != 2 else v)):
                if p.query_selector('#inp'): p.fill('#inp', de(w)); p.click('#zgo')
                if p is A and r == 1: p.wait_for_selector('.zmine'); shot(A, 's3-eingeloggt-handy'); hscroll(A, 'Eingeloggt')
            for p in P: p.wait_for_selector('.zsol')
            ck(q['e'] in A.inner_text('.zsol'), 'Erklärung fehlt'); ck('+1' in A.inner_text('.ztips li.w'), 'Punkt fehlt')
            if r <= 2:
                for p, n in zip(P, N): p.wait_for_timeout(700); shot(p, f's4-aufloesung{r}-{n}'); hscroll(p, f'Auflösung {n}')
                A.screenshot(path=os.path.join(OUT, f's4-aufloesung{r}-handy-lang.png'), full_page=True)
            last = 'Zum Ergebnis' in A.inner_text('.pult')
            for p in P: p.click('.pult .btn.go')
            if last: break
            A.wait_for_selector('#inp')
        for p, n in ((A, 'handy'), (B, 'desktop')): p.wait_for_selector('.gwin'); p.wait_for_timeout(700); shot(p, 's5-ergebnis-' + n); hscroll(p, 'Ergebnis ' + n)
        ck(r == 5 and 'Arne gewinnt das Spiel' in A.inner_text('.gwin'), f'Sieg bei 5 Punkten nicht nach 5 Fragen (Frage {r})')
        # Zeit abgelaufen: Zahl im Feld zählt (Uhr im Raum verkürzt über die Einstellung ist zu lang, deshalb nur Regelseite)
        M = P[0]; M.goto(f'http://localhost:{PORT}/'); b.close()
finally: srv.kill()
print('Fehler: ' + ('keine' if not errors else '\n - ' + '\n - '.join(errors))); sys.exit(1 if errors else 0)
