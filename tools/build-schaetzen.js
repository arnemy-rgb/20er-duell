// Baut data/schaetzen.json aus tools/schaetz-fragen.js und prüft die Fragen dabei. Aufruf: node tools/build-schaetzen.js
// Berechnete Werte und Werte aus Projektlisten werden hier eingesetzt; im Spiel ist die Datei die einzige Quelle.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), rd = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const states = rd('states.json'), lists = require('../lib/lists.js').load(path.join(root, 'data')).byId, G = require('../lib/geo.js').load();
const err = m => { throw new Error('Schätzfragen: ' + m); };
const D = {
  round: (x, n = 0) => +(+x).toFixed(n),
  st: k => states[k] || err('Staat fehlt: ' + k),
  li(id, name) { const l = lists[id] || err('Liste fehlt: ' + id); const i = l.items.find(x => x.name === name) || err(id + ' ohne ' + name); return i.v; },
  km(a, b) { if (!G.byId[a] || !G.byId[b]) err('Stadt fehlt: ' + a + '/' + b); return Math.round(G.km(a, b)); },
  days: (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
};
// Stand schon in der Frage anzeigen: nur bei Werten, die sich laufend ändern (jüngere Statistik), nicht bei Ereignissen
const st = (k, y, p, o) => 'dw'.includes(p) && !o.j && !/^(Bauwerke|Technik)/.test(k) && /20(2[3-9]|19)/.test(y);
const PR = { r: 'berechnet', d: 'Datensatz', w: 'nachgeschlagen', n: 'abgeglichen', s: 'Richtwert' };
const Q = require('./schaetz-fragen.js').map(z => {
  const [id, k, q, v, u, e, s, y, p, o = {}] = z, val = typeof v === 'function' ? v(D) : v;
  if (!/^[a-z0-9-]+$/.test(id)) err('ID ' + id);
  if (!Number.isFinite(val) || val <= 0) err(id + ': Wert ' + val);
  if (!/\?$/.test(q) || q.length > 150) err(id + ': Frage (' + q.length + ')');
  if (!k || !s || !PR[p] || typeof u !== 'string' || typeof y !== 'string') err(id + ': Angaben unvollständig');
  if (!e || e.length > 170) err(id + ': Erklärung (' + (e || '').length + ')');
  if (/ {2}|ß{2}|\bca\./.test(q + e)) err(id + ': Schreibweise');
  return { id, k, q, v: val, u, e, s, ...(y && { y }), ...(st(k, y, p, o) && { st: y }), p, ...(o.r && { r: 1 }), ...(o.j && { j: 1 }) };
});
const uni = (f, n) => { const s = new Set(); for (const x of Q) { const t = f(x); if (s.has(t)) err(n + ' doppelt: ' + t); s.add(t); } };
uni(x => x.id, 'ID'); uni(x => x.q, 'Frage');
if (Q.length < 200) err('nur ' + Q.length + ' Fragen');
const count = f => Q.reduce((a, x) => (a[f(x)] = (a[f(x)] || 0) + 1, a), {});
const meta = { stand: '2026-12-31', n: Q.length, pruefung: { r: 'berechnet', d: 'aus Datensatz übernommen', w: 'im Web nachgeschlagen', n: 'mit Nachschlagewerk abgeglichen', s: 'gängiger Richtwert, nicht einzeln abgeglichen' } };
const file = path.join(root, 'data', 'schaetzen.json'), out = '{"meta":' + JSON.stringify(meta) + ',\n"q":[\n' + Q.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n';
if (process.argv.includes('--check')) { if (fs.readFileSync(file, 'utf8') !== out) err('data/schaetzen.json ist nicht aktuell'); } else fs.writeFileSync(file, out);
console.log(Q.length + ' Fragen', JSON.stringify(count(x => x.k)), JSON.stringify(count(x => PR[x.p])));
