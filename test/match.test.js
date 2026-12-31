// Umfangreicher Test der Antworterkennung.  node test/match.test.js
const path = require('path');
const { load } = require('../lib/lists.js');
const { match, norm } = require('../lib/match.js');
const D = load(path.join(__dirname, '..', 'data'));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; if (fail <= 60) console.log('FAIL', m); } };
const res = (l, input) => { const m = match(input, D.byId[l].items, D.global); return m && m.item ? m.item.name : null; };

// ---------- 1. Handverlesene Fälle: [Liste, Eingabe, erwartet (Anfang des Namens) oder null] ----------
const CASES = [
  // England / Vereinigtes Königreich
  ['wm2026', 'England', 'England'], ['wm2026', 'england', 'England'], ['wm2026', 'Englnd', 'England'], ['wm2026', 'Schottland', 'Schottland'], ['wm2026', 'Scotland', 'Schottland'],
  ['nato', 'England', 'Vereinigtes'], ['nato', 'UK', 'Vereinigtes'], ['nato', 'United Kingdom', 'Vereinigtes'], ['nato', 'Großbritannien', 'Vereinigtes'], ['nato', 'Grossbritannien', 'Vereinigtes'],
  ['europa', 'England', 'Vereinigtes'], ['europa', 'Great Britain', 'Vereinigtes'], ['linksverkehr', 'England', 'Vereinigtes'], ['monarchie', 'Britain', 'Vereinigtes'],
  ['wm2026', 'Großbritannien', null], ['wm2026', 'UK', null],
  // Artikel, Saint/Sankt, &/und
  ['europa', 'die Schweiz', 'Schweiz'], ['europa', 'Die Niederlande', 'Niederlande'], ['nordamerika', 'The Bahamas', 'Bahamas'], ['nordamerika', 'Bahamas', 'Bahamas'],
  ['nordamerika', 'Saint Lucia', 'St. Lucia'], ['nordamerika', 'St Lucia', 'St. Lucia'], ['nordamerika', 'Sankt Lucia', 'St. Lucia'], ['nordamerika', 'St. Kitts and Nevis', 'St. Kitts'],
  ['nordamerika', 'Trinidad & Tobago', 'Trinidad'], ['nordamerika', 'Trinidad und Tobago', 'Trinidad'], ['nordamerika', 'Antigua & Barbuda', 'Antigua'],
  // Umlaute, Akzente, Bindestriche, Leerzeichen, Groß/klein
  ['europa', 'Oesterreich', 'Österreich'], ['europa', 'ÖSTERREICH', 'Österreich'], ['europa', 'osterreich', 'Österreich'], ['afrika', 'Cote d Ivoire', 'Elfenbeinküste'], ['afrika', "Côte d'Ivoire", 'Elfenbeinküste'],
  ['afrika', 'Elfenbeinkueste', 'Elfenbeinküste'], ['hauptstaedte', 'Bogota', 'Bogotá'], ['hauptstaedte', 'Brasilia', 'Brasília'], ['hauptstaedte', 'Reykjavik', 'Reykjavík'], ['hauptstaedte', 'Port-au-Prince', 'Port-au-Prince'],
  ['hauptstaedte', 'Port au Prince', 'Port-au-Prince'], ['hauptstaedte', 'portauprince', 'Port-au-Prince'], ['afrika', 'Guinea Bissau', 'Guinea-Bissau'], ['asien', 'Osttimor', 'Osttimor'], ['asien', 'Timor Leste', 'Osttimor'],
  // Internationale Namen und Kurzformen
  ['bevoelkerung', 'USA', 'Vereinigte Staaten'], ['bevoelkerung', 'Amerika', 'Vereinigte Staaten'], ['bevoelkerung', 'United States', 'Vereinigte Staaten'], ['europa', 'Holland', 'Niederlande'],
  ['europa', 'Tschechei', 'Tschechien'], ['europa', 'Czechia', 'Tschechien'], ['europa', 'Weißrussland', 'Belarus'], ['europa', 'Moldawien', 'Moldau'], ['asien', 'Burma', 'Myanmar'], ['asien', 'VAE', 'Vereinigte Arabische'],
  ['afrika', 'Swasiland', 'Eswatini'], ['afrika', 'Kapverden', 'Kap Verde'], ['afrika', 'DRC', 'DR Kongo'], ['afrika', 'Kongo-Kinshasa', 'DR Kongo'], ['afrika', 'Kongo Brazzaville', 'Republik Kongo'],
  ['asien', 'Südkorea', 'Südkorea'], ['asien', 'South Korea', 'Südkorea'], ['asien', 'Nordkorea', 'Nordkorea'], ['hauptstaedte', 'Kiew', 'Kyjiw'], ['hauptstaedte', 'Peking', 'Peking'], ['hauptstaedte', 'Beijing', 'Peking'],
  ['hauptstaedte', 'Den Haag', 'Amsterdam'], ['hauptstaedte', 'Mbabane', 'Mbabane'], ['hauptstaedte', 'Lobamba', 'Mbabane'], ['hauptstaedte', 'Malabo', 'Ciudad de la Paz'], ['hauptstaedte', 'La Paz', 'Sucre'],
  ['hauptstaedte', 'Kapstadt', 'Pretoria'], ['hauptstaedte', 'Washington', 'Washington'], ['hauptstaedte', 'Jakarta', 'Jakarta'], ['inseln', 'Greenland', 'Grönland'], ['usstaaten', 'California', 'Kalifornien'],
  // Typische Tippfehler
  ['hauptstaedte', 'Bangkokk', 'Bangkok'], ['hauptstaedte', 'Bangkock', 'Bangkok'], ['hauptstaedte', 'Kualalumpur', 'Kuala Lumpur'], ['suedamerika', 'Brazill', 'Brasilien'], ['suedamerika', 'Argentinan', 'Argentinien'],
  ['suedamerika', 'Kolumbien', 'Kolumbien'], ['suedamerika', 'Columbien', 'Kolumbien'], ['suedamerika', 'Venezuala', 'Venezuela'], ['asien', 'Philipinen', 'Philippinen'], ['asien', 'Phillipinen', 'Philippinen'],
  ['asien', 'Kirgistan', 'Kirgisistan'], ['asien', 'Usbekistan', 'Usbekistan'], ['asien', 'Afganistan', 'Afghanistan'], ['asien', 'Kasachstahn', 'Kasachstan'], ['europa', 'Lichtenstein', 'Liechtenstein'],
  ['europa', 'Luxenburg', 'Luxemburg'], ['europa', 'Portugall', 'Portugal'], ['europa', 'Griechenlant', 'Griechenland'], ['europa', 'Rumänein', 'Rumänien'], ['europa', 'Slowakai', 'Slowakei'],
  ['afrika', 'Mosambique', 'Mosambik'], ['afrika', 'Madagaskar', 'Madagaskar'], ['afrika', 'Madagascar', 'Madagaskar'], ['afrika', 'Simbabwe', 'Simbabwe'], ['afrika', 'Zimbabwe', 'Simbabwe'],
  ['afrika', 'Tansanja', 'Tansania'], ['afrika', 'Äthopien', 'Äthiopien'], ['afrika', 'Nigerai', 'Nigeria'], ['afrika', 'Nigerr', 'Niger'], ['achttausender', 'Mount Everst', 'Mount Everest'],
  ['achttausender', 'Kanchenjunga', 'Kangchendzönga'], ['usstaaten', 'Kalifornein', 'Kalifornien'], ['usstaaten', 'Pensylvania', 'Pennsylvania'], ['usstaaten', 'Massachusetts', 'Massachusetts'], ['inseln', 'Kubba', 'Kuba'],
  // Bewusst falsche bzw. verwechselbare Eingaben
  ['afrika', 'Kongo', null], ['afrika', 'Congo', null], ['ozeanien', 'Austria', null], ['ozeanien', 'Österreich', null], ['europa', 'Austrailia', null], ['europa', 'Australien', null],
  ['asien', 'Irna', null], ['europa', 'Slovekia', null], ['europa', 'xyz', null], ['europa', '', null], ['europa', '   ', null], ['afrika', 'Guyana', null], ['suedamerika', 'Guinea', null],
  ['afrika', 'Gambia', 'Gambia'], ['afrika', 'Sambia', 'Sambia'], ['afrika', 'Gambai', 'Gambia'], ['europa', 'Schweden', 'Schweden'], ['europa', 'Schweiz', 'Schweiz'], ['europa', 'Schwiez', 'Schweiz'],
  ['europa', 'Island', 'Island'], ['europa', 'Irland', 'Irland'], ['asien', 'Indien', 'Indien'], ['asien', 'Indonesien', 'Indonesien'], ['afrika', 'Mali', 'Mali'], ['afrika', 'Malawi', 'Malawi'],
  ['nordamerika', 'Dominica', 'Dominica'], ['nordamerika', 'Dominikanische Republik', 'Dominikanische'], ['euro', 'Schweiz', null], ['euro', 'Dänemark', null], ['nato', 'Österreich', null],
  ['nato', 'Irland', null], ['sowjet', 'Polen', null], ['mittelmeer', 'Portugal', null], ['binnen', 'Bolivien', 'Bolivien'], ['binnen', 'Peru', null], ['afrika', 'Paris', null], ['hauptstaedte', 'Sydney', null],
  ['hauptstaedte', 'Istanbul', null], ['hauptstaedte', 'Zürich', null], ['hauptstaedte', 'Ankara', 'Ankara'], ['hauptstaedte', 'Ankra', null], ['hauptstaedte', 'Ankarra', 'Ankara'], ['nato', 'US', 'Vereinigte Staaten'], ['europa', 'Serbien', 'Serbien'], ['europa', 'Sibirien', null],
  // Neue Listen (November 2026)
  ['us50', 'Georgia', 'Georgia'], ['asien', 'Georgia', 'Georgien'], ['europa', 'Georgia', null], ['us50', 'Washington', 'Washington'], ['us50', 'Kalifornien', 'Kalifornien'],
  ['us50', 'Westvirginia', 'West Virginia'], ['us50', 'Puerto Rico', null], ['us_hauptstaedte', 'St. Paul', 'Saint Paul'], ['us_hauptstaedte', 'Saint Paul', 'Saint Paul'],
  ['us_hauptstaedte', 'Sacramneto', 'Sacramento'], ['us_hauptstaedte', 'Los Angeles', null], ['us_hauptstaedte', 'Columbia', 'Columbia'], ['us_hauptstaedte', 'Columbus', 'Columbus'],
  ['kantone', 'Genf', 'Genf'], ['kantone', 'Genève', 'Genf'], ['kantone', 'Genua', null], ['kantone', 'Tessin', 'Tessin'], ['kantone', 'Ticino', 'Tessin'],
  ['kantone', 'Grischun', 'Graubünden'], ['kantone', 'Basel-Land', 'Basel-Landschaft'], ['kantone', 'Baselland', 'Basel-Landschaft'], ['kantone', 'Kanton Zürich', 'Zürich'],
  ['kantone', 'Appenzel Innerrhoden', 'Appenzell Innerrhoden'], ['europa', 'Schwiez', 'Schweiz'], ['europa', 'Schwyz', null],
  ['weltmeister', 'England', 'England'], ['weltmeister', 'UK', 'England'], ['weltmeister', 'Niederlande', null], ['weltmeister', 'Spanien', 'Spanien'], ['weltmeister', 'Norwegen', 'Norwegen'],
  ['wm_gastgeber', 'Südkorea', 'Südkorea'], ['wm_gastgeber', 'Kanada', 'Kanada'], ['olympia_gastgeber', 'Sowjetunion', null], ['olympia_gastgeber', 'Russland', 'Russland'],
  ['buchstabe_s', 'Schweden', 'Schweden'], ['buchstabe_s', 'Österreich', null], ['buchstabe_a', 'Ägypten', 'Ägypten'], ['eu', 'Schweiz', null], ['eu', 'Bulgarien', 'Bulgarien'],
  ['schengen', 'Schweiz', 'Schweiz'], ['schengen', 'Irland', null], ['aequator', 'Malediven', null], ['aequator', 'Ecuador', 'Ecuador'], ['opec', 'Angola', null], ['opec', 'Vereinigte Arabische Emirate', null], ['g20', 'Spanien', null],
  ['afrika', 'Libyen', 'Libyen'], ['afrika', 'Liberia', 'Liberia'], ['afrika', 'Libanon', null], ['asien', 'Oman', 'Oman'], ['asien', 'Omen', null], ['asien', 'Jemen', 'Jemen'],
  // Erweiterung November 2026
  ['ballungsraeume', 'Bombay', 'Mumbai'], ['ballungsraeume', 'Beijing', 'Peking'], ['ballungsraeume', 'Kanton', 'Guangzhou'], ['ballungsraeume', 'Saigon', 'Ho-Chi-Minh-Stadt'], ['ballungsraeume', 'Delhi', 'Neu-Delhi'],
  ['ballungsraeume', 'Kalkuta', 'Kalkutta'], ['ballungsraeume', 'Madras', 'Chennai'], ['ballungsraeume', 'Bangalore', 'Bengaluru'], ['ballungsraeume', 'Berlin', null], ['ballungsraeume', 'Tokyo', 'Tokio'], ['ballungsraeume', 'Mexico City', 'Mexiko-Stadt'],
  ['cl_finalisten', 'Bayern', 'FC Bayern München'], ['cl_finalisten', 'Barca', 'FC Barcelona'], ['cl_finalisten', 'Juve', 'Juventus Turin'], ['cl_finalisten', 'BVB', 'Borussia Dortmund'],
  ['cl_finalisten', 'Gladbach', 'Borussia Mönchengladbach'], ['cl_finalisten', 'Manchester', null], ['cl_finalisten', 'Schalke', null], ['cl_finalisten', 'Monaco', 'AS Monaco'], ['cl_finalisten', 'Man City', 'Manchester City'],
  ['cl_finalisten', 'Atletico', 'Atlético Madrid'], ['cl_finalisten', 'Real', 'Real Madrid'], ['cl_finalisten', 'Ajax Amsterdm', 'Ajax Amsterdam'],
  ['flagge_zweifarbig', 'Japan', 'Japan'], ['flagge_zweifarbig', 'Libanon', null], ['flagge_zweifarbig', 'Malta', null], ['flagge_gelb', 'Indien', null], ['flagge_gelb', 'Deutschland', 'Deutschland'],
  ['flagge_rot', 'Katar', 'Katar'], ['flagge_gruen', 'Irland', 'Irland'], ['flagge_blau', 'Spanien', null],
  ['ozean_atlantik', 'Italien', null], ['ozean_atlantik', 'Deutschland', 'Deutschland'], ['ozean_indik', 'Saudi-Arabien', null], ['ozean_indik', 'Oman', 'Oman'], ['ozean_pazifik', 'Kolumbien', 'Kolumbien'],
  ['vulkane', 'Island', 'Island'], ['vulkane', 'Kanada', null], ['vulkane', 'Ruanda', 'Ruanda'], ['tourismus', 'Frankreich', 'Frankreich'], ['goldreserven', 'Libanon', 'Libanon'],
  ['erdoel', 'Venezuela', 'Venezuela'], ['erdgas', 'Katar', 'Katar'], ['hdi', 'Island', 'Island'], ['lebenserwartung', 'Monaco', 'Monaco'], ['kuestenlinie', 'Kanada', 'Kanada'], ['flughaefen', 'Brasilien', 'Brasilien']
];
for (const [l, input, exp] of CASES) {
  const got = res(l, input);
  ok(exp === null ? got === null : got && got.startsWith(exp), `Fall ${l} „${input}“ → ${got} (erwartet ${exp})`);
}

// ---------- 2. Jeder Eintrag über Name und alle Aliase ----------
let alias = 0;
for (const L of D.lists) for (const it of L.items) for (const a of new Set([it.name.replace(/ \(auch:.*\)$/, ''), ...it.al])) {
  if (!norm(a)) continue; alias++;
  const m = match(a, L.items, D.global);
  ok(m && m.item && m.item.key === it.key, `Alias ${L.id}: „${a}“ → ${m && m.item ? m.item.name : null} (erwartet ${it.name})`);
}

// ---------- 3. Erzeugte Tippfehler: nie ein falscher Eintrag, lange Namen meist erkannt ----------
const typos = w => {
  const out = [], s = w;
  for (let i = 1; i < s.length - 1; i++) {
    if (/[a-zäöü]/i.test(s[i]) && /[a-zäöü]/i.test(s[i + 1])) out.push(s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2)); // Dreher
    out.push(s.slice(0, i) + s.slice(i + 1)); // fehlender Buchstabe
    out.push(s.slice(0, i) + s[i] + s.slice(i)); // doppelter Buchstabe
  }
  return out;
};
let tTot = 0, tHit = 0, tWrong = 0;
for (const L of D.lists) {
 const real = new Set(L.items.flatMap(o => o.al.concat(o.name).map(norm)));
 for (const it of L.items) {
  const nm = it.name.replace(/ \(auch:.*\)$/, '');
  if (norm(nm).length < 8) continue;
  for (const t of typos(nm)) {
    if (real.has(norm(t))) continue; // zufällig ein echter Name
    tTot++;
    const m = match(t, L.items, D.global);
    if (m && m.item) { if (m.item.key === it.key) tHit++; else { tWrong++; ok(false, `Tippfehler „${t}“ in ${L.id} → ${m.item.name} statt ${it.name}`); } }
  }
 }
}
ok(tWrong === 0, 'Kein Tippfehler darf einem falschen Eintrag zugeordnet werden');
ok(tHit / tTot > 0.9, `Erkennungsquote Tippfehler bei Namen ab 8 Buchstaben: ${(100 * tHit / tTot).toFixed(1)} %`);

// ---------- 4. Andere reale Orte werden nie als Eintrag gewertet ----------
let other = 0;
const allNames = Object.entries(require('../data/lists.json').dict);
for (const L of D.lists) {
  const keys = new Set(L.items.map(i => i.key)), own = new Set(L.items.flatMap(i => i.al.concat(i.name).map(norm)));
  for (const [key, names] of allNames) {
    if (keys.has(key)) continue;
    for (const nmx of names.slice(0, 3)) {
      if (!norm(nmx) || own.has(norm(nmx))) continue; // gleichnamig (z. B. Insel Kuba / Staat Kuba)
      other++;
      const m = match(nmx, L.items, D.global);
      ok(!(m && m.item), `Fremder Ort „${nmx}“ in ${L.id} als ${m && m.item && m.item.name} gewertet`);
    }
  }
}

// ---------- 5. Gleiche Eingabe -> gleiche Bewertung in allen Listen mit diesem Eintrag ----------
const where = {};
for (const L of D.lists) for (const it of L.items) (where[it.key] = where[it.key] || []).push(L);
let cons = 0;
for (const [key, Ls] of Object.entries(where)) {
  if (Ls.length < 2) continue;
  const it0 = Ls[0].items.find(i => i.key === key);
  const inputs = [...it0.al.slice(0, 4), ...typos(it0.name).slice(0, 12)];
  for (const inp of inputs) {
    const r = Ls.map(L => { const m = match(inp, L.items, D.global); return m && m.item ? (m.item.key === key ? 'self' : 'other:' + m.item.key) : 'none'; });
    cons++;
    ok(new Set(r).size === 1, `Uneinheitlich: „${inp}“ (${it0.name}) → ${Ls.map((L, i) => L.id + '=' + r[i]).join(', ')}`);
  }
}

console.log(`\n${CASES.length} Handfälle, ${alias} Aliase, ${tTot} erzeugte Tippfehler (${tHit} erkannt, ${tWrong} falsch zugeordnet), ${other} fremde Orte, ${cons} Konsistenzprüfungen`);
console.log(fail ? fail + ' FEHLER von ' + n + ' Prüfungen' : 'ALLES OK (' + n + ' Prüfungen)');
process.exit(fail ? 1 : 0);
