// Erkennung „nahezu gleicher Aussagen“ in der Länder-Tippdatenbank (gemeinsam für Aufbau und Prüfung).
// Zwei Tipps gelten als gleich, wenn ≥ 80 % der Inhaltswörter des kürzeren im längeren vorkommen.
// Ausgenommen: Vorlagen derselben Familie mit verschiedenen Eigennamen (Welterbe, Geoparks …), Nachbarschafts-Tipps
// („Ich grenze an X“ gegen Grenz-Sehenswürdigkeiten) und Hymnen-Text gegen Hymnen-Musik derselben Person.
const STOP = new Set('ich habe hat bin ist sind war wird werden wurde die der das den dem des ein eine einer einen eines mein meine meiner meinem meinen meines bei mir mich mit und oder von vom zu zum zur im in auf als welt weltweit stand seit nach für über auch noch dort hier gibt gilt gelten liegt liegen sehr viele vielen besonders einem jahr jahre jahren rund etwa mehr als mio mrd'.split(' '));
const content = t => new Set(t.replace(/\(?Stand \d{4}\)?/g, ' ').replace(/(\d)[.,](\d)/g, '$1$2').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(w => (w.length > 2 || /\d/.test(w)) && !STOP.has(w)));
const cont = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / Math.min(a.size, b.size); };
const fam = f => String(f).replace(/[:\d].*$/, '');
function near(a, b) { // a, b: { t, f, w? }
  const fa = fam(a.f), fb = fam(b.f);
  if (fa === fb && fa !== 'cur') return false;
  if (fa === 'nb' || fb === 'nb') return false;
  if (/^anth/.test(fa) && /^anth/.test(fb)) return false;
  const wa = a.w || content(a.t), wb = b.w || content(b.t);
  return wa.size >= 2 && wb.size >= 2 && cont(wa, wb) >= 0.8;
}
module.exports = { content, near, fam };
// Namensstamm im Text (z. B. „ungarisch“, „Canto degli Italiani“, „rumänisch-orthodox“): verrät das Land fast wie der Name.
// Nur für einteilige Namen; Eigennamen anderer Dinge, die zufällig so beginnen (Fluss Niger, Wüste Namib …), sind ausgenommen.
const STEM_OK = new Set(['niger', 'namib', 'grenadinen', 'senegambia', 'somaliland', 'tansanit']);
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
function stem(name) { const n = fold(name); return /[\s-]/.test(n) || n.length < 5 ? null : n.slice(0, Math.max(5, Math.ceil(n.length * 0.6))); }
function stemLeak(name, text) { const st = stem(name); if (!st) return false; return fold(text).split(/[^a-z]+/).some(w => w.startsWith(st) && !STEM_OK.has(w)); }
module.exports.stemLeak = stemLeak; module.exports.stem = stem;
