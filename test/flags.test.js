// Tests der Flaggen-Duelle („Flaggen raten“, „Flaggen zuordnen“): Spiellogik, Zeiten, Punkte, Tipps und Mehrspieler-Stabilität.
// Alle Zeiten laufen auf 4 % (D20_FLAG_SCALE), damit der Test schnell ist; die Abläufe sind dieselben.
// node test/flags.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004'; // Regeln-Bildschirm vor jedem Spiel: 0,12 s
process.env.D20_FLAG_SCALE = '0.04';
process.env.D20_NO_FLAGCDN = '1';
const http = require('http');
const WebSocket = require('ws');
const { srv, rooms, FG, DATA } = require('../server.js');
const { match } = require('../lib/match.js');
const PORT = 3295, SC = FG.SCALE, T = FG.T;
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } };
const section = t => console.log('\n# ' + t);
const until = async (f, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(5); } return false; };

// Testraum ohne Netzwerk: Spieler-Objekte wie auf dem Server, Nachrichten direkt an FG.handle
const S0 = () => ({ cat: 'vote', maxd: 2, n: 20, mode: 'Flaggenraten', ans: 'text', bo: 1, ordn: 20, fzc: FG.CONTS.slice(), fzd: 1, fzp: 5, fzr: 10, fzt: 0 });
function room(np, S) {
  const r = { code: 'TEST', pl: [], hp: null, S: Object.assign(S0(), S || {}), phase: 'lobby', M: { wins: {}, games: [] }, G: null, T: null, V: null, F: null };
  for (let i = 0; i < np; i++) r.pl.push({ id: i, name: 'P' + i, av: i, on: true, ws: null });
  r.hp = r.pl[0]; return r;
}
const msg = (r, i, m) => FG.handle(r, r.pl[i], m);
const view = (r, i) => FG.view(r, i);
const NAME = FG.NAME;
const nameOf = k => NAME[k];
const leak = (v, key) => { const s = JSON.stringify(v); return s.includes('"' + key + '"') || s.includes(NAME[key]) || s.includes('/' + DATA.states[key].cc2 + '.'); };

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  // ======================================================================
  section('Flaggen raten – Grundlagen');
  {
    const r = room(2); FG.newGame(r);
    ok(r.phase === 'flag' && r.F.kind === 'raten', 'Spiel startet in Phase „flag“');
    ok(new Set(r.F.order).size === 194 && r.F.order.length === 194 && r.F.order.every(k => NAME[k]), 'Reihenfolge: alle 194 Staaten, keine Flagge doppelt');
    ok(view(r, 0).intro === true, 'Kurzes Intro vor der ersten Flagge');
    await until(() => r.F.cur && r.F.cur.ph === 'open');
    const c = r.F.cur, v = view(r, 0);
    ok(/^\/flag\/[0-9a-f]{18}$/.test(v.cur.flag), 'Flaggenbild nur unter zufälliger Kennung: ' + v.cur.flag);
    ok(!leak(v, c.key), 'Sicht vor der Auflösung verrät das Land nicht');
    ok(v.cur.sol === null && v.cur.delta === null, 'Keine Lösung vor der Auflösung');
    ok(Math.abs(v.cur.rem - T.FLAG * SC) < 80 && v.cur.tot === T.FLAG * SC, '30-Sekunden-Countdown (skaliert) läuft serverseitig');
    // Flaggenbild über HTTP
    const get = p => new Promise(res => http.get('http://localhost:' + PORT + p, rs => { const b = []; rs.on('data', d => b.push(d)); rs.on('end', () => res({ st: rs.statusCode, type: rs.headers['content-type'], len: Buffer.concat(b).length })); }));
    const img = await get(v.cur.flag);
    ok(img.st === 200 && /image\//.test(img.type) && img.len > 100, 'Flaggenbild wird ausgeliefert (' + img.type + ', ' + img.len + ' Bytes)');
    ok((await get('/flag/000000000000000000')).st === 404, 'Unbekannte Kennung → 404');
    FG.stop(r);
  }

  section('Flaggen raten – Buzzer, Antwortzeit, Pause, zweite Chance');
  {
    const r = room(3); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'open');
    let c = r.F.cur; const key = c.key;
    msg(r, 0, { t: 'buzz' }); msg(r, 1, { t: 'buzz' });
    ok(c.ph === 'answer' && c.ans === 0 && c.buzz.length === 1, 'Nur der erste Buzzer zählt, die anderen sind gesperrt');
    const p30 = c.rem30; await sl(120);
    ok(view(r, 1).cur.rem30 === p30, 'Der 30-Sekunden-Countdown pausiert während der Antwort');
    ok(view(r, 1).cur.ans === 0 && !('text' in view(r, 1).cur), 'Mitspieler sehen, wer antwortet, aber keinen Text');
    msg(r, 1, { t: 'fans', text: nameOf(key) });
    ok(c.ph === 'answer', 'Antwort eines anderen Spielers wird ignoriert');
    msg(r, 0, { t: 'fans', text: 'qqqq' });
    ok(c.ph === 'second' && c.locked.has(0), 'Falsche Antwort → gesperrt, 10-Sekunden-Fenster für die anderen');
    ok(r.F.pts[0] === 0, 'Punktestand fällt nicht unter 0');
    msg(r, 0, { t: 'fans', text: nameOf(key) });
    ok(c.ph === 'second' && r.F.pts[0] === 0, 'Nur eine Antwort pro Buzzer');
    msg(r, 0, { t: 'buzz' });
    ok(c.ph === 'second' && c.buzz.length === 1, 'Gesperrter Spieler kann nicht erneut buzzern');
    msg(r, 2, { t: 'buzz' });
    ok(c.ph === 'answer2' && c.ans === 2, 'Zweiter Buzzer bekommt die Antwortzeit');
    msg(r, 1, { t: 'buzz' });
    ok(c.buzz.length === 2 && c.ans === 2, 'Höchstens zwei Buzzer pro Flagge');
    msg(r, 2, { t: 'fans', text: nameOf(key) });
    ok(c.ph === 'reveal' && r.F.pts[2] === 1, 'Zweiter Buzzer richtig → +1, Auflösung');
    const v = view(r, 1);
    ok(v.cur.sol && v.cur.sol.key === key && v.cur.sol.name === nameOf(key), 'Auflösung zeigt Land und Namen');
    ok(v.cur.delta[2] === 1 && v.cur.delta[0] === 0, 'Punktänderungen in der Auflösung (0 statt −1 wegen Untergrenze)');
    ok(v.hist === undefined && r.F.last && r.F.last.key === key && r.F.last.name === nameOf(key), 'Kein Spielverlauf in der Ansicht – intern nur die letzte Runde (für das Endergebnis)');
    FG.stop(r);
  }

  section('Flaggen raten – Zeitablauf und Verbindungsabbruch');
  {
    const r = room(2); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'open');
    r.F.pts[0] = 3; const c = r.F.cur;
    msg(r, 0, { t: 'buzz' }); const t0 = Date.now();
    r.pl[0].on = false; // Antwortender trennt die Verbindung
    await until(() => c.ph !== 'answer', 2000); const dt = Date.now() - t0;
    ok(c.ph === 'second' && r.F.pts[0] === 2, 'Keine Antwort in 5 s (auch nach Abbruch) → falsch, −1');
    ok(dt >= T.ANSWER * SC - 15 && dt < T.ANSWER * SC + 120, `Antwortzeit wird vom Server gemessen (${dt} ms ≈ ${T.ANSWER * SC} ms)`);
    const t1 = Date.now(); await until(() => c.ph === 'reveal', 2000); const d2 = Date.now() - t1;
    ok(c.ph === 'reveal' && d2 >= T.SECOND * SC - 20 && d2 < T.SECOND * SC + 120, `Niemand buzzert im 3-s-Fenster → Flagge endet (${d2} ms)`);
    ok(r.F.pts[1] === 0, 'Ohne zweiten Buzzer keine weitere Punktänderung');
    // Bereit: nur verbundene Spieler zählen
    msg(r, 1, { t: 'ready' });
    ok(r.F.cur.n === 2 && r.F.cur.ph === 'open', 'Alle (verbundenen) Spieler bereit → sofort nächste Flagge');
    const c2 = r.F.cur, t2 = Date.now();
    await until(() => c2.ph === 'reveal', 3000); const d3 = Date.now() - t2;
    ok(c2.buzz.length === 0 && d3 >= T.FLAG * SC - 20 && d3 < T.FLAG * SC + 150, `Niemand buzzert in 15 s → Flagge endet ohne Punkte (${d3} ms)`);
    const t3 = Date.now(); await until(() => r.F.cur.n === 3, 2000);
    ok(Date.now() - t3 >= T.REVEAL * SC - 20, 'Ohne „Bereit“ geht es nach 8 s (skaliert) weiter');
    FG.stop(r);
  }

  section('Flaggen raten – Antworterkennung');
  {
    const ITEMS = []; for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) ITEMS.push(...DATA.byId[id].items);
    const judge = (key, text) => { const m = match(text, ITEMS, DATA.global); return !!(m && m.item && m.item.key === key); };
    const C = [['USA', 'USA', 1], ['USA', 'Vereinigte Staaten', 1], ['USA', 'United States', 1], ['NLD', 'Holland', 1], ['CZE', 'Czechia', 1], ['CZE', 'Tschechei', 1],
      ['BLR', 'Weißrussland', 1], ['DEU', 'deutschland', 1], ['DEU', 'Germany', 1], ['DEU', 'Deutschlnd', 1], ['AUT', 'Oesterreich', 1], ['AUT', 'Australien', 0], ['AUS', 'Österreich', 0],
      ['NER', 'Nigeria', 0], ['NGA', 'Niger', 0], ['NER', 'Niger', 1], ['NGA', 'Nigeria', 1], ['CIV', "Cote d'Ivoire", 1], ['GBR', 'England', 1], ['GBR', 'UK', 1], ['KOR', 'South Korea', 1],
      ['PRK', 'Südkorea', 0], ['DEU', 'Deutsch', 0], ['AUS', 'Austral', 0], ['IDN', 'Indo', 0], ['IRN', 'Irak', 0], ['IRQ', 'Iran', 0], ['MLI', 'Malta', 0], ['SVK', 'Slowenien', 0], ['SVN', 'Slowenein', 1], ['PER', 'Peru', 1], ['PER', 'Pero', 0]];
    for (const [k, t, e] of C) ok(judge(k, t) === !!e, `„${t}“ für ${nameOf(k)} → ${judge(k, t) ? 'richtig' : 'falsch'} (erwartet ${e ? 'richtig' : 'falsch'})`);
    // jede Flagge: deutscher Name wird erkannt
    let all = 0; for (const k of FG.KEYS) if (judge(k, nameOf(k))) all++;
    ok(all === 194, 'Deutscher Name jedes Staats wird erkannt (' + all + '/194)');
  }

  section('Flaggen raten – keine Tipps mehr');
  {
    const r = room(2); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'open');
    msg(r, 0, { t: 'ftip' });
    const v = view(r, 0);
    ok(v.tips === undefined && v.cur.myTips === undefined && v.cur.tipLeft === undefined && !JSON.stringify(v).includes('"tips"'), 'Ansicht ohne Tipps; die alte Tipp-Nachricht bewirkt nichts');
    FG.stop(r);
  }

  section('Flaggen raten – Sieg bei 13 Punkten');
  {
    const r = room(2); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'open');
    r.F.pts[1] = 12; const n0 = r.F.cur.n;
    msg(r, 1, { t: 'buzz' }); msg(r, 1, { t: 'fans', text: nameOf(r.F.cur.key) });
    ok(r.phase === 'result' && r.F.over && r.F.res.win[0] === 1 && r.F.res.rk[0].pts === 13, 'Mit 13 Punkten sofort vorbei, Endstand');
    await sl(T.REVEAL * SC + 60);
    ok(r.F.cur.n === n0, 'Nach Spielende kommt keine weitere Flagge');
    ok(view(r, 0).last && view(r, 0).last.name === nameOf(r.F.last.key), 'Ergebnis zeigt die letzte Flagge mit Namen');
  }

  // ======================================================================
  section('Flaggen zuordnen – Einstellungen und Länderpool');
  {
    const S = Object.assign(S0(), { mode: 'Flaggenzuordnen' });
    const p0 = FG.poolFor(Object.assign({}, S, { fzd: 0 })), p1 = FG.poolFor(Object.assign({}, S, { fzd: 1 })), p2 = FG.poolFor(Object.assign({}, S, { fzd: 2 }));
    ok(p2.length === 194 && p1.length < p2.length && p0.length < p1.length && p0.every(k => p1.includes(k)), `Schwierigkeit: ${p0.length} ⊂ ${p1.length} ⊂ ${p2.length} Länder`);
    const IS = [...FG.ISLANDS];
    ok(IS.length === 46 && IS.every(k => DATA.states[k]), `Liste der Inselstaaten: ${IS.length} (u. a. Japan, Island, Kuba, Madagaskar, Vereinigtes Königreich)`);
    ok(!p0.some(k => FG.ISLANDS.has(k)) && !p1.some(k => FG.ISLANDS.has(k)), 'Leicht und Mittel: keine Inselstaaten im Pool');
    ok(IS.every(k => p2.includes(k)), 'Schwer: alle Inselstaaten im Pool');
    ok(FG.poolFor(Object.assign({}, S, { fzc: ['OC'], fzd: 1 })).every(k => !FG.ISLANDS.has(k)), 'Ozeanien ohne „Schwer“: nur Festlandstaaten (' + FG.poolFor(Object.assign({}, S, { fzc: ['OC'], fzd: 1 })).join(', ') + ')');
    { // ganze Partie auf „Mittel“: in keiner Runde ein Inselstaat, keine Flagge doppelt
      const r = room(2, { mode: 'Flaggenzuordnen', fzd: 1, fzp: 3, fzr: 20 }); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'assign');
      const seen = []; let isl = 0, dupR = 0;
      for (let i = 0; i < 20 && r.phase === 'flag'; i++) { const K = r.F.cur.flags.map(f => f.key); seen.push(...K); if (K.some(k => FG.ISLANDS.has(k))) isl++; if (new Set(K).size !== K.length) dupR++;
        msg(r, 0, { t: 'skip' }); msg(r, 1, { t: 'skip' }); }
      ok(!isl && !dupR && new Set(seen).size === seen.length, `${seen.length} Flaggen auf „Mittel“: kein Inselstaat, keine doppelt (auch nicht innerhalb einer Runde)`);
      FG.stop(r);
    }
    const eu = FG.poolFor(Object.assign({}, S, { fzc: ['EU'], fzd: 2 }));
    ok(eu.length > 40 && eu.every(k => DATA.states[k].ct === 'EU'), 'Kontinentfilter Europa: ' + eu.length + ' Länder');
    ok(FG.validate(Object.assign({}, S, { fzc: [] })), 'Ohne Kontinent: Warnung');
    ok(FG.validate(Object.assign({}, S, { fzc: ['OC'], fzd: 0, fzp: 3, fzr: 3 })), 'Zu kleiner Pool: Warnung');
    ok(!FG.validate(Object.assign({}, S, { fzc: ['EU'], fzd: 2, fzp: 5, fzr: 5 })), 'Ausreichender Pool: keine Warnung');
    ok(FG.validate(Object.assign({}, S, { mode: 'Flaggenraten', fzc: [] })) === null, 'Einstellungen von Modus 2 wirken nicht auf Modus 1');
  }

  section('Flaggen zuordnen – Zuordnen, Buzzer, Wertung');
  {
    const r = room(3, { mode: 'Flaggenzuordnen', fzp: 4, fzr: 3, fzt: 0 }); FG.newGame(r);
    await until(() => r.F.cur && r.F.cur.ph === 'assign');
    const c = r.F.cur, K = c.flags.map(f => f.key), pool = FG.poolFor(r.S), other = pool.find(k => !K.includes(k));
    ok(c.flags.length === 4 && new Set(K).size === 4, 'Vier verschiedene Flaggen pro Runde');
    ok(!leak(view(r, 0), K[0]) && !K.some(k => JSON.stringify(view(r, 1)).includes(NAME[k])), 'Vor der Auflösung keine Namen oder Codes der gesuchten Länder');
    // seit v8.2 wieder nur über die Karte: keine Auswahlliste im Datenstrom
    ok(!('opts' in view(r, 0)) && !('opts' in view(r, 1)), 'Keine Auswahlliste – zugeordnet wird auf der Karte');
    msg(r, 0, { t: 'assign', slot: 0, key: K[0] }); msg(r, 0, { t: 'assign', slot: 1, key: K[1] }); msg(r, 0, { t: 'assign', slot: 2, key: other });
    ok(JSON.stringify(view(r, 0).cur.mine) === JSON.stringify([K[0], K[1], other, null]), 'Zuordnungen werden serverseitig gespeichert');
    msg(r, 0, { t: 'assign', slot: 3, key: K[0] });
    ok(view(r, 0).cur.mine[0] === null && view(r, 0).cur.mine[3] === K[0], 'Ein Land kann nur einer Flagge zugeordnet sein (wird verschoben)');
    msg(r, 0, { t: 'assign', slot: 3, key: null }); msg(r, 0, { t: 'assign', slot: 0, key: K[0] });
    ok(view(r, 0).cur.mine[3] === null && view(r, 0).cur.mine[0] === K[0], 'Zuordnung aufheben und ändern bis zum Buzzer');
    msg(r, 0, { t: 'assign', slot: 9, key: K[2] }); msg(r, 0, { t: 'assign', slot: 1, key: 'XXX' }); msg(r, 0, { t: 'assign', slot: '1; drop', key: K[2] });
    ok(JSON.stringify(view(r, 0).cur.mine) === JSON.stringify([K[0], K[1], other, null]), 'Ungültige Zuordnungen werden abgewiesen (falscher Platz, unbekannter Staat)');
    const outside = FG.KEYS.find(k => !pool.includes(k));
    if (outside) { msg(r, 0, { t: 'assign', slot: 3, key: outside }); ok(view(r, 0).cur.mine[3] === outside, 'Jeder Staat der Karte ist anklickbar, auch außerhalb des Flaggen-Pools (z. B. ' + NAME[outside] + ')'); msg(r, 0, { t: 'assign', slot: 3, key: null }); }
    ok(JSON.stringify(view(r, 1).cur.mine) === '[null,null,null,null]' && view(r, 1).cur.prog[0] === 3, 'Andere sehen nur den Fortschritt, nicht die Länder');
    msg(r, 1, { t: 'assign', slot: 0, key: K[0] }); msg(r, 1, { t: 'assign', slot: 1, key: K[2] }); // B: 1 richtig, 1 falsch
    msg(r, 2, { t: 'assign', slot: 0, key: other });                                           // C: 1 falsch
    r.F.pts[2] = 0;
    ok(view(r, 0).cur.done === false, 'Noch eine Flagge offen: Buzzer gesperrt (Anzeige)');
    msg(r, 0, { t: 'buzz' });
    ok(c.ph === 'assign', 'Buzzer mit offener Flagge wird vom Server abgewiesen');
    const other2 = pool.find(k => !K.includes(k) && k !== other);
    msg(r, 0, { t: 'assign', slot: 3, key: other2 });
    ok(view(r, 0).cur.done === true && view(r, 1).cur.done === false, 'Alle Flaggen zugeordnet: Buzzer frei – nur für diesen Spieler');
    msg(r, 0, { t: 'buzz' });
    msg(r, 1, { t: 'assign', slot: 2, key: K[2] }); msg(r, 0, { t: 'buzz' });
    ok(c.ph === 'reveal' && c.buzz.pid === 0, 'Buzzer beendet die Runde sofort für alle');
    ok(view(r, 1).cur.mine[2] === null, 'Zuordnungen nach dem Buzzer werden ignoriert');
    const res = c.res;
    ok(res[0].ok === 2 && res[0].bad === 2 && res[0].delta === 0 && r.F.pts[0] === 0, 'Buzzer: +1 je richtige, −1 je falsche (2−2 = 0)');
    ok(res[1].ok === 1 && res[1].bad === 1 && res[1].delta === 1 && r.F.pts[1] === 1, 'Andere: +1 je richtige, keine Minuspunkte');
    ok(res[2].delta === 0 && r.F.pts[2] === 0, 'Nur falsch, nicht gebuzzert → 0');
    const v = view(r, 0);
    ok(v.cur.res.sol.map(s => s.key).join() === K.join() && v.cur.res.sol.every(s => s.name === NAME[s.key]), 'Auflösung: richtige Länder mit Namen');
    ok(JSON.stringify(v.cur.res.mine.slots) === '[true,true,false,false]' && v.cur.res.picks[2] === NAME[other], 'Eigene Zuordnungen mit ✓/✗ und Namen');
    ok(v.cur.res.all[1].applied === 1 && v.cur.buzz === 0, 'Rundenpunkte aller Spieler und wer gebuzzert hat');
    // nächste Runde: keine Flagge doppelt
    msg(r, 0, { t: 'ready' }); msg(r, 1, { t: 'ready' });
    ok(r.F.cur === c, 'Noch nicht alle bereit → Runde bleibt');
    msg(r, 2, { t: 'ready' });
    ok(r.F.cur.n === 2 && r.F.cur.ph === 'assign', 'Alle bereit → nächste Runde');
    ok(!r.F.cur.flags.some(f => K.includes(f.key)), 'Keine Flagge wiederholt sich');
    FG.stop(r);
  }

  section('Flaggen zuordnen – Buzzer mit Minus und Untergrenze');
  {
    const r = room(2, { mode: 'Flaggenzuordnen', fzp: 3, fzr: 5 }); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'assign');
    const K = r.F.cur.flags.map(f => f.key), o = FG.poolFor(r.S).filter(k => !K.includes(k));
    r.F.pts[0] = 1;
    msg(r, 0, { t: 'assign', slot: 0, key: o[0] }); msg(r, 0, { t: 'assign', slot: 1, key: o[1] }); msg(r, 0, { t: 'assign', slot: 2, key: o[2] });
    msg(r, 0, { t: 'buzz' });
    ok(r.F.cur.res[0].delta === -3 && r.F.cur.res[0].applied === -1 && r.F.pts[0] === 0, 'Buzzer mit 3 falschen: −3, aber nie unter 0');
    FG.stop(r);
  }

  section('Flaggen zuordnen – Timer, keine Tipps');
  {
    const r = room(2, { mode: 'Flaggenzuordnen', fzp: 3, fzr: 3, fzt: 60 }); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'assign');
    const c = r.F.cur, K = c.flags.map(f => f.key);
    ok(Math.abs(view(r, 0).cur.rem - 60000 * SC) < 100, 'Timer pro Runde läuft serverseitig');
    msg(r, 0, { t: 'ftip', slot: 1 });
    ok(view(r, 0).cur.flags.every(f => Object.keys(f).join() === 'flag,col'), 'Flaggen ohne Tipps; die alte Tipp-Nachricht bewirkt nichts');
    msg(r, 1, { t: 'assign', slot: 0, key: K[0] });
    await until(() => c.ph === 'reveal', 3500);
    ok(c.ph === 'reveal' && c.buzz === null && r.F.pts[1] === 1, 'Zeit abgelaufen → Wertung ohne Buzzer (+1 je richtige)');
    FG.stop(r);
  }

  section('Flaggen zuordnen – Sieg, Gleichstand, letzte Runde');
  {
    // Buzzern geht nur mit vollständiger Zuordnung: alle richtig bzw. alle falsch zuordnen
    const keysOf = r => r.F.cur.flags.map(f => f.key);
    const fillRight = (r, i) => keysOf(r).forEach((k, s) => msg(r, i, { t: 'assign', slot: s, key: k }));
    const fillWrong = (r, i) => { const K = keysOf(r), o = FG.poolFor(r.S).filter(k => !K.includes(k)); K.forEach((_, s) => msg(r, i, { t: 'assign', slot: s, key: o[s] })); };
    // eindeutig ≥ 21 → Ende nach der Auflösung
    const r = room(2, { mode: 'Flaggenzuordnen', fzp: 3, fzr: 10 }); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'assign');
    r.F.pts[0] = 20; fillRight(r, 0); msg(r, 0, { t: 'buzz' });
    ok(r.phase === 'flag' && r.F.cur.ph === 'reveal' && r.F.pts[0] === 23, '21 erreicht → erst die Auflösung');
    msg(r, 0, { t: 'ready' }); msg(r, 1, { t: 'ready' });
    ok(r.phase === 'result' && r.F.res.win.join() === '0', 'Nach der Auflösung: Sieg mit 21 oder mehr Punkten');
    // zwei mit gleichem Stand ≥ 21 → Zusatzrunde
    const r2 = room(2, { mode: 'Flaggenzuordnen', fzp: 3, fzr: 10 }); FG.newGame(r2); await until(() => r2.F.cur && r2.F.cur.ph === 'assign');
    r2.F.pts[0] = 18; r2.F.pts[1] = 20; const K2 = keysOf(r2);
    msg(r2, 1, { t: 'assign', slot: 1, key: K2[1] }); fillRight(r2, 0); msg(r2, 0, { t: 'buzz' });
    msg(r2, 0, { t: 'ready' }); msg(r2, 1, { t: 'ready' });
    ok(r2.phase === 'flag' && r2.F.extra === 1 && r2.F.cur.n === 2 && r2.F.pts[0] === 21 && r2.F.pts[1] === 21, 'Gleichstand bei ≥ 21 → weitere Runde');
    fillRight(r2, 1); msg(r2, 1, { t: 'buzz' });
    msg(r2, 0, { t: 'ready' }); msg(r2, 1, { t: 'ready' });
    ok(r2.phase === 'result' && r2.F.res.win.join() === '1' && r2.F.res.rk[0].pts === 24, 'Höchster Stand gewinnt nach der Zusatzrunde');
    // alle Runden gespielt, niemand bei 21
    const r3 = room(3, { mode: 'Flaggenzuordnen', fzp: 3, fzr: 3 }); FG.newGame(r3); await until(() => r3.F.cur && r3.F.cur.ph === 'assign');
    for (let k = 0; k < 3; k++) {
      await until(() => r3.F.cur && r3.F.cur.ph === 'assign');
      const KK = keysOf(r3);
      if (k === 1) msg(r3, 2, { t: 'assign', slot: 0, key: KK[0] });
      fillWrong(r3, 0); msg(r3, 0, { t: 'buzz' }); [0, 1, 2].forEach(i => msg(r3, i, { t: 'ready' }));
    }
    ok(r3.phase === 'result' && r3.F.res.win.join() === '2' && r3.F.round === 3, 'Alle Runden gespielt → höchster Punktestand gewinnt');
    // Bereit-Zeit 25 s (skaliert), wenn nicht alle bereit
    const r4 = room(2, { mode: 'Flaggenzuordnen', fzp: 3, fzr: 3 }); FG.newGame(r4); await until(() => r4.F.cur && r4.F.cur.ph === 'assign');
    fillWrong(r4, 0); msg(r4, 0, { t: 'buzz' }); msg(r4, 0, { t: 'ready' }); const t0 = Date.now();
    await until(() => r4.F.cur.n === 2, 3000);
    const d = Date.now() - t0;
    ok(r4.F.cur.n === 2 && d >= T.REVEAL2 * SC - 30, `Ohne alle „Bereit“ nach 25 s (skaliert) weiter (${d} ms)`);
    // Verbindungsabbruch des letzten Unbereiten blockiert nicht
    fillWrong(r4, 1); msg(r4, 1, { t: 'buzz' }); msg(r4, 0, { t: 'ready' }); r4.pl[1].on = false;
    ok(FG.recheck(r4) && r4.F.cur.n === 3, 'Trennt sich der letzte Unbereite, geht es sofort weiter');
    FG.stop(r4);
  }

  section('Zufallsspiele: Punkte nie unter 0, keine Doppelwertung');
  {
    let neg = 0, dbl = 0, games = 0;
    for (let g = 0; g < 6; g++) {
      const kind = g % 2 ? 'Flaggenzuordnen' : 'Flaggenraten', r = room(3, { mode: kind, fzp: 3, fzr: 5 }); FG.newGame(r); games++;
      const t0 = Date.now();
      while (r.phase !== 'result' && Date.now() - t0 < 2500) {
        const i = Math.floor(Math.random() * 3), c = r.F.cur;
        if (c) {
          const before = JSON.stringify(r.F.pts);
          const x = Math.random();
          if (x < 0.3) msg(r, i, { t: 'buzz' });
          else if (x < 0.5) msg(r, i, { t: 'fans', text: Math.random() < 0.5 && c.key ? nameOf(c.key) : 'qqq' });
          else if (x < 0.75 && c.flags) msg(r, i, { t: 'assign', slot: Math.floor(Math.random() * 3), key: Math.random() < 0.5 ? c.flags[Math.floor(Math.random() * 3)].key : FG.KEYS[Math.floor(Math.random() * 194)] });
          else msg(r, i, { t: 'ready' });
          if (Object.values(r.F.pts).some(v => v < 0)) neg++;
          const sum = o => Object.values(o).reduce((a, b) => a + b, 0), diff = sum(r.F.pts) - sum(JSON.parse(before));
          if (r.F.kind === 'raten' && Math.abs(diff) > 1) dbl++;
        }
        await sl(2);
      }
      FG.stop(r);
    }
    ok(neg === 0, 'Kein negativer Punktestand in ' + games + ' Zufallsspielen');
    ok(dbl === 0, 'Pro Aktion höchstens ein Punkt Änderung beim Flaggenraten');
  }

  // ======================================================================
  section('Mehrspieler über WebSocket: gleichzeitige Buzzer, Synchronität, Wiederverbinden');
  {
    const mk = () => new Promise(res => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; if (m.t === 'sess') w.sess = m; }); w.on('open', () => res(w)); });
    const tx = (w, o) => w.send(JSON.stringify(o));
    const A = await mk(), B = await mk(), C = await mk();
    tx(A, { t: 'create', name: 'A' }); await until(() => A.st);
    tx(B, { t: 'join', code: A.st.code, name: 'B' }); tx(C, { t: 'join', code: A.st.code, name: 'C' }); await until(() => C.st && A.st.pl.length === 3);
    const code = A.st.code, R = rooms.get(code);
    tx(B, { t: 'set', k: 'mode', v: 'Flaggenraten' }); await sl(60);
    ok(A.st.S.mode === 'Aufzaehlen', 'Nur der Gastgeber ändert Einstellungen');
    tx(A, { t: 'set', k: 'mode', v: 'Flaggenraten' }); tx(A, { t: 'set', k: 'fzp', v: 999 }); await until(() => A.st.S.mode === 'Flaggenraten');
    ok(A.st.S.fzp === 3, 'Ungültige Werte werden abgewiesen (Standard: 3 Flaggen)');
    tx(B, { t: 'start' }); await sl(60);
    ok(A.st.ph === 'lobby', 'Nur der Gastgeber startet');
    tx(A, { t: 'start' }); await until(() => [A, B, C].every(w => w.st.ph === 'flag' && w.st.f.cur && w.st.f.cur.ph === 'open'));
    ok([A, B, C].every(w => w.st.f.cur.n === 1 && w.st.f.cur.flag === A.st.f.cur.flag), 'Alle sehen dieselbe Flagge');
    // drei gleichzeitige Buzzer
    tx(A, { t: 'buzz' }); tx(B, { t: 'buzz' }); tx(C, { t: 'buzz' });
    await until(() => [A, B, C].every(w => w.st.f.cur.ph === 'answer'));
    const who = A.st.f.cur.ans;
    ok([A, B, C].every(w => w.st.f.cur.ans === who && w.st.f.cur.buzz.length === 1), 'Gleichzeitige Buzzer: genau einer antwortet, alle sehen denselben (Spieler ' + who + ')');
    // Gastgeber trennt die Verbindung und kommt zurück
    const sessA = A.sess; A.terminate(); await until(() => !R.pl[0].on);
    const A2 = await mk(); tx(A2, { t: 'rejoin', code, token: sessA.token }); await until(() => A2.st && A2.st.f);
    ok(A2.st.f.cur.ans === who && A2.st.f.cur.n === 1, 'Spielstand und Phase werden wiederhergestellt');
    const W = [A2, B, C][who];
    tx(W, { t: 'fans', text: NAME[R.F.cur.key] }); await until(() => A2.st.f.cur.ph === 'reveal');
    ok(A2.st.f.pts[who] === 1 && B.st.f.pts[who] === 1, 'Punkte bei allen gleich');
    // Gastgeberrechte sind beim Abbruch an den nächsten verbundenen Spieler gegangen
    ok(R.hp.id === 1 && A2.st.host === 1, 'Gastgeberrolle wechselt bei Verbindungsabbruch, Spiel läuft weiter');
    const H = [A2, B, C][R.hp.id];
    tx(H, { t: 'tolobby' }); await until(() => A2.st.ph === 'lobby');
    tx(H, { t: 'set', k: 'mode', v: 'Flaggenzuordnen' }); tx(H, { t: 'set', k: 'fzp', v: 3 }); tx(H, { t: 'set', k: 'fzr', v: 3 }); await until(() => A2.st.S.fzr === 3 && A2.st.fpool > 0);
    ok(A2.st.fpool === FG.poolFor(R.S).length, 'Lobby kennt die Größe des Länderpools');
    tx(H, { t: 'start' }); await until(() => [A2, B, C].every(w => w.st.ph === 'flag' && w.st.f.cur && w.st.f.cur.ph === 'assign'));
    const K = R.F.cur.flags.map(f => f.key);
    tx(B, { t: 'assign', slot: 0, key: K[0] }); tx(B, { t: 'assign', slot: 1, key: K[2] });
    tx(C, { t: 'assign', slot: 0, key: K[1] }); tx(C, { t: 'assign', slot: 1, key: K[0] }); tx(C, { t: 'assign', slot: 2, key: K[2] }); // gleichzeitige Zuordnungen
    await until(() => B.st.f.cur.mine[1] === K[2] && C.st.f.cur.mine[2] === K[2]);
    ok(A2.st.f.cur.prog[1] === 2 && A2.st.f.cur.prog[2] === 3, 'Gleichzeitige Zuordnungen mehrerer Spieler werden alle gespeichert');
    ok(C.st.f.cur.done === true && B.st.f.cur.done === false, 'Buzzer frei nur für den, der alles zugeordnet hat');
    const sessB = B.sess; B.terminate(); await until(() => !R.pl[1].on);
    const B2 = await mk(); tx(B2, { t: 'rejoin', code, token: sessB.token }); await until(() => B2.st && B2.st.f && B2.st.f.cur);
    ok(B2.st.f.cur.mine[0] === K[0] && B2.st.f.cur.mine[1] === K[2], 'Wiederverbinden stellt Zuordnungen wieder her');
    tx(B2, { t: 'buzz' }); await sl(60);
    ok(R.F.cur.ph === 'assign', 'Buzzer von B (eine Flagge offen) wird über WebSocket abgewiesen');
    tx(C, { t: 'buzz' }); tx(B2, { t: 'assign', slot: 2, key: K[2] });
    await until(() => [A2, B2, C].every(w => w.st.f.cur.ph === 'reveal'));
    const bz = A2.st.f.cur.buzz;
    ok([A2, B2, C].every(w => w.st.f.cur.buzz === bz), 'Ein eindeutiger Buzzer für alle');
    ok(B2.st.f.cur.mine[2] === null, 'Nach dem Buzzer gesendete Zuordnung zählt nicht');
    const pB = A2.st.f.pts[1], pC = A2.st.f.pts[2];
    ok(bz === 2 && pB === 1 && pC === 0, `Wertung korrekt: C buzzert mit 1 richtig, 2 falsch → 0; B +1 (B=${pB}, C=${pC}, Buzzer ${bz})`);
    ok(B2.st.f.cur.res.mine.slots.join() === 'true,false,', 'Eigene Auflösung mit ✓/✗');
    [A2, B2, C].forEach(w => tx(w, { t: 'ready' }));
    await until(() => [A2, B2, C].every(w => w.st.f.cur.n === 2));
    ok([A2, B2, C].every(w => w.st.f.cur.n === 2 && w.st.f.cur.ph === 'assign'), 'Phasen bleiben bei allen synchron');
    [A2, B2, C].forEach(w => w.terminate());
  }

  console.log(`\n${fail ? fail + ' FEHLER von ' + n + ' Prüfungen' : 'ALLES OK (' + n + ' Prüfungen)'}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
