# Bericht v7.1 – Überarbeitung

## Geänderte Dateien
| Datei | Änderung |
|---|---|
| `server.js` | Speed, Survival, Blindflug entfernt (Modi, 30-s-Züge und kürzere Pausen, Sieg des letzten Überlebenden, verdeckte Ränge/Werte), Modus-Rotation und Zeichendauer-Einstellung entfernt; Duell-Modi: abgewählte Modi bleiben wählbar (Ursache des Auswahlfehlers); Abstimmung: Stimme änderbar und zurücknehmbar |
| `lib/countryguess.js` | Länder raten und Länderumrisse: Sieg bei 3 Punkten; Umrisse: feste 30 s Zeichenzeit, nur die 50 bekanntesten Länder; Tipp-Arten der letzten zwei Länder treten zurück |
| `lib/outlines.js` | Liste `TOP50`; Startpunkt zufällig entlang des Hauptumrisses, zufällige Richtung |
| `lib/ctips.js` | Tippauswahl: höchstens eine reine Kennzahl je Land, kein Satzanfang doppelt, Abwechslung zwischen den Ländern einer Partie |
| `tools/build-country-tips.js`, `data/country-tips*.{json,md}` | mehrere Formulierungen je Tipp-Art (u. a. Hauptstadt, Flüsse, Nachbarn, Fläche, Einwohner, Sprachen, Hymne, Welterbe, Währung, Exporte, Importe, Religion, Flotte); Datenbank neu gebaut und geprüft (0 Fehler) |
| `public/index.html` | Lobby, Spielansichten, Start-Bildschirm, Glücksrad, Abstimmung und Ergebnisse vereinfacht; Regeltexte nur noch im Hauptmenü („So wird gespielt“); einheitlicher Kopf je Spielansicht; Mehrfachauswahl immer vom Serverstand aus; flüssigeres Zeichnen der Umrisse (Zwischenspeicher, je Bild nur das neue Stück). Client 145 KB → 120 KB |
| `test/select.test.js` (neu) | Kategorie- und Modusauswahl in allen Modi mit dem echten Client-Code |
| `test/ctips.test.js` (neu) | Abwechslung der Länder-Tipps |
| übrige Tests, `test/screens*.py` | an 3 Punkte, 30 s, Top 50, entfernte Modi und neue Beschriftungen angepasst |
| `README.md`, `package.json` | Dokumentation, Version 7.1.0, neue Tests in `npm test` |

## Tests
- `npm test` vollständig grün (14 Testdateien, u. a. 40 Prüfungen Auswahl, 12 Tipp-Abwechslung, 65 Länderumrisse,
  94 Länder raten, 173 Duell, 580 feste Listen, Render aller Bildschirme).
- Browser (Chrome, 2–3 Geräte Desktop/Tablet/Handy): `screens.py`, `screens_umriss.py`, `screens_duel.py` ohne Fehler.

| Prüfpunkt | Ergebnis |
|---|---|
| Speed, Survival, Blindflug entfernt | Server weist sie ab, kein Code und keine Anzeige mehr |
| Kategorieauswahl in jedem Modus | alle 6 Modi + Duell + Abstimmung: an-/abwählen, erneut wählen, nach Moduswechsel weiter markiert, beim Mitspieler sofort sichtbar; 40 bzw. 36 Klicks in Folge ohne Abweichung |
| Länder raten endet bei 3 | ja, sofort, Endrangliste |
| Tipps abwechslungsreicher | 2.953 statt 1.025 Satzanfänge; „Meine“ 12 % statt 22 %; nie mehr als eine Kennzahl je Land (vorher 9,8 % der Länder); Tipp-Arten wiederholen sich kaum noch von Land zu Land (Ø 0,01 statt 0,35) |
| Länderumrisse endet bei 3 | ja |
| Zeichenzeit 30 s | ja, fest |
| nur 50 Länder | ja, jede Partie genau diese 50, keines doppelt |
| zufälliger Startpunkt | alle 50 Länder: ≥ 15 verschiedene Startpunkte in 30 Runden, immer auf dem Hauptumriss, beide Richtungen |
| alle sehen dasselbe | identische Punktfolge bei allen Spielern, auch im Browser |

## Hinweise
- Im Duell-Zwischenstand steht der Spielsieger jetzt nur noch oben (nicht zusätzlich im Spielergebnis).
- Die 50 Länder sind eine feste Liste in `lib/outlines.js` – leicht anpassbar.
