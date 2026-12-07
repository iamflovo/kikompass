# KIRA-Pflege

Neueste Einträge oben. Einträge, die älter als 30 Tage sind, werden zusammengefasst.

## 2026-12-07
**Geprüft:** Workflow-Läufe und Logs, 33 Tests, Build, alle Seiten und Radar-Tabs bei 390 × 844 und 1280 × 800 mit Beispieldaten (Abstürze, Schleifen, Überlaufen, Klickwege).
**Nicht geprüft:** Inhalte der Live-JSONs (WebFetch ohne Freigabe, Build-Artefakt vom Netzwerk gesperrt).

**Behoben** (Commit „KIRA-Pflege 7.12.“):
- Claude-Versionshinweise hatten alle denselben Link: nur der neueste war in „Alle News“ sichtbar, Kurz-Erklärung und Gelesen-Markierung galten für alle. Jetzt Link + `#Datum`.
- Ältere Meldungen mit gleichem Link (z. B. Gemini 4 Carbon) zeigen keine fremde Kurz-Erklärung mehr.
- Suche im Radar findet jetzt auch deutsche Titel, Zusammenfassungen und Kurz-Erklärungen.
- Texte in „Heiß gerade“ und im Briefing werden nicht mehr mitten im Satz abgeschnitten.
- LinkedIn-Ideen: Prompt verbietet erfundene Erlebnisse (vorbeugend).
- Flovo-Bot ordnet Live-Meldungen ihre Erklärung zu; Info-Pille im Briefing nicht mehr überbreit.
- „Anhören“ im Briefing blieb stumm (von Florian gemeldet): liest jetzt Satz für Satz, versucht bei Hängern die Standardstimme und zeigt einen Hinweis. Auf echtem Handy noch zu bestätigen.

**Offen:**
- GitHub startet geplante Läufe viel seltener als stündlich (zuletzt 6 bis 10 Stunden Abstand).
- Ist die veröffentlichte `radar-digest.json` beim Build einmal nicht erreichbar, beginnt der Kompass-Verlauf von vorn.
- 3 Feeds antworten nicht (2 von 23 Live, 1 von 13 Markt); welche, steht nur in den Live-JSONs.

**Next Level (vorgeschlagen, Antwort offen):** „Dein Test der Woche“ im Kompass: ein 15-Minuten-Test passend zur Nadelrichtung mit fertigem Prompt; Ergebnis kurz eintippen, daraus entsteht ein LinkedIn-Prompt mit echtem Erlebnis.
