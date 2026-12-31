// Duell-Wertung – die einzige Stelle, an der Punkte für den Duell-Spielstand vergeben werden.
// Ursprüngliches Punktesystem: Spiel 1 bringt 1 Punkt, Spiel 2 bringt 2 Punkte, Spiel n bringt n Punkte. Der alleinige
// Sieger eines Spiels bekommt den Punktwert des Spiels, bei Gleichstand im Spiel bekommt niemand etwas.
// Das Duell endet sofort, sobald ein Spieler rechnerisch nicht mehr eingeholt werden kann: Er hat mehr Punkte als jeder
// andere zusammen mit allen noch ausstehenden Punktwerten der geplanten Spiele erreichen könnte. Gleichstand reicht
// nicht. Sind alle geplanten Spiele gespielt und mehrere Spieler gleichauf an der Spitze, geht es mit dem nächsten Spiel
// (Punktwert n+1) weiter, bis einer allein vorn liegt.
// Die Spielmodi melden nur den Sieger eines Spiels; jedes Spiel lässt sich genau einmal abschließen (doppelte
// Ereignisse, Mehrfachklicks und verspätete Timer ändern nichts). Nach dem Duell-Ende ist der Stand eingefroren.
// Die feste Spielerreihenfolge (Sitzplatz, Start ausgelost) bestimmt, wer in Reihenfolge/Luftlinie beginnt: in jedem
// Spiel dieser Modi der Nächste.
// Zweite Form (opt.ziel, Einzelspiel Reihenfolge/Luftlinie): jede Runde bringt dem Sieger 1 Punkt, wer zuerst `ziel`
// Punkte hat, gewinnt.
const crypto = require('crypto');
const GAMES = [3, 5, 7, 10], DEF = 5;
const weight = no => no;                         // Spiel n = n Punkte
const sum = (a, b) => b < a ? 0 : (a + b) * (b - a + 1) / 2; // a + (a+1) + … + b
const typ = n => n === 2 ? 'duell' : 'mehrspieler';

// ids: Spieler in Sitzreihenfolge; games: geplante Spiele; start: Index des ersten Spielers in der Reihenfolge
function create(ids, opt = {}) {
  const n = ids.length, s = n ? ((opt.start || 0) % n + n) % n : 0;
  return {
    id: crypto.randomBytes(4).toString('hex'), typ: typ(n), n, ziel: opt.ziel || null,
    games: opt.ziel ? null : GAMES.includes(opt.games) ? opt.games : opt.games > 0 ? opt.games : DEF,
    order: ids.slice(s).concat(ids.slice(0, s)),
    pts: Object.fromEntries(ids.map(i => [i, 0])), wins: Object.fromEntries(ids.map(i => [i, 0])),
    turn: 0,     // wie viele Einordnen-Spiele schon begonnen wurden (bestimmt, wer beginnt)
    round: 0,    // Nummer des zuletzt eröffneten Spiels
    played: 0,   // abgeschlossene Spiele
    cur: null, last: null, over: false, win: null, early: false, t0: Date.now()
  };
}
// noch ausstehende Punkte der geplanten Spiele nach `played` abgeschlossenen Spielen
const rest = P => P.ziel ? null : sum(P.played + 1, P.games);
const wOf = (P, no) => P.ziel ? 1 : weight(no);
// Nächster berechtigter Spieler in der festen Reihenfolge ab Position i
function from(P, i, ok) {
  for (let k = 0; k < P.order.length; k++) { const id = P.order[(i + k) % P.order.length]; if (!ok || ok(id)) return id; }
  return P.order.length ? P.order[i % P.order.length] : null;
}
// Wer beginnt das nächste Einordnen-Spiel (reihum, getrennte Spieler werden übersprungen)
const starter = (P, ok) => from(P, P.turn % Math.max(1, P.order.length), ok);
// Reihenfolge für ein Einordnen-Spiel: ab dem Startspieler einmal herum
function seats(P, first) { const i = Math.max(0, P.order.indexOf(first)); return P.order.slice(i).concat(P.order.slice(0, i)); }

// Spiel eröffnen. Ein noch offenes Spiel wird nicht ein zweites Mal eröffnet.
function open(P, info = {}) {
  if (P.over) return null;
  if (P.cur && !P.cur.done) return P.cur;
  P.round++;
  if (info.einordnen) P.turn++;
  P.cur = { no: P.round, w: wOf(P, P.round), mode: info.mode || null, done: false };
  return P.cur;
}
// Stand prüfen: uneinholbar? (nur ein Spitzenreiter, und niemand erreicht ihn mehr)
function status(P) {
  const ids = P.order, left = rest(P), top = Math.max(...ids.map(i => P.pts[i] || 0)), leaders = ids.filter(i => (P.pts[i] || 0) === top);
  const decided = leaders.length === 1 && (P.ziel ? top >= P.ziel : ids.every(i => i === leaders[0] || (P.pts[i] || 0) + left < top));
  return { decided, win: decided ? leaders[0] : null, leaders, top, left, extra: !P.ziel && P.played >= P.games && !decided };
}
// Spiel abschließen: out = { win: [Sieger-IDs] } (mehrere oder keiner = Gleichstand → kein Punkt).
// Rückgabe: das Ergebnis oder null, wenn nichts zu tun war (falsche Nummer, schon abgeschlossen, Duell vorbei).
function close(P, no, out) {
  const c = P.cur;
  if (P.over || !c || c.no !== no || c.done) return null;
  c.done = true; P.played++;
  const w = (out && out.win) || [], to = w.length === 1 ? w[0] : null;
  if (to != null) { P.pts[to] = (P.pts[to] || 0) + c.w; P.wins[to] = (P.wins[to] || 0) + 1; }
  const st = status(P);
  P.last = { no, w: c.w, mode: c.mode, to, tie: to == null, tied: to == null ? w.slice() : [], pts: Object.assign({}, P.pts), left: st.left };
  if (st.decided) { P.over = true; P.win = st.win; P.early = !P.ziel && P.played < P.games; P.last.final = true; }
  return P.last;
}
// Spiel verwerfen (Abbruch): zählt nicht, vergibt nichts, die Spielnummer wird wieder frei
function cancel(P) { if (P.cur && !P.cur.done) { P.cur.done = true; P.cur.cancel = true; P.round = P.played; } }
function rank(P) {
  const rk = P.order.map(id => ({ id, pts: P.pts[id] || 0, wins: P.wins[id] || 0 })).sort((a, b) => b.pts - a.pts || P.order.indexOf(a.id) - P.order.indexOf(b.id));
  rk.forEach((x, i) => { x.place = i && x.pts === rk[i - 1].pts ? rk[i - 1].place : i + 1; });
  return rk;
}
// Revanche: gleiche Spieler und Spielanzahl, Stand 0, der Nächste in der Reihenfolge beginnt
function rematch(P, ids) {
  const nxt = P.order.length > 1 ? P.order[1] : P.order[0], s = Math.max(0, ids.indexOf(nxt));
  return create(ids, { start: s, games: P.games, ziel: P.ziel });
}
// Sicht für die Clients (alles öffentlich)
function view(P, ok) {
  const st = status(P), nextNo = P.cur && !P.cur.done ? P.cur.no : P.played + 1;
  return { id: P.id, typ: P.typ, n: P.n, games: P.games, ziel: P.ziel, order: P.order, pts: P.pts, wins: P.wins, round: P.round, played: P.played,
    next: { no: nextNo, w: wOf(P, nextNo), extra: !P.ziel && nextNo > P.games }, left: st.left, max: P.ziel ? null : sum(1, P.games), starter: P.over ? null : starter(P, ok),
    cur: P.cur && { no: P.cur.no, w: P.cur.w, mode: P.cur.mode, done: P.cur.done }, last: P.last, over: P.over, win: P.win, early: P.early, rk: rank(P) };
}
module.exports = { GAMES, DEF, weight, sum, typ, create, rest, starter, seats, open, status, close, cancel, rank, rematch, view };
