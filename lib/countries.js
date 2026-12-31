// Länderdefinition für „Länder raten“ (und die Flaggen-Duelle): eine Liste, eine ID pro Staat, für Globus und Texteingabe.
//
// Gültige Antworten: die 193 UN-Mitgliedstaaten und die Vatikanstadt (UN-Beobachterstaat) – 194 Staaten, ID = ISO 3166-1 alpha-3.
// Nicht im Spiel (Antwort wird ohne Wertung zurückgewiesen, der Spieler kann innerhalb seiner Zeit neu antworten):
//  - teilweise anerkannte Staaten und umstrittene Gebiete (Kosovo, Taiwan, Palästina, Westsahara, Nordzypern, Somaliland …),
//  - abhängige Gebiete, Überseegebiete und frei assoziierte Staaten (Grönland, Puerto Rico, Hongkong, Cookinseln …).
// Auf dem Globus sind solche Flächen nicht wählbar; integrale Landesteile zählen zum Staat (Französisch-Guayana → Frankreich,
// Alaska → USA). England, Schottland, Wales und Nordirland gelten als „Vereinigtes Königreich“ (wie in allen Listen).
// Mehrdeutige Eingaben („Kongo“, „Korea“, gleich nahe Tippfehler zweier Orte) werden ebenfalls ohne Wertung zurückgewiesen.
const { match, norm, variants } = require('./match.js');

const NOT_IN_GAME = {
  partial: ['Kosovo', 'Taiwan', 'Republik China', 'Republic of China', 'Palästina', 'Staat Palästina', 'Palestine', 'State of Palestine', 'Palästinensische Gebiete',
    'Westjordanland', 'West Bank', 'Gazastreifen', 'Gaza', 'Westsahara', 'Western Sahara', 'Demokratische Arabische Republik Sahara', 'Sahrawi Republic',
    'Nordzypern', 'Northern Cyprus', 'Türkische Republik Nordzypern', 'Somaliland', 'Abchasien', 'Abkhazia', 'Südossetien', 'South Ossetia', 'Transnistrien', 'Transnistria', 'Bergkarabach', 'Arzach'],
  dependent: ['Grönland', 'Greenland', 'Färöer', 'Färöer-Inseln', 'Faroe Islands', 'Puerto Rico', 'Guam', 'Amerikanisch-Samoa', 'American Samoa', 'Amerikanische Jungferninseln',
    'Nördliche Marianen', 'Hongkong', 'Hong Kong', 'Macau', 'Macao', 'Französisch-Guayana', 'French Guiana', 'Neukaledonien', 'New Caledonia', 'Französisch-Polynesien',
    'French Polynesia', 'Tahiti', 'Réunion', 'Martinique', 'Guadeloupe', 'Mayotte', 'Saint-Pierre und Miquelon', 'Wallis und Futuna', 'Gibraltar', 'Falklandinseln',
    'Falkland Islands', 'Bermuda', 'Kaimaninseln', 'Cayman Islands', 'Britische Jungferninseln', 'British Virgin Islands', 'Anguilla', 'Montserrat', 'Turks- und Caicosinseln',
    'St. Helena', 'Isle of Man', 'Jersey', 'Guernsey', 'Aruba', 'Curaçao', 'Sint Maarten', 'Bonaire', 'Cookinseln', 'Cook Islands', 'Niue', 'Tokelau', 'Åland', 'Aland',
    'Spitzbergen', 'Svalbard', 'Azoren', 'Madeira', 'Kanarische Inseln', 'Antarktis', 'Antarctica', 'Weihnachtsinsel', 'Norfolkinsel', 'Pitcairninseln']
};

// „Länder raten“: fest definierte Auswahl der 60 bekanntesten Staaten der Welt (ISO 3166-1 alpha-3, jeder genau einmal).
// Enthält die 50 Staaten von „Länderumrisse“ (lib/outlines.js, TOP50) und zehn weitere international sehr bekannte Länder.
// Europa 19, Asien 18 (mit Russland), Afrika 10, Amerika 11, Ozeanien 2. Gesucht werden nur diese Länder; als Antwort
// werden weiterhin alle 194 Staaten erkannt (eine falsche Antwort darf jedes Land sein).
const TOP60 = ['DEU', 'FRA', 'ITA', 'ESP', 'PRT', 'GBR', 'IRL', 'ISL', 'NOR', 'SWE', 'FIN', 'POL', 'UKR', 'GRC', 'CHE', 'NLD', 'AUT', 'BEL', 'DNK',
  'RUS', 'CHN', 'JPN', 'IND', 'IDN', 'TUR', 'IRN', 'SAU', 'KOR', 'PRK', 'THA', 'VNM', 'PHL', 'MNG', 'PAK', 'ISR', 'IRQ', 'SGP',
  'EGY', 'ZAF', 'NGA', 'MAR', 'KEN', 'MDG', 'ETH', 'DZA', 'COD', 'TZA',
  'USA', 'CAN', 'MEX', 'BRA', 'ARG', 'CHL', 'PER', 'COL', 'CUB', 'VEN', 'JAM',
  'AUS', 'NZL'];

// Inseln oder Regionen, die sich mehrere Staaten teilen: mehrdeutig, nicht falsch
const SHARED = { Neuguinea: ['PNG', 'IDN'], 'New Guinea': ['PNG', 'IDN'], Borneo: ['IDN', 'MYS', 'BRN'], Hispaniola: ['HTI', 'DOM'], Timor: ['TLS', 'IDN'],
  Feuerland: ['ARG', 'CHL'], 'Tierra del Fuego': ['ARG', 'CHL'], Kaschmir: ['IND', 'PAK'], Kashmir: ['IND', 'PAK'], Tirol: ['AUT', 'ITA'], Lappland: ['FIN', 'SWE', 'NOR'] };

function create(DATA) {
  const NAME = {}, ITEMS = [];
  for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) for (const it of DATA.byId[id].items) { NAME[it.key] = it.name.replace(/ \(auch:.*\)$/, ''); ITEMS.push(it); }
  const KEYS = Object.keys(NAME);
  // exakte Schreibweisen → Staat; Wörter, die in Namen mehrerer Staaten vorkommen („Kongo“) → mehrdeutig
  const EXACT = new Map(), WORDS = new Map();
  for (const it of ITEMS) for (const a of it.al.concat(it.name)) {
    for (const v of variants(a)) { if (!EXACT.has(v)) EXACT.set(v, new Set()); EXACT.get(v).add(it.key); }
    for (const w of String(a).split(/[\s\-–,()/]+/)) { const n = norm(w); if (n.length < 4) continue; if (!WORDS.has(n)) WORDS.set(n, new Set()); WORDS.get(n).add(it.key); }
  }
  const NIG = new Map();
  for (const [kind, names] of Object.entries(NOT_IN_GAME)) for (const n of names) for (const v of variants(n)) NIG.set(v, { kind, name: n });
  const SH = new Map(); for (const [n, ks] of Object.entries(SHARED)) for (const v of variants(n)) SH.set(v, ks);
  const NIG_ITEMS = [...NIG.entries()].map(([v, x]) => ({ key: 'nig:' + v, name: x.name, al: [], kind: x.kind }));

  // Ergebnis: { kind: 'country', key, typo } | { kind: 'ambiguous', keys } | { kind: 'notInGame', name, why } | { kind: 'other' } | { kind: 'unknown' } | { kind: 'empty' }
  function classify(text) {
    const raw = String(text || '').trim().slice(0, 60);
    const xs = variants(raw); if (!xs.length) return { kind: 'empty' };
    for (const x of xs) { const s = EXACT.get(x); if (s) return s.size === 1 ? { kind: 'country', key: [...s][0], typo: false } : { kind: 'ambiguous', keys: [...s] }; }
    for (const x of xs) { const n = NIG.get(x); if (n) return { kind: 'notInGame', name: n.name, why: n.kind }; }
    for (const x of xs) { const s = SH.get(x); if (s) return { kind: 'ambiguous', keys: s }; }
    for (const x of xs) { const s = WORDS.get(x); if (s && s.size > 1 && s.size <= 4) return { kind: 'ambiguous', keys: [...s] }; }
    const m = match(raw, ITEMS, DATA.global, { detail: true });
    if (m && m.item) return { kind: 'country', key: m.item.key, typo: !!m.typo };
    if (m && m.ambiguous) return { kind: 'ambiguous', keys: m.ambiguous };
    // Tippfehler eines nicht zugelassenen Gebiets („Grönlnd“) ebenfalls ohne Wertung
    const t = match(raw, NIG_ITEMS, [], {});
    if (t && t.item) return { kind: 'notInGame', name: t.item.name, why: t.item.kind };
    if (m && m.other) return { kind: 'other' };
    return { kind: 'unknown' };
  }
  return { NAME, ITEMS, KEYS, classify, NOT_IN_GAME };
}
module.exports = { create, NOT_IN_GAME, TOP60 };
