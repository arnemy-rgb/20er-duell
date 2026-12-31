// Fehlertolerante Antworterkennung – für alle Listen und Modi identisch.
// 1. Normalisieren: Groß/klein, Akzente, Umlaute (ä = ae), ß, Leerzeichen, Bindestriche,
//    Saint/Sankt/St., „&“/and/und, führende Artikel (die Schweiz, The Bahamas).
// 2. Exakter Treffer auf einen Alias eines Eintrags -> richtig.
// 3. Eingabe ist exakt ein ANDERER bekannter Ort -> falsch (z. B. „Niger“ in einer Liste ohne Niger).
// 4. Tippfehler: Damerau-Levenshtein auf Schreibweise und Lautform (c/k, ph/f, y/i, z/s, Doppelbuchstaben),
//    erlaubte Fehler abhängig von der Länge. Akzeptiert nur, wenn genau ein Eintrag am nächsten liegt und
//    kein anderer bekannter Ort mindestens genauso nah ist.

const ARTICLE = /^(die|der|das|the|le|la|les|el|los|las|il|lo)\s+/;
function base(s) {
  return String(s || '').toLowerCase().trim()
    .replace(/\s*&\s*/g, ' und ').replace(/\band\b/g, 'und').replace(/\bet\b/g, 'und')
    .replace(/\b(saint|sankt|san|st)\b\.?\s*/g, (m, w) => w === 'san' ? 'san ' : 'st ');
}
function squash(s) {
  return s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
}
function norm(s) { return squash(base(s)); }
// Varianten einer Eingabe bzw. eines Alias: mit und ohne führenden Artikel
function variants(s) {
  const b = base(s), out = [squash(b)];
  if (ARTICLE.test(b)) out.push(squash(b.replace(ARTICLE, '')));
  return [...new Set(out.filter(Boolean))];
}
// Lautform: gleicht typische Schreibvarianten an
function phon(x) {
  return x.replace(/ph/g, 'f').replace(/th/g, 't').replace(/ck/g, 'k').replace(/c/g, 'k').replace(/qu/g, 'kw')
    .replace(/y/g, 'i').replace(/z/g, 's').replace(/v/g, 'w').replace(/ie/g, 'i').replace(/h(?=[^aeiou]|$)/g, '')
    .replace(/(.)\1+/g, '$1');
}
// Lautformen werden oft gebraucht (jede Eingabe gegen alle Namen): zwischenspeichern
const PH = new Map();
function phonC(x) { let v = PH.get(x); if (v === undefined) { v = phon(x); if (PH.size < 300000) PH.set(x, v); } return v; }
function tolerance(len) {
  if (len <= 4) return 0;
  if (len <= 7) return 1;
  if (len <= 12) return 2;
  return 3;
}
// Damerau-Levenshtein (Optimal String Alignment) mit Abbruch über max
function dist(a, b, max) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let p2 = null, p1 = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const c = [i]; let best = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + cost);
      if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); if (v < best) best = v;
    }
    if (best > max) return max + 1;
    p2 = p1; p1 = c;
  }
  return p1[lb];
}
// Abstand Eingabe <-> Name: Minimum aus Schreib- und Lautform
function score(x, a, max) {
  const d = dist(x, a, max);
  if (d === 0) return 0;
  return Math.min(d, dist(phonC(x), phonC(a), max));
}

// Art eines Eintrags (Staat, Hauptstadt, Kanton, US-Staat …): Tippfehler konkurrieren nur mit Orten derselben Art
const kindOf = key => key.includes(':') ? key.slice(0, key.indexOf(':')) : 'state';
function createGlobal(dict) {
  const g = [];
  for (const [key, names] of Object.entries(dict)) for (const n of names) for (const x of variants(n)) g.push({ x, key, kind: kindOf(key) });
  g.xs = new Set(g.map(e => e.x)); // für die schnelle exakte Suche
  return g;
}
const prepItem = it => { if (!it._n) it._n = [...new Set(it.al.concat(it.name).flatMap(variants))]; return it._n; };

// items: alle in dieser Partie gültigen Einträge (inkl. bereits genannter, für die Doppelt-Erkennung)
// Rückgabe: { item, typo } | { item: null, other: true } (anderer realer Ort) | null
// opt.detail: bei Mehrdeutigkeit { item: null, ambiguous: [Schlüssel] } statt null (für „bitte genauer“ ohne Wertung)
function match(input, items, global, opt) {
  const xs = variants(input);
  if (!xs.length) return null;
  for (const x of xs) for (const it of items) if (prepItem(it).includes(x)) return { item: it, typo: false };
  if (global.xs ? xs.some(x => global.xs.has(x)) : global.some(g => xs.includes(g.x))) return { item: null, other: true };
  const x = xs[xs.length - 1]; // ohne Artikel, falls vorhanden
  let best = Infinity, cands = new Set(), hit = null;
  for (const it of items) {
    for (const a of prepItem(it)) {
      const t = tolerance(Math.min(a.length, x.length));
      if (!t) { if (phonC(a) === phonC(x) && a.length >= 4) { if (0.5 < best) { best = 0.5; cands = new Set([it.key]); hit = it; } else if (best === 0.5) cands.add(it.key); } continue; }
      const d = score(x, a, t);
      if (d > t) continue;
      if (d < best) { best = d; cands = new Set([it.key]); hit = it; } else if (d === best) cands.add(it.key);
    }
  }
  if (!hit) return null;
  if (cands.size > 1) return opt && opt.detail ? { item: null, ambiguous: [...cands] } : null;
  const own = new Set(prepItem(hit)), kind = kindOf(hit.key);
  for (const g of global) {
    if (g.key === hit.key || own.has(g.x) || g.kind !== kind) continue;
    const t = Math.max(Math.ceil(best), 0);
    const d = best === 0.5 ? (phonC(g.x) === phonC(x) ? 0.5 : 1) : score(x, g.x, t);
    if (d <= best) return opt && opt.detail ? { item: null, ambiguous: [hit.key, g.key] } : null;
  }
  return { item: hit, typo: true };
}

module.exports = { norm, phon, dist, tolerance, match, createGlobal, variants };
