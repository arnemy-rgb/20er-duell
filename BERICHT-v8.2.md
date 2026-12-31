# Bericht v8.2 – Gemeinsamer Spielstand, Reihenfolge und Luftlinie reihum, Flaggen zuordnen über die Karte

## Entscheidungen vorab (Rückfrage)
- **Übrige Modi:** behalten ihren Ablauf und ihre eigene Wertung. Wer ein Spiel gewinnt, bekommt 1 Punkt im
  Spielstand; wer zuerst 3 hat, gewinnt. Nur Reihenfolge und Luftlinie spielen reihum mit der Fehler-Regel.
- **Glücksrad:** bleibt, heißt jetzt „Glücksrad“ statt „Duell“ und wird gleich gewertet. „Duell“ steht für 2 Spieler.

## Was wurde geändert?
| Bereich | Änderung |
|---|---|
| Spielverwaltung (`lib/wertung.js`, neu) | Eine Stelle für alle Modi und Spielerzahlen: Spieltyp (2 = Duell, ab 3 = Mehrspieler), feste Reihenfolge (Sitzplatz, Start ausgelost, bei der Revanche beginnt der Nächste), aktiver Spieler, Punktestände, Rundenstatus, Sieg bei 3. Zug-Runde: gelöst → Punkt für den Aktiven, Fehler/Zeit → Punkt für den Nächsten in der Reihenfolge. Spiel: alleiniger Sieger +1, Gleichstand 0. Jede Runde lässt sich nur einmal abschließen; nach dem Sieg ist der Stand eingefroren. Getrennte Spieler werden übersprungen. |
| Ablauf (`server.js`) | Partie = Runden bis 3 Punkte. Zwischenstand nach jedem Spiel mit eigener Wertung („Weiter“, wenn alle bereit sind, sonst nach 45 s), Gewinnerbildschirm (Phase `ende`) mit Endstand, letzter Runde, Revanche und „Zur Lobby“. Im Spielende nimmt der Server nur noch Revanche, Lobby und Verlassen an. „Best of“ und die Rundenzahl/Gewichte des alten Duells sind entfernt. |
| Reihenfolge (`lib/reihenfolge.js`, `lib/einordnen.js`, neu) | Reihum genau ein Spieler, jede Runde eine neue zufällige Aufgabe: Rangliste (zufällig je Runde oder fest), 6/8/10/12 Einträge (Standard 8) plus Starteintrag. Antworten ungeordnet ohne Nummern rechts (am Handy oben), Stelle links wählen – auch zwischen eingeordneten –, vor dem Bestätigen änderbar, dann „Bestätigen“. Richtig: bleibt stehen, zeigt Wert und aktuellen Platz. Erster Fehler oder Zeitablauf (45 s je Eintrag): Runde endet sofort, Punkt für den Nächsten, Auflösung, dann automatisch die nächste Aufgabe für den nächsten Spieler. Am Desktop zusätzlich Ziehen. |
| Luftlinie (`lib/luftlinie.js` als Aufgabengeber, `lib/einordnen.js`) | Gleiche Bedienung und Regel: Referenzstrecke plus genau 12 Städtepaare, alle 12 sind einzuordnen, erster Fehler beendet die Runde, Spieler wechseln nach jeder Runde. Fairness-Regeln aus v8.1 gelten jetzt für 13 Entfernungen je Aufgabe. |
| Flaggen zuordnen (`lib/flaggame.js`, Client) | Wieder wie ursprünglich nur über die Karte: Auswahlliste und Filterfeld entfernt. Flagge wählen (farbig umrandet, „ausgewählt“, Vorschau im Spielpult), Land anklicken/antippen → Land in Flaggenfarbe, nächste offene Flagge wird gewählt. Rückmeldung bei der Auflösung je Flagge ✓/✗ mit Lösung, Karte in Flaggenfarben, falsche Wahl rot, dazu Ton und Bildschirmblitz. Jeder Staat ist anklickbar. |
| Glücksrad | Das Rad bestimmt den Modus jeder Runde (Veto wie bisher). Reihenfolge/Luftlinie = eine Zug-Runde für den Nächsten, andere Modi = ein ganzes Spiel. Danach dreht das Rad wieder, bis jemand 3 Punkte hat. |
| Oberfläche (`public/index.html`) | Hauptmenü und Lobby: „Ein Modus“ / „Glücksrad“, Spieltyp mit Spielerzahl und „Ziel: 3 Punkte“. Spielstand immer sichtbar (Namensschilder bzw. Leiste im Spielkopf). Neue Einordnen-Ansicht für beide Modi, Zwischenstand und Gewinnerbildschirm. Regeln, Regelbeispiele und „So wird gespielt“ (neuer Abschnitt „Wertung“) angepasst. Statistik zählt Partien und Partiesiege. |

## Tests
Alle 9 geforderten Szenarien sind automatisch geprüft, auf dem Server und im echten Browser:

| Szenario | Wo geprüft | Ergebnis |
|---|---|---|
| 1. Flaggenzuordnung nur über Globus/Karte | v82, flags, v80, ui (kein `opts` im Datenstrom, keine Liste, kein Eingabefeld); Browser: Desktop Ziehen und Klick, Tablet und Handy Antippen auf der Karte | ✓ |
| 2. Reihenfolge endet beim ersten Fehler | v82 (Runde endet sofort, danach nimmt sie nichts mehr an, Zeitablauf = Fehler); Browser mit 3 Geräten | ✓ |
| 3. Luftlinie genau 12 Auswahlmöglichkeiten | v82 und v81 (700 Aufgaben: 12 Paare + Referenz, Mindestabstand aller 13 Entfernungen); Browser | ✓ |
| 4. Ein Fehler = genau ein Punkt | v82 (Punktsumme steigt um genau 1, Empfänger = Nächster, doppelter Abschluss ohne Wirkung) | ✓ |
| 5. Spielerwechsel | v82 (Rotation 2, 3, 4 Spieler, getrennte werden übersprungen); Browser (anderer Spieler nach jeder Runde) | ✓ |
| 6. Erster mit 3 Punkten gewinnt | v82, duel (Partien mit 2–5 Spielern bis 3), Browser (Gewinnerbildschirm) | ✓ |
| 7. 2, 3, 4 und mehr Spieler | v82: 1.800 Zufallspartien mit 2, 3, 4, 5, 6 und 8 Spielern ohne Abweichung; duel bis 6 Spieler | ✓ |
| 8. Spielende nicht überschreibbar | v82 und duel (Einordnen, Weiter, Buzzer, Bereit nach dem Ende: Stand und Phase unverändert); Browser | ✓ |
| 9. Mobil benutzbar | Browser-Tests Handy 390 px und Tablet 820 px: kein horizontales Scrollen, Bedienung per Antippen | ✓ |

- `npm test`: 18 Prüfschritte, alle grün. Neu: `test/v82.test.js` (68 Prüfungen). Angepasst: duel (134, jetzt
  Glücksrad mit Wertung bis 3), v81 (85), v80 (33), v73 (44), modes (54), flags (132), select (47), skip (55), sim (79),
  ui (alle Ansichten inkl. Einordnen, Zwischenstand, Gewinnerbildschirm).
- Browser (Chrome, echte WebSocket-Clients, Desktop 1366 px, Tablet 820 px, Handy 390 px): `screens.py` (3 Geräte,
  Reihenfolge über mehrere Runden bis zum Sieg, Flaggen zuordnen), `screens_duel.py` (Glücksrad bis 3 Punkte),
  `screens_rank.py` (Luftlinie reihum, Zuordnen), `screens_umriss.py` – alle vier ohne Fehler, 199 Screenshots im
  Ordner `screens-v8.2`.

## Offene Punkte und Einschränkungen
- **„Direktes Feedback“ bei Flaggen zuordnen:** Die Auswahl selbst sieht man sofort (Flagge markiert, Land in
  Flaggenfarbe). Ob eine Zuordnung richtig ist, zeigt das Spiel wie ursprünglich bei der Auswertung – sobald jemand
  buzzert oder die Zeit abläuft, für alle gleichzeitig. Eine Rückmeldung schon beim Klick würde den Buzzer aushebeln
  (jeder könnte bis zur richtigen Lösung probieren).
- **Länge einer Partie:** In den Modi mit eigener Wertung zählt ein ganzes Spiel als eine Runde. Mit langen
  Einstellungen (z. B. Flaggen raten bis 13, Flaggen zuordnen 10 Runden) und vielen Spielern kann es bis 3 Punkte dauern.
- **Reihenfolge – nicht alle Ranglisten:** Meiste Nachbarstaaten, Achttausender, Lebenserwartung und HDI haben zu viele
  gleiche oder fast gleiche Werte (unter 2 %) und werden nicht angeboten; bei 10 oder 12 Einträgen zusätzlich
  UNESCO-Welterbe und Flughäfen (Passagiere). Es bleiben 21 bzw. 19 Ranglisten.
- **Entfallen:** die alte Reihenfolge-Variante „selbst nennen“ (Texteingabe oder Karte mit Leben), „Best of“, die
  Rundenzahl und steigenden Rundengewichte des alten Duells. Die Punkte 1–3 je Listeneintrag zählen nicht mehr für
  die Wertung.
- **Verbindungsabbruch des aktiven Spielers:** Seine 45 Sekunden laufen weiter; danach zählt es als Fehler und der
  Nächste bekommt den Punkt. Getrennte Spieler werden bei den folgenden Runden übersprungen.
- **Spieltyp:** ergibt sich aus der Zahl der Spieler beim Start (kein eigener Schalter); wer danach kommt, kann
  nicht mehr beitreten.
- **Glücksrad:** Vor jeder Runde kommt die Modus-Kachel mit den Regeln (25 s, mit „Überspringen“ sofort weiter) – auch
  vor einer einzelnen Reihenfolge- oder Luftlinie-Runde.
