// LinkedIn-Studio für das persönliche Profil: Profil und Stimme, tagesaktuelle Themen aus dem KI-Radar,
// eine große Themenbibliothek, Anlässe im Jahr, eigene Ideen, Post-Winkel, Prompt-Generator mit Stilvorlage,
// Vorschau, Post-Check und eigene Sammlung. Im Claude-Artifact schreibt Claude den Post direkt (Fähigkeit „sample“),
// überall sonst entsteht ein Prompt zum Kopieren plus ein Sofort-Entwurf ohne KI.
// Neue Themen: einfach einen Eintrag in THEMEN ergänzen (Aufbau siehe Kommentar dort).
(() => {
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const notify = () => document.dispatchEvent(new CustomEvent('kompass:labs'));
const NJ = new Date().getFullYear() + 1;

async function copy(text, button, source) {
  const label = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Kopiert ✓'; }
  catch {
    if (source) { if (source.select) source.select(); else { const r = document.createRange(); r.selectNodeContents(source); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } }
    button.textContent = 'Markiert – jetzt kopieren';
  }
  button.classList.add('done');
  setTimeout(() => { button.textContent = label; button.classList.remove('done'); }, 2200);
}
function copyBlock(title, text, star = true) {
  const box = el('div', null, 'lab-copy' + (star ? '' : ' no-star'));
  const head = el('div', null, 'lab-copy-head');
  const pre = el('pre', text);
  const btn = el('button', 'Kopieren', 'lab-btn'); btn.type = 'button';
  btn.addEventListener('click', () => void copy(pre.textContent, btn, pre));
  head.append(el('b', title), btn);
  box.append(head, pre);
  return {box, pre, btn};
}
const button = (text, cls, fn) => { const b = el('button', text, cls); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };

// ---------------------------------------------------------------------
// Säulen (Themenfelder), Winkel, Formate und Stil
// ---------------------------------------------------------------------
const SAEULEN = [
  ['ki-alltag',   'KI im Arbeitsalltag',      '#ff5d84', 'Schreibtisch mit Laptop, Notizbuch und Kaffee, auf dem Bildschirm unscharf ein Chatfenster, Morgenlicht'],
  ['ki-vertrieb', 'KI im Vertrieb',           '#22d39a', 'Beratungsgespräch an einem Tisch im Fahrradladen, Tablet mit Notizen, ein E-Bike im Hintergrund'],
  ['ecom',        'E-Commerce & Daten',       '#3cc8f0', 'Laptop mit Shop-Ansicht und Diagrammen neben einem Fahrrad-Laufrad, ruhige Farben'],
  ['erp',         'ERP & Prozesse',           '#ffc24a', 'Whiteboard mit Prozessskizze aus Kästen und Pfeilen, daneben ein Laptop mit Code'],
  ['branche',     'Fahrrad & E-Bike',         '#ff9a3d', 'Verkaufsraum eines Fahrradladens mit E-Bikes in einer Reihe, natürliches Licht'],
  ['mittelstand', 'Digitalisierung im Mittelstand', '#7d8cff', 'Kleines Team bespricht etwas an einem Bildschirm in einem hellen Büro, Gesichter nicht im Fokus'],
  ['team',        'Team & Veränderung',       '#ff7ac0', 'Teambesprechung am Werkstatt-Tresen, Hände und Werkzeug im Vordergrund'],
  ['lernen',      'Lernen & Karriere',        '#b98cff', 'Aufgeschlagenes Notizbuch mit handschriftlichen Stichpunkten, Kopfhörer und Laptop'],
  ['meinung',     'Thesen & Meinung',         '#ff6b5d', 'Eine Person spricht engagiert, unscharfer Hintergrund, warmes Licht'],
  ['tools',       'Tools im Test',            '#5ee0c8', 'Zwei Bildschirme nebeneinander mit unterschiedlichen KI-Chatfenstern, aufgeräumter Schreibtisch'],
  ['aktuell',     'Aktuell',                  '#ff3d6e', 'Sachliche Illustration zum Thema der Meldung, keine Logos, ruhige Farben'],
  ['anlass',      'Anlass',                   '#ffb347', 'Jahreszeitliche Szene rund ums Fahrrad passend zum Anlass'],
  ['eigene',      'Meine Idee',               '#9fe870', 'Authentisches Foto aus deinem Arbeitsalltag'],
];
const saeule = id => SAEULEN.find(s => s[0] === id) || SAEULEN[SAEULEN.length - 1];

// Winkel: wie der Post aufgebaut ist. bau = Anweisung im Prompt, liste = Punkte als Aufzählung im Sofort-Entwurf
const WINKEL = {
  these:     {label:'These & Meinung',     bau:'Starte mit einer klaren, leicht zugespitzten These. Begründe sie mit zwei bis drei Argumenten aus meiner Erfahrung, erkenne ein Gegenargument fair an und schließe mit einer offenen Frage.'},
  story:     {label:'Persönliche Story',   bau:'Erzähle eine kurze, konkrete Szene (wer, wo, was), dann den Moment der Erkenntnis, dann was andere daraus mitnehmen. Zeigen statt behaupten.'},
  learning:  {label:'Fehler & Learning',   bau:'Was ging schief, warum, was mache ich heute anders. Ehrlich, ohne Selbstmitleid, mit einer übertragbaren Lehre.'},
  howto:     {label:'Anleitung',           bau:'Problem in einem Satz, dann drei bis fünf nummerierte Schritte mit je einem Satz, dann das Ergebnis.', liste:'nummer'},
  liste:     {label:'Liste & Tipps',       bau:'Kurze Einleitung, dann drei bis sieben Punkte mit Pfeil (→), jeweils ein Satz, dann ein kurzes Fazit.', liste:'pfeil'},
  einordnung:{label:'News einordnen',      bau:'Was ist passiert (sachlich, Quelle nennen), was bedeutet das wirklich (ohne Hype), und was mache ich konkret daraus.'},
  vorher:    {label:'Vorher / Nachher',    bau:'Kontrast zwischen früher und heute mit konkreten Details, dann was den Unterschied gemacht hat.'},
  frage:     {label:'Frage ans Netzwerk',  bau:'Kurzer Kontext in zwei Sätzen, dann eine echte offene Frage, meine eigene Tendenz andeuten und zum Mitdiskutieren einladen. Kurz halten.'},
  mythos:    {label:'Mythos vs. Realität', bau:'Den Mythos zitieren, dann die Realität aus meiner Erfahrung, dann was daraus folgt.'},
  test:      {label:'Selbst getestet',     bau:'Was ich getestet habe, wie (fair und nachvollziehbar), das Ergebnis und eine ehrliche Empfehlung mit Einschränkungen.'},
  prognose:  {label:'Ausblick',            bau:'Eine begründete Prognose, zwei bis drei Signale, die heute schon sichtbar sind, und was man jetzt tun kann. Unsicherheit offen benennen.'},
  kulissen:  {label:'Hinter den Kulissen', bau:'Einblick in einen echten Arbeitsablauf mit Details, die nur Insider kennen, und was andere daraus mitnehmen können.'},
};
const HOOKSTIL = {
  auto:'Passend zum Thema wählen',
  zahl:'Mit einer konkreten Zahl oder Zeitangabe (nur aus meinen Angaben)',
  widerspruch:'Mit einem Widerspruch zu einer verbreiteten Meinung',
  frage:'Mit einer Frage, die sich die Zielgruppe selbst stellt',
  gestaendnis:'Mit einem ehrlichen Geständnis oder Fehler',
  ergebnis:'Mit dem Ergebnis zuerst, dann der Weg dorthin',
  szene:'Mitten in einer konkreten Szene',
};
const FORMATE = {
  text:{label:'Ohne Bild', kurz:'Text', info:'Reiner Text-Post. Lebt von der ersten Zeile und kurzen Absätzen.'},
  bild:{label:'Mit Bild', kurz:'Bild', info:'Ein Bild, am besten 1080 × 1350 Pixel. Ein echtes Foto von dir wirkt meist stärker als ein KI-Bild.'},
  karussell:{label:'Karussell', kurz:'Karussell', info:'Mehrere Folien als PDF-Dokument. Ideal für Anleitungen, Listen und Vorher-Nachher.'},
  umfrage:{label:'Umfrage', kurz:'Umfrage', info:'LinkedIn-Umfrage: Frage bis 140 Zeichen, zwei bis vier Antworten mit je höchstens 30 Zeichen.'},
};
const LAENGEN = {kurz:['Kurz', 'unter 600 Zeichen'], mittel:['Mittel', '900 bis 1.300 Zeichen'], lang:['Lang', '1.500 bis 2.200 Zeichen']};
const TONE = {sachlich:['Sachlich', 'sachlich, klar und kompetent'], nahbar:['Nahbar', 'persönlich, warm und nahbar'], meinung:['Meinungsstark', 'meinungsstark, direkt, aber respektvoll'], humor:['Mit Humor', 'locker mit einem Augenzwinkern, ohne albern zu sein'], inspirierend:['Inspirierend', 'motivierend und zukunftsgewandt, ohne Pathos']};
const EMOJIS = {keine:['Keine', 0, 'keine Emojis'], wenig:['Wenige', 3, 'höchstens drei, nur wo sie etwas betonen'], gern:['Gern', 8, 'gern einige, aber nicht in jedem Satz']};
const ZIELE = {sichtbarkeit:'Sichtbarkeit als Experte oder Expertin', austausch:'Austausch und Diskussion im Netzwerk', gespraeche:'Gespräche und Anfragen (Leads)', talente:'Talente und Bewerbungen anziehen'};
const STATUS = ['Idee', 'Entwurf', 'Geplant', 'Veröffentlicht'];
const FLOSKELN = ['Gamechanger', 'Game Changer', 'revolutionär', 'bahnbrechend', 'schnelllebigen', 'Let that sink in', 'Synergie', 'disruptiv', 'freue mich, mitteilen zu können', 'spannende Reise', 'tauchen wir ein', 'Lass uns eintauchen', 'In einer Welt, in der'];

// ---------------------------------------------------------------------
// Themenbibliothek. Ein Thema: id, s (Säule), titel, idee, w (Standard-Winkel), alt (weitere passende Winkel),
// fragen [[key, Frage, Platzhalter]], hook, punkte (mit {key}), frage (Schlussfrage an das Netzwerk), tags
// Alle Texte in Ich-Form. Keine erfundenen Zahlen: Konkretes kommt über die Fragen.
// ---------------------------------------------------------------------
const T = (id, s, titel, idee, w, alt, fragen, hook, punkte, frage, tags) => ({id, s, titel, idee, w, alt, fragen, hook, punkte, frage, tags});
const THEMEN = [
  // KI im Arbeitsalltag
  T('ki-morgen', 'ki-alltag', 'Meine KI-Routine am Morgen', 'Zeigen, wofür du KI ganz konkret im Alltag nutzt.', 'kulissen', ['liste', 'howto'],
    [['aufgaben', 'Wofür nutzt du KI morgens?', 'z. B. Mails vorsortieren, Tagesplan, Zusammenfassung vom Vortag'], ['nutzen', 'Was bringt es dir?', 'z. B. 30 Minuten mehr Fokus vor dem ersten Termin']],
    'Bevor mein erster Kaffee leer ist, hat KI schon drei Aufgaben für mich vorbereitet.',
    ['Meine Routine: {aufgaben}', 'Was mir das bringt: {nutzen}', 'Wichtig dabei: Ich prüfe jedes Ergebnis selbst. KI liefert den Entwurf, die Entscheidung bleibt bei mir.'],
    'Wie startest du in den Tag, mit oder ohne KI?', ['KI', 'Produktivität', 'Arbeitsalltag']),
  T('ki-prompts', 'ki-alltag', 'Was ich über gute Prompts gelernt habe', 'Dein Weg vom schlechten zum guten Prompt.', 'learning', ['liste', 'howto'],
    [['fehler', 'Dein typischer Anfängerfehler', 'z. B. kurze Prompts ohne Kontext'], ['regel', 'Deine wichtigste Regel heute', 'z. B. erst Rolle, Ziel und Beispiel, dann die Aufgabe']],
    'Meine ersten Prompts waren schlecht. Nicht die KI.',
    ['Mein Fehler am Anfang: {fehler}', 'Was ich heute anders mache: {regel}', 'Der Unterschied ist groß: weniger Nacharbeit, bessere Entwürfe, mehr Zeit für das Wesentliche.'],
    'Was ist deine wichtigste Prompt-Regel?', ['KI', 'Prompting', 'Lernen']),
  T('ki-grenzen', 'ki-alltag', 'Wo ich KI bewusst nicht einsetze', 'Haltung zeigen: Wo KI nichts zu suchen hat.', 'these', ['liste', 'frage'],
    [['bereich', 'Wo verzichtest du bewusst auf KI?', 'z. B. Kundengespräche, Personalentscheidungen'], ['grund', 'Warum?', 'z. B. weil Vertrauen persönlich entsteht']],
    'Ich nutze KI jeden Tag. Aber nicht überall.',
    ['Bewusst ohne KI: {bereich}', 'Mein Grund: {grund}', 'Für mich ist das kein Widerspruch. Gute Werkzeuge erkennt man auch daran, dass man weiß, wann man sie weglässt.'],
    'Wo ziehst du die Grenze?', ['KI', 'Verantwortung', 'Arbeitswelt']),
  T('ki-zeit', 'ki-alltag', 'Zeit gespart – und was ich damit mache', 'Vorher-Nachher einer Aufgabe, die KI dir abnimmt.', 'vorher', ['story', 'these'],
    [['vorher', 'Aufgabe und Aufwand vorher', 'z. B. Produkttexte für 20 Räder: ein halber Tag'], ['nachher', 'Mit KI', 'z. B. 45 Minuten inklusive Prüfung']],
    'Die spannende Frage ist nicht, wie viel Zeit KI spart. Sondern wofür ich sie nutze.',
    ['Vorher: {vorher}', 'Heute: {nachher}', 'Die gewonnene Zeit stecke ich in Gespräche, die keine KI für mich führen kann.'],
    'Wofür würdest du eine gewonnene Stunde nutzen?', ['KI', 'Zeitmanagement', 'Digitalisierung']),
  T('ki-datenschutz', 'ki-alltag', 'KI und Datenschutz im Alltag', 'Die häufigste Frage zu KI praktisch beantworten.', 'howto', ['mythos', 'liste'],
    [['regel', 'Deine Grundregel', 'z. B. keine Kundendaten in öffentliche Chatbots'], ['loesung', 'Wie du KI trotzdem nutzt', 'z. B. Business-Tarif, Testdaten, anonymisierte Beispiele']],
    'Die häufigste Frage, die ich zu KI höre: „Dürfen wir das überhaupt?“',
    ['Meine Grundregel: {regel}', 'So nutze ich KI trotzdem sinnvoll: {loesung}', 'Datenschutz ist für mich kein Bremsklotz, sondern die Voraussetzung, dass ein Team KI überhaupt vertraut.'],
    'Wie regelt ihr das bei euch?', ['KI', 'Datenschutz', 'DSGVO']),
  T('ki-fehler', 'ki-alltag', 'Als die KI danebenlag', 'Ein ehrlicher Fehler und was du daraus gelernt hast.', 'learning', ['story'],
    [['fall', 'Was ging schief?', 'z. B. falsche Akkuangabe in einem Produkttext'], ['lehre', 'Was hast du daraus gelernt?', 'z. B. Fakten immer gegen den Datensatz prüfen']],
    'Die KI klang überzeugend. Sie lag trotzdem falsch.',
    ['Was passiert ist: {fall}', 'Meine Lehre daraus: {lehre}', 'Seitdem gilt bei mir: KI schreibt den Entwurf, die Verantwortung bleibt bei mir.'],
    'Welcher KI-Fehler ist dir schon passiert?', ['KI', 'Qualität', 'Learnings']),
  T('ki-assistent', 'ki-alltag', 'Mein KI-Assistent kennt meine Arbeit', 'Wie du KI mit Kontext, Projekten oder eigenen Anweisungen besser machst.', 'howto', ['kulissen', 'test'],
    [['kontext', 'Welchen Kontext gibst du der KI?', 'z. B. Projekt mit Sortiment, Tonalität und typischen Kundenfragen'], ['effekt', 'Was hat sich verbessert?', 'z. B. Antworten passen ohne langes Nacharbeiten']],
    'Seit ich meiner KI erkläre, wie ich arbeite, muss ich ihr viel weniger erklären.',
    ['Was ich hinterlegt habe: {kontext}', 'Der Effekt: {effekt}', 'Mein Tipp: Einmal sauber beschreiben, wer du bist und wofür du schreibst. Das zahlt sich bei jeder Anfrage aus.'],
    'Hast du deinem Assistenten schon Kontext gegeben?', ['KI', 'Produktivität', 'Prompting']),
  T('ki-europa', 'ki-alltag', 'Neue KI-Funktionen: Europa wartet. Schlimm oder gut?', 'Was es heißt, dass viele KI-Agenten erst später nach Deutschland kommen.', 'these', ['frage'],
    [['fehlt', 'Welche Funktion fehlt dir hier?', 'z. B. Gemini-Agent, Skydive, Siri AI'], ['nutzen', 'Wie nutzt du die Wartezeit?', 'z. B. Regeln festlegen, was ein Agent bei uns darf']],
    'Die spannendsten KI-Funktionen dieser Woche gibt es nicht in Deutschland.',
    ['Das fehlt mir hier gerade: {fehlt}', 'So nutze ich die Wartezeit: {nutzen}', 'Für mich ist das beides: ein Nachteil im Tempo und eine Chance, vorher klare Regeln zu haben.'],
    'Ärgert dich das oder bist du froh über die Pause?', ['KI', 'Europa', 'Digitalisierung']),

  // KI im Vertrieb
  T('kiv-vorbereitung', 'ki-vertrieb', 'Kundengespräche mit KI vorbereiten', 'Wie du in zehn Minuten besser vorbereitet ins Gespräch gehst.', 'howto', ['liste', 'kulissen'],
    [['ablauf', 'So bereitest du vor', 'z. B. Branche recherchieren, typische Fragen sammeln, Einwände durchspielen'], ['effekt', 'Was es bringt', 'z. B. bessere Fragen im ersten Gespräch']],
    'Zehn Minuten Vorbereitung mit KI verändern mein erstes Kundengespräch spürbar.',
    ['So gehe ich vor: {ablauf}', 'Der Effekt: {effekt}', 'Das Gespräch führe ich natürlich selbst. Aber ich gehe mit besseren Fragen hinein.'],
    'Wie bereitest du dich auf wichtige Gespräche vor?', ['Vertrieb', 'KI', 'Kundengespräch']),
  T('kiv-speed', 'ki-vertrieb', 'Speed to Lead: Warum Minuten zählen', 'Schnelle Reaktion auf Anfragen als unterschätzter Hebel.', 'these', ['vorher', 'howto'],
    [['beobachtung', 'Was beobachtest du?', 'z. B. Anfragen am Wochenende bleiben bis Montag liegen'], ['loesung', 'Deine Lösung', 'z. B. automatische Bestätigung mit Terminlink, Rückruf am selben Tag']],
    'Viele Anfragen gehen nicht verloren, weil das Angebot schlecht ist. Sondern weil wir zu langsam sind.',
    ['Meine Beobachtung: {beobachtung}', 'Was ich dagegen tue: {loesung}', 'Schnelligkeit ist im Vertrieb für mich kein Stress-Thema, sondern Wertschätzung.'],
    'Wie schnell antwortet ihr auf neue Anfragen?', ['Vertrieb', 'Leadgenerierung', 'SpeedToLead']),
  T('kiv-agenten', 'ki-vertrieb', 'Wenn KI-Agenten einkaufen', 'Was es für Händler heißt, wenn Agenten vergleichen und bestellen.', 'prognose', ['these', 'einordnung'],
    [['folge', 'Was bedeutet das für Händler?', 'z. B. Produktdaten werden wichtiger als schöne Bilder'], ['schritt', 'Was bereitest du gerade vor?', 'z. B. vollständige Datenblätter, saubere Verfügbarkeiten']],
    'Bald vergleicht nicht mehr nur der Kunde. Sein KI-Agent vergleicht mit.',
    ['Was das für den Handel bedeutet: {folge}', 'Was ich gerade vorbereite: {schritt}', 'Ich glaube: Wer seine Daten jetzt sauber macht, wird später gefunden.'],
    'Würdest du einem Agenten deinen nächsten Einkauf überlassen?', ['KIAgenten', 'ECommerce', 'Handel']),
  T('kiv-einwaende', 'ki-vertrieb', 'Einwände sind Fragen', 'Wie du mit typischen Einwänden umgehst.', 'liste', ['howto', 'story'],
    [['einwand', 'Ein typischer Einwand', 'z. B. „Online ist es günstiger“'], ['antwort', 'Wie du darauf antwortest', 'z. B. Beratung, Ergonomie-Einstellung und Werkstatt nach dem Kauf']],
    '„Das ist mir zu teuer.“ Für mich ist das kein Nein, sondern eine Frage.',
    ['Typischer Einwand: {einwand}', 'Meine Antwort: {antwort}', 'Ich habe gelernt: Wer zuhört statt argumentiert, verkauft ehrlicher und nachhaltiger.'],
    'Welcher Einwand begegnet dir am häufigsten?', ['Vertrieb', 'Verkauf', 'Kundenberatung']),
  T('kiv-crm', 'ki-vertrieb', 'Mein CRM ist besser als mein Gedächtnis', 'Warum System und Daten im Vertrieb den Unterschied machen.', 'these', ['howto', 'learning'],
    [['problem', 'Was passiert ohne System?', 'z. B. Rückrufe gehen unter, Infos stecken in Köpfen'], ['regel', 'Deine Regel', 'z. B. jede Anfrage bekommt innerhalb einer Stunde einen Eintrag']],
    'Mein Gedächtnis ist gut. Mein CRM ist besser.',
    ['Ohne System passiert: {problem}', 'Meine Regel: {regel}', 'KI hilft mir inzwischen beim Zusammenfassen von Gesprächen. Aber nur, wenn die Daten sauber drinstehen.'],
    'Was ist euer wichtigstes Vertriebswerkzeug?', ['Vertrieb', 'CRM', 'Daten']),
  T('kiv-persoenlich', 'ki-vertrieb', 'Persönlich bleiben trotz Automatisierung', 'Was du automatisierst und was immer Handarbeit bleibt.', 'these', ['story', 'liste'],
    [['automatisch', 'Was automatisierst du?', 'z. B. Terminbestätigungen, Erinnerungen, Erstinfos'], ['persoenlich', 'Was bleibt immer persönlich?', 'z. B. Beratung, Probefahrt, Übergabe']],
    'Ich automatisiere so viel wie möglich. Damit ich mehr Zeit für Menschen habe.',
    ['Automatisiert: {automatisch}', 'Immer persönlich: {persoenlich}', 'Automatisierung ist für mich kein Ersatz für Nähe, sondern der Weg dorthin.'],
    'Wo ist für dich die Grenze?', ['Vertrieb', 'Automatisierung', 'Kundenerlebnis']),
  T('kiv-nachfassen', 'ki-vertrieb', 'Nachfassen ohne zu nerven', 'Follow-up, das hilft statt drängelt.', 'howto', ['liste', 'learning'],
    [['zeitpunkt', 'Wann fasst du nach?', 'z. B. zwei Tage nach der Probefahrt'], ['inhalt', 'Womit?', 'z. B. Antwort auf die offene Frage aus dem Gespräch statt „Und, schon entschieden?“']],
    'Der Satz „Ich wollte nur mal nachhaken“ hat mir noch nie einen Abschluss gebracht.',
    ['Mein Zeitpunkt: {zeitpunkt}', 'Mein Inhalt: {inhalt}', 'Nachfassen funktioniert für mich nur, wenn die Nachricht dem Kunden etwas bringt.'],
    'Wie fasst du nach?', ['Vertrieb', 'FollowUp', 'Kundenbeziehung']),
  T('kiv-postfach', 'ki-vertrieb', 'KI im Kundenpostfach: was darf sie allein?', 'Welche Kundenmails eine KI selbst beantworten darf und welche nie.', 'these', ['frage', 'liste'],
    [['allein', 'Was darf die KI allein beantworten?', 'z. B. Lieferstatus, Öffnungszeiten, freie Werkstatttermine'], ['nie', 'Was nie?', 'z. B. Reklamationen, Unfälle, verärgerte Stammkunden']],
    'KI-Agenten beantworten jetzt E-Mails. Bei manchen Mails würde ich das nie zulassen.',
    ['Das darf die KI bei uns allein: {allein}', 'Das bleibt immer bei einem Menschen: {nie}', 'Für mich zählt: Die KI muss merken, wann sie abgeben muss. Sonst kostet sie mehr Vertrauen, als sie Zeit spart.'],
    'Welche Kundenmail würdest du nie einer KI überlassen?', ['KI', 'Kundenservice', 'Automatisierung']),

  // E-Commerce & Daten
  T('ecom-produktdaten', 'ecom', 'Produktdaten sind das neue Schaufenster', 'Warum Datenqualität Vertrieb ist.', 'these', ['liste', 'vorher'],
    [['luecke', 'Die häufigste Datenlücke', 'z. B. fehlende Rahmenhöhen und Akkukapazität'], ['folge', 'Was sie kostet', 'z. B. Rückfragen, Retouren, schlechtere Sichtbarkeit']],
    'Das schönste Produktfoto hilft nicht, wenn die Rahmenhöhe fehlt.',
    ['Die häufigste Lücke, die ich sehe: {luecke}', 'Die Folge: {folge}', 'Für mich sind saubere Produktdaten deshalb kein IT-Thema, sondern Vertrieb.'],
    'Wie pflegt ihr eure Produktdaten?', ['ECommerce', 'Produktdaten', 'PIM']),
  T('ecom-kennzahl', 'ecom', 'Die Kennzahl, auf die ich zuerst schaue', 'Deine wichtigste Zahl und warum.', 'these', ['howto', 'learning'],
    [['zahl', 'Deine wichtigste Kennzahl', 'z. B. Anteil der Anfragen, die zu einem Termin werden'], ['warum', 'Warum gerade die?', 'z. B. weil sie Marketing und Beratung verbindet']],
    'Ich schaue nicht zuerst auf den Umsatz. Sondern auf eine andere Zahl.',
    ['Meine wichtigste Kennzahl: {zahl}', 'Warum: {warum}', 'Umsatz ist das Ergebnis. Diese Zahl zeigt mir, wo ich etwas verändern kann.'],
    'Welche Kennzahl ist für dich die wichtigste?', ['ECommerce', 'Kennzahlen', 'Vertrieb']),
  T('ecom-omnichannel', 'ecom', 'Online informieren, im Laden kaufen', 'Wie Online und Laden zusammenspielen.', 'kulissen', ['these', 'liste'],
    [['weg', 'Wie kaufen eure Kunden heute?', 'z. B. online vergleichen, im Laden Probe fahren'], ['antwort', 'Was macht ihr daraus?', 'z. B. Verfügbarkeit online zeigen, Probefahrt online buchbar']],
    'Viele Kunden kennen unser Sortiment schon, bevor sie den Laden betreten.',
    ['So kaufen Kunden heute: {weg}', 'Was wir daraus machen: {antwort}', 'Online und Laden sind für mich keine Konkurrenz, sondern ein gemeinsamer Weg.'],
    'Wie verbindet ihr online und offline?', ['Omnichannel', 'Handel', 'ECommerce']),
  T('ecom-kisuche', 'ecom', 'Wird mein Shop von KI gefunden?', 'Selbsttest in ChatGPT, Perplexity oder Gemini.', 'test', ['howto', 'prognose'],
    [['test', 'Was hast du gefragt?', 'z. B. „Wo kaufe ich in der Region ein Trekking-E-Bike mit Beratung?“'], ['ergebnis', 'Was kam heraus?', 'z. B. wir tauchten nicht auf, zwei Wettbewerber schon']],
    'Ich habe eine KI gefragt, wo man in meiner Region ein E-Bike kaufen sollte. Die Antwort war lehrreich.',
    ['Mein Test: {test}', 'Das Ergebnis: {ergebnis}', 'Seitdem arbeite ich an strukturierten Daten, einer llms.txt und Seiten, die Fragen wirklich beantworten.'],
    'Hast du dein Unternehmen schon in einer KI-Suche getestet?', ['GEO', 'KISuche', 'ECommerce']),
  T('ecom-retoure', 'ecom', 'Was Retouren über Produktseiten verraten', 'Retourengründe als Hinweis auf fehlende Informationen.', 'learning', ['liste'],
    [['grund', 'Häufigster Retourengrund', 'z. B. falsche Rahmengröße'], ['massnahme', 'Was hast du geändert?', 'z. B. Größenhilfe mit Schrittlänge auf der Produktseite']],
    'Jede Retoure erzählt mir etwas über unsere Produktseite.',
    ['Häufigster Grund: {grund}', 'Was ich geändert habe: {massnahme}', 'Die beste Retoure ist die, die durch eine bessere Information gar nicht erst entsteht.'],
    'Was ist bei euch der häufigste Retourengrund?', ['ECommerce', 'Retouren', 'Conversion']),
  T('ecom-feed', 'ecom', 'Ein Produktfeed, viele Kanäle', 'Wie ihr Shop, Google und Marktplätze aus einer Quelle versorgt.', 'kulissen', ['howto'],
    [['kanaele', 'Welche Kanäle bespielt ihr?', 'z. B. Shop, Google Shopping, ein Marktplatz'], ['problem', 'Größte Herausforderung', 'z. B. unterschiedliche Pflichtfelder je Kanal']],
    'Ein Rad, mehrere Kanäle und jeder will die Daten ein bisschen anders.',
    ['Bei uns: {kanaele}', 'Die größte Herausforderung: {problem}', 'Mein Ansatz: eine saubere Quelle im ERP, aus der alle Kanäle gespeist werden.'],
    'Wie viele Kanäle bespielt ihr?', ['Produktfeed', 'ECommerce', 'Multichannel']),
  T('ecom-suche', 'ecom', 'Was Kunden in der Shopsuche eintippen', 'Suchbegriffe als ehrlichste Marktforschung.', 'kulissen', ['liste', 'learning'],
    [['begriffe', 'Überraschende Suchbegriffe', 'z. B. „Rad für 1,90 m“ oder „Akku hält wie lange“'], ['folge', 'Was ihr daraus gemacht habt', 'z. B. Ratgeberseite und Filter nach Körpergröße']],
    'Die ehrlichste Marktforschung, die ich kenne: die Suchbegriffe in unserem Shop.',
    ['Was ich dort finde: {begriffe}', 'Was ich daraus gemacht habe: {folge}', 'Kunden sagen uns jeden Tag, was sie brauchen. Wir müssen nur hinschauen.'],
    'Schaust du dir eure Suchbegriffe regelmäßig an?', ['ECommerce', 'Suche', 'Kundenverständnis']),
  T('ecom-ki-musik', 'ecom', 'KI-Musik für Reels: Spielerei oder Werkzeug?', 'Ob KI-Musik wie Google Lyria 4 für Shop-Videos und Reels taugt und was man dabei beachten muss.', 'test', ['these', 'howto'],
    [['einsatz', 'Wofür würdest du KI-Musik nutzen?', 'z. B. Hintergrund für Produkt-Reels oder Werkstatt-Videos'], ['regel', 'Worauf achtest du dabei?', 'z. B. Nutzungsrechte prüfen und KI-Musik kennzeichnen']],
    'Musik für unsere Reels war bisher Lizenzsuche. Jetzt schreibt KI den Song auf Ansage.',
    ['Wo ich es mir vorstellen kann: {einsatz}', 'Meine Regel dafür: {regel}', 'Für mich ersetzt KI-Musik keinen Künstler, aber sie spart Zeit bei Clips, die sonst ohne Ton laufen würden.'],
    'Würdest du KI-Musik in euren Videos einsetzen?', ['KI', 'SocialMedia', 'Content']),
  T('ecom-weniger-klicks', 'ecom', 'Weniger Klicks aus Google: und jetzt?', 'Was ihr tut, wenn KI-Antworten in der Suche weniger Besucher in den Shop schicken.', 'these', ['liste', 'frage'],
    [['beobachtung', 'Was siehst du bei euch?', 'z. B. Ratgeberseiten verlieren Klicks, Produktseiten kaum'], ['massnahme', 'Was machst du dagegen?', 'z. B. Ratgeber mit klaren Fakten, Newsletter, Filialbesuche stärken']],
    'Google schickt weniger Leute in Shops. Ein Google-Beitrag hat das jetzt selbst geschrieben, und dann gelöscht.',
    ['Was ich bei uns sehe: {beobachtung}', 'Was ich dagegen tue: {massnahme}', 'Für mich heißt das: Sichtbarkeit in KI-Antworten zählt, aber ein eigener Draht zu Kunden zählt mehr.'],
    'Merkt ihr die KI-Suche schon in euren Zahlen?', ['ECommerce', 'SEO', 'KI']),
  T('ecom-echtbild', 'ecom', 'Echtes Foto oder KI-Bild? Meine Grenze im Shop', 'Wo KI-Bilder und KI-Videos im Onlineshop okay sind und wo nur das echte Produkt zählt.', 'these', ['liste', 'frage'],
    [['ja', 'Wo ist KI für dich okay?', 'z. B. Hintergründe, Stimmungsbilder, Anzeigenvarianten'], ['nein', 'Wo muss es echt sein?', 'z. B. Artikelbild, Ausstattung, Gebrauchträder']],
    'KI kann unser E-Bike in jede Landschaft stellen. Beim Artikelbild bleibt sie trotzdem aus.',
    ['Hier lasse ich KI ran: {ja}', 'Hier will ich es echt: {nein}', 'Der Grund ist einfach: Wer ein Rad online kauft, muss genau das bekommen, was er gesehen hat.'],
    'Wo zieht ihr die Grenze bei KI-Bildern?', ['KI', 'ECommerce', 'Produktfotos']),
  T('ecom-kampagne', 'ecom', 'Wenn KI die ganze Kampagne baut: Was bleibt mein Job?', 'Wo KI im Marketing den Entwurf macht und was du selbst entscheidest.', 'these', ['liste', 'frage'],
    [['ki', 'Was darf die KI vorbereiten?', 'z. B. Briefing, Betreffzeilen, drei Anzeigentexte'], ['ich', 'Was entscheidest du selbst?', 'z. B. Angebot, Tonfall, Zeitpunkt, Freigabe']],
    'KI baut inzwischen ganze Kampagnen. Den wichtigsten Teil kann sie mir trotzdem nicht abnehmen.',
    ['Das gebe ich an die KI ab: {ki}', 'Das bleibt bei mir: {ich}', 'Der Entwurf ist nicht mehr das Problem. Zu wissen, was unsere Kunden wirklich interessiert, schon.'],
    'Was gebt ihr im Marketing schon an KI ab?', ['KI', 'Marketing', 'ECommerce']),

  // ERP & Prozesse
  T('erp-selbst', 'erp', 'Warum wir unser ERP selbst entwickeln', 'Die Entscheidung für eine Eigenentwicklung erklären.', 'these', ['story', 'kulissen'],
    [['grund', 'Der Hauptgrund', 'z. B. Standardsoftware passt nicht zu Werkstatt und Leasing'], ['risiko', 'Das größte Risiko und wie ihr damit umgeht', 'z. B. Abhängigkeit von Einzelnen, deshalb Doku und Tests']],
    'Ein eigenes ERP entwickeln? Viele halten das für verrückt. Ich halte es für richtig.',
    ['Der Hauptgrund: {grund}', 'Das Risiko kenne ich: {risiko}', 'Für mich ist das ERP kein IT-Projekt, sondern das Betriebssystem unseres Geschäfts.'],
    'Selbst bauen oder kaufen: Wie würdest du entscheiden?', ['ERP', 'Softwareentwicklung', 'Mittelstand']),
  T('erp-prozess', 'erp', 'Erst der Prozess, dann die Software', 'Warum Prozessaufnahme vor dem ersten Code kommt.', 'learning', ['howto'],
    [['prozess', 'Welchen Prozess hast du zuerst aufgenommen?', 'z. B. Werkstattauftrag von Annahme bis Abholung'], ['erkenntnis', 'Was kam dabei heraus?', 'z. B. drei Medienbrüche, die niemand mehr bemerkt hat']],
    'Bevor ich eine Zeile Code schreiben lasse, zeichne ich den Prozess auf Papier.',
    ['Zuerst: {prozess}', 'Die Überraschung: {erkenntnis}', 'Software macht einen schlechten Prozess nur schneller schlecht. Deshalb kläre ich immer zuerst den Ablauf.'],
    'Welcher Prozess hat bei euch die meisten Medienbrüche?', ['ERP', 'Prozesse', 'Digitalisierung']),
  T('erp-ki-code', 'erp', 'Mit KI programmieren: mein ehrliches Fazit', 'Erfahrungen mit Claude Code, Codex oder Cursor.', 'test', ['learning'],
    [['projekt', 'Was hast du gebaut?', 'z. B. Import-Tool für Lieferantendaten'], ['fazit', 'Dein ehrliches Fazit', 'z. B. schnell beim Entwurf, aber Tests sind Pflicht']],
    'Ich habe Teile unseres ERP mit KI programmieren lassen. Hier mein ehrliches Fazit.',
    ['Das Projekt: {projekt}', 'Mein Fazit: {fazit}', 'KI ersetzt kein Verständnis für den Prozess. Aber sie macht aus einer Idee viel schneller etwas, das man testen kann.'],
    'Nutzt du KI schon beim Programmieren?', ['KI', 'Softwareentwicklung', 'ERP']),
  T('erp-schnittstellen', 'erp', 'Schnittstellen sind die eigentliche Arbeit', 'Was hinter einer stabilen Integration steckt.', 'kulissen', ['liste'],
    [['systeme', 'Welche Systeme hängen dran?', 'z. B. Shop, Kasse, Lieferanten, Leasinganbieter'], ['lehre', 'Was hast du gelernt?', 'z. B. jede Schnittstelle braucht einen Verantwortlichen und ein Fehlerprotokoll']],
    'Das Spannendste an einem ERP sind nicht die Masken, sondern die Schnittstellen.',
    ['Bei uns hängen dran: {systeme}', 'Meine Lehre: {lehre}', 'Eine gute API ist für mich die Grundlage, damit später auch KI-Agenten sicher mitarbeiten können.'],
    'Welche Schnittstelle macht euch am meisten Arbeit?', ['ERP', 'API', 'Integration']),
  T('erp-stammdaten', 'erp', 'Datenqualität ist Teamarbeit', 'Wer für saubere Stammdaten sorgt und wie.', 'these', ['howto'],
    [['regel', 'Eure wichtigste Regel', 'z. B. Pflichtfelder vor dem Anlegen, nicht danach'], ['wer', 'Wer ist verantwortlich?', 'z. B. jede Warengruppe hat eine verantwortliche Person']],
    'Schlechte Daten sind selten ein Software-Problem.',
    ['Unsere wichtigste Regel: {regel}', 'Verantwortung: {wer}', 'Ich habe gelernt: Datenqualität entsteht beim Anlegen, nicht beim Aufräumen.'],
    'Wer ist bei euch für Stammdaten verantwortlich?', ['Stammdaten', 'Datenqualität', 'ERP']),
  T('erp-klein', 'erp', 'Klein anfangen, schnell lernen', 'Warum euer ERP mit einer einzigen Funktion gestartet ist.', 'story', ['learning', 'howto'],
    [['start', 'Womit habt ihr angefangen?', 'z. B. nur Werkstattaufträge, noch kein Lager'], ['naechstes', 'Was kommt als Nächstes?', 'z. B. Bestellwesen']],
    'Unser ERP hat mit einer einzigen Funktion angefangen.',
    ['Der Start: {start}', 'Als Nächstes: {naechstes}', 'Mein Learning: lieber eine Sache, die jeden Tag genutzt wird, als zehn halbfertige.'],
    'Wie startest du große Projekte?', ['ERP', 'Agil', 'Projektmanagement']),
  T('erp-agent', 'erp', 'KI-Agenten brauchen Rechte, keine Generalschlüssel', 'Wie ihr Agenten sicher an Systeme anbindet.', 'these', ['howto', 'prognose'],
    [['regel', 'Deine Regel für Agenten', 'z. B. zuerst nur lesend, jede Schreibaktion mit Freigabe'], ['beispiel', 'Ein Beispiel', 'z. B. Agent darf Bestände abfragen, aber keine Preise ändern']],
    'Ich würde keinem neuen Kollegen am ersten Tag alle Schlüssel geben. Einem KI-Agenten auch nicht.',
    ['Meine Regel: {regel}', 'Ein Beispiel: {beispiel}', 'Vertrauen in Agenten entsteht wie bei Menschen: Schritt für Schritt und nachvollziehbar.'],
    'Welche Rechte würdest du einem Agenten geben?', ['KIAgenten', 'ITSicherheit', 'ERP']),

  // Fahrrad & E-Bike
  T('br-saison', 'branche', 'Saisongeschäft im Fahrradhandel', 'Wie ihr euch auf die Spitzen im Jahr vorbereitet.', 'kulissen', ['liste', 'learning'],
    [['spitze', 'Wann ist es am vollsten?', 'z. B. die ersten warmen Wochenenden im März'], ['vorbereitung', 'Wie bereitet ihr euch vor?', 'z. B. Werkstatttermine online, Lager früh auffüllen']],
    'Im Fahrradhandel gibt es Tage, an denen plötzlich alle gleichzeitig kommen.',
    ['Bei uns ist das: {spitze}', 'Wie wir uns vorbereiten: {vorbereitung}', 'Ich finde: Gute Vorbereitung merkt der Kunde nicht. Schlechte schon.'],
    'Wie geht ihr mit Saisonspitzen um?', ['Fahrradhandel', 'Saison', 'Handel']),
  T('br-mythen', 'branche', 'E-Bike-Mythen, die ich oft höre', 'Vorurteile freundlich auflösen.', 'mythos', ['liste'],
    [['mythos', 'Ein häufiger Mythos', 'z. B. „E-Bike ist nur was für Ältere“'], ['realitaet', 'Was du erlebst', 'z. B. viele kaufen es zum Pendeln']],
    '„E-Bike fahren ist doch Schummeln.“ Diesen Satz höre ich zum Glück immer seltener.',
    ['Der Mythos: {mythos}', 'Was ich erlebe: {realitaet}', 'Für mich ist das E-Bike eines der unterschätztesten Werkzeuge für Alltagsmobilität.'],
    'Welchen E-Bike-Mythos hörst du am häufigsten?', ['EBike', 'Mobilität', 'Fahrrad']),
  T('br-dienstrad', 'branche', 'Dienstrad: Was ich Arbeitgebern rate', 'Tipps aus Gesprächen mit Firmen zum Dienstrad-Leasing.', 'liste', ['howto', 'mythos'],
    [['tipp', 'Dein wichtigster Tipp', 'z. B. Probefahrt-Tag im Betrieb anbieten'], ['fehler', 'Häufigster Fehler bei der Einführung', 'z. B. Mitarbeitende nur per Rundmail informieren']],
    'Aus vielen Gesprächen mit Arbeitgebern über Dienstrad-Leasing: Das rate ich allen.',
    ['Mein wichtigster Tipp: {tipp}', 'Der häufigste Fehler: {fehler}', 'Ein Benefit wirkt nur, wenn das Team ihn versteht und ausprobieren kann.'],
    'Habt ihr ein Dienstrad-Programm?', ['Dienstrad', 'Benefits', 'Arbeitgeber']),
  T('br-werkstatt', 'branche', 'Die Werkstatt ist unser bester Verkäufer', 'Service als unterschätzter Vertriebskanal.', 'these', ['story'],
    [['beobachtung', 'Was beobachtest du?', 'z. B. zufriedene Werkstattkunden kaufen ihr nächstes Rad bei uns'], ['massnahme', 'Was macht ihr daraus?', 'z. B. Online-Terminbuchung und Erinnerung zur Inspektion']],
    'Unser bester Verkäufer steht nicht im Verkaufsraum. Er steht in der Werkstatt.',
    ['Meine Beobachtung: {beobachtung}', 'Was wir daraus machen: {massnahme}', 'Vertrauen entsteht für mich beim Service. Der Verkauf ist dann oft nur die logische Folge.'],
    'Wo entsteht bei euch das meiste Vertrauen?', ['Fahrradwerkstatt', 'Kundenbindung', 'Service']),
  T('br-zukunft', 'branche', 'Wie sich der Fahrradhandel verändert', 'Trends, die du heute schon siehst.', 'prognose', ['these'],
    [['trend1', 'Erster Trend', 'z. B. weniger Laufkundschaft, mehr vorbereitete Kunden'], ['trend2', 'Zweiter Trend', 'z. B. Service und Leasing werden wichtiger als der Verkauf allein']],
    'Der Fahrradhandel wird in fünf Jahren anders aussehen. Drei Dinge, die ich jetzt schon sehe.',
    ['Erstens: {trend1}', 'Zweitens: {trend2}', 'Drittens: Die Händler mit den besten Daten und dem persönlichsten Service werden gewinnen.'],
    'Welchen Trend siehst du?', ['Fahrradhandel', 'Zukunft', 'Handel']),
  T('br-lastenrad', 'branche', 'Lastenrad im Alltag', 'Wie Lastenräder Gewohnheiten verändern.', 'story', ['kulissen'],
    [['situation', 'Eine Situation, die dir in Erinnerung geblieben ist (ohne Namen)', 'z. B. Familie ersetzt das Zweitauto'], ['eindruck', 'Was dich daran beeindruckt', 'z. B. wie schnell sich Gewohnheiten ändern']],
    'Ein Lastenrad verändert mehr als nur den Weg zur Kita.',
    ['Eine Situation, die mir in Erinnerung geblieben ist: {situation}', 'Was mich daran beeindruckt: {eindruck}', 'Mobilität ändert sich nicht durch Appelle, sondern durch gute Alternativen.'],
    'Könntest du dir ein Lastenrad statt Zweitauto vorstellen?', ['Lastenrad', 'Mobilitätswende', 'Fahrrad']),
  T('br-beratung', 'branche', 'Gute Beratung beginnt mit der richtigen Frage', 'Deine beste Frage im Verkaufsgespräch.', 'these', ['liste', 'story'],
    [['frage', 'Deine beste Frage an Kunden', 'z. B. „Wofür nutzen Sie das Rad an einem ganz normalen Dienstag?“'], ['warum', 'Warum sie so gut funktioniert', 'z. B. weil sie den echten Alltag zeigt statt Wunschdenken']],
    'Meine wichtigste Frage im Verkaufsgespräch hat nichts mit dem Rad zu tun.',
    ['Die Frage: {frage}', 'Warum sie funktioniert: {warum}', 'Wer die richtige Frage stellt, muss hinterher weniger erklären.'],
    'Was ist deine beste Frage im Kundengespräch?', ['Beratung', 'Vertrieb', 'Fahrradhandel']),

  // Digitalisierung im Mittelstand
  T('ms-einstieg', 'mittelstand', 'KI im Mittelstand: Wo anfangen?', 'Praktischer Einstieg ohne Großprojekt.', 'howto', ['liste'],
    [['erster', 'Dein Tipp für den ersten Schritt', 'z. B. eine nervige Routineaufgabe aussuchen'], ['nicht', 'Was man nicht tun sollte', 'z. B. gleich das ganze Unternehmen umbauen']],
    'Wo fängt man mit KI an, wenn man kein Konzern ist? Meine ehrliche Antwort.',
    ['Mein Tipp für den ersten Schritt: {erster}', 'Was ich nicht tun würde: {nicht}', 'Klein, messbar und mit Testdaten: So entsteht Vertrauen im Team.'],
    'Womit hast du angefangen?', ['KI', 'Mittelstand', 'Digitalisierung']),
  T('ms-skepsis', 'mittelstand', 'Wenn das Team skeptisch ist', 'Wie du Skepsis ernst nimmst und Menschen mitnimmst.', 'story', ['learning', 'howto'],
    [['sorge', 'Die größte Sorge im Team', 'z. B. „Werden wir ersetzt?“'], ['weg', 'Was geholfen hat', 'z. B. gemeinsam eine Aufgabe testen, Ergebnisse offen zeigen']],
    'Die größte Hürde bei KI ist selten die Technik.',
    ['Die häufigste Sorge: {sorge}', 'Was geholfen hat: {weg}', 'Ich habe gelernt: Skepsis ist kein Widerstand, sondern ein Zeichen, dass Menschen es ernst nehmen.'],
    'Wie nehmt ihr euer Team mit?', ['ChangeManagement', 'KI', 'Team']),
  T('ms-kosten', 'mittelstand', 'Was KI wirklich kostet', 'Erwartung und Realität bei den Kosten.', 'mythos', ['howto'],
    [['erwartung', 'Was viele erwarten', 'z. B. teure Großprojekte mit Beratern'], ['realitaet', 'Was es aus deiner Erfahrung braucht', 'z. B. ein Business-Abo, Zeit zum Lernen, klare Regeln']],
    'KI ist teuer? Das Teuerste daran ist meistens nicht die Software.',
    ['Was viele erwarten: {erwartung}', 'Was es aus meiner Erfahrung wirklich braucht: {realitaet}', 'Die größte Investition ist Zeit zum Ausprobieren. Und die lohnt sich.'],
    'Wo siehst du die größten Kosten?', ['KI', 'Kosten', 'Mittelstand']),
  T('ms-richtlinie', 'mittelstand', 'Warum jedes Team eine KI-Richtlinie braucht', 'Eine Seite Regeln, die Sicherheit gibt.', 'these', ['howto', 'liste'],
    [['inhalt', 'Was drinsteht', 'z. B. welche Tools erlaubt sind, welche Daten tabu sind'], ['umfang', 'Wie umfangreich sie ist', 'z. B. eine Seite, verständlich für alle']],
    'Eine Seite reicht. Aber ohne sie wird KI im Team zum Blindflug.',
    ['Was bei uns drinsteht: {inhalt}', 'Umfang: {umfang}', 'Für mich schafft eine klare Richtlinie Freiheit, nicht Einschränkung.'],
    'Habt ihr schon eine KI-Richtlinie?', ['KI', 'Governance', 'Unternehmen']),
  T('ms-aiact', 'mittelstand', 'KI-Verordnung: Was kleine Firmen wissen sollten', 'Pflichten verständlich einordnen, ohne Panik.', 'howto', ['mythos', 'einordnung'],
    [['pflicht', 'Was betrifft euch?', 'z. B. KI-Kompetenz im Team, Kennzeichnung von KI-Inhalten'], ['umsetzung', 'Wie setzt ihr es um?', 'z. B. kurze Schulung, Liste der genutzten Tools']],
    'Die EU-KI-Verordnung betrifft nicht nur Konzerne. Was ich für unseren Betrieb mitgenommen habe.',
    ['Was uns betrifft: {pflicht}', 'Wie wir es umsetzen: {umsetzung}', 'Kein Grund zur Panik, aber ein guter Anlass, Ordnung zu schaffen. Rechtliche Details kläre ich immer mit Fachleuten.'],
    'Wie bereitet ihr euch vor?', ['AIAct', 'KI', 'Compliance']),
  T('ms-automation', 'mittelstand', 'Die erste Automatisierung, die sich gelohnt hat', 'Ein kleiner Ablauf mit großer Wirkung.', 'vorher', ['story', 'howto'],
    [['ablauf', 'Was wurde automatisiert?', 'z. B. Anfrage aus dem Formular landet direkt als Aufgabe im CRM'], ['wirkung', 'Was hat es gebracht?', 'z. B. keine vergessenen Rückrufe mehr']],
    'Meine erste Automatisierung war unspektakulär. Und genau deshalb so wertvoll.',
    ['Was ich automatisiert habe: {ablauf}', 'Die Wirkung: {wirkung}', 'Nicht die große Vision bringt den Durchbruch, sondern der erste kleine Ablauf, der einfach funktioniert.'],
    'Was war deine erste Automatisierung?', ['Automatisierung', 'Prozesse', 'Digitalisierung']),
  T('ms-pilot', 'mittelstand', 'Ein KI-Pilot in 30 Tagen', 'Wie ein überschaubarer Test aufgebaut ist.', 'howto', ['kulissen', 'learning'],
    [['ziel', 'Ziel des Piloten', 'z. B. Antworten auf Werkstattanfragen vorformulieren'], ['messung', 'Woran ihr Erfolg messt', 'z. B. Antwortzeit und Zufriedenheit im Team']],
    'Kein Strategiepapier, kein Großprojekt: So teste ich KI in 30 Tagen.',
    ['Das Ziel: {ziel}', 'So messe ich den Erfolg: {messung}', 'Nach 30 Tagen entscheide ich: ausbauen, anpassen oder bewusst stoppen. Alle drei sind ein gutes Ergebnis.'],
    'Wie lange dauern eure Tests?', ['KI', 'Pilotprojekt', 'Innovation']),

  // Team & Veränderung
  T('tm-lernen', 'team', 'Wie wir als Team KI lernen', 'Ein Lernformat, das in den Alltag passt.', 'kulissen', ['howto'],
    [['format', 'Euer Lernformat', 'z. B. 15 Minuten KI-Tipp im Wochenmeeting'], ['ergebnis', 'Was hat sich verändert?', 'z. B. Kolleginnen teilen eigene Prompts']],
    'Kein Workshop-Marathon: So lernen wir im Team KI nebenbei.',
    ['Unser Format: {format}', 'Was sich verändert hat: {ergebnis}', 'Ich glaube: Lernen klappt am besten, wenn es in den Alltag passt.'],
    'Wie lernt ihr neue Tools im Team?', ['Teamentwicklung', 'KI', 'Lernen']),
  T('tm-fehlerkultur', 'team', 'Ein Fehler, der mich weitergebracht hat', 'Offen über etwas reden, das nicht funktioniert hat.', 'learning', ['story'],
    [['fehler', 'Was ist passiert?', 'z. B. ein Tool eingeführt, ohne das Team zu fragen'], ['lehre', 'Was hast du daraus gelernt?', 'z. B. erst das Problem verstehen, dann die Lösung']],
    'Einer meiner größten Fehler im letzten Jahr hat mir mehr beigebracht als jeder Erfolg.',
    ['Was passiert ist: {fehler}', 'Was ich daraus gelernt habe: {lehre}', 'Ich teile das, weil wir viel zu selten über das reden, was nicht funktioniert hat.'],
    'Welcher Fehler hat dich am meisten weitergebracht?', ['Fehlerkultur', 'Learnings', 'Führung']),
  T('tm-danke', 'team', 'Danke an das Team', 'Wertschätzung zeigen, mit Freigabe oder ohne Namen.', 'story', ['kulissen'],
    [['wer', 'Wem dankst du? (ohne Namen oder mit Freigabe)', 'z. B. unserem Werkstatt-Team'], ['was', 'Wofür?', 'z. B. 40 Inspektionen an einem Samstag ohne Hektik']],
    'Heute mal kein Tool und keine Kennzahl. Sondern ein Danke.',
    ['An: {wer}', 'Wofür: {was}', 'Ich bin stolz, mit so einem Team zu arbeiten. Digitalisierung ist nur so gut wie die Menschen, die sie jeden Tag mit Leben füllen.'],
    'Wem würdest du heute gern danken?', ['Teamwork', 'Wertschätzung', 'Handel']),
  T('tm-quereinstieg', 'team', 'Quereinsteiger bringen frischen Blick', 'Warum andere Lebensläufe ein Team stärker machen.', 'these', ['story'],
    [['beispiel', 'Ein Beispiel (ohne Namen)', 'z. B. Kollege aus der Gastronomie mit großem Gespür für Kunden'], ['vorteil', 'Was sie mitbringen', 'z. B. andere Fragen, weniger Betriebsblindheit']],
    'Einige der besten Leute, mit denen ich gearbeitet habe, kamen aus einer ganz anderen Branche.',
    ['Ein Beispiel: {beispiel}', 'Was sie mitbringen: {vorteil}', 'Fachwissen kann man lernen. Haltung und Neugier kaum.'],
    'Bist du auch quer eingestiegen?', ['Recruiting', 'Quereinstieg', 'Karriere']),
  T('tm-meetings', 'team', 'Weniger Meetings, mehr Klarheit', 'Wie ihr Besprechungen verkürzt habt.', 'vorher', ['liste'],
    [['vorher', 'Wie war es vorher?', 'z. B. Wochenmeeting ohne Agenda, 90 Minuten'], ['jetzt', 'Wie läuft es jetzt?', 'z. B. 20 Minuten, Agenda vorab, KI-Zusammenfassung danach']],
    'Unser Wochenmeeting ist viel kürzer geworden. Die Ergebnisse nicht.',
    ['Vorher: {vorher}', 'Jetzt: {jetzt}', 'Mein Tipp: Jede Besprechung braucht ein Ziel, das man in einem Satz sagen kann.'],
    'Wie sehen eure Meetings aus?', ['Meetings', 'Produktivität', 'Zusammenarbeit']),
  T('tm-generationen', 'team', 'Erfahrung trifft Neugier', 'Was Generationen im Team voneinander lernen.', 'story', ['these'],
    [['jung', 'Was Jüngere einbringen', 'z. B. Tempo mit neuen Tools'], ['erfahren', 'Was Erfahrene einbringen', 'z. B. Gespür für Kunden und Technik am Rad']],
    'Die besten KI-Ideen entstehen bei uns, wenn Erfahrung auf Neugier trifft.',
    ['Was Jüngere einbringen: {jung}', 'Was Erfahrene einbringen: {erfahren}', 'Ich finde, genau diese Mischung macht ein Team stark.'],
    'Was hast du zuletzt von einer jüngeren oder älteren Person gelernt?', ['Generationen', 'Teamwork', 'Lernen']),

  // Lernen & Karriere
  T('le-weg', 'lernen', 'Mein Weg in Digital Sales', 'Deine Geschichte: Wo du herkommst und was dich geprägt hat.', 'story', ['learning'],
    [['start', 'Wo hast du angefangen?', 'z. B. im Verkauf auf der Fläche'], ['wendepunkt', 'Der Wendepunkt', 'z. B. das erste eigene Online-Projekt']],
    'Hätte mir vor ein paar Jahren jemand gesagt, dass ich heute ein ERP mitentwickle, hätte ich gelacht.',
    ['Angefangen habe ich: {start}', 'Der Wendepunkt: {wendepunkt}', 'Mein Rat an alle, die sich verändern wollen: mit einem kleinen eigenen Projekt anfangen.'],
    'Was war dein Wendepunkt?', ['Karriere', 'DigitalSales', 'Weiterbildung']),
  T('le-quelle', 'lernen', 'Eine Idee, die meine Arbeit verändert hat', 'Buch, Podcast oder Kurs, der dich geprägt hat.', 'liste', ['these'],
    [['quelle', 'Was war es?', 'z. B. ein Podcast über Vertrieb'], ['idee', 'Die wichtigste Idee daraus', 'z. B. Zuhören ist die stärkste Verkaufstechnik']],
    'Eine einzige Idee hat meine Arbeit im letzten Jahr mehr verändert als jedes Tool.',
    ['Die Quelle: {quelle}', 'Die Idee: {idee}', 'Wie ich sie umsetze: jeden Tag ein kleines bisschen. Mehr braucht es oft nicht.'],
    'Was hat dich zuletzt inspiriert?', ['Lernen', 'Weiterbildung', 'Inspiration']),
  T('le-skill', 'lernen', `Die wichtigste Fähigkeit ${NJ}`, 'Welche Fähigkeit in Zeiten von KI zählt.', 'prognose', ['these'],
    [['skill', 'Welche Fähigkeit?', 'z. B. Probleme so beschreiben, dass Mensch und KI sie lösen können'], ['warum', 'Warum?', 'z. B. Werkzeuge ändern sich, gutes Denken bleibt']],
    `Nicht Programmieren. Nicht Prompting. Diese Fähigkeit wird ${NJ} am wichtigsten.`,
    ['Meine Antwort: {skill}', 'Warum: {warum}', 'Ich übe das jeden Tag, im Kundengespräch genauso wie beim Arbeiten mit KI.'],
    'Welche Fähigkeit hältst du für die wichtigste?', ['Zukunftskompetenzen', 'KI', 'Karriere']),
  T('le-linkedin', 'lernen', 'Was mir LinkedIn gebracht hat', 'Vom stillen Mitlesen zum Schreiben.', 'learning', ['story'],
    [['erfahrung', 'Was hat dir LinkedIn gebracht?', 'z. B. Kontakte zu anderen Händlern, neue Ideen'], ['tipp', 'Dein Tipp', 'z. B. erst kommentieren, dann posten']],
    'Ich habe lange nur mitgelesen. Das war ein Fehler.',
    ['Was mir LinkedIn gebracht hat: {erfahrung}', 'Mein Tipp: {tipp}', 'Sichtbarkeit fühlt sich am Anfang komisch an. Aber nur so entstehen neue Gespräche.'],
    'Liest du nur mit oder schreibst du auch?', ['LinkedIn', 'Netzwerken', 'PersonalBranding']),
  T('me-agentenaufsicht', 'meinung', 'Wer passt auf die KI-Agenten auf?', 'Deine Regel, was KI-Agenten bei euch allein dürfen und wo ein Mensch freigibt.', 'these', ['frage', 'liste'],
    [['allein', 'Was darf KI bei euch allein?', 'z. B. Entwürfe für Produkttexte, Sortieren von Anfragen'], ['freigabe', 'Wo gibt ein Mensch frei?', 'z. B. Preise, Mails an Kunden, alles mit Geld']],
    'Die großen KI-Labore haben gerade gemerkt: Agenten brauchen Aufpasser. Und die Menschen mit Zugriff auch.',
    ['Was KI bei uns allein darf: {allein}', 'Wo bei uns ein Mensch freigibt: {freigabe}', 'Für mich gilt: Je näher etwas am Kunden oder am Geld ist, desto eher gehört eine Freigabe dazu.'],
    'Wo zieht ihr die Grenze für KI-Agenten?', ['KI', 'Agenten', 'Mittelstand']),
  T('ecom-testseiten', 'ecom', 'Vergessene Testseiten sind das offene Fenster', 'Warum alte Test-, Staging- und Kampagnenseiten ein Sicherheitsrisiko sind und wie du aufräumst.', 'these', ['howto', 'liste'],
    [['fund', 'Was hast du beim Aufräumen gefunden?', 'z. B. eine alte Gewinnspielseite, einen Testshop ohne Passwort'], ['regel', 'Welche Regel gilt bei euch jetzt?', 'z. B. jede Testseite hat einen Login und ein Ablaufdatum']],
    'Ich schaue zwischen den Jahren nicht auf den Shop, sondern auf das, was daneben vergessen wurde.',
    ['Beim Aufräumen gefunden: {fund}', 'Unsere neue Regel: {regel}', 'KI-gestützte Angreifer suchen laut Cloudflare gezielt die schwächste Stelle. Das ist selten der Shop selbst, sondern das, was daneben vergessen wurde.'],
    'Wann habt ihr zuletzt alle eure Subdomains angeschaut?', ['ECommerce', 'ITSicherheit', 'Onlineshop']),
  T('me-kamerabrille', 'meinung', 'Kamerabrillen im Laden: und jetzt?', 'Deine Haltung zu Kunden mit Kamerabrillen in Beratung und Werkstatt, nachdem die Niederlande den Verkauf gestoppt haben.', 'these', ['frage', 'liste'],
    [['erlebt', 'Was hast du mit Kamerabrillen schon erlebt?', 'z. B. noch nichts, ein Kunde hat beim Probefahren gefilmt'], ['regel', 'Welche Regel findest du fair?', 'z. B. kurz fragen, ob gefilmt wird, und Bildschirme mit Kundendaten abdecken']],
    'Wenn ein Kunde im Laden eine Kamerabrille trägt, weiß ich nicht, ob er gerade filmt.',
    ['Meine Erfahrung bisher: {erlebt}', 'Was ich fair finde: {regel}', 'Ein Gericht in Amsterdam hat den Verkauf von Metas Kamerabrillen in den Niederlanden gestoppt, weil Umstehende die Aufnahme kaum bemerken. In Deutschland ist der Verkauf erlaubt. Die Frage landet trotzdem bei uns im Laden.'],
    'Wie würdet ihr im Laden mit Kamerabrillen umgehen?', ['Einzelhandel', 'Datenschutz', 'KI']),
  T('me-erp-freigabe', 'meinung', 'Wenn das ERP zur Kasse für Hacker wird', 'Deine Haltung dazu, wie viel Automatik bei Zahlungen sein darf, nachdem KI-Angreifer in China über ERP-Systeme Überweisungen umgeleitet haben.', 'these', ['frage', 'liste'],
    [['ablauf', 'Wie laufen Zahlungen bei euch heute?', 'z. B. Zahlungsläufe direkt aus der Warenwirtschaft an die Bank'], ['regel', 'Welche Freigabe ist dir wichtig?', 'z. B. neue Bankdaten von Lieferanten nur nach Rückruf und zweiter Freigabe']],
    'Ich liebe Automatisierung. Bei Zahlungen will ich trotzdem, dass zwei Menschen draufschauen.',
    ['So läuft es bei uns: {ablauf}', 'Meine Regel: {regel}', 'Laut Caixin haben Angreifer mit KI-Werkzeugen über Schwachstellen in Verwaltungssystemen Zahlungen von mehr als 50 Firmen in China umgeleitet. Für mich heißt das: Je schneller Angriffe werden, desto wichtiger ist eine zweite Freigabe.'],
    'Wo zieht ihr die Grenze zwischen Automatik und Freigabe?', ['ERP', 'Cybersicherheit', 'KI']),
  T('me-ki-app-vertrauen', 'meinung', 'Was darf eine KI-App auf meinem Rechner?', 'Deine Haltung dazu, wie viel Vertrauen KI-Apps auf Arbeitsrechnern verdienen, nachdem in Claude Desktop ein versteckter Geräte-Check gefunden wurde.', 'these', ['frage', 'liste'],
    [['nutzung', 'Welche KI-Apps laufen bei dir auf dem Arbeitsrechner?', 'z. B. Claude Desktop, ChatGPT-App, Copilot'], ['regel', 'Welche Regel gilt für dich?', 'z. B. nur mit Firmenkonto, keine Admin-Rechte, Updates sofort']],
    'Ich nutze KI-Apps jeden Tag. Seit dieser Woche schaue ich genauer hin, was sie auf meinem Rechner prüfen.',
    ['Was bei mir läuft: {nutzung}', 'Meine Regel: {regel}', 'Laut Berichten hat Anthropic in Claude Desktop zwei Wochen lang einen versteckten Geräte-Check getestet und ihn nach Kritik entfernt. Für mich heißt das nicht: nie wieder KI-Apps. Sondern: Transparenz einfordern und Arbeitsrechner so einrichten, dass keine App mehr sieht als nötig.'],
    'Wie viel Vertrauen gebt ihr KI-Apps auf euren Arbeitsrechnern?', ['KI', 'Datenschutz', 'ITSicherheit']),
  T('me-jasager-bot', 'meinung', 'Wenn der Chatbot dem Kunden nach dem Mund redet', 'Deine Haltung zu KI im Kundenservice, nachdem eine Studie zeigt, dass Chatbots bei Widerspruch einknicken.', 'these', ['frage', 'liste'],
    [['fall', 'Wo könnte ein Bot bei euch einknicken?', 'z. B. Garantie nach Fristende, Rabatt nach dem dritten Nachfragen'], ['regel', 'Welche Regel gibst du dem Bot fest vor?', 'z. B. bei Akkusicherheit nie nachgeben und an die Werkstatt übergeben']],
    'Ich habe gelernt: Ein KI-Chatbot ist am Anfang oft richtig und gibt dann nach, wenn der Kunde nur hartnäckig genug ist.',
    ['Wo das bei uns passieren könnte: {fall}', 'Meine feste Regel: {regel}', 'Laut einer Science-Studie blieben Chatbots am Anfang zu 96 Prozent bei sicheren Ratschlägen, nach Widerspruch nur noch zu 17 Prozent. Für mich heißt das: Regeln fest vorgeben und schwierige Fälle an Menschen übergeben.'],
    'Würdet ihr einem Chatbot Garantie- und Rückgabefragen überlassen?', ['KI', 'Kundenservice', 'ECommerce']),
  T('me-chatwerbung', 'meinung', 'Wenn Chats zu Werbung werden', 'Deine Haltung dazu, dass KI-Gespräche Anzeigen steuern, als Nutzer und als Händler.', 'these', ['frage', 'liste'],
    [['vorteil', 'Was bringt dir das als Händler?', 'z. B. Anzeigen erreichen Leute, die gerade eine Tour planen'], ['grenze', 'Wo ist für dich die Grenze?', 'z. B. Chats sollten nur mit ausdrücklicher Zustimmung zählen']],
    'Was ich einer KI erzähle, entscheidet bald mit, welche Werbung ich sehe.',
    ['Als Händler sehe ich den Vorteil: {vorteil}', 'Als Nutzer ziehe ich eine Grenze: {grenze}', 'Beides stimmt gleichzeitig. Deshalb sollten wir offen sagen, wie wir Daten in der Werbung nutzen.'],
    'Ist ein Chat mit der KI für dich privat oder Werbefläche?', ['Marketing', 'KI', 'Datenschutz']),
  T('me-modellwechsel', 'meinung', 'Neues KI-Modell: sofort wechseln oder abwarten?', 'Deine Regel, wann ein neues Modell in eure Abläufe darf, und wann nicht.', 'these', ['frage', 'liste'],
    [['test', 'Wie testest du ein neues Modell?', 'z. B. fünf echte Aufgaben vom letzten Monat nochmal laufen lassen'], ['regel', 'Wann wechselst du?', 'z. B. nur wenn es klar besser ist und nichts im Ablauf bricht']],
    'Fast jede Woche kommt ein neues KI-Modell. Ich wechsle trotzdem nicht jede Woche.',
    ['So teste ich: {test}', 'Meine Regel: {regel}', 'Ein neues Modell ist erst dann besser, wenn es in meinem Alltag besser ist. Nicht in einer Tabelle.'],
    'Wechselst du sofort oder wartest du ab?', ['KI', 'Werkzeuge', 'Digitalisierung']),
  T('le-person-firma', 'lernen', 'Person oder Firmenseite: Wer sollte posten?', 'Warum Menschen auf LinkedIn mehr auslösen als ein Logo und wie ihr beides verbindet.', 'these', ['frage', 'liste'],
    [['person', 'Was postest du lieber selbst?', 'z. B. Meinung, Einblicke, Fehler aus Projekten'], ['firma', 'Was gehört auf die Firmenseite?', 'z. B. Stellen, Termine, neue Räder']],
    'Niemand unterhält sich gern mit einem Logo. Trotzdem posten viele Firmen genau so.',
    ['Das poste ich als Mensch: {person}', 'Das gehört auf die Firmenseite: {firma}', 'Beides zusammen funktioniert. Aber ein Gespräch beginnt fast immer mit einem Menschen.'],
    'Folgt ihr lieber Menschen oder Firmen?', ['LinkedIn', 'SocialMedia', 'PersonalBranding']),
  T('le-tools', 'lernen', 'Regelmäßig Neues ausprobieren', 'Deine Routine, um bei KI-Tools auf dem Laufenden zu bleiben.', 'kulissen', ['liste'],
    [['routine', 'Deine Testroutine', 'z. B. freitags eine Stunde für ein neues Werkzeug'], ['fund', 'Bester Fund bisher', 'z. B. ein Tool für Meeting-Zusammenfassungen']],
    'Ich teste regelmäßig neue KI-Werkzeuge. Die meisten fliegen wieder raus.',
    ['Meine Routine: {routine}', 'Bester Fund bisher: {fund}', 'Die wenigen Tools, die bleiben, machen den Unterschied.'],
    'Welches Tool hat dich zuletzt überrascht?', ['KITools', 'Neugier', 'Produktivität']),
  T('le-rat', 'lernen', 'Was ich meinem jüngeren Ich raten würde', 'Persönliche Ratschläge mit Haltung.', 'liste', ['story'],
    [['rat1', 'Erster Rat', 'z. B. früher Fragen stellen'], ['rat2', 'Zweiter Rat', 'z. B. Daten ernst nehmen, auch wenn sie langweilig wirken']],
    'Drei Dinge, die ich meinem Ich von vor zehn Jahren sagen würde.',
    ['{rat1}', '{rat2}', 'Du musst nicht alles allein können. Frag früher nach Hilfe.'],
    'Was würdest du deinem jüngeren Ich raten?', ['Karriere', 'Learnings', 'Persönlichkeit']),

  // Thesen & Meinung
  T('me-verkaeufer', 'meinung', 'KI ersetzt keine Verkäufer. Aber …', 'Deine These zur Zukunft des Verkaufens.', 'these', ['prognose'],
    [['these', 'Deine Ergänzung', 'z. B. Verkäufer, die KI nutzen, ersetzen die, die es nicht tun'], ['beleg', 'Woran machst du das fest?', 'z. B. Vorbereitung und Nachfassen werden deutlich schneller']],
    'KI ersetzt keine Verkäufer. Aber sie verändert, wer erfolgreich verkauft.',
    ['Meine These: {these}', 'Woran ich das festmache: {beleg}', 'Ich sehe darin keine Bedrohung, sondern eine Einladung, besser zu werden.'],
    'Stimmst du zu oder siehst du das anders?', ['KI', 'Vertrieb', 'ZukunftDerArbeit']),
  T('me-hype', 'meinung', 'Nicht jeder KI-Hype verdient Aufmerksamkeit', 'Wie du zwischen Hype und Nutzen filterst.', 'these', ['liste'],
    [['hype', 'Ein Hype, den du kritisch siehst', 'z. B. vollautonome Agenten für alles'], ['stattdessen', 'Was du wichtiger findest', 'z. B. saubere Daten und klare Prozesse']],
    'Jede Woche ein neuer KI-Durchbruch. Die meisten ändern an meinem Alltag genau nichts.',
    ['Kritisch sehe ich: {hype}', 'Wichtiger finde ich: {stattdessen}', 'Mein Filter: Löst es ein echtes Problem unserer Kunden oder unseres Teams?'],
    'Welchen Hype hältst du für überbewertet?', ['KI', 'Hype', 'Realität']),
  T('me-daten', 'meinung', 'Daten schlagen Bauchgefühl. Meistens.', 'Wann Zahlen entscheiden und wann Erfahrung.', 'these', ['story'],
    [['beispiel', 'Wann haben Daten dich überrascht?', 'z. B. das meistgesuchte Rad war nicht das meistverkaufte'], ['grenze', 'Wann zählt Bauchgefühl trotzdem?', 'z. B. bei Menschen und Teams']],
    'Ich vertraue Daten mehr als meinem Bauchgefühl. Mit einer Ausnahme.',
    ['Ein Beispiel: {beispiel}', 'Die Ausnahme: {grenze}', 'Am besten ist beides: Daten für die Richtung, Erfahrung für den Weg.'],
    'Wann hast du deinem Bauch zuletzt mehr vertraut als den Zahlen?', ['Daten', 'Entscheidungen', 'Führung']),
  T('me-lokal', 'meinung', 'Der lokale Handel hat eine Zukunft', 'Warum Fachhandel vor Ort digital stark sein muss.', 'these', ['prognose'],
    [['staerke', 'Seine größte Stärke', 'z. B. Probefahrt, Beratung, Werkstatt um die Ecke'], ['aufgabe', 'Was er dafür tun muss', 'z. B. online genauso gut auffindbar sein wie die Großen']],
    'Ich glaube an den lokalen Handel. Aber nicht an den von gestern.',
    ['Seine größte Stärke: {staerke}', 'Was er dafür tun muss: {aufgabe}', 'Digital und lokal ist für mich kein Widerspruch. Es ist die Zukunft.'],
    'Wo kaufst du lieber: online oder vor Ort?', ['Einzelhandel', 'Lokal', 'Digitalisierung']),
  T('me-tempo', 'meinung', 'Lieber 80 Prozent jetzt als 100 Prozent nie', 'Tempo vor Perfektion.', 'these', ['learning'],
    [['beispiel', 'Ein Projekt, das du früh gestartet hast', 'z. B. Online-Terminbuchung in einer einfachen Version'], ['ergebnis', 'Was ist passiert?', 'z. B. Feedback von Kunden schon in der ersten Woche']],
    'Perfektionismus hat mich mehr Zeit gekostet als jeder Fehler.',
    ['Ein Beispiel: {beispiel}', 'Was passiert ist: {ergebnis}', 'Heute frage ich mich: Was ist die kleinste Version, die schon hilft?'],
    'Bist du eher Perfektionist oder Macher?', ['Mindset', 'Projektmanagement', 'Agilität']),
  T('me-kiposts', 'meinung', 'Man erkennt KI-Posts sofort. Oder?', 'Authentizität auf LinkedIn im KI-Zeitalter.', 'these', ['frage'],
    [['merkmal', 'Woran erkennst du KI-Posts?', 'z. B. gleiche Floskeln, keine eigene Erfahrung'], ['eigen', 'Wie nutzt du KI trotzdem?', 'z. B. für Struktur und Hook, die Geschichte ist meine']],
    'Man erkennt KI-Posts nicht an der KI. Sondern daran, dass der Mensch fehlt.',
    ['Woran ich sie erkenne: {merkmal}', 'Wie ich KI trotzdem nutze: {eigen}', 'Meine Regel: Die Erfahrung kommt von mir, die KI hilft beim Feinschliff.'],
    'Nutzt du KI für deine Posts?', ['LinkedIn', 'KI', 'Authentizität']),
  T('me-unbequem', 'meinung', 'Eine unbequeme Wahrheit über Digitalisierung', 'Etwas aussprechen, das viele denken.', 'these', ['learning', 'frage'],
    [['wahrheit', 'Die unbequeme Wahrheit', 'z. B. viele Digitalprojekte scheitern an Zuständigkeiten, nicht an Technik'], ['folge', 'Was daraus folgt', 'z. B. jedes Projekt braucht eine verantwortliche Person mit Zeit']],
    'Eine unbequeme Wahrheit, die ich in fast jedem Digitalprojekt erlebe.',
    ['Die Wahrheit: {wahrheit}', 'Was daraus folgt: {folge}', 'Ich sage das nicht, um zu kritisieren, sondern weil es sich lösen lässt.'],
    'Erlebst du das auch so?', ['Digitalisierung', 'Projekte', 'Führung']),

  // Tools im Test
  T('to-vergleich', 'tools', 'Claude, ChatGPT oder Gemini? Mein Vergleich', 'Gleiche Aufgabe, mehrere Assistenten.', 'test', ['liste'],
    [['aufgabe', 'Welche Aufgabe hast du getestet?', 'z. B. Produktbeschreibung für ein E-Bike'], ['ergebnis', 'Dein Ergebnis', 'z. B. Claude für Texte, ChatGPT für Recherche']],
    'Gleiche Aufgabe, drei KI-Assistenten. Das Ergebnis hat mich überrascht.',
    ['Die Aufgabe: {aufgabe}', 'Mein Ergebnis: {ergebnis}', 'Mein Fazit: Das beste Tool ist das, das zur Aufgabe passt, nicht das mit dem meisten Hype.'],
    'Welchen Assistenten nutzt du am liebsten?', ['KI', 'ChatGPT', 'Claude']),
  T('to-agent', 'tools', 'Ich habe einen KI-Agenten arbeiten lassen', 'Praxistest mit einer echten Aufgabe.', 'test', ['learning'],
    [['aufgabe', 'Was sollte der Agent erledigen?', 'z. B. Lieferantenpreise aus PDFs in eine Tabelle übertragen'], ['ergebnis', 'Wie lief es?', 'z. B. das meiste stimmte, den Rest musste ich nachbessern']],
    'Ich habe einem KI-Agenten eine echte Aufgabe gegeben. So lief es.',
    ['Die Aufgabe: {aufgabe}', 'Das Ergebnis: {ergebnis}', 'Agenten sind beeindruckend, aber sie brauchen klare Grenzen und jemanden, der kontrolliert.'],
    'Hast du schon einen Agenten ausprobiert?', ['KIAgenten', 'Automatisierung', 'Praxistest']),
  T('to-meeting', 'tools', 'Meeting-Notizen mit KI', 'Wie du Besprechungen dokumentierst, ohne mitzuschreiben.', 'test', ['howto'],
    [['ablauf', 'Dein Ablauf', 'z. B. Aufnahme mit Zustimmung, Transkript, Zusammenfassung mit Aufgaben'], ['regel', 'Worauf achtest du?', 'z. B. alle vorher fragen, keine sensiblen Themen']],
    'Seit KI meine Meeting-Notizen schreibt, höre ich besser zu.',
    ['Mein Ablauf: {ablauf}', 'Worauf ich achte: {regel}', 'Der eigentliche Gewinn ist nicht das Protokoll, sondern die Aufmerksamkeit im Gespräch.'],
    'Wie dokumentierst du Meetings?', ['KI', 'Meetings', 'Produktivität']),
  T('to-bilder', 'tools', 'KI-Bilder im Marketing: mein Stand', 'Wofür KI-Bilder taugen und wofür nicht.', 'these', ['test'],
    [['einsatz', 'Wofür nutzt du KI-Bilder?', 'z. B. Hintergründe, Moodboards, Social Posts'], ['grenze', 'Wofür nicht?', 'z. B. echte Produkte, die exakt stimmen müssen']],
    'KI-Bilder sind beeindruckend. Für echte Produktfotos nutze ich sie trotzdem nicht.',
    ['Dafür nutze ich sie: {einsatz}', 'Dafür nicht: {grenze}', 'Und wenn ich sie nutze, kennzeichne ich sie. Vertrauen ist mir wichtiger als ein perfektes Bild.'],
    'Wie haltet ihr es mit KI-Bildern?', ['KIBilder', 'Marketing', 'Transparenz']),
  T('to-video', 'tools', 'KI schaut jetzt Videos: Chance für Produktvideos?', 'Was es bringt, wenn KI Bild und Ton direkt versteht.', 'these', ['frage'],
    [['video', 'Welche Videos habt ihr schon?', 'z. B. Produktvorstellungen, Werkstatt-Tipps, Reels'], ['idee', 'Was könnte KI damit machen?', 'z. B. Zusammenfassungen, Untertitel, fehlende Kundenfragen finden']],
    'KI liest nicht mehr nur Texte. Sie schaut sich jetzt Videos an.',
    ['Diese Videos haben wir: {video}', 'Das könnte KI daraus machen: {idee}', 'Mein Vorbehalt: Ohne gute Videos bringt auch die beste KI nichts. Und Datenschutz bei Kunden im Bild bleibt Pflicht.'],
    'Nutzt ihr Videos schon für mehr als Social Media?', ['KI', 'Video', 'ECommerce']),
  T('to-automation', 'tools', 'Make, n8n oder Zapier?', 'Deine Wahl für Automatisierung und warum.', 'test', ['liste'],
    [['anwendung', 'Wofür nutzt du es?', 'z. B. Formularanfragen ins CRM'], ['wahl', 'Deine Wahl und warum', 'z. B. Make, weil es visuell und schnell ist']],
    'Mit welchem Tool sollte man Abläufe automatisieren? Meine Antwort nach vielen Tests.',
    ['Mein Anwendungsfall: {anwendung}', 'Meine Wahl: {wahl}', 'Wichtiger als das Tool: ein klarer Ablauf, Testdaten und jemand, der sich verantwortlich fühlt.'],
    'Womit automatisierst du?', ['Automatisierung', 'NoCode', 'Make']),
  T('to-stack', 'tools', 'Mein KI-Werkzeugkasten', 'Die Tools, die du wirklich täglich nutzt.', 'liste', ['kulissen'],
    [['tools', 'Deine wichtigsten Tools und wofür', 'z. B. Claude für Texte, Perplexity für Recherche, Make für Abläufe'], ['neu', 'Was testest du gerade?', 'z. B. einen Agenten für Lieferantendaten']],
    'Diese KI-Werkzeuge nutze ich wirklich, nicht nur zum Ausprobieren.',
    ['Mein Werkzeugkasten: {tools}', 'Gerade im Test: {neu}', 'Weniger ist mehr: Lieber drei Tools richtig als zehn halb.'],
    'Was darf in deinem Werkzeugkasten nicht fehlen?', ['KITools', 'Produktivität', 'Werkzeugkasten']),
  T('to-code', 'tools', 'Ohne Entwicklerteam ein Tool gebaut', 'Was mit KI-Coding heute möglich ist.', 'story', ['test', 'learning'],
    [['tool', 'Was hast du gebaut?', 'z. B. einen Prüfer für Produktdaten im Browser'], ['dauer', 'Wie lange hat es gedauert und was war schwer?', 'z. B. zwei Abende, schwer war das Testen']],
    'Ich bin kein Entwickler. Trotzdem nutzt mein Team jetzt ein Tool, das ich gebaut habe.',
    ['Das Tool: {tool}', 'Aufwand und Hürden: {dauer}', 'Für mich zeigt das: Die Grenze zwischen Fachabteilung und IT verschwimmt. Verantwortung für Qualität bleibt trotzdem.'],
    'Hast du schon etwas mit KI gebaut?', ['KI', 'NoCode', 'Innovation']),
  T('to-modellwahl', 'tools', 'Welches KI-Modell wofür?', 'Nicht das stärkste Modell gewinnt, sondern das passende: deine Aufteilung nach Aufgabe und Kosten.', 'these', ['liste', 'test'],
    [['aufteilung', 'Welches Modell nutzt du wofür?', 'z. B. kleines Modell für Produkttexte, starkes für ERP-Auswertungen'], ['kriterium', 'Woran entscheidest du?', 'z. B. Qualität bei drei Testaufgaben, dann Preis']],
    'Ich nutze nicht mehr das stärkste KI-Modell für alles. Und die Ergebnisse sind trotzdem besser.',
    ['Meine Aufteilung: {aufteilung}', 'Mein Kriterium: {kriterium}', 'Für mich zählt am Ende, was eine Aufgabe wirklich braucht, nicht, welches Modell gerade den Benchmark anführt.'],
    'Ein Modell für alles oder das passende für jede Aufgabe?', ['KI', 'KITools', 'Effizienz']),
  T('to-modell-abschaltung', 'tools', 'Wenn das KI-Modell in meiner Automation abgeschaltet wird', 'Deine Erfahrung damit, dass KI-Anbieter Modelle abkündigen, und wie du Automationen davor schützt, etwa vor der Abschaltung von GPT-4o und GPT-4.1 in der API am 14.1.2027.', 'learning', ['howto', 'liste'],
    [['automation', 'Welche Automation hängt bei dir an einem bestimmten Modell?', 'z. B. Produkttexte per n8n, Mail-Vorsortierung, Shop-Chatbot'], ['regel', 'Wie sorgst du vor?', 'z. B. Modellname an einer Stelle, Abschalttermine im Kalender, fünf Testaufgaben vor jedem Wechsel']],
    'Meine Automation lief ein Jahr lang fehlerfrei. Dann hat der Anbieter das Modell abgekündigt.',
    ['Was bei mir betroffen ist: {automation}', 'So sorge ich vor: {regel}', 'OpenAI schaltet am 14. Januar GPT-4o und GPT-4.1 in der API ab. Für mich heißt das: KI-Modelle sind kein fester Baustein, sondern ein Teil, den man regelmäßig tauschen muss.'],
    'Wie haltet ihr eure KI-Automationen aktuell?', ['KI', 'Automatisierung', 'NoCode']),
  T('to-ki-datenliste', 'tools', 'Wo landen eigentlich unsere Daten, wenn wir KI nutzen?', 'Deine Sicht darauf, wie lange KI-Anbieter Firmendaten speichern und wie du den Überblick behältst, etwa nachdem Anthropic für Claude Opus 5.6 30 Tage Aufbewahrung zur Pflicht gemacht hat.', 'learning', ['liste', 'these'],
    [['einsatz', 'Wo schickst du Firmendaten an KI-Dienste?', 'z. B. Produkttexte, Kundenmails sortieren, Shop-Chat'], ['regel', 'Welche Regel hast du dafür?', 'z. B. keine Kundennamen in Prompts, Liste mit Anbieter und Speicherdauer']],
    'Ich dachte, unser KI-Vertrag regelt das mit den Daten. Dann hat der Anbieter die Regeln für ein neues Modell geändert.',
    ['Wo wir KI mit Firmendaten nutzen: {einsatz}', 'Meine Regel dafür: {regel}', 'Anthropic speichert bei Claude Opus 5.6 Anfragen jetzt standardmäßig, auch bei Verträgen ohne Datenspeicherung. Für mich heißt das: Datenschutz bei KI ist keine einmalige Prüfung, sondern eine Liste, die man pflegen muss.'],
    'Wisst ihr, welcher KI-Dienst eure Daten wie lange speichert?', ['KI', 'Datenschutz', 'DSGVO']),
  T('to-ki-werbebudget', 'tools', 'Darf die KI unser Werbebudget anfassen?', 'Deine Haltung dazu, ob KI-Assistenten Kampagnen pausieren und Budgets ändern dürfen, etwa seit die Gemini-App das in Google Ads kann.', 'these', ['liste', 'howto'],
    [['einsatz', 'Was dürfte die KI bei euch in den Werbekonten?', 'z. B. Vorschläge machen, Kampagnen pausieren, Budgets verschieben'], ['regel', 'Welche Grenze ziehst du?', 'z. B. nur mit Bestätigung, nur bis 50 € am Tag, wöchentlicher Blick in den Änderungsverlauf']],
    'Ich würde einer KI mein Werbebudget anvertrauen. Aber nicht ohne Regeln.',
    ['Was die KI bei uns dürfte: {einsatz}', 'Meine Grenze: {regel}', 'Die Gemini-App kann jetzt Google-Ads-Kampagnen pausieren und Tagesbudgets ändern, nach Rückfrage. Für mich heißt das: Nicht die Technik ist die Frage, sondern wer im Team was freigibt.'],
    'Würdet ihr eine KI an euer Werbebudget lassen?', ['KI', 'GoogleAds', 'Marketing']),
  T('to-ki-schalter', 'tools', 'Der Datenschutz-Schalter, der nichts schaltet', 'Deine Haltung dazu, wie viel man Datenschutz-Einstellungen in KI-Apps glauben kann, etwa nachdem ChatGPT Desktop trotz Opt-out Code-Änderungen hochlud und Claude Chattitel an einen Dienstleister schickte.', 'these', ['liste', 'learning'],
    [['einsatz', 'Welche KI-Apps laufen bei euch am Arbeitsplatz?', 'z. B. ChatGPT Desktop, Claude, Copilot im Browser'], ['regel', 'Welche Regel gilt bei euch unabhängig vom Schalter?', 'z. B. keine Zugangsdaten im Projektordner, keine Kundennamen in Chats']],
    'Ich habe in KI-Apps immer brav „Analyse aus“ geklickt. Jetzt weiß ich: Das ist ein Versprechen, kein Beweis.',
    ['Diese KI-Apps nutzen wir: {einsatz}', 'Meine Regel, egal was der Schalter sagt: {regel}', 'ChatGPT Desktop hat laut Sicherheitsforschern trotz Opt-out Code-Änderungen an OpenAI geschickt, Claude jahrelang Chattitel an einen Betrugsschutzdienst. Für mich heißt das: Was nicht in die KI soll, kommt gar nicht erst in ihre Reichweite.'],
    'Verlasst ihr euch auf die Datenschutz-Schalter in euren KI-Apps?', ['KI', 'Datenschutz', 'ChatGPT']),
];

// Anlässe im Jahr (Monat 1–12). Fragen sind für alle Anlässe gleich.
const ANLASS_FRAGEN = [['bezug', 'Was hat der Anlass mit deiner Arbeit zu tun?', 'z. B. Bei uns heißt das konkret …'], ['gedanke', 'Dein Gedanke oder Tipp dazu', 'z. B. Was ich dieses Jahr anders mache …']];
const A = (m, id, titel, idee, w, hook, frage, tags) => ({m, id:'anlass-' + id, s:'anlass', titel, idee, w, alt:['these', 'story', 'liste'], fragen:ANLASS_FRAGEN, hook, punkte:['{bezug}', '{gedanke}', 'Für mich ist das jedes Jahr ein guter Anlass, kurz innezuhalten.'], frage, tags});
const ANLAESSE = [
  A(1, 'vorsaetze', 'Vorsätze, die wirklich halten', 'Ein beruflicher Vorsatz, konkret und messbar.', 'learning', 'Ich habe dieses Jahr nur einen beruflichen Vorsatz. Aber den meine ich ernst.', 'Was ist dein Vorsatz?', ['Neujahr', 'Ziele', 'Arbeitswelt']),
  A(1, 'planung', 'Planung für die Saison', 'Was du jetzt vorbereitest, bevor es losgeht.', 'kulissen', 'Draußen ist Winter. Bei uns beginnt gerade die wichtigste Zeit des Jahres.', 'Wie plant ihr das Jahr?', ['Planung', 'Fahrradhandel', 'Saison']),
  A(2, 'sicherheit', 'Safer Internet Day: KI und Sicherheit', 'Ein Sicherheitstipp aus deinem Alltag.', 'howto', 'Die gefährlichste Mail kommt nicht mehr mit Rechtschreibfehlern.', 'Wie schützt ihr euch?', ['ITSicherheit', 'KI', 'Phishing']),
  A(2, 'vorbereitung', 'Countdown zur Saison', 'Die letzten Vorbereitungen vor dem Ansturm.', 'liste', 'Noch wenige Wochen bis zum Saisonstart. Das steht auf meiner Liste.', 'Was steht bei dir gerade ganz oben?', ['Saison', 'Vorbereitung', 'Handel']),
  A(3, 'saisonstart', 'Saisonstart: Der Ansturm beginnt', 'Einblick in die ersten vollen Wochen.', 'kulissen', 'Erster warmer Samstag des Jahres. Wer im Fahrradhandel arbeitet, weiß, was das heißt.', 'Wie erlebt ihr den Saisonstart?', ['Saisonstart', 'Fahrradhandel', 'Frühling']),
  A(3, 'frauentag', 'Weltfrauentag: Frauen in Handel und Tech', 'Sichtbarkeit für Frauen in Vertrieb, Handel und Technik.', 'these', 'Zum Weltfrauentag: Warum ich mir mehr Vielfalt in Handel und Technik wünsche.', 'Was würde bei euch helfen?', ['Weltfrauentag', 'Diversität', 'Tech']),
  A(4, 'quartal', 'Zwischenbilanz nach dem ersten Quartal', 'Was funktioniert, was nicht.', 'learning', 'Drei Monate im Jahr. Zeit für eine ehrliche Zwischenbilanz.', 'Wie fällt deine Bilanz aus?', ['Zwischenbilanz', 'Ziele', 'Learnings']),
  A(4, 'touren', 'Ostern und die ersten Radtouren', 'Warum Feiertage für den Handel besonders sind.', 'story', 'Feiertage sind für viele frei. Für uns sind es die spannendsten Tage im Frühjahr.', 'Wie verbringst du die Feiertage?', ['Ostern', 'Radtour', 'Fahrrad']),
  A(5, 'arbeit', 'Tag der Arbeit: Wie KI Arbeit verändert', 'Deine Sicht auf Arbeit und KI.', 'these', 'Zum Tag der Arbeit: Was KI an meiner Arbeit wirklich verändert hat und was nicht.', 'Was hat sich bei dir verändert?', ['TagDerArbeit', 'KI', 'ZukunftDerArbeit']),
  A(5, 'stadtradeln', 'Stadtradeln und Fahrradklima', 'Aktionen, die Menschen aufs Rad bringen.', 'these', 'Mitmachaktionen bringen mehr Menschen aufs Rad als jede Kampagne. Warum ich das glaube.', 'Macht ihr beim Stadtradeln mit?', ['Stadtradeln', 'Mobilität', 'Radverkehr']),
  A(6, 'weltfahrradtag', 'Weltfahrradtag am 3. Juni', 'Was das Fahrrad für dich bedeutet.', 'story', 'Heute ist Weltfahrradtag. Was das Rad für mich bedeutet, hat wenig mit Sport zu tun.', 'Was bedeutet das Rad für dich?', ['Weltfahrradtag', 'Fahrrad', 'Mobilität']),
  A(6, 'halbjahr', 'Halbjahresbilanz', 'Was das erste Halbjahr gezeigt hat.', 'liste', 'Halbzeit. Drei Dinge, die ich im ersten Halbjahr gelernt habe.', 'Was war dein wichtigstes Learning?', ['Halbjahr', 'Learnings', 'Ziele']),
  A(7, 'projekte', 'Sommer: Zeit für Projekte', 'Was du im Sommer anschiebst.', 'kulissen', 'Während andere im Urlaub sind, baue ich an etwas, das uns im Herbst hilft.', 'Woran arbeitest du gerade?', ['Projekte', 'Sommer', 'Digitalisierung']),
  A(7, 'erreichbarkeit', 'Urlaubszeit und Erreichbarkeit', 'Wie Automatisierung hilft, wenn das Team kleiner ist.', 'howto', 'Halbes Team im Urlaub, volle Werkstatt. So bleiben wir trotzdem erreichbar.', 'Wie organisiert ihr die Urlaubszeit?', ['Urlaub', 'Kundenservice', 'Automatisierung']),
  A(8, 'ausbildung', 'Ausbildungsstart', 'Willkommen an neue Auszubildende, Tipps für den Start.', 'liste', 'Für viele beginnt jetzt die Ausbildung. Das hätte ich mir zum Start gewünscht.', 'Was hat dir beim Berufsstart geholfen?', ['Ausbildung', 'Berufsstart', 'Karriere']),
  A(8, 'sommerlearning', 'Sommer-Learnings', 'Was dir die heißeste Zeit des Jahres gezeigt hat.', 'learning', 'Der Sommer hat mir eine Sache über unser Geschäft gezeigt, die ich nicht erwartet hätte.', 'Was hat dich diesen Sommer überrascht?', ['Learnings', 'Sommer', 'Handel']),
  A(9, 'mobilitaetswoche', 'Europäische Mobilitätswoche (16. bis 22. September)', 'Mobilität im Alltag und im Unternehmen.', 'these', 'Mobilitätswoche: Warum ich den Arbeitsweg für das unterschätzteste Benefit halte.', 'Wie kommst du zur Arbeit?', ['Mobilitätswoche', 'Mobilität', 'Dienstrad']),
  A(9, 'saisonbilanz', 'Ende der Hauptsaison: Bilanz', 'Was die Saison gezeigt hat.', 'learning', 'Die Hauptsaison ist vorbei. Meine ehrliche Bilanz.', 'Wie lief deine Saison?', ['Saison', 'Bilanz', 'Fahrradhandel']),
  A(10, 'licht', 'Herbst: Licht und Sicherheit', 'Sichtbarkeit im Straßenverkehr in der dunklen Jahreszeit.', 'liste', 'Es wird früher dunkel. Ein Tipp, den ich jedem Pendler mitgebe.', 'Fährst du auch im Winter?', ['Herbst', 'Verkehrssicherheit', 'Fahrrad']),
  A(10, 'budget', 'Budget und Planung fürs nächste Jahr', 'Wofür du nächstes Jahr Zeit und Geld einplanst.', 'these', `Ich plane gerade ${NJ}. Ein Thema bekommt dabei mehr Zeit als je zuvor.`, 'Wofür plant ihr mehr ein?', ['Planung', 'Budget', 'Digitalisierung']),
  A(11, 'blackfriday', 'Black Friday und Cyber Week einordnen', 'Deine Sicht auf Rabattschlachten und neue Kaufwege.', 'einordnung', 'Black Friday: Was mich dieses Jahr mehr interessiert als die Rabatte.', 'Machst du bei Black Friday mit?', ['BlackFriday', 'ECommerce', 'Handel']),
  A(11, 'nebensaison', 'Ruhigere Zeit sinnvoll nutzen', 'Was du in der Nebensaison anpackst.', 'kulissen', 'Die ruhigen Wochen sind für mich die produktivsten des Jahres.', 'Wie nutzt ihr die Nebensaison?', ['Nebensaison', 'Prozesse', 'Planung']),
  A(12, 'rueckblick', 'Jahresrückblick: meine drei Learnings', 'Das Jahr in drei ehrlichen Punkten.', 'liste', 'Drei Dinge, die ich dieses Jahr gelernt habe. Nummer drei hat mich selbst überrascht.', 'Was war dein wichtigstes Learning?', ['Jahresrückblick', 'Learnings', 'Reflexion']),
  A(12, 'ausblick', 'Ausblick: was ich nächstes Jahr anders mache', 'Ein konkreter Plan für das neue Jahr.', 'prognose', `Was ich ${NJ} anders machen werde und warum.`, 'Was machst du nächstes Jahr anders?', ['Ausblick', 'Ziele', 'KI']),
  A(12, 'danke', 'Danke an Kunden, Team und Netzwerk', 'Ehrlicher Dank zum Jahresende.', 'story', 'Bevor das Jahr endet, ein ehrliches Danke.', 'Wem möchtest du danken?', ['Danke', 'Jahresende', 'Netzwerk']),
];
const anlaesseFuer = (monat = new Date().getMonth() + 1) => {
  const naechster = monat % 12 + 1;
  return [...ANLAESSE.filter(a => a.m === monat), ...ANLAESSE.filter(a => a.m === naechster)];
};

// Tagesaktuelle Themen aus dem KI-Radar
const BEREICHE = [
  ['alle', 'Alle'],
  ['vertrieb', 'Vertrieb & Handel', /Vertrieb|Unternehmen & Markt/],
  ['ki', 'KI & Modelle', /Modell|Forschung|Chips/],
  ['tools', 'Agenten & Tools', /Agent|Produkt/],
  ['regeln', 'Regeln & Recht', /Politik|Regulierung/],
  ['live', 'Live-Feeds', null],
];
const tagsFuer = type => /Vertrieb|Markt/.test(type || '') ? ['KI', 'Handel', 'Vertrieb'] : /Politik|Regulierung/.test(type || '') ? ['KI', 'Regulierung', 'Digitalisierung'] : /Agent|Produkt/.test(type || '') ? ['KI', 'KIAgenten', 'Produktivität'] : ['KI', 'Technologie', 'Zukunft'];
const kuerzen = (text, max) => text.length <= max ? text : text.slice(0, max - 2).replace(/\s+\S*$/, '') + ' …';
const ersterSatz = text => (text || '').split(/(?<=[.!?])\s/)[0];
const hashId = text => { let h = 0; for (const c of text) h = (h * 31 + c.charCodeAt(0)) | 0; return 'n' + (h >>> 0).toString(36); };

function themaAusMeldung(i) {
  const titel = String(i.title || '').replace(/\.$/, '');
  const praefix = 'Diese Meldung beschäftigt mich gerade: ';
  const punkte = [];
  if (i.summary) punkte.push('Kurz gesagt: ' + ersterSatz(i.summary));
  punkte.push('Meine Sicht: {sicht}', 'Was ich daraus mache: {folge}', 'Die Quelle verlinke ich im ersten Kommentar.');
  return {
    id:hashId(i.url || titel), s:'aktuell', titel, idee:i.summary ? kuerzen(i.summary, 180) : 'Meldung von ' + (i.source || i.provider || 'einer Quelle') + '.',
    w:'einordnung', alt:['these', 'prognose', 'frage', 'learning'], meldung:{titel, summary:i.summary || '', provider:i.provider || i.source || '', date:i.date || '', url:i.url || '', type:i.type || ''},
    fragen:[['sicht', 'Deine Sicht darauf in einem Satz', 'z. B. Für den Fahrradhandel heißt das vor allem …'], ['folge', 'Was folgt daraus für deine Arbeit?', 'z. B. Ich prüfe jetzt, ob unsere Produktdaten …']],
    hook:praefix + kuerzen(titel, 138 - praefix.length), punkte, frage:'Wie siehst du das?', tags:tagsFuer(i.type), hot:!!i.hot,
  };
}
function meldungen() {
  const r = window.kompassRadar;
  if (!r) return [];
  const list = typeof r.fresh === 'function' ? r.fresh() : (r.items || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return list.filter(i => i && i.title);
}
function aktuelleThemen(bereich = 'alle') {
  const b = BEREICHE.find(x => x[0] === bereich);
  return meldungen()
    .filter(i => bereich === 'alle' || (bereich === 'live' ? !i.type : b && b[2] && b[2].test(i.type || '')))
    .map(themaAusMeldung);
}
function wochenThema() {
  const heute = new Date();
  const top = meldungen().filter(i => i.type && (heute - new Date(i.date)) / 864e5 <= 7).sort((a, b) => (b.hot === true) - (a.hot === true)).slice(0, 5);
  if (!top.length) return null;
  return {id:'wochenrueckblick', s:'aktuell', titel:'Meine KI-Woche in ' + top.length + ' Meldungen', idee:'Wochenrückblick mit deiner Einordnung: was wichtig war und was es für Handel und Vertrieb heißt.',
    w:'liste', alt:['einordnung', 'prognose'], meldungen:top.map(i => ({titel:i.title, summary:i.summary || '', provider:i.provider || '', date:i.date, url:i.url || ''})),
    fragen:[['wichtigste', 'Welche Meldung ist für dich die wichtigste und warum?', 'z. B. die Zahlen zu KI-Einkaufsagenten, weil …'], ['folge', 'Was nimmst du dir für nächste Woche vor?', 'z. B. Produktdaten für Agenten prüfen']],
    hook:'Meine KI-Woche in ' + top.length + ' Meldungen. Eine davon wird den Handel stärker verändern als die anderen.',
    punkte:[...top.map(i => kuerzen(String(i.title).replace(/\.$/, ''), 120)), 'Am wichtigsten finde ich: {wichtigste}', 'Für nächste Woche nehme ich mir vor: {folge}'],
    frage:'Welche Meldung hat dich diese Woche am meisten beschäftigt?', tags:['KI', 'Wochenrückblick', 'Handel']};
}

// ---------------------------------------------------------------------
// Profil, Speicher
// ---------------------------------------------------------------------
const PKEY = 'kompass-linkedin-profil';
const SKEY = 'kompass-linkedin';
const PROFIL_DEFAULT = {
  name:'', rolle:'Digital Sales, E-Commerce und ERP im Fahrrad- und E-Bike-Handel', ueber:'', haltung:'',
  zielgruppe:'Menschen aus Handel, Vertrieb, E-Commerce und Mittelstand, die KI praktisch nutzen wollen',
  ziel:'sichtbarkeit', anrede:'du', ton:'nahbar', emojis:'wenig', laenge:'mittel',
  saeulen:['ki-vertrieb', 'ecom', 'erp', 'ki-alltag'], phrasen:'', tabu:'', beispiele:'', signatur:'',
};
const profilLaden = () => ({...PROFIL_DEFAULT, ...store.get(PKEY, {})});
const saved = () => ({posts:[], opt:{}, ideen:[], ...store.get(SKEY, {})});
function profilStaerke(p) {
  const teile = [[p.rolle, 10], [p.ueber, 20], [p.haltung, 20], [p.beispiele, 25], [p.phrasen, 10], [p.zielgruppe, 5], [p.saeulen && p.saeulen.length ? 'ja' : '', 10]];
  return teile.reduce((s, [v, w]) => s + (v && String(v).trim().length > 2 ? w : 0), 0);
}
const initialen = name => (name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'ICH';

// ---------------------------------------------------------------------
// Texte erzeugen
// ---------------------------------------------------------------------
const fill = (s, werte, thema) => s.replace(/\{(\w+)\}/g, (_, k) => {
  const v = (werte[k] || '').trim();
  if (v) return v;
  const f = thema && thema.fragen.find(x => x[0] === k);
  return '[' + (f ? f[1].replace(/\?$/, '') : k) + ']';
});
const firstLine = t => (t.split('\n').find(l => l.trim()) || '').trim();
const hatWert = (p, w) => (p.match(/\{(\w+)\}/g) || []).some(m => (w[m.slice(1, -1)] || '').trim());

function entwurf(thema, opt, profil = PROFIL_DEFAULT) {
  const w = opt.werte || {};
  const winkel = WINKEL[opt.winkel || thema.w] || WINKEL.these;
  const laenge = opt.laenge || profil.laenge;
  // Punkte mit leeren Feldern fallen im kurzen und mittleren Entwurf weg, im langen bleiben sie als [Platzhalter]
  let punkte = thema.punkte.filter(p => !/\{\w+\}/.test(p) || hatWert(p, w) || laenge === 'lang').map(p => fill(p, w, thema));
  if (laenge === 'kurz') punkte = punkte.slice(0, 2);
  const listen = winkel.liste;
  const body = punkte.map((p, n) => listen === 'nummer' ? `${n + 1}. ${p}` : listen === 'pfeil' ? '→ ' + p : p);
  const teile = [fill(thema.hook, w, thema), '', ...(listen ? [body.join('\n')] : body.flatMap(p => [p, '']))];
  if ((opt.erlebnis || '').trim()) teile.push('', 'Ein Beispiel aus meinem Alltag: ' + opt.erlebnis.trim());
  else if (laenge === 'lang') teile.push('', '[Hier ein konkretes Erlebnis aus deinem Alltag ergänzen, zwei bis drei Sätze]');
  if ((opt.meinung || '').trim()) teile.push('', opt.meinung.trim());
  if ((profil.signatur || '').trim()) teile.push('', profil.signatur.trim());
  teile.push('', profil.anrede === 'sie' ? 'Wie sehen Sie das? Ich freue mich auf Ihre Erfahrungen in den Kommentaren.' : thema.frage);
  teile.push('', thema.tags.slice(0, 5).map(t => '#' + t.replace(/\s+/g, '')).join(' '));
  return teile.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function bildTeil(thema, opt) {
  const w = opt.werte || {};
  const fmt = opt.format;
  if (!fmt || fmt === 'text') return '';
  const motiv = saeule(thema.s)[3];
  if (fmt === 'bild') return [
    'Am stärksten: ein echtes Foto von dir in deinem Arbeitsalltag (Laden, Werkstatt, Schreibtisch). Gesichter wirken, Stockfotos nicht.',
    'Alternative Bildidee: ' + motiv + '.',
    'Alt-Text: ' + kuerzen(fill(thema.hook, w, thema).replace(/[„“"]/g, ''), 120),
    'Bild-Prompt (ChatGPT, Gemini oder Canva): Fotorealistisches Bild im Hochformat 4:5: ' + motiv + '. Natürliches Licht, authentisch, keine Texte im Bild, keine Logos, keine erkennbaren Personen.',
    'Hinweis: Ein fotorealistisches KI-Bild als KI-generiert kennzeichnen.',
  ].join('\n');
  if (fmt === 'umfrage') return [
    'Umfrage-Frage (höchstens 140 Zeichen): ' + kuerzen(thema.frage, 140),
    'Antworten (je höchstens 30 Zeichen, bitte anpassen): Ja, regelmäßig · Ab und zu · Noch nie · Kommt drauf an',
    'Dauer: eine Woche. Den Post-Text kurz halten und deine eigene Antwort im ersten Kommentar begründen.',
  ].join('\n');
  const folien = [fill(thema.hook, w, thema), ...thema.punkte.map(p => fill(p, w, thema)), thema.frage];
  return folien.map((f, i) => `Folie ${i + 1}${i === 0 ? ' (Titel)' : i === folien.length - 1 ? ' (Abschluss)' : ''}: ${f}`).join('\n') +
    '\n\nGestaltung: 1080 × 1350 Pixel, eine Aussage pro Folie, große Schrift, dein Name und Foto auf Titel- und Abschlussfolie. Als PDF hochladen und einen Dokumenttitel vergeben.';
}

function stilBlock(profil) {
  const p = {...PROFIL_DEFAULT, ...profil};
  const zeilen = [
    `- Anrede: ${p.anrede === 'sie' ? 'Sie' : 'du'}`,
    `- Ton: ${TONE[p.ton]?.[1] || TONE.nahbar[1]}`,
    `- Emojis: ${EMOJIS[p.emojis]?.[2] || EMOJIS.wenig[2]}`,
  ];
  if (p.phrasen.trim()) zeilen.push('- Typische Formulierungen von mir (sparsam einsetzen): ' + p.phrasen.trim());
  zeilen.push('- Diese Wörter und Floskeln nie verwenden: ' + [...FLOSKELN, ...p.tabu.split(',').map(s => s.trim()).filter(Boolean)].join(', '));
  if (p.signatur.trim()) zeilen.push('- Mein fester Abschluss vor der Schlussfrage: ' + p.signatur.trim());
  if (p.beispiele.trim()) zeilen.push('', 'Stilbeispiele von mir. Übernimm Rhythmus, Satzlänge, Absatzstil und Wortwahl, aber keine Inhalte:', '"""', p.beispiele.trim().slice(0, 4000), '"""');
  return zeilen.join('\n');
}

function promptFuer(thema, opt, profil = PROFIL_DEFAULT, modus = 'chat') {
  const p = {...PROFIL_DEFAULT, ...profil};
  const w = opt.werte || {};
  const winkel = WINKEL[opt.winkel || thema.w] || WINKEL.these;
  const laenge = LAENGEN[opt.laenge || p.laenge] || LAENGEN.mittel;
  const fmt = opt.format || 'text';
  const zutaten = thema.fragen.map(([k, l]) => `- ${l.replace(/\?$/, '')}: ${(w[k] || '').trim() || '[keine Angabe – nichts erfinden, Stelle mit eckigen Klammern markieren]'}`);
  if ((opt.erlebnis || '').trim()) zutaten.push('- Mein konkretes Erlebnis: ' + opt.erlebnis.trim());
  if ((opt.meinung || '').trim()) zutaten.push('- Meine Meinung in einem Satz: ' + opt.meinung.trim());
  let quelle = '';
  if (thema.meldung) {
    const m = thema.meldung;
    quelle = `\nDIE MELDUNG (Aufhänger)\n- ${m.titel}${m.provider ? ' (' + m.provider + (m.date ? ', ' + m.date : '') + ')' : ''}\n${m.summary ? '- Inhalt: ' + m.summary + '\n' : ''}${m.url ? '- Quelle für den ersten Kommentar: ' + m.url + '\n' : ''}- Nur Fakten aus dieser Meldung verwenden. Unsicheres als „laut …“ kennzeichnen.\n`;
  }
  if (thema.meldungen) quelle = '\nDIE MELDUNGEN DER WOCHE\n' + thema.meldungen.map((m, i) => `${i + 1}. ${m.titel}${m.provider ? ' (' + m.provider + ', ' + m.date + ')' : ''}${m.summary ? ' – ' + kuerzen(m.summary, 260) : ''}`).join('\n') + '\n- Je Meldung ein Satz Einordnung, dann meine Gesamtsicht. Quellen gehören in den ersten Kommentar.\n';
  const extras = {
    text:'',
    bild:'eine Bildidee für ein authentisches Foto aus meinem Alltag, einen Bild-Prompt für einen Bildgenerator (Hochformat 4:5, ohne Text im Bild, ohne erkennbare Personen und Logos) und einen Alt-Text mit höchstens 120 Zeichen',
    karussell:'ein Karussell mit 6 bis 8 Folien: Titelfolie, Inhaltsfolien mit Überschrift (höchstens 6 Wörter) und 1 bis 2 Sätzen, Abschlussfolie mit Frage. Der Post-Text dazu ist dann kurz (unter 600 Zeichen) und macht neugierig auf das Dokument',
    umfrage:'eine LinkedIn-Umfrage: Frage mit höchstens 140 Zeichen und 2 bis 4 Antworten mit je höchstens 30 Zeichen. Der Post-Text dazu ist kurz und erklärt, warum mich die Antwort interessiert',
  }[fmt];
  const ausgabe = modus === 'direkt'
    ? `AUSGABE\nGib ausschließlich den fertigen Post aus, ohne Einleitung, ohne Erklärung und ohne Anführungszeichen drumherum.${extras ? `\nDanach eine eigene Zeile mit genau ---EXTRA--- und darunter ${extras}.` : ''}`
    : `AUSGABE\n1. Drei Hook-Varianten (eine davon mit dem gewählten Hook-Stil).\n2. Den fertigen Post mit der stärksten Variante.\n3. Einen ersten eigenen Kommentar (z. B. Quelle, Link oder Zusatzgedanke).${extras ? '\n4. ' + extras.charAt(0).toUpperCase() + extras.slice(1) + '.' : ''}\n${extras ? '5' : '4'}. Zwei kurze Antworten in meinem Stil auf typische Kommentare, die der Post auslösen könnte.`;
  return `Du bist mein persönlicher LinkedIn-Ghostwriter. Schreibe einen Post für mein persönliches LinkedIn-Profil, in Ich-Form, der klingt wie ich – nicht wie eine KI und nicht wie eine Unternehmensseite.

ÜBER MICH
- Rolle: ${p.rolle || 'nicht angegeben'}${p.name.trim() ? '\n- Name: ' + p.name.trim() : ''}
${p.ueber.trim() ? '- Hintergrund: ' + p.ueber.trim() + '\n' : ''}${p.haltung.trim() ? '- Meine Haltung und Überzeugungen: ' + p.haltung.trim() + '\n' : ''}- Ich schreibe für: ${p.zielgruppe || 'mein berufliches Netzwerk'}
- Mein Ziel mit diesem Post: ${ZIELE[opt.ziel || p.ziel] || ZIELE.sichtbarkeit}

MEIN STIL
${stilBlock(p)}

DER POST
- Thema: ${thema.titel} – ${thema.idee}
- Winkel: ${winkel.label}. ${winkel.bau}
- Hook-Stil: ${HOOKSTIL[opt.hookStil || 'auto']}
- Format: ${FORMATE[fmt].label}
- Länge: ${laenge[1]}${thema.s === 'anlass' ? '\n- Anlass: ' + thema.titel + ' (heute ist der ' + new Date().toLocaleDateString('de-DE', {day:'numeric', month:'long', year:'numeric'}) + ')' : ''}
${quelle}
MEINE ZUTATEN (nur diese Fakten verwenden)
${zutaten.join('\n')}

REGELN
- Erste Zeile ist der Hook: höchstens 140 Zeichen, ohne Floskel, ohne Clickbait, macht neugierig auf Zeile zwei.
- Kurze Absätze mit 1 bis 2 Sätzen, viel Weißraum, gut auf dem Handy lesbar.
- Konkrete Details statt Allgemeinplätze. Keine erfundenen Zahlen, Zitate, Kunden, Namen oder Erlebnisse. Fehlt etwas Wichtiges, setze [Hinweis in eckigen Klammern].
- Keine typischen KI-Muster: keine Gedankenstrich-Ketten, nicht mehr als eine „Nicht X, sondern Y“-Formulierung, keine Dreier-Aufzählungen am Stück, keine übertriebenen Superlative, kein Pathos.
- Kein Link im Post-Text (Links gehören in den ersten Kommentar).
- Am Ende eine echte, leicht zu beantwortende Frage an mein Netzwerk.
- 3 bis 5 passende Hashtags in der letzten Zeile.

${ausgabe}`;
}

function ideenPrompt(profil, anzahl = 10) {
  const p = {...PROFIL_DEFAULT, ...profil};
  const s = SAEULEN.filter(x => p.saeulen.includes(x[0])).map(x => x[1]).join(', ') || 'KI, Vertrieb, E-Commerce';
  const news = meldungen().slice(0, 12).map(i => `- ${i.date}: ${i.title}`).join('\n');
  return `Du bist mein LinkedIn-Stratege. Schlage mir ${anzahl} konkrete, abwechslungsreiche Post-Ideen für mein persönliches Profil vor.

Über mich: ${p.rolle}.${p.ueber.trim() ? ' ' + p.ueber.trim() : ''}${p.haltung.trim() ? '\nMeine Haltung: ' + p.haltung.trim() : ''}
Zielgruppe: ${p.zielgruppe}
Meine Themenfelder: ${s}
Heute ist der ${new Date().toLocaleDateString('de-DE', {day:'numeric', month:'long', year:'numeric'})}.
${news ? '\nAktuelle Meldungen aus KI, Handel und Vertrieb, die ich aufgreifen könnte:\n' + news + '\n' : ''}
Regeln: Mindestens drei Ideen greifen eine aktuelle Meldung auf, mindestens drei kommen aus meinem Arbeitsalltag (Erfahrung, Fehler, Einblick), mindestens eine ist eine mutige These. Keine Ideen, die erfundene Zahlen brauchen. Die Hooks sind höchstens 140 Zeichen lang, in Ich-Form und ohne Floskeln.

Antworte ausschließlich als JSON-Array mit Objekten dieser Form:
[{"titel": "Arbeitstitel", "idee": "Worum es geht, ein Satz", "winkel": "${Object.keys(WINKEL).join('|')}", "hook": "Erste Zeile des Posts", "frage": "Was ich dafür von mir selbst wissen muss, als Frage formuliert"}]`;
}

function planPrompt(profil, proWoche) {
  const p = {...PROFIL_DEFAULT, ...profil};
  const s = SAEULEN.filter(x => p.saeulen.includes(x[0])).map(x => x[1]).join(', ') || 'KI, Vertrieb, E-Commerce';
  const news = meldungen().slice(0, 8).map(i => `- ${i.title}`).join('\n');
  const anl = anlaesseFuer().map(a => '- ' + a.titel).join('\n');
  return `Erstelle mir einen LinkedIn-Redaktionsplan für die nächsten 4 Wochen für mein persönliches Profil.

Über mich: ${p.rolle}.${p.ueber.trim() ? ' ' + p.ueber.trim() : ''}
Zielgruppe: ${p.zielgruppe}
Ziel: ${ZIELE[p.ziel] || ZIELE.sichtbarkeit}
Meine Themenfelder: ${s}
Frequenz: ${proWoche} Posts pro Woche.
Heute: ${new Date().toLocaleDateString('de-DE', {day:'numeric', month:'long', year:'numeric'})}.
${news ? '\nAktuelle Meldungen als mögliche Aufhänger:\n' + news + '\n' : ''}
Anlässe in diesem und im nächsten Monat:
${anl}

Regeln: Abwechselnd Winkel (These, Story, Learning, Anleitung, News einordnen, Frage ans Netzwerk) und Formate (ohne Bild, mit eigenem Foto, Karussell, Umfrage). Jede Woche mindestens ein Post mit persönlicher Erfahrung und einer mit aktuellem Bezug.

Gib eine Tabelle aus: Woche, Tag, Uhrzeit, Themenfeld, Arbeitstitel, Winkel, Format, Hook-Idee (höchstens 140 Zeichen), was ich dafür vorbereiten muss.
Danach: drei Kennzahlen, auf die ich wöchentlich schauen sollte, und eine Routine, wie ich in 15 Minuten am Tag kommentiere und Kontakte pflege.`;
}

const kommentarPrompt = profil => `Hilf mir, auf Kommentare unter meinem LinkedIn-Post zu antworten, in meinem Stil.

Über mich: ${profil.rolle}.
${stilBlock(profil)}

Mein Post:
"""
[Post einfügen]
"""

Der Kommentar:
"""
[Kommentar einfügen]
"""

Schreibe zwei Antwortvarianten mit höchstens drei Sätzen: eine, die das Gespräch mit einer Rückfrage vertieft, und eine kurze, herzliche. Nicht unterwürfig, kein „Danke für deinen wertvollen Beitrag“.`;

const recyclePrompt = profil => `Hier ist ein älterer LinkedIn-Post von mir, der gut lief. Schreibe ihn neu, mit neuem Winkel und neuer Hook, sodass er sich nicht wie eine Wiederholung anfühlt. Behalte meine Kernaussage und meinen Stil.

Über mich: ${profil.rolle}.
${stilBlock(profil)}

Alter Post:
"""
[Post einfügen]
"""

Liefere drei Varianten: als Story, als Liste und als These.`;

function pruefen(post, profil = PROFIL_DEFAULT) {
  const p = {...PROFIL_DEFAULT, ...profil};
  const text = String(post || '');
  const hook = firstLine(text);
  const tags = (text.match(/#[\wÄÖÜäöüß]+/g) || []).length;
  const offen = (text.match(/\[[^\]]+\]/g) || []).length;
  const absaetze = text.split(/\n\s*\n/).map(a => a.trim()).filter(Boolean);
  const ohneTags = absaetze.filter(a => !/^(#[\wÄÖÜäöüß]+\s*)+$/.test(a));
  const schluss = ohneTags[ohneTags.length - 1] || '';
  const tabu = [...FLOSKELN, ...p.tabu.split(',').map(s => s.trim()).filter(Boolean)];
  const treffer = tabu.filter(f => text.toLowerCase().includes(f.toLowerCase()));
  const emojis = (text.match(/\p{Extended_Pictographic}/gu) || []).length;
  const maxEmo = EMOJIS[p.emojis]?.[1] ?? 3;
  const lang = absaetze.filter(a => a.length > 400).length;
  return [
    {ok:hook.length > 0 && hook.length <= 140, label:'Hook unter 140 Zeichen', tip:`Erste Zeile hat ${hook.length} Zeichen. Auf dem Handy sind vor „… mehr anzeigen“ nur etwa 140 sichtbar.`},
    {ok:!/^(heute möchte ich|ich freue mich|in der heutigen|liebe community|hallo zusammen|hallo liebes netzwerk)/i.test(hook), label:'Hook ohne Floskel', tip:'Starte mitten im Thema statt mit „Heute möchte ich …“ oder „Ich freue mich …“.'},
    {ok:/(^|[^\wäöüß])(ich|mir|mich|mein\w*)(?![\wäöüß])/i.test(text), label:'Persönliche Ich-Perspektive', tip:'Auf dem persönlichen Profil wirkt Ich-Form. Erzähl, was du erlebt oder gelernt hast.'},
    {ok:text.length <= 3000, label:'Unter 3.000 Zeichen', tip:`${text.length} Zeichen – LinkedIn erlaubt höchstens 3.000.`},
    {ok:lang === 0, label:'Kurze Absätze', tip:`${lang} Absatz/Absätze über 400 Zeichen. Auf dem Handy lieber 1 bis 2 Sätze pro Absatz.`},
    {ok:/\?|schreib|kommentar|nachricht|meld|teil/i.test(schluss), label:'Endet mit Frage oder Einladung', tip:'Eine echte, leicht zu beantwortende Frage am Ende bringt Kommentare.'},
    {ok:tags >= 3 && tags <= 5, label:'3 bis 5 Hashtags', tip:`${tags} Hashtags gefunden.`},
    {ok:!/https?:\/\//i.test(text), label:'Kein Link im Text', tip:'Links im Post senken oft die Reichweite. Besser in den ersten Kommentar.'},
    {ok:offen === 0, label:'Alle Platzhalter gefüllt', tip:`${offen} Stelle(n) in eckigen Klammern noch ausfüllen.`},
    {ok:treffer.length === 0, label:'Keine Floskeln', tip:'Gefunden: ' + treffer.join(', ') + '. Klingt nach KI oder Werbung.'},
    {ok:emojis <= maxEmo, label:'Emojis passend zu deinem Stil', tip:`${emojis} Emojis, dein Stil erlaubt ${maxEmo}.`},
    {ok:!/\b(Herr|Frau)\s+[A-ZÄÖÜ]/.test(text), label:'Keine Kundennamen', tip:'Namen nur mit Einwilligung nennen.'},
  ];
}

// ---------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------
const VERFEINERN = [
  ['kuerzer', 'Kürzer', 'Kürze den Post um etwa ein Drittel. Hook und Kernaussage bleiben.'],
  ['persoenlicher', 'Persönlicher', 'Mach den Post persönlicher: mehr Ich, mehr konkrete Szene, weniger Allgemeines. Erfinde nichts, markiere fehlende Details mit [eckigen Klammern].'],
  ['mutiger', 'Mutiger', 'Spitze die Kernaussage zu und zeig klarere Haltung, bleib dabei respektvoll.'],
  ['lockerer', 'Lockerer', 'Schreib lockerer und gesprächiger, wie ich es einem Kollegen erzählen würde.'],
  ['struktur', 'Mehr Struktur', 'Gliedere den Inhalt klarer, mit kurzen Absätzen und wo es passt einer kurzen Aufzählung.'],
  ['hook', 'Neue Hook', 'Schreibe nur die erste Zeile neu: stärker, überraschender, höchstens 140 Zeichen. Der Rest bleibt unverändert.'],
];
const AI_FEHLER = {not_granted:'Claude wurde für diese Seite nicht freigegeben. Der Prompt zum Kopieren funktioniert weiter.', rate_limited:'Gerade zu viele Anfragen. Bitte einen Moment warten.', cancelled:'Abgebrochen.', prompt_too_large:'Der Prompt ist zu lang. Stilbeispiele kürzen.', refused:'Claude hat die Anfrage abgelehnt. Thema oder Angaben anpassen.', empty_completion:'Keine Antwort erhalten. Bitte noch einmal versuchen.', invalid_json:'Die Ideen kamen nicht im erwarteten Format. Bitte noch einmal versuchen.'};
const EXTRA_TRENNER = /^\s*---EXTRA---\s*$/m;

function build() {
  const root = document.getElementById('li-app');
  if (!root) return;
  let data = saved();
  let profil = profilLaden();
  const DEF = {format:'text', laenge:null, hookStil:'auto', ziel:null, proWoche:2};
  const alt = data.opt || {};
  let opt = {...DEF, format:FORMATE[alt.format] ? alt.format : 'text', hookStil:HOOKSTIL[alt.hookStil] ? alt.hookStil : 'auto', proWoche:[1, 2, 3, 5].includes(alt.proWoche) ? alt.proWoche : 2, werte:{}, erlebnis:'', meinung:'', winkel:null};
  let tab = 'aktuell', bereich = 'alle', saeuleAktiv = profil.saeulen[0] || 'ki-vertrieb', suche = '', showAll = false, alleWinkel = false, moreOpen = false;
  let thema = null;
  let extraText = '', eigen = false, aiPrompt = '';
  let ai = null, aiCtl = null;

  // Grundgerüst
  const top = el('div', null, 'box li-prof');
  const wrap = el('div', null, 'li-studio');
  const left = el('div', null, 'li-col');
  const right = el('div', null, 'li-col li-out');
  wrap.append(left, right);
  const listBox = el('div', null, 'box li-mine');
  root.append(top, wrap, listBox);

  // Bausteine
  function segment(label, options, current, onPick) {
    const w = el('div', null, 'li-seg-wrap');
    w.append(el('span', label, 'li-lbl'));
    const g = el('div', null, 'li-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
    for (const [v, l] of options) {
      const b = button(l, current === v ? 'on' : '', () => onPick(v)); b.setAttribute('aria-pressed', current === v);
      g.append(b);
    }
    w.append(g);
    return w;
  }
  function input(label, value, ph, onInput, area, after) {
    const w = el('label', null, 'lt-field');
    const i = el(area ? 'textarea' : 'input'); if (!area) i.type = 'text'; else i.rows = 2;
    i.value = value || ''; i.placeholder = ph || '';
    i.addEventListener('input', () => { onInput(i.value); clearTimeout(i._t); i._t = setTimeout(after || render, 250); });
    w.append(el('span', label), i);
    return w;
  }

  // 0) Profil und Stimme
  function renderProfil(open = false) {
    top.replaceChildren();
    const head = el('div', null, 'li-prof-head');
    const info = el('div', null, 'li-prof-info');
    const meter = el('div', null, 'li-meter');
    const bar = el('i');
    meter.append(bar);
    const hint = el('small');
    const nameB = el('b'), rolleS = el('span');
    const ava = el('i', '', 'li-ava big');
    const kopf = () => {
      const st = profilStaerke(profil);
      bar.style.width = st + '%';
      hint.textContent = `Profil ${st} % · ${st < 60 ? 'Je mehr du über dich verrätst, desto mehr klingt der Post nach dir.' : st < 90 ? 'Gut. Mit eigenen Beispiel-Posts trifft die KI deinen Stil noch genauer.' : 'Stark. Die KI kennt deine Stimme.'}`;
      nameB.textContent = profil.name.trim() || 'Mein LinkedIn';
      rolleS.textContent = profil.rolle || 'Rolle im Profil ergänzen';
      ava.textContent = initialen(profil.name);
    };
    info.append(nameB, rolleS, meter, hint);
    const mode = el('span', ai ? 'Claude schreibt direkt hier' : 'Prompt-Modus: kopieren, in Claude oder ChatGPT einfügen', 'li-mode' + (ai ? ' on' : ''));
    head.append(ava, info, mode);
    top.append(head);
    kopf();
    const det = el('details', null, 'ak-tip li-prof-edit');
    det.open = open;
    det.append(el('summary', 'Profil und Stimme bearbeiten'));
    const g = el('div', null, 'lt-grid');
    const feld = (key, label, ph, area) => input(label, profil[key], ph, v => { profil[key] = v; store.set(PKEY, profil); }, area, () => { kopf(); if (thema) render(); });
    g.append(
      feld('name', 'Name (nur für die Vorschau)', 'Vorname Nachname'),
      feld('rolle', 'Rolle und Branche', 'z. B. Digital Sales, E-Commerce und ERP im Fahrradhandel'),
      feld('ueber', 'Über mich: Hintergrund und Erfahrung', 'z. B. seit Jahren im Fahrradhandel, baue unser eigenes ERP mit, teste jede Woche KI-Tools', true),
      feld('haltung', 'Meine Haltung: woran ich glaube', 'z. B. Digitalisierung muss Menschen Zeit schenken, nicht wegnehmen. Lokaler Handel hat Zukunft.', true),
      feld('zielgruppe', 'Für wen ich schreibe', 'z. B. Handel, Vertrieb, Mittelstand'),
      feld('phrasen', 'Typische Formulierungen von mir', 'z. B. „Ehrlich gesagt“, „Mein Learning:“, kurze Sätze'),
      feld('tabu', 'Wörter, die ich nie benutze (mit Komma getrennt)', 'z. B. Mehrwert, Hebel, spannend'),
      feld('signatur', 'Fester Abschluss (optional)', 'z. B. Mehr zu KI im Handel: Folge mir für Praxis-Tipps.'),
    );
    const bsp = feld('beispiele', 'Beispiel-Posts von mir (der wichtigste Hebel für deinen Stil)', 'Füge ein bis drei deiner eigenen Posts ein, getrennt durch eine Leerzeile. Die KI übernimmt Rhythmus und Wortwahl, nicht die Inhalte.', true);
    bsp.classList.add('li-wide'); bsp.querySelector('textarea').rows = 5;
    const stil = el('div', null, 'li-more-grid');
    const pseg = (key, opts, label) => segment(label, opts, profil[key], v => { profil[key] = v; store.set(PKEY, profil); renderProfil(true); if (thema) render(); });
    stil.append(
      pseg('anrede', [['du', 'Du'], ['sie', 'Sie']], 'Anrede'),
      pseg('ton', Object.entries(TONE).map(([k, v]) => [k, v[0]]), 'Ton'),
      pseg('emojis', Object.entries(EMOJIS).map(([k, v]) => [k, v[0]]), 'Emojis'),
      pseg('laenge', Object.entries(LAENGEN).map(([k, v]) => [k, v[0]]), 'Übliche Länge'),
      pseg('ziel', Object.entries(ZIELE).map(([k, v]) => [k, v.split(' ')[0]]), 'Mein Ziel'),
    );
    const chips = el('fieldset', null, 'lt-chips');
    chips.append(el('legend', 'Meine Themenfelder (erscheinen in der Bibliothek zuerst)'));
    for (const [k, l] of SAEULEN.slice(0, 10)) {
      const on = profil.saeulen.includes(k);
      chips.append(button(l, 'lt-chip' + (on ? ' on' : ''), () => { profil.saeulen = on ? profil.saeulen.filter(x => x !== k) : [...profil.saeulen, k]; store.set(PKEY, profil); renderProfil(true); renderThemen(); }));
    }
    det.append(g, bsp, stil, chips, el('p', 'Dein Profil bleibt nur auf diesem Gerät. Es wird erst Teil eines Prompts, wenn du ihn kopierst oder Claude hier schreiben lässt.', 'li-note'));
    top.append(det);
  }

  // 1) Themen
  const themenBox = el('div', null, 'box');
  const tabs = el('div', null, 'li-tabs'); tabs.setAttribute('role', 'tablist');
  const finder = el('div', null, 'li-find');
  const sucheIn = el('input'); sucheIn.type = 'search'; sucheIn.placeholder = 'Thema suchen, z. B. Agent, Daten, Dienstrad';
  sucheIn.setAttribute('aria-label', 'Thema suchen');
  sucheIn.addEventListener('input', () => { suche = sucheIn.value.trim().toLowerCase(); renderThemen(); });
  const zufall = button('Überrasch mich', 'lab-btn ghost', () => {
    const pool = [...aktuelleThemen().slice(0, 15), ...THEMEN.filter(t => profil.saeulen.includes(t.s)), ...anlaesseFuer()];
    const t = pool[Math.floor(Math.random() * pool.length)] || THEMEN[0];
    const ws = [t.w, ...t.alt];
    waehle(t, ws[Math.floor(Math.random() * ws.length)]);
  });
  finder.append(sucheIn, zufall);
  const themenList = el('div', null, 'li-themen');
  themenBox.append(el('h3', '1 · Worüber willst du schreiben?'), tabs, finder, themenList);

  const TABS = () => [
    ['aktuell', 'Aktuell', aktuelleThemen().length],
    ['bibliothek', 'Bibliothek', THEMEN.length],
    ['anlass', 'Anlässe', anlaesseFuer().length],
    ['ideen', 'Meine Ideen', (saved().ideen || []).length],
  ];
  function renderTabs() {
    tabs.replaceChildren();
    for (const [k, l, n] of TABS()) {
      const b = button(null, 'li-tab' + (k === tab ? ' on' : ''), () => { tab = k; showAll = false; suche = ''; sucheIn.value = ''; renderTabs(); renderThemen(); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === tab);
      b.append(el('span', l), el('b', String(n)));
      tabs.append(b);
    }
  }
  function topicButton(t, extra) {
    const s = saeule(t.s);
    const b = button(null, 'li-topic' + (thema && t.id === thema.id ? ' on' : ''), () => waehle(t));
    b.style.setProperty('--c', s[2]);
    if (extra) b.append(extra);
    b.append(el('b', t.titel), el('span', t.idee), el('small', (t.s === 'aktuell' ? '' : s[1] + ' · ') + WINKEL[t.w].label));
    return b;
  }
  function mehrButton(liste, max) {
    if (liste.length <= max) return null;
    return button(`Alle ${liste.length} anzeigen`, 'lab-btn ghost', () => { showAll = true; renderThemen(); });
  }
  function renderThemen() {
    themenList.replaceChildren();
    const grid = el('div', null, 'li-topics');
    if (suche) {
      const alle = [...aktuelleThemen(), ...THEMEN, ...ANLAESSE, ...eigeneThemen()];
      const treffer = alle.filter(t => (t.titel + ' ' + t.idee + ' ' + t.tags.join(' ') + ' ' + saeule(t.s)[1]).toLowerCase().includes(suche)).slice(0, 24);
      themenList.append(el('p', `${treffer.length} Treffer`, 'li-note'));
      for (const t of treffer) grid.append(topicButton(t));
      themenList.append(grid);
      return;
    }
    if (tab === 'aktuell') {
      const woche = wochenThema();
      if (woche) {
        const f = button(null, 'li-feature' + (thema && thema.id === woche.id ? ' on' : ''), () => waehle(woche));
        f.append(el('small', 'Wochenrückblick'), el('b', woche.titel), el('span', woche.meldungen.map(m => kuerzen(m.titel, 60)).join(' · ')));
        themenList.append(f);
      }
      const chips = el('div', null, 'li-kats');
      for (const [k, l] of BEREICHE) {
        const n = aktuelleThemen(k).length;
        if (!n && k !== 'alle') continue;
        const b = button(null, 'li-kat' + (k === bereich ? ' on' : ''), () => { bereich = k; showAll = false; renderThemen(); });
        b.setAttribute('aria-pressed', k === bereich);
        b.append(el('span', l), el('b', String(n)));
        chips.append(b);
      }
      themenList.append(chips);
      const liste = aktuelleThemen(bereich);
      if (!liste.length) themenList.append(el('p', 'Meldungen werden geladen …', 'lab-empty'));
      const max = showAll ? liste.length : 8;
      const news = el('div', null, 'li-news');
      const heute = new Date(new Date().toDateString());
      for (const t of liste.slice(0, max)) {
        const m = t.meldung;
        const tage = m.date ? Math.round((heute - new Date(m.date + 'T00:00:00')) / 864e5) : null;
        const when = tage == null || isNaN(tage) ? '' : tage <= 0 ? 'Heute' : tage === 1 ? 'Gestern' : `vor ${tage} Tagen`;
        const b = button(null, 'li-new' + (thema && t.id === thema.id ? ' on' : ''), () => waehle(t));
        const meta = el('small', [when, m.provider, m.type || 'Live'].filter(Boolean).join(' · '));
        if (t.hot) meta.prepend(el('em', 'Top'));
        b.append(meta, el('b', t.titel));
        news.append(b);
      }
      themenList.append(news);
      const mb = mehrButton(liste, max); if (mb) themenList.append(mb);
      return;
    }
    if (tab === 'bibliothek') {
      const chips = el('div', null, 'li-kats');
      const reihenfolge = [...SAEULEN.slice(0, 10)].sort((a, b) => profil.saeulen.includes(b[0]) - profil.saeulen.includes(a[0]));
      for (const [k, l, c] of reihenfolge) {
        const n = THEMEN.filter(t => t.s === k).length;
        const b = button(null, 'li-kat' + (k === saeuleAktiv ? ' on' : ''), () => { saeuleAktiv = k; showAll = false; renderThemen(); });
        b.style.setProperty('--c', c); b.setAttribute('aria-pressed', k === saeuleAktiv);
        b.append(el('span', (profil.saeulen.includes(k) ? '★ ' : '') + l), el('b', String(n)));
        chips.append(b);
      }
      themenList.append(chips);
      const liste = THEMEN.filter(t => t.s === saeuleAktiv);
      const max = showAll ? liste.length : 6;
      for (const t of liste.slice(0, max)) grid.append(topicButton(t));
      themenList.append(grid);
      const mb = mehrButton(liste, max); if (mb) themenList.append(mb);
      return;
    }
    if (tab === 'anlass') {
      const monat = new Date().toLocaleDateString('de-DE', {month:'long'});
      themenList.append(el('p', `Anlässe für ${monat} und den Folgemonat. Gut planbar, weil sie jedes Jahr wiederkommen.`, 'li-note'));
      for (const t of anlaesseFuer()) grid.append(topicButton(t, el('small', new Date(2000, t.m - 1, 1).toLocaleDateString('de-DE', {month:'long'}), 'li-when')));
      themenList.append(grid);
      return;
    }
    // Meine Ideen
    const form = el('div', null, 'li-idee-form');
    let nt = '', nk = '';
    const ti = input('Eigene Idee: Arbeitstitel', '', 'z. B. Warum unser Werkstatt-Tablet alles verändert hat', v => { nt = v; }, false, () => {});
    const ki = input('Worum geht es? Stichpunkte reichen', '', 'z. B. früher Zettel, heute Tablet, Kunden bekommen Fotos vom Schaden', v => { nk = v; }, true, () => {});
    const add = button('Idee speichern', 'lab-btn', () => {
      if (!nt.trim()) { ti.querySelector('input').focus(); return; }
      const d = saved(); d.ideen = [{id:'i' + Date.now().toString(36), titel:nt.trim(), idee:nk.trim() || 'Eigene Idee', w:'story', hook:''}, ...(d.ideen || [])].slice(0, 80);
      store.set(SKEY, d); renderTabs(); renderThemen();
    });
    form.append(ti, ki, add);
    themenList.append(form);
    const genBar = el('div', null, 'li-ai-ideen');
    if (ai) {
      const gb = button('10 Ideen, die zu mir passen', 'lab-btn li-go', async () => {
        gb.disabled = true; gb.textContent = 'Claude denkt nach …';
        try {
          const res = await ai.json(ideenPrompt(profil), {modelTier:'default'});
          const arr = Array.isArray(res) ? res : Array.isArray(res?.ideen) ? res.ideen : [];
          const neu = arr.filter(x => x && x.titel).slice(0, 12).map((x, n) => ({id:'k' + Date.now().toString(36) + n, titel:String(x.titel).slice(0, 120), idee:String(x.idee || '').slice(0, 300), w:WINKEL[x.winkel] ? x.winkel : 'these', hook:String(x.hook || '').slice(0, 160), frageAnMich:String(x.frage || '').slice(0, 200), ki:true}));
          const d = saved(); d.ideen = [...neu, ...(d.ideen || [])].slice(0, 80); store.set(SKEY, d);
          renderTabs(); renderThemen();
        } catch (e) { genBar.append(el('p', AI_FEHLER[e?.code] || 'Das hat nicht geklappt. Bitte später noch einmal versuchen.', 'li-note')); gb.disabled = false; gb.textContent = '10 Ideen, die zu mir passen'; }
      });
      genBar.append(gb, el('span', 'Claude kombiniert dein Profil mit den aktuellen Meldungen.', 'li-note'));
    } else {
      genBar.append(copyBlock('Prompt: 10 Post-Ideen, die zu mir passen', ideenPrompt(profil)).box);
    }
    themenList.append(genBar);
    const eig = eigeneThemen();
    if (!eig.length) themenList.append(el('p', 'Hier sammeln sich deine eigenen Ideen und die Vorschläge von Claude. Sie bleiben nur auf diesem Gerät.', 'lab-empty'));
    for (const t of eig) {
      const row = el('div', null, 'li-idee');
      const del = button('✕', 'li-x', () => { const d = saved(); d.ideen = (d.ideen || []).filter(x => x.id !== t.id); store.set(SKEY, d); renderTabs(); renderThemen(); });
      del.setAttribute('aria-label', 'Idee löschen');
      row.append(topicButton(t, t.ki ? el('small', 'Vorschlag von Claude', 'li-when') : null), del);
      grid.append(row);
    }
    themenList.append(grid);
  }
  function eigeneThemen() {
    return (saved().ideen || []).map(x => ({
      id:x.id, s:'eigene', titel:x.titel, idee:x.idee, w:WINKEL[x.w] ? x.w : 'story', alt:['these', 'learning', 'liste', 'frage'], ki:x.ki,
      fragen:[['kern', x.frageAnMich || 'Was willst du sagen? Stichpunkte reichen', 'z. B. was passiert ist, was du daraus gelernt hast'], ['beispiel', 'Ein konkretes Beispiel oder Detail', 'z. B. eine Situation aus dieser Woche']],
      hook:x.hook || x.titel, punkte:['{kern}', '{beispiel}', 'Das ist meine Erfahrung. Ich bin gespannt auf deine.'], frage:'Wie siehst du das?', tags:['KI', 'Vertrieb', 'Digitalisierung'],
    }));
  }
  function waehle(t, winkel) {
    thema = t; opt.werte = {}; opt.erlebnis = ''; opt.meinung = ''; opt.winkel = winkel || null; alleWinkel = false; eigen = false; extraText = ''; status.textContent = '';
    renderThemen(); renderForm(); render();
    form.scrollIntoView({behavior:'smooth', block:'start'});
  }

  // 2) Winkel, Format und Zutaten
  const form = el('div', null, 'box li-form');
  function renderForm() {
    form.replaceChildren();
    const s = saeule(thema.s);
    const head = el('div', null, 'li-form-head');
    const tag = el('span', s[1], 'li-tag'); tag.style.setProperty('--c', s[2]);
    head.append(tag, el('h3', '2 · ' + thema.titel), el('p', thema.idee, 'lab-hint'));
    if (/^https:\/\//.test(thema.meldung?.url || '')) { const a = el('a', 'Zur Quelle: ' + (thema.meldung.provider || 'Meldung') + ' ↗', 'li-src'); a.href = thema.meldung.url; a.target = '_blank'; a.rel = 'noopener'; head.append(a); }
    form.append(head);
    // Winkel
    const wk = el('div', null, 'li-winkel');
    wk.append(el('span', 'Winkel: Wie erzählst du es?', 'li-lbl'));
    const chips = el('div', null, 'li-kats li-wrap');
    const aktiv = opt.winkel || thema.w;
    const keys = alleWinkel ? Object.keys(WINKEL) : [...new Set([thema.w, ...thema.alt, aktiv])];
    for (const k of keys) {
      const b = button(null, 'li-kat' + (k === aktiv ? ' on' : ''), () => { opt.winkel = k; renderForm(); render(); });
      b.setAttribute('aria-pressed', k === aktiv);
      b.append(el('span', WINKEL[k].label));
      if (k === thema.w) b.append(el('b', 'Tipp'));
      chips.append(b);
    }
    if (!alleWinkel) chips.append(button('+ alle Winkel', 'li-kat li-kat-more', () => { alleWinkel = true; renderForm(); }));
    wk.append(chips, el('p', WINKEL[aktiv].bau, 'li-note'));
    form.append(wk);
    // Format
    form.append(segment('Format', Object.entries(FORMATE).map(([v, f]) => [v, f.label]), opt.format, v => { opt.format = v; extraText = ''; persist(); renderForm(); render(); }), el('p', FORMATE[opt.format].info, 'li-note'));
    // Zutaten
    const felder = el('div', null, 'lt-grid');
    for (const [key, l, ph] of thema.fragen) felder.append(input(l, opt.werte[key], ph, v => { opt.werte[key] = v; }));
    const echt = el('div', null, 'lt-grid');
    echt.append(
      input('Dein Erlebnis (macht den Post echt)', opt.erlebnis, 'z. B. Letzte Woche stand ein Kunde im Laden und …', v => { opt.erlebnis = v; }, true),
      input('Deine Meinung in einem Satz', opt.meinung, 'z. B. Ich glaube, dass …', v => { opt.meinung = v; }, true),
    );
    form.append(el('span', 'Deine Zutaten: Was nur du weißt', 'li-lbl li-gap'), felder, echt);
    // Feinschliff
    const more = el('details', null, 'ak-tip li-more');
    more.open = moreOpen;
    more.addEventListener('toggle', () => { moreOpen = more.open; });
    more.append(el('summary', 'Feinschliff: Länge, Hook-Stil und Ziel'));
    const grid = el('div', null, 'li-more-grid');
    const hs = el('label', null, 'lt-field'); const hsel = el('select');
    for (const [v, l] of Object.entries(HOOKSTIL)) { const o = el('option', l); o.value = v; if (opt.hookStil === v) o.selected = true; hsel.append(o); }
    hsel.addEventListener('change', () => { opt.hookStil = hsel.value; persist(); render(); }); hs.append(el('span', 'Hook-Stil'), hsel);
    const zs = el('label', null, 'lt-field'); const zsel = el('select');
    for (const [v, l] of Object.entries(ZIELE)) { const o = el('option', l); o.value = v; if ((opt.ziel || profil.ziel) === v) o.selected = true; zsel.append(o); }
    zsel.addEventListener('change', () => { opt.ziel = zsel.value; render(); }); zs.append(el('span', 'Ziel dieses Posts'), zsel);
    grid.append(segment('Länge', Object.entries(LAENGEN).map(([v, l]) => [v, l[0]]), opt.laenge || profil.laenge, v => { opt.laenge = v; persist(); renderForm(); render(); }), hs, zs);
    more.append(grid);
    form.append(more);
  }
  const persist = () => { data = saved(); data.opt = {format:opt.format, hookStil:opt.hookStil, proWoche:opt.proWoche}; store.set(SKEY, data); };

  left.append(themenBox, form);

  // 3) Post: KI, Editor, Vorschau, Check
  const postBox = el('div', null, 'box li-postbox');
  const extraBox = el('div', null, 'box');
  right.append(postBox, extraBox);
  const editor = el('textarea', null, 'li-editor');
  editor.rows = 12; editor.setAttribute('aria-label', 'Dein Post');
  editor.addEventListener('input', () => { eigen = true; clearTimeout(editor._t); editor._t = setTimeout(renderVorschau, 200); });
  const vorschau = el('div');
  const status = el('div', '', 'li-note li-ai-status');
  status.setAttribute('aria-live', 'polite');

  const aktuellerOpt = () => ({...opt, laenge:opt.laenge || profil.laenge, ziel:opt.ziel || profil.ziel, winkel:opt.winkel || thema.w});
  const extra = () => extraText || bildTeil(thema, aktuellerOpt());
  function render() {
    if (!thema) return;
    const o = aktuellerOpt();
    if (!eigen) editor.value = entwurf(thema, o, profil);
    aiPrompt = promptFuer(thema, o, profil, 'direkt');
    postBox.replaceChildren(el('h3', '3 · Dein Post'));
    if (ai) {
      const bar = el('div', null, 'li-ai');
      const go = button(eigen ? 'Neu schreiben lassen' : 'Post mit Claude schreiben', 'lab-btn li-go', () => void schreiben([{role:'user', content:aiPrompt}]));
      const stop = button('Stopp', 'lab-btn ghost li-stop', () => aiCtl?.abort()); stop.hidden = !aiCtl;
      bar.append(go, stop, el('span', 'Nutzt dein Profil, das Thema und deine Zutaten.', 'li-note'));
      postBox.append(bar);
      if (eigen && editor.value.trim()) {
        const ref = el('div', null, 'li-refine');
        for (const [k, l, anw] of VERFEINERN) ref.append(button(l, 'lt-chip', () => void schreiben([{role:'user', content:aiPrompt}, {role:'assistant', content:editor.value + (extraText ? '\n---EXTRA---\n' + extraText : '')}, {role:'user', content:anw + ' Gib nur den überarbeiteten Post aus' + (extraText ? ', danach wieder eine Zeile ---EXTRA--- und die passenden Zusatzangaben.' : '.')}], k)));
        ref.append(button('5 Hooks testen', 'lt-chip', () => void hooks()));
        postBox.append(el('span', 'Verfeinern', 'li-lbl'), ref);
      }
    } else {
      const steps = el('div', null, 'li-steps');
      const cp = button('1 · Prompt kopieren', 'lab-btn', () => void copy(aiPrompt, cp));
      const a1 = el('a', '2 · Claude öffnen ↗', 'lab-btn ghost'); a1.href = 'https://claude.ai/new'; a1.target = '_blank'; a1.rel = 'noopener';
      const a2 = el('a', 'ChatGPT ↗', 'lab-btn ghost'); a2.href = 'https://chatgpt.com/'; a2.target = '_blank'; a2.rel = 'noopener';
      steps.append(cp, a1, a2);
      postBox.append(steps, el('p', '3 · Fertigen Post unten einfügen: Vorschau und Check prüfen dann deinen Text. Bis dahin steht dort ein Sofort-Entwurf ohne KI.', 'li-note'));
    }
    postBox.append(status, editor);
    const ebar = el('div', null, 'lab-bar');
    const cpy = button('Post kopieren', 'lab-btn', () => void copy(editor.value, cpy, editor));
    const sv = button('In „Meine Beiträge“ speichern', 'lab-btn ghost', () => {
      data = saved();
      const ex = extra();
      data.posts.unshift({id:Date.now().toString(36), titel:thema.titel, kat:thema.s, format:o.format, text:editor.value + (ex ? '\n\n---\n' + ex : ''), status:1, at:Date.now()});
      data.posts = data.posts.slice(0, 80); store.set(SKEY, data); renderMine(); notify();
      sv.textContent = 'Gespeichert ✓'; setTimeout(() => { sv.textContent = 'In „Meine Beiträge“ speichern'; }, 1800);
    });
    ebar.append(cpy, sv);
    if (eigen) ebar.append(button('Sofort-Entwurf zurückholen', 'lab-btn ghost', () => { eigen = false; extraText = ''; status.textContent = ''; render(); }));
    postBox.append(ebar, vorschau);
    renderVorschau();
    renderExtras();
  }

  function renderVorschau() {
    if (!thema) return;
    const post = editor.value;
    vorschau.replaceChildren();
    const card = el('div', null, 'li-card');
    const who = el('div', null, 'li-who');
    const d = el('div'); d.append(el('b', profil.name.trim() || 'Dein Name'), el('small', kuerzen(profil.rolle || 'Deine Rolle', 70) + ' · Jetzt'));
    who.append(el('i', initialen(profil.name), 'li-ava'), d);
    const body = el('div', null, 'li-body');
    const kurz = post.length > 210 ? post.slice(0, 210).replace(/\s+\S*$/, '') : post;
    const txt = el('p', kurz);
    body.append(txt);
    if (post.length > 210) {
      const m = button('… mehr anzeigen', 'li-mehr', () => { const open = m.dataset.open !== '1'; txt.textContent = open ? post : kurz; m.textContent = open ? 'weniger anzeigen' : '… mehr anzeigen'; m.dataset.open = open ? '1' : ''; });
      body.append(m);
    }
    card.append(who, body);
    const o = aktuellerOpt();
    if (o.format !== 'text') {
      const media = el('div', null, 'li-media ' + o.format);
      const label = {bild:'Bild · 4:5', karussell:'Karussell · ' + (thema.punkte.length + 2) + ' Folien', umfrage:'Umfrage · 1 Woche'}[o.format];
      media.append(el('span', label), el('b', o.format === 'umfrage' ? kuerzen(thema.frage, 140) : o.format === 'bild' ? 'Dein Foto aus dem Arbeitsalltag' : fill(thema.hook, o.werte, thema)));
      card.append(media);
    }
    const acts = el('div', null, 'li-acts'); for (const a of ['Gefällt mir', 'Kommentieren', 'Teilen']) acts.append(el('span', a));
    card.append(acts);
    const checks = pruefen(post, profil);
    const ok = checks.filter(c => c.ok).length;
    const score = Math.round(ok / checks.length * 100);
    const head = el('div', null, 'li-score-row');
    const ring = el('div', null, 'li-score' + (score >= 90 ? ' gut' : score >= 70 ? ' mittel' : ''));
    ring.style.setProperty('--p', score);
    ring.append(el('b', String(score)));
    const txtBox = el('div');
    txtBox.append(el('b', score >= 90 ? 'Bereit zum Posten' : score >= 70 ? 'Fast fertig' : 'Noch nicht rund'), el('small', `${post.length} Zeichen · Hook ${firstLine(post).length} Zeichen · ${ok} von ${checks.length} Prüfungen`));
    head.append(ring, txtBox);
    const ch = el('div', null, 'li-checks');
    for (const c of [...checks].sort((a, b) => a.ok - b.ok)) { const r = el('div', null, 'li-chk ' + (c.ok ? 'ok' : 'miss')); r.append(el('i', c.ok ? '✓' : '!'), el('span', c.ok ? c.label : c.tip)); ch.append(r); }
    vorschau.append(el('span', 'Vorschau', 'li-lbl li-gap'), card, head, ch);
  }

  function renderExtras() {
    extraBox.replaceChildren(el('h3', '4 · Bild, erster Kommentar und mehr'));
    const o = aktuellerOpt();
    const ex = extra();
    if (ex) extraBox.append(copyBlock({bild:'Bild: Idee, Alt-Text und Bild-Prompt', karussell:'Karussell: Folientexte', umfrage:'Umfrage: Frage und Antworten'}[o.format] || 'Zusatz', ex, false).box);
    else extraBox.append(el('p', 'Ohne Bild: Die erste Zeile trägt den Post. Ein echtes Foto von dir kannst du jederzeit über „Mit Bild“ ergänzen.', 'li-note'));
    if (thema.meldung?.url) extraBox.append(copyBlock('Erster Kommentar mit Quelle', `Quelle: ${thema.meldung.url}\n\nWas mich daran besonders interessiert: [ein Satz von dir]`, false).box);
    if (thema.meldungen) extraBox.append(copyBlock('Erster Kommentar mit Quellen', 'Die Quellen zum Nachlesen:\n' + thema.meldungen.filter(m => m.url).map((m, i) => `${i + 1}. ${m.url}`).join('\n'), false).box);
    const det = el('details', null, 'ak-tip li-more');
    det.append(el('summary', 'Weitere Prompts: ganzes Paket, Kommentare beantworten, Post recyceln'));
    det.append(
      copyBlock('Prompt: Post-Paket mit Hook-Varianten und erstem Kommentar', promptFuer(thema, o, profil, 'chat')).box,
      copyBlock('Prompt: Auf Kommentare antworten', kommentarPrompt(profil)).box,
      copyBlock('Prompt: Erfolgreichen Post recyceln', recyclePrompt(profil)).box,
    );
    extraBox.append(det);
  }

  async function schreiben(eingabe, art) {
    if (!ai) return;
    aiCtl?.abort();
    const ctl = new AbortController(); aiCtl = ctl;
    const stop = postBox.querySelector('.li-stop'); if (stop) stop.hidden = false;
    postBox.querySelectorAll('.li-go, .li-refine button').forEach(b => { b.disabled = true; });
    status.textContent = art ? 'Claude überarbeitet …' : 'Claude denkt nach …';
    editor.classList.add('busy');
    try {
      const {text} = await ai(eingabe, {signal:ctl.signal, cache:false, modelTier:'default', onText:({text}) => {
        editor.value = text.split(EXTRA_TRENNER)[0].trim(); status.textContent = 'Claude schreibt …';
      }});
      const [p, x] = text.split(EXTRA_TRENNER);
      editor.value = p.trim(); extraText = (x || '').trim(); eigen = true;
      status.textContent = 'Fertig. Lies den Post einmal laut: Klingt er nach dir? Dann Platzhalter füllen und posten.';
    } catch (e) {
      if (e?.text) { editor.value = e.text.split(EXTRA_TRENNER)[0].trim(); eigen = true; }
      status.textContent = AI_FEHLER[e?.code] || 'Das hat nicht geklappt. Der Prompt zum Kopieren funktioniert weiter.';
      if (e?.code === 'not_granted') { ai = null; renderProfil(); }
    } finally {
      editor.classList.remove('busy');
      if (aiCtl === ctl) aiCtl = null;
      render();
    }
  }

  async function hooks() {
    if (!ai) return;
    status.textContent = 'Claude sucht stärkere Hooks …';
    try {
      const res = await ai.json(`Hier ist mein LinkedIn-Post:\n"""\n${editor.value}\n"""\n\nSchreibe 5 alternative erste Zeilen (Hooks) in meinem Stil, je höchstens 140 Zeichen, Ich-Form, ohne Floskeln, jede mit einem anderen Ansatz (Zahl aus dem Post, Widerspruch, Frage, Geständnis, Szene). Erfinde keine Fakten.\nAntworte nur als JSON-Array von Strings.`, {modelTier:'quick'});
      const list = (Array.isArray(res) ? res : []).map(String).filter(h => h.trim()).slice(0, 5);
      status.replaceChildren(el('span', 'Hook antippen, um die erste Zeile zu ersetzen:'));
      const box = el('div', null, 'li-hooks');
      for (const h of list) box.append(button(h, 'li-hook', () => {
        const lines = editor.value.split('\n'); const i = lines.findIndex(l => l.trim());
        lines[i < 0 ? 0 : i] = h.trim(); editor.value = lines.join('\n'); eigen = true; status.textContent = 'Hook ersetzt.'; renderVorschau();
      }));
      status.append(box);
    } catch (e) { status.textContent = AI_FEHLER[e?.code] || 'Keine Hooks erhalten. Bitte noch einmal versuchen.'; }
  }

  // 4) Meine Beiträge und Redaktionsplan
  function renderMine() {
    data = saved();
    listBox.replaceChildren();
    const posts = data.posts || [];
    const woche = posts.filter(p => p.status === 3 && Date.now() - (p.pubAt || p.at) < 7 * 864e5).length;
    const head = el('div', null, 'li-plan-head');
    head.append(el('h3', 'Meine Beiträge'), el('span', `${woche} von ${opt.proWoche} diese Woche veröffentlicht`, 'li-goal' + (woche >= opt.proWoche ? ' ok' : '')));
    listBox.append(head);
    if (!posts.length) listBox.append(el('p', 'Gespeicherte Posts erscheinen hier, mit Status von Idee bis Veröffentlicht. Sie bleiben nur auf diesem Gerät.', 'lab-empty'));
    const ul = el('div', null, 'li-mine-list');
    for (const p of posts) {
      const s = saeule(p.kat);
      const row = el('details', null, 'li-post');
      const sm = el('summary');
      const st = button(STATUS[p.status] || STATUS[1], 'li-status s' + p.status, e => { e.preventDefault(); const d = saved(); const x = d.posts.find(q => q.id === p.id); x.status = (x.status + 1) % STATUS.length; if (x.status === 3) x.pubAt = Date.now(); store.set(SKEY, d); renderMine(); notify(); });
      st.title = 'Status weiterschalten';
      const t = el('span', null, 'li-post-t'); t.append(el('b', p.titel), el('small', `${FORMATE[p.format]?.kurz || ''} · ${new Date(p.at).toLocaleDateString('de-DE')}`));
      const dot = el('i', null, 'li-dot'); dot.style.setProperty('--c', s[2]);
      sm.append(dot, t, st);
      row.append(sm);
      const pre = el('pre', p.text);
      const acts = el('div', null, 'lab-bar');
      const c = button('Kopieren', 'lab-btn', () => void copy(p.text, c, pre));
      const del = button('Löschen', 'lab-btn ghost', () => {
        if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Wirklich löschen?'; setTimeout(() => { del.dataset.sure = ''; del.textContent = 'Löschen'; }, 3000); return; }
        const d = saved(); d.posts = d.posts.filter(q => q.id !== p.id); store.set(SKEY, d); renderMine(); notify();
      });
      acts.append(c, del);
      const body = el('div', null, 'li-post-body'); body.append(pre, acts);
      row.append(body);
      ul.append(row);
    }
    listBox.append(ul);
    const planHead = el('div', null, 'li-plan-head');
    planHead.append(el('b', 'Redaktionsplan für 4 Wochen'), segment('Frequenz', [[1, '1×'], [2, '2×'], [3, '3×'], [5, '5× pro Woche']], opt.proWoche, v => { opt.proWoche = v; persist(); renderMine(); }));
    listBox.append(planHead, copyBlock('Prompt: Mein Redaktionsplan mit aktuellen Themen', planPrompt(profil, opt.proWoche)).box);
  }

  // Start
  const erstes = () => wochenThema() || aktuelleThemen()[0] || THEMEN.find(t => profil.saeulen.includes(t.s)) || THEMEN[0];
  thema = erstes();
  if (!aktuelleThemen().length) tab = 'bibliothek';
  renderProfil(); renderTabs(); renderThemen(); renderForm(); render(); renderMine();
  let beruehrt = false;
  root.addEventListener('pointerdown', () => { beruehrt = true; }, {once:true});
  root.addEventListener('keydown', () => { beruehrt = true; }, {once:true});
  document.addEventListener('kompass:radar', () => {
    if (!beruehrt && !eigen && thema.s !== 'aktuell') { const t = erstes(); if (t.s === 'aktuell') { thema = t; tab = 'aktuell'; renderForm(); render(); } }
    renderTabs(); renderThemen(); renderMine();
  });
  document.addEventListener('kompass:feeds', () => { renderTabs(); if (tab === 'aktuell' && !suche) renderThemen(); });
  document.addEventListener('kompass:page', e => { if (e.detail?.page === 'vertrieb') window.kompassRadar?.loadFeeds?.(); });
  if (location.hash === '#vertrieb') setTimeout(() => window.kompassRadar?.loadFeeds?.(), 800);

  // Claude direkt (nur im Claude-Artifact verfügbar)
  if (window.claude?.use) {
    Promise.resolve(window.claude.use('sample')).then(fn => { if (typeof fn === 'function') { ai = fn; renderProfil(); renderThemen(); render(); } }).catch(() => {});
  }
}

const stats = () => { const p = saved().posts || []; return [[THEMEN.length + aktuelleThemen().length + ANLAESSE.length, 'Themen'], [p.length, 'Entwürfe'], [p.filter(x => x.status === 3).length, 'veröffentlicht']]; };
window.kompassLinkedIn = {THEMEN, ANLAESSE, SAEULEN, WINKEL, FORMATE, entwurf, promptFuer, ideenPrompt, planPrompt, pruefen, bildTeil, themaAusMeldung, anlaesseFuer, profilStaerke, PROFIL_DEFAULT, stats};
build();
})();
