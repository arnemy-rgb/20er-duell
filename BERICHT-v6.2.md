# Bericht v6.2 – Neuer Modus „Länderumrisse“

## Umgesetzt

**Spielablauf** (Server, `lib/countryguess.js` als Variante `umriss` neben „Länder raten“):
- Jede Runde beginnt mit leerer Fläche. Der Umriss wird ab einem zufälligen Punkt in zufälliger Richtung
  entlang der echten Grenze gezeichnet; Gezeichnetes bleibt stehen. Inseln, Exklaven und Löcher folgen in
  Nachbarschaftsreihenfolge. Zeichendauer wählbar: 30, 45 (Standard) oder 60 Sekunden.
- Buzzern jederzeit; die Zeichnung steht sofort still, 5 Sekunden Antwortzeit, alle sehen, wer antwortet.
- Richtig +1 → Auflösung mit Umriss, Name und Karte. Falsch oder zu spät −1 (nie unter 0), Antwort für alle
  sichtbar, 5 Sekunden Vorrecht für die anderen. Ohne Buzz geht es exakt an derselben Stelle weiter.
  Niemand scheidet aus.
- Umriss vollständig → 10 Sekunden letzte Chance mit denselben Regeln, sonst Auflösung ohne Punkte und
  automatisch die nächste Runde. Sieg bei 7, sofort geprüft, kein Doppelsieger.
- Synchronisierung: eine Server-Uhr je Runde, alle Clients zeichnen bis zu deren Anteil. Umrisspunkte kommen
  stückweise und nur bis ~4 Sekunden vor den Zeichenstand – die Lösung steht nicht vorab im Browser.
  Neuverbinden liefert Stand und bisherigen Umriss nach.

**Umrissdaten** (`data/outlines.json`, Build `tools/build-outlines.js`):
- Natural Earth 1:10m (Public Domain); Kleinstaaten unter 1.000 km² aus ungerasterten Natural-Earth-Daten.
- Dieselben 194 IDs wie „Länder raten“. Somaliland → Somalia, Nordzypern → Zypern, Baikonur → Kasachstan
  zusammengeführt; Kosovo bleibt eigenständig.
- Flächentreue Projektion um den Landesmittelpunkt, einheitlich skaliert, nichts abgeschnitten.
- Mehrteilige Staaten: zusammenhängende Inselketten vollständig (Indonesien, Japan, Philippinen), große Teile
  bis 1.500 km (Ost-Malaysia, Alaska), weit entfernte Gebiete weggelassen (z. B. Hawaii, Französisch-Guayana,
  Kanaren, Galápagos; 15 Staaten, Liste in `data/outlines-report.txt`).

## Tests
- `test/outline.test.js`: 56 Prüfungen – Daten aller 194 Staaten, leere Fläche, gleichmäßiges Zeichnen,
  Pause, Fortsetzen an derselben Stelle, Vorrecht, Zeitüberschreitung, erneutes Buzzern, letzte Chance,
  automatische nächste Runde, Sieg bei 7, keine Lösung vorab, WebSocket mit gleichzeitigen Buzzes, Neuverbinden.
- `test/screens_umriss.py`: echter Browser, zwei Geräte – Pixelzählung belegt leere Fläche, Wachstum,
  Stillstand beim Buzzern und Fortsetzen an derselben Prozentstelle.
- `test/ui.test.js`: neun neue Ansichten. `npm test` insgesamt grün.

## Grenzen
- Vatikanstadt, Monaco und Nauru sind in Natural Earth nur grob erfasst; winzige Atolle (Tuvalu, Kiribati,
  Marshallinseln) erscheinen als Punkte – erkennbar ist dort vor allem die Verteilung.
- Weit entfernte Landesteile fehlen bewusst; das USA-Bild enthält Alaska, aber nicht Hawaii.
- Antworten nur per Namenseingabe (5 Sekunden reichen für den Globus kaum).
