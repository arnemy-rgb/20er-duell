// v8.3: Duell mit steigenden Punktwerten (Spiel n = n Punkte, Ende sobald uneinholbar), Einzelspiel,
// Reihenfolge/Luftlinie als abwechselndes Einordnungsspiel (Fehler = Ausscheiden aus der Runde, Letzter gewinnt),
// Luftlinie ohne verratende Zusatzinfos, Duell-Auswahlmenü mit erweiterten Einstellungen.
// node test/v83.test.js
process.env.D20_META_SCALE = '0.004'; process.env.D20_TURN_SECS = '2'; process.env.D20_FLAG_SCALE = '0.05'; process.env.D20_RANK_SCALE = '0.2';
process.env.D20_EIN_SCALE = '0.02'; process.env.D20_NO_FLAGCDN = '1'; process.env.D20_NEXT_MS = '150';
const S = require('../server.js'), { srv, rooms, DATA, WERT, RF, LLT, FG, SD, ALLMODES } = S;
const WebSocket = require('ws');
const PORT = 3296;
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) fail++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const section = t => console.log('\n# ' + t);
const sl = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { let v; try { v = f(); } catch (e) {} if (v) return true; await sl(5); } return false; };
const tx = (w, o) => w.send(JSON.stringify(o));
const mkcl = () => new Promise(r => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; else w.last = m; }); w.on('open', () => r(w)); });
const close = W => W.forEach(w => w.close());

// Raum mit np Spielern; Einstellungen wie aus dem Auswahlmenü beim Erstellen
async function room(np, set) {
  const W = []; for (let i = 0; i < np; i++) W.push(await mkcl());
  tx(W[0], { t: 'create', name: 'S0', S: set }); await until(() => W[0].st);
  for (let i = 1; i < np; i++) tx(W[i], { t: 'join', code: W[0].st.code, name: 'S' + i });
  await until(() => W[0].st.pl.length === np && W.every(w => w.st));
  return { W, R: () => rooms.get(W[0].st.code), A: W[0] };
}
const rightPos = (E, i) => E.chain.filter(j => E.all[j].o < E.all[i].o).length;
const wrongPos = (E, i) => { const p = rightPos(E, i); for (let q = 0; q <= E.chain.length; q++) if (q !== p && !fitsAny(E, i, q)) return q; return null; };
function fitsAny(E, i, pos) { // wie der Server: passt i an pos (mit Gleichstands-Regel)?
  const o = E.all[i].o, tie = (a, b) => !!(E.task.tie && E.task.tie(a, b)), pr = pos > 0 ? E.all[E.chain[pos - 1]].o : null, nx = pos < E.chain.length ? E.all[E.chain[pos]].o : null;
  return (pr == null || pr < o || tie(pr, o)) && (nx == null || o < nx || tie(o, nx));
}
const free = E => E.pool.filter(i => !E.placed.has(i));
// Spieler am Zug ordnet richtig ein
async function good(X) { const E = X.R().E, i = free(E)[0], t = E.turn; tx(X.W[E.active], { t: 'eput', item: i, pos: rightPos(E, i), turn: t }); await until(() => E.turn !== t || E.ph !== 'play'); return i; }
async function bad(X) {
  const E = X.R().E, t = E.turn;
  for (const i of free(E)) { const q = wrongPos(E, i); if (q != null) { tx(X.W[E.active], { t: 'eput', item: i, pos: q, turn: t }); await until(() => E.turn !== t || E.ph !== 'play'); return i; } }
  return null;
}
const waitPlay = X => until(() => X.R().phase === 'reihe' && X.R().E && X.R().E.ph === 'play' && X.W.every(w => w.readyState !== 1 || (w.st.e && w.st.e.id === X.R().E.id)), 8000);

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  section('Punktesystem: Spiel n = n Punkte, Ende sobald uneinholbar');
  {
    ok(WERT.weight(1) === 1 && WERT.weight(2) === 2 && WERT.weight(5) === 5 && WERT.weight(9) === 9, 'Spiel 1 = 1, Spiel 2 = 2, Spiel 5 = 5, Spiel 9 = 9 Punkte');
    const P = WERT.create([0, 1], { games: 5 });
    const step = w => { const c = WERT.open(P, {}); return WERT.close(P, c.no, { win: w }); };
    step([0]); step([1]); ok(P.pts[0] === 1 && P.pts[1] === 2 && !P.over, 'Spiel 1 an A (+1), Spiel 2 an B (+2)');
    step([1]); ok(P.pts[1] === 5 && !P.over, 'Spiel 3 an B (+3): 1 : 5, noch 9 möglich – weiter');
    step([1]); ok(P.pts[1] === 9 && P.over && P.win === 1 && P.early && P.played === 4, 'Spiel 4 an B: 1 : 9, A erreicht höchstens 6 – Duell vorzeitig entschieden');
    ok(WERT.open(P, {}) === null && WERT.close(P, 5, { win: [0] }) === null && P.pts[0] === 1, 'Nach dem Ende: kein Spiel mehr, Stand eingefroren');
    // Gleichstand nach dem letzten geplanten Spiel: weiterspielen, Spiel 6 zählt 6
    const Q = WERT.create([0, 1], { games: 3 }), st = w => { const c = WERT.open(Q, {}); return WERT.close(Q, c.no, { win: w }); };
    st([0]); st([0]); st([1]); ok(Q.pts[0] === 3 && Q.pts[1] === 3 && !Q.over, '3 Spiele: 3 : 3 – Gleichstand, es geht weiter');
    const c4 = WERT.open(Q, {}); ok(c4.no === 4 && c4.w === 4, 'Zusatzspiel 4 zählt 4 Punkte');
    WERT.close(Q, 4, { win: [0, 1] }); ok(!Q.over, 'Zusatzspiel unentschieden: weiter');
    const c5 = WERT.open(Q, {}); WERT.close(Q, c5.no, { win: [1] }); ok(Q.over && Q.win === 1 && Q.pts[1] === 8, 'Zusatzspiel 5 an B: 3 : 8 – entschieden');
    // Unentschiedenes Spiel: niemand bekommt Punkte; doppelter Abschluss ohne Wirkung
    const D = WERT.create([0, 1, 2], { games: 5 }), c = WERT.open(D, {});
    ok(WERT.close(D, c.no, { win: [0, 2] }).to === null && D.pts[0] === 0 && D.pts[2] === 0, 'Gleichstand im Spiel: kein Punkt');
    const c2 = WERT.open(D, {}); WERT.close(D, c2.no, { win: [2] }); ok(WERT.close(D, c2.no, { win: [0] }) === null && D.pts[2] === 2 && D.pts[0] === 0, 'Doppelter Abschluss eines Spiels ändert nichts');
  }

  section('Gewinnbedingung mit 2 bis 5 Spielern gegen Durchrechnen aller Möglichkeiten');
  {
    // Prüfung per Aufzählung: Kann irgendwer außer dem Spitzenreiter mit den restlichen Spielen noch gleichziehen?
    const catchable = (pts, from, to, lead) => { const ids = Object.keys(pts).map(Number); let any = false;
      const rec = (g, p) => { if (any) return; if (g > to) { if (ids.some(i => i !== lead && p[i] >= p[lead])) any = true; return; }
        for (const w of [null, ...ids]) { const q = Object.assign({}, p); if (w != null) q[w] += g; rec(g + 1, q); } };
      rec(from, pts); return any; };
    let bad = 0, cnt = 0, early = 0, extra = 0;
    for (const np of [2, 3, 4, 5]) for (let k = 0; k < (np > 3 ? 150 : 400); k++) {
      const ids = [...Array(np).keys()], games = [3, 5, 7][k % 3], P = WERT.create(ids, { games });
      while (!P.over && P.round < 30) {
        const c = WERT.open(P, {}), r = Math.random(), w = r < 0.12 ? [] : r < 0.2 ? [0, 1] : [Math.floor(Math.random() * np)];
        const before = Object.assign({}, P.pts); WERT.close(P, c.no, { win: w });
        const gain = Object.values(P.pts).reduce((a, b) => a + b, 0) - Object.values(before).reduce((a, b) => a + b, 0);
        if (gain !== (w.length === 1 ? c.no : 0)) bad++;
        cnt++;
        const top = Math.max(...Object.values(P.pts)), ld = ids.filter(i => P.pts[i] === top);
        const shouldEnd = ld.length === 1 && (P.played >= games ? true : !catchable(P.pts, P.played + 1, games, ld[0]));
        if (shouldEnd !== P.over) bad++;
        if (P.over && P.played < games) early++;
        if (P.played > games) extra++;
      }
      if (!P.over) bad++;
    }
    ok(bad === 0, cnt + ' Spiele in 1.300 Duellen mit 2–5 Spielern: Punktwerte und Spielende stimmen immer mit der Durchrechnung überein (' + early + '× vorzeitig, ' + extra + ' Zusatzspiele)');
  }

  section('Duell zu zweit: Reihenfolge abwechselnd, Fehler beendet die Runde, Gegner bekommt den Punktwert');
  {
    const X = await room(2, { art: 'duell', dm: ['Reihenfolge'], dr: 5 }), R = X.R;
    ok(X.W[1].st.S.art === 'duell' && JSON.stringify(X.W[1].st.S.dm) === '["Reihenfolge"]', 'Einstellungen aus dem Auswahlmenü kommen beim Mitspieler an');
    tx(X.A, { t: 'start' }); await waitPlay(X);
    const E = R().E;
    ok(E.task.list && E.all.length >= 20 && E.task.items.length === E.all.length - 1 && E.chain.length === 1, 'Top-20-Liste: Referenz steht, ' + E.task.items.length + ' Antwortmöglichkeiten');
    const v0 = X.A.st.e; ok(v0.pool.length === E.all.length - 1 && v0.items.every(x => x.a === undefined), 'Alle verbleibenden Möglichkeiten zur Auswahl, ohne Eingabefeld');
    const first = E.active; await good(X);
    ok(E.active !== first && E.chain.length === 2 && E.ok.size === 1, 'Richtig eingeordnet: bleibt stehen, der andere Spieler ist dran');
    await good(X); ok(E.active === first && E.chain.length === 3, 'Danach wieder der erste Spieler');
    ok(X.A.st.e.pool.length === E.all.length - 3 && !X.A.st.e.pool.some(i => E.placed.has(i)), 'Eingeordnete verschwinden aus der Auswahl – keine doppelten Möglichkeiten');
    const loser = E.active, other = first === loser ? E.order.find(x => x !== loser) : first;
    await bad(X); await until(() => E.ph === 'reveal');
    const P = R().P;
    ok(E.res.win === other && P.pts[other] === 1 && P.pts[loser] === 0, 'Fehler in Spiel 1: Runde vorbei, der andere bekommt 1 Punkt');
    ok(E.chain.some(i => E.bad[i] === loser), 'Falscher Eintrag steht danach an der richtigen Stelle (markiert)');
    await until(() => R().E && R().E.no === 2 && R().E.ph === 'play', 8000);
    const E2 = R().E; ok(E2.order[0] !== E.order[0] && E2.alive.size === 2, 'Spiel 2: der andere beginnt, beide sind wieder dabei');
    const l2 = E2.active; await bad(X); await until(() => E2.ph === 'reveal');
    ok(P.pts[E2.order[1]] === (E2.order[1] === other ? 3 : 2) && P.last.w === 2, 'Fehler in Spiel 2: Gegner bekommt 2 Punkte');
    close(X.W);
  }

  section('Mehrspieler 3, 4 und 5: Ausscheiden nur aus der Runde, der Letzte gewinnt den vollen Punktwert');
  for (const np of [3, 4, 5]) {
    const X = await room(np, { art: 'duell', dm: ['Reihenfolge'], dr: 3, ordn: 20 }), R = X.R;
    tx(X.A, { t: 'start' }); await waitPlay(X);
    const E = R().E, seq = [];
    ok(E.order.length === np && E.alive.size === np, np + ' Spieler: alle in der Zugreihenfolge');
    // Reihum: jeder ordnet einmal richtig ein
    for (let k = 0; k < np; k++) { seq.push(E.active); await good(X); }
    ok(new Set(seq).size === np && JSON.stringify(seq) === JSON.stringify(E.order), 'Reihum in fester Reihenfolge, jeder einmal');
    // Spieler scheiden nacheinander aus, die anderen spielen weiter
    const outs = [];
    while (E.ph === 'play' && E.alive.size > 1) { const a = E.active; outs.push(a); await bad(X); if (E.ph === 'play') { ok(!E.alive.has(a) && E.active !== a, 'Spieler ' + a + ' scheidet aus, ' + E.alive.size + ' spielen weiter'); await good(X); } }
    await until(() => E.ph === 'reveal');
    const win = E.res.win, P = R().P;
    ok(win != null && !outs.includes(win) && P.pts[win] === 1 && Object.values(P.pts).reduce((a, b) => a + b, 0) === 1, 'Der letzte Verbliebene gewinnt Spiel 1 und bekommt 1 Punkt – sonst niemand');
    await until(() => R().E && R().E.no === 2 && R().E.ph === 'play', 8000);
    ok(R().E.alive.size === np && R().E.order[0] === E.order[1], 'Nächstes Spiel: alle wieder dabei, der Nächste beginnt');
    close(X.W);
  }

  section('Gleichzeitige, doppelte, veraltete und manipulierte Eingaben');
  {
    const X = await room(3, { art: 'duell', dm: ['Reihenfolge'] }), R = X.R;
    tx(X.A, { t: 'start' }); await waitPlay(X);
    const E = R().E, act = E.active, w = X.W[act], i = free(E)[0], t = E.turn, pos = rightPos(E, i);
    const j = free(E).find(x => x !== i);
    tx(w, { t: 'eput', item: i, pos, turn: t }); tx(w, { t: 'eput', item: i, pos, turn: t }); tx(w, { t: 'eput', item: j, pos: 0, turn: t });
    await sl(120);
    ok(E.chain.length === 2 && E.placed.size === 1 && E.alive.size === 3, 'Doppelklick/zweite Eingabe im selben Zug: nur die erste zählt');
    const now = E.active, others = X.W.filter((_, k) => k !== now);
    const before = E.chain.join();
    others.forEach(o => tx(o, { t: 'eput', item: free(E)[0], pos: 0, turn: E.turn }));
    tx(X.W[now], { t: 'eput', item: free(E)[0], pos: 0, turn: E.turn - 1 }); // veralteter Zug
    tx(X.W[now], { t: 'eput', item: 999, pos: 0, turn: E.turn }); tx(X.W[now], { t: 'eput', item: free(E)[0], pos: 99, turn: E.turn }); tx(X.W[now], { t: 'eput', item: 0, pos: 0, turn: E.turn });
    tx(X.W[now], { t: 'eput', item: [...E.placed][0], pos: 0, turn: E.turn });
    await sl(150);
    ok(E.chain.join() === before && E.active === now && E.alive.size === 3, 'Eingaben anderer Spieler, veraltete Zugnummer, unbekannte/vergebene Einträge, ungültige Stellen: ohne Wirkung');
    // Alle Clients sehen denselben Stand
    await until(() => X.W.every(w2 => w2.st.e && w2.st.e.turn === E.turn));
    const sig = w2 => JSON.stringify([w2.st.e.chain, w2.st.e.pool, w2.st.e.active, w2.st.e.alive, w2.st.P.pts]);
    ok(X.W.every(w2 => sig(w2) === sig(X.A)), 'Alle Spieler erhalten denselben Spielzustand');
    close(X.W);
  }

  section('Luftlinie: 12 Paare, nur Städtepaare – keine Entfernungen, Länder oder Karten vor der Auflösung');
  {
    const X = await room(2, { art: 'duell', dm: ['Luftlinie'] }), R = X.R;
    tx(X.A, { t: 'start' }); await waitPlay(X);
    const E = R().E, v = () => X.A.st.e;
    ok(E.task.items.length === 12 && v().pool.length === 12, 'Referenz + 12 Städtepaare zur Auswahl');
    ok(v().items.every(x => x.v === undefined) && v().items[0].ref, 'Referenz und Möglichkeiten ohne Entfernung');
    ok(v().items.every(x => x.a && x.b && Object.keys(x.a).join() === 'n' && Object.keys(x.b).join() === 'n'), 'Nur Städtenamen, keine Länder oder Koordinaten');
    ok(E.task.top === 'größere Distanz' && E.all.every(x => x.o < 0 && Math.abs(-x.o - x.v) < 1), 'Sortiert nach Entfernung, oben die größere');
    await good(X); await until(() => X.A.st.e.chain.length === 2);
    ok(X.A.st.e.items.filter((x, i) => X.A.st.e.chain.includes(i)).every(x => x.v === undefined), 'Auch eingeordnete Paare nur als Städtepaar');
    const sorted = E.chain.map(i => E.all[i].v); ok(sorted[0] >= sorted[1], 'Größere Entfernung steht oben');
    await bad(X); await until(() => E.ph === 'reveal'); await until(() => X.A.st.e.ph === 'reveal');
    ok(X.A.st.e.items.every(x => typeof x.v === 'number'), 'Auflösung nach Rundenende: jetzt mit Entfernungen');
    close(X.W);
  }

  section('Verlängerung: alle eingeordnet, aber noch mehrere Spieler übrig');
  {
    const X = await room(2, { art: 'duell', dm: ['Luftlinie'] }), R = X.R;
    tx(X.A, { t: 'start' }); await waitPlay(X);
    const E = R().E, ref0 = E.task.ref.key;
    for (let k = 0; k < 12; k++) await good(X);
    ok(E.ph === 'play' && E.ext === 1 && E.task.ref.key !== ref0 && E.chain.length === 1 && free(E).length === 12 && E.alive.size === 2, 'Neue Aufgabe für die Verbliebenen, beide weiter dabei');
    await bad(X); await until(() => E.ph === 'reveal');
    ok(E.res.win != null && R().P.pts[E.res.win] === 1, 'Danach entscheidet der erste Fehler');
    close(X.W);
  }

  section('Zeit abgelaufen und Verbindungsabbruch');
  {
    const X = await room(3, { art: 'duell', dm: ['Reihenfolge'], rzt: 20 }), R = X.R;
    tx(X.A, { t: 'start' }); await waitPlay(X);
    const E = R().E, a = E.active;
    ok(E.place === 20000, 'Zeit je Zug aus den Einstellungen (20 s)');
    await until(() => !E.alive.has(a), 3000);
    ok(E.out[0] && E.out[0].pid === a && E.out[0].why === 'zeit' && E.alive.size === 2 && E.ph === 'play', 'Zeit abgelaufen: Spieler scheidet aus, die anderen spielen weiter');
    close(X.W);
    const Y = await room(3, { art: 'duell', dm: ['Reihenfolge'], rzt: 0 }), RY = Y.R;
    tx(Y.A, { t: 'start' }); await waitPlay(Y);
    const F = RY().E; ok(F.place === 0 && X.A.st && Y.A.st.e.rem === null, 'Ohne Zeitlimit: keine Uhr');
    let a2 = F.active; if (a2 === 0) { await good(Y); a2 = F.active; }
    Y.W[a2].close(); await until(() => !F.alive.has(a2), 3000);
    ok(F.out.some(o => o.pid === a2 && o.why === 'weg') && F.ph === 'play' && F.active !== a2, 'Ohne Zeitlimit: getrennter Spieler am Zug scheidet aus, das Spiel blockiert nicht');
    close(Y.W);
  }

  section('Duell über mehrere Modi: nacheinander, Punktwert je Spiel, vorzeitiges Ende, Gewinnerbildschirm');
  {
    const X = await room(2, { art: 'duell', dm: ['Reihenfolge', 'Luftlinie'], dr: 3, dw: 'folge' }), R = X.R;
    tx(X.A, { t: 'start' }); await waitPlay(X);
    const modes = [], after2 = [];
    let guard = 0;
    while (R().phase !== 'ende' && guard++ < 6) {
      await waitPlay(X); const E = R().E; modes.push(E.mode);
      if (E.no === 3) after2.push(Object.assign({}, R().P.pts), R().P.over);
      const target = 0; // Spieler 0 soll gewinnen: der Gegner macht den Fehler
      if (E.active === target) await good(X);
      await bad(X); await until(() => E.ph === 'reveal');
      await until(() => R().phase === 'ende' || (R().E && R().E !== E), 8000);
    }
    const P = R().P;
    ok(modes[0] === 'Reihenfolge' && modes[1] === 'Luftlinie', 'Gewählte Modi nacheinander: ' + modes.join(', '));
    ok(after2[0] && after2[0][0] === 3 && after2[0][1] === 0 && after2[1] === false, 'Nach Spiel 2: 3 : 0 – Spiel 3 (3 Punkte) könnte noch zum Gleichstand führen, also weiter');
    ok(R().phase === 'ende' && P.win === 0 && P.pts[0] === 6 && P.played === 3 && !P.early, 'Spiel 3 an Spieler 1: 6 : 0, Duell entschieden');
    await until(() => X.W.every(w => w.st.ph === 'ende' && w.st.P));
    ok(X.A.st.ph === 'ende' && X.W[1].st.P.win === 0, 'Gewinnerbildschirm bei allen');
    tx(X.W[1], { t: 'eput', item: 1, pos: 0 }); tx(X.A, { t: 'dnext' }); tx(X.A, { t: 'set', k: 'dr', v: 7 }); await sl(80);
    ok(R().phase === 'ende' && P.pts[0] === 6 && R().S.dr === 3, 'Nach dem Ende ändert keine Eingabe mehr etwas');
    tx(X.A, { t: 'again' }); await waitPlay(X);
    ok(R().P !== P && R().P.pts[0] === 0 && R().P.pts[1] === 0 && R().E.alive.size === 2 && R().E.no === 1, 'Revanche: neue Partie mit allen Spielern, Stand 0');
    close(X.W);
  }

  section('Spiele mit eigener Wertung im Duell: Sieger bekommt den Punktwert');
  {
    const X = await room(3, { art: 'duell', dm: ['Flaggenraten', 'Laenderraten'], dr: 5, dw: 'folge' }), R = X.R;
    tx(X.A, { t: 'start' }); await until(() => R().phase === 'flag' && R().F, 8000);
    ok(R().P.cur.no === 1 && R().P.cur.w === 1 && R().S.mode === 'Flaggenraten', 'Spiel 1: Flaggen raten, 1 Punkt');
    const F = R().F; F.pts = { 0: 0, 1: 12, 2: 3 }; S._test.gameOver(R(), [1], 'Flaggen raten'); R().phase = 'result';
    ok(R().P.pts[1] === 1 && R().P.played === 1 && !R().P.over, 'Sieger von Spiel 1 bekommt 1 Punkt');
    tx(X.A, { t: 'next' }); await until(() => R().phase === 'guess' && R().C, 8000);
    ok(R().P.cur.no === 2 && R().P.cur.w === 2 && R().S.mode === 'Laenderraten', 'Spiel 2: Länder raten, 2 Punkte');
    S._test.gameOver(R(), [2, 0], 'Länder raten');
    ok(R().P.pts[2] === 0 && R().P.pts[0] === 0 && R().P.played === 2, 'Unentschieden: kein Punkt');
    close(X.W);
  }

  section('Einzelspiel');
  {
    const X = await room(3, { art: 'einzel', dm: ['Reihenfolge'] }), R = X.R;
    ok(X.A.st.S.art === 'einzel', 'Einzelspiel angelegt');
    tx(X.A, { t: 'start' }); await waitPlay(X);
    ok(R().P.ziel === 3 && R().P.games === null, 'Reihenfolge im Einzelspiel: Runden bis 3 Siege');
    let rounds = 0;
    while (R().phase !== 'ende' && rounds < 12) {
      await waitPlay(X); const E = R().E; rounds++;
      while (E.ph === 'play') { if (E.active === 1 && E.alive.size > 1) await good(X); await bad(X); }
      await until(() => R().phase === 'ende' || (R().E && R().E !== E), 8000);
    }
    const P = R().P;
    ok(R().phase === 'ende' && P.win === 1 && P.pts[1] === 3 && rounds === 3 && P.played === 3, 'Jede gewonnene Runde 1 Punkt, wer zuerst 3 hat, gewinnt');
    close(X.W);
    const Y = await room(2, { art: 'einzel', dm: ['Flaggenraten'] }), RY = Y.R;
    tx(Y.A, { t: 'start' }); await until(() => RY().phase === 'flag', 8000);
    ok(!RY().P, 'Einzelspiel Flaggen raten: ein Spiel, kein Duell-Spielstand');
    S.FG.stop(RY()); RY().F.over = true; RY().phase = 'result'; S._test.gameOver(RY(), [0], 'Flaggen raten');
    ok(RY().lastGame && RY().lastGame.mode === 'Flaggenraten', 'Ergebnis des Einzelspiels steht');
    tx(Y.A, { t: 'again' }); await until(() => RY().phase === 'rules' || RY().phase === 'flag', 4000);
    ok(['rules', 'flag'].includes(RY().phase), 'Nochmal spielen: neues Spiel mit allen');
    close(Y.W);
  }

  section('Duell-Auswahlmenü und erweiterte Einstellungen');
  {
    const w = await mkcl();
    tx(w, { t: 'check', S: { dm: ['Flaggenzuordnen', 'Reihenfolge'], fzc: ['OC'], fzr: 20, fzp: 10 } }); await until(() => w.last && w.last.t === 'chk');
    ok(w.last.warn && /Flaggen zuordnen/.test(w.last.warn), 'Prüfung vor dem Erstellen: unspielbare Einstellung wird gemeldet (' + w.last.warn + ')');
    tx(w, { t: 'check', S: { dm: ['Luftlinie', 'Aufzaehlen'], dr: 7, dw: 'rad', azt: 999, frt: 0 } }); await until(() => w.last && w.last.t === 'chk' && w.last.S.dr === 7);
    ok(!w.last.warn && w.last.S.dw === 'rad' && w.last.S.azt === 60 && w.last.S.zzt === undefined && w.last.S.frt === 0 && JSON.stringify(w.last.S.dm) === '["Luftlinie","Aufzaehlen"]', 'Werte übernommen, ungültige ignoriert, Reihenfolge der Modi bleibt');
    tx(w, { t: 'meta' }); await until(() => w.last && w.last.t === 'meta'); ok(w.last.cats.length > 50, 'Listen für die Listenauswahl abrufbar');
    w.close();
    const set = { art: 'duell', dw: 'folge', dm: ['Aufzaehlen', 'Flaggenraten', 'Laenderraten', 'Laenderumrisse', 'Luftlinie'], azt: 30, alv: 5, frt: 0, fbz: 5, fnb: 0, frz: 5, lrt: 15, lbz: 20, lpr: 0, lcd: 5, uzt: 45, ubz: 10, upr: 5, ucd: 0, lzt: 90, dr: 7, cat: 'rand' };
    const X = await room(2, set), R = X.R;
    ok(Object.entries(set).every(([k, v]) => JSON.stringify(X.W[1].st.S[k]) === JSON.stringify(v)), 'Alle Einstellungen beim Mitspieler synchron');
    tx(X.A, { t: 'start' }); await until(() => R().phase === 'game' && R().G && R().T, 8000);
    ok(R().T.secs === 2 && R().G.lv === 5 && R().G.pl.every(p => p.lives === 5), 'Weißt du sie alle?: 5 Leben (Zeit im Test verkürzt)');
    R().S.azt = 0; S._test.finish(R()); await until(() => R().phase === 'result');
    tx(X.A, { t: 'next' }); await until(() => R().phase === 'flag' && R().F && R().F.cur, 8000);
    const F = R().F; ok(F.T.FLAG === 0 && F.T.ANSWER === 5000 && F.T.SECOND === 0 && F.win1 === 5 && F.cur.dl === null, 'Flaggen raten: ohne Flaggenzeit, 5 s Antwort, kein Nachbuzzern, Sieg bei 5');
    tx(X.W[1], { t: 'buzz' }); await until(() => F.cur.ph === 'answer'); tx(X.W[1], { t: 'fans', text: 'xyz' }); await until(() => F.cur.ph === 'reveal');
    ok(F.cur.ph === 'reveal', 'Falsche Antwort ohne Nachbuzzern: Flagge sofort aufgelöst');
    F.pts = { 0: 5, 1: 0 }; S.FG.stop(R()); R().phase = 'result'; S._test.gameOver(R(), [0], 'x');
    tx(X.A, { t: 'next' }); await until(() => R().phase === 'guess' && R().C && R().C.cur, 8000);
    const C = R().C; ok(C.T.TIP === 15000 && C.T.ANSWER === 20000 && C.T.PRIO === 0 && C.T.COOLDOWN === 5000, 'Länder raten: Hinweis 15 s, Antwort 20 s, kein Vorrang, 5 s Sperre');
    close(X.W);
    const Y = await room(2, { art: 'einzel', dm: ['Aufzaehlen'], azt: 0, cat: 'flaeche' }), RY = Y.R;
    ok(Y.A.st.S.cat === 'flaeche', 'Feste Liste mit genau einem Listen-Modus');
    tx(Y.A, { t: 'start' }); await until(() => RY().phase === 'game' && RY().G, 8000);
    ok(RY().G.L.id === 'flaeche', 'Feste Liste wird gespielt (Glücksrad als Standard stört das Einzelspiel nicht)');
    close(Y.W);
    const Z = await room(2, { art: 'einzel', dm: ['Laenderumrisse'], uzt: 45, ubz: 10, upr: 5, ucd: 0 }), RZ = Z.R;
    tx(Z.A, { t: 'start' }); await until(() => RZ().phase === 'guess' && RZ().C, 8000);
    const U = RZ().C; ok(U.T.DRAW === 45000 && U.T.TIP === 55000 && U.T.ANSWER === 10000 && U.T.PRIO === 5000 && U.T.COOLDOWN === 0, 'Länderumrisse: 45 s Zeichnen, 10 s Antwort, 5 s Vorrang, keine Sperre');
    close(Z.W);
    // Relevanz: nur Einstellungen der gewählten Modi
    const rel = dm => SD.relevant(Object.assign(SD.defaults(), { dm, art: 'duell' })).map(d => d.k);
    ok(!rel(['Luftlinie']).some(k => ['fbz', 'frt', 'ans', 'kart', 'zn'].includes(k)) && rel(['Luftlinie']).includes('lzt'), 'Nur Luftlinie gewählt: keine Buzzer-, Flaggen- oder Karteneinstellungen');
    ok(rel(['Flaggenraten']).includes('fbz') && rel(['Flaggenraten']).includes('kart') && !rel(['Flaggenraten']).includes('ans'), 'Flaggen raten: Buzzer und Kartenansicht, keine Texteingabe-Wahl');
    ok(!rel(['Aufzaehlen']).includes('kart') && rel(['Aufzaehlen']).includes('ans'), 'Weißt du sie alle? mit Texteingabe: keine Kartenansicht');
    const S2 = Object.assign(SD.defaults(), { dm: ['Aufzaehlen'], ans: 'map', art: 'duell' });
    ok(SD.relevant(S2).some(d => d.k === 'kart'), '… mit Kartenantwort: Kartenansicht einstellbar');
    ok(!rel(['Reihenfolge']).includes('dw') && rel(['Reihenfolge', 'Luftlinie']).includes('dw'), 'Modusreihenfolge/Glücksrad erst ab zwei Modi');
  }

  console.log('\n' + (n - fail) + '/' + n + ' Prüfungen bestanden');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
