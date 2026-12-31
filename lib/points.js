// Punkte je Eintrag nach Schwierigkeit: 1 (leicht), 2 (mittel), 3 (schwer).
// Schwierigkeit d (0 = leicht, 1 = schwer):
//  - Ranglisten: Platzierung (Platz 1 = 0, letzter Platz = 1). Gibt es eine Bekanntheit, zählt die
//    Platzierung zu 70 %, die Bekanntheit innerhalb der Liste zu 30 %.
//  - Mengenlisten: 1 − Bekanntheit innerhalb der Liste.
//  - Bekanntheit eines Staats: Mittel der Perzentile von Einwohnerzahl, Fläche und Wirtschaftsleistung
//    unter allen Staaten. Hauptstädte erben die Bekanntheit ihres Staats; US-Bundesstaaten nutzen den
//    höheren Wert aus Einwohnerzahl und Fläche, Kantone die Einwohnerzahl.
// Danach wird nach d sortiert und gedrittelt: leichtes Drittel 1 Punkt, mittleres 2, schweres 3.
// Gleich schwere Einträge bekommen immer dieselbe Punktzahl. Ohne jede Angabe gibt es 2 Punkte je Eintrag.
const US_POP = { alabama: 5.02, alaska: 0.73, arizona: 7.15, arkansas: 3.01, kalifornien: 39.54, colorado: 5.77, connecticut: 3.61, delaware: 0.99, florida: 21.54,
  georgia: 10.71, hawaii: 1.46, idaho: 1.84, illinois: 12.81, indiana: 6.79, iowa: 3.19, kansas: 2.94, kentucky: 4.51, louisiana: 4.66, maine: 1.36, maryland: 6.18,
  massachusetts: 7.03, michigan: 10.08, minnesota: 5.71, mississippi: 2.96, missouri: 6.15, montana: 1.08, nebraska: 1.96, nevada: 3.1, newhampshire: 1.38,
  newjersey: 9.29, newmexico: 2.12, newyork: 20.2, northcarolina: 10.44, northdakota: 0.78, ohio: 11.8, oklahoma: 3.96, oregon: 4.24, pennsylvania: 13.0,
  rhodeisland: 1.1, southcarolina: 5.12, southdakota: 0.89, tennessee: 6.91, texas: 29.15, utah: 3.27, vermont: 0.64, virginia: 8.63, washington: 7.71,
  westvirginia: 1.79, wisconsin: 5.89, wyoming: 0.58 }; // US Census 2020, Mio.
const CH_POP = { zurich: 1605, bern: 1063, luzern: 424, uri: 37, schwyz: 165, obwalden: 39, nidwalden: 44, glarus: 41, zug: 131, freiburg: 334, solothurn: 283,
  baselstadt: 196, basellandschaft: 294, schaffhausen: 85, appenzellausserrhoden: 56, appenzellinnerrhoden: 16, stgallen: 519, graubunden: 203, aargau: 712,
  thurgau: 289, tessin: 357, waadt: 834, wallis: 357, neunburg: 177, genf: 515, jura: 74 }; // BFS 2023, Tsd.

const pctl = vals => { // Wert -> Anteil der kleineren Werte (0…1)
  const s = vals.slice().sort((a, b) => a - b);
  return v => { let lo = 0, hi = s.length; while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < v) lo = m + 1; else hi = m; } return s.length > 1 ? lo / (s.length - 1) : 0.5; };
};
function create(states, extra = {}) {
  const K = Object.keys(states);
  // US-Bundesstaaten: bekannter Wert = Maximum aus Einwohner- und Flächen-Perzentil (Alaska ist groß, Kalifornien bevölkerungsreich)
  const usA = extra.usArea || {}, uK = Object.keys(US_POP), fuP = pctl(uK.map(k => US_POP[k])), fuA = pctl(uK.map(k => usA[k] || 0));
  const US = Object.fromEntries(uK.map(k => [k, Math.max(fuP(US_POP[k]), fuA(usA[k] || 0))]));
  const fP = pctl(K.map(k => states[k].p || 0)), fA = pctl(K.map(k => states[k].a)), G = K.filter(k => states[k].g), fG = pctl(G.map(k => states[k].g));
  const STATE = {};
  for (const k of K) { const s = states[k], parts = [fP(s.p || 0), fA(s.a)]; if (s.g) parts.push(fG(s.g)); STATE[k] = parts.reduce((a, b) => a + b, 0) / parts.length; }
  const prom = key => {
    if (STATE[key] != null) return STATE[key];
    let m = /^cap:([A-Z]{3})$/.exec(key); if (m && STATE[m[1]] != null) return STATE[m[1]];
    m = /^us(?:cap)?:(?:.*:)?([a-z]+)$/.exec(key); if (m && US[m[1]] != null) return US[m[1]];
    m = /^ch:([a-z]+)$/.exec(key); if (m && CH_POP[m[1]] != null) return CH_POP[m[1]];
    return null;
  };
  // Punkte für eine beliebige Auswahl einer Liste (z. B. Top 30 in „Aufzählen“, Top 20 in „Reihenfolge“).
  // Gedrittelt wird immer innerhalb der gespielten Auswahl.
  function compute(L, items) {
    const n = items.length, out = new Map();
    if (items.every(it => [1, 2, 3].includes(it.ptFix))) { items.forEach(it => out.set(it.key, it.ptFix)); return { map: out, how: L.pts || 'fest' }; }
    let raw = items.map(it => prom(it.key));
    const known = raw.filter(v => v != null), hasP = known.length >= 0.8 * n;
    if (hasP && known.length < n) { const med = known.slice().sort((a, b) => a - b)[known.length >> 1]; raw = raw.map(v => v ?? med); } // einzelne Lücken (z. B. England) = Median
    const rel = hasP ? (() => { const f = pctl(raw); return raw.map(f); })() : null; // Bekanntheit innerhalb der Auswahl
    let d;
    if (L.type === 'rank') {
      const min = Math.min(...items.map(i => i.rank)), max = Math.max(...items.map(i => i.rank)), r = items.map(i => max > min ? (i.rank - min) / (max - min) : 0);
      d = hasP ? r.map((x, i) => 0.7 * x + 0.3 * (1 - rel[i])) : r;
    } else if (hasP) d = rel.map(x => 1 - x);
    else { items.forEach(it => out.set(it.key, 2)); return { map: out, how: 'einheitlich' }; }
    const order = d.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
    const first = new Map(); order.forEach(([x], pos) => { if (!first.has(x)) first.set(x, pos); });
    items.forEach((it, i) => { const pos = first.get(d[i]); out.set(it.key, pos < n / 3 ? 1 : pos < 2 * n / 3 ? 2 : 3); });
    return { map: out, how: L.type === 'rank' ? (hasP ? 'Platz und Bekanntheit' : 'Platz') : 'Bekanntheit' };
  }
  function assign(L) { // Punkte über die ganze Liste (Anzeige, Tests); im Spiel zählt compute() für die gespielte Auswahl
    if (L.items.every(it => [1, 2, 3].includes(it.pt))) { L.items.forEach(it => { it.ptFix = it.pt; }); return; }
    const r = compute(L, L.items); L.items.forEach(it => { it.pt = r.map.get(it.key); }); L.pts = r.how;
  }
  return { assign, compute, prom: STATE };
}
module.exports = { create };
