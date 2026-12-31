// v7.3: „Aufzählen“ (früher „Klassisch“, seit v8.1 „Weißt du sie alle?“) mit Wertung nach Durchschnittszeit,
// vollständig entfernte Tipps/Joker. Mit zwei bzw. drei verbundenen Spielern über WebSocket und direkt an der Spiellogik.
// node test/v73.test.js
process.env.D20_META_SCALE = '0.004'; process.env.D20_FAST = '1'; process.env.D20_TURN_SECS = '20';
process.env.D20_RANK_SCALE = '0.02'; process.env.D20_NO_FLAGCDN = '1';
const fs = require('fs'), path = require('path');
const WebSocket = require('ws');
const { srv, rooms, DATA, playable, ALLMODES } = require('../server.js');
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
  tx(cs[0], { t: 'create', name: 'P0', av: 0, S: { dm: ['Aufzaehlen'] } }); await until(() => cs[0].st);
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
