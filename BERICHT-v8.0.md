# Bericht v8.0 – Auswahllisten, ohne Spielverlauf, 60 Länder, neues Design mit Spielpult

## Geänderte Dateien
| Datei | Änderung |
|---|---|
| `server.js` | Kein Spielverlauf mehr: statt `hist` nur `ev` (letztes Ereignis für Ton/Rückmeldung) und `wrong` (Feed der falschen Antworten: Spieler, Eingabe, Grund, Richtung, ausgeschieden; neueste zuerst). Duell zählt Rundensiege in `rw`. Länder raten nur mit den 60 Ländern. Schriften (`.woff2`) mit Cache ausgeliefert |
| `lib/countries.js` | feste Liste `TOP60` (60 verschiedene Staaten, ISO-Codes, einheitliche Namen) |
| `lib/flaggame.js` | „Flaggen zuordnen“: Auswahlliste `opts` = ganzer Pool der Partie, alphabetisch, jedes Land einmal, für alle gleich; der Server nimmt nur Länder aus dieser Liste an. `last` statt `hist` |
| `lib/countryguess.js`, `lib/rankfit.js`, `lib/duel.js` | `last` (nur letzte Runde fürs Endergebnis) statt Verlauf; Länder raten aus `TOP60`; Hinweise in der Ansicht nur mit laufender Nummer (ohne Stufe und Thema) |
| `lib/ctips.js` | individuell formulierte Hinweise klar bevorzugt (rund 83 % je Runde), Datenhinweise zur Abwechslung |
| `lib/outlines.js` | Länderumrisse: Ist die Zeichnung am Ende, werden alle Punkte übertragen. Vorher blieben bei 8 Umrissen einzelne Endpunkte ohne Strichlänge bis zur Auflösung zurück – nicht sichtbar, aber ein Test schlug je nach Land zufällig fehl |
| `data/country-tips.json`, `data/country-tips-report.md` | nur noch die 60 Länder: 6.161 Hinweise (vorher 4.014 für dieselben Länder), davon 2.699 individuell (vorher 530) |
| `tools/ct-curated/top60-*.js` (neu, 12 Dateien) | 2.169 neu geschriebene Hinweise (rund 36 je Land), alle neun Hinweis-Arten, Stufe 1 indirekt bis 5 konkret |
| `tools/ct-curated/*.js` (alt), `tools/build-country-tips.js`, `tools/check-country-tips.js` | auf die 60 Länder reduziert; neue Themenbezeichnungen; Prüfung meldet Datensätze außerhalb der 60 |
| `public/index.html` | neues Designsystem „Studio“ (Farben, Schrift, Abstände, Komponenten), Spielpult in jeder Spielansicht, Auswahllisten für beide Zuordnungsmodi, Feed der falschen Antworten, „Hinweis 1, 2 …“ ohne Level, alle Verlauf-Ansichten entfernt, neuer Hintergrund |
| `public/fonts/` (neu) | Schrift Archivo (variabel, SIL Open Font License) lokal – kein Google-Fonts-Aufruf mehr |
| `public/globe.js` | Farben passend zum neuen Schema (gefunden grün, Auswahl bernstein) |
| `public/art/arena.jpg`, `public/art/space.jpg` | gelöscht (Hintergrund jetzt reines CSS); `tools/build-art.js` erzeugt nur noch die Modus-Kacheln |
| `test/v80.test.js` (neu) | Feed bei mehreren Fehlern, Dubletten, Zeitablauf, Richtung; kein Verlauf; 60 Länder; Hinweisnummern; vollständige Auswahllisten; Spielpult |
| `test/*.test.js`, `test/screens*.py` | an „kein Verlauf“, Auswahllisten und Spielpult angepasst; Browser-Tests prüfen Filter, Zuordnen und Verschieben über die Liste, Pult am unteren Rand, Feed |
| `README.md`, `package.json` | Doku, Version 8.0.0, `npm run test:browser` mit allen vier Browser-Tests |

## Tests
`npm test` (16 Prüfschritte) und die vier Browser-Tests (Desktop 1366 px, Tablet 820 px, Handy 390 px; zwei bzw.
drei Spieler über echte WebSockets) laufen ohne Fehler. Screenshots aller Phasen liegen in `test/shots/`.

| Prüfpunkt | Ergebnis |
|---|---|
| 1. Antwortauswahl beim Zuordnen | Flaggen zuordnen: Liste = alle Länder der Partie (z. B. 98 bei allen Kontinenten, „Mittel“), alphabetisch, keine Dubletten, für alle gleich; Filter, Auswahl ordnet der gewählten Flagge zu, ein vergebenes Land wandert statt doppelt zu stehen; Länder außerhalb der Liste weist der Server ab. Reihenfolge – zuordnen: alle 6 Einträge immer sichtbar, belegte mit „Platz N“, Tauschen über die Liste |
| 2. Spielverlauf entfernt | in keiner Server-Ansicht mehr `hist`; Client zeigt in keinem Modus und keinem Ergebnis einen Verlauf (gerendert und im Browser geprüft) |
| 3. Feed der falschen Antworten | Aufzählen: drei Fehler nacheinander, Dublette und Zeitablauf stehen alle im Feed, neueste oben, bei allen Spielern gleich; Reihenfolge: mit Richtung; Länder raten: zwei Fehlversuche einer Runde; neue Partie beginnt leer; richtige Antworten erscheinen nicht im Feed |
| 4. Genau 60 Länder | feste Liste, Datenbank enthält genau diese 60, jede Partie zieht nur daraus |
| 5. Hinweise | 61 bis 142 je Land, jedes Land mit allen neun Hinweis-Arten, 2.908 verschiedene Satzanfänge; Prüfskript ohne Fehler (Name oder Landesadjektiv im Text, Ich-Form, Dubletten, nahezu gleiche Aussagen, Stufen); Anzeige „Hinweis 1“ bis „Hinweis 5“, fortlaufend, ohne Level, der aktuelle Hinweis nicht doppelt |
| 6. Wertung und Spiellogik | alle bisherigen Tests unverändert grün (Punkte, Leben, Ø-Zeit, Buzzer, Vorrecht, Siegbedingungen, Duell) |
| 7. Neues UI | Spielpult in allen Spielansichten fest am unteren Rand, Namensschilder aller Spieler, Glas nur auf schwebenden Ebenen; kein horizontales Scrollen auf Handy und Tablet |

## Hinweise und offene Punkte
- **Spielpult:** Eine frühere Beschreibung des Pults lag mir nicht vor – weder in den Anhängen noch im Projekt.
  Umgesetzt ist ein Kandidatenpult wie in einer Quizshow: Bedienung auf dem Pult (Status, Uhr, Eingabe, Buzzer als
  Pilztaster, Überspringen), vorne die Namensschilder mit Punkteanzeige; das Schild des aktiven Spielers und die
  Lichtleiste an der Vorderkante leuchten. Wenn es eine konkrete Vorlage gibt, lässt sich das Pult daran anpassen.
- **Hinweise:** von Hand geschrieben und gegen die Prüfregeln getestet, aber nicht einzeln mit Quelle belegt.
  Nachgeprüft habe ich rund 220 zufällig gezogene Hinweise und gezielt die zeitabhängigen (Amtsinhaber, Sporttitel,
  Rekorde, „einzige/erste“); 15 wurden dabei präzisiert oder ersetzt. Aussagen über
  Amtsinhaber sind so formuliert, dass sie nicht veralten („bestieg 1991 den Thron“ statt „ist seit 1991 König“);
  die WM 2026 (Weltmeister Spanien) ist berücksichtigt. Rekorde und Rankings haben den Stand November 2026.
- **Flaggen raten** hat keinen Feed: Dort sieht man die Eingaben der Mitspieler nicht, nur ob sie richtig waren.
- **Antworten** bei Länder raten werden weiter gegen alle 194 Staaten geprüft – ein Land außerhalb der 60 ist
  einfach falsch. Länderumrisse bleibt bei den 50 bekanntesten Umrissen.
- Die Flaggenfarben bei „Flaggen zuordnen“ (Kennfarben 1–10) sind unverändert.
