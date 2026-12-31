// Tests für das Duell mit Glücksrad (Modus je Spiel, Veto, Regeln-Bildschirm) und die Duell-Wertung (Spiel n = n Punkte,
// Ende sobald uneinholbar; zu zweit und mit 3 bis 6 Spielern) sowie für Duelle mit einem Modus und Einzelspiele.
// node test/duel.test.js
process.env.D20_FLAG_SCALE = '0.03';
process.env.D20_META_SCALE = '0.05'; // Glücksrad 0,26 s, Veto 0,6 s, Regeln 1,5 s, Zwischenstand 2,25 s
process.env.D20_NO_FLAGCDN = '1';
const WebSocket = require('ws');
const { srv, rooms, DUEL, ALLMODES, SD, COUNTRIES, FG, WERT, _test } = require('../server.js');
const PORT = 3292;
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else console.log('OK  ', m); };
const section = t => console.log('# ' + t);
const until = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (f()) return true; } catch (e) { } await sl(3); } return false; };
const NAME = COUNTRIES.NAME;
const mk = () => new Promise(res => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; if (m.t === 'sess') w.sess = m; if (m.t === 'err') w.err = m.m; }); w.on('open', () => res(w)); });
const tx = (w, o) => w.send(JSON.stringify(o));
async function lobby(np, S) {
  const ws = []; for (let i = 0; i < np; i++) ws.push(await mk());
  tx(ws[0], { t: 'create', name: 'P0' }); await until(() => ws[0].st);
  for (let i = 1; i < np; i++) tx(ws[i], { t: 'join', code: ws[0].st.code, name: 'P' + i });
  await until(() => ws[0].st.pl.length === np);
  for (const [k, v] of Object.entries(S || {})) tx(ws[0], { t: 'set', k, v });
  await until(() => Object.entries(S || {}).every(([k, v]) => JSON.stringify(ws[0].st.S[k]) === JSON.stringify(v)));
  return { ws, R: rooms.get(ws[0].st.code) };
}
const close = ws => ws.forEach(w => { try { w.close(); } catch (e) { } });
// laufendes Spiel (Länder raten/-umrisse, Flaggen raten, Liste) mit Sieger w beenden – über die normalen Spielregeln
async function win(R, ws, w) {
  await until(() => ['guess', 'flag', 'game', 'draw'].includes(R.phase) && ((R.C && R.C.cur && R.C.cur.ph === 'tip') || (R.F && R.F.cur && R.F.cur.ph === 'open') || R.G));
  if (R.C) { R.C.pts[w] = 2; tx(ws[w], { t: 'buzz' }); await until(() => R.C.cur.ph === 'answer'); tx(ws[w], { t: 'lans', text: NAME[R.C.cur.key] }); }
  else if (R.F) { R.F.pts[w] = 12; tx(ws[w], { t: 'buzz' }); await until(() => R.F.cur.ans === w || R.F.cur.ph === 'answer'); tx(ws[w], { t: 'fans', text: FG.NAME[R.F.cur.key] }); }
  else if (R.G) { R.G.pl.forEach(p => { p.times = p.id === w ? [0.5] : [5]; }); _test.finish(R); } // „Weißt du sie alle?“: kürzere Ø Zeit
  return until(() => (R.phase === 'result' || R.phase === 'ende') && R.P && R.P.last);
}
async function pass(R, ws) { // Glücksrad ohne Veto, Regeln sofort bestätigen
  await until(() => R.phase === 'wheel' && R.W.stage === 'veto');
  ws.forEach(w => tx(w, { t: 'veto', v: false }));
  await until(() => R.phase === 'rules');
  ws.forEach(w => tx(w, { t: 'rready' }));
}

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  section('Veto-Schwelle, faire Auswahl');
  {
    ok([2, 3, 4, 5, 6, 7, 8].map(DUEL.vetoNeed).join() === '2,2,3,3,4,4,5', 'Veto braucht mehr als die Hälfte: 2→2, 3→2, 4→3, 5→3, 6→4, 7→4, 8→5');
    const cnt = Array(8).fill(0), N = 160000; for (let i = 0; i < N; i++) cnt[DUEL.spin(8)]++;
    ok(cnt.every(c => Math.abs(c - N / 8) < N / 8 * 0.04), 'Glücksrad gleichverteilt (8 Modi, je ' + cnt.map(c => (100 * c / N).toFixed(1)).join('/') + ' %)');
    let same = 0; const c2 = Array(7).fill(0); for (let i = 0; i < 70000; i++) { const x = DUEL.respin(7, 3); if (x === 3) same++; c2[x]++; }
    ok(!same && c2.every((c, i) => i === 3 ? c === 0 : Math.abs(c - 70000 / 6) < 700), 'Zweites Drehen: nie der abgelehnte Modus, die anderen gleich oft');
    ok(DUEL.respin(2, 0) === 1 && DUEL.respin(2, 1) === 0, 'Bei zwei Modi kommt nach dem Veto der andere');
    ok(DUEL.vetoDone(1, 0, 2) === null && DUEL.vetoDone(0, 1, 2) === false && DUEL.vetoDone(2, 0, 3) === true && DUEL.vetoDone(1, 1, 3) === null && DUEL.vetoDone(1, 2, 4) === false, 'Abstimmung endet, sobald das Ergebnis feststeht');
    ok(DUEL.weight === undefined && DUEL.award === undefined, 'Keine eigene Duell-Wertung mehr (Punkte nur in lib/wertung.js)');
  }

  section('Lobby: Duell mit Glücksrad, Modusauswahl');
  {
    const { ws, R } = await lobby(2, {}); // ohne jede Einstellung
    ok(ws[0].st.S.art === 'duell' && ws[0].st.S.dw === 'rad' && ws[0].st.S.dm.join() === ALLMODES.join() && ALLMODES.length === 7 && !ws[0].st.warn && ws[0].st.S.dr === 5 && ws[0].st.S.bo === undefined, 'Duell mit Glücksrad: alle sieben Modi, 5 Spiele (Standard), kein „Best of“');
    tx(ws[0], { t: 'set', k: 'dw', v: 'folge' }); tx(ws[0], { t: 'set', k: 'art', v: 'rad' }); await until(() => ws[0].st.S.dw === 'rad'); ok(ws[0].st.S.art === 'duell', 'Alter Name „rad“ wird als Duell mit Glücksrad verstanden');
    ok(Object.keys(ws[0].st.mw).length === 0, 'Alle sieben Spielmodi sind spielbar');
    tx(ws[0], { t: 'set', k: 'dm', v: ['Laenderraten'] }); await until(() => ws[0].st.S.dm.length === 1);
    ok(ws[0].st.S.dw === 'rad' && !SD.isRad(ws[0].st.S) && !ws[0].st.warn, 'Nur noch ein Modus: kein Rad, die Einstellung „Glücksrad“ bleibt aber stehen');
    tx(ws[0], { t: 'set', k: 'dm', v: ['Laenderraten', 'Luftlinie'] }); await until(() => ws[0].st.S.dm.length === 2);
    ok(SD.isRad(ws[0].st.S), 'Zweiten Modus wieder dazugewählt: Das Glücksrad ist sofort wieder aktiv');
    tx(ws[0], { t: 'set', k: 'art', v: 'einzel' }); await until(() => ws[0].st.S.art === 'einzel' && ws[0].st.S.dm.length === 1); tx(ws[0], { t: 'set', k: 'art', v: 'duell' }); await until(() => ws[0].st.S.art === 'duell');
    ok(ws[0].st.S.dm.join() === 'Laenderraten,Luftlinie', 'Einzelspiel und zurück: die Duell-Auswahl bleibt');
    tx(ws[0], { t: 'set', k: 'dm', v: ['Flaggenzuordnen', 'Luftlinie'] }); tx(ws[0], { t: 'set', k: 'fzc', v: [] }); await until(() => ws[0].st.S.fzc.length === 0);
    ok(/Flaggen zuordnen/.test(ws[0].st.warn || ''), 'Nicht spielbarer Modus auf dem Rad sperrt den Start mit Begründung');
    tx(ws[0], { t: 'set', k: 'dm', v: ['Laenderraten'] }); await until(() => ws[0].st.S.dm.length === 1);
    tx(ws[1], { t: 'set', k: 'dm', v: ALLMODES }); await sl(60); ok(ws[0].st.S.dm.length === 1, 'Nur der Gastgeber ändert Einstellungen');
    close(ws);
  }

  section('Glücksrad, Veto und genau ein erneutes Drehen (2, 3, 4, 5, 6 Spieler)');
  for (const np of [2, 3, 4, 5, 6]) {
    const need = DUEL.vetoNeed(np);
    for (const vetos of [need - 1, need]) {
      const { ws, R } = await lobby(np, { dm: ['Laenderraten', 'Laenderumrisse', 'Flaggenraten'], dw: 'rad' });
      tx(ws[0], { t: 'start' });
      await until(() => R.phase === 'wheel');
      ok(await until(() => ws.every(w => w.st.ph === 'wheel' && w.st.W && w.st.W.opts.length === 3 && w.st.W.spins.length === 1 && w.st.W.spins[0] === R.W.spins[0])), `${np} Spieler: alle sehen dasselbe Rad`);
      ok(ws[0].st.P.typ === (np === 2 ? 'duell' : 'mehrspieler'), `${np} Spieler: Spieltyp ${ws[0].st.P.typ}`);
      await until(() => R.W.stage === 'veto');
      const first = R.W.opts[R.W.spins[0]];
      ws.forEach((w, i) => tx(w, { t: 'veto', v: i < vetos }));
      tx(ws[0], { t: 'veto', v: false }); // zweite Stimme zählt nicht
      await until(() => R.W.res);
      ok(R.W.res.cnt === vetos && R.W.res.veto === (vetos >= need), `${np} Spieler, ${vetos} Vetos (nötig ${need}): ${R.W.res.veto ? 'Veto erfolgreich' : 'kein Veto'}`);
      const stages = new Set(); const t0 = Date.now();
      while (R.phase === 'wheel' && Date.now() - t0 < 4000) { stages.add(R.W.stage); await sl(5); }
      ok(R.phase === 'rules', 'Danach Regeln-Bildschirm');
      if (vetos >= need) ok(stages.has('spin2') && !stages.has('veto') && !!R.R, 'Nach erfolgreichem Veto: genau ein zweites Drehen, kein weiteres Veto'), ok(R.R.mode !== first, 'Der abgelehnte Modus kommt nicht noch einmal');
      else ok(R.R.mode === first, 'Ohne Veto wird das erste Ergebnis gespielt');
      close(ws); await sl(20);
    }
  }

  section('Regeln-Bildschirm: Start nur, wenn alle bereit sind, sonst nach 30 s (hier 1,5 s)');
  {
    const { ws, R } = await lobby(3, { dm: ['Laenderraten', 'Laenderumrisse'], dw: 'rad' });
    tx(ws[0], { t: 'start' }); await until(() => R.phase === 'wheel' && R.W.stage === 'veto'); ws.forEach(w => tx(w, { t: 'veto', v: false }));
    await until(() => R.phase === 'rules');
    const v = ws[1].st.R || (await until(() => ws[1].st.R), ws[1].st.R);
    ok(v.no === 1 && v.w === 1 && v.art === 'duell' && v.rad && !v.rot && v.tot === 1500, 'Regeln zeigen Spiel 1 (1 Punkt) im Duell mit Glücksrad, 30-s-Countdown (skaliert)');
    tx(ws[0], { t: 'rready' }); await sl(80);
    ok(R.phase === 'rules' && ws[2].st.R.ready.length === 1, 'Ein Spieler allein startet nichts (Bereit-Status für alle sichtbar)');
    const t0 = Date.now(); await until(() => R.phase === 'guess', 4000);
    const dt = Date.now() - t0;
    ok(R.phase === 'guess' && dt > 1200 && dt < 2200, `Ohne alle Bestätigungen automatischer Start nach Ablauf (${dt} ms)`);
    await win(R, ws, 1); tx(ws[0], { t: 'tolobby' }); await until(() => R.phase === 'lobby');
    ok(!R.P && R.S.dw === 'rad', 'Zurück in der Lobby: Partie verworfen, Einstellungen bleiben');
    tx(ws[0], { t: 'start' }); await until(() => R.phase === 'wheel' && R.W.stage === 'veto'); ws.forEach(w => tx(w, { t: 'veto', v: false }));
    await until(() => R.phase === 'rules'); const t1 = Date.now();
    ws.forEach(w => tx(w, { t: 'rready' })); await until(() => R.phase === 'guess');
    ok(Date.now() - t1 < 400, 'Alle bereit → sofortiger Start');
    close(ws);
  }

  section('Ganze Duelle mit dem Glücksrad: Spiel n = n Punkte, Ende sobald uneinholbar, Gewinnerbildschirm');
  // erwartetes Ende: der Spitzenreiter allein vorn und von niemandem mit den restlichen Punkten (Spiel n = n) erreichbar
  const decided = (pts, played, games) => { const v = Object.values(pts), top = Math.max(...v), rest = played >= games ? 0 : WERT.sum(played + 1, games);
    return v.filter(x => x === top).length === 1 && v.every(x => x === top || x + rest < top); };
  for (const [np, winners, endAt] of [[2, [0, 1, 0, 0, 1], 4], [3, [2, 2, 2, 2, 0], 4], [4, [0, 1, 2, 3, 3, 3], 5], [5, [4, 3, 2, 1, 0, 0, 0], 5]]) {
    const { ws, R } = await lobby(np, { dm: ['Laenderraten', 'Laenderumrisse', 'Flaggenraten', 'Aufzaehlen'], dw: 'rad', cat: 'rand' });
    tx(ws[0], { t: 'start' });
    const exp = {}; let i;
    for (i = 0; i < winners.length; i++) {
      await pass(R, ws);
      ok(await win(R, ws, winners[i]), `${np} Spieler – Spiel ${i + 1}: Spiel (${R.S.mode}) beendet`);
      exp[winners[i]] = (exp[winners[i]] || 0) + i + 1;
      ok(R.P.last.to === winners[i] && R.P.last.w === i + 1 && Object.keys(R.P.pts).every(k => R.P.pts[k] === (exp[k] || 0)), `Spiel ${i + 1}: Sieger bekommt ${i + 1} ${i ? 'Punkte' : 'Punkt'} – Stand ${JSON.stringify(R.P.pts)}`);
      ok(R.P.over === decided(Object.assign({}, ...Object.keys(R.P.pts).map(k => ({ [k]: exp[k] || 0 }))), i + 1, 5), `Spiel ${i + 1}: ${R.P.over ? 'uneinholbar – Duell entschieden' : 'noch nicht entschieden, weiter'}`);
      if (R.P.over) break;
      await until(() => ws.every(w => w.st.ph === 'result' && w.st.N));
      ws.forEach(w => tx(w, { t: 'dnext' }));
      await until(() => R.phase === 'wheel');
    }
    const top = +Object.keys(exp).sort((a, b) => exp[b] - exp[a])[0];
    ok(R.P.over && R.phase === 'ende' && R.P.win === top && i + 1 === endAt && R.P.played === endAt, `Duell entschieden nach Spiel ${endAt} (${np} Spieler, Sieger ${top} mit ${exp[top]} Punkten)`);
    ok(await until(() => ws.every(w => w.st.ph === 'ende' && w.st.P.over)), 'Gewinnerbildschirm für alle');
    ws.forEach(w => tx(w, { t: 'dnext' })); tx(ws[0], { t: 'next' }); await sl(80);
    ok(R.phase === 'ende' && R.P.pts[top] === exp[top], 'Weitere Klicks ändern das Spielende nicht');
    tx(ws[0], { t: 'again' }); await until(() => R.phase === 'wheel' && R.P.round === 0);
    ok(R.P.round === 0 && Object.values(R.P.pts).every(v => v === 0), 'Revanche startet bei 0');
    tx(ws[0], { t: 'tolobby' }); await until(() => R.phase === 'lobby');
    ok(R.S.dw === 'rad' && !R.P, 'Zurück in die Lobby, Partie zurückgesetzt');
    close(ws); await sl(20);
  }

  section('Gleichstand im Spielmodus: kein Punkt');
  {
    const { ws, R } = await lobby(2, { dm: ['Aufzaehlen', 'Laenderraten'], dw: 'rad', cat: 'rand' });
    const spin0 = DUEL.spin; DUEL.spin = () => 0; // Rad landet auf „Weißt du sie alle?“
    tx(ws[0], { t: 'start' });
    await pass(R, ws); await until(() => R.G && ['draw', 'game'].includes(R.phase));
    R.G.pl.forEach(p => { p.times = [1]; }); _test.finish(R);
    await until(() => R.phase === 'result');
    ok(R.P.last.to === null && R.P.pts[0] === 0 && R.P.pts[1] === 0 && R.P.round === 1 && R.P.played === 1 && WERT.view(R.P).next.no === 2, 'Gleiche Ø Zeit → Unentschieden, niemand bekommt Punkte, das Spiel zählt (als Nächstes Spiel 2)');
    DUEL.spin = spin0; close(ws);
  }

  section('Duell mit einem Modus: Modus bleibt, Abstimmung und Regeln vor jedem Spiel');
  {
    const { ws, R } = await lobby(3, { mode: 'Aufzaehlen', cat: 'vote' });
    tx(ws[0], { t: 'start' }); await until(() => R.phase === 'vote');
    ok(R.phase === 'vote' && !R.W && R.P && R.P.typ === 'mehrspieler' && R.S.art === 'duell', 'Duell mit einem Modus: kein Glücksrad, Abstimmung über die Liste, Mehrspieler');
    ws.forEach(w => tx(w, { t: 'vote', id: R.V.opts[0] }));
    await until(() => R.phase === 'rules');
    ok(R.R.mode === 'Aufzaehlen' && R.R.list && !R.R.rot, 'Nach der Abstimmung: Regeln mit Liste');
    ws.forEach(w => tx(w, { t: 'rready' })); await until(() => R.phase === 'draw' || R.phase === 'game');
    ok(R.G && R.G.mode === 'Aufzaehlen', 'Spiel startet im gewählten Modus');
    R.G.pl.forEach(p => { p.times = p.id === 1 ? [1] : [3]; }); _test.finish(R); await until(() => R.phase === 'result');
    ok(R.P.pts[1] === 1, 'Sieger von Spiel 1 bekommt 1 Punkt');
    tx(ws[0], { t: 'next' }); await until(() => R.phase === 'vote');
    ok(R.phase === 'vote' && R.S.mode === 'Aufzaehlen' && R.P.pts[1] === 1 && WERT.view(R.P).next.w === 2, 'Spiel 2 (2 Punkte): wieder Abstimmung, derselbe Modus, Stand bleibt');
    close(ws);
  }
  {
    const { ws, R } = await lobby(2, { art: 'einzel', mode: 'Laenderumrisse' });
    tx(ws[0], { t: 'start' }); await until(() => R.phase === 'rules');
    ok(R.R.mode === 'Laenderumrisse' && !R.R.rot && !R.duel && !R.P && ws[1].st.R.art === 'einzel', 'Einzelspiel mit Buzzer-Modus: Regeln vor dem Start, kein Duell-Spielstand');
    ws.forEach(w => tx(w, { t: 'rready' })); await until(() => R.phase === 'guess' && R.C.kind === 'umriss');
    ok(R.C.kind === 'umriss', 'Danach Länderumrisse');
    close(ws);
  }

  section('Verbindungsabbruch während Veto, Regeln und Zwischenstand');
  {
    const { ws, R } = await lobby(3, { dm: ['Laenderraten', 'Laenderumrisse'], dw: 'rad' });
    tx(ws[0], { t: 'start' }); await until(() => R.phase === 'wheel' && R.W.stage === 'veto');
    tx(ws[0], { t: 'veto', v: false }); tx(ws[1], { t: 'veto', v: false }); ws[2].close();
    await until(() => R.phase === 'rules', 1500);
    ok(R.phase === 'rules', 'Wer die Verbindung verliert, blockiert das Veto nicht');
    tx(ws[0], { t: 'rready' }); tx(ws[1], { t: 'rready' }); await until(() => R.phase === 'guess', 1000);
    ok(R.phase === 'guess', 'Regeln: alle verbundenen Spieler bereit → Start');
    await win(R, ws, 0); await until(() => R.phase === 'result' && R.N);
    tx(ws[0], { t: 'dnext' }); tx(ws[1], { t: 'dnext' }); await until(() => R.phase === 'wheel', 1500);
    ok(R.phase === 'wheel', 'Zwischenstand: alle verbundenen Spieler bereit → weiter');
    close(ws);
  }
  {
    // Mehrheit unter den verbundenen Spielern: 4 Spieler, einer weg → 2 Vetos von 3 reichen
    const { ws, R } = await lobby(4, { dm: ['Laenderraten', 'Laenderumrisse', 'Luftlinie'], dw: 'rad' });
    tx(ws[0], { t: 'start' }); await until(() => R.phase === 'wheel' && R.W.stage === 'veto'); ws[3].close(); await until(() => ws[0].st.W.n === 3);
    ok(ws[0].st.W.need === 2, 'Einer getrennt: nötig sind 2 von 3 Stimmen');
    tx(ws[0], { t: 'veto', v: true }); tx(ws[1], { t: 'veto', v: true }); await until(() => R.W.res, 400);
    ok(R.W.res && R.W.res.veto && R.W.out === R.W.spins[0] && R.W.spins[1] !== R.W.spins[0], 'Zwei Vetos genügen, sofort zweites Drehen ohne den abgelehnten Modus');
    close(ws);
  }
  {
    const { ws, R } = await lobby(2, { dm: ['Laenderraten', 'Laenderumrisse'], dw: 'rad' });
    tx(ws[0], { t: 'start' }); await until(() => R.phase === 'wheel' && R.W.stage === 'veto'); await until(() => R.phase === 'rules', 3000);
    ok(R.phase === 'rules', 'Niemand stimmt ab: gilt als einverstanden');
    close(ws);
  }

  console.log(fail ? `\n${fail} von ${n} Prüfungen FEHLGESCHLAGEN` : `\nALLES OK (${n} Prüfungen)`);
  process.exit(fail ? 1 : 0);
})();
