// Flaggen-Modi: „Flaggen raten“ und „Flaggen zuordnen“ (Buzzer-Duelle). Die gesamte Spiellogik läuft hier auf dem Server:
// „Flaggen zuordnen“ wird nur über die Karte gespielt: Flagge wählen, Land auf dem Globus bzw. der Karte anklicken.
// Flaggenauswahl, Zeiten, Buzzer-Reihenfolge, Antwortprüfung, Zuordnungen, Punkte und Siegbedingungen.
// Clients erhalten nur Restzeiten und Flaggenbilder unter zufälligen Kennungen; die Lösung erst in der Auflösung.
const fs = require('fs'), path = require('path'), https = require('https'), crypto = require('crypto');

const SCALE = +process.env.D20_FLAG_SCALE || 1; // nur für Tests: alle Zeiten verkürzen
// Flaggen raten: 15 s je Flagge; nach dem Buzzer 10 s Antwortzeit (ersetzt die Flaggenzeit); nach einer Fehlantwort 3 s zum
// Nachbuzzern; nach einer richtigen Antwort 3 s Auflösung, sonst 8 s. Flaggen zuordnen: 25 s Auflösung (viele Flaggen zum Nachlesen).
const T = { FLAG: 15000, ANSWER: 10000, SECOND: 3000, REVEAL: 8000, REVEAL_OK: 3000, REVEAL2: 25000, INTRO: 1500 };
const WIN1 = 13, WIN2 = 21;
const CONTS = ['AF', 'EU', 'AS', 'NA', 'SA', 'OC'];
// Inselstaaten (gesamtes Staatsgebiet auf Inseln): bei „Flaggen zuordnen“ nur in der Stufe „Schwer“ im Länderpool
const ISLANDS = new Set(['ATG', 'BHS', 'BHR', 'BRB', 'BRN', 'CPV', 'COM', 'CUB', 'CYP', 'DMA', 'DOM', 'FJI', 'FSM', 'GBR', 'GRD', 'HTI', 'IDN', 'IRL', 'ISL', 'JAM', 'JPN',
  'KIR', 'KNA', 'LCA', 'LKA', 'MDG', 'MDV', 'MHL', 'MLT', 'MUS', 'NRU', 'NZL', 'PHL', 'PLW', 'PNG', 'SGP', 'SLB', 'STP', 'SYC', 'TLS', 'TON', 'TTO', 'TUV', 'VCT', 'VUT', 'WSM']);
const PER = [3, 5, 8, 10], ROUNDS = [3, 5, 10, 15, 20], TIMERS = [0, 60, 90, 120, 180];
const COLORS = ['#2FD6C3', '#9B7BFF', '#FFC857', '#FF6B6B', '#4DA3FF', '#FF8FD8', '#8BE36B', '#FF9F43', '#C9D2E3', '#00B8A9'];
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tok = () => crypto.randomBytes(9).toString('hex');

// ---------- Flaggenbilder: flagcdn.com über den Server, unter zufälligen Kennungen ----------
const TOKENS = new Map();
const CACHE = path.join(__dirname, '..', 'data', 'flagcache'), FALLBACK = path.join(__dirname, '..', 'public', 'vendor', 'flags');
function flagToken(cc2) {
  if (TOKENS.size > 5000) { const old = Date.now() - 12 * 3600e3; for (const [k, v] of TOKENS) if (v.t < old) TOKENS.delete(k); }
  const t = tok(); TOKENS.set(t, { cc2, t: Date.now() }); return t;
}
function fetchPng(cc2, cb) {
  if (process.env.D20_NO_FLAGCDN === '1') return cb(null);
  const req = https.get('https://flagcdn.com/w640/' + cc2 + '.png', { timeout: 3500 }, res => {
    if (res.statusCode !== 200) { res.resume(); return cb(null); }
    const parts = []; res.on('data', d => parts.push(d)); res.on('end', () => cb(Buffer.concat(parts))); res.on('error', () => cb(null));
  });
  req.on('timeout', () => req.destroy()); req.on('error', () => cb(null));
}
function serveFlag(res, t) {
  const e = TOKENS.get(String(t).replace(/\.\w+$/, ''));
  if (!e) { res.writeHead(404); return res.end(); }
  const head = type => ({ 'Content-Type': type, 'Cache-Control': 'private, max-age=3600' });
  const file = path.join(CACHE, e.cc2 + '.png');
  fs.readFile(file, (err, buf) => {
    if (!err) { res.writeHead(200, head('image/png')); return res.end(buf); }
    fetchPng(e.cc2, png => {
      if (png) { fs.mkdir(CACHE, { recursive: true }, () => fs.writeFile(file, png, () => {})); res.writeHead(200, head('image/png')); return res.end(png); }
      fs.readFile(path.join(FALLBACK, e.cc2 + '.svg'), (e2, svg) => { if (e2) { res.writeHead(404); return res.end(); } res.writeHead(200, head('image/svg+xml')); res.end(svg); });
    });
  });
}

function create({ DATA, match, bcast, onFinish }) {
  const STATES = DATA.states;
  const NAME = {}, ITEMS = [];
  for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) for (const it of DATA.byId[id].items) { NAME[it.key] = it.name.replace(/ \(auch:.*\)$/, ''); ITEMS.push(it); }
  const KEYS = Object.keys(NAME);
  const PROM = DATA.points ? DATA.points.prom : {};

  // Länderpool für „Flaggen zuordnen“: Kontinente, dann nach Bekanntheit (Einwohner, Fläche, Wirtschaft) – Leicht: bekanntestes Drittel,
  // Mittel: bekannteste zwei Drittel, Schwer: alle Länder der gewählten Kontinente. Inselstaaten nur bei „Schwer“.
  function poolFor(S) {
    const ks = KEYS.filter(k => S.fzc.includes(STATES[k].ct) && (S.fzd === 2 || !ISLANDS.has(k))).sort((a, b) => (PROM[b] || 0) - (PROM[a] || 0));
    const n = S.fzd === 0 ? Math.ceil(ks.length / 3) : S.fzd === 1 ? Math.ceil(ks.length * 2 / 3) : ks.length;
    return ks.slice(0, n);
  }
  function validate(S) {
    if (S.mode !== 'Flaggenzuordnen') return null;
    if (!S.fzc.length) return 'Bitte mindestens einen Kontinent wählen.';
    const n = poolFor(S).length, need = S.fzp * S.fzr;
    return n < need ? `Für ${S.fzr} Runden mit je ${S.fzp} Flaggen braucht es ${need} Länder – mit dieser Auswahl gibt es nur ${n}.` : null;
  }
  const timer = (r, F, ms, fn) => { clearTimeout(F.tm); F.tm = setTimeout(() => { if (r.F === F && !F.over) fn(); }, Math.round(ms * SCALE)); };
  const stop = r => { if (r.F) clearTimeout(r.F.tm); };
  const online = r => r.pl.filter(p => p.on).map(p => p.id);
  const addPts = (F, pid, d) => { const before = F.pts[pid] || 0; F.pts[pid] = Math.max(0, before + d); return F.pts[pid] - before; }; // nie unter 0

  function newGame(r) {
    stop(r);
    const kind = r.S.mode === 'Flaggenraten' ? 'raten' : 'zuordnen';
    const S = r.S || {}, sec = (k, d) => (S[k] != null ? S[k] : d) * 1000;
    // Zeiten und Siegpunkte dieser Partie aus den Raumeinstellungen (0 = Flaggenzeit ohne Limit bzw. kein Nachbuzzern)
    const Tg = Object.assign({}, T, { FLAG: sec('frt', T.FLAG / 1000), ANSWER: sec('fbz', T.ANSWER / 1000), SECOND: sec('fnb', T.SECOND / 1000) });
    const F = r.F = { kind, id: tok(), pts: {}, last: null, over: false, t0: Date.now(), tm: null, cur: null, T: Tg, win1: S.frz || WIN1 };
    r.pl.forEach(p => { F.pts[p.id] = 0; });
    r.G = null; r.T = null; r.V = null; r.phase = 'flag';
    if (kind === 'raten') { F.order = shuf(KEYS); F.idx = -1; }
    else {
      const pool = poolFor(r.S);
      F.pool = shuf(pool); F.used = 0; F.round = 0; F.rounds = r.S.fzr; F.per = r.S.fzp; F.timerS = r.S.fzt; F.extra = 0;
    }
    bcast(r);
    timer(r, F, T.INTRO, () => kind === 'raten' ? nextFlag(r) : nextRound(r));
  }

  // ---------- Modus 1: Flaggen raten ----------
  function nextFlag(r) {
    const F = r.F; F.idx++;
    if (F.idx >= F.order.length) return finish(r);
    const key = F.order[F.idx], now = Date.now();
    F.cur = { n: F.idx + 1, key, tok: flagToken(STATES[key].cc2), ph: 'open', dl: F.T.FLAG ? now + F.T.FLAG * SCALE : null, rem30: null, buzz: [], ans: null, locked: new Set(), ready: new Set(), skip: new Set(), delta: {} };
    if (F.T.FLAG) timer(r, F, F.T.FLAG, () => reveal(r)); // niemand buzzert: Flagge endet ohne Punkte
    else clearTimeout(F.tm); // ohne Zeitlimit: bis jemand buzzert oder alle überspringen
    bcast(r);
  }
  function buzz1(r, p) {
    const F = r.F, c = F.cur; if (!c || F.over) return;
    if (!['open', 'second'].includes(c.ph) || c.locked.has(p.id) || c.buzz.length >= 2 || c.buzz.some(b => b.pid === p.id)) return;
    const now = Date.now();
    if (c.ph === 'open') c.rem30 = c.dl ? Math.max(0, c.dl - now) : null; // Flaggenzeit endet; ab jetzt zählt nur die Antwortzeit
    c.buzz.push({ pid: p.id, ok: null, at: now - F.t0 });
    c.ans = p.id; c.ph = c.buzz.length === 1 ? 'answer' : 'answer2'; c.dl = now + F.T.ANSWER * SCALE;
    timer(r, F, F.T.ANSWER, () => judge(r, p.id, null)); // Zeit abgelaufen (auch bei Verbindungsabbruch) = falsch
    bcast(r);
  }
  function answer1(r, p, text) {
    const c = r.F && r.F.cur; if (!c || r.F.over || !['answer', 'answer2'].includes(c.ph) || c.ans !== p.id) return;
    judge(r, p.id, String(text || '').slice(0, 60));
  }
  function judge(r, pid, text) {
    const F = r.F, c = F.cur, b = c.buzz[c.buzz.length - 1];
    if (!b || b.pid !== pid || b.ok !== null) return;
    const m = text ? match(text, ITEMS, DATA.global) : null;
    b.ok = !!(m && m.item && m.item.key === c.key);
    b.typo = !!(b.ok && m.typo);
    c.delta[pid] = (c.delta[pid] || 0) + addPts(F, pid, b.ok ? 1 : -1);
    if (b.ok) return reveal(r);
    c.locked.add(pid); c.ans = null;
    if (c.buzz.length >= 2 || !F.T.SECOND) return reveal(r); // nach dem zweiten Buzzer (oder ohne Nachbuzzern) ist die Flagge beendet
    c.ph = 'second'; c.dl = Date.now() + F.T.SECOND * SCALE;  // Zeit zum Nachbuzzern (Standard 3 s)
    timer(r, F, F.T.SECOND, () => reveal(r));
    bcast(r);
  }
  function reveal(r) {
    const F = r.F, c = F.cur; if (!c || c.ph === 'reveal') return;
    const okb = c.buzz.some(b => b.ok), rt = okb ? T.REVEAL_OK : T.REVEAL; // nach richtiger Antwort nur 3 Sekunden
    c.ph = 'reveal'; c.ans = null; c.revT = rt; c.dl = Date.now() + rt * SCALE;
    F.last = { n: c.n, key: c.key, name: NAME[c.key], tok: c.tok, delta: Object.assign({}, c.delta) }; // nur für die Auflösung am Spielende
    if (Object.values(F.pts).some(v => v >= F.win1)) return finish(r); // Siegpunkte (Standard 13) erreicht: sofort vorbei
    timer(r, F, rt, () => nextFlag(r));
    bcast(r);
  }

  // ---------- Modus 2: Flaggen zuordnen ----------
  function nextRound(r) {
    const F = r.F, left = F.pool.length - F.used;
    if (left <= 0) return finish(r);
    const keys = F.pool.slice(F.used, F.used + Math.min(F.per, left)); F.used += keys.length; F.round++;
    const now = Date.now(), asg = {};
    r.pl.forEach(p => { asg[p.id] = keys.map(() => null); });
    F.cur = { n: F.round, flags: keys.map((key, i) => ({ key, tok: flagToken(STATES[key].cc2), col: COLORS[i % COLORS.length] })), ph: 'assign',
      dl: F.timerS ? now + F.timerS * 1000 * SCALE : null, asg, buzz: null, ready: new Set(), skip: new Set(), res: null };
    if (F.timerS) timer(r, F, F.timerS * 1000, () => evaluate(r, null)); // Zeit abgelaufen: Wertung ohne Buzzer
    else clearTimeout(F.tm);
    bcast(r);
  }
  function assign(r, p, slot, key) {
    const c = r.F.cur; if (!c || r.F.over || c.ph !== 'assign') return; // nach dem Buzzer keine Änderungen mehr
    slot = Number(slot);
    if (!Number.isInteger(slot) || slot < 0 || slot >= c.flags.length) return;
    if (key !== null && !NAME[key]) return; // nur echte Staaten (Klick auf der Karte)
    const a = c.asg[p.id] || (c.asg[p.id] = c.flags.map(() => null));
    if (key !== null) a.forEach((k, i) => { if (k === key && i !== slot) a[i] = null; }); // ein Land je Flagge
    a[slot] = key;
    bcast(r);
  }
  // Buzzern erst, wenn der Spieler jede Flagge einem Land zugeordnet hat (Prüfung hier auf dem Server)
  const complete = (c, pid) => { const a = c.asg[pid]; return !!a && a.length === c.flags.length && a.every(k => k != null); };
  function buzz2(r, p) { const c = r.F.cur; if (c && !r.F.over && c.ph === 'assign' && complete(c, p.id)) evaluate(r, p.id); }
  function evaluate(r, bpid) {
    const F = r.F, c = F.cur; if (c.ph !== 'assign') return;
    c.ph = 'reveal'; c.buzz = bpid == null ? null : { pid: bpid, at: Date.now() - F.t0 };
    const res = {};
    for (const p of r.pl) {
      const a = c.asg[p.id] || [], slots = c.flags.map((f, i) => a[i] == null ? null : a[i] === f.key);
      const ok = slots.filter(x => x === true).length, bad = slots.filter(x => x === false).length;
      const delta = ok - (p.id === bpid ? bad : 0); // nur wer buzzert, verliert Punkte für falsche Zuordnungen
      res[p.id] = { slots, ok, bad, delta, applied: addPts(F, p.id, delta) };
    }
    c.res = res; c.dl = Date.now() + T.REVEAL2 * SCALE;
    F.last = { n: c.n, flags: c.flags.map(f => ({ key: f.key, name: NAME[f.key], tok: f.tok })), delta: Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.applied])) };
    timer(r, F, T.REVEAL2, () => afterReveal(r));
    bcast(r);
  }
  function afterReveal(r) {
    const F = r.F; if (F.over) return;
    const vals = Object.entries(F.pts), max = Math.max(...vals.map(([, v]) => v)), top = vals.filter(([, v]) => v === max);
    const reached = max >= WIN2, done = F.round >= F.rounds;
    if ((reached || done) && top.length === 1) return finish(r);
    if (reached || done) F.extra++; // Gleichstand an der Spitze: eine weitere Runde
    nextRound(r);
  }

  // ---------- gemeinsam ----------
  // Überspringen: jeder Spieler stimmt einzeln zu (erneut drücken nimmt zurück); erst wenn alle verbundenen Spieler
  // zugestimmt haben, endet die Runde ohne Auflösung und die nächste beginnt sofort. Bereits vergebene Punkte bleiben.
  const skipOpen = (F, c) => F.kind === 'raten' ? c.ph !== 'reveal' : c.ph === 'assign';
  function skip(r, p, on) {
    const F = r.F, c = F && F.cur; if (!c || F.over || !skipOpen(F, c)) return;
    if (on === false || (on == null && c.skip.has(p.id))) c.skip.delete(p.id); else c.skip.add(p.id);
    if (!skipDone(r)) bcast(r);
  }
  function skipDone(r) {
    const F = r.F, c = F.cur, on = online(r);
    if (!c.skip.size || !on.length || !on.every(id => c.skip.has(id))) return false;
    clearTimeout(F.tm);
    if (F.kind === 'raten') {
      F.last = { n: c.n, key: c.key, name: NAME[c.key], tok: c.tok, delta: Object.assign({}, c.delta), skipped: true };
      nextFlag(r);
    } else {
      c.ph = 'skipped';
      F.last = { n: c.n, skipped: true, flags: c.flags.map(f => ({ key: f.key, name: NAME[f.key], tok: f.tok })), delta: {} };
      afterReveal(r);
    }
    return true;
  }
  function ready(r, p) {
    const F = r.F, c = F && F.cur; if (!c || F.over || c.ph !== 'reveal') return;
    c.ready.add(p.id);
    if (online(r).every(id => c.ready.has(id))) { if (F.kind === 'raten') nextFlag(r); else afterReveal(r); } else bcast(r);
  }
  // nach Verbindungsabbruch: warten alle Verbliebenen schon auf „Bereit“, geht es weiter (niemand blockiert)
  function recheck(r) {
    const F = r.F, c = F && F.cur; if (!c || F.over || r.phase !== 'flag') return false;
    if (c.skip && skipOpen(F, c)) return skipDone(r);
    if (c.ph !== 'reveal' || !c.ready.size) return false;
    const on = online(r); if (!on.length || !on.every(id => c.ready.has(id))) return false;
    if (F.kind === 'raten') nextFlag(r); else afterReveal(r);
    return true;
  }
  function finish(r) {
    const F = r.F; if (F.over) return; F.over = true; clearTimeout(F.tm);
    const rk = r.pl.map(p => ({ id: p.id, pts: F.pts[p.id] || 0 })).sort((a, b) => b.pts - a.pts);
    rk.forEach((x, i) => { x.place = i && x.pts === rk[i - 1].pts ? rk[i - 1].place : i + 1; });
    const win = rk.filter(x => x.pts === rk[0].pts).map(x => x.id);
    F.res = { rk, win, draw: win.length > 1, dur: Math.round((Date.now() - F.t0) / 1000), flags: F.kind === 'raten' ? F.idx + 1 : F.round, target: F.kind === 'raten' ? F.win1 : WIN2 };
    r.phase = 'result';
    onFinish(r, F);
    bcast(r);
  }
  function handle(r, p, m) {
    const F = r.F; if (!F || r.phase !== 'flag') return false;
    if (m.t === 'buzz') { F.kind === 'raten' ? buzz1(r, p) : buzz2(r, p); return true; }
    if (m.t === 'fans' && F.kind === 'raten') { answer1(r, p, m.text); return true; }
    if (m.t === 'assign' && F.kind === 'zuordnen') { assign(r, p, m.slot, m.key == null ? null : String(m.key)); return true; }
    if (m.t === 'ready') { ready(r, p); return true; }
    if (m.t === 'skip') { skip(r, p, m.on == null ? null : !!m.on); return true; }
    return false;
  }
  // Sicht eines Spielers: alles Gemeinsame plus eigene Zuordnungen; Lösungen erst in der Auflösung
  function view(r, pid) {
    const F = r.F; if (!F) return null;
    const now = Date.now(), c = F.cur;
    const v = { kind: F.kind, id: F.id, pts: F.pts, over: F.over, target: F.kind === 'raten' ? F.win1 : WIN2, res: F.over ? F.res : null };
    if (F.over && F.last) v.last = { name: F.last.name, key: F.last.key, tok: F.last.tok, flags: F.last.flags, delta: F.last.delta };
    if (!c) return Object.assign(v, { intro: true });
    if (F.kind === 'raten') {
      const tot = ({ open: F.T.FLAG, answer: F.T.ANSWER, answer2: F.T.ANSWER, second: F.T.SECOND, reveal: c.revT || T.REVEAL }[c.ph] * SCALE) || null;
      v.cur = { n: c.n, total: F.order.length, flag: '/flag/' + c.tok, ph: c.ph, rem: c.dl ? Math.max(0, c.dl - now) : null, tot, rem30: c.rem30, tot30: F.T.FLAG ? F.T.FLAG * SCALE : null,
        buzz: c.buzz.map(b => ({ pid: b.pid, ok: b.ok })), ans: c.ans, locked: [...c.locked], ready: [...c.ready], skip: [...c.skip], delta: c.ph === 'reveal' ? c.delta : null,
        sol: c.ph === 'reveal' ? { key: c.key, name: NAME[c.key] } : null };
    } else {
      const mine = c.asg[pid] || c.flags.map(() => null);
      v.cur = { n: c.n, rounds: F.rounds, extra: F.extra, ph: c.ph, rem: c.dl ? Math.max(0, c.dl - now) : null, timer: F.timerS,
        tot: c.ph === 'reveal' ? T.REVEAL2 * SCALE : F.timerS ? F.timerS * 1000 * SCALE : null,
        flags: c.flags.map(f => ({ flag: '/flag/' + f.tok, col: f.col })), done: complete(c, pid),
        mine, prog: Object.fromEntries(Object.entries(c.asg).map(([k, a]) => [k, a.filter(x => x != null).length])), ready: [...c.ready], skip: [...c.skip],
        buzz: c.buzz ? c.buzz.pid : null };
      if (c.ph === 'reveal') v.cur.res = { sol: c.flags.map(f => ({ key: f.key, name: NAME[f.key] })), mine: c.res[pid] || null, picks: mine.map(k => k ? NAME[k] : null),
        all: Object.fromEntries(Object.entries(c.res).map(([k, x]) => [k, { ok: x.ok, bad: x.bad, delta: x.delta, applied: x.applied }])) };
    }
    return v;
  }
  return { newGame, handle, view, stop, validate, poolFor, recheck, KEYS, NAME, CONTS, ISLANDS, PER, ROUNDS, TIMERS, WIN1, WIN2, T, SCALE };
}
module.exports = { create, serveFlag, ISLANDS, CONTS, PER, ROUNDS, TIMERS };
