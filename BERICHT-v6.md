# 20er-Duell v6 – Bericht zur Erweiterung (November 2026)

## 1. Ausgangslage (Analyse des bestehenden Projekts)
- Node.js-Server (`server.js`, `http` + `ws`), Räume mit Code, Rejoin per Token, Gastgeberrechte.
  Die Listen-Modi (Klassisch, Speed, Survival, Blindflug, Reihenfolge-Challenge) liefen schon serverseitig:
  Timer, Leben, Punkte, Abstimmung, Hinweise.
- Ein Client in `public/index.html` (zeichnet bei jedem Serverzustand neu), Globus in `public/globe.js`
  (d3-geo, world-atlas, lokal).
- Daten: 80 Listen in `data/lists.json` + `data/custom-lists.json`, Staaten-Grunddaten in `data/states.json`.
- Schwachstellen gegenüber der neuen Vorgabe: Ranglisten teils unvollständig (US-Staaten nur 40, Fläche nur
  Top 30 in der Datenbank), keine Sortierdefinition, Reihenfolge-Kette mehrspaltig, Globus mit Namen beim
  Überfahren, nach der Auswahl und in der Suche, Punktestand nur als Leiste oben, keine Flaggen-Modi.

## 2. Überblick der Änderungen
**Server und Spiellogik**
- Neues Modul `lib/flaggame.js` mit beiden Flaggen-Duellen, komplett serverseitig: Flaggenauswahl ohne
  Wiederholung, 30-s-/5-s-/10-s-Zeiten mit Pause, Buzzer-Reihenfolge nach Ankunft, Antwortprüfung,
  Sperren, Zuordnungen, Tipps je Spieler, Wertung mit Untergrenze 0, Siegbedingungen (13 bzw. 21,
  Gleichstand → Zusatzrunde), „Bereit“ oder Zeitablauf, Verbindungsabbruch blockiert nichts.
- Flaggenbilder über `/flag/<zufällige Kennung>` (flagcdn.com, Cache, Fallback auf mitgelieferte SVGs) –
  der Browser erfährt das Land erst in der Auflösung.
- Lobby: Modusauswahl mit Listen- und Flaggen-Duellen, dynamische Einstellungen, alle Werte serverseitig
  geprüft (`setS`), Pool-Prüfung für „Flaggen zuordnen“ mit Begründung.
- Reihenfolge-Challenge: Umfang 20 (Standard) / 30 / 40 / alle, Gleichstände an der Grenze werden nie
  zerrissen, Punkte werden im gespielten Umfang berechnet.
- Antworterkennung unverändert, aber rund 5× schneller (Lautform-Zwischenspeicher, Set für exakte Suche).

**Daten**
- Alle Ranglisten vollständig, Ränge aus den vollständigen Daten: Fläche, Bevölkerung, kleinste Staaten,
  Dichte (je 194), CO₂ (191 mit Daten), CO₂ pro Kopf (156 Staaten ab 1 Mio. Einwohnern), Küstenlinie (150),
  Flughäfen (190), Erdöl/Erdgas (98), US-Staaten (50). Lange Listen behalten im klassischen Spiel einen
  festen Umfang (`top`), die Datenbank bleibt vollständig.
- Sortierdefinition für alle 23 Ranglisten (`sort`: Merkmal, Richtung, Platz 1, Gleichstände).
- Tipp-Datenbank `data/tips.json`: 194 Staaten, 22–29 Tipps je Staat, mit Prüfskript.
- `data/states.json` um Kontinent (für den Filter) und ISO-2-Code (für die Flaggen) erweitert.

**Client**
- Einheitliche Karte (`public/globe.js`): Globus oder flache Weltkarte, umschaltbar, Zoom/Verschieben,
  automatischer Zoom (auch auf mehrere Länder), Drag-and-drop-Ziel, ohne jede Namensanzeige.
- Punktestand-Komponente in allen Modi (Desktop rechts, Handy unter dem Spielbereich).
- Reihenfolge-Challenge als senkrechte Liste mit Einfügestellen und Sortierdefinition.
- Zwei neue Spielbildschirme (Flaggen raten, Flaggen zuordnen), eigene Ergebnisansicht, Leertaste als Buzzer.
- Regeln überarbeitet.

## 3. Geänderte und neue Dateien
| Datei | Status |
|---|---|
| `server.js` | geändert (Flaggen-Modi eingebunden, Einstellungen, Reihenfolge-Umfang, Punkte je Umfang, Flaggen-Endpunkt) |
| `lib/flaggame.js` | **neu** |
| `lib/match.js` | geändert (nur Geschwindigkeit) |
| `lib/points.js`, `lib/lists.js`, `lib/mapfit.js` | geändert (Punkte und Kartentauglichkeit im gespielten Umfang) |
| `public/index.html` | geändert (Lobby, Punktestand, Reihenfolge, Flaggen-Bildschirme, Karte, Regeln) |
| `public/globe.js` | neu geschrieben (Globus + flache Karte, keine Namen) |
| `public/vendor/flags/*.svg`, `public/vendor/flags/LICENSE-flag-icons.txt` | **neu** (194 Flaggen, Fallback) |
| `public/vendor/LIZENZEN.txt` | ergänzt |
| `data/lists.json` | geändert (vollständige Ranglisten, `sort`, `top`) |
| `data/states.json` | geändert (`ct`, `cc2`) |
| `data/tips.json` | **neu** |
| `tools/build-lists-2.js`, `tools/build-states.js` | geändert |
| `tools/build-tips.js`, `tools/check-tips.js` | **neu** |
| `test/flags.test.js`, `test/tips.test.js` | **neu** |
| `test/modes.test.js`, `test/fixed.test.js`, `test/match.test.js`, `test/ui.test.js`, `test/screens.py` | erweitert/angepasst |
| `README.md`, `package.json` (6.0.0), `BERICHT-v6.md` | geändert/neu |

## 4. Datenquellen und Datenstrukturen
- **Flaggen:** flagcdn.com (`/w640/<iso2>.png`), Fallback flag-icons 7.x (MIT, 4:3-SVG).
- **Länder/ISO-Codes:** mledoze/world-countries 5.1.0 (ISO 3166, Grenzen, Sprachen, Währungen, Vorwahl,
  Domain); Korrekturen: Bulgarien Euro, Simbabwe ZiG, Kuba CUP, Sierra Leone SLE.
- **Karte:** Natural Earth 1:50 Mio. über world-atlas, d3-geo/d3-array/topojson-client (lokal).
- **Fläche:** UN Demographic Yearbook 2022; **Einwohner:** UN WPP 2024 (via OWID); **CO₂:** Global Carbon
  Budget 2024 (via OWID); **Küste, Flughäfen, Öl, Gas:** CIA World Factbook (letzte Ausgabe);
  **US-Staaten:** U.S. Census Bureau.
- Strukturen:
  - Liste: `{id, n, d, cat, type: 'rank'|'set', count, top?, sort?: {by, dir, first, tie}, items: [{key, name, al, rank?, v?, pt, h, j}]}`
  - Staat (`states.json`): `{n, a, lat, lon, b, p, g, c, cp, m, ct, cc2}`
  - Tipps (`tips.json`): `{ISO3: {f: geprüfte Fakten, t: [Tipps vom Allgemeinen zum Konkreten]}}`
  - Flaggen-Partie (Server): `r.F = {kind: 'raten'|'zuordnen', pts, hist, cur, over, res}`;
    Nachrichten `buzz`, `fans {text}`, `assign {slot, key}`, `ftip {slot}`, `ready`.
  - Sicht je Spieler: `st.f = {kind, pts, tips, target, cur, hist, res}` – eigene Tipps/Zuordnungen,
    Lösungen nur in der Auflösung.

## 5. Starten
    npm install
    node server.js                    # http://localhost:3000
    cloudflared tunnel --url http://localhost:3000   # öffentlich erreichbar

## 6. Test mit mehreren Clients
1. Server starten, im Browser `http://localhost:3000` öffnen, Name eingeben, „Raum erstellen“.
2. „Einladungslink kopieren“ und in einem zweiten Browser (oder privatem Fenster, Handy im selben Netz bzw.
   über den Tunnel) öffnen, Namen eingeben, beitreten. Bis zu 4 Spieler.
3. Gastgeber wählt den Modus:
   - **Flaggen raten:** Tipps holen, mit Leertaste/Buzzer buzzern – die anderen sehen „antwortet …“ und den
     Countdown, nicht den Text. Falsch antworten, dann mit dem zweiten Gerät nachbuzzern.
   - **Flaggen zuordnen:** Am Desktop Flaggen auf die Karte ziehen, am Handy Flagge antippen und Land
     antippen. Ein Gerät buzzert – Zuordnungen danach zählen nicht.
   - **Reihenfolge-Challenge:** Liste (z. B. Fläche) und Umfang 20/30/40/alle wählen.
4. Verbindungsabbruch testen: einen Tab schließen und den Link neu öffnen – Punkte, Tipps und Zuordnungen
   sind wieder da, das Spiel lief weiter.

## 7. Tests und Ergebnisse
`npm test` (alle grün):
| Test | Inhalt | Ergebnis |
|---|---|---|
| data | 80 Listen, 4.440 Einträge, Erkennungsfälle | OK |
| tips | 194 Staaten, 5.377 Tipps, Reihenfolge, Gegenprobe mit 11 eingebauten Fehlerarten | 15/15 |
| match | 252 Handfälle, 19.877 Aliase, 60.916 Tippfehler (0 falsch zugeordnet), 93.733 fremde Orte, 6.018 Konsistenzprüfungen | 119.882/119.882 |
| sim | Mehrspieler-Simulation der Listen-Modi | 75/75 |
| fixed | alle 68 begrenzten Listen komplett durchgespielt, offene Listen | 580/580 |
| modes | Abstimmung, Karte, Reihenfolge (Sortierdefinition, Vollständigkeit, 20/30/40/alle, Gleichstände, Durchspielen), Punkte, Gleichstand | 93/93 |
| flags | Buzzer, Sperre, Pause, 5-s-/10-s-/30-s-Zeiten (serverseitig gemessen), max. 2 Buzzer, Wertung, Untergrenze 0, 13/21 Punkte, Zusatzrunde, Tipps je Spieler/Flagge/Phase, keine doppelten Flaggen, keine Namen vor der Auflösung, Flaggen-Endpunkt, Zufallsspiele, gleichzeitige Buzzer und Zuordnungen über WebSocket, Wiederverbinden, Gastgeberwechsel | 131/131 |
| ui | Rendern aller Bildschirme mit echten Serverzuständen (inkl. 19 Flaggen-Ansichten; vor der Auflösung kein Ländername im HTML) | OK |

`python3 test/screens.py` (Chrome, Desktop 1366 px, Tablet 820 px, Handy 390 px, echte Klicks/Touch/Drag):
Listen-Modi, Kartenmodus (keine Namen beim Überfahren/Auswählen, flache Karte), Reihenfolge (senkrechte
Spalte, Drag-and-drop, Sortierdefinition), Flaggen raten (Tipps, Buzzer, Sperre, Leertaste, Auflösung mit
Karte, Sieg bei 13), Flaggen zuordnen (Drag-and-drop, Auswahl+Klick, Antippen am Handy, Farben, keine
Namen, Auflösung, mobile Buzzer-Leiste), kein horizontales Scrollen. Ergebnis: 94 Screenshots, **0 Fehler**.

## 8. Bekannte Einschränkungen
- flagcdn.com war in der Testumgebung nicht erreichbar; dort kam der SVG-Fallback (gleiches Motiv). Im
  Betrieb lädt der Server die PNGs und speichert sie in `data/flagcache/`.
- Wer die Bilddatei einer Flagge per Entwicklerwerkzeug mit einer Flaggensammlung vergleicht, kann
  schummeln – die Kennung selbst verrät nichts. Namen stehen in `world.json` (Kartendaten), werden aber
  nirgends angezeigt.
- „Flaggen zuordnen“ hat auf dem Handy kein Ziehen (HTML5-Drag-and-drop funktioniert dort nicht);
  stattdessen Flagge antippen und Land antippen. Eine schwebende Leiste unten zeigt dabei die gewählte
  Flagge, die Restzeit und den Buzzer.
- Einige Ranglisten sind per Definition Top-20-Listen (BIP, Militär, HDI, Lebenserwartung, Tourismus, Gold,
  Inseln, UNESCO 21): Ränge stimmen mit der Weltrangliste überein, mehr als 20 Einträge gibt es dort nicht.
  CO₂ pro Kopf umfasst nur Staaten ab 1 Mio. Einwohnern.
- Hat eine Rangliste an der Umfangsgrenze einen großen Gleichstand (Nachbarstaaten), werden es weniger
  Einträge als gewählt (z. B. 19 statt 20/30), damit kein Gleichstand zerrissen wird.
- Der Gastgeber bleibt nach einem Verbindungsabbruch beim Nachfolger, auch wenn der ursprüngliche
  Gastgeber zurückkommt.
- Tipps: Daten von world-countries 5.1.0 (Feb. 2025) mit den genannten Korrekturen; Bevölkerung UN WPP 2024.
- Weiterhin nicht umgesetzt: BMI- und Flüsse-Listen (keine vollständige Quelle erreichbar).
