# Bericht v8.1 – Luftlinie, Zuordnen, „Weißt du sie alle?“, Regelbeispiele

## Was wurde geändert?
| Bereich | Änderung |
|---|---|
| Neuer Modus **Luftlinie** (`lib/luftlinie.js`, `lib/geo.js`) | Referenzstrecke mit Entfernung, danach 6 Städtepaare je Runde, für alle dieselben. Jeder ordnet für sich in seine eigene, nach Entfernung sortierte Liste ein: erst „kürzer/länger“ als die Referenz, dann zwischen die eingeordneten Paare. Richtig = +1, falsch eingeordnete Paare landen rot an der richtigen Stelle. 3 Runden à 90 s, max. 18 Punkte, Gleichstand → kürzere Gesamtzeit, sonst Unentschieden. Im Einzelspiel und im Glücksrad wählbar. |
| Städtedatenbank (`data/cities.json`, `tools/cities-src.js`, `tools/build-cities.js`) | 158 bekannte Städte, je Stadt ID, Name, Land, ISO-Code, Region, Koordinaten und GeoNames-ID. Entfernungen werden beim Start aus den Koordinaten berechnet (keine Paartabelle). |
| **Zuordnen** (`lib/zuordnen.js`, ersetzt `lib/rankfit.js`) | Eigener Modus statt Variante von „Reihenfolge“: Top 10/20/30 einer Rangliste, vollständige alphabetische Auswahlliste mit allen Einträgen (Filter ab 13, Buchstabengruppen ab 31), je Runde 5 abgefragte Plätze. Aufgelöste Einträge stehen danach mit Platz in der Liste und sind gesperrt. Gleichauf liegende Plätze zählen in beliebiger Reihenfolge („Platz 4–8“). |
| **„Weißt du sie alle?“** (früher „Aufzählen“) | Name in Hauptmenü, Lobby, Modus-Kachel, Regeln, Spielkopf, Ergebnis, Glücksrad und Statistik (alte Statistik wird übernommen). Gesucht werden immer alle Einträge einer Liste mit fester Anzahl; Spielkopf zeigt „x von N gefunden“. Mengen über 70 Einträge werden nicht mehr angeboten, die Einstellung „Einträge“ entfällt. |
| Listen (`tools/build-lists-3.js`, `data/lists.json`) | Neu: Größte Städte der EU (Stadtgebiet), Verkehrsreichste Flughäfen 2025, Nachbarstaaten Chinas, Russlands und Brasiliens, Staaten an Nord- oder Ostsee, Staaten am Schwarzen oder Kaspischen Meer. „Größte Städte der Welt“ heißt jetzt „Größte Ballungsräume der Welt“ (die UN-Zahlen sind Ballungsräume). „Meistbesuchte Länder“ nennt die Kennzahl im Titel und stellt klar: Ankünfte, nicht Personen. |
| **Regelkarten** (`public/index.html`) | Jeder der 8 Modi hat kurze Regeln plus ein festes Beispiel mit erfundenen Daten (z. B. Städte A–E mit 300/500/650/800 km), gekennzeichnet als „Beispiel – erfunden“. Gleich auf der Modus-Kachel und unter „So wird gespielt“. |
| Oberfläche | Luftlinie- und Zuordnen-Ansichten im bestehenden Design mit Spielpult, kurze Modusbeschreibung in der Lobby, zwei neue Kachelbilder (`public/art/mode-luftlinie.jpg`, `mode-zuordnen.jpg`), Statistik zählt beide neuen Modi. |
| Server (`server.js`) | Modi `Zuordnen` und `Luftlinie`, Einstellung `zn` (Plätze), Variante `rv` entfernt, Listen-Eignung je Modus (`fits`/`whyNot`). |
| Abhängigkeit | `geographiclib-geodesic` (MIT) für die Entfernungsberechnung. |

## Welche Datenquellen wurden verwendet?
- **Städte:** GeoNames (CC BY 4.0), Ortspunkt der Stadt laut GeoNames, über das npm-Paket all-the-cities.
- **Entfernungen:** geodätische Linie auf dem WGS84-Ellipsoid (Karney-Algorithmus). Gegenprobe gegen Haversine
  (R = 6.371,0088 km): höchstens 0,55 % Abweichung. Bekannte Werte stimmen auf 1 % (Berlin–Paris 881 km,
  New York–London 5.585 km, Sydney–London 16.989 km).
- **Größte Städte der EU:** amtliche Einwohnerzahlen der nationalen Statistikämter (Stichtage 2024–2026),
  zusammengestellt in Wikipedia „List of cities in the European Union by population within city limits“.
- **Flughäfen:** ACI World, Airport Traffic Dataset 2026 (Passagiere 2025), via Newsweek vom 16.7.2026; Plätze 1–3
  mit der ACI-Mitteilung vom 14.4.2026 abgeglichen.
- **Nachbarstaaten:** CIA World Factbook (Land boundaries). **Nord-/Ostsee:** OSPAR und HELCOM. **Kaspisches Meer:**
  Übereinkommen von Aktau (2018).
- Unverändert: Meistbesuchte Länder (UN Tourism, Ankünfte 2024), Bevölkerung (UN World Population Prospects 2024),
  Ballungsräume (UN World Urbanization Prospects 2025) und die übrigen Ranglisten.

## Welche Listen und Städte wurden integriert?
- **Zuordnen (24 Ranglisten):** Fläche (größte, kleinste, Afrika), Bevölkerung, Dichte, CO₂ gesamt und pro Kopf,
  Militärausgaben, BIP, UNESCO-Welterbe, Achttausender, Inseln, US-Bundesstaaten, Meistbesuchte Länder,
  Lebenserwartung, HDI, Küstenlinien, Flughäfen je Staat, Goldreserven, Erdöl, Erdgas, Ballungsräume,
  Größte Städte der EU, Verkehrsreichste Flughäfen. Gesperrt: Meiste Nachbarstaaten (Gleichstandsgruppe von 9).
- **„Weißt du sie alle?“ (80 Listen):** 55 Mengenlisten mit fester Anzahl (EU, Euro, Anfangsbuchstaben, Kontinente,
  Binnen- und Inselstaaten, NATO, Schengen, Nachbarstaaten, Meere …) und 25 Ranglisten mit festem Umfang.
- **Luftlinie (158 Städte):** Europa 48, Asien 46, Nordamerika 20, Südamerika 15, Afrika 21, Ozeanien 8 – alle
  Beispielstädte der Vorgabe sind dabei (Rom, Paris, London, Berlin, Madrid, New York, Los Angeles, Tokio, Peking,
  Shanghai, Mumbai, Hanoi, Bangkok, Sydney, Rio de Janeiro, Kapstadt, Dubai). Vollständige Liste in `tools/cities-src.js`.

## Welche Tests wurden durchgeführt?
- `test/v81.test.js` (neu, 94 Prüfungen): Städtedatenbank, Entfernungen (Symmetrie aller 12.403 Paare, bekannte
  Werte, Haversine-Gegenprobe, Dreiecksungleichung), Fairness über 400 erzeugte Runden (Mindestabstand, keine
  Dubletten, beide Seiten der Referenz, Stadtwiederholungen, keine Wiederholung über vier Partien), Einordnen und
  Prüfung, Sonderregel für praktisch gleiche Entfernungen, Zeitablauf, Gleichstand der Spieler, Zuordnen
  (vollständige Auswahllisten, vergebene Einträge, Gleichstandsgruppen), Ranglisten-Definitionen, Umbenennung,
  Regelbeispiele fest und ohne Spieldaten, Spielabläufe über WebSocket und im Duell.
- Bestehende Tests angepasst (Zuordnen statt Reihenfolge-Variante, große Mengenlisten, acht Modi) und alle grün:
  `npm test` (17 Prüfschritte) und die vier Browser-Tests (Desktop, Tablet, Handy). `test/screens_rank.py` spielt jetzt
  Zuordnen und Luftlinie im Browser durch und prüft Regelseite, Filter, vergebene Einträge, Sortierung und
  kein horizontales Scrollen am Handy.

## Offene Punkte und Einschränkungen
- **Größte Städte weltweit nach Stadtgrenzen:** bewusst keine Weltliste. „Stadt“ reicht dort von der Pariser Gemeinde
  (105 km²) bis zu Chongqing (82.000 km² mit ländlichen Kreisen). Stattdessen gibt es die EU-Liste nach Stadtgebiet
  und die weltweite Liste der Ballungsräume (UN-Definition, so benannt). Die EU-Zahlen haben unterschiedliche
  Stichtage; Paris/Wien und Hamburg/Warschau (je 0,2 % Unterschied) teilen sich deshalb den Platz.
- **Meistbesuchte Länder:** UN Tourism zählt Ankünfte, nicht Personen. Einige Länder melden Ankünfte in Unterkünften
  statt an der Grenze (z. B. Deutschland, Österreich) – das ist in der Liste beschrieben, lässt sich aber nicht
  vereinheitlichen.
- **Große Mengenlisten** (alle 194 Hauptstädte, Meereszugang, Flaggenfarben, über 10 Mio. Einwohner) sind für
  „Weißt du sie alle?“ zu groß und werden nicht mehr angeboten; die Daten sind noch da.
- **Kleine Mengen** unter 10 Einträgen (z. B. Nachbarn Deutschlands, Alpenstaaten) habe ich nicht aufgenommen:
  Bei bis zu 8 Spielern käme sonst nicht jeder dran.
- **Luftlinie:** Koordinaten sind die GeoNames-Ortspunkte. Bei wenigen Städten liegt dieser Punkt etwas abseits
  des historischen Zentrums (Dubai rund 20 km); bei mindestens 250 km Abstand zwischen den Strecken einer Runde
  ändert das keine Entscheidung.
