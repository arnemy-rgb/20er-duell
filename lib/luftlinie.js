// „Luftlinie“: Aufgaben aus Städtepaaren für das Einordnen-Spiel (lib/einordnen.js).
// Eine Aufgabe = eine Referenzverbindung (z. B. Rom – Paris) und PER = 12 weitere Städtepaare, die die Spieler abwechselnd
// nach ihrer Luftlinienentfernung einordnen (größere Entfernung oben). Während des Spiels sind nur die Städtepaare zu
// sehen, keine Entfernungen, Länder oder Karten; die Entfernungen erscheinen erst in der Auflösung.
// Entfernung = geodätische Entfernung auf dem WGS84-Ellipsoid zwischen den Stadtkoordinaten (lib/geo.js, ungerundet
// geprüft, in der Auflösung auf ganze Kilometer gerundet).
// Fairness: Mindestabstand zwischen allen 13 Entfernungen einer Aufgabe (MIN_GAP), keine doppelten Paare, jede Stadt
// höchstens zweimal je Aufgabe, keine Wiederholung von Paaren der letzten Runden, Paare auf beiden Seiten der Referenz.
// Sonderregel Gleichstand: praktisch gleiche Entfernungen (TIE) gelten in beiden Reihenfolgen als richtig – durch den
// Mindestabstand kommen sie in einer Aufgabe aber gar nicht erst vor.
const PER = 12;
const MIN_KM = 300, REF_MIN = 1000, REF_MAX = 9000;
// Referenzverbindungen nur zwischen besonders bekannten Städten (Hauptstädte und Weltstädte)
const STAR = ['berlin', 'paris', 'london', 'rom', 'madrid', 'wien', 'moskau', 'istanbul', 'athen', 'lissabon', 'amsterdam', 'stockholm',
  'newyork', 'losangeles', 'washington', 'chicago', 'toronto', 'mexiko', 'rio', 'buenosaires', 'lima', 'bogota',
  'tokio', 'peking', 'shanghai', 'seoul', 'hongkong', 'bangkok', 'singapur', 'hanoi', 'mumbai', 'delhi', 'dubai', 'jerusalem', 'teheran',
  'kairo', 'nairobi', 'lagos', 'kapstadt', 'johannesburg', 'marrakesch', 'sydney', 'melbourne', 'auckland'];
// Mindestabstand zweier Entfernungen in derselben Aufgabe: 250 km bzw. 7 % der größeren
const MIN_GAP = (a, b) => Math.max(250, 0.07 * Math.max(a, b));
// praktisch gleich: weniger als 10 km bzw. 0,5 % Unterschied
const TIE = (a, b) => Math.abs(a - b) < Math.max(10, 0.005 * Math.max(a, b));
const RECENT = 150; // so viele zuletzt gespielte Paare werden in den nächsten Runden nicht wiederholt

function create({ GEO, rnd = Math.random }) {
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const one = a => a[Math.floor(rnd() * a.length)];
  const ALL = GEO.cities.map(c => c.id), REG = {};
  GEO.cities.forEach(c => { (REG[c.region] = REG[c.region] || []).push(c.id); });
  const STARS = STAR.filter(id => GEO.byId[id]);
  // Zufallspaar: zur Hälfte innerhalb derselben Region (kürzere, vertraute Strecken), sonst beliebig
  const randPair = pool => {
    const c = pool || ALL, a = one(c), reg = !pool && rnd() < 0.5 ? REG[GEO.byId[a].region] : c;
    let b; do { b = one(reg); } while (b === a); return { a, b, d: GEO.km(a, b) };
  };
  const far = (d, ds) => ds.every(x => Math.abs(x - d) >= MIN_GAP(x, d));

  // Rohaufgabe: Referenz + PER Paare; avoid = Paar-Schlüssel, die nicht vorkommen dürfen
  function raw(avoid = new Set(), per = PER) {
    for (let attempt = 0; attempt < 300; attempt++) {
      let ref = null;
      for (let i = 0; i < 2000 && !ref; i++) { const p = randPair(STARS); if (p.d >= REF_MIN && p.d <= REF_MAX && !avoid.has(GEO.key(p.a, p.b))) ref = p; }
      if (!ref) continue;
      // wie viele Paare kürzer als die Referenz sind, richtet sich nach ihrer Länge (mindestens eins auf jeder Seite)
      const nShort = Math.min(per - 1, Math.max(1, Math.round(per * (ref.d - MIN_KM) / 11000) + Math.floor(rnd() * 3) - 1));
      const want = { s: nShort, l: per - nShort }, got = [], ds = [ref.d], use = { [ref.a]: 1, [ref.b]: 1 }, keys = new Set([GEO.key(ref.a, ref.b)]);
      for (let i = 0; i < 8000 && got.length < per; i++) {
        const p = randPair(), k = GEO.key(p.a, p.b), side = p.d < ref.d ? 's' : 'l';
        if (p.d < MIN_KM || keys.has(k) || avoid.has(k) || !want[side] || (use[p.a] || 0) >= 2 || (use[p.b] || 0) >= 2 || !far(p.d, ds)) continue;
        got.push(p); ds.push(p.d); keys.add(k); want[side]--; use[p.a] = (use[p.a] || 0) + 1; use[p.b] = (use[p.b] || 0) + 1;
      }
      if (got.length === per) return { ref, pairs: shuf(got) };
    }
    return null;
  }
  const city = id => { const c = GEO.byId[id]; return { n: c.name, l: c.country }; };
  const item = p => ({ key: GEO.key(p.a, p.b), n: GEO.byId[p.a].name + ' – ' + GEO.byId[p.b].name, a: city(p.a), b: city(p.b), v: Math.round(p.d), o: -p.d }); // o: größere Entfernung oben
  // Aufgabe für die Einordnen-Runde; avoid = zuletzt gespielte Paare (werden nicht wiederholt, notfalls doch)
  function task(avoid = new Set()) {
    const t = raw(avoid) || raw();
    if (!t) return null;
    return { mode: 'Luftlinie', ref: item(t.ref), items: t.pairs.map(item), unit: 'km', top: 'größere Distanz', bot: 'kleinere Distanz', tie: (a, b) => TIE(-a, -b), list: null };
  }
  return { raw, task, item };
}
module.exports = { create, PER, MIN_GAP, TIE, MIN_KM, REF_MIN, REF_MAX, STAR, RECENT };
