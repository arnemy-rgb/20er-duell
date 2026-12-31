// Rendert alle Bildschirme des Clients mit echten Serverzuständen (ohne Browser) und prüft auf Fehler.
// node test/ui.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004'; // Regeln-Bildschirm vor jedem Spiel: 0,12 s
process.env.D20_TURN_SECS = '3'; process.env.D20_FLAG_SCALE = '0.05'; process.env.D20_NO_FLAGCDN = '1'; process.env.D20_NEXT_MS = '60000';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { srv, rooms, FG } = require('../server.js');
const WebSocket = require('ws');
const PORT = 3298;
const sl = ms => new Promise(r => setTimeout(r, ms));
const tx = (w, o) => w.send(JSON.stringify(o));
const mkcl = () => new Promise(r => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; }); w.on('open', () => r(w)); });
const until = async (f, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return 1; } catch (e) {} await sl(30); } };
async function playOut(A, B, answers, msg) {
  const seen = new Set();
  await until(() => {
    const s = A.st; if (s.ph === 'result') return 1;
    if (s.g && s.g.T && !s.g.T.done && !seen.has(s.g.T.id)) { seen.add(s.g.T.id); tx([A, B][s.g.T.pid], msg ? msg(seen.size) : { t: 'ans', text: answers(seen.size) }); }
  }, 40000);
}
const cur = (A, B) => [A, B][A.st.g.T.pid];
async function fresh(A, set) {
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  for (const [k, v] of Object.entries(set)) tx(A, { t: 'set', k, v });
  await until(() => Object.entries(set).every(([k, v]) => A.st.S[k] === v));
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'game' && !A.st.g.T.done);
}

(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const out = [], A = await mkcl(), B = await mkcl();
  tx(A, { t: 'create', name: 'Arne', av: 0 }); await until(() => A.st);
  tx(B, { t: 'join', code: A.st.code, name: 'Ben', av: 1 }); await until(() => B.st);
  out.push(['Lobby Host', A.st], ['Lobby Gast', B.st]);
  tx(A, { t: 'set', k: 'cat', v: 'bevoelkerung' }); await sl(80); out.push(['Lobby feste Liste', A.st]);
  tx(A, { t: 'set', k: 'cat', v: 'rand' }); await sl(80); out.push(['Lobby Zufall', A.st]);
  tx(A, { t: 'set', k: 'cat', v: 'vote' }); await sl(80);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'vote');
  out.push(['Abstimmung offen', A.st]);
  const o = A.st.V.opts; tx(A, { t: 'vote', id: o[0] }); await sl(120);
  out.push(['Abstimmung eigene Stimme', A.st], ['Abstimmung Mitspieler', B.st]);
  tx(B, { t: 'vote', id: o[1] }); await until(() => A.st.V && A.st.V.res);
  out.push(['Abstimmung Ergebnis', A.st]);
  await until(() => A.st.ph === 'draw'); out.push(['Auslosung', A.st]);
  await until(() => A.st.ph === 'game'); out.push(['Spiel aktiv', A.st], ['Spiel Zuschauer', B.st]);
  await playOut(A, B, n => ['Russland', 'Indien', 'qqq', 'Chna', 'qqq', 'Brasil'][n % 6]);
  out.push(['Ergebnis Zwischenstand', A.st], ['Ergebnis Gast', B.st]);
  tx(A, { t: 'tolobby' }); await sl(100);
  tx(A, { t: 'set', k: 'cat', v: 'bip' }); tx(A, { t: 'set', k: 'mode', v: 'Aufzaehlen' }); await sl(80);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'game' && !A.st.g.T.done);
  tx([A, B][A.st.g.T.pid], { t: 'ans', text: 'China' }); await until(() => A.st.g.T.done);
  out.push(['Rangliste BIP', A.st]);
  await playOut(A, B, () => 'qqq'); out.push(['Rangliste BIP Ergebnis', A.st]);
  tx(A, { t: 'tolobby' }); await sl(100);
  tx(A, { t: 'set', k: 'cat', v: 'afrika' }); tx(A, { t: 'set', k: 'mode', v: 'Aufzaehlen' }); tx(A, { t: 'set', k: 'n', v: 20 }); await sl(80);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'game' && !A.st.g.T.done);
  tx([A, B][A.st.g.T.pid], { t: 'ans', text: 'Kenia' }); await until(() => A.st.g.T.done);
  out.push(['Mengenliste', A.st]);
  await playOut(A, B, () => 'qqq'); out.push(['Mengenliste Ergebnis', A.st]);
  // Kartenmodus
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'ans', v: 'map' }); tx(A, { t: 'set', k: 'cat', v: 'us50' }); await until(() => A.st.warn); out.push(['Lobby Karte gesperrt', A.st]);
  await fresh(A, { cat: 'opec', ans: 'map', n: 10 }); out.push(['Karte am Zug', A.st, 1], ['Karte Zuschauer', B.st]);
  tx(cur(A, B), { t: 'pick', key: 'NGA' }); await until(() => A.st.g.T.done); await until(() => !A.st.g.T.done);
  tx(cur(A, B), { t: 'pick', key: 'DEU' }); await until(() => A.st.g.T.done); out.push(['Karte falsch', A.st]);
  await playOut(A, B, null, () => ({ t: 'pick', key: 'FRA' })); out.push(['Karte Ergebnis', A.st]);
  // Reihenfolge: abwechselnd einordnen (Antwort wählen, Stelle wählen, bestätigen); Fehler = ausgeschieden
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Reihenfolge' }); tx(A, { t: 'set', k: 'cat', v: 'rand' });
  await until(() => A.st.S.mode === 'Reihenfolge' && A.st.S.cat === 'rand'); out.push(['Lobby Reihenfolge', A.st]);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'rules'); out.push(['Reihenfolge Regeln', A.st]);
  tx(A, { t: 'rready' }); tx(B, { t: 'rready' }); await until(() => A.st.ph === 'reihe' && A.st.e && B.st.e);
  const RE = () => rooms.get(A.st.code).E, actW = () => [A, B][RE().active], othW = () => [A, B][1 - RE().active];
  const freeE = () => RE().pool.filter(i => !RE().placed.has(i));
  const rpos = i => RE().chain.filter(j => RE().all[j].o < RE().all[i].o).length;
  out.push(['Reihenfolge am Zug', actW().st], ['Reihenfolge Zuschauer', othW().st]);
  { const i0 = RE().pool[0]; out.push(['Reihenfolge gewählt', actW().st, null, null, [i0, null]], ['Reihenfolge vorläufig platziert', actW().st, null, null, [i0, rpos(i0)]]);
    tx(actW(), { t: 'eput', item: i0, pos: rpos(i0) }); await until(() => A.st.e.done === 1 && B.st.e.done === 1);
    out.push(['Reihenfolge nach Bestätigung (nächster dran)', actW().st], ['Reihenfolge nach Bestätigung Zuschauer', othW().st]);
    const i1 = freeE()[0], p1 = rpos(i1); out.push(['Reihenfolge zwischen zwei', actW().st, null, null, [i1, p1]]);
    tx(actW(), { t: 'eput', item: i1, pos: p1 }); await until(() => A.st.e.done === 2 && B.st.e.done === 2);
    const i2 = freeE()[0], p2 = rpos(i2); tx(actW(), { t: 'eput', item: i2, pos: p2 === 0 ? RE().chain.length : 0 }); await until(() => A.st.e.ph === 'reveal' && B.st.e.ph === 'reveal');
    out.push(['Reihenfolge Fehler Auflösung', A.st], ['Reihenfolge Fehler Auflösung Gast', B.st]); }
  // weiter bis zum Duell-Ende: wer beginnt, vertut sich sofort
  for (let k = 0; k < 8 && A.st.ph !== 'ende'; k++) {
    const id = RE().id; tx(A, { t: 'eready' }); tx(B, { t: 'eready' }); await until(() => A.st.ph === 'ende' || (RE() && RE().id !== id && RE().ph === 'play'));
    if (A.st.ph === 'ende') break;
    if (k === 0) { await until(() => A.st.e && A.st.e.id === RE().id); out.push(['Reihenfolge Spiel 2', A.st]); }
    const i = freeE()[0], p = rpos(i); tx(actW(), { t: 'eput', item: i, pos: p === 0 ? RE().chain.length : 0 });
    await until(() => A.st.ph === 'ende' || (A.st.e && A.st.e.ph === 'reveal'));
  }
  await until(() => A.st.ph === 'ende' && B.st.ph === 'ende'); out.push(['Spielende Gewinner', A.st], ['Spielende Gast', B.st]);

  // Flaggen-Duelle
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Flaggenraten' }); await until(() => A.st.S.mode === 'Flaggenraten'); out.push(['Lobby Flaggen raten', A.st], ['Lobby Flaggen raten Gast', B.st]);
  tx(A, { t: 'set', k: 'mode', v: 'Flaggenzuordnen' }); await until(() => A.st.S.mode === 'Flaggenzuordnen' && A.st.fpool); out.push(['Lobby Flaggen zuordnen', A.st]);
  tx(A, { t: 'set', k: 'fzc', v: ['OC'] }); tx(A, { t: 'set', k: 'fzd', v: 0 }); await until(() => A.st.warn); out.push(['Lobby Zuordnen Pool zu klein', A.st]);
  tx(A, { t: 'set', k: 'fzc', v: FG.CONTS }); tx(A, { t: 'set', k: 'fzd', v: 1 }); tx(A, { t: 'set', k: 'fzp', v: 3 }); tx(A, { t: 'set', k: 'fzr', v: 3 }); tx(A, { t: 'set', k: 'fzt', v: 60 });
  tx(A, { t: 'set', k: 'mode', v: 'Flaggenraten' }); await until(() => A.st.S.mode === 'Flaggenraten' && !A.st.warn);
  const R = () => rooms.get(A.st.code), F = () => R().F;
  // Zustand mit den (geheimen) Lösungsnamen merken, um zu prüfen, dass die Ansicht sie vor der Auflösung nicht zeigt
  const snap = w => { const c = F().cur, s2 = JSON.parse(JSON.stringify(w.st)); s2._sol = c.key ? [FG.NAME[c.key]] : c.flags.map(f => FG.NAME[f.key]); return s2; };
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'flag'); out.push(['Flaggen raten Intro', A.st]);
  await until(() => A.st.f.cur && A.st.f.cur.ph === 'open');
  out.push(['Flaggen raten offen', snap(A)], ['Flaggen raten offen Gast', snap(B)]);
  tx(A, { t: 'buzz' }); await until(() => A.st.f.cur.ph === 'answer' && B.st.f.cur.ph === 'answer'); out.push(['Flaggen raten Antwort selbst', snap(A)], ['Flaggen raten Antwort Zuschauer', snap(B)]);
  tx(A, { t: 'fans', text: 'qqq' }); await until(() => A.st.f.cur.ph === 'second' && B.st.f.cur.ph === 'second'); out.push(['Flaggen raten zweite Chance (gesperrt)', snap(A)], ['Flaggen raten zweite Chance (frei)', snap(B)]);
  await until(() => A.st.f.cur.ph === 'reveal'); out.push(['Flaggen raten Auflösung', A.st]);
  for (let k = 0; k < 20 && A.st.ph !== 'result'; k++) { // A gewinnt mit 13 richtigen Antworten
    const n0 = A.st.f.cur.n; tx(A, { t: 'ready' }); tx(B, { t: 'ready' });
    await until(() => A.st.ph === 'result' || (A.st.f.cur.n > n0 && A.st.f.cur.ph === 'open'));
    if (A.st.ph === 'result') break;
    tx(A, { t: 'buzz' }); await until(() => A.st.f.cur.ph === 'answer'); tx(A, { t: 'fans', text: FG.NAME[F().cur.key] });
    await until(() => A.st.ph === 'result' || A.st.f.cur.ph === 'reveal');
  }
  out.push(['Flaggen raten Ergebnis', A.st], ['Flaggen raten Ergebnis Gast', B.st]);
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Flaggenzuordnen' }); await until(() => A.st.S.mode === 'Flaggenzuordnen');
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'flag' && A.st.f.cur && A.st.f.cur.ph === 'assign');
  let K = F().cur.flags.map(f => f.key);
  tx(A, { t: 'assign', slot: 0, key: K[0] }); tx(A, { t: 'assign', slot: 1, key: K[0] === 'DEU' ? 'FRA' : 'DEU' });
  await until(() => A.st.f.cur.mine[1]);
  out.push(['Flaggen zuordnen Runde', snap(A)], ['Flaggen zuordnen Runde Gast', snap(B)]);
  { const o = FG.poolFor(rooms.get(A.st.code).S).filter(k => !K.includes(k)); K.forEach((_, i) => tx(B, { t: 'assign', slot: i, key: o[i] })); await until(() => B.st.f.cur.done); }
  out.push(['Flaggen zuordnen Buzzer frei', snap(B)]);
  tx(B, { t: 'buzz' }); await until(() => A.st.f.cur.ph === 'reveal' && B.st.f.cur.ph === 'reveal'); out.push(['Flaggen zuordnen Auflösung', A.st], ['Flaggen zuordnen Auflösung Gast', B.st]);
  for (let k = 0; k < 6 && A.st.ph !== 'result'; k++) {
    const n0 = A.st.f.cur.n; tx(A, { t: 'ready' }); tx(B, { t: 'ready' });
    await until(() => A.st.ph === 'result' || (A.st.f.cur.n > n0 && A.st.f.cur.ph === 'assign'));
    if (A.st.ph === 'result') break;
    K = F().cur.flags.map(f => f.key); K.forEach((k2, i) => tx(A, { t: 'assign', slot: i, key: k2 }));
    await until(() => A.st.f.cur.mine.every(Boolean)); tx(A, { t: 'buzz' }); await until(() => A.st.f.cur.ph === 'reveal');
  }
  out.push(['Flaggen zuordnen Ergebnis', A.st]);

  // Länder raten
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Laenderraten' }); await until(() => A.st.S.mode === 'Laenderraten'); out.push(['Lobby Länder raten (Text)', A.st]);
  tx(A, { t: 'set', k: 'lra', v: 'map' }); await until(() => A.st.S.lra === 'map'); out.push(['Lobby Länder raten (Globus)', A.st]);
  tx(A, { t: 'set', k: 'lra', v: 'text' }); await until(() => A.st.S.lra === 'text');
  const RC = () => rooms.get(A.st.code).C, wrongL = () => RC().cur.key === 'DEU' ? 'Frankreich' : 'Deutschland';
  const snapC = w => { const s2 = JSON.parse(JSON.stringify(w.st)); s2._sol = [require('../server.js').COUNTRIES.NAME[RC().cur.key]]; return s2; };
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'guess'); out.push(['Länder raten Intro', A.st]);
  await until(() => A.st.c.cur && A.st.c.cur.ph === 'tip'); out.push(['Länder raten Tipp 1', snapC(A)]);
  await until(() => A.st.c.cur.tip === 1); out.push(['Länder raten Tipp 2 mit Feed', snapC(B)]);
  tx(A, { t: 'buzz' }); await until(() => A.st.c.cur.ph === 'answer' && B.st.c.cur.ph === 'answer'); out.push(['Länder raten Antwort selbst', snapC(A)], ['Länder raten Antwort Zuschauer', snapC(B)]);
  tx(A, { t: 'lans', text: 'Kongo' }); await until(() => A.st.c.cur.note); out.push(['Länder raten mehrdeutig', snapC(A)]);
  tx(A, { t: 'lans', text: wrongL() }); await until(() => A.st.c.cur.ph === 'prio' && B.st.c.cur.ph === 'prio'); out.push(['Länder raten Vorrecht (falsch)', snapC(A)], ['Länder raten Vorrecht (andere)', snapC(B)]);
  tx(B, { t: 'buzz' }); await until(() => B.st.c.cur.ph === 'answer'); tx(B, { t: 'lans', text: require('../server.js').COUNTRIES.NAME[RC().cur.key] });
  await until(() => A.st.c.cur.ph === 'reveal'); out.push(['Länder raten Auflösung', A.st]);
  RC().pts[1] = 6; tx(A, { t: 'ready' }); tx(B, { t: 'ready' }); await until(() => A.st.c.cur.n === 2 && A.st.c.cur.ph === 'tip');
  tx(B, { t: 'buzz' }); await until(() => B.st.c.cur.ph === 'answer'); tx(B, { t: 'lans', text: require('../server.js').COUNTRIES.NAME[RC().cur.key] });
  await until(() => A.st.ph === 'result'); out.push(['Länder raten Ergebnis', A.st], ['Länder raten Ergebnis Gewinner', B.st]);
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby'); tx(A, { t: 'set', k: 'lra', v: 'map' }); await until(() => A.st.S.lra === 'map');
  tx(A, { t: 'start' }); await until(() => A.st.c && A.st.c.cur && A.st.c.cur.ph === 'tip');
  tx(A, { t: 'buzz' }); await until(() => A.st.c.cur.ph === 'answer'); out.push(['Länder raten Globus Antwort', snapC(A)], ['Länder raten Globus Zuschauer', snapC(B)]);
  tx(A, { t: 'lpick', key: RC().cur.key === 'FRA' ? 'DEU' : 'FRA' }); await until(() => A.st.c.cur.ph === 'prio'); out.push(['Länder raten Globus falsch', snapC(B)]);

  // Länderumrisse
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Laenderumrisse' }); await until(() => A.st.S.mode === 'Laenderumrisse'); out.push(['Lobby Länderumrisse', A.st]);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'guess' && A.st.c.kind === 'umriss'); out.push(['Länderumrisse Intro', A.st]);
  await until(() => A.st.c.cur && A.st.c.cur.ph === 'tip'); await sl(200); out.push(['Länderumrisse Zeichnung', snapC(A)]);
  tx(A, { t: 'buzz' }); await until(() => A.st.c.cur.ph === 'answer' && B.st.c.cur.ph === 'answer'); out.push(['Länderumrisse Antwort selbst', snapC(A)], ['Länderumrisse Antwort Zuschauer', snapC(B)]);
  tx(A, { t: 'lans', text: wrongL() }); await until(() => B.st.c.cur.ph === 'prio'); out.push(['Länderumrisse Vorrecht', snapC(B)]);
  await until(() => A.st.c.cur.ph === 'tip' && A.st.c.cur.tipRem <= A.st.c.cur.fin, 8000); out.push(['Länderumrisse letzte Chance', snapC(A)]);
  await until(() => A.st.c.cur.ph === 'reveal', 8000); out.push(['Länderumrisse Auflösung', A.st]);
  RC().pts[1] = 6; tx(A, { t: 'ready' }); tx(B, { t: 'ready' }); await until(() => A.st.c.cur.n === 2 && A.st.c.cur.ph === 'tip');
  tx(B, { t: 'buzz' }); await until(() => B.st.c.cur.ph === 'answer'); tx(B, { t: 'lans', text: require('../server.js').COUNTRIES.NAME[RC().cur.key] });
  await until(() => A.st.ph === 'result'); out.push(['Länderumrisse Ergebnis', A.st]);

  // Zuordnen (Rangliste mit vollständiger Auswahlliste)
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Zuordnen' }); tx(A, { t: 'set', k: 'cat', v: 'flughaefen_pax' }); tx(A, { t: 'set', k: 'zn', v: 20 });
  await until(() => A.st.S.mode === 'Zuordnen' && A.st.S.cat === 'flughaefen_pax'); out.push(['Lobby Zuordnen', A.st]);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'rank' && A.st.k && A.st.k.cur, 8000);
  out.push(['Zuordnen Runde', A.st]);
  tx(A, { t: 'kput', slot: 0, item: 2 }); tx(A, { t: 'kput', slot: 3, item: 0 }); await until(() => A.st.k.cur.mine[3] === 0); out.push(['Zuordnen teilweise', A.st], ['Zuordnen Gast', B.st]);
  for (let k = 0; k < 6 && A.st.ph !== 'result'; k++) {
    await until(() => A.st.ph === 'result' || (A.st.k.cur && A.st.k.cur.ph === 'place'), 8000); if (A.st.ph === 'result') break;
    const RK2 = rooms.get(A.st.code).K, free = RK2.opts.map((_, j) => j).filter(j => RK2.solved[j] == null);
    for (const w of [A, B]) A.st.k.cur.slots.forEach((_, i) => tx(w, { t: 'kput', slot: i, item: free[i] }));
    await until(() => A.st.k.cur.mine.every(x => x != null) && B.st.k.cur.mine.every(x => x != null));
    if (k === 0) out.push(['Zuordnen voll', A.st]);
    tx(A, { t: 'kdone' }); await until(() => B.st.k.cur.done.length === 1); if (k === 0) out.push(['Zuordnen einer fertig', B.st]);
    tx(B, { t: 'kdone' }); await until(() => A.st.k.cur.ph === 'reveal'); if (k <= 1) out.push(['Zuordnen Auflösung ' + (k + 1), A.st]);
    tx(A, { t: 'ready' }); tx(B, { t: 'ready' });
    if (k === 0) { await until(() => A.st.k.cur.n === 2 && A.st.k.cur.ph === 'place'); out.push(['Zuordnen Runde 2 (vergebene Einträge)', A.st]); }
  }
  await until(() => A.st.ph === 'result', 8000); out.push(['Zuordnen Ergebnis', A.st]);

  // Luftlinie
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Luftlinie' }); await until(() => A.st.S.mode === 'Luftlinie'); out.push(['Lobby Luftlinie', A.st]);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'rules'); tx(A, { t: 'rready' }); tx(B, { t: 'rready' });
  await until(() => A.st.ph === 'reihe' && A.st.e && A.st.e.mode === 'Luftlinie', 8000);
  out.push(['Luftlinie am Zug', actW().st], ['Luftlinie Zuschauer', othW().st]);
  { const i0 = RE().pool[0]; out.push(['Luftlinie erstes Paar vorläufig', actW().st, null, null, [i0, rpos(i0)]]);
    for (const i of RE().pool.slice(0, 5)) { tx(actW(), { t: 'eput', item: i, pos: rpos(i) }); await until(() => RE().placed.has(i)); }
    await until(() => A.st.e.done === 5 && B.st.e.done === 5); out.push(['Luftlinie fünf eingeordnet', actW().st], ['Luftlinie fünf Zuschauer', othW().st]);
    const i6 = freeE()[0], p6 = rpos(i6); tx(actW(), { t: 'eput', item: i6, pos: p6 ? 0 : RE().chain.length });
    await until(() => A.st.e.ph === 'reveal'); out.push(['Luftlinie Fehler', A.st], ['Luftlinie Fehler Gast', B.st]); }

  // Glücksrad: Lobby, Rad (alle Stufen), Regeln, Zwischenstand, Gewinnerbildschirm; Regeln eines Modus
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'dm', v: ['Laenderraten', 'Laenderumrisse'] }); tx(A, { t: 'set', k: 'dw', v: 'rad' });
  await until(() => A.st.S.dw === 'rad' && A.st.S.dm.length === 2); out.push(['Lobby Glücksrad', A.st]);
  const RD = () => rooms.get(A.st.code);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'wheel');
  for (const [stg, extra] of [['spin', {}], ['veto', { rem: 8000, tot: 12000, voted: [1], mine: null }], ['spin2', { res: { cnt: 2, need: 2, n: 2, veto: true }, spins: [0, 1], off: [0.3, 0.6] }], ['final', { res: { cnt: 1, need: 2, n: 2, veto: false } }]]) {
    const w = JSON.parse(JSON.stringify(A.st)); Object.assign(w.W, { stage: stg, el: 1000 }, extra); out.push(['Glücksrad ' + stg, w]);
  }
  await until(() => A.st.ph === 'rules'); out.push(['Glücksrad Regeln', A.st]);
  for (let rd = 0; rd < 7; rd++) {
    await until(() => A.st.ph === 'rules'); tx(A, { t: 'rready' }); tx(B, { t: 'rready' });
    await until(() => RD().C && RD().C.cur && RD().C.cur.ph === 'tip' && RD().phase === 'guess');
    { const R0 = RD(), me = R0.pl[A.st.me], CGx = require('../server.js').CG; R0.C.pts[me.id] = 6; CGx.handle(R0, me, { t: 'buzz' }); CGx.handle(R0, me, { t: R0.C.ans === 'map' ? 'lpick' : 'lans', key: R0.C.cur.key, text: require('../server.js').COUNTRIES.NAME[R0.C.cur.key] }); }
    await until(() => (A.st.ph === 'result' && A.st.N) || A.st.ph === 'ende'); const S1 = A.st;
    if (rd === 0) out.push(['Glücksrad Zwischenstand', S1], ['Glücksrad Zwischenstand Gast', B.st]);
    if (S1.ph === 'ende') break;
    tx(A, { t: 'dnext' }); tx(B, { t: 'dnext' });
    await until(() => A.st.ph === 'wheel' || A.st.ph === 'rules'); await until(() => A.st.ph === 'rules');
  }
  await until(() => A.st.ph === 'ende'); out.push(['Glücksrad Gewinnerbildschirm', A.st], ['Glücksrad Gewinnerbildschirm Gast', B.st]);
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby'); tx(A, { t: 'set', k: 'art', v: 'einzel' }); tx(A, { t: 'set', k: 'mode', v: 'Flaggenzuordnen' });
  await until(() => A.st.S.art === 'einzel' && A.st.S.mode === 'Flaggenzuordnen');
  { process.env.D20_META_SCALE = '1'; } // (wirkt erst nach Neustart; Regeln werden hier nur gerendert)
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'rules' || A.st.ph === 'flag');
  if (A.st.ph === 'rules') out.push(['Einzelspiel Regeln', A.st]);
  for (const m of ['Aufzaehlen', 'Reihenfolge', 'Zuordnen', 'Luftlinie', 'Flaggenraten', 'Flaggenzuordnen', 'Laenderraten', 'Laenderumrisse']) {
    const w = JSON.parse(JSON.stringify(A.st)); w.ph = 'rules'; const rot = m === 'Reihenfolge' || m === 'Luftlinie'; w.P = w.P || { typ: 'duell', games: 5, order: [0, 1], pts: { 0: 0, 1: 1 }, rk: [], next: { no: 2, w: 2 } }; w.R = { id: 'r' + m, intro: 5000, no: 2, w: 2, games: 5, art: m === 'Aufzaehlen' ? 'einzel' : 'duell', rad: m === 'Luftlinie', short: m === 'Zuordnen', mode: m, list: m === 'Aufzaehlen' || m === 'Zuordnen' ? { n: 'Testliste', lbl: 'Top 20', d: 1, type: 'rank' } : null, rot, first: rot ? 1 : null, rem: 20000, tot: 30000, ready: [0] }; out.push(['Regeln ' + m, w]);
  }
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  // Einzelspiel Luftlinie (bis 3 Rundensiege) und Lobby mit Einstellungen
  tx(A, { t: 'set', k: 'art', v: 'einzel' }); tx(A, { t: 'set', k: 'mode', v: 'Luftlinie' }); tx(A, { t: 'set', k: 'lzt', v: 0 });
  await until(() => A.st.S.art === 'einzel' && A.st.S.mode === 'Luftlinie' && A.st.S.lzt === 0); out.push(['Lobby Einzelspiel Luftlinie (geändert)', A.st, null, null, null, true], ['Lobby Einzelspiel Gast (Einstellungen offen)', B.st, null, null, null, true]);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'rules'); tx(A, { t: 'rready' }); tx(B, { t: 'rready' });
  for (let k = 0; k < 8 && A.st.ph !== 'ende'; k++) {
    await until(() => A.st.ph === 'ende' || (RE() && RE().ph === 'play' && A.st.e && A.st.e.id === RE().id && A.st.e.ph === 'play'));
    if (A.st.ph === 'ende') break;
    if (k === 0) out.push(['Einzelspiel Luftlinie ohne Zeitlimit', actW().st]);
    const i = freeE()[0], p = rpos(i); tx(actW(), { t: 'eput', item: i, pos: p === 0 ? RE().chain.length : 0 });
    await until(() => A.st.ph === 'ende' || (A.st.e && A.st.e.ph === 'reveal')); if (k === 0) out.push(['Einzelspiel Luftlinie Runde vorbei', A.st]);
    const id = RE().id; tx(A, { t: 'eready' }); tx(B, { t: 'eready' }); await until(() => A.st.ph === 'ende' || (RE() && RE().id !== id));
  }
  await until(() => A.st.ph === 'ende'); out.push(['Einzelspiel Luftlinie gewonnen', A.st]);
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  tx(A, { t: 'set', k: 'mode', v: 'Flaggenraten' }); tx(A, { t: 'set', k: 'frt', v: 0 }); await until(() => A.st.S.mode === 'Flaggenraten' && A.st.S.frt === 0);
  tx(A, { t: 'start' }); await until(() => A.st.ph === 'flag' && A.st.f.cur && A.st.f.cur.ph === 'open'); out.push(['Einzelspiel Flaggen ohne Zeitlimit', A.st]);
  { const R0 = rooms.get(A.st.code); R0.F.pts[0] = 12; tx(A, { t: 'buzz' }); await until(() => A.st.f.cur.ph === 'answer'); tx(A, { t: 'fans', text: FG.NAME[R0.F.cur.key] }); }
  await until(() => A.st.ph === 'result'); out.push(['Einzelspiel Ergebnis (nochmal/Lobby)', A.st], ['Einzelspiel Ergebnis Gast', B.st]);
  tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');

  // ---------- Rendern ----------
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const cl = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  const el = { innerHTML: '', hidden: true, value: '', style: {}, focus() {}, dataset: {}, classList: cl, firstChild: { classList: cl } };
  const ctx = {
    console, setInterval() {}, setTimeout() {}, Date, Math, JSON, URLSearchParams, Object, Array, Set, String, Number, parseInt, innerWidth: 1200,
    addEventListener() {}, clearTimeout() {},
    document: { querySelectorAll: () => [], querySelector: s => (s === '#app' || s === '#net') ? el : null, body: { className: '', classList: cl, offsetWidth: 0 }, fullscreenElement: null },
    localStorage: { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = v; } },
    location: { search: '', protocol: 'http:', host: 'x', origin: 'http://x' }, WebSocket: function () { this.readyState = 0; this.send = () => {}; },
    AudioContext: function () {}, navigator: {}, confirm: () => true
  };
  ctx.scrollTo = () => {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'settings.js'), 'utf8'), ctx);
  vm.runInContext(code + '\n;globalThis.__on=on;globalThis.__go=go;globalThis.__esel=(i,p)=>{eSync();ESEL=i;EPOS=p;render()};globalThis.__adv=v=>{ADV=v;ADVL=v;LROOM=V&&V.code};globalThis.__dr=x=>{DR=x};globalThis.__setup=()=>setup();', ctx);
  // Flaggenansicht vor der Auflösung darf keinen Namen der gesuchten Länder enthalten. „Flaggen zuordnen“ läuft seit v8.2
  // nur über die Karte: keine Auswahlliste, kein Eingabefeld, die Karte ist da.
  const leakF = (s, h) => s._sol && s._sol.some(nm => h.includes('>' + nm) || h.includes(nm + '<') || h.includes('"' + nm + '"'));
  const optBad = (s, h) => { if (!(s.f && s.f.kind === 'zuordnen' && s.f.cur && s.f.cur.ph === 'assign')) return false;
    if (/class="opt[ "]/.test(h) || /class="optlist"/.test(h) || /<input/.test(h)) return 'Auswahlliste oder Eingabefeld vorhanden';
    if (!/id="globeslot"/.test(h)) return 'Karte fehlt';
    return false; };
  let optChecked = 0;
  let leaks = 0;
  let bad = 0;
  for (const [name, s0, asCur, pos, esel, adv] of out) {
    try {
      const s = JSON.parse(JSON.stringify(s0));
      if (asCur && s.g && s.g.T) { s.me = s.g.T.pid; s.g.T.done = false; s.g.T.rem = 20000; } // aus Sicht des Spielers am Zug
      ctx.__on({ t: 'left' }); ctx.__on(s); ctx.__adv(!!adv); if (adv) ctx.__on(s); if (esel) ctx.__esel(esel[0], esel[1]); const h = el.innerHTML;
      if (adv && !/class="advp"/.test(h)) { bad++; console.log('FAIL ' + name + ': erweiterte Einstellungen nicht sichtbar'); continue; }
      if (!adv && s.ph === 'lobby' && /class="advp"/.test(h)) { bad++; console.log('FAIL ' + name + ': erweiterte Einstellungen ungefragt offen'); continue; }
      if (s.e && s.e.mode === 'Luftlinie' && s.e.ph === 'play' && /\d km/.test(h)) { bad++; console.log('FAIL ' + name + ': Entfernung vor der Auflösung sichtbar'); continue; }
      if (esel && esel[1] != null && !/class="erow pend"/.test(h)) { bad++; console.log('FAIL ' + name + ': vorläufige Auswahl nicht sichtbar'); continue; }
      if (s._sol && !leakF(s, h)) leaks++;
      const ob = optBad(s, h); if (s.f && s.f.kind === 'zuordnen' && s.f.cur && s.f.cur.ph === 'assign') optChecked++;
      if (ob) { bad++; console.log('FAIL ' + name + ': ' + ob); continue; }
      const f = /undefined|NaN|\[object|>null</.test(h) || (s.f && s.f.cur && s.f.cur.ph !== 'reveal' && s.ph === 'flag' && leakF(s, h)) || (s.c && s.c.cur && s.c.cur.ph !== 'reveal' && s.ph === 'guess' && leakF(s, h));
      if (f) { bad++; console.log('FAIL ' + name + ': ' + (h.match(/.{0,60}(undefined|NaN|\[object|null<).{0,30}/) || [''])[0]); }
      else { console.log('OK   ' + name.padEnd(26) + h.length + ' Zeichen'); if (process.env.UI_DUMP && name.includes(process.env.UI_DUMP)) console.log(h); }
    } catch (e) { bad++; console.log('FAIL ' + name + ': ' + e.message); }
  }
  for (const n of ['menu', 'play', 'stats', 'rules', 'prefs', 'setup']) {
    try { ctx.__on({ t: 'left' }); ctx.__adv(false); ctx.__go(n); const f = /undefined|NaN/.test(el.innerHTML) || (n === 'setup' && /class="advp"/.test(el.innerHTML)); if (f) bad++; console.log((f ? 'FAIL ' : 'OK   ') + n); }
    catch (e) { bad++; console.log('FAIL ' + n + ': ' + e.message); }
  }
  // Auswahlmenü: Duell mit mehreren Modi und offenen Einstellungen, Einzelspiel mit einem Modus
  for (const [name, dr, adv] of [['Auswahlmenü Duell, drei Modi', { art: 'duell', dm: { duell: ['Flaggenraten', 'Reihenfolge', 'Laenderraten'], einzel: [] }, S: { frt: 20 } }, false],
    ['Auswahlmenü Duell, Einstellungen offen', { art: 'duell', dm: { duell: ['Aufzaehlen', 'Flaggenzuordnen', 'Luftlinie', 'Laenderumrisse'], einzel: [] }, S: { ans: 'map', fzt: 0 } }, true],
    ['Auswahlmenü Einzelspiel', { art: 'einzel', dm: { duell: [], einzel: ['Zuordnen'] }, S: {} }, true]]) {
    try { ctx.__on({ t: 'left' }); ctx.__dr(dr); ctx.__go('setup'); ctx.__adv(adv); el.innerHTML = ctx.__setup(); const h = el.innerHTML;
      const f = /undefined|NaN|\[object/.test(h) || (adv !== /class="advp"/.test(h)) || (dr.art === 'duell' && !/class="mcn"[^>]*>3</.test(h));
      if (f) bad++; console.log((f ? 'FAIL ' : 'OK   ') + name.padEnd(26) + h.length + ' Zeichen'); if (process.env.UI_DUMP && name.includes(process.env.UI_DUMP)) console.log(h); }
    catch (e) { bad++; console.log('FAIL ' + name + ': ' + e.message); }
  }
  console.log(leaks + ' Flaggen- und Länderansichten vor der Auflösung ohne Ländernamen geprüft, ' + optChecked + ' Ansichten „Flaggen zuordnen“ ohne Auswahlliste');
  if (!optChecked) { bad++; console.log('FAIL keine Ansicht „Flaggen zuordnen“ geprüft'); }
  console.log(bad ? bad + ' FEHLER' : 'ALLE ANSICHTEN OK');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
