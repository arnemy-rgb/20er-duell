// „Schätzen“: Alle bekommen dieselbe Schätzfrage und loggen verdeckt eine Zahl ein. Wer am nächsten dran ist, bekommt
// 1 Punkt; gleich nah dran = jeder von ihnen 1 Punkt. Fragen: data/schaetzen.json (tools/build-schaetzen.js).
// Alles läuft auf dem Server: Fragenauswahl, Uhr, Zahlenprüfung, Wertung, Sieg.
//
// Ablauf einer Frage:
//  - 60 Sekunden (Einstellung szt, 0 = ohne Zeitlimit). Ein eingeloggter Tipp steht fest.
//  - Sobald alle verbundenen Spieler eingeloggt haben, kommt sofort die Auflösung.
//  - Zeit abgelaufen: Wer noch nicht eingeloggt hat, wird mit der Zahl gewertet, die gerade in seinem Feld steht
//    (Entwurf, „zdraft“); ohne gültige Zahl kein Tipp. Hat niemand getippt, gibt es keinen Punkt.
//  - Auflösung 12 Sekunden oder bis alle „Weiter“ drücken, dann die nächste Frage.
//  - Sieg: wer zuerst 5 Punkte hat (Einstellung szz). Erreichen mehrere das Ziel mit derselben Frage und liegen gleichauf,
//    geht es weiter, bis einer allein vorn liegt.
// Vor der Auflösung bekommt kein Client die Lösung oder fremde Tipps, nur wer schon eingeloggt ist.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const { zahl } = require('../public/settings.js');

const SCALE = +(process.env.D20_SCHAETZ_SCALE || process.env.D20_GUESS_SCALE || process.env.D20_FLAG_SCALE) || 1;
const T = { ASK: 60000, REVEAL: 12000, INTRO: 1500 };
const tok = () => crypto.randomBytes(6).toString('hex');

function load(file) {
  try { return JSON.parse(fs.readFileSync(file || path.join(__dirname, '..', 'data', 'schaetzen.json'), 'utf8')).q || []; } catch (e) { return []; }
}
// Wertung: tips = [{id, v}] (v = null: kein Tipp) → Abstand je Tipp und wer am nächsten dran ist (Rundungsreste zählen nicht)
function rate(tips, sol) {
  const eps = Math.max(1, Math.abs(sol)) * 1e-9;
  const r = tips.map(t => ({ ...t, d: t.v == null ? null : Math.abs(t.v - sol) < eps ? 0 : Math.abs(t.v - sol) }));
  const best = Math.min(...r.filter(t => t.d != null).map(t => t.d));
  return { tips: r.sort((a, b) => (a.d == null) - (b.d == null) || a.d - b.d || a.id - b.id), win: r.filter(t => t.d != null && t.d - best <= eps).map(t => t.id) };
}

function create({ Q = load(), bcast, onFinish, rnd = Math.random }) {
  const ms = x => Math.max(1, Math.round(x * SCALE));
  const timer = (r, F, t, fn) => { clearTimeout(F.tm); F.tm = setTimeout(() => { if (r.Z === F && !F.over) fn(); }, t); };
  const stop = r => { if (r.Z) clearTimeout(r.Z.tm); };
  const online = r => r.pl.filter(p => p.on).map(p => p.id);

  function newGame(r) {
    stop(r);
    const S = r.S || {}, ask = S.szt != null ? S.szt * 1000 : T.ASK;
    const F = r.Z = { id: tok(), ask, target: S.szz || 5, pts: {}, over: false, t0: Date.now(), tm: null, n: 0, cur: null, res: null };
    r.pl.forEach(p => { F.pts[p.id] = 0; });
    r.phase = 'schaetz';
    bcast(r);
    timer(r, F, ms(T.INTRO), () => next(r));
  }
  // Zufällige Frage, die in diesem Raum noch nicht dran war; nicht zweimal hintereinander aus demselben Bereich
  function pickQ(r) {
    const M = r.M || (r.M = {}), used = M.szUsed || (M.szUsed = []);
    let pool = Q.filter(q => !used.includes(q.id));
    if (!pool.length) { M.szUsed = used.slice(-20); pool = Q.filter(q => !M.szUsed.includes(q.id)); }
    const last = M.szLast || [], other = pool.filter(q => !last.includes(q.k));
    const c = other.length ? other : pool, q = c[Math.floor(rnd() * c.length)];
    M.szUsed.push(q.id); M.szLast = [q.k].concat(last).slice(0, 2);
    return q;
  }
  function next(r) {
    const F = r.Z; F.n++;
    F.cur = { n: F.n, q: pickQ(r), ph: 'ask', dl: 0, tips: {}, draft: {}, ready: new Set(), res: null, final: false };
    if (F.ask) { F.cur.dl = Date.now() + ms(F.ask); timer(r, F, ms(F.ask), () => reveal(r)); }
    bcast(r);
  }
  const allIn = r => { const c = r.Z.cur, on = online(r); return on.length > 0 && on.every(id => c.tips[id] != null); };
  function put(r, p, m) {
    const c = r.Z.cur; if (!c || c.ph !== 'ask' || +m.n !== c.n || c.tips[p.id] != null) return;
    const v = zahl(m.v); if (v == null) return;
    c.tips[p.id] = v; delete c.draft[p.id];
    if (allIn(r)) reveal(r); else bcast(r);
  }
  function draft(r, p, m) {
    const c = r.Z.cur; if (!c || c.ph !== 'ask' || +m.n !== c.n || c.tips[p.id] != null) return;
    c.draft[p.id] = String(m.v == null ? '' : m.v).slice(0, 24);
  }
  function reveal(r) {
    const F = r.Z, c = F.cur; if (c.ph !== 'ask') return;
    clearTimeout(F.tm);
    c.res = rate(r.pl.map(p => { const own = c.tips[p.id], dv = own == null ? zahl(c.draft[p.id]) : null; return { id: p.id, v: own != null ? own : dv, ...(dv != null && { auto: true }) }; }), c.q.v);
    c.res.win.forEach(id => { F.pts[id] = (F.pts[id] || 0) + 1; });
    c.ph = 'reveal'; c.dl = Date.now() + ms(T.REVEAL);
    // Sieg: Ziel erreicht und allein vorn – die Auflösung bleibt noch stehen, danach kommt das Ergebnis
    const top = Math.max(...Object.values(F.pts)), lead = r.pl.filter(p => F.pts[p.id] === top);
    c.final = top >= F.target && lead.length === 1; c.extra = top >= F.target && lead.length > 1;
    timer(r, F, ms(T.REVEAL), () => go(r));
    bcast(r);
  }
  const go = r => r.Z.cur.final ? finish(r) : next(r);
  function ready(r, p) {
    const c = r.Z.cur; if (!c || c.ph !== 'reveal') return;
    c.ready.add(p.id);
    if (online(r).every(id => c.ready.has(id))) go(r); else bcast(r);
  }
  // Nach einem Verbindungsabbruch: Wer weg ist, hält die anderen nicht auf
  function recheck(r) {
    const F = r.Z, c = F && F.cur; if (!c || F.over || r.phase !== 'schaetz') return false;
    if (c.ph === 'ask') { if (!allIn(r)) return false; reveal(r); return true; }
    const on = online(r); if (!c.ready.size || !on.length || !on.every(id => c.ready.has(id))) return false;
    go(r); return true;
  }
  function finish(r) {
    const F = r.Z; if (F.over) return; F.over = true; clearTimeout(F.tm);
    const rk = r.pl.map(p => ({ id: p.id, pts: F.pts[p.id] || 0 })).sort((a, b) => b.pts - a.pts || a.id - b.id);
    rk.forEach((x, i) => { x.place = i && x.pts === rk[i - 1].pts ? rk[i - 1].place : i + 1; });
    const win = rk.filter(x => x.pts === rk[0].pts).map(x => x.id);
    F.res = { rk, win, draw: win.length > 1, dur: Math.round((Date.now() - F.t0) / 1000), rounds: F.n, target: F.target };
    r.phase = 'result';
    onFinish(r, F);
    bcast(r);
  }
  function handle(r, p, m) {
    if (!r.Z || r.Z.over || r.phase !== 'schaetz') return false;
    if (m.t === 'zput') { put(r, p, m); return true; }
    if (m.t === 'zdraft') { draft(r, p, m); return true; }
    if (m.t === 'ready') { ready(r, p); return true; }
    return false;
  }
  // Sicht eines Spielers: vor der Auflösung nur die Frage, der eigene Tipp und wer schon eingeloggt ist
  function view(r, pid) {
    const F = r.Z; if (!F) return null;
    const c = F.cur, v = { id: F.id, pts: F.pts, over: F.over, target: F.target, res: F.over ? F.res : null };
    if (!c) return Object.assign(v, { intro: true });
    const q = c.q, rev = c.ph === 'reveal';
    v.cur = { n: c.n, ph: c.ph, rem: c.dl ? Math.max(0, c.dl - Date.now()) : null, tot: rev ? ms(T.REVEAL) : F.ask ? ms(F.ask) : null,
      k: q.k, q: q.q, u: q.u, ...(q.j && { j: 1 }), ...(q.st && { st: q.st }) };
    if (!rev) Object.assign(v.cur, { in: r.pl.filter(p => c.tips[p.id] != null).map(p => p.id), mine: c.tips[pid] != null ? c.tips[pid] : null, draft: c.draft[pid] || '' });
    else Object.assign(v.cur, { sol: { v: q.v, e: q.e, s: q.s, y: q.y || '', p: q.p, r: q.r || 0 }, tips: c.res.tips, win: c.res.win, ready: [...c.ready], final: c.final, extra: !!c.extra });
    return v;
  }
  return { newGame, handle, view, stop, recheck, size: () => Q.length, Q, T, SCALE, _pick: pickQ };
}
module.exports = { create, load, rate, T };
