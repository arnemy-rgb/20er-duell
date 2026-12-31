# Bericht v8.3.4 – neuer Modus „Schätzen“
Stand: 31. Dezember 2026

## Neu
- Achter Spielmodus „Schätzen“: im Duell vorausgewählt und auf dem Glücksrad, auch als Einzelspiel.
- 308 Schätzfragen aus zwölf Bereichen (Weltall 31, Erde 36, Länder & Welt 60, Städte & Wege 19, Tiere 25, Mensch 17,
  Geschichte 37, Bauwerke 20, Technik & Physik 17, Sport 21, Alltag & Geld 14, Kultur 11), jede mit Erklärung und Quelle.
- 60 Sekunden je Frage, verdeckt einloggen, Auflösung sobald alle fertig sind, wer zuerst 5 Punkte hat, gewinnt.

## Eigene Festlegungen (nicht ausdrücklich verlangt)
- Zeit abgelaufen: Es zählt die Zahl, die gerade im Feld steht.
- Erreichen mehrere gleichzeitig 5 Punkte und liegen gleichauf, geht es weiter, bis einer allein vorn liegt.
- Zeit je Frage (30/45/60/90 s, Aus) und Spielsieg (3/5/7/10) sind unter „Erweiterte Einstellungen“ änderbar.

## Prüfstatus der Fragen
38 berechnet, 83 aus Datensätzen (Projektlisten, CIA World Factbook, NASA), 29 im Web nachgeschlagen. Bei 64 ist
der Wert mit Wikipedia-Auszügen oder offenen Quiz-Sammlungen abgeglichen, nicht bei der genannten Stelle selbst.
**94 sind nicht einzeln abgeglichen.** Bei diesen beiden Gruppen zeigt das Spiel „Gängiger Wert nach …“ statt „Quelle“.
Status `n` und `s` in `tools/schaetz-fragen.js`.

## Nebenbei geändert
- Glücksrad: Ab acht Feldern steht der Name außen und das Symbol innen, damit lange Namen passen.

## Tests
`npm test` (19 Schritte, neu `test/schaetzen.test.js` mit 72 Prüfungen) und Browser-Tests (neu `test/screens_schaetzen.py`
mit Handy, Tablet und Desktop, auch mit offener Handytastatur).
Alle Schritte von `npm test` grün, `screens_schaetzen`, `screens_duel` und `screens_rank` ohne Fehler.
`screens` und `screens_umriss` meldeten in einzelnen Läufen einen Fehler (Karte in der Auflösung noch nicht da bzw.
Umriss schon angezeichnet). Ursache sind feste Wartezeiten der Tests: Die Karte lädt in „Flaggen raten“ in v8.3.3 und v8.3.4 gleich schnell
(0,6 bis 2,1 s), der Umriss-Test schwankt auch mit v8.3.3. Der Kartentest wartet jetzt auf die Karte.

Live geprüft (31.12.2026): komplette Partie „Schätzen“ zu dritt über die öffentliche Adresse, acht Modi auf dem Rad,
keine Lösung und keine fremden Tipps vor der Auflösung im Datenstrom.

## Offen
- Auf einem echten iPhone nicht getestet, nur in Handygröße im Browser.
