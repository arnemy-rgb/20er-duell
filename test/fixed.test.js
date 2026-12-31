// Durchspieltest: jede begrenzte Liste wird vollständig gespielt, die Rundengröße ändert ihren Umfang nicht.
// Mengenlisten über 70 Einträge sind für „Weißt du sie alle?“ zu groß und starten nicht.  node test/fixed.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004'; // Regeln-Bildschirm vor jedem Spiel: 0,12 s
process.env.D20_FAST = '1'; process.env.D20_TURN_SECS = '20';
const { srv, DATA } = require('../server.js');
const WebSocket = require('ws');
const PORT = 3297;
let fail = 0, pass = 0;
const ok = (c, m) => { c ? pass++ : fail++; if (!c || process.env.VERBOSE) console.log((c ? 'OK   ' : 'FAIL ') + m); };
const sl = ms => new Promise(r => setTimeout(r, ms));
const client = () => new Promise(res => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; }); w.on('open', () => res(w)); });
const tx = (w, o) => w.send(JSON.stringify(o));
const until = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(5); } return false; };
const MODES = ['Aufzaehlen'];
// Antwort mit kleiner Variation: mal Name, mal Alias, mal Kleinschreibung
const variant = (it, i) => i % 3 === 1 && it.al[1] ? it.al[1] : i % 3 === 2 ? it.name.replace(/ \(auch:.*\)$/, '').toLowerCase() : it.name.replace(/ \(auch:.*\)$/, '');

async function start(A, id, n, mode) {
  tx(A, { t: 'set', k: 'cat', v: id }); tx(A, { t: 'set', k: 'n', v: n }); tx(A, { t: 'set', k: 'mode', v: mode });
  await until(() => A.st.S.cat === id && A.st.S.n === n && A.st.S.mode === mode);
  tx(A, { t: 'start' });
  await until(() => A.st.ph === 'game' && A.st.g && A.st.g.cat.id === id && A.st.g.T && !A.st.g.T.done);
}
// Gespielter Umfang: lange Ranglisten nur ihre Top-Plätze (die Datenbank bleibt vollständig), sonst alle Einträge
const scope = L => L.top ? L.items.filter(i => i.rank <= L.top) : L.items;
async function toLobby(A) { tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby'); }

(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const A = await client(), B = await client();
  tx(A, { t: 'create', name: 'A', av: 0, S: { dm: ['Aufzaehlen'] } }); await until(() => A.st);
  tx(B, { t: 'join', code: A.st.code, name: 'B', av: 1 }); await until(() => B.st && A.st.pl.length === 2);
  const fixed = DATA.lists.filter(l => l.fixed), open = DATA.lists.filter(l => !l.fixed);
  console.log(`${fixed.length} begrenzte Listen, ${open.length} offene Listen`);

  // 1. Rundengröße darf den Umfang begrenzter Listen nie verändern
  for (const L of fixed) for (const n of [10, 15, 30]) {
    await start(A, L.id, n, 'Aufzaehlen');
    const g = A.st.g;
    const exp = scope(L).length;
    ok(g.size === exp && g.total === exp, `${L.id}: Rundengröße ${n} → Umfang ${g.size} (erwartet ${exp}${L.top ? ', Top ' + L.top + ' von ' + L.count : ''})`);
    await toLobby(A);
  }

  // 2. Jede begrenzte Liste komplett durchspielen
  let mi = 0;
  for (const L of fixed) {
    const mode = MODES[mi++ % MODES.length];
    await start(A, L.id, 10, mode);
    const cs = [A, B], names = scope(L).slice(), PTM = DATA.points.compute(L, names).map, N = names.length;
    let i = 0, early = false, lastId = null;
    while (i < names.length) {
      const ready = await until(() => { const s = A.st; return s.ph === 'result' || (s.ph === 'game' && s.g.T && !s.g.T.done && s.g.T.id !== lastId); });
      if (!ready) { ok(false, L.id + ': Zug kam nicht'); break; }
      if (A.st.ph === 'result') { early = true; break; }
      const T = A.st.g.T; lastId = T.id;
      tx(cs[T.pid], { t: 'ans', text: variant(names[i], i) });
      await until(() => A.st.ph === 'result' || (A.st.g.T && A.st.g.T.id === lastId && A.st.g.T.done));
      if (A.st.g.T && A.st.g.T.cls !== 'ok' && A.st.ph !== 'result') { ok(false, `${L.id}: „${variant(names[i], i)}“ wurde nicht erkannt (${A.st.g.T.msg})`); }
      i++;
      if (i < names.length && A.st.ph === 'result') { early = true; break; }
    }
    await until(() => A.st.ph === 'result');
    const r = A.st.g && A.st.g.res;
    ok(!early && r, `${L.id} (${mode}): endet erst nach dem letzten Eintrag`);
    if (r) {
      ok(A.st.g.placed.length === N, `${L.id}: ${A.st.g.placed.length} von ${N} gefunden`);
      ok(r.items.length === N && r.items.every(x => x.p != null), `${L.id}: Ergebnis zeigt alle ${N} Einträge als gefunden`);
      ok(r.rk.reduce((s, p) => s + p.n, 0) === N && r.rk.every(p => p.pts === 0 && p.tn === p.n && p.avg != null), `${L.id}: ${N} richtige Antworten, keine Punkte, Ø Zeit je Spieler aus den richtigen Antworten (Aufzählen)`);
      ok(JSON.stringify(A.st.g.placed) === JSON.stringify(B.st.g.placed), `${L.id}: beide Spieler sehen dieselbe Liste`);
    }
    await toLobby(A);
  }

  // 3. Große Mengenlisten (über 70 Einträge, z. B. alle 194 Hauptstädte): passen nicht zu „Weißt du sie alle?“ (dort werden
  //    seit v8.1 immer alle Einträge gesucht) und lassen sich nicht starten
  for (const L of open) {
    tx(A, { t: 'set', k: 'cat', v: L.id }); tx(A, { t: 'set', k: 'mode', v: 'Aufzaehlen' });
    await until(() => A.st.S.cat === L.id && A.st.S.mode === 'Aufzaehlen' && A.st.warn);
    tx(A, { t: 'start' }); await sl(60);
    ok(L.count > 70 && /Zu groß/.test(A.st.warn || '') && A.st.ph === 'lobby', `${L.id} (${L.count}): für „Weißt du sie alle?“ zu groß, Start abgewiesen`);
  }
  tx(A, { t: 'set', k: 'cat', v: 'vote' }); await until(() => A.st.S.cat === 'vote');
  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
