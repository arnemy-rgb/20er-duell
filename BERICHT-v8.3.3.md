# Bericht v8.3.3 – Alle Modi vorgewählt, Glücksrad als Standard, „Zuordnen“ entfernt

Grundlage: die online gespielte Version (v8.3.2, Zweig von v8.3). Stand: 31.12.2026. v8.4 bis v8.6 stecken nicht darin.

- **Duell:** Beim Öffnen sind immer alle sieben Modi gewählt, einzelne lassen sich abwählen.
- **Glücksrad:** Standard, dreht vor jedem Spiel. „Spielen“/„Veto“ in 12 s, Mehrheit unter den verbundenen Spielern,
  genau ein zweites Drehen ohne den abgelehnten Modus. Die Einstellung fällt nicht mehr von selbst auf „Nacheinander“
  zurück; „Nacheinander“ bleibt unter „Erweiterte Einstellungen“.
- **„Zuordnen“** ist vollständig entfernt (Server, Oberfläche, Einstellungen, Regeln, Tests). „Flaggen zuordnen“ bleibt.
- Ein nicht spielbarer Modus sperrt den Start mit Begründung, statt still vom Rad zu fallen (wie v8.6).
- Hosting (v8.3.1/v8.3.2): fehlerhafte Adressen beenden den Server nicht mehr, `/healthz`, offene Handys halten ihn wach.

## Betrieb
- Online: https://20er-duell.ample.run (Ample Computer, Gratis-Plan). Code: https://github.com/arnemy-rgb/20er-duell
- Neue Versionen werden von Hand eingespielt. Dabei endet eine laufende Partie, vorher prüfen, ob jemand spielt.

## Tests
- Alle Server-Tests und die vier Browser-Tests grün (31.12.2026). Rad, Veto und zweites Drehen auch über die öffentliche
  Adresse mit drei Spielern geprüft. Nicht geprüft: echtes iPhone.
