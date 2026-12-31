# Bericht v6.1 – Neuer Modus „Länder raten“

## Umgesetzt

**Spielmechanik (Priorität 1)** – `lib/countryguess.js`, vollständig serverseitig:
- Antwortart vor dem Start: Globus (Auswahl + Einloggen, keine Namen auf der Karte, Zoom, Kleinstaat-Klickpunkte)
  oder Namen eingeben (Varianten, Kurzformen, deutsch/englisch, Tippfehler). Regeln identisch.
- Fünf Tipps je Runde, je 10 s, danach dauerhaft im Feed; Takt, Feed und Zeiten kommen vom Server.
- Buzzer: erster Buzz sperrt alle anderen, Tippanzeige pausiert, 10 s Antwortzeit, alle sehen, wer antwortet.
  Gleichzeitige Buzzes: Server-Reihenfolge entscheidet, getestet mit gleichzeitigen WebSocket-Nachrichten.
- Richtig +1 → Auflösung (Karte, alle fünf Tipps, 8 s oder alle bereit). Falsch/Zeit −1 (Boden 0), Antwort für
  alle sichtbar, Tipp in den Feed, kein Ausscheiden, 5 s Vorrecht für die anderen; ohne Buzz läuft die Runde
  normal weiter. Keine Dauersperre (wer falsch lag, darf nach 2 s Tippzeit wieder).
- Sieg bei 7, geprüft nach jeder Punktänderung, sofortiges Ende, kein Doppelsieger.
- Mehrdeutig („Kongo“, „Korea“, „Borneo“) oder nicht im Spiel (Kosovo, Taiwan, Grönland …): keine Wertung,
  Hinweis nur für den Antwortenden, Zeit läuft weiter. Länderdefinition: 193 UN-Mitglieder + Vatikanstadt,
  ISO-alpha-3-IDs, für Globus und Text dieselbe (`lib/countries.js`).
- Verbindungsabbruch des Antwortenden: Zeit läuft ab und zählt als falsch; Wiederverbinden übernimmt den Stand.

**Tippdatenbank (Priorität 2)** – `data/country-tips.json`, Build `tools/build-country-tips.js`,
Prüfung `tools/check-country-tips.js`, Übersicht `data/country-tips-report.md`:
- 9.970 Tipps für alle 194 Staaten, Ø 51 je Staat (min. 22 Vatikanstadt, max. 100), alle in Ich-Form.
- Datenschicht aus CIA World Factbook, Projektdaten und world-countries mit gemessener Eindeutigkeit
  (Trefferliste `m` je Aussage) und Gültigkeitsstand bei Statistiken.
- Kuratierte Schicht: 1.266 handgeschriebene Tipps (Gerichte für 109 weitere Staaten, Feste, Sport,
  Persönlichkeiten, Geschichte, Bauwerke, Natur).
- Rundenzusammenstellung: Stufen 1→5, fünf verschiedene Themen, Trefferzahl nie steigend, zusammen eindeutig,
  kein seltenes Wort doppelt (z. B. „Bwindi“ als Nationalpark und als Welterbe in derselben Runde).
- Automatische QA: 0 Fehler (Namensnennung, Ich-Form, Stufe vs. Trefferzahl, Stand-Angaben, Fakt- und
  Textdubletten, nahezu gleiche Aussagen, Themenvielfalt, alle Stufen).
- Korrigiert in diesem Durchgang u. a.: 85 Tipps in Ich-Form gebracht, 21 Dubletten zwischen kuratierten und
  Datentipps aufgelöst, falsche Vatikan-Vorwahl entfernt, „Billigflagge“ bei Indonesien entfernt, Panama-
  Widerspruch (größte vs. drittgrößte Flotte) aufgelöst, „Bier wurde in Tschechien erfunden“ → Pilsner 1842,
  Themenzuordnung bei Ranglisten-Tipps, Hymnentitel von Stufe 5 auf 4 (meist in Landessprache).
- Landesadjektive entfernt: „Meine Amtssprache ist Ungarisch“, „rumänisch-orthodoxe Christen“ (war Stufe 2!),
  „Il Canto degli Italiani“ u. ä. fliegen raus; Währungen ohne Adjektiv („Forint (HUF)“). 63 zu leichte
  kuratierte Tipps höher eingestuft (z. B. Auschwitz, Pelé, Ceylon, „ganz von Senegal umgeben“ waren Stufe 1).

**Oberfläche** – Lobby-Gruppe „Buzzer-Duelle“, Tippkarte mit Stufe und Zeitbalken, Feed, Buzzer (Leertaste),
Antwortphase für alle sichtbar, Vorrecht-Anzeige, falsche Antworten, Auflösung mit Karte, Punktestand, Verlauf.
Behoben: Nach einer mehrdeutigen Eingabe blieb das Eingabefeld gesperrt – jetzt sofort wieder frei.
Globusmodus: Wer buzzert, bekommt den Globus automatisch ins Bild (auf dem Desktop lag er vorher unterhalb
des sichtbaren Bereichs); der Tipp-Feed steht dort unter dem Globus.

## Tests
- `test/guess.test.js`: 94 Prüfungen (Mechanik, Zeiten, Vorrecht, Timeout, Disconnect, Mehrdeutigkeit,
  Globus, Sieg, Zufallsspiele, WebSocket mit gleichzeitigen Buzzes, Rejoin, Rundenqualität).
- `tools/check-country-tips.js`: 0 Fehler, Teil von `npm test`.
- `test/ui.test.js`: alle Ansichten, Flaggen- und Länderansichten ohne Lösungsnamen vor der Auflösung.
- `test/screens.py`: Browser mit drei Geräten – Lobby, Tipp, Feed, Buzz per Tap und Leertaste, mehrdeutige
  Eingabe, falsche Antwort mit Vorrecht, Auflösung, Sieg bei 7, Globus-Antwort falsch und richtig.

## Nicht erreicht
- **Umfang:** Ziel waren ≥ 20 Tipps je Stufe (≥ 100 je Staat). Erreicht: Median 17/10/10/9/3 je Stufe;
  kein Staat erfüllt die 20 auf allen Stufen. Jede Runde ist trotzdem vollständig und eindeutig.
- **Belege:** Datentipps sind quellenbasiert und automatisch gegengeprüft. Die kuratierten Tipps beruhen auf
  Allgemeinwissen (Stand Nov. 2026), sind von Hand geprüft, aber nicht einzeln mit Quelle belegt.
- Welterbe-Namen stehen im englischen Originaltitel. Einige Datentipps bleiben trocken (Koordinaten,
  Statistiken) – sie füllen vor allem Stufe 1.
- Erweiterung: Zeilen in `tools/ct-curated/*.js` ergänzen, `node tools/build-country-tips.js …` und
  `node tools/check-country-tips.js` ausführen.
