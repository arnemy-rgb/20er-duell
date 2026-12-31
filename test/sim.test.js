// Mehrspieler-Simulation gegen den echten Server.  node test/sim.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004'; // Regeln-Bildschirm vor jedem Spiel: 0,12 s
process.env.D20_TURN_SECS = '4'; // kurze Züge: Tipp nach 2 s
const { srv } = require('../server.js');
const WebSocket = require('ws');
const PORT = 3299;
let fail = 0, pass = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const sl = ms => new Promise(r => setTimeout(r, ms));
const client = () => new Promise(res => {
  const w = new WebSocket('ws://localhost:' + PORT);
  w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; if (m.t === 'err') w.err = m.m; });
  w.on('open', () => res(w));
});
const tx = (w, o) => w.send(JSON.stringify(o));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(30); } return false; };
async function room(n, settings = {}) {
  const cs = [];
  for (let i = 0; i < n; i++) cs.push(await client());
  tx(cs[0], { t: 'create', name: 'P0', av: 0, S: { dm: ['Aufzaehlen'] } }); await until(() => cs[0].st);
  for (let i = 1; i < n; i++) { tx(cs[i], { t: 'join', code: cs[0].st.code, name: 'P' + i, av: i }); await until(() => cs[i].st); }
  for (const [k, v] of Object.entries(settings)) tx(cs[0], { t: 'set', k, v });
  await sl(100);
  return cs;
}
const cur = cs => cs[cs[0].st.g.T.pid];
async function toGame(cs) { await until(() => cs[0].st.ph === 'game' && cs[0].st.g.T && !cs[0].st.g.T.done); }
async function loseAll(cs) { // alle antworten falsch, bis die Partie endet
  const seen = new Set();
  await until(() => {
    const s = cs[0].st; if (s.ph === 'result') return true;
    if (s.ph === 'game' && s.g.T && !s.g.T.done && !seen.has(s.g.T.id)) { seen.add(s.g.T.id); tx(cs[s.g.T.pid], { t: 'ans', text: 'qqqq' }); }
    return false;
  }, 30000);
}

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  // ---------- Abstimmung mit 2 Spielern über viele Runden ----------
  {
    const cs = await room(2, { cat: 'vote', n: 10 });
    tx(cs[0], { t: 'start' }); await until(() => cs[1].st.ph === 'vote');
    let last = null;
    for (let round = 1; round <= 8; round++) {
      await until(() => cs[0].st.ph === 'vote' && cs[1].st.ph === 'vote' && cs[0].st.V && !cs[0].st.V.res);
      const A = cs[0].st.V, B = cs[1].st.V;
      ok(JSON.stringify(A.opts) === JSON.stringify(B.opts) && new Set(A.opts).size === 4, `R${round}: beide sehen dieselben 4 Listen`);
      ok(!last || !A.opts.includes(last), `R${round}: zuletzt gespielte Liste nicht erneut vorgeschlagen`);
      const same = round % 2 === 0;
      tx(cs[0], { t: 'vote', id: A.opts[0] });
      await until(() => cs[0].st.V && cs[0].st.V.mine === A.opts[0]);
      tx(cs[0], { t: 'vote', id: A.opts[1] }); await until(() => cs[0].st.V.mine === A.opts[1]);
      ok(cs[0].st.V.mine === A.opts[1] && cs[0].st.ph === 'vote', `R${round}: Stimme änderbar, Runde wartet auf zweite Stimme`);
      tx(cs[0], { t: 'vote', id: A.opts[1] }); await until(() => cs[0].st.V.mine === null);
      ok(cs[0].st.V.mine === null && !cs[1].st.V.voted.includes(0), `R${round}: Stimme zurückgenommen`);
      tx(cs[0], { t: 'vote', id: A.opts[0] }); await until(() => cs[0].st.V.mine === A.opts[0] && cs[1].st.V.voted.includes(0));
      ok(cs[1].st.V.voted.includes(0) && cs[1].st.V.mine === null, `R${round}: Mitspieler sieht, dass abgestimmt wurde`);
      tx(cs[1], { t: 'vote', id: same ? A.opts[0] : A.opts[2] });
      await until(() => cs[0].st.V && cs[0].st.V.res && cs[1].st.V && cs[1].st.V.res);
      const r0 = cs[0].st.V.res, r1 = cs[1].st.V.res;
      ok(r0.win === r1.win, `R${round}: beide erhalten dasselbe Ergebnis (${r0.win})`);
      ok(same ? r0.win === A.opts[0] && !r0.tie : [A.opts[0], A.opts[2]].includes(r0.win) && r0.tie, `R${round}: ${same ? 'Einigkeit' : 'Gleichstand per Zufall'} korrekt entschieden`);
      await until(() => cs[0].st.ph === 'draw' || cs[0].st.ph === 'game');
      ok(cs[0].st.g.cat.id === r0.win, `R${round}: gespielt wird die Gewinnerliste`);
      last = r0.win;
      await toGame(cs); await loseAll(cs);
      tx(cs[0], { t: 'next' });
    }
    cs.forEach(c => c.close());
  }

  // ---------- Mehrheit mit 3 Spielern, Abbruch durch Verbindungsverlust ----------
  {
    const cs = await room(3, { cat: 'vote' });
    tx(cs[0], { t: 'start' }); await until(() => cs[2].st.ph === 'vote');
    const o = cs[0].st.V.opts;
    tx(cs[0], { t: 'vote', id: o[1] }); tx(cs[1], { t: 'vote', id: o[1] }); tx(cs[2], { t: 'vote', id: o[2] });
    await until(() => cs[2].st.V && cs[2].st.V.res);
    ok(cs[2].st.V.res.win === o[1] && !cs[2].st.V.res.tie && cs[2].st.V.res.tally[o[1]] === 2, '3 Spieler: Mehrheit 2:1 gewinnt');
    await toGame(cs); await loseAll(cs);
    tx(cs[0], { t: 'next' }); await until(() => cs[0].st.ph === 'vote' && !cs[0].st.V.res);
    const o2 = cs[0].st.V.opts;
    tx(cs[0], { t: 'vote', id: o2[0] }); tx(cs[1], { t: 'vote', id: o2[0] }); await sl(150);
    ok(cs[0].st.ph === 'vote' && !cs[0].st.V.res, '3 Spieler: wartet auf dritte Stimme');
    cs[2].close();
    await until(() => cs[0].st.V && cs[0].st.V.res);
    ok(cs[0].st.V.res && cs[0].st.V.res.win === o2[0], 'Abstimmung schließt, wenn ein Nicht-Wähler die Verbindung verliert');
    cs.slice(0, 2).forEach(c => c.close());
  }

  // ---------- Eintragsanzahl, Top-N, Tippfehler, keine Joker/Tipps ----------
  {
    const cs = await room(2, { cat: 'bevoelkerung', n: 10, mode: 'Aufzaehlen' });
    tx(cs[0], { t: 'start' }); await toGame(cs);
    let g = cs[0].st.g;
    ok(g.size === 50 && g.total === 50 && g.lbl === 'Top 50 – alle Plätze' && g.ranks.length === 50, 'Begrenzte Rangliste: Rundengröße 10 wird ignoriert, alle 50 Plätze');
    let c = cur(cs);
    tx(c, { t: 'ans', text: 'Japan' });
    await until(() => cs[0].st.g.T.done);
    g = cs[0].st.g;
    ok(g.T.cls === 'ok' && g.placed.some(x => x.n === 'Japan' && x.r === 12), 'Japan (Platz 12) zählt, weil die ganze Top 50 gespielt wird');
    await until(() => !cs[0].st.g.T.done);
    c = cur(cs);
    tx(c, { t: 'joker' }); await sl(150);
    const T1 = cs[0].st.g.T, me = cs[0].st.g.pl[T1.pid];
    ok(!('hint' in T1) && !('tip' in T1) && !('jok' in me) && !('hist' in cs[1].st.g), 'Keine Joker und keine Tipps mehr (alte Nachricht wird ignoriert)');
    tx(c, { t: 'ans', text: 'Indonesein' });
    await until(() => cs[0].st.g.T.done);
    g = cs[0].st.g;
    ok(g.T.cls === 'ok' && /erkannt aus „Indonesein“/.test(g.T.msg) && g.placed.some(x => x.n === 'Indonesien' && x.r === 4), 'Tippfehler „Indonesein“ wird als Indonesien (Platz 4) gewertet');
    await until(() => !cs[0].st.g.T.done);
    tx(cur(cs), { t: 'ans', text: 'indonesien' }); await until(() => cs[0].st.g.T.done);
    ok(/schon genannt/.test(cs[0].st.g.T.msg), 'Doppelte Antwort erkannt');
    tx(cs[0], { t: 'tolobby' }); await until(() => cs[0].st.ph === 'lobby');
    // Vollständige Liste: alle bzw. begrenzt
    tx(cs[0], { t: 'set', k: 'cat', v: 'afrika' }); tx(cs[0], { t: 'set', k: 'n', v: 0 }); await sl(80);
    tx(cs[0], { t: 'start' }); await toGame(cs);
    g = cs[0].st.g;
    ok(g.size === 54 && g.total === 54 && g.lbl === 'alle 54 Einträge', '„Weißt du sie alle?“: alle 54 Staaten Afrikas');
    tx(cs[0], { t: 'tolobby' }); await until(() => cs[0].st.ph === 'lobby');
    tx(cs[0], { t: 'set', k: 'n', v: 20 }); await sl(80); tx(cs[0], { t: 'start' }); await toGame(cs);
    g = cs[0].st.g;
    ok(g.size === 54 && g.lbl === 'alle 54 Einträge', 'Seit v8.1 ändert die (alte) Rundengröße nichts: gesucht werden immer alle 54');
    tx(cur(cs), { t: 'ans', text: 'Südsudan' }); await until(() => cs[0].st.g.T.done);
    ok(cs[0].st.g.T.cls === 'ok' && cs[0].st.g.placed[0].r === 0, 'Bei Mengenlisten zählt jeder passende Eintrag, ohne Rang');
    tx(cs[0], { t: 'tolobby' }); await until(() => cs[0].st.ph === 'lobby');
    // Liste kürzer als gewählte Anzahl
    tx(cs[0], { t: 'set', k: 'cat', v: 'sowjet' }); tx(cs[0], { t: 'set', k: 'n', v: 50 }); await sl(80);
    tx(cs[0], { t: 'start' }); await toGame(cs);
    ok(cs[0].st.g.size === 15 && cs[0].st.g.lbl === 'alle 15 Einträge', 'Begrenzte Liste mit Rundengröße 50: genau alle 15');
    tx(cs[0], { t: 'tolobby' }); await until(() => cs[0].st.ph === 'lobby');
    // Gleichstand am Ende der Top-N
    tx(cs[0], { t: 'set', k: 'cat', v: 'nachbarn' }); tx(cs[0], { t: 'set', k: 'n', v: 10 }); await sl(80);
    tx(cs[0], { t: 'start' }); await toGame(cs);
    g = cs[0].st.g;
    ok(g.size === 34 && g.ranks.slice(0, 10).join(',') === '1,1,3,3,3,6,6,6,6,6', 'Begrenzte Rangliste mit Gleichständen: alle 34, Ränge ' + g.ranks.slice(0, 10).join(','));
    tx(cs[0], { t: 'tolobby' }); await until(() => cs[0].st.ph === 'lobby');
    // Rangliste: Platz und Wert sichtbar
    tx(cs[0], { t: 'set', k: 'cat', v: 'bip' }); tx(cs[0], { t: 'set', k: 'mode', v: 'Aufzaehlen' }); tx(cs[0], { t: 'set', k: 'n', v: 20 }); await sl(80);
    tx(cs[0], { t: 'start' }); await toGame(cs);
    c = cur(cs);
    tx(c, { t: 'ans', text: 'Deutschland' }); await until(() => cs[0].st.g.T.done);
    g = cs[1].st.g;
    ok(g.placed[0].r === 3 && g.placed[0].v != null, 'Rangliste: Platz und Wert werden angezeigt');
    await loseAll(cs);
    const res = cs[0].st.g.res;
    ok(res.items.length === 20 && res.items[2].rank === 3 && res.items[2].name === 'Deutschland', 'Nach Spielende: vollständige Rangliste aufgedeckt');
    cs.forEach(x => x.close());
  }

  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
