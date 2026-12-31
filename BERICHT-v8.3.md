# Bericht v8.3 – Duell mit steigenden Punktwerten, Reihenfolge und Luftlinie als abwechselndes Einordnungsspiel, neues Auswahlmenü

## Was v8.2 kaputt gemacht hatte
| Stelle | v8.2 | Folge |
|---|---|---|
| Wertung (`lib/wertung.js`) | 1 Punkt je Runde, wer zuerst 3 hat, gewinnt | Die steigenden Punktwerte des Duells (Spiel n = n Punkte) und das vorzeitige Ende waren weg. |
| Reihenfolge/Luftlinie (`lib/einordnen.js`) | Ein Spieler pro Runde, ein Fehler gibt dem Nächsten den Punkt | Kein Abwechseln innerhalb einer Runde, kein Ausscheiden, kein Rundensieger. |
| Luftlinie | Referenz und eingeordnete Paare mit Kilometern, Länder unter den Städten | Zu viele Hinweise auf die Lösung. |
| Hauptmenü | „Ein Modus“ / „Glücksrad“ | Kein „Duell“ und kein „Einzelspiel“ mehr. |

Wiederhergestellt bzw. neu umgesetzt, ohne die übrigen Modi umzubauen (Flaggen, Länder, Umrisse, Zuordnen, „Weißt du
sie alle?“ behalten ihre Regeln; nur ihre Zeiten sind jetzt einstellbar).

## So habe ich die Vorgaben gelesen
- **„Gewonnen hat, wer 3 Punkte erreicht hat“** (im Abschnitt Reihenfolge) widerspricht dem Duell mit steigenden
  Punktwerten. Umgesetzt für das **Einzelspiel** Reihenfolge/Luftlinie: jede gewonnene Runde 1 Punkt, wer zuerst 3 hat,
  gewinnt. Im Duell gilt nur: Spiel n = n Punkte, Ende sobald uneinholbar.
- **Spielanzahl im Duell** wie ursprünglich (v8.1) einstellbar: 3, 5, 7 oder 10 Spiele, Standard 5. Ohne feste Zahl
  lässt sich „rechnerisch uneinholbar“ nicht bestimmen.
- **Ein Spiel Reihenfolge/Luftlinie im Duell = eine Runde** (Fehlerregel aus dem Beispiel „Spiel 3 … Spieler 2 erhält
  3 Punkte“).
- **„Maximal 12 Städte“** bei Luftlinie: 12 Städtepaare zum Einordnen plus die Referenz (wie in der v8.2-Vorgabe).
- **Duell-Auswahlmenü (Anfrage davor):** bleibt erhalten und hängt jetzt unter „Duell“ bzw. „Einzelspiel“.

## Was wurde geändert?
| Bereich | Änderung |
|---|---|
| Hauptmenü | „Duell“ und „Einzelspiel“, dazu „Einem Spiel beitreten“. Danach das Auswahlmenü. |
| Auswahlmenü (Client) | Name, acht Modus-Karten. Duell: mehrere Modi, Nummern zeigen die Reihenfolge, in der sie nacheinander gespielt werden. Einzelspiel: genau ein Modus. „Erweiterte Einstellungen“ ist zu, bis man klickt, und zeigt nur die Einstellungen der gewählten Modi in vier Bereichen: Timer, Buzzer, Darstellung & Eingabe, Weitere. Der Entwurf bleibt auf dem Gerät gespeichert; „Auf Standard zurücksetzen“. Der Server prüft vor dem Erstellen, ob alles spielbar ist. |
| Einstellungen (`public/settings.js`, neu) | Eine Beschreibung aller Werte für Server und Browser: erlaubte Werte, Standards, für welche Modi sie gelten. Server prüft jede Änderung dagegen; Lobby und Mitspieler sehen dieselben Werte (Mitspieler schreibgeschützt) und eine Zusammenfassung der Änderungen. |
| Zeiten in allen Modi | Aufzählen (Zeit pro Zug, Leben), Reihenfolge/Luftlinie (Zeit je Zug), Zuordnen (Zeit je Runde), Flaggen raten (Zeit je Flagge, Antwortzeit, Nachbuzzern, Siegpunkte), Flaggen zuordnen (wie bisher), Länder raten (Hinweiszeit, Antwortzeit, Vorrang, Sperre), Länderumrisse (Zeichendauer, Antwortzeit, Vorrang, Sperre). „Aus“ = ohne Zeitlimit, wo das sinnvoll ist; die Uhr zeigt dann „∞ ohne Zeitlimit“. Kartenansicht (je Modus/Globus/Weltkarte). |
| Duell-Wertung (`lib/wertung.js`) | Spiel n = n Punkte für den alleinigen Sieger, Gleichstand im Spiel = keine Punkte. Ende sofort, wenn einer allein vorn liegt und kein anderer ihn mit allen ausstehenden Punktwerten mehr erreichen kann. Nach dem letzten geplanten Spiel bei Gleichstand an der Spitze weiter mit Spiel n+1. Für 2 bis 8 Spieler gleich. Jedes Spiel nur einmal abschließbar, nach dem Ende eingefroren. |
| Ablauf (`server.js`) | Duell: Modi nacheinander (danach von vorn) oder Glücksrad (jetzt Option unter „Weitere Einstellungen“). Modus-Kachel mit „Spiel n von N“ und Punktwert; bei Wiederholung nur die kurze Kachel. Zwischenstand mit vergebenen Punkten, noch offenen Punkten und dem Wert des nächsten Spiels. Einzelspiel: ein Spiel, danach „Nochmal spielen“; Reihenfolge/Luftlinie bis 3 Rundensiege. |
| Einordnungsspiel (`lib/einordnen.js`) | Alle ordnen abwechselnd in dieselbe Reihenfolge ein. Richtig → der Nächste ist dran. Falsch, Zeit abgelaufen oder (ohne Zeitlimit) Verbindung weg → Ausscheiden aus dieser Runde, der falsche Eintrag steht rot an der richtigen Stelle. Der Letzte gewinnt. Alle eingeordnet und noch mehrere übrig → Verlängerung mit neuer Aufgabe. Jede Eingabe trägt die Zugnummer; nur der Spieler am Zug wird angenommen. |
| Reihenfolge (`lib/reihenfolge.js`) | Vollständige Top 20 (einstellbar 10/15/20) einer zufälligen Rangliste, zufällige Referenz, 19 Antworten. Geteilte Plätze und Werte unter 0,5 % Abstand zählen in beiden Reihenfolgen. Listen mit vielen fast gleichen Werten (Lebenserwartung, HDI) fallen raus; 21 Ranglisten bleiben. |
| Luftlinie (`lib/luftlinie.js`) | Größere Distanz oben. Referenz und eingeordnete Paare nur als Städtepaar – keine Kilometer, keine Länder, keine Karte. Entfernungen erst in der Auflösung. Distanz: geodätische Linie auf dem WGS84-Ellipsoid zwischen den Stadtkoordinaten (genauer als eine Großkreisrechnung auf der Kugel). |
| Oberfläche Einordnen | Links die Einordnungsgrafik („▲ größerer Wert/größere Distanz“ … „▼ kleinerer …“, Referenz ★, eingeordnete Einträge, Einfügestellen „ganz oben/dazwischen/ganz unten“). Rechts nur die noch verfügbaren Antworten, nur anklicken (am Handy über der Grafik). Letzte Aktion für alle sichtbar, Namensschilder mit „am Zug“, „im Spiel“, „ausgeschieden“. |
| Kleinigkeiten | Globus zeichnet nie mit negativem Radius (Fehler auf dem Tablet), dunkler Seitenhintergrund auch beim Überscrollen. |

## Tests
| Geforderter Testfall | Wo geprüft | Ergebnis |
|---|---|---|
| Duell mit 2 Spielern | v83 (Reihenfolge: Abwechseln, Fehler → Gegner bekommt den Punktwert), duel, Browser `screens_rank.py` (Luftlinie Spiel 1 = 1, Spiel 2 = 2 Punkte) | ✓ |
| Duell mit 3, 4 und 5 Spielern | v83 (je Spielerzahl reihum, Ausscheiden, Letzter gewinnt, sonst niemand Punkte), duel (ganze Duelle mit 2–5 Spielern), Browser mit 3 Geräten | ✓ |
| Spielende durch mathematisch sicheren Sieg | v83: 1.300 Zufallsduelle (2–5 Spieler, 3/5/7 Spiele) gegen vollständige Durchrechnung aller Ausgänge, keine Abweichung; Zusatzspiele bei Gleichstand; duel: Ende genau im erwarteten Spiel | ✓ |
| Korrekte und falsche Einordnungen | v83, v81 (Gleichstandsregel, Hinweis „weiter nach oben/unten“, sortierte Reihenfolge), Browser | ✓ |
| Abwechselnde Spielerzüge | v83, v81 („0101…“), Browser (Desktop, Tablet, Handy wechseln sich ab) | ✓ |
| Mehrere gleichzeitige Eingaben | v83: Doppelklick, zweite Eingabe im selben Zug, Eingaben anderer Spieler, veraltete Zugnummer, unbekannte/vergebene Einträge, ungültige Stellen – ohne Wirkung; alle Clients mit identischem Zustand | ✓ |
| Spielmodus Reihenfolge | v83, ui, Browser `screens.py` (3 Geräte, Top 20, Ausscheiden, Rundenende, Einzelspiel bis 3) | ✓ |
| Spielmodus Luftlinie | v83, v81, Browser `screens_rank.py` (keine km/Länder/Karte vor der Auflösung, Verlängerung, Auflösung sortiert) | ✓ |
| Einzelspiel | v83 (Reihenfolge bis 3 Rundensiege, Flaggen raten ein Spiel + „Nochmal“), duel, Browser | ✓ |
| Wiederholung einer Runde mit allen Spielern | v83 (nächstes Spiel: alle wieder dabei, der Nächste beginnt; Revanche mit Stand 0) | ✓ |
| Auswahlmenü/erweiterte Einstellungen | v83 (Werte wirken in allen Modi, ungültige ignoriert, nur relevante sichtbar), select (zu bis Klick, synchron, schreibgeschützt), Browser `screens_duel.py` (Handy und Desktop, Änderungen bleiben nach erneutem Öffnen) | ✓ |

- `npm test`: alle 18 Prüfschritte grün. Neu: `test/v83.test.js` (ersetzt `v82.test.js`). Angepasst: duel, select,
  skip, v73, v81, ui und die vier Browser-Tests.
- Browser (Chrome, echte WebSocket-Clients, Desktop 1366 px, Tablet 820 px, Handy 390 px): `screens.py`,
  `screens_duel.py`, `screens_rank.py`, `screens_umriss.py` – alle ohne Fehler, kein horizontales Scrollen am Handy.
  Screenshots im Ordner `screens-v8.3`.
- Nachtrag Testhilfe (`screens.py`): Beim Anklicken eines Landes auf der Karte nahm der Test bisher den Mittelpunkt des
  Landes. Liegt der außerhalb (gebogene Länder) oder neben dem Klickpunkt eines Kleinstaats, traf der Klick nicht – der
  Test schlug je nach ausgelosten Ländern gelegentlich fehl. Jetzt sucht er den nächsten Punkt, der wirklich zum Land
  gehört. Am Spiel selbst ändert sich nichts. Browser-Tests nicht parallel zu anderen Tests laufen lassen – unter Last
  laufen sie in Zeitüberschreitungen.

## Offene Punkte
- **Reihenfolge zeigt weiterhin Werte** bei der Referenz und bei eingeordneten Einträgen (wie bisher). Die Vorgabe,
  Zusatzinfos zu entfernen, habe ich nur auf Luftlinie bezogen. Soll Reihenfolge auch ohne Werte laufen, ist das ein
  Schalter in `lib/einordnen.js` (`hide`).
- **Verbindungsabbruch des Spielers am Zug:** Mit Zeitlimit läuft seine Zeit weiter (er kann zurückkommen), danach
  scheidet er aus. Ohne Zeitlimit scheidet er sofort aus, damit das Spiel nicht hängt.
- **„Kein eindeutiger Sieger“** kann im Einordnungsspiel praktisch nicht entstehen (es scheidet immer nur einer aus).
  Fällt trotzdem jeder weg, endet das Spiel unentschieden: keine Punkte, im Duell geht es weiter.
- **Glücksrad** gibt es weiter, als Option „Reihenfolge der Modi“ im Duell. Listen-Modi im Glücksrad nutzen jetzt die
  Listenauswahl (Abstimmung oder Zufall) statt immer Zufall.
- **Länder raten/Länderumrisse:** Hinweiszeit und Zeichendauer haben kein „Aus“ – ohne Uhr gäbe es keinen nächsten
  Hinweis. Ohne Zeitlimit für Flaggen raten bleibt die Flagge stehen, bis jemand buzzert oder alle überspringen.
- **Lange Duelle:** Mit 10 Spielen und Modi mit eigener Wertung (z. B. Flaggen zuordnen mit 20 Runden) kann ein Duell
  dauern; die Spielanzahl lässt sich auf 3 senken.
