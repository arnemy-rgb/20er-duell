// Prüft den Listen-Datensatz und die Antworterkennung.  node test/data.test.js
const path = require('path');
const { load } = require('../lib/lists.js');
const { norm, match } = require('../lib/match.js');
const D = load(path.join(__dirname, '..', 'data'));
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };

for (const L of D.lists) {
  ok(L.id && L.n && L.src && L.desc && [0, 1, 2].includes(L.d) && L.cat, L.id + ': Metadaten unvollständig');
  ok(L.count === L.items.length && L.count >= 10, L.id + ': Anzahl ' + L.count);
  const keys = new Set(), names = new Map();
  for (const it of L.items) {
    ok(!keys.has(it.key), L.id + ': doppelter Schlüssel ' + it.key); keys.add(it.key);
    ok(it.h === undefined && it.j === undefined, L.id + ': Tipp-/Joker-Hinweise sind entfernt (' + it.name + ')');
    for (const a of new Set(it.al.concat(it.name).map(norm).filter(Boolean))) {
      ok(!names.has(a) || names.get(a) === it.key, L.id + ': Alias „' + a + '“ mehrdeutig'); names.set(a, it.key);
    }
    // Jeder Eintrag muss über seinen Anzeigenamen erkannt werden
    const m = match(it.name.replace(/ \(auch:.*\)$/, ''), L.items, D.global);
    ok(m && m.item && m.item.key === it.key, L.id + ': Name nicht erkannt: ' + it.name);
  }
  if (L.type === 'rank') {
    for (let i = 1; i < L.items.length; i++) ok(L.items[i].rank >= L.items[i - 1].rank, L.id + ': Rangfolge');
    ok(L.items[0].rank === 1, L.id + ': Rang 1 fehlt');
  }
}

// Antworterkennung
const items = id => D.byId[id].items;
const T = [
  ['hauptstaedte', 'Bangkokk', 'Bangkok'], ['hauptstaedte', 'Bangkock', 'Bangkok'], ['hauptstaedte', 'Kualalumpur', 'Kuala Lumpur'],
  ['suedamerika', 'Brazill', 'Brasilien'], ['suedamerika', 'Argentinan', 'Argentinien'], ['europa', 'oesterreich', 'Österreich'],
  ['europa', 'Ukriane', 'Ukraine'], ['afrika', 'Elfenbeinkuste', 'Elfenbeinküste'], ['nato', 'Großbritannien', 'Vereinigtes Königreich'],
  ['wm2026', 'Curacao', 'Curaçao'], ['achttausender', 'Mount Everst', 'Mount Everest'], ['euro', 'Bulgarien', 'Bulgarien'],
  ['afrika', 'Niger', 'Niger'], ['afrika', 'DR Kongo', 'DR Kongo'], ['hauptstaedte', 'La Paz', 'Sucre'],
  ['afrika', 'Kongo', null], ['afrika', 'Nigerai', 'Nigeria'], ['afrika', 'Nigerr', 'Niger'], ['europa', 'Austrailia', null], ['ozeanien', 'Austria', null],
  ['asien', 'Irna', null], ['europa', 'Slovekia', null], ['europa', 'xyz', null], ['inseln', 'Kubba', 'Kuba']
];
for (const [l, input, exp] of T) {
  const m = match(input, items(l), D.global), got = m && m.item ? m.item.name : null;
  ok(exp === null ? got === null : got && got.startsWith(exp), 'Erkennung ' + l + ' „' + input + '“ → ' + got + ' (erwartet ' + exp + ')');
}
console.log(D.lists.length + ' Listen geprüft, ' + D.lists.reduce((s, l) => s + l.count, 0) + ' Einträge, ' + T.length + ' Erkennungsfälle');
console.log(fail ? fail + ' FEHLER' : 'ALLES OK');
process.exit(fail ? 1 : 0);
