// Listen-Erweiterung November 2026: ergänzt data/lists.json um die rechercheintensiven Listen
// (Gruppe B Ranglisten, Gruppe C, Champions-League-Finalisten) und hinterlegt Flaggenfarben als Hinweisart.
// Aufruf nach tools/build-lists.js:  node tools/build-lists-2.js
// Wiederholbar: bereits ergänzte Listen und Flaggenhinweise werden vorher entfernt.
const fs = require('fs'), path = require('path');
const { norm } = require('../lib/match.js');
const SRC = require('./sources2.js');
const FILE = path.join(__dirname, '..', 'data', 'lists.json');
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const STATES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'states.json'), 'utf8'));
const NEW = new Set();
const uniq = a => [...new Set(a.filter(Boolean))];
const fmt = (x, d) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const parse = s => s.split(';').map(p => { const [k, v] = p.split('|'); return [k, +v]; });
const V = (s, n) => ({ s, n });

// ---------- Basis: Staatseinträge aus den Kontinentlisten (alle allgemeinen Hinweise) ----------
D.lists = D.lists.filter(l => !l.ext2);
for (const L of D.lists) for (const it of L.items) { it.h = it.h.filter(h => !/^flag_/.test(h.t)); }
const BASE = {};
for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) for (const it of D.lists.find(l => l.id === id).items) BASE[it.key] = it;
const COUNTRY_DE = Object.fromEntries(Object.entries(STATES).map(([k, s]) => [k, s.n])); COUNTRY_DE.TWN = 'Taiwan';
const DROP_BASE = ['vband', 'value', 'rank', 'arank'];
function stateItem(k, drop = []) {
  const b = BASE[k]; if (!b) throw new Error('Kein Basiseintrag für ' + k);
  const it = JSON.parse(JSON.stringify(b));
  it.h = it.h.filter(h => !DROP_BASE.includes(h.t) && !drop.includes(h.t));
  it.j = it.j.filter(h => !DROP_BASE.includes(h.t) && !drop.includes(h.t));
  delete it.v; delete it.rank;
  return it;
}
const r2 = x => x >= 100000 ? Math.round(x / 1000) * 1000 : x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : x >= 10 ? Math.round(x) : x >= 1 ? Math.round(x * 10) / 10 : Math.round(x * 1000) / 1000;
function valueHints(it, v, u, d, band) {
  const [a, b] = band ? band(v) : [r2(v * 0.8), r2(v * 1.25)];
  const bd = v < 1 ? 3 : v < 10 ? 1 : 0;
  if (v < 0.01) d = 4; else if (v < 1) d = Math.max(d, 3); else if (v < 10) d = Math.max(d, 1);
  it.v = v;
  it.h.push({ t: 'vband', k: 'stat', w: 1, x: 'Wert zwischen ' + fmt(a, bd) + ' und ' + fmt(b, bd) + (u ? ' ' + u : '') });
  it.j.push({ t: 'value', k: 'stat', w: 3, x: 'Wert: ' + fmt(v, d) + (u ? ' ' + u : '') });
}
const letters = name => { const L = name.replace(/[\s\-'’.,()]/g, ''); return { t: 'letters', k: 'letters', w: 3, x: 'Beginnt mit „' + L[0].toUpperCase() + '“ und hat ' + L.length + ' Buchstaben' }; };

function list(o) {
  const L = Object.assign({ type: 'set', ext2: true }, o);
  if (L.type === 'rank') rankItems(L);
  const seen = new Set();
  L.items.forEach(it => { if (seen.has(it.key)) throw new Error('Doppelt ' + it.key + ' in ' + L.id); seen.add(it.key); });
  L.count = L.items.length;
  if (L.fixed === undefined) L.fixed = L.type === 'rank' || L.count <= 50;
  for (const it of L.items) { // kein Hinweis mit dem gesuchten Namen
    const ns = uniq([it.name, ...it.al].map(norm)).filter(x => x.length >= 4);
    const bad = h => ns.some(n => norm(h.x).includes(n));
    it.h = it.h.filter(h => !bad(h)); it.j = it.j.filter(h => !bad(h));
    if (!D.dict[it.key]) D.dict[it.key] = uniq([it.name, ...it.al]);
  }
  if (D.lists.some(x => x.id === L.id)) throw new Error('ID existiert: ' + L.id);
  NEW.add(L.id); D.lists.push(L);
}
// Ränge: absteigend (asc: aufsteigend), gleiche Werte teilen sich den Platz (1, 2, 2, 4 …)
function rankItems(L) {
  const asc = !!L.asc;
  L.items.sort((a, b) => asc ? a.v - b.v : b.v - a.v);
  L.items.forEach(it => it.rank = 1 + L.items.filter(x => asc ? x.v < it.v : x.v > it.v).length);
}
function rankList(o, data, u, d, drop = [], extra) {
  list(Object.assign({ type: 'rank', u }, o, {
    items: parse(data).map(([k, v]) => { const it = stateItem(k, drop); valueHints(it, v, u, d); if (extra) extra(it, k, v); return it; })
  }));
}

// ---------- Flaggenfarben ----------
const FC = {}; SRC.FLAGS.split(';').forEach(p => { const [k, c] = p.split(':'); FC[k] = new Set(c.split('')); });
const COL = { r: 'Rot', b: 'Blau', g: 'Grün', y: 'Gelb' };
const flagHints = (k, except) => Object.entries(COL).filter(([c]) => FC[k] && FC[k].has(c) && !except.includes(c)).map(([c, n]) => ({ t: 'flag_' + c, k: 'cult', w: 2, x: 'Die Flagge enthält ' + n }));
const FLAG_RULES = 'Eine Farbe zählt, wenn sie in der Flagge oder ihrem Wappen bzw. Emblem vorkommt; winzige Details unter etwa 0,15 % der Fläche zählen nicht. Gold und Orange-Gelb zählen als Gelb, Orange (Indien, Irland, Armenien, Zypern) nicht; Weinrot (Katar, Lettland) zählt als Rot. Maßgeblich ist die Flagge für den allgemeinen Gebrauch: Wo es daneben eine Staatsflagge mit Wappen gibt, zählt die Bürgerflagge (z. B. Spanien, Österreich, Polen, Peru, Costa Rica, Bolivien, Ecuador, Venezuela, Guatemala, Haiti, Serbien, San Marino, Andorra; El Salvador mit goldenem Schriftzug). Afghanistan: Trikolore der Islamischen Republik (von der UNO weiter geführt).';
const FLAG_SRC = 'Rasterung der Flaggen aus zwei unabhängigen SVG-Sätzen (flag-icons; country-flags nach Wikimedia Commons), Abweichungen einzeln geprüft (u. a. FOTW, Wikipedia)';
const FLAG_EDGE = 'Grenzfälle: Mexiko (Gelb im Adler), Slowenien (drei goldene Sterne), Äquatorialguinea (sechs goldene Sterne), Kroatien (goldene Leoparden im Wappen), Moldau (grüner Olivenzweig), Armenien (Aprikose = Orange), Marshallinseln (Orange).';
for (const [c, nm, d] of [['r', 'Rot', 0], ['b', 'Blau', 0], ['g', 'Grün', 1], ['y', 'Gelb', 1]]) {
  list({ id: 'flagge_' + nm.toLowerCase().replace('ü', 'ue'), n: 'Staaten mit ' + nm + ' in der Flagge', d, cat: 'Flaggen', y: 2026, src: FLAG_SRC, ver: V('geprüft', 'zwei SVG-Sätze verglichen, ' + FLAG_EDGE.replace('Grenzfälle: ', 'Grenzfälle dokumentiert: ').replace(/\.$/, '')),
    desc: 'Alle Staaten, deren Nationalflagge ' + nm + ' enthält. ' + FLAG_RULES,
    items: Object.keys(FC).filter(k => FC[k].has(c) && BASE[k]).map(k => { const it = stateItem(k); it.h.push(...flagHints(k, [c])); return it; }) });
}
list({ id: 'flagge_zweifarbig', n: 'Flaggen aus genau zwei Farben', d: 1, cat: 'Flaggen', y: 2026, src: FLAG_SRC, ver: V('geprüft', 'zwei SVG-Sätze verglichen; Wappenflaggen einzeln entschieden'),
  desc: 'Staaten, deren ganze Nationalflagge (inkl. Wappen, Emblem, Sterne) aus genau zwei Farben besteht; Weiß und Schwarz zählen mit, Grau/Silber ebenso (deshalb nicht Malta). Peru zählt mit der Bürgerflagge ohne Wappen, Libanon nicht (grüne Zeder). ' + FLAG_RULES,
  items: Object.keys(FC).filter(k => FC[k].size === 2 && BASE[k]).map(k => stateItem(k)) });

// ---------- Ozean-Anrainer ----------
const OC = {}; SRC.OCEANS.split(';').forEach(p => { const [k, c] = p.split(':'); OC[k] = c; });
const OCN = { A: 'Atlantik', P: 'Pazifik', I: 'Indischen Ozean' };
const OCEAN_RULES = 'Es zählt der offene Ozean mit seinen Randmeeren nach IHO-Abgrenzung (z. B. Karibik, Golf von Mexiko, Nordsee, Skagerrak, Golf von Guinea → Atlantik; Südchinesisches, Ostchinesisches, Gelbes und Japanisches Meer, Korallenmeer → Pazifik; Arabisches Meer, Golf von Aden, Golf von Oman, Golf von Bengalen, Andamanensee, Straße von Malakka, Timorsee → Indischer Ozean). Binnenmeere hinter einer Meerenge zählen nicht: Mittelmeer, Schwarzes Meer, Ostsee, Rotes Meer, Persischer Golf. Es zählt das ganze Staatsgebiet einschließlich verfassungsmäßig zugehöriger Überseegebiete (Frankreich mit Réunion und Französisch-Polynesien, USA mit Hawaii), nicht aber abhängige Gebiete (britische Überseegebiete). Grenzfälle: Chile (Inseln östlich des Kap-Hoorn-Meridians → auch Atlantik), Singapur (Singapurstraße zum Südchinesischen Meer → Pazifik), Saudi-Arabien und Ägypten (nur Rotes Meer, Persischer Golf bzw. Mittelmeer → keine Liste), Vereinigte Arabische Emirate und Iran (Golf von Oman → Indischer Ozean).';
for (const [c, id, nm] of [['A', 'ozean_atlantik', 'Atlantik'], ['P', 'ozean_pazifik', 'Pazifik'], ['I', 'ozean_indik', 'Indischen Ozean']]) {
  list({ id, n: 'Staaten am ' + nm, d: 1, cat: 'Natur & Lage', y: 2026, src: 'IHO-Publikation S-23 „Limits of Oceans and Seas“; Zuordnung je Staat in tools/sources2.js', ver: V('geprüft', 'Zuordnung je Staat dokumentiert, Grenzfälle in der Definition'),
    desc: 'Alle Staaten mit Küste am ' + nm + '. ' + OCEAN_RULES,
    items: Object.keys(OC).filter(k => OC[k].includes(c)).map(k => {
      const it = stateItem(k, ['region', 'coast', 'cregion']);
      const other = OC[k].split('').filter(x => x !== c).map(x => OCN[x].replace('Indischen Ozean', 'Indischen Ozean'));
      it.h.push({ t: 'ocean2', k: 'geo', w: 2, x: other.length ? 'Grenzt außerdem an den ' + other.join(' und den ') : 'Grenzt an keinen weiteren Ozean' });
      return it;
    }) });
}

// ---------- Vulkane ----------
const VO = {}; SRC.VOLCANO.split(';').forEach(p => { const [k, rest] = p.split(':'); const [n, y] = rest.split('|'); VO[k] = { n, y: +y }; });
list({ id: 'vulkane', n: 'Staaten mit Vulkanausbrüchen seit 1900', d: 2, cat: 'Natur & Lage', y: 2018,
  src: 'Smithsonian Institution, Global Volcanism Program: Volcanoes of the World 4.6.7 (Mai 2018), bestätigte Ausbrüche – über den Datensatz des Pakets pyvolcans (British Geological Survey)', ver: V('geprüft', 'aus den GVP-Rohdaten ausgewertet; Datenstand Mai 2018'),
  desc: 'Staaten mit mindestens einem bestätigten Vulkanausbruch seit 1900 auf ihrem Staatsgebiet (inkl. Hoheitsgewässer und integraler Überseegebiete: Réunion, Azoren, Kanaren, Jan Mayen, Marion Island, Heard Island). Grenzvulkane zählen für beide Staaten (Bolivien: Irruputuncu, Ruanda: Visoke). Nicht dabei: Vereinigtes Königreich (Ausbrüche nur in Überseegebieten wie Montserrat und Tristan da Cunha), Antarktis und Unterseevulkane in internationalen Gewässern. Datenstand des GVP-Datensatzes: Mai 2018.',
  items: Object.keys(VO).map(k => {
    const it = stateItem(k);
    it.h.push({ t: 'volcy', k: 'geo', w: 2, x: 'Letzter bestätigter Ausbruch im Datensatz: ' + (VO[k].y >= 2010 ? 'in den 2010er-Jahren' : VO[k].y >= 1990 ? 'zwischen 1990 und 2009' : VO[k].y >= 1950 ? 'zwischen 1950 und 1989' : 'vor 1950') });
    it.j.unshift({ t: 'volc', k: 'geo', w: 3, x: 'Hier liegt u. a. ' + (/^(die|einen|La |Big|Île|Kick|Hunga|Santorin)/.test(VO[k].n) ? VO[k].n : 'der Vulkan ' + VO[k].n) });
    return it;
  }) });

// ---------- Ranglisten (Gruppe B) ----------
rankList({ id: 'tourismus', n: 'Meistbesuchte Länder', d: 1, cat: 'Wirtschaft', y: 2024,
  src: 'UN Tourism: International Tourism Highlights 2025 und UN Tourism Data Dashboard (über Wikipedia, tripletrad.com und worldpopulationreview.com übereinstimmend)', ver: V('geprüft', 'drei Sekundärquellen mit UN-Tourism-Daten übereinstimmend'),
  desc: 'Internationale Touristenankünfte 2024 (Übernachtungsgäste, keine Tagesbesucher), letztes Jahr mit Werten für alle Spitzenländer. Nicht bei allen Ländern gleich erhoben: Einige melden Ankünfte in Beherbergungsbetrieben statt an der Grenze (z. B. Deutschland, Österreich); China zählt Besucher aus Hongkong, Macau und Taiwan mit. Hongkong und Macau sind keine Staaten und fehlen deshalb.' },
  SRC.TOURISM, 'Mio. Ankünfte', 1);
rankList({ id: 'lebenserwartung', n: 'Höchste Lebenserwartung', d: 2, cat: 'Bevölkerung', y: 2026,
  src: 'UN World Population Prospects 2024 (über statisticstimes.com und georank.org übereinstimmend)', ver: V('geprüft', 'zwei Auswertungen der UN-Daten übereinstimmend'),
  desc: 'Lebenserwartung bei Geburt (beide Geschlechter) für 2026 laut UN World Population Prospects 2024; Werte sind Modellrechnungen der UN. Hongkong, Macau und andere Gebiete ohne eigenen Staat fehlen. Gleichstand bei zwei Nachkommastellen gibt es nicht.' },
  SRC.LIFE, 'Jahre', 2);
rankList({ id: 'hdi', n: 'Höchster Index der menschlichen Entwicklung (HDI)', d: 2, cat: 'Bevölkerung', y: 2023,
  src: 'UNDP Human Development Report 2025, Statistical Annex (HDI Trends Table)', ver: V('geprüft', 'direkt aus dem Statistikanhang des UNDP'),
  desc: 'Human Development Index 2023 (Lebenserwartung, Bildung, Einkommen) laut UNDP-Bericht 2025. Hongkong (Rang 8 bei der UNDP) ist kein Staat und fehlt. Gleich hohe Werte teilen sich den Platz.' },
  SRC.HDI, '', 3);
rankList({ id: 'kuestenlinie', n: 'Längste Küstenlinien', d: 2, cat: 'Natur & Lage', y: 2025,
  src: 'CIA World Factbook, letzte Ausgabe vor der Einstellung im Februar 2026 (über factbook.json)', ver: V('geprüft', 'Rohdaten der letzten Factbook-Ausgabe'),
  top: 20, desc: 'Alle 150 Staaten mit Küste nach Küstenlänge in km laut CIA World Factbook; in „Aufzählen“ werden die 20 längsten gesucht. Gemessen wird die Küste des Festlands und aller Inseln; die Werte hängen stark vom Maßstab der Messung ab und sind nur innerhalb dieser Quelle vergleichbar. Dänemark ohne Grönland und Färöer.' },
  SRC.COAST, 'km', 0, ['coast']);
rankList({ id: 'flughaefen', n: 'Meiste Flughäfen', d: 2, cat: 'Wirtschaft', y: 2025,
  src: 'CIA World Factbook, letzte Ausgabe vor der Einstellung im Februar 2026 (über factbook.json)', ver: V('geprüft', 'Rohdaten der letzten Factbook-Ausgabe'),
  top: 20, desc: 'Alle Staaten mit Flughäfen nach Anzahl der Flughäfen und Landeplätze 2025 laut CIA World Factbook, einschließlich unbefestigter Pisten; in „Aufzählen“ werden die 20 Staaten mit den meisten gesucht.' },
  SRC.AIRPORTS, 'Flughäfen', 0);
rankList({ id: 'goldreserven', n: 'Höchste Goldreserven', d: 2, cat: 'Wirtschaft', y: 2026,
  src: 'World Gold Council: World Official Gold Holdings (IWF-Statistik IFS), Stand 5. Mai 2026 – die WGC-Seite war nicht direkt abrufbar, Werte über Wikipedia mit Quellenangabe WGC', ver: V('teilweise', 'WGC-Tabelle über Wikipedia; Spitzenwerte mit BullionVault (IFS, Ende 2025) abgeglichen'),
  desc: 'Offizielle Goldreserven der Zentralbanken in Tonnen laut World Gold Council, Stand Mai 2026. Internationaler Währungsfonds und Europäische Zentralbank sind keine Staaten und fehlen.' },
  SRC.GOLD, 't', 1);
rankList({ id: 'erdoel', n: 'Größte Erdölreserven', d: 2, cat: 'Wirtschaft', y: 2021,
  src: 'U.S. Energy Information Administration (Oil & Gas Journal), Schätzung zum 1.1.2021 – über die letzte Ausgabe des CIA World Factbook', ver: V('geprüft', 'eine Quelle (EIA) für alle Werte'),
  top: 20, desc: 'Alle Staaten mit nachgewiesenen Erdölreserven in Milliarden Barrel laut EIA, Stand 1. Januar 2021 (neuester einheitlicher EIA-Wert); in „Aufzählen“ werden die 20 größten gesucht. Venezuela und Kanada einschließlich Schweröl bzw. Ölsand.' },
  SRC.OIL, 'Mrd. Barrel', 1);
rankList({ id: 'erdgas', n: 'Größte Erdgasreserven', d: 2, cat: 'Wirtschaft', y: 2021,
  src: 'U.S. Energy Information Administration (Oil & Gas Journal), Schätzung zum 1.1.2021 – über die letzte Ausgabe des CIA World Factbook', ver: V('geprüft', 'eine Quelle (EIA) für alle Werte'),
  top: 20, desc: 'Alle Staaten mit nachgewiesenen Erdgasreserven in Billionen Kubikmetern laut EIA, Stand 1. Januar 2021; in „Aufzählen“ werden die 20 größten gesucht. Kuwait und Ägypten liegen gleichauf.' },
  SRC.GAS, 'Bio. m³', 2);

// ---------- Größte Städte ----------
const byCountry = {}; SRC.CITIES.forEach(c => { byCountry[c[2]] = (byCountry[c[2]] || 0) + 1; });
list({ id: 'staedte', n: 'Größte Städte der Welt', d: 1, cat: 'Städte', type: 'rank', u: 'Mio. Einw.', y: 2025,
  src: 'UN DESA: World Urbanization Prospects 2025 (Tabelle der 100 größten Städte, über Stadt São Paulo/SMUL); Spitzenwerte mit NBC News abgeglichen', ver: V('geprüft', 'UN-Tabelle; Plätze 1–10 mit NBC News abgeglichen'),
  desc: 'Die 50 größten Städte 2025 nach Einwohnern laut UN World Urbanization Prospects 2025. Eine Stadt ist dort eine zusammenhängende Agglomeration dicht besiedelter Fläche (mindestens 1.500 Einwohner je km², mindestens 50.000 Einwohner), unabhängig von Verwaltungsgrenzen – daher weichen die Zahlen von Stadtstatistiken ab. Hajipur (Bundesstaat Bihar, am Ganges gegenüber von Patna) heißt in der UN-Tabelle so.',
  items: SRC.CITIES.map(([n, al, k, cap, sea, river, v]) => {
    const base = BASE[k], land = COUNTRY_DE[k];
    const reg = base && base.h.find(h => h.t === 'region');
    const h = [
      { t: 'country', k: 'geo', w: 2, x: 'Liegt in ' + land },
      { t: 'capital', k: 'pol', w: 2, x: cap ? 'Ist die Hauptstadt ihres Landes' : 'Ist keine Landeshauptstadt' },
      { t: 'samec', k: 'stat', w: 1, x: byCountry[k] > 1 ? 'Eine von ' + byCountry[k] + ' Städten aus ' + land + ' in dieser Liste' : 'Die einzige Stadt aus ' + land + ' in dieser Liste' }
    ];
    if (reg) h.push({ t: 'cregion', k: 'geo', w: 1, x: reg.x });
    if (sea) h.push({ t: 'sea', k: 'geo', w: 1, x: 'Liegt am Meer' });
    if (river) h.push({ t: 'river', k: 'geo', w: 2, x: 'Liegt am Fluss ' + river });
    const it = { key: 'city:' + norm(n), name: n, al: uniq([n, ...al.split(',')]), h, j: [letters(n)] };
    valueHints(it, v, 'Mio. Einw.', 2);
    return it;
  }) });

// ---------- Champions-League-Finalisten ----------
list({ id: 'cl_finalisten', n: 'Champions-League-Finalisten (Vereine)', d: 2, cat: 'Sport', y: 2026,
  src: 'UEFA-Finalarchiv; Liste der Finals bei Wikipedia (Stand nach dem Finale 2026: Paris Saint-Germain – FC Arsenal, PSG im Elfmeterschießen)', ver: V('geprüft', 'alle 42 Vereine mit Wikipedia-Tabelle abgeglichen'),
  desc: 'Alle Vereine, die seit 1956 im Finale des Europapokals der Landesmeister bzw. der UEFA Champions League standen (Sieger und Unterlegene), bis einschließlich 2026.',
  items: SRC.CL.map(([n, al, land, city, won, lost]) => {
    const W = won ? won.split(',') : [], Lo = lost ? lost.split(',') : [], all = [...W, ...Lo].sort();
    const names = [n, ...al.split(',')].map(norm);
    const h = [
      { t: 'cland', k: 'cult', w: 2, x: 'Kommt aus ' + land },
      { t: 'titles', k: 'stat', w: 2, x: W.length ? 'Hat den Wettbewerb ' + (W.length === 1 ? 'einmal' : W.length + '-mal') + ' gewonnen' : 'Hat den Wettbewerb nie gewonnen' },
      { t: 'finals', k: 'stat', w: 1, x: all.length === 1 ? 'Stand in einem Endspiel' : 'Stand in ' + all.length + ' Endspielen' },
      { t: 'decade', k: 'hist', w: 2, x: 'Erstes Endspiel in den ' + all[0].slice(0, 3) + '0er-Jahren' }
    ];
    if (!names.some(x => x.includes(norm(city)))) h.push({ t: 'city', k: 'geo', w: 2, x: 'Spielt in ' + city });
    return { key: 'cl:' + norm(n), name: n, al: uniq([n, ...al.split(',')]), h, j: [letters(n), { t: 'years', k: 'hist', w: 3, x: 'Endspiele: ' + all.join(', ') }], _f: all.length * 10 + W.length };
  }) });
{ // Punkte: Vereine mit vielen Endspielen sind bekannter (1 Punkt), Einmal-Finalisten schwer (3 Punkte); gedrittelt wie lib/points.js
  const L = D.lists.find(l => l.id === 'cl_finalisten'), s = L.items.slice().sort((a, b) => b._f - a._f), first = new Map();
  s.forEach((it, i) => { if (!first.has(it._f)) first.set(it._f, i); });
  L.items.forEach(it => { const p = first.get(it._f); it.pt = p < L.count / 3 ? 1 : p < 2 * L.count / 3 ? 2 : 3; delete it._f; });
  L.pts = 'Anzahl der Endspiele';
}

// ---------- Vervollständigung bestehender Ranglisten ----------
// Die Datengrundlage enthält alle Einträge; L.top legt nur fest, wie viele „Aufzählen“ sucht.
// Die „Reihenfolge“ spielt standardmäßig die ersten 20 (wählbar: 30, 40, alle).
const ALL = Object.keys(STATES).filter(k => BASE[k]);
function complete(id, entries, o) {
  const L = D.lists.find(l => l.id === id); if (!L) throw new Error('Liste fehlt: ' + id);
  L.items = entries.map(([k, v]) => { const it = o.item ? o.item(k) : stateItem(k, o.drop || []); valueHints(it, v, o.u, o.d); return it; });
  Object.assign(L, { u: o.u, top: o.top, asc: !!o.asc, count: L.items.length, desc: o.desc }, o.n ? { n: o.n } : {});
  rankItems(L);
}
const AREA_SRC = 'UN Statistics Division, Demographic Yearbook 2022 (Gesamtfläche), via Wikipedia';
complete('flaeche', ALL.map(k => [k, STATES[k].a]), { u: 'km²', d: 0, top: 30,
  desc: 'Alle 194 Staaten nach Gesamtfläche (Land und Binnengewässer) laut UN Statistics Division. In „Aufzählen“ werden die 30 größten gesucht, in der „Reihenfolge“ standardmäßig die 20 größten.' });
complete('kleinste', ALL.map(k => [k, STATES[k].a]), { u: 'km²', d: 0, top: 20, asc: true,
  desc: 'Alle 194 Staaten nach Gesamtfläche, aufsteigend: Platz 1 ist der flächenmäßig kleinste Staat (Vatikanstadt). In „Aufzählen“ werden die 20 kleinsten gesucht. Staaten = 193 UN-Mitglieder plus Vatikanstadt.' });
complete('bevoelkerung', ALL.filter(k => STATES[k].p).map(k => { const m = STATES[k].p / 1e6; return [k, +m.toFixed(m >= 10 ? 1 : m >= 1 ? 2 : 4)]; }), { u: 'Mio. Einw.', d: 1, top: 50, n: 'Bevölkerungsreichste Staaten',
  desc: 'Alle 194 Staaten nach Einwohnerzahl 2024 laut UN World Population Prospects 2024. In „Aufzählen“ werden die 50 bevölkerungsreichsten gesucht.' });
complete('dichte', ALL.filter(k => STATES[k].p).map(k => [k, +(STATES[k].p / STATES[k].a).toFixed(1)]), { u: 'Einw./km²', d: 0, top: 20,
  desc: 'Alle 194 Staaten nach Bevölkerungsdichte (Einwohner 2024 je km² Gesamtfläche). In „Aufzählen“ werden die 20 am dichtesten besiedelten gesucht.' });
complete('co2', ALL.filter(k => STATES[k].c != null).map(k => [k, +STATES[k].c.toFixed(2)]), { u: 'Mio. t CO₂', d: 0, top: 20,
  desc: 'Alle Staaten mit Daten nach fossilen CO₂-Emissionen 2024 (ohne Landnutzung), Gesamtmenge pro Staat. In „Aufzählen“ werden die 20 größten Emittenten gesucht.' });
complete('co2pk', ALL.filter(k => STATES[k].cp != null && STATES[k].p >= 1e6).map(k => [k, +STATES[k].cp.toFixed(2)]), { u: 't CO₂ pro Kopf', d: 1, top: 20,
  desc: 'Alle Staaten mit mindestens 1 Mio. Einwohnern nach fossilen CO₂-Emissionen pro Einwohner 2024 (Kleinststaaten ausgenommen, damit sie das Ranking nicht verzerren). In „Aufzählen“ werden die 20 höchsten gesucht.' });
{ // US-Bundesstaaten: alle 50 (vorher fehlten die 10 kleinsten)
  const L = D.lists.find(l => l.id === 'usstaaten'), U50 = D.lists.find(l => l.id === 'us50');
  const have = Object.fromEntries(L.items.map(it => [it.key, it.v]));
  const MISSING = { westvirginia: 62756, maryland: 32131, hawaii: 28313, massachusetts: 27336, vermont: 24906, newhampshire: 24214, newjersey: 22591, connecticut: 14357, delaware: 6446, rhodeisland: 4001 }; // U.S. Census, Gesamtfläche km²
  for (const [k, v] of Object.entries(MISSING)) if (have['us:' + k] == null) have['us:' + k] = v;
  if (Object.keys(have).length !== 50) throw new Error('usstaaten: ' + Object.keys(have).length + ' statt 50');
  const usItem = k => { const b = U50.items.find(i => i.key === k); if (!b) throw new Error('us50 fehlt ' + k); const it = JSON.parse(JSON.stringify(b)); it.h = it.h.filter(h => !DROP_BASE.includes(h.t)); it.j = it.j.filter(h => !DROP_BASE.includes(h.t)); return it; };
  complete('usstaaten', Object.entries(have), { u: 'km²', d: 0, item: usItem, n: 'Größte US-Bundesstaaten (Fläche)',
    desc: 'Alle 50 US-Bundesstaaten nach Gesamtfläche inkl. Wasserflächen (U.S. Census Bureau). Platz 1 ist Alaska.' });
}

// ---------- Eindeutige Sortierung je Rangliste ----------
const SORT = {
  flaeche: ['Gesamtfläche', 'der flächenmäßig größte Staat'], kleinste: ['Gesamtfläche (aufsteigend)', 'der flächenmäßig kleinste Staat'],
  afrika_flaeche: ['Gesamtfläche', 'der flächenmäßig größte Staat Afrikas'], bevoelkerung: ['Einwohnerzahl 2024', 'der bevölkerungsreichste Staat'],
  dichte: ['Einwohner je km²', 'der am dichtesten besiedelte Staat'], nachbarn: ['Zahl der Nachbarstaaten', 'der Staat mit den meisten Nachbarn'],
  co2: ['CO₂-Ausstoß 2024', 'der größte CO₂-Emittent'], co2pk: ['CO₂-Ausstoß pro Kopf 2024', 'der höchste Pro-Kopf-Ausstoß'],
  militaer: ['Militärausgaben 2025', 'die höchsten Militärausgaben'], bip: ['BIP nominal (IWF-Schätzung 2026)', 'die größte Volkswirtschaft'],
  unesco: ['Zahl der Welterbestätten', 'die meisten Welterbestätten'], achttausender: ['Höhe', 'der höchste Berg'], inseln: ['Fläche', 'die größte Insel'],
  usstaaten: ['Gesamtfläche', 'der flächenmäßig größte Bundesstaat'], tourismus: ['Touristenankünfte 2024', 'die meisten Touristenankünfte'],
  lebenserwartung: ['Lebenserwartung bei Geburt', 'die höchste Lebenserwartung'], hdi: ['HDI 2023', 'der höchste HDI'], kuestenlinie: ['Küstenlänge', 'die längste Küste'],
  flughaefen: ['Zahl der Flughäfen', 'die meisten Flughäfen'], goldreserven: ['Goldreserven in Tonnen', 'die größten Goldreserven'],
  erdoel: ['nachgewiesene Erdölreserven', 'die größten Erdölreserven'], erdgas: ['nachgewiesene Erdgasreserven', 'die größten Erdgasreserven'],
  staedte: ['Einwohner der Agglomeration 2025', 'die bevölkerungsreichste Stadt']
};
for (const L of D.lists.filter(l => l.type === 'rank')) {
  const s = SORT[L.id]; if (!s) throw new Error('Sortierung fehlt: ' + L.id);
  L.sort = { by: s[0], dir: L.asc ? 'asc' : 'desc', first: s[1], tie: 'Gleiche Werte teilen sich den Platz; beim Einsortieren zählen beide Reihenfolgen.' };
  if (L.items[0].rank !== 1) throw new Error('Platz 1 fehlt: ' + L.id);
}

// ---------- Flaggenfarben als Hinweis für alle Staaten ----------
const FLAG_LIST = { flagge_rot: 'r', flagge_blau: 'b', flagge_gruen: 'g', flagge_gelb: 'y' };
for (const L of D.lists) {
  if (L.id === 'flagge_zweifarbig' || FLAG_LIST[L.id]) continue;
  for (const it of L.items) if (/^[A-Z]{3}$/.test(it.key) && FC[it.key]) {
    // eine Farbe je Eintrag genügt; welche, hängt nicht vom Namen ab, sondern von der Liste (Abwechslung)
    const hs = flagHints(it.key, []);
    if (hs.length) it.h.push(hs[(L.id.length + it.key.charCodeAt(0)) % hs.length]);
  }
}

// Seit v7.3 gibt es keine Tipps und Joker mehr: Hinweise werden nur noch zum Prüfen erzeugt, nicht gespeichert
for (const L of D.lists) for (const it of L.items) { delete it.h; delete it.j; }
fs.writeFileSync(FILE, JSON.stringify(D));
for (const id of NEW) { const L = D.lists.find(l => l.id === id); console.log(id.padEnd(20), String(L.count).padStart(4), L.type === 'rank' ? 'Rangliste' : L.fixed ? 'fest' : 'offen'); }
console.log(D.lists.length + ' Listen gesamt');
