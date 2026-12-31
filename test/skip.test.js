// Überspringen, neue Zeiten, ein Zeitbalken und Modus-Kachel (v7.2).
// Teil 1: Spiellogik direkt (Zeiten gemessen, skaliert über D20_FLAG_SCALE). Teil 2: zwei echte Clients (Client-Code aus
// public/index.html in einer VM, echte WebSockets) – Synchronisierung der Zustimmung, Anzeige, Kachel mit Umdrehen.
// node test/skip.test.js
process.env.D20_META_SCALE = '0.02';   // Kachel: 0,1 s Vorstellung + 0,5 s Regeln
process.env.D20_FLAG_SCALE = '0.05';
process.env.D20_NO_FLAGCDN = '1';
const fs = require('fs'), path = require('path'), vm = require('vm');
const WS = require('ws');
const { srv, rooms, FG, CG, COUNTRIES } = require('../server.js');
const PORT = 3290, SC = FG.SCALE, T = FG.T, TC = CG.T, TU = CG.TU;
const sl = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else console.log('OK  ', m); };
const section = t => console.log('# ' + t);
const until = async (f, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(3); } return false; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const S0 = o => Object.assign({ cat: 'vote', maxd: 2, n: 20, mode: 'Flaggenraten', ans: 'text', bo: 1, ordn: 20, lra: 'text', fzc: FG.CONTS.slice(), fzd: 1, fzp: 3, fzr: 3, fzt: 0 }, o || {});
function room(np, S) {
  const r = { code: 'SKIP', pl: [], hp: null, S: S0(S), phase: 'lobby', M: { wins: {}, games: [] }, G: null, T: null, V: null, F: null, C: null };
  for (let i = 0; i < np; i++) r.pl.push({ id: i, name: 'P' + i, av: i, on: true, ws: null });
  r.hp = r.pl[0]; return r;
}
const fm = (r, i, m) => FG.handle(r, r.pl[i], m), cm = (r, i, m) => CG.handle(r, r.pl[i], m);

// ---------- Client-Harness (wie test/select.test.js) ----------
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
function client() {
  const cl = { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  const el = { innerHTML: '', hidden: true, value: '', style: {}, focus() {}, dataset: {}, classList: cl, firstChild: { classList: cl } };
  function Sock(url) {
    const w = new WS('ws://localhost:' + PORT), me = this;
    Object.defineProperty(this, 'readyState', { get: () => w.readyState });
    this.send = s => w.send(s); this.close = () => w.close();
    w.on('open', () => me.onopen && me.onopen()); w.on('message', d => me.onmessage && me.onmessage({ data: String(d) })); w.on('close', () => me.onclose && me.onclose());
  }
  const ticks = [];
  const ctx = {
    console, setInterval(f) { ticks.push(f); }, setTimeout() {}, clearTimeout() {}, clearInterval() {}, Date, Math, JSON, URLSearchParams, Object, Array, Set, String, Number, parseInt, innerWidth: 1200,
    addEventListener() {}, requestAnimationFrame() {},
    document: { querySelectorAll: () => [], querySelector: s => (s === '#app' || s === '#net') ? el : null, body: { className: '', classList: cl, offsetWidth: 0 }, fullscreenElement: null },
    localStorage: { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = v; } },
    location: { search: '', protocol: 'http:', host: 'localhost:' + PORT, origin: 'http://localhost:' + PORT }, WebSocket: Sock,
    AudioContext: function () {}, navigator: {}, confirm: () => true
  };
  ctx.scrollTo = () => {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'settings.js'), 'utf8'), ctx);
  vm.runInContext(code + '\n;globalThis.__tx=tx;globalThis.__V=()=>V;globalThis.__r=render;', ctx);
  return { html: () => el.innerHTML, st: () => ctx.__V(), tx: o => ctx.__tx(o), render: () => ctx.__r() };
}
const count = (h, re) => (h.match(re) || []).length;
const bars = h => count(h, /class="tl-track"/g) + count(h, /class="tbar/g);

(async () => {
  await new Promise(r => srv.listen(PORT, r));

  section('Flaggen raten: 15 s Flagge, 10 s Antwort statt Flaggenzeit, 3 s Nachbuzzern, 3 s nach richtiger Antwort');
  {
    const r = room(2); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'open');
    let v = FG.view(r, 0).cur;
    ok(T.FLAG === 15000 && near(v.rem, 15000 * SC, 60) && v.tot === 15000 * SC, `Flaggenzeit 15 s (${v.rem} ms skaliert)`);
    fm(r, 0, { t: 'buzz' }); v = FG.view(r, 1).cur;
    ok(v.ph === 'answer' && T.ANSWER === 10000 && near(v.rem, 10000 * SC, 30) && v.tot === 10000 * SC, 'Nach dem Buzzer 10 s Antwortzeit');
    ok(Object.keys(v).filter(k => /^(rem|tot|dl)$/.test(k)).length === 2, 'Nur eine Uhr in der Ansicht (die Flaggenzeit läuft nicht parallel weiter)');
    const t0 = Date.now(); await until(() => r.F.cur.ph !== 'answer', 2000); const dt = Date.now() - t0;
    ok(r.F.cur.ph === 'second' && near(dt, 10000 * SC, 80), `Ohne Antwort endet die Antwortzeit nach 10 s (${dt} ms) – kein Ablauf der Flaggenzeit dazwischen`);
    v = FG.view(r, 1).cur; ok(T.SECOND === 3000 && near(v.rem, 3000 * SC, 30), 'Nachbuzzern: 3 s');
    fm(r, 1, { t: 'buzz' }); fm(r, 1, { t: 'fans', text: FG.NAME[r.F.cur.key] });
    v = FG.view(r, 0).cur; ok(v.ph === 'reveal' && T.REVEAL_OK === 3000 && near(v.rem, 3000 * SC, 30) && v.tot === 3000 * SC, 'Richtige Antwort: Auflösung nur 3 s');
    const n0 = r.F.cur.n, t1 = Date.now(); await until(() => r.F.cur.n === n0 + 1, 2000);
    ok(near(Date.now() - t1, 3000 * SC, 80), `Danach startet automatisch die nächste Flagge (${Date.now() - t1} ms)`);
    // ohne richtige Antwort bleibt die längere Auflösung
    await until(() => r.F.cur.ph === 'open'); fm(r, 0, { t: 'buzz' }); fm(r, 0, { t: 'fans', text: 'Atlantis' }); await until(() => r.F.cur.ph === 'reveal', 2000);
    ok(near(FG.view(r, 0).cur.tot, T.REVEAL * SC, 1), 'Ohne richtige Antwort: normale Auflösung (8 s)');
    FG.stop(r);
  }

  section('Flaggen raten: Überspringen erst bei Zustimmung aller');
  {
    const r = room(3); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'open');
    const n0 = r.F.cur.n;
    fm(r, 0, { t: 'skip' }); ok(r.F.cur.n === n0 && FG.view(r, 2).cur.skip.join() === '0', 'Einer drückt: Runde bleibt, alle sehen die Zustimmung');
    fm(r, 1, { t: 'skip' }); ok(r.F.cur.n === n0 && FG.view(r, 2).cur.skip.length === 2, 'Zwei von drei: Runde bleibt');
    fm(r, 0, { t: 'skip' }); ok(FG.view(r, 1).cur.skip.join() === '1', 'Erneut drücken nimmt die Zustimmung zurück');
    fm(r, 0, { t: 'skip' }); fm(r, 2, { t: 'skip' });
    ok(r.F.cur.n === n0 + 1 && r.F.cur.ph === 'open' && r.F.cur.skip.size === 0, 'Alle drei: sofort die nächste Flagge, Zustimmung zurückgesetzt');
    ok(r.F.last && r.F.last.skipped && r.F.last.n === n0 && r.F.hist === undefined && Object.values(r.F.pts).every(p => p === 0), 'Übersprungen, keine Punkte (kein Spielverlauf mehr, nur die letzte Runde)');
    fm(r, 0, { t: 'buzz' }); fm(r, 0, { t: 'skip' }); fm(r, 1, { t: 'skip' }); fm(r, 2, { t: 'skip' });
    ok(r.F.cur.n === n0 + 2, 'Überspringen geht auch, während jemand antwortet (wenn auch er zustimmt)');
    await until(() => r.F.cur.ph === 'open'); fm(r, 0, { t: 'buzz' }); fm(r, 0, { t: 'fans', text: FG.NAME[r.F.cur.key] });
    const n3 = r.F.cur.n; [0, 1, 2].forEach(i => fm(r, i, { t: 'skip' }));
    ok(r.F.cur.ph === 'reveal' && r.F.cur.n === n3 && r.F.pts[0] === 1, 'In der Auflösung gibt es kein Überspringen');
    await until(() => r.F.cur.n === n3 + 1 && r.F.cur.ph === 'open', 2000);
    fm(r, 0, { t: 'skip' }); fm(r, 1, { t: 'skip' }); r.pl[2].on = false; FG.recheck(r);
    ok(r.F.cur.n === n3 + 2, 'Verlässt der Letzte ohne Zustimmung den Raum, entscheiden die Verbliebenen');
    FG.stop(r);
  }

  section('Flaggen zuordnen: Runde überspringen');
  {
    const r = room(2, { mode: 'Flaggenzuordnen', fzr: 3 }); FG.newGame(r); await until(() => r.F.cur && r.F.cur.ph === 'assign');
    fm(r, 0, { t: 'skip' }); ok(r.F.cur.n === 1 && FG.view(r, 1).cur.skip.join() === '0', 'Einer drückt: Runde bleibt');
    fm(r, 1, { t: 'skip' }); ok(r.F.cur.n === 2 && r.F.cur.ph === 'assign' && r.F.last.skipped, 'Beide: sofort die nächste Runde ohne Wertung');
    fm(r, 0, { t: 'skip' }); fm(r, 1, { t: 'skip' }); fm(r, 0, { t: 'skip' }); fm(r, 1, { t: 'skip' });
    ok(r.F.cur.n === 4 && r.F.extra === 1 && r.phase === 'flag', 'Übersprungene Runden zählen mit; bei 0:0 nach der letzten Runde folgt wie sonst eine Zusatzrunde');
    r.F.pts[0] = 2; fm(r, 0, { t: 'skip' }); fm(r, 1, { t: 'skip' });
    ok(r.phase === 'result' && r.F.over && r.F.res.win[0] === 0, 'Ohne Gleichstand endet das Spiel nach der übersprungenen Runde');
    FG.stop(r);
  }

  section('Länder raten: 3 s Vorrecht, 3 s nach richtiger Antwort, Überspringen');
  {
    const r = room(2, { mode: 'Laenderraten' }); CG.newGame(r); await until(() => r.C.cur && r.C.cur.ph === 'tip');
    cm(r, 0, { t: 'buzz' }); cm(r, 0, { t: 'lans', text: r.C.cur.key === 'FRA' ? 'Deutschland' : 'Frankreich' });
    let v = CG.view(r, 1).cur; ok(v.ph === 'prio' && TC.PRIO === 3000 && near(v.rem, 3000 * CG.SCALE, 30), 'Nach Fehlantwort 3 s Vorrecht für die anderen');
    cm(r, 1, { t: 'buzz' }); cm(r, 1, { t: 'lans', text: COUNTRIES.NAME[r.C.cur.key] });
    v = CG.view(r, 0).cur; ok(v.ph === 'reveal' && near(v.rem, 3000 * CG.SCALE, 30) && v.tot === 3000 * CG.SCALE, 'Richtig: Auflösung nur 3 s');
    const n0 = r.C.cur.n; await until(() => r.C.cur.n === n0 + 1, 2000); ok(r.C.cur.n === n0 + 1, 'Danach automatisch das nächste Land');
    await until(() => r.C.cur.ph === 'tip');
    cm(r, 0, { t: 'skip' }); ok(r.C.cur.n === n0 + 1 && CG.view(r, 1).cur.skip.join() === '0', 'Einer drückt Überspringen: Land bleibt');
    cm(r, 1, { t: 'skip' }); ok(r.C.cur.n === n0 + 2 && r.C.cur.tip === 0 && r.C.last.skipped && r.C.hist === undefined, 'Beide: sofort das nächste Land, Tipps beginnen von vorn');
    CG.stop(r);
  }

  section('Länderumrisse: 3 s Vorrecht, 3 s nach richtiger Antwort, Überspringen');
  {
    const r = room(2, { mode: 'Laenderumrisse' }); CG.newGame(r, 'umriss'); await until(() => r.C.cur && r.C.cur.ph === 'tip');
    cm(r, 0, { t: 'buzz' }); cm(r, 0, { t: 'lans', text: r.C.cur.key === 'FRA' ? 'Deutschland' : 'Frankreich' });
    ok(r.C.cur.ph === 'prio' && TU.PRIO === 3000 && near(CG.view(r, 1).cur.rem, 3000 * CG.SCALE, 30), 'Vorrecht 3 s');
    const n0 = r.C.cur.n; cm(r, 0, { t: 'skip' }); cm(r, 1, { t: 'skip' });
    ok(r.C.cur.n === n0 + 1 && r.C.cur.ph === 'tip' && r.C.cur.sent > 0 && r.C.last.skipped, 'Beide: neuer Umriss, Zeichnung beginnt neu');
    cm(r, 1, { t: 'buzz' }); cm(r, 1, { t: 'lans', text: COUNTRIES.NAME[r.C.cur.key] });
    ok(near(CG.view(r, 0).cur.tot, 3000 * CG.SCALE, 1), 'Richtig: Auflösung nur 3 s');
    CG.stop(r);
  }

  // ---------- Teil 2: zwei echte Clients ----------
  const A = client(), B = client();
  A.tx({ t: 'create', name: 'Arne', av: 0 }); await until(() => A.st() && A.st().code);
  B.tx({ t: 'join', code: A.st().code, name: 'Ben', av: 1 }); await until(() => B.st() && A.st().pl.length === 2);
  const R = rooms.get(A.st().code);
  const start = async (mode, extra) => {
    A.tx({ t: 'tolobby' }); await until(() => A.st().ph === 'lobby');
    A.tx({ t: 'set', k: 'art', v: 'einzel' }); A.tx({ t: 'set', k: 'mode', v: mode }); for (const [k, v] of Object.entries(extra || {})) A.tx({ t: 'set', k, v });
    await until(() => A.st().S.mode === mode); A.tx({ t: 'start' });
  };

  section('Modus-Kachel: 5 s Vorstellung, Umdrehen, 25 s Regeln, Überspringen für alle');
  {
    await start('Flaggenraten');
    await until(() => A.st().ph === 'rules' && B.st().ph === 'rules');
    const Rv = A.st().R;
    ok(Rv.intro * 6 === Rv.tot && Rv.no === 1 && Rv.art === 'einzel', `Vorstellung 5 s, Regeln 25 s (skaliert ${Rv.intro} + ${Rv.tot - Rv.intro} ms), Runde 1, ein Modus`);
    const h0 = A.html();
    ok(/class="mcard enter /.test(h0) && !/mcard[^"]*flip/.test(h0), 'Kachel fährt herein, Vorderseite zuerst');
    ok(h0.includes('mode-flaggenraten.jpg') && h0.includes('class="mc-title">Flaggen raten') && h0.includes('Arne') && h0.includes('Ben') && h0.includes('🎯 Einzelspiel') && h0.includes('Sieger nach den Regeln des Modus'), 'Vorderseite: Bild, Modusname, Spieler, Spielart (Einzelspiel), Wertung');
    ok(h0.includes('15 s pro Flagge, nach dem Buzzer 10 s zum Antworten') && h0.includes('3 s für die anderen') && !/30 s|5 s für die Antwort|Tipp/.test(h0), 'Rückseite: aktuelle Regeln als Stichpunkte, keine veralteten Zeiten');
    A.tx({ t: 'rready' }); await until(() => B.st().R && B.st().R.ready.length === 1);
    ok(B.st().ph === 'rules' && /class="sk y"[^>]*>🦊/.test(B.html()), 'Einer drückt Überspringen: Kachel bleibt, der andere sieht die Zustimmung');
    ok(!/class="mcard enter/.test(A.html()), 'Neu zeichnen spielt die Einfahrt nicht erneut ab');
    A.tx({ t: 'rready' }); await until(() => B.st().R && B.st().R.ready.length === 0);
    ok(B.st().R.ready.length === 0, 'Zustimmung zurückgenommen');
    await until(() => A.st().R && Date.now() >= A.st().rdl - (A.st().R.tot - A.st().R.intro), 1000); A.render();
    ok(/mcard[^"]*flip/.test(A.html()), 'Nach der Vorstellung zeigt die Kachel die Rückseite (Regeln)');
    const t0 = Date.now(); await until(() => A.st().ph === 'flag', 3000);
    ok(A.st().ph === 'flag' && near(Date.now() - t0, Rv.rem, 120), 'Ohne Überspringen startet das Spiel nach Ablauf automatisch');
  }

  section('Flaggen raten mit zwei Clients: ein Zeitbalken, Überspringen synchron');
  {
    await until(() => A.st().f && A.st().f.cur && A.st().f.cur.ph === 'open');
    let h = A.html();
    ok(bars(h) === 1 && h.indexOf('tl-track') < h.indexOf('flagimg'), 'Genau ein Zeitbalken, oberhalb der Flagge');
    ok(/onclick="tx\(\{t:'skip'\}\)"/.test(h) && /id="buzz"/.test(h) && !/id="buzz"[^>]*skip/.test(h), 'Eigener Überspringen-Knopf, getrennt vom Buzzer');
    const n0 = A.st().f.cur.n;
    A.tx({ t: 'skip' }); await until(() => B.st().f.cur.skip.length === 1);
    ok(B.st().f.cur.n === n0 && /class="sk y"[^>]*>🦊/.test(B.html()) && /btn skip on/.test(A.html()) && !/btn skip on/.test(B.html()), 'Zustimmung in Echtzeit beim Mitspieler sichtbar; nur der eigene Knopf ist gedrückt');
    B.tx({ t: 'skip' }); await until(() => A.st().f.cur.n === n0 + 1 && B.st().f.cur.n === n0 + 1);
    ok(A.st().f.cur.n === n0 + 1 && A.st().f.cur.ph === 'open' && B.st().f.cur.skip.length === 0, 'Beide: nächste Flagge bei beiden');
    B.tx({ t: 'buzz' }); await until(() => A.st().f.cur.ph === 'answer');
    h = A.html(); ok(bars(h) === 1 && h.includes('Antwortzeit'), 'Während der Antwort: ein Balken (Antwortzeit)');
    ok(near(A.st().f.cur.rem, B.st().f.cur.rem, 60), 'Beide sehen dieselbe Restzeit');
    B.tx({ t: 'fans', text: FG.NAME[R.F.cur.key] }); await until(() => A.st().f.cur.ph === 'reveal');
    h = A.html(); ok(bars(h) === 1 && !/onclick="fready\(\)"/.test(h) && !/t:'skip'/.test(h), 'Auflösung nach richtiger Antwort: ein Balken, kein „Bereit“, kein Überspringen');
  }

  section('Flaggen zuordnen, Länder raten, Länderumrisse mit zwei Clients');
  for (const [mode, ph, cur] of [['Flaggenzuordnen', 'flag', s => s.f && s.f.cur && s.f.cur.ph === 'assign'], ['Laenderraten', 'guess', s => s.c && s.c.cur && s.c.cur.ph === 'tip'], ['Laenderumrisse', 'guess', s => s.c && s.c.cur && s.c.cur.ph === 'tip']]) {
    await start(mode, mode === 'Flaggenzuordnen' ? { fzt: 60, fzr: 3 } : {});
    await until(() => A.st().ph === 'rules'); A.tx({ t: 'rready' }); B.tx({ t: 'rready' });
    await until(() => cur(A.st()) && cur(B.st()), 6000);
    const get = s => (s.f || s.c).cur, h = A.html();
    const surf = mode === 'Flaggenzuordnen' ? 'ftray' : mode === 'Laenderraten' ? 'gtip' : 'olcv';
    ok(bars(h) === 1 && h.indexOf('tl-track') < h.indexOf(surf), `${mode}: genau ein Zeitbalken, oberhalb der Spielfläche`);
    const n0 = get(A.st()).n;
    B.tx({ t: 'skip' }); await until(() => get(A.st()).skip.length === 1);
    ok(get(A.st()).n === n0 && /class="sk y"[^>]*>🐙/.test(A.html()), `${mode}: einer stimmt zu – Runde bleibt, Anzeige beim anderen`);
    A.tx({ t: 'skip' }); await until(() => get(A.st()).n === n0 + 1 && get(B.st()).n === n0 + 1);
    ok(get(A.st()).n === n0 + 1 && get(B.st()).n === n0 + 1, `${mode}: beide – nächste Runde bei beiden`);
  }

  section('Listen-Modi: kein Überspringen');
  {
    await start('Aufzaehlen', { cat: 'bevoelkerung' });
    await until(() => A.st().ph === 'rules'); A.tx({ t: 'rready' }); B.tx({ t: 'rready' });
    await until(() => A.st().ph === 'game' || A.st().ph === 'draw', 6000); await until(() => A.st().ph === 'game', 6000);
    ok(A.st().ph === 'game' && !/t:'skip'/.test(A.html()), 'Aufzählen: kein Überspringen-Knopf (Züge gehören einzelnen Spielern)');
  }

  section('Glücksrad: Rundennummer und Punkt auf der Kachel');
  {
    A.tx({ t: 'tolobby' }); await until(() => A.st().ph === 'lobby');
    A.tx({ t: 'set', k: 'art', v: 'rad' }); A.tx({ t: 'set', k: 'dm', v: ['Laenderraten', 'Laenderumrisse'] });
    await until(() => A.st().S.dw === 'rad' && A.st().S.art === 'duell' && A.st().S.dm.length === 2); A.tx({ t: 'start' });
    await until(() => A.st().ph === 'rules', 8000);
    const h = A.html();
    ok(A.st().R.art === 'duell' && A.st().R.rad && h.includes('🎡 Duell · Glücksrad') && h.includes('Spiel 1 von 5') && h.includes('1 Punkt</b> für den Sieger'), 'Kachel im Duell mit Glücksrad: Spielart, „Spiel 1 von 5“, 1 Punkt für den Sieger');
  }

  console.log(fail ? `\n${fail} von ${n} Prüfungen FEHLGESCHLAGEN` : `\nALLES OK (${n} Prüfungen)`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
