// v8.0: kein Spielverlauf, Feed der falschen Antworten (auch bei mehreren), Auswahllisten vollständig,
// genau 60 Länder bei „Länder raten“ mit fortlaufend nummerierten Hinweisen, unveränderte Wertung, Spielpult in jeder Spielansicht.
// node test/v80.test.js
process.env.D20_META_SCALE = '0.004'; process.env.D20_TURN_SECS = '2'; process.env.D20_FLAG_SCALE = '0.05'; process.env.D20_GUESS_SCALE = '0.05';
process.env.D20_RANK_SCALE = '0.2'; process.env.D20_NO_FLAGCDN = '1';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { srv, rooms, TIPDB, COUNTRIES } = require('../server.js');
const { TOP60 } = require('../lib/countries.js');
const WebSocket = require('ws');
const PORT = 3297;
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) fail++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const section = t => console.log('\n# ' + t);
const sl = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(25); } return false; };
const tx = (w, o) => w.send(JSON.stringify(o));
const mkcl = () => new Promise(r => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; }); w.on('open', () => r(w)); });

// Client wie im Browser rendern (ohne DOM): gleiche Hülle wie test/ui.test.js
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const cl = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
const el = { innerHTML: '', hidden: true, value: '', style: {}, focus() {}, dataset: {}, classList: cl, firstChild: { classList: cl } };
const ctx = { console, setInterval() {}, setTimeout() {}, Date, Math, JSON, URLSearchParams, Object, Array, Set, Map, String, Number, parseInt, innerWidth: 1200, addEventListener() {}, clearTimeout() {},
  document: { querySelectorAll: () => [], querySelector: s => (s === '#app' || s === '#net') ? el : null, body: { className: '', classList: cl, offsetWidth: 0 }, fullscreenElement: null },
  localStorage: { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = v; } },
  location: { search: '', protocol: 'http:', host: 'x', origin: 'http://x' }, WebSocket: function () { this.readyState = 0; this.send = () => {}; }, AudioContext: function () {}, navigator: {}, confirm: () => true };
ctx.scrollTo = () => {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'settings.js'), 'utf8'), ctx);
vm.runInContext(code + '\n;globalThis.__on=on;', ctx);
const render = st => { ctx.__on({ t: 'left' }); ctx.__on(JSON.parse(JSON.stringify(st))); return el.innerHTML; };
const count = (h, re) => (h.match(re) || []).length;
const noHistory = h => !/>\s*Verlauf\s*</.test(h) && !/class="panel hist/.test(h) && !/histbody/.test(h);

(async () => {
  await new Promise(r => srv.listen(PORT, r));
  const A = await mkcl(), B = await mkcl();
  tx(A, { t: 'create', name: 'Arne', av: 0 }); await until(() => A.st);
  tx(B, { t: 'join', code: A.st.code, name: 'Ben', av: 1 }); await until(() => B.st && A.st.pl.length === 2);
  const R = () => rooms.get(A.st.code), C = [A, B];
  const fresh = async set => {
    tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
    for (const [k, v] of Object.entries(set)) tx(A, { t: 'set', k, v });
    await until(() => Object.entries(set).every(([k, v]) => JSON.stringify(A.st.S[k]) === JSON.stringify(v)));
    tx(A, { t: 'start' });
  };

  section('Aufzählen: Feed der falschen Antworten statt Spielverlauf');
  {
    await fresh({ art: 'einzel', mode: 'Aufzaehlen', cat: 'opec', ans: 'text', bo: 1 });
    await until(() => A.st.ph === 'game' && A.st.g.T && !A.st.g.T.done, 6000);
    const g0 = A.st.g;
    ok(g0.hist === undefined && Array.isArray(g0.wrong) && g0.wrong.length === 0 && g0.ev && g0.ev.n === 0, 'Ansicht ohne Verlauf; Feed der falschen Antworten ist leer, Ereigniszähler bei 0');
    const turn = async (text) => { const T = A.st.g.T, id = T.id; tx(C[T.pid], { t: 'ans', text }); await until(() => A.st.g.T.id === id && A.st.g.T.done && B.st.g.T.done); const r = { pid: T.pid, msg: A.st.g.T.msg }; await until(() => A.st.ph !== 'game' || (A.st.g.T.id !== id && !A.st.g.T.done), 6000); return r; };
    const w1 = await turn('Atlantis'), w2 = await turn('Narnia'), w3 = await turn('Mittelerde');
    let W = A.st.g.wrong;
    ok(W.length === 3 && B.st.g.wrong.length === 3, 'Drei falsche Antworten nacheinander: alle drei im Feed, bei beiden Spielern');
    ok(W[0].txt === 'Mittelerde' && W[1].txt === 'Narnia' && W[2].txt === 'Atlantis', 'Neueste oben, nichts überschrieben');
    ok(W[0].pid === w3.pid && W[1].pid === w2.pid && W[2].pid === w1.pid && W.every(w => w.why === 'wrong'), 'Wer und warum stehen dabei');
    ok(A.st.g.ev.n === 3 && A.st.g.ev.type === 'wrong', 'Ereigniszähler zählt mit (für Ton und Rückmeldung)');
    const lives = A.st.g.pl.map(p => p.lives);
    ok(lives[w1.pid] + lives[1 - w1.pid] === 6 - 3, 'Jede falsche Antwort kostet ein Leben (unverändert)');
    let h = render(A.st);
    ok(count(h, /<li class="wi/g) === 3 && h.indexOf('Mittelerde') < h.indexOf('Narnia') && h.indexOf('Narnia') < h.indexOf('Atlantis'), 'Client zeigt alle drei falschen Antworten, neueste oben');
    ok(noHistory(h) && /class="pult/.test(h) && count(h, /class="np /g) === 2, 'Kein Verlauf im Client, Spielpult mit zwei Namensschildern');
    const ok1 = await turn('Venezuela');
    ok(/✔/.test(ok1.msg) && A.st.g.wrong.length === 3 && A.st.g.ev.type === 'ok' && A.st.g.ev.n === 4, 'Richtige Antwort landet nicht im Feed (steht in der Liste)');
    ok(A.st.g.pl[ok1.pid].pts === 0 && A.st.g.pl[ok1.pid].n === 1, 'Aufzählen vergibt weiterhin keine Punkte, zählt aber die richtige Antwort');
    await turn('Venezuela');
    W = A.st.g.wrong;
    ok(W.length === 4 && W[0].why === 'dup' && W[0].txt === 'Venezuela', 'Doppelt genannt: als „wurde schon genannt“ im Feed');
    h = render(B.st); ok(/wurde schon genannt/.test(h) && /gehört nicht zur Liste/.test(h), 'Feed nennt den Grund je Eintrag');
    // Zeitüberschreitung (2 s je Zug in diesem Test)
    const T = A.st.g.T; await until(() => A.st.g.wrong.length === 5 || A.st.ph !== 'game', 5000);
    W = A.st.g.wrong;
    ok(W.length === 5 && W[0].why === 'timeout' && W[0].txt === null && W[0].pid === T.pid, 'Zeit abgelaufen: Eintrag ohne Text, Grund „Zeit abgelaufen“');
    h = render(A.st); ok(/Zeit abgelaufen/.test(h) && !/„null“|>null</.test(h), 'Client zeigt den Zeitablauf ohne „null“');
    // Neue Partie: Feed beginnt leer
    await fresh({ mode: 'Aufzaehlen', cat: 'opec' });
    await until(() => A.st.ph === 'game' && A.st.g.T && !A.st.g.T.done, 6000);
    ok(A.st.g.wrong.length === 0 && A.st.g.ev.n === 0, 'Neue Partie: Feed leer');
  }

  section('Länder raten: genau 60 Länder, „Hinweis 1“, „Hinweis 2“ … ohne Eindeutigkeitslevel');
  {
    ok(TOP60.length === 60 && new Set(TOP60).size === 60 && TOP60.every(k => COUNTRIES.NAME[k]), 'Feste Liste: 60 verschiedene, gültige Staaten');
    ok(Object.keys(TIPDB.raw).length === 60 && TOP60.every(k => TIPDB.has(k)), 'Hinweis-Datenbank enthält genau diese 60 Länder (keine weiteren Datensätze)');
    const names = TOP60.map(k => COUNTRIES.NAME[k]); ok(new Set(names).size === 60, 'Einheitliche, eindeutige Schreibweisen: ' + names.slice(0, 6).join(', ') + ' …');
    const per = TOP60.map(k => TIPDB.raw[k].length); ok(Math.min(...per) >= 60, `Mindestens 60 Hinweise je Land (min. ${Math.min(...per)}, zusammen ${per.reduce((a, b) => a + b, 0)})`);
    await fresh({ mode: 'Laenderraten', lra: 'text' });
    await until(() => A.st.ph === 'guess' && A.st.c && A.st.c.cur && A.st.c.cur.tip >= 2, 8000);
    const c = A.st.c.cur;
    ok(TOP60.includes(R().C.cur.key) && R().C.order.length === 60, 'Gespielt wird aus den 60 Ländern');
    ok(c.tips.every((t, i) => t.i === i && t.l === undefined && t.th === undefined), 'Ansicht: nur laufende Nummer, kein Level, kein Thema');
    let h = render(A.st);
    const labels = [...h.matchAll(/Hinweis (\d+)/g)].map(m => +m[1]);
    ok(labels.includes(c.tip + 1) && [...new Set(labels)].sort((a, b) => a - b).join() === Array.from({ length: c.tip + 1 }, (_, i) => i + 1).join(), `Nummerierung fortlaufend: ${[...new Set(labels)].sort((a, b) => a - b).map(x => 'Hinweis ' + x).join(', ')}`);
    ok(!/class="tag lv|sehr schwer|sehr eindeutig|\/5</.test(h) && noHistory(h), 'Keine Level-Anzeige, kein „x/5“, kein Verlauf');
    ok(count(h, new RegExp('Hinweis ' + (c.tip + 1) + '<', 'g')) === 1, 'Der aktuelle Hinweis steht einmal (groß), nicht zusätzlich im Feed');
    // zwei falsche Antworten nacheinander: beide im Feed der Runde
    const key = R().C.cur.key, wrong = TOP60.filter(k => k !== key).map(k => COUNTRIES.NAME[k]);
    tx(A, { t: 'buzz' }); await until(() => A.st.c.cur.ph === 'answer'); tx(A, { t: 'lans', text: wrong[0] });
    await until(() => A.st.c.cur.wrong.length === 1 && A.st.c.cur.ph === 'prio');
    tx(B, { t: 'buzz' }); await until(() => A.st.c.cur.ph === 'answer' && A.st.c.cur.ans === 1); tx(B, { t: 'lans', text: wrong[1] });
    await until(() => A.st.c.cur.wrong.length === 2);
    const cw = A.st.c.cur.wrong;
    ok(cw.length === 2 && cw[0].pid === 0 && cw[1].pid === 1 && A.st.c.pts[0] === 0 && A.st.c.pts[1] === 0, 'Zwei Fehlversuche: beide gespeichert, Punkte nicht unter 0 (unverändert)');
    h = render(B.st);
    ok(/class="gwrong/.test(h) && count(h, /<li class="wi/g) === 2 && h.indexOf(wrong[1]) < h.indexOf(wrong[0]), 'Feed der Runde zeigt beide, neueste oben');
  }

  section('Flaggen zuordnen (seit v8.2 wieder nur über die Karte)');
  {
    await fresh({ mode: 'Flaggenzuordnen', fzc: ['EU', 'AF'], fzd: 1, fzp: 3, fzr: 3, fzt: 0 });
    await until(() => A.st.ph === 'flag' && A.st.f.cur && A.st.f.cur.ph === 'assign', 8000);
    ok(A.st.f.opts === undefined, 'Keine Auswahlliste im Datenstrom');
    const K = R().F.cur.flags.map(f => f.key);
    tx(A, { t: 'assign', slot: 0, key: K[1] }); tx(A, { t: 'assign', slot: 1, key: K[1] });
    await until(() => A.st.f.cur.mine[1] === K[1]);
    ok(A.st.f.cur.mine[0] === null, 'Ein Land kann nicht zwei Flaggen zugeordnet werden (wandert)');
    const h = render(A.st);
    ok(count(h, /<button class="opt[ "]/g) === 0 && !/id="optq"/.test(h) && /id="globeslot"/.test(h), 'Client: keine Länderliste, kein Filterfeld, die Karte ist die Eingabe');
    ok(/class="pult/.test(h) && /id="buzz"/.test(h) && noHistory(h), 'Spielpult mit Buzzer, kein Verlauf');
  }

  section('Zuordnen (seit v8.1 eigener Modus): Liste immer vollständig');
  {
    await fresh({ mode: 'Zuordnen', cat: 'bevoelkerung', zn: 20 });
    await until(() => A.st.ph === 'rank' && A.st.k && A.st.k.cur && A.st.k.cur.ph === 'place', 8000);
    const opts = A.st.k.opts;
    tx(A, { t: 'kput', slot: 0, item: 2 }); tx(A, { t: 'kput', slot: 1, item: 4 }); await until(() => A.st.k.cur.mine[1] === 4);
    let h = render(A.st);
    ok(count(h, /<button class="opt[ "]/g) === opts.length && count(h, /class="opt used"/g) === 2, 'Alle ' + opts.length + ' Einträge bleiben in der Liste; belegte zeigen ihren Platz');
    tx(A, { t: 'kput', slot: 0, item: 4 }); await until(() => A.st.k.cur.mine[0] === 4);
    ok(A.st.k.cur.mine[1] === 2, 'Belegten Eintrag wählen tauscht – kein Eintrag doppelt');
    h = render(A.st); ok(/class="pult/.test(h) && noHistory(h) && !/k\.hist|Runde \d+<\/b><br>/.test(h), 'Spielpult, kein Verlauf');
  }

  tx(A, { t: 'tolobby' }); await sl(100);
  A.close(); B.close(); srv.close();
  console.log(`\n${fail ? fail + ' FEHLER von ' + n : 'ALLES OK (' + n + ' Prüfungen)'}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
