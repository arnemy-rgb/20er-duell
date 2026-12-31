// Tests für „Länder raten“: Tipp-Takt, Buzzer, Vorrecht, Zeitüberschreitung, Wertung, Sieg bei 3, Antwortprüfung,
// Tippzusammenstellung und Mehrspieler über WebSocket. Zeiten laufen auf 4 % (D20_FLAG_SCALE).
// node test/guess.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004'; // Regeln-Bildschirm vor jedem Spiel: 0,12 s
process.env.D20_FLAG_SCALE = '0.04';
process.env.D20_NO_FLAGCDN = '1';
const WebSocket = require('ws');
const { srv, rooms, CG, COUNTRIES, TIPDB } = require('../server.js');
const PORT = 3294, SC = CG.SCALE, T = CG.T;
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
const section = t => console.log('# ' + t);
const until = async (f, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(4); } return false; };
const S0 = o => Object.assign({ cat: 'vote', maxd: 2, n: 20, mode: 'Laenderraten', ans: 'text', bo: 1, tips: true, jok: 1, ordn: 20, ftip: true, fztip: true, lra: 'text', fzc: ['AF', 'EU', 'AS', 'NA', 'SA', 'OC'], fzd: 1, fzp: 5, fzr: 10, fzt: 0 }, o || {});
function room(np, S) { const r = { code: 'GTST', pl: [], hp: null, S: S0(S), phase: 'lobby', M: { wins: {}, games: [] }, G: null, T: null, V: null, F: null, C: null }; for (let i = 0; i < np; i++) r.pl.push({ id: i, name: 'P' + i, av: i, on: true, ws: null }); r.hp = r.pl[0]; return r; }
const msg = (r, i, m) => CG.handle(r, r.pl[i], m);
const view = (r, i) => CG.view(r, i);
const NAME = COUNTRIES.NAME;
const started = r => until(() => r.C.cur && r.C.cur.ph === 'tip');
const wrongName = key => key === 'DEU' ? 'Frankreich' : 'Deutschland';

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  section('Länderdefinition und Antwortprüfung');
  {
    ok(COUNTRIES.KEYS.length === 194, '194 Staaten (193 UN-Mitglieder + Vatikanstadt) mit eindeutiger ISO-ID');
    const C = COUNTRIES.classify;
    const cases = [['Deutschland', 'country', 'DEU'], ['Germany', 'country', 'DEU'], ['deutschlnd', 'country', 'DEU'], ['USA', 'country', 'USA'], ['Holland', 'country', 'NLD'], ['Czechia', 'country', 'CZE'],
      ['Weißrussland', 'country', 'BLR'], ['Viet Nam', 'country', 'VNM'], ['Elfenbeinküste', 'country', 'CIV'], ["Côte d'Ivoire", 'country', 'CIV'], ['Vatikan', 'country', 'VAT'], ['England', 'country', 'GBR'],
      ['Kongo', 'ambiguous'], ['Korea', 'ambiguous'], ['Neuguinea', 'ambiguous'], ['Grönland', 'notInGame'], ['Kosovo', 'notInGame'], ['Taiwan', 'notInGame'], ['Palästina', 'notInGame'], ['Hongkong', 'notInGame'],
      ['Westsahara', 'notInGame'], ['Paris', 'other'], ['Niger', 'country', 'NER'], ['Nigeria', 'country', 'NGA'], ['Österreich', 'country', 'AUT'], ['Australien', 'country', 'AUS'], ['xqzt', 'unknown'], ['   ', 'empty']];
    for (const [t, kind, key] of cases) { const r = C(t); ok(r.kind === kind && (!key || r.key === key), `„${t}“ → ${r.kind}${r.key ? ' ' + r.key : ''} (erwartet ${kind}${key ? ' ' + key : ''})`); }
    let all = 0; for (const k of COUNTRIES.KEYS) { const r = C(NAME[k]); if (r.kind === 'country' && r.key === k) all++; }
    ok(all === 194, 'Jeder deutsche Staatsname wird eindeutig erkannt (' + all + '/194)');
  }

  section('Tippdatenbank und Zusammenstellung der fünf Tipps');
  {
    const ks = COUNTRIES.KEYS.filter(k => TIPDB.has(k)), TOP60 = require('../lib/countries.js').TOP60;
    ok(TOP60.length === 60 && new Set(TOP60).size === 60 && ks.length === 60 && TOP60.every(k => ks.includes(k)) && Object.keys(TIPDB.raw).length === 60,
      `Länder raten: genau die 60 festgelegten Länder, alle mit Tipps auf allen fünf Stufen (${ks.length}), keine weiteren Datensätze`);
    let bad = 0, themes = 0, uniq = 0, leak = 0, repw = 0, mono = 0;
    const toks = t => new Set(t.toLowerCase().replace(/\(?Stand \d{4}\)?/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(w => w.length >= 4 && !/^\d+$/.test(w)));
    const df = new Map(); for (const a of Object.values(TIPDB.raw)) for (const t of a) for (const w of toks(t.t)) df.set(w, (df.get(w) || 0) + 1);
    for (const k of ks) for (let rep = 0; rep < 3; rep++) {
      const p = TIPDB.pick(k);
      if (p.length !== 5 || p.some((t, i) => t.l !== i + 1)) bad++;
      if (new Set(p.map(t => t.th)).size >= 4) themes++;
      const raw = TIPDB.raw[k], inter = p.map(t => raw.find(x => x.t === t.t)).filter(x => x && x.m).reduce((a, x) => a ? a.filter(y => x.m.includes(y)) : x.m.slice(), null);
      if (!inter || (inter.length === 1 && inter[0] === k) || raw.find(x => x.t === p[4].t).m === null) uniq++;
      if (p.some(t => t.t.includes(NAME[k]))) leak++;
      { const seen = new Set(); let r = 0; for (const t of p) for (const w of toks(t.t)) if (df.get(w) <= 25) { if (seen.has(w)) r++; seen.add(w); } if (r) repw++; }
      { const ms = p.map(t => raw.find(x => x.t === t.t)).map(x => x && x.m ? x.m.length : null); for (let i = 1; i < 5; i++) if (ms[i] != null && ms[i - 1] != null && ms[i] > ms[i - 1]) { mono++; break; } }
    }
    ok(bad === 0, 'Jede Runde: genau fünf Tipps, Stufe 1 → 5');
    ok(themes / (ks.length * 3) > 0.9, `Themenvielfalt: ${(100 * themes / (ks.length * 3)).toFixed(0)} % der Runden mit mindestens vier verschiedenen Themen`);
    ok(uniq === ks.length * 3, `Alle Runden zusammen eindeutig (${uniq}/${ks.length * 3})`);
    ok(leak === 0, 'Kein Tipp nennt den gesuchten Staat');
    ok(repw === 0, `Keine Wiederholung innerhalb einer Runde (gleicher Eigenname/seltenes Wort in zwei Tipps): ${repw}`);
    ok(mono === 0, `Kein späterer Tipp trifft auf mehr Staaten zu als ein früherer: ${mono} Verstöße`);
    const ich = Object.values(TIPDB.raw).flat().filter(t => !/\b(ich|mich|mir|mein|meine|meinem|meinen|meiner|meines)\b/i.test(t.t));
    ok(ich.length === 0, 'Alle Tipps sind aus der Ich-Perspektive formuliert' + (ich.length ? ': ' + ich.slice(0, 3).map(t => t.t).join(' | ') : ''));
  }

  section('Tipp-Takt: 10 Sekunden je Tipp, Feed, keine Lösung vorab');
  {
    const r = room(2); CG.newGame(r);
    ok(r.phase === 'guess' && view(r, 0).intro, 'Spiel beginnt mit kurzem Intro');
    ok(new Set(r.C.order).size === r.C.order.length && r.C.order.length === 60 && r.C.order.every(k => require('../lib/countries.js').TOP60.includes(k)), 'Die 60 Länder kommen in zufälliger Reihenfolge, keines doppelt');
    await started(r);
    const c = r.C.cur, key = c.key;
    let v = view(r, 1);
    ok(v.cur.tip === 0 && v.cur.tips.length === 1 && v.cur.sol === null, 'Zu Beginn ist nur Tipp 1 sichtbar, keine Lösung');
    ok(!JSON.stringify(v).includes('"' + key + '"') && !JSON.stringify(v).includes(NAME[key]), 'Die Sicht der Spieler verrät das Land nicht');
    ok(Math.abs(v.cur.tipRem - T.TIP * SC) < 60, 'Jeder Tipp steht 10 Sekunden (skaliert)');
    await until(() => c.tip === 1, 2000);
    v = view(r, 0);
    ok(v.cur.tip === 1 && v.cur.tips.length === 2 && v.cur.tips[0].fed, 'Danach wandert Tipp 1 in den Feed, Tipp 2 erscheint');
    ok(c.tips.every((t, i) => t.l === i + 1), 'Tipps werden immer eindeutiger (intern Stufe 1, 2, …)');
    ok(v.cur.tips.every((t, i) => t.i === i && t.l === undefined && t.th === undefined), 'Ansicht ohne Eindeutigkeitslevel und Thema – nur die laufende Nummer (Hinweis 1, 2, …)');
    await until(() => c.ph === 'reveal', 5000);
    ok(c.ph === 'reveal' && c.tip === 4 && c.win === null, 'Nach dem fünften Tipp endet die Runde ohne Punkte');
    ok(view(r, 0).cur.sol.key === key && view(r, 0).cur.tips.length === 5, 'Auflösung zeigt das Land und alle fünf Tipps');
    msg(r, 0, { t: 'ready' }); msg(r, 1, { t: 'ready' });
    ok(r.C.cur.n === 2, 'Alle bereit → nächste Runde');
    CG.stop(r);
  }

  section('Buzzer: alleiniges Antwortrecht, Pause, richtige Antwort');
  {
    const r = room(3); CG.newGame(r); await started(r);
    const c = r.C.cur; await sl(100);
    msg(r, 1, { t: 'buzz' }); const remAt = view(r, 0).cur.tipRem;
    msg(r, 0, { t: 'buzz' }); msg(r, 2, { t: 'buzz' });
    ok(c.ph === 'answer' && c.ans === 1 && c.buzzes.length === 1, 'Erster Buzzer erhält das Antwortrecht, die anderen sind gesperrt');
    ok(view(r, 2).cur.ans === 1, 'Alle sehen, wer gebuzzert hat');
    await sl(150);
    ok(view(r, 0).cur.tipRem === remAt && c.tip === 0, 'Die Tippanzeige steht während der Antwort still');
    ok(Math.abs(view(r, 1).cur.rem - T.ANSWER * SC) < 200, '10 Sekunden Antwortzeit (skaliert)');
    msg(r, 0, { t: 'lans', text: NAME[c.key] });
    ok(c.ph === 'answer', 'Nur der Buzzernde darf antworten');
    msg(r, 1, { t: 'lans', text: NAME[c.key] });
    ok(c.ph === 'reveal' && r.C.pts[1] === 1 && view(r, 0).cur.win.pid === 1, 'Richtige Antwort: +1, Runde endet sofort');
    ok(r.C.last.win === 1 && r.C.last.name === NAME[c.key] && view(r, 0).hist === undefined, 'Rundenergebnis gemerkt (nur letzte Runde, kein Verlauf in der Ansicht)');
    CG.stop(r);
  }

  section('Falsche Antwort: −1, Tipp im Feed, 3 Sekunden Vorrecht, kein Ausscheiden');
  {
    const r = room(2); CG.newGame(r); await started(r);
    const c = r.C.cur; r.C.pts[0] = 2;
    await until(() => c.tip === 1, 2000); await sl(60);
    msg(r, 0, { t: 'buzz' }); const remAt = c.left;
    msg(r, 0, { t: 'lans', text: wrongName(c.key) });
    ok(r.C.pts[0] === 1, 'Falsche Antwort kostet einen Punkt');
    const v = view(r, 1);
    ok(v.cur.wrong.length === 1 && v.cur.wrong[0].input === wrongName(c.key) && v.cur.wrong[0].pid === 0, 'Die falsche Antwort ist für alle sichtbar');
    ok(v.cur.tips[1].fed, 'Der aktuelle Tipp ist dauerhaft im Feed');
    ok(c.ph === 'prio' && c.prio.excl === 0 && Math.abs(v.cur.rem - T.PRIO * SC) < 60, 'Der andere Spieler hat 3 Sekunden Vorrecht');
    msg(r, 0, { t: 'buzz' });
    ok(c.ph === 'prio', 'Wer falsch geantwortet hat, kann im Vorrecht nicht buzzern');
    await until(() => c.ph === 'tip', 2000);
    ok(c.ph === 'tip' && c.tip === 1 && Math.abs(c.left - remAt) < 5, 'Ohne Buzzer läuft die Runde mit derselben Restzeit des Tipps weiter');
    ok(r.C.pts[1] === 0 && r.C.pts[0] === 1, 'Kein weiterer Punktabzug, wenn niemand im Vorrecht buzzert');
    msg(r, 0, { t: 'buzz' });
    ok(c.ph === 'tip', 'Kurze Sperre nach eigener Fehlantwort (2 s Tippzeit, gegen Endlos-Pausen)');
    await sl(T.COOLDOWN * SC + 30);
    msg(r, 0, { t: 'buzz' });
    ok(c.ph === 'answer' && c.ans === 0, 'Danach darf derselbe Spieler wieder buzzern – keine dauerhafte Sperre');
    msg(r, 0, { t: 'lans', text: NAME[c.key] });
    ok(c.ph === 'reveal' && r.C.pts[0] === 2, 'Und kann die Runde noch gewinnen');
    CG.stop(r);
  }

  section('Vorrecht genutzt: richtig oder falsch; Punkte nie unter 0');
  {
    const r = room(2); CG.newGame(r); await started(r);
    const c = r.C.cur;
    msg(r, 1, { t: 'buzz' }); msg(r, 1, { t: 'lans', text: wrongName(c.key) });
    ok(r.C.pts[1] === 0 && c.wrong[0].d === 0, 'Bei 0 Punkten kein Abzug unter 0');
    msg(r, 0, { t: 'buzz' });
    ok(c.ph === 'answer' && c.ans === 0 && c.inPrio, 'Im Vorrecht buzzern → 10 Sekunden Antwortzeit');
    msg(r, 0, { t: 'lans', text: wrongName(c.key) });
    ok(c.ph === 'tip' && c.wrong.length === 2, 'Falsch im Vorrecht → kein weiteres Vorrecht, die Runde läuft weiter');
    ok(r.C.pts[0] === 0 && r.C.pts[1] === 0, 'Beide bleiben bei 0 und spielberechtigt');
    CG.stop(r);
    const r2 = room(3); CG.newGame(r2); await started(r2);
    const c2 = r2.C.cur; r2.C.pts = { 0: 1, 1: 1, 2: 1 };
    msg(r2, 0, { t: 'buzz' }); msg(r2, 0, { t: 'lans', text: wrongName(c2.key) });
    msg(r2, 2, { t: 'buzz' }); msg(r2, 2, { t: 'lans', text: NAME[c2.key] });
    ok(c2.ph === 'reveal' && r2.C.pts[2] === 2 && r2.C.pts[0] === 0, 'Mit drei Spielern: Vorrecht für alle anderen; richtige Antwort im Vorrecht +1');
    CG.stop(r2);
  }

  section('Zeitüberschreitung und Verbindungsabbruch');
  {
    const r = room(2); CG.newGame(r); await started(r);
    const c = r.C.cur; r.C.pts[0] = 2;
    msg(r, 0, { t: 'buzz' }); const t0 = Date.now(); r.pl[0].on = false;
    await until(() => c.ph !== 'answer', 2000); const dt = Date.now() - t0;
    ok(c.ph === 'prio' && r.C.pts[0] === 1 && c.wrong[0].timeout, 'Keine Antwort in 10 s (auch nach Abbruch) → wie falsch, −1, Vorrecht für den anderen');
    ok(dt >= T.ANSWER * SC - 15 && dt < T.ANSWER * SC + 120, `Antwortzeit serverseitig gemessen (${dt} ms ≈ ${T.ANSWER * SC} ms)`);
    await until(() => c.ph === 'tip', 2000);
    ok(c.ph === 'tip', 'Ohne Buzzer im Vorrecht geht die Runde weiter');
    CG.stop(r);
    const r2 = room(2); CG.newGame(r2); await started(r2);
    msg(r2, 0, { t: 'buzz' }); r2.pl[1].on = false; msg(r2, 0, { t: 'lans', text: wrongName(r2.C.cur.key) });
    ok(r2.C.cur.ph === 'tip', 'Ist niemand sonst verbunden, entfällt das Vorrecht');
    CG.stop(r2);
  }

  section('Mehrdeutige und nicht zugelassene Antworten: keine Wertung, Zeit läuft weiter');
  {
    const r = room(2); CG.newGame(r); await started(r);
    const c = r.C.cur;
    msg(r, 0, { t: 'buzz' });
    msg(r, 0, { t: 'lans', text: 'Kongo' });
    ok(c.ph === 'answer' && r.C.pts[0] === 0 && c.wrong.length === 0, '„Kongo“ → mehrdeutig, keine Wertung');
    ok(view(r, 0).cur.note && view(r, 0).cur.note.kind === 'ambiguous' && view(r, 0).cur.note.opts.length === 2 && !view(r, 1).cur.note, 'Hinweis nur für den Antwortenden („Republik Kongo oder DR Kongo?“)');
    msg(r, 0, { t: 'lans', text: 'Grönland' });
    ok(c.ph === 'answer' && view(r, 0).cur.note.kind === 'notInGame', '„Grönland“ → nicht im Spiel, keine Wertung');
    msg(r, 0, { t: 'lans', text: '' });
    ok(c.ph === 'answer', 'Leere Eingabe wird ignoriert');
    msg(r, 0, { t: 'lans', text: NAME[c.key] });
    ok(c.ph === 'reveal' && r.C.pts[0] === 1, 'Danach zählt die eindeutige Antwort');
    CG.stop(r);
  }

  section('Globusmodus: Auswahl per Länder-ID');
  {
    const r = room(2, { lra: 'map' }); CG.newGame(r); await started(r);
    const c = r.C.cur;
    ok(view(r, 0).ans === 'map', 'Antwortmodus Globus');
    msg(r, 1, { t: 'buzz' });
    msg(r, 1, { t: 'lans', text: NAME[c.key] });
    ok(c.ph === 'answer', 'Texteingabe zählt im Globusmodus nicht');
    msg(r, 1, { t: 'lpick', key: 'XXX' }); msg(r, 1, { t: 'lpick', key: 'GRL' });
    ok(c.ph === 'answer', 'Ungültige IDs (auch Gebiete ohne eigenen Staat) werden ignoriert');
    const w = c.key === 'FRA' ? 'DEU' : 'FRA';
    msg(r, 1, { t: 'lpick', key: w });
    ok(c.ph === 'prio' && view(r, 0).cur.wrong[0].name === NAME[w], 'Falsch gewähltes Land wird allen mit Namen angezeigt');
    msg(r, 0, { t: 'buzz' }); msg(r, 0, { t: 'lpick', key: c.key });
    ok(c.ph === 'reveal' && r.C.pts[0] === 1, 'Richtiges Land per Globus → +1');
    CG.stop(r);
  }

  section('Sieg bei 3 Punkten');
  {
    const r = room(3); CG.newGame(r); await started(r);
    r.C.pts = { 0: 2, 1: 2, 2: 0 };
    const c = r.C.cur, n0 = c.n;
    msg(r, 1, { t: 'buzz' }); msg(r, 1, { t: 'lans', text: NAME[c.key] });
    ok(r.phase === 'result' && r.C.over && r.C.res.win.join() === '1' && r.C.res.rk[0].pts === 3 && CG.WIN === 3, 'Mit 3 Punkten sofort gewonnen – nur ein Sieger');
    msg(r, 0, { t: 'buzz' });
    await sl(T.REVEAL * SC + 50);
    ok(r.C.cur.n === n0 && r.phase === 'result', 'Nach Spielende keine weitere Runde, keine weiteren Aktionen');
    ok(view(r, 0).last && view(r, 0).last.name === NAME[c.key] && view(r, 0).last.tipsAll.length === 5, 'Ergebnis zeigt die letzte Lösung mit allen Tipps');
  }

  section('Zufallsspiele: nie negative Punkte, nie zwei Punkte durch eine Aktion');
  {
    let neg = 0, dbl = 0, wins = 0;
    for (let gm = 0; gm < 6; gm++) {
      const r = room(3, { lra: gm % 2 ? 'map' : 'text' }); CG.newGame(r); const t0 = Date.now();
      while (r.phase !== 'result' && Date.now() - t0 < 3000) {
        const c = r.C.cur, i = Math.floor(Math.random() * 3);
        if (c) {
          const before = Object.values(r.C.pts).reduce((a, b) => a + b, 0), x = Math.random(), right = Math.random() < 0.4;
          if (x < 0.4) msg(r, i, { t: 'buzz' });
          else if (x < 0.8) msg(r, i, r.C.ans === 'map' ? { t: 'lpick', key: right ? c.key : COUNTRIES.KEYS[Math.floor(Math.random() * 194)] } : { t: 'lans', text: right ? NAME[c.key] : ['Kongo', 'Grönland', 'Peru', 'qqq'][Math.floor(Math.random() * 4)] });
          else msg(r, i, { t: 'ready' });
          const after = Object.values(r.C.pts).reduce((a, b) => a + b, 0);
          if (Object.values(r.C.pts).some(v => v < 0)) neg++;
          if (Math.abs(after - before) > 1) dbl++;
        }
        await sl(2);
      }
      if (r.phase === 'result') { wins++; if (r.C.res.win.length !== 1 || r.C.res.rk[0].pts !== 3) dbl++; }
      CG.stop(r);
    }
    ok(neg === 0 && dbl === 0, `Keine negativen Punkte, keine Doppelwertung (${wins} Partien bis 7 gespielt)`);
  }

  section('Mehrspieler über WebSocket');
  {
    const mk = () => new Promise(res => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; if (m.t === 'sess') w.sess = m; }); w.on('open', () => res(w)); });
    const tx = (w, o) => w.send(JSON.stringify(o));
    const A = await mk(), B = await mk(), C = await mk();
    tx(A, { t: 'create', name: 'A' }); await until(() => A.st);
    tx(B, { t: 'join', code: A.st.code, name: 'B' }); tx(C, { t: 'join', code: A.st.code, name: 'C' }); await until(() => C.st && A.st.pl.length === 3);
    const R = rooms.get(A.st.code), code = A.st.code;
    tx(A, { t: 'set', k: 'mode', v: 'Laenderraten' }); tx(A, { t: 'set', k: 'lra', v: 'nope' }); await until(() => A.st.S.mode === 'Laenderraten');
    ok(A.st.S.lra === 'text' && !A.st.warn, 'Modus wählbar, ungültiger Antwortmodus abgewiesen');
    tx(A, { t: 'start' }); await until(() => [A, B, C].every(w => w.st.ph === 'guess' && w.st.c && w.st.c.cur && w.st.c.cur.ph === 'tip'));
    ok([A, B, C].every(w => w.st.c.cur.tips[0].t === A.st.c.cur.tips[0].t), 'Alle sehen denselben Tipp');
    tx(A, { t: 'buzz' }); tx(B, { t: 'buzz' }); tx(C, { t: 'buzz' });
    await until(() => [A, B, C].every(w => w.st.c.cur.ph === 'answer'));
    const who = A.st.c.cur.ans;
    ok([A, B, C].every(w => w.st.c.cur.ans === who), 'Gleichzeitige Buzzer: der Server entscheidet eindeutig (Spieler ' + who + ')');
    const W = [A, B, C][who];
    tx(W, { t: 'lans', text: wrongName(R.C.cur.key) });
    await until(() => [A, B, C].every(w => w.st.c.cur.ph === 'prio'));
    ok([A, B, C].every(w => w.st.c.cur.wrong.length === 1 && w.st.c.cur.prio.excl === who), 'Alle sehen die Fehlantwort und das Vorrecht');
    // Wiederverbinden während der Runde
    const others = [A, B, C].filter((w, i) => i !== who), X = others[0], xi = [A, B, C].indexOf(X), sx = X.sess;
    X.terminate(); await until(() => !R.pl[xi].on);
    const X2 = await mk(); tx(X2, { t: 'rejoin', code, token: sx.token }); await until(() => X2.st && X2.st.c && X2.st.c.cur);
    ok(X2.st.c.cur.n === 1 && X2.st.c.cur.wrong.length === 1 && X2.st.c.cur.tips.length >= 1, 'Nach dem Wiederverbinden: Runde, Tipp-Feed und Fehlantworten wieder da');
    const all = [A, B, C].map((w, i) => i === xi ? X2 : w);
    await until(() => all.every(w => w.st.c.cur.ph === 'tip' || w.st.c.cur.ph === 'answer'), 3000);
    await sl(T.COOLDOWN * SC + 40);
    const Y = all[(who + 1) % 3]; tx(Y, { t: 'buzz' });
    await until(() => all.every(w => w.st.c.cur.ph === 'answer'));
    tx(all[all[0].st.c.cur.ans], { t: 'lans', text: COUNTRIES.NAME[R.C.cur.key] });
    await until(() => all.every(w => w.st.c.cur.ph === 'reveal'));
    ok(all.every(w => w.st.c.cur.sol && w.st.c.cur.sol.key === R.C.cur.key && JSON.stringify(w.st.c.pts) === JSON.stringify(all[0].st.c.pts)), 'Auflösung und Punktestand bei allen gleich');
    all.forEach(w => w.terminate());
  }

  console.log(`\n${fail ? fail + ' FEHLER von ' + n + ' Prüfungen' : 'ALLES OK (' + n + ' Prüfungen)'}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
