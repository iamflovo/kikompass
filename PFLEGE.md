# KIRA-Pflege

Neueste Einträge oben. Einträge, die älter als 30 Tage sind, werden zusammengefasst.

## 2026-12-24
**Geprüft:** Workflow-Läufe (letzte 10 grün; der geplante Feed-Abruf von heute früh lief bis 7:41 Uhr noch nicht, Rohdaten Stand 23.12.), 37 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, alle 20 Bereiche, LinkedIn (Post bauen → Deine Meinung → Mit Flovo-Bot), Begriffe („Safety Case“ gefunden), Suche („Mistral Discovery“) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Konsole nur: Google Fonts im Test blockiert.
**Behoben:** nichts nötig.
**Inhalt:** 40 Kurz-Erklärungen (15 davon im Nachtrag nach dem Feed-Abruf beim Veröffentlichen), Briefing neu (8 heiß), ausführliche Erklärung zur METR-Prüfung bei Anthropic, Dossiers fortgeführt (Wer kontrolliert die KI, Cybersicherheit, Modell-Wettlauf), Ausblick ohne das abgelaufene GPT-5.6-Ende, neu MWC 1.–4.3. 3 Meldungen (Sound-Modell in ChatGPT/Codex, Mistral Discovery, EIM-1 wieder in Betrieb), Begriffe „Text-to-Audio“ und „Safety Case“, LinkedIn-Thema „Wer passt auf die KI-Agenten auf?“.
**Artifact:** Sechster Tag in Folge war eine Fassung mit Inhaltsstand 4.12. live. Darauf 63 Meldungen, 29 Begriffe und 12 LinkedIn-Themen seit 5.12. ergänzt, sonst nichts geändert, bei 400 px ohne neue Fehler und ohne Überlaufen.
**Nicht geprüft:** OpenAI-Systemkarte zum Sound-Modell, OpenAI-Update zu Sicherheitsnachweisen, METR-Bericht, Golem und The Decoder (Abruf ohne Freigabe). Sound-Modell und EIM-1 deshalb als „laut …“ aus The Defiant, TokenPost und Let's Data Science; zu All-inkl und den Sicherheitsnachweisen keine ausführliche Erklärung.

**Next Level (vorgeschlagen):** „Feiertags-Notfallkarte“ im Bereich Betrieb: Florian trägt einmal Hoster, Shop-Dienstleister, Zahlungsanbieter und Warenwirtschaft mit Notfallkontakt und Link zur Statusseite ein. Vor Feiertagen und langen Wochenenden zeigt die Startseite die Karte mit drei Fragen (Updates eingespielt? Wer ist erreichbar? Backup frisch?), dazu passende Sicherheitsmeldungen aus dem Radar. Nur lokal gespeichert.

## 2026-12-23
**Geprüft:** Workflow-Läufe (letzte 10: ein fehlgeschlagener Stimm-Lauf um 5:10 Uhr, danach von „erster Lauf ohne Vergleichsdatei“ behoben und grün), 37 Tests, Build mit Rohdaten vom Zweig `daten` (Stand 23.12. früh) plus chat/, Startseite, alle 10 Radar-Ansichten, alle Bereiche, LinkedIn (Post bauen → neues Thema „Weniger Klicks aus Google“ → Deine Meinung mit drei Haltungen → Mit Flovo-Bot), Begriffe („Zero-Click-Suche“ gefunden), Suche („Pigment“) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Konsole nur: Google Fonts im Test blockiert.
**Behoben:** nichts nötig.
**Inhalt:** 45 Kurz-Erklärungen, Briefing neu (7 heiß), 4 ausführliche Erklärungen (Google-Klicks, Amazon/Instinct, SAP/Pigment, GPT-6.2 Cyber) und Steckbriefe GPT-6.2 Cyber und Kimi K3.2 Flash, Dossiers (Cybersicherheit wieder aufgenommen, Werbung mit KI pausiert), Ausblick aufgeräumt. 4 Meldungen (Google-Beitrag zu weniger Klicks, SAP/Pigment, Amazon/Instinct, GPT-6.2 Cyber), Begriffe „Zero-Click-Suche“ und „Conversational Commerce“, LinkedIn-Thema „Weniger Klicks aus Google: und jetzt?“.
**Artifact:** Fünfter Tag in Folge war um 7:02 Uhr eine Fassung mit Inhaltsstand 4.12. live. Darauf 59 Meldungen, 27 Begriffe und 11 LinkedIn-Themen seit 5.12. ergänzt, sonst nichts geändert, bei 400 px ohne Seitenfehler und ohne Überlaufen. Die bekannte Endlosschleife bei den Merk-Sternen besteht dort weiter.
**Nicht geprüft:** The Verge, The Decoder, Golem, heise, t3n und OpenAI (Abruf ohne Freigabe). Gelesen nur Search Engine Roundtable zum Google-Beitrag. Übrige Meldungen als „laut …“ gekennzeichnet; Claude 3D Builds und ChatGPT-Verlauf für Office nur aus Posts auf X, deshalb weggelassen.

**Next Level (vorgeschlagen):** „Klick-Wächter“ im Bereich Marketing: Florian fügt einmal im Monat den Export aus der Search Console ein (Seite, Klicks, Impressionen, Vorjahr). KIRA zeigt, welche Seiten am stärksten Klicks verlieren, trennt Ratgeber- von Produktseiten und baut zu den fünf größten Verlierern einen Prompt, um sie zitierfähig für KI-Antworten umzuschreiben. Nur lokal gespeichert.

## 2026-12-23 (im Chat, Stimme)
**Umgesetzt auf Florians Wunsch („Alles anpassen“):** Briefing-Stimme neu eingestellt. Ursache des Roboter-Klangs: keine deutsche Klangvorlage, jeder Satz einzeln, Zahlen und Kürzel roh. Jetzt Vorlage `stimme/vorlage.wav` (Thorsten-Voice, CC0), Aussprache in `scripts/sprechtext.py`, längere Sprechstücke mit Pausen, Gegenhören per Whisper mit bis zu 3 Versuchen, sechs Rechner parallel. App: Tempo-Regler unter „⚙︎ Stimme“ (`kira-tempo`), Kennung gegen alte Aufnahmen im Zwischenspeicher.
**Für neue Kürzel oder Namen:** Liest die Stimme etwas falsch, in `scripts/sprechtext.py` unter `FEST` ergänzen, danach `python3 scripts/sprechtext.py --test`.

## 2026-12-22
**Geprüft:** Workflow-Läufe (letzte 10 ohne Fehler, ein überholter Lauf vom 21.12. abgebrochen; der geplante Feed-Abruf von heute früh lief bis 7:41 Uhr noch nicht, Rohdaten Stand 21.12., 12:49 Uhr), 37 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, alle 20 Bereiche, LinkedIn (Post bauen → „Heute & neu“ mit „Neues Modell: sofort wechseln?“ → Deine Meinung mit den drei Haltungen → Mit Flovo-Bot), Begriffe („Zieldrift“ gefunden), Suche („Opus 5.6“) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Konsole nur: Google Fonts blockiert und radar-briefing.json fehlt (beides nur im lokalen Test).
**Behoben:** nichts nötig.
**Inhalt:** 78 Kurz-Erklärungen (56 davon im Nachtrag nach dem Feed-Abruf beim Veröffentlichen), Briefing neu (7 heiß), 3 ausführliche Erklärungen (Opus/Sonnet 5.6, EIM1, GPT-Ada) und Steckbriefe Claude Opus 5.6, Claude Sonnet 5.6, GPT-Ada, Dossiers (neu: Modell-Wettlauf zum Jahresende; Cybersicherheit pausiert), Ausblick mit Ende der doppelten Claude-Limits am 3.1. 3 Meldungen (Claude Opus 5.6 und Sonnet 5.6, GPT-Ada nur für Partner, OpenAI pausiert EIM1), Begriffe „Zieldrift“ und „Agenten-Optimierung“, LinkedIn-Thema „Neues KI-Modell: sofort wechseln oder abwarten?“. Telekom-Gigafactory nicht als eigene Meldung, steht schon dreifach im Feed.
**Artifact:** Vierter Tag in Folge war eine Fassung mit Inhaltsstand 4.12. live. Darauf 55 Meldungen, 25 Begriffe und 10 LinkedIn-Themen seit 5.12. ergänzt, sonst nichts geändert, bei 400 px ohne Seitenfehler und ohne Überlaufen.
**Nicht geprüft:** OpenAI-Bericht zu EIM1, The Verge, heise zu GPT-Ada und Stripe-Provisionen, Amazon/Instinct (Abruf ohne Freigabe). EIM1 und GPT-Ada deshalb als „laut …“ gekennzeichnet, Stripe und Amazon weggelassen. Claude-Preise in Dollar nur aus Zusammenfassung, deshalb nur „gleicher Preis“.

**Next Level (vorgeschlagen):** „Testbestellung des Monats“ im Bereich Vertrieb: Eine kurze Checkliste für eine echte Testbestellung im eigenen Shop mit kniffligen Daten (lange Adresse mit Zusatzzeile, Packstation, Gutschein, Sperrgut-E-Bike, Zahlung per Rechnung). Florian hakt ab, was im Shop und in der Warenwirtschaft richtig ankam, notiert Fehler und bekommt einmal im Monat eine Erinnerung auf der Startseite. Nur lokal gespeichert.

## 2026-12-21
**Geprüft:** Workflow-Läufe (letzte 10 ohne Fehler, ein überholter Lauf vom 20.12. abgebrochen), 37 Tests, Build mit Rohdaten vom Zweig `daten` (Stand 20.12., 10:41 Uhr) plus chat/, Startseite, alle 10 Radar-Ansichten, 20 Bereiche, LinkedIn (Post bauen → Mit Flovo-Bot, Profi-Studio mit „Deine Meinung“), Begriffe („Bot-Schutz“ gefunden), Suche („Muse-Chats“ gefunden) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, höchstens 1 Mutation in 3 s Ruhe, kein waagrechtes Überlaufen. Konsole nur: Google Fonts im Test blockiert.
**Behoben:** In der Rangliste stand vor jedem Namen „undefined“ statt der Platznummer, weil die im Chat geschriebene rangliste.json ohne das Feld `rang` direkt veröffentlicht wird (nur die API-Fassung ergänzte es). app/radar.js nimmt jetzt die Reihenfolge, wenn `rang` fehlt; chat/rangliste.json hat `rang` zusätzlich.
**Inhalt:** 35 Kurz-Erklärungen (24 davon im Nachtrag nach dem Feed-Abruf beim Veröffentlichen), Briefing neu (8 heiß), 3 ausführliche Erklärungen (Muse-Chats für Werbung, Opus-Sperre für Trainingsforschung, Anthropic im Nasdaq-100), Dossiers (neu: Werbung mit KI; Bild-KI pausiert), Ausblick mit CES 6.–9.1., Rangliste neu (Montag: GPT-6.3 Astra Platz 1 bei Text und Code, Nano Banana 3, Midjourney V9 und Grok Build neu). 5 Meldungen (Meta Muse-Chats für Anzeigen, Skydive und Bot-Prüfungen, nächstes Opus ohne Trainingsforschung, OpenAI-Mathebeweis, Anthropic im Nasdaq-100), Begriffe „Bot-Schutz“ und „Interessen-Targeting“, LinkedIn-Thema „Wenn Chats zu Werbung werden“.
**Artifact:** Um 7:03 Uhr war wieder eine Fassung mit Inhaltsstand 4.12. live (dritter Tag in Folge). Auf dieser neuesten Fassung 52 Meldungen, 23 Begriffe und 9 LinkedIn-Themen seit 5.12. ergänzt, sonst nichts geändert, bei 400 px ohne Seitenfehler und ohne Überlaufen. Ursache weiter unklar, vermutlich eine andere geplante Aufgabe um 7:03 Uhr.
**Nicht geprüft:** Alle Originalseiten (Abruf ohne Freigabe). Die neuen Meldungen stammen aus Zusammenfassungen von The Decoder, TNW und Digital Trends und sind als „laut …“ gekennzeichnet. Rangliste: Such-Arena nur Stand Oktober, Claude-Preise offiziell nur in Dollar, ChatGPT-Euro-Preise aus Drittquelle, Zapier/Make nicht neu geprüft (deshalb raus).

**Next Level (vorgeschlagen):** „Modellwechsel-Wächter“: Florian trägt einmal ein, welche Abläufe welches Modell nutzen (z. B. n8n-Produkttexte → GPT-4.1, Feed-Tool → GPT-4o). KIRA gleicht das mit den Fristen im Ausblick und den Meldungen ab und zeigt 14 Tage vor einer Abschaltung auf der Startseite „Dein Ablauf X nutzt Modell Y, das am … verschwindet“ mit Link zur Meldung. Nur lokal gespeichert.

## 2026-12-20
**Geprüft:** Workflow-Läufe (letzte 10 ohne Fehler, ein überholter Lauf vom 19.12. abgebrochen), 37 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, 20 Bereiche, LinkedIn (Post bauen → Deine Meinung, Mit Flovo-Bot nennt flovo-bot), Begriffe, Suche („Skydive“) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Konsole nur: Google Fonts im Test blockiert.
**Behoben:** Unter „Die großen Geschichten“ stand ein zu altes Datum („zuletzt 10.12.“), weil der Zeitstrahl in chat/dossiers.json älteste zuerst sortiert war. Jetzt neueste zuerst, höchstens 12, Regel steht in chat/LIESMICH.md.
**Inhalt:** 50 Kurz-Erklärungen (21 davon im Nachtrag), Briefing neu (8 heiß), 6 ausführliche Erklärungen, Steckbrief Muse Glimmer 1.5, Dossiers (neu: Wer kontrolliert die KI, Rechenzentren pausiert), Ausblick mit GPT-5.6-Ende 23.12., Copilot-Aktion 31.12. und Skydive-Aktion 2.1. 5 Meldungen (Skydive für Windows, Kurztitel im Merchant Center, GPT-6.3 Astra in Microsoft Copilot, LinkedIn-Firmenseiten Plus/Pro, Muse Glimmer 1.5), Begriffe „Lokale KI“ und „Kurztitel“, LinkedIn-Thema „Person oder Firmenseite“.
**Artifact:** Stand heute 7:03 Uhr war wieder der Inhalt vom 4.12., die Nachträge vom 19.12. waren weg. Keine der geplanten Aufgaben veröffentlicht um diese Zeit, die Ursache ist unklar. Auf der neuesten Fassung 48 Meldungen, 21 Begriffe und 8 LinkedIn-Themen ergänzt, sonst nichts geändert, bei 400 px ohne neue Fehler. Die bekannte Endlosschleife bei den Merk-Sternen besteht dort weiter.
**Nicht geprüft:** Originalseiten von The Verge, Search Engine Roundtable, the-decoder.de, t3n und OpenAI (Abruf ohne Freigabe), Skydive und Kurztitel deshalb aus Berichten. Veraltet-Check ohne Werkzeug-Katalog, Perplexity, DeepSeek und übrige Datenschutz-Angaben.
**KI-Guide aktualisiert (auf Florians Wunsch am 20.12.):** GPT-6.3 Astra, Gemini Helium statt Hydrogen, Argon entfernt, Mistral 5 Flash/Nano, Muse Glimmer 1.5, Euro-Preise für Copilot Business und Claude Team, Speicherort bei Claude. Die Preisseiten der Anbieter ließen sich nicht öffnen, Angaben aus Berichten.
**Artifact:** Florian hat dort am 20.12. nichts selbst gespeichert. Die um 7:03 Uhr gespeicherte Fassung enthält keinen KI-Guide; Modellliste und Datenschutz-Vergleich wurden dort angepasst.

**Next Level (von Florian am 20.12. abgelehnt, nicht wieder vorschlagen):** „Kurztitel-Werkstatt“ neben dem Bilder-Check: Artikelnummern und Produkttitel einfügen, KIRA markiert zu lange Titel und fehlende Marken, baut einen Prompt für Kurztitel und gibt eine CSV mit der Spalte short_title für den Produktfeed aus.

## 2026-12-19
**Geprüft:** Workflow-Läufe (letzte 10 ohne Fehler, ein überholter Lauf abgebrochen), 35 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, 19 Bereiche, LinkedIn (Post bauen → Filter E-Commerce → neues Thema „Wenn KI die ganze Kampagne baut“ → Deine Meinung → Flovo-Bot-Post), Begriffe, Suche („Helium“) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Konsole nur: Google Fonts blockiert und eine fehlende Datei (404, nur im lokalen Test).
**Behoben:** nichts nötig. Kleinigkeit für Montag: In der Rangliste stehen Leerzeichen vor Satzzeichen („nichts , und“), das kommt aus dem alten Text und verschwindet mit der neuen Rangliste.
**Inhalt:** 48 Kurz-Erklärungen (4 davon im Nachtrag), Briefing neu (7 heiß), 6 ausführliche Erklärungen, Steckbriefe GPT-Live-1.2 und Gemini Helium, Dossiers (neu: Einkaufs-Agenten und Produktdaten, Trainingsdaten pausiert mangels Neuigkeiten), Ausblick mit Merchant-Center-Fristen 14.1. und 31.1., Cloudflare 15.1. und OpenAI-API 14.1. 5 Meldungen (Merchant-Center-Bilder, ChatGPT for Marketing, Google-Werbeplattformen, GPT-Live-1.2, Gemini Helium), Begriffe „Upscaling“ und „Autonomer Browser“, LinkedIn-Thema „Wenn KI die ganze Kampagne baut“.
**Artifact nachgetragen (Florian am 19.12.):** 43 Meldungen, 19 Begriffe und 7 LinkedIn-Themen seit 5.12., nur Inhalte. Offen: Der Programmstand dort ist älter als die Handy-App und hat noch eine Endlosschleife bei den Merk-Sternen (`ks-star`, rund 1.600 Aktualisierungen pro Sekunde), die in der Handy-App schon behoben ist. Unklar ist auch, wer dort am 18.12. und 19.12. veröffentlicht hat.
**Nicht geprüft:** Originalseiten zu Gemini Helium, GPT-Live-1.2 und Googles Werberichtlinie sowie The Decoder und Search Engine Roundtable (Abruf ohne Freigabe). Die Angaben stammen dort aus Berichten und sind so gekennzeichnet.

**Next Level (umgesetzt am 19.12. auf Florians Wunsch):** „Bilder-Check“ im Bereich Vertrieb: Artikelnummern und Bild-Links einfügen oder Datei öffnen, KIRA misst die Größe im Browser und sortiert in Ersetzen (unter 500 × 500), Nicht ladbar, Später verbessern (unter 1.500) und Gut, mit CSV und Aufgabenliste.

Umsetzung: app/bildcheck.js (eigener Tab `bildcheck`), liest CSV, Tab, Semikolon, Google-XML und einfache Listen, höchstens 500 Bilder je Durchgang, 6 gleichzeitig, 15 s je Bild. Speichert nichts. Geprüft mit Testbildern bei 390 × 844 und 1280 × 800, zwei neue Tests. Nur Handy-App, denn Artifacts dürfen keine fremden Bilder laden.

## 2026-12-18
**Geprüft:** Workflow-Läufe (letzte 10 ohne Fehler), 34 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, 19 Bereiche, LinkedIn (Post bauen → Thema „Echtes Foto oder KI-Bild“ → Deine Meinung mit Haltung → Mit Flovo-Bot, Prompt nennt flovo-bot), Freitags-Paket KW 51, Begriffe („Vollduplex“ gefunden), Suche („Quick Write“) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Konsole nur: Google Fonts blockiert und radar-briefing.json fehlt (beides nur im lokalen Test).
**Behoben:** nichts nötig.
**Inhalt:** 113 Kurz-Erklärungen (57 davon im Nachtrag nach dem Feed-Abruf beim Veröffentlichen), Briefing neu (8 heiß), 8 ausführliche Erklärungen, Steckbriefe Muse Video 2, Muse Image 2, Mistral 5 Flash, Gemini Live 1, Dossiers fortgeführt (neu: KI und Cybersicherheit, OpenAI-Astra beendet), Ausblick mit Workspace-Frist 1.2. und Cyclingworld 12.3., Freitags-Paket KW 51. 5 Meldungen (Muse Video 2, Claude Quick Write, Workspace-Regeln für KI-Agenten, Kartellamt, Adobe KI-Schalter), Begriffe „Selbstbevorzugung“ und „Vollduplex“, LinkedIn-Thema „Echtes Foto oder KI-Bild“.
**Artifact nicht aktualisiert:** Die aktuelle Fassung wurde am 18.12. um 7:03 Uhr (nicht von diesem Lauf) veröffentlicht und hat den Inhaltsstand 4.12., alle Einträge seit 5.12. fehlen dort. Unklar, ob das Absicht war, deshalb nichts überschrieben. Florian entscheidet.
**Nicht geprüft:** The Decoder, t3n, heise und OpenAI Release Notes (Abruf ohne Freigabe); Googles Originalbedingungen und das Kartellamts-Papier nicht selbst gelesen, Quick Write nur aus Berichten. Im Text als „laut …“ gekennzeichnet.

**Next Level (umgesetzt am 18.12. auf Florians Wunsch):** „Diese Woche ausprobieren“: Unter jeder Kurz-Erklärung macht ein Knopf aus dem „Für dich“-Tipp eine Aufgabe in einer kleinen Checkliste auf der Startseite (höchstens 3 offen, nur lokal gespeichert). Abgehakte Tipps fragen „Was kam raus?“ und füllen damit den [Platzhalter] im nächsten LinkedIn-Post, so entstehen echte Erlebnisse statt erfundener.

Umsetzung: Logik in app/radar-data.js (`probeDazu`, `probeFertig`, höchstens 3 offen), Anzeige in app/radar.js (Bereich `#radar-proben`), Speicher `kira-proben` nur auf dem Gerät. Knopf nur bei Tipps mit Relevanz ab 2, nicht bei „Kein Handlungsbedarf“. „Post daraus bauen“ trägt das Ergebnis als Erlebnis ein, im Freitags-Paket lässt es sich per Auswahl in den ersten [Platzhalter] einsetzen (nie automatisch, damit kein fremdes Erlebnis im Post landet). Geprüft bei 390 × 844 und 1280 × 800: anlegen, Grenze, neu laden, abhaken, Post, Freitags-Paket, keine Seitenfehler. Nur Handy-App, nicht im Artifact.

## 2026-12-17
**Geprüft:** Workflow-Läufe (letzte 10 grün bzw. ein abgebrochener, später überholter Lauf vom 16.12.), 34 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, Bereiche über alle Navigationsziele, LinkedIn (Post bauen → Filter E-Commerce → neues Thema „KI-Musik für Reels“ → Deine Meinung mit Haltungen → Mit Flovo-Bot), Begriffe, Suche („Lyria“, 40 Treffer) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Einzige Konsolenmeldung: Google Fonts im Test blockiert.
**Behoben:** nichts nötig.
**Inhalt:** 76 Kurz-Erklärungen (Feed vom 16.12. nachmittags), Briefing neu (8 heiß), 3 ausführliche Erklärungen (Lyria 4, Gemini für Mac kostenlos, NYT-Google-Lizenz) und Steckbrief Lyria 4, Dossiers fortgeführt (Bild-KI jetzt mit Musik), Ausblick auf 12 Termine gestrafft (neu: d-you). 3 Meldungen (Lyria 4, Gemini-Mac Computer Use kostenlos, NYT-Google), Begriffe „Stems“ und „Content-Lizenz“, LinkedIn-Thema „KI-Musik für Reels“.
**Nicht geprüft:** The Verge (Klage von vier US-Staaten), Bloomberg (Webseiten öffnen sich für ChatGPT-Agenten) und Googles Flow-Agent-Seite (Abruf ohne Freigabe bzw. robots.txt), deshalb nicht als Meldung aufgenommen.

**Next Level (vorgeschlagen):** „Dossier folgen“: Bei jedem Dossier ein Stern „Folge ich“ (nur lokal gespeichert). Kommt beim nächsten Update ein neuer Eintrag im Zeitstrahl eines gefolgten Dossiers dazu, zeigt die Startseite einen Hinweis „Neu in deiner Geschichte: …“ mit Sprung zum Eintrag. So verfolgt Florian Themen wie „Trainingsdaten und Urheberrecht“ ohne täglich alle Dossiers zu lesen.

## 2026-12-16
**Geprüft:** Workflow-Läufe (letzte 10 grün, auch die geplanten Läufe vom 14. und 16.12.), 33 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, alle 19 Bereiche mit Unterseiten, LinkedIn (Post bauen → heutiges Thema „Wenn eine KI im Laden anruft“ → Deine Meinung: Haltung gewählt → Format Mit Flovo-Bot), Begriffe („Computer Use“ und „Digital Markets Act“ gefunden), Suche („Skydive“: Meldung und Begriff) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, keine Konsolenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen.
**Behoben:** nichts nötig.
**Inhalt:** 43 Kurz-Erklärungen (Lücke seit 13.12.), Briefing neu (8 heiß), 8 ausführliche Erklärungen (Gemini-Agent, Skydive, ChatGPT Chat+Work, Claude-Widgets, Project Vellum, iOS 27.3, DeepSeek-V4.1-Flash, CMA/WhatsApp) und Steckbriefe DeepSeek-V4.1-Flash-1214 und Kling 4.5 Preview, Dossiers fortgeführt (neu: Trainingsdaten und Urheberrecht), Ausblick mit Gemini-Agent-Ausbau Anfang 2027. 5 Meldungen (Gemini-Agent, Skydive, Chat+Work, Claude-Widgets, Project Vellum), Begriffe „Computer Use“ und „Digital Markets Act“, LinkedIn-Thema „Europa wartet“.
**Nicht geprüft:** Herstellerseiten von Google, OpenAI, Anthropic und Golem/t3n (Abruf ohne Freigabe); Fakten aus MacRumors, SiliconANGLE, Neowin, Releasebot, Digital Trends und weiteren Berichten, im Text als „laut …“ gekennzeichnet. Für den State-of-CMS-Bericht deshalb keine ausführliche Erklärung.

**Nachgeholt (auf Florians Wunsch, Vormittag):** 5 weitere Meldungen (DeepSeek-V4.1-Flash-1214, Kling 4.5 Preview, CMA/WhatsApp, iOS 27.3 ohne Siri AI in der EU, State of CMS), ausführliche Erklärung zum State-of-CMS-Bericht, Skydive jetzt an der OpenAI-Seite selbst geprüft, Claude-Widgets mit Details aus MacRumors und apfelpatient ergänzt (laufen laut apfelpatient schon in Deutschland). Google-Blog, Claude-Changelog und MacRumors zu iOS 27.3 weiterhin nicht abrufbar. Artifact: dieselben 5 Meldungen und das Widget-Update eingefügt, danach in der echten Ansicht bei 400 px geprüft: startet, alle 10 neuen Meldungen vom 14./15.12. sichtbar, keine Seitenfehler, kein Überlaufen (einzige Meldung: Google Fonts im Test blockiert). Die Marke „bei uns nutzbar?“ gibt es nur in der Handy-App.

**Next Level (umgesetzt am 16.12. auf Florians Wunsch):** „Bei uns nutzbar?“-Marke in Alle News: Jede Meldung bekommt aus ihrem Status ein kleines Zeichen 🇩🇪 ja / nein / offen (z. B. „nicht im EWR“ → nein), dazu ein Filter „Nur, was ich in Deutschland nutzen kann“. Diese Woche starteten Gemini-Agent, Skydive, Siri AI und Claude Duet ohne Europa, so sieht Florian auf einen Blick, was er heute ausprobieren kann.

Umsetzung: `nutzbarDE()` in app/radar-data.js liest das optionale Feld `de:'ja'|'teils'|'nein'|'offen'` einer Meldung, sonst eindeutige Hinweise im Status (z. B. „nicht im EWR“, „weltweit“, „Deutschland offen“). Ohne eindeutigen Hinweis keine Marke. Neue Sortier-Option „Nur in Deutschland nutzbar“ blendet „noch nicht“ und „offen“ aus. Für neue Meldungen: Wenn die Verfügbarkeit in Deutschland bekannt ist, `de` setzen oder im Status klar benennen.

## 2026-12-13
**Geprüft:** Workflow-Läufe (letzte 10 grün), 33 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, alle Bereiche mit Unterseiten (29 Klickziele je Größe), LinkedIn (Post bauen → Thema → Deine Meinung: Haltung gewählt → Mit Flovo-Bot), Begriffe („Handoff“ findet den neuen Begriff), Suche („Amazon SES“: Meldung und Begriff) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Einzige Konsolenmeldung: Google Fonts im Test blockiert.
**Behoben:** nichts nötig.
**Inhalt:** 30 Kurz-Erklärungen, Briefing neu (8 heiß), 4 ausführliche Erklärungen (Amazon SES Autonomous Replies, Googles KI-Brillen, OpenAI-Verbrauchsdaten, Anthropic Model 7) und Steckbrief Qwen-SVG, 6 Dossiers fortgeführt, Ausblick mit Nasdaq-Aufnahme von Anthropic am 21.12. 2 Meldungen (Amazon SES, Google-KI-Brillen), Begriffe „Human Handoff“ und „Kosten pro Aufgabe“, LinkedIn-Thema „KI im Kundenpostfach“. Artifact: dieselben Einträge per gezielter Ersetzung eingefügt (alle Ankerstellen eindeutig gefunden); Ansicht bei 400 px im Viewer nicht geprüft, Einträge sind identisch mit der App, die `node --check` besteht.
**Veraltet-Check (Sonntag, nur Vorschläge):** KI-Guide ChatGPT und TIERS nennen noch GPT-6.2 Astra als Spitzenmodell, seit 11.12. ist es GPT-6.3 Astra (Plus, Pro, Business, Edu, Enterprise; Quelle Thurrott/OpenAI). Grok 5 steht als „angekündigt vor Ende 2026“, bis heute nicht veröffentlicht. Gemini: kostenloser Agent „Gemini Tasks“ (außerhalb der EU) fehlt im Guide (googlewatchblog 4.12.).
**Nicht geprüft:** Quellenseiten von Anthropic und heise (Abruf ohne Freigabe); deshalb für die Diktier-Apps keine ausführliche Erklärung.

**Next Level (vorgeschlagen):** „Veraltet-Ampel“ im KI-Guide: Jede KI-Karte vergleicht ihre Modellnamen automatisch mit den Meldungen im Radar. Taucht dort ein neueres Modell desselben Anbieters auf (z. B. GPT-6.3 Astra, während die Karte GPT-6.2 nennt), zeigt die Karte einen gelben Hinweis „Neueres Modell im Radar“ mit Link zur Meldung, bis der Guide aktualisiert ist.

## 2026-12-12
**Geprüft:** Workflow-Läufe (letzte 10 grün), 33 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Ansichten, alle Bereiche mit Unterseiten (29 Klickziele je Größe), LinkedIn (Post bauen → Deine Meinung → Mit Flovo-Bot), Begriffe („Persistent“ findet den neuen Begriff), Suche („Astra“, 11 Treffer) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, keine Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Einzige Konsolenmeldung: Google Fonts im Test blockiert.
**Behoben:** nichts nötig.
**Inhalt:** 42 Kurz-Erklärungen, Briefing neu (8 heiß), 3 ausführliche Erklärungen (GPT-6.3 Astra, Midjourney V9, ChatGPT-Merch) und Steckbriefe GPT-6.3 Astra und Midjourney V9, 6 Dossiers (neu: OpenAI-Astra-Tempo, Bild-KI, KI-Sicherheit), Ausblick mit CES 2027. 4 Meldungen (GPT-6.3 Astra, Midjourney V9, ChatGPT-Merch, OpenAI-Verbrauchsdaten), Begriffe „Multimodale KI“ und „Persistenter Modus“, LinkedIn-Thema „KI schaut jetzt Videos“. Artifact: dieselben Einträge eingefügt; Ansicht bei 400 px nicht geprüft (Seite hier nicht lokal verfügbar), Einträge haben dieselbe Syntax wie in der App, die `node --check` besteht.
**Nicht geprüft:** Quellenseiten von OpenAI und The Decoder (Abruf ohne Freigabe); Fakten aus VentureBeat, AlphaSignal, AdSimple und Feed-Texten, im Text als „laut …“ gekennzeichnet. Für Verbrauchsdaten, Model 7, Diktier-Apps und Flung 8B deshalb keine ausführliche Erklärung.

**Next Level (vorgeschlagen):** „Was kostet mich das?“-Rechner im Bereich Werkzeuge: Florian wählt eine typische Aufgabe (z. B. 100 Produkttexte, 10 Produktvideos zusammenfassen), KIRA schätzt mit den hinterlegten Modellpreisen die Kosten in Euro je Modell und den Stromverbrauch (OpenAI-Angabe 0,33 Wh je Anfrage) und empfiehlt das günstigste passende Modell.

## 2026-12-11
**Geprüft:** Workflow-Läufe (zuletzt alle grün), 33 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 11 Radar-Ansichten, alle Bereiche mit Unterseiten (43 Klickziele), LinkedIn (Post bauen → Thema „Claude Duet“ → Deine Meinung → Mit Flovo-Bot), Begriffe, Suche („Duet“ findet Meldung und neuen Begriff) bei 390 × 844 und 1280 × 800. Keine Seitenfehler, 0 Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen.
**Behoben:** nichts nötig.
**Inhalt:** 17 Kurz-Erklärungen, Briefing neu (8 heiß), 3 ausführliche Erklärungen und Steckbrief Gemini Transcribe 1, 6 Dossiers (neu: Rechenzentren, Black Forest Labs, Spracherkennung), Freitags-Paket KW 50. 4 Meldungen (Claude Duet, Gemini Transcribe 1, Edits Plus, Chrome-Skills), Begriffe „Proaktiver Agent“ und „Transkription“. Artifact: dieselben Einträge, Syntax geprüft, bei 400 px ohne neue Fehler.
**Nicht geprüft:** Quellenseiten selbst (WebFetch wieder ohne Freigabe); Fakten aus Feed-Texten mehrerer Quellen, im Text als „laut …“ gekennzeichnet. Für Flung 8B, Edits Plus, Chrome-Skills und A2UI deshalb keine ausführliche Erklärung.

**Next Level (vorgeschlagen):** „Agenten-Ampel“ im Bereich Betrieb: Florian legt einmal fest, was KI-Agenten bei ekone dürfen (je Postfach, Kalender, Shop-Backend, ERP: grün = darf handeln, gelb = nur Vorschlag, rot = tabu; nur lokal gespeichert). Neue Agenten-Meldungen im Radar zeigen dann, welche Ampel sie berühren, und ein fertiger Prompt prüft ein neues Tool gegen die eigenen Regeln.

## 2026-12-10 (Abendlauf)
**Geprüft:** 33 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle Radar-Ansichten und Bereiche (35 Klickziele), LinkedIn (Post bauen, Deine Meinung, Mit Flovo-Bot), Begriffe, Suche bei 390 × 844 und 1280 × 800. Keine Seitenfehler, keine Mutationen in 3 s Ruhe, kein waagrechtes Überlaufen. Einzige Konsolenmeldung: Google Fonts im Test blockiert.
**Behoben:** nichts nötig.
**Hinweis:** Das Artifact hatte die Search-Console-Meldung und den Begriff „Impression Share“ schon (eigene Fassung), dort nichts geändert.
**Zweiter Abendlauf (19 Uhr, auf Florians Wunsch):** Feed-Abruf von 18:36 brachte 51 neue Meldungen, alle mit Kurz-Erklärung. 3 Meldungen (European Product Act, SynthID Detector mit C2PA, Getty gegen Stability AI), Begriffe „Digitaler Produktpass“ und „Content Credentials“, neues Dossier zu EU-Regeln. Gleicher Klick-Check, unauffällig. Artifact: dieselben Meldungen und Begriffe eingefügt, Syntax geprüft; die Ansicht bei 400 px im echten Viewer nicht geprüft (ganze Seite hätte geladen werden müssen). Quellenseiten von heise, t3n und Google-Blog lassen sich hier teils nicht öffnen (robots.txt oder Freigabe); aufgenommen wurde nur, was an der Quelle gelesen werden konnte.

**Next Level (vorgeschlagen):** „KI-Sichtbarkeit“-Kachel im Briefing: Florian trägt einmal im Monat KI-Klicks und Impression Share aus der Search Console ein (nur lokal gespeichert), KIRA zeigt den Verlauf als Mini-Diagramm neben dem Kompass und erinnert am Monatsersten.

## 2026-12-10
**Geprüft:** Workflow-Läufe (10 grün), 33 Tests, Build mit Rohdaten vom Zweig `daten` plus chat/, Startseite, alle 10 Radar-Tabs, alle Unterseiten, LinkedIn („Post bauen“, „Deine Meinung“, „Mit Flovo-Bot“ nennt Skill flovo-bot), Begriffe (neue Einträge gefunden), Suche – bei 390 × 844 und 1280 × 800. Keine Seitenfehler, keine Schleifen (Mutationen in 3 s Ruhe unauffällig), kein waagrechtes Überlaufen. Einzige Konsolenmeldung: Google Fonts im Test absichtlich blockiert.
**Nicht geprüft:** Quellen der neuen Meldungen direkt (WebFetch ohne Freigabe); Fakten nur aus Feed-Texten und mehreren Suchtreffern.

**Behoben:** nichts nötig.

**Next Level (vorgeschlagen):** „Fristen-Wecker“: Termine der Art „Frist“ aus dem Ausblick (z. B. Meta Graph API 21.1., Dependabot 1.2.) mit einem Tipp als Kalender-Datei (.ics) speichern oder in den LinkedIn-Kalender übernehmen, mit Erinnerung 7 Tage vorher.

## 2026-12-09
**Geprüft:** Workflow-Läufe (15 grün) und Build-Log, 33 Tests, Build, alle Seiten und Radar-Tabs bei 390 × 844 und 1280 × 800 mit Beispieldaten (keine Fehler, keine Schleifen, kein Überlaufen), Klickwege (Kompass, Heiß-Karte, Neu-in-KIRA, Alle News, Suche, Begriffe-Dialog, LinkedIn „Post bauen“/„Mit Flovo-Bot“ nennt Skill flovo-bot).
**Nicht geprüft:** Inhalte der Live-JSONs (WebFetch wieder ohne Freigabe). Laut Build-Log: 21/23 Live-Feeds, 12/13 Markt-Feeds, 9/9 Skill-Sammlungen.

**Behoben** (Commit „KIRA-Pflege 9.12.“):
- Kompass: Meldungspunkte lagen über den Richtungsnamen (z. B. „Modelle“ kaum lesbar). Namen jetzt obenauf mit dunklem Rand.
- Service Worker: Antwortet der Server mit Fehler (z. B. während eines Deploys), zeigt die App die gespeicherte Fassung statt einer Fehlerseite.
- Claude-Skills: Laden der Live-Liste bricht nach 10 s ab statt ewig zu warten.

**Offen:** Geplante Läufe weiter nur alle 8 bis 13 Stunden (GitHub-Drosselung). 2 Live-Feeds und 1 Markt-Feed antworten nicht.

**Next Level (umgesetzt am 9.12. auf Florians Wunsch):** „Die Woche in 60 Sekunden“: Story-Modus wie bei Instagram, aus dem Briefing (Kompass, Heiß gerade, Fazit) 6 bis 8 Vollbild-Karten zum Durchtippen, letzte Karte mit fertigem LinkedIn-Hook. Knopf unter dem Kompass-Satz, pulsiert bei neuem Briefing (localStorage `kira-story-gesehen`).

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
