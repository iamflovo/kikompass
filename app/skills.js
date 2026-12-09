// Claude-Skills: was ein Skill ist, was /skill bringt, die beliebtesten Skills mit Nutzen für den Alltag
// und ein Baukasten für eigene Skills. Kennzahlen (Sterne, neue Skills) kommen aus skills-live.json,
// die beim Bauen der Seite alle paar Stunden frisch von GitHub geholt wird.
(() => {
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const KEY = 'kompass-skills';
const notify = () => document.dispatchEvent(new CustomEvent('kompass:labs'));

async function copy(text, button, source) {
  const label = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Kopiert ✓'; }
  catch {
    if (source) { const r = document.createRange(); r.selectNodeContents(source); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    button.textContent = 'Markiert – jetzt kopieren';
  }
  button.classList.add('done');
  setTimeout(() => { button.textContent = label; button.classList.remove('done'); }, 2200);
}
function copyBlock(title, text) {
  const box = el('div', null, 'lab-copy');
  const head = el('div', null, 'lab-copy-head');
  const pre = el('pre', text);
  const btn = el('button', 'Kopieren', 'lab-btn'); btn.type = 'button';
  btn.addEventListener('click', () => void copy(pre.textContent, btn, pre));
  head.append(el('b', title), btn);
  box.append(head, pre);
  return {box, pre};
}

// ---------------------------------------------------------------------
// Katalog
// ---------------------------------------------------------------------
const QUELLEN = {
  A: {label:'Anthropic offiziell', farbe:'#ff9a5c', wo:'claude.ai, Desktop-App, Claude Code, API'},
  K: {label:'Anthropic Plugins', farbe:'#ffd24a', wo:'Cowork und Claude Code (als Plugin)'},
  C: {label:'In Claude Code eingebaut', farbe:'#7fe3ff', wo:'Claude Code (Terminal, Desktop, Web)'},
  S: {label:'Community · Superpowers', farbe:'#c79bff', wo:'Claude Code (als Plugin)'},
};
const KATS = [
  ['top', 'Top 12'], ['fuer', 'Für dich'], ['vertrieb', 'Vertrieb'], ['marketing', 'Marketing & Shop'],
  ['dokumente', 'Dokumente'], ['daten', 'Daten & Service'], ['design', 'Design'], ['code', 'Claude Code'], ['alle', 'Alle'],
];
// S(id, quelle, kategorie, repo, beliebtheit 1–5, für dich?, titel, was, nutzen, beispiel)
const S = (id, q, kat, repo, pop, fuer, titel, was, nutzen, beispiel) => ({id, q, kat, repo, pop, fuer, titel, was, nutzen, beispiel});
const SKILLS = [
  // Dokumente
  S('pptx', 'A', 'dokumente', 'anthropic', 5, true, 'PowerPoint-Präsentationen', 'Erstellt und bearbeitet echte .pptx-Dateien mit Layouts, Diagrammen und Sprechernotizen, statt nur Text für Folien zu liefern.', 'Saisonstart, Händlertreffen oder Monatszahlen: Du beschreibst den Inhalt, Claude liefert eine fertige Datei zum Weiterbearbeiten.', '/pptx Erstelle 8 Folien zum Start der E-Bike-Saison mit Sortiment, Zielen und Aktionen'),
  S('xlsx', 'A', 'dokumente', 'anthropic', 5, true, 'Excel-Tabellen', 'Liest, bereinigt und baut .xlsx-Dateien mit Formeln, Formatierung und Diagrammen.', 'Artikellisten prüfen, Preisvergleiche rechnen, Bestandsauswertungen erstellen, ohne Formeln selbst zu bauen.', '/xlsx Prüfe diese Artikelliste auf fehlende EAN, Gewicht und Akkukapazität und markiere die Lücken'),
  S('docx', 'A', 'dokumente', 'anthropic', 5, true, 'Word-Dokumente', 'Erstellt und bearbeitet .docx-Dateien, auch mit Änderungsverfolgung, Kommentaren und Vorlagen.', 'Angebote, Konzepte und Richtlinien direkt als Word-Datei, im sauberen Layout statt Copy-and-paste.', '/docx Schreibe ein zweiseitiges Konzept für einen KI-Pilot im Kundenservice'),
  S('pdf', 'A', 'dokumente', 'anthropic', 5, true, 'PDF-Werkzeug', 'Liest Text und Tabellen aus PDFs, füllt Formulare aus, fügt Dateien zusammen und erstellt neue PDFs.', 'Herstellerkataloge, Preislisten und Datenblätter auslesen und in Tabellen übernehmen.', '/pdf Lies aus diesem Herstellerkatalog alle Modelle mit Akku (Wh), Motor (Nm) und UVP aus'),
  S('doc-coauthoring', 'A', 'dokumente', 'anthropic', 3, false, 'Gemeinsam schreiben', 'Führt Schritt für Schritt durch ein längeres Dokument: Ziel klären, Gliederung, Abschnitte, Überarbeitung.', 'Für Konzepte und Entscheidungsvorlagen, bei denen du mitdenken willst, statt einen fertigen Block zu bekommen.', '/doc-coauthoring Entscheidungsvorlage: eigenes ERP, Anforderungen an den Shop-Abgleich'),
  S('internal-comms', 'A', 'dokumente', 'anthropic', 3, true, 'Interne Kommunikation', 'Schreibt Statusberichte, Rundmails, FAQs und Updates im passenden Ton für das Team.', 'Wöchentliche Updates zum ERP-Projekt oder zu neuen KI-Regeln in wenigen Minuten.', '/internal-comms Wochen-Update zum ERP-Projekt: erledigt, nächste Schritte, offene Fragen'),
  // Vertrieb
  S('call-prep', 'K', 'vertrieb', 'sales', 5, true, 'Gesprächsvorbereitung', 'Stellt vor einem Termin zusammen, was über das Gegenüber bekannt ist, und schlägt Fragen, Ziele und nächste Schritte vor.', 'Vor Gesprächen mit Firmenkunden, Dienstrad-Partnern oder Herstellern in fünf Minuten startklar.', '/call-prep Termin mit einer Firma, die Dienstrad-Leasing für 120 Mitarbeitende plant'),
  S('account-research', 'K', 'vertrieb', 'sales', 4, true, 'Firmen-Recherche', 'Recherchiert ein Unternehmen: Geschäft, aktuelle Meldungen, Ansprechpartner-Rollen und mögliche Anknüpfungspunkte.', 'Firmenkunden für Dienstrad- oder Flottenangebote gezielt vorbereiten.', '/account-research Mittelständler mit 300 Mitarbeitenden, Thema betriebliche Mobilität'),
  S('draft-outreach', 'K', 'vertrieb', 'sales', 5, true, 'Erstansprache schreiben', 'Entwirft persönliche Anschreiben und Nachfass-Mails, abgestimmt auf Rolle und Anlass.', 'Statt Serienmails: kurze, persönliche Nachrichten an Firmenkunden oder Partner.', '/draft-outreach Erste Mail an die Personalleitung zum Thema Dienstrad-Leasing'),
  S('handle-objection', 'K', 'vertrieb', 'sales', 4, true, 'Einwände behandeln', 'Liefert Antworten auf typische Einwände mit Begründung, Rückfrage und nächstem Schritt.', 'Einwände wie „zu teuer“ oder „wir haben schon einen Anbieter“ souverän beantworten.', '/handle-objection Kunde sagt: Online ist das E-Bike 300 Euro günstiger'),
  S('call-summary', 'K', 'vertrieb', 'sales', 4, true, 'Gesprächsnotiz', 'Macht aus Notizen oder Mitschrift eine Zusammenfassung mit Entscheidungen, Aufgaben und Folgemail.', 'Nach Terminen sofort eine saubere Notiz fürs CRM und eine Danke-Mail.', '/call-summary Hier meine Stichpunkte aus dem Termin: …'),
  S('pipeline-review', 'K', 'vertrieb', 'sales', 3, true, 'Pipeline prüfen', 'Geht offene Chancen durch, erkennt Risiken und schlägt die nächsten Schritte je Deal vor.', 'Einmal pro Woche Klarheit, welche Firmenkunden-Anfragen Aufmerksamkeit brauchen.', '/pipeline-review Hier die offenen Anfragen als Tabelle: …'),
  S('competitive-intelligence', 'K', 'vertrieb', 'sales', 4, true, 'Wettbewerb beobachten', 'Fasst zusammen, wie sich Wettbewerber positionieren, und leitet Argumente für das eigene Angebot ab.', 'Online-Händler und Direktvertrieb der Marken einordnen und eigene Stärken klar machen.', '/competitive-intelligence Vergleiche drei Online-Shops für E-Bikes: Service, Lieferzeit, Beratung'),
  S('lead-triage', 'K', 'vertrieb', 'sales', 3, true, 'Anfragen sortieren', 'Bewertet eingehende Anfragen nach Passung und Dringlichkeit und schlägt die Reaktion vor.', 'Shop- und Kontaktformular-Anfragen schnell priorisieren.', '/lead-triage Hier die Anfragen dieser Woche (ohne Namen): …'),
  S('daily-briefing', 'K', 'vertrieb', 'sales', 3, true, 'Tagesbriefing', 'Fasst morgens Termine, offene Aufgaben und wichtige Signale zu einer kurzen Übersicht zusammen.', 'Der Tag startet mit einer Liste, was heute wirklich wichtig ist.', '/daily-briefing'),
  // Marketing & Shop
  S('seo-ai-visibility', 'K', 'marketing', 'smb', 5, true, 'Sichtbarkeit in KI-Suche', 'Prüft, wie gut ein Unternehmen in Google und in KI-Assistenten wie ChatGPT oder Claude gefunden wird, und schlägt Verbesserungen vor.', 'Passt direkt zum llms.txt-Generator und Produktseiten-Check: Wo taucht der Shop in KI-Antworten auf?', '/seo-ai-visibility Prüfe die Sichtbarkeit unseres Shops für „E-Bike kaufen mit Beratung“'),
  S('seo-audit', 'K', 'marketing', 'marketing', 4, true, 'SEO-Prüfung', 'Untersucht Seiten auf Suchbegriffe, Struktur, Inhalte und technische Schwächen und priorisiert die Maßnahmen.', 'Kategorieseiten für E-Bikes, Lastenräder und Zubehör gezielt verbessern.', '/seo-audit Kategorie Lastenräder: Was fehlt für bessere Platzierungen?'),
  S('content-creation', 'K', 'marketing', 'marketing', 4, true, 'Inhalte erstellen', 'Schreibt Blogartikel, Newsletter, Landingpages und Social-Posts in einheitlicher Markenstimme.', 'Ratgeber wie „Welches E-Bike passt zu mir?“ in einem Bruchteil der Zeit.', '/content-creation Ratgeber: Akku im Winter richtig lagern, 600 Wörter'),
  S('email-sequence', 'K', 'marketing', 'marketing', 3, true, 'E-Mail-Strecken', 'Plant und schreibt mehrteilige E-Mail-Folgen mit Betreff, Zeitpunkt und Ziel je Mail.', 'Nach dem Kauf: Einweisung, Inspektion nach 300 km, Zubehör-Tipps, Bewertungsbitte.', '/email-sequence 4 Mails nach dem E-Bike-Kauf bis zur ersten Inspektion'),
  S('campaign-plan', 'K', 'marketing', 'marketing', 3, true, 'Kampagnen planen', 'Baut einen Kampagnenplan mit Ziel, Zielgruppe, Kanälen, Zeitplan und Kennzahlen.', 'Saisonaktionen wie Frühjahrs-Check oder Dienstrad-Wochen sauber planen.', '/campaign-plan Frühjahrs-Inspektion: Ziel 200 Termine im März'),
  S('review-reputation', 'K', 'marketing', 'smb', 4, true, 'Bewertungen managen', 'Wertet Kundenbewertungen aus und formuliert passende Antworten, auch auf Kritik.', 'Google-Bewertungen schnell, freundlich und ohne Rechtfertigungston beantworten.', '/review-reputation Antworte auf diese 2-Sterne-Bewertung zur Wartezeit in der Werkstatt: …'),
  S('social-content-engine', 'K', 'marketing', 'smb', 3, true, 'Social-Media-Plan', 'Erstellt einen Redaktionsplan mit fertigen Beiträgen für mehrere Kanäle.', 'Ergänzt die LinkedIn-Prompts für Instagram und Facebook des Ladens.', '/social-content-engine 4 Wochen Beiträge rund um Saisonstart und Probefahrten'),
  S('speed-to-lead', 'K', 'marketing', 'smb', 3, true, 'Schnell auf Anfragen reagieren', 'Hilft, neue Anfragen sofort und passend zu beantworten, damit keine Interessenten verloren gehen.', 'Probefahrt- und Beratungsanfragen in Minuten statt Tagen beantworten.', '/speed-to-lead Anfrage: Probefahrt Lastenrad am Samstag, Familie mit zwei Kindern'),
  S('inventory-planner', 'K', 'marketing', 'smb', 3, true, 'Bestand planen', 'Schätzt Bedarf aus Verkaufszahlen und Saison und schlägt Nachbestellungen vor.', 'Vorbestellungen für die Saison und Ersatzteile im Werkstattlager besser planen.', '/inventory-planner Hier die Verkäufe je Modell der letzten 12 Monate: …'),
  // Daten & Service
  S('analyze', 'K', 'daten', 'data', 4, true, 'Daten auswerten', 'Beantwortet Fragen an Tabellen und Exporte mit Rechnung, Erklärung und Diagramm.', 'Shop-Exporte, Werkstattzahlen oder Retouren ohne Pivot-Tabellen verstehen.', '/analyze Welche Kategorien hatten die meisten Retouren und warum?'),
  S('sql-queries', 'K', 'daten', 'data', 3, true, 'SQL schreiben', 'Schreibt und erklärt Datenbankabfragen und prüft sie auf typische Fehler.', 'Fürs eigene ERP: Abfragen auf Artikel, Bestände und Aufträge, verständlich kommentiert.', '/sql-queries Alle Artikel ohne Bild und ohne Gewicht, sortiert nach Bestand'),
  S('build-dashboard', 'K', 'daten', 'data', 3, true, 'Dashboard bauen', 'Baut aus Daten ein interaktives Dashboard mit Kennzahlen und Diagrammen.', 'Wochenzahlen für Shop, Werkstatt und Verkauf auf einen Blick.', '/build-dashboard Shop-Kennzahlen der letzten 8 Wochen: Umsatz, Bestellungen, Retouren'),
  S('draft-response', 'K', 'daten', 'support', 4, true, 'Kundenantworten', 'Entwirft Antworten auf Kundenanfragen im richtigen Ton, mit allen nötigen Infos.', 'Fragen zu Lieferzeit, Garantie oder Werkstatt freundlich und vollständig beantworten.', '/draft-response Kunde fragt, warum sein Akku nach 2 Jahren nur noch 70 % hat'),
  S('kb-article', 'K', 'daten', 'support', 3, true, 'Hilfeartikel schreiben', 'Macht aus wiederkehrenden Fragen verständliche Wissensartikel.', 'FAQ für Shop und Werkstatt aufbauen, die auch KI-Assistenten gut lesen können.', '/kb-article Wie lade und lagere ich meinen E-Bike-Akku richtig?'),
  S('ticket-triage', 'K', 'daten', 'support', 3, false, 'Anfragen einordnen', 'Ordnet Service-Anfragen nach Thema und Dringlichkeit und leitet sie richtig weiter.', 'Postfach für Service und Werkstatt schneller abarbeiten.', '/ticket-triage Hier 20 Anfragen aus dem Servicepostfach (ohne Namen): …'),
  // Design
  S('frontend-design', 'A', 'design', 'anthropic', 5, true, 'Oberflächen gestalten', 'Gestaltet Webseiten und Apps mit eigenständigem, modernem Design statt Standard-Look.', 'Landingpages für Aktionen oder Oberflächen fürs eigene ERP, die nicht nach Baukasten aussehen.', '/frontend-design Landingpage für unsere Dienstrad-Aktion, mobil zuerst'),
  S('canvas-design', 'A', 'design', 'anthropic', 4, false, 'Plakate und Grafiken', 'Erstellt Plakate, Flyer und Grafiken als PNG oder PDF mit durchdachtem Layout.', 'Aushänge für Laden und Werkstatt, ohne Designprogramm.', '/canvas-design A4-Plakat: Frühjahrs-Check jetzt buchen'),
  S('brand-guidelines', 'A', 'design', 'anthropic', 3, false, 'Markenregeln anwenden', 'Wendet Farben, Schriften und Tonalität einer Marke einheitlich auf Dokumente und Grafiken an.', 'Alles, was Claude erstellt, sieht nach euch aus. Lässt sich mit eigenen Regeln nachbauen.', '/brand-guidelines Wende unsere Farben und Schriften auf diese Präsentation an'),
  S('theme-factory', 'A', 'design', 'anthropic', 3, false, 'Design-Themen', 'Bietet fertige Farb- und Schriftthemen für Folien, Dokumente und Seiten.', 'Schneller ein stimmiges Aussehen für interne Unterlagen.', '/theme-factory Gib dieser Präsentation ein ruhiges, modernes Thema'),
  S('web-artifacts-builder', 'A', 'design', 'anthropic', 3, false, 'Mini-Apps bauen', 'Baut aufwendigere interaktive Artifacts mit mehreren Bausteinen.', 'Kleine Rechner und Werkzeuge, etwa für Leasingraten oder Rahmengrößen.', '/web-artifacts-builder Rahmengrößen-Rechner mit Schrittlänge und Körpergröße'),
  S('algorithmic-art', 'A', 'design', 'anthropic', 2, false, 'Generative Kunst', 'Erzeugt Kunstwerke aus Code, zum Beispiel Muster und Animationen.', 'Eher zum Ausprobieren, etwa für Hintergründe oder Social-Media-Grafiken.', '/algorithmic-art Fließende Linien in Rot und Violett, wie Fahrspuren'),
  // Claude Code & Bauen
  S('skill-creator', 'A', 'code', 'anthropic', 5, true, 'Eigene Skills bauen', 'Hilft, eigene Skills zu entwerfen, zu testen und zu verbessern, inklusive Beschreibung, damit Claude sie zuverlässig nutzt.', 'Der Einstieg für eigene Skills: LinkedIn-Stimme, Produkttexte oder Werkstatt-Antworten.', '/skill-creator Baue einen Skill, der Produktbeschreibungen für E-Bikes aus Datenblättern schreibt'),
  S('mcp-builder', 'A', 'code', 'anthropic', 4, true, 'Connectoren bauen', 'Führt durch den Bau eines MCP-Servers, über den Claude auf eigene Systeme zugreift.', 'Später für das eigene ERP: Claude liest Artikel oder Bestände direkt, mit klaren Rechten.', '/mcp-builder MCP-Server, der Artikel und Bestände aus unserer ERP-Schnittstelle liest'),
  S('claude-api', 'A', 'code', 'anthropic', 4, false, 'Claude-API nutzen', 'Wissen zu Modellen, Preisen, Tools und Caching der Claude-API, damit Code von Anfang an stimmt.', 'Wenn KI-Funktionen direkt ins ERP oder in den Shop sollen.', '/claude-api Wie baue ich eine Produkttext-Funktion mit Caching?'),
  S('webapp-testing', 'A', 'code', 'anthropic', 3, false, 'Web-Apps testen', 'Testet Weboberflächen automatisch im Browser und meldet Fehler mit Screenshots.', 'Shop oder ERP-Oberfläche nach Änderungen automatisch durchklicken lassen.', '/webapp-testing Prüfe den Checkout auf Fehler'),
  S('init', 'C', 'code', null, 4, false, 'Projekt einrichten', 'Liest ein Projekt und legt eine CLAUDE.md mit Aufbau, Befehlen und Regeln an.', 'Jede neue Sitzung kennt sofort die Regeln eures Projekts.', '/init'),
  S('code-review', 'C', 'code', null, 5, true, 'Code prüfen', 'Prüft Änderungen auf echte Fehler, bevor sie live gehen, in mehreren Gründlichkeitsstufen.', 'Mehr Sicherheit beim eigenen ERP, bevor Änderungen online gehen.', '/code-review'),
  S('security-review', 'C', 'code', null, 4, true, 'Sicherheitsprüfung', 'Sucht in Änderungen nach Sicherheitslücken wie offenen Schlüsseln oder unsicheren Eingaben.', 'Pflicht, wenn Kundendaten oder Schnittstellen im Spiel sind.', '/security-review'),
  S('simplify', 'C', 'code', null, 3, false, 'Code vereinfachen', 'Räumt geänderten Code auf: Doppeltes zusammenführen, Unnötiges streichen.', 'Hält den Code des eigenen ERP schlank und wartbar.', '/simplify'),
  S('loop', 'C', 'code', null, 3, false, 'Wiederholen', 'Führt eine Aufgabe in festen Abständen erneut aus, etwa alle 10 Minuten.', 'Zum Beispiel einen Import oder eine Prüfung im Blick behalten.', '/loop 10m Prüfe, ob der Artikelimport fertig ist'),
  S('schedule', 'C', 'code', null, 3, true, 'Zeitgesteuerte Agenten', 'Plant Aufgaben, die Claude regelmäßig in der Cloud erledigt, etwa jeden Morgen.', 'Ein tägliches KI-Briefing oder eine wöchentliche Datenprüfung, ohne daran zu denken.', '/schedule Jeden Montag 8 Uhr: KI-News für den Fahrradhandel zusammenfassen'),
  // Arbeitsweise (Community)
  S('brainstorming', 'S', 'code', 'superpowers', 5, true, 'Erst denken, dann bauen', 'Klärt vor dem Bauen mit gezielten Fragen Ziel, Varianten und Entwurf.', 'Verhindert, dass Claude in die falsche Richtung baut, gerade bei ERP-Funktionen.', '/brainstorming Funktion: Bestandsabgleich zwischen ERP und Shop'),
  S('writing-plans', 'S', 'code', 'superpowers', 4, false, 'Pläne schreiben', 'Zerlegt Vorhaben in kleine, prüfbare Schritte mit klaren Dateien und Tests.', 'Große Vorhaben bleiben überschaubar und lassen sich abarbeiten.', '/writing-plans Import der Lieferantenpreise ins ERP'),
  S('systematic-debugging', 'S', 'code', 'superpowers', 5, true, 'Fehler systematisch finden', 'Sucht Fehlerursachen Schritt für Schritt mit Hypothesen und Belegen, statt zu raten.', 'Spart Stunden, wenn ein Import oder Abgleich plötzlich nicht mehr läuft.', '/systematic-debugging Der Bestandsabgleich überträgt seit gestern keine Varianten mehr'),
  S('test-driven-development', 'S', 'code', 'superpowers', 4, false, 'Test zuerst', 'Schreibt erst einen Test, dann den Code, der ihn besteht.', 'Weniger Rückschläge bei Preis- und Bestandslogik.', '/test-driven-development Preisregel: Staffelrabatt für Firmenkunden'),
  S('verification-before-completion', 'S', 'code', 'superpowers', 4, false, 'Erst prüfen, dann fertig melden', 'Claude meldet nichts als erledigt, bevor es tatsächlich geprüft wurde.', 'Mehr Verlass auf „ist fertig“.', '/verification-before-completion'),
];
const byId = new Map(SKILLS.map(s => [s.id, s]));

const VERGLEICH = [
  ['Prompt', 'Eine einmalige Anweisung im Chat.', 'Musst du jedes Mal neu schreiben oder kopieren.'],
  ['Projekt', 'Ein Chatraum mit Dateien und festen Anweisungen.', 'Gilt nur in diesem Projekt.'],
  ['Skill', 'Wiederverwendbares Können: Anleitung, Vorlagen und Skripte in einem Ordner.', 'Funktioniert überall, wird automatisch oder per /name geladen.'],
  ['Connector (MCP)', 'Zugang zu einem System wie Kalender, CRM oder ERP.', 'Liefert Daten, aber kein Vorgehen.'],
  ['Plugin', 'Paket aus Skills, Befehlen und Connectoren.', 'Ein Klick installiert ein ganzes Arbeitsfeld, etwa Vertrieb.'],
];

// ---------------------------------------------------------------------
// Eigene Skills: Vorlagen für SKILL.md
// ---------------------------------------------------------------------
const liste = v => (Array.isArray(v) ? v : String(v || '').split(/[\n,;]+/)).map(x => String(x).trim()).filter(Boolean);
function linkedinProfil() { try { return JSON.parse(localStorage.getItem('kompass-linkedin-profil') || '{}'); } catch { return {}; } }
const VORLAGEN = [
  {id:'linkedin', titel:'LinkedIn-Posts in meiner Stimme', name:'linkedin-stimme', bau(extra) {
    const p = linkedinProfil();
    const rolle = p.rolle || 'Digital Sales, E-Commerce und ERP im Fahrrad- und E-Bike-Handel';
    const phrasen = liste(p.phrasen), tabu = liste(p.tabu);
    return {
      beschreibung:'Schreibt LinkedIn-Posts für mein persönliches Profil in meiner Stimme. Verwenden, wenn ich einen LinkedIn-Post, eine Hook oder einen Kommentar zu KI, Vertrieb, E-Commerce oder ERP möchte.',
      text:[
        '# LinkedIn-Posts in meiner Stimme', '',
        '## Wer ich bin', '- Rolle: ' + rolle,
        p.ueber ? '- Hintergrund: ' + p.ueber : '- Hintergrund: Praktiker im Handel, der KI im Alltag ausprobiert und ehrlich darüber berichtet.',
        p.haltung ? '- Haltung: ' + p.haltung : '- Haltung: Praxis vor Hype, klare Meinung, Fehler offen teilen.',
        '- Zielgruppe: ' + (p.zielgruppe || 'Menschen aus Handel, Vertrieb, E-Commerce und Mittelstand'), '',
        '## Stil', '- Ich-Form, ' + (p.anrede === 'sie' ? 'Leser mit Sie ansprechen' : 'Leser duzen') + ', Ton: ' + (p.ton || 'nahbar') + '.',
        '- Erste Zeile höchstens 140 Zeichen, sie muss neugierig machen.', '- Kurze Absätze (1–3 Sätze), insgesamt 900–1.500 Zeichen.',
        '- Emojis: ' + (p.emojis || 'wenig') + '. 3–5 Hashtags am Ende, kein Link im Text (Link in den ersten Kommentar).',
        '- Schluss mit einer echten Frage an die Leser.',
        phrasen.length ? '- Typische Formulierungen von mir: ' + phrasen.join(', ') : '',
        '- Nie verwenden: ' + (tabu.length ? tabu.join(', ') + ', ' : '') + 'Gamechanger, in der heutigen Zeit, spannende Reise, Synergien.', '',
        '## Vorgehen', '1. Frage nach Thema, eigenem Erlebnis und meiner Meinung, wenn sie fehlen.', '2. Schreibe 3 Hook-Varianten und dann den Post zur besten.', '3. Prüfe am Ende die Stilregeln und nenne kurz, was du geprüft hast.',
        '4. Erfinde keine Zahlen, Kunden oder Erlebnisse. Fehlt etwas, frag nach.',
        p.beispiele ? '\n## Beispiel-Posts von mir\n' + p.beispiele : '',
        extra ? '\n## Zusätzlich\n' + extra : '',
      ].filter(x => x !== '').join('\n'),
    };
  }},
  {id:'produkttext', titel:'Produkttexte für Fahrräder', name:'fahrrad-produkttext', bau(extra) { return {
    beschreibung:'Schreibt Produktbeschreibungen für Fahrräder und E-Bikes aus Datenblättern. Verwenden, wenn Produkttexte, Kurzbeschreibungen oder Merkmalslisten für den Shop gebraucht werden.',
    text:['# Produkttexte für Fahrräder', '', '## Eingabe', 'Datenblatt, Herstellertext oder Tabellenzeile eines Modells.', '',
      '## Ausgabe', '1. Kurzbeschreibung (2 Sätze, für Kategorieseiten)', '2. Langtext (120–180 Wörter): Für wen, wofür, was macht das Rad besonders', '3. Merkmalsliste mit Einheiten: Motor (Nm), Akku (Wh), Reichweite laut Hersteller, Gewicht (kg), zulässiges Gesamtgewicht (kg), Rahmenhöhen, Schaltung, Bremsen', '4. Drei häufige Kundenfragen mit Antwort', '',
      '## Regeln', '- Nur Angaben aus der Eingabe verwenden, nichts erfinden. Fehlt ein Wert, schreibe „fehlt im Datenblatt“.', '- Keine Superlative ohne Beleg, keine Preise, keine Lieferzeiten.', '- Klare Sprache, Leser duzen, Fachbegriffe kurz erklären.', '- Eine Liste fehlender Pflichtangaben ans Ende stellen.',
      extra ? '\n## Zusätzlich\n' + extra : ''].filter(x => x !== '').join('\n') }; }},
  {id:'werkstatt', titel:'Antworten für Service und Werkstatt', name:'werkstatt-antworten', bau(extra) { return {
    beschreibung:'Beantwortet Kundenanfragen zu Werkstatt, Inspektion, Garantie und Akku freundlich und vollständig. Verwenden, wenn eine Service-Mail oder Nachricht beantwortet werden soll.',
    text:['# Antworten für Service und Werkstatt', '', '## Ton', 'Freundlich, ruhig, lösungsorientiert. Leser duzen, außer die Anfrage siezt.', '',
      '## Aufbau', '1. Danke und Anliegen in einem Satz aufgreifen', '2. Antwort oder nächster Schritt', '3. Was der Kunde mitbringen oder vorbereiten soll', '4. Freundlicher Abschluss mit Angebot zur Rückfrage', '',
      '## Regeln', '- Keine festen Termine, Preise oder Garantiezusagen erfinden. Platzhalter wie [Termin] verwenden.', '- Bei Akku- oder Sicherheitsthemen immer auf Prüfung in der Werkstatt hinweisen.', '- Keine Kundendaten in andere Antworten übernehmen.', '- Höchstens 150 Wörter.',
      extra ? '\n## Zusätzlich\n' + extra : ''].filter(x => x !== '').join('\n') }; }},
  {id:'briefing', titel:'KI-Wochenbriefing für den Handel', name:'ki-wochenbriefing', bau(extra) { return {
    beschreibung:'Fasst KI-Neuigkeiten der Woche für den Fahrrad- und E-Bike-Handel zusammen. Verwenden, wenn ein Wochenrückblick oder Briefing zu KI-News gewünscht ist.',
    text:['# KI-Wochenbriefing für den Handel', '', '## Vorgehen', '1. Suche die wichtigsten KI-Meldungen der letzten 7 Tage aus seriösen Quellen.', '2. Wähle höchstens 5 aus, die für Handel, Vertrieb, E-Commerce oder ERP relevant sind.', '3. Je Meldung: Was ist passiert (1 Satz), was heißt das für uns (1–2 Sätze), Quelle mit Datum.', '4. Zum Schluss: eine Sache, die wir diese Woche ausprobieren könnten.', '',
      '## Regeln', '- Nur belegbare Meldungen mit Link, keine Gerüchte.', '- Deutsch, klar, ohne Fachjargon.', '- Höchstens 350 Wörter.',
      extra ? '\n## Zusätzlich\n' + extra : ''].filter(x => x !== '').join('\n') }; }},
];
function skillMd(vorlage, name, extra) {
  const r = vorlage.bau(extra);
  const n = (name || vorlage.name).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || vorlage.name;
  return {name:n, md:'---\nname: ' + n + '\ndescription: ' + r.beschreibung + '\n---\n\n' + r.text + '\n'};
}

// ---------------------------------------------------------------------
// Live-Daten
// ---------------------------------------------------------------------
let live = null;
const fmtStars = n => n >= 1000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.', ',') + ' Tsd.' : String(n);
const fmtDate = s => { const d = new Date(s); return Number.isFinite(d.valueOf()) ? d.toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'}) : ''; };
const repoOf = id => live?.repos?.find(r => r.id === id && r.ok);
function neuEntdeckt() {
  if (!live?.repos) return [];
  const out = [];
  for (const r of live.repos) {
    if (!r.ok || r.id === 'plugins') continue;
    for (const name of r.skills) if (!byId.has(name)) out.push({name, repo:r});
  }
  return out;
}
async function loadLive() {
  try {
    const res = await fetch('skills-live.json', {cache:'no-cache', signal:AbortSignal.timeout(10000)});
    if (res.ok) live = await res.json();
  } catch {}
  document.dispatchEvent(new CustomEvent('kompass:skills'));
  notify();
}

// ---------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------
const QRANG = {A:0, K:1, C:2, S:3};
// Rangfolge: Beliebtheit, dann Nutzen für dich, dann offizielle Quellen, dann GitHub-Sterne
function rang(list) { return [...list].sort((a, b) => b.pop - a.pop || b.fuer - a.fuer || QRANG[a.q] - QRANG[b.q] || (repoOf(b.repo)?.stars || 0) - (repoOf(a.repo)?.stars || 0)); }
function auswahl(kat, q) {
  let list = SKILLS;
  if (kat === 'fuer') list = list.filter(s => s.fuer);
  else if (kat !== 'alle' && kat !== 'top') list = list.filter(s => s.kat === kat);
  if (q) {
    const t = q.toLowerCase().replace(/^\//, '');
    list = SKILLS.filter(s => [s.id, s.titel, s.was, s.nutzen].join(' ').toLowerCase().includes(t));
  }
  list = rang(list);
  return kat === 'top' && !q ? list.slice(0, 12) : list;
}

function skillCard(s, nr) {
  const d = el('details', null, 'sk-card');
  d.style.setProperty('--qc', QUELLEN[s.q].farbe);
  d.dataset.skill = s.id;
  const sum = el('summary');
  const head = el('div', null, 'sk-head');
  if (nr) head.append(el('span', String(nr), 'sk-nr'));
  const cmd = el('code', '/' + s.id, 'sk-cmd');
  head.append(cmd);
  if (s.fuer) head.append(el('span', 'Für dich', 'sk-fuer'));
  const pop = el('span', '●'.repeat(s.pop) + '○'.repeat(5 - s.pop), 'sk-pop'); pop.title = 'Beliebtheit ' + s.pop + ' von 5'; pop.setAttribute('aria-label', 'Beliebtheit ' + s.pop + ' von 5');
  head.append(pop);
  sum.append(head, el('b', s.titel, 'sk-titel'), el('span', s.was, 'sk-was'));
  const body = el('div', null, 'sk-body');
  const nutzen = el('p', null, 'sk-nutzen'); nutzen.append(el('b', 'Dein Nutzen: '), document.createTextNode(s.nutzen));
  const beispiel = copyBlock('So rufst du ihn auf', s.beispiel);
  const meta = el('div', null, 'sk-meta');
  const r = repoOf(s.repo);
  meta.append(el('span', QUELLEN[s.q].label, 'sk-quelle'), el('span', 'Nutzbar in: ' + QUELLEN[s.q].wo));
  if (r) {
    const a = el('a', '★ ' + fmtStars(r.stars) + ' auf GitHub'); a.href = 'https://github.com/' + r.repo; a.target = '_blank'; a.rel = 'noopener';
    meta.append(a);
  }
  body.append(nutzen, beispiel.box, meta);
  d.append(sum, body);
  return d;
}

function build() {
  const root = document.getElementById('sk-app');
  if (!root) return;
  const state = {kat:'top', q:'', vorlage:'linkedin', name:'', extra:'', ...store.get(KEY, {})};
  const save = () => store.set(KEY, {kat:state.kat, vorlage:state.vorlage, name:state.name, extra:state.extra});

  // 1. Was ist ein Skill?
  const intro = el('div', null, 'box sk-intro');
  const key = el('div', null, 'sk-key'); key.setAttribute('aria-hidden', 'true'); key.append(el('span', '/'), el('i', 'skill'));
  const introText = el('div', null, 'sk-intro-text');
  introText.append(el('h3', 'Was bringt dir /skill?'),
    el('p', 'Ein Skill ist ein kleines Handbuch für Claude: ein Ordner mit einer SKILL.md, also Anleitung, Regeln und Beispielen, oft mit Vorlagen und Skripten. Damit erledigt Claude eine Aufgabe jedes Mal gleich gut, ohne dass du alles neu erklärst.'));
  const vorteile = el('div', null, 'sk-vorteile');
  for (const [t, x] of [
    ['Gezielt aufrufen', 'Mit /name startest du einen Skill direkt, z. B. /pptx oder /call-prep. Ohne Schrägstrich wählt Claude ihn selbst, wenn deine Bitte zur Beschreibung passt.'],
    ['Gleichbleibende Qualität', 'Regeln, Aufbau und Tonfall stehen im Skill. Ergebnisse werden verlässlich, auch im Team.'],
    ['Spart Platz im Gedächtnis', 'Claude liest anfangs nur Name und Beschreibung. Den Rest lädt er erst, wenn er ihn braucht. So passen viele Skills gleichzeitig.'],
    ['Kann echte Dateien', 'Viele Skills bringen Skripte mit und liefern fertige Word-, Excel-, PowerPoint- oder PDF-Dateien.'],
  ]) { const v = el('div', null, 'sk-vorteil'); v.append(el('b', t), el('span', x)); vorteile.append(v); }
  intro.append(key, introText, vorteile);

  // 2. Wo einschalten?
  const wo = el('div', null, 'box');
  wo.append(el('h3', 'So nutzt du Skills'));
  const woGrid = el('div', null, 'sk-wo');
  for (const [t, schritte] of [
    ['claude.ai und App', ['Einstellungen → Funktionen öffnen und Code-Ausführung einschalten.', 'Unter Skills die Anthropic-Skills aktivieren, z. B. Excel, Word, PowerPoint, PDF.', 'Eigenen Skill als ZIP hochladen (Ordner mit SKILL.md).', 'Einfach bitten, z. B. „Mach daraus eine Präsentation“. Claude nutzt den Skill selbst.']],
    ['Claude Code', ['/ tippen: Die Liste zeigt alle Skills und Befehle.', 'Eigene Skills liegen in ~/.claude/skills/<name>/SKILL.md (für dich) oder .claude/skills/ im Projekt (fürs Team).', 'Sammlungen holen: /plugin marketplace add anthropics/skills', 'Aufrufen mit /name und Aufgabe dahinter.']],
    ['Cowork', ['Plugins aus dem Verzeichnis installieren, z. B. Vertrieb, Marketing oder Daten.', 'Jedes Plugin bringt mehrere Skills mit, aufrufbar mit /name.', 'Connectoren wie Kalender oder CRM verbinden, damit Skills mit echten Daten arbeiten.']],
  ]) {
    const c = el('div', null, 'sk-wo-card');
    const ol = el('ol'); for (const s of schritte) ol.append(el('li', s));
    c.append(el('b', t), ol); woGrid.append(c);
  }
  const sicher = el('p', 'Sicherheit: Skills können Code ausführen. Installiere nur Skills aus vertrauenswürdigen Quellen und lies die SKILL.md vorher. In Prompts und Beispielen keine echten Kundendaten verwenden.', 'lab-hint');
  wo.append(woGrid, sicher);

  // 3. Katalog
  const kat = el('div', null, 'box');
  const katHead = el('div', null, 'sk-kat-head');
  const liveInfo = el('span', '', 'sk-live');
  katHead.append(el('h3', 'Die beliebtesten Skills'), liveInfo);
  const tabs = el('div', null, 'sk-tabs'); tabs.setAttribute('role', 'tablist');
  const find = el('div', null, 'li-find');
  const input = el('input'); input.type = 'search'; input.placeholder = 'Was willst du tun? z. B. Excel, Angebot, Bewertung …'; input.setAttribute('aria-label', 'Skills durchsuchen');
  find.append(input);
  const count = el('p', '', 'sk-count'); count.setAttribute('aria-live', 'polite');
  const listBox = el('div', null, 'sk-list');
  kat.append(katHead, tabs, find, count, listBox);

  function renderTabs() {
    tabs.replaceChildren(...KATS.map(([id, label]) => {
      const n = id === 'top' ? 12 : auswahl(id, '').length;
      const b = el('button', null, 'sk-tab' + (state.kat === id && !state.q ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(state.kat === id && !state.q));
      b.append(el('span', label), el('b', String(n)));
      b.addEventListener('click', () => { state.kat = id; state.q = ''; input.value = ''; save(); renderList(); renderTabs(); });
      return b;
    }));
  }
  function renderList() {
    const list = auswahl(state.kat, state.q);
    count.textContent = state.q ? list.length + ' Treffer für „' + state.q + '“' : state.kat === 'top' ? 'Rangfolge nach Beliebtheit, Nutzen für dich und GitHub-Sternen. Tippe auf einen Skill für Nutzen und Aufruf.' : list.length + ' Skills';
    listBox.replaceChildren(...list.map((s, i) => skillCard(s, state.kat === 'top' && !state.q ? i + 1 : 0)));
    if (!list.length) listBox.append(el('p', 'Kein Skill gefunden. Vielleicht lohnt sich ein eigener: siehe Skill-Baukasten unten.', 'lab-hint'));
  }
  input.addEventListener('input', () => { state.q = input.value.trim(); renderList(); renderTabs(); });

  // 4. Live aus den Sammlungen
  const neu = el('div', null, 'box sk-neu');
  function renderLive() {
    const repos = live?.repos?.filter(r => r.ok) || [];
    liveInfo.textContent = live?.checkedAt && repos.length ? 'Live · Stand ' + new Date(live.checkedAt).toLocaleString('de-DE', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'}) : '';
    neu.replaceChildren(el('h3', 'Live aus den Skill-Sammlungen'));
    if (!repos.length) { neu.append(el('p', 'Die Live-Zahlen werden beim nächsten Abgleich geladen. Der Katalog oben funktioniert auch ohne.', 'lab-hint')); return; }
    const grid = el('div', null, 'sk-repos');
    const seen = new Set();
    for (const r of [...repos].sort((a, b) => b.stars - a.stars)) {
      const a = el('a', null, 'sk-repo'); a.href = 'https://github.com/' + r.repo; a.target = '_blank'; a.rel = 'noopener';
      a.append(el('b', r.label), el('span', (seen.has(r.repo) ? '' : '★ ' + fmtStars(r.stars) + ' · ') + (r.skills.length ? r.skills.length + ' Einträge · ' : '') + 'aktualisiert ' + fmtDate(r.pushed)));
      seen.add(r.repo); grid.append(a);
    }
    const extra = neuEntdeckt();
    neu.append(grid);
    if (extra.length) {
      neu.append(el('p', extra.length + ' weitere Skills stehen in den Sammlungen, die hier noch nicht beschrieben sind. Neue tauchen automatisch auf:', 'sk-neu-hint'));
      const chips = el('div', null, 'sk-chips');
      for (const x of extra.slice(0, 40)) {
        const r = skillRepos(x.repo);
        const a = el('a', '/' + x.name, 'sk-chip'); a.href = 'https://github.com/' + x.repo.repo + '/tree/HEAD/' + r + '/' + x.name; a.target = '_blank'; a.rel = 'noopener';
        a.title = x.repo.label; chips.append(a);
      }
      neu.append(chips);
    }
  }
  const skillRepos = r => ({anthropic:'skills', sales:'sales/skills', marketing:'marketing/skills', smb:'small-business/skills', data:'data/skills', support:'customer-support/skills', superpowers:'skills'})[r.id] || '';

  // Jetzt aktuell: neu, viel genutzt, im Gespräch, Updates
  const trend = el('div', null, 'box sk-trend');
  let trendTab = 'neu';
  const linkRow = (titel, meta, url, text, xy) => {
    const row = el('div', null, 'sk-row');
    const a = el('a', titel, 'sk-row-t'); if (/^https:\/\//.test(url || '')) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
    const info = el('div', null, 'sk-row-i'); info.append(a, el('small', meta)); if (text) info.append(el('span', text));
    row.append(info);
    if (xy && window.kompassPrompts) {
      const b = el('button', 'Post-Prompt', 'sk-row-btn'); b.type = 'button'; b.title = 'LinkedIn-Prompt zu diesem Thema';
      b.addEventListener('click', () => window.kompassPrompts.thema(xy));
      row.append(b);
    }
    return row;
  };
  function trendDaten() {
    const neuOffiziell = [];
    for (const r of live?.repos || []) {
      if (!r.ok || r.id === 'plugins') continue;
      for (const n of r.skills) {
        const f = live.firstSeen?.[r.id + '/' + n];
        if (f && f !== 'basis' && (Date.now() - new Date(f)) / 864e5 <= 30) neuOffiziell.push({n, r, f});
      }
    }
    const radarNews = (window.kompassRadar?.fresh?.() || []).filter(i => /skill|claude code|cowork|plugin|agent sdk|mcp/i.test(i.title + ' ' + (i.summary || ''))).slice(0, 6);
    return {neuOffiziell, auf:live?.aufsteiger || [], beliebt:live?.beliebt || [], hn:live?.gespraech || [], radarNews, upd:live?.updates || []};
  }
  function renderTrend() {
    const d = trendDaten();
    const tabsDef = [['neu', 'Neu', d.neuOffiziell.length + d.auf.length], ['beliebt', 'Viel genutzt', d.beliebt.length], ['gespraech', 'Im Gespräch', d.hn.length + d.radarNews.length], ['updates', 'Updates', d.upd.length]];
    const head = el('div', null, 'sk-kat-head'); head.append(el('h3', 'Jetzt aktuell bei Skills'), el('span', liveInfo.textContent, 'sk-live'));
    const tb = el('div', null, 'sk-tabs');
    for (const [id, label, n] of tabsDef) {
      const b = el('button', null, 'sk-tab' + (trendTab === id ? ' on' : '')); b.type = 'button';
      b.append(el('span', label), el('b', String(n)));
      b.addEventListener('click', () => { trendTab = id; renderTrend(); });
      tb.append(b);
    }
    const body = el('div', null, 'sk-rows');
    const stern = n => '★ ' + fmtStars(n);
    if (!live) body.append(el('p', 'Die aktuellen Daten werden beim nächsten Abgleich geladen.', 'lab-hint'));
    else if (trendTab === 'neu') {
      body.append(el('p', 'Neu in den offiziellen Sammlungen (letzte 30 Tage)', 'sk-sub'));
      if (d.neuOffiziell.length) for (const x of d.neuOffiziell) body.append(linkRow('/' + x.n, x.r.label + ' · entdeckt ' + fmtDate(x.f), 'https://github.com/' + x.r.repo, '', 'Der neue Claude-Skill /' + x.n + ' und was er im Arbeitsalltag bringt'));
      else body.append(el('p', 'Seit dem letzten Abgleich keine neuen offiziellen Skills. Neue erscheinen hier automatisch.', 'lab-hint'));
      body.append(el('p', 'Neu & im Kommen aus der Community (letzte 60 Tage, nach Sternen)', 'sk-sub'));
      for (const r of d.auf) body.append(linkRow(r.name, stern(r.stars) + ' · seit ' + fmtDate(r.created) + ' · ' + r.repo, 'https://github.com/' + r.repo, r.desc_de || r.desc));
    } else if (trendTab === 'beliebt') {
      body.append(el('p', 'Die meistgenutzten Skill-Sammlungen auf GitHub, gemessen an Sternen', 'sk-sub'));
      for (const r of d.beliebt) body.append(linkRow(r.name, stern(r.stars) + ' · ' + r.repo + ' · aktualisiert ' + fmtDate(r.pushed), 'https://github.com/' + r.repo, r.desc_de || r.desc));
    } else if (trendTab === 'gespraech') {
      if (d.radarNews.length) {
        body.append(el('p', 'Aus dem KI-Radar', 'sk-sub'));
        for (const i of d.radarNews) body.append(linkRow(i.title, (i.provider || i.source || '') + ' · ' + fmtDate(i.date), i.url, '', i.title));
      }
      body.append(el('p', 'Diskutiert auf Hacker News (letzte 90 Tage, nach Punkten)', 'sk-sub'));
      for (const h of d.hn) body.append(linkRow(h.title_de || h.title, h.points + ' Punkte · ' + h.comments + ' Kommentare · ' + fmtDate(h.date), h.url, '', h.title_de || h.title));
    } else {
      body.append(el('p', 'Letzte Änderungen in den Sammlungen von Anthropic', 'sk-sub'));
      for (const u of d.upd) body.append(linkRow(u.msg_de || u.msg, u.label + ' · ' + fmtDate(u.date), u.url));
    }
    const hinweis = el('p', 'Beschreibungen automatisch ins Deutsche übersetzt. Community-Skills sind nicht geprüft: vor dem Installieren die SKILL.md lesen.', 'lab-hint');
    trend.replaceChildren(head, tb, body, hinweis);
  }

  // 5. Vergleich
  const vgl = el('div', null, 'box');
  vgl.append(el('h3', 'Skill, Prompt, Projekt, Connector oder Plugin?'));
  const tw = el('div', null, 'sk-vgl');
  for (const [t, a, b] of VERGLEICH) { const r = el('div', null, 'sk-vgl-row' + (t === 'Skill' ? ' on' : '')); r.append(el('b', t), el('span', a), el('small', b)); tw.append(r); }
  vgl.append(tw);

  // 6. Baukasten
  const bau = el('div', null, 'box sk-bau');
  bau.append(el('h3', 'Skill-Baukasten: dein eigener Skill'), el('p', 'Wähle eine Vorlage, passe sie an und kopiere die SKILL.md. Die LinkedIn-Vorlage übernimmt dein Profil aus dem Profi-Studio bei den LinkedIn-Prompts.', 'sk-bau-sub'));
  const vWahl = el('div', null, 'sk-vorlagen');
  const nameIn = el('input'); nameIn.placeholder = 'Name des Skills (nur Kleinbuchstaben und Bindestriche)'; nameIn.setAttribute('aria-label', 'Name des Skills');
  const extraIn = el('textarea'); extraIn.rows = 3; extraIn.placeholder = 'Eigene Regeln ergänzen, z. B. „Immer auf Probefahrt hinweisen“ (optional)'; extraIn.setAttribute('aria-label', 'Eigene Regeln');
  const form = el('div', null, 'sk-form'); form.append(nameIn, extraIn);
  const outBox = el('div');
  const schritte = el('ol', null, 'lt-steps');
  for (const s of ['SKILL.md kopieren und in einen Ordner mit dem Namen des Skills legen.', 'claude.ai und App: Ordner als ZIP packen und unter Einstellungen → Funktionen → Skills hochladen.', 'Claude Code: Ordner nach ~/.claude/skills/ kopieren. Danach mit /' + '<name> aufrufen.', 'Testen, nachschärfen, fertig. Mit /skill-creator kann Claude den Skill auch selbst verbessern.']) schritte.append(el('li', s));
  bau.append(vWahl, form, outBox, el('h4', 'So installierst du ihn'), schritte);
  nameIn.value = state.name; extraIn.value = state.extra;
  function renderBau() {
    vWahl.replaceChildren(...VORLAGEN.map(v => {
      const b = el('button', v.titel, 'sk-vorlage' + (v.id === state.vorlage ? ' on' : '')); b.type = 'button';
      b.addEventListener('click', () => { state.vorlage = v.id; state.name = ''; nameIn.value = ''; save(); renderBau(); });
      return b;
    }));
    const v = VORLAGEN.find(x => x.id === state.vorlage) || VORLAGEN[0];
    nameIn.placeholder = 'Name des Skills, z. B. ' + v.name;
    const r = skillMd(v, state.name, state.extra);
    outBox.replaceChildren(copyBlock('SKILL.md · /' + r.name, r.md).box);
  }
  nameIn.addEventListener('input', () => { state.name = nameIn.value; save(); renderBau(); });
  extraIn.addEventListener('input', () => { state.extra = extraIn.value; save(); renderBau(); });

  root.append(intro, trend, kat, neu, wo, vgl, bau);
  renderTabs(); renderList(); renderLive(); renderBau(); renderTrend();
  document.addEventListener('kompass:skills', () => { renderLive(); renderList(); renderTrend(); });
  document.addEventListener('kompass:feeds', () => { if (trendTab === 'gespraech') renderTrend(); });
  // Profil im LinkedIn-Studio geändert: Vorlage neu bauen
  window.addEventListener('storage', e => { if (e.key === 'kompass-linkedin-profil') renderBau(); });
  document.addEventListener('kompass:page', e => { if (e.detail.page === 'skills') renderBau(); });
}

// Instrument für den Seitenkopf: Tastenfeld mit den Top-Skills
function tasten() {
  const wrap = el('div', null, 'zi sk-keys');
  for (const s of rang(SKILLS).slice(0, 9)) {
    const b = el('button', null, 'sk-keycap'); b.type = 'button';
    b.style.setProperty('--qc', QUELLEN[s.q].farbe);
    b.append(el('b', '/' + s.id), el('span', s.titel));
    b.addEventListener('click', () => {
      const card = document.querySelector('#sk-app .sk-card[data-skill="' + s.id + '"]');
      if (!card) { document.querySelector('#sk-app .sk-tab:last-child')?.click(); }
      const c = document.querySelector('#sk-app .sk-card[data-skill="' + s.id + '"]');
      if (c) { c.open = true; c.scrollIntoView({behavior:'smooth', block:'center'}); }
    });
    wrap.append(b);
  }
  return wrap;
}

// Schnellzugriff im Kopfbereich (LinkedIn, Skills, …)
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  e.preventDefault();
  document.querySelector('.tabs [data-tab="' + b.dataset.go + '"]')?.click();
});

const stats = () => [[SKILLS.length, 'Skills erklärt'], [SKILLS.filter(s => s.fuer).length, 'für dich'], [live ? neuEntdeckt().length : '–', 'weitere in Sammlungen']];
window.kompassSkills = {live:() => live, SKILLS, VORLAGEN, KATS, QUELLEN, skillMd, auswahl, stats, tasten, list:SKILLS};
build();
loadLive();
})();
