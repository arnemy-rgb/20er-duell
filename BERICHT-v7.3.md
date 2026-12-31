# Bericht v7.3 – Aufzählen, Reihenfolge-Variante, ohne Tipps

## Geänderte Dateien
| Datei | Änderung |
|---|---|
| `server.js` | „Klassisch“ → „Aufzählen“ (ID `Aufzaehlen`); Wertung ohne Punkte nach Ø Antwortzeit je richtiger Antwort; Tipp- und Joker-Logik entfernt (Hinweisauswahl, Joker, Tipp nach halber Zugzeit, Einstellungen `tips`, `jok`, `ftip`, `fztip`); Variante `rv` für Reihenfolge; Standard 3 Flaggen pro Runde |
| `lib/rankfit.js` (neu) | Reihenfolge – „Vorgegeben zuordnen“: gleiche 6 Einträge für alle, Zuordnen auf Plätze, „Fertig“ nur vollständig, Auflösung erst nach der Runde, 3 Runden |
| `lib/flaggame.js` | Tipps entfernt; Buzzer erst nach vollständiger Zuordnung (Serverprüfung); Inselstaaten (46, Liste `ISLANDS`) nur bei „Schwer“ |
| `lib/lists.js`, `lib/points.js` | eigene Listen ohne Hinweisfelder; Textanpassung |
| `data/lists.json`, `data/custom-lists.json` | Tipp-/Joker-Hinweise entfernt (7 MB → 0,7 MB), Beschreibungen ohne „klassisch“ |
| `data/tips.json`, `tools/build-tips.js`, `tools/check-tips.js`, `test/tips.test.js` | gelöscht (nur für Flaggen-Tipps) |
| `tools/build-lists-2.js`, `tools/build-art.js`, `public/art/mode-aufzaehlen.jpg` | Hinweise werden nicht mehr gespeichert; Motiv umbenannt |
| `public/index.html` | Umbenennung; Aufzählen-Rangliste nach Ø Zeit (ohne Punkte-Plaketten), Ergebnis-Tabelle mit Ø Zeit; Variantenwahl in Lobby und Duell; neue Ansicht zum Zuordnen (Drag-and-drop und Antippen, Tauschen, Leeren) mit Auflösung und Endstand; Tipp-/Joker-Knöpfe, -Anzeigen und -Einstellungen entfernt; Buzzer „Flaggen zuordnen“ bis zur vollständigen Zuordnung gesperrt; Regeln angepasst; alte Statistiken „Klassisch“ werden auf „Aufzählen“ umgestellt |
| `test/v73.test.js`, `test/screens_rank.py` (neu), übrige Tests | Umbenennung, Ø-Zeit-Wertung, neue Variante, Buzzer-Sperre, Inselstaaten, keine Tipps |
| `README.md`, `package.json` | Doku, Version 7.3.0 |

## Tests
`npm test` (15 Testdateien) und die vier Browser-Tests (`screens.py`, `screens_rank.py`, `screens_duel.py`, `screens_umriss.py`;
Desktop, Tablet, Handy, zwei bis drei Spieler) laufen ohne Fehler. `screens.py` kennt jetzt auch die eigenen Listen
(`custom-lists.json`), die in der Abstimmung vorkommen können.

| Prüfpunkt | Ergebnis |
|---|---|
| 1. Umbenennung | Server, Client, Listentexte und README ohne „Klassisch“; die alte ID wird abgewiesen |
| 2. Aufzählen | keine Punkte; der schnellere Spieler gewinnt auch mit weniger richtigen Antworten; Ø Zeit auf dem Server berechnet und bei beiden identisch; ohne richtige Antworten Unentschieden; alle 80 festen Listen durchgespielt |
| 3. Neue Variante | gleiche Antworten für alle, Zuordnen, Tauschen, Leeren, „Fertig“ erst vollständig, Lösung erst in der Auflösung (Ränge/Werte vorher nicht im Datenstrom), Punkte je richtigem Platz, Zeitablauf, 3 Runden; im Browser per Drag-and-drop und Antippen |
| 4. Bisherige Variante | startet und läuft wie bisher (bestehende Tests unverändert grün) |
| 5. Tipps | keine Tipp-/Joker-Logik, -Knöpfe, -Einstellungen oder -Daten mehr; alte Nachrichten bewirken nichts |
| 6. Buzzer Flaggen zuordnen | serverseitig erst nach vollständiger Zuordnung, im Browser bis dahin ausgegraut |
| 7. Standard 3 Flaggen | ja |
| 8. Inselstaaten | bei Leicht/Mittel nicht im Pool, bei Schwer alle 46; 60 Flaggen auf „Mittel“ ohne Insel, ohne Doppelte |
| 9. Multiplayer | alle neuen Abläufe über WebSocket mit zwei bzw. drei Spielern geprüft, inkl. Wiederverbinden |

## Hinweise
- Auch der **Joker** ist entfernt: Er rief zusätzliche Hinweise ab, also eine Tippfunktion.
- **Länder raten** bleibt unverändert: Die fünf Hinweise sind dort der Spielinhalt selbst, keine abrufbaren
  Zusatztipps. In der Oberfläche heißen sie jetzt „Hinweis“ statt „Tipp“.
- **Aufzählen** behält die 3 Leben und das Spielende (Liste voll oder jemand ohne Leben).
- **Neue Variante:** Die Umfänge (3 Runden × 6 Einträge, 60 s je Runde) sind fest eingestellt. Die Einträge kommen aus
  demselben Umfang wie bei „Selbst nennen“ (Standard Top 20).
- **Inselstaaten** sind Staaten, deren gesamtes Gebiet auf Inseln liegt (z. B. Japan, Großbritannien,
  Indonesien). Australien zählt als Kontinent nicht dazu.
