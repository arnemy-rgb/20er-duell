// Baut data/outlines.json für „Länderumrisse“ aus Natural Earth 1:10m (world-atlas, countries-10m.json).
// Aufruf: node tools/build-outlines.js <world-atlas/countries-10m.json> <world-countries/countries.json> <admin0-Ordner>
// world-atlas ist auf ~300 m gerastert; für Staaten unter 1.000 km² (Monaco, Tuvalu, Malediven …) nimmt das Skript daher die
// ungerasterten Natural-Earth-Daten aus dem npm-Paket admin0 (Natural Earth 1:10m v3.1, ebenfalls Public Domain).
//
// Je Staat (dieselben 194 IDs wie „Länder raten“):
//  - Grenzen nach Natural Earth (De-facto-Grenzen). Zusammengeführt werden Gebiete ohne eigene Staatlichkeit im Spiel:
//    Somaliland → Somalia, Nordzypern + UN-Pufferzone → Zypern, Baikonur → Kasachstan. Kosovo bleibt getrennt
//    (wie auf dem Globus; im Spiel „nicht zugelassen“).
//  - Darstellungslogik bei mehreren Landesteilen: Hauptgebiet = größte Fläche; weitere Teile gehören dazu, wenn sie über
//    eine Kette von Teilen mit Lücken ≤ max(500 km, ½ Radius des Hauptgebiets) erreichbar sind (Inselketten wie
//    Indonesien oder Japan bleiben vollständig, weit entfernte Gebiete wie Hawaii oder Französisch-Guayana entfallen).
//    Große Teile (≥ 5 % des Hauptgebiets) gehören bis 1.500 km Lücke dazu (Ost-Malaysia, Alaska).
//    Kleinstaaten aus lauter kleinen Inseln (Hauptinsel < 2.000 km², z. B. Kiribati, Malediven) werden vollständig gezeigt.
//  - Projektion: flächentreue Azimutalprojektion mit Mittelpunkt im Land – kaum Verzerrung, auch bei Russland oder Fidschi
//    über die Datumsgrenze hinweg. Einheitliche Größe: das Land füllt einen Rahmen von 1000 × 1000 Einheiten
//    (Seitenverhältnis bleibt erhalten, keine Abschneidung).
//  - Vereinfachung auf 0,9 Einheiten (Douglas-Peucker), Koordinaten ganzzahlig.
// Ausgabe: { meta, c: { ISO3: { w, h, r: [[h, x0, y0, x1, y1, …], …], drop: [entfernte Teile in km Entfernung] } } }  (h = 1: Loch, z. B. Lesotho in Südafrika)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const [, , WA = '/tmp/claude-0/wa/node_modules/world-atlas/countries-10m.json', WCF = '/tmp/probe/node_modules/world-countries/countries.json', A0 = '/tmp/claude-0/wa/node_modules/admin0'] = process.argv;
// d3-array, d3-geo und topojson-client aus public/vendor laden (UMD), ohne zusätzliche Abhängigkeiten
const sb = { console }; sb.window = sb; sb.self = sb; vm.createContext(sb);
for (const f of ['d3-array.min.js', 'd3-geo.min.js', 'topojson-client.min.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'public', 'vendor', f), 'utf8'), sb);
const d3 = sb.d3, topojson = sb.topojson;
const W = JSON.parse(fs.readFileSync(WA, 'utf8')), WC = JSON.parse(fs.readFileSync(WCF, 'utf8'));
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lists.json'), 'utf8')).lists;
const KEYS = [], NAME = {};
for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) for (const it of LISTS.find(l => l.id === id).items) { KEYS.push(it.key); NAME[it.key] = it.name.replace(/ \(auch:.*\)$/, ''); }
const NUM = {}; for (const c of WC) NUM[c.cca3] = c.ccn3;
const geoms = W.objects.countries.geometries;
const EXTRA = { SOM: ['Somaliland'], CYP: ['N. Cyprus', 'Cyprus U.N. Buffer Zone'], KAZ: ['Baikonur'] };
const R_EARTH = 6371;
const A0IDX = {}, small = [];
if (fs.existsSync(A0)) for (const dir of fs.readdirSync(A0)) { const dp_ = path.join(A0, dir); if (!fs.statSync(dp_).isDirectory()) continue;
  for (const f of fs.readdirSync(dp_).filter(x => x.endsWith('.geojson'))) { const d = JSON.parse(fs.readFileSync(path.join(dp_, f), 'utf8')); const ft = d.features ? d.features[0] : d; const a3 = ft.properties.ISO_A3 !== '-99' ? ft.properties.ISO_A3 : ft.properties.ADM0_A3; if (KEYS.includes(a3)) A0IDX[a3] = ft.geometry; } }
const out = { meta: { built: new Date().toISOString().slice(0, 10), source: 'Natural Earth 1:10m (world-atlas 2.0.2; Kleinstaaten unter 1.000 km²: admin0 4.0.1 = Natural Earth v3.1), Public Domain', size: 1000 }, c: {} };
const report = [];
for (const k of KEYS) {
  const gs = geoms.filter(g => g.id === NUM[k] || (EXTRA[k] || []).includes(g.properties.name));
  if (!gs.length) throw new Error('Kein Umriss für ' + k);
  let merged = topojson.merge(W, gs); // MultiPolygon
  if (d3.geoArea(merged) * R_EARTH * R_EARTH < 1000 && A0IDX[k]) { // Kleinstaat: ungerasterte Geometrie
    const g = A0IDX[k]; merged = g.type === 'Polygon' ? { type: 'MultiPolygon', coordinates: [g.coordinates] } : g; small.push(k);
  }
  let polys = merged.coordinates.map(c => ({ type: 'Polygon', coordinates: c }));
  polys.forEach(p => { p.area = d3.geoArea(p) * R_EARTH * R_EARTH; p.c = d3.geoCentroid(p); p.pts = p.coordinates[0]; });
  polys.sort((a, b) => b.area - a.area);
  const main = polys[0];
  const rMain = Math.max(...main.pts.filter((_, i) => i % 5 === 0).map(q => d3.geoDistance(main.c, q))) * R_EARTH;
  const gapS = Math.max(500, rMain / 2);
  // Abstand zweier Teile: kleinster Abstand ihrer (ausgedünnten) Randpunkte, gerechnet in einer abstandstreuen
  // Projektion um das Hauptgebiet (km); Begrenzungsrahmen sortieren aussichtslose Paare vorab aus
  const aeq = d3.geoAzimuthalEquidistant().rotate([-main.c[0], -main.c[1]]).scale(R_EARTH).translate([0, 0]);
  polys.forEach(p => {
    const lim = p.area > 5000 ? 200 : 24, s = Math.max(1, Math.floor(p.pts.length / lim));
    p.xy = p.pts.filter((_, i) => i % s === 0).map(q => aeq(q)).filter(Boolean);
    p.bb = [Math.min(...p.xy.map(q => q[0])), Math.min(...p.xy.map(q => q[1])), Math.max(...p.xy.map(q => q[0])), Math.max(...p.xy.map(q => q[1]))];
  });
  const near = (a, b) => {
    const gap = b.area >= 0.05 * main.area ? Math.max(1500, gapS) : gapS; // große Landesteile (z. B. Ost-Malaysia) auch über größere Meeresstrecken
    const dx = Math.max(0, a.bb[0] - b.bb[2], b.bb[0] - a.bb[2]), dy = Math.max(0, a.bb[1] - b.bb[3], b.bb[1] - a.bb[3]);
    if (Math.hypot(dx, dy) > gap) return false;
    for (const x of a.xy) for (const y of b.xy) if (Math.hypot(x[0] - y[0], x[1] - y[1]) <= gap) return true;
    return false;
  };
  let keep;
  if (main.area < 2000) keep = polys.slice(); // Inselstaaten aus lauter kleinen Inseln: alles zeigen
  else {
    keep = [main]; let rest = polys.slice(1); const queue = [main];
    while (queue.length) { const q = queue.shift(); const nx = []; for (const p of rest) (near(q, p) ? (keep.push(p), queue.push(p)) : nx.push(p)); rest = nx; }
    if (rest.length) report.push(`${k} ${NAME[k]}: ${rest.length} entfernte Teile weggelassen (${Math.round(rest.reduce((s, p) => s + p.area, 0)).toLocaleString('de')} km²)`);
  }
  const feat = { type: 'MultiPolygon', coordinates: keep.map(p => p.coordinates) };
  const cen = d3.geoCentroid(feat);
  const proj = d3.geoAzimuthalEqualArea().rotate([-cen[0], -cen[1]]).fitExtent([[0, 0], [1000, 1000]], feat);
  // Ringe einzeln projizieren (Außenring / Loch bleibt bekannt)
  const rings = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of keep) p.coordinates.forEach((ring, j) => {
    const pts = []; const ctx = { moveTo: (x, y) => pts.push([x, y]), lineTo: (x, y) => pts.push([x, y]), closePath() {}, arc() {} };
    d3.geoPath(proj, ctx)({ type: 'LineString', coordinates: ring });
    if (pts.length < 2) return;
    rings.push({ h: j > 0 ? 1 : 0, pts });
    for (const [x, y] of pts) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  });
  // auf den Rahmen normieren: längere Seite = 1000, kürzere zentriert
  const sc = 1000 / Math.max(maxX - minX, maxY - minY), w = Math.round((maxX - minX) * sc), h = Math.round((maxY - minY) * sc);
  const R = [];
  for (const rg of rings) {
    let pts = rg.pts.map(([x, y]) => [(x - minX) * sc, (y - minY) * sc]);
    pts = (pts.length < 50 && keep.length <= 3 ? pts : dp(pts, 0.9)).map(([x, y]) => [Math.round(x), Math.round(y)]);
    pts = pts.filter((q, i) => !i || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
    const ext = Math.max(...pts.map(q => q[0])) - Math.min(...pts.map(q => q[0])) + Math.max(...pts.map(q => q[1])) - Math.min(...pts.map(q => q[1]));
    if (rg.h && ext < 3) continue; // winzige Löcher (z. B. Vatikanstadt in Italien) wären nur ein irreführender Punkt
    R.push({ ext, a: [rg.h].concat(pts.flat()) });
  }
  // Staaten mit sehr vielen Inseln (Kanada, Norwegen …): Inselchen unter 2 Einheiten (< 1 Pixel) entfallen
  const RR = R.length > 100 ? R.filter(x => x.ext >= 2) : R;
  out.c[k] = { w, h, r: RR.map(x => x.a) };
}
function dp(pts, eps) { // Douglas-Peucker, Ring bleibt geschlossen
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = -1, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) { const [px, py] = pts[i]; const d = L ? Math.abs(dy * px - dx * py + bx * ay - by * ax) / L : Math.hypot(px - ax, py - ay); if (d > md) { md = d; mi = i; } }
    if (md > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
fs.writeFileSync(path.join(ROOT, 'data', 'outlines.json'), JSON.stringify(out));
const nPts = Object.values(out.c).reduce((s, c) => s + c.r.reduce((t, r) => t + (r.length - 1) / 2, 0), 0);
fs.writeFileSync(path.join(ROOT, 'data', 'outlines-report.txt'), report.join('\n') + '\n');
console.log(`Kleinstaaten aus admin0: ${small.join(' ')}`);
console.log(`outlines.json: ${KEYS.length} Staaten, ${nPts} Punkte, ${(fs.statSync(path.join(ROOT, 'data', 'outlines.json')).size / 1024).toFixed(0)} KB; Teile weggelassen bei ${report.length} Staaten (data/outlines-report.txt)`);
