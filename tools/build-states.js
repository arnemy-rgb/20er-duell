// Erzeugt data/states.json: Grunddaten aller Spiel-Staaten für Kartentauglichkeit und Punktewertung.
// Quellen: mledoze/countries (Lage, Landgrenzen), UN Demographic Yearbook 2022 (Fläche, tools/sources.js),
// Our World in Data (Bevölkerung, BIP; letzter verfügbarer Wert bis 2024).
// Aufruf: node tools/build-states.js <countries.json> <owid-co2-data.csv>
const fs = require('fs'), path = require('path');
const [, , CPATH, OPATH] = process.argv;
if (!CPATH || !OPATH) { console.error('Aufruf: node tools/build-states.js countries.json owid-co2-data.csv'); process.exit(1); }
const RAW = JSON.parse(fs.readFileSync(CPATH, 'utf8'));
const SRC = require('./sources.js');
const lists = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'lists.json'), 'utf8')).lists;
const W = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'vendor', 'world.json'), 'utf8'));

const NAME = {};
for (const L of lists) for (const it of L.items) if (/^[A-Z]{3}$/.test(it.key) && !NAME[it.key]) NAME[it.key] = it.name.replace(/ \(auch:.*\)$/, '');
const un = {}; SRC.UN_AREA.replace(/\n/g, '').split(';').forEach(p => { const [n, a] = p.split('|'); un[n] = +a; });
const last = {}; // iso -> {p, g}
const lines = fs.readFileSync(OPATH, 'utf8').split('\n'), head = lines[0].split(',');
const iY = head.indexOf('year'), iI = head.indexOf('iso_code'), iP = head.indexOf('population'), iG = head.indexOf('gdp'), iC = head.indexOf('co2'), iCP = head.indexOf('co2_per_capita');
for (const ln of lines.slice(1)) {
  const f = ln.split(','); if (!f[iI] || +f[iY] > 2024) continue;
  const o = last[f[iI]] = last[f[iI]] || {};
  if (f[iP]) o.p = +f[iP];
  if (f[iG]) o.g = +f[iG];
  if (+f[iY] === 2024) { if (f[iC]) o.c = +f[iC]; if (f[iCP]) o.cp = +f[iCP]; } // CO₂ 2024 (Global Carbon Budget via OWID)
}
const marker = new Set(W.markers.map(m => m.k));
const out = {};
for (const c of RAW) {
  const k = c.cca3; if (!NAME[k]) continue;
  const a = un[c.name.common] ?? un[c.name.official] ?? c.area;
  out[k] = { n: NAME[k], a: +(+a).toFixed(2), lat: +c.latlng[0].toFixed(2), lon: +c.latlng[1].toFixed(2), b: (c.borders || []).filter(x => NAME[x]),
    p: last[k] && last[k].p || null, g: last[k] && last[k].g || null, c: last[k] && last[k].c != null ? last[k].c : null, cp: last[k] && last[k].cp != null ? last[k].cp : null, m: marker.has(k) ? 1 : 0,
    // Kontinent für den Flaggen-Zuordnungsmodus: Amerika getrennt in Süd- und Nordamerika (inkl. Mittelamerika/Karibik)
    ct: c.region === 'Americas' ? (c.subregion === 'South America' ? 'SA' : 'NA') : ({ Africa: 'AF', Asia: 'AS', Europe: 'EU', Oceania: 'OC' })[c.region] || 'XX', cc2: c.cca2.toLowerCase() };
}
const miss = Object.keys(NAME).filter(k => !out[k]);
if (miss.length) throw new Error('Keine Daten für ' + miss.join(', '));
fs.writeFileSync(path.join(__dirname, '..', 'data', 'states.json'), JSON.stringify(out));
console.log(`states.json: ${Object.keys(out).length} Staaten, ohne Bevölkerung: ${Object.keys(out).filter(k => !out[k].p).join(', ') || '–'}, ohne BIP: ${Object.keys(out).filter(k => !out[k].g).length}`);
