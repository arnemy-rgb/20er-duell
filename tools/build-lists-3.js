// Listen-Erweiterung v8.1 (November 2026): Mengenlisten für „Weißt du sie alle?“ (wie alle Listen mit mindestens 10 Einträgen,
// damit bei bis zu 8 Spielern jeder mindestens einmal drankommt), zwei neue Ranglisten für „Zuordnen“
// und die klare Trennung von Städten (Stadtgebiet) und Ballungsräumen.
// Aufruf nach tools/build-lists.js und tools/build-lists-2.js:  node tools/build-lists-3.js
// Wiederholbar: Listen mit ext3 werden vorher entfernt, die Umbenennung ist idempotent.
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'data', 'lists.json');
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
D.lists = D.lists.filter(l => !l.ext3);
const BASE = {};
for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) for (const it of D.lists.find(l => l.id === id).items) BASE[it.key] = it;
const state = k => { const b = BASE[k]; if (!b) throw new Error('Kein Staat ' + k); return { key: k, name: b.name, al: b.al.slice() }; };
const TIE_NOTE = 'Gleiche Werte teilen sich den Platz; beim Einsortieren zählen beide Reihenfolgen.';
const add = L => { L.ext3 = true; L.count = L.items.length; D.lists.push(L); };

// ---------- Ballungsräume statt „Größte Städte“ (UN-Definition = Agglomeration, keine Stadtgrenzen) ----------
const ag = D.lists.find(l => l.id === 'staedte' || l.id === 'ballungsraeume');
if (ag) {
  ag.id = 'ballungsraeume'; ag.n = 'Größte Ballungsräume der Welt';
  ag.desc = 'Die 50 größten Ballungsräume 2025 nach Einwohnern laut UN World Urbanization Prospects 2025 – keine Stadtgebiete: Ein Ballungsraum ist dort eine zusammenhängende, dicht besiedelte Fläche (mindestens 1.500 Einwohner je km², mindestens 50.000 Einwohner), unabhängig von Verwaltungsgrenzen. Einheitlich für alle Einträge; Zahlen weichen deshalb von Stadtstatistiken ab. Hajipur (Bundesstaat Bihar, am Ganges gegenüber von Patna) heißt in der UN-Tabelle so.';
  ag.sort = Object.assign({}, ag.sort, { by: 'Einwohner des Ballungsraums 2025', first: 'der bevölkerungsreichste Ballungsraum' });
}

// ---------- Meistbesuchte Länder: Kennzahl im Titel, Ankünfte statt Personen ausdrücklich ----------
const tou = D.lists.find(l => l.id === 'tourismus');
if (tou) {
  tou.n = 'Meistbesuchte Länder (Touristenankünfte 2024)';
  if (!/nicht Personen/.test(tou.desc)) tou.desc = tou.desc.replace('Internationale Touristenankünfte 2024 (Übernachtungsgäste, keine Tagesbesucher), letztes Jahr mit Werten für alle Spitzenländer.',
    'Internationale Touristenankünfte 2024 (Übernachtungsgäste, keine Tagesbesucher), letztes Jahr mit Werten für alle Spitzenländer. Gezählt werden Ankünfte, nicht Personen: Wer im Jahr zweimal einreist, zählt zweimal.');
}

// ---------- Größte Städte der EU nach Einwohnern im Stadtgebiet ----------
// Einheitliche Grundlage: Einwohner innerhalb der Verwaltungsgrenze der Stadt (Gemeinde), amtliche Zahlen der nationalen
// Statistikämter, Stichtage 2024–2026. Eine weltweite Liste nach Stadtgrenzen gibt es bewusst nicht: Dort reicht „Stadt“
// von der Pariser Gemeinde (105 km²) bis zur chinesischen Großstadt Chongqing (82.000 km², mit ländlichen Kreisen).
// Werte, die weniger als 1 % auseinanderliegen, teilen sich den Platz (Sonderregel, verschiedene Stichtage).
const EU = [
  ['berlin', 'Berlin', ['Berlin'], 3913644], ['madrid', 'Madrid', ['Madrid'], 3506730], ['rom', 'Rom', ['Rom', 'Roma', 'Rome'], 2745062],
  ['paris', 'Paris', ['Paris'], 2047602], ['wien', 'Wien', ['Wien', 'Vienna'], 2044366], ['hamburg', 'Hamburg', ['Hamburg'], 1869786],
  ['warschau', 'Warschau', ['Warschau', 'Warszawa', 'Warsaw'], 1866729], ['barcelona', 'Barcelona', ['Barcelona'], 1731649],
  ['bukarest', 'Bukarest', ['Bukarest', 'București', 'Bucuresti', 'Bucharest'], 1709458], ['budapest', 'Budapest', ['Budapest'], 1675777],
  ['muenchen', 'München', ['München', 'Muenchen', 'Munich'], 1505036], ['prag', 'Prag', ['Prag', 'Praha', 'Prague'], 1405551],
  ['mailand', 'Mailand', ['Mailand', 'Milano', 'Milan'], 1362863], ['sofia', 'Sofia', ['Sofia', 'Sofija'], 1303813],
  ['koeln', 'Köln', ['Köln', 'Koeln', 'Cologne'], 1025523], ['stockholm', 'Stockholm', ['Stockholm'], 1000962],
  ['amsterdam', 'Amsterdam', ['Amsterdam'], 945870], ['neapel', 'Neapel', ['Neapel', 'Napoli', 'Naples'], 905050],
  ['marseille', 'Marseille', ['Marseille', 'Marseilles'], 890707], ['turin', 'Turin', ['Turin', 'Torino'], 855654]];
function ranked(rows, near = 0.01) {
  rows.sort((a, b) => b.v - a.v);
  rows.forEach((it, i) => { const p = rows[i - 1]; it.rank = p && (p.v - it.v) / p.v < near ? p.rank : i + 1; });
  return rows;
}
add({ type: 'rank', id: 'staedte_eu', n: 'Größte Städte der EU (Stadtgebiet)', d: 1, cat: 'Städte', u: 'Mio. Einw.', y: 2026,
  src: 'Amtliche Einwohnerzahlen der nationalen Statistikämter (Stichtage 1.1.2024 bis 30.6.2026), zusammengestellt in Wikipedia: List of cities in the European Union by population within city limits (Stand Oktober 2026)',
  ver: { s: 'geprüft', n: 'eine Quelle mit amtlichen Zahlen; Reihenfolge und Definition einheitlich (Stadtgrenzen)' },
  desc: 'Die 20 größten Städte der EU nach Einwohnern innerhalb ihrer Stadtgrenze (Gemeinde, z. B. Paris = Ville de Paris, Berlin = Land Berlin) – keine Ballungsräume oder Metropolregionen. Werte weniger als 1 % auseinander teilen sich den Platz: Paris und Wien (Platz 4) sowie Hamburg und Warschau (Platz 6) liegen nur 0,2 % auseinander, bei verschiedenen Stichtagen.',
  items: ranked(EU.map(([k, name, al, v]) => ({ key: 'eu:' + k, name, al, v: Math.round(v / 1000) / 1000 }))),
  fixed: true, map: false,
  sort: { by: 'Einwohner im Stadtgebiet', dir: 'desc', first: 'die einwohnerstärkste Stadt', tie: TIE_NOTE } });

// ---------- Verkehrsreichste Flughäfen 2025 ----------
const APT = [
  ['ATL', 'Atlanta', ['Atlanta', 'Hartsfield-Jackson', 'ATL'], 106302208], ['DXB', 'Dubai', ['Dubai', 'DXB'], 95192160],
  ['HND', 'Tokio-Haneda', ['Tokio-Haneda', 'Haneda', 'Tokio', 'Tokyo', 'HND'], 91679814], ['DFW', 'Dallas/Fort Worth', ['Dallas/Fort Worth', 'Dallas', 'Fort Worth', 'DFW'], 85660127],
  ['PVG', 'Shanghai-Pudong', ['Shanghai-Pudong', 'Pudong', 'Shanghai', 'PVG'], 84994548], ['ORD', 'Chicago O’Hare', ['Chicago O’Hare', "O'Hare", 'Chicago', 'ORD'], 84856018],
  ['LHR', 'London-Heathrow', ['London-Heathrow', 'Heathrow', 'London', 'LHR'], 84482126], ['IST', 'Istanbul', ['Istanbul', 'IST'], 84437710],
  ['CAN', 'Guangzhou', ['Guangzhou', 'Guangzhou Baiyun', 'Kanton', 'CAN'], 83582952], ['DEN', 'Denver', ['Denver', 'DEN'], 82427962],
  ['DEL', 'Delhi', ['Delhi', 'Neu-Delhi', 'New Delhi', 'Indira Gandhi', 'DEL'], 78148081], ['ICN', 'Seoul-Incheon', ['Seoul-Incheon', 'Incheon', 'Seoul', 'ICN'], 74126912],
  ['LAX', 'Los Angeles', ['Los Angeles', 'LAX'], 73709594], ['CDG', 'Paris-Charles de Gaulle', ['Paris-Charles de Gaulle', 'Charles de Gaulle', 'Paris', 'Roissy', 'CDG'], 72029407],
  ['PEK', 'Peking-Hauptstadt', ['Peking-Hauptstadt', 'Peking', 'Beijing', 'Beijing Capital', 'PEK'], 70742712], ['SIN', 'Singapur-Changi', ['Singapur-Changi', 'Changi', 'Singapur', 'Singapore', 'SIN'], 69982000],
  ['AMS', 'Amsterdam-Schiphol', ['Amsterdam-Schiphol', 'Schiphol', 'Amsterdam', 'AMS'], 68771592], ['MAD', 'Madrid-Barajas', ['Madrid-Barajas', 'Barajas', 'Madrid', 'MAD'], 68118754],
  ['SZX', 'Shenzhen', ['Shenzhen', 'Shenzhen Bao’an', 'SZX'], 66485213], ['KUL', 'Kuala Lumpur', ['Kuala Lumpur', 'KLIA', 'KUL'], 63409501]];
add({ type: 'rank', id: 'flughaefen_pax', n: 'Verkehrsreichste Flughäfen (Passagiere 2025)', d: 2, cat: 'Wirtschaft', u: 'Mio. Passagiere', y: 2025,
  src: 'ACI World, Airport Traffic Dataset 2026 (Passagiere 2025), veröffentlicht Juli 2026, via Newsweek (16.7.2026); Plätze 1–3 mit der ACI-Mitteilung vom 14.4.2026 abgeglichen',
  ver: { s: 'geprüft', n: 'ACI-Zahlen; Spitze mit der ACI-Pressemitteilung abgeglichen' },
  desc: 'Die 20 Flughäfen mit den meisten Passagieren 2025 (Ein- und Aussteiger, Umsteiger doppelt gezählt, wie bei ACI üblich). Es zählt der einzelne Flughafen, nicht die Stadt. Werte weniger als 1 % auseinander teilen sich den Platz: Dallas/Fort Worth, Shanghai-Pudong, Chicago O’Hare, London-Heathrow und Istanbul lagen 2025 nur 1,4 % auseinander und teilen sich Platz 4.',
  items: ranked(APT.map(([k, name, al, v]) => ({ key: 'apt:' + k, name, al, v: Math.round(v / 10000) / 100 }))),
  fixed: true, map: false,
  sort: { by: 'Passagiere 2025', dir: 'desc', first: 'der verkehrsreichste Flughafen', tie: TIE_NOTE } });

// ---------- Mengenlisten mit klar festgelegter Lösungsmenge ----------
const SETS = [
  ['nachbarn_chn', 'Nachbarstaaten Chinas', 1, 'Natur & Lage', ['AFG', 'BTN', 'IND', 'KAZ', 'KGZ', 'LAO', 'MNG', 'MMR', 'NPL', 'PRK', 'PAK', 'RUS', 'TJK', 'VNM'],
    'Die 14 Staaten mit gemeinsamer Landgrenze mit China (Volksrepublik). Hongkong und Macau sind keine Staaten; Taiwan grenzt nur über das Meer an.', 'CIA World Factbook (Land boundaries), abgeglichen mit Wikipedia: Borders of China'],
  ['nachbarn_rus', 'Nachbarstaaten Russlands', 1, 'Natur & Lage', ['NOR', 'FIN', 'EST', 'LVA', 'LTU', 'POL', 'BLR', 'UKR', 'GEO', 'AZE', 'KAZ', 'CHN', 'MNG', 'PRK'],
    'Die 14 Staaten mit gemeinsamer Landgrenze mit Russland – Litauen und Polen über die Exklave Kaliningrad. Japan und die USA grenzen nur über das Meer an.', 'CIA World Factbook (Land boundaries), abgeglichen mit Wikipedia: Borders of Russia'],
  ['nachbarn_bra', 'Nachbarstaaten Brasiliens', 1, 'Natur & Lage', ['ARG', 'BOL', 'COL', 'GUY', 'PRY', 'PER', 'SUR', 'URY', 'VEN', 'FRA'],
    'Die 10 Staaten mit gemeinsamer Landgrenze mit Brasilien – Frankreich über das Überseegebiet Französisch-Guayana. Nur Chile und Ecuador grenzen nicht an Brasilien.', 'CIA World Factbook (Land boundaries), abgeglichen mit Wikipedia: Borders of Brazil'],
  ['nordostsee', 'Staaten an Nord- oder Ostsee', 0, 'Natur & Lage', ['GBR', 'NOR', 'DNK', 'DEU', 'NLD', 'BEL', 'FRA', 'POL', 'RUS', 'LTU', 'LVA', 'EST', 'FIN', 'SWE'],
    'Die 14 Staaten mit Küste an der Nordsee oder an der Ostsee (mit Bottnischem und Finnischem Meerbusen; Skagerrak und Kattegat verbinden beide). Frankreich hat bei Dünkirchen eine kurze Nordseeküste, Russland liegt mit Kaliningrad und St. Petersburg an der Ostsee.',
    'Anrainer laut OSPAR-Übereinkommen (Nordsee) und Helsinki-Kommission HELCOM (Ostsee); abgeglichen mit Wikipedia: North Sea, Baltic Sea'],
  ['schwarzkaspisch', 'Staaten am Schwarzen oder Kaspischen Meer', 1, 'Natur & Lage', ['TUR', 'BGR', 'ROU', 'UKR', 'RUS', 'GEO', 'KAZ', 'TKM', 'IRN', 'AZE'],
    'Die 10 Staaten mit Küste am Schwarzen Meer (Türkei, Bulgarien, Rumänien, Ukraine, Russland, Georgien) oder am Kaspischen Meer (Russland, Kasachstan, Turkmenistan, Iran, Aserbaidschan). Moldau und Armenien haben keinen Meerzugang.',
    'Schwarzes Meer: Standardabgrenzung; Kaspisches Meer: Übereinkommen von Aktau (2018) der fünf Anrainerstaaten'],
];
for (const [id, n, d, cat, keys, desc, src] of SETS) add({ type: 'set', id, n, d, cat, y: 2026, src, ver: { s: 'geprüft', n: keys.length + ' Staaten' }, desc, items: keys.map(state), fixed: true });

fs.writeFileSync(FILE, JSON.stringify(D));
console.log('lists.json: ' + D.lists.length + ' Listen; neu: ' + D.lists.filter(l => l.ext3).map(l => l.id).join(', ') + (ag ? '; umbenannt: ' + ag.id : ''));
