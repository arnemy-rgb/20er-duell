// Einordnen-Spiel: gemeinsame Spielregeln für „Reihenfolge“ und „Luftlinie“ (keine Punkte – die vergibt der Server).
// Alle Spieler ordnen abwechselnd in dieselbe Reihenfolge ein. Zu Beginn steht dort nur die Referenz; alle übrigen
// Antwortmöglichkeiten stehen ungeordnet zur Auswahl. Wer am Zug ist, wählt eine Möglichkeit, wählt die Stelle (auch
// zwischen schon eingeordneten) und bestätigt; bis dahin lässt sich alles ändern (nur auf seinem Gerät).
// Der Server prüft jede Bestätigung sofort:
//  - richtig: der Eintrag bleibt an seinem Platz, der nächste verbliebene Spieler ist dran
//  - falsch, Zeit abgelaufen oder (ohne Zeitlimit) Verbindung getrennt: der Spieler scheidet aus dieser Runde aus;
//    ein falsch eingeordneter Eintrag wandert an seine richtige Stelle (rot markiert) und ist damit vergeben
//  - ist nur noch ein Spieler übrig, gewinnt er die Runde sofort (zu zweit: der erste Fehler entscheidet)
//  - sind alle Möglichkeiten eingeordnet und noch mehrere Spieler übrig: Verlängerung – eine neue Aufgabe für die
//    Verbliebenen, der Nächste in der Reihenfolge beginnt; das wiederholt sich, bis nur einer übrig ist
// Das Ausscheiden gilt nur für diese Runde. Das Ergebnis geht an onRound, nach der Auflösung folgt onDone.
// Doppelte, verspätete oder manipulierte Nachrichten ändern nichts: Es zählt nur die erste gültige Bestätigung des
// Spielers am Zug, Zug-Nummern verhindern veraltete Eingaben, nach dem Rundenende wird nichts mehr angenommen.
const crypto = require('crypto');
const SCALE = +process.env.D20_EIN_SCALE || 1; // nur für Tests: Zeiten verkürzen
const T = { PLACE: 45000, REVEAL: 12000, NEXT: 1200 };

function create({ bcast, onRound, onDone, more, isOn, rnd = Math.random }) {
  const ms = x => Math.max(1, Math.round(x * SCALE));
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const online = r => r.pl.filter(p => p.on).map(p => p.id);
  const on = (r, id) => isOn ? isOn(r)(id) : true;
  const stop = r => { if (r.E) clearTimeout(r.E.tm); };
  const timer = (r, E, t, fn) => { clearTimeout(E.tm); E.tm = setTimeout(() => { if (r.E === E) fn(); }, t); };

  // Aufgabe übernehmen: Referenz an Index 0, Möglichkeiten in zufälliger Anzeigereihenfolge
  function load(E, task) {
    E.task = task; E.all = [task.ref, ...task.items]; E.mode = task.mode;
    E.pool = shuf(task.items.map((_, i) => i + 1));
    E.chain = [0]; E.placed = new Set(); E.ok = new Set(); E.bad = {}; E.lastOk = null;
  }
  // order: Spieler in Zugreihenfolge (der erste beginnt); hide: Werte erst in der Auflösung zeigen (Luftlinie)
  // secs: Zeit je Zug in Sekunden (0 = ohne Zeitlimit; fehlt sie, gilt T.PLACE)
  function start(r, { no, order, task, secs, hide, tag }) {
    stop(r);
    const E = r.E = { id: crypto.randomBytes(6).toString('hex'), no, tag: tag || null, order: order.slice(), alive: new Set(order), out: [], ph: 'play', turn: 0,
      active: null, t0: Date.now(), dl: 0, tm: null, res: null, ready: new Set(), ext: 0, hide: !!hide, ev: null,
      place: secs == null ? T.PLACE : secs * 1000 };
    load(E, task);
    r.phase = 'reihe';
    E.active = order[0]; arm(r);
    skipGone(r) || bcast(r);
  }
  // Zug beginnen: Zeit je Zug neu (ohne Zeitlimit kein Timer)
  function arm(r) {
    const E = r.E; E.turn++;
    if (!E.place) { E.dl = 0; clearTimeout(E.tm); return; }
    const t = E.turn; E.dl = Date.now() + ms(E.place);
    timer(r, E, ms(E.place), () => { if (E.turn === t && E.ph === 'play') out(r, E.active, 'zeit'); });
  }
  // nächster verbliebener Spieler nach pid in der Zugreihenfolge
  function nextAlive(E, pid) {
    const i = E.order.indexOf(pid);
    for (let k = 1; k <= E.order.length; k++) { const id = E.order[(i + k) % E.order.length]; if (E.alive.has(id)) return id; }
    return null;
  }
  const tie = (E, a, b) => !!(E.task.tie && E.task.tie(a, b));
  const fitsAt = (E, i, pos) => {
    const o = E.all[i].o, prev = pos > 0 ? E.all[E.chain[pos - 1]].o : null, next = pos < E.chain.length ? E.all[E.chain[pos]].o : null;
    return (prev == null || prev < o || tie(E, prev, o)) && (next == null || o < next || tie(E, o, next));
  };
  const rightPos = (E, i) => { const o = E.all[i].o, k = E.chain.findIndex(j => E.all[j].o > o); return k < 0 ? E.chain.length : k; };

  function put(r, p, item, pos, turn) {
    const E = r.E; if (!E || E.ph !== 'play' || p.id !== E.active) return;
    if (turn != null && Number(turn) !== E.turn) return; // veraltete Eingabe (Zug schon vorbei)
    item = Number(item); pos = Number(pos);
    if (!Number.isInteger(item) || item < 1 || item >= E.all.length || E.placed.has(item)) return; // schon eingeordnet: Doppelklick
    if (!Number.isInteger(pos) || pos < 0 || pos > E.chain.length) return;
    if (E.dl && Date.now() > E.dl) return out(r, p.id, 'zeit');
    if (!fitsAt(E, item, pos)) {
      const at = rightPos(E, item);
      E.chain.splice(at, 0, item); E.placed.add(item); E.bad[item] = p.id;
      return out(r, p.id, 'fehler', { item, at, tried: pos, dir: pos > at ? 'oben' : 'unten' });
    }
    E.chain.splice(pos, 0, item); E.placed.add(item); E.ok.add(item); E.lastOk = item;
    E.ev = { n: (E.ev ? E.ev.n : 0) + 1, type: 'ok', pid: p.id, item };
    proceed(r, p.id);
  }
  // nach einem Zug: Runde entschieden? Alles eingeordnet (Verlängerung)? Sonst der Nächste
  function proceed(r, pid) {
    const E = r.E;
    if (E.alive.size <= 1) return end(r, E.alive.size ? [...E.alive][0] : null, E.alive.size ? 'letzter' : 'keiner');
    const nxt = nextAlive(E, pid);
    if (E.placed.size >= E.all.length - 1) { // alle eingeordnet, mehrere übrig: neue Aufgabe für die Verbliebenen
      const t = more ? more(r, E) : null;
      if (!t) return end(r, null, 'keiner');
      E.ext++; load(E, t); E.ev = { n: (E.ev ? E.ev.n : 0) + 1, type: 'ext', pid, ext: E.ext };
    }
    E.active = nxt; arm(r);
    skipGone(r) || bcast(r);
  }
  // Spieler scheidet aus dieser Runde aus
  function out(r, pid, why, bad) {
    const E = r.E; if (!E || E.ph !== 'play' || !E.alive.has(pid)) return;
    E.alive.delete(pid); E.out.push({ pid, why, item: bad ? bad.item : null, dir: bad ? bad.dir : null, left: E.alive.size });
    E.ev = { n: (E.ev ? E.ev.n : 0) + 1, type: 'out', pid, why, item: bad ? bad.item : null, dir: bad ? bad.dir : null };
    if (pid !== E.active) { // jemand, der gerade nicht dran ist (nur bei Verbindungsabbruch ohne Zeitlimit)
      if (E.alive.size <= 1) return end(r, E.alive.size ? [...E.alive][0] : null, 'letzter');
      return bcast(r);
    }
    proceed(r, pid);
  }
  // Ohne Zeitlimit kann ein getrennter Spieler am Zug die Runde nicht blockieren: er scheidet aus
  function skipGone(r) {
    const E = r.E; if (!E || E.ph !== 'play' || E.place || on(r, E.active)) return false;
    out(r, E.active, 'weg'); return true;
  }
  function end(r, win, why) {
    const E = r.E; if (!E || E.ph !== 'play') return;
    clearTimeout(E.tm);
    E.ph = 'reveal'; E.active = null;
    E.res = { win, why, last: E.ev, out: E.out.slice(), sol: E.all.map((_, i) => i).sort((a, b) => E.all[a].o - E.all[b].o), award: null, dur: Date.now() - E.t0, ext: E.ext };
    E.res.award = onRound(r, E, { win: win == null ? [] : [win] }) || null;
    E.dl = Date.now() + ms(T.REVEAL);
    if (r.phase === 'reihe') timer(r, E, ms(T.REVEAL), () => done(r));
    bcast(r);
  }
  function done(r) { const E = r.E; if (!E || E.ph !== 'reveal' || E.fin) return; E.fin = true; clearTimeout(E.tm); onDone(r, E); }
  // Auflösung überspringen: wenn alle verbundenen Spieler „Weiter“ gedrückt haben
  function ready(r, p) {
    const E = r.E; if (!E || E.ph !== 'reveal' || r.phase !== 'reihe') return;
    if (E.ready.has(p.id)) E.ready.delete(p.id); else E.ready.add(p.id);
    if (online(r).every(id => E.ready.has(id))) done(r); else bcast(r);
  }
  // nach Verbindungsänderungen: wartende Auflösung oder getrennter Spieler am Zug (ohne Zeitlimit)
  function recheck(r) {
    const E = r.E; if (!E || r.phase !== 'reihe') return false;
    if (E.ph === 'play') return skipGone(r);
    if (E.ph !== 'reveal' || !E.ready.size) return false;
    const o = online(r); if (!o.length || !o.every(id => E.ready.has(id))) return false;
    done(r); return true;
  }
  function handle(r, p, m) {
    if (!r.E || r.phase !== 'reihe') return false;
    if (m.t === 'eput') { put(r, p, m.item, m.pos, m.turn); return true; }
    if (m.t === 'eready') { ready(r, p); return true; }
    return false;
  }
  // Sicht (für alle gleich): Möglichkeiten in fester Zufallsreihenfolge. Werte: in Reihenfolge für Referenz und
  // eingeordnete Einträge, in Luftlinie (hide) erst in der Auflösung – vorher nur die Städtepaare.
  function view(r) {
    const E = r.E; if (!E) return null;
    const rev = E.ph === 'reveal', t = E.task;
    const it = (x, i) => {
      const o = { i, n: x.n };
      if (x.a) { o.a = { n: x.a.n }; o.b = { n: x.b.n }; } // nur die Städtenamen
      if (i === 0) o.ref = true;
      if (rev || (!E.hide && (i === 0 || E.placed.has(i)))) o.v = x.v;
      if (E.placed.has(i)) { o.ok = E.ok.has(i); if (E.bad[i] != null) o.by = E.bad[i]; }
      return o;
    };
    const lim = rev || E.place;
    return { id: E.id, no: E.no, tag: E.tag, mode: E.mode, order: E.order, alive: [...E.alive], out: E.out, active: E.active, turn: E.turn, ph: E.ph,
      rem: lim ? Math.max(0, E.dl - Date.now()) : null, tot: rev ? ms(T.REVEAL) : E.place ? ms(E.place) : null,
      unit: t.unit, top: t.top, bot: t.bot, list: t.list || null, n: E.all.length - 1, done: E.placed.size, ext: E.ext, hide: E.hide,
      items: E.all.map(it), pool: E.pool.filter(i => !E.placed.has(i)), chain: E.chain.slice(), last: E.lastOk || null, ev: E.ev,
      res: rev ? Object.assign({}, E.res) : null, ready: [...E.ready] };
  }
  return { start, handle, view, stop, recheck, end, out, T, SCALE };
}
module.exports = { create, T };
