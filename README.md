# 20er-Duell – Geografie Edition

Online-Quiz für 2 bis 8 Spieler, jeder auf dem eigenen Gerät. Der Node-Server hält die Räume und die
komplette Spiellogik (Timer, Buzzer-Reihenfolge, Antworten, Leben, Wertung, Abstimmung, Zuordnungen,
Siegbedingungen); die Browser zeigen nur an und schicken Eingaben, die der Server prüft.

Im Hauptmenü wählt man **Duell** oder **Einzelspiel**, danach die Spielmodi:
- **Duell** – mehrere Spiele hintereinander mit den gewählten Modi (nacheinander oder per Glücksrad). Spiel 1 zählt
  1 Punkt, Spiel 2 zählt 2 Punkte, Spiel n zählt n Punkte. Das Duell endet, sobald einer uneinholbar vorn liegt.
- **Einzelspiel** – ein Modus, ein Spiel nach dessen Regeln. Reihenfolge und Luftlinie: Runden, bis einer 3 gewonnen hat.

Acht Spielmodi in drei Arten:
- **Listen** – „Weißt du sie alle?“ (alle Einträge einer Liste mit fester Anzahl selbst finden), „Reihenfolge“
  (abwechselnd die Einträge einer Top-20-Liste einsortieren, nur anklicken), „Zuordnen“ (schwierige Ranglisten:
  Plätze aus einer vollständigen Auswahlliste besetzen).
- **Luftlinie** – abwechselnd zwölf Städtepaare nach ihrer Luftlinienentfernung einsortieren, nur anklicken.
- **Buzzer-Duelle** (Flaggen raten, Flaggen zuordnen, Länder raten, Länderumrisse): Buzzer-Runden mit Staaten der Welt.

Jede Spielansicht hat unten ein **Spielpult**: auf dem Pult die Bedienung (wer dran ist, Eingabe, Buzzer,
Überspringen), vorne die Namensschilder aller Spieler mit Punkteanzeige. Punkte fallen nie unter 0.
Einen Spielverlauf gibt es seit v8.0 nicht mehr; wo man sieht, was die Mitspieler eingegeben haben
(„Weißt du sie alle?“, Länder raten, Länderumrisse), zeigt ein Feed deren falsche Antworten.

## Duell-Wertung (`lib/wertung.js`, seit v8.3 wieder mit steigenden Punktwerten)
Eine Datei vergibt alle Punkte des Duells; die Spielmodi melden nur den Sieger eines Spiels.
- **Punktwert:** Spiel 1 = 1 Punkt, Spiel 2 = 2 Punkte, Spiel n = n Punkte. Der alleinige Sieger eines Spiels bekommt
  den ganzen Punktwert, bei Gleichstand im Spiel niemand.
- **Spielanzahl:** 3, 5, 7 oder 10 geplante Spiele (Standard 5, unter „Erweiterte Einstellungen“).
- **Ende, sobald uneinholbar:** Nach jedem Spiel wird gerechnet: Liegt einer allein vorn und kann keiner der anderen
  ihn mit allen noch ausstehenden Punktwerten der geplanten Spiele mehr erreichen, ist das Duell sofort entschieden.
  Wer noch gleichziehen kann, ist nicht abgehängt – dann wird weitergespielt. Liegen nach dem letzten geplanten Spiel mehrere gleichauf vorn, folgt Spiel n+1 mit n+1 Punkten,
  bis einer allein vorn liegt. Gilt genauso mit 3 bis 8 Spielern (jeder Verfolger wird einzeln geprüft).
- **Ein Spiel, ein Abschluss:** Jedes Spiel lässt sich nur einmal abschließen; doppelte Nachrichten, Mehrfachklicks
  und verspätete Timer ändern nichts. Abbruch („Beenden“, „Zur Lobby“) verwirft das offene Spiel. Nach dem Ende ist
  der Stand eingefroren; Gewinnerbildschirm mit Endstand, gewonnenen Spielen, dem letzten Spiel und „Revanche“.
- **Spieltyp und Reihenfolge:** 2 Spieler = Duell zu zweit, 3 bis 8 = Mehrspieler; die Spielerzahl steht mit dem
  Start fest. Feste Sitzreihenfolge, wer beginnt, wird ausgelost; in Reihenfolge/Luftlinie beginnt in jedem Spiel
  der Nächste, bei der Revanche ebenfalls.
- **Zwischenstand** nach jedem Spiel mit eigener Wertung: wer wie viele Punkte bekommen hat, Stand, wie viele Punkte
  noch zu vergeben sind, Punktwert des nächsten Spiels; „Weiter“, wenn alle bereit sind, sonst nach 45 Sekunden.
- **Einzelspiel Reihenfolge/Luftlinie:** jede gewonnene Runde 1 Punkt, wer zuerst 3 hat, gewinnt (`opt.ziel` in
  `lib/wertung.js`). Andere Modi im Einzelspiel: ein Spiel, danach „Nochmal spielen“ oder „Zur Lobby“.

## Spiel erstellen: Modusauswahl und erweiterte Einstellungen
- **Hauptmenü:** „Duell“ oder „Einzelspiel“ (dazu „Einem Spiel beitreten“). Danach das Auswahlmenü: Name, die acht
  Modi als Karten. Im Duell sind mehrere Modi wählbar; die Karten zeigen die Reihenfolge der Auswahl (1, 2, 3 …), in
  der sie nacheinander gespielt werden, danach wieder von vorn. Im Einzelspiel genau ein Modus.
- **Erweiterte Einstellungen** sind zu, bis man auf die Schaltfläche klickt; sie zeigt nur, wie viele Werte geändert
  sind. Geöffnet erscheinen nur die Einstellungen der gewählten Modi, in vier Bereichen:
  - **Timer:** Zeit pro Zug (Weißt du sie alle?), je Zug (Reihenfolge, Luftlinie), je Runde (Zuordnen, Flaggen
    zuordnen), je Flagge (Flaggen raten) – jeweils auch „Aus“ = ohne Zeitlimit; Zeit je Hinweis (Länder raten) und
    Zeichendauer (Länderumrisse).
  - **Buzzer:** Antwortzeit nach dem Buzzer, Zeit zum Nachbuzzern bzw. Vorrang der anderen nach einer falschen
    Antwort, Sperre nach einer falschen Antwort (je Buzzer-Modus).
  - **Darstellung & Eingabe:** Texteingabe oder Karte (Weißt du sie alle?, Länder raten), Kartenansicht (je Modus,
    Globus, Weltkarte) – nur wenn eine Karte vorkommt.
  - **Weitere Einstellungen:** Spiele im Duell, Reihenfolge der Modi (nacheinander/Glücksrad, ab zwei Modi),
    Liste bzw. Listenauswahl und Schwierigkeit, Leben, Listenlänge (Top 10/15/20), Plätze, Siegpunkte Flaggen raten,
    Kontinente/Schwierigkeit/Flaggen/Runden für Flaggen zuordnen.
- Der Entwurf (Spielart, Modi, geänderte Werte) bleibt auf dem Gerät gespeichert; beim erneuten Öffnen ist alles
  wieder da, „Auf Standard zurücksetzen“ setzt die Werte zurück. Der Server prüft schon vor dem Erstellen
  (Nachricht `check`), ob alle gewählten Modi spielbar sind, und übernimmt beim Erstellen alle Werte (`create` mit
  `S`). Gültige Werte und Standards stehen in einer Datei für Server und Browser: `public/settings.js`.
- **Lobby:** dieselbe Auswahl; der Gastgeber ändert, alle anderen sehen dieselben Werte schreibgeschützt und eine
  Zusammenfassung der geänderten Einstellungen. Wechsel Duell ↔ Einzelspiel behält die Duell-Auswahl.

## Ablauf eines Duells
- **Nacheinander:** Spiel 1 = erster gewählter Modus, Spiel 2 = zweiter usw. **Glücksrad:** Vor jedem Spiel lost der
  Server gleichverteilt einen der gewählten Modi; das Rad läuft bei allen synchron dorthin aus. Jeder hat ein Veto
  (12 Sekunden); mehr als die Hälfte aller Spieler dagegen (2 → 2, 3 → 2, 4 → 3, 5 → 3, 6 → 4) → genau ein zweites
  Drehen, das Ergebnis ist verbindlich.
- **Modus-Kachel:** fährt herein und zeigt 5 Sekunden Modus, Spielart, „Spiel n von N“, den Punktwert und wer in
  Reihenfolge/Luftlinie beginnt; dann 25 Sekunden die Regeln mit festem, erfundenem Beispiel. Kommt ein Modus im
  selben Duell wieder, nur die kurze Kachel (5 Sekunden). Alle drücken „Überspringen“ → sofort los. Die Regeltexte
  folgen den Einstellungen (`ruleList()` in `public/index.html`, auch unter „So wird gespielt“).
- Phasen in `server.js`: `wheel` → `rules` → Spiel bzw. `reihe` → `result` (Zwischenstand) → … → `ende`.

## Oberfläche (v8.0: Designsystem „Studio“)
- **Idee:** abendliches Quizstudio. Ruhiger Grafit-Hintergrund mit weichem Spot von oben und einem feinen
  Bühnenkreis unten (reines CSS, keine Fotos, keine Bewegung). Farben: Bernstein = Spiellicht (wer dran ist,
  Buzzer frei, Hauptaktion), Kobalt = Auswahl und Information, Grün/Rot = richtig/falsch. Alle Farben, Abstände,
  Radien und Schriftgrößen als Variablen am Anfang von `public/index.html`.
- **Schrift:** Archivo (variable Breite und Stärke, SIL Open Font License, `public/fonts/`), lokal ausgeliefert –
  das Spiel braucht kein Internet. Schmale, kräftige Schnitte für Zahlen (Punkte, Uhren, Plätze).
- **Spielpult:** in jeder Spielansicht (Listen, Flaggen, Länder, Umrisse, Reihenfolge, Glücksrad) unten fest am
  Bildschirmrand. Auf dem Pult: wer dran ist bzw. der eigene Status, Uhr, Eingabefeld oder Kartenauswahl,
  „Fertig“/„Bereit“, Überspringen und der Buzzer als Pilztaster. Eine Lichtleiste an der Vorderkante leuchtet,
  wenn man selbst handeln kann. Vorne die Namensschilder aller Spieler in fester Sitzordnung mit Punkteanzeige,
  Leben bzw. Status; das Schild des aktiven Spielers ist beleuchtet. Am Handy kompakt (Avatar und Punkte oben,
  Name und Status darunter), Eingabe einzeilig.
- **Liquid Glass gezielt:** nur für schwebende Ebenen – Hauptmenü, Modus-Kachel, Ladekarte, Zwischenstand,
  Bedienknöpfe und Hinweise über der Karte, Verbindungshinweis. Spielflächen sind feste, ruhige Flächen.
- **Karte:** Der Globus schwebt im Sternenfeld seines eigenen Bildschirms (statt eines Weltall-Fotos im ganzen
  Hintergrund); gefundene Länder grün, Auswahl bernstein.
- **Ein Zeitbalken** je Runde in allen Buzzer-Modi, oben auf der Spielfläche; er zeigt immer die Server-Uhr
  (Flaggenzeit, Antwortzeit, Vorrecht oder „Weiter in“).
- **Bilder:** nur noch die Modus-Kacheln (`public/art/mode-*.jpg`), erzeugt mit `node tools/build-art.js`
  (Chromium rendert HTML/Canvas-Szenen) – keine fremden Bildrechte.

## Starten
    npm install
    node server.js            # http://localhost:3000   (anderer Port: PORT=8080 node server.js)

Erreichbar machen per Cloudflare Tunnel:
    cloudflared tunnel --url http://localhost:3000          # schnell, zufällige Adresse
    cloudflared tunnel run duell                             # fester Tunnel (siehe Cloudflare-Doku)

## Ablauf
1. Im Hauptmenü „Duell“ oder „Einzelspiel“, Modi wählen, bei Bedarf erweiterte Einstellungen, erstellen. Code oder
   Einladungslink (`?room=CODE`) teilen; Mitspieler treten über „Einem Spiel beitreten“ bei.
2. In der Lobby kann der Gastgeber alles noch ändern (siehe „Spiel erstellen“). Die Einstellungen liegen auf dem
   Server und gelten für alle; die beiden Flaggen-Modi haben getrennte Schalter. Mehrfachauswahlen (Modi,
   Kontinente) lassen sich beliebig oft an- und abwählen; jeder Klick geht vom aktuellen Serverstand aus und ist
   sofort bei allen sichtbar.
3. Bei „Abstimmung“ zeigt der Server allen dieselben vier Listen. Eine Stimme pro Spieler; bis alle abgestimmt
   haben, lässt sie sich ändern, ein zweites Antippen derselben Liste nimmt sie zurück. Bei Gleichstand
   (auch 1:1:1:1) lost der Server.

## Abstimmung und maximale Schwierigkeit
- Vier Vorschläge, gleichverteilt zufällig aus allen Listen bis zur eingestellten maximalen Schwierigkeit
  (Leicht / bis Mittel / bis Schwer), ohne Duplikate, ohne die zuletzt gespielte Liste und nur Listen, die
  zum Antwort- und Spielmodus passen. Bereits gespielte Listen kommen erst wieder, wenn sonst zu wenige
  übrig wären. Passen nur 2 oder 3 Listen, gibt es entsprechend weniger Vorschläge; bei genau einer wird
  sie ohne Abstimmung gespielt.
- „Zufällige Liste“ nutzt denselben Filter.
- Test: 20.000 Ziehungen je Stufe, jede Liste innerhalb ±15 % der erwarteten Häufigkeit.

## Flaggen-Duelle
Gemeinsame Regeln (`lib/flaggame.js`, alles serverseitig):
- Alle sehen dieselbe Flagge. Flaggen kommen zufällig aus allen 194 Staaten (193 UN-Mitglieder + Vatikanstadt),
  innerhalb einer Partie nie doppelt.
- Bilder von flagcdn.com (`https://flagcdn.com/w640/<iso2>.png`), aber über den eigenen Server unter einer
  zufälligen Kennung (`/flag/3f9a…`): Der Browser erfährt weder ISO-Code noch Namen, bevor die Auflösung
  kommt. Der Server speichert geladene Bilder in `data/flagcache/`. Ist flagcdn.com nicht erreichbar, liefert
  er dieselbe Flagge aus dem mitgelieferten Satz `public/vendor/flags/*.svg` (flag-icons, MIT).
- Buzzer-Zeitpunkt = Ankunft beim Server; bei gleichzeitigen Buzzern gewinnt, wer zuerst ankommt, alle sehen
  dieselbe Reihenfolge. Lösungen erst in der Auflösung. Verbindungsabbrüche blockieren nichts; beim
  Wiederverbinden sind Punkte, Zuordnungen und Restzeiten wieder da.
- Punkte nie unter 0.

**Flaggen raten** – Ziel 13 Punkte:
- 15 Sekunden pro Flagge. Großer Buzzer, am Desktop auch die Leertaste.
- Nur wer zuerst buzzert, bekommt ein Eingabefeld: 10 Sekunden, genau eine Antwort. Die Antwortzeit ersetzt die
  Flaggenzeit (keine zwei Uhren). Die anderen sehen, wer antwortet, und den Countdown, aber nicht den Text.
- Richtig: +1, Auflösung. Falsch oder zu spät (auch bei Verbindungsabbruch): −1, für diese Flagge gesperrt,
  die anderen haben 3 Sekunden zum Nachbuzzern. Der zweite Buzzer hat ebenfalls 10 Sekunden (±1), danach ist die
  Flagge vorbei – höchstens zwei Buzzer pro Flagge, einer pro Spieler. Buzzert niemand, endet sie ohne Punkte.
- Auflösung: Flagge, Name, automatischer Zoom auf das Land (flache Karte), Punktänderungen, Stand. Nach einer
  richtigen Antwort 3 Sekunden, sonst 8 Sekunden oder bis alle verbundenen Spieler „Bereit“ gedrückt haben.
- **Überspringen:** Jeder hat einen eigenen Knopf; erst wenn alle zugestimmt haben, kommt sofort die nächste
  Flagge (ohne Auflösung). Alle sehen, wer schon zugestimmt hat.
- Mit 13 Punkten ist die Partie sofort vorbei.
- Antworterkennung wie überall (siehe unten), geprüft gegen alle 194 Staaten: „Niger“ ist nicht Nigeria,
  „Österreich“ nicht Australien, „USA“, „Holland“, „Czechia“, „Weißrussland“ gelten.

**Flaggen zuordnen** – Ziel 21 Punkte:
- Je Runde mehrere Flaggen (3/5/8/10, Standard 3), nie ein Land doppelt. Zugeordnet wird **nur über die Karte**
  (wie ursprünglich, seit v8.2 wieder ohne Auswahlliste und ohne Eingabefeld): Flagge antippen – sie ist farbig
  umrandet, als „ausgewählt“ beschriftet und erscheint mit Hinweis im Spielpult –, dann das Land auf der Karte
  anklicken. Das Land färbt sich in der Farbe der Flagge, die Karte springt zur nächsten offenen Flagge. Ein anderes
  Land anklicken ändert die Zuordnung, dasselbe Land noch einmal hebt sie auf; ein Land gehört höchstens zu einer
  Flagge. Am Desktop lassen sich Flaggen auch auf die Karte ziehen. Zoom mit + und −, am Handy auch mit zwei
  Fingern. Die Karte zeigt keine Ländernamen. Anklickbar ist jeder Staat, nicht nur die des Pools.
- Jede Änderung geht sofort an den Server und wird dort gespeichert; Mitspieler sehen nur „3 von 5
  zugeordnet“, nicht die Länder.
- Buzzern geht erst, wenn man selbst **alle** Flaggen einem Land zugeordnet hat (der Server prüft das; vorher
  ist der Buzzer ausgegraut). Der Buzzer beendet die Runde sofort für alle, später eintreffende Zuordnungen
  zählen nicht. Mit Timer endet die Runde bei Ablauf ohne Buzzer.
- Wertung: Buzzer +1 je richtige, −1 je falsche Zuordnung; alle anderen +1 je richtige, keine Minuspunkte;
  offene Flaggen 0.
- Auflösung: richtige Länder in den Flaggenfarben auf der Karte (Ausschnitt passt sich an), Namen, eigene
  ✓/✗ mit dem falsch gewählten Land, Rundenpunkte aller, wer gebuzzert hat. Weiter, wenn alle bereit sind,
  spätestens nach 25 Sekunden (bewusst länger als 3 Sekunden: hier gibt es bis zu zehn Lösungen nachzulesen).
- **Überspringen:** Stimmen alle zu, endet die Runde ohne Wertung und die nächste beginnt sofort; die Runde
  zählt zur Rundenzahl.
- Sieg: Wer nach einer Auflösung 21 Punkte hat, gewinnt. Erreichen mehrere 21, gewinnt der höchste Stand; bei
  Gleichstand an der Spitze folgt eine weitere Runde. Sind alle Runden gespielt, gewinnt der höchste Stand
  (bei Gleichstand ebenfalls Zusatzrunde).
- Kontinente: Afrika, Europa, Asien, Nord- und Mittelamerika (inkl. Karibik), Südamerika, Ozeanien.
  Schwierigkeit: Leicht = bekanntestes Drittel, Mittel = zwei Drittel, Schwer = alle Länder der Auswahl
  (Bekanntheit wie bei den Punkten: Einwohner, Fläche, Wirtschaftsleistung). **Inselstaaten** (46 Staaten,
  deren ganzes Gebiet auf Inseln liegt, z. B. Japan, Island, Kuba, Madagaskar, Vereinigtes Königreich; Liste
  `ISLANDS` in `lib/flaggame.js`) kommen nur bei „Schwer“ in den Pool – das gilt schon bei der Auswahl auf dem Server. Reicht der Pool nicht für
  Flaggen × Runden, sperrt die Lobby den Start mit Begründung.

**Keine Tipps:** Seit v7.3 gibt es in keinem Flaggen-Modus mehr Tipps (Knopf, Anzeige, Einstellung und
`data/tips.json` entfernt).

## Länder raten
Ein zufälliges Land wird über fünf Hinweise gesucht (das ist der Spielinhalt selbst, keine abrufbaren Zusatztipps), die das Land selbst in der Ich-Form spricht
(„Ich überfiel 1939 Polen …“). Vor dem Start wählt der Gastgeber, wie geantwortet wird:
**Globus** (Land auswählen und einloggen; flache Karte umschaltbar, Zoomen, Kleinstaaten mit Klickpunkt,
keine Namen auf der Karte) oder **Name** (deutsche und englische Namen, Kurzformen, Tippfehler).
Regeln, Buzzer und Punkte sind in beiden Varianten gleich.

**Länder:** genau die 60 bekanntesten Staaten der Welt, fest definiert in `lib/countries.js` (`TOP60`):
Deutschland, Frankreich, Italien, Spanien, Portugal, Vereinigtes Königreich, Irland, Island, Norwegen, Schweden,
Finnland, Polen, Ukraine, Griechenland, Schweiz, Niederlande, Österreich, Belgien, Dänemark, Russland, China,
Japan, Indien, Indonesien, Türkei, Iran, Saudi-Arabien, Südkorea, Nordkorea, Thailand, Vietnam, Philippinen,
Mongolei, Pakistan, Israel, Irak, Singapur, Ägypten, Südafrika, Nigeria, Marokko, Kenia, Madagaskar, Äthiopien,
Algerien, DR Kongo, Tansania, USA, Kanada, Mexiko, Brasilien, Argentinien, Chile, Peru, Kolumbien, Kuba,
Venezuela, Jamaika, Australien, Neuseeland. Jedes Land kommt pro Partie höchstens einmal. Als Antwort zählen
weiterhin alle 194 Staaten (eine falsche Antwort wie „Uruguay“ ist also einfach falsch).

**Hinweise:** fünf je Runde, angezeigt als „Hinweis 1“ bis „Hinweis 5“ (ohne Eindeutigkeitslevel). Intern
steigen sie von Stufe 1 (sehr schwer, indirekt) bis 5 (konkret, ohne den Namen zu nennen). Jeder Hinweis steht
10 Sekunden groß da und wandert dann in den Hinweis-Feed; der nächste folgt automatisch. Alle sehen denselben
Feed, der Server taktet. Während jemand antwortet, steht die Anzeige still.

**Buzzer:** Wer zuerst buzzert (Knopf oder Leertaste), hat allein 10 Sekunden zum Antworten; alle sehen, wer
antwortet. Bei fast gleichzeitigem Buzzern entscheidet die Reihenfolge, in der der Server die Nachrichten
erhält.
- **Richtig:** +1, Runde vorbei, Auflösung mit Karte und allen fünf Tipps für 3 Sekunden, dann das nächste Land.
  Ohne richtige Antwort: 8 Sekunden oder bis alle „Bereit“.
- **Falsch oder Zeit abgelaufen:** −1 (nie unter 0), die Antwort sehen alle im Feed der falschen Antworten der
  Runde (neueste oben), der aktuelle Hinweis wandert dauerhaft in den Hinweis-Feed. Niemand scheidet aus. Danach haben die **anderen** 3 Sekunden Vorrecht zum Buzzern (wieder
  10 Sekunden Antwortzeit, richtig +1, falsch −1). Buzzert niemand – oder ist auch die Vorrecht-Antwort
  falsch –, läuft die Runde mit dem Tipp-Takt normal weiter; alle dürfen wieder buzzern (wer gerade falsch lag,
  nach 2 Sekunden Tippzeit). Es gibt keine dauerhafte Sperre.
- Nach dem fünften Tipp ohne richtige Antwort: Auflösung ohne Punkte.
- **Überspringen:** eigener Knopf je Spieler; erst wenn alle zugestimmt haben, kommt sofort das nächste Land (in
  Länderumrisse der nächste Umriss). Bereits vergebene Minuspunkte bleiben.
- **Sieg bei 3 Punkten**, geprüft direkt nach jeder Punktänderung; der Server beendet die Partie sofort und zeigt
  die Endrangliste, es kann keinen zweiten Sieger geben. Punkte, Buzzer, Zeiten und Feed liegen ausschließlich auf dem Server.

**Welche Länder zählen (Text und Globus identisch, eindeutige Länder-IDs nach ISO 3166 alpha-3):**
die 193 UN-Mitgliedstaaten und die Vatikanstadt. Nicht im Spiel, ohne Strafe zurückgewiesen („kein Staat im
Spiel“, Zeit läuft weiter): teilweise anerkannte Staaten (Kosovo, Taiwan, Palästina, Westsahara …) und
abhängige Gebiete (Grönland, Hongkong, Puerto Rico …). Mehrdeutige Eingaben werden nicht willkürlich
gewertet: „Kongo“, „Korea“ oder geteilte Inseln wie „Borneo“, „Hispaniola“ und „Neuguinea“ ergeben den
Hinweis „mehrdeutig, bitte genauer“ – ohne Punktabzug, die Antwortzeit läuft weiter. Städte oder andere
Begriffe zählen als falsche Antwort.

### Hinweis-Datenbank
`data/country-tips.json` – nur die 60 Länder, je Land `[{t, l, th, f, g, m, src}]`: Text, Stufe, Thema, Fakt-ID,
Faktgruppe, `m` = Liste aller Staaten, auf die die Aussage zutrifft (gemessene Eindeutigkeit), Quelle.

**Stand v8.0:** 6.161 Hinweise (im Mittel 103 je Land, 61 bis 142; v7.3 für dieselben Länder: 4.014), davon
2.699 individuell formuliert (mindestens 32 je Land; v7.3: 530). Neu geschrieben für v8.0: 2.169 Hinweise in
`tools/ct-curated/top60-*.js`. Jedes Land deckt alle neun Hinweis-Arten ab: Geografie und Lage, Natur und
Landschaft, Städte und Infrastruktur, Geschichte, Kultur und Traditionen, Wirtschaft und Industrie, Bevölkerung
und Sprachen, Internationale Besonderheiten, Bauwerke und Sehenswürdigkeiten – dazu Essen und Trinken,
Persönlichkeiten, Musik und Kunst, Sport, Politik, Alltag. Pro Runde werden individuelle Hinweise klar
bevorzugt (rund 83 %), Datenhinweise sorgen für Abwechslung. 2.908 verschiedene Satzanfänge.

Aufbau: `node tools/build-country-tips.js <factbook-repo> <world-countries/countries.json>` aus
- dem CIA World Factbook (Stand der Daten: Repository-Version September 2026) – Geografie, Flüsse, Seen,
  Vulkane, Städte, Rohstoffe, Agrarprodukte, Exporte, Handelspartner, Religion, Sprachen, Bevölkerung,
  Unabhängigkeit, Feiertag, Symbole, Hymne, Welterbe, Verwaltung, Infrastruktur, Raumfahrt u. a.;
- den geprüften Projektdaten (`data/states.json`, `data/lists.json`: Nachbarn, Fläche, Ranglisten,
  Mitgliedschaften mit Beitrittsjahr, WM-Titel);
- world-countries (Währungen, Vorwahlen);
- einer **kuratierten Schicht** `tools/ct-curated/*.js` (handgeschriebene Hinweise, Format `'Stufe|Thema|Text'`;
  Themenkürzel und Regeln stehen im Kopf von `top60-europa-1.js`). Hinweise zu Ländern außerhalb der 60 werden
  beim Bauen nicht übernommen.

**Stufe** = Eindeutigkeit gegen Bekanntheit: Ausgangswert aus der Zahl der Staaten, auf die eine Aussage
zutrifft (1 Staat → 5, ≤ 3 → 4, ≤ 10 → 3, ≤ 30 → 2, sonst 1), abgesenkt für schwer erkennbare Fakten
(Hymnendichter, Koordinaten, Statistiken). Aussagen, die auf mehr als 40 Staaten zutreffen, entfallen.
Kuratierte Tipps sind von Hand eingestuft.

**Formulierungen:** Für die meisten Datentipps gibt es mehrere Satzbaupläne (z. B. Hauptstadt, Flüsse, Nachbarn,
Fläche, Einwohner, Sprachen, Unabhängigkeit, Hymne, Welterbe, Währung, Exporte, Religion). Welcher genommen wird,
hängt fest am Land (Hash aus Land und Fakt) – dieselbe Tatsache wird also bei verschiedenen Ländern verschieden
formuliert, bleibt aber reproduzierbar und prüfbar. 2.953 verschiedene Satzanfänge (v7.0: 1.025), der häufigste
(„Meine“) steht vor 12 % der Tipps (v7.0: 22 %).

**Zusammenstellung einer Runde** (`lib/ctips.js`): je ein Tipp der Stufen 1–5, alle aus verschiedenen
Themen und Faktgruppen, ein späterer Tipp trifft nie auf mehr Staaten zu als ein früherer, und die fünf
Tipps zusammen passen nur auf das gesuchte Land (Schnittmenge der Trefferlisten). Zwei Tipps mit demselben
seltenen Wort (z. B. „Bwindi“ als Nationalpark und als Welterbe) kommen nicht in dieselbe Runde.
Abwechslung: höchstens eine reine Kennzahl (Medianalter, Koordinaten, Vorwahl, BIP …) je Land, kein Satzanfang
doppelt, und Tipp-Arten der letzten zwei Länder einer Partie treten zurück (`test/ctips.test.js`).

**Prüfung:** `node tools/check-country-tips.js` (Teil von `npm test`) – Name/Alias oder Landesadjektiv im Text
(„ungarisch“, „rumänisch-orthodox“ – Währungen daher ohne Adjektiv: „Forint (HUF)“), Ich-Form,
Stufe gegen Trefferzahl, Quelle, Gültigkeitsstand bei Statistiken („Stand 2024“), doppelte Fakten,
nahezu gleiche Aussagen (auch zwischen kuratierten und Datentipps; `tools/ct-sim.js`), gleicher Wortlaut
bei vielen Ländern, mindestens fünf Themen, alle Stufen vorhanden. Ergebnis: 0 Fehler. Übersicht je Land
(Anzahl je Stufe, Themen, kuratierte und charakteristische Tipps): `data/country-tips-report.md`.

**Grenzen:** Median je Stufe 27/30/17/19/5 – Stufe 5 ist bewusst knapp (sehr eindeutige Hinweise). Die
Datenhinweise sind aus den Quellen abgeleitet und automatisch gegengeprüft; die kuratierten Hinweise beruhen auf
Allgemeinwissen (Stand November 2026) und sind von Hand geschrieben und geprüft, aber nicht einzeln mit
Quellenbeleg versehen. Welterbe-Namen stehen im englischen Originaltitel der UNESCO-Liste.
Erweitern: Zeilen in `tools/ct-curated/*.js` ergänzen, Build und Prüfung erneut ausführen.

## Länderumrisse
Auf einer leeren Fläche wird der Umriss eines zufälligen Landes Strich für Strich gezeichnet. Wer das Land
erkennt, buzzert (Knopf oder Leertaste) und tippt den Namen ein. Länderdefinition und Antwortprüfung wie bei
„Länder raten“ (gleiche IDs, Varianten, Tippfehler, „mehrdeutig“ und „nicht im Spiel“ ohne Wertung).

- **Zeichnen:** In jeder Runde ein zufälliger Startpunkt, gleichverteilt entlang des tatsächlichen Umrisses des
  Hauptgebiets (nie auf einem Inselchen am Rand), und eine zufällige Richtung; danach jeweils der nächstgelegene
  noch fehlende Ring (Inseln, Exklaven, Löcher wie Lesotho in Südafrika). Gezeichnet wird mit gleichmäßiger
  Geschwindigkeit entlang der Strichlänge in fest **30 Sekunden**. Der Client zeichnet jedes Bild nur das neue
  Stück auf eine zwischengespeicherte Fläche (flüssig auch bei großen Umrissen). Inseln, die kleiner als ein Pixel
  wären, erscheinen als Punkt. Startpunkt, Richtung und Reihenfolge legt der Server fest – alle sehen dieselbe Zeichnung.
- **Synchron:** Der Server führt eine Uhr für die Runde; alle Clients zeichnen bis zum Anteil, den diese Uhr
  vorgibt. Die Punkte des Umrisses schickt der Server stückweise und nur bis etwa 4 Sekunden vor den aktuellen
  Stand – die Lösung lässt sich also nicht vorab aus den Daten lesen. Nach einem Neuverbinden kommt der bisherige
  Umriss mit dem Spielzustand.
- **Buzzer:** Die Zeichnung steht sofort still, 5 Sekunden Antwortzeit, alle sehen, wer antwortet.
  Richtig +1 → Auflösung (Umriss, Name, Karte) für 3 Sekunden. Falsch oder zu spät −1 (nie unter
  0), Antwort für alle sichtbar, die anderen haben 3 Sekunden Vorrecht (wieder 5 Sekunden Antwortzeit). Buzzert
  niemand oder liegt auch das Vorrecht falsch, geht die Zeichnung exakt an derselben Stelle weiter. Niemand scheidet
  aus; wer eben falsch lag, kann nach 2 Sekunden Zeichenzeit wieder buzzern (gegen Dauer-Buzzern).
- **Letzte Chance:** Ist der Umriss vollständig, bleiben 10 Sekunden (mit denselben Buzzer-Regeln). Danach wird
  ohne Punkte aufgelöst, die nächste Runde startet automatisch. **Sieg bei 3 Punkten**, sofort geprüft, danach
  die Endrangliste.
- **Länderauswahl:** nur die 50 bekanntesten Staaten (`TOP50` in `lib/outlines.js`: Europa 15, Asien 14, Afrika 9,
  Amerika 10, Ozeanien 2 – keine Kleinst- und Inselkleinstaaten), zufällig gemischt, keines doppelt in einer Partie.
  Umrissdaten liegen weiterhin für alle 194 Staaten vor.

### Umrissdaten
`data/outlines.json`, gebaut mit `node tools/build-outlines.js <world-atlas/countries-10m.json>
<world-countries/countries.json> <admin0-Ordner>`:
- **Quelle:** Natural Earth 1:10m (Public Domain) über world-atlas 2.0.2; Staaten unter 1.000 km² aus den
  ungerasterten Natural-Earth-Daten des npm-Pakets admin0, weil world-atlas auf ~300 m gerastert ist.
- **Grenzen:** De-facto-Grenzen nach Natural Earth (wie auf dem Globus). Zusammengeführt: Somaliland → Somalia,
  Nordzypern und UN-Pufferzone → Zypern, Baikonur → Kasachstan. Kosovo bleibt eigenständig (im Spiel nicht
  zugelassen), Serbien daher ohne Kosovo.
- **Projektion:** flächentreue Azimutalprojektion mit Mittelpunkt im Land – kaum Verzerrung, auch über die
  Datumsgrenze (Russland, Fidschi). Alle Länder gleich groß: die längere Seite füllt den Rahmen, nichts wird
  abgeschnitten.
- **Mehrere Landesteile:** Hauptgebiet plus alle Teile, die über eine Kette mit Lücken ≤ max(500 km, ½ Radius des
  Hauptgebiets) erreichbar sind; große Teile (≥ 5 % des Hauptgebiets) bis 1.500 km (Ost-Malaysia, Alaska).
  Kleinstaaten aus lauter kleinen Inseln (Kiribati, Malediven …) vollständig. Weggelassen werden weit entfernte
  Gebiete bei 15 Staaten, u. a. Hawaii, Französisch-Guayana/Réunion, Kanaren, Azoren/Madeira, Galápagos,
  Osterinsel, Andamanen (Liste: `data/outlines-report.txt`).
- **Grenzen der Daten:** Vatikanstadt, Monaco und Nauru sind in Natural Earth nur grob (wenige Eckpunkte)
  dargestellt; winzige Atolle erscheinen als Punkte.

## Kartenmodus („Antworten per: Karte“)
- Eine gemeinsame Karte für alle geografischen Modi (`public/globe.js`): drehbarer Globus (orthografisch)
  oder flache Weltkarte (Natural Earth), umschaltbar mit 🗺/🌐. Ziehen dreht bzw. verschiebt,
  Mausrad/zwei Finger/± zoomen, ⟲ setzt zurück. Antippen wählt ein Land, „Einloggen“ schickt die Antwort ab.
  Listen-Modi starten mit dem Globus, Flaggen-Modi mit der flachen Karte.
- **Keine Namen auf der Karte:** keine Beschriftung, kein Name beim Überfahren (nur leichte Hervorhebung),
  kein Name nach der Auswahl („Land ausgewählt“). Namen erscheinen nur in Auflösungen und Ergebnissen.
  Die frühere Suchfunktion ist deshalb entfallen.
- Der Client sendet nur den ISO-Schlüssel (`{t:'pick', key:'NGA'}`); der Server prüft wie bei Texteingabe
  (richtig, falsch, doppelt). Die offenen Einträge erfährt der Client nie.
- Gefundene Länder färben sich für alle türkis, falsche blinken rot. 29 Kleinstaaten (z. B. Vatikanstadt,
  Liechtenstein, Tuvalu) haben einen Klickpunkt. Automatischer Zoom nutzt die größte Teilfläche eines
  Landes (Frankreich ohne Französisch-Guayana).
- Gebiete ohne eigenen Staat (Grönland, Westsahara, Antarktis …) sind nicht wählbar. Integrale Landesteile
  zählen zum Staat (Französisch-Guayana → Frankreich, Åland → Finnland, Somaliland → Somalia,
  Nordzypern → Zypern).
- Ob eine Liste auf dem Globus spielbar ist, entscheidet das Spiel selbst (`lib/mapfit.js`, beim Start für
  alle Listen inkl. eigener). Die erste nicht erfüllte Regel liefert die Begründung, die in der Lobby steht:
  1. **Eindeutigkeit:** Gesucht sind ausschließlich Staaten (keine Städte, Berge, Inseln, US-Staaten,
     Kantone; bei der WM-Liste ist England kein Staat).
  2. **Merkmal nicht ablesbar:** Küste/Binnenlage, Insellage, Größe, Grenzen, Mittelmeer- und Äquatorlage
     sind auf dem Globus direkt zu sehen; bei Anfangsbuchstaben verrät die Namensanzeige die Antwort.
  3. **Keine geschlossene Region:** Im Schnitt müssen weniger als 80 % der Nachbarn eines Eintrags außerhalb
     der Liste liegen. Sonst genügt es, die Region zu kennen und alles anzuklicken. Staaten Afrikas: 95 %,
     Europa 94 %, Schengen 72 %, NATO 67 %, EU 63 %, Euro 59 %.
  4. **Spielbarkeit:** höchstens 50 Einträge.
  5. **Räumliche Genauigkeit:** höchstens die Hälfte der Einträge unter 20.000 km² (die kleinsten Staaten,
     Staaten unter 1 Mio. Einwohnern und die dichtest besiedelten scheitern daran).
  Nachbarn = gemeinsame Landgrenze, bei weniger als vier ergänzt um die nächstgelegenen Staaten.
  Ergebnis: 17 Listen mit Globus (Euro, Französisch, Bevölkerung Top 50, 5–10 Mio. Einwohner, CO₂ gesamt
  und pro Kopf, NATO, Monarchien, Sowjet-Nachfolger, Militär, BIP, UNESCO, EU, G20, OPEC, Schengen,
  Olympia-Gastgeber), alle anderen nur mit Texteingabe.
- Kartendaten: Natural Earth 1:50 Mio. über world-atlas, Bibliotheken d3-geo, d3-array, topojson-client –
  alles lokal in `public/vendor` (Lizenzen in `LIZENZEN.txt`).

## Reihenfolge und Luftlinie: abwechselnd einordnen (`lib/einordnen.js`)
Beide Modi sind dasselbe Einordnungsspiel, nur die Aufgaben unterscheiden sich.
- **Oberfläche:** links die Einordnungsgrafik – oben „größerer Wert“ bzw. „größere Distanz“, unten „kleinerer …“,
  dazwischen die Referenz (★) und alle richtig eingeordneten Einträge in der richtigen Reihenfolge, zwischen ihnen
  die Einfügestellen („ganz oben“, „dazwischen“, „ganz unten“). Rechts alle noch verfügbaren Antworten als
  anklickbare Felder, ohne Nummern, ohne Eingabefeld (am Handy über der Grafik). Darüber die letzte Aktion
  („Ben hat richtig eingeordnet“, „Thuy: falsch eingeordnet – scheidet aus“), auf dem Pult wer am Zug ist und die
  Namensschilder mit „am Zug“, „im Spiel“, „ausgeschieden“.
- **Bedienung:** Antwort rechts anklicken, Stelle links anklicken – die Auswahl steht gestrichelt als „noch nicht
  bestätigt“ an ihrer Stelle und lässt sich ändern –, dann „Bestätigen“ (auch Enter). Am Desktop geht auch Ziehen.
- **Abwechselnd:** Alle Spieler ordnen in dieselbe Reihenfolge ein, reihum in fester Reihenfolge. Richtig → der
  Eintrag bleibt stehen, der Nächste ist dran.
- **Fehler:** Falsch, Zeit abgelaufen (Standard 45 s je Zug) oder – ohne Zeitlimit – Verbindung des Spielers am Zug
  getrennt: Er scheidet **aus dieser Runde** aus, der falsche Eintrag wandert rot markiert an seine richtige Stelle.
  Die übrigen spielen weiter. Zu zweit entscheidet also der erste Fehler.
- **Sieger:** der letzte verbliebene Spieler. Im Duell bekommt er den Punktwert des Spiels (Spiel 3 = 3 Punkte), im
  Einzelspiel 1 Punkt (wer zuerst 3 hat, gewinnt).
- **Alle eingeordnet, noch mehrere übrig:** Verlängerung – eine neue Aufgabe für die Verbliebenen, der Nächste in der
  Reihenfolge beginnt; das wiederholt sich, bis nur einer übrig ist. Bliebe theoretisch keiner übrig, endet das Spiel
  unentschieden (keine Punkte, im Duell wird weitergespielt).
- Ausscheiden gilt nur für die laufende Runde: Im nächsten Spiel sind wieder alle dabei, und der Nächste beginnt.
- **Autoritativ:** Nur der Spieler am Zug kann einordnen; jede Bestätigung trägt die Zugnummer, veraltete oder doppelte
  Eingaben (Doppelklick, zwei Geräte), unbekannte oder schon vergebene Einträge und ungültige Stellen ändert nichts.
  Alle bekommen nach jeder Aktion denselben Zustand.

### Reihenfolge (`lib/reihenfolge.js`)
- Jedes Spiel eine zufällige Rangliste (oder die fest gewählte), gespielt wird ihre **vollständige Top 20** (einstellbar
  Top 10/15/20). Ein zufälliger Eintrag ist die Referenz, die übrigen 19 stehen zur Auswahl. Sortiert nach dem Platz
  der Liste (oben Platz 1); die Sortierdefinition steht über der Grafik. Eingeordnete Einträge zeigen ihren Wert.
- Eindeutig: Einträge mit geteiltem Platz und Werte unter 0,5 % Abstand gelten in beiden Reihenfolgen als richtig.
  Listen mit mehr als vier fast gleichen Nachbarwerten (unter 1 %, z. B. Lebenserwartung, HDI) werden nicht angeboten.
  21 Ranglisten haben eine faire Top 20.

### Luftlinie (`lib/luftlinie.js`, `lib/geo.js`, `data/cities.json`)
- Eine Referenzverbindung zwischen zwei sehr bekannten Städten und **12 Städtepaare**. Oben die größere Distanz.
- **Keine verratenden Zusatzinfos:** Während des Spiels stehen Referenz und eingeordnete Paare nur als Städtepaar da –
  keine Kilometer, keine Länder, keine Karte. Rechts stehen nur die Städtenamen. Die Entfernungen erscheinen erst in
  der Auflösung nach dem Spiel. Details zu Städten und Entfernungen: siehe „Luftlinie: Aufgaben, Städte und
  Entfernungen“ weiter unten.

## Zuordnen (Ranglisten mit vollständiger Auswahlliste, `lib/zuordnen.js`)
Für umfangreiche und schwierige Ranglisten: Man muss nichts aus dem Kopf eintippen, sondern erkennt und ordnet zu.
- Gespielt werden die ersten 10, 20 oder 30 Plätze einer Rangliste (Gleichstand an der Grenze fällt gemeinsam heraus).
- Alle sehen dieselbe Frage (die Liste mit Sortierdefinition) und dieselbe **Auswahlliste** mit allen Einträgen des
  Spielumfangs – alphabetisch, ohne Dubletten, ab 13 Einträgen mit Filterfeld, ab 31 nach Anfangsbuchstaben gruppiert.
- Je Runde werden 5 Plätze abgefragt, gemischt über die ganze Liste (z. B. Platz 3, 8, 12, 17, 20). Platz antippen,
  Eintrag wählen (am Desktop auch ziehen). Ein Eintrag liegt höchstens auf einem Platz; wählt man ihn erneut, wandert er.
- Nach jeder Runde werden die abgefragten Plätze aufgelöst. Diese Einträge stehen ab dann mit ihrem Platz in der
  Auswahlliste und sind nicht mehr wählbar – so wird die Liste von Runde zu Runde enger.
- „Fertig“ erst mit allen Plätzen belegt; Runde vorbei, wenn alle fertig sind, spätestens nach 60 Sekunden (einstellbar,
  auch ohne Zeitlimit).
- Je richtigem Platz +1. Meiste Punkte gewinnen, bei Gleichstand die kürzere Gesamtzeit, sonst Unentschieden.
- Sonderregel Gleichstand: Einträge mit demselben Platz werden in derselben Runde abgefragt („Platz 4–8“) und zählen
  in beliebiger Reihenfolge. Bei den neuen Listen teilen sich Werte unter 1 % Abstand den Platz (z. B. fünf Flughäfen
  2025). Listen mit Gleichstandsgruppen über 5 Einträgen (Meiste Nachbarstaaten) sind für „Zuordnen“ gesperrt.
- 24 Ranglisten sind spielbar, u. a. Meistbesuchte Länder, Bevölkerung, Größte Städte der EU, Ballungsräume,
  Flughäfen, BIP, Militärausgaben, CO₂, Lebenserwartung, HDI, Goldreserven, Erdöl, Erdgas, UNESCO, Achttausender.

### Luftlinie: Aufgaben, Städte und Entfernungen
- Geprüft wird sofort mit den echten, ungerundeten Entfernungen.
- **Fairness:** je Aufgabe liegen alle 13 Entfernungen mindestens 250 km bzw. 7 % auseinander (keine Entscheidungen
  über Rundungsdifferenzen); Paare ab 300 km; Referenz 1.000–9.000 km; Paare auf beiden Seiten der Referenz; jede
  Stadt höchstens zweimal je Aufgabe; etwa die Hälfte der Paare innerhalb eines Kontinents; kein Städtepaar der
  letzten 150 Paare im Raum wiederholt sich.
- **Sonderregel Gleichstand:** Entfernungen unter 10 km bzw. 0,5 % Unterschied gelten als gleich; dann zählen beide
  Reihenfolgen. Durch den Mindestabstand kommen solche Paare in einer Aufgabe gar nicht erst vor.
- **Städte:** 158 international oder regional sehr bekannte Städte (Europa 48, Asien 46, Nordamerika 20,
  Südamerika 15, Afrika 21, Ozeanien 8), kuratiert in `tools/cities-src.js`. Je Stadt ID, deutscher Name, Land,
  ISO-Code, Region und Koordinaten.
- **Koordinaten:** GeoNames (CC BY 4.0), der Ortspunkt der Stadt, den GeoNames als Stadtzentrum führt; bezogen über
  das npm-Paket all-the-cities, je Stadt mit GeoNames-ID nachvollziehbar (`node tools/build-cities.js <all-the-cities>`).
- **Entfernung:** geodätische Linie auf dem WGS84-Ellipsoid (Karney-Algorithmus, `geographiclib-geodesic`), beim
  Serverstart dynamisch aus den Koordinaten berechnet (keine gepflegte Paartabelle), immer in fester ID-Reihenfolge –
  vertauschte Paare ergeben exakt denselben Wert. Anzeige auf ganze Kilometer gerundet, Prüfung ungerundet. Keine
  Flughafen-, Straßen- oder Reisedistanzen.

## Begrenzte und offene Listen
Seit v8.1 werden in „Weißt du sie alle?“ immer **alle** Einträge gesucht: Mengenlisten bis 70 Einträge sind
begrenzt (z. B. Afrika mit 54), größere Mengen (alle 194 Hauptstädte, Meereszugang, Flaggenfarben, über 10 Mio.
Einwohner) sind dafür zu groß und werden nicht mehr angeboten. Jede Liste hat mindestens 10 Einträge, damit bei
bis zu 8 Spielern jeder drankommt. Bisherige Regel (`playable()` in `server.js`):
- **Begrenzt** (`fixed`): alle Ranglisten und alle Listen mit bis zu 50 Einträgen. Sie werden immer
  vollständig gespielt – die NATO hat 32 Mitglieder, egal welche Rundengröße eingestellt ist. Lange
  Ranglisten haben einen festen Spielumfang `top` (z. B. Fläche Top 30, Bevölkerung Top 50, Küstenlinie
  Top 20); gespielt werden alle Plätze bis dahin, die Daten bleiben vollständig. Die Partie endet erst, wenn alle Einträge gefunden sind, oder nach den normalen
  Regeln, wenn die Leben aufgebraucht sind.
- **Offen**: große Mengen wie alle 194 Hauptstädte, Staaten mit Meereszugang oder Afrika (54). Hier gilt
  die Rundengröße (10, 15, 20, 30, 50 oder alle); jeder passende Eintrag zählt, bis N genannt sind.
Eigene Listen können `"fixed": true/false` selbst setzen.

## Punkte nach Schwierigkeit (`lib/points.js`)
Seit v8.2 werden die Punkte je Eintrag (1–3 nach Bekanntheit) nur noch in der Listenansicht als Hinweis gezeigt:
„Weißt du sie alle?“ wertet nach Zeit, „Reihenfolge“ ist ein abwechselndes Einordnungsspiel ohne Punkte je Eintrag.
- **Ranglisten:** Die Platzierung bestimmt die Schwierigkeit (Platz 1 leicht, letzter Platz schwer). Gibt es
  eine Bekanntheit (Staaten, Hauptstädte, US-Staaten), zählt sie zu 30 % mit.
- **Mengenlisten:** Bekanntheit innerhalb der Liste (Einwohner, Fläche, Wirtschaftsleistung). Jede Liste wird
  gedrittelt: 1, 2 oder 3 Punkte. Grunddaten: `data/states.json`.

## Sieger eines Spiels
**Weißt du sie alle?:** keine Punkte. Gewinner ist, wer die kürzere durchschnittliche Antwortzeit je richtiger Antwort hat
(Zeit vom Zugbeginn bis zur richtigen Antwort, gemessen und berechnet auf dem Server; Fehlantworten zählen nicht
mit). Wer keine richtige Antwort hat, liegt dahinter; exakt gleiche Zeit = Unentschieden. Das Spiel endet, wenn die
Liste voll ist oder jemand alle Leben (Standard 3, einstellbar) verloren hat (die Runde wird zu Ende gespielt).

Im Duell bekommt der Sieger eines Spiels (in allen Modi) den Punktwert des Spiels; bei Unentschieden niemand
(siehe „Duell-Wertung“).

## Listenansicht
Am Desktop (ab 900 px) verteilt sich die Liste automatisch auf mehrere Spalten (`fitBoard()` in
`public/index.html`), sodass sie ohne vertikales Scrollen sichtbar ist, wenn der Bildschirm es hergibt:
- Die Spaltenbreite richtet sich nach dem längsten Eintrag (Name, Wert, Punkte, Avatar) – nichts wird
  abgeschnitten. Zweitnamen („Sucre, auch: La Paz“) stehen klein unter dem Namen.
- Stufen: normal → kompakt → sehr kompakt (Einheit wandert in die Überschrift „Werte in …“) → zweizeilig
  (Wert unter dem Namen). Gewählt wird die erste Stufe, bei der alles in die Bildschirmhöhe passt.
- Passt es auch zweizeilig nicht (z. B. alle 194 Hauptstädte), wird die platzsparendste Variante mit so
  vielen Spalten wie möglich genommen.
- Offene Listen über 60 Einträge fassen leere Plätze zu „noch N offen“ zusammen.
- Am Handy bleibt es bei einer Spalte; die Seite passt sich beim Ändern der Fenstergröße neu an.

## Antworterkennung (für alle Listen und Modi identisch)
- Groß-/Kleinschreibung, Umlaute (ä = ae), ß, Akzente, Leerzeichen und Bindestriche spielen keine Rolle.
- Artikel („die Schweiz“, „The Bahamas“), Saint/Sankt/St. und „&“/and/und werden vereinheitlicht.
- Deutsche, englische und offizielle Namen sowie Kurzformen (UK, USA, VAE, Holland, Tschechei, Burma …).
  „England“, „Großbritannien“ und „UK“ gelten für das Vereinigte Königreich; in der WM-Liste sind England
  und Schottland eigene Teams.
- Tippfehler (Damerau-Levenshtein auf Schreib- und Lautform, z. B. c/k, ph/f, y/i, Doppelbuchstaben):
  bis 4 Buchstaben exakt (Lautgleichheit erlaubt), 5–7 Buchstaben 1 Fehler, 8–12 zwei, ab 13 drei.
- Schutz vor Verwechslungen: Ein anderer realer Ort zählt nie („Niger“ ≠ „Nigeria“). Ein Tippfehler wird
  nur angenommen, wenn genau ein Eintrag am nächsten liegt und kein anderer bekannter Ort genauso nah ist
  („Ankra“ wird abgelehnt, weil es zwischen Ankara und Accra liegt). Mehrdeutiges („Kongo“) gilt nicht.
- Testumfang (`test/match.test.js`): 205 Handfälle, alle 8.443 Aliase, 27.653 erzeugte Tippfehler
  (99 % erkannt, 0 falsch zugeordnet), 61.628 fremde Orte (keiner akzeptiert), 5.884 Prüfungen auf
  gleiche Bewertung derselben Eingabe in allen Listen. Tippfehler konkurrieren nur mit Orten derselben Art
  („Schwiez“ ist die Schweiz, auch wenn es den Kanton Schwyz gibt).

## Datenprüfung
Alle Listen wurden im November 2026 gegen unabhängige Quellen geprüft. Ergebnis und Korrekturen:
- **Fläche**: auf UN Demographic Yearbook 2022 umgestellt (vorher Länderdatensatz mit Abweichungen,
  z. B. China 9,71 statt 9,60 Mio. km²).
- **Englisch als Amtssprache**: 67 Staaten statt 59 (de jure + de facto laut Wikipedia-Liste).
- **Französisch als Amtssprache**: 26 statt 31 (Mali und Niger haben Französisch abgeschafft).
- **US-Bundesstaaten**: exakte Werte; vorher erzeugte die Rundung falsche Gleichstände
  (Nebraska/South Dakota, Oklahoma/Missouri u. a.).
- **Inseln**: exakte Flächen (z. B. Sulawesi 180.681 statt 175.000 km²), Reihenfolge unverändert.
- **Hauptstädte**: Sonderfälle einzeln geprüft (Jakarta bleibt laut Verfassungsgericht Mai 2026,
  Äquatorialguinea: Ciudad de la Paz, Eswatini: Mbabane/Lobamba).
- **Bestätigt ohne Änderung**: Binnenstaaten (44), Linksverkehr (54, zwei Quellen), Nachbarstaaten
  (bei gleicher Definition identisch mit WorldAtlas), Euro (21 + 5), NATO (32), Monarchien (43),
  Mittelmeer (21), WM 2026 (48, zwei Quellen), SIPRI (Plätze 1–15 aus dem Original), UNESCO (zwei Quellen).
- **Teilweise geprüft**: BIP – Werte aus dem IMF-Ausblick Okt. 2025; die neuere Ausgabe Okt. 2026
  bestätigt die Spitze, ihre vollständige Tabelle war nicht abrufbar.
Jede Liste trägt Definition, Quelle, Stand und Prüfstatus; im Spiel unter „Quelle und Definition“.

## Enthaltene Listen

Stand v8.1: 86 Listen in lists.json (dazu eine eigene Beispielliste), davon 25 Ranglisten. Neu in v8.1: Größte Städte der EU (Stadtgebiet), Verkehrsreichste
Flughäfen 2025, Nachbarstaaten Chinas, Russlands und Brasiliens, Staaten an Nord- oder Ostsee, Staaten am Schwarzen oder
Kaspischen Meer; „Größte Städte der Welt“ heißt jetzt „Größte Ballungsräume der Welt“ (UN-Definition = Ballungsraum,
keine Stadtgrenzen), „Meistbesuchte Länder“ nennt die Kennzahl im Titel (Touristenankünfte 2024). Neu gebaut mit
`node tools/build-lists-3.js` (nach build-lists.js und build-lists-2.js). Die folgende Übersicht stammt aus v7: Dazu die beiden Flaggen-Duelle mit allen 194 Staaten.

### Leicht

| Liste | Art | Einträge | Globus | Stand | Prüfung | Quelle |
|---|---|---|---|---|---|---|
| Staaten Europas | fest | 45 | nein – Die gesuchten Staaten liegen geschlossen in einer Region (94 % der Nachbarn gehören dazu) – wer die Region kennt, kann einfach alles anklicken. | 2024 | geprüft: Zuordnung nach UN-Geoschema; Anzahl (44 UN-Mitglieder + Vatikanstadt) abgeglichen | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Staaten Afrikas | offen | 54 | nein – Die gesuchten Staaten liegen geschlossen in einer Region (95 % der Nachbarn gehören dazu) – wer die Region kennt, kann einfach alles anklicken. | 2024 | geprüft: 54 UN-Mitglieder, Westsahara ausgeschlossen | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Staaten Nordamerikas (inkl. Mittelamerika & Karibik) | fest | 23 | nein – Die gesuchten Staaten liegen geschlossen in einer Region (97 % der Nachbarn gehören dazu) – wer die Region kennt, kann einfach alles anklicken. | 2024 | geprüft: 23 souveräne Staaten | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Staaten Südamerikas | fest | 12 | nein – Die gesuchten Staaten liegen geschlossen in einer Region (86 % der Nachbarn gehören dazu) – wer die Region kennt, kann einfach alles anklicken. | 2024 | geprüft: 12 souveräne Staaten | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Hauptstädte der Welt | offen | 194 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2024 | geprüft: Datensatz plus Einzelprüfung der Sonderfälle; Jakarta laut Verfassungsgericht (Mai 2026) weiter Hauptstadt | mledoze/countries (Länderdatensatz, UN-Geoschema); strittige Fälle einzeln geprüft (u. a. Indonesien, Äquatorialguinea, Eswatini, Bolivien) |
| Hauptstädte Europas | fest | 45 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2024 | geprüft: wie „Hauptstädte der Welt“ | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Staaten mit Meereszugang | offen | 150 | nein – Ob ein Staat am Meer liegt, ist auf dem Globus direkt zu sehen. | 2024 | geprüft: Gegenstück zur geprüften Binnenstaaten-Liste | abgeleitet: alle Staaten ohne die 44 Binnenstaaten |
| Inselstaaten (Staaten ohne Landgrenze) | fest | 38 | nein – Inselstaaten sind auf dem Globus direkt zu erkennen. | 2024 | geprüft: Grenzdaten mit WorldAtlas abgeglichen | mledoze/countries (Länderdatensatz, UN-Geoschema) (Grenzdaten) |
| Staaten mit dem Euro | fest | 26 | ja | 2024 | geprüft: 21 Euroländer + Andorra, Monaco, San Marino, Vatikanstadt, Montenegro | Europäische Zentralbank / EU (Bulgarien seit 1.1.2026); Währungsabkommen der Kleinstaaten |
| Staaten mit Englisch als Amtssprache | offen | 67 | nein – Mit 67 Einträgen wäre das Anklicken zu mühsam (höchstens 50). | 2024 | geprüft: ersetzt den bisherigen Datensatz (59 Staaten) | Wikipedia: List of countries and territories where English is an official language (53 de jure, 14 de facto) |
| Staaten mit Französisch als Amtssprache | fest | 26 | ja | 2024 | geprüft: Mali und Niger nach Abschaffung von Französisch entfernt | Wikipedia: List of countries and territories where French is an official language (26) |
| Größte Staaten der Welt (Fläche) | Rangliste | 30 | nein – Die Größe der Staaten ist auf dem Globus direkt zu sehen. | 2024 | geprüft: Werte aus UN Demographic Yearbook 2022 | UN Statistics Division, Demographic Yearbook 2022 (Gesamtfläche), via Wikipedia |
| Kleinste Staaten der Welt | Rangliste | 20 | nein – Die Größe der Staaten ist auf dem Globus direkt zu sehen. | 2024 | geprüft: Werte aus UN Demographic Yearbook 2022 | UN Statistics Division, Demographic Yearbook 2022 (Gesamtfläche), via Wikipedia |
| Bevölkerungsreichste Staaten (Top 50) | Rangliste | 50 | ja | 2024 | geprüft: offizielle UN-Bevölkerungsschätzung (World Population Prospects 2024) | UN World Population Prospects 2024 (Stand 2024), via Our World in Data |
| Staaten mit mehr als 10 Mio. Einwohnern | offen | 94 | nein – Mit 94 Einträgen wäre das Anklicken zu mühsam (höchstens 50). | 2024 | geprüft: offizielle UN-Bevölkerungsschätzung (World Population Prospects 2024) | UN World Population Prospects 2024 (Stand 2024), via Our World in Data |
| Staaten mit weniger als 1 Mio. Einwohnern | fest | 38 | nein – 84 % der Einträge sind Kleinststaaten unter 20.000 km² – auf dem Globus zu ungenau. | 2024 | geprüft: offizielle UN-Bevölkerungsschätzung (World Population Prospects 2024) | UN World Population Prospects 2024 (Stand 2024), via Our World in Data |
| Staaten mit Monarchie | fest | 43 | ja | 2026 | geprüft: 43 Staaten laut Wikipedia, Stand 2026 | Wikipedia: List of current monarchies (Stand 2026) |
| Staaten mit Linksverkehr | offen | 54 | nein – Mit 54 Einträgen wäre das Anklicken zu mühsam (höchstens 50). | 2026 | geprüft: ADAC und Wikipedia deckungsgleich (54) | ADAC: Länder mit Linksverkehr; abgeglichen mit Wikipedia: Left- and right-hand traffic (beide 54 Staaten) |
| Größte Inseln der Welt | Rangliste | 20 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2026 | geprüft: Flächen aktualisiert, Reihenfolge unverändert | Wikipedia: List of islands by area (Stand März 2026) |
| EU-Mitgliedstaaten | fest | 27 | ja | 2026 | geprüft: 27 Mitglieder seit dem Austritt des Vereinigten Königreichs 2020 | Europäische Union (europa.eu), Stand 2026 |
| Staaten mit „S“ | fest | 28 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Staaten mit „B“ | fest | 17 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Staaten mit „A“ | fest | 13 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Fußball-Weltmeister (Männer oder Frauen) | fest | 11 | nein – Nicht alle Einträge lassen sich auf dem Globus eindeutig als Staat auswählen. | 2026 | geprüft: Männer bis 2026, Frauen bis 2023 | FIFA-Titelliste; WM 2026 laut ORF (Spanien–Argentinien 1:0 n. V.) |
| Staaten mit Rot in der Flagge | offen | 152 | nein – Mit 152 Einträgen wäre das Anklicken zu mühsam (höchstens 50). | 2026 | geprüft: zwei SVG-Sätze verglichen, Grenzfälle dokumentiert: Mexiko (Gelb im Adler), Slowenien (drei goldene Sterne), Äquatorialguinea (sechs goldene Sterne), Kroatien (goldene Leoparden im Wappen), Moldau (grüner Olivenzweig), Armenien (Aprikose = Orange), Marshallinseln (Orange) | Rasterung der Flaggen aus zwei unabhängigen SVG-Sätzen (flag-icons; country-flags nach Wikimedia Commons), Abweichungen einzeln geprüft (u. a. FOTW, Wikipedia) |
| Staaten mit Blau in der Flagge | offen | 99 | nein – Mit 99 Einträgen wäre das Anklicken zu mühsam (höchstens 50). | 2026 | geprüft: zwei SVG-Sätze verglichen, Grenzfälle dokumentiert: Mexiko (Gelb im Adler), Slowenien (drei goldene Sterne), Äquatorialguinea (sechs goldene Sterne), Kroatien (goldene Leoparden im Wappen), Moldau (grüner Olivenzweig), Armenien (Aprikose = Orange), Marshallinseln (Orange) | Rasterung der Flaggen aus zwei unabhängigen SVG-Sätzen (flag-icons; country-flags nach Wikimedia Commons), Abweichungen einzeln geprüft (u. a. FOTW, Wikipedia) |
| Deutsche Bundesländer | fest | 16 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2026 | eigene Liste: nicht vom Spiel geprüft | Grundgesetz (Präambel) / Bundesrat |

### Mittel

| Liste | Art | Einträge | Globus | Stand | Prüfung | Quelle |
|---|---|---|---|---|---|---|
| Staaten Asiens | fest | 46 | nein – Die gesuchten Staaten liegen geschlossen in einer Region (92 % der Nachbarn gehören dazu) – wer die Region kennt, kann einfach alles anklicken. | 2024 | geprüft: Zuordnung nach UN-Geoschema | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Staaten Ozeaniens | fest | 14 | nein – Die gesuchten Staaten liegen geschlossen in einer Region (89 % der Nachbarn gehören dazu) – wer die Region kennt, kann einfach alles anklicken. | 2024 | geprüft: 14 souveräne Staaten | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Binnenstaaten | fest | 44 | nein – Ob ein Staat am Meer liegt, ist auf dem Globus direkt zu sehen. | 2024 | geprüft: mit Länderdatensatz deckungsgleich | Wikipedia: Landlocked country (44 souveräne Staaten) |
| Staaten mit 5 bis 10 Mio. Einwohnern | fest | 30 | ja | 2024 | geprüft: offizielle UN-Bevölkerungsschätzung (World Population Prospects 2024) | UN World Population Prospects 2024 (Stand 2024), via Our World in Data |
| Höchste Bevölkerungsdichte | Rangliste | 20 | nein – 60 % der Einträge sind Kleinststaaten unter 20.000 km² – auf dem Globus zu ungenau. | 2024 | geprüft: berechnet aus geprüfter Bevölkerung und UN-Fläche | UN World Population Prospects 2024 (Stand 2024), via Our World in Data; Fläche: UN Statistics Division, Demographic Yearbook 2022 (Gesamtfläche), via Wikipedia |
| NATO-Mitgliedstaaten | fest | 32 | ja | 2026 | geprüft: 32 Mitglieder, zwei Quellen | NATO (nato.int), Mitgliederliste; abgeglichen mit vajiramandravi.com |
| Mittelmeer-Anrainerstaaten | fest | 21 | nein – Die Lage am Mittelmeer ist auf dem Globus direkt zu sehen. | 2026 | geprüft: 21 Staaten | Gängige Abgrenzung (Mittelmeer inkl. Adria, Ägäis, Ionisches und Tyrrhenisches Meer); abgeglichen mit Wikipedia: List of Mediterranean countries |
| Teilnehmer der Fußball-WM 2026 | fest | 48 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2026 | geprüft: zwei Quellen, identisch | goal.com (1. April 2026) und mappr.co, beide 48 Teams mit identischer Verbandszuordnung |
| Höchste Militärausgaben | Rangliste | 20 | ja | 2025 | geprüft: Plätze 1–15 aus dem SIPRI-Original | SIPRI Fact Sheet „Trends in World Military Expenditure, 2025“ (April 2026; Plätze 1–15 direkt aus dem Faktenblatt, 16–20 aus der SIPRI-Datenbank via Wikipedia) |
| Größte Volkswirtschaften (BIP nominal) | Rangliste | 20 | ja | 2026 | teilweise: Werte aus IMF Okt. 2025; die neuere Ausgabe Okt. 2026 bestätigt die Spitze, die übrigen Plätze sind nicht einzeln abgeglichen | IMF World Economic Outlook, Oktober 2025 (Schätzung für 2026), via Wikipedia; Plätze 1–4 und Indiens Platz durch IMF-Ausblick Oktober 2026 bestätigt |
| Meiste UNESCO-Welterbestätten | Rangliste | 21 | ja | 2026 | geprüft: zwei unabhängige Quellen identisch | UNESCO-Welterbeliste nach der 48. Sitzung (Juli 2026); via statranker.org, abgeglichen mit businesstoday.in |
| Die Achttausender | Rangliste | 14 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2020 | geprüft: Standardliste der 14 Achttausender | Allgemein anerkannte Liste der 14 Achttausender (Höhen nach gängigen Vermessungen, Everest 2020) |
| Größte US-Bundesstaaten (Fläche) | Rangliste | 40 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2010 | geprüft: exakte Werte; frühere Rundung hatte falsche Gleichstände erzeugt | U.S. Census Bureau (Gesamtfläche inkl. Wasser), via Wikipedia: List of U.S. states and territories by area |
| G20-Staaten | fest | 19 | ja | 2026 | geprüft: 19 Staaten | G20 (g20.org); Mitglieder seit Gründung 1999 unverändert, dazu EU (seit 1999) und Afrikanische Union (seit 2023) |
| Schengen-Staaten | fest | 29 | ja | 2026 | geprüft: 29 Staaten: 25 EU-Staaten plus Island, Liechtenstein, Norwegen, Schweiz | geographyworlds.com (Juni 2026); Bulgarien und Rumänien seit 1.1.2025 vollständig |
| Staaten am Äquator | fest | 11 | nein – Der Verlauf des Äquators ist auf dem Globus direkt zu sehen. | 2026 | geprüft: 11 Staaten mit Landgebiet | vajiramandravi.com, abgeglichen mit Wikipedia: Equator |
| Hauptstädte Afrikas | offen | 54 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2024 | geprüft: wie „Hauptstädte der Welt“ | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Hauptstädte Asiens | fest | 46 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2024 | geprüft: wie „Hauptstädte der Welt“ | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Hauptstädte Amerikas | fest | 35 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2024 | geprüft: wie „Hauptstädte der Welt“ | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Staaten mit „M“ | fest | 18 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Staaten mit „K“ | fest | 14 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Staaten mit „T“ | fest | 12 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Staaten mit „N“ | fest | 11 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Staaten mit „G“ | fest | 10 | nein – Der Globus zeigt die Ländernamen an – die Anfangsbuchstaben wären damit verraten. | 2026 | geprüft: aus der Staatenliste des Spiels gezählt | Deutsche Kurzformen der Staatennamen, wie sie im Spiel angezeigt werden |
| Alle 50 US-Bundesstaaten | fest | 50 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2026 | geprüft: vollständige Liste der 50 Bundesstaaten | U.S. Census Bureau; Hauptstädte abgeglichen mit Ballotpedia |
| Schweizer Kantone | fest | 26 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2026 | geprüft: alle 26 Kantone laut Verfassung | Bundesverfassung der Schweizerischen Eidgenossenschaft, Art. 1 |
| Gastgeber der Fußball-WM (Männer) | fest | 19 | nein – Nicht alle Einträge lassen sich auf dem Globus eindeutig als Staat auswählen. | 2026 | geprüft: 19 Gastgeberländer | FIFA, Turniere 1930–2026 |
| Gastgeber der Olympischen Sommerspiele | fest | 19 | ja | 2024 | geprüft: 19 Länder | IOC, Sommerspiele 1896–2024 |
| Staaten mit Grün in der Flagge | offen | 90 | nein – Mit 90 Einträgen wäre das Anklicken zu mühsam (höchstens 50). | 2026 | geprüft: zwei SVG-Sätze verglichen, Grenzfälle dokumentiert: Mexiko (Gelb im Adler), Slowenien (drei goldene Sterne), Äquatorialguinea (sechs goldene Sterne), Kroatien (goldene Leoparden im Wappen), Moldau (grüner Olivenzweig), Armenien (Aprikose = Orange), Marshallinseln (Orange) | Rasterung der Flaggen aus zwei unabhängigen SVG-Sätzen (flag-icons; country-flags nach Wikimedia Commons), Abweichungen einzeln geprüft (u. a. FOTW, Wikipedia) |
| Staaten mit Gelb in der Flagge | offen | 95 | nein – Mit 95 Einträgen wäre das Anklicken zu mühsam (höchstens 50). | 2026 | geprüft: zwei SVG-Sätze verglichen, Grenzfälle dokumentiert: Mexiko (Gelb im Adler), Slowenien (drei goldene Sterne), Äquatorialguinea (sechs goldene Sterne), Kroatien (goldene Leoparden im Wappen), Moldau (grüner Olivenzweig), Armenien (Aprikose = Orange), Marshallinseln (Orange) | Rasterung der Flaggen aus zwei unabhängigen SVG-Sätzen (flag-icons; country-flags nach Wikimedia Commons), Abweichungen einzeln geprüft (u. a. FOTW, Wikipedia) |
| Flaggen aus genau zwei Farben | fest | 41 | ja | 2026 | geprüft: zwei SVG-Sätze verglichen; Wappenflaggen einzeln entschieden | Rasterung der Flaggen aus zwei unabhängigen SVG-Sätzen (flag-icons; country-flags nach Wikimedia Commons), Abweichungen einzeln geprüft (u. a. FOTW, Wikipedia) |
| Staaten am Atlantik | offen | 65 | nein – An welchem Ozean ein Staat liegt, ist auf dem Globus direkt zu sehen. | 2026 | geprüft: Zuordnung je Staat dokumentiert, Grenzfälle in der Definition | IHO-Publikation S-23 „Limits of Oceans and Seas“; Zuordnung je Staat in tools/sources2.js |
| Staaten am Pazifik | fest | 41 | nein – An welchem Ozean ein Staat liegt, ist auf dem Globus direkt zu sehen. | 2026 | geprüft: Zuordnung je Staat dokumentiert, Grenzfälle in der Definition | IHO-Publikation S-23 „Limits of Oceans and Seas“; Zuordnung je Staat in tools/sources2.js |
| Staaten am Indischen Ozean | fest | 26 | nein – An welchem Ozean ein Staat liegt, ist auf dem Globus direkt zu sehen. | 2026 | geprüft: Zuordnung je Staat dokumentiert, Grenzfälle in der Definition | IHO-Publikation S-23 „Limits of Oceans and Seas“; Zuordnung je Staat in tools/sources2.js |
| Meistbesuchte Länder | Rangliste | 20 | ja | 2024 | geprüft: drei Sekundärquellen mit UN-Tourism-Daten übereinstimmend | UN Tourism: International Tourism Highlights 2025 und UN Tourism Data Dashboard (über Wikipedia, tripletrad.com und worldpopulationreview.com übereinstimmend) |
| Größte Städte der Welt | Rangliste | 50 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2025 | geprüft: UN-Tabelle; Plätze 1–10 mit NBC News abgeglichen | UN DESA: World Urbanization Prospects 2025 (Tabelle der 100 größten Städte, über Stadt São Paulo/SMUL); Spitzenwerte mit NBC News abgeglichen |

### Schwer

| Liste | Art | Einträge | Globus | Stand | Prüfung | Quelle |
|---|---|---|---|---|---|---|
| Staaten Afrikas nach Fläche | Rangliste | 54 | nein – Die Größe der Staaten ist auf dem Globus direkt zu sehen. | 2024 | geprüft: Werte aus UN Demographic Yearbook 2022 | UN Statistics Division, Demographic Yearbook 2022 (Gesamtfläche), via Wikipedia |
| Meiste Nachbarstaaten (mind. 6) | Rangliste | 34 | nein – Die Grenzen lassen sich auf dem Globus direkt abzählen. | 2024 | geprüft: alle Werte stimmen bei gleicher Definition überein | mledoze/countries (Länderdatensatz, UN-Geoschema); abgeglichen mit WorldAtlas (CIA World Factbook) |
| Größte CO₂-Emittenten | Rangliste | 20 | ja | 2024 | geprüft: wissenschaftliche Primärdaten des Global Carbon Project | Global Carbon Budget 2025 (Jahr 2024) via Our World in Data |
| Höchste CO₂-Emissionen pro Kopf | Rangliste | 20 | ja | 2024 | geprüft: wissenschaftliche Primärdaten des Global Carbon Project | Global Carbon Budget 2025 (Jahr 2024) via Our World in Data |
| Nachfolgestaaten der Sowjetunion | fest | 15 | ja | 1991 | geprüft: die 15 Unionsrepubliken | Allgemein anerkannt: die 15 Unionsrepubliken der UdSSR |
| OPEC-Mitglieder | fest | 11 | ja | 2026 | geprüft: 11 Mitglieder; VAE zum 1. Mai 2026 ausgetreten | OPEC-Mitgliederliste; Austritt der VAE zum 1. Mai 2026 laut AP/ABC News, PBS und Enerdata |
| Hauptstädte Ozeaniens | fest | 14 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2024 | geprüft: wie „Hauptstädte der Welt“ | mledoze/countries (Länderdatensatz, UN-Geoschema) |
| Hauptstädte der US-Bundesstaaten | fest | 50 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2026 | geprüft: alle 50 mit Ballotpedia abgeglichen | Ballotpedia: List of capitals in the United States |
| Staaten mit Vulkanausbrüchen seit 1900 | fest | 48 | ja | 2018 | geprüft: aus den GVP-Rohdaten ausgewertet; Datenstand Mai 2018 | Smithsonian Institution, Global Volcanism Program: Volcanoes of the World 4.6.7 (Mai 2018), bestätigte Ausbrüche – über den Datensatz des Pakets pyvolcans (British Geological Survey) |
| Höchste Lebenserwartung | Rangliste | 20 | ja | 2026 | geprüft: zwei Auswertungen der UN-Daten übereinstimmend | UN World Population Prospects 2024 (über statisticstimes.com und georank.org übereinstimmend) |
| Höchster Index der menschlichen Entwicklung (HDI) | Rangliste | 20 | ja | 2023 | geprüft: direkt aus dem Statistikanhang des UNDP | UNDP Human Development Report 2025, Statistical Annex (HDI Trends Table) |
| Längste Küstenlinien | Rangliste | 20 | nein – Die Länge der Küsten ist auf dem Globus direkt abzuschätzen. | 2025 | geprüft: Rohdaten der letzten Factbook-Ausgabe | CIA World Factbook, letzte Ausgabe vor der Einstellung im Februar 2026 (über factbook.json) |
| Meiste Flughäfen | Rangliste | 20 | ja | 2025 | geprüft: Rohdaten der letzten Factbook-Ausgabe | CIA World Factbook, letzte Ausgabe vor der Einstellung im Februar 2026 (über factbook.json) |
| Höchste Goldreserven | Rangliste | 20 | ja | 2026 | teilweise: WGC-Tabelle über Wikipedia; Spitzenwerte mit BullionVault (IFS, Ende 2025) abgeglichen | World Gold Council: World Official Gold Holdings (IWF-Statistik IFS), Stand 5. Mai 2026 – die WGC-Seite war nicht direkt abrufbar, Werte über Wikipedia mit Quellenangabe WGC |
| Größte Erdölreserven | Rangliste | 20 | ja | 2021 | geprüft: eine Quelle (EIA) für alle Werte | U.S. Energy Information Administration (Oil & Gas Journal), Schätzung zum 1.1.2021 – über die letzte Ausgabe des CIA World Factbook |
| Größte Erdgasreserven | Rangliste | 20 | ja | 2021 | geprüft: eine Quelle (EIA) für alle Werte | U.S. Energy Information Administration (Oil & Gas Journal), Schätzung zum 1.1.2021 – über die letzte Ausgabe des CIA World Factbook |
| Champions-League-Finalisten (Vereine) | fest | 42 | nein – Gesucht sind nicht nur Staaten (z. B. Städte, Berge, Inseln oder Regionen) – auf dem Globus nicht eindeutig auswählbar. | 2026 | geprüft: alle 42 Vereine mit Wikipedia-Tabelle abgeglichen | UEFA-Finalarchiv; Liste der Finals bei Wikipedia (Stand nach dem Finale 2026: Paris Saint-Germain – FC Arsenal, PSG im Elfmeterschießen) |

## Erweiterung November 2026: Definitionen und Datenwege
- **Ranglisten** (Touristenankünfte, Lebenserwartung, HDI, Küstenlinien, Flughäfen, Gold, Erdöl, Erdgas):
  Rohdaten in `tools/sources2.js`, Liste und Definition in `tools/build-lists-2.js`. Küstenlinien, Flughäfen,
  Erdöl und Erdgas stammen aus der letzten Ausgabe des CIA World Factbook (eingestellt im Februar 2026,
  gespiegelt in factbook.json); Öl und Gas sind dort EIA-Werte zum 1.1.2021. Gold: World Gold Council, Mai
  2026 (WGC-Seite nicht direkt erreichbar, Tabelle über Wikipedia, Spitze mit BullionVault abgeglichen →
  „teilweise geprüft“).
- **Flaggenfarben** (Rot, Blau, Grün, Gelb, zwei Farben): Die Flaggen zweier unabhängiger SVG-Sätze wurden
  gerastert und die Farbflächen gezählt; eine Farbe zählt ab etwa 0,15 % der Fläche in beiden Sätzen. Es gilt
  die Bürgerflagge, wo es daneben eine Staatsflagge mit Wappen gibt (deshalb sind Österreich, Polen, Spanien
  und Peru zweifarbig bzw. ohne Wappenfarben). Grenzfälle stehen in der Listenbeschreibung. Jeder Staat
  bekommt außerdem einen Hinweis „Die Flagge enthält …“ (nie in der gefragten Farbliste, nie in der
  Zwei-Farben-Liste).
- **Ozean-Anrainer**: Randmeere nach IHO zählen, Binnenmeere hinter einer Meerenge (Mittelmeer, Schwarzes
  Meer, Ostsee, Rotes Meer, Persischer Golf) nicht; Zuordnung je Staat in `tools/sources2.js`.
- **Vulkane**: bestätigte Ausbrüche seit 1900 aus den Rohdaten des Smithsonian Global Volcanism Program
  (VOTW 4.6.7, Mai 2018); Grenzvulkane zählen für beide Staaten, britische Überseegebiete nicht.
- **Größte Städte**: UN World Urbanization Prospects 2025, Stadt = zusammenhängende dichte Agglomeration.
- **Champions-League-Finalisten**: 42 Vereine 1956–2026; Punkte nach Zahl der Endspiele.
- Nicht umgesetzt: **BMI** und **längste Flüsse** – keine einzelne, vollständig abrufbare Quelle erreichbar.

## Bewusst nicht aufgenommen
Historische Reiche, Mieten, Lebensqualität und Listen ohne verlässliche, einheitliche Primärquelle.

## Eigene Listen
`data/custom-lists.json` wird beim Start geladen (Beispiel: Deutsche Bundesländer). Felder: `id`, `n`,
`d` (0/1/2), `cat`, `type` ("set"/"rank"), `fixed` (optional), `map` (optional), `u`, `src`, `y`, `desc`,
`items` mit `name`, `al` (Aliase), bei Ranglisten `v`, optional `pt` (1–3) und für
den Kartenmodus `key` (ISO-3166-Alpha-3, z. B. "DEU"). `map: true` greift nur, wenn jeder Eintrag einen
solchen `key` hat; ob die Liste dann wirklich auf den Globus darf, prüft `lib/mapfit.js`. Fehlerhafte Listen werden
mit Meldung übersprungen.

## Datensatz neu bauen (optional)
    curl -LO https://raw.githubusercontent.com/mledoze/countries/master/countries.json
    curl -LO https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv
    node tools/build-lists.js countries.json owid-co2-data.csv
    npm install --no-save world-atlas d3-geo d3-array topojson-client
    node tools/build-map.js countries.json node_modules     # Globusdaten nach public/vendor
    node tools/build-states.js countries.json owid-co2-data.csv   # data/states.json (Karte, Punkte)
    node tools/build-lists-2.js                                 # Erweiterung Nov. 2026 (tools/sources2.js); speichert keine Hinweise mehr
Geprüfte Rohdaten (UN-Flächen, Sprachen, Linksverkehr, Mitgliedschaften, Fakten) stehen in
`tools/sources.js`, handrecherchierte Listen in `tools/manual.js`. Der Build bricht ab, wenn Quellen
sich widersprechen oder ein Name nicht eindeutig zuzuordnen ist.

## Aufbau und Datenstrukturen
- `server.js` – HTTP + WebSocket, Räume, Lobby, Abstimmung, Glücksrad, Modus-Kachel, Ablauf zwischen den Runden,
  „Weißt du sie alle?“, Wiederverbinden (Token). Jeder Spieler bekommt seinen eigenen Zustand
  `{t:'st', ph, S, P, g, f, c, k, e, …}`: `P` = Spielstand (`lib/wertung.js`), `g` = Listen-Spiel (mit `wrong` = Feed der
  falschen Antworten und `ev` = letztes Ereignis), `f` = Flaggen, `c` = Länder raten/Umrisse, `k` = Zuordnen,
  `e` = Reihenfolge/Luftlinie, `N` = Zwischenstand („Weiter“), `lg` = letztes Spiel. Phasen: `lobby`, `vote`, `rules`,
  `wheel`, `draw`/`game`, `flag`, `guess`, `rank`, `reihe`, `result`, `ende`. Kein Spielverlauf.
- `lib/wertung.js` – Spielverwaltung und Punktesystem: `create(ids, {start})` → `{typ, order, pts, turn, round, cur,
  last, over, win}`; `active()` (wer ist dran), `nextOf()` (wer bekommt den Punkt bei einem Fehler), `open()`/`close()`
  (Runde eröffnen/abschließen, je Runde höchstens ein Punkt, nach dem Ende nichts mehr), `cancel()`, `rematch()`.
- `lib/einordnen.js` – Rundenablauf für Reihenfolge und Luftlinie: Zustand `r.E = {active, all, pool, chain, placed,
  ok, ph:'play'|'reveal', res}`, Nachrichten `eput` ({item, pos}), `eready`; meldet das Ergebnis an `lib/wertung.js`.
- `lib/reihenfolge.js` (Aufgaben aus Ranglisten), `lib/luftlinie.js` (Aufgaben aus Städtepaaren).
- `lib/flaggame.js` – beide Flaggen-Modi: Zustand `r.F = {kind, pts, last, cur, …}`, Nachrichten `buzz`, `fans`
  (Antwort), `assign` ({slot, key}, jeder Staat der Karte), `skip`, `ready`; Flaggenbilder unter `/flag/<kennung>`.
- `lib/zuordnen.js` – Zuordnen: Zustand `r.K = {opts, plan, solved, pts, time, cur:{slots, asg, done, …}}`,
  Nachrichten `kput` ({slot, item} – item = Index in der Auswahlliste), `kdone`, `ready`.
- `lib/geo.js` – Städte laden, Entfernung (WGS84, Karney), Cache. `lib/duel.js` – Glücksrad und Veto-Schwelle.
- `lib/countryguess.js` – Länder raten: Zustand `r.C = {pts, last, cur:{key, tips, tip, ph:'tip'|'answer'|'prio'|'reveal', …}}`,
  Nachrichten `buzz`, `lans` ({text}), `lpick` ({key}), `ready`; `lib/countries.js` (Länderdefinition,
  Einordnung von Eingaben: Staat, mehrdeutig, nicht im Spiel, anderes), `lib/ctips.js` (Tippauswahl).
- `lib/outlines.js` – Umrisse laden, Zeichenreihenfolge einer Runde (Startpunkt, Richtung, Ringfolge), Punkte bis
  zu einer Strichlänge. „Länderumrisse“ läuft in `lib/countryguess.js` als Variante `kind: 'umriss'`
  (eine durchgehende Uhr aus Zeichnen + letzter Chance statt fünf Tipps; Nachricht `olc` = Umriss-Stück).
- `lib/match.js` (Antworterkennung), `lib/lists.js` (Laden, Kartentauglichkeit, Punkte), `lib/points.js`,
  `lib/mapfit.js`.
- `data/lists.json` – Listen `{id, n, d, cat, type, count, top?, sort?, items:[{key, name, al, rank?, v?}]}`,
  `data/states.json` – je Staat `{n, a, lat, lon, b, p, g, ct, cc2, …}`.
- `public/index.html` (gesamter Client), `public/globe.js` (Karte), `public/vendor/` (d3, topojson,
  world-atlas, Flaggen-SVGs, Lizenzen).

## Tests
    npm test                   # Daten, Länder-Hinweisdatenbank, Erkennung, Mehrspieler, Durchspielen aller
                               # festen Listen, Abstimmung/Karte/Reihenfolge, Flaggen-Duelle, Länder raten, Länderumrisse,
                               # Render aller Bildschirme
    python3 test/screens.py    # optional: echter Browser (Chrome + Python-Playwright), 3 Geräte, Screenshots
    python3 test/screens_umriss.py  # Länderumrisse im Browser: leere Fläche, Zeichnen, Pause, Fortsetzen, Auflösung
    python3 test/screens_duel.py    # Auswahlmenü und erweiterte Einstellungen (Handy, Desktop), Duell mit Glücksrad: Veto, Kachel, Punktwerte, Gewinnerbildschirm
    python3 test/screens_rank.py    # Regelbeispiele, Zuordnen, Luftlinie im Duell (abwechselnd, ohne Entfernungen, Verlängerung), „Weißt du sie alle?“
    npm run test:browser            # alle vier Browser-Tests

Einzeln: `test/v83.test.js` (Duell-Wertung: Punktwerte, vorzeitiges Ende, Zusatzspiele bei Gleichstand, 1.300 Zufallsduelle
mit 2–5 Spielern gegen vollständige Durchrechnung; Reihenfolge und Luftlinie über WebSocket mit 2, 3, 4 und 5 Spielern:
abwechselnde Züge, Ausscheiden, Letzter gewinnt den Punktwert, alle im nächsten Spiel wieder dabei, Verlängerung,
Zeitablauf, Verbindungsabbruch ohne Zeitlimit, doppelte/veraltete/fremde/manipulierte Eingaben, gleicher Zustand bei
allen; Luftlinie ohne Entfernungen und Länder vor der Auflösung; Duell über mehrere Modi nacheinander; Spiele mit
eigener Wertung; Einzelspiel; Revanche; Auswahlmenü mit Prüfung, erweiterte Einstellungen in allen Modi wirksam und
synchron, nur relevante Einstellungen sichtbar), `test/v81.test.js` (Städtedatenbank, Entfernungen gegen bekannte Werte und Haversine, Symmetrie,
Fairness der Aufgaben, Gleichstände, Ablauf über WebSocket, vollständige Auswahllisten, Ranglisten-Definitionen,
Umbenennung, feste Regelbeispiele ohne Spieldaten), `test/data.test.js`, `test/v80.test.js` (kein Spielverlauf, Feed der falschen Antworten auch bei mehreren
Fehlern, Zeitablauf und Dubletten, genau 60 Länder mit „Hinweis 1, 2 …“, vollständige Auswahllisten ohne Dubletten,
Spielpult in jeder Ansicht, unveränderte Wertung), `test/v73.test.js` („Weißt du sie alle?“ mit Ø-Zeit-Wertung, Zuordnen,
zuordnen, keine Tipps/Joker), 
`test/match.test.js`, `test/sim.test.js`, `test/fixed.test.js`, `test/modes.test.js`, `test/flags.test.js`
(Buzzer, Zeiten, Wertung, Siegbedingungen, Buzzer erst nach vollständiger Zuordnung, Inselstaaten nur bei
„Schwer“, gleichzeitige Buzzer/Zuordnungen, Wiederverbinden;
Zeiten dort auf 4 % verkürzt über `D20_FLAG_SCALE`), `test/guess.test.js` (Länder raten: Länderdefinition,
Tippauswahl, Takt, Buzzer, Pause, Vorrecht, Zeitüberschreitung, Verbindungsabbruch, mehrdeutige Antworten,
Globus, Sieg bei 3, Zufallsspiele, gleichzeitiges Buzzern über WebSocket; `D20_GUESS_SCALE`), `test/outline.test.js`
(Länderumrisse: Daten aller Staaten, nur die 50 bekanntesten, 30 s, zufälliger Startpunkt/Richtung je Runde und für alle gleich, leere Fläche, gleichmäßiges Zeichnen, Pause, Fortsetzen an derselben Stelle,
Vorrecht, Zeitüberschreitung, letzte Chance, automatische nächste Runde, Sieg bei 3, keine Lösung vorab, WebSocket,
Neuverbinden), `test/duel.test.js` (Glücksrad: Veto-Schwellen 2–8 Spieler, Gleichverteilung, Veto mit genau einem
zweiten Drehen, Regeln-Bildschirm mit Auto-Start und Sofortstart, ganze Duelle mit steigenden Punktwerten und 2–5
Spielern bis zum rechnerischen Sieg, Gleichstand ohne Punkt, Duell mit einem Modus, Einzelspiel, Verbindungsabbruch), `test/select.test.js` (Kategorie- und Modusauswahl in allen acht
Modi mit dem echten Client-Code: an-/abwählen, erneut wählen, Anzeige nach erneutem Öffnen, Synchronisierung,
Abstimmung ändern/zurücknehmen, entfernte Modi), `test/ctips.test.js` (Abwechslung der Länder-Tipps), `test/skip.test.js` (Überspringen in allen Buzzer-Modi und auf
der Modus-Kachel, neue Zeiten gemessen, genau ein Zeitbalken über der Spielfläche, Kachel mit Umdrehen – mit zwei
echten Clients),
`test/ui.test.js`.

Umgebungsvariablen nur für Tests: `D20_META_SCALE` (Glücksrad, Veto, Regeln, Zwischenstand), `D20_NEXT_MS` (Zwischenstand
automatisch weiter), `D20_EIN_SCALE` (Reihenfolge/Luftlinie), `D20_FAST`, `D20_TURN_SECS`, `D20_FLAG_SCALE`, `D20_GUESS_SCALE`, `D20_NO_FLAGCDN=1`
(keine Anfragen an flagcdn.com), `D20_TEST_PEEK=1` (Lösungs-Endpunkt für den Browser-Test – im Betrieb aus lassen).
