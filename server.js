// 20er-Duell – Geografie Edition: Mehrspieler-Server (statische Dateien + WebSocket-Räume)
// Start: npm install && node server.js   (Port über PORT ändern)
//
// Aufbau:
//  - lib/wertung.js    Spielverwaltung und Punktesystem (Spieltyp, feste Reihenfolge, aktiver Spieler, Punkte, Sieg bei 3)
//  - lib/einordnen.js  Rundenablauf für Reihenfolge und Luftlinie (ein aktiver Spieler, erster Fehler beendet die Runde)
//  - lib/reihenfolge.js, lib/luftlinie.js  Aufgaben für diese Runden
//  - lib/flaggame.js, lib/countryguess.js, lib/zuordnen.js und das Listen-Spiel hier unten: Modi mit eigenem Ablauf;
//    ihr Sieger bekommt 1 Punkt im Spielstand
//  - dieser Server: Räume, Lobby, Abstimmung, Glücksrad, Modus-Kachel, Ablaufsteuerung zwischen den Runden
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { match } = require('./lib/match.js');
const DATA = require('./lib/lists.js').load(path.join(__dirname, 'data'));
const FLAGS = require('./lib/flaggame.js');
const WERT = require('./lib/wertung.js');
const RF = require('./lib/reihenfolge.js');

const ROOT = path.join(__dirname, 'public'), PORT = process.env.PORT || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
const AMODE = 'Aufzaehlen'; // Listen-Modus mit Zügen, heißt im Spiel „Weißt du sie alle?“
const RMODE = 'Reihenfolge', LMODE = 'Luftlinie'; // Zug-Runden: ein aktiver Spieler, Fehler → Punkt für den Nächsten
const ROTMODES = [RMODE, LMODE];
const ZMODE = 'Zuordnen'; // Ranglisten mit vollständiger Auswahlliste, alle gleichzeitig (lib/zuordnen.js)
const FMODES = ['Flaggenraten', 'Flaggenzuordnen']; // Buzzer-Duelle ohne Liste
const GMODE = 'Laenderraten'; // Länder raten: fünf Tipps, Buzzer, Globus oder Namenseingabe
const UMODE = 'Laenderumrisse'; // Länderumrisse: der Umriss wird gezeichnet, Buzzer, Namenseingabe
const COUNTS = [10, 15, 20, 30, 50, 0]; // 0 = alle
const ALLMODES = [AMODE, RMODE, ZMODE, LMODE, ...FMODES, GMODE, UMODE];
const LISTMODES = [AMODE, ZMODE]; // Modi, die je Spiel eine Liste brauchen (Abstimmung, Zufall, feste Liste)
const ARTS = ['duell', 'einzel']; // Duell (mehrere Spiele, steigende Punktwerte) oder Einzelspiel (ein Modus)
const EZIEL = 3; // Einzelspiel Reihenfolge/Luftlinie: wer zuerst 3 Runden gewinnt
const SD = require('./public/settings.js'); // Duell-Einstellungen: Werte, Standards, Relevanz je Modus (auch im Client)
const CATMODES = SD.CATMODES; // Modi mit Liste aus der Datenbank (Listenauswahl in den Einstellungen)
const MAXP = 8; // Spieler je Raum
const DUEL = require('./lib/duel.js'); // Glücksrad und Veto
const VOTE_N = 4;
const FAST = process.env.D20_FAST === '1'; // nur für Tests: kurze Übergänge
// Abläufe zwischen den Runden (Glücksrad, Veto, Regeln, Zwischenstand); D20_META_SCALE verkürzt sie in Tests
const MSC = +process.env.D20_META_SCALE || (FAST ? 0.05 : 1), mms = x => Math.max(1, Math.round(x * MSC));
const WHEEL_MS = 5200, VETO_MS = 12000, SHOW_MS = 2600, INTRO_MS = 5000, RULES_MS = INTRO_MS + 25000, ROUND_NEXT_MS = 45000; // Modus-Kachel: 5 s Vorstellung, dann 25 s Regeln
const SHORT_MS = INTRO_MS; // Modus-Kachel, wenn der Modus in dieser Partie schon gespielt wurde: nur 5 s Vorstellung
const NEXT_AUTO = () => +process.env.D20_NEXT_MS || mms(ROUND_NEXT_MS); // Zwischenstand: automatisch weiter (in Tests getrennt einstellbar)
const VOTE_MS = 60000, VOTE_SHOW_MS = FAST ? 200 : 3500, DRAW_MS = FAST ? 100 : 2600, NEXT_MS = FAST ? 30 : 1400;
const ZUL = require('./lib/zuordnen.js');
const META = DATA.lists.map(l => ({ id: l.id, n: l.n, d: l.d, cat: l.cat, type: l.type, count: l.count, top: l.top || 0, sort: l.sort || null, u: l.u || '', fixed: !!l.fixed, alle: !!l.alle,
  zok: l.type === 'rank' && ZUL.enough(ZUL.scope(l, 20)), rmax: l.type === 'rank' ? RF.maxN(l) : 0, map: !!l.map, mw: l.mapWhy || '', pts: l.pts || '', ver: l.ver ? l.ver.s : '' }));
// Namen aller Staaten (für Kartenantworten, auch wenn das Land nicht in der Liste ist)
const STATE_NAME = {};
for (const L of DATA.lists) for (const it of L.items) if (/^[A-Z]{3}$/.test(it.key) && !STATE_NAME[it.key]) STATE_NAME[it.key] = it.name;
const rooms = new Map();
const isOn = r => id => { const p = r.pl[id]; return !!(p && p.on); };

// ---------- Spielmodi mit eigenem Ablauf: der Sieger bekommt 1 Punkt im Spielstand (gameOver) ----------
const COUNTRIES = require('./lib/countries.js').create(DATA);
const TIPDB = require('./lib/ctips.js').load();
const OUTL = require('./lib/outlines.js').load();
const CG = require('./lib/countryguess.js').create({ C: COUNTRIES, TIPDB, OUTL, TOP60: require('./lib/countries.js').TOP60, bcast: r => bcast(r), push: (r, m) => r.pl.forEach(p => send(p.ws, m)),
  onFinish: (r, F) => gameOver(r, F.res.win, F.kind === 'umriss' ? 'Länderumrisse' : 'Länder raten') });
const FG = FLAGS.create({ DATA, match, bcast: r => bcast(r), onFinish: (r, F) => gameOver(r, F.res.win, F.kind === 'raten' ? 'Flaggen raten' : 'Flaggen zuordnen') });
const ZU = require('./lib/zuordnen.js');
const ZK = ZU.create({ bcast: r => bcast(r), onFinish: (r, K) => gameOver(r, K.res.win, K.L.n) });
// ---------- Zug-Runden: Reihenfolge und Luftlinie ----------
const GEO = require('./lib/geo.js').load();
const LLM = require('./lib/luftlinie.js'), LLT = LLM.create({ GEO });
// Einordnen-Spiel: der Sieger (der letzte verbliebene Spieler) bekommt den Punktwert des Spiels; nach der Auflösung
// geht es weiter (oder zum Gewinnerbildschirm). more = neue Aufgabe für die Verlängerung.
const EN = require('./lib/einordnen.js').create({ bcast: r => bcast(r), isOn: r => isOn(r),
  onRound: (r, E, out) => {
    const P = r.P; if (!P || !P.cur || P.cur.done || P.cur.no !== E.no) return null;
    r.lastGame = { mode: E.mode, list: E.task.list ? E.task.list.n : null };
    return WERT.close(P, E.no, out);
  },
  onDone: r => { if (r.P && r.P.over) { matchEnd(r); return bcast(r); } afterRound(r); },
  more: (r, E) => E.mode === LMODE ? llTask(r) : rfTask(r) });
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];

const srv = http.createServer((req, res) => {
  let p; // fehlerhafte Adressen (z. B. von Scannern im Netz) dürfen den Server nicht beenden
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.includes('\0')) throw 0; }
  catch (e) { res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Ungültige Adresse'); }
  if (p === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (p.startsWith('/flag/')) return FLAGS.serveFlag(res, p.slice(6)); // Flaggenbild unter zufälliger Kennung
  if (process.env.D20_TEST_PEEK === '1' && p === '/__peek') { // nur für automatisierte Browser-Tests (ist im normalen Betrieb aus)
    const r = rooms.get(new URL(req.url, 'http://x').searchParams.get('code')), c = r && ((r.F && r.F.cur) || (r.C && r.C.cur));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (r && r.E && r.phase === 'reihe') return res.end(JSON.stringify({ sol: r.E.all.map((_, i) => i).sort((a, b) => r.E.all[a].o - r.E.all[b].o), active: r.E.active }));
    return res.end(JSON.stringify(c ? { key: c.key || null, name: c.key ? FG.NAME[c.key] : null, flags: c.flags ? c.flags.map(f => ({ key: f.key, name: FG.NAME[f.key] })) : null } : {}));
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nicht gefunden'); }
    const h = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' };
    if (p.startsWith('/vendor/') || p.startsWith('/art/') || p.startsWith('/fonts/')) h['Cache-Control'] = 'public, max-age=86400';
    res.writeHead(200, h); res.end(data);
  });
});
const wss = new WebSocketServer({ server: srv, maxPayload: 4096 });
const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const newCode = () => { let c; do { c = [...Array(4)].map(() => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join(''); } while (rooms.has(c)); return c; };

// ---------- Listen: Umfang und Eignung ----------
// Zentrale Regel: Begrenzte Listen (L.fixed) immer vollständig, offene Listen nach Rundengröße.
// Vollständige Ranglisten (L.top) speichern alle Einträge; „Weißt du sie alle?“ sucht die Top N.
function playable(L, n) {
  if (L.top) { const it = L.items.filter(i => i.rank <= L.top); return { items: it, need: it.length, fixed: true }; }
  if (L.fixed) return { items: L.items, need: L.count, fixed: true };
  const k = n ? Math.min(n, L.count) : L.count;
  return { items: L.items, need: k, fixed: false };
}
const label = (L, need) => L.top ? 'Top ' + need + ' – alle Plätze'
  : L.fixed ? (L.type === 'rank' ? 'Top ' + L.count + ' – alle Plätze' : 'alle ' + L.count + ' Einträge') : (need >= L.count ? 'alle ' + L.count + ' Einträge' : need + ' von ' + L.count + ' nennen');
const zlabel = (L, items) => (items.length >= L.count ? 'alle ' + items.length + ' Plätze' : 'Top ' + items.length) + ' · ' + Math.ceil(items.length / ZU.PER) + ' Runden';
// Passt eine Liste zu Antwortmodus und Spielmodus?
//  - „Weißt du sie alle?“: nur Listen mit fester Lösungsmenge (L.alle), gesucht werden alle Einträge
//  - „Reihenfolge“: Ranglisten mit genug klar unterscheidbaren Werten für die gewählte Aufgabengröße (S.ordn)
//  - „Zuordnen“: Ranglisten mit mindestens 10 Plätzen im Spielumfang; Antworten kommen aus der Auswahlliste
function fits(L, S, mode) {
  const m = mode || S.mode, zu = m === ZMODE;
  if (m === RMODE) return RF.enough(L, S.ordn);
  if (S.ans === 'map' && !L.map && !zu) return false;
  if (m === AMODE && !L.alle) return false;
  if (zu && L.type !== 'rank') return false;
  if (zu && !ZU.enough(ZU.scope(L, S.zn))) return false;
  return true;
}
const eligible = (S, mode) => DATA.lists.filter(L => L.d <= S.maxd && fits(L, S, mode));
function whyNot(L, S) {
  const zu = S.mode === ZMODE;
  if (S.mode === RMODE) return RF.whyNot(L, S.ordn);
  if (S.mode === AMODE && !L.alle) return 'Zu groß für „Weißt du sie alle?“ – dort werden alle Einträge gesucht.';
  if (zu && L.type !== 'rank') return '„Zuordnen“ gibt es nur für Ranglisten.';
  if (zu && !ZU.enough(ZU.scope(L, S.zn))) return 'Zu wenige Plätze für „Zuordnen“ (mindestens ' + ZU.MIN + ').';
  if (S.ans === 'map' && !L.map && !zu) return 'Diese Liste gibt es nur mit Texteingabe: ' + (L.mapWhy || 'auf dem Globus nicht sinnvoll spielbar.');
  return null;
}

// ---------- Sicht auf den Raum ----------
function gview(r) {
  const G = r.G, T = r.T, rk = G.L.type === 'rank', mp = r.S.ans === 'map';
  const g = {
    id: G.id, cat: { id: G.L.id, n: G.L.n, u: G.L.u || '', type: G.L.type, d: G.L.d, fixed: !!G.L.fixed, theme: G.L.cat, map: !!G.L.map, sort: G.L.sort || null }, mode: G.mode, ans: r.S.ans,
    size: G.size, total: G.L.top ? G.items.length : G.L.count, lbl: G.lbl, round: G.round, order: G.order,
    pl: G.pl.map(p => ({ id: p.id, name: p.name, av: p.av, lives: p.lives, pts: p.pts, n: p.n, avg: p.times.length ? p.times.reduce((a, b) => a + b, 0) / p.times.length : null })),
    placed: G.log.map(x => ({ r: rk ? x.it.rank : 0, n: x.it.name, v: rk ? x.it.v : null, p: x.p, pt: G.pt.get(x.it.key), k: mp ? x.it.key : undefined })),
    ev: G.ev, wrong: G.wrong, last: rk ? G.lastRank : null, ranks: rk ? G.items.map(i => i.rank) : null,
    lv: G.lv || 3,
    T: T && { id: T.id, pid: T.pid, rem: T.dl ? Math.max(0, T.dl - Date.now()) : null, secs: T.secs, done: T.done, msg: T.msg, cls: T.cls, bad: T.bad || null }
  };
  if (G.over) g.res = G.res;
  return g;
}
function vview(r) {
  const V = r.V; if (!V) return null;
  return { id: V.id, opts: V.opts, voted: Object.keys(V.votes).map(Number), mine: null, rem: Math.max(0, V.dl - Date.now()), res: V.res };
}
function bcast(r) {
  const ph = r.phase, g = r.G && ['draw', 'game', 'result', 'ende'].includes(ph) ? gview(r) : null, vv = ph === 'vote' ? vview(r) : null;
  const warn = lobbyWarn(r.S), res = ph === 'result' || ph === 'ende';
  r.pl.forEach(p => {
    if (!p.ws) return;
    const v = { t: 'st', code: r.code, me: p.id, host: r.hp.id, ph, S: r.S, warn, mw: ph === 'lobby' ? modeWarns(r.S) : undefined, maxp: MAXP, cats: META, counts: COUNTS, pl: r.pl.map(q => ({ id: q.id, name: q.name, av: q.av, on: q.on })) };
    if (g) v.g = g;
    if (r.F && (ph === 'flag' || res)) v.f = FG.view(r, p.id);
    if (r.C && (ph === 'guess' || res)) v.c = CG.view(r, p.id);
    if (r.K && (ph === 'rank' || res)) v.k = ZK.view(r, p.id);
    if (r.E && (ph === 'reihe' || ph === 'ende')) v.e = EN.view(r, p.id);
    if (ph === 'lobby' && r.S.dm.includes('Flaggenzuordnen')) v.fpool = FG.poolFor(r.S).length;
    if (vv) v.V = Object.assign({}, vv, { mine: r.V.votes[p.id] ?? null });
    metaView(r, v, p);
    send(p.ws, v);
  });
}
// Ist ein Modus mit diesen Einstellungen spielbar? null = ja, sonst der Grund
function modeWarn(S, m) {
  const X = Object.assign({}, S, { mode: m });
  if (FMODES.includes(m)) return FG.validate(X);
  if (m === GMODE) return CG.KEYS().length >= 20 ? null : 'Die Tippdatenbank für „Länder raten“ fehlt (data/country-tips.json).';
  if (m === UMODE) return CG.KEYS('umriss').length >= 20 ? null : 'Die Umrissdaten für „Länderumrisse“ fehlen (data/outlines.json).';
  if (m === LMODE) return GEO.cities.length >= 20 ? null : 'Die Städtedaten für „Luftlinie“ fehlen (data/cities.json).';
  const fixedL = !isRad(S) && DATA.byId[S.cat];
  if (fixedL) return whyNot(fixedL, X);
  return eligible(X, m).length ? null : m === RMODE ? 'Keine Rangliste passt zu diesen Einstellungen.' : 'Keine Liste passt zu diesen Einstellungen.';
}
const MNAME = { Aufzaehlen: 'Weißt du sie alle?', Reihenfolge: 'Reihenfolge', Zuordnen: 'Zuordnen', Luftlinie: 'Luftlinie', Flaggenraten: 'Flaggen raten', Flaggenzuordnen: 'Flaggen zuordnen', Laenderraten: 'Länder raten', Laenderumrisse: 'Länderumrisse' };
// Hinweise je Modus für das Auswahlmenü (nur nicht spielbare)
function modeWarns(S) { const o = {}; ALLMODES.forEach(m => { const w = modeWarn(S, m); if (w) o[m] = w; }); return o; }
// Startbar? Alle gewählten Modi müssen spielbar sein (Glücksrad: mindestens zwei spielbare)
function lobbyWarn(S) {
  const dm = S.dm || [];
  if (!dm.length) return 'Bitte mindestens einen Spielmodus auswählen.';
  if (isRad(S)) return duelModes(S).length >= 2 ? null : 'Für das Glücksrad mindestens zwei spielbare Modi auswählen.';
  for (const m of dm) { const w = modeWarn(S, m); if (w) return dm.length > 1 ? '„' + MNAME[m] + '“: ' + w : w; }
  return null;
}
function stop(r) { clearTimeout(r.mt); clearTimeout(r.tm); clearTimeout(r.at); clearTimeout(r.vt); if (r.F) FG.stop(r); if (r.C) CG.stop(r); if (r.K) ZK.stop(r); if (r.E) EN.stop(r); }
// Zustand der Spielmodi leeren (vor jeder neuen Runde, damit nie ein alter Modus angezeigt wird)
function clearModes(r) { r.G = null; r.T = null; r.V = null; r.F = null; r.C = null; r.K = null; r.E = null; r.R = null; r.N = null; }
function gc(r) {
  if (!r.pl.every(p => !p.on)) return;
  clearTimeout(r.gc);
  r.gc = setTimeout(() => { if (r.pl.every(p => !p.on)) { stop(r); r.G = null; rooms.delete(r.code); } }, 15 * 60 * 1000);
}

// ---------- Einstellungen ----------
// Jede Änderung wird hier geprüft; ungültige Werte werden ignoriert. Gültige Werte stehen in public/settings.js.
// dm = ausgewählte Spielmodi in der gewählten Reihenfolge (sie werden nacheinander gespielt), mode = der erste davon.
function setS(r, k, v) {
  const S = r.S;
  if (k === 'mode') { if (ALLMODES.includes(v)) { S.dm = [v]; S.mode = v; fixS(S); } return; }
  if (k === 'dm') {
    if (!Array.isArray(v) || v.length > 32 || !v.every(x => ALLMODES.includes(x))) return;
    const before = CATMODES.filter(m => S.dm.includes(m)).join();
    S.dm = [...new Set(v)]; if (S.art === 'einzel' && S.dm.length > 1) S.dm = S.dm.slice(-1); // Einzelspiel: genau ein Modus
    if (S.dm.length) S.mode = S.dm[0];
    const cm = CATMODES.filter(m => S.dm.includes(m)), L = DATA.byId[S.cat];
    if (cm.join() !== before && L && (cm.length !== 1 || whyNot(L, Object.assign({}, S, { mode: cm[0] })))) S.cat = 'vote'; // feste Liste passt nicht mehr
    return fixS(S);
  }
  if (k === 'art') { // Duell oder Einzelspiel; „rad“/„folge“ (v8.2) = Duell mit Glücksrad bzw. nacheinander
    if (v === 'rad' || v === 'folge') { S.art = 'duell'; return setS(r, 'dw', v); }
    if (!ARTS.includes(v)) return;
    if (v === 'einzel' && S.dm.length > 1) { S.dmx = S.dm.slice(); S.dm = S.dm.slice(0, 1); } // Duell-Auswahl merken
    if (v === 'duell' && S.art === 'einzel' && S.dmx) { const x = S.dm[0]; S.dm = S.dmx.concat(x && !S.dmx.includes(x) ? [x] : []); delete S.dmx; } // und wiederherstellen
    S.art = v; if (S.dm.length) S.mode = S.dm[0];
    return fixS(S);
  }
  if (k === 'dw') { // Reihenfolge der Modi im Duell
    if (!['folge', 'rad'].includes(v)) return;
    if (v === 'rad' && S.dm.length < 2) S.dm = [S.mode].concat(ALLMODES.filter(m => m !== S.mode)); // Glücksrad ohne Auswahl: alle Modi
    S.dw = v; return fixS(S);
  }
  if (k === 'cat') {
    if (v === 'vote' || v === 'rand') S.cat = v;
    else if (DATA.byId[v] && SD.nCat(S) === 1 && !isRad(S)) S.cat = v; // feste Liste nur mit genau einem Listen-Modus
    return;
  }
  if (k === 'n') { if (COUNTS.includes(v)) S.n = v; return; }
  if (k === 'fzc') { if (Array.isArray(v) && v.length <= 12 && v.every(x => FLAGS.CONTS.includes(x))) S.fzc = [...new Set(v)]; return; }
  if (SD.ok(k, v)) S[k] = v;
}
const isRad = S => S.art !== 'einzel' && S.dw === 'rad';
function fixS(S) {
  if (S.dw === 'rad' && S.dm.length < 2) S.dw = 'folge';
  if (DATA.byId[S.cat] && (SD.nCat(S) !== 1 || isRad(S))) S.cat = 'vote';
}
// Raumeinstellungen: Standardwerte, dann die übergebenen Werte (z. B. aus dem Auswahlmenü beim Erstellen) in fester Reihenfolge
function newS(inp) {
  const r = { S: Object.assign({ cat: 'vote', n: 20, mode: AMODE, dm: [AMODE], art: 'duell' }, SD.defaults()) };
  if (inp && typeof inp === 'object' && !Array.isArray(inp)) {
    if ('art' in inp) setS(r, 'art', inp.art);
    if ('dm' in inp) setS(r, 'dm', inp.dm);
    if ('dw' in inp) setS(r, 'dw', inp.dw);
    Object.keys(inp).slice(0, 64).forEach(k => { if (!['dm', 'art', 'dw', 'cat', 'mode'].includes(k)) setS(r, k, inp[k]); });
    if ('cat' in inp) setS(r, 'cat', inp.cat);
  }
  return r.S;
}

// ---------- Listen- und Modusauswahl ----------
// Pool: passende Listen bis zur maximalen Schwierigkeit, ohne die zuletzt gespielte;
// bereits gespielte kommen erst zurück, wenn sonst zu wenige übrig wären.
function pool(r, need) {
  const M = r.M, all = eligible(r.S);
  const notLast = all.filter(l => l.id !== M.lastList);
  let fresh = notLast.filter(l => !M.used.includes(l.id));
  if (fresh.length < need) { M.used = []; fresh = notLast; }
  return fresh.length ? fresh : all;
}
function randomList(r) { const p = pool(r, 1); return p.length ? pick(p).id : null; }
// Vier Vorschläge, gleichverteilt zufällig aus dem Pool
function voteOptions(r) { return shuf(pool(r, VOTE_N)).slice(0, VOTE_N).map(l => l.id); }
const newM = old => ({ used: [], lastList: null, llRecent: old ? old.llRecent || [] : [], rfLists: [], rfUsed: {} });

// ---------- Ablauf ----------
// Duell: Spiel 1, 2, 3 … mit den gewählten Modi nacheinander (danach wieder von vorn) oder per Glücksrad. Spiel n bringt
// dem Sieger n Punkte (lib/wertung.js); das Duell endet, sobald jemand uneinholbar vorn liegt.
// Einzelspiel: ein Modus. Reihenfolge/Luftlinie: Runden, bis jemand 3 gewonnen hat; alle anderen: ein Spiel nach den
// Regeln des Modus. Die Modus-Kachel mit den Regeln kommt beim ersten Mal ausführlich, bei Wiederholungen kurz; im
// Einzelspiel Reihenfolge/Luftlinie nur vor der ersten Runde.
function startMatch(r, P) {
  const ids = r.pl.map(p => p.id), st = Math.floor(Math.random() * ids.length);
  r.M = newM(r.M); r.seen = new Set(); r.lastMode = null; r.lastGame = null; r.N = null;
  r.S.mode = r.S.dm[0] || r.S.mode;
  r.duel = r.S.art !== 'einzel';
  if (r.duel) r.P = P || WERT.create(ids, { games: r.S.dr, start: st });
  else r.P = ROTMODES.includes(r.S.mode) ? (P || WERT.create(ids, { ziel: EZIEL, start: st })) : null;
  r.rad = r.duel && r.S.dw === 'rad' ? { modes: duelModes(r.S), base: r.S.mode } : null;
  r.seq = r.rad ? null : r.duel ? r.S.dm.slice() : [r.S.mode];
  return r.rad ? wheelRound(r) : nextGame(r);
}
// Modus des nächsten Spiels (nacheinander, danach wieder von vorn)
const seqMode = r => r.seq[(r.P ? r.P.round : 0) % r.seq.length];
function nextGame(r) {
  stop(r); clearModes(r);
  const m = r.S.mode = seqMode(r);
  if (ROTMODES.includes(m)) return !r.duel && r.lastMode === m ? einGame(r, m) : rules(r, m, null, () => einGame(r, m));
  if (!LISTMODES.includes(m)) return rules(r, m, null, () => startMode(r, m, null));
  if (r.S.cat === 'vote') return startVote(r);
  const id = r.S.cat === 'rand' ? randomList(r) : r.S.cat;
  if (!id) { r.phase = 'lobby'; return bcast(r); }
  listRules(r, id);
}
function listRules(r, id) { const mode = r.S.mode; rules(r, mode, id, () => startMode(r, mode, id)); }
// nach einer abgeschlossenen Runde (Zug-Runde oder Spiel)
function afterRound(r) {
  if (!r.P || r.P.over) return; // Einzelspiel ohne Spielstand: es bleibt beim Ergebnis
  if (r.rad) return wheelRound(r);
  return nextGame(r);
}
// Siegbedingung erfüllt: Partie endet sofort, keine Eingaben mehr
function matchEnd(r) {
  clearTimeout(r.mt); clearTimeout(r.at); clearTimeout(r.tm); clearTimeout(r.vt);
  r.N = null; r.R = null; r.W = null; r.V = null; r.T = null;
  r.phase = 'ende';
}

// ---------- Einordnen-Spiele (Reihenfolge, Luftlinie) ----------
// Reihenfolge: jedes Spiel (und jede Verlängerung) eine zufällige passende Rangliste (oder die fest gewählte), die
// zuletzt gespielten Listen möglichst nicht noch einmal
function rfList(r) {
  const S = r.S, fixed = !r.rad && DATA.byId[S.cat];
  if (fixed && fits(fixed, S, RMODE)) return fixed;
  const all = eligible(S, RMODE); if (!all.length) return null;
  const recent = r.M.rfLists || [], fresh = all.filter(L => !recent.includes(L.id)), L = pick(fresh.length ? fresh : all);
  r.M.rfLists = [L.id, ...recent].slice(0, Math.min(4, all.length - 1));
  return L;
}
function rfTask(r) {
  const L = rfList(r); if (!L) return null;
  const t = RF.task(L, r.S.ordn); if (!t) return null;
  r.M.used.push(L.id); r.M.lastList = L.id;
  return t;
}
function llTask(r) {
  const recent = r.M.llRecent || [], t = LLT.task(new Set(recent)); if (!t) return null;
  r.M.llRecent = [t.ref, ...t.items].map(p => p.key).concat(recent).slice(0, LLM.RECENT);
  return t;
}
// Alle verbundenen Spieler sind dabei; wer beginnt, wechselt von Spiel zu Spiel (feste Reihenfolge, lib/wertung.js)
function einGame(r, mode) {
  stop(r); clearModes(r);
  const P = r.P; if (!P || P.over) return;
  const task = mode === LMODE ? llTask(r) : rfTask(r);
  if (!task) { r.phase = 'lobby'; return bcast(r); } // kann nur mit kaputten Daten passieren
  const ok = isOn(r), first = WERT.starter(P, ok), c = WERT.open(P, { einordnen: true, mode });
  let order = WERT.seats(P, first).filter(ok); if (order.length < 2) order = WERT.seats(P, first);
  r.lastMode = mode;
  EN.start(r, { no: c.no, order, task, secs: mode === LMODE ? r.S.lzt : r.S.rzt, hide: mode === LMODE });
}
// ---------- Spiele mit eigenem Ablauf ----------
function startMode(r, mode, listId) {
  if (r.P) WERT.open(r.P, { mode });
  r.lastMode = mode;
  if (mode === GMODE) return CG.newGame(r);
  if (mode === UMODE) return CG.newGame(r, 'umriss');
  if (FMODES.includes(mode)) return FG.newGame(r);
  if (mode === ZMODE) { // Zuordnen: die ersten zn Plätze der Rangliste
    const L = DATA.byId[listId]; r.M.used.push(L.id); r.M.lastList = L.id;
    return ZK.newGame(r, L, ZU.scope(L, r.S.zn));
  }
  return newGame(r, listId, mode);
}
// Spielende eines Modus mit eigenem Ablauf. Duell: der alleinige Sieger bekommt den Punktwert des Spiels, bei
// Gleichstand niemand; danach Zwischenstand. Einzelspiel: es bleibt beim Ergebnis des Spiels.
function gameOver(r, win, list) {
  if (!r.duel) { r.lastGame = { mode: r.S.mode, list: list || null }; return; }
  const P = r.P; if (!P || !P.cur || P.cur.done) return;
  const a = WERT.close(P, P.cur.no, { win: win || [] }); if (!a) return;
  r.lastGame = { mode: a.mode, list: list || null };
  if (P.over) return matchEnd(r);
  r.N = { id: tok4(), ready: new Set(), dl: Date.now() + NEXT_AUTO() };
  const nid = r.N.id; clearTimeout(r.mt);
  r.mt = setTimeout(() => { if (r.N && r.N.id === nid && r.phase === 'result') goNext(r); }, NEXT_AUTO());
}
function goNext(r) { if (r.phase !== 'result' || !r.P || r.P.over) return; clearTimeout(r.mt); r.N = null; afterRound(r); }
function nextReady(r, p) {
  const N = r.N; if (r.phase !== 'result' || !N || N.ready.has(p.id)) return;
  N.ready.add(p.id);
  if (online(r).every(q => N.ready.has(q.id))) goNext(r); else bcast(r);
}

// ---------- Abstimmung ----------
function startVote(r) {
  const opts = voteOptions(r);
  if (!opts.length) { r.phase = 'lobby'; return bcast(r); }
  if (opts.length === 1) return listRules(r, opts[0]);
  r.G = null; r.T = null; r.phase = 'vote';
  r.V = { id: crypto.randomBytes(4).toString('hex'), opts, votes: {}, dl: Date.now() + VOTE_MS, res: null };
  const vid = r.V.id;
  r.vt = setTimeout(() => { if (r.V && r.V.id === vid && !r.V.res) closeVote(r); }, VOTE_MS);
  bcast(r);
}
function vote(r, p, id) {
  const V = r.V;
  if (r.phase !== 'vote' || !V || V.res || !V.opts.includes(id)) return;
  // bis alle abgestimmt haben, lässt sich die Stimme ändern; dieselbe Liste noch einmal antippen nimmt sie zurück
  if (V.votes[p.id] === id) delete V.votes[p.id]; else V.votes[p.id] = id;
  checkVote(r);
  if (!V.res) bcast(r);
}
function checkVote(r) {
  const V = r.V; if (!V || V.res) return;
  if (r.pl.filter(p => p.on).every(p => V.votes[p.id] != null)) closeVote(r);
}
function closeVote(r) {
  const V = r.V; clearTimeout(r.vt);
  const tally = Object.fromEntries(V.opts.map(id => [id, 0]));
  Object.values(V.votes).forEach(id => tally[id]++);
  const max = Math.max(...Object.values(tally)), top = V.opts.filter(id => tally[id] === max);
  const win = pick(top); // Zufall nur zentral hier auf dem Server
  V.res = { tally, win, tie: top.length > 1, none: max === 0 };
  bcast(r);
  const vid = V.id;
  r.at = setTimeout(() => { if (r.V && r.V.id === vid) { r.V = null; listRules(r, win); } }, VOTE_SHOW_MS);
}

// ---------- „Weißt du sie alle?“ (Listen-Spiel mit Zügen) ----------
function newGame(r, listId, mode) {
  stop(r);
  const L = DATA.byId[listId], S = r.S, M = r.M;
  M.used.push(L.id); M.lastList = L.id;
  const P = playable(L, S.n);
  const lv = S.alv || 3; // Leben je Spieler (Einstellung, Standard 3)
  const pl = r.pl.map(p => ({ id: p.id, name: p.name, av: p.av, lives: lv, pts: 0, n: 0, times: [], wrong: 0 }));
  const g = r.G = { id: crypto.randomBytes(6).toString('hex'), L, items: P.items, size: P.need, lbl: label(L, P.need), mode: mode || AMODE, pl, lv, order: shuf(pl.map(p => p.id)),
    placed: {}, log: [], ev: { n: 0 }, wrong: [], q: [], round: 0, tc: 0, t0: Date.now(), over: false, lastRank: null,
    pt: DATA.points ? DATA.points.compute(L, P.items).map : new Map(P.items.map(i => [i.key, i.pt || 1])) };
  r.T = null; r.V = null; r.phase = 'draw'; bcast(r);
  r.at = setTimeout(() => { if (r.G === g && r.phase === 'draw') { r.phase = 'game'; nextTurn(r); } }, DRAW_MS);
}
function roundEnd(r) {
  const G = r.G;
  if (G.round > 0) {
    const al = G.pl.filter(p => p.lives > 0).length;
    if (al < G.pl.length) { finish(r); return true; }
  }
  return false;
}
function nextTurn(r) {
  const G = r.G; if (!G || G.over) return;
  if (!G.q.length) { if (roundEnd(r)) return; G.q = G.order.filter(i => G.pl[i].lives > 0); G.round++; }
  // Zeit pro Zug aus den Einstellungen (S.azt, 0 = ohne Zeitlimit); in Tests per D20_TURN_SECS verkürzbar
  const az = r.S.azt != null ? r.S.azt : 60, secs = az === 0 ? 0 : +process.env.D20_TURN_SECS || az, n = Date.now(), id = ++G.tc;
  const pid = G.q.shift();
  r.T = { id, pid, start: n, dl: secs ? n + secs * 1000 : 0, secs, done: false, msg: null, cls: null, bad: null };
  clearTimeout(r.tm);
  if (secs) r.tm = setTimeout(() => { if (r.T && r.T.id === id && !r.T.done) resolve(r, 'timeout'); }, secs * 1000 + 50);
  bcast(r);
}
// m: { text } bei Texteingabe oder { key } im Kartenmodus
function answer(r, p, m) {
  const G = r.G, T = r.T;
  if (r.phase !== 'game' || !G || !T || T.done || T.pid !== p.id) return;
  if (T.dl && Date.now() >= T.dl) return resolve(r, 'timeout');
  let it = null, said = '', typed = null, key = null;
  if (r.S.ans === 'map') {
    key = String(m.key || '');
    if (!STATE_NAME[key]) return; // unbekannter Schlüssel: ignorieren, kein Leben
    said = STATE_NAME[key];
    it = G.items.find(x => x.key === key) || null;
  } else {
    const text = String(m.text || '').trim().slice(0, 60); if (!text) return;
    said = text;
    const res = match(text, G.items, DATA.global);
    if (res && res.item) { it = res.item; if (res.typo) typed = text; }
  }
  if (!it) return resolve(r, 'wrong', said, null, null, key);
  if (G.placed[it.key] != null) return resolve(r, 'dup', it.name, null, null, key);
  G.placed[it.key] = p.id; G.log.push({ it, p: p.id }); G.lastRank = G.L.type === 'rank' ? it.rank : null;
  resolve(r, 'ok', it.name, it.rank, typed, key, G.pt.get(it.key) || 1);
}
function resolve(r, type, txt, rank, typed, key, pt) {
  const G = r.G, T = r.T; if (!G || !T || T.done || G.over) return;
  T.done = true; clearTimeout(r.tm);
  const p = G.pl[T.pid], el = T.secs ? Math.min((Date.now() - T.start) / 1000, T.secs) : (Date.now() - T.start) / 1000;
  const rk = G.L.type === 'rank', fix = typed ? ' (erkannt aus „' + typed + '“)' : '';
  if (type === 'ok') {
    const ts = el.toFixed(1).replace('.', ',') + ' s'; // keine Punkte, es zählt die Zeit
    p.n++; p.times.push(el);
    T.msg = '✔ ' + txt + (rk ? ' – Platz ' + rank : '') + ' · ' + ts + fix;
  } else {
    p.lives--; if (type !== 'timeout') p.wrong++;
    const M = { wrong: '✖ „' + txt + '“ gehört nicht zur Liste', dup: '✖ „' + txt + '“ wurde schon genannt', timeout: '⏱ Zeit abgelaufen' }[type];
    T.msg = M;
    if (key) T.bad = key;
    // Feed der falschen Antworten (für alle sichtbar, neueste zuerst): was genannt wurde und warum es nicht zählt
    G.wrong.unshift({ pid: p.id, txt: type === 'timeout' ? null : txt, why: type, out: p.lives <= 0 });
  }
  T.cls = type === 'ok' ? 'ok' : 'bad';
  G.ev = { n: G.ev.n + 1, type, pid: p.id }; // letztes Ereignis (für Ton und Rückmeldung im Client), kein Verlauf
  bcast(r);
  const tid = T.id;
  r.at = setTimeout(() => {
    if (r.G === G && r.T && r.T.id === tid && !G.over) G.log.length >= G.size ? finish(r) : nextTurn(r);
  }, NEXT_MS);
}
// Wertung „Weißt du sie alle?“: keine Punkte – die niedrigere Durchschnittszeit je richtiger Antwort gewinnt (gemessen auf
// dem Server vom Zugbeginn bis zur Antwort); wer keine richtige Antwort hat, liegt dahinter; exakt gleiche Zeit = Unentschieden.
const byTime = (a, b) => a.avg == null ? (b.avg == null ? 0 : 1) : b.avg == null ? -1 : a.avg - b.avg;
function finish(r) {
  const G = r.G; if (!G || G.over) return;
  G.over = true; stop(r); r.T = null;
  const ps = G.pl;
  ps.forEach(p => { p.tn = p.times.length; p.ts = p.times.reduce((a, b) => a + b, 0); p.avg = p.tn ? p.ts / p.tn : null; p.fast = p.tn ? Math.min(...p.times) : null; });
  const done = G.log.length >= G.size, cmp = byTime;
  const rk = ps.slice().sort(cmp), win = rk.filter(p => cmp(p, rk[0]) === 0);
  rk.forEach((p, i) => p.place = i && cmp(p, rk[i - 1]) === 0 ? rk[i - 1].place : i + 1);
  const draw = win.length > 1;
  const all = G.L.type === 'rank' ? G.items : G.L.items;
  G.res = {
    items: all.map(i => ({ rank: G.L.type === 'rank' ? i.rank : 0, name: i.name, v: i.v ?? null, p: G.placed[i.key] ?? null, pt: G.pt.get(i.key) ?? i.pt, k: r.S.ans === 'map' ? i.key : undefined })),
    rk: rk.map(p => ({ id: p.id, place: p.place, pts: p.pts, n: p.n, lives: p.lives, wrong: p.wrong, avg: p.avg, ts: p.ts, tn: p.tn, fast: p.fast })),
    win: win.map(p => p.id), draw, tb: { by: 'avg', draw, done }, done, dur: Math.round((Date.now() - G.t0) / 1000),
    cat: { n: G.L.n, desc: G.L.desc, src: G.L.src, y: G.L.y, ver: G.L.ver || null, fixed: !!G.L.fixed, count: G.L.count, pts: G.L.pts || '', sort: G.L.sort || null }, diff: G.L.d
  };
  r.phase = 'result'; gameOver(r, win.map(p => p.id), G.L.n); bcast(r);
}

// ---------- Glücksrad, Veto und Regeln-Bildschirm ----------
const tok4 = () => crypto.randomBytes(4).toString('hex');
const online = r => r.pl.filter(p => p.on);
// Ein Modus ist im Glücksrad wählbar, wenn er mit den Raumeinstellungen spielbar ist (z. B. passende Listen vorhanden)
const modeOk = (S, m) => !modeWarn(Object.assign({}, S, { cat: 'vote' }), m);
const duelModes = S => (S.dm || ALLMODES).filter(m => ALLMODES.includes(m) && modeOk(S, m)); // in der gewählten Reihenfolge
function wheelRound(r) {
  stop(r); clearModes(r);
  const modes = r.rad.modes;
  r.W = { id: tok4(), round: r.P.round + 1, opts: modes, spins: [DUEL.spin(modes.length)], off: [0.2 + Math.random() * 0.6], t0: Date.now(), dur: mms(WHEEL_MS), stage: 'spin', veto: {}, dl: 0, res: null };
  r.phase = 'wheel'; bcast(r);
  const wid = r.W.id; r.mt = setTimeout(() => { if (r.W && r.W.id === wid) vetoStart(r); }, r.W.dur);
}
function vetoStart(r) {
  const W = r.W; W.stage = 'veto'; W.dl = Date.now() + mms(VETO_MS); bcast(r);
  const wid = W.id; r.mt = setTimeout(() => { if (r.W && r.W.id === wid && W.stage === 'veto') vetoClose(r); }, mms(VETO_MS));
}
function veto(r, p, v) {
  const W = r.W; if (r.phase !== 'wheel' || !W || W.stage !== 'veto' || W.veto[p.id] != null) return; // jeder einmal
  W.veto[p.id] = !!v;
  if (online(r).every(q => W.veto[q.id] != null)) vetoClose(r); else bcast(r);
}
function vetoClose(r) {
  const W = r.W; clearTimeout(r.mt);
  const n = r.pl.length, need = DUEL.vetoNeed(n), cnt = Object.values(W.veto).filter(Boolean).length;
  W.res = { cnt, need, n, veto: cnt >= need };
  const wid = W.id;
  if (W.res.veto) { // genau ein zweites Drehen, danach verbindlich
    W.spins.push(DUEL.spin(W.opts.length)); W.off.push(0.2 + Math.random() * 0.6); W.t0 = Date.now(); W.stage = 'spin2'; bcast(r);
    r.mt = setTimeout(() => { if (r.W && r.W.id === wid) { W.stage = 'final'; bcast(r); r.mt = setTimeout(() => { if (r.W && r.W.id === wid) prepRound(r); }, mms(SHOW_MS)); } }, W.dur);
  } else { W.stage = 'final'; bcast(r); r.mt = setTimeout(() => { if (r.W && r.W.id === wid) prepRound(r); }, mms(SHOW_MS)); }
}
function prepRound(r) {
  const W = r.W, mode = W.opts[W.spins[W.spins.length - 1]];
  r.S.mode = mode;
  if (ROTMODES.includes(mode)) return rules(r, mode, null, () => einGame(r, mode));
  if (LISTMODES.includes(mode) && r.S.cat === 'vote' && pool(r, 1).length > 1) { r.W = null; return startVote(r); } // Abstimmung über die Liste
  const listId = LISTMODES.includes(mode) ? randomList(r) : null;
  if (LISTMODES.includes(mode) && !listId) return wheelRound(r); // keine passende Liste mehr: neu drehen
  rules(r, mode, listId, () => startMode(r, mode, listId));
}
// Modus-Kachel vor jedem Spiel: 5 s Vorstellung (Modus, Spieler, Spielart, Runde), dann 25 s Regeln;
// sofort weiter, wenn alle verbundenen Spieler „Überspringen“ gedrückt haben
function rules(r, mode, listId, go) {
  stop(r); clearModes(r); r.W = null;
  const L = listId ? DATA.byId[listId] : null, P = r.P;
  const short = !!(r.seen && r.seen.has(mode)), ms = mms(short ? SHORT_MS : RULES_MS); // schon gespielt: kurze Kachel
  if (r.seen) r.seen.add(mode);
  r.R = { id: tok4(), mode, list: L ? { n: L.n, d: L.d, type: L.type, lbl: mode === ZMODE ? zlabel(L, ZU.scope(L, r.S.zn)) : label(L, playable(L, r.S.n).need), theme: L.cat } : null,
    no: P ? P.round + 1 : 1, w: P && !P.ziel ? WERT.weight(P.round + 1) : null, games: P ? P.games : null, ziel: P ? P.ziel : null,
    rot: ROTMODES.includes(mode), first: P && ROTMODES.includes(mode) ? WERT.starter(P, isOn(r)) : null,
    short, tot: ms, dl: Date.now() + ms, ready: new Set(), go };
  r.phase = 'rules'; bcast(r);
  const rid = r.R.id; r.mt = setTimeout(() => rulesGo(r, rid), ms);
}
function rulesReady(r, p) {
  const R = r.R; if (r.phase !== 'rules' || !R) return;
  if (R.ready.has(p.id)) { R.ready.delete(p.id); return bcast(r); } // erneut drücken nimmt die Zustimmung zurück
  R.ready.add(p.id);
  if (online(r).every(q => R.ready.has(q.id))) rulesGo(r, R.id); else bcast(r);
}
function rulesGo(r, id) { if (!r.R || r.R.id !== id || r.phase !== 'rules') return; clearTimeout(r.mt); const go = r.R.go; r.R = null; go(); }
// Partie abbrechen (zurück in die Lobby): die offene Runde zählt nicht
function toLobby(r) {
  stop(r); if (r.P) WERT.cancel(r.P);
  r.S.mode = r.S.dm[0] || r.S.mode;
  clearModes(r); r.W = null; r.P = null; r.rad = null; r.seq = null; r.duel = false; r.lastGame = null; r.phase = 'lobby';
}
// nach Verbindungsabbruch: Abstimmungen/Bereit-Runden nicht an Abwesenden hängen lassen
function metaRecheck(r) {
  const on = online(r); if (!on.length) return false;
  if (r.phase === 'wheel' && r.W && r.W.stage === 'veto' && on.every(q => r.W.veto[q.id] != null)) { vetoClose(r); return true; }
  if (r.phase === 'rules' && r.R && on.every(q => r.R.ready.has(q.id))) { rulesGo(r, r.R.id); return true; }
  if (r.phase === 'result' && r.N && r.N.ready.size && on.every(q => r.N.ready.has(q.id))) { goNext(r); return true; }
  return false;
}
function metaView(r, v, p) {
  const now = Date.now(), W = r.W, R = r.R;
  if (r.P) v.P = WERT.view(r.P, isOn(r));
  if (r.rad) v.rad = { modes: r.rad.modes };
  if (r.N && r.phase === 'result') v.N = { ready: [...r.N.ready], rem: Math.max(0, r.N.dl - now), tot: NEXT_AUTO() };
  if (r.lastGame && (r.phase === 'result' || r.phase === 'ende')) v.lg = r.lastGame;
  if (W && r.phase === 'wheel') v.W = { round: W.round, opts: W.opts, spins: W.spins, off: W.off, stage: W.stage, el: now - W.t0, dur: W.dur, rem: W.stage === 'veto' ? Math.max(0, W.dl - now) : null, tot: mms(VETO_MS),
    voted: Object.keys(W.veto).map(Number), mine: W.veto[p.id] ?? null, res: W.res, n: r.pl.length, need: DUEL.vetoNeed(r.pl.length) };
  if (r.seq) v.seq = r.seq;
  if (r.phase !== 'lobby') v.art = r.duel ? 'duell' : 'einzel';
  if (R && r.phase === 'rules') v.R = { id: R.id, mode: R.mode, list: R.list, no: R.no, w: R.w, games: R.games, ziel: R.ziel, rot: R.rot, first: R.first, art: r.duel ? 'duell' : 'einzel', rad: !!r.rad, short: R.short,
    rem: Math.max(0, R.dl - now), tot: R.tot, intro: mms(INTRO_MS), ready: [...R.ready] };
}

// ---------- Verbindungen ----------
function leave(r, p) {
  p.ws = null; p.on = false;
  if (r.phase === 'lobby') {
    r.pl = r.pl.filter(x => x !== p); r.pl.forEach((x, i) => x.id = i);
    if (!r.pl.length) { rooms.delete(r.code); return; }
  }
  if (r.hp === p) { const n = r.pl.find(x => x.on); if (n) r.hp = n; }
  if (r.phase === 'vote') checkVote(r);
  if (FG.recheck(r) || CG.recheck(r) || ZK.recheck(r) || EN.recheck(r) || metaRecheck(r)) return gc(r);
  gc(r); bcast(r);
}
wss.on('connection', ws => {
  let r = null, me = null;
  const err = (m, gone) => send(ws, { t: 'err', m, gone });
  const att = (rm, p) => {
    r = rm; me = p;
    if (p.ws && p.ws !== ws) { try { p.ws.close(); } catch (e) {} }
    p.ws = ws; p.on = true; clearTimeout(rm.gc);
    send(ws, { t: 'sess', code: rm.code, token: p.token }); bcast(rm);
  };
  const addP = (rm, name, av) => {
    let n = String(name || '').trim().slice(0, 14) || 'Spieler', b = n, k = 2;
    while (rm.pl.some(p => p.name === n)) n = b + ' ' + k++;
    let a = Math.abs(parseInt(av) || 0) % 8; // gleiche Avatare vermeiden
    while (rm.pl.some(q => q.av === a)) a = (a + 1) % 8;
    const p = { id: rm.pl.length, name: n, av: a, token: crypto.randomBytes(8).toString('hex'), ws: null, on: false };
    rm.pl.push(p); return p;
  };
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string' || m.t === 'hb') return; // hb = Lebenszeichen, hält den Server beim Hoster wach
    // Auswahlmenü vor dem Erstellen: Listen für die Listenauswahl und Prüfung der Einstellungen (ohne Raum)
    if (m.t === 'meta') return send(ws, { t: 'meta', cats: META });
    if (m.t === 'check') { const S = newS(m.S); return send(ws, { t: 'chk', n: m.n, S, warn: lobbyWarn(S), mw: modeWarns(S), fpool: S.dm.includes('Flaggenzuordnen') ? FG.poolFor(S).length : undefined }); }
    if (m.t === 'create') { // Raum mit den Einstellungen aus dem Auswahlmenü (ohne Einstellungen: Standardwerte)
      if (r) return;
      if (m.S && (!Array.isArray(m.S.dm) || !m.S.dm.length)) return err('Bitte mindestens einen Spielmodus auswählen.');
      const rm = { code: newCode(), pl: [], hp: null, S: newS(m.S), phase: 'lobby', M: null, P: null, G: null, T: null, V: null };
      rooms.set(rm.code, rm); rm.hp = addP(rm, m.name, m.av); return att(rm, rm.hp);
    }
    if (m.t === 'join') {
      if (r) return;
      const rm = rooms.get(String(m.code || '').toUpperCase());
      if (!rm) return err('Raum nicht gefunden.');
      if (rm.phase !== 'lobby') return err('Die Partie läuft bereits.');
      if (rm.pl.length >= MAXP) return err(`Der Raum ist voll (max. ${MAXP} Spieler).`);
      return att(rm, addP(rm, m.name, m.av));
    }
    if (m.t === 'rejoin') {
      if (r) return;
      const rm = rooms.get(String(m.code || '')), p = rm && rm.pl.find(x => x.token === m.token);
      if (!p) return err('Raum nicht mehr vorhanden.', true);
      return att(rm, p);
    }
    if (!r || !me) return;
    if (r.phase === 'ende' && !['again', 'tolobby', 'leave'].includes(m.t)) return; // Spielende: nichts kann es mehr ändern
    if (m.t === 'ans' && r.S.ans === 'text') return answer(r, me, { text: m.text });
    if (m.t === 'pick' && r.S.ans === 'map') return answer(r, me, { key: m.key });
    if (EN.handle(r, me, m)) return;
    if (FG.handle(r, me, m)) return;
    if (CG.handle(r, me, m)) return;
    if (ZK.handle(r, me, m)) return;
    if (m.t === 'vote') return vote(r, me, String(m.id || ''));
    if (m.t === 'veto') return veto(r, me, !!m.v);
    if (m.t === 'rready') return rulesReady(r, me);
    if (m.t === 'dnext' && r.phase === 'result') return r.hp === me && m.host ? goNext(r) : nextReady(r, me);
    if (m.t === 'leave') { const rm = r, p = me; r = null; me = null; leave(rm, p); return send(ws, { t: 'left' }); }
    if (r.hp !== me) return;
    if (m.t === 'set' && r.phase === 'lobby') { setS(r, m.k, m.v); return bcast(r); }
    if (m.t === 'start' && r.phase === 'lobby') {
      if (r.pl.filter(p => p.on).length < 2) return err('Mindestens 2 Spieler nötig.');
      const why = lobbyWarn(r.S);
      if (why) return err(why);
      r.pl = r.pl.filter(p => p.on); r.pl.forEach((p, i) => p.id = i);
      return startMatch(r);
    }
    if (m.t === 'next' && r.phase === 'result') return goNext(r);
    if (m.t === 'again' && (r.phase === 'ende' || (r.phase === 'result' && !r.duel))) { // Revanche bzw. nochmal: gleiche Spieler und Einstellungen, Stand 0
      const on = r.pl.filter(p => p.on); if (on.length < 2) return err('Für eine Revanche braucht es mindestens 2 verbundene Spieler.');
      stop(r); clearModes(r); r.lastGame = null;
      if (on.length === r.pl.length) return startMatch(r, r.P ? WERT.rematch(r.P, r.pl.map(p => p.id)) : null);
      r.pl = on; r.pl.forEach((p, i) => p.id = i);
      return startMatch(r);
    }
    if (m.t === 'tolobby' && r.phase !== 'lobby') { toLobby(r); return bcast(r); }
  });
  ws.on('close', () => {
    if (!r || !me || me.ws !== ws) return;
    me.ws = null; me.on = false;
    if (r.hp === me) { const n = r.pl.find(x => x.on); if (n) r.hp = n; }
    if (r.phase === 'vote') checkVote(r);
    if (FG.recheck(r) || CG.recheck(r) || ZK.recheck(r) || EN.recheck(r) || metaRecheck(r)) return gc(r);
    gc(r); bcast(r);
  });
});

if (require.main === module) srv.listen(PORT, () => console.log(`20er-Duell läuft auf http://localhost:${PORT} (${DATA.lists.length} Listen)`));
module.exports = { srv, rooms, DATA, playable, voteOptions, eligible, fits, whyNot, FG, CG, ZK, ZU, EN, RF, LLT, LLM, GEO, WERT, COUNTRIES, TIPDB, OUTL, DUEL, ALLMODES, ROTMODES, SD,
  _test: { finish, duelModes, startMatch, gameOver, matchEnd, einGame, newS, lobbyWarn, modeWarn, setS } };
