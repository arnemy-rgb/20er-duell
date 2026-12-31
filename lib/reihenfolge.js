// „Reihenfolge“: Aufgaben aus Ranglisten für das Einordnen-Spiel (lib/einordnen.js).
// Eine Aufgabe = die vollständige Top N einer zufällig gewählten Rangliste (Standard Top 20). Ein zufälliger Eintrag
// daraus ist die Referenz und steht schon in der Reihenfolge; die übrigen N − 1 werden abwechselnd eingeordnet.
// Sortierung nach dem Platz der Rangliste (oben = Platz 1). Eindeutigkeit:
//  - Einträge mit geteiltem Platz (gleicher Wert) und Werte, die weniger als 0,5 % auseinanderliegen, gelten in beiden
//    Reihenfolgen als richtig (steht auch so in der Listenbeschreibung)
//  - Listen mit mehr als 4 fast gleichen Nachbarwerten (unter 1 %) werden nicht angeboten (z. B. Lebenserwartung)
//  - höchstens 2 zusätzliche Einträge durch geteilte Plätze am Ende der Top N
const SIZES = [10, 15, 20], DEF = 20, NEAR = 0.005, CLOSE = 0.01, MAXCLOSE = 4;
const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9);
const far = (a, b, g) => rel(a, b) >= g;
// Einträge der Top N mit Zahlenwert, nach Platz
function top(L, n) {
  if (!L || L.type !== 'rank') return [];
  return L.items.filter(i => i.rank <= (n || DEF) && typeof i.v === 'number').sort((a, b) => a.rank - b.rank);
}
// Kandidaten (Kompatibilität): alle Einträge mit Zahlenwert
const cands = L => top(L, 1e9);
const closeCount = it => { let k = 0; for (let i = 1; i < it.length; i++) if (it[i].rank !== it[i - 1].rank && rel(it[i].v, it[i - 1].v) < CLOSE) k++; return k; };
function whyNot(L, n) {
  n = n || DEF;
  if (!L || L.type !== 'rank') return '„Reihenfolge“ gibt es nur für Ranglisten.';
  const it = top(L, n);
  if (it.length < n) return 'Die Liste hat keine vollständige Top ' + n + ' mit Werten.';
  if (it.length > n + 2) return 'Zu viele geteilte Plätze in der Top ' + n + '.';
  if (closeCount(it) > MAXCLOSE) return 'Zu viele fast gleiche Werte in der Top ' + n + ' – keine faire Reihenfolge.';
  return null;
}
const enough = (L, n) => !whyNot(L, n);
const maxN = L => SIZES.filter(n => enough(L, n)).pop() || 0;
// Aufgabe: Top N der Liste, Referenz zufällig daraus
function task(L, n, rnd = Math.random) {
  n = n || DEF;
  if (!enough(L, n)) return null;
  const it = top(L, n), shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ref = it[Math.floor(rnd() * it.length)], vr = {};
  it.forEach(i => { if (vr[i.rank] == null) vr[i.rank] = i.v; });
  const item = x => ({ key: x.key, n: x.name, v: x.v, o: x.rank });
  const S = L.sort || {};
  return {
    mode: 'Reihenfolge', ref: item(ref), items: shuf(it.filter(x => x !== ref)).map(item),
    unit: L.u || '', top: S.dir === 'asc' ? 'kleinerer Wert' : 'größerer Wert', bot: S.dir === 'asc' ? 'größerer Wert' : 'kleinerer Wert',
    tie: (a, b) => a === b || rel(vr[a], vr[b]) < NEAR, // gleicher Platz oder fast gleicher Wert: beide Reihenfolgen richtig
    list: { id: L.id, n: L.n, u: L.u || '', d: L.d, cat: L.cat, sort: L.sort || null, src: L.src || '', y: L.y || '', top: n }
  };
}
module.exports = { SIZES, DEF, NEAR, CLOSE, MAXCLOSE, top, cands, closeCount, maxN, enough, whyNot, task, far };
