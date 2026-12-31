# Bericht v7.2 – Überspringen, Timer, Liquid-Glass-Design

## Geänderte Dateien
| Datei | Änderung |
|---|---|
| `lib/flaggame.js` | Flaggen raten: 15 s je Flagge, 10 s Antwortzeit nach dem Buzzer (ersetzt die Flaggenzeit), 3 s Nachbuzzern, 3 s Auflösung nach richtiger Antwort. Überspringen in Flaggen raten und Flaggen zuordnen |
| `lib/countryguess.js` | Länder raten / Länderumrisse: 3 s Vorrecht, 3 s Auflösung nach richtiger Antwort, Überspringen |
| `server.js` | Modus-Kachel: 5 s Vorstellung + 25 s Regeln, Spielnummer und Spielart im Zustand, Überspringen (Zustimmung zurücknehmbar); Auslieferung von `/art/*.jpg` |
| `public/index.html` | Neues Design (Liquid Glass, Apple-TV-Buttons, Inter/SF), Quiz-Arena- und Weltraum-Hintergrund, ein Zeitbalken über der Spielfläche, Überspringen-Leiste mit Zustimmungsanzeige, Modus-Kachel mit Umdrehen, Regeln als Stichpunkte aus einer Quelle (auch „So wird gespielt“), „übersprungen“ im Verlauf |
| `public/globe.js` | Globus mit Licht, Randabdunklung, Atmosphärenschein und heller Kontur; hellere Landflächen |
| `tools/build-art.js`, `public/art/*.jpg` (neu) | 8 eigens erzeugte Bilder: Arena, Weltall, je ein Motiv pro Spielmodus (z. B. Raum voller Flaggen) |
| `test/skip.test.js` (neu) | Überspringen, Zeiten, Zeitbalken, Kachel – mit zwei echten Clients |
| `test/screens*.py`, `test/ui.test.js`, `test/select.test.js`, `test/flags.test.js`, `test/guess.test.js` | an Kachel, Zeiten und neue Oberfläche angepasst |
| `README.md`, `package.json` | Doku, Version 7.2.0 |

## Tests
`npm test` (15 Testdateien) und die drei Browser-Tests (Desktop, Tablet, Handy; bis drei Spieler) laufen fehlerfrei.

| Prüfpunkt | Ergebnis |
|---|---|
| Skip erst bei Zustimmung aller | Flaggen raten, Flaggen zuordnen, Länder raten, Länderumrisse und Modus-Kachel: ein bzw. zwei von drei → Runde bleibt; alle → sofort weiter; Zustimmung live beim Mitspieler sichtbar; Verlassen eines Spielers wird berücksichtigt |
| Timer | gemessen: 15 s Flagge, 10 s Antwort (keine zweite Uhr), 3 s Nachbuzzern/Vorrecht |
| 3 s nach richtiger Antwort | in allen drei Rate-Modi, danach automatisch die nächste Runde |
| ein Zeitbalken | in allen Buzzer-Ansichten genau einer, oberhalb von Flagge, Tipp, Umriss bzw. Flaggenleiste |
| Kachel | fährt herein, dreht sich nach 4 s (im Browser gemessen), Regeln 25 s mit Zahlentimer, dann Start |
| Lesbarkeit | Screenshots aller Modi auf 1366 px, 820 px und 390 px geprüft, kein horizontales Scrollen |

## Hinweise
- Die Vorgabe nennt einmal 20 und einmal 25 Sekunden für die Regeln; umgesetzt sind 25 s (wie in der Prüfliste).
  Zusammen mit den 5 s Vorstellung bleibt der Vorlauf bei 30 s.
- Nicht überspringbar sind Klassisch und Reihenfolge: dort gehört jeder Zug einem Spieler, ein gemeinsames
  Überspringen ergibt keinen Sinn.
- Flaggen zuordnen behält 25 s Auflösung: es sind bis zu zehn Lösungen nachzulesen. Mit „Bereit“ geht es früher weiter.
- Wird eine Runde übersprungen, gibt es keine Auflösung. Die Lösung steht danach im Verlauf.
