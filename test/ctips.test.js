// Abwechslung der Tipps bei „Länder raten“: Satzanfänge in der Datenbank, Aufbau jeder Runde (Allgemein → Konkret,
// fünf Themen, höchstens eine reine Kennzahl, kein Satzanfang doppelt), Wechsel der Tipp-Arten zwischen den Runden
// einer Partie, verschiedene Formulierungen derselben Tipp-Art bei verschiedenen Ländern. Die sachliche Prüfung
// (Name verraten, Ich-Form, Stand, Dubletten) macht tools/check-country-tips.js. node test/ctips.test.js
const db = require('../lib/ctips.js').load();
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) fail++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const all = Object.values(db.raw).flat(), keys = Object.keys(db.raw).filter(db.has);
const fam = t => /^kuratiert/.test(t.src) ? 'cur' : String(t.f).replace(/[:\d].*$/, '');
const DRY = new Set(['medage', 'life', 'urban', 'alc', 'gdppc', 'coord', 'meanel', 'cappop', 'coast', 'rail', 'reg', 'fleet', 'els', 'rk', 'whsn', 'nbn', 'area', 'pop', 'phone']);
const w1 = t => t.split(/\s+/)[0], w2 = t => t.split(/\s+/).slice(0, 2).join(' ');
let seed = 20261102; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Datenbank
{
  const f1 = new Map(), f2 = new Set();
  for (const t of all) { f1.set(w1(t.t), (f1.get(w1(t.t)) || 0) + 1); f2.add(w2(t.t)); }
  const [top, cnt] = [...f1].sort((a, b) => b[1] - a[1])[0];
  const TOP60 = require('../lib/countries.js').TOP60;
  ok(keys.length === 60 && TOP60.length === 60 && new Set(TOP60).size === 60 && TOP60.every(k => keys.includes(k)) && Object.keys(db.raw).length === 60,
    `Genau die 60 festgelegten Länder in der Datenbank, keine weiteren (${Object.keys(db.raw).length})`);
  const per = keys.map(k => db.raw[k].length), cur = keys.map(k => db.raw[k].filter(t => fam(t) === 'cur').length);
  ok(Math.min(...per) >= 60, `Mindestens 60 Hinweise je Land (min. ${Math.min(...per)}, Ø ${(per.reduce((a, b) => a + b, 0) / 60).toFixed(0)})`);
  ok(Math.min(...cur) >= 30, `Mindestens 30 individuell formulierte Hinweise je Land (min. ${Math.min(...cur)})`);
  ok(f2.size >= 2500, `Viele verschiedene Satzanfänge: ${f2.size}`);
  ok(cnt / all.length < 0.14, `Kein Satzanfang dominiert: häufigster „${top}“ bei ${(100 * cnt / all.length).toFixed(1)} % (v7.0: „Meine“ 22 %)`);
  // dieselbe Tipp-Art erscheint bei verschiedenen Ländern in unterschiedlichen Formulierungen
  const by = new Map();
  for (const t of all) { const f = fam(t); if (f === 'cur') continue; if (!by.has(f)) by.set(f, new Set()); by.get(f).add(t.t.replace(/[\d.,]+/g, '#').replace(/„[^“]*“/g, 'Q').split(/\s+/).slice(0, 4).join(' ')); }
  const big = [...by].filter(([f]) => all.filter(t => fam(t) === f).length >= 100), mono = big.filter(([, s]) => s.size < 2).map(([f]) => f);
  ok(!mono.length, `Jede häufige Tipp-Art (${big.length}) hat mehrere Formulierungen` + (mono.length ? ': ' + mono.join(', ') : ''));
  const NEED = ['Geografie und Lage', 'Natur und Landschaft', 'Städte und Infrastruktur', 'Geschichte', 'Kultur und Traditionen', 'Wirtschaft und Industrie',
    'Bevölkerung und Sprachen', 'Internationale Besonderheiten', 'Bauwerke und Sehenswürdigkeiten'];
  const miss = keys.filter(k => { const s = new Set(db.raw[k].map(t => t.th)); return NEED.some(x => !s.has(x)); });
  ok(!miss.length, `Jedes Land hat Hinweise aus allen neun Hinweis-Arten (Geografie … Bauwerke)` + (miss.length ? ': ' + miss.join(', ') : ''));
  const lv = keys.filter(k => [1, 2, 3, 4, 5].some(l => db.raw[k].filter(t => t.l === l).length < (l === 5 ? 2 : 6)));
  ok(!lv.length, 'Jede Schwierigkeitsstufe ist je Land ausreichend besetzt (Stufe 1–4: ≥ 6, Stufe 5: ≥ 2)' + (lv.length ? ': ' + lv.join(', ') : ''));
}

// Runden und Partien
{
  let rounds = 0, badLevel = 0, fiveTh = 0, dry2 = 0, sameW = 0, rep = 0, pairs = 0, overlap = 0, nonCur = 0, tips = 0;
  for (let g = 0; g < 400; g++) {
    let recent = [], prev = null, prevKey = null;
    for (let i = 0; i < 6; i++) { // wie im Spiel: die Tipp-Arten der letzten zwei Runden treten zurück
      const k = keys[Math.floor(rnd() * keys.length)];
      const p = db.pick(k, rnd, new Set(recent.flat()));
      recent = [p.map(t => t.fam)].concat(recent).slice(0, 2);
      rounds++;
      if (p.length !== 5 || p.some((t, j) => t.l !== j + 1)) badLevel++;
      if (new Set(p.map(t => t.th)).size === 5) fiveTh++;
      if (p.filter(t => DRY.has(t.fam)).length > 1) dry2++;
      if (new Set(p.map(t => w1(t.t))).size < 5) sameW++;
      if (prev) { const pf = new Set(prev.map(t => t.fam).filter(f => f !== 'cur')); rep += p.filter(t => pf.has(t.fam)).length; pairs++; }
      nonCur += p.filter(t => t.fam !== 'cur').length; tips += 5;
      prev = p; prevKey = k;
    }
  }
  ok(!badLevel, `${rounds} Runden: immer fünf Tipps, Stufe 1 → 5 (vom Allgemeinen zum Konkreten)`);
  ok(fiveTh / rounds >= 0.98, `Fünf verschiedene Themen pro Land in ${(100 * fiveTh / rounds).toFixed(1)} % der Runden`);
  ok(!dry2, `Nie mehr als eine reine Kennzahl (Medianalter, Koordinaten, Vorwahl …) pro Land (${dry2})`);
  ok(sameW / rounds <= 0.01, `Kein Satzanfang doppelt innerhalb eines Landes (${sameW} von ${rounds} Runden)`);
  ok(rep / pairs <= 0.05, `Tipp-Arten wechseln von Land zu Land: Ø ${(rep / pairs).toFixed(3)} Wiederholungen aus der Vorrunde`);
  ok(nonCur / tips > 0.05 && nonCur / tips < 0.45, `Überwiegend individuell formulierte Hinweise, Datenhinweise zur Abwechslung (${(100 * (1 - nonCur / tips)).toFixed(0)} % individuell)`);
}

// Dasselbe Land in verschiedenen Partien
{
  let bad = [];
  for (const k of ['DEU', 'FRA', 'BRA', 'JPN', 'KEN', 'NZL', 'SGP', 'JAM']) {
    const sets = new Set(), tipsSeen = new Set();
    for (let i = 0; i < 30; i++) { const p = db.pick(k, rnd); sets.add(p.map(t => t.t).join('|')); p.forEach(t => tipsSeen.add(t.t)); }
    if (sets.size < 20 || tipsSeen.size < 20) bad.push(`${k}: ${sets.size} Kombinationen, ${tipsSeen.size} Tipps`);
  }
  ok(!bad.length, 'Dasselbe Land bekommt in jeder Partie andere Tipps (30 Ziehungen: ≥ 20 verschiedene Kombinationen und Tipps)' + (bad.length ? ' – ' + bad.join('; ') : ''));
}

console.log(`\n${fail ? fail + ' FEHLER von ' + n : 'ALLES OK (' + n + ' Prüfungen)'}`);
process.exit(fail ? 1 : 0);
