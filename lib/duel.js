// Glücksrad: gleichverteilte Auswahl des Modus und Veto-Regel. Die Wertung liegt zentral in lib/wertung.js.
// Veto braucht mehr als die Hälfte der verbundenen Spieler: 2 → 2, 3 → 2, 4 → 3, 5 → 3, 6 → 4, 7 → 4, 8 → 5
const vetoNeed = players => Math.floor(players / 2) + 1;
// Gleichverteilte Auswahl; rnd liefert [0, 1)
const spin = (n, rnd = Math.random) => Math.min(n - 1, Math.floor(rnd() * n));
// Zweites Drehen nach einem Veto: gleichverteilt unter allen Modi außer dem abgelehnten
const respin = (n, not, rnd = Math.random) => { if (n < 2) return 0; const i = spin(n - 1, rnd); return i >= not ? i + 1 : i; };
// Steht das Ergebnis fest? true = Veto, false = kein Veto, null = noch offen (yes/no: Stimmen der verbundenen Spieler)
const vetoDone = (yes, no, on) => { const need = vetoNeed(on); return yes >= need ? true : on - no < need ? false : null; };
module.exports = { vetoNeed, spin, respin, vetoDone };
