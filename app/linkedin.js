// LinkedIn-Studio: Themen mit fertigen Prompts, Sofort-Entwurf im Browser, Vorschau,
// Post-Check und eigene Sammlung. Mit oder ohne Bild, als Text-, Bild- oder Karussell-Post.
// Neue Themen: einfach einen Eintrag in THEMEN ergänzen (Felder siehe erster Eintrag).
(() => {
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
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

// ---------------------------------------------------------------------
// Kategorien, Zielgruppen und Themen
// ---------------------------------------------------------------------
const KATEGORIEN = [
  ['firma',   'Firmenkunden & Dienstrad', '#22d39a'],
  ['produkt', 'Produkte & Neuheiten',     '#3cc8f0'],
  ['service', 'Werkstatt & Service',      '#ffc24a'],
  ['wissen',  'Wissen & Tipps',           '#b98cff'],
  ['team',    'Team & Einblicke',         '#ff7ac0'],
  ['saison',  'Saison & Anlässe',         '#ff9a3d'],
  ['branche', 'Branche & Meinung',        '#7d8cff'],
  ['aktuell', 'Aus dem KI-Radar',         '#ff5d84'],
];
const ZIELGRUPPEN = {
  arbeitgeber:'Geschäftsführung und Personalverantwortliche in Unternehmen der Region',
  privat:'Privatkundinnen und -kunden in der Region, die ein Rad oder E-Bike suchen',
  pendler:'Berufspendler, die über ein Dienstrad oder E-Bike nachdenken',
  gewerbe:'Gewerbetreibende, Lieferdienste und Handwerksbetriebe',
  bewerber:'Fachkräfte und Auszubildende, die einen Job im Fahrradhandel suchen',
  netzwerk:'Netzwerk aus Branche, Partnern und Lieferanten',
};
const ZIELE = {leads:'Anfragen und Termine gewinnen (Leads)', reichweite:'Sichtbarkeit und Reichweite', vertrauen:'Vertrauen und Fachkompetenz zeigen', recruiting:'Bewerbungen gewinnen'};

// Ein Thema: id, kat, titel, ziel, zg (Zielgruppe), idee, felder [[key, Label, Platzhalter]],
// hook, punkte (mit {key}-Platzhaltern), schluss (optional), cta (Schlüssel aus CTAS), tags, bild
const THEMEN = [
  {id:'dienstrad-benefit', kat:'firma', titel:'Dienstrad als Arbeitgeber-Vorteil', ziel:'leads', zg:'arbeitgeber',
   idee:'Warum ein Dienstrad-Programm Mitarbeitende bindet und wie einfach der Start ist.',
   felder:[['vorteil', 'Wichtigster Vorteil für Arbeitgeber', 'z. B. kaum Aufwand, Leasing läuft über die Gehaltsumwandlung'], ['ablauf', 'So läuft die Einführung bei euch', 'z. B. Info-Termin, Probefahrt-Tag im Betrieb, Bestellung, Übergabe']],
   hook:'Ein Benefit, den Mitarbeitende jeden Morgen nutzen: das Dienstrad.',
   punkte:['{vorteil}', 'So läuft es mit uns: {ablauf}', 'Nach der Übergabe kümmert sich unsere Werkstatt um Inspektion und Reparaturen.'],
   schluss:'Gerade für kleinere und mittlere Betriebe ist das ein Vorteil, der sofort spürbar ist.',
   cta:'info', tags:['Dienstrad', 'Mitarbeiterbenefit', 'BetrieblicheMobilität'], bild:'Mehrere Mitarbeitende mit ihren Diensträdern vor einem Firmengebäude am Morgen, natürliches Licht, authentisch, keine erkennbaren Logos'},
  {id:'probefahrt-tag', kat:'firma', titel:'Probefahrt-Tag im Betrieb', ziel:'leads', zg:'arbeitgeber',
   idee:'Ihr kommt mit Testrädern in die Firma, Mitarbeitende fahren Probe.',
   felder:[['anzahl', 'Wie viele Räder ihr mitbringt', 'z. B. 15 Räder von City bis Lastenrad'], ['dauer', 'Dauer und Aufwand für die Firma', 'z. B. 3 Stunden, nur ein Parkplatz nötig']],
   hook:'Wir bringen die Testräder direkt auf Ihren Firmenparkplatz.',
   punkte:['{anzahl} zum Ausprobieren, vom Stadtrad bis zum Lastenrad.', '{dauer}', 'Vor Ort beraten wir zu Größe, Akku und Dienstrad-Leasing.'],
   schluss:'Der einfachste Weg, ein Dienstrad-Programm im Team bekannt zu machen.',
   cta:'info', tags:['Dienstrad', 'Probefahrt', 'Gesundheitsmanagement'], bild:'Reihe von E-Bikes und einem Lastenrad auf einem Firmenparkplatz, Menschen in Arbeitskleidung beim Testen, sonniger Tag'},
  {id:'leasing-mythen', kat:'firma', titel:'Drei Mythen zum Dienstrad-Leasing', ziel:'vertrauen', zg:'pendler',
   idee:'Häufige Missverständnisse klar und kurz auflösen.',
   felder:[['mythos1', 'Mythos 1 und die Wahrheit', 'z. B. „Nur für Großkonzerne“ – geht schon ab einem Mitarbeitenden'], ['mythos2', 'Mythos 2 und die Wahrheit', 'z. B. „Nur E-Bikes“ – auch normale Räder und Zubehör']],
   hook:'„Dienstrad-Leasing? Lohnt sich doch nur bei großen Firmen.“ Stimmt nicht.',
   punkte:['{mythos1}', '{mythos2}', 'Was genau möglich ist, hängt vom Arbeitgeber und vom Leasinganbieter ab. Wir rechnen das gern im Einzelfall durch.'],
   cta:'dm', tags:['Dienstrad', 'Leasing', 'EBike'], bild:'Infografik-Stil: drei Sprechblasen mit Fragezeichen, daneben ein E-Bike, ruhige Farben, viel Weißraum'},
  {id:'lastenrad-gewerbe', kat:'firma', titel:'Lastenrad für Gewerbe und Handwerk', ziel:'leads', zg:'gewerbe',
   idee:'Lastenräder als Alternative zum Lieferwagen in der Stadt.',
   felder:[['einsatz', 'Typischer Einsatz', 'z. B. Handwerker mit Werkzeug, Bäckerei-Lieferungen'], ['fakt', 'Konkrete Angabe zum Rad', 'z. B. bis 200 kg zulässiges Gesamtgewicht, abschließbare Box']],
   hook:'Parkplatzsuche kostet Zeit. Ein Lastenrad parkt vor der Tür.',
   punkte:['Einsatz: {einsatz}', '{fakt}', 'Auch Lastenräder lassen sich leasen, gewerblich oder als Dienstrad.'],
   cta:'info', tags:['Lastenrad', 'Gewerbe', 'LetzteMeile'], bild:'E-Lastenrad mit Transportbox vor einem Handwerksbetrieb in der Innenstadt, Mensch in Arbeitskleidung lädt Werkzeug ein'},
  {id:'b2b-erfolg', kat:'firma', titel:'Erfolgsgeschichte Firmenkunde (anonym)', ziel:'leads', zg:'arbeitgeber',
   idee:'Wie ein Betrieb das Dienstrad eingeführt hat, ohne Namen zu nennen (oder nur mit Freigabe).',
   felder:[['firma', 'Art des Betriebs (anonym)', 'z. B. Ingenieurbüro mit 40 Beschäftigten'], ['ergebnis', 'Ergebnis', 'z. B. 12 Räder im ersten Monat, zweiter Bestelltag geplant']],
   hook:'Vor drei Monaten kam die Frage: „Ist ein Dienstrad bei uns überhaupt sinnvoll?“',
   punkte:['Der Betrieb: {firma}', 'Ergebnis: {ergebnis}', 'Was geholfen hat: ein kurzer Info-Termin und ein Probefahrt-Tag direkt vor Ort.'],
   cta:'info', tags:['Dienstrad', 'Kundenstimme', 'Mittelstand'], bild:'Übergabe mehrerer neuer Räder an ein Team, Menschen von hinten oder unkenntlich, keine Firmenlogos'},
  {id:'neuheit', kat:'produkt', titel:'Neues Modell im Laden', ziel:'reichweite', zg:'privat',
   idee:'Ein neues Rad vorstellen, mit drei harten Fakten statt Werbesprache.',
   felder:[['modell', 'Modell', 'z. B. Velora Trekking E7'], ['fakten', 'Drei Fakten mit Einheit', 'z. B. 625 Wh, 75 Nm, 25 kg'], ['fuerwen', 'Für wen es passt', 'z. B. Pendler mit 20 km Arbeitsweg']],
   hook:'Neu bei uns: {modell}.',
   punkte:['Die Fakten: {fakten}', 'Passt besonders für: {fuerwen}', 'Ab sofort zur Probefahrt im Laden.'],
   cta:'termin', tags:['EBike', 'Neuheit', 'Fahrradhandel'], bild:'Das neue Rad freigestellt im Laden vor neutraler Wand, Seitenansicht, gutes Licht'},
  {id:'vergleich', kat:'produkt', titel:'Zwei Räder im Vergleich', ziel:'vertrauen', zg:'privat',
   idee:'Ehrlicher Vergleich: welches Rad für welchen Einsatz.',
   felder:[['rad1', 'Rad A und seine Stärke', 'z. B. City-E-Bike: leicht, Nabenschaltung, wenig Wartung'], ['rad2', 'Rad B und seine Stärke', 'z. B. Trekking-E-Bike: größerer Akku, mehr Reichweite']],
   hook:'Die häufigste Frage im Laden: „Welches der beiden soll ich nehmen?“',
   punkte:['{rad1}', '{rad2}', 'Unsere Faustregel: erst den Einsatz klären, dann das Modell wählen.'],
   cta:'kommentar', tags:['EBike', 'Kaufberatung', 'Fahrrad'], bild:'Zwei E-Bikes nebeneinander im Laden, gleiche Perspektive, ruhiger Hintergrund'},
  {id:'akku', kat:'wissen', titel:'Akku richtig pflegen im Winter', ziel:'vertrauen', zg:'privat',
   idee:'Praktische Tipps, die Fragen in der Werkstatt vermeiden.',
   felder:[['tipp', 'Wichtigster Tipp', 'z. B. bei 30–60 % Ladung und Zimmertemperatur lagern']],
   hook:'Kalt, leer, vergessen: so verliert ein E-Bike-Akku im Winter Kapazität.',
   punkte:['{tipp}', 'Nicht bei Frost laden, Akku vorher ins Warme bringen.', 'Kontakte trocken halten und vor dem Saisonstart einmal durchsehen lassen.'],
   cta:'kommentar', tags:['EBike', 'Akku', 'Wintertipps'], bild:'E-Bike-Akku auf einem Holzregal in einem warmen Innenraum, daneben ein Ladegerät'},
  {id:'groesse', kat:'wissen', titel:'Die richtige Rahmengröße', ziel:'vertrauen', zg:'privat',
   idee:'Warum Größe wichtiger ist als die Farbe und wie man sie findet.',
   felder:[['faustregel', 'Eure Faustregel', 'z. B. Schrittlänge × 0,66 für Trekkingräder']],
   hook:'Das teuerste Rad bringt nichts, wenn die Größe nicht passt.',
   punkte:['Faustregel: {faustregel}', 'Körpergröße allein reicht nicht, die Schrittlänge entscheidet mit.', 'Am sichersten: kurz vermessen und Probe fahren.'],
   cta:'termin', tags:['Fahrrad', 'Kaufberatung', 'Ergonomie'], bild:'Beratung im Laden: Mitarbeiter misst die Schrittlänge einer Kundin, freundliche Atmosphäre'},
  {id:'reichweite', kat:'wissen', titel:'Was Reichweitenangaben wirklich bedeuten', ziel:'vertrauen', zg:'pendler',
   idee:'Herstellerangaben einordnen: Gelände, Gewicht, Temperatur, Unterstützung.',
   felder:[['beispiel', 'Rechenbeispiel', 'z. B. 625 Wh reichen im Alltag oft für 60–100 km']],
   hook:'„Bis zu 140 km Reichweite“ – und warum es im Alltag oft weniger sind.',
   punkte:['{beispiel}', 'Größte Einflüsse: Unterstützungsstufe, Steigungen, Gesamtgewicht und Kälte.', 'Für Pendler zählt: Arbeitsweg × 2 plus Reserve.'],
   cta:'kommentar', tags:['EBike', 'Reichweite', 'Pendeln'], bild:'Display eines E-Bikes mit Reichweitenanzeige, im Hintergrund eine Landstraße'},
  {id:'inspektion', kat:'service', titel:'Inspektion vor der Saison', ziel:'leads', zg:'privat',
   idee:'Werkstatttermine füllen, bevor der Frühling kommt.',
   felder:[['inhalt', 'Was in der Inspektion steckt', 'z. B. Bremsen, Kette, Software-Update, Sicherheitscheck'], ['termin', 'Verfügbarkeit', 'z. B. Termine ab nächster Woche, Dauer 1 Tag']],
   hook:'Im März sind die Werkstätten voll. Jetzt ist der beste Moment.',
   punkte:['Drin ist: {inhalt}', '{termin}', 'Für E-Bikes aller Marken.'],
   cta:'termin', tags:['Fahrradwerkstatt', 'Inspektion', 'EBike'], bild:'Mechaniker in der Werkstatt stellt Bremsen an einem E-Bike im Montageständer ein, Werkzeugwand im Hintergrund'},
  {id:'werkstatt-blick', kat:'service', titel:'Blick in die Werkstatt', ziel:'vertrauen', zg:'privat',
   idee:'Ein typischer Fall aus der Werkstatt, verständlich erklärt.',
   felder:[['fall', 'Der Fall', 'z. B. quietschende Bremse nach Regenfahrt'], ['loesung', 'Die Lösung', 'z. B. Beläge gereinigt, Scheibe entfettet, 20 Minuten']],
   hook:'Heute auf dem Montageständer: {fall}.',
   punkte:['Ursache und Lösung: {loesung}', 'Unser Tipp, damit es nicht wieder passiert, steht im ersten Kommentar.'],
   cta:'kommentar', tags:['Fahrradwerkstatt', 'Reparatur', 'Fahrrad'], bild:'Nahaufnahme einer Scheibenbremse in der Werkstatt, Hände mit Werkzeug'},
  {id:'team-vorstellung', kat:'team', titel:'Teammitglied vorstellen', ziel:'vertrauen', zg:'privat',
   idee:'Ein Gesicht aus dem Team, nur mit Einwilligung.',
   felder:[['person', 'Rolle (Vorname nur mit Einwilligung)', 'z. B. unser Werkstattleiter'], ['fakt', 'Was die Person besonders macht', 'z. B. seit 12 Jahren dabei, Spezialist für Lastenräder']],
   hook:'Wer bei uns Ihr Rad in die Hand nimmt: {person}.',
   punkte:['{fakt}', 'Am liebsten an der Arbeit: Lösungen finden, die im Alltag halten.'],
   cta:'keiner', tags:['TeamFahrradhandel', 'Handwerk', 'Fahrrad'], bild:'Porträt einer Mitarbeiterin oder eines Mitarbeiters in der Werkstatt, natürliches Licht, Einwilligung liegt vor'},
  {id:'ausbildung', kat:'team', titel:'Ausbildung oder Job im Fahrradhandel', ziel:'recruiting', zg:'bewerber',
   idee:'Offene Stelle oder Ausbildungsplatz menschlich vorstellen.',
   felder:[['stelle', 'Stelle', 'z. B. Zweiradmechatroniker/in (m/w/d)'], ['bieten', 'Was ihr bietet', 'z. B. Dienstrad, feste Arbeitszeiten, Weiterbildung zu E-Antrieben']],
   hook:'Wir suchen Menschen, die Technik mögen und gern mit Kunden sprechen.',
   punkte:['Gesucht: {stelle}', 'Wir bieten: {bieten}', 'Bewerbung gern unkompliziert per Nachricht.'],
   cta:'dm', tags:['Ausbildung', 'Zweiradmechatroniker', 'Jobs'], bild:'Auszubildende in der Werkstatt mit Ausbilder an einem E-Bike, positive Stimmung'},
  {id:'fruehling', kat:'saison', titel:'Saisonstart im Frühling', ziel:'leads', zg:'privat',
   idee:'Saisonstart nutzen: Probefahrten, Beratung, Inspektion.',
   felder:[['aktion', 'Was ihr anbietet', 'z. B. Probefahrt-Wochenende mit 40 Rädern']],
   hook:'Die Tage werden länger. Zeit, aufs Rad zu steigen.',
   punkte:['{aktion}', 'Beratung zu Größe, Einsatz und Dienstrad-Leasing.', 'Wer früh kommt, hat die größte Auswahl.'],
   cta:'termin', tags:['Fahrradsaison', 'EBike', 'Frühling'], bild:'Sonniger Frühlingstag, Räder vor dem Laden aufgereiht, blühende Bäume'},
  {id:'winter', kat:'saison', titel:'Mit dem Rad durch den Winter', ziel:'vertrauen', zg:'pendler',
   idee:'Sicher pendeln in der dunklen Jahreszeit.',
   felder:[['tipp', 'Wichtigster Tipp', 'z. B. Licht mit Straßenzulassung und Reflektoren am Körper']],
   hook:'Dunkel um 17 Uhr? Mit drei Dingen bleibt das Pendeln sicher.',
   punkte:['{tipp}', 'Reifen mit gutem Profil und etwas weniger Luftdruck.', 'Bremsen und Licht einmal vor dem Winter prüfen lassen.'],
   cta:'termin', tags:['Pendeln', 'Winter', 'Verkehrssicherheit'], bild:'Radfahrer mit heller Beleuchtung auf einem Radweg in der Abenddämmerung, Winterstimmung'},
  {id:'jahresende', kat:'saison', titel:'Jahresende: Dienstrad noch in diesem Jahr?', ziel:'leads', zg:'arbeitgeber',
   idee:'Planung fürs neue Jahr: Dienstrad-Programm zum Jahresstart einführen.',
   felder:[['termin', 'Was bis wann möglich ist', 'z. B. Info-Termine noch bis 19.12., Start im Januar']],
   hook:'Neues Jahr, neuer Benefit: Wer jetzt plant, startet im Januar.',
   punkte:['{termin}', 'Wir begleiten Einführung, Probefahrt-Tag und Übergabe.'],
   cta:'info', tags:['Dienstrad', 'Personal', 'Jahresplanung'], bild:'Kalender auf einem Schreibtisch, daneben ein Fahrradhelm, warmes Licht'},
  {id:'ki-handel', kat:'branche', titel:'Wie KI-Assistenten Fahrräder empfehlen', ziel:'reichweite', zg:'netzwerk',
   idee:'Einordnung: Kunden fragen ChatGPT & Co. Was das für Händler bedeutet.',
   felder:[['beobachtung', 'Eure Beobachtung', 'z. B. Kunden kommen mit KI-Vergleichen in den Laden'], ['massnahme', 'Was ihr deshalb tut', 'z. B. vollständige Produktdaten, Fragen auf jeder Produktseite']],
   hook:'Immer mehr Kunden fragen erst die KI, dann den Händler.',
   punkte:['Unsere Beobachtung: {beobachtung}', 'Was wir deshalb tun: {massnahme}', 'Beratung vor Ort wird dadurch nicht weniger wichtig, sondern gezielter.'],
   cta:'kommentar', tags:['KI', 'Einzelhandel', 'Fahrradhandel'], bild:'Smartphone mit Chat-Oberfläche neben einem E-Bike im Laden, neutrale Darstellung'},
  {id:'mobilitaet', kat:'branche', titel:'Mobilität in der Region', ziel:'reichweite', zg:'netzwerk',
   idee:'Haltung zeigen: Radwege, Pendeln, Lastenrad in der Stadt.',
   felder:[['these', 'Eure These', 'z. B. Lastenräder ersetzen in der Innenstadt jede zweite Kurzstrecke']],
   hook:'{these}',
   punkte:['Was wir im Laden sehen: Immer mehr Familien und Betriebe fragen nach Alternativen zum Auto.', 'Was es dafür braucht: sichere Wege, Abstellplätze und gute Beratung.'],
   cta:'kommentar', tags:['Mobilitätswende', 'Radverkehr', 'Lastenrad'], bild:'Radweg in einer Stadt mit mehreren Radfahrenden und einem Lastenrad, Alltagsszene'},
];

const CTAS = {
  termin:{label:'Probefahrt oder Termin', sie:'Lust auf eine Probefahrt? Termin per Nachricht oder über den Link im ersten Kommentar.', du:'Lust auf eine Probefahrt? Schreib mir oder buch direkt über den Link im ersten Kommentar.'},
  info:{label:'Info-Termin für Arbeitgeber', sie:'Sie möchten wissen, ob das für Ihr Team passt? Schreiben Sie mir für einen 20-minütigen Info-Termin.', du:'Du willst wissen, ob das für dein Team passt? Schreib mir für einen 20-minütigen Info-Termin.'},
  dm:{label:'Direktnachricht', sie:'Fragen dazu? Schreiben Sie mir gern direkt.', du:'Fragen dazu? Schreib mir gern direkt.'},
  kommentar:{label:'Frage in die Kommentare', sie:'Wie sehen Sie das? Ich freue mich auf Ihre Erfahrungen in den Kommentaren.', du:'Wie siehst du das? Ich freu mich auf deine Erfahrungen in den Kommentaren.'},
  link:{label:'Link im ersten Kommentar', sie:'Alle Details finden Sie über den Link im ersten Kommentar.', du:'Alle Details findest du über den Link im ersten Kommentar.'},
  keiner:{label:'Ohne Aufforderung', sie:'', du:''},
};
const FORMATE = {
  text:{label:'Ohne Bild', kurz:'Text', info:'Reiner Text-Post. Lebt von einer starken ersten Zeile.'},
  bild:{label:'Mit Bild', kurz:'Bild', info:'Ein Bild (am besten 1080 × 1350 Pixel, Hochformat). Mit Bildidee, Bild-Prompt und Alt-Text.'},
  karussell:{label:'Karussell', kurz:'Karussell', info:'Mehrere Folien als PDF-Dokument. Gut für Tipps und Ablauf-Erklärungen.'},
};
const LAENGEN = {kurz:['Kurz', 'unter 600 Zeichen'], mittel:['Mittel', '900 bis 1.300 Zeichen'], lang:['Lang', '1.500 bis 2.200 Zeichen']};
const TONE = {sachlich:'sachlich und kompetent', nahbar:'persönlich und nahbar', meinung:'meinungsstark, aber respektvoll'};
const STATUS = ['Idee', 'Entwurf', 'Geplant', 'Veröffentlicht'];

// Themen aus dem KI-Radar (Vertrieb, Markt, Regeln) als Aufhänger für Branchen-Posts
function radarThemen() {
  const items = window.kompassRadar?.items || [];
  return items
    .filter(i => /Vertrieb|Unternehmen & Markt|Politik & Regulierung|Produkt|Agent/.test(i.type))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.hot === true) - (a.hot === true))
    .slice(0, 10)
    .map((i, n) => ({id:'radar-' + n, kat:'aktuell', titel:i.title, ziel:'reichweite', zg:'netzwerk', quelle:i.url,
      idee:'Aktuelle Meldung einordnen: Was bedeutet das für Fahrradhandel und Kunden?',
      felder:[['meldung', 'Die Meldung in einem Satz', i.summary.split(/(?<=\.)\s/)[0]], ['einordnung', 'Eure Einordnung für Kunden oder Branche', 'z. B. Warum wir deshalb unsere Produktdaten pflegen']],
      hook:'Neu im Markt: ' + i.title.replace(/\.$/, '') + '.',
      punkte:['Kurz gesagt: {meldung}', 'Unsere Einordnung: {einordnung}', 'Quelle im ersten Kommentar.'],
      cta:'kommentar', tags:['KI', 'Handel', 'Fahrradhandel'], bild:'Sachliche Illustration zum Thema: ' + i.title}));
}
const alleThemen = () => [...THEMEN, ...radarThemen()];

// ---------------------------------------------------------------------
// Texte erzeugen
// ---------------------------------------------------------------------
const fill = (s, werte) => s.replace(/\{(\w+)\}/g, (_, k) => (werte[k] || '').trim() || `[${k}]`);
const firstLine = t => t.split('\n').find(l => l.trim()) || '';

function entwurf(thema, opt) {
  const w = opt.werte;
  const bullet = opt.emojis ? '✅ ' : '→ ';
  const punkte = thema.punkte.map(p => fill(p, w)).filter(p => p && !/^\[\w+\]$/.test(p));
  const take = opt.laenge === 'kurz' ? punkte.slice(0, 2) : punkte;
  const teile = [fill(thema.hook, w), '', ...take.map(p => bullet + p)];
  if (opt.laenge !== 'kurz' && thema.schluss) teile.push('', thema.schluss);
  if (opt.notizen.trim()) teile.push('', opt.notizen.trim());
  if (opt.laenge === 'lang') teile.push('', '[Hier ein persönliches Erlebnis aus dem Laden oder der Werkstatt ergänzen, zwei bis drei Sätze.]');
  const cta = CTAS[opt.cta]?.[opt.anrede] || '';
  if (cta) teile.push('', cta);
  const tags = [...thema.tags, ...(opt.regionTag.trim() ? [opt.regionTag.trim().replace(/^#/, '')] : [])].slice(0, 5).map(t => '#' + t.replace(/\s+/g, ''));
  teile.push('', tags.join(' '));
  const post = teile.join('\n').replace(/\n{3,}/g, '\n\n');
  return post;
}

function bildTeil(thema, opt) {
  if (opt.format === 'text') return '';
  if (opt.format === 'bild') return [
    'Bildidee: ' + thema.bild + '.',
    'Alt-Text: ' + (fill(thema.hook, opt.werte).replace(/[„“"]/g, '').slice(0, 110)),
    'Bild-Prompt (für ChatGPT, Gemini oder Canva): Fotorealistisches Bild im Hochformat 4:5: ' + thema.bild + ', Fahrradfachhandel in Deutschland, natürliche Farben, keine Texte im Bild, keine Markenlogos, keine erkennbaren echten Personen.',
    'Hinweis: Echte Fotos aus Laden und Werkstatt wirken meist glaubwürdiger. Ein fotorealistisches KI-Bild als KI-generiert kennzeichnen.',
  ].join('\n');
  const w = opt.werte;
  const folien = [fill(thema.hook, w), ...thema.punkte.map(p => fill(p, w)), CTAS[opt.cta]?.[opt.anrede] || 'Mehr dazu im Laden.'];
  return folien.map((f, i) => `Folie ${i + 1}${i === 0 ? ' (Titel)' : i === folien.length - 1 ? ' (Abschluss)' : ''}: ${f}`).join('\n') +
    '\n\nGestaltung: 1080 × 1350 Pixel, eine Aussage pro Folie, große Schrift, eure Farben. Als PDF hochladen und einen Titel für das Dokument vergeben.';
}

function promptFuer(thema, opt) {
  const w = opt.werte;
  const fakten = thema.felder.map(([k, l]) => `- ${l}: ${(w[k] || '').trim() || '[nicht angegeben – bitte nichts erfinden, Stelle markieren]'}`).join('\n');
  const format = opt.format === 'text' ? 'Text-Post ohne Bild' : opt.format === 'bild' ? 'Post mit einem Bild' : 'Karussell (PDF-Dokument mit Folien)';
  const liefer = opt.format === 'text' ? '4. Einen Vorschlag für den ersten eigenen Kommentar (z. B. Link oder Zusatztipp).'
    : opt.format === 'bild' ? '4. Bildidee (was zu sehen ist, Hochformat 4:5), einen Bild-Prompt für einen Bildgenerator ohne Text im Bild und ohne echte Personen, einen Alt-Text mit höchstens 120 Zeichen und einen Hinweis, ob ein echtes Foto besser wäre.'
    : '4. Ein Karussell mit 6 bis 8 Folien: Titelfolie, Inhaltsfolien mit Überschrift (höchstens 6 Wörter) und 1 bis 2 Sätzen, Abschlussfolie mit Handlungsaufforderung. Dazu ein kurzer Begleittext für den Post.';
  return `Du bist LinkedIn-Ghostwriter für einen Fahrrad- und E-Bike-Fachhandel mit Werkstatt, der an Privatkunden und Firmenkunden (Dienstrad-Leasing) verkauft.

Absender: ${opt.absender === 'person' ? 'persönliches Profil einer Person aus dem Vertrieb (Ich-Form)' : 'Unternehmensseite (Wir-Form)'}
Zielgruppe: ${ZIELGRUPPEN[opt.zg] || ZIELGRUPPEN[thema.zg]}
Ziel: ${ZIELE[thema.ziel]}
Thema: ${thema.titel} – ${thema.idee}
Format: ${format}
Tonalität: ${TONE[opt.ton]} · Anrede: ${opt.anrede === 'sie' ? 'Sie' : 'du'} · Länge: ${LAENGEN[opt.laenge][1]} · Emojis: ${opt.emojis ? 'sparsam, höchstens drei' : 'keine'}
Handlungsaufforderung: ${CTAS[opt.cta]?.label || 'keine'}
${thema.quelle ? 'Quelle der Meldung: ' + thema.quelle + '\n' : ''}
Fakten (nur diese verwenden):
${fakten}${opt.notizen.trim() ? '\n- Eigene Stichpunkte: ' + opt.notizen.trim() : ''}

Regeln:
- Die erste Zeile ist der Hook: höchstens 140 Zeichen, weckt Neugier ohne Clickbait.
- Kurze Absätze mit 1 bis 2 Sätzen, viel Weißraum, gut auf dem Handy lesbar.
- Keine Links im Post-Text (Link gehört in den ersten Kommentar).
- Keine erfundenen Zahlen, Preise, Leasingraten, Kundennamen oder Zitate. Keine Superlative ohne Beleg.
- Keine echten Kundendaten. Personen nur nennen, wenn eine Einwilligung vorliegt.
- 3 bis 5 passende Hashtags am Ende${opt.regionTag.trim() ? ', darunter #' + opt.regionTag.trim().replace(/^#/, '') : ''}.

Liefere:
1. Drei Hook-Varianten (sachlich, neugierig, persönlich).
2. Den fertigen Post mit der stärksten Variante.
3. Die Hashtags.
${liefer}
5. Den besten Zeitpunkt zum Posten für diese Zielgruppe und eine Idee für eine Folgefrage, wenn jemand kommentiert.`;
}

function planPrompt(opt) {
  const kats = KATEGORIEN.filter(([k]) => k !== 'aktuell').map(k => k[1]).join(', ');
  return `Erstelle einen LinkedIn-Redaktionsplan für 4 Wochen für einen Fahrrad- und E-Bike-Fachhandel mit Werkstatt, der Privat- und Firmenkunden (Dienstrad-Leasing) gewinnen will.
- ${opt.proWoche} Beiträge pro Woche, ${opt.absender === 'person' ? 'vom persönlichen Profil einer Vertriebsperson' : 'von der Unternehmensseite'}.
- Mischung aus diesen Themenfeldern: ${kats}.
- Mindestens ein Beitrag pro Woche zielt auf Firmenkunden und Leads (Info-Termin, Probefahrt-Tag im Betrieb).
- Abwechselnd ohne Bild, mit Bild und als Karussell.
- Berücksichtige die Jahreszeit (heute: ${new Date().toLocaleDateString('de-DE', {day:'numeric', month:'long', year:'numeric'})}).

Gib eine Tabelle aus: Woche, Tag, Themenfeld, Arbeitstitel, Format (ohne Bild/mit Bild/Karussell), Ziel (Leads/Reichweite/Vertrauen/Recruiting), Hook-Idee, benötigtes Material (z. B. Foto aus der Werkstatt).
Danach: drei Kennzahlen, die wir wöchentlich messen sollten, und wie wir Anfragen aus LinkedIn innerhalb von 15 Minuten beantworten.`;
}

function pruefen(post, opt) {
  const hook = firstLine(post);
  const tags = (post.match(/#[\wÄÖÜäöüß]+/g) || []).length;
  const offen = (post.match(/\[[^\]]+\]/g) || []).length;
  return [
    {ok:hook.length > 0 && hook.length <= 140, label:'Hook unter 140 Zeichen', tip:`Erste Zeile hat ${hook.length} Zeichen. Vor „… mehr anzeigen“ sind auf dem Handy nur etwa 140 Zeichen sichtbar.`},
    {ok:post.length <= 3000, label:'Unter 3.000 Zeichen', tip:`${post.length} Zeichen – LinkedIn erlaubt höchstens 3.000.`},
    {ok:tags >= 3 && tags <= 5, label:'3 bis 5 Hashtags', tip:`${tags} Hashtags gefunden.`},
    {ok:!/https?:\/\//i.test(post), label:'Kein Link im Text', tip:'Links im Post senken oft die Reichweite. Besser in den ersten Kommentar.'},
    {ok:opt.cta === 'keiner' || /nachricht|schreib|kommentar|termin|link/i.test(post), label:'Klare Handlungsaufforderung', tip:'Am Ende sagen, was Leser tun sollen: Termin, Nachricht, Kommentar.'},
    {ok:offen === 0, label:'Alle Platzhalter gefüllt', tip:`${offen} Stelle(n) in eckigen Klammern noch ausfüllen.`},
    {ok:!/\b(Herr|Frau)\s+[A-ZÄÖÜ]/.test(post), label:'Keine Kundennamen', tip:'Namen nur mit schriftlicher Einwilligung nennen.'},
    {ok:!/(€|euro)\b|\d+\s?%\s?rabatt/i.test(post), label:'Keine Preise oder Rabatte', tip:'Preise veralten und wirken auf LinkedIn schnell wie Werbung. Lieber auf Beratung verweisen.'},
  ];
}

// ---------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------
const SKEY = 'kompass-linkedin';
const saved = () => store.get(SKEY, {posts:[], opt:{}});
const DEF_OPT = {format:'bild', laenge:'mittel', ton:'sachlich', anrede:'sie', absender:'firma', emojis:false, cta:null, zg:null, regionTag:'', notizen:'', werte:{}, proWoche:2};

function build() {
  const root = document.getElementById('li-app');
  if (!root) return;
  let data = saved();
  let opt = {...DEF_OPT, ...data.opt, werte:{}, notizen:''};
  let kat = 'firma', thema = THEMEN[0], showAll = false, moreOpen = false;

  const wrap = el('div', null, 'li-studio');
  const left = el('div', null, 'li-col');
  const right = el('div', null, 'li-col li-out');
  wrap.append(left, right);
  const listBox = el('div', null, 'box li-mine');
  root.append(wrap, listBox);

  // 1) Themen
  const themenBox = el('div', null, 'box');
  const katBar = el('div', null, 'li-kats');
  const themenList = el('div', null, 'li-topics');
  themenBox.append(el('h3', '1 · Thema wählen'), katBar, themenList);
  function renderKats() {
    katBar.replaceChildren();
    const alle = alleThemen();
    for (const [k, l, c] of KATEGORIEN) {
      const n = alle.filter(t => t.kat === k).length;
      if (!n) continue;
      const b = el('button', null, 'li-kat' + (k === kat ? ' on' : '')); b.type = 'button';
      b.style.setProperty('--c', c); b.setAttribute('aria-pressed', k === kat);
      b.append(el('span', l), el('b', String(n)));
      b.addEventListener('click', () => { kat = k; showAll = false; renderKats(); renderThemen(); });
      katBar.append(b);
    }
  }
  function renderThemen() {
    themenList.replaceChildren();
    const liste = alleThemen().filter(t => t.kat === kat);
    const max = showAll ? liste.length : 6;
    for (const t of liste.slice(0, max)) {
      const b = el('button', null, 'li-topic' + (t.id === thema.id ? ' on' : '')); b.type = 'button';
      b.append(el('b', t.titel), el('span', t.idee), el('small', ZIELE[t.ziel].split(' (')[0]));
      b.addEventListener('click', () => { thema = t; opt.werte = {}; opt.cta = null; opt.zg = null; renderThemen(); renderForm(); render(); form.scrollIntoView({behavior:'smooth', block:'start'}); });
      themenList.append(b);
    }
    if (liste.length > max) { const m = el('button', `Alle ${liste.length} anzeigen`, 'lab-btn ghost'); m.type = 'button'; m.addEventListener('click', () => { showAll = true; renderThemen(); }); themenList.append(m); }
  }

  // 2) Inhalte und Einstellungen
  const form = el('div', null, 'box li-form');
  const seg = (key, options, label) => {
    const w = el('div', null, 'li-seg-wrap');
    w.append(el('span', label, 'li-lbl'));
    const g = el('div', null, 'li-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
    for (const [v, l] of options) {
      const b = el('button', l, opt[key] === v ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-pressed', opt[key] === v);
      b.addEventListener('click', () => { opt[key] = v; persist(); if (key === 'proWoche') renderMine(); else { renderForm(); render(); } });
      g.append(b);
    }
    w.append(g);
    return w;
  };
  function input(label, value, ph, onInput, area) {
    const w = el('label', null, 'lt-field');
    const i = el(area ? 'textarea' : 'input'); if (!area) i.type = 'text'; else i.rows = 2;
    i.value = value || ''; i.placeholder = ph || '';
    i.addEventListener('input', () => { onInput(i.value); clearTimeout(i._t); i._t = setTimeout(render, 250); });
    w.append(el('span', label), i);
    return w;
  }
  function renderForm() {
    form.replaceChildren();
    const k = KATEGORIEN.find(x => x[0] === thema.kat);
    const head = el('div', null, 'li-form-head');
    const tag = el('span', k[1], 'li-tag'); tag.style.setProperty('--c', k[2]);
    head.append(tag, el('h3', '2 · ' + thema.titel), el('p', thema.idee, 'lab-hint'));
    form.append(head);
    // Format zuerst: mit oder ohne Bild
    form.append(seg('format', Object.entries(FORMATE).map(([v, f]) => [v, f.label]), 'Format'), el('p', FORMATE[opt.format].info, 'li-note'));
    const felder = el('div', null, 'lt-grid');
    for (const [key, l, ph] of thema.felder) felder.append(input(l, opt.werte[key], ph, v => { opt.werte[key] = v; }));
    felder.append(input('Eigene Stichpunkte (optional)', opt.notizen, 'z. B. ein Erlebnis aus dem Laden', v => { opt.notizen = v; }, true));
    form.append(felder);
    const more = el('details', null, 'ak-tip li-more');
    more.open = moreOpen;
    more.addEventListener('toggle', () => { moreOpen = more.open; });
    more.append(el('summary', 'Ton, Länge, Absender und Handlungsaufforderung'));
    const zgSel = el('label', null, 'lt-field'); const zs = el('select');
    for (const [v, l] of Object.entries(ZIELGRUPPEN)) { const o = el('option', l); o.value = v; if ((opt.zg || thema.zg) === v) o.selected = true; zs.append(o); }
    zs.addEventListener('change', () => { opt.zg = zs.value; render(); }); zgSel.append(el('span', 'Zielgruppe'), zs);
    const ctaSel = el('label', null, 'lt-field'); const cs = el('select');
    for (const [v, c] of Object.entries(CTAS)) { const o = el('option', c.label); o.value = v; if ((opt.cta || thema.cta) === v) o.selected = true; cs.append(o); }
    cs.addEventListener('change', () => { opt.cta = cs.value; render(); }); ctaSel.append(el('span', 'Handlungsaufforderung'), cs);
    const emo = el('label', null, 'lt-toggle'); const ei = el('input'); ei.type = 'checkbox'; ei.checked = opt.emojis;
    ei.addEventListener('change', () => { opt.emojis = ei.checked; persist(); render(); }); emo.append(ei, el('span', 'Sparsam Emojis verwenden'));
    const grid = el('div', null, 'li-more-grid');
    grid.append(seg('laenge', Object.entries(LAENGEN).map(([v, l]) => [v, l[0]]), 'Länge'), seg('ton', [['sachlich', 'Sachlich'], ['nahbar', 'Nahbar'], ['meinung', 'Meinung']], 'Ton'),
      seg('absender', [['firma', 'Unternehmen'], ['person', 'Persönlich']], 'Absender'), seg('anrede', [['sie', 'Sie'], ['du', 'Du']], 'Anrede'),
      zgSel, ctaSel, input('Regionaler Hashtag (optional)', opt.regionTag, 'z. B. Radfahren in eurer Stadt', v => { opt.regionTag = v; persist(); }), emo);
    more.append(grid);
    form.append(more);
  }
  const persist = () => { data = saved(); data.opt = {format:opt.format, laenge:opt.laenge, ton:opt.ton, anrede:opt.anrede, absender:opt.absender, emojis:opt.emojis, regionTag:opt.regionTag, proWoche:opt.proWoche}; store.set(SKEY, data); };

  left.append(themenBox, form);

  // 3) Ergebnis
  function render() {
    const o = {...opt, cta:opt.cta || thema.cta, zg:opt.zg || thema.zg};
    const post = entwurf(thema, o);
    const bild = bildTeil(thema, o);
    right.replaceChildren();
    // Vorschau im LinkedIn-Stil
    const pv = el('div', null, 'box li-preview');
    pv.append(el('h3', '3 · Vorschau'));
    const card = el('div', null, 'li-card');
    const who = el('div', null, 'li-who');
    who.append(el('i', o.absender === 'person' ? 'DU' : 'FH', 'li-ava'), (() => { const d = el('div'); d.append(el('b', o.absender === 'person' ? 'Dein Name · Vertrieb' : 'Euer Fahrradhandel'), el('small', o.absender === 'person' ? 'Fahrrad & E-Bike · Dienstrad-Beratung' : '1.234 Follower · Jetzt')); return d; })());
    const body = el('div', null, 'li-body');
    const kurz = post.length > 210 ? post.slice(0, 210).replace(/\s+\S*$/, '') : post;
    const txt = el('p', kurz);
    body.append(txt);
    if (post.length > 210) {
      const m = el('button', '… mehr anzeigen', 'li-mehr'); m.type = 'button';
      m.addEventListener('click', () => { const open = m.dataset.open !== '1'; txt.textContent = open ? post : kurz; m.textContent = open ? 'weniger anzeigen' : '… mehr anzeigen'; m.dataset.open = open ? '1' : ''; });
      body.append(m);
    }
    card.append(who, body);
    if (o.format !== 'text') {
      const media = el('div', null, 'li-media ' + o.format);
      media.append(el('span', o.format === 'bild' ? 'Bild · 4:5' : 'Karussell · Folie 1 von ' + (thema.punkte.length + 2)), el('b', o.format === 'bild' ? thema.bild : fill(thema.hook, o.werte)));
      card.append(media);
    }
    const acts = el('div', null, 'li-acts'); for (const a of ['Gefällt mir', 'Kommentieren', 'Teilen']) acts.append(el('span', a));
    card.append(acts);
    pv.append(card, el('small', `${post.length} Zeichen · ${FORMATE[o.format].label} · ${LAENGEN[o.laenge][0]}`, 'ak-count'));
    // Post-Check
    const ch = el('div', null, 'li-checks');
    for (const c of pruefen(post, o)) { const r = el('div', null, 'li-chk ' + (c.ok ? 'ok' : 'miss')); r.append(el('i', c.ok ? '✓' : '!'), el('span', c.ok ? c.label : c.tip)); ch.append(r); }
    pv.append(ch);
    // Texte zum Kopieren
    const tx = el('div', null, 'box');
    tx.append(el('h3', '4 · Post und Prompt'));
    const pBlock = copyBlock('Sofort-Entwurf zum Bearbeiten', post, false);
    tx.append(pBlock.box);
    if (bild) tx.append(copyBlock(o.format === 'bild' ? 'Bild: Idee, Alt-Text und Bild-Prompt' : 'Karussell: Folientexte', bild, false).box);
    tx.append(el('p', 'Der Entwurf entsteht ohne KI direkt hier. Für den perfekten Post den Prompt in Claude oder ChatGPT einfügen: Er liefert Hook-Varianten, den fertigen Text und je nach Format Bild oder Folien.', 'lab-hint'));
    tx.append(copyBlock('Prompt: LinkedIn-Post „' + thema.titel + '“', promptFuer(thema, o)).box);
    const bar = el('div', null, 'lab-bar');
    const sv = el('button', 'In „Meine Beiträge“ speichern', 'lab-btn'); sv.type = 'button';
    sv.addEventListener('click', () => {
      data = saved();
      data.posts.unshift({id:Date.now().toString(36), titel:thema.titel, kat:thema.kat, format:o.format, text:post + (bild ? '\n\n---\n' + bild : ''), status:1, at:Date.now()});
      data.posts = data.posts.slice(0, 60); store.set(SKEY, data); renderMine(); notify();
      sv.textContent = 'Gespeichert ✓'; setTimeout(() => { sv.textContent = 'In „Meine Beiträge“ speichern'; }, 1800);
    });
    bar.append(sv);
    tx.append(bar);
    right.append(pv, tx);
  }

  // 4) Meine Beiträge und Redaktionsplan
  function renderMine() {
    data = saved();
    listBox.replaceChildren(el('h3', 'Meine Beiträge und Redaktionsplan'));
    const posts = data.posts || [];
    if (!posts.length) listBox.append(el('p', 'Gespeicherte Entwürfe erscheinen hier, mit Status von Idee bis Veröffentlicht. Sie bleiben nur auf diesem Gerät.', 'lab-empty'));
    const ul = el('div', null, 'li-mine-list');
    for (const p of posts) {
      const k = KATEGORIEN.find(x => x[0] === p.kat) || KATEGORIEN[0];
      const row = el('details', null, 'li-post');
      const s = el('summary');
      const st = el('button', STATUS[p.status] || STATUS[1], 'li-status s' + p.status); st.type = 'button';
      st.title = 'Status weiterschalten';
      st.addEventListener('click', e => { e.preventDefault(); const d = saved(); const x = d.posts.find(q => q.id === p.id); x.status = (x.status + 1) % STATUS.length; store.set(SKEY, d); renderMine(); });
      const t = el('span', null, 'li-post-t'); t.append(el('b', p.titel), el('small', `${FORMATE[p.format]?.kurz || ''} · ${new Date(p.at).toLocaleDateString('de-DE')}`));
      const dot = el('i', null, 'li-dot'); dot.style.setProperty('--c', k[2]);
      s.append(dot, t, st);
      row.append(s);
      const pre = el('pre', p.text);
      const acts = el('div', null, 'lab-bar');
      const c = el('button', 'Kopieren', 'lab-btn'); c.type = 'button'; c.addEventListener('click', () => void copy(p.text, c, pre));
      const del = el('button', 'Löschen', 'lab-btn ghost'); del.type = 'button';
      del.addEventListener('click', () => {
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
    planHead.append(el('b', 'Redaktionsplan für 4 Wochen'), seg('proWoche', [[1, '1×'], [2, '2×'], [3, '3× pro Woche']], 'Frequenz'));
    listBox.append(planHead, copyBlock('Prompt: Redaktionsplan LinkedIn', planPrompt(opt)).box);
  }

  renderKats(); renderThemen(); renderForm(); render(); renderMine();
  document.addEventListener('kompass:radar', () => { renderKats(); if (kat === 'aktuell') renderThemen(); });
}

const stats = () => { const p = saved().posts || []; return [[THEMEN.length + radarThemen().length, 'Themen'], [p.length, 'Entwürfe'], [p.filter(x => x.status === 3).length, 'veröffentlicht']]; };
window.kompassLinkedIn = {THEMEN, KATEGORIEN, entwurf, promptFuer, pruefen, bildTeil, stats};
build();
})();
