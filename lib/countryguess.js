// „Länder raten“: Ein zufälliges Land wird über fünf immer eindeutigere Tipps gesucht (Buzzer-Duell, Ziel 3 Punkte).
// Alles läuft auf dem Server: Tipp-Takt, Pausen, Buzzer-Reihenfolge, Antwortprüfung, Vorrecht, Punkte, Sieg.
//
// Ablauf einer Runde:
//  - Tipp 1–5 erscheinen nacheinander je 10 Sekunden; danach bleiben sie im Tipp-Feed sichtbar.
//  - Buzzer: alleiniges Antwortrecht für 10 Sekunden, die Tippanzeige steht still.
//  - Richtig: +1, Runde vorbei. Falsch oder Zeit abgelaufen: −1 (nie unter 0), der aktuelle Tipp bleibt im Feed,
//    alle anderen bekommen 3 Sekunden Vorrecht zum Buzzern. Antwortet dort jemand falsch, gibt es kein weiteres Vorrecht.
//    Danach läuft die Tippanzeige weiter; niemand ist für die Runde gesperrt.
//  - Gegen Endlos-Pausen: Wer gerade falsch geantwortet hat, kann wieder buzzern, sobald die Tippanzeige 2 Sekunden
//    weitergelaufen ist (für alle anderen sofort).
//  - Mehrdeutige Antworten („Kongo“) und Gebiete, die nicht im Spiel sind („Grönland“), werden ohne Wertung zurückgewiesen;
//    die Antwortzeit läuft weiter.
//  - Nach dem fünften Tipp (10 Sekunden) endet die Runde ohne Punkte. Auflösung 8 Sekunden oder bis alle „Bereit“ sind;
//    nach einer richtigen Antwort nur 3 Sekunden.
//  - Überspringen: erst wenn alle verbundenen Spieler zugestimmt haben, beginnt sofort das nächste Land (ohne Punkte).
//  - Sieg: wer zuerst 3 Punkte hat – geprüft direkt nach jeder Punktänderung.
const crypto = require('crypto');

const SCALE = +(process.env.D20_GUESS_SCALE || process.env.D20_FLAG_SCALE) || 1;
const T = { TIP: 10000, ANSWER: 10000, PRIO: 3000, REVEAL: 8000, REVEAL_OK: 3000, INTRO: 1500, COOLDOWN: 2000 };
// „Länderumrisse“: dieselbe Mechanik, aber statt fünf Tipps eine durchgehende Uhr aus Zeichnen (DRAW, 30 s) und
// 10 Sekunden letzter Chance am fertigen Umriss (FINAL); 5 Sekunden Antwortzeit, 3 Sekunden Vorrecht, kurze Auflösung.
const TU = { DRAW: 30000, FINAL: 10000, ANSWER: 5000, PRIO: 3000, REVEAL: 6000, REVEAL_OK: 3000, INTRO: 1500, COOLDOWN: 2000, LOOK: 4000, TICK: 1000 };
const WIN = 3, NTIPS = 5; // beide Modi: wer zuerst 3 Punkte hat, gewinnt
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tok = () => crypto.randomBytes(6).toString('hex');

function create({ C, TIPDB, OUTL, TOP60, bcast, push, onFinish }) {
  const ms = x => Math.round(x * SCALE);
  const timer = (r, F, t, fn) => { clearTimeout(F.tm); F.tm = setTimeout(() => { if (r.C === F && !F.over) fn(); }, t); };
  const stop = r => { if (r.C) { clearTimeout(r.C.tm); clearInterval(r.C.tk); } };
  const online = r => r.pl.filter(p => p.on).map(p => p.id);
  const addPts = (F, pid, d) => { const b = F.pts[pid] || 0; F.pts[pid] = Math.max(0, b + d); return F.pts[pid] - b; };
  // Länderumrisse: nur die 50 bekanntesten Staaten (lib/outlines.js, TOP50); Länder raten: alle 194
  // Länder raten: genau die 60 bekanntesten Staaten (TOP60 in lib/countries.js), für die es Hinweise gibt
  const KEYS = (kind = 'laender') => kind === 'umriss' ? (OUTL ? OUTL.TOP50.filter(k => OUTL.has(k)) : []) : TOP60.filter(k => C.NAME[k] && TIPDB.has(k));
  const TT = F => F.T; // Zeiten der laufenden Partie (je nach Modus)

  function newGame(r, kind = 'laender') {
    stop(r);
    const um = kind === 'umriss';
    // Zeiten dieser Partie aus den Raumeinstellungen (Sekunden): Hinweis- bzw. Zeichendauer, Antwortzeit, Vorrang, Sperre
    const S = r.S || {}, sec = (k, d) => S[k] != null ? S[k] * 1000 : d;
    const Tg = um ? Object.assign({}, TU, { DRAW: sec('uzt', TU.DRAW), ANSWER: sec('ubz', TU.ANSWER), PRIO: sec('upr', TU.PRIO), COOLDOWN: sec('ucd', TU.COOLDOWN) })
      : Object.assign({}, T, { TIP: sec('lrt', T.TIP), ANSWER: sec('lbz', T.ANSWER), PRIO: sec('lpr', T.PRIO), COOLDOWN: sec('lcd', T.COOLDOWN) });
    if (um) Tg.TIP = Tg.DRAW + Tg.FINAL;
    const F = r.C = { id: tok(), kind, T: Tg, nt: um ? 1 : NTIPS, pts: {}, last: null, over: false, t0: Date.now(), tm: null, tk: null, cur: null, order: shuf(KEYS(kind)), idx: -1, ans: !um && r.S.lra === 'map' ? 'map' : 'text' };
    r.pl.forEach(p => { F.pts[p.id] = 0; });
    r.G = null; r.T = null; r.V = null; r.F = null; r.phase = 'guess';
    bcast(r);
    timer(r, F, ms(Tg.INTRO), () => nextRound(r));
    if (um) F.tk = setInterval(() => { if (r.C === F && !F.over) tick(r); }, ms(TU.TICK));
  }
  function nextRound(r) {
    const F = r.C; F.idx++;
    if (F.idx >= F.order.length) return finish(r);
    const key = F.order[F.idx];
    const um = F.kind === 'umriss';
    // Abwechslung über die Runden: Tipp-Arten der letzten zwei Runden treten zurück (z. B. nicht jedes Mal die Hauptstadt)
    const recent = new Set((F.recent || []).flat()), tips = um ? [] : TIPDB.pick(key, Math.random, recent);
    if (!um) F.recent = [tips.map(t => t.fam)].concat(F.recent || []).slice(0, 2);
    F.cur = { n: F.idx + 1, key, tips, tip: -1, left: 0, t0: 0, ph: 'tip', dl: 0, ans: null, prio: null, inPrio: false,
      fed: new Set(), wrong: [], cd: {}, note: {}, delta: {}, ready: new Set(), skip: new Set(), buzzes: [], ol: um ? OUTL.seq(key) : null, sent: 0 };
    startTip(r, 0);
  }
  // Umriss: Zeichenanteil 0…1 aus der Uhr; Punkte werden nur bis kurz vor den aktuellen Stand verschickt (LOOK),
  // damit niemand den Umriss vorab aus den Daten lesen kann
  const drawn = c => Math.min(1, clock(c) / ms(c._F.T.DRAW));
    function tick(r) { const F = r.C, c = F && F.cur; if (!c || !c.ol || c.ph !== 'tip') return; sendChunk(r); }
  function sendChunk(r, all) {
    const F = r.C, c = F.cur, sq = c.ol; if (!sq) return;
    const s = all ? sq.L : Math.min(sq.L, (drawn(c) + TU.LOOK / F.T.DRAW) * sq.L), n = all ? sq.nv : OUTL.upto(sq, s);
    if (n <= c.sent) return;
    const i = c.sent; c.sent = n;
    if (push) push(r, { t: 'olc', id: F.id, n: c.n, i, p: sq.P.slice(i * 3, n * 3) });
  }
  // Tipp-Uhr: läuft nur in der Phase „tip“; „left“ = Restzeit des aktuellen Tipps
  const tipLeft = c => c.ph === 'tip' ? Math.max(0, c.left - (Date.now() - c.t0)) : c.left;
  const clock = c => c.tip * ms(c._F.T.TIP) + (ms(c._F.T.TIP) - tipLeft(c));
  function startTip(r, i) { const c = r.C.cur; c._F = r.C; c.tip = i; c.left = ms(r.C.T.TIP); resume(r); }
  function resume(r) {
    const F = r.C, c = F.cur;
    c.ph = 'tip'; c.ans = null; c.prio = null; c.inPrio = false; c.t0 = Date.now(); c.dl = c.t0 + c.left;
    if (c.left <= 0) return endTip(r);
    timer(r, F, c.left, () => endTip(r));
    if (c.ol) sendChunk(r);
    bcast(r);
  }
  function endTip(r) {
    const c = r.C.cur; c.fed.add(c.tip);
    if (c.tip < r.C.nt - 1) startTip(r, c.tip + 1); else reveal(r, null);
  }
  function canBuzz(c, pid) {
    if (c.ph === 'tip') return !(c.cd[pid] > clock(c));
    if (c.ph === 'prio') return c.prio.excl !== pid;
    return false;
  }
  function buzz(r, p) {
    const F = r.C, c = F && F.cur; if (!c || F.over || !canBuzz(c, p.id)) return;
    const fromPrio = c.ph === 'prio';
    if (c.ph === 'tip') c.left = tipLeft(c); // Tippanzeige anhalten
    c.ph = 'answer'; c.ans = p.id; c.inPrio = fromPrio; c.dl = Date.now() + ms(F.T.ANSWER); c.note = {};
    c.buzzes.push({ pid: p.id, tip: c.tip, prio: fromPrio, at: clock(c) });
    timer(r, F, ms(F.T.ANSWER), () => judge(r, p.id, null, true));
    bcast(r);
  }
  // Antwort: Text (Namensmodus) oder Länder-ID (Globusmodus)
  function answer(r, p, m) {
    const F = r.C, c = F && F.cur; if (!c || F.over || c.ph !== 'answer' || c.ans !== p.id) return;
    let res;
    if (F.ans === 'map') {
      const key = String(m.key || ''); if (!C.NAME[key]) return; // nur gültige Staaten (Globus lässt anderes gar nicht zu)
      res = { kind: 'country', key, input: C.NAME[key] };
    } else {
      res = C.classify(m.text); res.input = String(m.text || '').trim().slice(0, 60);
      if (res.kind === 'empty') return;
      if (res.kind === 'ambiguous' || res.kind === 'notInGame') { // ohne Wertung zurückweisen, Zeit läuft weiter
        c.ns = (c.ns || 0) + 1; // Zähler, damit der Client das Eingabefeld nach jeder Zurückweisung wieder freigibt
        c.note[p.id] = res.kind === 'ambiguous' ? { kind: 'ambiguous', text: res.input, opts: res.keys.map(k => C.NAME[k]).filter(Boolean), s: c.ns } : { kind: 'notInGame', text: res.input, why: res.why, s: c.ns };
        return bcast(r);
      }
    }
    judge(r, p.id, res, false);
  }
  function judge(r, pid, res, timeout) {
    const F = r.C, c = F.cur; if (c.ph !== 'answer' || c.ans !== pid) return;
    clearTimeout(F.tm);
    const ok = !!(res && res.kind === 'country' && res.key === c.key);
    const d = addPts(F, pid, ok ? 1 : -1);
    c.delta[pid] = (c.delta[pid] || 0) + d;
    if (ok) return reveal(r, { pid, input: res.input, typo: !!res.typo });
    // falsch: für alle sichtbar, aktueller Tipp dauerhaft im Feed
    c.wrong.push({ pid, tip: c.tip, input: timeout ? null : res.input, name: res && res.kind === 'country' ? C.NAME[res.key] : null, key: res && res.kind === 'country' ? res.key : null, timeout: !!timeout, d });
    c.fed.add(c.tip); c.note = {};
    c.cd[pid] = clock(c) + ms(F.T.COOLDOWN);
    if (c.inPrio || !F.T.PRIO || online(r).filter(id => id !== pid).length === 0) {
      // Fehlantwort im Vorrecht (oder niemand sonst da): kein weiteres Vorrecht, die Runde läuft normal weiter
      for (const w of c.wrong.slice(-2)) c.cd[w.pid] = clock(c) + ms(F.T.COOLDOWN);
      return resume(r);
    }
    c.ph = 'prio'; c.ans = null; c.prio = { excl: pid }; c.dl = Date.now() + ms(F.T.PRIO);
    timer(r, F, ms(F.T.PRIO), () => resume(r));
    bcast(r);
  }
  function reveal(r, win) {
    const F = r.C, c = F.cur; if (c.ph === 'reveal') return;
    clearTimeout(F.tm);
    const pct = c.ol ? Math.round(100 * drawn(c)) : null;
    if (c.ol) sendChunk(r, true); // Auflösung: der vollständige Umriss für alle
    const rt = win ? F.T.REVEAL_OK : F.T.REVEAL; // nach richtiger Antwort nur 3 Sekunden
    c.ph = 'reveal'; c.ans = null; c.prio = null; c.win = win; c.revT = ms(rt); c.dl = Date.now() + ms(rt);
    F.last = { n: c.n, key: c.key, name: C.NAME[c.key], win: win ? win.pid : null, tips: c.tip + 1, pct }; // nur für die Auflösung am Spielende
    if (Object.values(F.pts).some(v => v >= WIN)) return finish(r); // Sieg sofort nach der Punktänderung
    timer(r, F, ms(rt), () => nextRound(r));
    bcast(r);
  }
  function ready(r, p) {
    const F = r.C, c = F && F.cur; if (!c || F.over || c.ph !== 'reveal') return;
    c.ready.add(p.id);
    if (online(r).every(id => c.ready.has(id))) nextRound(r); else bcast(r);
  }
  // Überspringen: jeder stimmt einzeln zu (erneut drücken nimmt zurück); wenn alle verbundenen Spieler zugestimmt haben,
  // beginnt sofort die nächste Runde. Schon vergebene Punkte (Fehlantworten) bleiben bestehen.
  function skip(r, p, on) {
    const F = r.C, c = F && F.cur; if (!c || F.over || c.ph === 'reveal') return;
    if (on === false || (on == null && c.skip.has(p.id))) c.skip.delete(p.id); else c.skip.add(p.id);
    if (!skipDone(r)) bcast(r);
  }
  function skipDone(r) {
    const F = r.C, c = F.cur, on = online(r);
    if (c.ph === 'reveal' || !c.skip.size || !on.length || !on.every(id => c.skip.has(id))) return false;
    clearTimeout(F.tm);
    F.last = { n: c.n, key: c.key, name: C.NAME[c.key], win: null, skipped: true, tips: c.tip + 1, pct: c.ol ? Math.round(100 * drawn(c)) : null };
    c.ph = 'skipped';
    nextRound(r);
    return true;
  }
  function recheck(r) {
    const F = r.C, c = F && F.cur; if (!c || F.over || r.phase !== 'guess') return false;
    if (c.ph !== 'reveal' && c.skip.size) return skipDone(r);
    if (c.ph !== 'reveal' || !c.ready.size) return false;
    const on = online(r); if (!on.length || !on.every(id => c.ready.has(id))) return false;
    nextRound(r); return true;
  }
  function finish(r) {
    const F = r.C; if (F.over) return; F.over = true; clearTimeout(F.tm); clearInterval(F.tk);
    const rk = r.pl.map(p => ({ id: p.id, pts: F.pts[p.id] || 0 })).sort((a, b) => b.pts - a.pts);
    rk.forEach((x, i) => { x.place = i && x.pts === rk[i - 1].pts ? rk[i - 1].place : i + 1; });
    const win = rk.filter(x => x.pts === rk[0].pts).map(x => x.id);
    F.res = { rk, win, draw: win.length > 1, dur: Math.round((Date.now() - F.t0) / 1000), rounds: F.idx + 1, target: WIN };
    r.phase = 'result';
    onFinish(r, F);
    bcast(r);
  }
  function handle(r, p, m) {
    const F = r.C; if (!F || r.phase !== 'guess') return false;
    if (m.t === 'buzz') { buzz(r, p); return true; }
    if (m.t === 'lans' || m.t === 'lpick') { answer(r, p, m); return true; }
    if (m.t === 'ready') { ready(r, p); return true; }
    if (m.t === 'skip') { skip(r, p, m.on == null ? null : !!m.on); return true; }
    return false;
  }
  // Sicht eines Spielers: Tipps nur bis zum aktuellen, Lösung erst in der Auflösung, Hinweise zur eigenen Antwort nur für ihn
  function view(r, pid) {
    const F = r.C; if (!F) return null;
    const now = Date.now(), c = F.cur;
    const v = { kind: F.kind, id: F.id, pts: F.pts, over: F.over, target: WIN, ans: F.ans, res: F.over ? F.res : null };
    if (F.over && F.last) v.last = Object.assign({}, F.last, { tipsAll: c ? c.tips.map(t => ({ t: t.t })) : [] });
    if (!c) return Object.assign(v, { intro: true });
    const rev = c.ph === 'reveal';
    const Tg = F.T;
    v.cur = { n: c.n, ph: c.ph, tip: c.tip, rem: Math.max(0, c.dl - now), tot: { tip: ms(Tg.TIP), answer: ms(Tg.ANSWER), prio: ms(Tg.PRIO), reveal: c.revT || ms(Tg.REVEAL) }[c.ph],
      tipRem: tipLeft(c), tipTot: ms(Tg.TIP),
      tips: c.tips.slice(0, rev ? NTIPS : c.tip + 1).map((t, i) => ({ i, t: t.t, fed: c.fed.has(i) || i < c.tip })), // ohne Stufe: angezeigt wird nur „Hinweis 1 … 5“
      ans: c.ans, prio: c.prio ? { excl: c.prio.excl } : null, wrong: c.wrong.map(w => ({ pid: w.pid, tip: w.tip, input: w.input, name: w.name, key: w.key, timeout: w.timeout, d: w.d })),
      myCd: c.ph === 'tip' && c.cd[pid] > clock(c) ? c.cd[pid] - clock(c) : 0, note: c.note[pid] || null, ready: [...c.ready], skip: [...c.skip],
      delta: rev ? c.delta : null, win: rev ? c.win : null, sol: rev ? { key: c.key, name: C.NAME[c.key] } : null };
    // Umriss: bisher verschickte Punkte (für Neuverbindung), Zeichendauer, Fortschritt; keine Länder-ID vor der Auflösung
    if (c.ol) Object.assign(v.cur, { ol: { w: c.ol.w, h: c.ol.h, L: c.ol.L, p: c.ol.P.slice(0, c.sent * 3) }, draw: ms(Tg.DRAW), fin: ms(Tg.FINAL), pct: Math.round(100 * drawn(c)) });
    return v;
  }
  return { newGame, handle, view, stop, recheck, KEYS, T, TU, WIN, SCALE, NTIPS, clock, drawn };
}
module.exports = { create, T, TU, WIN };
