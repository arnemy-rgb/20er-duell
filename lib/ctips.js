// Tippdatenbank für „Länder raten“ (data/country-tips.json) und Zusammenstellung der fünf Tipps einer Runde.
// Eintrag: { t: Text (Ich-Form), l: Stufe 1 (sehr schwer) … 5 (sehr eindeutig), th: Thema, f: Fakt-ID, g: Faktgruppe,
//            m: Liste der Staaten, auf die die Aussage zutrifft (oder null, wenn nur für dieses Land belegt), src: Quelle }
const fs = require('fs'), path = require('path');

function load(file) {
  file = file || path.join(__dirname, '..', 'data', 'country-tips.json');
  let D = null; try { D = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { D = { c: {} }; }
  const C = D.c || {};
  const has = k => !!(C[k] && [1, 2, 3, 4, 5].every(l => C[k].some(t => t.l === l)));
  const size = t => t.m ? t.m.length : 1;
  // seltene Wörter (z. B. Eigennamen wie „Bwindi“): zwei Tipps mit demselben seltenen Wort wiederholen sich –
  // in einer Runde wird das vermieden, solange es Alternativen gibt
  const toks = t => new Set(t.toLowerCase().normalize('NFC').replace(/\(?Stand \d{4}\)?/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(w => w.length >= 4 && !/^\d+$/.test(w)));
  const df = new Map(), RARE = new Map();
  for (const arr of Object.values(C)) for (const t of arr) for (const w of toks(t.t)) df.set(w, (df.get(w) || 0) + 1);
  for (const arr of Object.values(C)) for (const t of arr) RARE.set(t, [...toks(t.t)].filter(w => df.get(w) <= 25));
  const rare = t => RARE.get(t) || [];
  // Abwechslung: trockene Zahlen (Medianalter, Lebenserwartung, Koordinaten …) höchstens einmal je Runde, kein Satzanfang
  // doppelt, und Tipp-Arten aus den letzten Runden derselben Partie (recent) treten zurück
  const fam = t => /^kuratiert/.test(t.src) ? 'cur' : String(t.f).replace(/[:\d].*$/, '');
  const DRY = new Set(['medage', 'life', 'urban', 'alc', 'gdppc', 'coord', 'meanel', 'cappop', 'coast', 'rail', 'reg', 'fleet', 'els', 'rk', 'whsn', 'nbn', 'area', 'pop', 'phone']);
  const first = t => t.t.split(/\s+/)[0].toLowerCase();
  // Fünf Tipps, Stufe 1 → 5: verschiedene Themen und Faktgruppen, Trefferzahl nie steigend, zusammen eindeutig
  function pick(key, rnd = Math.random, recent) {
    if (typeof rnd !== 'function') { recent = rnd; rnd = Math.random; }
    recent = recent || new Set();
    const all = C[key] || [], by = [0, 1, 2, 3, 4, 5].map(l => all.filter(t => t.l === l));
    const shuffled = l => { const a = by[l].slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let best = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const out = [], th = new Set(), gr = new Set(), used = new Set(), starts = new Set();
      let ok = true, dry = 0;
      const curFirst = rnd() < 0.7; // individuelle (kuratierte) Tipps klar bevorzugen, Datenhinweise zur Abwechslung
      for (let l = 5; l >= 1; l--) { // vom eindeutigsten rückwärts, damit Stufe 5 sicher passt
        const prev = out[0];
        const fit = t => !gr.has(t.g || t.f) && (!prev || !t.m || !prev.m || size(t) >= size(prev));
        const pen = t => (rare(t).some(w => used.has(w)) ? 40 : 0) + (th.has(t.th) ? 20 : 0) + (DRY.has(fam(t)) && dry ? 12 : 0)
          + (recent.has(fam(t)) && fam(t) !== 'cur' ? 6 : 0) + (starts.has(first(t)) ? 4 : 0) + (fam(t) !== 'cur' ? (curFirst ? 3 : 0) : 0);
        const cands = shuffled(l).filter(fit);
        if (!cands.length) { ok = false; break; }
        let t = cands[0], tp = pen(t);
        for (const x of cands) { const px = pen(x); if (px < tp) { t = x; tp = px; } }
        out.unshift(t); th.add(t.th); gr.add(t.g || t.f); rare(t).forEach(w => used.add(w)); starts.add(first(t)); if (DRY.has(fam(t))) dry++;
      }
      if (!ok) continue;
      // zusammen eindeutig: Schnittmenge der Trefferlisten muss genau dieses Land sein
      let inter = null;
      for (const t of out) if (t.m) inter = inter ? inter.filter(k => t.m.includes(k)) : t.m.slice();
      const unique = !inter || (inter.length === 1 && inter[0] === key) || out[4].m === null || size(out[4]) === 1;
      let rep = 0; { const seen = new Set(); for (const t of out) for (const w of rare(t)) { if (seen.has(w)) rep++; seen.add(w); } }
      const dryN = out.filter(t => DRY.has(fam(t))).length, sameStart = out.length - new Set(out.map(first)).size, old = out.filter(t => recent.has(fam(t)) && fam(t) !== 'cur').length;
      const score = th.size * 10 + (unique ? 100 : 0) - rep * 15 - Math.max(0, dryN - 1) * 8 - sameStart * 3 - old * 2;
      if (!best || score > best.score) best = { out, score };
      if (unique && th.size === 5 && !rep && dryN <= 1 && !sameStart && !old) break;
    }
    return (best ? best.out : []).map(t => ({ t: t.t, l: t.l, th: t.th, f: t.f, src: t.src, fam: fam(t) }));
  }
  return { has, pick, data: D, raw: C };
}
module.exports = { load };
