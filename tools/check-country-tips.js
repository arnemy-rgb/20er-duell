// Qualitätsprüfung der Länder-Tippdatenbank (data/country-tips.json) für „Länder raten“ – genau die 60 Länder aus TOP60.
// Prüft automatisiert: Namensnennung, Ich-Form, Text- und Faktdubletten, nahezu gleiche Formulierungen, länderübergreifende
// Wiederholungen, Themenvielfalt, Stufen (Eindeutigkeit gegen Trefferzahl), Quellen und Gültigkeitsstand bei Statistiken.
// Schreibt eine Übersicht je Land nach data/country-tips-report.md. Aufruf: node tools/check-country-tips.js (Exitcode 1 bei Fehlern)
const fs = require('fs'), path = require('path');
const { norm } = require('../lib/match.js');
const ROOT = path.join(__dirname, '..');

function check(DB) {
  DB = DB || JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'country-tips.json'), 'utf8'));
  const LISTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'lists.json'), 'utf8')).lists;
  const NAME = {}, AL = {};
  for (const id of ['europa', 'afrika', 'asien', 'nordamerika', 'suedamerika', 'ozeanien']) for (const it of LISTS.find(l => l.id === id).items) { NAME[it.key] = it.name.replace(/ \(auch:.*\)$/, ''); AL[it.key] = it.al; }
  const errs = [], warn = [], E = (k, m) => errs.push(k + ': ' + m), Wn = (k, m) => warn.push(k + ': ' + m);
  const { content, near, stemLeak } = require('./ct-sim.js');
  const textCountries = new Map();
  for (const [k, arr] of Object.entries(DB.c)) for (const t of arr) { const n = norm(t.t); if (!textCountries.has(n)) textCountries.set(n, new Set()); textCountries.get(n).add(k); }
  const rows = [];
  const TOP60 = require('../lib/countries.js').TOP60;
  for (const k of Object.keys(DB.c)) if (!TOP60.includes(k)) E(k, 'gehört nicht zu den 60 Ländern von „Länder raten“');
  for (const k of TOP60) {
    const arr = DB.c[k]; if (!arr) { E(k, 'fehlt'); continue; }
    const ns = [...new Set([NAME[k], ...(AL[k] || [])].map(norm))].filter(x => x.length >= 4);
    const byL = [0, 0, 0, 0, 0, 0], th = {}, facts = new Set(), seen = [];
    for (const t of arr) {
      if (!(t.l >= 1 && t.l <= 5)) E(k, 'ungültige Stufe: ' + t.t);
      if (ns.some(n => norm(t.t).includes(n))) E(k, 'nennt das Land: ' + t.t);
      if (stemLeak(NAME[k], t.t)) E(k, 'verrät den Namen über ein Landesadjektiv: ' + t.t);
      if (!/\b(ich|mich|mir|mein|meine|meinem|meinen|meiner|meines)\b/i.test(t.t)) E(k, 'nicht in Ich-Form: ' + t.t);
      if (!t.src) E(k, 'ohne Quelle: ' + t.t);
      if (t.m && !t.m.includes(k)) E(k, 'Trefferliste ohne das Land selbst: ' + t.t);
      if (t.m && t.l === 5 && t.m.length > 3) E(k, `Stufe 5, trifft aber auf ${t.m.length} Länder zu: ${t.t}`);
      if (t.m && t.l === 1 && t.m.length === 1 && !/\d/.test(t.t)) Wn(k, 'Stufe 1, obwohl eindeutig: ' + t.t);
      if (/Medianalter|Lebenserwartung|Bruttoinlandsprodukt|Einwohner|leben rund|Exportpartner|Importe|Agrarprodukte|Exportgüter|Kraftwerksleistung|Handelsschiffe|Eisenbahnnetz|Alkohol/.test(t.t) && !/Stand \d{4}|\(\d{4}\)/.test(t.t) && !/^kuratiert/.test(t.src)) E(k, 'Statistik ohne Gültigkeitsstand: ' + t.t);
      const fk = t.f; if (facts.has(fk)) E(k, 'Fakt doppelt: ' + fk); facts.add(fk);
      // nahezu gleiche Formulierung (gleiche Aussage anders gesagt); Vorlagen mit verschiedenen Eigennamen (Welterbe, Geoparks …) zählen nicht
      const w = content(t.t), me = { t: t.t, f: t.f, w };
      for (const s of seen) if (near(me, s)) { E(k, 'nahezu gleiche Aussage: „' + t.t + '“ / „' + s.t + '“'); break; }
      seen.push(me);
      const tc = textCountries.get(norm(t.t)).size; if (tc > 12 && !/Mitglied|Gründungs|Sowjetunion|Jugoslawien|OPEC|G7|Euro|Olympisch|Weltmeisterschaft/.test(t.t)) Wn(k, `Wortlaut bei ${tc} Ländern: ${t.t}`);
      byL[t.l]++; th[t.th] = (th[t.th] || 0) + 1;
    }
    if (Object.keys(th).length < 5) E(k, 'weniger als fünf Themen');
    if (byL.slice(1).some(n => n < 1)) E(k, 'nicht alle fünf Stufen vorhanden');
    const top = Object.entries(th).sort((a, b) => b[1] - a[1]);
    rows.push({ k, name: NAME[k], total: arr.length, byL: byL.slice(1), themes: Object.keys(th).length, top: top.slice(0, 3).map(([a, n]) => a + ' ' + n).join(', '),
      curated: arr.filter(t => /^kuratiert/.test(t.src)).length, best: arr.filter(t => /^kuratiert/.test(t.src)).sort((a, b) => b.l - a.l).slice(0, 2).map(t => t.t),
      rep: Object.entries(arr.reduce((o, t) => { const f = String(t.f).replace(/[:\d].*$/, ''); if (f !== 'cur') o[f] = (o[f] || 0) + 1; return o; }, {})).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).map(([f, n]) => (FAM[f] || f) + ' ' + n).join(', ') });
  }
  return { errs, warn, rows };
}
const FAM = { whs: 'Welterbe', nb: 'Nachbarn', city: 'Städte', geop: 'Geoparks', res: 'Bodenschätze', agr: 'Agrarprodukte', exp: 'Exportgüter', ipart: 'Importpartner', part: 'Exportpartner', rk: 'Ranglisten', river: 'Flüsse', lake: 'Seen', volc: 'Vulkane', lang: 'Sprachen', mb: 'Mitgliedschaften', adm: 'Verwaltung', hol: 'Feiertage' };
function report(rows) {
  const tot = rows.reduce((s, r) => s + r.total, 0), meet = rows.filter(r => r.byL.every(n => n >= 20)).length;
  let md = `# Länder-Tippdatenbank – Prüfbericht\n\n${rows.length} Staaten, ${tot} Tipps (Ø ${(tot / rows.length).toFixed(1)}). Ziel „mindestens 20 je Stufe“ erreicht: ${meet} von ${rows.length}.\n\n`;
  md += '| Land | Tipps | Stufe 1/2/3/4/5 | kuratiert | Themen | häufigste Themen | wiederkehrende Vorlagen (≥ 3) | charakteristische Tipps |\n|---|---|---|---|---|---|---|---|\n';
  for (const r of rows.sort((a, b) => a.name.localeCompare(b.name, 'de'))) md += `| ${r.name} | ${r.total} | ${r.byL.join('/')} | ${r.curated} | ${r.themes} | ${r.top} | ${r.rep || '–'} | ${r.best.join(' · ').replace(/\|/g, '/')} |\n`;
  return md;
}
if (require.main === module) {
  const r = check();
  r.errs.slice(0, 40).forEach(e => console.log('FEHLER ' + e));
  fs.writeFileSync(path.join(ROOT, 'data', 'country-tips-report.md'), report(r.rows));
  const tot = r.rows.reduce((s, x) => s + x.total, 0);
  console.log(`${r.rows.length} Staaten, ${tot} Tipps, ${r.errs.length} Fehler, ${r.warn.length} Hinweise – Bericht: data/country-tips-report.md`);
  process.exit(r.errs.length ? 1 : 0);
}
module.exports = { check, report };
