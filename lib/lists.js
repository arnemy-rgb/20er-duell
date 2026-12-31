// Lädt data/lists.json und optional data/custom-lists.json (eigene Listen).
const fs = require('fs'), path = require('path');
const { createGlobal } = require('./match.js');
const ALLE_MAX = 70; // größte Mengenliste, die in „Weißt du sie alle?“ vollständig gesucht wird

function load(dir) {
  const base = JSON.parse(fs.readFileSync(path.join(dir, 'lists.json'), 'utf8'));
  const lists = base.lists, dict = base.dict;
  const cp = path.join(dir, 'custom-lists.json');
  if (fs.existsSync(cp)) {
    let custom = [];
    try { custom = JSON.parse(fs.readFileSync(cp, 'utf8')); } catch (e) { console.error('custom-lists.json ist kein gültiges JSON:', e.message); }
    for (const c of custom) {
      try { lists.push(normalizeCustom(c, lists)); } catch (e) { console.error('Eigene Liste übersprungen (' + (c && c.id) + '):', e.message); }
    }
  }
  // Kartentauglichkeit und Punkte je Eintrag (lib/mapfit.js, lib/points.js) aus data/states.json
  const sp = path.join(dir, 'states.json'), states = fs.existsSync(sp) ? JSON.parse(fs.readFileSync(sp, 'utf8')) : null;
  const fit = states && require('./mapfit.js').create(states), PT = states && require('./points.js').create(states, { usArea: Object.fromEntries((lists.find(l => l.id === 'usstaaten') || { items: [] }).items.map(i => [i.key.replace(/^us:/, ''), i.v])) });
  for (const L of lists) {
    L.count = L.items.length;
    // „Weißt du sie alle?“: gesucht werden immer alle Einträge. Mengenlisten bis ALLE_MAX Einträge sind deshalb begrenzt
    // (alle finden), größere Mengen (z. B. alle 194 Hauptstädte) sind dafür zu groß und werden nicht mehr angeboten.
    if (L.type === 'set' && !L.fixed && L.count <= ALLE_MAX) L.fixed = true;
    L.alle = !!L.fixed;
    for (const it of L.items) if (!dict[it.key]) dict[it.key] = it.al.concat(it.name);
    if (fit) { const f = fit(L); L.map = f.ok; L.mapWhy = f.why; L.mapM = f.m; } else L.map = false;
    if (PT) PT.assign(L); else L.items.forEach(it => { it.pt = it.pt || 2; });
  }
  return { lists, byId: Object.fromEntries(lists.map(l => [l.id, l])), global: createGlobal(dict), states, points: PT };
}

// Eigene Listen: einfaches Format, fehlende Felder werden ergänzt
function normalizeCustom(c, existing) {
  if (!c.id || !c.n || !Array.isArray(c.items) || !c.items.length) throw new Error('id, n und items sind Pflicht');
  if (existing.some(l => l.id === c.id)) throw new Error('ID existiert bereits');
  const type = c.type === 'rank' ? 'rank' : 'set';
  const items = c.items.map((it, i) => {
    if (!it.name) throw new Error('Eintrag ohne Name');
    if (type === 'rank' && typeof it.v !== 'number') throw new Error('Rangliste braucht Werte (v)');
    return { key: /^[A-Z]{3}$/.test(it.key || '') ? it.key : 'c:' + c.id + ':' + i, name: it.name, al: [it.name, ...(it.al || [])], v: it.v, pt: [1, 2, 3].includes(it.pt) ? it.pt : undefined };
  });
  if (type === 'rank') {
    items.sort((a, b) => c.asc ? a.v - b.v : b.v - a.v);
    items.forEach(it => it.rank = 1 + items.filter(x => c.asc ? x.v < it.v : x.v > it.v).length);
  }
  return { id: c.id, n: c.n, d: [0, 1, 2].includes(c.d) ? c.d : 1, cat: c.cat || 'Eigene Listen', type, u: c.u || '', src: c.src || 'eigene Liste', y: c.y || '', desc: c.desc || '', items,
    fixed: typeof c.fixed === 'boolean' ? c.fixed : type === 'rank' || items.length <= 50,
    map: c.map === true && items.every(it => /^[A-Z]{3}$/.test(it.key)) ? undefined : false, // Kartenmodus nur mit ISO-Schlüsseln (Feld key); Eignung prüft lib/mapfit.js
    ver: c.ver || { s: 'eigene Liste', n: 'nicht vom Spiel geprüft' } };
}

module.exports = { load, ALLE_MAX };
