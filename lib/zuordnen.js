// „Zuordnen“: anspruchsvolle Ranglisten mit vollständiger Auswahlliste.
// Gespielt werden die ersten N Plätze einer Rangliste (Top 10/20/30). Alle Spieler sehen dieselbe Frage (die Liste) und
// dieselbe vollständige Auswahlliste mit allen N Einträgen (alphabetisch). Je Runde werden PER Plätze abgefragt (gemischt
// über die ganze Liste, z. B. Platz 3, 8, 12, 17, 20); jeder wählt für jeden Platz einen Eintrag aus der Liste.
// Ein Eintrag passt nur auf einen Platz: wählt man ihn erneut, wandert er. Nach jeder Runde werden die abgefragten Plätze
// aufgelöst; diese Einträge sind ab dann in der Auswahlliste als vergeben markiert (Platz bekannt) und nicht mehr wählbar.
// Je richtig zugeordnetem Platz +1. Sonderregel Gleichstand: Einträge mit demselben Platz (gleicher Wert, bei manchen Listen
// auch praktisch gleicher Wert – das legt die Liste fest, siehe tools/build-lists-3.js) bilden eine Gruppe; sie werden in
// derselben Runde abgefragt (z. B. „Platz 4–8“) und zählen dort in beliebiger Reihenfolge. Listen mit Gruppen über PER
// Einträgen sind für „Zuordnen“ nicht geeignet (enough). Runde vorbei, wenn alle „Fertig“ gedrückt haben (nur mit
// allen Plätzen belegt) oder die Zeit abläuft. Am Ende gewinnen die meisten Punkte, bei Gleichstand die kürzere Gesamtzeit,
// sonst Unentschieden.
const crypto = require('crypto');
const SCALE = +(process.env.D20_RANK_SCALE || process.env.D20_FLAG_SCALE) || 1;
const T = { PLACE: 60000, REVEAL: 15000, INTRO: 1500 };
const PER = 5, SIZES = [10, 20, 30], MIN = 10;
const tok = () => crypto.randomBytes(6).toString('hex');

// Spielumfang: die ersten n Einträge nach Rang; ein Gleichstand an der Grenze fällt gemeinsam heraus
function scope(L, n) {
  const s = L.items.slice().sort((a, b) => a.rank - b.rank);
  if (!n || s.length <= n) return s;
  const cut = s[n].rank, sc = s.filter(i => i.rank < cut);
  return sc.length >= MIN ? sc : s.slice(0, n);
}
const maxTie = items => { const n = {}; items.forEach(it => { n[it.rank] = (n[it.rank] || 0) + 1; }); return Math.max(0, ...Object.values(n)); };
const enough = items => items.length >= MIN && maxTie(items) <= PER;

function create({ bcast, onFinish, rnd = Math.random }) {
  const ms = x => Math.round(x * SCALE);
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const timer = (r, K, t, fn) => { clearTimeout(K.tm); K.tm = setTimeout(() => { if (r.K === K && !K.over) fn(); }, t); };
  const stop = r => { if (r.K) clearTimeout(r.K.tm); };
  const online = r => r.pl.filter(p => p.on).map(p => p.id);

  // Runden planen: Ränge (Gleichstände als Gruppe) zufällig, aber gleichmäßig auf Runden zu höchstens PER Plätzen verteilen
  // (große Gruppen zuerst, dann jeweils in die erste Runde mit Platz; Reihenfolge der Runden zufällig)
  function plan(opts) {
    const groups = {}; opts.forEach((o, i) => { (groups[o.grp] = groups[o.grp] || []).push(i); });
    const gs = shuf(Object.values(groups)).sort((a, b) => b.length - a.length), bins = [];
    for (let k = 0; k < Math.ceil(opts.length / PER); k++) bins.push([]);
    for (const g of gs) {
      const room = shuf(bins.filter(b => b.length + g.length <= PER)).sort((a, b) => a.length - b.length)[0];
      if (room) room.push(...g); else bins.push(g.slice());
    }
    return shuf(bins.filter(b => b.length)).map(rd => rd.sort((a, b) => opts[a].rank - opts[b].rank));
  }
  function newGame(r, L, items) {
    stop(r);
    const byRank = items.map(it => ({ name: it.name, rank: it.rank, v: it.v ?? null, key: it.key })).sort((a, b) => a.rank - b.rank);
    // Gruppen gleichauf: gleicher Platz; Anzeige als Bereich (z. B. fünf Einträge auf Platz 4 = „Platz 4–8“)
    const cnt = {}; byRank.forEach(o => { cnt[o.rank] = (cnt[o.rank] || 0) + 1; });
    byRank.forEach(o => { o.grp = o.rank; o.span = [o.rank, o.rank + cnt[o.rank] - 1]; });
    const opts = byRank.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    // Zeit je Runde aus den Raumeinstellungen (S.zzt in Sekunden, 0 = ohne Zeitlimit: die Runde endet, wenn alle abgegeben haben)
    const zt = r.S && r.S.zzt != null ? r.S.zzt * 1000 : T.PLACE;
    const K = r.K = { id: tok(), L, opts, plan: plan(opts), solved: {}, round: 0, per: PER, pts: {}, time: {}, last: null, over: false, t0: Date.now(), tm: null, cur: null, place: zt };
    K.rounds = K.plan.length;
    r.pl.forEach(p => { K.pts[p.id] = 0; K.time[p.id] = 0; });
    r.G = null; r.T = null; r.V = null; r.F = null; r.C = null; r.A = null; r.phase = 'rank';
    bcast(r);
    timer(r, K, ms(T.INTRO), () => nextRound(r));
  }
  function nextRound(r) {
    const K = r.K;
    if (K.round >= K.rounds) return finish(r);
    const ask = K.plan[K.round]; K.round++;
    const now = Date.now(), asg = {};
    r.pl.forEach(p => { asg[p.id] = ask.map(() => null); });
    // Plätze: Rang; die Lösung je Platz sind alle Einträge mit diesem Rang
    K.cur = { n: K.round, slots: ask.map(i => ({ rank: K.opts[i].rank, grp: K.opts[i].grp, span: K.opts[i].span, sol: i })), ph: 'place', t0: now, dl: K.place ? now + ms(K.place) : 0, asg, done: {}, ready: new Set(), res: null };
    if (K.place) timer(r, K, ms(K.place), () => reveal(r)); else clearTimeout(K.tm);
    bcast(r);
  }
  // Eintrag (Index in der Auswahlliste) auf einen Platz legen; liegt er schon woanders, wandert er (der andere Platz bekommt
  // den bisherigen Eintrag dieses Platzes); item null = Platz leeren. Aufgelöste Einträge sind nicht mehr wählbar.
  function put(r, p, slot, item) {
    const K = r.K, c = K && K.cur; if (!c || K.over || c.ph !== 'place' || c.done[p.id] != null) return;
    slot = Number(slot); if (!Number.isInteger(slot) || slot < 0 || slot >= c.slots.length) return;
    const a = c.asg[p.id] || (c.asg[p.id] = c.slots.map(() => null));
    if (item === null) { a[slot] = null; return bcast(r); }
    item = Number(item); if (!Number.isInteger(item) || item < 0 || item >= K.opts.length || K.solved[item] != null) return;
    const from = a.indexOf(item), prev = a[slot];
    if (from >= 0) a[from] = prev;
    a[slot] = item;
    bcast(r);
  }
  function done(r, p) {
    const K = r.K, c = K && K.cur; if (!c || K.over || c.ph !== 'place' || c.done[p.id] != null) return;
    const a = c.asg[p.id]; if (!a || a.some(x => x == null)) return;
    c.done[p.id] = Date.now() - c.t0;
    if (online(r).every(id => c.done[id] != null)) return reveal(r);
    bcast(r);
  }
  function reveal(r) {
    const K = r.K, c = K.cur; if (c.ph !== 'place') return;
    c.ph = 'reveal'; c.dl = Date.now() + ms(T.REVEAL);
    const res = {};
    for (const p of r.pl) {
      const a = c.asg[p.id] || [], slots = c.slots.map((s, i) => a[i] == null ? null : K.opts[a[i]].grp === s.grp);
      const ok = slots.filter(x => x === true).length;
      K.pts[p.id] += ok;
      const t = c.done[p.id] != null ? c.done[p.id] : K.place ? ms(K.place) : Date.now() - c.t0; K.time[p.id] += t;
      res[p.id] = { slots, ok, picks: a.map(i => i == null ? null : K.opts[i].name), t: c.done[p.id] ?? null };
    }
    c.res = res;
    c.slots.forEach(s => { K.solved[s.sol] = s.rank; });
    K.last = { n: c.n, sol: c.slots.map(s => ({ rank: s.rank, name: K.opts[s.sol].name })) };
    timer(r, K, ms(T.REVEAL), () => nextRound(r));
    bcast(r);
  }
  function ready(r, p) {
    const K = r.K, c = K && K.cur; if (!c || K.over || c.ph !== 'reveal') return;
    c.ready.add(p.id);
    if (online(r).every(id => c.ready.has(id))) nextRound(r); else bcast(r);
  }
  function recheck(r) {
    const K = r.K, c = K && K.cur; if (!c || K.over || r.phase !== 'rank') return false;
    const on = online(r); if (!on.length) return false;
    if (c.ph === 'place' && Object.keys(c.done).length && on.every(id => c.done[id] != null)) { reveal(r); return true; }
    if (c.ph === 'reveal' && c.ready.size && on.every(id => c.ready.has(id))) { nextRound(r); return true; }
    return false;
  }
  function finish(r) {
    const K = r.K; if (K.over) return; K.over = true; clearTimeout(K.tm);
    const cmp = (a, b) => b.pts - a.pts || a.time - b.time;
    const rk = r.pl.map(p => ({ id: p.id, pts: K.pts[p.id] || 0, time: K.time[p.id] || 0 })).sort(cmp);
    rk.forEach((x, i) => { x.place = i && cmp(x, rk[i - 1]) === 0 ? rk[i - 1].place : i + 1; });
    const win = rk.filter(x => cmp(x, rk[0]) === 0).map(x => x.id);
    const tb = rk.length > 1 && rk[0].pts === rk[1].pts ? (win.length > 1 ? 'none' : 'time') : null;
    K.res = { rk, win, draw: win.length > 1, tb, dur: Math.round((Date.now() - K.t0) / 1000), rounds: K.round, max: K.opts.length };
    r.phase = 'result';
    onFinish(r, K);
    bcast(r);
  }
  function handle(r, p, m) {
    const K = r.K; if (!K || r.phase !== 'rank') return false;
    if (m.t === 'kput') { put(r, p, m.slot, m.item == null ? null : m.item); return true; }
    if (m.t === 'kdone') { done(r, p); return true; }
    if (m.t === 'ready') { ready(r, p); return true; }
    return false;
  }
  // Sicht eines Spielers: Auswahlliste (Namen; aufgelöste mit Platz), abgefragte Plätze, eigene Zuordnung, von den anderen nur
  // der Fortschritt. Lösung und Werte erst in der Auflösung.
  function view(r, pid) {
    const K = r.K; if (!K) return null;
    const c = K.cur, now = Date.now(), L = K.L;
    const v = { id: K.id, list: { n: L.n, u: L.u || '', sort: L.sort || null, src: L.src || '', y: L.y || '' }, rounds: K.rounds, per: K.per, n: K.opts.length, pts: K.pts, over: K.over, res: K.over ? K.res : null,
      opts: K.opts.map((o, i) => K.solved[i] != null ? { n: o.name, r: o.rank, v: o.v } : { n: o.name }) };
    if (!c) return Object.assign(v, { intro: true });
    const rev = c.ph === 'reveal';
    v.cur = { n: c.n, ph: c.ph, rem: rev || K.place ? Math.max(0, c.dl - now) : null, tot: rev ? ms(T.REVEAL) : K.place ? ms(K.place) : null, slots: c.slots.map(s => s.rank),
      span: c.slots.map(s => s.span[0] === s.span[1] ? null : s.span),
      mine: c.asg[pid] || c.slots.map(() => null), done: Object.keys(c.done).map(Number), myDone: c.done[pid] != null,
      prog: Object.fromEntries(Object.entries(c.asg).map(([k, a]) => [k, a.filter(x => x != null).length])), ready: [...c.ready] };
    if (rev) v.cur.res = { sol: c.slots.map(s => ({ name: K.opts[s.sol].name, rank: s.rank, v: K.opts[s.sol].v })), mine: c.res[pid] || null,
      all: Object.fromEntries(Object.entries(c.res).map(([k, x]) => [k, { ok: x.ok, t: x.t }])) };
    if (K.over && K.last) v.last = K.last;
    return v;
  }
  return { newGame, handle, view, stop, recheck, T, PER, SCALE };
}
module.exports = { create, scope, enough, maxTie, T, PER, SIZES, MIN };
