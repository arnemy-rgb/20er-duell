// Glücksrad: gleichverteilte Auswahl des Modus und Veto-Regel. Die Wertung liegt zentral in lib/wertung.js.
// Veto braucht mehr als die Hälfte aller Spieler: 2 → 2, 3 → 2, 4 → 3, 5 → 3, 6 → 4
const vetoNeed = players => Math.floor(players / 2) + 1;
// Gleichverteilte Auswahl (Glücksrad); rnd liefert [0, 1)
const spin = (n, rnd = Math.random) => Math.min(n - 1, Math.floor(rnd() * n));
module.exports = { vetoNeed, spin };
