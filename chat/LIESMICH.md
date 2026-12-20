# chat/ – Aufbereitung ohne API

KIRA ruft keine Claude-API mehr auf (spart Geld). Stattdessen schreibt die tägliche Aufgabe „KIRA täglich“ die KI-Texte im Chat
und legt sie hier ab. Der Build (`scripts/build-site.mjs`, `server/chat.js`) mischt sie in die veröffentlichten Dateien:

| Datei | wird zu | Regel |
|---|---|---|
| `kurz.json` | radar-kurz.json | `{url: {was, warum, fuerDich, quelle: offiziell|presse|bericht, relevanz: 1–5, bereich: Shop|Marketing|Vertrieb|ERP|Allgemein, meinungen: [zustimmend, pragmatisch, kritisch], am}}` – ergänzt fehlende Einträge |
| `erklaert.json` | radar-erklaert.json | `{erstellt, news: {url: {titel, kurz, worum, hintergrund, wichtig, fuerDich[], begriffe[{begriff, erklaerung}], offen, quellen[{titel,url}], erstellt}}, modelle: {schluessel: {name, anbieter, kurz, was, staerken[], grenzen[], wofuer[], zugang, vergleich, quellen[], erstellt}}}` – Schlüssel wie `modellSchluessel()` in server/erklaeren.js |
| `digest.json` | radar-digest.json | gewinnt, wenn `erstellt` neuer ist; Format wie `pruefe()` in server/uebersicht.js (satz, kacheln, fazit, heiss, kompass inkl. achsen, neu.begriffe/modelle/linkedin mit meinungen, tage, anzahl). Kompass-Verlauf rechnet der Build selbst weiter. |
| `dossiers.json` | radar-dossiers.json | gewinnt, wenn neuer; `{erstellt, dossiers:[{id, icon, titel, stand, ausblick, zeitstrahl:[{datum,titel,anbieter,url}]}]}`, Zeitstrahl neueste zuerst, höchstens 12 |
| `rangliste.json`, `ausblick.json`, `wochenposts.json` | gleichnamige radar-*.json | gewinnt, wenn neuer; Formate wie in server/extras.js |

Werkzeuge:
- Rohdaten holen: `git fetch origin +daten:refs/remotes/origin/daten && mkdir -p /tmp/daten && git archive origin/daten | tar -x -C /tmp/daten`
- Was fehlt: `node scripts/chat-offen.mjs /tmp/daten`
- Prüfen vor dem Commit: `node scripts/chat-pruefen.mjs`

Einträge in kurz.json und erklaert.json älter als 21 Tage löschen, damit die Dateien klein bleiben.
