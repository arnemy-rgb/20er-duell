// v8.1: Luftlinie (Städtedatenbank, Distanzen, Fairness, Gleichstände, Ablauf),
// Ranglisten-Definitionen, Umbenennung „Weißt du sie alle?“, feste Regelbeispiele ohne Spieldaten, übrige Modi unverändert.
// node test/v81.test.js
process.env.D20_META_SCALE = '0.004'; process.env.D20_TURN_SECS = '2'; process.env.D20_FLAG_SCALE = '0.05'; process.env.D20_RANK_SCALE = '0.2';
process.env.D20_LUFT_SCALE = '0.2'; process.env.D20_EIN_SCALE = '0.02'; process.env.D20_NO_FLAGCDN = '1';
const fs = require('fs'), path = require('path'), vm = require('vm');
const S = require('../server.js'), { srv, rooms, DATA, GEO, ALLMODES } = S;
const LUFT = require('../lib/luftlinie.js'), { haversine } = require('../lib/geo.js');
const WebSocket = require('ws');
const PORT = 3296;
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) fail++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const section = t => console.log('\n# ' + t);
const sl = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sl(20); } return false; };
const tx = (w, o) => w.send(JSON.stringify(o));
const mkcl = () => new Promise(r => { const w = new WebSocket('ws://localhost:' + PORT); w.on('message', d => { const m = JSON.parse(d); if (m.t === 'st') w.st = m; }); w.on('open', () => r(w)); });
// Einheitentests mit eigenen Instanzen (ohne Server-Broadcast)
const LX = LUFT.create({ GEO }), EIN = require('../lib/einordnen.js');
const fakeRoom = (np = 2) => ({ pl: [...Array(np)].map((_, i) => ({ id: i, on: true, name: 'P' + i })), M: { llRecent: [] } });

// Client ohne Browser rendern (gleiche Hülle wie test/ui.test.js)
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
vm.runInContext(code + '\n;globalThis.__on=on;globalThis.__go=go;globalThis.__ex=ruleEx;globalThis.__rl=ruleList;globalThis.__ML=ML;', ctx);
const render = st => { ctx.__on({ t: 'left' }); ctx.__on(JSON.parse(JSON.stringify(st))); return el.innerHTML; };
const plain = h => h.replace(/<[^>]+>/g, ' ');

(async () => {
  section('Städtedatenbank');
  {
    const C = GEO.cities, reg = {}; C.forEach(c => { reg[c.region] = (reg[c.region] || 0) + 1; });
    ok(C.length >= 100 && C.length <= 200, 'Städte: ' + C.length + ' (höchstens 200)');
    ok(new Set(C.map(c => c.id)).size === C.length && new Set(C.map(c => c.name)).size === C.length, 'IDs und Namen eindeutig');
    ok(C.every(c => c.id && c.name && c.country && /^[A-Z]{2}$/.test(c.cc) && Number.isFinite(c.lat) && Number.isFinite(c.lon) && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180 && c.gid > 0),
      'Jede Stadt: ID, Name, Land, ISO-Code, Koordinaten, GeoNames-ID');
    ok(['Europa', 'Asien', 'Nordamerika', 'Südamerika', 'Afrika', 'Ozeanien'].every(r => reg[r] >= 8) && Math.max(...Object.values(reg)) <= 0.35 * C.length,
      'Alle Kontinente vertreten, keiner über 35 % (' + JSON.stringify(reg) + ')');
    ok(/GeoNames/.test(GEO.meta.coords) && /WGS84/.test(GEO.meta.method) && /gerundet/.test(GEO.meta.method), 'Koordinatenquelle und Berechnungsmethode dokumentiert');
    const famous = ['Rom', 'Paris', 'London', 'Berlin', 'Madrid', 'New York', 'Los Angeles', 'Tokio', 'Peking', 'Shanghai', 'Mumbai', 'Hanoi', 'Bangkok', 'Sydney', 'Rio de Janeiro', 'Kapstadt', 'Dubai'];
    ok(famous.every(nm => C.some(c => c.name === nm)), 'Alle Beispielstädte der Vorgabe enthalten');
  }

  section('Entfernungen');
  {
    const ids = GEO.cities.map(c => c.id); let sym = true, pos = true, hv = 0, pairs = 0;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = GEO.km(ids[i], ids[j]), b = GEO.km(ids[j], ids[i]); pairs++;
      if (a !== b) sym = false; if (!(a > 0)) pos = false;
      hv = Math.max(hv, Math.abs(a - haversine(GEO.byId[ids[i]], GEO.byId[ids[j]])) / a);
    }
    ok(sym && GEO.km('rom', 'rom') === 0, 'Vertauschte Paare ergeben exakt dieselbe Entfernung (' + pairs + ' Paare)');
    ok(pos, 'Alle Entfernungen positiv');
    ok(hv < 0.006, 'Gegenprobe Großkreis (Haversine, R = 6371,0088 km): höchstens ' + (100 * hv).toFixed(2) + ' % Abweichung (Ellipsoid vs. Kugel)');
    const ref = [['berlin', 'paris', 878], ['rom', 'paris', 1106], ['newyork', 'london', 5570], ['sydney', 'london', 16990], ['tokio', 'newyork', 10850], ['kapstadt', 'kairo', 7230]];
    ok(ref.every(([a, b, d]) => Math.abs(GEO.km(a, b) - d) / d < 0.01), 'Bekannte Luftlinien auf 1 % genau (Berlin–Paris, Rom–Paris, New York–London, Sydney–London, Tokio–New York, Kapstadt–Kairo)');
    ok(GEO.km('berlin', 'paris') + GEO.km('paris', 'rom') >= GEO.km('berlin', 'rom'), 'Dreiecksungleichung');
  }

  section('Aufgaben: Fairness und Abwechslung (seit v8.2: 12 Paare je Runde)');
  {
    let gap = true, dup = true, lim = true, sides = true, cityMax = 0, refRange = true, shortSum = 0;
    const N = 400, regional = { yes: 0, all: 0 };
    for (let k = 0; k < N; k++) {
      const t = LX.raw(new Set()); const all = [t.ref, ...t.pairs], ds = all.map(p => p.d);
      if (t.pairs.length !== LUFT.PER) gap = false;
      for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) if (Math.abs(ds[i] - ds[j]) < LUFT.MIN_GAP(ds[i], ds[j]) - 1e-9) gap = false;
      if (new Set(all.map(p => GEO.key(p.a, p.b))).size !== all.length) dup = false;
      if (t.pairs.some(p => p.d < LUFT.MIN_KM)) lim = false;
      const ns = t.pairs.filter(p => p.d < t.ref.d).length; shortSum += ns; if (!ns || ns === t.pairs.length) sides = false;
      if (t.ref.d < LUFT.REF_MIN || t.ref.d > LUFT.REF_MAX || !LUFT.STAR.includes(t.ref.a) || !LUFT.STAR.includes(t.ref.b)) refRange = false;
      const use = {}; all.forEach(p => { use[p.a] = (use[p.a] || 0) + 1; use[p.b] = (use[p.b] || 0) + 1; }); cityMax = Math.max(cityMax, ...Object.values(use));
      t.pairs.forEach(p => { regional.all++; if (GEO.byId[p.a].region === GEO.byId[p.b].region) regional.yes++; });
    }
    ok(gap, 'Genau 12 Paare; Mindestabstand eingehalten: alle 13 Entfernungen einer Runde liegen mindestens 250 km bzw. 7 % auseinander (' + N + ' Runden)');
    ok(dup, 'Keine doppelten Städtepaare innerhalb einer Runde (auch nicht vertauscht)');
    ok(lim && refRange, 'Paare ab 300 km; Referenz zwischen 1.000 und 9.000 km und zwischen zwei besonders bekannten Städten');
    ok(sides, 'Jede Runde hat Paare kürzer und länger als die Referenz (im Mittel ' + (shortSum / N).toFixed(1) + ' von 12 kürzer)');
    ok(cityMax <= 2, 'Jede Stadt höchstens zweimal je Runde');
    ok(regional.yes / regional.all > 0.3 && regional.yes / regional.all < 0.8, 'Mischung aus regionalen und interkontinentalen Paaren (' + Math.round(100 * regional.yes / regional.all) + ' % regional)');
    // keine Wiederholung über Runden: wie auf dem Server die letzten 150 Paare meiden
    let recent = [], keys = [];
    for (let rd = 0; rd < 11; rd++) { const t = LX.task(new Set(recent)), ks = [t.ref, ...t.items].map(x => x.key); keys.push(...ks); recent = ks.concat(recent).slice(0, LUFT.RECENT); }
    ok(new Set(keys).size === keys.length, 'Keine Wiederholung eines Städtepaars in elf Runden hintereinander (' + keys.length + ' Paare)');
  }

  section('Einordnen, Prüfung und Sonderregel bei Gleichstand (lib/einordnen.js)');
  {
    const mk = more => { const out = []; return { out, X: EIN.create({ bcast() {}, onRound: (r, e, o) => { out.push(o); return null; }, onDone() {}, more }) }; };
    const room1 = () => Object.assign(fakeRoom(2), { phase: 'lobby' });
    const rp = (E, i) => E.chain.filter(j => E.all[j].o < E.all[i].o).length;
    { const { X, out } = mk(() => LX.task()), r = room1(), t = LX.task();
      X.start(r, { no: 1, order: [0, 1], task: t, hide: true });
      const v = X.view(r), E = r.E;
      ok(v.items.length === 13 && v.pool.length === 12 && v.chain.length === 1 && v.items[0].ref && v.items[0].v === undefined, 'Start: Referenz nur als Städtepaar (ohne Entfernung) in der Reihenfolge, 12 Paare ungeordnet');
      ok(v.items.slice(1).every(x => x.v === undefined && !x.a.l && !x.b.l) && v.pool.every(i => i >= 1 && i <= 12) && new Set(v.pool).size === 12, 'Offene Paare ohne Entfernung und ohne Länder, jedes genau einmal');
      X.handle(r, r.pl[1], { t: 'eput', item: 1, pos: 0 }); ok(E.placed.size === 0, 'Nur der Spieler am Zug darf einordnen');
      const seq = [];
      for (let k = 0; k < 12; k++) { seq.push(E.active); const i = E.pool.find(x => !E.placed.has(x)); X.handle(r, r.pl[E.active], { t: 'eput', item: i, pos: rp(E, i) }); }
      ok(seq.join('') === '010101010101', 'Die Spieler wechseln sich nach jeder richtigen Antwort ab');
      ok(E.ph === 'play' && E.ext === 1 && out.length === 0 && E.alive.size === 2, 'Alle 12 richtig, beide noch dabei: Verlängerung mit neuer Aufgabe');
      X.stop(r); }
    { const { X, out } = mk(), r = room1(), t = LX.task(); X.start(r, { no: 1, order: [0, 1], task: t, hide: true }); const E = r.E;
      const i = E.pool[0], right = rp(E, i), wrong = right === 0 ? 1 : 0;
      X.handle(r, r.pl[0], { t: 'eput', item: i, pos: wrong });
      ok(E.ph === 'reveal' && E.res.win === 1 && out.length === 1 && out[0].win[0] === 1 && E.out[0].dir === (wrong > right ? 'oben' : 'unten'), 'Falsch eingeordnet: zu zweit ist die Runde vorbei, der andere gewinnt; Hinweis „weiter nach ' + E.out[0].dir + '“');
      X.handle(r, r.pl[1], { t: 'eput', item: E.pool.find(x => !E.placed.has(x)), pos: 0 }); ok(out.length === 1 && E.placed.size === 1, 'Danach keine Eingaben mehr');
      ok(E.chain.every((x, j) => !j || E.all[x].o >= E.all[E.chain[j - 1]].o), 'Der falsche Eintrag steht an seiner richtigen Stelle, die Reihenfolge bleibt sortiert');
      X.stop(r); }
    // Sonderregel: praktisch gleiche Entfernungen zählen in beiden Reihenfolgen
    ok(LUFT.MIN_GAP(1000, 1050) === 250 && Math.abs(LUFT.MIN_GAP(10000, 9000) - 700) < 1e-6 && LUFT.TIE(5000, 5020) && !LUFT.TIE(5000, 5100), 'Mindestabstand 250 km / 7 %, praktisch gleich = unter 10 km bzw. 0,5 %');
    for (const pos of [0, 1]) { const { X } = mk(), r = room1(), t = LX.task(); t.items[0].o = t.ref.o + 5; X.start(r, { no: 1, order: [0, 1], task: t });
      X.handle(r, r.pl[0], { t: 'eput', item: 1, pos }); ok(r.E.ok.has(1) && r.E.ph === 'play', 'Praktisch gleiche Entfernung (5 km Unterschied): „' + (pos ? 'kürzer' : 'länger') + '“ zählt'); X.stop(r); }
  }

  section('Zeit');
  {
    const out = [], X = EIN.create({ bcast() {}, onRound: (r, e, o) => { out.push(o); return null; }, onDone() {} }), r = fakeRoom(2);
    X.start(r, { no: 1, order: [1, 0], task: LX.task() });
    await until(() => r.E.ph === 'reveal', EIN.T.PLACE * 0.02 + 2000);
    ok(r.E.ph === 'reveal' && out.length === 1 && out[0].win[0] === 0 && r.E.out[0].why === 'zeit', 'Zeit abgelaufen: zählt wie ein Fehler, der andere gewinnt');
    X.stop(r);
  }

  section('Ranglisten und Listen: Definitionen');
  {
    const L = id => DATA.byId[id];
    ok(!L('staedte') && L('ballungsraeume') && /Ballungsr/.test(L('ballungsraeume').n) && /keine Stadtgebiete/.test(L('ballungsraeume').desc), 'Die UN-Agglomerationsliste heißt „Größte Ballungsräume der Welt“ (keine Städte)');
    const eu = L('staedte_eu');
    ok(eu && /Stadtgebiet/.test(eu.n) && /Stadtgrenze/.test(eu.desc) && /keine Ballungsräume/.test(eu.desc) && eu.items.length === 20, 'Größte Städte der EU: nur Einwohner im Stadtgebiet (Stadtgrenze), im Titel benannt');
    ok(/Ankünfte/.test(L('tourismus').desc) || /Ankünfte/.test(L('tourismus').u), 'Meistbesuchte Länder: einheitlich internationale Touristenankünfte (' + L('tourismus').y + ')');
    ok(/UN World Population Prospects/.test(L('bevoelkerung').src) && L('bevoelkerung').y === 2024, 'Bevölkerung: UN World Population Prospects, Bezugsjahr 2024');
    const ranks = DATA.lists.filter(l => l.type === 'rank');
    const mono = l => { const s = l.items.slice().sort((a, b) => a.rank - b.rank); const asc = l.sort && l.sort.dir === 'asc'; return s.every((it, i) => i === 0 || it.v == null || s[i - 1].v == null || (asc ? it.v >= s[i - 1].v : it.v <= s[i - 1].v)); };
    ok(ranks.every(mono), 'Alle ' + ranks.length + ' Ranglisten: Ränge passen zur Wertreihenfolge');
    ok(ranks.every(l => l.src && l.y && l.desc && l.sort && l.sort.by), 'Jede Rangliste hat Quelle, Bezugsjahr, Definition und Sortiermerkmal');
    const ap = L('flughaefen_pax');
    ok(ap && ap.items.filter(i => i.rank === 4).length === 5 && /1 %/.test(ap.desc), 'Sonderregel: Werte unter 1 % Abstand teilen sich den Platz und stehen in der Beschreibung');
  }

  section('„Weißt du sie alle?“');
  {
    const az = DATA.lists.filter(l => S.fits(l, { mode: 'Aufzaehlen', ans: 'text', maxd: 2 }));
    ok(az.length >= 60 && az.every(l => l.fixed), az.length + ' Listen, alle mit fester Anzahl gültiger Lösungen');
    ok(az.filter(l => l.type === 'set').length > az.filter(l => l.type === 'rank').length, 'Vor allem Mengenlisten (' + az.filter(l => l.type === 'set').length + ' Mengen, ' + az.filter(l => l.type === 'rank').length + ' Ranglisten)');
    ok(!az.some(l => l.count > 70 && l.type === 'set'), 'Keine Mengen über 70 Einträge (z. B. alle 194 Hauptstädte)');
    const expect = { nachbarn_chn: 14, nachbarn_rus: 14, nachbarn_bra: 10, nordostsee: 14, schwarzkaspisch: 10, eu: 27, euro: 26, buchstabe_m: 18 };
    ok(Object.entries(expect).every(([id, c]) => DATA.byId[id] && DATA.byId[id].count === c && new Set(DATA.byId[id].items.map(i => i.key)).size === c), 'Neue und bekannte Mengenlisten mit exakter Anzahl: ' + Object.keys(expect).join(', '));
    const { match } = require('../lib/match.js'), L = DATA.byId.nordostsee;
    ok(match('Großbritannien', L.items, DATA.global).item.key === 'GBR' && match('England', L.items, DATA.global).item.key === 'GBR' && match('Niederlande', L.items, DATA.global).item.key === 'NLD' && match('Holland', L.items, DATA.global).item.key === 'NLD' && match('Daenemark', L.items, DATA.global).item.key === 'DNK',
      'Alternative Schreibweisen und Synonyme werden erkannt (Großbritannien/England, Niederlande/Holland, Daenemark)');
    ok(!match('Italien', L.items, DATA.global) || !match('Italien', L.items, DATA.global).item, 'Nicht zur Liste gehörende Antworten zählen nicht (Italien liegt an keinem der beiden Meere)');
    ok(DATA.lists.every(l => l.count >= 10), 'Alle Listen haben mindestens 10 Einträge (bei bis zu 8 Spielern kommt jeder dran)');
  }

  section('Spielablauf über WebSocket: Luftlinie, Glücksrad');
  await new Promise(r => srv.listen(PORT, r));
  const A = await mkcl(), B = await mkcl();
  tx(A, { t: 'create', name: 'Arne', av: 0, S: { dm: ['Aufzaehlen'] } }); await until(() => A.st);
  tx(B, { t: 'join', code: A.st.code, name: 'Ben', av: 1 }); await until(() => B.st && A.st.pl.length === 2);
  const R = () => rooms.get(A.st.code);
  const fresh = async set => {
    tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
    for (const [k, v] of Object.entries(set)) tx(A, { t: 'set', k, v });
    await until(() => Object.entries(set).every(([k, v]) => JSON.stringify(A.st.S[k]) === JSON.stringify(v)));
    tx(A, { t: 'start' });
  };
  {
    ok(ALLMODES.includes('Luftlinie') && !A.st.mw.Luftlinie, 'Luftlinie in der Modusauswahl spielbar');
    await fresh({ art: 'einzel', mode: 'Luftlinie' });
    await until(() => A.st.ph === 'rules'); ok(A.st.R.mode === 'Luftlinie' && !A.st.R.list && A.st.R.rot, 'Regel-Kachel vor dem Spiel, ohne Liste, reihum');
    tx(A, { t: 'rready' }); tx(B, { t: 'rready' });
    await until(() => A.st.ph === 'reihe' && A.st.e && A.st.e.ph === 'play');
    const e = A.st.e, W = () => [A, B][R().E.active];
    ok(e.n === 12 && e.chain.length === 1 && e.items[0].ref && e.items.every(x => x.v === undefined), 'Runde: Referenz in der Reihenfolge, 12 Paare – alles ohne Entfernung');
    const E = R().E, rp = i => E.chain.filter(j => E.all[j].o < E.all[i].o).length;
    for (let k = 0; k < 4; k++) { const i = E.pool.find(x => !E.placed.has(x)); tx(W(), { t: 'eput', item: i, pos: rp(i) }); await until(() => E.placed.has(i) && A.st.e.done === k + 1 && B.st.e.done === k + 1); }
    ok(!/"v":/.test(JSON.stringify(B.st.e.items)) && !/\d km/.test(render(B.st)), 'Auch nach 4 eingeordneten Paaren: keine Entfernungen im Datenstrom oder in der Ansicht');
    const loser = E.active, i5 = E.pool.find(x => !E.placed.has(x)); tx(W(), { t: 'eput', item: i5, pos: rp(i5) ? 0 : E.chain.length });
    await until(() => A.st.e.ph === 'reveal');
    ok(A.st.e.res.win === 1 - loser && A.st.P.pts[1 - loser] === 1 && A.st.P.ziel === 3, 'Fehler: der andere gewinnt die Runde, 1 Punkt im Einzelspiel (Ziel 3)');
    const h = render(A.st);
    ok(/Luftlinie/.test(h) && /\d km/.test(h) && !/undefined|NaN/.test(h), 'Auflösung mit Entfernungen, ohne Fehler');
  }
  {
    await fresh({ art: 'duell', dm: ['Luftlinie', 'Laenderumrisse'], dw: 'rad', cat: 'rand' });
    await until(() => A.st.ph === 'wheel'); ok(A.st.W.opts.join() === 'Luftlinie,Laenderumrisse', 'Glücksrad mit den gewählten Modi');
    tx(A, { t: 'veto', v: false }); tx(B, { t: 'veto', v: false });
    await until(() => A.st.ph === 'rules'); const m = A.st.R.mode; tx(A, { t: 'rready' }); tx(B, { t: 'rready' });
    await until(() => (m === 'Luftlinie' ? A.st.ph === 'reihe' : A.st.ph === 'guess'));
    ok(m === 'Luftlinie' ? !!A.st.e : !!A.st.c, 'Glücksrad-Runde startet den gezogenen Modus (' + m + ')');
    tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
  }

  section('Umbenennung „Weißt du sie alle?“');
  {
    ok(ctx.__ML('Aufzaehlen') === 'Weißt du sie alle?', 'Modusname im Client');
    const strs = (code.replace("for(const o of ['Klassisch','Aufzählen'])", '').match(/'[^'\n]*Aufzählen[^'\n]*'|`[^`]*Aufzählen[^`]*`/g) || []);
    ok(!strs.length, 'Kein sichtbarer Text „Aufzählen“ mehr im Client (nur die Umstellung alter Statistiken)');
    ctx.__on({ t: 'left' }); ctx.__go('rules'); const rules = el.innerHTML;
    ok(/Weißt du sie alle\?/.test(rules) && !/Aufzählen/.test(rules), 'Regelseite: neuer Name');
    tx(A, { t: 'set', k: 'art', v: 'einzel' }); tx(A, { t: 'set', k: 'mode', v: 'Aufzaehlen' }); await until(() => A.st.S.mode === 'Aufzaehlen' && A.st.S.art === 'einzel');
    const lob = render(A.st);
    ok(/Weißt du sie alle\?/.test(lob) && !/Aufzählen/.test(lob) && !/st\('n'/.test(lob), 'Lobby: neuer Name; keine Einstellung „Einträge“ mehr (es werden immer alle gesucht)');
    await fresh({ art: 'einzel', mode: 'Aufzaehlen', cat: 'nachbarn_bra', ans: 'text' });
    await until(() => A.st.ph === 'game' && A.st.g.T && !A.st.g.T.done);
    const g = render(A.st);
    ok(/Weißt du sie alle\?/.test(g) && /0 von 10 gefunden/.test(g) && A.st.g.size === 10, 'Spielansicht: Modusname, Gesamtzahl und Fortschritt („0 von 10 gefunden“)');
    tx(A, { t: 'tolobby' }); await until(() => A.st.ph === 'lobby');
    ctx.__on({ t: 'left' }); ctx.__go('stats'); ok(!/Aufzählen/.test(el.innerHTML), 'Statistik: neuer Name');
  }

  section('Regelkarten: feste Beispiele ohne Spieldaten');
  {
    const modes = ['Aufzaehlen', 'Reihenfolge', 'Luftlinie', 'Flaggenraten', 'Flaggenzuordnen', 'Laenderraten', 'Laenderumrisse', 'Schaetzen'];
    const ex = modes.map(m => ctx.__ex(m));
    ok(ex.every(h => h && /Beispiel/.test(h) && /erfunden/.test(h)), 'Jeder der 8 Modi hat ein Beispiel, als „Beispiel – erfunden“ markiert');
    ok(modes.every((m, i) => ctx.__ex(m) === ex[i] && ctx.__ex(m) === ctx.__ex(m)), 'Beispiele sind fest (bei jedem Aufruf gleich)');
    ok(/Städte A bis E/.test(ex[2]) && !/\d km/.test(ex[2]), 'Luftlinie: erfundene Städte, nur Städtepaare (keine Entfernungen)');
    // kein Beispiel darf echte Spieldaten enthalten: Ländernamen, Städte der Datenbank, Listennamen, Listeneinträge
    const words = new Set();
    DATA.lists.forEach(l => { words.add(l.n); l.items.forEach(it => { words.add(it.name); }); });
    GEO.cities.forEach(c => { words.add(c.name); words.add(c.country); });
    const txt = ex.map(plain).join(' ');
    const hit = [...words].filter(w => w && w.length >= 4 && new RegExp('(^|[^A-Za-zÄÖÜäöüß])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-zÄÖÜäöüß])').test(txt));
    ok(!hit.length, 'Kein Beispiel enthält Länder, Städte, Listen oder Listeneinträge aus der Spieldatenbank' + (hit.length ? ': ' + hit.join(', ') : ''));
    const st = JSON.parse(JSON.stringify(A.st)); st.ph = 'rules'; st.R = { id: 'x', intro: 0, no: 1, art: 'einzel', ziel: 3, mode: 'Luftlinie', list: null, rem: 20000, tot: 25000, ready: [] };
    const h = render(st); ok(/class="ex"/.test(h) && /class="mc-rules"/.test(h), 'Modus-Kachel zeigt Regeln und Beispiel');
  }

  console.log('\n' + (fail ? fail + ' FEHLER' : 'ALLES OK') + ' (' + n + ' Prüfungen)');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
