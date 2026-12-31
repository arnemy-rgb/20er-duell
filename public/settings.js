// Duell-Einstellungen: eine gemeinsame Beschreibung für Server (Prüfung, Standardwerte) und Client (Auswahlmenü,
// erweiterte Einstellungen). Jeder Eintrag gilt für bestimmte Spielmodi und wird nur angezeigt, wenn mindestens einer
// davon ausgewählt ist (und ggf. weitere Bedingungen erfüllt sind, z. B. Kartenansicht nur mit Kartendarstellung).
// Zeiten in Sekunden; 0 = kein Zeitlimit (nur wo angeboten).
(function (root, f) { const D = f(); if (typeof module === 'object' && module.exports) module.exports = D; else root.D20S = D; })(this, function () {
  const MODES = ['Aufzaehlen', 'Reihenfolge', 'Zuordnen', 'Luftlinie', 'Flaggenraten', 'Flaggenzuordnen', 'Laenderraten', 'Laenderumrisse'];
  const CATMODES = ['Aufzaehlen', 'Zuordnen', 'Reihenfolge']; // Modi, die eine Liste aus der Datenbank spielen
  const MAPMODES = ['Flaggenraten', 'Flaggenzuordnen', 'Laenderraten', 'Laenderumrisse']; // zeigen immer eine Karte (spätestens in der Auflösung)
  const CONTS = ['AF', 'EU', 'AS', 'NA', 'SA', 'OC'];
  const SECTIONS = [
    { id: 'timer', l: 'Timer', i: '⏱', d: 'Zeitlimits je Runde, Zug oder Eintrag. „Aus“ = ohne Zeitlimit.' },
    { id: 'buzz', l: 'Buzzer', i: '🔔', d: 'Wie lange nach dem Buzzer geantwortet werden darf und was danach passiert.' },
    { id: 'view', l: 'Darstellung & Eingabe', i: '🌍', d: 'Texteingabe, Karte oder Globus.' },
    { id: 'more', l: 'Weitere Einstellungen', i: '⚙️', d: 'Duell-Ablauf, Listen und Regeln der einzelnen Modi.' }
  ];
  const has = (S, ms) => ms.some(m => (S.dm || []).includes(m));
  const nCat = S => CATMODES.filter(m => (S.dm || []).includes(m)).length;
  // k: Schlüssel in S · sec: Bereich · m: Modi · l: Bezeichnung · o: Werte (Zahl oder [Wert, Text]) · d: Standard
  // t: 'time' (Sekunden, 0 = Aus) · type: 'seg' (Standard), 'multi' (Mehrfachauswahl), 'list' (Listenauswahl)
  // n: Hinweis · when(S): weitere Bedingung für die Anzeige
  const DEF = [
    { k: 'azt', sec: 'timer', m: ['Aufzaehlen'], l: 'Zeit pro Zug', o: [20, 30, 45, 60, 90, 0], d: 60, t: 'time' },
    { k: 'rzt', sec: 'timer', m: ['Reihenfolge'], l: 'Zeit je Zug', o: [20, 30, 45, 60, 90, 0], d: 45, t: 'time', n: 'Zeit abgelaufen zählt wie ein Fehler.' },
    { k: 'lzt', sec: 'timer', m: ['Luftlinie'], l: 'Zeit je Zug', o: [20, 30, 45, 60, 90, 0], d: 45, t: 'time', n: 'Zeit abgelaufen zählt wie ein Fehler.' },
    { k: 'zzt', sec: 'timer', m: ['Zuordnen'], l: 'Zeit je Runde (5 Plätze)', o: [30, 45, 60, 90, 120, 0], d: 60, t: 'time' },
    { k: 'frt', sec: 'timer', m: ['Flaggenraten'], l: 'Zeit je Flagge', o: [10, 15, 20, 30, 0], d: 15, t: 'time', n: 'Ohne Zeitlimit bleibt die Flagge stehen, bis jemand buzzert oder alle überspringen.' },
    { k: 'fzt', sec: 'timer', m: ['Flaggenzuordnen'], l: 'Zeit je Runde', o: [60, 90, 120, 180, 0], d: 120, t: 'time' },
    { k: 'lrt', sec: 'timer', m: ['Laenderraten'], l: 'Zeit je Hinweis', o: [5, 10, 15, 20], d: 10, t: 'time', n: 'Fünf Hinweise je Land, sie wechseln automatisch.' },
    { k: 'uzt', sec: 'timer', m: ['Laenderumrisse'], l: 'Zeichendauer des Umrisses', o: [20, 30, 45, 60], d: 30, t: 'time', n: 'Danach bleiben 10 s als letzte Chance.' },

    { k: 'fbz', sec: 'buzz', m: ['Flaggenraten'], l: 'Antwortzeit nach dem Buzzer', o: [5, 10, 15, 20], d: 10, t: 'time' },
    { k: 'fnb', sec: 'buzz', m: ['Flaggenraten'], l: 'Nachbuzzern nach falscher Antwort', o: [0, 2, 3, 5, 8], d: 3, t: 'time', n: 'So lange dürfen die anderen noch buzzern. „Aus“ = die Flagge wird sofort aufgelöst.' },
    { k: 'lbz', sec: 'buzz', m: ['Laenderraten'], l: 'Antwortzeit nach dem Buzzer', o: [5, 10, 15, 20], d: 10, t: 'time' },
    { k: 'lpr', sec: 'buzz', m: ['Laenderraten'], l: 'Vorrang der anderen nach falscher Antwort', o: [0, 2, 3, 5], d: 3, t: 'time' },
    { k: 'lcd', sec: 'buzz', m: ['Laenderraten'], l: 'Sperre nach falscher Antwort', o: [0, 2, 5, 10], d: 2, t: 'time', n: 'So lange kann, wer falsch geantwortet hat, nicht erneut buzzern.' },
    { k: 'ubz', sec: 'buzz', m: ['Laenderumrisse'], l: 'Antwortzeit nach dem Buzzer', o: [3, 5, 10, 15], d: 5, t: 'time' },
    { k: 'upr', sec: 'buzz', m: ['Laenderumrisse'], l: 'Vorrang der anderen nach falscher Antwort', o: [0, 2, 3, 5], d: 3, t: 'time' },
    { k: 'ucd', sec: 'buzz', m: ['Laenderumrisse'], l: 'Sperre nach falscher Antwort', o: [0, 2, 5, 10], d: 2, t: 'time' },

    { k: 'ans', sec: 'view', m: ['Aufzaehlen'], l: 'Antwort', o: [['text', '⌨ Texteingabe'], ['map', '🌍 Auf der Karte']], d: 'text', n: 'Auf der Karte gibt es nur Listen, die sich dort sinnvoll spielen lassen.' },
    { k: 'lra', sec: 'view', m: ['Laenderraten'], l: 'Antwort', o: [['text', '⌨ Name eintippen'], ['map', '🌍 Auf der Karte']], d: 'text' },
    { k: 'kart', sec: 'view', m: MAPMODES.concat('Aufzaehlen'), l: 'Kartenansicht', o: [['auto', 'Je Modus'], ['globe', '🌐 Globus'], ['flat', '🗺 Weltkarte']], d: 'auto',
      n: '„Je Modus“: Flaggen auf der Weltkarte, sonst Globus. Im Spiel lässt sich die Ansicht jederzeit umschalten.', when: S => has(S, MAPMODES) || S.ans === 'map' },

    { k: 'dr', sec: 'more', m: MODES, l: 'Spiele im Duell', o: [3, 5, 7, 10], d: 5, g: 'Duell', when: S => S.art !== 'einzel',
      n: 'Spiel 1 zählt 1 Punkt, Spiel 2 zählt 2 Punkte usw. Das Duell endet, sobald jemand uneinholbar vorn liegt; bei Gleichstand nach dem letzten Spiel geht es weiter.' },
    { k: 'dw', sec: 'more', m: MODES, l: 'Reihenfolge der Modi', o: [['folge', 'Nacheinander'], ['rad', '🎡 Glücksrad']], d: 'folge', g: 'Duell', when: S => S.art !== 'einzel' && (S.dm || []).length >= 2,
      n: 'Nacheinander: in der gewählten Reihenfolge, danach wieder von vorn. Glücksrad: Das Rad wählt vor jedem Spiel einen der Modi.' },
    { k: 'cat', sec: 'more', m: CATMODES, l: 'Liste', type: 'list', d: 'vote', g: 'Listen', when: S => nCat(S) === 1 && S.dw !== 'rad' },
    { k: 'lsel', sec: 'more', m: ['Aufzaehlen', 'Zuordnen'], l: 'Listenauswahl', type: 'catmode', o: [['vote', 'Abstimmung'], ['rand', 'Zufall']], d: 'vote', g: 'Listen',
      when: S => (nCat(S) > 1 || S.dw === 'rad') && has(S, ['Aufzaehlen', 'Zuordnen']), n: 'Gilt für alle Modi mit Liste. Feste Listen gibt es nur mit genau einem dieser Modi.' },
    { k: 'maxd', sec: 'more', m: CATMODES, l: 'Schwierigkeit der Listen', o: [[0, 'Leicht'], [1, 'bis Mittel'], [2, 'bis Schwer']], d: 2, g: 'Listen', when: S => S.cat === 'vote' || S.cat === 'rand' },
    { k: 'alv', sec: 'more', m: ['Aufzaehlen'], l: 'Leben', o: [1, 2, 3, 5], d: 3 },
    { k: 'ordn', sec: 'more', m: ['Reihenfolge'], l: 'Listenlänge', o: [[10, 'Top 10'], [15, 'Top 15'], [20, 'Top 20']], d: 20, n: 'Ein zufälliger Eintrag ist die Referenz, die übrigen werden abwechselnd eingeordnet.' },
    { k: 'zn', sec: 'more', m: ['Zuordnen'], l: 'Plätze', o: [[10, 'Top 10'], [20, 'Top 20'], [30, 'Top 30']], d: 20 },
    { k: 'frz', sec: 'more', m: ['Flaggenraten'], l: 'Spielsieg bei', o: [[5, '5 Punkten'], [8, '8 Punkten'], [13, '13 Punkten']], d: 13 },
    { k: 'fzc', sec: 'more', m: ['Flaggenzuordnen'], l: 'Kontinente', type: 'multi', o: CONTS, d: CONTS.slice() },
    { k: 'fzd', sec: 'more', m: ['Flaggenzuordnen'], l: 'Schwierigkeit', o: [[0, 'Leicht'], [1, 'Mittel'], [2, 'Schwer']], d: 1, n: 'Inselstaaten nur bei „Schwer“.' },
    { k: 'fzp', sec: 'more', m: ['Flaggenzuordnen'], l: 'Flaggen pro Runde', o: [3, 5, 8, 10], d: 3 },
    { k: 'fzr', sec: 'more', m: ['Flaggenzuordnen'], l: 'Runden', o: [3, 5, 10, 15, 20], d: 10 }
  ];
  const BY = Object.fromEntries(DEF.map(d => [d.k, d]));
  const val = x => Array.isArray(x) ? x[0] : x;
  const fmt = x => x % 60 ? x + ' s' : (x / 60) + ' min';
  // Anzeigetext eines Werts
  function label(d, v) {
    if (d.type === 'multi') return null;
    const o = (d.o || []).find(x => val(x) === v);
    if (Array.isArray(o)) return o[1];
    if (d.t === 'time') return v ? fmt(v) : 'Aus';
    return String(v);
  }
  function defaults() { const S = {}; DEF.forEach(d => { if (d.type !== 'catmode') S[d.k] = Array.isArray(d.d) ? d.d.slice() : d.d; }); return S; }
  // Ist ein Wert für einen einfachen Eintrag (seg) gültig?
  const ok = (k, v) => { const d = BY[k]; return !!d && (!d.type || d.type === 'seg') && d.o.some(x => val(x) === v); };
  // Anzeigen? (mindestens einer der Modi ausgewählt und Zusatzbedingung erfüllt)
  const rel = (d, S) => has(S, d.m) && (!d.when || d.when(S));
  const same = (a, b) => Array.isArray(a) ? Array.isArray(b) && a.length === b.length && a.every(x => b.includes(x)) : a === b;
  // Geänderte Einstellungen (nur die für die gewählten Modi sichtbaren), z. B. für die Zusammenfassung in der Lobby
  function changed(S) {
    return DEF.filter(d => d.type !== 'catmode' && d.type !== 'list' && rel(d, S) && S[d.k] !== undefined && !same(S[d.k], d.d))
      .map(d => ({ k: d.k, sec: d.sec, l: d.l, m: d.m.length === 1 ? d.m[0] : null, v: label(d, S[d.k]) }));
  }
  const relevant = S => DEF.filter(d => rel(d, S));
  return { MODES, CATMODES, MAPMODES, CONTS, SECTIONS, DEF, BY, defaults, ok, rel, relevant, changed, label, fmt, val, nCat };
});
