// Erzeugt data/country-tips.json für „Länder raten“ und den Qualitätsbericht data/country-tips-report.json.
//
// Zwei Ebenen:
//  1. Datenbasierte Tipps: aus dem CIA World Factbook (letzte Ausgabe 2026, factbook.json), data/states.json,
//     den geprüften Listen in data/lists.json und Mitgliedschaftstabellen. Für jede Aussage wird ermittelt, auf wie viele
//     der 194 Staaten sie zutrifft (Trefferliste m) – daraus und aus der Bekanntheit der Information ergibt sich die Stufe.
//  2. Kuratierte Tipps (tools/ct-curated/*.js): individuell formuliert (Küche, Feste, Bauwerke, Geschichte, Sport …),
//     Stufe von Hand vergeben; Quelle „kuratiert“.
// Ausgegeben werden nur die 60 Länder von „Länder raten“ (TOP60 in lib/countries.js). Die Trefferlisten (m) werden aber
// weiterhin gegen alle 194 Staaten ermittelt – ein Hinweis soll auch dann eindeutig sein, wenn man an andere Länder denkt.
// Aufruf: node tools/build-country-tips.js <factbook.json-Ordner> <world-countries countries.json>
const fs = require('fs'), path = require('path');
const { norm } = require('../lib/match.js');
const DICT = require('./ct-dict.js');
const [, , FBDIR, WCPATH] = process.argv;
if (!FBDIR || !WCPATH) { console.error('Aufruf: node tools/build-country-tips.js <factbook.json-Ordner> <countries.json>'); process.exit(1); }
const ROOT = path.join(__dirname, '..');
const ST = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'states.json'), 'utf8'));
const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lists.json'), 'utf8')).lists;
const byId = id => LISTS.find(l => l.id === id);
const W = JSON.parse(fs.readFileSync(WCPATH, 'utf8'));
const FBMAP = require('./ct-fbmap.json');

// ---------- Grundlagen ----------
const NAME = {}, AL = {};
for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) for (const it of byId(id).items) { NAME[it.key] = it.name.replace(/ \(auch:.*\)$/, ''); AL[it.key] = it.al; }
const KEYS = Object.keys(NAME);
const TOP60 = require('../lib/countries.js').TOP60; // Ausgabe nur für diese Länder
const CAP = {}; for (const it of byId('hauptstaedte').items) CAP[it.key.slice(4)] = it.name.replace(/ \(auch:.*\)$/, '');
const strip = s => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&ldquo;|&rdquo;|&quot;/g, '"').replace(/&rsquo;|&lsquo;/g, "'").replace(/&amp;/g, '&')
  .replace(/&([a-zA-Z])(acute|grave|circ|uml|tilde|cedil|ring|slash);/g, (m, c, k) => ({ acute: { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú' }, grave: { a: 'à', e: 'è' }, circ: { a: 'â', e: 'ê', o: 'ô' }, uml: { a: 'ä', o: 'ö', u: 'ü', e: 'ë' }, tilde: { a: 'ã', n: 'ñ', o: 'õ' }, cedil: { c: 'ç' }, ring: { a: 'å' }, slash: { o: 'ø' } }[k] || {})[c] || c)
  .replace(/&szlig;/g, 'ß').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
const fmt = (x, d = 0) => Number(x).toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });
const MONTH = { January: 'Januar', February: 'Februar', March: 'März', April: 'April', May: 'Mai', June: 'Juni', July: 'Juli', August: 'August', September: 'September', October: 'Oktober', November: 'November', December: 'Dezember' };
const parseDate = s => { const m = /(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{3,4})/.exec(s || ''); return m ? { d: +m[1], mo: m[2], y: +m[3] } : null; };
const parseDM = s => { const m = /(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December)/.exec(s || ''); return m ? { d: +m[1], mo: m[2] } : null; };
const deDate = (x, y = true) => x.d + '. ' + MONTH[x.mo] + (y && x.y ? ' ' + x.y : '');
const yearOf = s => { const m = /\((\d{4})(?: est\.)?\)/.exec(s || ''); return m ? +m[1] : null; };
const title = s => s.replace(/\b([A-ZÄÖÜ][A-ZÄÖÜ'\-]+)\b/g, w => w.charAt(0) + w.slice(1).toLowerCase()).replace(/\b(Von|Van|De|Da|Del|Der|Di|Du|La|Le|Bin|Ibn|Al)\b(?=\s)/g, m => m.toLowerCase());
const list3 = a => a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1];
const num = s => { const m = /(-?[\d,.]+)/.exec(String(s || '').replace(/,(?=\d{3}\b)/g, '')); return m ? parseFloat(m[1]) : null; };

// englische Ländernamen (Factbook) → ISO3
const EN = new Map();
for (const c of W) for (const n of [c.name.common, c.name.official, ...(c.altSpellings || [])]) EN.set(norm(n), c.cca3);
Object.entries({ usa: 'USA', us: 'USA', uk: 'GBR', unitedkingdom: 'GBR', skorea: 'KOR', southkorea: 'KOR', nkorea: 'PRK', northkorea: 'PRK', uae: 'ARE', burma: 'MMR', czechia: 'CZE', turkey: 'TUR', turkiye: 'TUR',
  drc: 'COD', democraticrepublicofthecongo: 'COD', republicofthecongo: 'COG', congo: null, cotedivoire: 'CIV', ivorycoast: 'CIV', eswatini: 'SWZ', timorleste: 'TLS', holysee: 'VAT', vaticancity: 'VAT', micronesia: 'FSM',
  federatedstatesofmicronesia: 'FSM', bahamas: 'BHS', thebahamas: 'BHS', gambia: 'GMB', thegambia: 'GMB', netherlands: 'NLD', laos: 'LAO', vietnam: 'VNM', russia: 'RUS', syria: 'SYR', iran: 'IRN', bolivia: 'BOL',
  venezuela: 'VEN', tanzania: 'TZA', moldova: 'MDA', macedonia: 'MKD', northmacedonia: 'MKD', capeverde: 'CPV', caboverde: 'CPV', brunei: 'BRN', saotomeandprincipe: 'STP', saintkittsandnevis: 'KNA', saintlucia: 'LCA',
  saintvincentandthegrenadines: 'VCT' }).forEach(([k, v]) => v && EN.set(k, v));
const NONSTATE_DE = { hongkong: 'Hongkong', taiwan: 'Taiwan', macau: 'Macau', puertorico: 'Puerto Rico', curacao: 'Curaçao', greenland: 'Grönland', newcaledonia: 'Neukaledonien', gibraltar: 'Gibraltar', europeanunion: 'die EU' };
const enCountry = s => { const n = norm(String(s).replace(/^the /i, '')); const k = EN.get(n); return k && NAME[k] ? { key: k, de: NAME[k] } : NONSTATE_DE[n] ? { key: null, de: NONSTATE_DE[n] } : null; };
const deName = k => NAME[k];
// Ländername mit Artikel im Akkusativ („an die Schweiz“, „an den Iran“), wo das Deutsche einen verlangt
const ART_F = new Set(['Schweiz', 'Türkei', 'Slowakei', 'Mongolei', 'Ukraine', 'Elfenbeinküste', 'Vatikanstadt', 'Zentralafrikanische Republik', 'Dominikanische Republik', 'Demokratische Republik Kongo', 'DR Kongo', 'Republik Kongo', 'Republik Moldau']);
const ART_M = new Set(['Iran', 'Irak', 'Libanon', 'Jemen', 'Sudan', 'Südsudan', 'Tschad', 'Niger', 'Senegal', 'Kongo', 'Oman']);
const ART_PL = new Set(['Niederlande', 'Philippinen', 'Malediven', 'Seychellen', 'Bahamas', 'Komoren', 'Salomonen', 'Vereinigte Arabische Emirate', 'Vereinigte Staaten', 'Marshallinseln', 'Fidschi-Inseln']);
const acc = n => n === 'Vereinigte Staaten' ? 'die USA' : n === 'Vereinigtes Königreich' ? 'das Vereinigte Königreich' : ART_F.has(n) || ART_PL.has(n) ? 'die ' + n : ART_M.has(n) ? 'den ' + n : n;
const nom = n => n === 'Vereinigte Staaten' ? 'die USA' : n === 'Vereinigtes Königreich' ? 'das Vereinigte Königreich' : ART_F.has(n) || ART_PL.has(n) ? 'die ' + n : ART_M.has(n) ? 'der ' + n : n;
const dat = n => n === 'Vereinigte Staaten' ? 'den USA' : n === 'Vereinigtes Königreich' ? 'dem Vereinigten Königreich' : ART_F.has(n) ? 'der ' + n : ART_PL.has(n) ? 'den ' + n.replace(/(Niederlande|Emirate)$/, '$1n') : ART_M.has(n) ? 'dem ' + n : n;
const up = s => s.charAt(0).toUpperCase() + s.slice(1);
// Formulierungsvarianten: je Land und Tipp-Art fest, aber von Land zu Land verschieden (kein ständig gleicher Satzanfang)
const hsh = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

// Stadtnamen: deutsche Form aus den Listen (Hauptstädte, Großstädte), sonst Originalname
const CITY_DE = new Map();
for (const id of ['hauptstaedte', 'staedte']) for (const it of byId(id).items) { const de = it.name.replace(/ \(auch:.*\)$/, ''); CITY_DE.set(norm(de), de); for (const a of it.al) if (!CITY_DE.has(norm(a))) CITY_DE.set(norm(a), de); }
const BIGCITY = new Set(byId('staedte').items.map(i => norm(i.name.replace(/ \(auch:.*\)$/, ''))));
Object.entries(DICT.CITY).forEach(([en, de]) => CITY_DE.set(norm(en), de));
const cityDe = en => { const base = en.replace(/\s*\(.*?\)\s*/g, ' ').trim(); return CITY_DE.get(norm(base)) || CITY_DE.get(norm(base.split(/[-–\/]/)[0])) || base; };

// Mitgliedschaften mit Beitrittsjahr (Stand November 2026)
const EU_YEAR = { BEL: 1958, FRA: 1958, DEU: 1958, ITA: 1958, LUX: 1958, NLD: 1958, DNK: 1973, IRL: 1973, GRC: 1981, ESP: 1986, PRT: 1986, AUT: 1995, FIN: 1995, SWE: 1995, CYP: 2004, CZE: 2004, EST: 2004, HUN: 2004, LVA: 2004, LTU: 2004, MLT: 2004, POL: 2004, SVK: 2004, SVN: 2004, BGR: 2007, ROU: 2007, HRV: 2013 };
const NATO_YEAR = { BEL: 1949, CAN: 1949, DNK: 1949, FRA: 1949, ISL: 1949, ITA: 1949, LUX: 1949, NLD: 1949, NOR: 1949, PRT: 1949, GBR: 1949, USA: 1949, GRC: 1952, TUR: 1952, DEU: 1955, ESP: 1982, CZE: 1999, HUN: 1999, POL: 1999, BGR: 2004, EST: 2004, LVA: 2004, LTU: 2004, ROU: 2004, SVK: 2004, SVN: 2004, ALB: 2009, HRV: 2009, MNE: 2017, MKD: 2020, FIN: 2023, SWE: 2024 };
const EURO_YEAR = { AUT: 1999, BEL: 1999, FIN: 1999, FRA: 1999, DEU: 1999, IRL: 1999, ITA: 1999, LUX: 1999, NLD: 1999, PRT: 1999, ESP: 1999, GRC: 2001, SVN: 2007, CYP: 2008, MLT: 2008, SVK: 2009, EST: 2011, LVA: 2014, LTU: 2015, HRV: 2023, BGR: 2026 };
const G7 = ['CAN', 'FRA', 'DEU', 'ITA', 'JPN', 'GBR', 'USA'];
const setOf = id => new Set(byId(id).items.map(i => i.key));
const OPEC = setOf('opec'), G20 = setOf('g20'), USSR = setOf('sowjet'), MONARCHY = setOf('monarchie'), WMHOST = setOf('wm_gastgeber'), OLY = setOf('olympia_gastgeber');
const WMWIN = new Map(byId('weltmeister').items.map(i => [i.key, i]));
const YUGO = new Set(['SVN', 'HRV', 'BIH', 'SRB', 'MNE', 'MKD']);
const RANKS = {}; // Ranglistenplätze aus den geprüften Listen
for (const L of LISTS.filter(l => l.type === 'rank')) for (const it of L.items) if (NAME[it.key]) (RANKS[it.key] = RANKS[it.key] || {})[L.id] = { rank: it.rank, v: it.v, n: L.items.length, y: (String(L.y || '').match(/\d{4}/g) || []).pop() || null };

// englische Sprachnamen → deutsch (aus den ISO-639-Namen)
const LANG_EN = {}; { const en = new Intl.DisplayNames(['en'], { type: 'language' }), de = new Intl.DisplayNames(['de'], { type: 'language' });
  for (let a = 97; a < 123; a++) for (let b = 97; b < 123; b++) for (const code of [String.fromCharCode(a, b), String.fromCharCode(a, b, 97), String.fromCharCode(a, b, 110)]) { try { const e = en.of(code), d = de.of(code); if (e && d && e !== code && d !== code && /^[A-Z][a-z]+$/.test(e)) LANG_EN[e] = LANG_EN[e] || d; } catch (x) {} } }
// Flaggenbeschreibung (erster Satz, häufige Muster) → deutsch; nur wenn alles übersetzbar ist
const COLW = c => DICT.COL[c.trim().replace(/^(light|dark|sky) (blue)$/, (m, a, b) => a + ' ' + b)] || null;
function flagDe(s) {
  s = s.trim().replace(/;$/, '');
  let m = /^(two|three|four|five) equal (horizontal|vertical) bands of ([a-z ]+?) \((top|hoist side|left side|left)\),? ([a-z ]+?),? and ([a-z ]+?)(?:;| with |$)(.*)$/.exec(s);
  const N = { two: 'zwei', three: 'drei', four: 'vier', five: 'fünf' }, D = { horizontal: 'waagerechte', vertical: 'senkrechte' };
  if (m) { const cs = [m[3], m[5], m[6]].map(COLW); if (cs.some(c => !c)) return null; const rest = m[7].trim(); const extra = !rest ? '' : /^(the )?(national )?(coat of arms|emblem)( centered| in the center)?/.test(rest) ? ' mit dem Wappen in der Mitte' : null; if (extra === null) return null;
    return `${N[m[1]]} gleich breite ${D[m[2]]} Streifen in ${cs[0]} (${m[4] === 'top' ? 'oben' : 'links'}), ${cs[1]} und ${cs[2]}${extra}`; }
  m = /^two equal (horizontal|vertical) bands of ([a-z ]+?) \((top|hoist side|left side|left)\) and ([a-z ]+?)$/.exec(s);
  if (m) { const a = COLW(m[2]), b = COLW(m[4]); if (!a || !b) return null; return `zwei gleich breite ${D[m[1]]} Streifen, ${m[3] === 'top' ? 'oben' : 'links'} ${a}, ${m[3] === 'top' ? 'unten' : 'rechts'} ${b}`; }
  return null;
}
// ---------- Merkmale je Staat ----------
const FT = {};
for (const k of KEYS) {
  const d = JSON.parse(fs.readFileSync(path.join(FBDIR, FBMAP[k]), 'utf8'));
  const g = (...p) => { let x = d; for (const q of p) { x = x && x[q]; } return x && typeof x === 'object' && 'text' in x ? strip(x.text) : x && typeof x === 'string' ? strip(x) : x ? x : null; };
  const raw = (...p) => { let x = d; for (const q of p) x = x && x[q]; return x; };
  const wc = W.find(c => c.cca3 === k) || {};
  const f = { k, d, wc };
  f.nb = (ST[k].b || []).filter(b => NAME[b]);
  // Städte
  const urb = g('People and Society', 'Major urban areas - population') || '';
  f.cities = urb.replace(/\(\d{4}\)/g, '').split(/;|,(?=\s*[\d.]+\s*(?:million|\d))/).map(x => x.trim()).map(x => { const m = /^([\d.,]+)( million)?\s+(.+)$/.exec(x); if (!m) return null; const cap = /\(capital\)/.test(m[3]); const en = m[3].replace(/\(capital\)/, '').trim(); return { en, de: cityDe(title(en)), pop: parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1e6 : 1), cap }; }).filter(Boolean);
  f.capPop = (f.cities.find(c => c.cap) || {}).pop || null; f.urbYear = yearOf(urb);
  // Höhen
  const hp = g('Geography', 'Elevation', 'highest point') || ''; const hpm = /^(.*?)\s+(-?[\d,]+)(?: m)?$/.exec(hp);
  f.hp = hpm ? { name: hpm[1].trim(), m: num(hpm[2]) } : null;
  const lp = g('Geography', 'Elevation', 'lowest point') || ''; const lpm = /^(.*?)\s+(-[\d,.]+) m/.exec(lp);
  f.lp = lpm ? { name: lpm[1].trim(), m: num(lpm[2]) } : null;
  f.meanEl = num(g('Geography', 'Elevation', 'mean elevation'));
  // Flüsse und Seen
  const riv = (g('Geography', 'Major rivers (by length in km)') || '').replace(/note:.*$/i, '');
  f.rivers = riv.split(/;/).map(x => x.trim()).filter(Boolean).map(x => {
    const m = /^(.+?)(?:\s+river)?(?:\s+(mouth|source))?\s*(?:\((?!shared)([^)]*)\))?\s*(?:\(shared with ([^)]*)\))?\s*-\s*([\d,]+) km/i.exec(x); if (!m) return null;
    let name = m[1].replace(/\s+river$/i, '').trim(); const pm = /\(([^)]+)\)/.exec(name); const alt = m[3] || (pm && pm[1]);
    const en = alt && /^[A-Z]/.test(alt) ? alt : name.replace(/\s*\(.*\)/, '');
    const local = name.replace(/\s*\(.*\)/, '').trim();
    const de = DICT.GEO[en.trim()] || DICT.GEO[local] || (/^[A-ZÄÖÜa-zäöüéèáíóúñçãâêôû .'\-\/]+$/.test(local) ? local : null);
    const share = new Set([k]); if (m[4]) for (const p of m[4].replace(/\[[sm]\]/g, '').split(/,| and /)) { const c = enCountry(p.trim()); if (c && c.key) share.add(c.key); }
    return de ? { de: de.split('/')[0].trim(), mouth: /mouth/i.test(m[2] || ''), source: /source/i.test(m[2] || ''), km: num(m[5]), share } : null;
  }).filter(Boolean);
  const lakes = [g('Geography', 'Major lakes (area sq km)', 'fresh water lake(s)'), g('Geography', 'Major lakes (area sq km)', 'salt water lake(s)')].filter(Boolean).join('; ');
  f.lakes = lakes.split(/;/).map(x => x.trim()).filter(Boolean).map(x => { const m = /^(.+?)\s*(?:\(shared with ([^)]*)\))?\s*-\s*([\d,]+) sq km/.exec(x); if (!m) return null; const en = m[1].replace(/\s*\(.*\)/, '').trim(); const de = DICT.GEO[en] || DICT.GEO['Lake ' + en] || null; const share = new Set([k]); if (m[2]) for (const p of m[2].split(/,| and /)) { const c = enCountry(p.trim()); if (c && c.key) share.add(c.key); } return de ? { de, km2: num(m[3]), share } : null; }).filter(Boolean);
  // Wirtschaft
  const terms = s => (s || '').replace(/\(\d{4}[^)]*\)/g, '').split(/[,;]/).map(x => x.trim().toLowerCase().replace(/^and /, '').replace(/\.$/, '')).filter(Boolean);
  f.res = terms(g('Geography', 'Natural resources')).filter(x => DICT.RES[x]);
  f.agr = terms(g('Economy', 'Agricultural products')); f.agrYear = yearOf(g('Economy', 'Agricultural products'));
  f.exp = terms(g('Economy', 'Exports - commodities')); f.expYear = yearOf(g('Economy', 'Exports - commodities'));
  const ep = g('Economy', 'Exports - partners') || ''; f.epYear = yearOf(ep);
  f.partners = ep.replace(/\(\d{4}\)/, '').split(',').map(x => { const m = /^(.+?)\s+(\d+)%/.exec(x.trim()); if (!m) return null; const c = enCountry(m[1]); return c ? { key: c.key, de: c.de, pct: +m[2] } : null; }).filter(Boolean);
  f.gdppc = num((g('Economy', 'Real GDP per capita') || g('Economy', 'Real GDP per capita', 'Real GDP per capita 2024') || ''));
  const gp = raw('Economy', 'Real GDP per capita'); if (gp && typeof gp === 'object') { const first = Object.entries(gp).find(([kk, v]) => /\d{4}/.test(kk) && v && v.text); if (first) { f.gdppc = num(first[1].text); f.gdppcYear = +/\d{4}/.exec(first[0])[0]; } }
  // Bevölkerung
  const relTxt = g('People and Society', 'Religions') || '';
  const rels = relTxt.replace(/\([^)]*\d{4}[^)]*\)/g, '').split(/,(?![^(]*\))/).map(x => { const m = /^\s*(.+?)\s*([\d.]+)%/.exec(x); return m ? { n: m[1].replace(/\s*\((official|includes|predominantly|mostly)[^)]*\)/g, '').trim(), pct: +m[2] } : null; }).filter(Boolean).sort((a, b) => b.pct - a.pct);
  const top = rels[0];
  f.rel = top && /^(none|no religion|non-religious|atheist|unaffiliated)/i.test(top.n) ? { none: true, pct: top.pct, year: yearOf(relTxt) } : top && DICT.REL[top.n] ? { de: DICT.REL[top.n], pct: top.pct, year: yearOf(relTxt) } : null;
  f.langs = new Set(Object.keys(wc.languages || {}).map(l => { try { return new Intl.DisplayNames(['de'], { type: 'language' }).of(l); } catch (e) { return null; } }).filter(x => x && !/^[a-z]{3}$/.test(x)));
  const pick = (...p) => { const x = raw(...p); if (!x) return null; if (x.text) return { v: num(strip(x.text)), y: yearOf(strip(x.text)) }; const t = x['total population'] || x.total || Object.values(x).find(v => v && v.text); return t && t.text ? { v: num(strip(t.text)), y: yearOf(strip(t.text)) } : null; };
  f.medAge = pick('People and Society', 'Median age'); f.life = pick('People and Society', 'Life expectancy at birth');
  const urbn = raw('People and Society', 'Urbanization'); f.urban = urbn && urbn['urban population'] ? { v: num(strip(urbn['urban population'].text)), y: yearOf(strip(urbn['urban population'].text)) } : null;
  const alc = raw('People and Society', 'Alcohol consumption per capita'); f.alc = alc && alc.total ? { v: num(strip(alc.total.text)), y: yearOf(strip(alc.total.text)) } : null;
  // Staat
  const ind = g('Government', 'Independence') || '';
  const im = /^(\d{1,2} \w+ \d{4}) \(from ([^)]+)\)/.exec(ind); f.indep = im ? Object.assign(parseDate(im[1]), { from: (enCountry(im[2].replace(/^the /i, '')) || {}).de || ({ 'Spanish Empire': 'Spanien', 'Ottoman Empire': 'dem Osmanischen Reich', 'Soviet Union': 'der Sowjetunion', 'Yugoslavia': 'Jugoslawien', 'Portugal': 'Portugal', 'UK': 'dem Vereinigten Königreich', 'UK-administered UN trusteeship': 'dem Vereinigten Königreich', 'Belgian-administered UN trusteeship': 'Belgien', 'France': 'Frankreich' })[im[2].replace(/^the /i, '')] || null }) : null;
  if (f.indep && f.indep.from === 'Vereinigtes Königreich') f.indep.from = 'dem Vereinigten Königreich';
  if (f.indep && f.indep.from && /^(Frankreich|Spanien|Portugal|Belgien|Italien|Äthiopien|Pakistan|Malaysia|Indonesien|Sudan|Neuseeland|Australien|Südafrika|Japan|Jugoslawien|Serbien|Dänemark|Schweden|Russland|Mexiko|Kolumbien|Haiti)$/.test(f.indep.from) === false && !/^dem |^der /.test(f.indep.from)) {
    const art = { USA: 'den USA', Niederlande: 'den Niederlanden', 'Vereinigte Staaten': 'den USA' }[f.indep.from]; if (art) f.indep.from = art;
  }
  const hol = g('Government', 'National holiday') || ''; f.hol = parseDM(hol);
  f.sym = (g('Government', 'National symbol(s)') || '').split(/;/)[0].split(/,/).map(x => x.trim().toLowerCase()).filter(x => DICT.SYM[x]);
  f.colors = (g('Government', 'National color(s)') || '').split(/,/).map(x => x.trim().toLowerCase().replace(/\s*\(.*\)/, '')).filter(Boolean);
  f.colorsOk = f.colors.length && f.colors.every(c => DICT.COL[c]);
  const at = g('Government', 'National anthem(s)', 'title') || ''; const atm = /^"([^"]+)"/.exec(at);
  f.anthem = atm ? atm[1].trim() : null;
  const lm = (g('Government', 'National anthem(s)', 'lyrics/music') || ''); const lms = lm.split('/');
  lms.forEach((x, i) => { lms[i] = x.replace(/\s+and\s+/g, ' und '); });
  f.anthemMus = lms.length === 2 && /^[A-Za-zÀ-ÿ .'\-]+$/.test(lms[1]) && !/unknown|traditional/i.test(lms[1]) ? title(lms[1].trim()) : null;
  f.anthemLyr = lms.length === 2 && /^[A-Za-zÀ-ÿ .'\-]+$/.test(lms[0]) && !/unknown|traditional/i.test(lms[0]) && lms[0] !== lms[1] ? title(lms[0].trim()) : null;
  f.whsTotal = num(g('Government', 'National heritage', 'total World Heritage Sites'));
  f.whs = (g('Government', 'National heritage', 'selected World Heritage Site locales') || '').split(/;/).map(x => x.replace(/\((c|n|mixed|m)\)\s*$/, '').trim()).filter(x => x && x.length < 70);
  const adm = g('Government', 'Administrative divisions') || ''; const am = /^(\d+)\s+([a-z ]+?)(?:\s*\(|;|,|$)/.exec(adm); f.adm = am && DICT.ADM[am[2].trim()] ? { n: +am[1], de: DICT.ADM[am[2].trim()] } : null;
  const suf = g('Government', 'Suffrage') || ''; const sm = /^(\d+) years of age/.exec(suf); f.suf = sm ? +sm[1] : null;
  const tld = g('Communications', 'Internet country code') || ''; f.tld = (/(\.[a-z]{2})\b/.exec(tld) || [])[1] || null;
  f.phone = wc.idd && wc.idd.root ? (wc.idd.suffixes && wc.idd.suffixes.length === 1 ? wc.idd.root + wc.idd.suffixes[0] : /^\+[17]$/.test(wc.idd.root) ? wc.idd.root : null) : null; // mehrere Vorwahlen (z. B. Vatikan) → keine Aussage
  f.reg = ((g('Transportation', 'Civil aircraft registration country code prefix') || '').match(/^([A-Z0-9]{1,3}-?)/) || [])[1] || null;
  const ports = g('Transportation', 'Ports', 'major seaport(s)') || g('Transportation', 'Ports and terminals', 'major seaport(s)') || ''; f.ports = ports.split(/,|;/).map(x => x.trim()).filter(x => x && x.length < 30 && /^[A-Z]/.test(x)).slice(0, 3);
  const nuc = g('Energy', 'Nuclear energy', 'Number of operational nuclear reactors'); f.nuc = nuc ? num(nuc) : null;
  const els = raw('Energy', 'Electricity generation sources') || {}; f.els = {}; for (const [src, v] of Object.entries(els)) if (v && v.text) f.els[src] = num(strip(v.text));
  const sa = g('Space', 'Space agency/agencies') || ''; const sam = /\(([^;)]*?\b([A-Z][A-Z0-9]{2,}))\b[^)]*\)/.exec(sa); f.space = sam ? sam[2] : null;
  const haz = g('Geography', 'Natural hazards') || ''; f.volc = [...haz.matchAll(/(?:volcanism|volcano)[^;]*?((?:Mount |Mt\. |Volcan |Volcán )?[A-Z][A-Za-zÀ-ÿ'\-]+(?: [A-Z][A-Za-zÀ-ÿ'\-]+)?) \(([\d,]+) m\)/g)].map(m => m[1].replace(/^Mt\. /, 'Mount ')).filter(x => !/^(The|Its|In|It|This)\b/.test(x));
  f.coastKm = (RANKS[k] && RANKS[k].kuestenlinie) ? RANKS[k].kuestenlinie.v : null;
  // weitere gesprochene Sprachen (Factbook), englische Sprachnamen → deutsch
  const lt = g('People and Society', 'Languages', 'Languages') || g('People and Society', 'Languages') || '';
  f.spoken = lt.replace(/\([^)]*\)/g, '').split(/[,;]/).map(x => x.replace(/[\d.%<]+/g, '').replace(/\b(official|other|and|some|widely spoken|spoken|national|languages?)\b/gi, '').trim()).filter(x => /^[A-Z][a-z]+$/.test(x)).map(x => LANG_EN[x]).filter(Boolean);
  const cs = g('Government', 'Executive branch', 'chief of state') || ''; const csm = /^(President|King|Queen|Emperor|Emir|Sultan|Grand Duke|Prince|Pope|Supreme Leader|Co-princes|Captains Regent)\b/.exec(cs);
  f.head = csm ? (csm[1] === 'King' && /CHARLES III/.test(cs) && k !== 'GBR' ? 'realm' : csm[1]) : null;
  const legRaw = raw('Government', 'Legislative branch'); const legTxt = legRaw ? strip((legRaw['legislature name'] || legRaw.description || {}).text || '') : '';
  const lgm = /\(([^)]+)\)/.exec(legTxt); f.leg = lgm && !/^\d|seats|members|unicameral|bicameral|consists/i.test(lgm[1]) && lgm[1].length < 40 ? lgm[1].trim() : null;
  const fl = (g('Government', 'Flag') || '').replace(/^description:\s*/i, '').split(/\s+(history|meaning|note):/i)[0]; f.flag = flagDe(fl);
  const sls = g('Space', 'Space launch site(s)') || ''; f.launch = /under development|planned|no |none/i.test(sls) ? [] : sls.replace(/\(\d{4}\)/, '').split(/,|;/).map(x => x.replace(/\(.*?\)/g, '').trim()).filter(x => /^[A-Z]/.test(x) && x.length < 60 && /Cosmodrome|Space|Launch|Center|Centre|Base|Range|Site|Complex/i.test(x)).map(x => x.split('/')[0].trim()).slice(0, 2);
  const mm = raw('Transportation', 'Merchant marine'); f.fleet = mm && mm.total ? num(strip(mm.total.text)) : null; f.fleetY = mm && mm.total ? yearOf(strip(mm.total.text)) : null;
  const rl = raw('Transportation', 'Railways'); f.rail = rl && rl.total ? num(strip(rl.total.text)) : null; f.railY = rl && rl.total ? yearOf(strip(rl.total.text)) : null;
  const ip = g('Economy', 'Imports - partners') || ''; f.ipYear = yearOf(ip);
  f.ipart = ip.replace(/\(\d{4}\)/, '').split(/,(?![^,]*,\s*The)/).map(x => { const m = /^(.+?)\s+(\d+)%/.exec(x.trim()); if (!m) return null; const c = enCountry(m[1].replace(/, The$/, '')); return c ? { key: c.key, de: c.de } : null; }).filter(Boolean);
  const hz = (g('Geography', 'Natural hazards') || '').toLowerCase(); f.haz = { typhoon: /typhoon/.test(hz), hurricane: /hurricane/.test(hz), tsunami: /tsunami/.test(hz), volcano: /volcan/.test(hz), sand: /sandstorm|sand storm|dust storm/.test(hz), avalanche: /avalanche/.test(hz), cyclone: /cyclone/.test(hz) && !/typhoon|hurricane/.test(hz) };
  const geo = raw('Environment', 'Geoparks'); const gpl = geo && geo['global geoparks and regional networks'] ? strip(geo['global geoparks and regional networks'].text) : ''; f.geoparks = gpl.split(/;/).map(x => x.replace(/\(.*?\)/g, '').replace(/\s*(UNESCO )?(Global )?Geopark\s*$/i, '').replace(/\s+UNESCO\s*$/, '').trim()).filter(x => x && x.length < 45 && x.length > 2);
  FT[k] = f;
}

// ---------- Tipps erzeugen ----------
const all = KEYS;
const where = fn => all.filter(k => { try { return !!fn(FT[k], k); } catch (e) { return false; } });
const near = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= Math.abs(b) * tol;
const base = n => n <= 1 ? 5 : n <= 3 ? 4 : n <= 10 ? 3 : n <= 30 ? 2 : 1;
const level = (m, r) => Math.max(1, Math.min(5, base(m.length) - (3 - r)));
const SRC = { fb: 'CIA World Factbook (letzte Ausgabe 2026)', st: 'UN-Daten (states.json)', ls: 'geprüfte Spielliste', mb: 'Mitgliederlisten EU/NATO/Euro (Stand Nov. 2026)', wc: 'world-countries (ISO 3166)' };
const OUT = {}, STATS = {};
for (const k of KEYS) {
  const f = FT[k], tips = [];
  const add = (fid, g, th, t, m, r, src) => { if (!m.includes(k)) m = m.concat(k); if (m.length > 40) return; const c = Array.isArray(t) ? t[0] : t; if (Array.isArray(t)) t = t[hsh(k + '|' + fid) % t.length]; tips.push({ t, c, l: level(m, r), th, f: fid, g, m: m.length <= 40 ? m : null, n: m.length, src: SRC[src] || src }); };
  const stand = y => y ? ' (Stand ' + y + ')' : '';
  // Städte
  if (CAP[k]) add('cap', 'cap', 'Städte', [`Meine Hauptstadt heißt ${CAP[k]}.`, `${CAP[k]} ist meine Hauptstadt.`, `Regiert werde ich von ${CAP[k]} aus, meiner Hauptstadt.`], [k], 3, 'ls');
  const nc = f.cities.filter(c => !c.cap);
  if (f.cities.length > 1 && !f.cities[0].cap) add('bigcity', 'city:' + nc[0].de, 'Städte', [`Meine größte Stadt ist nicht die Hauptstadt, sondern ${nc[0].de}.`, `Nicht meine Hauptstadt, sondern ${nc[0].de} ist meine größte Stadt.`], [k], 3, 'fb');
  nc.slice(f.cities[0] && !f.cities[0].cap ? 1 : 0, 4).forEach((c, i) => add('city' + i, 'city:' + c.de, 'Städte', [`Zu meinen größten Städten gehört ${c.de}.`, `${c.de} ist eine meiner größten Städte.`, `Unter meinen Großstädten ist auch ${c.de}.`], [k], BIGCITY.has(norm(c.de)) ? 3 : 2, 'fb'));
  if (f.capPop) add('cappop', 'cappop', 'Bevölkerung und Sprache', ((n, y) => [`Im Großraum meiner Hauptstadt leben rund ${n} Menschen${y}.`, `Rund ${n} Menschen wohnen im Großraum meiner Hauptstadt${y}.`])(f.capPop >= 1e6 ? fmt(f.capPop / 1e6, 1) + ' Mio.' : fmt(Math.round(f.capPop / 1000) * 1000), stand(f.urbYear)), where(x => near(x.capPop, f.capPop, 0.03)), 0, 'fb');
  // Höhen, Flüsse, Seen
  if (f.hp && f.hp.m != null) {
    if (/unnamed/i.test(f.hp.name)) add('hp', 'hp', 'Geografie', [`Mein höchster Punkt liegt nur ${fmt(f.hp.m)} m über dem Meeresspiegel.`, `Höher als ${fmt(f.hp.m)} m über dem Meer komme ich nirgends.`], where(x => x.hp && x.hp.m <= f.hp.m + 1), 2, 'fb');
    else { const nm = DICT.GEO[f.hp.name] || f.hp.name; add('hp', 'hp', 'Geografie', [`Mein höchster Berg heißt ${nm} (${fmt(f.hp.m)} m).`, `${nm} ist mit ${fmt(f.hp.m)} m mein höchster Berg.`, `Mit ${fmt(f.hp.m)} m überragt ${nm} alle anderen Gipfel auf meinem Gebiet.`], where(x => x.hp && (DICT.GEO[x.hp.name] || x.hp.name) === nm), 2, 'fb'); }
  }
  if (f.lp && f.lp.m < 0) add('lp', 'lp', 'Geografie', `Mein tiefster Punkt (${f.lp.name}) liegt ${fmt(-f.lp.m, 1).replace(/,0$/, '')} m unter dem Meeresspiegel.`, where(x => x.lp && x.lp.name === f.lp.name), 1, 'fb');
  if (f.meanEl != null) add('meanel', 'meanel', 'Geografie', [`Im Durchschnitt liegt mein Land ${fmt(f.meanEl)} m über dem Meeresspiegel.`, `Durchschnittlich ${fmt(f.meanEl)} m über dem Meer – so hoch liegt mein Gebiet im Mittel.`], where(x => near(x.meanEl, f.meanEl, 0.03)), -1, 'fb');
  const fluss = n => /fluss$/i.test(n) ? 'der ' + n.replace(/^(\w+)er (Fluss)$/, '$1e $2') : 'der Fluss ' + n;
  for (const rv of f.rivers.slice(0, 4)) {
    const sh = [...rv.share].filter(x => NAME[x]);
    if (rv.mouth) add('rivm:' + rv.de, 'riv:' + rv.de, 'Natur', [`Auf meinem Gebiet mündet ${fluss(rv.de)} (${fmt(rv.km)} km).`, `${up(fluss(rv.de))} (${fmt(rv.km)} km) erreicht auf meinem Gebiet seine Mündung.`], where(x => x.rivers.some(y => y.de === rv.de && y.mouth)), 2, 'fb');
    else if (rv.source) add('rivs:' + rv.de, 'riv:' + rv.de, 'Natur', [`Bei mir entspringt ${fluss(rv.de)} (${fmt(rv.km)} km).`, `${up(fluss(rv.de))} (${fmt(rv.km)} km) hat seine Quelle auf meinem Gebiet.`], where(x => x.rivers.some(y => y.de === rv.de && y.source)), 2, 'fb');
    else add('riv:' + rv.de, 'riv:' + rv.de, 'Natur', [`Durch mein Gebiet fließt ${fluss(rv.de)} (${fmt(rv.km)} km).`, `${up(fluss(rv.de))} (${fmt(rv.km)} km) fließt auch durch mein Gebiet.`, `Zu meinen Flüssen zählt ${fluss(rv.de)} (${fmt(rv.km)} km).`], sh.length > 1 ? sh : where(x => x.rivers.some(y => y.de === rv.de)), 2, 'fb');
  }
  for (const lk of f.lakes.slice(0, 2)) add('lake:' + lk.de, 'lake:' + lk.de, 'Natur', `${/See$|see$|Meer$/.test(lk.de) ? 'Der ' + lk.de.replace(/^(Kaspisches|Totes)/, '$1') : lk.de} liegt ganz oder teilweise auf meinem Gebiet.`.replace(/^Der (Kaspisches Meer|Totes Meer)/, 'Das $1'), where(x => x.lakes.some(y => y.de === lk.de)), 2, 'fb');
  for (const v of [...new Set(f.volc)].slice(0, 2)) add('volc:' + v, 'volc:' + v, 'Natur', [`Auf meinem Gebiet liegt der Vulkan ${v}.`, `Der Vulkan ${v} gehört zu mir.`, `Zu meinen Vulkanen zählt ${v}.`], where(x => x.volc.includes(v)), 2, 'fb');
  // Fläche, Bevölkerung, Lage
  add('area', 'area', 'Geografie', (a => [`Meine Fläche beträgt rund ${a} km².`, `Rund ${a} km² groß ist mein Staatsgebiet.`, `Auf rund ${a} km² erstrecke ich mich.`])(ST[k].a >= 1000 ? fmt(Math.round(ST[k].a / 1000) * 1000) : fmt(ST[k].a, ST[k].a < 10 ? 2 : 0)), where((x, kk) => near(ST[kk].a, ST[k].a, 0.03)), 0, 'st');
  if (ST[k].p) add('pop', 'pop', 'Bevölkerung und Sprache', (n => [`Bei mir leben rund ${n} Menschen (Stand 2024).`, `Rund ${n} Menschen sind bei mir zu Hause (Stand 2024).`, `Meine Einwohnerzahl liegt bei rund ${n} (Stand 2024).`])(ST[k].p >= 1e6 ? fmt(ST[k].p / 1e6, ST[k].p >= 1e7 ? 0 : 1) + ' Mio.' : fmt(Math.round(ST[k].p / 1000) * 1000)), where((x, kk) => near(ST[kk].p, ST[k].p, 0.03)), ST[k].p > 1e8 ? 1 : 0, 'st');
  add('coord', 'coord', 'Geografie', (c => [`Mein geografischer Mittelpunkt liegt bei etwa ${c}.`, `Etwa bei ${c} liegt meine geografische Mitte.`])(`${Math.round(Math.abs(ST[k].lat))}° ${ST[k].lat >= 0 ? 'Nord' : 'Süd'} und ${Math.round(Math.abs(ST[k].lon))}° ${ST[k].lon >= 0 ? 'Ost' : 'West'}`), where((x, kk) => Math.abs(ST[kk].lat - ST[k].lat) < 2.5 && Math.abs(ST[kk].lon - ST[k].lon) < 2.5), 0, 'st');
  if (f.coastKm) add('coast', 'coast', 'Geografie', [`Meine Küstenlinie ist rund ${fmt(f.coastKm)} km lang.`, `Rund ${fmt(f.coastKm)} km Küste habe ich.`], where(x => near(x.coastKm, f.coastKm, 0.05)), -1, 'fb');
  if (k === 'LIE' || k === 'UZB') add('dbl', 'coast', 'Geografie', 'Ich bin ein doppelter Binnenstaat: Auch alle meine Nachbarn haben keinen Zugang zum Meer.', ['LIE', 'UZB'], 2, 'ls');
  if (f.nb.length) add('nbn', 'nbn', 'Geografie', f.nb.length === 1 ? ['Ich habe genau einen Nachbarstaat.', 'Nur ein einziger Staat grenzt an mich.'] : [`Ich habe ${f.nb.length} Nachbarstaaten.`, `${f.nb.length} Staaten grenzen an mich.`, `An meinen Landgrenzen liegen ${f.nb.length} Nachbarstaaten.`], where(x => x.nb.length === f.nb.length), 1, 'st');
  for (const b of f.nb) add('nb:' + b, 'nb', 'Geografie', [`Ich grenze an ${acc(deName(b))}.`, `Mit ${dat(deName(b))} teile ich eine Grenze.`, `${up(nom(deName(b)))} gehört zu meinen Nachbarstaaten.`], where(x => x.nb.includes(b)), 3, 'st');
  // Sprache, Religion
  if (f.langs.size && f.langs.size <= 4) { const ls = [...f.langs]; add('lang', 'lang', 'Bevölkerung und Sprache', ls.length === 1 ? [`Meine Amtssprache ist ${ls[0]}.`, `Amtssprache ist bei mir ${ls[0]}.`, `${ls[0]} ist meine Amtssprache.`] : [`Meine Amtssprachen sind ${list3(ls)}.`, `Amtssprachen sind bei mir ${list3(ls)}.`, `${list3(ls)} sind meine Amtssprachen.`], where(x => ls.every(l => x.langs.has(l))), 3, 'wc'); }
  if (f.rel && f.rel.none) add('rel', 'rel', 'Bevölkerung und Sprache', `Die größte Gruppe meiner Bevölkerung gehört keiner Religion an (${fmt(f.rel.pct, 1).replace(/,0$/, '')} %${f.rel.year ? ', Stand ' + f.rel.year : ''}).`, where(x => x.rel && x.rel.none && Math.abs(x.rel.pct - f.rel.pct) < 3), 0, 'fb');
  else if (f.rel) add('rel', 'rel', 'Bevölkerung und Sprache', ((pc, st) => f.rel.de === 'Shinto' ? `Die größte Religion bei mir ist der Shinto (${pc} %${st}).` : f.rel.de === 'Volksreligion' ? `Die größte Religionsgruppe bei mir folgt der Volksreligion (${pc} %${st}).`
    : [`Die größte Religionsgruppe bei mir sind ${f.rel.de} (${pc} %${st}).`, `${pc} % meiner Bevölkerung sind ${f.rel.de}${st ? ' (' + st.slice(2) + ')' : ''} – die größte Religionsgruppe.`, `Glaubensfrage: Am stärksten vertreten sind bei mir ${f.rel.de} (${pc} %${st}).`])(fmt(f.rel.pct, 1).replace(/,0$/, ''), f.rel.year ? ', Stand ' + f.rel.year : ''), where(x => x.rel && x.rel.de === f.rel.de && Math.abs(x.rel.pct - f.rel.pct) < 3), 0, 'fb');
  if (f.medAge && f.medAge.v) add('medage', 'medage', 'Bevölkerung und Sprache', ((v, y) => [`Das Medianalter meiner Bevölkerung liegt bei ${v} Jahren${y}.`, `Die Hälfte meiner Einwohner ist jünger als ${v} Jahre${y}.`])(fmt(f.medAge.v, 1).replace(/,0$/, ''), stand(f.medAge.y)), where(x => x.medAge && Math.abs(x.medAge.v - f.medAge.v) <= 0.3), -1, 'fb');
  if (f.life && f.life.v) add('life', 'life', 'Bevölkerung und Sprache', ((v, y) => [`Die Lebenserwartung bei Geburt liegt bei mir bei ${v} Jahren${y}.`, `Wer bei mir geboren wird, kann mit etwa ${v} Lebensjahren rechnen${y}.`])(fmt(f.life.v, 1).replace(/,0$/, ''), stand(f.life.y)), where(x => x.life && Math.abs(x.life.v - f.life.v) <= 0.3), -1, 'fb');
  if (f.urban && f.urban.v) add('urban', 'urban', 'Bevölkerung und Sprache', ((v, y) => [`${v} % meiner Bevölkerung leben in Städten${y}.`, `In Städten wohnen bei mir ${v} % der Menschen${y}.`])(fmt(f.urban.v, 1).replace(/,0$/, ''), stand(f.urban.y)), where(x => x.urban && Math.abs(x.urban.v - f.urban.v) <= 0.5), -1, 'fb');
  if (f.alc && f.alc.v != null) add('alc', 'alc', 'Kultur', f.alc.v < 0.1 ? `Alkohol wird bei mir praktisch nicht getrunken (unter 0,1 Liter reiner Alkohol pro Kopf und Jahr${f.alc.y ? ', Stand ' + f.alc.y : ''}).` : ((v, y) => [`Pro Kopf werden bei mir im Jahr rund ${v} Liter reiner Alkohol getrunken${y}.`, `Rund ${v} Liter reinen Alkohol trinkt man bei mir pro Kopf und Jahr${y}.`])(fmt(f.alc.v, 1).replace(/,0$/, ''), stand(f.alc.y)), where(x => x.alc && Math.abs(x.alc.v - f.alc.v) <= (f.alc.v < 0.1 ? 0.1 : 0.15)), -1, 'fb');
  // Staat und Symbole
  if (f.indep && f.indep.from) add('indep', 'indep', 'Geschichte', [`Ich bin seit dem ${deDate(f.indep)} unabhängig – vorher gehörte ich zu ${f.indep.from}.`, `Bis zum ${deDate(f.indep)} gehörte ich zu ${f.indep.from}, seitdem bin ich unabhängig.`].map(x => x.replace(/zu dem /, 'zum ').replace(/zu der /, 'zur ')), where(x => x.indep && x.indep.y === f.indep.y && x.indep.mo === f.indep.mo && x.indep.d === f.indep.d), 1, 'fb');
  if (f.hol && !(f.indep && f.indep.d === f.hol.d && f.indep.mo === f.hol.mo)) add('hol', 'hol', 'Traditionen und Feste', [`Mein Nationalfeiertag ist am ${deDate(f.hol, false)}.`, `Am ${deDate(f.hol, false)} feiere ich meinen Nationalfeiertag.`], where(x => x.hol && x.hol.d === f.hol.d && x.hol.mo === f.hol.mo), 1, 'fb');
  for (const s of f.sym.slice(0, 3)) add('sym:' + s, 'sym:' + s, 'Kultur', [`Zu meinen Nationalsymbolen gehört ${DICT.SYM[s]}.`, `${up(DICT.SYM[s])} ist eines meiner Nationalsymbole.`], where(x => x.sym.includes(s)), 2, 'fb');
  if (f.colorsOk && f.colors.length >= 2) { const cs = f.colors.map(c => DICT.COL[c]); add('colors', 'colors', 'Kultur', [`Meine Nationalfarben sind ${list3(cs)}.`, `${list3(cs)} sind meine Nationalfarben.`], where(x => x.colorsOk && x.colors.length === f.colors.length && f.colors.every(c => x.colors.includes(c))), 1, 'fb'); }
  if (f.anthem) add('anthem', 'anthem', 'Musik und Kunst', [`Meine Nationalhymne heißt „${f.anthem}“.`, `„${f.anthem}“ ist der Titel meiner Nationalhymne.`], [k], 2, 'fb'); // Titel oft in Landessprache: eindeutig, aber nicht für jeden sofort lösbar
  if (f.anthemMus) add('anthmus', 'anthmus', 'Musik und Kunst', [`Die Musik meiner Nationalhymne stammt von ${f.anthemMus}.`, `${f.anthemMus} komponierte meine Nationalhymne.`], where(x => x.anthemMus === f.anthemMus), 1, 'fb');
  if (f.anthemLyr) add('anthlyr', 'anthlyr', 'Musik und Kunst', [`Der Text meiner Nationalhymne stammt von ${f.anthemLyr}.`, `${f.anthemLyr} schrieb den Text meiner Nationalhymne.`], where(x => x.anthemLyr === f.anthemLyr), 1, 'fb');
  if (f.whsTotal) add('whsn', 'whsn', 'Kultur', [`Ich habe ${f.whsTotal} UNESCO-Welterbestätten (Stand 2025).`, `${f.whsTotal} meiner Stätten stehen auf der UNESCO-Welterbeliste (Stand 2025).`], where(x => x.whsTotal === f.whsTotal), 0, 'fb');
  for (const w of f.whs.slice(0, 8)) add('whs:' + w, 'whs:' + w, 'Architektur', [`Auf der UNESCO-Welterbeliste steht bei mir „${w}“ (englischer Originaltitel).`, `„${w}“ heißt eine meiner UNESCO-Welterbestätten (englischer Originaltitel).`, `Unter dem Titel „${w}“ steht eine meiner Stätten auf der Welterbeliste (englischer Originaltitel).`], where(x => x.whs.includes(w)), 2, 'fb');
  if (f.adm && f.adm.n > 1) add('adm', 'adm', 'Politik', [`Ich bin in ${f.adm.n} ${f.adm.de} gegliedert.`, `${f.adm.n} ${f.adm.de} bilden meine oberste Verwaltungsebene.`], where(x => x.adm && x.adm.n === f.adm.n && x.adm.de === f.adm.de), 1, 'fb');
  if (f.suf && f.suf !== 18) add('suf', 'suf', 'Politik', `Wählen darf man bei mir schon bzw. erst ab ${f.suf} Jahren.`.replace('schon bzw. erst', f.suf < 18 ? 'schon' : 'erst'), where(x => x.suf === f.suf), 1, 'fb');
  if (EU_YEAR[k]) add('eu', 'eu', 'Politik', EU_YEAR[k] === 1958 ? 'Ich gehöre zu den Gründungsmitgliedern der Europäischen Wirtschaftsgemeinschaft (1958), der heutigen EU.' : [`Ich bin seit ${EU_YEAR[k]} Mitglied der Europäischen Union.`, `Seit ${EU_YEAR[k]} gehöre ich zur Europäischen Union.`], where((x, kk) => EU_YEAR[kk] === EU_YEAR[k]), 2, 'mb');
  if (NATO_YEAR[k]) add('nato', 'nato', 'Politik', NATO_YEAR[k] === 1949 ? 'Ich gehöre zu den Gründungsmitgliedern der NATO (1949).' : [`Ich bin seit ${NATO_YEAR[k]} Mitglied der NATO.`, `${NATO_YEAR[k]} bin ich der NATO beigetreten.`], where((x, kk) => NATO_YEAR[kk] === NATO_YEAR[k]), 2, 'mb');
  if (EURO_YEAR[k]) add('euro', 'cur', 'Wirtschaft', EURO_YEAR[k] === 1999 ? 'Ich habe den Euro schon 1999 eingeführt (als Bargeld 2002).' : [`Ich habe den Euro ${EURO_YEAR[k]} eingeführt.`, `Seit ${EURO_YEAR[k]} zahle ich mit dem Euro.`], where((x, kk) => EURO_YEAR[kk] === EURO_YEAR[k]), 2, 'mb');
  if (OPEC.has(k)) add('opec', 'opec', 'Wirtschaft', 'Ich bin Mitglied der OPEC.', [...OPEC], 2, 'ls');
  if (G7.includes(k)) add('g7', 'g7', 'Politik', 'Ich gehöre zur Gruppe der Sieben (G7).', G7, 2, 'mb');
  if (USSR.has(k)) add('ussr', 'ussr', 'Geschichte', 'Ich war bis 1991 Teil der Sowjetunion.', [...USSR], 2, 'ls');
  if (YUGO.has(k)) add('yugo', 'yugo', 'Geschichte', 'Ich war Teil Jugoslawiens.', [...YUGO], 2, 'ls');
  const WMT = { BRA: 5, DEU: 4, ITA: 4, ARG: 3, FRA: 2, URY: 2, ESP: 1 };
  if (WMT[k]) add('wmwin', 'wm', 'Sport', WMT[k] === 1 ? 'Meine Männer-Nationalmannschaft wurde einmal Fußball-Weltmeister.' : `Meine Männer-Nationalmannschaft wurde ${WMT[k]}-mal Fußball-Weltmeister.`, Object.keys(WMT).filter(x => WMT[x] === WMT[k]), 3, 'ls');
  else if (WMHOST.has(k)) add('wmhost', 'wm', 'Sport', 'Ich war schon Gastgeber einer Fußball-Weltmeisterschaft der Männer.', [...WMHOST], 1, 'ls');
  if (OLY.has(k)) add('oly', 'oly', 'Sport', 'Ich habe schon Olympische Sommerspiele ausgerichtet.', [...OLY], 1, 'ls');
  // Codes
  if (f.tld) add('tld', 'tld', 'Alltag', [`Meine Internet-Domain endet auf ${f.tld}.`, `Webadressen aus meinem Land enden oft auf ${f.tld}.`, `${f.tld} ist meine Länderendung im Internet.`], where(x => x.tld === f.tld), 3, 'fb');
  if (f.phone) add('phone', 'phone', 'Alltag', [`Meine internationale Telefonvorwahl ist ${f.phone}.`, `Wer mich aus dem Ausland anruft, wählt ${f.phone}.`], where(x => x.phone === f.phone), 2, 'wc');
  if (f.reg) add('reg', 'reg', 'Alltag', [`Flugzeuge aus meinem Register tragen Kennzeichen, die mit „${f.reg.replace(/-$/, '')}“ beginnen.`, `„${f.reg.replace(/-$/, '')}“ steht am Anfang der Kennzeichen meiner Flugzeuge.`], where(x => x.reg === f.reg), 0, 'fb');
  // Wirtschaft
  const curs = Object.keys(f.wc.currencies || {});
  const curName = c => { try { return new Intl.DisplayNames(['de'], { type: 'currency' }).of(c); } catch (e) { return null; } };
  // Landesadjektiv im Währungsnamen weglassen („Ungarischer Forint“ → „Forint“), sonst verrät der Tipp den Namen
  const curShort = c => { const n = curName(c) || ''; const w = n.split(' '); return w.length > 1 && require('./ct-sim.js').stemLeak(NAME[k], w[0]) ? w.slice(1).join(' ') : n; };
  if (curs.length === 1 && curs[0] !== 'EUR' && curName(curs[0]) && curName(curs[0]) !== curs[0]) add('cur', 'cur', 'Wirtschaft', [`Meine Währung heißt ${curShort(curs[0])} (${curs[0]}).`, `Bezahlt wird bei mir mit ${curShort(curs[0])} (${curs[0]}).`, `${curShort(curs[0])} (${curs[0]}) heißt meine Währung.`], where(x => Object.keys(x.wc.currencies || {}).includes(curs[0])), 3, 'wc');
  const rare = arr => arr.slice().sort((a, b) => where(x => x.res.includes(a)).length - where(x => x.res.includes(b)).length);
  if (f.res.length >= 3) { const t3 = rare(f.res).slice(0, 3); add('res', 'res', 'Wirtschaft', [`Zu meinen Bodenschätzen gehören ${list3(t3.map(x => DICT.RES[x]))}.`, `In meinem Boden lagern unter anderem ${list3(t3.map(x => DICT.RES[x]))}.`], where(x => t3.every(y => x.res.includes(y))), 1, 'fb'); }
  const agr = f.agr.filter(x => DICT.AGR[x]);
  if (f.agrYear && agr.length >= 3 && f.agr.slice(0, 3).every(x => DICT.AGR[x])) { const t3 = f.agr.slice(0, 3); add('agr', 'agr', 'Wirtschaft', [`Meine mengenmäßig wichtigsten Agrarprodukte sind ${list3(t3.map(x => DICT.AGR[x]))}${stand(f.agrYear)}.`, `Mengenmäßig führen bei meinen Agrarprodukten ${list3(t3.map(x => DICT.AGR[x]))}${stand(f.agrYear)}.`], where(x => t3.every(y => x.agr.slice(0, 5).includes(y))), 1, 'fb'); }
  if (f.expYear && f.exp.length >= 2 && f.exp.slice(0, 2).every(x => DICT.EXP[x])) { const t2 = f.exp.slice(0, 2); add('exp', 'exp', 'Wirtschaft', [`Meine wichtigsten Exportgüter sind ${list3(t2.map(x => DICT.EXP[x]))}${stand(f.expYear)}.`, `Ins Ausland verkaufe ich vor allem ${list3(t2.map(x => DICT.EXP[x]))}${stand(f.expYear)}.`], where(x => t2.every(y => x.exp.slice(0, 3).includes(y))), 1, 'fb'); }
  if (f.partners.length >= 3) { const p3 = f.partners.slice(0, 3); add('partners', 'partners', 'Wirtschaft', [`Meine drei wichtigsten Exportpartner sind ${list3(p3.map(p => nom(p.de)))}${stand(f.epYear)}.`, `Am meisten exportiere ich an ${list3(p3.map(p => acc(p.de)))}${stand(f.epYear)}.`], where(x => p3.every(p => x.partners.slice(0, 3).some(q => q.de === p.de))), 1, 'fb'); }
  if (f.gdppc) add('gdppc', 'gdppc', 'Wirtschaft', ((v, y) => [`Mein Bruttoinlandsprodukt pro Kopf (Kaufkraft) liegt bei rund ${v} US-Dollar${y}.`, `Rund ${v} US-Dollar Wirtschaftsleistung pro Kopf (Kaufkraft) erziele ich${y}.`])(fmt(Math.round(f.gdppc / 100) * 100), stand(f.gdppcYear)), where(x => near(x.gdppc, f.gdppc, 0.03)), -1, 'fb');
  if (f.nuc) add('nuc', 'nuc', 'Wirtschaft', f.nuc === 1 ? 'Ich betreibe genau einen Kernreaktor (Stand 2025).' : `Ich betreibe ${f.nuc} Kernreaktoren (Stand 2025).`, where(x => x.nuc === f.nuc), 1, 'fb');
  const big = Object.entries(f.els).filter(([s, v]) => s !== 'fossil fuels' && v >= 40).sort((a, b) => b[1] - a[1])[0];
  if (big) { const de = { hydroelectricity: 'Wasserkraft', nuclear: 'Kernkraft', wind: 'Windkraft', solar: 'Solarenergie', geothermal: 'Erdwärme', 'biomass and waste': 'Biomasse' }[big[0]]; if (de) add('els', 'els', 'Wirtschaft', `Mehr als ${Math.floor(big[1] / 10) * 10} % meiner Kraftwerksleistung entfallen auf ${de} (Stand 2023).`, where(x => (x.els[big[0]] || 0) >= Math.floor(big[1] / 10) * 10), 1, 'fb'); }
  if (f.space && !norm(f.space).includes(norm(NAME[k]).slice(0, 5))) add('space', 'space', 'Wirtschaft', `Meine Raumfahrtagentur trägt die Abkürzung ${f.space}.`, [k], 2, 'fb');
  for (const p of f.ports.slice(0, 2)) { const de = cityDe(p); if (!CAP[k] || norm(de) !== norm(CAP[k])) add('port:' + de, 'city:' + de, 'Wirtschaft', [`Einer meiner wichtigsten Seehäfen ist ${de}.`, `${de} ist einer meiner wichtigsten Seehäfen.`], [k], 2, 'fb'); }
  if (f.spoken.length >= 2) { const sp = f.spoken.filter(x => !f.langs.has(x)).slice(0, 3); if (sp.length >= 2) add('spoken', 'spoken', 'Bevölkerung und Sprache', [`Neben den Amtssprachen werden bei mir unter anderem ${list3(sp)} gesprochen.`, `Auch ${list3(sp)} hört man bei mir, neben den Amtssprachen.`], where(x => sp.every(y => x.spoken.includes(y) || x.langs.has(y))), 2, 'fb'); }
  const HEAD = { King: ['Mein Staatsoberhaupt ist ein König.', x => x.head === 'King'], Queen: ['Mein Staatsoberhaupt ist eine Königin.', x => x.head === 'Queen'], Emperor: ['Mein Staatsoberhaupt ist ein Kaiser.', x => x.head === 'Emperor'], Emir: ['Mein Staatsoberhaupt trägt den Titel Emir.', x => x.head === 'Emir'], Sultan: ['Mein Staatsoberhaupt ist ein Sultan.', x => x.head === 'Sultan'], 'Grand Duke': ['Mein Staatsoberhaupt ist ein Großherzog.', x => x.head === 'Grand Duke'], Prince: ['Mein Staatsoberhaupt ist ein Fürst.', x => x.head === 'Prince'], Pope: ['Mein Staatsoberhaupt ist zugleich Oberhaupt der katholischen Kirche.', x => x.head === 'Pope'], 'Supreme Leader': ['An meiner Staatsspitze steht ein „Oberster Führer“.', x => x.head === 'Supreme Leader'], 'Co-princes': ['Ich habe zwei Staatsoberhäupter, die Kofürsten.', x => x.head === 'Co-princes'], 'Captains Regent': ['An meiner Spitze stehen zwei Capitani Reggenti, die alle sechs Monate wechseln.', x => x.head === 'Captains Regent'], realm: ['Mein Staatsoberhaupt ist der britische König, obwohl ich unabhängig bin.', x => x.head === 'realm'] };
  if (f.head && HEAD[f.head]) add('head', 'head', 'Politik', HEAD[f.head][0], where(HEAD[f.head][1]), 2, 'fb');
  if (f.leg && !/^(parlament|parliament|parlamento|parlement|congress|congreso|assembly)$/i.test(f.leg)) add('leg', 'leg', 'Politik', [`Mein Parlament heißt in der Landessprache „${f.leg}“.`, `„${f.leg}“ nennt sich mein Parlament in der Landessprache.`], where(x => x.leg === f.leg), 2, 'fb');
  if (f.flag) add('flag', 'flag', 'Kultur', `Meine Flagge: ${f.flag}.`, where(x => x.flag === f.flag), 3, 'fb');
  for (const ls of f.launch) add('launch:' + ls, 'launch', 'Wirtschaft', `Von meinem Gebiet aus starten Raketen – etwa vom Startplatz „${ls}“.`, [k], 2, 'fb');
  if (f.fleet) { const rk = KEYS.filter(x => (FT[x] ? FT[x].fleet : null) > f.fleet).length + 1; }
  if (f.rail) add('rail', 'rail', 'Wirtschaft', [`Mein Eisenbahnnetz ist rund ${fmt(f.rail)} km lang${stand(f.railY)}.`, `Rund ${fmt(f.rail)} km Schienen durchziehen mein Land${stand(f.railY)}.`], where(x => near(x.rail, f.rail, 0.03)), -1, 'fb');
  if (f.ipart.length >= 3) { const p3 = f.ipart.slice(0, 3); add('ipart', 'ipart', 'Wirtschaft', (x => [`Die meisten meiner Importe kommen aus ${x}${stand(f.ipYear)}.`, `Eingekauft wird bei mir vor allem in ${x}${stand(f.ipYear)}.`, `Meine wichtigsten Lieferländer: ${list3(p3.map(p => p.de))}${stand(f.ipYear)}.`])(list3(p3.map(p => p.de.replace(/^Vereinigte Staaten$/, 'den USA').replace(/^(Niederlande|Philippinen|Vereinigte Arabische Emirate)$/, 'den $1n').replace(/^Vereinigtes Königreich$/, 'dem Vereinigten Königreich').replace(/^(Schweiz|Türkei|Slowakei|Ukraine)$/, 'der $1')))), where(x => p3.every(p => x.ipart.slice(0, 3).some(q => q.de === p.de))), 0, 'fb'); }
  const HZ = { typhoon: 'Ich werde regelmäßig von Taifunen getroffen.', hurricane: 'Ich liege im Einzugsbereich atlantischer Hurrikane.', tsunami: 'Meine Küsten sind durch Tsunamis gefährdet.', sand: 'Bei mir kommt es zu Sand- und Staubstürmen.', avalanche: 'In meinen Bergen gehen Lawinen ab.', cyclone: 'Mich treffen tropische Wirbelstürme (Zyklone).' };
  for (const [h, txt] of Object.entries(HZ)) if (f.haz[h]) add('haz:' + h, 'haz', 'Natur', txt, where(x => x.haz[h]), 1, 'fb');
  for (const gp of f.geoparks.slice(0, 2)) add('geopark:' + gp, 'geopark:' + gp, 'Natur', [`Einer meiner UNESCO-Geoparks heißt „${gp}“.`, `„${gp}“ ist einer meiner UNESCO-Geoparks.`], where(x => x.geoparks.includes(gp)), 1, 'fb');
  // seltenste Exportware und seltenstes Agrarprodukt als eigene Information
  const ex2 = f.exp.slice(0, 2), exr = f.exp.slice(0, 5).filter(x => DICT.EXP[x] && !ex2.includes(x)).sort((a, b) => where(y => y.exp.slice(0, 5).includes(a)).length - where(y => y.exp.slice(0, 5).includes(b)).length)[0];
  if (exr && f.expYear) add('exp1', 'exp1', 'Wirtschaft', [`Eines meiner fünf wichtigsten Exportgüter: ${DICT.EXP[exr]}${stand(f.expYear)}.`, `Unter meinen fünf wichtigsten Exportgütern: ${DICT.EXP[exr]}${stand(f.expYear)}.`], where(y => y.exp.slice(0, 5).includes(exr)), 1, 'fb');
  const ag3 = f.agr.slice(0, 3), agr1 = f.agr.slice(0, 10).filter(x => DICT.AGR[x] && !ag3.includes(x)).sort((a, b) => where(y => y.agr.slice(0, 10).includes(a)).length - where(y => y.agr.slice(0, 10).includes(b)).length)[0];
  if (agr1 && f.agrYear) add('agr1', 'agr1', 'Wirtschaft', [`Eines meiner zehn mengenmäßig wichtigsten Agrarprodukte: ${DICT.AGR[agr1]}${stand(f.agrYear)}.`, `Mengenmäßig unter meinen zehn wichtigsten Agrarprodukten: ${DICT.AGR[agr1]}${stand(f.agrYear)}.`], where(y => y.agr.slice(0, 10).includes(agr1)), 1, 'fb');
  // Ranglistenplätze
  const RK = RANKS[k] || {};
  const RTXT = { erdoel: ['die größten nachgewiesenen Erdölreserven', 'Erdölreserven'], erdgas: ['die größten nachgewiesenen Erdgasreserven', 'Erdgasreserven'], goldreserven: ['die größten Goldreserven einer Zentralbank', 'Goldreserven'],
    tourismus: ['die meisten internationalen Touristenankünfte', 'internationalen Touristenankünften'], hdi: ['den höchsten Index der menschlichen Entwicklung', 'Index der menschlichen Entwicklung'], lebenserwartung: ['die höchste Lebenserwartung', 'Lebenserwartung'],
    militaer: ['die höchsten Militärausgaben', 'Militärausgaben'], bip: ['die größte Volkswirtschaft', 'Wirtschaftsleistung (BIP)'], co2: ['den höchsten CO₂-Ausstoß', 'CO₂-Ausstoß'], flaeche: ['die größte Fläche', 'Fläche'],
    bevoelkerung: ['die meisten Einwohner', 'Einwohnerzahl'], dichte: ['die höchste Bevölkerungsdichte', 'Bevölkerungsdichte'], kuestenlinie: ['die längste Küstenlinie', 'Küstenlänge'], flughaefen: ['die meisten Flughäfen', 'Zahl der Flughäfen'], unesco: ['die meisten UNESCO-Welterbestätten', 'Welterbestätten'] };
  const ORD = ['', '', 'zweit', 'dritt', 'viert', 'fünft'];
  for (const [id, [sup, noun]] of Object.entries(RTXT)) {
    const x = RK[id]; if (!x || x.rank > 20) continue;
    const sy = x.y && !['flaeche', 'kuestenlinie'].includes(id) ? ` (Stand ${x.y})` : '';
    const g0 = { flaeche: 'area', bevoelkerung: 'pop', kuestenlinie: 'coast', unesco: 'whsn' }[id] || 'rk:' + id;
    const same = KEYS.filter(kk => RANKS[kk] && RANKS[kk][id] && RANKS[kk][id].rank === x.rank);
    const thm = id === 'tourismus' || id === 'unesco' ? 'Kultur' : id === 'flaeche' || id === 'kuestenlinie' ? 'Geografie' : id === 'bevoelkerung' || id === 'dichte' || id === 'lebenserwartung' ? 'Bevölkerung und Sprache' : 'Wirtschaft';
    if (x.rank === 1) add('rk:' + id, g0, thm, [`Ich habe weltweit ${sup}${sy}.`, `Weltweit habe ich ${sup}${sy}.`], same, 3, 'ls');
    else if (x.rank <= 5) add('rk:' + id, g0, thm, `Ich habe weltweit ${sup.replace(/^die (größte|größten|meisten|höchste|höchsten|längste)/, (m, a) => 'die ' + ORD[x.rank] + a)}.`.replace('den höchsten Index', `den ${ORD[x.rank]}höchsten Index`).replace('den höchsten CO₂', `den ${ORD[x.rank]}höchsten CO₂`).replace(/\.$/, sy + '.'), same, 2, 'ls');
    else add('rk:' + id, g0, thm, `Bei der ${noun} liege ich weltweit auf Platz ${x.rank}.`.replace('Bei der internationalen', 'Bei den internationalen').replace('Bei der Erdöl', 'Bei den Erdöl').replace('Bei der Erdgas', 'Bei den Erdgas').replace('Bei der Gold', 'Bei den Gold').replace('Bei der Militär', 'Bei den Militär').replace('Bei der Welterbe', 'Bei den Welterbe').replace('Bei der CO₂', 'Beim CO₂').replace('Bei der Index', 'Beim Index').replace('Bei der Einwohner', 'Bei der Einwohner').replace('Bei der Zahl', 'Bei der Zahl').replace(/\.$/, sy + '.'), same, 0, 'ls');
  }
  if (f.fleet >= 2 && f.fleetY) { const rk = KEYS.filter(x => FT[x].fleet > f.fleet).length + 1;
    if (rk <= 5) add('fleet', 'fleet', 'Wirtschaft', rk === 1 ? `Unter meiner Flagge fahren mehr Handelsschiffe als unter jeder anderen (Stand ${f.fleetY}).` : `Unter meiner Flagge fährt die ${ORD[rk]}größte Handelsflotte der Welt (nach Schiffszahl${f.fleetY ? ', Stand ' + f.fleetY : ''}).`, [k], 2, 'fb');
    else add('fleet', 'fleet', 'Wirtschaft', [`Unter meiner Flagge fahren ${fmt(f.fleet)} Handelsschiffe${stand(f.fleetY)}.`, `Bei mir sind ${fmt(f.fleet)} Handelsschiffe registriert${stand(f.fleetY)}.`], where(x => near(x.fleet, f.fleet, 0.03)), -1, 'fb'); }
  OUT[k] = tips;
}

// ---------- kuratierte Tipps ----------
const CUR = {}; const curDir = path.join(__dirname, 'ct-curated');
if (fs.existsSync(curDir)) for (const fn of fs.readdirSync(curDir).filter(x => x.endsWith('.js')).sort()) for (const [k, arr] of Object.entries(require(path.join(curDir, fn)))) CUR[k] = (CUR[k] || []).concat(arr); // mehrere Dateien je Staat werden zusammengeführt
// Themen (gleiche Namen für Daten- und kuratierte Hinweise): die neun Hinweisarten Geografie und Lage, Natur und Landschaft,
// Städte und Infrastruktur, Geschichte, Kultur und Traditionen, Wirtschaft und Industrie, Bevölkerung und Sprachen,
// Internationale Besonderheiten, Bauwerke und Sehenswürdigkeiten – dazu feinere Kulturthemen (Essen, Musik, Personen, Sport …),
// damit eine Runde nicht zwei Hinweise derselben Art bekommt
const THEME = { K: 'Essen und Trinken', F: 'Kultur und Traditionen', L: 'Kultur und Traditionen', A: 'Bauwerke und Sehenswürdigkeiten', H: 'Geschichte', P: 'Persönlichkeiten', S: 'Sport', M: 'Musik und Kunst',
  N: 'Natur und Landschaft', W: 'Wirtschaft und Industrie', X: 'Internationale Besonderheiten', G: 'Geografie und Lage', V: 'Politik', B: 'Bevölkerung und Sprachen', U: 'Alltag', C: 'Städte und Infrastruktur' };
const THEME_DATA = { Geografie: 'Geografie und Lage', Natur: 'Natur und Landschaft', 'Städte': 'Städte und Infrastruktur', Architektur: 'Bauwerke und Sehenswürdigkeiten', Kultur: 'Kultur und Traditionen',
  'Traditionen und Feste': 'Kultur und Traditionen', Wirtschaft: 'Wirtschaft und Industrie', 'Bevölkerung und Sprache': 'Bevölkerung und Sprachen', 'Internationale Ereignisse': 'Internationale Besonderheiten', 'Essen und Nationalgerichte': 'Essen und Trinken' };
for (const k of KEYS) for (const t of OUT[k]) t.th = THEME_DATA[t.th] || t.th;
for (const [k, arr] of Object.entries(CUR)) {
  if (!OUT[k]) { console.warn('Unbekannter Staat in kuratierten Tipps:', k); continue; }
  if (!TOP60.includes(k)) { console.warn('Kuratierte Tipps für ein Land außerhalb der 60:', k); continue; }
  arr.forEach((s, i) => { const m = /^([1-5])\|([A-Z])\|(.+)$/.exec(s); if (!m) { console.warn('Formatfehler', k, s); return; }
    OUT[k].push({ t: m[3].trim(), l: +m[1], th: THEME[m[2]] || 'Kultur', f: 'cur' + i, g: 'cur' + i, m: null, n: null, src: 'kuratiert (Allgemeinwissen, Stand Nov. 2026)' }); });
}

// ---------- Prüfungen ----------
const leakNames = k => [...new Set([NAME[k], ...(AL[k] || []), (FT[k].wc.name || {}).common, (FT[k].wc.name || {}).official].filter(Boolean).map(norm))].filter(x => x.length >= 4);
const textCount = new Map(); for (const k of KEYS) for (const t of OUT[k]) { const c = t.c || t.t; textCount.set(c, (textCount.get(c) || 0) + 1); }
const REPORT = { meta: { built: new Date().toISOString().slice(0, 10), countries: KEYS.length }, countries: {} };
let dropped = { leak: 0, dup: 0, generic: 0, near: 0 };
const { content: ctContent, near: nearDup, stemLeak } = require('./ct-sim.js');
for (const k of KEYS) {
  const ns = leakNames(k), seen = new Set();
  OUT[k] = OUT[k].filter(t => {
    if (ns.some(n => norm(t.t).includes(n)) || stemLeak(NAME[k], t.t)) { dropped.leak++; return false; }
    const key = norm(t.t); if (seen.has(key)) { dropped.dup++; return false; } seen.add(key);
    if (t.src !== SRC.mb && t.src !== SRC.ls && textCount.get(t.c || t.t) > 12) { dropped.generic++; return false; } // derselbe Wortlaut bei sehr vielen Ländern
    return true;
  });
  // nahezu gleiche Aussagen (z. B. kuratiert und aus Daten): die inhaltsärmere entfällt, bei Gleichstand die kuratierte
  const W = OUT[k].map(t => ({ t: t.t, f: t.f, w: ctContent(t.t) })), drop = new Set();
  for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) {
    if (drop.has(i) || drop.has(j) || !nearDup(W[i], W[j])) continue;
    const ci = OUT[k][i].src.startsWith('kuratiert'), cj = OUT[k][j].src.startsWith('kuratiert');
    const loser = W[i].w.size !== W[j].w.size ? (W[i].w.size < W[j].w.size ? i : j) : (ci && !cj ? i : cj && !ci ? j : j);
    drop.add(loser);
  }
  dropped.near += drop.size; OUT[k] = OUT[k].filter((t, i) => !drop.has(i));
  const byL = [0, 0, 0, 0, 0, 0], th = {};
  for (const t of OUT[k]) { byL[t.l]++; th[t.th] = (th[t.th] || 0) + 1; }
  REPORT.countries[k] = { name: NAME[k], total: OUT[k].length, perLevel: byL.slice(1), themes: th, curated: OUT[k].filter(t => t.src.startsWith('kuratiert')).length, data: OUT[k].filter(t => !t.src.startsWith('kuratiert')).length,
    meetsTarget: byL.slice(1).every(n => n >= 20), uniqueAtL5: OUT[k].filter(t => t.l === 5 && (t.n === 1 || t.n === null)).length };
}
const out = { meta: { built: REPORT.meta.built, note: 'Länder-Tippdatenbank für „Länder raten“. l = Stufe 1 (sehr schwer) bis 5 (sehr eindeutig); m = Staaten, auf die die Aussage zutrifft (null = nur für dieses Land belegt).', sources: SRC }, c: {} };
for (const k of TOP60) out.c[k] = OUT[k].map(({ t, l, th, f, g, m, src }) => ({ t, l, th, f, g, m, src }));
fs.writeFileSync(path.join(ROOT, 'data', 'country-tips.json'), JSON.stringify(out));
const tot = TOP60.reduce((s, k) => s + OUT[k].length, 0);
for (const k of KEYS) if (!TOP60.includes(k)) delete REPORT.countries[k];
REPORT.meta.total = tot; REPORT.meta.dropped = dropped;
REPORT.meta.perLevel = [1, 2, 3, 4, 5].map(l => TOP60.reduce((s, k) => s + OUT[k].filter(t => t.l === l).length, 0));
REPORT.meta.meetsTarget = TOP60.filter(k => REPORT.countries[k].meetsTarget).length; REPORT.meta.countries = TOP60.length;
fs.writeFileSync(path.join(ROOT, 'data', 'country-tips-report.json'), JSON.stringify(REPORT, null, 1));
console.log(`country-tips.json: ${TOP60.length} Staaten, ${tot} Tipps (Ø ${(tot / TOP60.length).toFixed(1)}), je Stufe ${REPORT.meta.perLevel.join('/')}, verworfen ${JSON.stringify(dropped)}, Ziel (20 je Stufe) erreicht: ${REPORT.meta.meetsTarget}`);
