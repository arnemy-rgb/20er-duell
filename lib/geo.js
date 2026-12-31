// Städte und Luftlinienentfernungen für „Luftlinie“.
// Koordinaten: data/cities.json (GeoNames-Ortspunkt je Stadt, siehe tools/build-cities.js).
// Entfernung: geodätische Linie auf dem WGS84-Ellipsoid (Karney-Algorithmus, geographiclib-geodesic) – die kürzeste
// Verbindung über die Erdoberfläche, keine Flug- oder Straßenroute. Berechnet beim Start aus den Koordinaten (keine
// gepflegte Tabelle), immer in fester Reihenfolge der IDs: d(a, b) und d(b, a) sind exakt gleich.
// Intern ungerundet (km als Gleitkommazahl), für die Anzeige auf ganze Kilometer gerundet.
const fs = require('fs'), path = require('path');
const { Geodesic } = require('geographiclib-geodesic');
const WGS84 = Geodesic.WGS84;

function load(file) {
  file = file || path.join(__dirname, '..', 'data', 'cities.json');
  let D = { cities: [] }; try { D = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* ohne Datei kein Modus */ }
  const cities = D.cities || [], byId = Object.fromEntries(cities.map(c => [c.id, c]));
  const cache = new Map();
  const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  function km(a, b) {
    if (a === b) return 0;
    const k = key(a, b); let d = cache.get(k);
    if (d == null) {
      const [x, y] = a < b ? [byId[a], byId[b]] : [byId[b], byId[a]];
      d = WGS84.Inverse(x.lat, x.lon, y.lat, y.lon, Geodesic.DISTANCE).s12 / 1000;
      cache.set(k, d);
    }
    return d;
  }
  return { meta: D.meta || {}, cities, byId, km, key };
}
// Großkreis mit festem Erdradius (mittlerer Radius nach IUGG) – nur zur Gegenprobe in den Tests
const haversine = (a, b, R = 6371.0088) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};
// Anzeige: ganze Kilometer mit Tausenderpunkt
const fmtKm = d => Math.round(d).toLocaleString('de-DE') + ' km';
module.exports = { load, haversine, fmtKm };
