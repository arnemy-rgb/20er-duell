# Bericht v7.0 – Spielarten Duell und Einzelspiel

## Umgesetzt

**Hauptmenü und Lobby:** zwei klar getrennte Spielarten, „Duell“ und „Einzelspiel“, im Hauptmenü und in der
Lobby. Räume fassen jetzt bis zu 8 Spieler (vorher 4).

**Duell** (`lib/duel.js`, Ablauf in `server.js`):
- Einstellungen: 3, 5, 7 oder 10 Runden mit angezeigter Maximalpunktzahl (6/15/28/55), Modi für das Glücksrad
  (alle neun, nicht spielbare ausgegraut, mindestens zwei), Listen-Schwierigkeit.
- Glücksrad: gleichverteilte Auswahl auf dem Server, synchron animiert, gespielte Modi dürfen wiederkommen.
- Veto: jeder einmal, 12 Sekunden; mehr als die Hälfte aller Spieler → genau ein zweites Drehen, verbindlich.
- Regeln-Bildschirm vor jedem Spiel (auch im Einzelspiel): Ziel, Ablauf, Buzzer, Antwortzeit, Punkte, Sieg,
  im Duell die Punkte der Runde; Start, wenn alle bereit sind, sonst nach 30 Sekunden.
- Wertung: der alleinige Spielsieger bekommt die Rundennummer als Punkte; Gleichstand → niemand.
- Zwischenstand nach jeder Runde, vorzeitiger Sieg, sobald niemand den Spitzenreiter mehr erreichen kann
  (Gleichstand reicht nicht), Endstand mit Sieger oder Unentschieden, „Neues Duell“ / „Zur Lobby“.

**Einzelspiel:** unverändert der gewählte Modus mit seiner Wertung und der bisherigen Listen-Abstimmung; neu ist
der Regeln-Bildschirm vor jeder Partie.

## Tests
- `test/duel.test.js` (173 Prüfungen): Gewichte, Maximalpunkte, Veto-Schwellen für 2–8 Spieler,
  Gleichverteilung des Rads, vorzeitiger Sieg gegen vollständiges Durchrechnen aller Fortsetzungen (4.000 Fälle,
  2–6 Spieler, alle Rundenzahlen), ganze Duelle über WebSocket mit 2, 3, 4 und 5 Spielern und 3/5/7/10 Runden,
  Veto mit 2–6 Spielern (knapp unter und auf der Schwelle), genau ein zweites Drehen, Regeln-Bildschirm
  (einer allein startet nicht, Auto-Start, Sofortstart), Gleichstände, Unentschieden, Einzelspiel mit Abstimmung
  und Regeln, Verbindungsabbruch während Veto und Regeln.
- `test/screens_duel.py`: echter Browser mit drei Geräten durch ein ganzes Duell mit Veto und zweitem Drehen.
- Alle bisherigen Tests laufen weiter (Regeln-Bildschirm dort per `D20_META_SCALE` verkürzt).

## Hinweise
- Abstimmung im Einzelspiel gibt es wie bisher nur bei Listen-Modi (Abstimmung über die Liste). Die
  Buzzer-Modi haben keine Liste; dort folgt direkt der Regeln-Bildschirm.
- Ein Duell kann lang werden: jede Runde ist ein vollständiges Spiel des Modus (z. B. Länder raten bis 7 Punkte).
- „Anzahl der Spieler“ ergibt sich aus den Spielern im Raum; beitreten geht nur in der Lobby.
- Mit mehr als vier Spielern habe ich die Duellverwaltung getestet (bis 6 Spieler über WebSocket, Rechnung bis 8),
  die einzelnen Spielmodi im Browser aber nur mit bis zu drei Geräten.
