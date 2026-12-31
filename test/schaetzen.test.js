// Tests für „Schätzen“: Fragen-Datenbank, Zahlen lesen, Wertung, Ablauf (Einloggen, Zeitablauf, Auflösung, Sieg bei 5,
// Gleichstand am Ziel, Verbindungsabbruch), Datenstrom ohne Lösung, Duell/Einzelspiel über WebSocket und Darstellung.
// Zeiten laufen auf 1 % (60 s = 0,6 s). node test/schaetzen.test.js
process.env.D20_META_SCALE = process.env.D20_META_SCALE || '0.004';
process.env.D20_SCHAETZ_SCALE = '0.01';
process.env.D20_NO_FLAGCDN = '1';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const WS = require('ws');
const { srv, rooms, SZ, SD, ALLMODES } = require('../server.js');
const { rate, create } = require('../lib/schaetzen.js');
const PORT = 3299, T = SZ.T, SC = SZ.SCALE;
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else console.log('OK  ', m); };
const section = t => console.log('# ' + t);
const until = async (f, ms = 4000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(3); } return false; };
const de = x => Number(x).toLocaleString('de-DE', { maximumFractionDigits: 6 });

// Raum ohne Netzwerk, für die Regeln
function game(np, S, Q) {
  const log = [], M = create({ Q: Q || SZ.Q, bcast: () => { }, onFinish: (r, F) => log.push(F.res) });
  const r = { S: Object.assign({ szt: 60, szz: 5 }, S), M: {}, pl: Array.from({ length: np }, (_, id) => ({ id, name: 'S' + id, on: true })), phase: 'lobby' };
  M.newGame(r);
  return { r, M, log, put: (i, v, k) => M.handle(r, r.pl[i], { t: 'zput', n: k || r.Z.cur.n, v }), draft: (i, v) => M.handle(r, r.pl[i], { t: 'zdraft', n: r.Z.cur.n, v }), rdy: i => M.handle(r, r.pl[i], { t: 'ready' }),
    ask: () => until(() => r.Z.cur && r.Z.cur.ph === 'ask'), see: i => M.view(r, i), sol: () => r.Z.cur.q.v };
}

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  section('Fragen-Datenbank');
  {
    const Q = SZ.Q, meta = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'schaetzen.json'), 'utf8')).meta;
    ok(Q.length >= 200 && meta.n === Q.length, `Mindestens 200 Fragen (${Q.length})`);
    ok(new Set(Q.map(q => q.id)).size === Q.length && new Set(Q.map(q => q.q)).size === Q.length, 'Keine Frage doppelt');
    ok(Q.every(q => q.q.endsWith('?') && Number.isFinite(q.v) && q.v > 0 && typeof q.u === 'string' && q.e && q.s && q.k && meta.pruefung[q.p]), 'Jede Frage: Fragezeichen, positive Zahl, Einheit, Erklärung, Quelle, Bereich, Prüfstatus');
    ok(Q.every(q => SD.zahl(de(q.v)) === q.v && SD.zahl(String(q.v).replace('.', ',')) === q.v), 'Jede Lösung lässt sich genau so eintippen, wie sie angezeigt wird');
    const leak = Q.filter(q => new RegExp('(^|[^\\d.,])' + de(q.v).replace(/[.]/g, '\\.') + '($|[^\\d.,]|[.,]($|\\D))').test(q.q)); ok(!leak.length, 'Keine Frage verrät ihre Lösung' + (leak.length ? ': ' + leak.map(q => q.id) : ''));
    ok(Q.filter(q => q.p !== 's').length >= 200, `Davon ${Q.filter(q => q.p !== 's').length} berechnet, aus Datensätzen oder nachgeschlagen, ${Q.filter(q => q.p === 's').length} gängige Richtwerte`);
    const by = {}; Q.forEach(q => by[q.k] = (by[q.k] || 0) + 1); ok(Object.keys(by).length >= 10 && Math.max(...Object.values(by)) < Q.length * .25, 'Mindestens zehn Bereiche, keiner über einem Viertel');
    ok(cp.spawnSync('node', ['tools/build-schaetzen.js', '--check'], { cwd: path.join(__dirname, '..') }).status === 0, 'data/schaetzen.json passt zu Fragenquelle und Projektdaten');
  }

  section('Zahlen lesen');
  {
    const c = [['149,6', 149.6], ['149.6', 149.6], ['1.500', 1500], ['12.345.678', 12345678], ['1.234,5', 1234.5], ['0.500', .5], ['0,5', .5], [',5', .5], ['12 000', 12000], ['1,500,000', 1500000], ['007', 7], ['3,', 3],
      ['', null], [' ', null], ['abc', null], ['-5', null], ['1.2.3', null], ['1e5', null], ['5 km', null], ['9'.repeat(30), null], ['Infinity', null], [null, null], [{}, null], ['1,2,3', null]];
    const bad = c.filter(([a, b]) => SD.zahl(a) !== b); ok(!bad.length, 'Komma, Tausenderpunkte, Leerzeichen; Unsinn wird abgelehnt' + (bad.length ? ': ' + JSON.stringify(bad) : ''));
  }

  section('Wertung');
  {
    const w = (sol, ...v) => rate(v.map((x, id) => ({ id, v: x })), sol).win.join();
    ok(w(100, 90, 120) === '0', 'Am nächsten dran gewinnt'); ok(w(100, 90, 110) === '0,1', 'Gleich weit daneben (drüber und drunter): beide');
    ok(w(100, 80, 80, 99) === '2', 'Dritter Spieler näher dran'); ok(w(100, 50, 50, 50) === '0,1,2', 'Alle gleich: alle bekommen den Punkt');
    ok(w(100, null, 5000) === '1', 'Kein Tipp zählt nicht'); ok(w(100, null, null) === '', 'Niemand getippt: kein Punkt');
    ok(w(.3, .1, .5) === '0,1' && w(149.6, 149.5, 149.7) === '0,1', 'Rundungsreste entscheiden nichts'); ok(rate([{ id: 0, v: 100 }], 100).tips[0].d === 0, 'Genau richtig = Abstand 0');
  }

  section('Ablauf einer Frage');
  {
    const g = game(3); ok(g.r.phase === 'schaetz' && g.see(0).intro, 'Kurzer Vorlauf'); await g.ask();
    const v = g.see(0), s = JSON.stringify(v);
    ok(v.cur.ph === 'ask' && v.cur.tot === T.ASK * SC && v.cur.rem > 0 && v.target === 5, '60 Sekunden je Frage, Ziel 5 Punkte');
    ok(!('sol' in v.cur) && !('tips' in v.cur) && !s.includes(g.r.Z.cur.q.e) && !s.includes(g.r.Z.cur.q.id), 'Vor der Auflösung keine Lösung, keine Erklärung, keine Fragen-ID');
    g.put(0, 'Quatsch'); g.put(0, '-4'); ok(!g.see(1).cur.in.length, 'Ungültige Eingaben loggen nicht ein');
    g.put(0, de(g.sol())); ok(g.see(0).cur.mine === g.sol() && g.see(1).cur.in.join() === '0' && g.see(1).cur.mine === null && !JSON.stringify(g.see(1)).includes('"v"'), 'Andere sehen nur, wer eingeloggt ist, nicht den Tipp');
    g.put(0, '1'); ok(g.see(0).cur.mine === g.sol(), 'Eingeloggt ist eingeloggt'); g.put(1, de(g.sol() * 2), g.r.Z.cur.n + 1); ok(g.see(1).cur.mine === null, 'Eingabe für eine andere Frage wird verworfen');
    g.put(1, de(g.sol() * 2)); ok(g.r.Z.cur.ph === 'ask', 'Es fehlt noch einer'); g.put(2, de(g.sol() * 3));
    const e = g.see(2).cur; ok(e.ph === 'reveal' && e.sol.v === g.sol() && e.sol.e && e.sol.s && e.win.join() === '0' && e.tips.map(t => t.id).join() === '0,1,2' && g.see(0).pts[0] === 1 && g.see(0).pts[1] === 0, 'Alle eingeloggt: sofort Auflösung mit Tipps nach Abstand, 1 Punkt');
    g.put(1, '5'); g.draft(1, '5'); ok(g.r.Z.pts[1] === 0, 'Nach der Auflösung ändert nichts mehr den Stand');
    const q1 = g.r.Z.cur.q; g.rdy(0); g.rdy(1); ok(g.r.Z.cur.ph === 'reveal', 'Weiter erst, wenn alle bereit sind'); g.rdy(2); ok(g.r.Z.cur.n === 2 && g.r.Z.cur.ph === 'ask' && g.r.Z.cur.q.k !== q1.k, 'Alle bereit: nächste Frage aus einem anderen Bereich');
    g.M.stop(g.r);
  }
  {
    const g = game(3); await g.ask(); const v = g.sol(); g.put(0, de(v * 3)); g.draft(1, de(v)); g.draft(1, de(v * 2)); g.draft(2, 'abc');
    ok(g.see(1).cur.draft === de(v * 2) && !JSON.stringify(g.see(0)).includes(de(v * 2)), 'Entwurf sieht nur der eigene Spieler (für die Wiederverbindung)');
    const t = Date.now(); await until(() => g.r.Z.cur.ph === 'reveal'); const c = g.see(0).cur;
    ok(Date.now() - t > 300 && c.win.join() === '1' && c.tips.find(x => x.id === 1).auto && c.tips.find(x => x.id === 2).v === null && !c.tips.find(x => x.id === 0).auto, 'Zeit abgelaufen: Zahl im Feld zählt, ohne gültige Zahl kein Tipp');
    ok(await until(() => g.r.Z.cur.n === 2, 1000), 'Auflösung geht nach 12 s von allein weiter'); g.M.stop(g.r);
  }
  {
    const g = game(2); await until(() => g.r.Z.cur && g.r.Z.cur.ph === 'reveal'); ok(!g.see(0).cur.win.length && !Object.values(g.r.Z.pts).some(x => x), 'Niemand tippt: kein Punkt, es geht weiter'); g.M.stop(g.r);
    const o = game(2, { szt: 0 }); await o.ask(); ok(o.see(0).cur.rem === null && o.see(0).cur.tot === null, 'Ohne Zeitlimit: keine Uhr'); await sl(700); ok(o.r.Z.cur.ph === 'ask', 'Ohne Zeitlimit wird gewartet');
    o.put(0, '1'); o.put(1, '2'); ok(o.r.Z.cur.ph === 'reveal' && o.see(0).cur.rem > 0, 'Auflösung hat immer eine Uhr'); o.M.stop(o.r);
  }

  section('Sieg');
  {
    const play = async (g, w) => { await g.ask(); const v = g.sol(); g.r.pl.forEach((p, i) => { if (p.on) g.put(i, de(w.includes(i) ? v : v * 2 + i + 1)); }); };
    const nx = g => g.r.pl.forEach((p, i) => p.on && g.rdy(i));
    const g = game(2); for (let i = 0; i < 4; i++) { await play(g, [0]); nx(g); } await play(g, [0]);
    ok(g.r.Z.pts[0] === 5 && g.r.Z.cur.final && g.r.phase === 'schaetz', '5. Punkt: Auflösung bleibt noch stehen'); nx(g);
    ok(g.r.phase === 'result' && g.log.length === 1 && g.log[0].win.join() === '0' && !g.log[0].draw && g.log[0].rounds === 5 && g.log[0].rk[0].pts === 5 && g.log[0].rk[1].place === 2, 'Wer zuerst 5 hat, gewinnt; genau ein Ergebnis');
    ok(!g.M.handle(g.r, g.r.pl[0], { t: 'ready' }) && g.see(0).res, 'Nach dem Ende keine Eingaben mehr');
    const d = game(3); for (let i = 0; i < 4; i++) { await play(d, [0, 1]); nx(d); } await play(d, [0, 1]);
    ok(d.r.Z.pts[0] === 5 && d.r.Z.pts[1] === 5 && !d.r.Z.cur.final && d.see(2).cur.extra, 'Zwei erreichen gleichzeitig 5: noch kein Sieger'); nx(d); await play(d, [0, 1]); nx(d); await play(d, [2]); nx(d); ok(d.r.phase === 'schaetz', 'Weiter gleichauf: nächste Frage');
    await play(d, [1]); ok(d.r.Z.cur.final, 'Einer allein vorn'); nx(d); ok(d.log[0].win.join() === '1' && d.log[0].rk[0].pts === 7, 'Danach steht der Sieger fest');
    const z = game(2, { szz: 3 }); for (let i = 0; i < 3; i++) { await play(z, [1]); nx(z); } ok(z.log.length === 1 && z.log[0].target === 3, 'Zielpunktzahl aus den Einstellungen');
    const eight = game(8); await play(eight, [6]); ok(eight.r.Z.cur.ph === 'reveal' && eight.r.Z.pts[6] === 1, 'Zu acht'); eight.M.stop(eight.r);
  }

  section('Verbindungsabbruch und Fragenauswahl');
  {
    const g = game(3); await g.ask(); g.put(0, '1'); g.put(1, '2'); g.r.pl[2].on = false; ok(g.M.recheck(g.r) && g.r.Z.cur.ph === 'reveal' && g.r.Z.cur.res.tips.find(t => t.id === 2).v === null, 'Wer weg ist, hält niemanden auf');
    g.rdy(0); g.rdy(1); ok(g.r.Z.cur.n === 2, 'Auch in der Auflösung nicht'); g.r.pl[0].on = g.r.pl[1].on = false; ok(!g.M.recheck(g.r) && g.r.Z.cur.ph === 'ask', 'Alle weg: Uhr läuft normal weiter'); g.M.stop(g.r);
    const r = { M: {} }, seen = []; for (let i = 0; i < SZ.size(); i++) seen.push(SZ._pick(r)); ok(new Set(seen.map(q => q.id)).size === SZ.size(), 'Jede Frage kommt einmal dran, bevor sich eine wiederholt');
    ok(seen.slice(0, 200).every((q, i) => !i || q.k !== seen[i - 1].k), 'Nie zweimal hintereinander derselbe Bereich'); SZ._pick(r); ok(r.M.szUsed.length === 21, 'Danach beginnt der Vorrat neu');
  }

  section('Über WebSocket: Einzelspiel und Duell');
  const mk = () => new Promise(res => { const w = new WS('ws://localhost:' + PORT); w.raw = []; w.on('message', d => { const m = JSON.parse(d); w.raw.push(String(d)); if (m.t === 'st') w.st = m; if (m.t === 'sess') w.sess = m; if (m.t === 'err') w.err = m.m; }); w.on('open', () => res(w)); });
  const tx = (w, o) => w.send(JSON.stringify(o));
  const lobby = async (np, S) => { const ws = []; for (let i = 0; i < np; i++) ws.push(await mk()); tx(ws[0], { t: 'create', name: 'A0', av: 0, S }); await until(() => ws[0].st); for (let i = 1; i < np; i++) { tx(ws[i], { t: 'join', code: ws[0].st.code, name: 'A' + i, av: i }); await until(() => ws[i].st); } return { ws, R: rooms.get(ws[0].st.code) }; };
  const skipRules = async (ws, R) => { await until(() => R.phase !== 'rules' || ws.every(w => w.st.ph === 'rules')); ws.forEach(w => tx(w, { t: 'rready' })); await until(() => R.phase === 'schaetz' && R.Z && R.Z.cur); };
  const winAll = async (ws, R, w) => { while (R.phase === 'schaetz') { await until(() => R.Z.cur && R.Z.cur.ph === 'ask' && ws.every(x => x.st.z && x.st.z.cur && x.st.z.cur.n === R.Z.cur.n)); const c = R.Z.cur; ws.forEach((x, i) => tx(x, { t: 'zput', n: c.n, v: de(i === w ? c.q.v : c.q.v * 3 + i) })); await until(() => c.ph === 'reveal' && ws.every(x => x.st.z.cur.ph === 'reveal')); ws.forEach(x => tx(x, { t: 'ready' })); await until(() => R.phase !== 'schaetz' || R.Z.cur !== c); } };
  {
    ok(ALLMODES.includes('Schaetzen') && SD.MODES.includes('Schaetzen') && SD.BY.szt.d === 60 && SD.BY.szz.d === 5, 'Modus, Standard 60 s und 5 Punkte in den Einstellungen');
    const { ws, R } = await lobby(2, { art: 'einzel', dm: ['Schaetzen'] }); ok(!ws[0].st.warn, 'Einzelspiel startbereit'); tx(ws[0], { t: 'start' }); await skipRules(ws, R);
    await until(() => ws[1].st.z && ws[1].st.z.cur); const c = R.Z.cur, before = ws.map(w => w.raw.length);
    tx(ws[1], { t: 'zdraft', n: 1, v: '77' }); tx(ws[1], { t: 'zput', n: 1, v: '4.711' }); await until(() => ws[0].st.z.cur.in.length); ok(!ws[0].raw.slice(before[0]).some(x => x.includes('4711') || x.includes('4.711') || x.includes('"77"')) && !ws[0].raw.some(x => x.includes(c.q.e)), 'Im Datenstrom der anderen: kein fremder Tipp, keine Lösung');
    ws[1].close(); await until(() => !R.pl[1].on); const w2 = await mk(); tx(w2, { t: 'rejoin', code: ws[1].sess.code, token: ws[1].sess.token }); await until(() => w2.st && w2.st.z && w2.st.z.cur); ok(w2.st.z.cur.mine === 4711 || w2.st.z.cur.ph === 'reveal', 'Wiederverbunden: eigener Tipp ist noch da');
    ws[1] = w2; if (R.Z.cur === c && c.ph === 'ask') tx(ws[0], { t: 'zput', n: 1, v: '1' }); await until(() => c.ph === 'reveal'); ws.forEach(x => tx(x, { t: 'ready' })); await until(() => R.Z.cur !== c); await winAll(ws, R, 1);
    await until(() => ws[0].st.ph === 'result'); ok(R.phase === 'result' && ws[0].st.z.res.win.join() === '1' && !R.P, 'Einzelspiel: ein Spiel bis 5, dann Ergebnis');
    const used = R.M.szUsed.slice(); tx(ws[0], { t: 'again' }); await skipRules(ws, R); ok(R.M.szUsed.length === used.length + 1 && !used.includes(R.Z.cur.q.id) && R.Z.pts[1] === 0, 'Nochmal: Stand 0, keine Frage wiederholt'); tx(ws[0], { t: 'tolobby' }); await until(() => R.phase === 'lobby'); ok(!R.Z, 'Zurück in die Lobby'); ws.forEach(w => w.close());
  }
  {
    const { ws, R } = await lobby(3, { dm: ['Schaetzen', 'Laenderraten'], dw: 'folge', dr: 3 }); tx(ws[0], { t: 'start' }); await skipRules(ws, R); await winAll(ws, R, 2); await until(() => ws[0].st.ph === 'result');
    ok(R.P.pts[2] === 1 && R.P.pts[0] === 0 && ws[0].st.P.last.mode === 'Schaetzen' && ws[0].st.N, 'Duell: Der Sieger bekommt den Punktwert des Spiels, danach Zwischenstand'); ws.forEach(w => tx(w, { t: 'dnext' })); await until(() => R.phase === 'rules' || R.phase === 'guess'); ok(R.S.mode === 'Laenderraten' && !R.Z, 'Danach der nächste Modus'); tx(ws[0], { t: 'tolobby' }); ws.forEach(w => w.close());
  }

  section('Darstellung (echter Client-Code)');
  {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'), code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
    const cl = { add() { }, remove() { }, toggle() { }, contains() { return false; } }, sent = [], el = { innerHTML: '', style: {}, dataset: {}, classList: cl, firstChild: { classList: cl } }, inp = { value: '', dataset: {}, focus() { }, blur() { this.b = 1; } }, parts = {};
    const ctx = { console, setInterval() { }, setTimeout: f => f(), clearTimeout() { }, Date, Math, JSON, URLSearchParams, Object, Array, Set, String, Number, parseInt, innerWidth: 390, addEventListener() { }, requestAnimationFrame() { }, scrollTo() { },
      document: { querySelectorAll: () => [], querySelector: s => s === '#app' || s === '#net' ? el : s === '#inp' && /id="inp"/.test(el.innerHTML) ? inp : ['#zask', '.pult-front', '.pult .pd-ctrl', '#zpre', '#zgo'].includes(s) && /id="zask"/.test(el.innerHTML) ? (parts[s] = parts[s] || { innerHTML: '', dataset: {} }) : null, body: { className: '', classList: cl, offsetWidth: 0 } },
      localStorage: { getItem: () => null, setItem() { } }, location: { search: '', protocol: 'http:', host: 'x' }, WebSocket: function () { this.readyState = 1; this.send = s => sent.push(JSON.parse(s)); }, AudioContext: function () { }, navigator: {}, confirm: () => true };
    ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'settings.js'), 'utf8'), ctx); vm.runInContext(code + ';globalThis.__on=on;globalThis.__send=()=>zSend();globalThis.__type=()=>zType();connect();globalThis.__ST=()=>ST;', ctx);
    const base = { t: 'st', code: 'ABCD', me: 0, host: 0, ph: 'schaetz', S: Object.assign(SD.defaults(), { art: 'duell', dm: ALLMODES, dw: 'rad' }), cats: [], pl: [{ id: 0, name: 'Arne', av: 0, on: true }, { id: 1, name: 'Ben <b>', av: 1, on: true }] };
    const g = game(2), show = (i, x) => { ctx.__on(JSON.parse(JSON.stringify(Object.assign({}, base, { me: i, ph: g.r.phase, z: g.see(i) }, x)))); return el.innerHTML; };
    ok(/Bereit machen/.test(show(0)), 'Vorlauf'); await g.ask(); g.r.Z.cur.q = SZ.Q.find(q => q.id === 'sonne-abstand');
    let h = show(0); ok(/von der Sonne entfernt\?/.test(h) && /inputmode="decimal"/.test(h) && /Mio\. km/.test(h) && /id="zgo" disabled/.test(h) && /Weltall/.test(h) && !/149,6/.test(h), 'Frage, Zahlenfeld mit Einheit, „Einloggen“ erst mit Zahl');
    parts['#zask'] = { dataset: { k: g.r.Z.id + ':1' } }; inp.value = '149.600'; ctx.__type(); ok(/149\.600 Mio\. km/.test(parts['#zpre'].innerHTML) && parts['#zgo'].disabled === false && sent.some(m => m.t === 'zdraft' && m.v === '149.600' && m.n === 1), 'Vorschau zeigt, wie die Zahl gelesen wird; Entwurf geht an den Server');
    inp.value = 'zwölf'; ctx.__type(); ok(/nur eine Zahl/.test(parts['#zpre'].innerHTML) && parts['#zgo'].disabled === true, 'Hinweis bei Unsinn'); const k = sent.length; ctx.__send(); ok(!sent.slice(k).some(m => m.t === 'zput'), 'Unsinn wird nicht abgeschickt');
    const old = el.innerHTML; g.put(1, '100'); show(0); ok(el.innerHTML === old && /eingeloggt/.test(parts['.pult-front'].innerHTML) && /1 von 2 eingeloggt/.test(parts['.pult .pd-ctrl'].innerHTML), 'Loggt sich ein anderer ein, bleibt das Eingabefeld unberührt');
    inp.value = '199,2'; ctx.__send(); ok(sent.some(m => m.t === 'zput' && m.v === '199,2' && m.n === 1) && inp.b, 'Einloggen schickt die Zahl und schließt die Tastatur');
    ok(/100 Mio\. km/.test(show(1)) && /eingeloggt/.test(el.innerHTML) && !/id="inp"/.test(el.innerHTML) && /Warte auf Arne/.test(el.innerHTML), 'Eingeloggt: eigener Tipp und auf wen gewartet wird');
    g.put(0, '199,2'); h = show(0); ok(/149,6 Mio\. km/.test(h) && /49,6 Mio\. km daneben/.test(h) && (h.match(/\+1<\/span><\/li>/g) || []).length === 2 && /NASA/.test(h) && /Nächste Frage/.test(h) && /Ben &lt;b&gt;/.test(h), 'Auflösung: Lösung, Abstände, beide +1, Quelle, Weiter');
    ctx.__on(Object.assign({}, base, { ph: 'schaetz', z: { id: 'x', pts: { 0: 4, 1: 5 }, target: 5, cur: { n: 9, ph: 'reveal', rem: 5, tot: 9, k: 'Geschichte', q: 'In welchem Jahr?', u: '', j: 1, sol: { v: 1863, e: 'E', s: 'Q', y: '', p: 's', r: 0 }, tips: [{ id: 1, v: 1863, d: 0 }, { id: 0, v: null, d: null }], win: [1], ready: [], final: true } } }));
    ok(/>1863</.test(el.innerHTML) && !/1\.863/.test(el.innerHTML) && /genau richtig/.test(el.innerHTML) && /kein Tipp/.test(el.innerHTML) && /Zum Ergebnis/.test(el.innerHTML) && /Gängiger Wert nach Q/.test(el.innerHTML), 'Jahreszahl ohne Tausenderpunkt, „kein Tipp“, nicht direkt geprüfte Quelle gekennzeichnet');
    g.r.Z.pts = { 0: 5, 1: 2 }; g.r.Z.cur.final = true; g.rdy(0); g.rdy(1); h = show(0); ok(g.r.phase === 'result' && /Arne gewinnt das Spiel/.test(h) && /Schätzen · 1 Frage/.test(h) && /Letzte Frage/.test(h), 'Ergebnis'); ok(ctx.__ST().modes['Schätzen'] === 1 && ctx.__ST().pl.Arne.w === 1, 'Statistik zählt den Modus');
  }
  console.log(fail ? `${fail} von ${n} Prüfungen fehlgeschlagen` : `Alle ${n} Prüfungen bestanden`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
