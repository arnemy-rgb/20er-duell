// Erzeugt data/lists.json aus
//   - mledoze/countries (countries.json)      https://raw.githubusercontent.com/mledoze/countries/master/countries.json
//   - Our World in Data CO2-Datensatz (CSV)   https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv
//   - tools/manual.js (von Hand recherchierte Listen), tools/sources.js (geprüfte Rohdaten)
// Aufruf: node tools/build-lists.js <countries.json> <owid-co2-data.csv>
const fs = require('fs'), path = require('path');
const [, , CPATH, OPATH] = process.argv;
if (!CPATH || !OPATH) { console.error('Aufruf: node tools/build-lists.js countries.json owid-co2-data.csv'); process.exit(1); }
const RAW = JSON.parse(fs.readFileSync(CPATH, 'utf8'));
const MAN = require('./manual.js');
const SRC = require('./sources.js');
const YEAR = 2024;

// ---------- OWID: Bevölkerung und CO2 (Jahr 2024) ----------
const OW = {};
{
  const L = fs.readFileSync(OPATH, 'utf8').split('\n'), h = L[0].split(',');
  const ix = k => h.indexOf(k), iY = ix('year'), iI = ix('iso_code'), iP = ix('population'), iC = ix('co2'), iCP = ix('co2_per_capita');
  for (const l of L.slice(1)) {
    const f = l.split(',');
    if (+f[iY] === YEAR && f[iI] && f[iI].length === 3) OW[f[iI]] = { pop: +f[iP] || null, co2: f[iC] ? +f[iC] : null, co2pc: f[iCP] ? +f[iCP] : null };
  }
}

// ---------- Länder ----------
const BY = {}; RAW.forEach(c => BY[c.cca3] = c);
const STATES = RAW.filter(c => c.unMember || c.cca3 === 'VAT').map(c => c.cca3);
const isState = k => STATES.includes(k);

const NAME = { COD: 'DR Kongo', COG: 'Republik Kongo', CIV: 'Elfenbeinküste', MDA: 'Moldau', VAT: 'Vatikanstadt', CUW: 'Curaçao' };
const ALIAS = {
  COD: ['Demokratische Republik Kongo', 'Kongo-Kinshasa', 'DR Congo', 'DRC', 'Democratic Republic of the Congo', 'Zaire', 'Zaïre'],
  COG: ['Kongo-Brazzaville', 'Republic of the Congo', 'Congo-Brazzaville'],
  CIV: ["Côte d'Ivoire", 'Ivory Coast', 'Cote dIvoire'],
  GBR: ['Großbritannien', 'UK', 'Vereinigtes Königreich', 'United Kingdom'],
  USA: ['USA', 'US', 'Amerika', 'Vereinigte Staaten von Amerika', 'United States'],
  VAT: ['Vatikan', 'Heiliger Stuhl', 'Vatican', 'Holy See'], MDA: ['Moldawien', 'Republik Moldau', 'Moldova'],
  BLR: ['Weißrussland', 'Belarus'], TLS: ['Timor-Leste', 'East Timor', 'Ost-Timor'], CZE: ['Tschechische Republik', 'Czech Republic', 'Czechia'],
  MKD: ['Mazedonien', 'North Macedonia', 'Nord-Mazedonien'], SWZ: ['Swasiland', 'Swaziland'], MMR: ['Birma', 'Burma'],
  NLD: ['Holland'], ARE: ['VAE', 'Emirate', 'UAE'], CPV: ['Cabo Verde', 'Kapverden', 'Kapverdische Inseln'], BIH: ['Bosnien'],
  KNA: ['Saint Kitts und Nevis', 'St Kitts'], LCA: ['Saint Lucia'], VCT: ['Saint Vincent und die Grenadinen', 'St. Vincent'], STP: ['Sao Tome und Principe'],
  FSM: ['Föderierte Staaten von Mikronesien'], TTO: ['Trinidad'], ATG: ['Antigua'], PNG: ['Papua Neuguinea'], CAF: ['ZAR'],
  DOM: ['Dominikanische Rep.'], TUR: ['Türkiye', 'Turkey', 'Turkei'], GNQ: ['Äquatorial-Guinea'], KOR: ['Republik Korea', 'South Korea'],
  PRK: ['North Korea', 'Demokratische Volksrepublik Korea'], CUW: ['Curacao'], SAU: ['Saudiarabien'], KGZ: ['Kirgistan', 'Kirgisien'],
  GBX: []
};
const DROP = ['kongo', 'congo', 'korea', 'guinea republic']; // mehrdeutig: nie als Alias

const CAP_DE = {
  Vienna: 'Wien', Brussels: 'Brüssel', Beijing: 'Peking', Havana: 'Havanna', Nicosia: 'Nikosia', Prague: 'Prag', Copenhagen: 'Kopenhagen', Algiers: 'Algier',
  Cairo: 'Kairo', 'Addis Ababa': 'Addis Abeba', Athens: 'Athen', 'Guatemala City': 'Guatemala-Stadt', 'New Delhi': 'Neu-Delhi', Tehran: 'Teheran',
  Baghdad: 'Bagdad', Reykjavik: 'Reykjavík', Rome: 'Rom', Tokyo: 'Tokio', 'Kuwait City': 'Kuwait-Stadt', Tripoli: 'Tripolis', Luxembourg: 'Luxemburg',
  'Mexico City': 'Mexiko-Stadt', Muscat: 'Maskat', 'Panama City': 'Panama-Stadt', Warsaw: 'Warschau', Pyongyang: 'Pjöngjang', Lisbon: 'Lissabon',
  Bucharest: 'Bukarest', Moscow: 'Moskau', Riyadh: 'Riad', Khartoum: 'Khartum', Singapore: 'Singapur', 'City of San Marino': 'San Marino',
  Mogadishu: 'Mogadischu', Belgrade: 'Belgrad', Damascus: 'Damaskus', Dushanbe: 'Duschanbe', Ashgabat: 'Aschgabat', Kyiv: 'Kyjiw', Tashkent: 'Taschkent',
  'Vatican City': 'Vatikanstadt', "Sana'a": 'Sanaa', 'Cape Town': 'Kapstadt', Yerevan: 'Jerewan', Tbilisi: 'Tiflis', Bishkek: 'Bischkek',
  "Saint John's": "St. John's", 'Washington D.C.': 'Washington, D.C.', Djibouti: 'Dschibuti', 'Ulan Bator': 'Ulaanbaatar'
};
const CAP_ALIAS = {
  Kyjiw: ['Kiew', 'Kiev'], Jerewan: ['Eriwan'], Tiflis: ['Tbilissi'], 'Washington, D.C.': ['Washington', 'Washington DC'], Ulaanbaatar: ['Ulan-Bator', 'Ulan Bator'],
  'Chișinău': ['Kischinau', 'Chisinau'], Naypyidaw: ['Naypyitaw', 'Nay Pyi Taw', 'Naypyitaw'], 'South Tarawa': ['Tarawa'], Pjöngjang: ['Pyongyang'],
  Peking: ['Beijing'], 'Neu-Delhi': ['New Delhi', 'Delhi'], Dhaka: ['Dakka', 'Dacca'], 'Mexiko-Stadt': ['Mexico City', 'Ciudad de Mexico']
};
// Weitere akzeptierte Sitze bei geteiltem Hauptstadt-/Regierungssitz
const CAP_EXTRA = { BOL: ['La Paz'], BEN: ['Cotonou'], NLD: ['Den Haag'], MYS: ['Putrajaya'], LKA: ['Sri Jayawardenepura Kotte', 'Kotte'], GNQ: ['Malabo'], CHE: ['Bern'] };

const SUB = {
  'Southern Asia': 'in Südasien', 'Middle Africa': 'in Zentralafrika', 'Southeast Europe': 'in Südosteuropa', 'Southern Europe': 'in Südeuropa', 'Western Asia': 'in Westasien',
  'South America': 'in Südamerika', Caribbean: 'in der Karibik', 'Australia and New Zealand': 'in Australien/Neuseeland', 'Central Europe': 'in Mitteleuropa',
  'Eastern Africa': 'in Ostafrika', 'Western Europe': 'in Westeuropa', 'Western Africa': 'in Westafrika', 'Eastern Europe': 'in Osteuropa', 'Central America': 'in Mittelamerika',
  'South-Eastern Asia': 'in Südostasien', 'Southern Africa': 'im südlichen Afrika', 'North America': 'in Nordamerika', 'Eastern Asia': 'in Ostasien',
  'Northern Europe': 'in Nordeuropa', 'Northern Africa': 'in Nordafrika', Melanesia: 'in Melanesien (Ozeanien)', Micronesia: 'in Mikronesien (Ozeanien)',
  'Central Asia': 'in Zentralasien', Polynesia: 'in Polynesien (Ozeanien)'
};
const CONT = { Europe: 'Europa', Africa: 'Afrika', Asia: 'Asien', Oceania: 'Ozeanien', Americas: 'Amerika' };
const LANG = {
  English: 'Englisch', French: 'Französisch', Arabic: 'Arabisch', Spanish: 'Spanisch', Portuguese: 'Portugiesisch', Russian: 'Russisch', German: 'Deutsch',
  Italian: 'Italienisch', Swahili: 'Swahili', Dutch: 'Niederländisch', Malay: 'Malaiisch', Tamil: 'Tamil', Chinese: 'Chinesisch', Greek: 'Griechisch',
  Turkish: 'Türkisch', Swedish: 'Schwedisch', Korean: 'Koreanisch', Serbian: 'Serbisch', Croatian: 'Kroatisch', Slovak: 'Slowakisch', Hindi: 'Hindi',
  Bengali: 'Bengalisch', Persian: 'Persisch', 'Persian (Farsi)': 'Persisch', Japanese: 'Japanisch', Polish: 'Polnisch', Czech: 'Tschechisch',
  Hungarian: 'Ungarisch', Romanian: 'Rumänisch', Bulgarian: 'Bulgarisch', Ukrainian: 'Ukrainisch', Danish: 'Dänisch', 'Norwegian Bokmål': 'Norwegisch',
  'Norwegian Nynorsk': 'Norwegisch', Norwegian: 'Norwegisch', Finnish: 'Finnisch', Icelandic: 'Isländisch', Estonian: 'Estnisch', Latvian: 'Lettisch',
  Lithuanian: 'Litauisch', Albanian: 'Albanisch', Armenian: 'Armenisch', Georgian: 'Georgisch', Azerbaijani: 'Aserbaidschanisch', Kazakh: 'Kasachisch',
  Uzbek: 'Usbekisch', Mongolian: 'Mongolisch', Thai: 'Thai', Vietnamese: 'Vietnamesisch', Khmer: 'Khmer', Lao: 'Laotisch', Burmese: 'Birmanisch',
  Indonesian: 'Indonesisch', Filipino: 'Filipino', Hebrew: 'Hebräisch', Amharic: 'Amharisch', Somali: 'Somali', Catalan: 'Katalanisch',
  Slovene: 'Slowenisch', Macedonian: 'Mazedonisch', Bosnian: 'Bosnisch', Montenegrin: 'Montenegrinisch', Belarusian: 'Belarussisch', Irish: 'Irisch',
  Maltese: 'Maltesisch', Luxembourgish: 'Luxemburgisch', Latin: 'Latein', 'Guaraní': 'Guaraní', Quechua: 'Quechua', Aymara: 'Aymara',
  Afrikaans: 'Afrikaans', Nepali: 'Nepali', Sinhala: 'Singhalesisch', Urdu: 'Urdu', Pashto: 'Paschtu', Dari: 'Dari', Tajik: 'Tadschikisch',
  Turkmen: 'Turkmenisch', Kyrgyz: 'Kirgisisch', Dzongkha: 'Dzongkha', Samoan: 'Samoanisch', Tongan: 'Tongaisch', Kinyarwanda: 'Kinyarwanda', 'Swiss German': 'Deutsch', 'Austro-Bavarian German': 'Deutsch'
};
const LORD = Object.values(LANG);
// Korrekturen, wo der Datensatz Regionalsprachen als Landessprache führt
const LANGFIX = { IND: ['Hindi', 'Englisch'] };
function curDe(c) {
  const code = Object.keys(c.currencies || {})[0]; if (!code) return null;
  const fix = { EUR: 'der Euro', USD: 'der US-Dollar', XOF: 'der CFA-Franc', XAF: 'der CFA-Franc', GBP: 'das Pfund Sterling', CHF: 'der Schweizer Franken', JPY: 'der Yen', CNY: 'der Renminbi (Yuan)', BRL: 'der Real', INR: 'die Indische Rupie' };
  if (fix[code]) return fix[code];
  const n = c.currencies[code].name.toLowerCase();
  const kw = [['dollar', 'ein Dollar'], ['franc', 'ein Franc'], ['pound', 'ein Pfund'], ['rupee', 'eine Rupie'], ['dinar', 'ein Dinar'], ['dirham', 'ein Dirham'], ['peso', 'ein Peso'],
    ['shilling', 'ein Schilling'], ['riyal', 'ein Riyal'], ['rial', 'ein Rial'], ['kron', 'eine Krone'], ['rupiah', 'die Rupiah'], ['won', 'ein Won'], ['rouble', 'ein Rubel'], ['ruble', 'ein Rubel'], ['lira', 'eine Lira']];
  for (const [k, v] of kw) if (n.includes(k)) return v;
  return null;
}


// ---------- Ergänzungen zu Namen ----------
Object.assign(ALIAS, {
  GBR: ['Großbritannien', 'Grossbritannien', 'UK', 'Vereinigtes Königreich', 'United Kingdom', 'Great Britain', 'Britain', 'Britannien', 'England'],
  CZE: ['Tschechische Republik', 'Czech Republic', 'Czechia', 'Tschechei'],
  SWZ: ['Swasiland', 'Swaziland']
});
const CAP_MAIN = { SWZ: 'Mbabane', GNQ: 'Ciudad de la Paz' };
Object.assign(CAP_EXTRA, { SWZ: ['Lobamba'], IDN: [] });

// ---------- Zuordnung englischer Quellnamen zu ISO-Codes ----------
const EN_FIX = { 'Democratic Republic of the Congo': 'COD', 'Republic of the Congo': 'COG', 'Ivory Coast': 'CIV', 'Czech Republic': 'CZE', Micronesia: 'FSM',
  'The Gambia': 'GMB', 'Timor-Leste': 'TLS', Bahamas: 'BHS', 'Vatican City': 'VAT', 'Cape Verde': 'CPV', 'São Tomé and Príncipe': 'STP', 'North Korea': 'PRK',
  'South Korea': 'KOR', Turkey: 'TUR', Russia: 'RUS', Laos: 'LAO', Syria: 'SYR', Iran: 'IRN', Vietnam: 'VNM', Moldova: 'MDA', Brunei: 'BRN', Bolivia: 'BOL',
  Venezuela: 'VEN', Tanzania: 'TZA', 'United States': 'USA', 'United Kingdom': 'GBR', Eswatini: 'SWZ', Myanmar: 'MMR', 'North Macedonia': 'MKD' };
function en2k(n) {
  n = n.trim();
  if (EN_FIX[n]) return EN_FIX[n];
  const hit = RAW.filter(c => isState(c.cca3) && (c.name.common === n || c.name.official === n || (c.altSpellings || []).includes(n)));
  if (hit.length !== 1) throw new Error('Quellname nicht eindeutig zuzuordnen: ' + n);
  return hit[0].cca3;
}
const enSet = s => s.split(';').map(en2k);

// ---------- Fläche: UN Demographic Yearbook 2022 ----------
const AREA = {};
for (const pair of SRC.UN_AREA.replace(/\n/g, '').split(';')) { const [n, a] = pair.split('|'); AREA[en2k(n)] = +a; }
for (const k of STATES) if (!AREA[k]) throw new Error('UN-Fläche fehlt für ' + k);
const area = k => AREA[k];

// ---------- Weitere geprüfte Mengen ----------
const LANDLOCKED = new Set(enSet(SRC.LANDLOCKED));
const ENG_J = new Set(enSet(SRC.ENGLISH_DEJURE)), ENG_F = new Set(enSet(SRC.ENGLISH_DEFACTO)), FRA = new Set(enSet(SRC.FRENCH)), LEFT = new Set(enSet(SRC.LEFT));
{ // Abgleich mit dem Länderdatensatz: Abweichungen ausgeben
  const dsLL = new Set(STATES.filter(k => BY[k].landlocked));
  const diff = [...LANDLOCKED].filter(k => !dsLL.has(k)).concat([...dsLL].filter(k => !LANDLOCKED.has(k)));
  if (diff.length) console.log('Hinweis Binnenstaaten-Abweichung zum Datensatz:', diff.join(', '));
  const manLeft = new Set(MAN.linksverkehr.items);
  const d2 = [...LEFT].filter(k => !manLeft.has(k)).concat([...manLeft].filter(k => !LEFT.has(k)));
  if (d2.length) throw new Error('Linksverkehr: ADAC und Wikipedia weichen ab: ' + d2.join(', '));
}
const NATO = MAN.nato.items, MONARCHY = new Set(MAN.monarchie.items), REALM = new Set(MAN.monarchie.realms);
const WM = MAN.wm2026.items, UNESCO = Object.fromEntries(MAN.unesco.items), GDP20 = new Set(MAN.bip.items.map(x => x[0])), MIL20 = new Set(MAN.militaer.items.map(x => x[0]));
const EU = new Set(SRC.EU), OPEC = new Set(SRC.OPEC), G20 = new Set(SRC.G20), YUGO = new Set(SRC.YUGO), USSR = new Set(SRC.USSR);

// ---------- Bevölkerung (UN WPP 2024 via OWID), auch 2014 für die Entwicklung ----------
const POP14 = {};
{
  const L = fs.readFileSync(OPATH, 'utf8').split('\n'), h = L[0].split(','), iY = h.indexOf('year'), iI = h.indexOf('iso_code'), iP = h.indexOf('population');
  for (const l of L.slice(1)) { const f = l.split(','); if (+f[iY] === 2014 && f[iI] && f[iI].length === 3) POP14[f[iI]] = +f[iP] || null; }
}
const pop = k => (OW[k] && OW[k].pop) || 0;
STATES.forEach(k => { if (!pop(k)) throw new Error('Keine Bevölkerung für ' + k); });

// ---------- Hilfen für Formulierungen ----------
const { norm } = require('../lib/match.js');
const deName = k => NAME[k] || (BY[k] ? BY[k].translations.deu.common : k);
const letters = s => s.replace(/[\s\-'’.,()]/g, '');
const fmt = (v, d = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const uniq = a => [...new Set(a.filter(Boolean))];
const ok = s => s && s.length >= 3 && !DROP.includes(s.toLowerCase());
const hash = s => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
// Wählt je Eintrag und Hinweistyp eine feste Formulierung, damit Texte zwischen Einträgen variieren
const vary = (seed, arr) => arr[hash(seed) % arr.length];
// Satz mit optionalem Subjekt ("Das Land ...") aus einer Verbphrase
const sent = (S, vp) => S ? S + ' ' + vp : vp[0].toUpperCase() + vp.slice(1);

// Regionen: [Name, "in …", "zu …"]
const REG = {
  'Southern Asia': ['Südasien', 'in Südasien', 'zu Südasien'], 'Middle Africa': ['Zentralafrika', 'in Zentralafrika', 'zu Zentralafrika'],
  'Southeast Europe': ['Südosteuropa', 'in Südosteuropa', 'zu Südosteuropa'], 'Southern Europe': ['Südeuropa', 'in Südeuropa', 'zu Südeuropa'],
  'Western Asia': ['Westasien', 'in Westasien', 'zu Westasien'], 'South America': ['Südamerika', 'in Südamerika', 'zu Südamerika'],
  Caribbean: ['Karibik', 'in der Karibik', 'zur Karibik'], 'Australia and New Zealand': ['Ozeanien', 'in Ozeanien', 'zu Ozeanien'],
  'Central Europe': ['Mitteleuropa', 'in Mitteleuropa', 'zu Mitteleuropa'], 'Eastern Africa': ['Ostafrika', 'in Ostafrika', 'zu Ostafrika'],
  'Western Europe': ['Westeuropa', 'in Westeuropa', 'zu Westeuropa'], 'Western Africa': ['Westafrika', 'in Westafrika', 'zu Westafrika'],
  'Eastern Europe': ['Osteuropa', 'in Osteuropa', 'zu Osteuropa'], 'Central America': ['Mittelamerika', 'in Mittelamerika', 'zu Mittelamerika'],
  'South-Eastern Asia': ['Südostasien', 'in Südostasien', 'zu Südostasien'], 'Southern Africa': ['südliches Afrika', 'im südlichen Afrika', 'zum südlichen Afrika'],
  'North America': ['Nordamerika', 'in Nordamerika', 'zu Nordamerika'], 'Eastern Asia': ['Ostasien', 'in Ostasien', 'zu Ostasien'],
  'Northern Europe': ['Nordeuropa', 'in Nordeuropa', 'zu Nordeuropa'], 'Northern Africa': ['Nordafrika', 'in Nordafrika', 'zu Nordafrika'],
  Melanesia: ['Melanesien', 'in Melanesien (Ozeanien)', 'zu Melanesien'], Micronesia: ['Mikronesien', 'in Mikronesien (Ozeanien)', 'zu Mikronesien'],
  'Central Asia': ['Zentralasien', 'in Zentralasien', 'zu Zentralasien'], Polynesia: ['Polynesien', 'in Polynesien (Ozeanien)', 'zu Polynesien']
};
const CUR_AKK = { 'der Euro': 'den Euro', 'der US-Dollar': 'den US-Dollar', 'der CFA-Franc': 'den CFA-Franc', 'das Pfund Sterling': 'das Pfund Sterling', 'der Schweizer Franken': 'den Schweizer Franken',
  'der Yen': 'den Yen', 'der Renminbi (Yuan)': 'den Renminbi (Yuan)', 'der Real': 'den Real', 'die Indische Rupie': 'die Indische Rupie', 'ein Dollar': 'einen Dollar', 'ein Franc': 'einen Franc',
  'ein Pfund': 'ein Pfund', 'eine Rupie': 'eine Rupie', 'ein Dinar': 'einen Dinar', 'ein Dirham': 'einen Dirham', 'ein Peso': 'einen Peso', 'ein Schilling': 'einen Schilling',
  'ein Riyal': 'einen Riyal', 'ein Rial': 'einen Rial', 'eine Krone': 'eine Krone', 'die Rupiah': 'die Rupiah', 'ein Won': 'einen Won', 'ein Rubel': 'einen Rubel', 'eine Lira': 'eine Lira' };
const fmtM = m => m >= 1000 ? fmt(m / 1000, 1) + ' Mrd.' : m < 1 ? fmt(m * 1000) + '.000' : fmt(m) + ' Mio.';
function popBand(p) {
  const m = p / 1e6, B = [0.1, 1, 5, 10, 20, 50, 100, 200, 500, 1500];
  if (m < 0.1) return 'weniger als 100.000';
  for (let i = 0; i < B.length - 1; i++) if (m < B[i + 1]) return 'zwischen ' + fmtM(B[i]) + ' und ' + fmtM(B[i + 1]);
  return 'mehr als 1,5 Mrd.';
}
function areaBand(a) {
  const B = [0, 1000, 10000, 50000, 100000, 300000, 600000, 1000000, 3000000, 20000000];
  for (let i = 0; i < B.length - 1; i++) if (a < B[i + 1]) return i === 0 ? 'kleiner als 1.000 km²' : 'zwischen ' + fmt(B[i]) + ' und ' + fmt(B[i + 1]) + ' km²';
  return 'über 20 Mio. km²';
}
const band = (v, B, u) => { for (let i = 0; i < B.length - 1; i++) if (v < B[i + 1]) return i === 0 ? 'unter ' + fmt(B[1]) + ' ' + u : 'zwischen ' + fmt(B[i]) + ' und ' + fmt(B[i + 1]) + ' ' + u; return 'über ' + fmt(B[B.length - 1]) + ' ' + u; };
// Vergleich mit bekannten Staaten (z. B. "etwa so groß wie Italien")
const REF = ['DEU', 'FRA', 'ITA', 'ESP', 'GBR', 'POL', 'NLD', 'BEL', 'AUT', 'CHE', 'SWE', 'NOR', 'PRT', 'GRC', 'TUR', 'JPN', 'USA', 'BRA', 'IND', 'CHN', 'RUS', 'CAN', 'AUS', 'MEX', 'ARG', 'EGY', 'ZAF', 'NGA', 'DNK', 'IRL', 'HUN', 'CZE'];
const FRAC = [[0.25, 'ein Viertel'], [0.33, 'ein Drittel'], [0.5, 'halb'], [2, 'doppelt'], [3, 'dreimal'], [4, 'viermal'], [5, 'fünfmal'], [10, 'zehnmal']];
const REFN = { GBR: 'das Vereinigte Königreich', CHE: 'die Schweiz', TUR: 'die Türkei', USA: 'die USA', NLD: 'die Niederlande' };
const refName = r => REFN[r] || deName(r);
function compare(k, val, f, what, selfName) {
  const own = norm(selfName || '');
  const refs = REF.filter(r => r !== k && !own.includes(norm(deName(r))) && !norm(deName(r)).includes(own || '#'));
  const near = refs.map(r => ({ r, q: val / f(r) })).filter(x => x.q > 0.88 && x.q < 1.13).sort((a, b) => Math.abs(1 - a.q) - Math.abs(1 - b.q))[0];
  if (near) return what === 'area' ? 'ist ungefähr so groß wie ' + refName(near.r) : 'hat ungefähr so viele Einwohner wie ' + refName(near.r);
  if (k === 'DEU') return null;
  const q = val / f('DEU');
  const fr = FRAC.find(([x]) => Math.abs(q / x - 1) < 0.12);
  if (!fr) return null;
  const s = fr[1] === 'halb' ? 'halb so' : fr[1] + (fr[0] < 1 ? ' so' : ' so');
  return what === 'area' ? 'ist etwa ' + s + ' groß wie Deutschland' : 'hat etwa ' + s + ' viele Einwohner wie Deutschland';
}

// ---------- Hinweise für einen Staat ----------
// Jeder Hinweis: t = Typ, k = Art (geo, demo, pol, eco, hist, cult, lang), w = Stärke 1 (vage) bis 3 (konkret)
function countryHints(k, skip = [], S = null) {
  const c = BY[k], H = [], J = [], name = deName(k), seed = k + (S || '');
  const add = (arr, t, kind, w, vp) => { if (vp && !skip.includes(t)) arr.push({ t, k: kind, w, x: sent(S, vp) }); };
  const R = REG[c.subregion];
  if (R) add(H, 'region', 'geo', 1, vary(seed + 'r', ['liegt ' + R[1], 'gehört geografisch ' + R[2], 'ist ' + R[1] + ' zu finden']));
  const ll = c.latlng || [];
  if (ll.length === 2) add(H, 'hemi', 'geo', 1, vary(seed + 'h', [
    'liegt ' + (ll[0] >= 0 ? 'nördlich' : 'südlich') + ' des Äquators und ' + (ll[1] >= 0 ? 'östlich' : 'westlich') + ' des Nullmeridians',
    'befindet sich auf der ' + (ll[0] >= 0 ? 'Nord' : 'Süd') + 'halbkugel, ' + (ll[1] >= 0 ? 'östlich' : 'westlich') + ' von Greenwich']));
  const nb = (c.borders || []).filter(isState);
  add(H, 'nb', 'geo', 2, nb.length ? vary(seed + 'n', ['grenzt an ' + nb.length + (nb.length === 1 ? ' anderen Staat' : ' andere Staaten'), 'hat ' + nb.length + ' direkte' + (nb.length === 1 ? 'n Nachbarstaat' : ' Nachbarstaaten'), 'teilt Landgrenzen mit ' + nb.length + (nb.length === 1 ? ' Staat' : ' Staaten')])
    : vary(seed + 'n', ['hat keine Landgrenze zu einem anderen Staat', 'teilt mit keinem Staat eine Landgrenze']));
  add(H, 'coast', 'geo', 1, LANDLOCKED.has(k) ? vary(seed + 'c', ['hat keinen Zugang zum offenen Meer', 'ist ein Binnenstaat']) : vary(seed + 'c', ['hat eine Meeresküste', 'grenzt ans Meer']));
  const ab = areaBand(area(k));
  add(H, 'area', 'geo', 1, /^(kleiner|über)/.test(ab) ? 'ist ' + ab.replace('über', 'größer als') : vary(seed + 'a', ['ist ' + ab + ' groß', 'umfasst ' + ab]));
  add(H, 'areacmp', 'geo', 2, compare(k, area(k), area, 'area', name));
  add(H, 'pop', 'demo', 1, vary(seed + 'p', ['hat ' + popBand(pop(k)) + ' Einwohner', 'zählt ' + popBand(pop(k)) + ' Einwohner']));
  add(H, 'popcmp', 'demo', 2, compare(k, pop(k), pop, 'pop', name));
  add(H, 'density', 'demo', 1, 'hat eine Bevölkerungsdichte ' + band(pop(k) / area(k), [0, 10, 50, 100, 200, 500, 1000], 'Einwohnern pro km²').replace(/^unter/, 'von unter').replace(/^zwischen/, 'zwischen').replace(/^über/, 'von über'));
  if (POP14[k]) {
    const g = Math.round((pop(k) / POP14[k] - 1) * 20) * 5;
    add(H, 'growth', 'demo', 2, Math.abs(g) < 5 ? 'hat seit 2014 eine nahezu unveränderte Einwohnerzahl' : g > 0 ? vary(seed + 'g', ['ist seit 2014 um etwa ' + g + ' % gewachsen', 'hat seit 2014 rund ' + g + ' % mehr Einwohner']) : 'hat seit 2014 rund ' + (-g) + ' % Einwohner verloren');
  }
  const stem = norm(name).slice(0, 3);
  const langs = (LANGFIX[k] || uniq(Object.values(c.languages || {}).map(l => LANG[l])).sort((a, b) => LORD.indexOf(a) - LORD.indexOf(b))).filter(l => !skip.includes('lang:' + l) && !norm(l).startsWith(stem));
  if (langs.length) add(H, 'lang', 'lang', 2, vary(seed + 'l', ['hat ' + langs.slice(0, 2).join(' und ') + ' als Amtssprache' + (langs.length > 1 ? 'n' : ''), 'spricht offiziell ' + langs.slice(0, 2).join(' und ')]));
  const cur = curDe(c);
  // Landesspezifische Währungen (Yen, Real …) verraten zu viel: nur als Joker. Allgemeine (Euro, Dollar, Franc …) als Tipp.
  const SPECIFIC = ['der Yen', 'der Renminbi (Yuan)', 'der Real', 'die Indische Rupie', 'der Schweizer Franken', 'das Pfund Sterling', 'die Rupiah', 'ein Won', 'eine Lira'];
  if (cur && CUR_AKK[cur]) add(SPECIFIC.includes(cur) ? J : H, 'cur', 'eco', SPECIFIC.includes(cur) ? 3 : 1, vary(seed + 'w', ['nutzt ' + CUR_AKK[cur] + ' als Währung', 'hat ' + CUR_AKK[cur] + ' als Zahlungsmittel']));
  // Mitgliedschaften und Zugehörigkeiten (aus geprüften Listen)
  if (EU.has(k)) add(H, 'eu', 'pol', 2, vary(seed + 'e', ['ist Mitglied der Europäischen Union', 'gehört zur EU']));
  else if (c.region === 'Europe') add(H, 'eu', 'pol', 2, 'ist kein Mitglied der Europäischen Union');
  if (NATO[k]) add(H, 'nato', 'pol', 2, NATO[k] === 1949 ? 'gehört zu den Gründungsmitgliedern der NATO' : 'ist seit ' + NATO[k] + ' NATO-Mitglied');
  if (REALM.has(k)) add(H, 'mon', 'pol', 2, 'hat den britischen Monarchen als Staatsoberhaupt');
  else if (MONARCHY.has(k)) add(H, 'mon', 'pol', 2, vary(seed + 'm', ['ist eine Monarchie', 'wird von einem Monarchen als Staatsoberhaupt repräsentiert']));
  if (OPEC.has(k)) add(H, 'opec', 'eco', 2, 'ist Mitglied der OPEC');
  if (G20.has(k)) add(H, 'g20', 'eco', 2, 'gehört zur Gruppe der G20');
  if (GDP20.has(k)) add(H, 'gdp20', 'eco', 2, 'zählt zu den 20 größten Volkswirtschaften der Welt');
  if (MIL20.has(k)) add(H, 'sipri', 'eco', 2, 'hat eines der 20 höchsten Militärbudgets der Welt');
  if (OW[k] && OW[k].co2pc != null) add(H, 'co2', 'eco', 1, 'stößt pro Kopf ' + band(OW[k].co2pc, [0, 1, 3, 6, 10, 15], 't') + ' CO₂ im Jahr aus');
  if (USSR.has(k)) add(H, 'ussr', 'hist', 2, 'war bis 1991 Teil der Sowjetunion');
  if (YUGO.has(k)) add(H, 'yugo', 'hist', 2, 'gehörte bis zu ihrem Zerfall zu Jugoslawien');
  if (LEFT.has(k)) add(H, 'left', 'cult', 2, 'hat Linksverkehr');
  if (WM[k]) add(H, 'wm', 'cult', 1, 'war bei der Fußball-WM 2026 dabei');
  if (UNESCO[k]) add(H, 'unesco', 'cult', 2, 'hat ' + UNESCO[k] + ' UNESCO-Welterbestätten');
  for (const [i, [kind, txt]] of (SRC.FACTS[k] || []).entries()) {
    const arr = kind === 'cult' ? J : H;
    if (!skip.includes('fact')) arr.push({ t: 'fact' + i, k: kind, w: kind === 'cult' ? 3 : 2, x: S ? 'Über das Land: ' + txt : txt });
  }
  // Joker
  const L = letters(name);
  add(J, 'letters', 'letters', 3, vary(seed + 'L', ['beginnt mit „' + L[0].toUpperCase() + '“ und hat ' + L.length + ' Buchstaben', 'hat ' + L.length + ' Buchstaben, der erste ist ein „' + L[0].toUpperCase() + '“']));
  add(J, 'last', 'letters', 2, 'endet auf „' + L.slice(-1) + '“');
  const ns = nb.map(x => ({ x, p: pop(x) })).filter(o => !norm(deName(o.x)).includes(norm(name))).sort((a, b) => b.p - a.p);
  if (ns.length) add(J, 'neigh', 'geo', 3, ns.length === 1 ? 'hat nur einen Nachbarstaat: ' + deName(ns[0].x) : vary(seed + 'N', ['grenzt u. a. an ' + deName(ns[0].x) + ' und ' + deName(ns[1].x), 'hat unter anderem ' + deName(ns[0].x) + ' und ' + deName(ns[1].x) + ' als Nachbarn']));
  const cap = CAP_MAIN[k] || CAP_DE[(c.capital || [])[0]] || (c.capital || [])[0];
  if (cap && !S) add(J, 'capinit', 'geo', 3, 'hat eine Hauptstadt, die mit „' + cap[0] + '“ beginnt');
  const idd = c.idd || {};
  if (idd.root && (idd.suffixes || []).length === 1) add(J, 'phone', 'cult', 3, 'hat die internationale Telefonvorwahl ' + idd.root + idd.suffixes[0]);
  // Kein Hinweis darf den Namen enthalten
  const nn = norm(name), leak = h => nn.length >= 4 && norm(h.x).includes(nn);
  return { h: H.filter(h => !leak(h)), j: J.filter(h => !leak(h)) };
}
const valueHints = (v, u, d, bandFn) => {
  const r = x => x >= 100000 ? Math.round(x / 1000) * 1000 : x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : x >= 10 ? Math.round(x) : Math.round(x * 10) / 10;
  const [a, b] = bandFn ? bandFn(v) : [r(v * 0.8), r(v * 1.25)];
  return { h: [{ t: 'vband', k: 'stat', w: 1, x: 'Wert zwischen ' + fmt(a, 1) + ' und ' + fmt(b, 1) + ' ' + u }], j: [{ t: 'value', k: 'stat', w: 3, x: 'Wert: ' + fmt(v, d) + ' ' + u }] };
};

// ---------- Listen ----------
const LISTS = [], DICT = {};
const addDict = (key, names) => { DICT[key] = uniq([...(DICT[key] || []), ...names]); };
function countryAliases(k) {
  const c = BY[k]; if (!c) return uniq([deName(k), ...(ALIAS[k] || [])]);
  // Ausdrücklich gepflegte Aliase (z. B. UK, US) gelten auch unter 3 Zeichen
  return uniq([...[deName(k), c.translations.deu.common, c.translations.deu.official, c.name.common, c.name.official, ...(c.altSpellings || [])].filter(ok), ...(ALIAS[k] || []).filter(a => !DROP.includes(a.toLowerCase()))]);
}
STATES.forEach(k => addDict(k, countryAliases(k)));
function capNames(k) {
  const c = BY[k], caps = c.capital || [], main = CAP_MAIN[k] || CAP_DE[caps[0]] || caps[0];
  return { main, al: uniq([main, ...caps, ...caps.map(x => CAP_DE[x]), ...caps.flatMap(x => CAP_ALIAS[CAP_DE[x] || x] || []), ...(CAP_EXTRA[k] || [])]) };
}
STATES.forEach(k => addDict('cap:' + k, capNames(k).al));

function countryItem(k, opt = {}) {
  const H = countryHints(k, opt.skip || []);
  const it = { key: k, name: deName(k), al: countryAliases(k), h: H.h, j: H.j };
  if (opt.v != null) { it.v = opt.v; const V = valueHints(opt.v, opt.u, opt.dec || 0); it.h.push(...V.h); it.j.push(...V.j); }
  if (opt.extra) it.h.push(...opt.extra); if (opt.jextra) it.j.push(...opt.jextra);
  return it;
}
function capItem(k) {
  const { main, al } = capNames(k);
  const H = countryHints(k, ['coast', 'cur', 'last', 'capinit'], 'Das Land');
  const nm = norm(main), noCap = h => !(nm.length >= 4 && norm(h.x).includes(nm));
  const h = [{ t: 'cregion', k: 'geo', w: 1, x: 'Hauptstadt eines Landes ' + (REG[BY[k].subregion] || ['', 'in ' + CONT[BY[k].region]])[1] }, ...H.h.filter(x => x.t !== 'region')].filter(noCap);
  const L = letters(main);
  const j = [{ t: 'cletters', k: 'letters', w: 3, x: 'Der Stadtname beginnt mit „' + L[0].toUpperCase() + '“ und hat ' + L.length + ' Buchstaben' }, ...H.j].filter(noCap);
  const extra = (CAP_EXTRA[k] || []).filter(x => x !== main && x !== 'Bern');
  return { key: 'cap:' + k, name: main + (extra.length ? ' (auch: ' + extra[0] + ')' : ''), al, h, j };
}
// fixed: Anzahl durch Definition festgelegt -> immer vollständig spielen. Ranglisten immer, Mengen bis 50 Einträge.
function list(o) {
  const L = Object.assign({ type: 'set', y: YEAR }, o);
  if (L.type === 'rank') {
    const asc = !!L.asc;
    L.items.sort((a, b) => asc ? a.v - b.v : b.v - a.v);
    L.items.forEach(it => it.rank = 1 + L.items.filter(x => asc ? x.v < it.v : x.v > it.v).length);
  }
  const seen = new Set();
  L.items.forEach(it => { if (seen.has(it.key)) throw new Error('Doppelter Eintrag ' + it.key + ' in ' + L.id); seen.add(it.key); });
  L.count = L.items.length;
  if (L.fixed === undefined) L.fixed = L.type === 'rank' || L.count <= 50;
  if (!L.ver) throw new Error('Prüfstatus fehlt: ' + L.id);
  if (L.map === undefined) L.map = L.items.every(it => isState(it.key));
  // Kein Hinweis darf den gesuchten Namen (oder einen Alias ab 4 Zeichen) enthalten
  for (const it of L.items) {
    const ns = uniq([it.name.replace(/ \(auch:.*\)$/, ''), ...it.al].map(norm).filter(x => x.length >= 4));
    const bad = h => ns.some(n => norm(h.x).includes(n));
    it.h = it.h.filter(h => !bad(h)); it.j = it.j.filter(h => !bad(h));
  }
  LISTS.push(L);
}
function topN(arr, n, val, asc) {
  const s = arr.slice().sort((a, b) => asc ? val(a) - val(b) : val(b) - val(a));
  if (s.length <= n) return s;
  const cut = val(s[n - 1]); return s.filter((x, i) => i < n || val(x) === cut);
}

const POPSRC = 'UN World Population Prospects 2024 (Stand 2024), via Our World in Data';
const CSRC = 'mledoze/countries (Länderdatensatz, UN-Geoschema)';
const ASRC = 'UN Statistics Division, Demographic Yearbook 2022 (Gesamtfläche), via Wikipedia';
const STATE_DEF = 'Staaten = 193 UN-Mitglieder plus Vatikanstadt.';
const V = (s, n) => ({ s, n });
const reg = (r, f = () => true) => STATES.filter(k => BY[k].region === r && f(BY[k]));

list({ id: 'europa', n: 'Staaten Europas', d: 0, cat: 'Kontinente', src: CSRC, ver: V('geprüft', 'Zuordnung nach UN-Geoschema; Anzahl (44 UN-Mitglieder + Vatikanstadt) abgeglichen'), desc: 'Alle Staaten Europas nach UN-Geoschema. ' + STATE_DEF + ' Russland und Zypern zählen zu Europa; Türkei, Georgien, Armenien, Aserbaidschan und Kasachstan zu Asien. Kosovo ist nicht enthalten.', items: reg('Europe').map(k => countryItem(k)) });
list({ id: 'afrika', n: 'Staaten Afrikas', d: 0, cat: 'Kontinente', src: CSRC, ver: V('geprüft', '54 UN-Mitglieder, Westsahara ausgeschlossen'), desc: 'Alle 54 UN-Mitgliedstaaten Afrikas. Westsahara ist nicht enthalten.', items: reg('Africa').map(k => countryItem(k)) });
list({ id: 'nordamerika', n: 'Staaten Nordamerikas (inkl. Mittelamerika & Karibik)', d: 0, cat: 'Kontinente', src: CSRC, ver: V('geprüft', '23 souveräne Staaten'), desc: 'Alle 23 souveränen Staaten Nord- und Mittelamerikas einschließlich der Karibik. Abhängige Gebiete wie Grönland oder Puerto Rico zählen nicht.', items: reg('Americas', c => c.subregion !== 'South America').map(k => countryItem(k)) });
list({ id: 'suedamerika', n: 'Staaten Südamerikas', d: 0, cat: 'Kontinente', src: CSRC, ver: V('geprüft', '12 souveräne Staaten'), desc: 'Alle 12 souveränen Staaten Südamerikas. Französisch-Guayana (Teil Frankreichs) zählt nicht.', items: reg('Americas', c => c.subregion === 'South America').map(k => countryItem(k)) });
list({ id: 'asien', n: 'Staaten Asiens', d: 1, cat: 'Kontinente', src: CSRC, ver: V('geprüft', 'Zuordnung nach UN-Geoschema'), desc: 'Alle Staaten Asiens nach UN-Geoschema (inkl. Westasien: Türkei, Kaukasus, arabische Halbinsel). Taiwan und Palästina sind nicht enthalten, Russland zählt zu Europa.', items: reg('Asia').map(k => countryItem(k)) });
list({ id: 'ozeanien', n: 'Staaten Ozeaniens', d: 1, cat: 'Kontinente', src: CSRC, ver: V('geprüft', '14 souveräne Staaten'), desc: 'Alle 14 souveränen Staaten Ozeaniens.', items: reg('Oceania').map(k => countryItem(k)) });

list({ id: 'hauptstaedte', n: 'Hauptstädte der Welt', d: 0, cat: 'Hauptstädte', src: CSRC + '; strittige Fälle einzeln geprüft (u. a. Indonesien, Äquatorialguinea, Eswatini, Bolivien)', ver: V('geprüft', 'Datensatz plus Einzelprüfung der Sonderfälle; Jakarta laut Verfassungsgericht (Mai 2026) weiter Hauptstadt'), desc: 'Hauptstädte aller ' + STATES.length + ' Staaten (' + STATE_DEF + '). Bei geteiltem Hauptstadt- und Regierungssitz wird jeder dieser Orte akzeptiert (z. B. Bolivien: Sucre/La Paz, Niederlande: Amsterdam/Den Haag, Südafrika: Pretoria/Kapstadt/Bloemfontein, Eswatini: Mbabane/Lobamba, Äquatorialguinea: Ciudad de la Paz/Malabo).', items: STATES.map(capItem) });
list({ id: 'hauptstaedte_europa', n: 'Hauptstädte Europas', d: 0, cat: 'Hauptstädte', src: CSRC, ver: V('geprüft', 'wie „Hauptstädte der Welt“'), desc: 'Hauptstädte aller Staaten Europas nach UN-Geoschema (wie Liste „Staaten Europas“).', items: reg('Europe').map(capItem) });

list({ id: 'binnen', n: 'Binnenstaaten', d: 1, cat: 'Natur & Lage', src: 'Wikipedia: Landlocked country (44 souveräne Staaten)', ver: V('geprüft', 'mit Länderdatensatz deckungsgleich'), desc: 'Staaten ohne direkten Zugang zum offenen Meer, inkl. Vatikanstadt. Anrainer des Kaspischen Meeres (z. B. Kasachstan) gelten als Binnenstaaten.', items: STATES.filter(k => LANDLOCKED.has(k)).map(k => countryItem(k, { skip: ['coast'] })) });
list({ id: 'kueste', n: 'Staaten mit Meereszugang', d: 0, cat: 'Natur & Lage', src: 'abgeleitet: alle Staaten ohne die 44 Binnenstaaten', ver: V('geprüft', 'Gegenstück zur geprüften Binnenstaaten-Liste'), desc: 'Alle Staaten, die keine Binnenstaaten sind. ' + STATE_DEF, items: STATES.filter(k => !LANDLOCKED.has(k)).map(k => countryItem(k, { skip: ['coast'] })) });
list({ id: 'ohnegrenze', n: 'Inselstaaten (Staaten ohne Landgrenze)', d: 0, cat: 'Natur & Lage', src: CSRC + ' (Grenzdaten)', ver: V('geprüft', 'Grenzdaten mit WorldAtlas abgeglichen'), desc: 'Staaten ohne Landgrenze zu einem anderen Staat. Eindeutige Definition: Australien, Japan, Singapur zählen; Irland, Haiti, Papua-Neuguinea oder Osttimor nicht, weil sie ihre Insel mit einem Nachbarstaat teilen. Zypern zählt, weil die britischen Militärbasen kein Staat sind.', items: STATES.filter(k => !BY[k].borders.filter(isState).length).map(k => countryItem(k, { skip: ['nb', 'coast'] })) });

const euro = STATES.filter(k => BY[k].currencies && BY[k].currencies.EUR && k !== 'ZWE');
list({ id: 'euro', n: 'Staaten mit dem Euro', d: 0, cat: 'Politik & Bündnisse', src: 'Europäische Zentralbank / EU (Bulgarien seit 1.1.2026); Währungsabkommen der Kleinstaaten', ver: V('geprüft', '21 Euroländer + Andorra, Monaco, San Marino, Vatikanstadt, Montenegro'), desc: 'Staaten, in denen der Euro offizielles Zahlungsmittel ist: die 21 Euroländer (seit 2026 mit Bulgarien), Andorra, Monaco, San Marino und Vatikanstadt (Währungsabkommen) sowie Montenegro (einseitig). Kosovo zählt nach unserer Staatendefinition nicht.', items: euro.map(k => countryItem(k, { skip: ['cur'] })) });
list({ id: 'englisch', n: 'Staaten mit Englisch als Amtssprache', d: 0, cat: 'Sprachen', src: 'Wikipedia: List of countries and territories where English is an official language (53 de jure, 14 de facto)', ver: V('geprüft', 'ersetzt den bisherigen Datensatz (59 Staaten)'), desc: 'Staaten, in denen Englisch Amtssprache ist, de jure (53) oder de facto (14, z. B. USA, Vereinigtes Königreich, Australien).', items: STATES.filter(k => ENG_J.has(k) || ENG_F.has(k)).map(k => countryItem(k, { skip: ['lang:Englisch'], extra: [{ t: 'defacto', k: 'lang', w: 2, x: ENG_F.has(k) ? 'Englisch ist hier nur de facto Amtssprache, nicht per Gesetz' : 'Englisch ist hier gesetzlich als Amtssprache festgelegt' }] })) });
list({ id: 'franzoesisch', n: 'Staaten mit Französisch als Amtssprache', d: 0, cat: 'Sprachen', src: 'Wikipedia: List of countries and territories where French is an official language (26)', ver: V('geprüft', 'Mali und Niger nach Abschaffung von Französisch entfernt'), desc: 'Die 26 Staaten, in denen Französisch Amtssprache ist. Mali (2023) und Niger (2025) haben Französisch als Amtssprache abgeschafft und sind nicht enthalten.', items: STATES.filter(k => FRA.has(k)).map(k => countryItem(k, { skip: ['lang:Französisch'] })) });

list({ id: 'flaeche', n: 'Größte Staaten der Welt (Fläche)', d: 0, cat: 'Fläche', type: 'rank', u: 'km²', src: ASRC, ver: V('geprüft', 'Werte aus UN Demographic Yearbook 2022'), desc: 'Die 30 flächengrößten Staaten nach Gesamtfläche (Land und Binnengewässer) laut UN Statistics Division.', items: topN(STATES, 30, area).map(k => countryItem(k, { v: area(k), u: 'km²', skip: ['area', 'areacmp'] })) });
list({ id: 'kleinste', n: 'Kleinste Staaten der Welt', d: 0, cat: 'Fläche', type: 'rank', asc: true, u: 'km²', src: ASRC, ver: V('geprüft', 'Werte aus UN Demographic Yearbook 2022'), desc: 'Die 20 flächenkleinsten Staaten. ' + STATE_DEF, items: topN(STATES, 20, area, true).map(k => countryItem(k, { v: area(k), u: 'km²', dec: 2, skip: ['area', 'areacmp'] })) });
list({ id: 'afrika_flaeche', n: 'Staaten Afrikas nach Fläche', d: 2, cat: 'Fläche', type: 'rank', u: 'km²', src: ASRC, ver: V('geprüft', 'Werte aus UN Demographic Yearbook 2022'), desc: 'Alle 54 Staaten Afrikas nach Gesamtfläche; Marokko ohne Westsahara.', items: reg('Africa').map(k => countryItem(k, { v: area(k), u: 'km²', skip: ['area', 'areacmp'] })) });

const mio = k => Math.round(pop(k) / 1e5) / 10;
const PV = V('geprüft', 'offizielle UN-Bevölkerungsschätzung (World Population Prospects 2024)');
list({ id: 'bevoelkerung', n: 'Bevölkerungsreichste Staaten (Top 50)', d: 0, cat: 'Bevölkerung', type: 'rank', u: 'Mio. Einw.', src: POPSRC, ver: PV, desc: 'Die 50 bevölkerungsreichsten Staaten, Stand 2024.', items: topN(STATES, 50, pop).map(k => countryItem(k, { v: mio(k), u: 'Mio. Einw.', dec: 1, skip: ['pop', 'popcmp'] })) });
list({ id: 'ueber10mio', n: 'Staaten mit mehr als 10 Mio. Einwohnern', d: 0, cat: 'Bevölkerung', src: POPSRC, ver: PV, desc: 'Alle Staaten mit mehr als 10 Millionen Einwohnern, Stand 2024.', items: STATES.filter(k => pop(k) > 1e7).map(k => countryItem(k, { skip: ['pop'] })) });
list({ id: 'pop5bis10', n: 'Staaten mit 5 bis 10 Mio. Einwohnern', d: 1, cat: 'Bevölkerung', src: POPSRC, ver: PV, desc: 'Alle Staaten mit mindestens 5 und höchstens 10 Millionen Einwohnern, Stand 2024.', items: STATES.filter(k => pop(k) >= 5e6 && pop(k) <= 1e7).map(k => countryItem(k, { skip: ['pop'] })) });
list({ id: 'unter1mio', n: 'Staaten mit weniger als 1 Mio. Einwohnern', d: 0, cat: 'Bevölkerung', src: POPSRC, ver: PV, desc: 'Alle Staaten mit weniger als 1 Million Einwohnern, Stand 2024. ' + STATE_DEF, items: STATES.filter(k => pop(k) < 1e6).map(k => countryItem(k, { skip: ['pop'] })) });
const dens = k => pop(k) / area(k);
list({ id: 'dichte', n: 'Höchste Bevölkerungsdichte', d: 1, cat: 'Bevölkerung', type: 'rank', u: 'Einw./km²', src: POPSRC + '; Fläche: ' + ASRC, ver: V('geprüft', 'berechnet aus geprüfter Bevölkerung und UN-Fläche'), desc: 'Die 20 Staaten mit der höchsten Bevölkerungsdichte (Einwohner 2024 je km² Gesamtfläche).', items: topN(STATES, 20, dens).map(k => countryItem(k, { v: Math.round(dens(k)), u: 'Einw./km²', skip: ['density'] })) });

const nbc = k => BY[k].borders.filter(isState).length;
list({ id: 'nachbarn', n: 'Meiste Nachbarstaaten (mind. 6)', d: 2, cat: 'Natur & Lage', type: 'rank', u: 'Nachbarstaaten', src: CSRC + '; abgeglichen mit WorldAtlas (CIA World Factbook)', ver: V('geprüft', 'alle Werte stimmen bei gleicher Definition überein'), desc: 'Staaten nach Zahl der Landgrenzen zu anderen Staaten. Gezählt werden nur Staaten (' + STATE_DEF + ') und nur Grenzen des Kernterritoriums: Kosovo und Westsahara zählen nicht, ebenso wenig Grenzen über Überseegebiete (z. B. Brasilien–Frankreich über Französisch-Guayana). Enthalten sind alle Staaten mit mindestens 6 Nachbarn; Gleichstände teilen sich einen Rang.', items: STATES.filter(k => nbc(k) >= 6).map(k => countryItem(k, { v: nbc(k), u: 'Nachbarstaaten', skip: ['nb'] })) });

const co2 = k => (OW[k] && OW[k].co2) || 0, co2pc = k => (OW[k] && OW[k].co2pc) || 0;
const CSRC2 = 'Global Carbon Budget 2025 (Jahr 2024) via Our World in Data';
const CV = V('geprüft', 'wissenschaftliche Primärdaten des Global Carbon Project');
list({ id: 'co2', n: 'Größte CO₂-Emittenten', d: 2, cat: 'Umwelt', type: 'rank', u: 'Mio. t CO₂', src: CSRC2, ver: CV, desc: 'Fossile CO₂-Emissionen (ohne Landnutzung) im Jahr 2024, Gesamtmenge pro Staat.', items: topN(STATES, 20, co2).map(k => countryItem(k, { v: Math.round(co2(k)), u: 'Mio. t CO₂', skip: ['co2'] })) });
list({ id: 'co2pk', n: 'Höchste CO₂-Emissionen pro Kopf', d: 2, cat: 'Umwelt', type: 'rank', u: 't CO₂ pro Kopf', src: CSRC2, ver: CV, desc: 'Fossile CO₂-Emissionen pro Einwohner 2024. Nur Staaten mit mindestens 1 Mio. Einwohnern, damit Kleinststaaten das Ranking nicht verzerren.', items: topN(STATES.filter(k => pop(k) >= 1e6), 20, co2pc).map(k => countryItem(k, { v: Math.round(co2pc(k) * 10) / 10, u: 't CO₂ pro Kopf', dec: 1, skip: ['co2'] })) });

// ---------- Handrecherchierte Listen ----------
const M = MAN;
list({ id: 'nato', n: M.nato.n, d: M.nato.d, cat: M.nato.cat, src: M.nato.src, y: M.nato.y, ver: V('geprüft', '32 Mitglieder, zwei Quellen'), desc: M.nato.desc, items: Object.keys(M.nato.items).map(k => countryItem(k, { skip: ['nato'], extra: M.nato.extra(M.nato.items[k]).map(x => ({ ...x, k: 'pol', w: 2 })), jextra: M.nato.jextra(M.nato.items[k]).map(x => ({ ...x, k: 'hist', w: 3 })) })) });
list({ id: 'monarchie', n: M.monarchie.n, d: M.monarchie.d, cat: M.monarchie.cat, src: M.monarchie.src, y: M.monarchie.y, ver: V('geprüft', '43 Staaten laut Wikipedia, Stand 2026'), desc: M.monarchie.desc, items: M.monarchie.items.map(k => countryItem(k, { skip: ['mon'], extra: [{ t: 'realm', k: 'pol', w: 2, x: REALM.has(k) ? 'Staatsoberhaupt ist der britische Monarch (Commonwealth Realm)' : 'Hat ein eigenes Königs-, Fürsten- oder Herrscherhaus' }] })) });
list({ id: 'linksverkehr', n: M.linksverkehr.n, d: M.linksverkehr.d, cat: M.linksverkehr.cat, src: M.linksverkehr.src, y: M.linksverkehr.y, ver: V('geprüft', 'ADAC und Wikipedia deckungsgleich (54)'), desc: M.linksverkehr.desc, items: M.linksverkehr.items.map(k => countryItem(k, { skip: ['left'] })) });
list({ id: 'sowjet', n: M.sowjet.n, d: M.sowjet.d, cat: M.sowjet.cat, src: M.sowjet.src, y: M.sowjet.y, ver: V('geprüft', 'die 15 Unionsrepubliken'), desc: M.sowjet.desc, items: M.sowjet.items.map(k => countryItem(k, { skip: ['ussr'] })) });
list({ id: 'mittelmeer', n: M.mittelmeer.n, d: M.mittelmeer.d, cat: M.mittelmeer.cat, src: M.mittelmeer.src + '; abgeglichen mit Wikipedia: List of Mediterranean countries', y: M.mittelmeer.y, ver: V('geprüft', '21 Staaten'), desc: M.mittelmeer.desc, items: M.mittelmeer.items.map(k => countryItem(k, { skip: ['coast'] })) });
{
  const W = M.wm2026, CONF = { UEFA: 'Europa (UEFA)', CONMEBOL: 'Südamerika (CONMEBOL)', CAF: 'Afrika (CAF)', AFC: 'Asien (AFC)', CONCACAF: 'Nord-/Mittelamerika (CONCACAF)', OFC: 'Ozeanien (OFC)' };
  const items = Object.entries(W.items).map(([k, conf]) => {
    let it;
    if (k === 'ENG' || k === 'SCO') {
      const nm = k === 'ENG' ? 'England' : 'Schottland', al = k === 'ENG' ? ['England'] : ['Schottland', 'Scotland'];
      it = { key: 'wm:' + k, name: nm, al, h: [{ t: 'gb', k: 'pol', w: 2, x: 'Landesteil des Vereinigten Königreichs' }, { t: 'region', k: 'geo', w: 1, x: k === 'ENG' ? 'Liegt im Süden der Insel Großbritannien' : 'Liegt im Norden der Insel Großbritannien' }],
        j: [{ t: 'letters', k: 'letters', w: 3, x: 'Beginnt mit „' + nm[0] + '“ und hat ' + nm.length + ' Buchstaben' }, { t: 'last', k: 'letters', w: 2, x: 'Endet auf „' + nm.slice(-1) + '“' }] };
    } else if (k === 'CUW') {
      it = { key: 'CUW', name: 'Curaçao', al: ['Curaçao', 'Curacao', 'Kurasao'], h: [{ t: 'region', k: 'geo', w: 1, x: 'Liegt in der Karibik vor der Küste Venezuelas' }, { t: 'pop', k: 'demo', w: 2, x: 'Hat weniger als 200.000 Einwohner' }, { t: 'kd', k: 'pol', w: 2, x: 'Autonomes Land im Königreich der Niederlande' }],
        j: [{ t: 'letters', k: 'letters', w: 3, x: 'Beginnt mit „C“ und hat 7 Buchstaben' }, { t: 'first', k: 'cult', w: 3, x: 'Das bevölkerungsärmste Land, das je an einer WM teilnahm' }] };
    } else it = countryItem(k, { skip: ['wm'] });
    it.h.push({ t: 'conf', k: 'cult', w: 2, x: 'Spielt im Kontinentalverband ' + CONF[conf] });
    if (['CAN', 'MEX', 'USA'].includes(k)) it.j.push({ t: 'host', k: 'cult', w: 3, x: 'Einer der drei Gastgeber' });
    return it;
  });
  list({ id: 'wm2026', n: W.n, d: W.d, cat: W.cat, src: W.src, y: W.y, ver: V('geprüft', 'zwei Quellen, identisch'), desc: W.desc, items });
}
list({ id: 'militaer', n: M.militaer.n, d: M.militaer.d, cat: M.militaer.cat, type: 'rank', u: M.militaer.u, src: M.militaer.src, y: M.militaer.y, ver: V('geprüft', 'Plätze 1–15 aus dem SIPRI-Original'), desc: M.militaer.desc + ' Einige Werte (u. a. China, Russland, Ukraine, Saudi-Arabien) sind laut SIPRI Schätzungen.', items: M.militaer.items.map(([k, v]) => countryItem(k, { v, u: M.militaer.u, dec: 1, skip: ['sipri'] })) });
list({ id: 'bip', n: M.bip.n, d: M.bip.d, cat: M.bip.cat, type: 'rank', u: M.bip.u, src: M.bip.src, y: M.bip.y, ver: V('teilweise', 'Werte aus IMF Okt. 2025; die neuere Ausgabe Okt. 2026 bestätigt die Spitze, die übrigen Plätze sind nicht einzeln abgeglichen'), desc: M.bip.desc, items: M.bip.items.map(([k, v]) => countryItem(k, { v, u: M.bip.u, skip: ['gdp20'] })) });
list({ id: 'unesco', n: M.unesco.n, d: M.unesco.d, cat: M.unesco.cat, type: 'rank', u: M.unesco.u, src: M.unesco.src, y: M.unesco.y, ver: V('geprüft', 'zwei unabhängige Quellen identisch'), desc: M.unesco.desc, items: M.unesco.items.map(([k, v]) => countryItem(k, { v, u: M.unesco.u, skip: ['unesco'] })) });
{
  const L = M.achttausender, MB = v => [Math.floor((v - 120) / 50) * 50, Math.ceil((v + 120) / 50) * 50];
  const FIRST = [1953, 1954, 1955, 1956, 1955, 1954, 1960, 1956, 1953, 1950, 1958, 1957, 1956, 1964];
  list({ id: 'achttausender', n: L.n, d: L.d, cat: L.cat, type: 'rank', u: 'm', src: L.src, y: L.y, ver: V('geprüft', 'Standardliste der 14 Achttausender'), desc: L.desc,
    items: L.items.map(([n, al, v, range, cs], i) => ({ key: 'mt:' + i, name: n, al: uniq([n, ...al]), v,
      h: [{ t: 'range', k: 'geo', w: 1, x: 'Liegt im ' + range }, { t: 'land', k: 'geo', w: 2, x: cs.length > 1 ? 'Liegt auf der Grenze zwischen ' + cs.map(deName).join(' und ') : 'Liegt vollständig in ' + deName(cs[0]) }, { t: 'first', k: 'hist', w: 2, x: 'Erstbesteigung im Jahr ' + FIRST[i] }, ...valueHints(v, 'm', 0, MB).h],
      j: [{ t: 'letters', k: 'letters', w: 3, x: 'Der Name beginnt mit „' + n[0] + '“ und hat ' + letters(n).length + ' Zeichen' }, ...valueHints(v, 'm', 0, MB).j] })) });
}
{
  const L = M.inseln;
  list({ id: 'inseln', n: L.n, d: L.d, cat: L.cat, type: 'rank', u: L.u, src: L.src, y: L.y, ver: V('geprüft', 'Flächen aktualisiert, Reihenfolge unverändert'), desc: L.desc,
    items: L.items.map(([n, al, v, where, cs, fact], i) => {
      const cmp = compare('isl' + i, v, area, 'area', n);
      return { key: 'isl:' + i, name: n, al: uniq([n, ...al]), v,
        h: [{ t: 'region', k: 'geo', w: 1, x: 'Liegt in: ' + where }, { t: 'land', k: 'pol', w: 2, x: 'Gehört zu ' + cs.map(c => norm(deName(c)).includes(norm(n)) ? 'einem gleichnamigen Staat' : deName(c)).join(' / ') }, ...valueHints(v, L.u).h,
          ...(cmp ? [{ t: 'areacmp', k: 'geo', w: 2, x: cmp[0].toUpperCase() + cmp.slice(1) }] : []), ...(fact ? [{ t: 'fact', k: 'cult', w: 2, x: 'Besonderheit: ' + fact }] : [])],
        j: [{ t: 'letters', k: 'letters', w: 3, x: 'Der Name beginnt mit „' + n[0] + '“ und hat ' + letters(n).length + ' Buchstaben' }, ...valueHints(v, L.u).j] };
    }) });
}
{
  const L = M.usstaaten, R = { W: 'im Westen der USA', S: 'im Süden der USA', M: 'im Mittleren Westen der USA', N: 'im Nordosten der USA' };
  const CAP = { Alaska: 'Juneau', Texas: 'Austin', Kalifornien: 'Sacramento', Montana: 'Helena', 'New Mexico': 'Santa Fe', Arizona: 'Phoenix', Nevada: 'Carson City', Colorado: 'Denver',
    Oregon: 'Salem', Wyoming: 'Cheyenne', Michigan: 'Lansing', Minnesota: 'Saint Paul', Utah: 'Salt Lake City', Idaho: 'Boise', Kansas: 'Topeka', Nebraska: 'Lincoln', 'South Dakota': 'Pierre',
    Washington: 'Olympia', 'North Dakota': 'Bismarck', Missouri: 'Jefferson City', Florida: 'Tallahassee', Wisconsin: 'Madison', Georgia: 'Atlanta', Illinois: 'Springfield',
    Iowa: 'Des Moines', 'New York': 'Albany', 'North Carolina': 'Raleigh', Arkansas: 'Little Rock', Alabama: 'Montgomery', Louisiana: 'Baton Rouge', Mississippi: 'Jackson',
    Pennsylvania: 'Harrisburg', Ohio: 'Columbus', Virginia: 'Richmond', Tennessee: 'Nashville', Kentucky: 'Frankfort', Maine: 'Augusta', 'South Carolina': 'Columbia' };
  list({ id: 'usstaaten', n: L.n, d: L.d, cat: L.cat, type: 'rank', u: L.u, src: L.src, y: L.y, ver: V('geprüft', 'exakte Werte; frühere Rundung hatte falsche Gleichstände erzeugt'), desc: L.desc,
    items: L.items.map(([n, al, v, r], i) => {
      const cmp = compare('us' + i, v, area, 'area', n);
      return { key: 'us:' + norm(n), name: n, al: uniq([n, ...al]), v,
        h: [{ t: 'region', k: 'geo', w: 1, x: 'Liegt ' + R[r] + ' (Census-Region)' }, ...valueHints(v, L.u).h, { t: 'words', k: 'letters', w: 1, x: n.includes(' ') ? 'Der Name besteht aus zwei Wörtern' : 'Der Name besteht aus einem Wort' },
          ...(cmp ? [{ t: 'areacmp', k: 'geo', w: 2, x: cmp[0].toUpperCase() + cmp.slice(1) }] : [])],
        j: [{ t: 'letters', k: 'letters', w: 3, x: 'Der Name beginnt mit „' + n[0] + '“ und hat ' + letters(n).length + ' Buchstaben' }, ...valueHints(v, L.u).j,
          ...(CAP[n] ? [{ t: 'capital', k: 'geo', w: 3, x: 'Die Hauptstadt heißt ' + CAP[n] }] : [])] };
    }) });
}

// ================== Erweiterung November 2026 ==================
// --- Bündnisse ---
list({ id: 'eu', n: 'EU-Mitgliedstaaten', d: 0, cat: 'Politik & Bündnisse', src: 'Europäische Union (europa.eu), Stand 2026', y: 2026, ver: V('geprüft', '27 Mitglieder seit dem Austritt des Vereinigten Königreichs 2020'), desc: 'Alle 27 Mitgliedstaaten der Europäischen Union.', items: SRC.EU.map(k => countryItem(k, { skip: ['eu'] })) });
list({ id: 'g20', n: 'G20-Staaten', d: 1, cat: 'Wirtschaft', src: 'G20 (g20.org); Mitglieder seit Gründung 1999 unverändert, dazu EU (seit 1999) und Afrikanische Union (seit 2023)', y: 2026, ver: V('geprüft', '19 Staaten'), desc: 'Die 19 Staaten der G20. Die Europäische Union und die Afrikanische Union sind ebenfalls Mitglieder, zählen hier aber nicht, weil sie keine Staaten sind.', items: SRC.G20.map(k => countryItem(k, { skip: ['g20'] })) });
list({ id: 'opec', n: 'OPEC-Mitglieder', d: 2, cat: 'Wirtschaft', src: 'OPEC-Mitgliederliste; Austritt der VAE zum 1. Mai 2026 laut AP/ABC News, PBS und Enerdata', y: 2026, ver: V('geprüft', '11 Mitglieder; VAE zum 1. Mai 2026 ausgetreten'), desc: 'Die 11 Mitgliedstaaten der Organisation erdölexportierender Länder (Stand November 2026). Die Vereinigten Arabischen Emirate sind zum 1. Mai 2026 ausgetreten, Angola 2024, Ecuador 2020, Katar 2019.', items: SRC.OPEC.map(k => countryItem(k, { skip: ['opec'] })) });
list({ id: 'schengen', n: 'Schengen-Staaten', d: 1, cat: 'Politik & Bündnisse', src: 'geographyworlds.com (Juni 2026); Bulgarien und Rumänien seit 1.1.2025 vollständig', y: 2026, ver: V('geprüft', '29 Staaten: 25 EU-Staaten plus Island, Liechtenstein, Norwegen, Schweiz'), desc: 'Die 29 Staaten des Schengen-Raums. Irland und Zypern sind EU-Mitglieder, gehören aber (noch) nicht dazu.', items: [...SRC.EU.filter(k => k !== 'IRL' && k !== 'CYP'), 'ISL', 'LIE', 'NOR', 'CHE'].map(k => countryItem(k)) });
list({ id: 'aequator', n: 'Staaten am Äquator', d: 1, cat: 'Natur & Lage', src: 'vajiramandravi.com, abgeglichen mit Wikipedia: Equator', y: 2026, ver: V('geprüft', '11 Staaten mit Landgebiet'), desc: 'Die 11 Staaten, durch deren Landgebiet der Äquator verläuft. Malediven und Kiribati zählen nicht, weil er dort nur durch Hoheitsgewässer führt. Bei São Tomé und Príncipe verläuft er über die kleine Insel Ilhéu das Rolas.', items: ['ECU', 'COL', 'BRA', 'STP', 'GAB', 'COG', 'COD', 'UGA', 'KEN', 'SOM', 'IDN'].map(k => countryItem(k, { skip: ['hemi'] })) });

// --- Hauptstädte je Kontinent ---
const capBy = (id, n, d, f, desc) => list({ id, n, d, cat: 'Hauptstädte', src: CSRC, ver: V('geprüft', 'wie „Hauptstädte der Welt“'), desc, items: STATES.filter(k => f(BY[k])).map(capItem) });
capBy('hauptstaedte_afrika', 'Hauptstädte Afrikas', 1, c => c.region === 'Africa', 'Hauptstädte aller 54 Staaten Afrikas; geteilte Sitze (z. B. Südafrika, Benin, Äquatorialguinea, Eswatini) werden akzeptiert.');
capBy('hauptstaedte_asien', 'Hauptstädte Asiens', 1, c => c.region === 'Asia', 'Hauptstädte aller Staaten Asiens nach UN-Geoschema (inkl. Westasien); geteilte Sitze (z. B. Malaysia, Sri Lanka) werden akzeptiert.');
capBy('hauptstaedte_amerika', 'Hauptstädte Amerikas', 1, c => c.region === 'Americas', 'Hauptstädte aller 35 Staaten Nord-, Mittel- und Südamerikas inklusive Karibik; bei Bolivien gelten Sucre und La Paz.');
capBy('hauptstaedte_ozeanien', 'Hauptstädte Ozeaniens', 2, c => c.region === 'Oceania', 'Hauptstädte aller 14 Staaten Ozeaniens. Nauru hat keine offizielle Hauptstadt; es gilt der Regierungssitz Yaren.');

// --- Anfangsbuchstaben (deutscher Name im Spiel, Ä zählt zu A) ---
const first = k => { const c = deName(k)[0].toUpperCase(); return c === 'Ä' ? 'A' : c === 'Ö' ? 'O' : c === 'Ü' ? 'U' : c; };
for (const ch of ['S', 'M', 'B', 'K', 'T', 'N', 'A', 'G']) {
  const ks = STATES.filter(k => first(k) === ch);
  if (ks.length < 10) throw new Error('Buchstabe ' + ch + ' hat nur ' + ks.length + ' Staaten');
  list({ id: 'buchstabe_' + ch.toLowerCase(), n: 'Staaten mit „' + ch + '“', d: ch === 'S' || ch === 'A' || ch === 'B' ? 0 : 1, cat: 'Sprachen', src: 'Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden', y: 2026, ver: V('geprüft', 'aus der Staatenliste des Spiels gezählt'),
    desc: 'Alle ' + ks.length + ' Staaten, deren deutscher Name im Spiel mit „' + ch + '“ beginnt' + (ch === 'A' ? ' (Ä zählt zu A: Ägypten, Äquatorialguinea, Äthiopien)' : '') + '. Maßgeblich ist die angezeigte Kurzform, z. B. „St. Lucia“ bei S, „DR Kongo“ bei D, „Elfenbeinküste“ bei E. ' + STATE_DEF,
    items: ks.map(k => { const it = countryItem(k); it.j = it.j.map(h => h.t === 'letters' ? { ...h, x: 'Der Name hat ' + letters(deName(k)).length + ' Buchstaben' } : h); return it; }) });
}

// --- USA ---
const US = {
  Alabama: ['Montgomery', 'S'], Alaska: ['Juneau', 'W'], Arizona: ['Phoenix', 'W'], Arkansas: ['Little Rock', 'S'], Kalifornien: ['Sacramento', 'W', ['California']], Colorado: ['Denver', 'W', ['Kolorado']],
  Connecticut: ['Hartford', 'N'], Delaware: ['Dover', 'S'], Florida: ['Tallahassee', 'S'], Georgia: ['Atlanta', 'S'], Hawaii: ['Honolulu', 'W', ['Hawaiʻi', 'Hawai']], Idaho: ['Boise', 'W'],
  Illinois: ['Springfield', 'M'], Indiana: ['Indianapolis', 'M'], Iowa: ['Des Moines', 'M'], Kansas: ['Topeka', 'M'], Kentucky: ['Frankfort', 'S'], Louisiana: ['Baton Rouge', 'S'],
  Maine: ['Augusta', 'N'], Maryland: ['Annapolis', 'S'], Massachusetts: ['Boston', 'N'], Michigan: ['Lansing', 'M'], Minnesota: ['Saint Paul', 'M'], Mississippi: ['Jackson', 'S'],
  Missouri: ['Jefferson City', 'M'], Montana: ['Helena', 'W'], Nebraska: ['Lincoln', 'M'], Nevada: ['Carson City', 'W'], 'New Hampshire': ['Concord', 'N'], 'New Jersey': ['Trenton', 'N'],
  'New Mexico': ['Santa Fe', 'W', ['Neumexiko']], 'New York': ['Albany', 'N', ['New York State']], 'North Carolina': ['Raleigh', 'S', ['Nord-Carolina', 'Nordkarolina']], 'North Dakota': ['Bismarck', 'M', ['Norddakota', 'Nord-Dakota']],
  Ohio: ['Columbus', 'M'], Oklahoma: ['Oklahoma City', 'S'], Oregon: ['Salem', 'W'], Pennsylvania: ['Harrisburg', 'N', ['Pennsylvanien']], 'Rhode Island': ['Providence', 'N'],
  'South Carolina': ['Columbia', 'S', ['Süd-Carolina', 'Südkarolina']], 'South Dakota': ['Pierre', 'M', ['Süddakota', 'Süd-Dakota']], Tennessee: ['Nashville', 'S'], Texas: ['Austin', 'S'],
  Utah: ['Salt Lake City', 'W'], Vermont: ['Montpelier', 'N'], Virginia: ['Richmond', 'S', ['Virginien']], Washington: ['Olympia', 'W', ['Washington State']], 'West Virginia': ['Charleston', 'S', ['Westvirginia', 'West-Virginia']],
  Wisconsin: ['Madison', 'M'], Wyoming: ['Cheyenne', 'W']
};
const US_AREA = Object.fromEntries(M.usstaaten.items.map(x => [x[0], x[2]]));
Object.assign(US_AREA, { 'West Virginia': 62756, Maryland: 32131, Hawaii: 28313, Massachusetts: 27336, Vermont: 24906, 'New Hampshire': 24214, 'New Jersey': 22591, Connecticut: 14357, Delaware: 6446, 'Rhode Island': 4001 });
const USRANK = Object.fromEntries(Object.entries(US_AREA).sort((x, y) => y[1] - x[1]).map(([n], i) => [n, i + 1]));
const USR = { W: 'im Westen der USA', S: 'im Süden der USA', M: 'im Mittleren Westen der USA', N: 'im Nordosten der USA' };
const usKey = n => 'us:' + norm(n);
const COAST = { Pazifik: ['Alaska', 'Kalifornien', 'Oregon', 'Washington', 'Hawaii'] };
list({ id: 'us50', n: 'Alle 50 US-Bundesstaaten', d: 1, cat: 'Fläche', src: 'U.S. Census Bureau; Hauptstädte abgeglichen mit Ballotpedia', y: 2026, ver: V('geprüft', 'vollständige Liste der 50 Bundesstaaten'), desc: 'Alle 50 Bundesstaaten der USA. Washington, D.C., und Außengebiete wie Puerto Rico zählen nicht.',
  items: Object.entries(US).map(([n, [cap, r, al]]) => { const a = US_AREA[n]; return { key: usKey(n), name: n, al: uniq([n, ...(al || [])]),
    h: [{ t: 'region', k: 'geo', w: 1, x: 'Liegt ' + USR[r] + ' (Census-Region)' }, { t: 'area', k: 'geo', w: 1, x: 'Ist ' + areaBand(a) + ' groß' }, { t: 'words', k: 'letters', w: 1, x: n.includes(' ') ? 'Der Name besteht aus zwei Wörtern' : 'Der Name besteht aus einem Wort' },
      ...(COAST.Pazifik.includes(n) ? [{ t: 'pac', k: 'geo', w: 2, x: 'Liegt am Pazifik' }] : []),
      ...(['Kalifornien', 'Arizona', 'New Mexico', 'Texas'].includes(n) ? [{ t: 'mex', k: 'geo', w: 2, x: 'Grenzt an Mexiko' }] : []),
      { t: 'arank', k: 'stat', w: 2, x: (rk => rk <= 10 ? 'Gehört flächenmäßig zu den 10 größten Bundesstaaten' : 'Liegt flächenmäßig auf den Plätzen ' + (Math.floor((rk - 1) / 10) * 10 + 1) + '–' + (Math.floor((rk - 1) / 10) * 10 + 10))(USRANK[n]) },
      ...(c => c ? [{ t: 'areacmp', k: 'geo', w: 2, x: c[0].toUpperCase() + c.slice(1) }] : [])(compare('us50' + n, a, area, 'area', n))],
    j: [{ t: 'letters', k: 'letters', w: 3, x: 'Der Name beginnt mit „' + n[0] + '“ und hat ' + letters(n).length + ' Buchstaben' }, { t: 'capital', k: 'geo', w: 3, x: 'Die Hauptstadt heißt ' + cap }] }; }) });
list({ id: 'us_hauptstaedte', n: 'Hauptstädte der US-Bundesstaaten', d: 2, cat: 'Hauptstädte', src: 'Ballotpedia: List of capitals in the United States', y: 2026, ver: V('geprüft', 'alle 50 mit Ballotpedia abgeglichen'), desc: 'Die Hauptstädte aller 50 US-Bundesstaaten. Viele sind nicht die größte Stadt ihres Staates (z. B. Albany, Sacramento, Tallahassee).',
  items: Object.entries(US).map(([n, [cap, r]]) => ({ key: 'uscap:' + norm(cap) + ':' + norm(n), name: cap, al: uniq([cap, cap.replace(/^Saint /, 'St. '), cap.replace(/^Saint /, 'St ')]),
    h: [{ t: 'region', k: 'geo', w: 1, x: 'Hauptstadt eines Bundesstaates ' + USR[r] }, { t: 'words', k: 'letters', w: 1, x: cap.includes(' ') ? 'Der Name besteht aus mehreren Wörtern' : 'Der Name besteht aus einem Wort' }, { t: 'stfirst', k: 'geo', w: 2, x: 'Der Bundesstaat beginnt mit „' + n[0] + '“' }],
    j: [{ t: 'letters', k: 'letters', w: 3, x: 'Der Name beginnt mit „' + cap[0] + '“ und hat ' + letters(cap).length + ' Buchstaben' }, { t: 'state', k: 'geo', w: 3, x: 'Hauptstadt von ' + n }] })) });

// --- Schweiz ---
const KT = [ // Name, Aliase, Hauptort, Sprache, Beitritt, Region
  ['Zürich', ['Zurich', 'Zuerich'], 'Zürich', 'de', 1351, 'Nordosten'], ['Bern', ['Berne'], 'Bern', 'de/fr', 1353, 'Mittelland'], ['Luzern', ['Lucerne'], 'Luzern', 'de', 1332, 'Zentralschweiz'],
  ['Uri', [], 'Altdorf', 'de', 1291, 'Zentralschweiz'], ['Schwyz', [], 'Schwyz', 'de', 1291, 'Zentralschweiz'], ['Obwalden', [], 'Sarnen', 'de', 1291, 'Zentralschweiz'], ['Nidwalden', [], 'Stans', 'de', 1291, 'Zentralschweiz'],
  ['Glarus', ['Glaris'], 'Glarus', 'de', 1352, 'Ostschweiz'], ['Zug', ['Zoug'], 'Zug', 'de', 1352, 'Zentralschweiz'], ['Freiburg', ['Fribourg'], 'Freiburg', 'fr/de', 1481, 'Westschweiz'],
  ['Solothurn', ['Soleure'], 'Solothurn', 'de', 1481, 'Mittelland'], ['Basel-Stadt', ['Basel Stadt', 'Bâle-Ville'], 'Basel', 'de', 1501, 'Nordwestschweiz'],
  ['Basel-Landschaft', ['Basel-Land', 'Baselland', 'Basel Landschaft', 'Bâle-Campagne'], 'Liestal', 'de', 1501, 'Nordwestschweiz'], ['Schaffhausen', ['Schaffhouse'], 'Schaffhausen', 'de', 1501, 'Nordschweiz'],
  ['Appenzell Ausserrhoden', ['Appenzell Außerrhoden'], 'Herisau', 'de', 1513, 'Ostschweiz'], ['Appenzell Innerrhoden', [], 'Appenzell', 'de', 1513, 'Ostschweiz'],
  ['St. Gallen', ['Sankt Gallen', 'Saint-Gall'], 'St. Gallen', 'de', 1803, 'Ostschweiz'], ['Graubünden', ['Grisons', 'Grigioni', 'Grischun'], 'Chur', 'de/rm/it', 1803, 'Südostschweiz'],
  ['Aargau', ['Argovie'], 'Aarau', 'de', 1803, 'Nordschweiz'], ['Thurgau', ['Thurgovie'], 'Frauenfeld', 'de', 1803, 'Ostschweiz'], ['Tessin', ['Ticino'], 'Bellinzona', 'it', 1803, 'Südschweiz'],
  ['Waadt', ['Vaud'], 'Lausanne', 'fr', 1803, 'Westschweiz'], ['Wallis', ['Valais', 'Vallese'], 'Sitten', 'fr/de', 1815, 'Südwestschweiz'], ['Neuenburg', ['Neuchâtel'], 'Neuenburg', 'fr', 1815, 'Westschweiz'],
  ['Genf', ['Genève', 'Geneva', 'Ginevra'], 'Genf', 'fr', 1815, 'Westschweiz'], ['Jura', [], 'Delsberg', 'fr', 1979, 'Nordwestschweiz']
];
const LG = { de: 'deutschsprachig', fr: 'französischsprachig', it: 'italienischsprachig', 'de/fr': 'zweisprachig (Deutsch und Französisch)', 'fr/de': 'zweisprachig (Französisch und Deutsch)', 'de/rm/it': 'dreisprachig (Deutsch, Rätoromanisch, Italienisch)' };
const HALF = ['Obwalden', 'Nidwalden', 'Basel-Stadt', 'Basel-Landschaft', 'Appenzell Ausserrhoden', 'Appenzell Innerrhoden'];
list({ id: 'kantone', n: 'Schweizer Kantone', d: 1, cat: 'Natur & Lage', src: 'Bundesverfassung der Schweizerischen Eidgenossenschaft, Art. 1', y: 2026, ver: V('geprüft', 'alle 26 Kantone laut Verfassung'), desc: 'Alle 26 Kantone der Schweiz, inklusive der sechs Kantone mit halber Standesstimme (früher „Halbkantone“).',
  items: KT.map(([n, al, cap, lg, y, reg]) => ({ key: 'ch:' + norm(n), name: n, al: uniq([n, 'Kanton ' + n, ...al]),
    h: [{ t: 'region', k: 'geo', w: 1, x: 'Liegt in der Region ' + reg }, { t: 'lang', k: 'lang', w: 2, x: 'Ist ' + LG[lg] }, { t: 'year', k: 'hist', w: 2, x: y === 1291 ? 'Gehört zu den Gründungskantonen von 1291' : 'Kam ' + y + ' zur Eidgenossenschaft' },
      ...(HALF.includes(n) ? [{ t: 'half', k: 'pol', w: 2, x: 'Hat nur eine halbe Standesstimme (früher Halbkanton)' }] : [])],
    j: [{ t: 'letters', k: 'letters', w: 3, x: 'Der Name beginnt mit „' + n[0] + '“ und hat ' + letters(n).length + ' Buchstaben' }, { t: 'capital', k: 'geo', w: 3, x: 'Der Hauptort heißt ' + cap }] })) });

// --- Fußball ---
// England wird als Vereinigtes Königreich geführt (auf dem Globus), heißt aber „England“; UK-Namen gelten mit.
const ENG = it => Object.assign(it, { name: 'England', al: uniq(['England', ...it.al]) });
const WMM = { URY: [1930, 1950], ITA: [1934, 1938, 1982, 2006], DEU: [1954, 1974, 1990, 2014], BRA: [1958, 1962, 1970, 1994, 2002], GBR: [1966], ARG: [1978, 1986, 2022], FRA: [1998, 2018], ESP: [2010, 2026] };
const WMF = { USA: [1991, 1999, 2015, 2019], NOR: [1995], DEU: [2003, 2007], JPN: [2011], ESP: [2023] };
const tit = (y, w) => y ? y.length + (y.length === 1 ? ' Titel' : ' Titel') + ' bei den ' + w + ' (zuerst ' + y[0] + ')' : null;
list({ id: 'weltmeister', n: 'Fußball-Weltmeister (Männer oder Frauen)', d: 0, cat: 'Sport', src: 'FIFA-Titelliste; WM 2026 laut ORF (Spanien–Argentinien 1:0 n. V.)', y: 2026, ver: V('geprüft', 'Männer bis 2026, Frauen bis 2023'), desc: 'Alle 11 Länder mit mindestens einem WM-Titel bei den Männern (bis 2026) oder Frauen (bis 2023). Deutschland zählt mit den Titeln der BRD; England zählt als eigenes Fußballland (deshalb nicht im Kartenmodus).', map: false,
  items: [...new Set([...Object.keys(WMM), ...Object.keys(WMF)])].map(k => { const it = countryItem(k, { skip: ['wm'], extra: [{ t: 'wmm', k: 'cult', w: 2, x: WMM[k] ? tit(WMM[k], 'Männern') : 'Hat bei den Männern noch keinen Titel' }, { t: 'wmf', k: 'cult', w: 2, x: WMF[k] ? tit(WMF[k], 'Frauen') : 'Hat bei den Frauen noch keinen Titel' }] }); return k === 'GBR' ? ENG(it) : it; }) });
const WMH = { URY: [1930], ITA: [1934, 1990], FRA: [1938, 1998], BRA: [1950, 2014], CHE: [1954], SWE: [1958], CHL: [1962], GBR: [1966], MEX: [1970, 1986, 2026], DEU: [1974, 2006], ARG: [1978], ESP: [1982], USA: [1994, 2026], KOR: [2002], JPN: [2002], ZAF: [2010], RUS: [2018], QAT: [2022], CAN: [2026] };
list({ id: 'wm_gastgeber', n: 'Gastgeber der Fußball-WM (Männer)', d: 1, cat: 'Sport', src: 'FIFA, Turniere 1930–2026', y: 2026, ver: V('geprüft', '19 Gastgeberländer'), desc: 'Alle 19 Länder, die eine Fußball-WM der Männer ausgerichtet haben (1930–2026). 2002 teilten sich Südkorea und Japan das Turnier, 2026 die USA, Kanada und Mexiko. 1974 richtete die BRD aus (zählt als Deutschland), 1966 England (deshalb nicht im Kartenmodus).', map: false,
  items: Object.entries(WMH).map(([k, ys]) => { const it = countryItem(k, { extra: [{ t: 'host', k: 'hist', w: 2, x: ys.length > 1 ? 'War ' + ys.length + '-mal Gastgeber' : 'War einmal Gastgeber' }], jextra: [{ t: 'hosty', k: 'hist', w: 3, x: 'Gastgeber im Jahr ' + ys.join(' und ') }] }); return k === 'GBR' ? ENG(it) : it; }) });
const OLY = { GRC: [1896, 2004], FRA: [1900, 1924, 2024], USA: [1904, 1932, 1984, 1996], GBR: [1908, 1948, 2012], SWE: [1912], BEL: [1920], NLD: [1928], DEU: [1936, 1972], FIN: [1952], AUS: [1956, 2000], ITA: [1960], JPN: [1964, 2020], MEX: [1968], CAN: [1976], RUS: [1980], KOR: [1988], ESP: [1992], CHN: [2008], BRA: [2016] };
list({ id: 'olympia_gastgeber', n: 'Gastgeber der Olympischen Sommerspiele', d: 1, cat: 'Sport', src: 'IOC, Sommerspiele 1896–2024', y: 2024, ver: V('geprüft', '19 Länder'), desc: 'Alle 19 heutigen Staaten, in denen Olympische Sommerspiele stattfanden (1896–2024). Moskau 1980 (Sowjetunion) zählt als Russland, München 1972 (BRD) als Deutschland. Tokio 2020 fand 2021 statt.',
  items: Object.entries(OLY).map(([k, ys]) => countryItem(k, { extra: [{ t: 'oly', k: 'hist', w: 2, x: ys.length > 1 ? 'War ' + ys.length + '-mal Gastgeber' : 'War einmal Gastgeber' }], jextra: [{ t: 'olyy', k: 'hist', w: 3, x: 'Gastgeber ' + ys.join(', ') }] })) });

// ---------- Prüfungen und Ausgabe ----------
for (const L of LISTS) for (const it of L.items) {
  if (!it.name || !it.al.length) throw new Error('Leerer Eintrag in ' + L.id);
  if (it.j.length < 1) throw new Error('Kein Joker-Hinweis: ' + L.id + ' ' + it.name);
  if (L.type === 'rank' && typeof it.v !== 'number') throw new Error('Rangliste ohne Wert: ' + L.id + ' ' + it.name);
  for (const h of [...it.h, ...it.j]) if (!h.k || !h.w || !h.t) throw new Error('Hinweis unvollständig: ' + L.id + ' ' + it.name + ' ' + JSON.stringify(h));
  addDict(it.key, it.al);
}
const out = { generated: new Date().toISOString().slice(0, 10), stateDef: STATE_DEF, lists: LISTS, dict: DICT };
fs.writeFileSync(path.join(__dirname, '..', 'data', 'lists.json'), JSON.stringify(out));
console.log(LISTS.length + ' Listen, ' + LISTS.reduce((s, l) => s + l.count, 0) + ' Einträge');
LISTS.forEach(l => console.log(('  ' + l.id).padEnd(24) + String(l.count).padStart(4) + '  ' + ['L', 'M', 'S'][l.d] + '  ' + (l.fixed ? 'fest ' : 'offen') + '  ' + (l.map ? 'Karte ' : '      ') + l.ver.s.padEnd(9) + ' ' + l.n));
