// Abstimmung (4 Vorschläge, Schwierigkeit, Gleichverteilung, Gleichstand), Kartenmodus,
// Kombinationsfilter.  node test/modes.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004'; // Regeln-Bildschirm vor jedem Spiel: 0,12 s
process.env.D20_FAST = '1'; process.env.D20_TURN_SECS = '20';
const { srv, DATA, voteOptions, eligible, rooms, playable, _test, RF } = require('../server.js');
const WebSocket = require('ws');
const fs = require('fs'), path = require('path');
const PORT = 3296;
let fail = 0, pass = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const sl = ms => new Promise(r => setTimeout(r, ms));
const client = () => new Promise(res => {
  const w = new WebSocket('ws://localhost:' + PORT); w.raw = [];
  w.on('message', d => { const m = JSON.parse(d); w.raw.push(String(d)); if (w.raw.length > 50) w.raw.shift(); if (m.t === 'st') w.st = m; if (m.t === 'err') w.err = m.m; });
  w.on('open', () => res(w));
});
const tx = (w, o) => w.send(JSON.stringify(o));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(5); } return false; };
async function room(n, settings = {}) {
  const cs = [];
  for (let i = 0; i < n; i++) cs.push(await client());
  tx(cs[0], { t: 'create', name: 'P0', av: 0, S: { dm: ['Aufzaehlen'] } }); await until(() => cs[0].st);
  for (let i = 1; i < n; i++) { tx(cs[i], { t: 'join', code: cs[0].st.code, name: 'P' + i, av: i }); await until(() => cs[i].st); }
  await set(cs[0], settings);
  return cs;
}
async function set(A, settings) {
  for (const [k, v] of Object.entries(settings)) tx(A, { t: 'set', k, v });
  await until(() => Object.entries(settings).every(([k, v]) => A.st.S[k] === v));
}
const turn = async (A, lastId) => { await until(() => A.st.ph === 'result' || (A.st.ph === 'game' && A.st.g.T && !A.st.g.T.done && A.st.g.T.id !== lastId)); return A.st.g && A.st.g.T; };
const done = async (A, id) => until(() => A.st.ph === 'result' || (A.st.g.T && A.st.g.T.id === id && A.st.g.T.done));
const byId = id => DATA.byId[id];
// Mehrere Partien hintereinander (Rotation läuft über „Nochmal“ weiter), jede durch Fehlantworten beendet
async function rotate(cs, n) {
  const out = [];
  tx(cs[0], { t: 'start' });
  for (let i = 0; i < n; i++) {
    await until(() => cs[0].st.ph === 'game' && cs[0].st.g.T);
    out.push(cs[0].st.g.mode);
    let id = null;
    while (cs[0].st.ph !== 'result') {
      const T = await turn(cs[0], id); if (cs[0].st.ph === 'result') break; id = T.id;
      tx(cs[T.pid], { t: 'ans', text: 'qqqq', pos: 0 }); await done(cs[0], id);
    }
    tx(cs[0], { t: i < n - 1 ? 'next' : 'tolobby' }); await until(() => cs[0].st.ph !== 'result');
  }
  await until(() => cs[0].st.ph === 'lobby');
  return out;
}
const fake = S => ({ S: Object.assign({ maxd: 2, ans: 'text', mode: 'Aufzaehlen', ordn: 8 }, S), M: { used: [], lastList: null } });

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  // ---------- 1. Vorschläge: vier, Schwierigkeit, Gleichverteilung ----------
  for (const maxd of [0, 1, 2]) {
    const r = fake({ maxd }), el = eligible(r.S), cnt = {};
    let bad = 0, dup = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const o = voteOptions(r);
      if (o.length !== 4) bad++;
      if (new Set(o).size !== o.length) dup++;
      o.forEach(id => { cnt[id] = (cnt[id] || 0) + 1; if (byId(id).d > maxd) bad++; });
    }
    const exp = N * 4 / el.length, vals = el.map(l => cnt[l.id] || 0), mn = Math.min(...vals), mx = Math.max(...vals);
    ok(!bad && !dup, `maxd ${maxd}: immer 4 verschiedene Vorschläge, keiner schwerer als erlaubt (${el.length} Listen im Pool)`);
    ok(mn > exp * 0.85 && mx < exp * 1.15, `maxd ${maxd}: gleichverteilt – je Liste ${mn}…${mx} Mal, erwartet ≈${Math.round(exp)}`);
  }
  {
    const r = fake({}); r.M.lastList = 'bevoelkerung';
    let seen = false; for (let i = 0; i < 3000; i++) if (voteOptions(r).includes('bevoelkerung')) seen = true;
    ok(!seen, 'Zuletzt gespielte Liste wird nie vorgeschlagen');
  }
  // Kombinationsfilter
  const cases = [
    [{ ans: 'map' }, l => l.map, 'Kartenmodus → nur Kartenlisten'],
    [{ mode: 'Reihenfolge', ordn: 8 }, l => l.type === 'rank' && RF.enough(l, 8), 'Reihenfolge → nur Ranglisten mit klar unterscheidbaren Werten'],
    [{ ans: 'map', mode: 'Aufzaehlen' }, l => l.map && l.alle, 'Karte + „Weißt du sie alle?“ → nur Kartenlisten mit fester Anzahl'],
  ];
  for (const [S, f, msg] of cases) for (const maxd of [0, 2]) {
    const r = fake(Object.assign({ maxd }, S)), el = eligible(r.S), exp = DATA.lists.filter(l => l.d <= maxd && f(l));
    let okAll = true; for (let i = 0; i < 500; i++) { const o = voteOptions(r); if (o.length !== Math.min(4, exp.length) || o.some(id => !f(byId(id)) || byId(id).d > maxd)) okAll = false; }
    ok(okAll && el.length === exp.length, `${msg} (maxd ${maxd}: ${exp.length} Listen, ${Math.min(4, exp.length)} Vorschläge)`);
  }

  // ---------- 2. Abstimmung: 4 Spieler 1:1:1:1, weniger als 4 Vorschläge ----------
  {
    const cs = await room(4, { cat: 'vote' });
    const wins = new Set();
    tx(cs[0], { t: 'start' });
    for (let k = 0; k < 6; k++) {
      await until(() => cs.every(c => c.st.ph === 'vote' && c.st.V && !c.st.V.res));
      const o = cs[0].st.V.opts;
      ok(o.length === 4 && cs.every(c => JSON.stringify(c.st.V.opts) === JSON.stringify(o)), `4 Spieler R${k + 1}: alle sehen dieselben 4 Vorschläge`);
      cs.forEach((c, i) => tx(c, { t: 'vote', id: o[i] }));
      await until(() => cs.every(c => c.st.V && c.st.V.res));
      const res = cs[0].st.V.res;
      ok(res.tie && o.includes(res.win) && o.every(id => res.tally[id] === 1) && cs.every(c => c.st.V.res.win === res.win), `4 Spieler R${k + 1}: 1:1:1:1 → Los entscheidet (${res.win}), für alle gleich`);
      wins.add(o.indexOf(res.win));
      await until(() => cs[0].st.ph === 'game');
      tx(cs[0], { t: 'tolobby' }); await until(() => cs[0].st.ph === 'lobby'); tx(cs[0], { t: 'start' });
    }
    ok(wins.size > 1, `Losentscheid trifft verschiedene Positionen (${[...wins].join(',')})`);
    await until(() => cs[0].st.ph === 'vote'); tx(cs[0], { t: 'tolobby' }); await until(() => cs[0].st.ph === 'lobby');
    cs.forEach(c => c.close());
  }

  // ---------- 3. Lobby blockiert unpassende feste Liste ----------
  {
    const cs = await room(2, { cat: 'us50', ans: 'map' });
    ok(/nur mit Texteingabe/.test(cs[0].st.warn || ''), 'Lobby warnt: US-Bundesstaaten nicht im Kartenmodus');
    tx(cs[0], { t: 'start' }); await until(() => cs[0].err); await sl(50);
    ok(cs[0].st.ph === 'lobby' && /nur mit Texteingabe/.test(cs[0].err), 'Start blockiert: ' + cs[0].err);
    cs[0].err = null;
    await set(cs[0], { cat: 'afrika', ans: 'text', mode: 'Reihenfolge' });
    tx(cs[0], { t: 'start' }); await until(() => cs[0].err); await sl(50);
    ok(cs[0].st.ph === 'lobby' && /nur für Ranglisten/.test(cs[0].err), 'Start blockiert: Reihenfolge mit Mengenliste');
    cs[0].err = null;
    await set(cs[0], { cat: 'inseln', ans: 'map', mode: 'Aufzaehlen' });
    ok(!!cs[0].st.warn, 'Inseln: im Kartenmodus gesperrt');
    await set(cs[0], { cat: 'afrika' });
    ok(/geschlossen in einer Region/.test(cs[0].st.warn || ''), 'Staaten Afrikas: im Kartenmodus gesperrt (geschlossene Region)');
    await set(cs[0], { cat: 'euro' });
    ok(!cs[0].st.warn, 'Euro-Staaten: im Kartenmodus erlaubt');
    // Einzelspiel: der gewählte Modus bleibt über mehrere Partien
    await set(cs[0], { ans: 'text', cat: 'afrika', mode: 'Aufzaehlen', n: 10 });
    const modes = await rotate(cs, 3);
    ok(modes.every(m => m === 'Aufzaehlen'), 'Folgepartien behalten den Modus: ' + modes.join(', '));
    cs.forEach(c => c.close());
  }

  // ---------- 4. Kartenmodus ----------
  {
    const cs = await room(2, { cat: 'opec', ans: 'map', n: 10, mode: 'Aufzaehlen' });
    const [A, B] = cs;
    tx(A, { t: 'start' }); let T = await turn(A, null);
    const leak = () => { const L = byId('opec'), found = new Set(A.st.g.placed.map(x => x.k)); const s = A.raw.join(''); return L.items.filter(it => !found.has(it.key) && it.key !== 'DEU' && s.includes('"' + it.key + '"')).map(i => i.key); };
    tx(cs[T.pid], { t: 'ans', text: 'Nigeria', pos: 0 }); await sl(80);
    ok(!A.st.g.T.done, 'Kartenmodus: Texteingabe wird ignoriert');
    tx(cs[T.pid], { t: 'pick', key: 'ZZZ' }); await sl(80);
    ok(!A.st.g.T.done && A.st.g.pl[T.pid].lives === 3, 'Unbekannter Schlüssel wird ignoriert, kein Leben verloren');
    tx(cs[1 - T.pid], { t: 'pick', key: 'NGA' }); await sl(80);
    ok(!A.st.g.T.done, 'Spieler, der nicht dran ist, kann nicht einloggen');
    tx(cs[T.pid], { t: 'pick', key: 'NGA' }); await done(A, T.id);
    const ngPt = byId('opec').items.find(i => i.key === 'NGA').pt;
    ok(A.st.g.T.cls === 'ok' && A.st.g.placed.some(x => x.k === 'NGA' && x.n === 'Nigeria') && B.st.g.placed.some(x => x.k === 'NGA'), 'Nigeria per Karte → richtig, für beide eingefärbt');
    ok(ngPt >= 1 && A.st.g.pl[T.pid].pts === 0 && A.st.g.pl[T.pid].n === 1 && /· \d+,\d s$/.test(A.st.g.T.msg), `Aufzählen: Nigeria bringt keine Punkte, Meldung zeigt die Antwortzeit („${A.st.g.T.msg}“)`);
    T = await turn(A, T.id);
    tx(cs[T.pid], { t: 'pick', key: 'DEU' }); await done(A, T.id);
    ok(A.st.g.T.cls === 'bad' && A.st.g.T.bad === 'DEU' && /Deutschland/.test(A.st.g.T.msg) && A.st.g.pl[T.pid].lives === 2, 'Deutschland in der OPEC → falsch, Leben weg, Fläche blinkt rot');
    T = await turn(A, T.id);
    tx(cs[T.pid], { t: 'pick', key: 'NGA' }); await done(A, T.id);
    ok(/schon genannt/.test(A.st.g.T.msg), 'Nigeria erneut → doppelt');
    ok(leak().length === 0, 'Kein offener Eintrag gelangt vorab zum Client');
    await until(() => A.st.ph === 'game' && !A.st.g.T.done);
    tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
    // Rangliste per Karte: Rang wird angezeigt
    await set(A, { cat: 'bevoelkerung' }); tx(A, { t: 'start' }); T = await turn(A, null);
    tx(cs[T.pid], { t: 'pick', key: 'JPN' }); await done(A, T.id);
    ok(A.st.g.placed[0].r === 12 && /Platz 12/.test(A.st.g.T.msg), 'Rangliste per Karte: Japan → Platz 12');
    cs.forEach(c => c.close());
  }
  // Jede Kartenliste ist vollständig auf dem Globus auswählbar
  {
    const W = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'vendor', 'world.json'), 'utf8'));
    const geo = new Set(W.objects.countries.geometries.filter(g => g.properties.s).map(g => g.id)), mk = new Set(W.markers.map(m => m.k));
    const maps = DATA.lists.filter(l => l.map), miss = [];
    for (const L of maps) for (const it of L.items) if (!geo.has(it.key) && !mk.has(it.key)) miss.push(L.id + ':' + it.key);
    ok(!miss.length, `${maps.length} Kartenlisten: jeder Eintrag hat Fläche oder Klickpunkt${miss.length ? ' – fehlt: ' + miss.join(', ') : ''}`);
    const noMap = DATA.lists.filter(l => !l.map).map(l => l.id);
    ok(['us50', 'kantone', 'weltmeister', 'inseln', 'achttausender', 'usstaaten'].every(id => !byId(id) || noMap.includes(id)), 'Städte, Berge, Inseln, Kantone, US-Staaten, WM-Sieger: keine Kartenlisten');
  }

  // ---------- 5. Reihenfolge: seit v8.2 Zug-Runden mit einem aktiven Spieler, geprüft in test/v82.test.js ----------
  // ---------- 6. Punkte nach Schwierigkeit ----------
  for (const L of DATA.lists) {
    const c = [0, 0, 0, 0]; L.items.forEach(i => c[i.pt]++);
    const okRange = L.items.every(i => [1, 2, 3].includes(i.pt));
    const spread = L.pts === 'einheitlich' ? c[2] === L.count : c[1] > 0 && c[3] > 0 && Math.max(c[1], c[2], c[3]) <= Math.ceil(L.count / 3) + Math.ceil(L.count / 6);
    if (!okRange || !spread) ok(false, `${L.id}: Punkteverteilung ${c.slice(1).join('/')}`);
  }
  ok(true, 'Alle Listen: Punkte 1–3, jede Stufe ungefähr ein Drittel (ohne Daten einheitlich 2)');
  for (const id of ['bevoelkerung', 'flaeche', 'achttausender', 'bip', 'inseln']) {
    const L = byId(id), top = L.items.find(i => i.rank === 1), last = L.items.reduce((a, b) => b.rank > a.rank ? b : a);
    const avgTop = L.items.filter(i => i.rank <= L.count / 3).reduce((s, i) => s + i.pt, 0) / L.items.filter(i => i.rank <= L.count / 3).length;
    const avgLow = L.items.filter(i => i.rank > 2 * L.count / 3).reduce((s, i) => s + i.pt, 0) / L.items.filter(i => i.rank > 2 * L.count / 3).length;
    ok(top.pt === 1 && last.pt === 3 && avgTop < avgLow, `${id}: Platz 1 (${top.name}) = ${top.pt}, letzter Platz (${last.name}) = ${last.pt}, Ø oberes Drittel ${avgTop.toFixed(1)} < unteres ${avgLow.toFixed(1)}`);
  }
  {
    const L = byId('nato'), p = n => L.items.find(i => i.name.startsWith(n)).pt;
    ok(p('Deutschland') < p('Montenegro') && p('Vereinigte Staaten') < p('Nordmazedonien'), `NATO: Deutschland ${p('Deutschland')}, USA ${p('Vereinigte Staaten')} < Montenegro ${p('Montenegro')}, Nordmazedonien ${p('Nordmazedonien')}`);
  }
  // ---------- 8. Aufzählen: nur die Durchschnittszeit zählt ----------
  {
    const cs = await room(2, { cat: 'sowjet', ans: 'text', mode: 'Aufzaehlen' }), [A] = cs;
    const run = async (setup) => {
      tx(A, { t: 'start' }); await until(() => A.st.ph === 'game' && A.st.g.T);
      const r = rooms.get(A.st.code), G = r.G; setup(G); _test.finish(r);
      await until(() => A.st.ph === 'result'); const res = A.st.g.res;
      tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby'); return res;
    };
    let res = await run(G => { Object.assign(G.pl[0], { lives: 3, times: [4, 6, 5, 5] }); Object.assign(G.pl[1], { lives: 0, times: [3] }); });
    ok(!res.draw && res.win[0] === 1 && res.tb.by === 'avg', 'Aufzählen: kürzere Ø Zeit gewinnt – mehr richtige Antworten und Leben zählen nicht');
    res = await run(G => { Object.assign(G.pl[0], { times: [5, 5] }); Object.assign(G.pl[1], { times: [4, 6] }); });
    ok(res.draw && res.tb.by === 'avg' && res.tb.draw, 'Aufzählen: exakt gleiche Ø Zeit = Unentschieden');
    res = await run(G => { Object.assign(G.pl[0], { times: [] }); Object.assign(G.pl[1], { times: [19] }); });
    ok(res.win[0] === 1, 'Aufzählen: ohne richtige Antwort dahinter');
    cs.forEach(c => c.close());
  }

  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
