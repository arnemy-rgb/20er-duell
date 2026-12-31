// v7.3: „Aufzählen“ (früher „Klassisch“, seit v8.1 „Weißt du sie alle?“) mit Wertung nach Durchschnittszeit, „Zuordnen“
// (bis v8.0 Variante von „Reihenfolge“, seit v8.1 eigener Modus mit vollständiger Auswahlliste),
// vollständig entfernte Tipps/Joker. Mit zwei bzw. drei verbundenen Spielern über WebSocket und direkt an der Spiellogik.
// node test/v73.test.js
process.env.D20_META_SCALE = '0.004'; process.env.D20_FAST = '1'; process.env.D20_TURN_SECS = '20';
process.env.D20_RANK_SCALE = '0.02'; process.env.D20_NO_FLAGCDN = '1';
const fs = require('fs'), path = require('path');
const WebSocket = require('ws');
const { srv, rooms, DATA, playable, ZK, ZU, ALLMODES } = require('../server.js');
const PORT = 3289, ROOT = path.join(__dirname, '..');
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else console.log('OK  ', m); };
const section = t => console.log('# ' + t);
const until = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(4); } return false; };
const client = () => new Promise(res => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; }); w.on('open', () => res(w)); });
const tx = (w, o) => w.send(JSON.stringify(o));
async function room(np, S) {
  const cs = []; for (let i = 0; i < np; i++) cs.push(await client());
  tx(cs[0], { t: 'create', name: 'P0', av: 0 }); await until(() => cs[0].st);
  for (let i = 1; i < np; i++) { tx(cs[i], { t: 'join', code: cs[0].st.code, name: 'P' + i, av: i }); await until(() => cs[i].st); }
  for (const [k, v] of Object.entries(S)) tx(cs[0], { t: 'set', k, v });
  await until(() => Object.entries(S).every(([k, v]) => cs[0].st.S[k] === v));
  return cs;
}
const rmOf = cs => rooms.get(cs[0].st.code);

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  section('Umbenennung „Klassisch“ → „Aufzählen“ (seit v8.1 „Weißt du sie alle?“)');
  {
    const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8'), server = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
    ok(ALLMODES[0] === 'Aufzaehlen' && !ALLMODES.includes('Klassisch'), 'Modusliste: ' + ALLMODES.join(', '));
    ok(!/Klassisch|klassisch/.test(server) && !/klassisch/i.test(html.replace(/if\(ST\.modes\)\{for\(const o of \['Klassisch'.*\n/, '')), 'Server und Client ohne die alte Bezeichnung (nur die Umstellung alter Statistiken kennt sie)');
    ok(!/klassisch/i.test(fs.readFileSync(path.join(ROOT, 'data', 'lists.json'), 'utf8')) && !/klassisch/i.test(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')), 'Listenbeschreibungen und README ohne „klassisch“');
    ok(fs.existsSync(path.join(ROOT, 'public', 'art', 'mode-aufzaehlen.jpg')) && !fs.existsSync(path.join(ROOT, 'public', 'art', 'mode-klassisch.jpg')), 'Motivbild der Modus-Kachel umbenannt');
    const cs = await room(2, {}); tx(cs[0], { t: 'set', k: 'mode', v: 'Klassisch' }); await sl(60);
    ok(cs[0].st.S.mode === 'Aufzaehlen', 'Standardmodus „Aufzählen“, die alte ID wird nicht mehr angenommen');
    cs.forEach(c => c.close());
  }

  section('„Aufzählen“: keine Punkte, kürzere Ø Antwortzeit gewinnt');
  {
    // P0 antwortet schnell, aber nur zweimal richtig und scheidet dann aus; P1 antwortet langsam (≈ 0,35 s), dafür öfter richtig
    const cs = await room(2, { mode: 'Aufzaehlen', cat: 'afrika', n: 0, ans: 'text' }), R = rmOf(cs);
    tx(cs[0], { t: 'start' }); await until(() => cs[0].st.ph === 'game' && cs[0].st.g.T && !cs[0].st.g.T.done, 8000);
    const names = DATA.byId.afrika.items.map(i => i.name.replace(/ \(auch:.*\)$/, ''));
    let k = 0, a = 0, last = null, maxAns = 0, ptsSeen = 0;
    for (let i = 0; i < 40 && cs[0].st.ph !== 'result'; i++) {
      await until(() => cs[0].st.ph === 'result' || (cs[0].st.g.T && !cs[0].st.g.T.done && cs[0].st.g.T.id !== last));
      if (cs[0].st.ph === 'result') break;
      const T = cs[0].st.g.T; last = T.id;
      if (T.pid === 0) { if (a < 2) { tx(cs[0], { t: 'ans', text: names[k++] }); a++; } else tx(cs[0], { t: 'ans', text: 'Atlantis' }); }
      else { await sl(350); tx(cs[1], { t: 'ans', text: names[k++] }); }
      await until(() => cs[0].st.ph === 'result' || (cs[0].st.g.T && cs[0].st.g.T.id === T.id && cs[0].st.g.T.done));
      if (cs[0].st.g) { ptsSeen += cs[0].st.g.pl.reduce((s, p) => s + p.pts, 0); maxAns = Math.max(maxAns, ...cs[0].st.g.pl.map(p => p.n)); }
      if (cs[0].st.g && cs[0].st.g.T && cs[0].st.g.T.msg && T.pid === 1 && cs[0].st.g.T.cls === 'ok') ok(/· \d+,\d s$/.test(cs[0].st.g.T.msg) && !/Punkt/.test(cs[0].st.g.T.msg), 'Rückmeldung zeigt die Antwortzeit statt Punkte: ' + cs[0].st.g.T.msg) || 0;
    }
    await until(() => cs[0].st.ph === 'result', 8000);
    const r = cs[0].st.g.res, p0 = r.rk.find(x => x.id === 0), p1 = r.rk.find(x => x.id === 1);
    ok(ptsSeen === 0 && r.rk.every(x => x.pts === 0), 'Während der Partie und im Ergebnis keine Punkte');
    ok(p0.n === 2 && p1.n >= 3 && p0.avg < p1.avg, `P0: ${p0.n} richtig, Ø ${p0.avg.toFixed(2)} s · P1: ${p1.n} richtig, Ø ${p1.avg.toFixed(2)} s`);
    ok(r.win.length === 1 && r.win[0] === 0 && r.rk[0].id === 0 && r.tb && r.tb.by === 'avg', 'Die niedrigere Ø Antwortzeit gewinnt – auch mit weniger richtigen Antworten');
    const G = R.G, avg = p => G.pl[p].times.reduce((s, t) => s + t, 0) / G.pl[p].times.length;
    ok(Math.abs(avg(0) - p0.avg) < 1e-9 && Math.abs(avg(1) - p1.avg) < 1e-9 && JSON.stringify(cs[0].st.g.res.rk) === JSON.stringify(cs[1].st.g.res.rk), 'Ø Zeit serverseitig aus den richtigen Antworten berechnet, bei beiden Spielern identisch');
    cs.forEach(c => c.close());
  }
  {
    // ohne richtige Antwort: dahinter; beide ohne: Unentschieden
    const cs = await room(2, { mode: 'Aufzaehlen', cat: 'afrika', n: 0, ans: 'text' });
    tx(cs[0], { t: 'start' }); let last = null;
    for (let i = 0; i < 12 && cs[0].st.ph !== 'result'; i++) {
      await until(() => cs[0].st.ph === 'result' || (cs[0].st.ph === 'game' && cs[0].st.g.T && !cs[0].st.g.T.done && cs[0].st.g.T.id !== last), 8000);
      if (cs[0].st.ph === 'result') break; const T = cs[0].st.g.T; last = T.id; tx(cs[T.pid], { t: 'ans', text: 'Atlantis' });
    }
    await until(() => cs[0].st.ph === 'result', 8000);
    ok(cs[0].st.g.res.draw && cs[0].st.g.res.win.length === 2, 'Niemand richtig: Unentschieden');
    cs.forEach(c => c.close());
  }

  section('„Zuordnen“ (seit v8.1 eigener Modus): Spiellogik');
  {
    const L = DATA.byId.bevoelkerung, scope = ZU.scope(L, 20);
    const r = { code: 'K', pl: [0, 1, 2].map(i => ({ id: i, name: 'P' + i, av: i, on: true })), S: { ordn: 20, zn: 20 }, phase: 'lobby', M: { wins: {}, games: [], used: [] } };
    ZK.newGame(r, L, scope); await until(() => r.K.cur);
    const c = r.K.cur, v0 = ZK.view(r, 0), v1 = ZK.view(r, 1);
    ok(v0.opts.length === 20 && JSON.stringify(v0.opts) === JSON.stringify(v1.opts) && JSON.stringify(v0.cur.slots) === JSON.stringify(v1.cur.slots) && c.slots.length === 5, 'Alle sehen dieselbe vollständige Auswahlliste (20) und dieselben 5 Plätze');
    const js = JSON.stringify(v0);
    ok(!/"sol"|"v":/.test(js) && v0.opts.every(o => o.r === undefined), 'Vor der Auflösung weder Lösung noch Werte in der Ansicht');
    const idx = c.slots.map(s => s.sol); // richtiger Eintrag je Platz
    ZK.handle(r, r.pl[0], { t: 'kput', slot: 0, item: idx[1] }); ZK.handle(r, r.pl[0], { t: 'kput', slot: 1, item: idx[0] });
    ok(ZK.view(r, 0).cur.mine.slice(0, 2).join() === [idx[1], idx[0]].join(), 'Eintrag auf einen Platz legen');
    ZK.handle(r, r.pl[0], { t: 'kput', slot: 0, item: idx[0] });
    ok(ZK.view(r, 0).cur.mine.slice(0, 2).join() === [idx[0], idx[1]].join(), 'Eintrag auf belegten Platz: beide tauschen');
    ZK.handle(r, r.pl[0], { t: 'kput', slot: 1, item: null }); ok(ZK.view(r, 0).cur.mine[1] === null, 'Platz leeren');
    ZK.handle(r, r.pl[0], { t: 'kdone' }); ok(!ZK.view(r, 1).cur.done.length, '„Fertig“ erst mit allen Plätzen belegt');
    idx.forEach((it, s) => ZK.handle(r, r.pl[0], { t: 'kput', slot: s, item: it }));
    const rev = idx.slice().reverse(); rev.forEach((it, s) => ZK.handle(r, r.pl[1], { t: 'kput', slot: s, item: it }));
    [idx[1], idx[0], ...idx.slice(2)].forEach((it, s) => ZK.handle(r, r.pl[2], { t: 'kput', slot: s, item: it }));
    ok(ZK.view(r, 0).cur.prog[1] === 5 && JSON.stringify(ZK.view(r, 0).cur.mine) === JSON.stringify(idx) && JSON.stringify(ZK.view(r, 1).cur.mine) === JSON.stringify(rev), 'Jeder ordnet für sich; andere sehen nur den Fortschritt');
    ZK.handle(r, r.pl[0], { t: 'kdone' }); ZK.handle(r, r.pl[0], { t: 'kput', slot: 0, item: idx[4] });
    ok(ZK.view(r, 1).cur.done.join() === '0' && ZK.view(r, 0).cur.mine[0] === idx[0] && c.ph === 'place', 'Nach „Fertig“ gesperrt; Runde läuft, bis alle fertig sind');
    ZK.handle(r, r.pl[1], { t: 'kdone' }); ZK.handle(r, r.pl[2], { t: 'kdone' });
    const rv = ZK.view(r, 0).cur;
    ok(c.ph === 'reveal' && rv.res.sol.length === 5 && rv.res.sol.every(s => s.v != null), 'Alle fertig → Auflösung mit Lösung und Werten');
    const expRev = rev.filter((it, s) => r.K.opts[it].rank === c.slots[s].rank).length;
    ok(r.K.pts[0] === 5 && r.K.pts[1] === expRev && r.K.pts[2] === 3, 'Je richtiger Platz +1 (5 / umgekehrt ' + expRev + ' / zwei vertauscht 3)');
    ok(rv.res.mine.slots.every(x => x === true) && ZK.view(r, 2).cur.res.mine.slots.slice(0, 2).join() === 'false,false', 'Eigene Auflösung je Platz ✓/✗');
    ok(ZK.view(r, 0).opts.filter(o => o.r != null).length === 5, 'Die 5 aufgelösten Einträge stehen mit Platz in der Auswahlliste');
    [0, 1].forEach(i => ZK.handle(r, r.pl[i], { t: 'ready' })); ok(r.K.cur === c, 'Noch nicht alle bereit');
    ZK.handle(r, r.pl[2], { t: 'ready' }); ok(r.K.cur.n === 2 && r.K.cur.ph === 'place' && !r.K.cur.slots.some(s => c.slots.some(x => x.sol === s.sol)), 'Nächste Runde mit anderen Plätzen');
    // Runde 2 läuft ab: wer nichts abgibt, bekommt nichts
    ZK.handle(r, r.pl[0], { t: 'kput', slot: 0, item: r.K.cur.slots[0].sol });
    await until(() => r.K.cur.ph === 'reveal', 3000);
    ok(r.K.cur.ph === 'reveal' && r.K.pts[0] === 6 && r.K.pts[2] === 3, 'Zeit abgelaufen (60 s, skaliert): Auflösung, nur richtig belegte Plätze zählen');
    for (let k = 3; k <= 4; k++) {
      await until(() => r.K.cur.n === k && r.K.cur.ph === 'place', 2000);
      const cc = r.K.cur; cc.slots.forEach((sl2, s) => ZK.handle(r, r.pl[2], { t: 'kput', slot: s, item: sl2.sol }));
      [0, 1].forEach(i => { const free = r.K.opts.map((_, j) => j).filter(j => r.K.solved[j] == null); cc.slots.forEach((_, s) => ZK.handle(r, r.pl[i], { t: 'kput', slot: s, item: free[s] })); });
      [0, 1, 2].forEach(i => ZK.handle(r, r.pl[i], { t: 'kdone' }));
      await until(() => r.K.cur.ph === 'reveal'); [0, 1, 2].forEach(i => ZK.handle(r, r.pl[i], { t: 'ready' }));
    }
    await until(() => r.phase === 'result', 3000);
    ok(r.phase === 'result' && r.K.res.rounds === 4 && r.K.res.max === 20, 'Nach 4 Runden (Top 20, je 5 Plätze): Endstand');
    ok(r.K.res.rk[0].pts >= r.K.res.rk[1].pts, `Meiste Punkte vorn (${r.K.res.rk.map(x => 'P' + x.id + '=' + x.pts).join(', ')})`);
    ZK.stop(r);
  }

  section('„Zuordnen“ mit zwei Spielern über WebSocket');
  {
    const cs = await room(2, { mode: 'Zuordnen', cat: 'bevoelkerung', zn: 20 }), [A, B] = cs, R = rmOf(cs);
    tx(A, { t: 'start' }); await until(() => A.st.ph === 'rules'); ok(A.st.R.mode === 'Zuordnen' && /Top 20 · 4 Runden/.test(A.st.R.list.lbl), 'Modus-Kachel nennt Liste und Umfang: ' + A.st.R.list.lbl);
    await until(() => [A, B].every(w => w.st.ph === 'rank' && w.st.k && w.st.k.cur), 8000);
    ok(JSON.stringify(A.st.k.opts) === JSON.stringify(B.st.k.opts) && JSON.stringify(A.st.k.cur.slots) === JSON.stringify(B.st.k.cur.slots), 'Beide sehen dieselbe Auswahlliste und dieselben Plätze');
    const c = R.K.cur, idx = c.slots.map(s => s.sol), alt = R.K.opts.map((_, j) => j).filter(j => !idx.includes(j)).slice(0, 5);
    idx.forEach((it, s) => tx(A, { t: 'kput', slot: s, item: it })); alt.forEach((it, s) => tx(B, { t: 'kput', slot: s, item: it }));
    await until(() => B.st.k.cur.prog[0] === 5 && A.st.k.cur.prog[1] === 5);
    ok(B.st.k.cur.prog[0] === 5 && JSON.stringify(B.st.k.cur.mine) === JSON.stringify(alt), 'Fortschritt synchron, Zuordnung bleibt privat');
    tx(A, { t: 'kdone' }); await until(() => B.st.k.cur.done.includes(0));
    ok(B.st.k.cur.ph === 'place', 'Einer fertig: Runde läuft weiter');
    tx(B, { t: 'kdone' }); await until(() => A.st.k.cur.ph === 'reveal' && B.st.k.cur.ph === 'reveal');
    ok(A.st.k.pts[0] === 5 && B.st.k.pts[0] === 5 && B.st.k.pts[1] === 0 && A.st.k.cur.res.sol.length === 5, 'Auflösung und Punkte bei beiden gleich');
    tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
    tx(A, { t: 'set', k: 'mode', v: 'Reihenfolge' }); await until(() => A.st.S.mode === 'Reihenfolge');
    tx(A, { t: 'start' }); await until(() => A.st.ph === 'rules', 8000); [A, B].forEach(w => tx(w, { t: 'rready' }));
    await until(() => A.st.ph === 'reihe' && A.st.e, 8000);
    ok(A.st.ph === 'reihe' && A.st.e.chain.length === 1 && A.st.e.mode === 'Reihenfolge' && !A.st.k, '„Reihenfolge“ startet als eigene Einordnen-Runde (seit v8.2), nicht als Zuordnen');
    cs.forEach(w => w.close());
  }

  section('Duell mit Glücksrad und „Zuordnen“: Spielsieger bekommt den Punktwert von Spiel 1 (1 Punkt)');
  {
    const DUEL = require('../lib/duel.js'), spin0 = DUEL.spin; DUEL.spin = () => 0; // Glücksrad landet auf dem ersten Modus (Zuordnen)
    const cs = await room(2, { dm: ['Zuordnen', 'Laenderraten'], dw: 'rad', zn: 10, maxd: 2, cat: 'rand' }), [A, B] = cs, R = rmOf(cs);
    tx(A, { t: 'start' }); await until(() => R.phase === 'wheel' && R.W.stage === 'veto', 8000); cs.forEach(w => tx(w, { t: 'veto', v: false }));
    await until(() => R.phase === 'rules', 8000); cs.forEach(w => tx(w, { t: 'rready' }));
    await until(() => R.phase === 'rank' && R.K && R.K.cur, 8000);
    ok(R.phase === 'rank' && R.S.mode === 'Zuordnen', 'Glücksrad-Runde startet „Zuordnen“');
    for (let k = 0; k < R.K.rounds; k++) {
      await until(() => R.K.cur && R.K.cur.ph === 'place' && R.K.cur.n === k + 1, 4000);
      const c = R.K.cur, idx = c.slots.map(s => s.sol), free = R.K.opts.map((_, j) => j).filter(j => R.K.solved[j] == null && !idx.includes(j));
      idx.forEach((it, s2) => tx(B, { t: 'kput', slot: s2, item: it }));
      c.slots.forEach((_, s2) => tx(A, { t: 'kput', slot: s2, item: free[s2] != null ? free[s2] : idx[(s2 + 1) % idx.length] }));
      await until(() => Object.values(c.asg).every(a => a.every(x => x != null)));
      cs.forEach(w => tx(w, { t: 'kdone' })); await until(() => c.ph === 'reveal'); cs.forEach(w => tx(w, { t: 'ready' }));
    }
    await until(() => R.phase === 'result' && R.P && R.P.last && A.st.P && A.st.P.pts[1] === 1, 6000);
    ok(R.P.last.to === 1 && R.P.pts[1] === 1 && R.P.pts[0] === 0 && A.st.P && A.st.P.pts[1] === 1, 'Sieger des Spiels (B, alle richtig) bekommt 1 Punkt – bei beiden angezeigt');
    DUEL.spin = spin0; cs.forEach(w => w.close());
  }

  section('Tipps und Joker vollständig entfernt');
  {
    const server = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'), flg = fs.readFileSync(path.join(ROOT, 'lib', 'flaggame.js'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
    ok(!/giveTip|joker|Joker|S\.tips|ftip|fztip|TIPS/.test(server + flg), 'Server ohne Tipp-/Joker-Logik');
    ok(!/joker|Joker|ftip|fztip|myTips|Tipp nach|💡/.test(html), 'Client ohne Tipp-/Joker-Knöpfe und -Anzeigen');
    ok(!fs.existsSync(path.join(ROOT, 'data', 'tips.json')) && !fs.existsSync(path.join(ROOT, 'tools', 'build-tips.js')), 'Flaggen-Tippdatenbank und ihr Bauskript entfernt');
    const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lists.json'), 'utf8'));
    ok(D.lists.every(L => L.items.every(it => it.h === undefined && it.j === undefined)), 'Listen ohne Tipp-/Joker-Hinweise (lists.json ' + Math.round(fs.statSync(path.join(ROOT, 'data', 'lists.json')).size / 1024) + ' KB)');
  }

  console.log(fail ? `\n${fail} von ${n} Prüfungen FEHLGESCHLAGEN` : `\nALLES OK (${n} Prüfungen)`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
