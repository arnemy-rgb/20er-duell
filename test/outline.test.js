// Tests für „Länderumrisse“: Umrissdaten, leere Zeichenfläche zu Beginn, kontinuierliches Zeichnen, Pause beim Buzzern,
// Fortsetzen exakt an derselben Stelle, Vorrecht, Zeitüberschreitung, letzte 10 Sekunden, automatische nächste Runde,
// Sieg bei 3, nur die 50 bekanntesten Länder, 30 s Zeichenzeit, Datenschutz der Lösung (nur Punkte bis kurz vor den Zeichenstand) und Mehrspieler über WebSocket.
// Zeiten laufen auf 4 % (D20_FLAG_SCALE). node test/outline.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004'; // Regeln-Bildschirm vor jedem Spiel: 0,12 s
process.env.D20_FLAG_SCALE = '0.04';
process.env.D20_NO_FLAGCDN = '1';
const WebSocket = require('ws');
const { srv, rooms, CG, COUNTRIES, OUTL } = require('../server.js');
const PORT = 3293, SC = CG.SCALE, TU = CG.TU;
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else console.log('OK  ', m); };
const section = t => console.log('# ' + t);
const until = async (f, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(3); } return false; };
const S0 = o => Object.assign({ cat: 'vote', maxd: 2, n: 20, mode: 'Laenderumrisse', ans: 'text', bo: 1, tips: true, jok: 1, ordn: 20, ftip: true, fztip: true, lra: 'text', fzc: ['AF', 'EU', 'AS', 'NA', 'SA', 'OC'], fzd: 1, fzp: 5, fzr: 10, fzt: 0 }, o || {});
// Spieler mit „Socket-Attrappe“, die alle Nachrichten mitschreibt (Umriss-Stücke kommen als eigene Nachricht)
function room(np, S) {
  const r = { code: 'OTST', pl: [], hp: null, S: S0(S), phase: 'lobby', M: { wins: {}, games: [] }, G: null, T: null, V: null, F: null, C: null };
  for (let i = 0; i < np; i++) { const box = []; r.pl.push({ id: i, name: 'P' + i, av: i, on: true, ws: { readyState: 1, send: s => box.push(JSON.parse(s)), box } }); }
  r.hp = r.pl[0]; return r;
}
const msg = (r, i, m) => CG.handle(r, r.pl[i], m);
const view = (r, i) => CG.view(r, i);
const NAME = COUNTRIES.NAME;
const running = r => until(() => r.C.cur && r.C.cur.ph === 'tip');
const wrongName = key => key === 'DEU' ? 'Frankreich' : 'Deutschland';
const DRAW = TU.DRAW * SC, FIN = TU.FINAL * SC;
const chunks = (r, i) => r.pl[i].ws.box.filter(m => m.t === 'olc' && m.id === r.C.id && m.n === r.C.cur.n);
const pts = (r, i) => chunks(r, i).reduce((s, m) => s + m.p.length / 3, 0);

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  section('Umrissdaten für alle Staaten');
  {
    const ks = COUNTRIES.KEYS.filter(k => OUTL.has(k));
    ok(ks.length === 194, `Für alle 194 Staaten liegt ein Umriss vor (${ks.length})`);
    let bad = [], multi = 0, holes = 0;
    for (const k of COUNTRIES.KEYS) {
      const o = OUTL.data.c[k]; if (!o) { bad.push(k + ' fehlt'); continue; }
      if (Math.max(o.w, o.h) !== 1000 || Math.min(o.w, o.h) < 0) bad.push(k + ' Größe ' + o.w + '×' + o.h);
      let xs = [], ys = [];
      for (const rg of o.r) { for (let i = 1; i < rg.length; i += 2) { xs.push(rg[i]); ys.push(rg[i + 1]); } if (rg[0]) holes++; }
      if (Math.min(...xs) < 0 || Math.min(...ys) < 0 || Math.max(...xs) > 1000 || Math.max(...ys) > 1000) bad.push(k + ' außerhalb des Rahmens');
      if (o.r.length > 1) multi++;
    }
    ok(!bad.length, 'Alle Umrisse einheitlich auf 1000 skaliert, nichts abgeschnitten' + (bad.length ? ': ' + bad.slice(0, 5).join(', ') : ''));
    ok(multi > 80, `Inseln und getrennte Landesteile werden mitgezeichnet (${multi} Staaten mit mehreren Ringen)`);
    ok(OUTL.data.c.MYS.r.length > 1 && OUTL.data.c.IDN.r.length > 100 && OUTL.data.c.JPN.r.length > 20, 'Malaysia mit Ost-Malaysia, Indonesien und Japan mit ihren Inseln');
    ok(holes > 0 && OUTL.data.c.ZAF.r.some(rg => rg[0] === 1), 'Enklaven als Loch im Umriss (Lesotho in Südafrika)');
    // Zeichenreihenfolge: jeder Ring genau einmal, zufälliger Start
    const s1 = OUTL.seq('ITA'), s2 = OUTL.seq('ITA');
    const moves = sq => { let m = 0; for (let i = 2; i < sq.P.length; i += 3) m += sq.P[i]; return m; };
    ok(moves(s1) === OUTL.data.c.ITA.r.length, 'Jeder Ring wird genau einmal gezeichnet');
    let starts = new Set(); for (let i = 0; i < 20; i++) { const q = OUTL.seq('ITA'); starts.add(q.P[0] + ',' + q.P[1]); }
    ok(starts.size > 5, `Startpunkt zufällig (${starts.size} verschiedene Startpunkte in 20 Runden)`);
    ok(Math.abs(s1.L - s2.L) < 1e-6 * s1.L, 'Gesamtlänge unabhängig von Start und Richtung');
  }

  section('Leere Fläche, kontinuierliches Zeichnen, keine Lösung vorab');
  {
    const r = room(2); CG.newGame(r, 'umriss');
    ok(r.phase === 'guess' && view(r, 0).kind === 'umriss' && view(r, 0).intro, 'Spiel beginnt mit Intro, Modus „umriss“');
    ok(r.C.order.length === 50 && new Set(r.C.order).size === 50, `Genau 50 Länder in der Ziehung, keines doppelt (${r.C.order.length})`);
    ok(r.C.order.every(k => OUTL.TOP50.includes(k)), 'Nur Länder aus der Liste der 50 bekanntesten');
    await running(r);
    const v0 = view(r, 0).cur;
    ok(TU.DRAW === 30000 && v0.draw === 30000 * SC && view(r, 1).cur.draw === v0.draw, 'Zeichenzeit fest 30 Sekunden, für alle gleich');
    ok(v0.pct <= 2 && v0.ol.p.length / 3 < OUTL.seq(r.C.cur.key).nv, `Start: Fläche leer (Fortschritt ${v0.pct} %), nur der Anfang des Umrisses ist übertragen`);
    ok(!JSON.stringify(view(r, 1)).includes(r.C.cur.key) && !JSON.stringify(view(r, 1)).includes(NAME[r.C.cur.key]), 'Weder Länder-ID noch Name in der Ansicht vor der Auflösung');
    const p1 = CG.drawn(r.C.cur); await sl(DRAW * 0.25); const p2 = CG.drawn(r.C.cur); await sl(DRAW * 0.25); const p3 = CG.drawn(r.C.cur);
    ok(p2 > p1 + 0.15 && p3 > p2 + 0.15 && p3 < 0.75, `Zeichnung läuft gleichmäßig weiter (${(100 * p1).toFixed(0)} → ${(100 * p2).toFixed(0)} → ${(100 * p3).toFixed(0)} %)`);
    const sq = r.C.cur.ol, sentL = sq.cum[r.C.cur.sent - 1];
    ok(sentL <= (CG.drawn(r.C.cur) + TU.LOOK / TU.DRAW + 0.12) * sq.L, 'Übertragen werden nur Punkte bis kurz vor den Zeichenstand (Lösung nicht vorab aus den Daten lesbar)');
    ok(chunks(r, 0).length >= 3 && pts(r, 0) === r.C.cur.sent && pts(r, 1) === r.C.cur.sent, 'Beide Spieler bekommen dieselben Umriss-Stücke');
    ok(chunks(r, 0).every((m, i, a) => !i || m.i === a[i - 1].i + a[i - 1].p.length / 3), 'Stücke lückenlos und in Reihenfolge');
    const flat = i => chunks(r, i).flatMap(m => m.p);
    ok(JSON.stringify(flat(0)) === JSON.stringify(flat(1)) && JSON.stringify(flat(0)) === JSON.stringify(Array.from(sq.P.slice(0, flat(0).length))), 'Alle Spieler erhalten dieselbe Zeichnung (gleicher Startpunkt, gleiche Richtung und Reihenfolge)');
    CG.stop(r);
  }

  section('Zufälliger Startpunkt und Richtung in jeder Runde');
  {
    let fewStarts = [], offMain = [], oneDir = [];
    for (const k of OUTL.TOP50) {
      const o = OUTL.data.c[k], rings = o.r.filter(rg => !rg[0]);
      const area = rg => { let a = 0; for (let i = 3; i < rg.length; i += 2) a += rg[i - 2] * rg[i + 1] - rg[i] * rg[i - 1]; return Math.abs(a) / 2; };
      const main = rings.reduce((b, x) => area(x) > area(b) ? x : b), onMain = new Set();
      for (let i = 1; i < main.length; i += 2) onMain.add(main[i] + ',' + main[i + 1]);
      const starts = new Set(), dirs = new Set();
      for (let j = 0; j < 30; j++) {
        const q = OUTL.seq(k), st = q.P[0] + ',' + q.P[1]; starts.add(st);
        if (!onMain.has(st)) offMain.push(k);
        const i0 = main.findIndex((v, i) => i % 2 === 1 && v === q.P[0] && main[i + 1] === q.P[1]), nxt = q.P[3] + ',' + q.P[4];
        dirs.add(i0 + 2 < main.length && main[i0 + 2] + ',' + main[i0 + 3] === nxt ? 1 : -1);
      }
      if (starts.size < 15) fewStarts.push(k + ':' + starts.size);
      if (dirs.size < 2) oneDir.push(k);
    }
    ok(!fewStarts.length, 'Startpunkt bei allen 50 Ländern zufällig (≥ 15 verschiedene in 30 Runden)' + (fewStarts.length ? ': ' + fewStarts.join(', ') : ''));
    ok(!offMain.length, 'Start immer auf dem tatsächlichen Umriss des Hauptgebiets, nie auf einer kleinen Insel' + (offMain.length ? ': ' + [...new Set(offMain)].join(', ') : ''));
    ok(!oneDir.length, 'Beide Zeichenrichtungen kommen vor' + (oneDir.length ? ': ' + oneDir.join(', ') : ''));
    const r = room(2); CG.newGame(r, 'umriss'); const firsts = [];
    for (let i = 0; i < 3; i++) {
      await running(r); const c = r.C.cur; firsts.push(c.ol.P[0] + ',' + c.ol.P[1] + '|' + c.key);
      msg(r, 0, { t: 'buzz' }); msg(r, 0, { t: 'lans', text: NAME[c.key] });
      if (r.phase === 'result') break;
      msg(r, 0, { t: 'ready' }); msg(r, 1, { t: 'ready' });
    }
    ok(new Set(firsts.map(f => f.split('|')[1])).size === firsts.length, 'Pro Runde ein neues Land mit neu ausgelostem Start');
    CG.stop(r);
  }

  section('Buzzern pausiert sofort, Fortsetzen exakt an derselben Stelle');
  {
    const r = room(2); CG.newGame(r, 'umriss'); await running(r); await sl(DRAW * 0.2);
    msg(r, 0, { t: 'buzz' });
    const c = r.C.cur, at = CG.clock(c), sent = c.sent;
    ok(c.ph === 'answer' && c.ans === 0 && view(r, 1).cur.ans === 0, 'Buzzer: Spieler 0 antwortet, alle sehen es');
    msg(r, 1, { t: 'buzz' }); ok(c.ans === 0, 'Andere sind während der Antwort gesperrt');
    await sl(TU.ANSWER * SC * 0.6);
    ok(CG.clock(c) === at && c.sent === sent, 'Während der Antwort steht die Zeichnung still, es kommen keine neuen Punkte');
    msg(r, 0, { t: 'lans', text: wrongName(c.key) });
    ok(r.C.pts[0] === 0 && c.wrong.length === 1 && c.ph === 'prio' && c.prio.excl === 0, 'Falsch: Punktabzug (Stand bleibt bei 0), Antwort für alle sichtbar, Vorrecht für den anderen');
    ok(view(r, 1).cur.wrong[0].name === NAME[wrongName(c.key) === 'Frankreich' ? 'FRA' : 'DEU'], 'Die falsche Antwort steht in der Ansicht aller');
    msg(r, 0, { t: 'buzz' }); ok(c.ph === 'prio', 'Wer falsch lag, kann im Vorrecht nicht buzzern');
    await sl(TU.PRIO * SC * 0.6);
    ok(CG.clock(c) === at, 'Auch während des Vorrechts steht die Zeichnung still');
    await until(() => c.ph === 'tip', 2000);
    const resumed = CG.clock(c);
    ok(c.ph === 'tip' && resumed - at < 25, `Vorrecht ungenutzt: Zeichnung läuft an exakt derselben Stelle weiter (Abstand ${resumed - at} ms Uhrzeit)`);
    await sl(DRAW * 0.05);
    ok(CG.clock(c) > at, 'Zeichnung schreitet danach weiter fort (kein Neustart, kein Sprung)');
    msg(r, 1, { t: 'buzz' }); ok(c.ph === 'answer' && c.ans === 1, 'Der andere darf später normal buzzern');
    msg(r, 1, { t: 'lans', text: 'xqzt' }); // unbekannte Eingabe zählt als falsch
    ok(c.ph === 'prio' && c.prio.excl === 1, 'Falsch → jetzt Vorrecht für Spieler 0');
    msg(r, 0, { t: 'buzz' }); ok(c.ph === 'answer' && c.ans === 0, 'Spieler 0 nutzt das Vorrecht (darf trotz früherer Fehlantwort wieder)');
    msg(r, 0, { t: 'lans', text: NAME[c.key] });
    ok(c.ph === 'reveal' && r.C.pts[0] === 1 && c.win.pid === 0, 'Richtige Antwort im Vorrecht: +1, Runde vorbei');
    const vr = view(r, 1).cur;
    ok(vr.sol.key === c.key && vr.ol.p.length / 3 === c.ol.nv, 'Auflösung: vollständiger Umriss und Name für alle');
    ok(r.C.last.pct > 0 && r.C.last.pct < 100, `Letzte Runde merkt sich, bei wie viel Prozent erraten wurde (${r.C.last.pct} %)`);
    await until(() => r.C.cur.n === 2, 3000);
    ok(r.C.cur.n === 2 && r.C.cur.key !== c.key, 'Nach kurzer Ergebnisanzeige startet die nächste Runde mit einem anderen Land');
    CG.stop(r);
  }

  section('Zeitüberschreitung, Vorrecht genutzt und falsch, Punkte nie unter 0');
  {
    const r = room(3); CG.newGame(r, 'umriss'); await running(r);
    r.C.pts[0] = 2;
    msg(r, 0, { t: 'buzz' }); const c = r.C.cur, at = CG.clock(c);
    await until(() => c.ph !== 'answer', 2000);
    ok(c.wrong[0].timeout && r.C.pts[0] === 1 && c.ph === 'prio', 'Zeit abgelaufen: −1, zählt als falsch, Vorrecht für die anderen');
    msg(r, 2, { t: 'buzz' }); ok(c.ans === 2, 'Ein anderer Spieler nutzt das Vorrecht');
    msg(r, 2, { t: 'lans', text: wrongName(c.key) });
    ok(c.ph === 'tip' && r.C.pts[2] === 0, 'Falsch im Vorrecht: −1 (bei 0 bleibt 0), danach läuft die Zeichnung weiter');
    ok(Math.abs(CG.clock(c) - at) < 25, 'Fortsetzung an derselben Stelle wie beim ersten Buzzern');
    ok(r.C.pts[0] >= 0 && r.C.pts[1] === 0 && r.C.pts[2] === 0, 'Keine negativen Punkte');
    msg(r, 0, { t: 'buzz' }); ok(c.ph === 'tip', 'Kurze Sperre (2 s Zeichenzeit) für den, der eben falsch lag – gegen Dauer-Buzzern');
    msg(r, 1, { t: 'buzz' }); ok(c.ph === 'answer' && c.ans === 1, 'Spieler, die noch nicht dran waren, dürfen sofort');
    CG.stop(r);
  }

  section('Vollständig gezeichnet: 10 Sekunden letzte Chance, dann automatisch weiter');
  {
    const r = room(2); CG.newGame(r, 'umriss'); await running(r);
    await until(() => CG.drawn(r.C.cur) >= 1, DRAW + 1000);
    const c = r.C.cur;
    ok(c.ph === 'tip' && CG.drawn(c) === 1 && c.sent === c.ol.nv, 'Umriss vollständig gezeichnet, Zeichnung angehalten, alle haben den ganzen Umriss');
    ok(view(r, 0).cur.tipRem > 0 && view(r, 0).cur.tipRem <= FIN + 5, 'Zusätzliche Buzzerrunde (10 s) läuft');
    msg(r, 1, { t: 'buzz' }); ok(c.ph === 'answer', 'In der letzten Phase kann gebuzzert werden');
    msg(r, 1, { t: 'lans', text: wrongName(c.key) });
    ok(c.ph === 'prio', 'Normale Straf- und Vorrechtsregeln auch in der letzten Phase');
    await until(() => c.ph === 'tip', 2000);
    const left = view(r, 0).cur.tipRem; ok(left > 0 && left <= FIN, 'Danach läuft die letzte Phase mit der Restzeit weiter');
    await until(() => c.ph === 'reveal', FIN + 1000);
    ok(c.ph === 'reveal' && !c.win && r.C.last.win === null, 'Niemand buzzert: Land wird ohne Punkte aufgelöst');
    await until(() => r.C.cur.n === 2, 3000);
    ok(r.C.cur.n === 2, 'Nächste Runde startet automatisch');
    CG.stop(r);
  }

  section('Sieg bei 3 Punkten, keine doppelten Punkte');
  {
    const r = room(2); CG.newGame(r, 'umriss');
    ok(CG.WIN === 3, 'Siegpunktzahl 3');
    for (let i = 0; i < 4; i++) {
      await running(r); const c = r.C.cur;
      msg(r, i % 2 ? 1 : 0, { t: 'buzz' }); msg(r, i % 2 ? 1 : 0, { t: 'lans', text: NAME[c.key] }); msg(r, i % 2 ? 1 : 0, { t: 'lans', text: NAME[c.key] });
      if (r.phase === 'result') break;
      msg(r, 0, { t: 'ready' }); msg(r, 1, { t: 'ready' });
    }
    ok(r.phase === 'guess' && r.C.pts[0] === 2 && r.C.pts[1] === 2, 'Doppelte Antwort zählt nicht doppelt, bei 2:2 läuft das Spiel weiter');
    await running(r); const c = r.C.cur;
    msg(r, 1, { t: 'buzz' }); msg(r, 1, { t: 'lans', text: NAME[c.key] });
    ok(r.phase === 'result' && r.C.res.win.length === 1 && r.C.res.win[0] === 1 && r.C.res.rk[0].pts === 3, 'Sieg sofort bei 3 Punkten, genau ein Sieger, Endrangliste');
    ok(r.C.res.rk.length === 2 && r.C.res.rk[1].pts === 2, 'Endrangliste enthält alle Spieler mit Punkten');
    msg(r, 0, { t: 'buzz' }); ok(r.C.pts[0] === 2, 'Nach dem Ende keine Eingaben mehr');
    CG.stop(r);
  }

  section('Mehrspieler über WebSocket');
  {
    const mk = () => new Promise(res => { const w = new WebSocket('ws://localhost:' + PORT); w.ol = []; w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; if (m.t === 'sess') w.sess = m; if (m.t === 'olc') w.ol.push(m); }); w.on('open', () => res(w)); });
    const tx = (w, o) => w.send(JSON.stringify(o));
    const A = await mk(), B = await mk();
    tx(A, { t: 'create', name: 'A' }); await until(() => A.st);
    tx(B, { t: 'join', code: A.st.code, name: 'B' }); await until(() => B.st && A.st.pl.length === 2);
    const R = rooms.get(A.st.code), code = A.st.code;
    tx(A, { t: 'set', k: 'mode', v: 'Laenderumrisse' }); tx(A, { t: 'set', k: 'zt', v: 45000 });
    await until(() => A.st.S.mode === 'Laenderumrisse'); await sl(50);
    ok(A.st.S.zt === undefined, 'Zeichendauer ist nicht mehr einstellbar');
    tx(A, { t: 'start' }); await until(() => [A, B].every(w => w.st.ph === 'guess' && w.st.c && w.st.c.cur && w.st.c.cur.ph === 'tip'));
    ok(A.st.c.kind === 'umriss' && A.st.c.cur.draw === 30000 * SC, 'Zeichendauer fest 30 Sekunden');
    await sl(300);
    const pa = A.ol.filter(m => m.n === 1).reduce((s, m) => s + m.p.length, 0), pb = B.ol.filter(m => m.n === 1).reduce((s, m) => s + m.p.length, 0);
    ok(pa > 0 && Math.abs(pa - pb) <= 3 * 200, 'Beide erhalten die Umriss-Stücke');
    tx(A, { t: 'buzz' }); tx(B, { t: 'buzz' });
    await until(() => [A, B].every(w => w.st.c.cur.ph === 'answer'));
    ok(A.st.c.cur.ans === B.st.c.cur.ans, 'Gleichzeitige Buzzer: eindeutige Entscheidung des Servers');
    ok(A.st.c.cur.tipRem === B.st.c.cur.tipRem && A.st.c.cur.pct === B.st.c.cur.pct, 'Beide sehen denselben angehaltenen Zeichenstand');
    // Neuverbindung des Antwortenden: Stand bleibt, Umriss-Präfix kommt mit dem Zustand
    const W = A.st.c.cur.ans === A.st.me ? A : B, before = R.C.cur.sent;
    W.close(); await sl(60);
    const W2 = await mk(); tx(W2, { t: 'rejoin', code, token: W.sess.token }); await until(() => W2.st && W2.st.c);
    ok(W2.st.c.cur.ol.p.length / 3 === R.C.cur.sent && R.C.cur.sent === before, 'Neuverbindung: Zeichenstand und bisheriger Umriss werden vollständig nachgeliefert');
    await until(() => R.C.cur.ph !== 'answer', 2000);
    ok(R.C.cur.wrong.length === 1 && R.C.cur.wrong[0].timeout, 'Antwortzeit lief während des Abbruchs weiter und zählt als falsch');
    [A, B, W2].forEach(w => { try { w.close(); } catch (e) { } });
  }

  console.log(fail ? `\n${fail} von ${n} Prüfungen FEHLGESCHLAGEN` : `\nALLES OK (${n} Prüfungen)`);
  process.exit(fail ? 1 : 0);
})();
