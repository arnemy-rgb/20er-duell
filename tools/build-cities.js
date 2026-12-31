// Baut data/cities.json für „Luftlinie“ aus der kuratierten Liste tools/cities-src.js.
// Koordinaten: GeoNames (geonames.org, CC BY 4.0) – der Ortspunkt der Stadt (Feature-Klasse P, „populated place“), wie ihn
// GeoNames für das Stadtzentrum führt. Bezogen über das npm-Paket all-the-cities (GeoNames cities1000).
// Nachschlagen: Land (ISO-Alpha-2) + Name oder alternativer Name, bei mehreren Treffern der einwohnerstärkste Ort;
// mehrdeutige Namen sind in cities-src.js direkt mit der GeoNames-ID angegeben.
// node tools/build-cities.js <Pfad zu node_modules/all-the-cities>
const fs = require('fs'), path = require('path');
const SRC = require('./cities-src.js');
const atc = require(path.resolve(process.argv[2] || 'node_modules/all-the-cities'));
const out = [], miss = [];
for (const [id, name, country, cc, region, look] of SRC) {
  let c;
  if (typeof look === 'number') c = atc.find(x => x.cityId === look);
  else c = atc.filter(x => x.country === cc && (x.name === look || (x.altName || '').split(',').includes(look)))
    .sort((a, b) => b.population - a.population)[0];
  if (!c) { miss.push(id); continue; }
  const [lon, lat] = c.loc.coordinates;
  out.push({ id, name, country, cc, region, lat: +lat.toFixed(5), lon: +lon.toFixed(5), gid: c.cityId, gname: c.name });
}
if (miss.length) { console.error('Nicht gefunden: ' + miss.join(', ')); process.exit(1); }
const ids = new Set(out.map(c => c.id)), names = new Set(out.map(c => c.name));
if (ids.size !== out.length || names.size !== out.length) { console.error('IDs oder Namen doppelt'); process.exit(1); }
const meta = {
  built: new Date().toISOString().slice(0, 10),
  n: out.length,
  coords: 'GeoNames (geonames.org, CC BY 4.0), Ortspunkt der Stadt (Stadtzentrum laut GeoNames), über das npm-Paket all-the-cities; gid = GeoNames-ID',
  method: 'Geodätische Entfernung auf dem WGS84-Ellipsoid (Algorithmus von Karney, Bibliothek geographiclib-geodesic), berechnet beim Serverstart aus den Koordinaten; Anzeige auf ganze Kilometer gerundet, intern ungerundet'
};
fs.writeFileSync(path.join(__dirname, '..', 'data', 'cities.json'), JSON.stringify({ meta, cities: out }, null, 0).replace(/\},\{/g, '},\n{'));
const by = {}; out.forEach(c => { by[c.region] = (by[c.region] || 0) + 1; });
console.log('cities.json: ' + out.length + ' Städte', JSON.stringify(by));
