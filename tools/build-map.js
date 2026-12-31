// Erzeugt public/vendor/world.json für den Globus und kopiert die Kartenbibliotheken.
// Quellen: world-atlas (Natural Earth 1:50 Mio., Public Domain), d3-geo/d3-array/topojson-client (ISC).
// Aufruf (nach build-lists.js): node tools/build-map.js <countries.json> <pfad/zu/node_modules>
const fs = require('fs'), path = require('path');
const [, , CPATH, NM] = process.argv;
if (!CPATH || !NM) { console.error('Aufruf: node tools/build-map.js countries.json node_modules'); process.exit(1); }
const RAW = JSON.parse(fs.readFileSync(CPATH, 'utf8'));
const topo = JSON.parse(fs.readFileSync(path.join(NM, 'world-atlas', 'countries-50m.json'), 'utf8'));
const lists = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'lists.json'), 'utf8')).lists;
const OUT = path.join(__dirname, '..', 'public', 'vendor');
fs.mkdirSync(OUT, { recursive: true });

// Deutsche Namen der Spiel-Staaten (aus den Listen, damit sie mit dem Spiel übereinstimmen)
const NAME = {};
for (const L of lists) for (const it of L.items) if (/^[A-Z]{3}$/.test(it.key)) NAME[it.key] = it.name;
const STATES = new Set(Object.keys(NAME));
const byNum = {}; RAW.forEach(c => { if (c.ccn3) byNum[c.ccn3] = c; });

// Integrale Landesteile, die Natural Earth getrennt führt -> gehören zum Staat
const PART_OF = { '248': 'FIN' /* Åland */, Somaliland: 'SOM', 'N. Cyprus': 'CYP' };
let sel = 0, other = 0;
for (const g of topo.objects.countries.geometries) {
  const c = byNum[g.id];
  let key = c && STATES.has(c.cca3) ? c.cca3 : (PART_OF[g.id] || PART_OF[g.properties.name] || null);
  if (key) { g.id = key; g.properties = { n: NAME[key], s: 1 }; sel++; }
  else {
    const de = c && c.translations && c.translations.deu ? c.translations.deu.common : g.properties.name;
    g.id = 'x' + other++; g.properties = { n: de, s: 0 };
  }
}
// Kleine Staaten bekommen zusätzlich einen Klickpunkt (Fläche < 3.000 km² laut UN oder ohne Geometrie)
const SRC = require('./sources.js');
const area = {}; SRC.UN_AREA.replace(/\n/g, '').split(';').forEach(p => { const [n, a] = p.split('|'); area[n] = +a; });
const hasGeo = new Set(topo.objects.countries.geometries.filter(g => g.properties.s).map(g => g.id));
const markers = [];
for (const c of RAW) {
  if (!STATES.has(c.cca3)) continue;
  const a = area[c.name.common] ?? area[c.name.official];
  const small = (a !== undefined && a < 3000) || ['VAT', 'MCO', 'SMR', 'LIE', 'TUV', 'NRU', 'MHL', 'FSM', 'PLW', 'KIR'].includes(c.cca3);
  if (small || !hasGeo.has(c.cca3)) markers.push({ k: c.cca3, n: NAME[c.cca3], lat: +c.latlng[0].toFixed(2), lon: +c.latlng[1].toFixed(2) });
}
// Hauptstadt-Koordinaten, wo der Ländermittelpunkt im Meer liegt (Inselstaaten mit weit verstreuten Inseln)
const FIX = { KIR: [1.33, 172.98], MHL: [7.09, 171.38], FSM: [6.92, 158.16], TUV: [-8.52, 179.2], MDV: [4.18, 73.51], SYC: [-4.62, 55.45] };
for (const m of markers) if (FIX[m.k]) [m.lat, m.lon] = FIX[m.k];
const missing = [...STATES].filter(k => !hasGeo.has(k) && !markers.some(m => m.k === k));
if (missing.length) throw new Error('Staaten ohne Geometrie und ohne Punkt: ' + missing.join(', '));
topo.markers = markers;
fs.writeFileSync(path.join(OUT, 'world.json'), JSON.stringify(topo));
for (const [pkg, file] of [['d3-array', 'dist/d3-array.min.js'], ['d3-geo', 'dist/d3-geo.min.js'], ['topojson-client', 'dist/topojson-client.min.js']])
  fs.copyFileSync(path.join(NM, pkg, file), path.join(OUT, path.basename(file)));
fs.writeFileSync(path.join(OUT, 'LIZENZEN.txt'), 'Kartendaten: Natural Earth (Public Domain) über world-atlas (ISC).\nBibliotheken: d3-array, d3-geo (ISC, Mike Bostock), topojson-client (ISC, Mike Bostock).\n');
console.log(`world.json: ${sel} auswählbare Flächen, ${other} nicht auswählbare Gebiete, ${markers.length} Klickpunkte für Kleinstaaten`);
