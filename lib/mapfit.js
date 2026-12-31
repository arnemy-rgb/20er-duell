// Entscheidet für jede Liste, ob sie sich sinnvoll auf dem Globus spielen lässt.
// Geprüft wird nacheinander (die erste nicht erfüllte Regel liefert die Begründung):
//  1. Eindeutigkeit: Jeder Eintrag ist ein Staat mit eigener Fläche oder Klickpunkt auf dem Globus.
//  2. Merkmal nicht ablesbar: Das gesuchte Kriterium darf auf dem Globus nicht direkt sichtbar sein
//     (Lage am Meer, Insellage, Größe, Grenzen, Anfangsbuchstaben über die Namensanzeige).
//  3. Keine geschlossene Region: Im Schnitt dürfen weniger als 80 % der Nachbarn eines Eintrags
//     ebenfalls zur Liste gehören. Sonst genügt es, die Region zu kennen und alles anzuklicken
//     (Staaten Afrikas: 95 %; NATO: 67 %, Euro: 59 %).
//  4. Spielbarkeit: höchstens 50 Einträge.
//  5. Räumliche Genauigkeit: höchstens die Hälfte der Einträge kleiner als 20.000 km²
//     (sonst überwiegend winzige, dicht liegende Ziele, z. B. die kleinsten Staaten der Welt).
// Nachbarn = Staaten mit gemeinsamer Landgrenze, bei weniger als vier ergänzt um die nächstgelegenen Staaten.
const LIMIT = { n: 50, region: 0.8, small: 0.5, smallKm2: 20000 };
const VISIBLE = {
  binnen: 'Ob ein Staat am Meer liegt, ist auf dem Globus direkt zu sehen.',
  kueste: 'Ob ein Staat am Meer liegt, ist auf dem Globus direkt zu sehen.',
  ohnegrenze: 'Inselstaaten sind auf dem Globus direkt zu erkennen.',
  nachbarn: 'Die Grenzen lassen sich auf dem Globus direkt abzählen.',
  mittelmeer: 'Die Lage am Mittelmeer ist auf dem Globus direkt zu sehen.',
  aequator: 'Der Verlauf des Äquators ist auf dem Globus direkt zu sehen.',
  ozean_atlantik: 'An welchem Ozean ein Staat liegt, ist auf dem Globus direkt zu sehen.',
  ozean_pazifik: 'An welchem Ozean ein Staat liegt, ist auf dem Globus direkt zu sehen.',
  ozean_indik: 'An welchem Ozean ein Staat liegt, ist auf dem Globus direkt zu sehen.',
  kuestenlinie: 'Die Länge der Küsten ist auf dem Globus direkt abzuschätzen.'
};
const VISIBLE_CAT = { 'Fläche': 'Die Größe der Staaten ist auf dem Globus direkt zu sehen.' };

function create(states) {
  const K = Object.keys(states), rad = x => x * Math.PI / 180;
  const dist = (a, b) => { const p = rad(states[a].lat), q = rad(states[b].lat), dl = rad(states[b].lon - states[a].lon);
    return 6371 * Math.acos(Math.min(1, Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(dl))); };
  const NB = {};
  for (const k of K) {
    const n = new Set(states[k].b);
    for (const x of K.filter(x => x !== k && !n.has(x)).sort((a, b) => dist(k, a) - dist(k, b))) { if (n.size >= 4) break; n.add(x); }
    NB[k] = [...n];
  }
  return function evaluate(L) {
    // bewertet wird die im Spiel gesuchte Auswahl (bei vollständigen Ranglisten die Top N)
    const scope = L.top ? L.items.filter(i => i.rank <= L.top) : L.items, keys = scope.map(i => i.key);
    const m = { n: scope.length, region: null, small: null };
    const res = (ok, why) => ({ ok, why, m });
    if (L.map === false && L.mapWhy) return res(false, L.mapWhy);
    if (!keys.every(k => states[k])) return res(false, 'Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar.');
    if (L.map === false) return res(false, 'Nicht alle Einträge lassen sich auf dem Globus eindeutig als Staat auswählen.');
    if (/^buchstabe_/.test(L.id)) return res(false, 'Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten.');
    if (VISIBLE[L.id]) return res(false, VISIBLE[L.id]);
    if (VISIBLE_CAT[L.cat]) return res(false, VISIBLE_CAT[L.cat]);
    const set = new Set(keys);
    m.region = +(keys.reduce((s, k) => s + NB[k].filter(x => set.has(x)).length / NB[k].length, 0) / keys.length).toFixed(2);
    m.small = +(keys.filter(k => states[k].a < LIMIT.smallKm2).length / keys.length).toFixed(2);
    if (m.region >= LIMIT.region) return res(false, `Die gesuchten Staaten liegen geschlossen in einer Region (${Math.round(m.region * 100)} % der Nachbarn gehören dazu) – wer die Region kennt, kann einfach alles anklicken.`);
    if (m.n > LIMIT.n) return res(false, `Mit ${m.n} Einträgen wäre das Anklicken zu mühsam (höchstens ${LIMIT.n}).`);
    if (m.small > LIMIT.small) return res(false, `${Math.round(m.small * 100)} % der Einträge sind Kleinststaaten unter 20.000 km² – auf dem Globus zu ungenau.`);
    return res(true, null);
  };
}
module.exports = { create, LIMIT };
