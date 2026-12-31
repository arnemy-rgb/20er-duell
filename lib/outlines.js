// Länderumrisse (data/outlines.json, gebaut mit tools/build-outlines.js) und Zeichenreihenfolge einer Runde.
// Ein Umriss besteht aus Ringen (Außengrenzen, Inseln, Löcher wie Lesotho in Südafrika) in einem 1000er-Rahmen.
// seq(): zufälliger Startpunkt auf dem Hauptgebiet (gleichverteilt entlang des Umrisses), zufällige Richtung; danach jeweils der nächstgelegene
// noch fehlende Ring, begonnen am nächstgelegenen Punkt. Ergebnis: flache Punktliste [x, y, m, …] (m = 1: Stift absetzen)
// und die kumulierte Strichlänge je Punkt – der Zeichenfortschritt ist ein Anteil an der Gesamtlänge.
const fs = require('fs'), path = require('path');
// Die 50 bekanntesten Staaten für „Länderumrisse“: große, international präsente und gut erkennbare Länder aller
// Kontinente (Europa 15, Asien 14, Afrika 9, Amerika 10, Ozeanien 2); keine Kleinst- oder Inselkleinstaaten.
const TOP50 = ['DEU', 'FRA', 'ITA', 'ESP', 'PRT', 'GBR', 'IRL', 'ISL', 'NOR', 'SWE', 'FIN', 'POL', 'UKR', 'GRC', 'CHE',
  'RUS', 'CHN', 'JPN', 'IND', 'IDN', 'TUR', 'IRN', 'SAU', 'KOR', 'THA', 'VNM', 'PHL', 'MNG', 'PAK',
  'EGY', 'ZAF', 'NGA', 'MAR', 'KEN', 'MDG', 'ETH', 'DZA', 'COD',
  'USA', 'CAN', 'MEX', 'BRA', 'ARG', 'CHL', 'PER', 'COL', 'CUB', 'VEN',
  'AUS', 'NZL'];

function load(file) {
  file = file || path.join(__dirname, '..', 'data', 'outlines.json');
  let D = { c: {} }; try { D = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* ohne Datei kein Modus */ }
  const C = D.c || {};
  const has = k => !!(C[k] && C[k].r && C[k].r.length);
  function seq(k, rnd = Math.random) {
    const o = C[k];
    const rings = o.r.map(a => { const pts = []; for (let i = 1; i < a.length; i += 2) pts.push([a[i], a[i + 1]]); let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { h: a[0], pts, len }; });
    const out = []; const todo = rings.slice();
    const emit = (rg, start, dir) => {
      const n = rg.pts.length, closed = n > 2 && rg.pts[0][0] === rg.pts[n - 1][0] && rg.pts[0][1] === rg.pts[n - 1][1];
      const base = closed ? rg.pts.slice(0, -1) : rg.pts, m = base.length;
      for (let j = 0; j <= m; j++) { const q = base[((start + dir * j) % m + m) % m]; out.push(q[0], q[1], j === 0 ? 1 : 0); }
    };
    // Start: zufälliger Punkt auf dem Hauptgebiet (größte Außenfläche), gleichverteilt entlang der Strichlänge, zufällige
    // Richtung. So beginnt die Zeichnung immer an einer anderen Stelle, aber nie auf einem Inselchen am Rand.
    const area = rg => { let a = 0; const q = rg.pts; for (let i = 1; i < q.length; i++) a += q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1]; return Math.abs(a) / 2; };
    const outer = todo.filter(x => !x.h);
    const first = (outer.length ? outer : todo).reduce((b, x) => area(x) > area(b) ? x : b);
    let at = rnd() * first.len, si = 0;
    for (let i = 1; i < first.pts.length; i++) { const d = Math.hypot(first.pts[i][0] - first.pts[i - 1][0], first.pts[i][1] - first.pts[i - 1][1]); if (at <= d) { si = i - 1; break; } at -= d; si = i; }
    todo.splice(todo.indexOf(first), 1);
    emit(first, Math.min(si, Math.max(0, first.pts.length - 2)), rnd() < 0.5 ? 1 : -1);
    while (todo.length) {
      const px = out[out.length - 3], py = out[out.length - 2];
      let best = null, bd = Infinity, bi = 0;
      for (const rg of todo) for (let i = 0; i < rg.pts.length; i++) { const d = (rg.pts[i][0] - px) ** 2 + (rg.pts[i][1] - py) ** 2; if (d < bd) { bd = d; best = rg; bi = i; } }
      todo.splice(todo.indexOf(best), 1);
      emit(best, bi, rnd() < 0.5 ? 1 : -1);
    }
    const nv = out.length / 3, cum = new Float64Array(nv);
    for (let i = 1; i < nv; i++) cum[i] = cum[i - 1] + (out[i * 3 + 2] ? 0 : Math.hypot(out[i * 3] - out[i * 3 - 3], out[i * 3 + 1] - out[i * 3 - 2]));
    return { w: o.w, h: o.h, P: out, cum, L: cum[nv - 1] || 1, nv };
  }
  // Anzahl Punkte, die man braucht, um bis zur Länge s zeichnen zu können (inklusive des Punkts danach)
  // Ende erreicht: alle Punkte (auch Punkte ohne Strichlänge am Schluss, z. B. winzige Inseln als Einzelpunkt)
  function upto(sq, s) { if (s >= sq.L) return sq.nv; let lo = 0, hi = sq.nv - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (sq.cum[mid] >= s) hi = mid; else lo = mid + 1; } return Math.min(sq.nv, lo + 1); }
  return { has, seq, upto, data: D, keys: Object.keys(C), TOP50 };
}
module.exports = { load, TOP50 };
