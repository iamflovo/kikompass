// LinkedIn-Prompts: ein Feed aus fertigen Prompts „Erstelle mir einen LinkedIn-Post zum Thema: …“.
// Themen kommen aus dem KI-Radar (tagesaktuell), den Skill-Trends, der Themenbibliothek, Anlässen und Serien.
// Mit „Passend zu mir“ hängt der Prompt Stil und Rolle aus dem Profil an (lokal gespeichert, nichts geht nach außen).
(() => {
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const KEY = 'kompass-prompts';
const hashId = text => { let h = 7; for (const c of String(text)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
const kuerzen = (text, max) => { text = String(text || ''); return text.length <= max ? text : text.slice(0, max - 2).replace(/\s+\S*$/, '') + ' …'; };
const fmtDate = s => { const d = new Date(s); return Number.isFinite(d.valueOf()) ? d.toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'}) : ''; };
const tageAlt = s => (Date.now() - new Date(s)) / 864e5;

// ---------------------------------------------------------------------
// Bausteine des Prompts
// ---------------------------------------------------------------------
// Format: bestimmt den ersten Satz („Erstelle mir … zum Thema: XY“) und die Formregeln
const FORMATE = {
  post:{icon:'📝', label:'Nur Text', satz:'Erstelle mir einen LinkedIn-Post zum Thema:', regeln:['Kurze Absätze mit 1–3 Sätzen, viel Weißraum, gut auf dem Handy lesbar.']},
  bild:{icon:'📷', label:'Mit Foto', satz:'Erstelle mir einen LinkedIn-Post mit Foto zum Thema:', regeln:['Dazu eine Fotoidee aus meinem echten Arbeitsalltag (Laden, Werkstatt oder Schreibtisch; was genau im Bild zu sehen ist) und einen Alt-Text mit höchstens 120 Zeichen.', 'Falls ich kein passendes Foto habe: zusätzlich ein Bild-Prompt für ein KI-Bild im Hochformat 4:5, ohne Text im Bild, ohne Logos und ohne erkennbare Personen. KI-Bilder kennzeichne ich als KI-generiert.']},
  flovo:{icon:'🤖', label:'Mit Flovo-Bot', satz:'Erstelle mir einen LinkedIn-Post mit einer Flovo-Bot-Grafik zum Thema:', regeln:['Der Text ist kurz und knackig: höchstens 900 Zeichen, kurze Absätze.', 'Erstelle danach die Grafik mit meinem Skill „flovo-bot“ in der 2D-Version: Flovo-Bot versetzt sich in den Post hinein, mit Pose, Ausdruck und Outfit passend zum Thema. Die Figur nie neu erfinden und kein anderes Bild-KI-Werkzeug dafür nutzen.', 'Grafik im Hochformat 1080 × 1350 Pixel mit einer kurzen Headline aus dem Hook (höchstens 6 Wörter), sonst kein Text. Schick mir die Grafik als PNG und einen Alt-Text mit höchstens 120 Zeichen.']},
  karussell:{icon:'🎠', label:'Karussell (PDF)', satz:'Erstelle mir ein LinkedIn-Karussell (PDF-Dokument) zum Thema:', regeln:['8 Folien: Folie 1 Aufhänger, Folien 2–7 je ein Gedanke (Überschrift max. 6 Wörter, Text max. 25 Wörter), Folie 8 Fazit und Frage.', 'Format 1080 × 1350 Pixel, als PDF hochladen. Dazu ein Begleittext für den Post (max. 600 Zeichen).']},
  umfrage:{icon:'📊', label:'Umfrage', satz:'Erstelle mir eine LinkedIn-Umfrage zum Thema:', regeln:['Eine Frage (max. 140 Zeichen) und 4 Antworten (je max. 30 Zeichen), die echte Unterschiede abbilden.', 'Begleittext max. 500 Zeichen mit meiner eigenen Tendenz.']},
  video:{icon:'🎬', label:'Video', satz:'Erstelle mir ein Skript für ein LinkedIn-Video (60 Sekunden) zum Thema:', regeln:['Gesprochene Sprache, Szenen mit Zeitangaben, die ersten 3 Sekunden müssen packen.', 'Dazu Untertitel-Kurzfassung und ein Begleittext.']},
  artikel:{icon:'📰', label:'Artikel', satz:'Erstelle mir einen LinkedIn-Artikel zum Thema:', regeln:['700–1.000 Wörter mit Titel, Einleitung, 3–5 Zwischenüberschriften und Fazit.', 'Dazu ein kurzer Post (max. 500 Zeichen), der den Artikel ankündigt.']},
  serie:{icon:'🧵', label:'Mini-Serie', satz:'Erstelle mir eine LinkedIn-Serie aus 3 Posts zum Thema:', regeln:['3 Posts, die aufeinander aufbauen, je mit eigenem Einstieg und einem Verweis auf den nächsten Teil.']},
  // Helfer: kein eigener Beitrag, sondern Bausteine rund um den Post
  hooks:{icon:'🪝', label:'10 Hooks testen', helfer:true, satz:'Erstelle mir 10 starke Einstiegszeilen für einen LinkedIn-Post zum Thema:', regeln:['Jede Zeile max. 140 Zeichen, 10 verschiedene Stile (Zahl, Frage, These, Geständnis, Szene, Vorher/Nachher …).', 'Markiere deine drei Favoriten und begründe kurz.']},
  kommentare:{icon:'💬', label:'Kommentare bei anderen', helfer:true, satz:'Erstelle mir 5 kluge Kommentare für Beiträge anderer zum Thema:', regeln:['Je 2–4 Sätze, mit eigenem Gedanken, Erfahrung oder Gegenfrage, ohne Lob-Floskeln und ohne Eigenwerbung.']},
};
// Aufbau-Formeln: geben dem Post Struktur und Tiefe
const FORMELN = {
  auto:{label:'Claude wählt den besten Aufbau', text:'Wähle selbst den Aufbau, der für dieses Thema am stärksten wirkt, und nenne ihn am Ende in einem Satz.'},
  erfahrung:{label:'Persönliche Erfahrung', text:'Situation → Wendepunkt → was ich gelernt habe → was die Leser daraus mitnehmen.'},
  these:{label:'Klare These', text:'Starte mit einer klaren, gern unbequemen These. Begründe sie mit 2–3 Argumenten, nenne fair ein Gegenargument und bleib trotzdem bei deiner Haltung.'},
  einordnung:{label:'Meldung einordnen', text:'Was ist passiert (1–2 Sätze) → warum es wichtig ist → was es für Handel und Vertrieb konkret heißt → was ich jetzt tue.'},
  fehler:{label:'3 Fehler, die ich gemacht habe', text:'Drei ehrliche Fehler zum Thema, je mit Folge und Lehre. Selbstironisch, nicht belehrend.'},
  vorher:{label:'Vorher / Nachher', text:'Wie es vorher lief → was sich geändert hat → wie es heute läuft → was den Unterschied gemacht hat.'},
  mythos:{label:'Mythos und Wirklichkeit', text:'2–3 verbreitete Annahmen zum Thema, jeweils mit „Mythos:“ und „Wirklichkeit:“.'},
  anleitung:{label:'Schritt für Schritt', text:'Eine praktische Anleitung mit 4–6 nummerierten Schritten, die man morgen umsetzen kann.'},
  kulissen:{label:'Hinter den Kulissen', text:'Zeig einen ehrlichen Blick hinter die Kulissen: was man von außen nicht sieht, was schwierig ist, was gut läuft.'},
  zahl:{label:'Eine starke Zahl', text:'Eine belegte Zahl aus Kontext oder Quelle als Aufhänger, dann Einordnung. Keine Zahlen erfinden: fehlt eine, nutze [Zahl].'},
  kunde:{label:'Lektion aus dem Kundengespräch', text:'Ein typischer Moment aus einem Kundengespräch (ohne Namen) → was er über Kunden heute verrät → was ich daraus ableite.'},
  test:{label:'Selbst getestet', text:'Was ich getestet habe → wofür → was gut war → was nicht → mein ehrliches Fazit mit Empfehlung.'},
  prognose:{label:'Prognose', text:'Was in 12 Monaten anders sein wird, mit 3 konkreten Vorhersagen und der Bitte, mich in einem Jahr daran zu messen.'},
  vergleich:{label:'Vergleich A gegen B', text:'Zwei Wege, Werkzeuge oder Haltungen im direkten Vergleich, mit klarer Empfehlung, wann was passt.'},
  checkliste:{label:'Checkliste', text:'Eine Checkliste mit 5–7 Punkten zum Abhaken, jeder Punkt in einer Zeile.'},
  frage:{label:'Frage an die Community', text:'Teile kurz deine Beobachtung und stelle dann eine offene, konkrete Frage, auf die jeder antworten kann.'},
  brief:{label:'Brief an mein jüngeres Ich', text:'Ein kurzer Brief an mich vor fünf Jahren zum Thema: was ich heute anders machen würde.'},
  dialog:{label:'Story mit Dialog', text:'Eine kurze Szene mit wörtlicher Rede, die das Thema greifbar macht, dann die Pointe und die Lehre.'},
  gegen:{label:'Gegen den Strom', text:'Widersprich einer gängigen Meinung zum Thema sachlich und mit Beispiel aus der Praxis.'},
  kritisch:{label:'Kritisch hinterfragt', text:'Was wird behauptet oder angekündigt → was dabei fehlt oder offen bleibt (wer profitiert, was ist nicht belegt, welche Risiken werden verschwiegen) → was das wirklich für Handel und Vertrieb heißt → meine begründete Haltung → eine offene Frage an die Leser.'},
  heikel:{label:'Heikle News fair einordnen', text:'Kurz und neutral, was passiert ist (mit Quelle) → die zwei Seiten der Debatte fair dargestellt → wo ich stehe und warum → was Unternehmen im Handel jetzt konkret beachten sollten. Ruhig, sachlich, ohne Empörung.'},
  advocatus:{label:'Advocatus Diaboli', text:'Nimm bewusst die Gegenposition zur verbreiteten Meinung ein, prüfe sie ernsthaft mit Argumenten aus der Praxis und löse am Ende auf, was davon stimmt und was nicht.'},
  rueckblick:{label:'Rückblick', text:'Rückblick auf die letzten Wochen zum Thema: 3 Dinge, die passiert sind, 1 Sache, die mich überrascht hat, 1 Vorsatz.'},
};
const ZIELE = {
  reichweite:['Reichweite', 'Möglichst viele erreichen: starker Einstieg, leicht teilbar, ein klarer Gedanke.'],
  expertise:['Expertise zeigen', 'Fachwissen zeigen: konkrete Details, Praxisbeispiele, Begriffe kurz erklärt.'],
  diskussion:['Diskussion anstoßen', 'Kommentare auslösen: eine Position beziehen und eine Frage stellen, die zum Widerspruch einlädt.'],
  vertrauen:['Vertrauen & Persönlichkeit', 'Nahbar wirken: persönlicher Blick, ehrliche Zweifel, kein Verkaufston.'],
  kontakte:['Kontakte & Anfragen', 'Interesse wecken, ohne zu verkaufen: am Ende ein weicher Hinweis, dass man mich dazu anschreiben kann.'],
  haltung:['Haltung zeigen', 'Eine klare, begründete Position beziehen, auch wenn sie unbequem ist: Dinge offen hinterfragen, respektvoll und faktenbasiert.'],
  team:['Team & Arbeitgeber', 'Das Team und die Arbeitskultur zeigen, ohne Werbung, mit echtem Moment aus dem Alltag.'],
};
const TONE = {profil:'wie in meinem Profil', nahbar:'nahbar und locker', professionell:'professionell und klar', mutig:'meinungsstark und direkt', humor:'mit Humor und Selbstironie', inspirierend:'inspirierend und zuversichtlich', analytisch:'sachlich und analytisch', kritisch:'kritisch-konstruktiv und hinterfragend'};
const LAENGEN = {kurz:['Kurz', 'höchstens 600 Zeichen'], mittel:['Mittel', '900–1.500 Zeichen'], lang:['Lang', '1.800–2.600 Zeichen']};
const GRUPPEN = {profil:'wie in meinem Profil', handel:'Menschen aus Handel und Vertrieb', gf:'Geschäftsführung und Entscheider im Mittelstand', ecom:'E-Commerce- und Marketing-Profis', it:'IT, ERP und Digitalisierung', rad:'die Fahrrad- und E-Bike-Branche', einsteiger:'Einsteiger, die KI gerade erst ausprobieren'};
const HOOKS = {auto:'den stärksten Einstieg selbst wählen', zahl:'mit einer Zahl', frage:'mit einer Frage', gestaendnis:'mit einem ehrlichen Geständnis', these:'mit einer steilen These', szene:'mit einer Szene mitten im Geschehen', kontrast:'mit einem Kontrast (früher/heute)', zweifel:'mit einer kritischen Frage, die die gängige Darstellung hinterfragt'};
const CTAS = {frage:'eine offene Frage an die Leser', meinung:'die Bitte um Widerspruch oder eine andere Sicht', erfahrung:'die Bitte, eigene Erfahrungen zu teilen', speichern:'den Hinweis, den Beitrag zu speichern', kontakt:'ein weicher Hinweis, mich bei Interesse anzuschreiben', keiner:'kein Aufruf, ein starker letzter Satz'};
// Schnellrezepte setzen mehrere Bausteine auf einmal
const REZEPTE = {
  schnell:{icon:'⚡', label:'Schnell-Post', o:{format:'post', formel:'auto', ziel:'reichweite', laenge:'kurz', hook:'auto', cta:'frage'}},
  expert:{icon:'🧠', label:'Thought Leadership', o:{format:'post', formel:'these', ziel:'expertise', laenge:'mittel', hook:'these', cta:'meinung'}},
  story:{icon:'❤️', label:'Persönliche Story', o:{format:'post', formel:'erfahrung', ziel:'vertrauen', laenge:'mittel', hook:'szene', cta:'erfahrung'}},
  news:{icon:'📡', label:'News einordnen', o:{format:'post', formel:'einordnung', ziel:'expertise', laenge:'mittel', hook:'zahl', cta:'frage', quelle:true}},
  diskussion:{icon:'🔥', label:'Diskussion starten', o:{format:'umfrage', formel:'frage', ziel:'diskussion', laenge:'kurz', hook:'frage', cta:'meinung'}},
  flovo:{icon:'🤖', label:'Flovo-Bot-Post', o:{format:'flovo', formel:'auto', ziel:'reichweite', laenge:'kurz', hook:'auto', cta:'frage'}},
  guide:{icon:'📚', label:'Karussell-Guide', o:{format:'karussell', formel:'anleitung', ziel:'expertise', laenge:'mittel', hook:'zahl', cta:'speichern'}},
  kritisch:{icon:'🧐', label:'Kritisch hinterfragen', o:{format:'post', formel:'kritisch', ziel:'haltung', laenge:'mittel', hook:'zweifel', cta:'meinung'}},
  heikel:{icon:'⚠️', label:'Heikle News einordnen', o:{format:'post', formel:'heikel', ziel:'haltung', laenge:'mittel', hook:'frage', cta:'meinung', quelle:true}},
  leads:{icon:'🤝', label:'Kontakte gewinnen', o:{format:'post', formel:'kunde', ziel:'kontakte', laenge:'mittel', hook:'gestaendnis', cta:'kontakt'}},
};
const OPT_DEFAULT = {format:'post', formel:'auto', ziel:'expertise', ton:'profil', laenge:'mittel', gruppe:'profil', hook:'auto', cta:'frage',
  profil:true, quelle:true, varianten:false, hooksAlt:true, kommentar:true, interview:false, kurzprompt:false, erlebnis:'', meinung:'', staerke:'klar', meinungFragen:false};
// ---------------------------------------------------------------------
// Kategorien und Themenwelt
// ---------------------------------------------------------------------
const KATS = [
  ['tipp', 'Empfohlen'], ['heute', 'Heute & neu'], ['news', 'KI-News'], ['alltag', 'Allgemein & Alltag'], ['vertrieb', 'Vertrieb & Handel'], ['claude', 'Claude & Skills'], ['tools', 'Agenten & Tools'],
  ['regeln', 'Regeln & Recht'], ['praxis', 'KI in der Praxis'], ['ecom', 'E-Commerce'], ['erp', 'ERP & Prozesse'], ['rad', 'Fahrrad & E-Bike'],
  ['karriere', 'Karriere & Team'], ['meinung', 'Meinung & Thesen'], ['anlass', 'Anlässe'], ['serie', 'Serien'], ['merk', 'Gemerkt'], ['alle', 'Alle'],
];
const KAT_LABEL = Object.fromEntries(KATS);
const KAT_STIL = {tipp:['⭐', '#ffb347'], alltag:['☕', '#ffc98a'], heute:['⚡', '#ffd24a'], news:['📡', '#7fe3ff'], vertrieb:['🤝', '#3ddc97'], claude:['✳️', '#ff9a5c'], tools:['🤖', '#b98cff'], regeln:['⚖️', '#b6c3cf'],
  praxis:['💡', '#ffe066'], ecom:['🛒', '#5ee0ff'], erp:['🧩', '#8f9dff'], rad:['🚲', '#4fe0a0'], karriere:['🌱', '#9cf29a'], meinung:['🔥', '#ff6b8f'],
  anlass:['📅', '#ffb15c'], serie:['🧵', '#c79bff'], merk:['★', '#ffd24a'], alle:['∑', '#e6dcea'], eigen:['✍️', '#ffffff']};
const stil = () => k => KAT_STIL[k] || KAT_STIL.eigen;
const WELT = {
  alltag:['Was ich in meinen ersten Wochen als E-Commerce-Verantwortlicher gelernt habe', 'Vom Laden an den Schreibtisch: was ich aus dem Verkauf mitnehme', 'Mein Wochenrückblick: drei Dinge, die gut liefen, eins, das nicht lief', 'Ein Fehler, den ich diese Woche gemacht habe', 'Was gute Kundenberatung mit gutem Marketing gemeinsam hat', 'Warum ich jeden Tag 20 Minuten lerne', 'Wie ich meine Woche plane', 'Das beste Feedback, das ich je bekommen habe', 'Was ich am Mittelstand mag', 'Teamarbeit zwischen Laden und Online', 'Weiterbildung neben dem Job: lohnt sich das?', 'Was mich an meinem Job gerade begeistert', 'Ein Werkzeug, ohne das ich nicht mehr arbeiten will', 'Hinter den Kulissen unseres Onlineshops', 'Warum kleine Verbesserungen mehr bringen als große Projekte', 'Was ich von Kollegen gelernt habe', 'Mein Arbeitsplatz und meine Routine', 'Motivation an grauen Wintertagen im Fahrradhandel', 'Netzwerken auf LinkedIn: meine ehrliche Bilanz', 'Danke an …: wer mich beruflich geprägt hat'],
  praxis:['Wie ich KI jeden Morgen für meine Planung nutze', 'Die 3 Prompts, die ich jede Woche benutze', 'Was ich gelernt habe, als mir KI einen Fehler eingebaut hat', 'KI-Notizen aus Meetings: Fluch oder Segen?', 'Wie ich mit KI E-Mails in der Hälfte der Zeit schreibe', 'KI als Sparringspartner vor wichtigen Entscheidungen', 'Warum ich KI-Ergebnisse immer gegenprüfe', 'Meine KI-Werkzeuge im Alltag: was bleibt, was fliegt', 'Wie man Kolleginnen und Kollegen die Angst vor KI nimmt', 'KI im Mittelstand: klein anfangen statt großes Projekt', 'Die eine Aufgabe, die ich nie wieder ohne KI mache', 'KI-Agenten im Alltag: wo sie heute schon helfen', 'Wie ich KI für Recherche nutze, ohne Quellen zu verlieren', 'KI und Excel: meine besten Abkürzungen', 'Was ein guter Prompt wirklich braucht', 'Ein Jahr KI im Job: meine ehrliche Bilanz'],
  vertrieb:['Wie KI die Vorbereitung auf Kundentermine verändert', 'Persönlicher Vertrieb im Zeitalter von KI-Einkaufsagenten', 'Warum gute Beratung im Laden wichtiger wird, nicht unwichtiger', 'Angebote schneller schreiben mit KI, ohne Qualität zu verlieren', 'Anfragen in Minuten statt Tagen beantworten', 'KI im CRM: was wirklich Zeit spart', 'Einwände im Verkaufsgespräch mit KI trainieren', 'Firmenkunden für Dienstrad-Leasing gewinnen', 'Nachfassen ohne zu nerven: wie KI dabei hilft', 'Was Kunden vor dem Kauf schon von ChatGPT wissen', 'Vertriebszahlen verstehen, ohne Excel-Profi zu sein', 'Der Verkäufer der Zukunft: Berater, Kurator, Vertrauensperson', 'Wie ich mich in 5 Minuten auf jedes Kundengespräch vorbereite', 'Warum Zuhören im Vertrieb nie automatisiert wird', 'Stammkunden mit KI besser verstehen', 'Preisdiskussionen gelassen führen'],
  ecom:['Produktdaten sind das neue Schaufenster', 'Wie KI-Assistenten Online-Shops lesen', 'llms.txt: der Wegweiser für ChatGPT und Co.', 'Produkttexte mit KI: schneller, aber bitte ohne Floskeln', 'Warum unvollständige Artikeldaten Umsatz kosten', 'Retouren senken mit besseren Produktinfos', 'Google-Bewertungen als Vertriebskanal', 'Shop-Suche, die Kundenfragen versteht', 'Agentic Commerce: wenn KI-Agenten einkaufen', 'Bilder, Daten, Texte: was ein Produkt für KI sichtbar macht', 'Probefahrt online buchen: der kurze Weg in den Laden', 'Was ich aus unseren Shop-Daten gelernt habe', 'Omnichannel ehrlich: wo Laden und Shop sich noch im Weg stehen', 'Chatbots im Shop: was Kunden wirklich wollen', 'Wie Kunden heute nach einem E-Bike suchen'],
  erp:['Warum wir unser ERP selbst entwickeln', 'Saubere Stammdaten: unsexy, aber entscheidend', 'Prozesse erst verstehen, dann automatisieren', 'Was KI im ERP leisten kann und was nicht', 'Bestandsabgleich zwischen Lager, Laden und Shop', 'Schnittstellen sind die wahren Helden', 'Automatisierung, die keiner merkt, ist die beste', 'Vom Excel-Chaos zum System: ein ehrlicher Zwischenstand', 'Datenqualität messen: drei Kennzahlen, die reichen', 'Wie man Fachabteilungen in ein ERP-Projekt holt', 'Selbst bauen oder kaufen: wann sich Eigenentwicklung lohnt', 'KI-Agenten mit Zugriff aufs ERP: Chancen und Grenzen'],
  rad:['Die E-Bike-Saison beginnt im Winter', 'Was Kunden beim E-Bike-Kauf wirklich wissen wollen', 'Dienstrad-Leasing: warum es im Mittelstand boomt', 'Lastenräder als Autoersatz in der Familie', 'Werkstatt-Termine: der unterschätzte Engpass', 'Akku-Pflege im Winter: Service als Kundenbindung', 'Wie sich der Fahrradhandel seit 2020 verändert hat', 'Direktvertrieb der Marken und die Rolle des Fachhandels', 'Probefahrt schlägt jedes Datenblatt', 'Gebrauchte E-Bikes: ein Markt mit Zukunft', 'Nachhaltigkeit im Fahrradhandel ehrlich betrachtet', 'Was ich von Kundinnen und Kunden im Laden lerne', 'Rahmengröße, Motor, Akku: Beratung, die keine KI ersetzt', 'Die Werkstatt als digitaler Vorreiter', 'Fahrradhandel im Winter: was hinter den Kulissen passiert', 'Warum E-Bikes Pendeln verändern'],
  karriere:['Was ich jungen Menschen im Vertrieb raten würde', 'Lernen in Zeiten von KI: meine Routine', 'Warum ich Fehler öffentlich teile', 'Quereinstieg in E-Commerce und Digitalisierung', 'Was gute Führung bei Digitalprojekten ausmacht', 'Wie wir im Team Wissen teilen', 'Die wichtigste Fähigkeit der nächsten fünf Jahre', 'Mein Netzwerk hat mir mehr beigebracht als jedes Seminar', 'Feierabend trotz Digitalisierung', 'Warum Neugier wichtiger ist als Erfahrung'],
  meinung:['KI ersetzt keine Verkäufer, aber Verkäufer mit KI ersetzen die ohne', 'Die meisten KI-Projekte scheitern nicht an der Technik', 'Mit KI arbeiten wird bald so normal wie Googeln', 'Datenschutz ist kein Bremsklotz, sondern Vertrauensvorsprung', 'Der Hype um KI-Agenten ist berechtigt, aber oft zu früh', 'Wer jetzt nicht ausprobiert, verliert im nächsten Jahr', 'Der Mittelstand braucht keine KI-Strategie, sondern KI-Gewohnheiten', 'Der stationäre Handel wird durch KI stärker', 'Perfekte Daten gibt es nicht, und das ist okay', 'KI-Regeln im Unternehmen: lieber heute als morgen'],
  claude:['Was Claude-Skills sind und warum sie meinen Alltag verändern', 'Mein erster eigener Claude-Skill', 'Claude Code für Nicht-Entwickler', 'Warum ich für wiederkehrende Aufgaben Skills statt Prompts nutze', 'Cowork: KI-Kollege statt Chatfenster', 'MCP und Connectoren einfach erklärt', 'In 10 Minuten zur Präsentation mit dem PowerPoint-Skill', 'Wie Skills Teams einheitlicher arbeiten lassen', 'Artifacts: kleine Apps ohne Programmierer', 'Die 5 Claude-Skills, die ich jedem im Vertrieb empfehle'],
  tools:['ChatGPT, Claude oder Gemini: was ich wofür nutze', 'KI-Agenten, die wirklich Arbeit abnehmen', 'Automatisierung mit n8n, Make und Co.', 'KI-Bildgeneratoren im Marketing', 'Notiz-KI für Meetings im Test', 'Wie ich neue KI-Tools bewerte', 'KI-Browser: das nächste große Ding?', 'Sprach-KI am Telefon im Kundenservice', 'KI-Suche statt Google: Perplexity, ChatGPT Search und Co.', 'Kostenlose KI-Werkzeuge, die wirklich gut sind', 'KI-Avatare und Video-KI im Marketing', 'Lokale KI auf dem eigenen Rechner'],
  regeln:['EU AI Act: was für Händler jetzt gilt', 'KI-Richtlinie im Unternehmen: so fängt man an', 'Kundendaten und KI: meine Regeln', 'Urheberrecht bei KI-Texten und Bildern', 'KI-Kompetenz: was Mitarbeitende jetzt brauchen', 'Datenschutz bei KI-Tools prüfen, ohne Jurist zu sein', 'Was man in KI-Chats niemals eingeben sollte', 'Kennzeichnungspflicht für KI-Inhalte'],
};
const SERIEN = [
  ['10 Wochen KI im Vertrieb', ['Warum ich diese Serie starte', 'KI in der Terminvorbereitung', 'KI beim Angebot', 'KI im Nachfassen', 'KI und Einwände', 'KI im CRM', 'KI-Einkaufsagenten verstehen', 'Produktdaten als Vertriebswerkzeug', 'Was nicht funktioniert hat', 'Mein Fazit nach 10 Wochen']],
  ['Mein Weg zum eigenen ERP', ['Warum wir es selbst bauen', 'Die Anforderungen sammeln', 'Stammdaten aufräumen', 'Die erste Schnittstelle', 'Was schiefging', 'Wo wir heute stehen']],
  ['KI-Werkzeug der Woche', ['Claude für lange Dokumente', 'ChatGPT für schnelle Recherche', 'Perplexity mit Quellen', 'Gemini im Google-Alltag', 'Notebook-KI für Wissen im Team', 'Automatisierung ohne Code']],
];
const SAEULE_KAT = {'ki-alltag':'praxis', 'ki-vertrieb':'vertrieb', ecom:'ecom', erp:'erp', branche:'rad', mittelstand:'praxis', team:'karriere', lernen:'karriere', meinung:'meinung', tools:'tools'};
const newsKats = i => {
  const t = i.type || '', text = i.title + ' ' + (i.summary || '');
  const k = ['news'];
  if (/Vertrieb|Markt/.test(t) || /handel|retail|commerce|shop|vertrieb|sales/i.test(text)) k.push('vertrieb');
  if (/Politik|Regulierung/.test(t) || /AI Act|gesetz|regul|datenschutz|DSGVO/i.test(text)) k.push('regeln');
  if (/Agent|Produkt/.test(t)) k.push('tools');
  if (/claude|anthropic|skill|cowork|mcp/i.test(text)) k.push('claude');
  return k;
};

// ---------------------------------------------------------------------
// Empfehlungen: Post-Ideen, die wirklich zu deinem Profil passen
// Grundlage: was 2026 auf LinkedIn wirkt (Expertise in festen Kernthemen, Verweildauer,
// Kommentare statt Likes, kein Link im Post) und was die Fahrradbranche gerade bewegt.
// ---------------------------------------------------------------------
const ZIV = {name:'ZIV Jahresbericht 2025 / IFH Köln', datum:'2026-04-01', url:'https://www.ziv-zweirad.de/wp-content/uploads/2026/04/ZIV-Jahresbericht-2025-komprimiert.pdf'};
const E = (id, kat, xy, warum, kontext, o, monate = [], quelle = null) => ({id, kat, xy, warum, kontext, o, monate, quelle});
const o5 = (format, formel, ziel, hook, cta) => ({format, formel, ziel, hook, cta});
const EMPFEHLUNGEN = [
  E('ki-daten', 'ecom', 'Warum ChatGPT unsere E-Bikes (noch) nicht empfiehlt – und was ich an den Produktdaten ändere',
    'Verbindet KI, E-Commerce und Artikeldaten – dein Kern. Im Fahrradhandel schreibt kaum jemand darüber.',
    'KI-Assistenten beantworten Kaufberatungsfragen zunehmend selbst und greifen dafür auf vollständige, strukturierte Produktdaten zurück (Motor, Akku, Rahmengröße, Gewicht, zulässiges Gesamtgewicht, Verfügbarkeit). Fehlen Angaben, wird ein Produkt schlicht nicht genannt.',
    o5('karussell', 'anleitung', 'expertise', 'kontrast', 'speichern')),
  E('markt-normal', 'rad', 'Der Fahrradmarkt nach dem Boom: Warum „normal“ eine gute Nachricht ist',
    'Branchenthema mit belegten Zahlen. Zeigt Überblick und Haltung – stark für Entscheider in deinem Netzwerk.',
    'Laut IFH Köln sank das Marktvolumen 2025 um 5,1 % auf 9,4 Mrd. Euro, im Fachhandel brachen die Erlöse durch Rabatte und volle Lager um rund 10 % ein. Laut ZIV stieg der Absatz im ersten Halbjahr 2026 wieder um knapp 10 %. Händler sprechen von einem gesunden „New Normal“.',
    o5('post', 'einordnung', 'expertise', 'zahl', 'meinung'), [], ZIV),
  E('werkstatt', 'rad', 'Die Werkstatt ist das neue Verkaufsargument – und sie gehört digitalisiert',
    'Service wird 2026 zum Ertragsmodell im Fachhandel. Du verbindest das mit Digital Sales: Termin, Status, Abholung online.',
    'Laut ZIV erwarten 78 % der VSF-Fachhändler auch 2026 eine positive Entwicklung bei Werkstattleistungen. Engpass sind oft Terminvergabe, Rückfragen und Statusinfos – genau dort helfen Online-Buchung und Automatisierung.',
    o5('post', 'these', 'diskussion', 'these', 'meinung'), [], ZIV),
  E('erp-serie', 'erp', 'Wir bauen unser ERP selbst – was ich dabei Woche für Woche lerne',
    'Seltene Insider-Geschichte: Eigenentwicklung statt Standard-Software. Eine Serie bringt Leser, die wiederkommen.',
    'Statt ein fertiges ERP einzukaufen, entsteht das System im eigenen Haus. Themen: Anforderungen sammeln, Stammdaten aufräumen, Schnittstellen zu Shop und Kasse, was schiefging. Keine Firmennamen und keine internen Details nennen.',
    o5('serie', 'kulissen', 'vertrauen', 'gestaendnis', 'erfahrung')),
  E('stammdaten', 'erp', 'Saubere Stammdaten: der langweiligste und wichtigste Job im Handel',
    'PDF-Guides halten Leser am längsten (Verweildauer). Und das Thema ist dein Alltag – niemand kann es glaubwürdiger.',
    'Unvollständige oder doppelte Artikeldaten kosten an jeder Stelle: Shop, Marktplätze, Lager, KI-Sichtbarkeit, Retouren. Eine Checkliste, woran man gute Stammdaten erkennt und wie man sie im Alltag sauber hält.',
    o5('karussell', 'checkliste', 'expertise', 'these', 'speichern')),
  E('agent-kauf', 'ecom', 'Was passiert, wenn Kunden ihren KI-Agenten zum Fahrradkauf schicken?',
    'Agentic Commerce ist eines der großen KI-Themen – du kannst es als einer der Ersten auf den Fachhandel übertragen.',
    'KI-Agenten vergleichen, reservieren und kaufen zunehmend im Auftrag ihrer Nutzer. Was heißt das für Beratung, Probefahrt, Preise und Produktdaten im Fahrradhandel?',
    o5('post', 'prognose', 'diskussion', 'szene', 'meinung')),
  E('chatgpt-kunde', 'vertrieb', 'Was Kunden vor dem Kauf schon von ChatGPT wissen – Notizen aus dem Verkaufsgespräch',
    'Echte Kundenmomente schlagen jede News-Wiederholung. Persönlich, nahbar, löst Kommentare aus.',
    'Immer mehr Kundinnen und Kunden kommen mit KI-Antworten in den Laden: Modellvergleiche, Akkureichweiten, Preisargumente. Manches stimmt, manches nicht. Was das für die Beratung bedeutet.',
    o5('post', 'kunde', 'vertrauen', 'szene', 'erfahrung')),
  E('ki-abkuerzungen', 'praxis', 'Meine 3 KI-Abkürzungen im Alltag zwischen Shop, Lager und ERP',
    'Praktisch, sofort nutzbar und gut zum Speichern – Saves zählen für LinkedIn mehr als Likes.',
    'Drei konkrete Aufgaben, die mit KI heute schneller gehen (z. B. Produkttexte prüfen, Datenlücken finden, Kundenanfragen vorsortieren), jeweils mit Prompt-Idee und ehrlicher Grenze.',
    o5('karussell', 'anleitung', 'reichweite', 'zahl', 'speichern')),
  E('gebraucht', 'rad', 'Gebraucht und refurbished: der Fahrradmarkt, über den zu wenig gesprochen wird',
    'Wachstumsthema mit Nachhaltigkeit und Daten-Bezug (Zustand, Akku, Historie). Wenig besetzt auf LinkedIn.',
    'Refurbishment wird zum Millionenmarkt, der Gebrauchtmarkt wächst schnell – auch durch zurückkommende Leasingräder. Offene Fragen: Akkuzustand, Garantie, Bewertung, Online-Verkauf.',
    o5('post', 'mythos', 'expertise', 'kontrast', 'frage')),
  E('winter-saison', 'rad', 'Die E-Bike-Saison beginnt jetzt – im Winter, hinter den Kulissen',
    'Saisonal genau passend. Blick hinter die Kulissen wirkt nahbar und zeigt, was Digital Sales im Winter vorbereitet.',
    'Während draußen kaum gefahren wird, entstehen Sortiment, Produktdaten, Preise, Shop-Inhalte und Kampagnen für das Frühjahr.',
    o5('post', 'kulissen', 'vertrauen', 'kontrast', 'erfahrung'), [11, 12, 1, 2]),
  E('rabatt', 'rad', 'Black Friday im Fahrradhandel: Warum Rabatte nicht die Lösung sind',
    'Genau jetzt aktuell. Eine klare Haltung gegen den Strom löst Diskussionen aus – Kommentare sind das stärkste Signal.',
    'Nach Jahren mit Rabattschlachten und vollen Lagern fragen sich viele Händler, wie sie ohne Preiskampf verkaufen: Beratung, Service, Verfügbarkeit, Vertrauen.',
    o5('post', 'gegen', 'diskussion', 'these', 'meinung'), [11, 12]),
  E('prognose-2027', 'meinung', 'Meine 3 Prognosen für KI im Handel 2027 – messt mich daran',
    'Jahreswechsel ist Prognose-Zeit. Mutige, überprüfbare Aussagen bringen Kommentare und Wiederkehrer.',
    'Drei konkrete Vorhersagen, wie KI Einkauf, Beratung und Prozesse im Handel 2027 verändert – mit der Bitte, in einem Jahr nachzuhalten.',
    o5('post', 'prognose', 'diskussion', 'these', 'meinung'), [12, 1]),
  E('jahr-ki', 'karriere', 'Mein Jahr mit KI im Handel: was blieb, was flog',
    'Jahresrückblick wird im Dezember besonders gern gelesen. Ehrlich und persönlich – das baut Vertrauen auf.',
    'Welche KI-Werkzeuge und Gewohnheiten sich im Arbeitsalltag gehalten haben, welche wieder verschwunden sind, und was überrascht hat.',
    o5('karussell', 'rueckblick', 'vertrauen', 'gestaendnis', 'erfahrung'), [12]),
  E('dienstrad', 'vertrieb', 'Dienstrad-Leasing: die 7 Fragen, die Firmen wirklich stellen',
    'Bringt Kontakte: Entscheider aus Firmen lesen mit. Als PDF-Guide gut zu speichern und weiterzuleiten.',
    'Arbeitgeber fragen nach Kosten, Steuer, Versicherung, Abwicklung, Rückgabe und Service. Eine klare Übersicht hilft beim Einstieg.',
    o5('karussell', 'checkliste', 'kontakte', 'frage', 'kontakt'), [1, 2, 3, 9, 10]),
  E('eigene-app', 'claude', 'Ich habe mir eine KI-App für meinen Job gebaut – ohne Entwickler zu sein',
    'Deine eigene, echte Geschichte. Zeigt Machertum und macht Mut – genau das teilen Leute weiter.',
    'Mit Claude ist eine kleine App entstanden, die KI-News, Prompts und Werkzeuge für den Arbeitsalltag bündelt. Was ging leicht, was war schwer, was würde ich anderen raten. Keine Firmennamen.',
    o5('post', 'erfahrung', 'vertrauen', 'gestaendnis', 'erfahrung')),
  E('llms-txt', 'ecom', 'llms.txt und Produktfeeds: So wird ein Shop für KI-Assistenten lesbar',
    'Neues Fachthema, bei dem du Vorsprung hast. Schritt-für-Schritt wird gespeichert und geteilt.',
    'llms.txt ist eine einfache Textdatei, die KI-Systemen zeigt, welche Inhalte eines Shops wichtig sind. Zusammen mit sauberen Produktfeeds und strukturierten Daten wird ein Shop für KI-Suchen sichtbar.',
    o5('karussell', 'anleitung', 'expertise', 'frage', 'speichern')),
  E('probefahrt', 'rad', 'Probefahrt schlägt Datenblatt: Warum der Laden im KI-Zeitalter stärker wird',
    'Optimistische These für den stationären Handel – gut für Reichweite, weil viele aus der Branche zustimmen wollen.',
    'Je mehr Information online und per KI verfügbar ist, desto wichtiger werden Erlebnis, Probefahrt, Ergonomie und Vertrauen vor Ort.',
    o5('post', 'these', 'reichweite', 'these', 'meinung'), [3, 4, 5, 6]),
  E('ki-termin', 'vertrieb', 'Wie ich mich mit KI in 5 Minuten auf jedes Kundengespräch vorbereite',
    'KI + Vertrieb in einem: konkret, nachmachbar und genau dein Alltag. Wird gespeichert und weitergeschickt.',
    'Vor einem Termin: Kundenhistorie und Anfrage zusammenfassen lassen, mögliche Fragen und Einwände vorbereiten, passende Produkte und Argumente sortieren. Mit ehrlicher Grenze: Zuhören ersetzt das nicht.',
    o5('karussell', 'anleitung', 'expertise', 'zahl', 'speichern')),
  E('ki-show', 'vertrieb', 'KI im Vertrieb: was bei uns wirklich Zeit spart – und was nur Show ist',
    'Ehrliche Einordnung statt Hype. Genau solche Posts werden im Vertrieb kommentiert und geteilt.',
    'Viele KI-Versprechen im Vertrieb klingen gut. Im Alltag zählt, was Zeit spart: Anfragen vorsortieren, Angebote vorbereiten, Nachfassen. Weniger hilfreich ist, was Beziehung und Vertrauen ersetzen soll.',
    o5('post', 'mythos', 'diskussion', 'these', 'meinung')),
  E('ki-verkaeufer', 'vertrieb', 'Verkäufer mit KI ersetzen Verkäufer ohne KI – stimmt das wirklich?',
    'Steile These aus deinem Feld. Löst Widerspruch aus – und Kommentare sind das stärkste Signal.',
    'Die These wird oft wiederholt. Was davon stimmt im Fachhandel, wo Beratung, Probefahrt und Vertrauen entscheiden? Wo hilft KI wirklich, wo nicht?',
    o5('post', 'these', 'diskussion', 'these', 'meinung')),
  E('anfragen', 'vertrieb', 'Anfragen beantworten in Minuten statt Tagen: mein KI-Workflow',
    'Vorher/Nachher aus dem echten Alltag zeigt Wirkung. Perfekt für Entscheider, die nach Praxis suchen.',
    'Kundenanfragen per Mail, Formular oder Chat: wie KI beim Sortieren, Antworten-Vorbereiten und Nachfassen hilft – und wo ein Mensch draufschauen muss.',
    o5('post', 'vorher', 'expertise', 'kontrast', 'erfahrung')),
  E('morgen-prompt', 'praxis', 'Der eine Prompt, den ich jeden Morgen nutze',
    'Kurz, persönlich, sofort nachmachbar. Solche Posts holen Reichweite und neue Follower.',
    'Ein fester Prompt am Morgen: Termine, Mails und offene Aufgaben ordnen lassen, Prioritäten setzen, den Tag vorbereiten. Mit dem genauen Prompt zum Kopieren.',
    o5('post', 'anleitung', 'reichweite', 'gestaendnis', 'speichern')),
  E('tool-vergleich', 'praxis', 'ChatGPT, Claude oder Gemini: was ich im Job wofür nutze',
    'Die meistgestellte KI-Frage. Als Karussell gut zu speichern und zu vergleichen.',
    'Unterschiedliche KI-Werkzeuge haben unterschiedliche Stärken: lange Dokumente, schnelle Recherche, Arbeit im eigenen Büroalltag. Ein ehrlicher Vergleich aus dem Arbeitsalltag in Handel und Vertrieb.',
    o5('karussell', 'vergleich', 'expertise', 'frage', 'speichern')),
  E('skills-statt-prompts', 'claude', 'Warum ich Claude Aufgaben einmal beibringe, statt jedes Mal neu zu prompten',
    'Claude-Skills sind gerade neu und viel diskutiert – du kannst als Praktiker zeigen, was sie im Alltag bringen.',
    'Mit Claude-Skills lassen sich wiederkehrende Aufgaben (z. B. Produkttexte prüfen, Angebote im Hausstil) einmal beschreiben und immer wieder gleich gut ausführen.',
    o5('post', 'test', 'expertise', 'kontrast', 'frage')),
  E('agent-kontrolle', 'vertrieb', 'KI-Einkaufsagenten: Wer entscheidet eigentlich, welches Produkt empfohlen wird?',
    'Kritische Frage mitten aus KI und Vertrieb. Hinterfragt den Hype, ohne ihn abzulehnen – genau das schafft Glaubwürdigkeit.',
    'Wenn KI-Agenten für Kunden vergleichen und kaufen, entscheiden Datenqualität, Partnerschaften und Algorithmen mit, wer sichtbar ist. Offen ist, wie neutral solche Empfehlungen sind und was das für kleinere Händler und Fachberatung heißt.',
    o5('post', 'kritisch', 'haltung', 'zweifel', 'meinung')),
  E('ki-haftung', 'regeln', 'Wenn die KI falsch berät: Wer haftet eigentlich im Handel?',
    'Heikles, aber wichtiges Thema. Wer es sachlich hinterfragt, wird als nachdenkliche Stimme wahrgenommen.',
    'Chatbots und KI-Assistenten geben Kaufberatung, Reichweiten- oder Kompatibilitätsangaben. Was passiert, wenn sie falsch liegen? Welche Verantwortung bleibt beim Händler, und wie geht man damit sauber um? Keine Rechtsberatung, sondern Fragen aus der Praxis.',
    o5('post', 'heikel', 'haltung', 'frage', 'meinung')),
  E('hype-check', 'meinung', 'KI-Hype im Handel: Diese 3 Versprechen glaube ich nicht mehr',
    'Hinterfragt gängige KI-Versprechen aus eigener Erfahrung. Polarisiert fair und bringt viele Kommentare.',
    'Typische Versprechen wie „KI ersetzt die Beratung“, „Agenten übernehmen den Einkauf sofort“ oder „ein Tool löst die Datenprobleme“ im Abgleich mit dem Alltag im Handel.',
    o5('post', 'advocatus', 'haltung', 'zweifel', 'meinung')),
  E('ki-kompetenz', 'regeln', 'KI-Kompetenz im Team: was wir im Handel ganz praktisch tun',
    'Seit dem EU AI Act Pflicht für Unternehmen, die KI einsetzen – viele suchen nach praktischen Beispielen.',
    'Unternehmen müssen sicherstellen, dass Mitarbeitende, die KI nutzen, ausreichende KI-Kompetenz haben. Wie das im Alltag aussehen kann: kurze Schulungen, klare Regeln, gute Beispiele.',
    o5('post', 'anleitung', 'expertise', 'frage', 'erfahrung')),
];
const EINSICHTEN = [
  ['🎯', 'Bleib bei 3–4 Kernthemen', 'LinkedIn ordnet dich so als Experte ein und zeigt deine Posts gezielt Leuten, die sich dafür interessieren.'],
  ['⏱️', 'Lesezeit zählt', 'Karussells und PDF-Guides halten Leser am längsten im Beitrag – das wertet der Feed hoch.'],
  ['💬', 'Kommentare vor Likes', 'Echte Frage am Ende und in der ersten Stunde selbst antworten. Speichern und Teilen zählen ebenfalls mehr als Likes.'],
  ['🔗', 'Kein Link im Post', 'Quellen in den ersten Kommentar – Links im Text kosten Reichweite.'],
  ['🧭', 'Einordnen statt wiederholen', 'Nicht die News nacherzählen, sondern: Was heißt das für uns im Handel?'],
];
// Deine Schwerpunkte: danach werden News, Updates und Empfehlungen sortiert
const FOKUS = {
  ki:['🤖', 'KI & Tools', /\bKI\b|\bAI\b|künstliche intelligenz|claude|anthropic|chatgpt|openai|gemini|copilot|llm|sprachmodell|modell|agent|prompt|automatisier/i],
  vertrieb:['🤝', 'Vertrieb', /vertrieb|sales|verkauf|kunde|crm|beratung|angebot|\blead|b2b|kaufentscheid|kaufberatung|einkauf|shopping|checkout/i],
  ecom:['🛒', 'E-Commerce & Handel', /e-?commerce|online-?(shop|handel)|\bshops?\b|marktpl|retail|einzelhandel|händler|handel|black friday|cyber (week|monday)|onlineumsatz/i],
  erp:['🧩', 'ERP & Daten', /\berp\b|stammdaten|artikeldaten|produktdaten|schnittstell|warenwirtschaft|\blager|datenqualität|prozess/i],
  rad:['🚲', 'Fahrrad & E-Bike', /fahrrad|e-?bike|pedelec|\bbike|zweirad|lastenrad|dienstrad|velo/i],
  claude:['✳️', 'Claude & Skills', /claude|anthropic|\bskills?\b|\bmcp\b|cowork/i],
};
const FOKUS_DEFAULT = ['ki', 'vertrieb', 'ecom', 'rad'];
const KAT_FOKUS = {alltag:'ki', ecom:'ecom', rad:'rad', erp:'erp', vertrieb:'vertrieb', praxis:'ki', claude:'claude', tools:'ki', meinung:'ki', karriere:'ki', regeln:'ki', news:'ki'};
// Wie gut passt ein Text zu deinen Schwerpunkten? Mehrere Treffer zählen mehr (z. B. KI + Vertrieb).
function passung(text, fokus = FOKUS_DEFAULT) {
  const treffer = Object.entries(FOKUS).filter(([id, [, , re]]) => re.test(text));
  const meine = treffer.filter(([id]) => fokus.includes(id));
  return {score:meine.length * 3 + (meine.length >= 2 ? 2 : 0) + (treffer.length - meine.length) * 0.5, labels:meine.map(([id, [i, l]]) => i + ' ' + l), ids:meine.map(([id]) => id)};
}
const tagIso = d => { const x = new Date(d); return Number.isFinite(x.valueOf()) ? x.toLocaleDateString('sv') : String(d).slice(0, 10); };
const tageZurueck = d => Math.round((new Date(new Date().toLocaleDateString('sv')) - new Date(tagIso(d))) / 864e5);
const wannLabel = d => { const n = tageZurueck(d); return n <= 0 ? 'Heute' : n === 1 ? 'Gestern' : 'vor ' + n + ' Tagen'; };
// Daily: was heute (sonst in den letzten Tagen) neu ist, sortiert nach deinen Schwerpunkten
function daily(themen, fokus = FOKUS_DEFAULT) {
  const wertung = t => ({t, p:passung(t.xy + ' ' + t.kontext, fokus)});
  const sortier = (a, b) => tageZurueck(a.t.datum) - tageZurueck(b.t.datum) || b.p.score - a.p.score || (b.t.hot === true) - (a.t.hot === true);
  let tage = 1, news = [];
  for (; tage <= 5 && news.length < 4; tage++) news = themen.filter(t => t.art === 'news' && !t.update && t.datum && tageZurueck(t.datum) <= tage).map(wertung).filter(x => x.p.ids.length);
  news.sort((a, b) => b.p.score + (tageZurueck(b.t.datum) <= 0 ? 2 : 0) - a.p.score - (tageZurueck(a.t.datum) <= 0 ? 2 : 0) || sortier(a, b));
  const updates = themen.filter(t => t.update && t.datum && tageZurueck(t.datum) <= 3).map(wertung).filter(x => x.p.ids.length).sort(sortier);
  return {news:news.slice(0, 6), updates:updates.slice(0, 6)};
}
function dailyPrompt(d, p = profil()) {
  const zeile = (x, i) => (i + 1) + '. ' + x.t.xy + (x.t.quelle?.name ? ' (' + x.t.quelle.name + (x.t.quelle.url ? ', ' + x.t.quelle.url : '') + ')' : '');
  return 'Hier sind die neuesten Meldungen für mich (' + new Date().toLocaleDateString('de-DE', {weekday:'long', day:'numeric', month:'long'}) + '):\n\nNews:\n' + d.news.map(zeile).join('\n') +
    (d.updates.length ? '\n\nUpdates der KI-Anbieter:\n' + d.updates.map(zeile).join('\n') : '') +
    '\n\nIch arbeite in ' + (p.rolle || 'Vertrieb und E-Commerce') + '. Bitte:\n1. Fasse jede Meldung in einem Satz auf Deutsch zusammen.\n2. Sag mir, welche 2 für meine Arbeit heute am wichtigsten sind und warum.\n3. Schlag mir zu der stärksten einen LinkedIn-Post vor: Blickwinkel, erste Zeile (max. 140 Zeichen) und Aufbau.\n4. Nenne eine Sache, die ich heute direkt ausprobieren kann.\nErfinde nichts dazu; wenn eine Meldung unklar ist, sag es.';
}
const MONAT = ['', 'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function empfehlungen(themen, used = {}, limit = 12, fokus = FOKUS_DEFAULT) {
  const monat = new Date().getMonth() + 1;
  const out = [];
  for (const t of themen) {
    let score = 0; const gruende = [];
    if (t.empf) {
      const e = t.empf;
      if (e.monate.length && !e.monate.includes(monat)) continue;
      const f = KAT_FOKUS[e.kat];
      const p = passung(e.xy + ' ' + e.kontext, fokus);
      score = 4 + (e.monate.length ? 3 : 0) + (fokus.includes(f) ? 4 : -4) + Math.min(p.score, 6);
      if (e.monate.length) gruende.push('Passt jetzt im ' + MONAT[monat]);
      for (const l of p.labels.slice(0, 2)) gruende.push(l);
      if (!gruende.length) gruende.push(KAT_LABEL[e.kat] || 'Dein Kernthema');
      out.push({t, o:e.o, warum:e.warum, gruende, score:score - (used[t.id] ? 20 : 0) + (hashId(t.id + new Date().toISOString().slice(0, 10)).charCodeAt(0) % 3)});
      continue;
    }
    if (t.art !== 'news' || !t.datum || t.update) continue;
    const alter = tageAlt(t.datum);
    if (alter > 7) continue;
    const p = passung(t.xy + ' ' + t.kontext, fokus);
    if (p.ids.length < 2) continue;
    score = p.score + (alter <= 2 ? 4 : 1) + (t.hot ? 2 : 0);
    gruende.push(alter <= 2 ? 'Ganz frisch' : 'Diese Woche');
    for (const l of p.labels.slice(0, 2)) gruende.push(l);
    if (t.hot) gruende.push('Wird viel diskutiert');
    if (t.heikel) { gruende.unshift('⚠️ Heikel'); score += 2; }
    out.push({t, o:t.heikel ? o5('post', 'kritisch', 'haltung', 'zweifel', 'meinung') : o5('post', 'einordnung', 'expertise', 'zahl', 'frage'), warum:(t.heikel ? 'Heikle Meldung: Hier lohnt es sich, Dinge zu hinterfragen statt nachzuerzählen. ' : '') +'Trifft deine Schwerpunkte ' + p.labels.slice(0, 2).map(l => l.replace(/^\S+ /, '')).join(' und ') + (alter <= 2 ? ', gerade erst erschienen' : '') + '. Wer früh einordnet, wird als Experte wahrgenommen: nicht nacherzählen, sondern sagen, was es für den Handel heißt.', gruende, score:score - (used[t.id] ? 20 : 0)});
  }
  out.sort((a, b) => b.score - a.score);
  // Abwechslung: höchstens 2 pro Kategorie und höchstens 3 News
  const proKat = {}, auswahl = []; let news = 0;
  for (const r of out) {
    const k = r.t.empf?.kat || 'news';
    if ((proKat[k] || 0) >= 2 || (k === 'news' && news >= 3)) continue;
    proKat[k] = (proKat[k] || 0) + 1; if (k === 'news') news++;
    auswahl.push(r);
    if (auswahl.length >= limit) break;
  }
  return auswahl;
}

// ---------------------------------------------------------------------
// Themen sammeln
// ---------------------------------------------------------------------
function profil() {
  const def = window.kompassLinkedIn?.PROFIL_DEFAULT || {};
  return {...def, ...store.get('kompass-linkedin-profil', {})};
}
const UPDATE_QUELLE = /changelog|newsroom|release|produktnews|ki-blog|blog|copilot/i;
function newsThemen() {
  const list = window.kompassRadar?.fresh?.() || [];
  return list.filter(i => i && i.title).map(i => {
    const update = UPDATE_QUELLE.test(i.source || '') && !/^Google News/i.test(i.source || '');
    let xy = String(i.title_de || i.title).replace(/\.$/, '');
    if (/^v?\d+(\.\d+)+\b/.test(xy)) xy = 'Neues Update ' + String(i.source || i.provider || '').replace(/ ?(Changelog|Release Notes?)/i, '') + ' ' + xy;
    const kontext = [i.summary ? kuerzen(i.summary, 400) : '', i.title_de ? 'Originaltitel: ' + i.title : ''].filter(Boolean).join(' ');
    const heikel = HEIKEL.test(xy + ' ' + i.title);
    return {id:'n' + hashId(i.url || i.title), kats:newsKats(i), xy, kontext, update, heikel, meinungen:window.KIRA_EXTRA?.kurz?.[i.url]?.meinungen || [],
      quelle:{name:i.provider || i.source || '', datum:i.date || '', url:/^https:\/\//.test(i.url || '') ? i.url : ''}, datum:i.date, hot:!!i.hot, art:'news'};
  });
}
function skillThemen() {
  const S = window.kompassSkills;
  if (!S) return [];
  const out = rangTop(S).map(s => ({id:'s-' + s.id, kats:['claude'], xy:'Der Claude-Skill /' + s.id + ' (' + s.titel + ') im Praxistest', kontext:s.was + ' Nutzen: ' + s.nutzen, art:'skill'}));
  const live = S.live?.();
  if (live) {
    for (const r of live.repos || []) for (const n of r.skills || []) {
      const f = live.firstSeen?.[r.id + '/' + n];
      if (f && f !== 'basis' && tageAlt(f) <= 30) out.push({id:'sn-' + hashId(r.id + n), update:true, kats:['claude', 'heute'], xy:'Neu bei Claude: der Skill /' + n + ' und was er im Arbeitsalltag bringt', kontext:'Neu in der Sammlung „' + r.label + '“.', quelle:{name:'GitHub · ' + r.repo, datum:f, url:'https://github.com/' + r.repo}, datum:f, art:'news'});
    }
    for (const h of (live.gespraech || []).slice(0, 8)) out.push({id:'hn-' + hashId(h.url), kats:['claude'], xy:h.title_de || h.title, kontext:'Diskussion auf Hacker News (' + h.points + ' Punkte, ' + h.comments + ' Kommentare). Die Quelle ist englisch, der Post wird auf Deutsch geschrieben.', quelle:{name:'Hacker News', datum:h.date, url:h.url}, datum:h.date, art:'news'});
  }
  return out;
}
const rangTop = S => S.auswahl ? S.auswahl('top', '') : [];
function bibliothek() {
  const L = window.kompassLinkedIn;
  const out = EMPFEHLUNGEN.map(e => ({id:'e-' + e.id, kats:[e.kat], xy:e.xy, kontext:e.kontext, art:'thema', empf:e, ...(e.quelle ? {quelle:e.quelle} : {})}));
  for (const t of L?.THEMEN || []) out.push({id:'t-' + t.id, kats:[SAEULE_KAT[t.s] || 'praxis'], xy:t.titel, kontext:t.idee, art:'thema'});
  for (const [kat, list] of Object.entries(WELT)) for (const xy of list) out.push({id:'w-' + hashId(xy), kats:[kat], xy, kontext:'', art:'thema'});
  for (const a of L?.anlaesseFuer?.() || []) out.push({id:'a-' + a.id, kats:['anlass'], xy:a.titel, kontext:a.idee, art:'anlass'});
  for (const [name, teile] of SERIEN) teile.forEach((t, i) => out.push({id:'se-' + hashId(name + i), kats:['serie'], xy:'Serie „' + name + '“, Teil ' + (i + 1) + '/' + teile.length + ': ' + t, kontext:i ? 'Teil einer fortlaufenden Serie, knüpfe kurz an den vorigen Teil an.' : 'Auftakt einer Serie: kündige an, was die Leser in den nächsten Wochen erwartet.', art:'serie'}));
  return out;
}
// Post-Ideen, die Claude beim Briefing aus den News vorschlägt (radar-digest.json)
function digestThemen() {
  const ideen = window.KIRA_DIGEST?.neu?.linkedin || [];
  return ideen.map(x => {
    const q = x.quelle;
    return {id:'d-' + hashId(x.titel), kats:['heute', 'news'], xy:x.titel, art:'news', hot:true, ki:true, hook:x.hook, winkel:x.winkel, meinungen:Array.isArray(x.meinungen) ? x.meinungen : [], datum:q?.datum || new Date().toISOString().slice(0, 10),
      kontext:[q ? 'Die Meldung: ' + q.titel + (q.text ? '. ' + q.text.replace(/\.$/, '') : '') + '.' : '', 'Vorgeschlagener Einstieg (gern verbessern): „' + x.hook.replace(/[.!]$/, '') + '“', x.winkel ? '· Winkel: ' + x.winkel : ''].filter(Boolean).join(' '),
      quelle:{name:q?.anbieter || '', datum:q?.datum || '', url:/^https:\/\//.test(q?.url || '') ? q.url : ''}};
  });
}
function alleThemen() {
  const seen = new Set();
  const out = [];
  for (const t of [...digestThemen(), ...newsThemen(), ...skillThemen(), ...bibliothek()]) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    if (t.datum && tageAlt(t.datum) <= 2 && !t.kats.includes('heute')) t.kats.push('heute');
    out.push(t);
  }
  return out;
}


// ---------------------------------------------------------------------
// Prompt bauen
// ---------------------------------------------------------------------
const opt = o => { const r = {...OPT_DEFAULT, ...(o || {})}; if (!FORMATE[r.format]) r.format = 'post'; return r; };
function ersteZeile(t, o) { return (FORMATE[o.format] || FORMATE.post).satz + ' ' + t.xy; }
// Heikle Meldungen: Kritik, Risiken, Konflikte, Pannen, Recht. Hier lohnt sich ein kritischer Blick.
const HEIKEL = /klage|verklagt|kritik|kritisier|warn|risik|datenschutz|leak|panne|ausfall|offline|entlass|stellenabbau|jobs? (fallen|weg)|verbot|verbiet|strafe|bußgeld|manipul|fake|deepfake|betrug|sicherheitslücke|gehackt|hack|urheber|kontrovers|streit|rückruf|rolle rückwärts|überwach|bias|diskrimin|halluzin|abmahn|kartell|monopol|lawsuit|\bban\b|fine[ds]?\b|breach|layoff|controvers|concern|backlash|investigat|ermittl|probe\b|scam|ki-training|training (mit|on) (nutzer|user)|umstritten|kontroll(verlust|e verlieren)|out of control/i;
const kritischerModus = (t, o) => ['kritisch', 'heikel', 'advocatus', 'gegen', 'mythos'].includes(o.formel) || o.ziel === 'haltung' || o.ton === 'kritisch' || o.hook === 'zweifel' || !!t.heikel;
function promptText(t, o = {}, p = profil()) {
  o = opt(o);
  const f = FORMATE[o.format] || FORMATE.post;
  const kopf = ersteZeile(t, o);
  if (o.kurzprompt) return kopf;
  const z = [kopf, ''];
  const ctx = [];
  if (t.kontext) ctx.push('Worum es geht: ' + t.kontext);
  if (o.quelle && t.quelle?.name) ctx.push('Quelle: ' + [t.quelle.name, fmtDate(t.quelle.datum), t.quelle.url].filter(Boolean).join(', ') + '.');
  if (String(o.erlebnis).trim()) ctx.push('Mein eigenes Erlebnis dazu: ' + String(o.erlebnis).trim());
  if (String(o.meinung).trim()) ctx.push('Meine Meinung dazu (darum dreht sich der Post): ' + String(o.meinung).trim());
  else if (o.meinungFragen) ctx.push('Meine Meinung steht noch nicht fest: Schlag mir zuerst 3 klar unterschiedliche Haltungen vor (je 1 Satz, z. B. dafür, skeptisch, pragmatisch), frag mich, welche ich nehme, und schreib den Post erst danach.');
  if (ctx.length) z.push(...ctx, '');
  const textFormat = !['hooks', 'kommentare'].includes(o.format);
  z.push('So soll er aufgebaut sein:');
  if (String(o.meinung).trim() && textFormat) z.push('- Haltung: Der Post vertritt meine Meinung von oben als roten Faden, begründet mit 2–3 Argumenten oder Beispielen, und nennt fair ein Gegenargument. ' + (STAERKEN[o.staerke] || STAERKEN.klar)[1]);
  if (textFormat) z.push('- Aufbau: ' + (FORMELN[o.formel] || FORMELN.auto).label + '. ' + (FORMELN[o.formel] || FORMELN.auto).text);
  for (const r of f.regeln) z.push('- ' + r);
  z.push('- Ziel: ' + ZIELE[o.ziel][1]);
  z.push('- Zielgruppe: ' + (o.gruppe === 'profil' ? (p.zielgruppe || GRUPPEN.handel) : GRUPPEN[o.gruppe]) + '.');
  z.push('- Ton: ' + (o.ton === 'profil' ? (p.ton || 'nahbar') : TONE[o.ton]) + ', Leser ' + (p.anrede === 'sie' ? 'siezen' : 'duzen') + ', Emojis: ' + (p.emojis || 'wenig') + '.');
  if (textFormat && ['post', 'bild', 'serie'].includes(o.format)) z.push('- Länge: ' + LAENGEN[o.laenge][1] + (o.format === 'serie' ? ' je Post' : '') + '.');
  if (textFormat) {
    z.push('- Einstieg: ' + HOOKS[o.hook] + '. Die erste Zeile hat höchstens 140 Zeichen und macht neugierig, ohne Clickbait.');
    z.push('- Schluss: ' + CTAS[o.cta] + '.');
  }
  if (o.profil) {
    z.push('', 'Über mich (damit es nach mir klingt):');
    z.push('- Ich arbeite in ' + (p.rolle || 'Vertrieb und E-Commerce') + '.');
    if (p.ueber) z.push('- ' + kuerzen(p.ueber, 300));
    if (p.haltung) z.push('- Meine Haltung: ' + kuerzen(p.haltung, 200));
    const phrasen = String(p.phrasen || '').trim(), tabu = String(p.tabu || '').trim();
    if (phrasen) z.push('- Typische Formulierungen von mir: ' + kuerzen(phrasen, 200));
    if (tabu) z.push('- Diese Wörter nie verwenden: ' + kuerzen(tabu, 200));
    if (p.beispiele && String(p.beispiele).trim()) z.push('- So klinge ich (Beispiel-Posts):', kuerzen(String(p.beispiele).trim(), 1500));
  }
  z.push('', 'Regeln:');
  z.push('- Ich-Form, für mein persönliches Profil, kein Unternehmenston.');
  z.push('- Keine Floskeln wie „Gamechanger“, „In der heutigen Zeit“ oder „spannende Reise“.');
  if (textFormat) z.push('- Kein Link im Text. 3–5 passende Hashtags am Ende.');
  z.push('- Erfinde keine Zahlen, Kunden oder Erlebnisse. Wo etwas Eigenes fehlt, setze [Platzhalter].');
  if (kritischerModus(t, o)) {
    z.push('- Kritisch hinterfragen ist ausdrücklich erwünscht: Sag klar, was dich skeptisch macht, und begründe es.');
    z.push('- Trenne Fakten (mit Quelle) sauber von deiner Meinung. Kritik an der Sache, nie an Personen. Keine Unterstellungen; was nicht belegt ist, als Frage formulieren.');
    z.push('- Kein Empörungston und kein Clickbait. Nenne fair auch die andere Seite.');
  }
  const liefern = [];
  if (o.varianten && textFormat) liefern.push('drei unterschiedliche Varianten (z. B. sachlich, persönlich, mutig), damit ich wählen kann');
  if (o.hooksAlt && textFormat) liefern.push('5 alternative erste Zeilen');
  if (o.kommentar && textFormat) liefern.push('einen ersten Kommentar' + (t.quelle?.url ? ' mit der Quelle' : '') + ', den ich direkt nach dem Posten setze');
  if (liefern.length) z.push('', 'Liefere zusätzlich: ' + liefern.join('; ') + '.');
  if (o.interview) z.push('', 'Wichtig: Schreib noch nicht sofort. Stell mir zuerst 3 kurze Fragen, die den Beitrag persönlicher und konkreter machen, und warte auf meine Antworten.');
  return z.join('\n');
}
// ---------------------------------------------------------------------
// Deine Meinung: Haltungen zur Auswahl, bevor der Prompt gebaut wird
// ---------------------------------------------------------------------
const HALTUNGEN = [
  {id:'pro', icon:'👍', label:'Dafür', text:'Ich finde das richtig und sinnvoll – und für Händler wie uns früher relevant, als viele denken.'},
  {id:'pragmatisch', icon:'🛠️', label:'Pragmatisch', text:'Klingt gut, aber entscheidend ist, ob es im Alltag Zeit oder Geld spart. Erst testen, dann urteilen.'},
  {id:'skeptisch', icon:'🤨', label:'Skeptisch', text:'Ich bin skeptisch: viel Versprechen, wenig Belege. Bevor ich mitmache, will ich echte Ergebnisse sehen.'},
  {id:'warnung', icon:'⚠️', label:'Schattenseite', text:'Das hat eine Schattenseite, über die zu wenig gesprochen wird – Datenschutz, Abhängigkeit oder Kosten.'},
  {id:'mensch', icon:'🤝', label:'Mensch zuerst', text:'Technik ist nur die halbe Miete: Am Ende entscheidet, ob Team und Kunden mitgehen.'},
  {id:'kunde', icon:'🚲', label:'Kunden-Sicht', text:'Für unsere Kunden zählt am Ende nur eins: schneller, ehrlicher und besser beraten zu werden.'},
  {id:'gegen', icon:'🔄', label:'Gegen den Strom', text:'Ich sehe das anders als die meisten: Der eigentliche Punkt wird gerade übersehen.'},
];
// Für allgemeine Themen ohne KI-Bezug passen andere Haltungen besser
const HALTUNGEN_ALLTAG = [
  {id:'lektion', icon:'💡', label:'Lektion', text:'Das Wichtigste, was ich daraus gelernt habe, hätte ich gern früher gewusst.'},
  {id:'ehrlich', icon:'🙃', label:'Ehrlich', text:'Ehrlich gesagt läuft das bei mir nicht immer rund – und genau darüber sollte man öfter sprechen.'},
  {id:'dank', icon:'🙏', label:'Dankbar', text:'Ich bin dankbar dafür, weil es mich beruflich weitergebracht hat.'},
  {id:'mutmacher', icon:'🚀', label:'Mutmacher', text:'Fang einfach an: Perfekt muss es nicht sein, aber es muss losgehen.'},
  {id:'gegen', icon:'🔄', label:'Gegen den Strom', text:'Ich sehe das anders als die meisten: Der eigentliche Punkt wird gerade übersehen.'},
  {id:'mensch', icon:'🤝', label:'Mensch zuerst', text:'Am Ende machen Menschen den Unterschied, nicht Tools oder Titel.'},
];
const STAERKEN = {vorsichtig:['Vorsichtig', 'Formuliere die Haltung abwägend und offen, nicht belehrend.'], klar:['Klar', 'Vertritt die Haltung klar und begründet.'], zugespitzt:['Zugespitzt', 'Spitze die Haltung zu, damit sie zum Widerspruch einlädt – aber fair und ohne Clickbait.']};
function haltungenFuer(t) {
  if (!t) return [];
  const eigene = (t.meinungen || []).filter(Boolean).slice(0, 3).map((text, i) => ({id:'k' + i, icon:['🎯', '⚖️', '💬'][i] || '🎯', label:['Passend', 'Abgewogen', 'Mutig'][i] || 'Passend', text, spezifisch:true}));
  const allgemein = t.kats?.includes('alltag') || t.kats?.includes('karriere') ? HALTUNGEN_ALLTAG : HALTUNGEN;
  return [...eigene, ...allgemein.filter(h => !eigene.some(e => e.text === h.text))].slice(0, eigene.length ? 7 : 7);
}

// Profi-Kette: fünf Schritte in einem Chat
function kette(t, o = {}, p = profil()) {
  o = opt(o);
  return [
    ['Winkel finden', 'Ich möchte auf LinkedIn über dieses Thema schreiben: ' + t.xy + (t.kontext ? '\nHintergrund: ' + t.kontext : '') + '\nSchlag mir 5 unterschiedliche Blickwinkel vor, aus denen ich als ' + (p.rolle || 'Praktiker aus Vertrieb und E-Commerce') + ' darüber schreiben könnte. Mindestens einer davon soll das Thema kritisch hinterfragen (was fehlt, wer profitiert, welche Risiken), einer die Gegenposition einnehmen. Je Winkel: eine Zeile Idee und eine mögliche erste Zeile. Sag mir, welchen du nehmen würdest.'],
    ['Entwurf schreiben', promptText(t, {...o, interview:false})],
    ['Kritik wie ein LinkedIn-Coach', 'Prüfe den Entwurf wie ein strenger LinkedIn-Coach: Hält die erste Zeile? Ist ein klarer Gedanke drin? Klingt es nach mir oder nach KI? Wo ist es zu lang? Traut sich der Post, etwas zu hinterfragen, oder plappert er nur nach? Ist Kritik fair und belegt? Gib 5 konkrete Verbesserungen und dann die überarbeitete Fassung.'],
    ['Hooks testen', 'Schreib 10 alternative erste Zeilen für den überarbeiteten Post, jede max. 140 Zeichen, in unterschiedlichen Stilen. Bewerte jede mit 1–10 für Neugier und Glaubwürdigkeit und empfiehl die beste.'],
    ['Kommentare vorbereiten', 'Schreib einen ersten Kommentar' + (t.quelle?.url ? ' mit der Quelle ' + t.quelle.url : '') + ' und bereite Antworten auf die 5 wahrscheinlichsten Kommentare vor, inklusive eines kritischen. Kurz, freundlich, auf Augenhöhe.'],
  ];
}
function wochenplan(liste, o = {}, p = profil()) {
  const top = liste.slice(0, 5);
  return 'Erstelle mir einen LinkedIn-Wochenplan mit ' + top.length + ' Posts zu diesen Themen:\n' + top.map((t, i) => (i + 1) + '. ' + t.xy).join('\n') +
    '\n\nFür jeden Post: bester Wochentag und Uhrzeit, Format, Aufbau, erste Zeile und den fertigen Text (' + LAENGEN[opt(o).laenge][1] + ').' +
    '\nAbwechslung bei Format und Aufbau, damit es nicht eintönig wird. Ich-Form, ich arbeite in ' + (p.rolle || 'Vertrieb und E-Commerce') + ', Ton ' + (p.ton || 'nahbar') + '.' +
    '\nKeine Floskeln, keine erfundenen Zahlen oder Erlebnisse ([Platzhalter] verwenden), kein Link im Text, 3–5 Hashtags je Post.';
}

// ---------------------------------------------------------------------
// Oberfläche: links Themen, rechts der Prompt-Baukasten
// ---------------------------------------------------------------------
let api = null;
const select = (label, werte, aktuell, onChange) => {
  const w = el('label', null, 'lp-field');
  w.append(el('span', label));
  const s = el('select');
  for (const [v, l] of werte) { const o = el('option', l); o.value = v; if (v === aktuell) o.selected = true; s.append(o); }
  s.addEventListener('change', () => onChange(s.value));
  w.append(s);
  return w;
};
const haken = (label, wert, onChange, tipp) => {
  const w = el('label', null, 'lp-check'); if (tipp) w.title = tipp;
  const c = el('input'); c.type = 'checkbox'; c.checked = !!wert;
  c.addEventListener('change', () => onChange(c.checked));
  w.append(c, el('span', label));
  return w;
};

// Ergebnisse aus „Diese Woche ausprobieren“ (radar.js, Schlüssel kira-proben)
const probenErgebnisse = () => { const l = store.get('kira-proben', []); return Array.isArray(l) ? l.filter(p => p?.erledigt && p.ergebnis) : []; };
// Ersetzt die erste [Platzhalter …]-Stelle durch das eigene Ergebnis
const setzeErgebnis = (text, ergebnis) => String(text).replace(/\[Platzhalter[^\]]*\]/, () => String(ergebnis).trim());

function build() {
  const root = document.getElementById('lp-app');
  if (!root) return;
  const gespeichert = store.get(KEY, {});
  const st = {kat:'heute', merk:[], used:{}, wahl:null, fokus:FOKUS_DEFAULT, ...gespeichert, o:opt(gespeichert.o)};
  if (!Array.isArray(st.fokus) || !st.fokus.length) st.fokus = FOKUS_DEFAULT;
  if (!KAT_LABEL[st.kat]) st.kat = 'heute';
  const save = () => store.set(KEY, {kat:st.kat, fokus:st.fokus, merk:st.merk.slice(-300), used:st.used, o:{...st.o, erlebnis:'', meinung:'', meinungFragen:false}, wahl:st.wahl});
  let suche = '', limit = 30, ai = null, themen = [], aktuell = null, gewaehlt = false, ausProbe = false;
  const paketTexte = new Map(); // Posts, in die ein eigenes Ergebnis eingesetzt wurde

  // Grundgerüst
  const today = el('div', null, 'lp-top');
  const dailyBox = el('section', null, 'lp-daily'); dailyBox.setAttribute('aria-label', 'Dein Daily');
  const tippBox = el('section', null, 'lp-tipps'); tippBox.setAttribute('aria-label', 'Empfohlen für dich');
  const grid = el('div', null, 'lp-grid');
  const liste = el('section', null, 'box lp-list'); liste.setAttribute('aria-label', 'Themen');
  const bau = el('section', null, 'box lp-build'); bau.setAttribute('aria-label', 'Dein Prompt');
  grid.append(liste, bau);
  const kiIdeen = el('section', null, 'lp-ki-ideen'); kiIdeen.id = 'li-news-ideen'; kiIdeen.hidden = true;
  const paketBox = el('section', null, 'lp-paket'); paketBox.id = 'li-paket'; paketBox.hidden = true;
  root.append(paketBox, kiIdeen, dailyBox, today, tippBox, grid);

  // ----- Themenliste -----
  const lHead = el('div', null, 'lp-step'); lHead.append(el('b', '1'), el('span', 'Thema wählen'));
  const find = el('div', null, 'lp-find');
  const input = el('input'); input.type = 'search'; input.placeholder = 'Eigenes Thema eintippen oder suchen …'; input.setAttribute('aria-label', 'Eigenes Thema oder Suche');
  find.append(input);
  const katRow = el('div', null, 'sk-tabs lp-kats');
  const info = el('p', '', 'lp-info');
  const rows = el('div', null, 'lp-rows');
  const more = el('button', 'Mehr Themen', 'lab-btn ghost lp-more'); more.type = 'button';
  liste.append(lHead, find, katRow, info, rows, more);

  input.addEventListener('input', () => { suche = input.value.trim(); limit = 30; renderKats(); renderRows(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && suche) { waehle({id:'c-' + hashId(suche), kats:['eigen'], xy:suche, kontext:'', art:'eigen'}, true); } });
  more.addEventListener('click', () => { limit += 30; renderRows(); });

  let tipps = [];
  const imKat = (t, k) => k === 'tipp' ? tipps.some(r => r.t.id === t.id) : k === 'alle' ? true : k === 'merk' ? st.merk.includes(t.id) : t.kats.includes(k);
  const fit = new Map();
  const fitVon = t => { if (!fit.has(t.id)) fit.set(t.id, passung(t.xy + ' ' + t.kontext, st.fokus).score); return fit.get(t.id); };
  const sortiert = list => [...list].sort((a, b) => (b.datum ? 1 : 0) - (a.datum ? 1 : 0) || tagIso(b.datum || 0).localeCompare(tagIso(a.datum || 0)) || fitVon(b) - fitVon(a) || (b.hot === true) - (a.hot === true));
  function auswahl() {
    if (suche) { const q = suche.toLowerCase(); return sortiert(themen.filter(t => (t.xy + ' ' + t.kontext).toLowerCase().includes(q))); }
    if (st.kat === 'tipp') return tipps.map(r => r.t);
    return sortiert(themen.filter(t => imKat(t, st.kat)));
  }
  function renderKats() {
    katRow.replaceChildren(...KATS.map(([id, label]) => {
      const n = themen.filter(t => imKat(t, id)).length;
      if (!n && !['heute', 'merk', 'tipp'].includes(id)) return null;
      const b = el('button', null, 'sk-tab' + (st.kat === id && !suche ? ' on' : '')); b.type = 'button';
      b.style.setProperty('--kc', stil(id)[1]);
      b.append(el('i', stil(id)[0], 'lp-kic'), el('span', label), el('b', String(n)));
      b.addEventListener('click', () => { st.kat = id; suche = ''; input.value = ''; limit = 30; save(); renderKats(); renderRows(); });
      return b;
    }).filter(Boolean));
  }
  function row(t) {
    const r = el('div', null, 'lp-row' + (aktuell?.id === t.id ? ' on' : '') + (st.used[t.id] ? ' used' : ''));
    const k = t.kats.find(x => x !== 'heute' && x !== 'news') || t.kats[0];
    r.dataset.kat = k;
    if (tipps.some(x => x.t.id === t.id)) r.classList.add('tipp');
    r.style.setProperty('--kc', stil(k)[1]);
    const main = el('button', null, 'lp-row-main'); main.type = 'button';
    const meta = el('span', null, 'lp-row-meta');
    meta.append(el('i', stil(k)[0] + ' ' + (KAT_LABEL[k] || 'Dein Thema')));
    if (tipps.some(x => x.t.id === t.id)) meta.append(el('em', '⭐ Empfohlen', 'lp-badge tipp'));
    if (t.datum && tageAlt(t.datum) <= 2) meta.append(el('em', 'Neu', 'lp-badge neu'));
    if (t.hot) meta.append(el('em', 'Heiß', 'lp-badge hot'));
    if (t.heikel) meta.append(el('em', '⚠️ Heikel', 'lp-badge heikel'));
    if (t.quelle?.name) meta.append(document.createTextNode(t.quelle.name + (t.quelle.datum ? ' · ' + fmtDate(t.quelle.datum) : '')));
    if (st.used[t.id]) meta.append(el('em', '✓ verwendet', 'lp-usedmark'));
    main.append(meta, el('b', t.xy));
    main.addEventListener('click', () => { const r = tipps.find(x => x.t.id === t.id); if (r) return nimm(r); mix = ''; waehle(t, true); });
    const merk = el('button', st.merk.includes(t.id) ? '★' : '☆', 'lp-merk'); merk.type = 'button'; merk.setAttribute('aria-label', 'Merken');
    merk.addEventListener('click', () => { st.merk = st.merk.includes(t.id) ? st.merk.filter(x => x !== t.id) : [...st.merk, t.id]; save(); merk.textContent = st.merk.includes(t.id) ? '★' : '☆'; renderKats(); });
    r.append(main, merk);
    return r;
  }
  function renderRows() {
    const list = auswahl();
    const eigen = suche ? [{id:'c-' + hashId(suche), kats:['eigen'], xy:suche, kontext:'', art:'eigen'}] : [];
    info.textContent = suche ? (list.length + ' passende Themen. Oder dein eigenes Thema verwenden:') : list.length + ' Themen · tippe eins an, rechts entsteht dein Prompt';
    rows.replaceChildren(...[...eigen, ...list.slice(0, limit)].map(row));
    if (!list.length && !suche) rows.append(el('p', st.kat === 'merk' ? 'Noch nichts gemerkt. Tippe auf ☆ neben einem Thema.' : 'Heute noch keine neuen Meldungen. Schau in „KI-News“ oder „Alle“.', 'lab-hint'));
    more.hidden = list.length <= limit;
  }

  // ----- Baukasten -----
  const bHead = el('div', null, 'lp-step'); bHead.append(el('b', '2'), el('span', 'Prompt bauen'));
  const thema = el('div', null, 'lp-thema');
  const haltung = el('section', null, 'lp-haltung');
  const rezepte = el('div', null, 'lp-rezepte');
  const formate = el('div', null, 'lp-formate'); formate.setAttribute('role', 'group'); formate.setAttribute('aria-label', 'Format');
  const formelBox = el('div', null, 'lp-formel');
  const fein = el('details', null, 'lp-fein');
  fein.open = !matchMedia('(max-width: 979px)').matches;
  const feinSum = el('summary');
  const felder = el('div', null, 'lp-felder');
  const persoenlich = el('details', null, 'lp-pers');
  const extras = el('div', null, 'lp-extras');
  const pHead = el('div', null, 'lp-step'); pHead.append(el('b', '3'), el('span', 'Kopieren oder schreiben lassen'));
  const vorschau = el('div', null, 'lp-preview');
  const voll = el('div', null, 'lp-preview');
  const dock = el('div', null, 'lp-dock');
  const aktionen = el('div', null, 'lp-btns');
  const ausgabe = el('div', null, 'lp-out'); ausgabe.hidden = true;
  const profi = el('details', null, 'lp-profi');
  dock.append(aktionen);
  bau.append(bHead, thema, haltung, el('span', 'Schnellrezepte', 'lp-lbl'), rezepte, el('span', 'Format', 'lp-lbl'), formate, el('span', 'Aufbau', 'lp-lbl'), formelBox, fein, pHead, vorschau, voll, ausgabe, profi, dock);

  fein.append(feinSum, felder, persoenlich, extras);
  let mix = '';
  const setze = patch => { Object.assign(st.o, patch); save(); renderBau(); };
  function renderBau() {
    const o = st.o;
    // Thema
    thema.replaceChildren();
    if (mix) thema.append(el('p', mix, 'lp-mix'));
    if (aktuell) {
      const m = el('small', (KAT_LABEL[aktuell.kats.find(x => x !== 'heute' && x !== 'news') || aktuell.kats[0]] || 'Dein Thema') + (aktuell.quelle?.name ? ' · ' + aktuell.quelle.name + (aktuell.quelle.datum ? ' · ' + fmtDate(aktuell.quelle.datum) : '') : ''));
      thema.append(m, el('b', aktuell.xy));
      if (aktuell.kontext) thema.append(el('p', kuerzen(aktuell.kontext, 220)));
      const links = el('div', null, 'lp-thema-links');
      if (aktuell.quelle?.url) { const a = el('a', 'Quelle öffnen ↗'); a.href = aktuell.quelle.url; a.target = '_blank'; a.rel = 'noopener'; links.append(a); }
      const wechsel = el('button', 'Anderes Thema wählen ↓', 'lp-link'); wechsel.type = 'button';
      wechsel.addEventListener('click', () => liste.scrollIntoView({behavior:'smooth', block:'start'}));
      links.append(wechsel); thema.append(links);
    } else thema.append(el('p', 'Wähle links ein Thema oder tippe ein eigenes ein.', 'lab-hint'));
    renderHaltung();
    // Rezepte
    rezepte.replaceChildren(...Object.entries(REZEPTE).map(([id, r]) => {
      const aktiv = Object.entries(r.o).every(([k, v]) => o[k] === v);
      const b = el('button', r.icon + ' ' + r.label, 'lp-chip' + (aktiv ? ' on' : '')); b.type = 'button';
      b.addEventListener('click', () => { mix = ''; setze(r.o); });
      return b;
    }));
    // Formate
    const kachel = ([id, f]) => {
      const b = el('button', null, 'lp-tile' + (o.format === id ? ' on' : '') + (id === 'flovo' ? ' flovo' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(o.format === id));
      b.append(el('i', f.icon), el('span', f.label));
      b.addEventListener('click', () => setze({format:id}));
      return b;
    };
    const alle = Object.entries(FORMATE);
    formate.replaceChildren(el('span', 'Beitrag', 'lp-fmt-h'), ...alle.filter(([, f]) => !f.helfer).map(kachel), el('span', 'Helfer rund um den Post', 'lp-fmt-h'), ...alle.filter(([, f]) => f.helfer).map(kachel));
    // Formel
    const fs = select('Aufbau', Object.entries(FORMELN).map(([k, v]) => [k, v.label]), o.formel, v => setze({formel:v}));
    fs.querySelector('span').remove();
    formelBox.replaceChildren(fs, el('small', FORMELN[o.formel].text));
    // Feinschliff
    felder.replaceChildren(
      select('Ziel', Object.entries(ZIELE).map(([k, v]) => [k, v[0]]), o.ziel, v => setze({ziel:v})),
      select('Ton', Object.entries(TONE).map(([k, v]) => [k, v[0].toUpperCase() + v.slice(1)]), o.ton, v => setze({ton:v})),
      select('Länge', Object.entries(LAENGEN).map(([k, v]) => [k, v[0] + ' · ' + v[1]]), o.laenge, v => setze({laenge:v})),
      select('Zielgruppe', Object.entries(GRUPPEN).map(([k, v]) => [k, v[0].toUpperCase() + v.slice(1)]), o.gruppe, v => setze({gruppe:v})),
      select('Einstieg', Object.entries(HOOKS).map(([k, v]) => [k, v[0].toUpperCase() + v.slice(1)]), o.hook, v => setze({hook:v})),
      select('Schluss', Object.entries(CTAS).map(([k, v]) => [k, v[0].toUpperCase() + v.slice(1)]), o.cta, v => setze({cta:v})),
    );
    feinSum.textContent = 'Feinschliff · ' + [ZIELE[o.ziel][0], LAENGEN[o.laenge][0], o.ton === 'profil' ? 'Ton aus Profil' : TONE[o.ton].split(' ')[0]].join(' · ');
    // Persönlich machen
    if (!persoenlich.dataset.built) {
      persoenlich.dataset.built = '1';
      const sum = el('summary', 'Persönlich machen: dein Erlebnis (optional)');
      const e = el('textarea'); e.rows = 2; e.placeholder = 'Dein Erlebnis oder Beispiel, z. B. „Letzte Woche hat ein Kunde …“'; e.setAttribute('aria-label', 'Dein Erlebnis');
      e.addEventListener('input', () => { st.o.erlebnis = e.value; ausProbe = false; renderVorschau(); });
      persoenlich.append(sum, e);
    }
    // Extras
    extras.replaceChildren(
      haken('Passend zu mir', o.profil, v => setze({profil:v}), 'Rolle, Haltung, Formulierungen und Beispiel-Posts aus deinem Profil anhängen'),
      haken('Quelle mitgeben', o.quelle, v => setze({quelle:v})),
      haken('3 Varianten', o.varianten, v => setze({varianten:v})),
      haken('5 Hook-Alternativen', o.hooksAlt, v => setze({hooksAlt:v})),
      haken('Ersten Kommentar', o.kommentar, v => setze({kommentar:v})),
      haken('Erst 3 Fragen an mich', o.interview, v => setze({interview:v}), 'Claude fragt zuerst nach, damit der Post persönlicher wird'),
      haken('Nur die eine Zeile', o.kurzprompt, v => setze({kurzprompt:v}), 'Nur „Erstelle mir … zum Thema: …“ ohne Zusätze'),
    );
    renderVorschau();
    renderAktionen();
    renderProfi();
  }
  // Schritt „Deine Meinung“: Haltung wählen, anpassen oder Claude Vorschläge machen lassen
  let haltungThema = null, eigeneMeinung = '';
  function renderHaltung() {
    haltung.hidden = !aktuell;
    if (!aktuell) return;
    if (haltungThema !== aktuell) { haltungThema = aktuell; st.o.meinung = ''; st.o.meinungFragen = false; eigeneMeinung = ''; }
    const optionen = haltungenFuer(aktuell);
    const kopf = el('div', null, 'lp-h-kopf');
    kopf.append(el('b', '💭 Deine Meinung'), el('small', aktuell.meinungen?.length ? 'Passend zum Thema vorgeschlagen – oder wähl eine Grundhaltung' : 'Wähl eine Haltung, pass sie an oder schreib deine eigene'));
    const grid = el('div', null, 'lp-h-grid');
    const gewaehlt = String(st.o.meinung || '');
    for (const hl of optionen) {
      const b = el('button', null, 'lp-h-opt' + (gewaehlt === hl.text ? ' on' : '') + (hl.spezifisch ? ' spez' : '')); b.type = 'button';
      b.setAttribute('aria-pressed', String(gewaehlt === hl.text));
      b.append(el('span', hl.icon + ' ' + hl.label, 'lp-h-label'), el('span', hl.text, 'lp-h-text'));
      b.addEventListener('click', () => { st.o.meinungFragen = false; st.o.meinung = gewaehlt === hl.text ? '' : hl.text; renderHaltung(); renderVorschau(); });
      grid.append(b);
    }
    const frag = el('button', null, 'lp-h-opt frag' + (st.o.meinungFragen ? ' on' : '')); frag.type = 'button';
    frag.append(el('span', '🤔 Weiß noch nicht', 'lp-h-label'), el('span', 'Claude schlägt dir zuerst 3 Haltungen vor, du wählst im Chat.', 'lp-h-text'));
    frag.addEventListener('click', () => { st.o.meinungFragen = !st.o.meinungFragen; if (st.o.meinungFragen) st.o.meinung = ''; renderHaltung(); renderVorschau(); });
    grid.append(frag);
    const feld = el('textarea', null, 'lp-h-feld'); feld.rows = 2;
    feld.placeholder = 'Oder in deinen Worten: Was denkst du wirklich darüber? (Auswahl oben lässt sich hier auch anpassen)';
    feld.setAttribute('aria-label', 'Deine Meinung in eigenen Worten');
    feld.value = optionen.some(x => x.text === gewaehlt) ? '' : gewaehlt;
    feld.addEventListener('input', () => { st.o.meinung = feld.value; st.o.meinungFragen = false; grid.querySelectorAll('.lp-h-opt').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); renderVorschau(); });
    const anpassen = el('button', '✎ Gewählte Haltung anpassen', 'lp-link'); anpassen.type = 'button';
    anpassen.hidden = !optionen.some(x => x.text === gewaehlt);
    anpassen.addEventListener('click', () => { feld.value = gewaehlt; feld.focus(); grid.querySelectorAll('.lp-h-opt').forEach(x => x.classList.remove('on')); });
    const staerke = el('div', null, 'lp-h-staerke');
    staerke.hidden = !gewaehlt.trim();
    staerke.append(el('small', 'Wie deutlich?'));
    for (const [id, [label]] of Object.entries(STAERKEN)) {
      const c = el('button', label, 'lp-chip' + ((st.o.staerke || 'klar') === id ? ' on' : '')); c.type = 'button';
      c.addEventListener('click', () => { st.o.staerke = id; renderHaltung(); renderVorschau(); });
      staerke.append(c);
    }
    haltung.replaceChildren(kopf, grid, feld, anpassen, staerke);
  }
  function renderVorschau() {
    vorschau.replaceChildren(); voll.replaceChildren();
    if (!aktuell) return;
    const text = promptText(aktuell, st.o);
    const [erste, ...rest] = text.split('\n');
    const p = profil();
    const card = el('div', null, 'lp-li');
    const kopf = el('div', null, 'lp-li-kopf');
    const ini = String(p.name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'DU';
    const wer = el('div'); wer.append(el('b', (p.name || 'Du') + ' → Claude'), el('small', kuerzen(p.rolle || 'Dein Prompt', 70)));
    kopf.append(el('span', ini, 'lp-li-ava'), wer);
    const h = el('p', null, 'lp-first'); h.append(el('span', erste.slice(0, erste.length - aktuell.xy.length)), el('b', aktuell.xy));
    const fuss = el('div', null, 'lp-li-fuss');
    const meinungChip = String(st.o.meinung || '').trim() ? '💭 ' + kuerzen(st.o.meinung, 48) : st.o.meinungFragen ? '💭 Claude schlägt Haltungen vor' : '💭 Noch keine Meinung gewählt';
    for (const x of [FORMATE[st.o.format].icon + ' ' + FORMATE[st.o.format].label, meinungChip, (FORMELN[st.o.formel] || FORMELN.auto).label, text.length.toLocaleString('de-DE') + ' Zeichen']) fuss.append(el('span', x));
    card.append(kopf, h, fuss);
    vorschau.append(card);
    if (rest.join('').trim()) {
      const d = el('details', null, 'lp-full');
      d.append(el('summary', 'Ganzen Prompt ansehen · ' + text.length.toLocaleString('de-DE') + ' Zeichen'), el('pre', rest.join('\n').trim()));
      voll.append(d);
    }
  }
  async function kopieren(text, btn) {
    const label = btn.textContent;
    try { await navigator.clipboard.writeText(text); btn.textContent = 'Kopiert ✓'; markUsed(); return true; }
    catch { btn.textContent = 'Bitte im Prompt markieren und kopieren'; voll.querySelector('details')?.setAttribute('open', ''); return false; }
    finally { setTimeout(() => { btn.textContent = label; }, 2000); }
  }
  function markUsed() { if (!aktuell) return; st.used[aktuell.id] = new Date().toISOString().slice(0, 10); save(); renderRows(); renderTipps(); renderDaily(); }
  function renderAktionen() {
    aktionen.replaceChildren();
    if (!aktuell) return;
    const kop = el('button', 'Prompt kopieren', 'lab-btn lp-primary'); kop.type = 'button';
    kop.addEventListener('click', () => kopieren(promptText(aktuell, st.o), kop));
    aktionen.append(kop);
    if (ai) {
      const go = el('button', '✨ Claude schreibt ihn jetzt', 'lab-btn lp-ai'); go.type = 'button';
      go.addEventListener('click', () => schreiben(go));
      aktionen.append(go);
    }
    for (const [name, url] of [['Claude', 'https://claude.ai/new'], ['ChatGPT', 'https://chatgpt.com/']]) {
      const a = el('a', name + ' ↗', 'lab-btn ghost'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.title = 'Kopiert den Prompt und öffnet ' + name;
      a.addEventListener('click', () => { navigator.clipboard?.writeText(promptText(aktuell, st.o)).then(markUsed).catch(() => {}); });
      aktionen.append(a);
    }
  }
  function renderProfi() {
    profi.replaceChildren();
    if (!aktuell) return;
    profi.append(el('summary', 'Profi-Kette: in 5 Schritten zum perfekten Post'));
    profi.append(el('p', 'Alle Schritte nacheinander im selben Chat einfügen. So entsteht der Post wie mit einem Coach: Winkel, Entwurf, Kritik, Hooks, Kommentare.', 'lp-sub'));
    kette(aktuell, st.o).forEach(([titel, text], i) => {
      const s = el('div', null, 'lp-kette');
      const b = el('button', 'Kopieren', 'lab-btn ghost'); b.type = 'button';
      b.addEventListener('click', () => kopieren(text, b));
      const k = el('div'); k.append(el('b', (i + 1) + '. ' + titel), el('small', kuerzen(text.split('\n')[0], 110)));
      s.append(k, b);
      profi.append(s);
    });
    const plan = el('button', 'Wochenplan-Prompt: 5 Posts aus „' + (suche ? 'deiner Suche' : KAT_LABEL[st.kat]) + '“ kopieren', 'lab-btn ghost lp-plan'); plan.type = 'button';
    plan.addEventListener('click', () => { const l = auswahl(); if (l.length) kopieren(wochenplan(l, st.o), plan); });
    profi.append(plan);
  }
  async function schreiben(btn) {
    ausgabe.hidden = false;
    const box = el('div', 'Claude schreibt …', 'lp-text');
    const row = el('div', null, 'lp-btns');
    ausgabe.replaceChildren(box, row);
    btn.disabled = true;
    try {
      const r = await ai(promptText(aktuell, {...st.o, interview:false}) + '\n\nAntworte direkt mit dem Ergebnis, ohne Vorbemerkung.', {cache:false, onText:({text}) => { box.textContent = text; }});
      box.textContent = r.text;
      markUsed();
      const k = el('button', 'Text kopieren', 'lab-btn'); k.type = 'button'; k.addEventListener('click', () => kopieren(box.textContent, k));
      const n = el('button', 'Neue Variante', 'lab-btn ghost'); n.type = 'button'; n.addEventListener('click', () => schreiben(btn));
      row.append(k, n);
    } catch (e) {
      box.textContent = e?.code === 'rate_limited' ? 'Gerade zu viele Anfragen. Bitte gleich nochmal versuchen.' : 'Das hat nicht geklappt. Kopiere den Prompt und füge ihn im Chat ein.';
    } finally { btn.disabled = false; }
  }

  function setzeErlebnis(text) {
    st.o.erlebnis = text;
    const e = persoenlich.querySelector('textarea'); if (e) e.value = text;
  }
  function waehle(t, scroll) {
    // Ein Ergebnis aus der Wochenliste gehört nur zu seinem Thema
    if (ausProbe) { ausProbe = false; setzeErlebnis(''); }
    aktuell = t; st.wahl = t.id; gewaehlt = true; save();
    renderRows(); renderBau();
    ausgabe.hidden = true;
    if (scroll && matchMedia('(max-width: 979px)').matches) bau.scrollIntoView({behavior:'smooth', block:'start'});
  }
  function tagesThema() {
    const d = heute?.news?.find(x => !st.used[x.t.id]);
    if (d) return d.t;
    const frisch = themen.filter(t => t.art === 'news' && t.datum && tageAlt(t.datum) <= 2 && !st.used[t.id]);
    return frisch.find(t => t.hot) || frisch[0] || themen.filter(t => t.art === 'thema')[Math.floor(Date.now() / 864e5) % Math.max(1, themen.filter(t => t.art === 'thema').length)];
  }
  function renderToday() {
    const t = tagesThema();
    today.replaceChildren();
    if (!t) return;
    const b = el('button', null, 'lp-banner-btn'); b.type = 'button';
    b.append(el('span', 'Prompt des Tages', 'lp-today-tag'), el('b', t.xy), el('i', 'Übernehmen →'));
    b.addEventListener('click', () => { mix = ''; waehle(t, true); });
    const z = el('button', null, 'lp-surprise'); z.type = 'button';
    const wuerfel = el('span', '🎲', 'lp-dice-ico');
    const txt = el('span'); txt.append(el('b', 'Überrasch mich'), el('small', 'Zufälliges Thema, Format und Aufbau'));
    z.append(wuerfel, txt);
    z.addEventListener('click', () => { z.classList.remove('roll'); void z.offsetWidth; z.classList.add('roll'); ueberrasch(); });
    today.append(z, b);
  }
  // Überrasch mich: Thema aus dem aktuellen Filter (sonst aus allen), dazu ein zufälliges Format und ein passender Aufbau
  function ueberrasch() {
    const ausFilter = auswahl().filter(t => !st.used[t.id] && t.id !== aktuell?.id);
    const pool = ausFilter.length ? ausFilter : themen.filter(t => !st.used[t.id] && t.id !== aktuell?.id);
    const t = pool[Math.floor(Math.random() * pool.length)];
    if (!t) return;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const formate = ['post', 'post', 'post', 'bild', 'karussell', 'umfrage', 'flovo', 'video', 'serie'];
    const formeln = Object.keys(FORMELN).filter(f => f !== 'auto' && (t.art === 'news' || !['einordnung', 'heikel'].includes(f)));
    const o = {format:pick(formate), formel:pick(formeln), ziel:pick(Object.keys(ZIELE)), hook:pick(Object.keys(HOOKS)), cta:pick(Object.keys(CTAS).filter(c => c !== 'keiner'))};
    if (t.heikel && Math.random() < 0.6) Object.assign(o, {formel:pick(['kritisch', 'heikel', 'advocatus']), ziel:'haltung', hook:'zweifel'});
    if (o.format === 'umfrage') o.formel = 'frage';
    Object.assign(st.o, o); save();
    mix = '🎲 Gemischt: ' + FORMATE[o.format].label + ' · ' + FORMELN[o.formel].label + ' · ' + ZIELE[o.ziel][0];
    waehle(t, true);
    bau.scrollTop = 0;
  }
  let tippStart = 0, heute = null;
  const vorlage = t => t.heikel ? o5('post', 'kritisch', 'haltung', 'zweifel', 'meinung') : o5('post', 'einordnung', 'expertise', 'zahl', 'frage');
  function dailyItem(x) {
    const t = x.t;
    const li = el('li', null, 'lp-d-item' + (st.used[t.id] ? ' used' : '') + (t.heikel ? ' heikel' : ''));
    const meta = el('div', null, 'lp-d-meta');
    meta.append(el('span', wannLabel(t.datum), 'lp-d-wann'));
    if (t.quelle?.name) meta.append(el('span', t.quelle.name));
    if (t.heikel) meta.append(el('em', '⚠️ Heikel', 'lp-badge heikel'));
    if (st.used[t.id]) meta.append(el('em', '✓', 'lp-usedmark'));
    const tags = el('div', null, 'lp-d-tags');
    for (const l of x.p.labels.slice(0, 3)) tags.append(el('span', l));
    const btns = el('div', null, 'lp-d-btns');
    const go = el('button', 'Post-Prompt →', 'lab-btn lp-d-go'); go.type = 'button';
    go.addEventListener('click', () => nimm({t, o:vorlage(t)}, '📰 Daily'));
    btns.append(go);
    const krit = el('button', '🧐 Kritisch hinterfragen', 'lab-btn ghost'); krit.type = 'button';
    krit.addEventListener('click', () => nimm({t, o:o5('post', t.heikel ? 'heikel' : 'kritisch', 'haltung', 'zweifel', 'meinung')}, '🧐 Kritisch'));
    btns.append(krit);
    if (t.quelle?.url) { const a = el('a', 'Quelle ↗', 'lp-link'); a.href = t.quelle.url; a.target = '_blank'; a.rel = 'noopener'; btns.append(a); }
    li.append(meta, el('b', t.xy), tags, btns);
    return li;
  }
  function renderDaily() {
    dailyBox.replaceChildren();
    const d = heute || {news:[], updates:[]};
    const head = el('div', null, 'lp-daily-head');
    const titel = el('div');
    titel.append(el('small', new Date().toLocaleDateString('de-DE', {weekday:'long', day:'numeric', month:'long'}), 'lp-daily-datum'), el('h3', '☀️ Dein Daily'),
      el('p', 'Was gerade neu ist, sortiert nach deinen Schwerpunkten. Ein Klick macht daraus einen Post-Prompt – auch kritisch hinterfragt.'));
    const kop = el('button', 'Daily-Briefing kopieren', 'lab-btn lp-daily-copy'); kop.type = 'button'; kop.title = 'Prompt: Zusammenfassung, Wichtigstes für dich, Post-Idee';
    kop.addEventListener('click', () => kopieren(dailyPrompt(d), kop));
    head.append(titel, kop);
    const fok = el('div', null, 'lp-fokus');
    fok.append(el('span', 'Deine Schwerpunkte:', 'lp-fokus-lbl'));
    for (const [id, [icon, label]] of Object.entries(FOKUS)) {
      const b = el('button', icon + ' ' + label, 'lp-fokus-chip' + (st.fokus.includes(id) ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(st.fokus.includes(id)));
      b.addEventListener('click', () => {
        st.fokus = st.fokus.includes(id) ? st.fokus.filter(x => x !== id) : [...st.fokus, id];
        if (!st.fokus.length) st.fokus = [id];
        save(); refresh();
      });
      fok.append(b);
    }
    const spalten = el('div', null, 'lp-daily-cols');
    const spalte = (icon, name, liste, leer) => {
      const c = el('div', null, 'lp-daily-col');
      c.append(el('h4', icon + ' ' + name + ' · ' + liste.length));
      const ul = el('ul', null, 'lp-d-list');
      if (liste.length) ul.append(...liste.map(dailyItem)); else ul.append(el('li', leer, 'lab-hint'));
      c.append(ul);
      if (liste.length > 3) { const m = el('button', 'Alle ' + liste.length + ' anzeigen', 'lab-btn ghost lp-d-mehr'); m.type = 'button'; m.addEventListener('click', () => { c.classList.add('alle'); m.remove(); }); c.append(m); }
      return c;
    };
    spalten.append(
      spalte('📡', 'News für dich', d.news, 'Gerade keine passenden News. Tipp: weitere Schwerpunkte einschalten.'),
      spalte('🔄', 'Updates der KI-Anbieter', d.updates, 'Keine neuen Updates in den letzten Tagen.'),
    );
    dailyBox.append(head, fok, spalten);
  }
  function nimm(r, wer = '⭐ Empfehlung') {
    Object.assign(st.o, r.o); save();
    mix = wer + ': ' + FORMATE[r.o.format].label + ' · ' + FORMELN[r.o.formel].label + ' · ' + ZIELE[r.o.ziel][0];
    waehle(r.t, true);
    bau.scrollTop = 0;
  }
  function renderTipps() {
    tippBox.replaceChildren();
    if (!tipps.length) return;
    const head = el('div', null, 'lp-tipps-head');
    const titel = el('div'); titel.append(el('h3', '⭐ Empfohlen für dich'), el('p', 'Ausgewählt nach deinem Profil, der Jahreszeit, aktuellen Meldungen und dem, was auf LinkedIn gerade wirkt. Format und Aufbau sind schon passend eingestellt.'));
    const mehr = el('button', '↻ Andere Empfehlungen', 'lab-btn ghost'); mehr.type = 'button';
    mehr.addEventListener('click', () => { tippStart = (tippStart + 3) % Math.max(3, tipps.length); renderTipps(); });
    head.append(titel, mehr);
    const karten = el('div', null, 'lp-tipp-grid');
    const reihe = [...tipps.slice(tippStart), ...tipps.slice(0, tippStart)].slice(0, 6);
    for (const r of reihe) {
      const k = r.t.empf?.kat || r.t.kats.find(x => x !== 'heute' && x !== 'news') || 'news';
      const c = el('article', null, 'lp-tipp' + (st.used[r.t.id] ? ' used' : ''));
      c.style.setProperty('--kc', stil(k)[1]);
      const meta = el('div', null, 'lp-tipp-meta');
      meta.append(el('span', stil(k)[0] + ' ' + (r.t.art === 'news' ? 'Aktuelle Meldung' : KAT_LABEL[k] || '')));
      if (st.used[r.t.id]) meta.append(el('em', '✓ verwendet', 'lp-usedmark'));
      const gr = el('div', null, 'lp-tipp-gruende');
      for (const g of r.gruende.slice(0, 3)) gr.append(el('span', g));
      const fmt = el('div', null, 'lp-tipp-fmt'); fmt.append(el('span', FORMATE[r.o.format].icon + ' ' + FORMATE[r.o.format].label), el('span', FORMELN[r.o.formel].label));
      const go = el('button', 'Diesen Post bauen →', 'lab-btn lp-tipp-go'); go.type = 'button';
      go.addEventListener('click', () => nimm(r));
      c.append(meta, el('b', r.t.xy, 'lp-tipp-titel'), el('p', r.warum, 'lp-tipp-warum'), gr, fmt, go);
      karten.append(c);
    }
    const tipp = el('details', null, 'lp-einsicht');
    tipp.append(el('summary', 'Was 2026 auf LinkedIn wirklich wirkt'));
    const ul = el('div', null, 'lp-einsicht-grid');
    for (const [i, t, x] of EINSICHTEN) { const d = el('div'); d.append(el('i', i), el('b', t), el('small', x)); ul.append(d); }
    const plan = el('button', 'Wochenplan aus 5 Empfehlungen kopieren', 'lab-btn ghost'); plan.type = 'button';
    plan.addEventListener('click', () => kopieren(wochenplan(tipps.map(r => r.t), st.o), plan));
    tipp.append(ul, plan);
    tippBox.append(head, karten, tipp);
  }
  function renderKiIdeen() {
    const ideen = themen.filter(t => t.ki);
    kiIdeen.hidden = !ideen.length;
    if (!ideen.length) return;
    const head = el('div', null, 'lp-ki-head');
    head.append(el('b', '✨ Frisch aus den News'), el('small', 'Claude hat aus den Meldungen der Woche diese Post-Ideen für dich herausgesucht.'));
    const karten = el('div', null, 'lp-ki-grid');
    for (const t of ideen) {
      const k = el('article', null, 'lp-ki-karte');
      if (t.winkel) k.append(el('span', t.winkel, 'lp-ki-winkel'));
      k.append(el('h4', t.xy), el('p', '„' + t.hook + '“', 'lp-ki-hook'));
      if (t.quelle?.name) k.append(el('small', 'Aufhänger: ' + t.quelle.name + (t.quelle.datum ? ' · ' + fmtDate(t.quelle.datum) : ''), 'lp-ki-q'));
      const aktionen = el('div', null, 'lp-ki-aktionen');
      const los = (format) => { mix = ''; setze({format, quelle:true}); waehle(t, false); window.kiraLinkedIn?.setMode('bauen', true); };
      const a = el('button', '📝 Post bauen', 'lab-btn'); a.type = 'button'; a.addEventListener('click', () => los('post'));
      const b = el('button', '🤖 Mit Flovo-Bot', 'lab-btn ghost'); b.type = 'button'; b.addEventListener('click', () => los('flovo'));
      aktionen.append(a, b); k.append(aktionen); karten.append(k);
    }
    kiIdeen.replaceChildren(head, karten);
  }
  // Freitags-Paket: fertige Posts zur KI-Woche (radar-wochenposts.json)
  function renderPaket() {
    const paket = window.KIRA_EXTRA?.posts;
    paketBox.hidden = !paket?.posts?.length;
    if (paketBox.hidden) return;
    const p = profil();
    const head = el('div', null, 'lp-ki-head');
    head.append(el('b', '📦 Freitags-Paket · ' + String(paket.woche || '').replace(/^\d{4}-W/, 'KW ')), el('small', 'Drei fertige Posts zur KI-Woche, kurz und knackig. [Platzhalter] mit deinem Erlebnis füllen, dann posten.'));
    const karten = el('div', null, 'lp-ki-grid');
    for (const post of paket.posts) {
      const k = el('article', null, 'lp-ki-karte lp-paket-karte');
      k.append(el('span', (post.allgemein ? '☕ Allgemein · ' : '') + (post.format === 'flovo' ? '🤖 mit Flovo-Bot' : post.format === 'karussell' ? '🎠 Karussell' : '📝 Text'), 'lp-ki-winkel'), el('h4', post.titel));
      if (post.meinung) k.append(el('p', '💭 Haltung: ' + post.meinung, 'lp-paket-meinung'));
      const text = () => paketTexte.get(post.titel) || post.text;
      const pre = el('pre', text(), 'lp-paket-text');
      k.append(pre);
      const ergebnisse = probenErgebnisse();
      if (ergebnisse.length && /\[Platzhalter/.test(post.text)) {
        const wahl = el('select', null, 'lp-paket-probe'); wahl.setAttribute('aria-label', 'Eigenes Ergebnis in den Platzhalter einsetzen');
        const leer = el('option', '🎯 Mein Ergebnis einsetzen …'); leer.value = ''; wahl.append(leer);
        ergebnisse.slice(0, 10).forEach((x, i) => { const op = el('option', kuerzen(x.titel, 60)); op.value = String(i); op.selected = text() === setzeErgebnis(post.text, x.ergebnis); wahl.append(op); });
        wahl.addEventListener('change', () => {
          if (wahl.value === '') paketTexte.delete(post.titel); else paketTexte.set(post.titel, setzeErgebnis(post.text, ergebnisse[Number(wahl.value)].ergebnis));
          pre.textContent = text();
        });
        k.append(wahl);
      }
      const aktionen = el('div', null, 'lp-ki-aktionen');
      const b1 = el('button', 'Kopieren', 'lab-btn'); b1.type = 'button'; b1.addEventListener('click', () => kopieren(text(), b1));
      const flovoPrompt = 'Erstelle mit meinem Skill „flovo-bot“ in der 2D-Version eine LinkedIn-Grafik zu diesem Post (Hochformat 1080 × 1350 Pixel). Flovo-Bot versetzt sich in den Post hinein. Idee: ' + (post.flovo || 'passend zum Hook') + '. Headline im Bild höchstens 6 Wörter, sonst kein Text. Die Figur nie neu erfinden.\n\nDer Post:\n' + post.text;
      const b2 = el('button', '🤖 Grafik-Prompt', 'lab-btn ghost'); b2.type = 'button'; b2.addEventListener('click', () => kopieren(flovoPrompt, b2));
      const stil = () => 'Schreib diesen LinkedIn-Post so um, dass er klingt wie ich. Kurz und knackig, keine Floskeln, nichts erfinden, [Platzhalter] stehen lassen, wenn ich nichts angebe.' + (p.beispiele ? '\n\nSo klinge ich (Beispiele):\n' + String(p.beispiele).slice(0, 1500) : '') + (p.phrasen ? '\nTypische Formulierungen: ' + p.phrasen : '') + '\n\nDer Post:\n' + text();
      const b3 = el('button', '✍️ In meinem Stil', 'lab-btn ghost'); b3.type = 'button'; b3.addEventListener('click', () => kopieren(stil(), b3));
      aktionen.append(b1, b2, b3); k.append(aktionen); karten.append(k);
    }
    paketBox.replaceChildren(head, karten);
  }
  function refresh() {
    themen = alleThemen();
    fit.clear();
    tipps = empfehlungen(themen, st.used, 12, st.fokus);
    heute = daily(themen, st.fokus);
    if (!gewaehlt) aktuell = themen.find(t => t.id === st.wahl) || tagesThema() || null;
    renderKats(); renderRows(); renderDaily(); renderToday(); renderTipps(); renderBau(); renderKiIdeen(); renderPaket();
    document.dispatchEvent(new CustomEvent('kompass:labs'));
  }

  refresh();
  document.addEventListener('kompass:radar', refresh);
  document.addEventListener('kompass:feeds', refresh);
  document.addEventListener('kompass:skills', refresh);
  document.addEventListener('kompass:digest', refresh);
  document.addEventListener('kompass:extras', () => { renderPaket(); refresh(); });
  document.addEventListener('kompass:page', e => { if (e.detail?.page === 'vertrieb') window.kompassRadar?.loadFeeds?.(); });
  if (location.hash === '#vertrieb') setTimeout(() => window.kompassRadar?.loadFeeds?.(), 800);
  document.addEventListener('kompass:proben', renderPaket);
  window.addEventListener('storage', e => { if (e.key === 'kompass-linkedin-profil') renderVorschau(); });
  if (window.claude?.use) Promise.resolve(window.claude.use('sample')).then(fn => { if (typeof fn === 'function') { ai = fn; renderAktionen(); } }).catch(() => {});

  api = {
    // Ausprobierter Tipp: Thema wählen und das eigene Ergebnis als Erlebnis eintragen
    probe(p) {
      document.querySelector('.tabs [data-tab="vertrieb"]')?.click();
      setTimeout(() => {
        mix = '';
        waehle(themen.find(x => x.quelle?.url === p.url) || {id:'c-' + hashId(p.titel), kats:['eigen'], xy:p.titel, kontext:p.tipp, art:'eigen', quelle:{name:'', datum:'', url:p.url}}, false);
        setzeErlebnis(p.ergebnis); ausProbe = true; persoenlich.open = true;
        renderVorschau();
        window.kiraLinkedIn?.setMode('bauen', false);
        bau.scrollIntoView({behavior:'smooth', block:'start'});
      }, 80);
    },
    thema(xy) {
      document.querySelector('.tabs [data-tab="vertrieb"]')?.click();
      setTimeout(() => {
        mix = '';
      const t = themen.find(x => x.xy === xy) || {id:'c-' + hashId(xy), kats:['eigen'], xy, kontext:'', art:'eigen'};
        waehle(t, false);
        bau.scrollIntoView({behavior:'smooth', block:'start'});
      }, 80);
    },
  };
}

const stats = () => { const st = store.get(KEY, {}); const t = alleThemen(); return [[t.length, 'Themen'], [Object.keys(FORMELN).length * Object.keys(FORMATE).length, 'Prompt-Kombis'], [Object.keys(st.used || {}).length, 'verwendet']]; };
window.kompassPrompts = {FOKUS, FOKUS_DEFAULT, passung, daily, dailyPrompt, EMPFEHLUNGEN, EINSICHTEN, empfehlungen, FORMATE, FORMELN, ZIELE, TONE, LAENGEN, GRUPPEN, HOOKS, CTAS, REZEPTE, OPT_DEFAULT, KATS, WELT, SERIEN, promptText, kette, wochenplan, alleThemen, bibliothek, stats, setzeErgebnis, thema:xy => api?.thema(xy), probe:p => api?.probe(p)};
build();
})();
