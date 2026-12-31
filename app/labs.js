// Labore: Produktseiten-Check (Werkzeuge), Sicherheits-Ampel und Datenschutz-Vergleich (Wissen).
// Alles läuft im Browser, ohne KI-Schnittstelle und ohne dass Texte das Gerät verlassen.
(() => {
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const state = {pcScore:null, pcHits:0, pcTotal:0, saDone:0, saTotal:0};
const notify = () => document.dispatchEvent(new CustomEvent('kompass:labs'));
const go = page => document.querySelector(`.tabs [data-tab="${page}"]`)?.click();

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

// =====================================================================
// 1) Produktseiten-Check: Wie gut kann ein KI-Agent die Seite lesen?
// =====================================================================
const checks = [
  {key:'groesse', label:'Rahmenhöhe oder Größe', w:10, re:/rahmenh[öo]he[^.\n]{0,25}?\d{2}\s?cm|\b\d{2}\s?cm\b|gr[öo]ße\s*:?\s*(xs|s|m|l|xl)\b|\b(xs|s|m|l|xl)\s*\(\s*\d{2}/i, tip:'Rahmenhöhe in cm oder Größe (S/M/L) angeben, ideal für jede lieferbare Größe.'},
  {key:'koerper', label:'Empfohlene Körpergröße', w:6, re:/k[öo]rpergr[öo]ße[^.\n]{0,30}|\b1[,.][5-9]\d\s?(–|-|bis)\s?1[,.]\d{2}\s?m\b|\b1[5-9]\d\s?(–|-|bis)\s?\d{3}\s?cm/i, tip:'Zu jeder Größe eine Körpergröße nennen, z. B. „M: 1,70–1,82 m“. Das fragen Kunden ihre KI am häufigsten.'},
  {key:'akku', label:'Akku in Wh', w:10, re:/\d{3,4}\s?wh\b/i, tip:'Akkukapazität mit Einheit (z. B. 625 Wh) und ob er entnehmbar ist.'},
  {key:'motor', label:'Motor (Hersteller, Nm)', w:8, re:/\d{2,3}\s?nm\b|bosch[^.\n]{0,25}|shimano ep\w*|yamaha pw\w*|brose[^.\n]{0,15}|bafang[^.\n]{0,15}|fazua[^.\n]{0,15}|\btq[- ]\w+|mahle[^.\n]{0,15}|pinion[^.\n]{0,15}/i, tip:'Motorhersteller, Modell und Drehmoment in Nm nennen.'},
  {key:'reichweite', label:'Reichweite mit Bedingungen', w:5, re:/reichweite[^.\n]{0,50}|\bbis (zu )?\d{2,3}\s?km\b/i, tip:'Reichweite immer mit Bedingungen angeben („laut Hersteller, Eco-Modus“), sonst übernimmt die KI eine falsche Zahl.'},
  {key:'gewicht', label:'Gewicht in kg', w:6, re:/(gewicht|wiegt)[^.\n]{0,20}?\d{1,2}([,.]\d)?\s?kg|\b\d{1,2}([,.]\d)?\s?kg\b/i, tip:'Fahrzeuggewicht in kg (mit oder ohne Akku kennzeichnen).'},
  {key:'zgg', label:'Zulässiges Gesamtgewicht', w:5, re:/zul[äa]ssiges gesamtgewicht[^.\n]{0,20}|\bzgg\b[^.\n]{0,15}|max(imales)?\.? (system|gesamt)gewicht[^.\n]{0,20}/i, tip:'Zulässiges Gesamtgewicht nennen – wichtig für schwerere Fahrer, Kindersitz und Gepäck.'},
  {key:'preis', label:'Preis in €', w:10, re:/\d{1,2}[.\s]?\d{3}([,.]\d{2})?\s?(€|eur\b|euro)|\d{2,4}([,.]\d{2})?\s?(€|eur\b|euro)/i, tip:'Preis mit Währung, bei Aktionen zusätzlich den regulären Preis.'},
  {key:'verfuegbar', label:'Verfügbarkeit und Lieferzeit', w:10, re:/sofort lieferbar|lieferbar[^.\n]{0,30}|auf lager|vorr[äa]tig[^.\n]{0,25}|lieferzeit[^.\n]{0,30}|abholbereit[^.\n]{0,25}|verf[üu]gbar[^.\n]{0,25}/i, tip:'Verfügbarkeit je Größe und Filiale plus Lieferzeit. Agenten filtern zuerst nach „bis wann lieferbar“.'},
  {key:'garantie', label:'Garantie oder Gewährleistung', w:5, re:/garantie[^.\n]{0,30}|gew[äa]hrleistung[^.\n]{0,20}/i, tip:'Rahmen- und Akkugarantie in Jahren nennen.'},
  {key:'bremsen', label:'Bremsen', w:4, re:/(hydraulische )?scheibenbremse[^.\n]{0,25}|bremse[n]?[^.\n]{0,25}/i, tip:'Bremsentyp und Modell angeben.'},
  {key:'schaltung', label:'Schaltung', w:4, re:/\d{1,2}[- ]fach[^.\n]{0,20}|\d{1,2}[- ]gang[^.\n]{0,20}|nabenschaltung[^.\n]{0,20}|kettenschaltung[^.\n]{0,20}|enviolo[^.\n]{0,15}|riemen[^.\n]{0,20}|schaltung[^.\n]{0,25}/i, tip:'Schaltung mit Gangzahl und Typ (Kette, Nabe, Riemen).'},
  {key:'einsatz', label:'Einsatzbereich', w:5, re:/pendeln|pendler|alltag|trekking|touren?|mtb|mountainbike|gel[äa]nde|stadt|city|lastenrad|cargo|gravel|rennrad|kinder/i, tip:'Wofür ist das Rad gedacht? Pendeln, Touren, Gelände, Transport.'},
  {key:'id', label:'Artikelnummer oder EAN', w:4, re:/\b(ean|gtin)\b[^.\n]{0,20}|artikelnummer[^.\n]{0,20}|art\.?-?nr\.?[^.\n]{0,15}|\b\d{13}\b/i, tip:'EAN oder Artikelnummer angeben, damit Agenten das Produkt eindeutig zuordnen.'},
  {key:'leasing', label:'Dienstrad-Leasing', w:4, re:/leasing[^.\n]{0,25}|jobrad|dienstrad|business ?bike|eurorad/i, tip:'Hinweis auf Dienstrad-Leasing und Partner nennen.'},
  {key:'service', label:'Service, Probefahrt, Übergabe', w:4, re:/inspektion[^.\n]{0,20}|probefahrt[^.\n]{0,20}|übergabe[^.\n]{0,20}|montage[^.\n]{0,20}|werkstatt[^.\n]{0,20}|service[^.\n]{0,20}/i, tip:'Was ist inklusive? Probefahrt, Montage, erste Inspektion, Übergabe.'},
];
const fluff = /\b(top|super|hammer|perfekt|unschlagbar|traumhaft|der beste|das beste|mega|genial|einzigartig|revolution\w*)\b/gi;

const examples = {
  gut:`Velora Trekking E7 – Trekking-E-Bike für Pendeln und Touren
Preis: 3.499,00 € (UVP 3.799,00 €)
Sofort lieferbar in M und L, Größe S in ca. 3 Wochen. Abholbereit in der Filiale ab dem nächsten Werktag.
Rahmenhöhe: S 46 cm (Körpergröße 1,60–1,72 m), M 50 cm (1,70–1,82 m), L 54 cm (1,80–1,94 m)
Motor: Bosch Performance Line, 75 Nm
Akku: 625 Wh, entnehmbar. Reichweite laut Hersteller bis 140 km im Eco-Modus, abhängig von Gelände, Gewicht und Temperatur.
Gewicht: 25,4 kg inkl. Akku · Zulässiges Gesamtgewicht: 150 kg
Schaltung: Shimano Deore 10-fach · Bremsen: hydraulische Scheibenbremsen
Garantie: 5 Jahre auf den Rahmen, 2 Jahre auf den Akku
Inklusive Probefahrt, fahrfertiger Montage und erster Inspektion nach 300 km. Auch per Dienstrad-Leasing (z. B. JobRad) erhältlich.
EAN: 4012345678901`,
  luecke:`Velora City E3 – das perfekte E-Bike!
Unser Top-Modell für die Stadt. Super Akku, starker Motor und ein traumhaftes Fahrgefühl. Mit diesem Rad bist du immer entspannt unterwegs – einfach unschlagbar!
Jetzt nur 2.299 €. Schnell sein lohnt sich!`
};

function analyse(text) {
  const results = checks.map(c => { const m = text.match(c.re); return {...c, hit:!!m, snippet:m ? m[0].trim().replace(/\s+/g, ' ').slice(0, 70) : ''}; });
  const total = checks.reduce((n, c) => n + c.w, 0);
  const got = results.filter(r => r.hit).reduce((n, r) => n + r.w, 0);
  const fluffHits = [...new Set((text.match(fluff) || []).map(s => s.toLowerCase()))];
  const score = text.trim() ? Math.max(0, Math.round(got / total * 100) - Math.min(10, fluffHits.length * 2)) : null;
  return {results, score, fluffHits};
}
const grade = s => s == null ? {cls:'none', word:'Noch kein Text'} : s >= 80 ? {cls:'good', word:'Agentenfest'} : s >= 50 ? {cls:'mid', word:'Lückenhaft'} : {cls:'bad', word:'Für Agenten kaum lesbar'};

function jsonLd(text, results) {
  const get = k => results.find(r => r.key === k);
  const firstLine = text.trim().split('\n')[0].split(/\s[–-]\s/)[0].trim() || '[Produktname]';
  const priceMatch = text.match(/(\d{1,2}[.\s]?\d{3}|\d{2,4})([,.]\d{2})?\s?(€|eur\b|euro)/i);
  const price = priceMatch ? priceMatch[1].replace(/[.\s]/g, '') + '.' + (priceMatch[2] ? priceMatch[2].slice(1) : '00') : '[fehlt]';
  const gtin = (text.match(/\b\d{13}\b/) || [])[0];
  const avail = get('verfuegbar').hit ? (/sofort|auf lager|vorr[äa]tig|abholbereit/i.test(text) ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder') : '[fehlt]';
  const props = [['Rahmenhöhe','groesse'],['Körpergröße','koerper'],['Akku','akku'],['Motor','motor'],['Reichweite','reichweite'],['Gewicht','gewicht'],['Zulässiges Gesamtgewicht','zgg'],['Schaltung','schaltung'],['Bremsen','bremsen'],['Garantie','garantie']]
    .map(([name, k]) => ({'@type':'PropertyValue', name, value:get(k).hit ? get(k).snippet : '[fehlt]'}));
  const data = {'@context':'https://schema.org', '@type':'Product', name:firstLine, brand:{'@type':'Brand', name:'[Hersteller]'}, ...(gtin ? {gtin13:gtin} : {sku:'[Artikelnummer]'}),
    offers:{'@type':'Offer', price, priceCurrency:'EUR', availability:avail}, additionalProperty:props};
  return JSON.stringify(data, null, 2);
}

function fixPrompt(text, a) {
  const missing = a.results.filter(r => !r.hit).map(r => '- ' + r.label + ': ' + r.tip);
  return `Du bist E-Commerce-Texter für einen Fahrrad- und E-Bike-Fachhändler. Überarbeite die folgende Produktseite so, dass Kunden und KI-Einkaufsassistenten alle wichtigen Fakten eindeutig finden.

Regeln:
- Erfinde keine technischen Daten, Preise oder Lieferzeiten. Wo Angaben fehlen, schreibe [fehlt – aus Herstellerdaten ergänzen].
- Ersetze Werbefloskeln${a.fluffHits.length ? ' (gefunden: ' + a.fluffHits.join(', ') + ')' : ''} durch überprüfbare Fakten.
- Gliederung: kurzer Nutzen-Satz, Datenblatt als Liste (mit Einheiten), Verfügbarkeit und Lieferzeit, Service und Leasing, 5 FAQ mit Antworten in einem Satz.

${missing.length ? 'Diese Angaben fehlen bisher:\n' + missing.join('\n') : 'Alle Kernangaben sind vorhanden – prüfe nur Klarheit und Einheiten.'}

Produktseite:
"""
${text.trim()}
"""`;
}

function gauge(score) {
  const wrap = el('div', null, 'zi lab-gauge');
  const g = grade(score);
  const box = svg('svg', {viewBox:'-120 -112 240 132', role:'img', 'aria-label':score == null ? 'Prüfstand: noch kein Text geprüft' : `Prüfstand: ${score} von 100 Punkten`});
  const arc = (r, a0, a1) => { const p = a => `${(r * Math.cos(a)).toFixed(1)},${(-r * Math.sin(a)).toFixed(1)}`; return `M${p(a0)} A${r},${r} 0 0 1 ${p(a1)}`; };
  const zones = [[Math.PI, Math.PI * 0.5, 'bad'], [Math.PI * 0.5, Math.PI * 0.2, 'mid'], [Math.PI * 0.2, 0, 'good']];
  for (const [a0, a1, cls] of zones) box.append(svg('path', {d:arc(96, a0, a1), class:'gauge-zone ' + cls}));
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI - (i / 10) * Math.PI, r1 = i % 5 ? 82 : 76;
    box.append(svg('line', {x1:(r1 * Math.cos(a)).toFixed(1), y1:(-r1 * Math.sin(a)).toFixed(1), x2:(88 * Math.cos(a)).toFixed(1), y2:(-88 * Math.sin(a)).toFixed(1), class:'gauge-tick'}));
  }
  const angle = score == null ? -90 : -90 + (score / 100) * 180;
  const needle = svg('g', {class:'gauge-needle', style:`transform:rotate(${angle}deg)`});
  needle.append(svg('path', {d:'M-4,0 L0,-84 L4,0 Z'}), svg('circle', {r:9}));
  const val = svg('text', {y:-26, 'text-anchor':'middle', class:'gauge-val'}); val.textContent = score == null ? '–' : String(score);
  const unit = svg('text', {y:-10, 'text-anchor':'middle', class:'gauge-unit'}); unit.textContent = 'von 100';
  box.append(needle, val, unit);
  const cap = el('div', null, 'lab-gauge-cap ' + g.cls);
  cap.append(el('b', g.word), el('span', score == null ? 'Beispiel laden oder eigenen Text einfügen' : `${state.pcHits} von ${state.pcTotal} Kernangaben gefunden`));
  wrap.append(box, cap);
  return wrap;
}

function buildProduktcheck() {
  const root = document.getElementById('pc-app');
  if (!root) return;
  const input = el('textarea'); input.id = 'pc-text'; input.rows = 9;
  input.placeholder = 'Text einer Produktseite hier einfügen (Titel, Beschreibung, Datenblatt) …';
  input.setAttribute('aria-label', 'Text der Produktseite');
  const bar = el('div', null, 'lab-bar');
  const mk = (label, fn, cls = 'lab-btn') => { const b = el('button', label, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
  bar.append(
    mk('Gutes Beispiel laden', () => { input.value = examples.gut; run(); }),
    mk('Lückenhaftes Beispiel', () => { input.value = examples.luecke; run(); }),
    mk('Leeren', () => { input.value = ''; run(); input.focus(); }, 'lab-btn ghost'));
  const note = el('p', 'Der Text bleibt auf deinem Gerät. Die Prüfung erkennt typische Angaben an Mustern (z. B. „625 Wh“, „75 Nm“) und ersetzt keine fachliche Kontrolle.', 'notice');
  const inputBox = el('div', null, 'box lab-input');
  inputBox.append(el('h3', 'Produktseite einfügen'), input, bar, note);

  const out = el('div', null, 'lab-out');
  root.append(inputBox, out);
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 250); });

  function run() {
    const text = input.value;
    const a = analyse(text);
    state.pcScore = a.score; state.pcHits = a.results.filter(r => r.hit).length; state.pcTotal = a.results.length;
    notify();
    out.replaceChildren();
    if (a.score == null) { out.append(el('p', 'Sobald Text drinsteht, siehst du hier, was ein KI-Agent erkennt, was fehlt und wie du es behebst.', 'lab-empty')); return; }
    const g = grade(a.score);
    const summary = el('div', null, 'lab-score ' + g.cls);
    summary.append(el('b', a.score + ''), el('span', g.word), el('small', `${state.pcHits}/${state.pcTotal} Angaben · ${a.fluffHits.length} Werbefloskeln`));
    const grid = el('div', null, 'lab-checks');
    for (const r of a.results.sort((x, y) => (x.hit - y.hit) || (y.w - x.w))) {
      const row = el('div', null, 'lab-check ' + (r.hit ? 'ok' : 'miss'));
      row.append(el('i', r.hit ? '✓' : '!'), el('b', r.label), el('small', r.w + ' P.'), el('span', r.hit ? '„' + r.snippet + '“' : r.tip));
      grid.append(row);
    }
    const checkBox = el('div', null, 'box');
    checkBox.append(el('h3', 'Das liest ein KI-Agent heraus'), summary, grid);
    if (a.fluffHits.length) checkBox.append(el('p', 'Werbefloskeln ohne Fakten: ' + a.fluffHits.join(', ') + '. Agenten können damit nichts vergleichen – lieber eine Zahl oder ein konkretes Merkmal nennen.', 'lab-warn'));
    const fix = copyBlock('Prompt zum Verbessern (Claude oder ChatGPT)', fixPrompt(text, a));
    const ld = copyBlock('Entwurf: strukturierte Daten (schema.org, JSON-LD)', jsonLd(text, a.results));
    const nextBox = el('div', null, 'box');
    nextBox.append(el('h3', 'So machst du die Seite agentenfest'), fix.box,
      el('p', 'Strukturierte Daten lesen Google, KI-Assistenten und Einkaufsagenten direkt aus. Den Entwurf mit der Shop-Entwicklung abstimmen und alle [fehlt]-Stellen aus echten Herstellerdaten füllen, bevor er live geht.', 'lab-hint'), ld.box);
    out.append(checkBox, nextBox);
  }
  run();
}

// =====================================================================
// 2) Sicherheits-Ampel: Checkliste aus aktuellen Fällen
// =====================================================================
const saGroups = [
  {name:'Zugänge & Konten', items:[
    {id:'2fa', t:'Zwei-Faktor-Anmeldung für alle KI-, Shop-, Mail- und ERP-Konten', why:'Laut Microsoft brauchten Angreifer mit KI-Agenten fünf Minuten von geleakten Zugangsdaten bis zum Datenabgriff (26.11.).'},
    {id:'keys', t:'API-Keys und Tokens nur auf dem Server – nie im Browser, in Prompts oder im Code-Repository', why:'Beim Angriff auf SAP nutzten Angreifer laut Spiegel Zugangstokens von Mitarbeitern, um Code auf GitHub zu verändern (27.11.).'},
    {id:'expiry', t:'Tokens mit Ablaufdatum und minimalen Rechten; ausgeschiedene Personen sofort entfernen', why:'Alte, mächtige Tokens sind das liebste Werkzeug automatisierter Angriffe.'},
    {id:'botuser', t:'Eigener Benutzer für Bots und Agenten mit nur den nötigen Rechten', why:'So lässt sich jede Aktion eines Agenten nachvollziehen und schnell sperren.'},
  ]},
  {name:'Daten & Anbieter', items:[
    {id:'avv', t:'Für Kundendaten nur Business-Tarife mit Auftragsverarbeitungsvertrag (AVV)', why:'Privat-Tarife bieten meist keinen AVV und nutzen Chats teils fürs Training. Details im Datenschutz-Vergleich.', link:'datenschutz'},
    {id:'training', t:'Training mit euren Daten in jedem genutzten Konto geprüft und abgeschaltet', why:'Bei ChatGPT, Copilot und Gemini (privat) ist Training je nach Einstellung aktiv.'},
    {id:'router', t:'Keine billigen Vermittler oder Router für KI-Modelle mit Firmendaten', why:'Laut heise haben günstige Inferenz-Vermittler Inhalte von Anfragen offengelegt (27.11.).'},
    {id:'anon', t:'Prompts enthalten nur anonymisierte oder fiktive Daten', why:'Was nicht im Prompt steht, kann nicht abfließen – egal, was der Anbieter verspricht.'},
  ]},
  {name:'Agenten & Modelle', items:[
    {id:'approve', t:'Agenten lesen und entwerfen – Versand, Buchung und Preisänderung nur nach Freigabe', why:'Schützt vor Prompt Injection: versteckten Befehlen in E-Mails, Bewertungen oder Webseiten.'},
    {id:'models', t:'Modelldateien nur aus offiziellen Herstellerkonten laden', why:'Auf Hugging Face kursierten manipulierte GGUF-Modelle mit Trojaner und Passwort-Dieb, 2.428 Downloads (27.11.).'},
    {id:'plugins', t:'Neue Plugins, Connectors und MCP-Server erst im Testkonto prüfen', why:'Jede Erweiterung bekommt Zugriff auf Daten – erst mit Beispieldaten testen.'},
    {id:'budget', t:'Ausgabenlimit für Agenten und API gesetzt', why:'Manche Agenten (z. B. PR Steward in Claude Ship) haben standardmäßig kein Ausgabenlimit (24.11.).'},
  ]},
  {name:'Notfall & Aktionstage', items:[
    {id:'backup', t:'Backups von Shop und ERP getrennt gespeichert, Wiederherstellung getestet', why:'Händler werden im November rund 50 % häufiger mit Erpressungssoftware angegriffen (26.11.).'},
    {id:'updates', t:'Updates für Shop, Plugins und Server nicht aufschieben', why:'KI-Werkzeuge wie ARTEX finden und nutzen bekannte Lücken in Minuten.'},
    {id:'plan', t:'Notfallplan steht: wer entscheidet, wen anrufen, was abschalten', why:'Im Ernstfall zählt jede Minute – der Plan muss vorher feststehen.'},
    {id:'phishing', t:'Team kennt Phishing- und Fake-Shop-Maschen, besonders vor Aktionstagen', why:'Mit KI sehen gefälschte Mails und Shops täuschend echt aus.'},
  ]},
];
const saAll = saGroups.flatMap(g => g.items);
const level = (done, total) => { const p = total ? done / total : 0; return p >= 0.85 ? {cls:'good', word:'Grün: gut aufgestellt'} : p >= 0.5 ? {cls:'mid', word:'Gelb: Lücken schließen'} : {cls:'bad', word:'Rot: dringend handeln'}; };

function ampel() {
  const wrap = el('div', null, 'zi lab-ampel');
  const lv = level(state.saDone, state.saTotal);
  const box = svg('svg', {viewBox:'0 0 120 250', role:'img', 'aria-label':`Sicherheits-Ampel: ${lv.word}, ${state.saDone} von ${state.saTotal} Punkten erledigt`});
  box.append(svg('rect', {x:20, y:6, width:80, height:228, rx:30, class:'amp-body'}));
  [['bad', 50], ['mid', 120], ['good', 190]].forEach(([cls, cy]) => box.append(svg('circle', {cx:60, cy, r:27, class:'amp-lamp ' + cls + (lv.cls === cls ? ' on' : '')})));
  const cap = el('div', null, 'lab-gauge-cap ' + lv.cls);
  cap.append(el('b', lv.word), el('span', `${state.saDone} von ${state.saTotal} Punkten erledigt`));
  wrap.append(box, cap);
  return wrap;
}

function teamRule(open) {
  return `Du bist IT-Sicherheitsberater für einen Fahrrad- und E-Bike-Fachhändler mit Onlineshop, Werkstatt und eigenem ERP.
Formuliere aus diesen offenen Punkten eine kurze, verständliche Teamregel (max. eine Seite) mit: Was ist zu tun, wer ist zuständig (Platzhalter), bis wann, und wie prüfen wir es.

Offene Punkte:
${open.map(i => '- ' + i.t).join('\n') || '- (keine – bitte eine Quartals-Prüfroutine vorschlagen)'}

Keine echten Namen oder Systeme erfinden; nutze Platzhalter wie [Zuständig].`;
}

function buildSicherheit() {
  const root = document.getElementById('sa-app');
  if (!root) return;
  let done = new Set(store.get('kompass-sicherheit', []));
  const top = el('div', null, 'lab-sa-top');
  const groupsWrap = el('div', null, 'lab-sa-groups');
  const ruleWrap = el('div', null, 'box');
  root.append(top, groupsWrap, ruleWrap, notfall());

  function save() { store.set('kompass-sicherheit', [...done]); }
  function update() {
    state.saDone = saAll.filter(i => done.has(i.id)).length; state.saTotal = saAll.length;
    notify();
    const lv = level(state.saDone, state.saTotal);
    const bar = el('div', null, 'lab-progress ' + lv.cls);
    const fill = el('i'); fill.style.width = (state.saDone / state.saTotal * 100).toFixed(0) + '%';
    bar.append(fill);
    const reset = el('button', 'Zurücksetzen', 'lab-btn ghost'); reset.type = 'button';
    reset.addEventListener('click', () => { done = new Set(); save(); render(); });
    const head = el('div', null, 'lab-sa-head');
    head.append(el('b', lv.word), el('span', `${state.saDone}/${state.saTotal} erledigt · wird nur auf diesem Gerät gespeichert`), reset);
    top.replaceChildren(head, bar);
    const open = saAll.filter(i => !done.has(i.id));
    const block = copyBlock('Prompt: Teamregel aus den offenen Punkten', teamRule(open));
    ruleWrap.replaceChildren(el('h3', open.length ? `${open.length} offene Punkte als Teamregel` : 'Alles erledigt – Routine festlegen'), block.box);
    for (const card of groupsWrap.querySelectorAll('.lab-sa-group')) {
      const g = saGroups[+card.dataset.i];
      const n = g.items.filter(i => done.has(i.id)).length;
      card.querySelector('.lab-sa-count').textContent = `${n}/${g.items.length}`;
      card.classList.toggle('complete', n === g.items.length);
    }
  }
  function render() {
    groupsWrap.replaceChildren(...saGroups.map((g, gi) => {
      const card = el('div', null, 'box lab-sa-group'); card.dataset.i = gi;
      const h = el('div', null, 'lab-sa-ghead'); h.append(el('h3', g.name), el('span', '', 'lab-sa-count'));
      card.append(h);
      for (const item of g.items) {
        const label = el('label', null, 'lab-sa-item');
        const cb = el('input'); cb.type = 'checkbox'; cb.checked = done.has(item.id);
        cb.addEventListener('change', () => { cb.checked ? done.add(item.id) : done.delete(item.id); save(); update(); });
        const txt = el('span'); txt.append(el('b', item.t), el('small', item.why));
        if (item.link) { const a = el('button', 'Zum Vergleich →', 'lab-link'); a.type = 'button'; a.addEventListener('click', e => { e.preventDefault(); go(item.link); }); txt.append(a); }
        label.append(cb, txt);
        card.append(label);
      }
      return card;
    }));
    update();
  }
  render();
}

function notfall() {
  const box = el('div', null, 'box lab-notfall');
  box.append(el('span', 'NOTFALLKARTE', 'badge'), el('h3', 'Verdacht auf Angriff? Diese fünf Schritte zuerst'));
  const ol = el('ol');
  ['Ruhe bewahren, nichts löschen – Beweise sichern (Screenshots, Uhrzeit, betroffene Konten).',
   'Betroffene Konten sperren oder Passwörter und Tokens zurücksetzen; verdächtige Geräte vom Netz trennen.',
   'Zuständige Person und IT-Dienstleister informieren (Kontakte vorher im Plan hinterlegen).',
   'Bei Kundendaten: Datenschutzbeauftragte(n) einbeziehen – eine Meldung an die Aufsichtsbehörde kann binnen 72 Stunden nötig sein.',
   'Aus Backups wiederherstellen und erst nach Prüfung wieder online gehen; Ursache dokumentieren und Regel anpassen.'
  ].forEach(s => ol.append(el('li', s)));
  box.append(ol, el('p', 'Allgemeine Orientierung, keine Rechtsberatung. Für den Ernstfall Kontakte und Zuständigkeiten vorab im Team festlegen.', 'notice'));
  return box;
}

// =====================================================================
// 3) Datenschutz-Vergleich der KI-Anbieter (Stand 29.11.2026)
// =====================================================================
// Ton: g = gut für Firmendaten, w = Achtung, b = ungünstig, u = nicht angegeben/nicht geprüft
const dsFields = [['training','Training mit deinen Daten'],['speicher','Speicherdauer'],['zdr','Zero Data Retention'],['eu','Speicherort EU'],['avv','AVV / DPA']];
const dsData = [
  {name:'ChatGPT', by:'OpenAI',
    privat:{training:['b','An – abschaltbar unter Einstellungen › Datenkontrollen'], speicher:['w','Gelöschte und temporäre Chats nach bis zu 30 Tagen entfernt'], zdr:['b','Nicht angeboten'], eu:['u','Nicht angegeben (Verarbeitung u. a. in den USA)'], avv:['b','Nein']},
    business:{training:['g','Aus (Business, Enterprise, API)'], speicher:['g','Vom Admin steuerbar; Gelöschtes nach bis zu 30 Tagen entfernt, API bis 30 Tage'], zdr:['w','Nur API, auf Antrag für geeignete Fälle'], eu:['w','Möglich für neue Enterprise-/Edu-Workspaces und berechtigte API-Kunden; Business-Tarif nicht genannt'], avv:['g','Ja (Data Processing Addendum)']},
    src:[['Datennutzung','https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance'],['Datenschutz für Firmen','https://openai.com/enterprise-privacy/'],['Datenspeicherung in Europa','https://openai.com/index/introducing-data-residency-in-europe/']]},
  {name:'Claude', by:'Anthropic',
    privat:{training:['w','Nur wenn du es in den Datenschutz-Einstellungen erlaubst; markierte Chats für Sicherheitsprüfung'], speicher:['w','Gelöschte Chats nach 30 Tagen entfernt; mit Training-Freigabe anonymisiert bis 5 Jahre'], zdr:['b','Nicht angeboten'], eu:['u','Nicht angegeben'], avv:['b','Nein']},
    business:{training:['g','Aus (vertraglich ausgeschlossen)'], speicher:['g','API: nach 30 Tagen gelöscht; Team/Enterprise: Gelöschtes nach 30 Tagen entfernt'], zdr:['g','Per Vereinbarung möglich'], eu:['w','Laut Berichten Speicherung in den USA, keine EU-Option direkt bei Anthropic; EU-Verarbeitung nur über AWS oder Google Cloud (Vertragspartner: Anthropic Ireland)'], avv:['g','Ja (Data Processing Addendum)']},
    src:[['Training mit deinen Daten','https://privacy.claude.com/en/articles/10023580-is-my-data-used-for-model-training'],['Speicherdauer','https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data'],['Geschäftsbedingungen für Firmen','https://www.anthropic.com/legal/commercial-terms'],['Speicherort (Bericht)','https://compound.law/en-DE/tools/claude-eu-hosting/']]},
  {name:'Gemini', by:'Google',
    privat:{training:['w','Eigener Schalter im Gemini-Verlauf: Training aus, Verlauf bleibt. Gilt für künftige Chats (Feedback ausgenommen)'], speicher:['b','Standard: Löschung nach 18 Monaten; temporäre Chats und Chats ohne Verlauf rund 2 Monate; von Menschen geprüfte Chats bis 3 Jahre'], zdr:['u','Nicht angegeben'], eu:['u','Nicht angegeben (Anbieter: Google Ireland)'], avv:['b','Nein']},
    business:{training:['g','Aus ohne vorherige Erlaubnis (Gemini in Workspace)'], speicher:['w','Vom Admin festgelegt: 90 Tage bis unbegrenzt, Gemini-App bis 36 Monate'], zdr:['u','Nicht angegeben'], eu:['u','Nicht angegeben'], avv:['g','Ja (Cloud Data Processing Addendum)']},
    src:[['Datenschutz in den Gemini-Apps','https://support.google.com/gemini/answer/13594961?hl=de'],['Datenschutz-Übersicht Google Workspace','https://knowledge.workspace.google.com/admin/gemini/generative-ai-in-google-workspace-privacy-hub?hl=de']]},
  {name:'Mistral', by:'Mistral AI',
    privat:{training:['b','An – abschaltbar in den Kontoeinstellungen'], speicher:['w','Bis du den Chat oder dein Konto löschst'], zdr:['u','Nicht geprüft'], eu:['u','Nicht fest zugesagt: EU-Dienstleister bevorzugt, teils auch außerhalb der EU'], avv:['u','Nicht geprüft']},
    business:{training:['w','An, außer bei Opt-out; Feedback wird immer genutzt'], speicher:['w','Für die Vertragslaufzeit, danach 30 Tage'], zdr:['g','Ja, für die API'], eu:['u','Nicht angegeben (siehe Trust Center)'], avv:['g','Ja (Data Processing Addendum)']},
    src:[['Datenschutzerklärung','https://legal.mistral.ai/terms/privacy-policy'],['Vertrag zur Auftragsverarbeitung (AVV)','https://legal.mistral.ai/terms/data-processing-addendum']]},
  {name:'Copilot', by:'Microsoft',
    privat:{training:['b','An – abschaltbar; ohne Anmeldung kein Training (Angaben zur älteren App)'], speicher:['b','Standard 18 Monate'], zdr:['u','Nicht angegeben'], eu:['u','Nicht angegeben'], avv:['b','Nein']},
    business:{training:['g','Aus (Microsoft 365 Copilot und Copilot Chat mit Firmenkonto)'], speicher:['g','Nach Aufbewahrungsrichtlinien des Admins (Purview)'], zdr:['u','Nicht angegeben'], eu:['g','Ja, EU Data Boundary – Anthropic-Modelle und Websuche ausgenommen'], avv:['g','Ja (Microsoft DPA)']},
    src:[['Datenschutz bei Microsoft 365 Copilot','https://learn.microsoft.com/de-de/copilot/microsoft-365/microsoft-365-copilot-privacy'],['Häufige Fragen zum Datenschutz bei Copilot','https://support.microsoft.com/de-de/topic/privacy-faq-for-microsoft-copilot-27b3a435-8dc9-4b55-9a4b-58eeb9647a7f']]},
];
const toneWord = {g:'gut', w:'prüfen', b:'ungünstig', u:'unklar'};

function shield() {
  const wrap = el('div', null, 'zi lab-shield');
  const ok = dsData.filter(d => d.business.training[0] === 'g' && d.business.avv[0] === 'g').length;
  const box = svg('svg', {viewBox:'0 0 200 220', role:'img', 'aria-label':`Datenschutz-Schild: ${ok} von ${dsData.length} Business-Tarifen ohne Training und mit AVV`});
  box.append(svg('path', {d:'M100 8 L182 38 V104 C182 158 146 196 100 212 C54 196 18 158 18 104 V38 Z', class:'sh-body'}));
  dsData.forEach((d, i) => {
    const y = 56 + i * 28, good = d.business.training[0] === 'g' && d.business.avv[0] === 'g';
    box.append(svg('rect', {x:48, y, width:104, height:20, rx:10, class:'sh-bar' + (good ? ' ok' : '')}));
    const t = svg('text', {x:100, y:y + 14, 'text-anchor':'middle', class:'sh-txt'}); t.textContent = d.name;
    box.append(t);
  });
  const cap = el('div', null, 'lab-gauge-cap good');
  cap.append(el('b', `${ok} von ${dsData.length} Business-Tarifen`), el('span', 'ohne Training und mit AVV'));
  wrap.append(box, cap);
  return wrap;
}

function buildDatenschutz() {
  const root = document.getElementById('ds-app');
  if (!root) return;
  let mode = store.get('kompass-ds-mode', 'business');
  const toggle = el('div', null, 'lab-toggle');
  toggle.setAttribute('role', 'group'); toggle.setAttribute('aria-label', 'Tarif wählen');
  const cards = el('div', null, 'lab-ds-grid');
  const legend = el('div', null, 'lab-ds-legend');
  for (const [k, w] of Object.entries(toneWord)) { const s = el('span', w, 'ds-tone ' + k); legend.append(s); }
  const rules = el('div', null, 'callout');
  rules.innerHTML = '<b>Faustregeln:</b> Kundendaten, Einkaufspreise und interne Zahlen nur in Business-Tarifen mit AVV und abgeschaltetem Training. In Privat-Tarifen ausschließlich fiktive oder anonymisierte Daten. Speicherort EU ist nur bei Microsoft ausdrücklich zugesagt – bei den anderen vor Vertragsschluss nachfragen.';
  const ask = copyBlock('Prompt: Fragen an einen KI-Anbieter vor Vertragsschluss', `Ich bin für einen Fahrrad- und E-Bike-Fachhändler mit eigenem ERP verantwortlich und prüfe den Business-Tarif von [Anbieter].
Erstelle eine E-Mail an den Anbieter mit präzisen Fragen zu: Training mit unseren Daten, Speicherdauer und Löschung, Zero Data Retention, Speicherort und Verarbeitung in der EU, Unterauftragnehmer, Auftragsverarbeitungsvertrag (AVV/DPA), Zugriffsrechte für Administratoren, Protokolle und Exportmöglichkeiten.
Füge eine Tabelle an, in die ich die Antworten eintragen und als „erfüllt / teilweise / nicht erfüllt“ bewerten kann.`);
  const askBox = el('div', null, 'box'); askBox.append(ask.box);
  root.append(toggle, legend, cards, rules, askBox,
    el('p', 'Stand: 29.11.2026, geprüft auf den offiziellen Seiten der Anbieter (Quellen je Karte); Speicherort bei Claude am 20.12.2026 aus Berichten ergänzt. „Nicht angegeben“ heißt: auf den geprüften Seiten nicht gefunden, nicht automatisch „nein“. Tarife und Bedingungen ändern sich – vor einer Entscheidung die aktuellen Vertragsunterlagen lesen. Keine Rechtsberatung.', 'notice'));
  buildDatenkarte(root);
  const modes = [['business','Business & API'],['privat','Privat & kostenlos']];
  function render() {
    toggle.replaceChildren(...modes.map(([k, l]) => { const b = el('button', l, 'chip' + (k === mode ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(k === mode)); b.addEventListener('click', () => { mode = k; store.set('kompass-ds-mode', k); render(); }); return b; }));
    cards.replaceChildren(...dsData.map(d => {
      const card = el('article', null, 'box lab-ds-card');
      const head = el('div', null, 'lab-ds-head');
      const score = dsFields.filter(([f]) => d[mode][f][0] === 'g').length;
      head.append(el('h3', d.name), el('span', d.by, 'lab-ds-by'), el('b', `${score}/5`, 'lab-ds-score'));
      const dl = el('dl');
      for (const [f, label] of dsFields) {
        const [tone, text] = d[mode][f];
        const row = el('div', null, 'ds-row');
        const dd = el('dd'); dd.append(el('i', toneWord[tone], 'ds-tone ' + tone), el('span', text));
        row.append(el('dt', label), dd);
        dl.append(row);
      }
      const src = el('p', null, 'lab-ds-src');
      src.append('Quellen: ');
      d.src.forEach(([t, u], i) => { const a = el('a', t + ' ↗'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; if (i) src.append(' · '); src.append(a); });
      card.append(head, dl, src);
      return card;
    }));
  }
  render();
}


// ---------------------------------------------------------------------
// KI-Datenkarte: je Werkzeug und Modell Speicherdauer, Training, Vertrag, Prüfdatum.
// Nennt eine Radar-Meldung ein eingetragenes Modell (oder Werkzeug), wird die Zeile gelb.
// Nur lokal gespeichert unter 'kompass-ki-datenkarte'.
// ---------------------------------------------------------------------
const DK_KEY = 'kompass-ki-datenkarte';
const dkTraining = ['unklar', 'nein', 'ja', 'abschaltbar'];
const dkVertrag = ['unklar', 'keiner', 'AV-Vertrag', 'AV-Vertrag + ZDR'];
const dkStart = () => [
  {id:'dk1', tool:'Claude API', modell:'Claude Opus 5.6', speicher:'Standardmäßig Aufbewahrung, auch bei ZDR (laut Notebookcheck 30 Tage)', training:'unklar', vertrag:'unklar', geprueft:'', notiz:'Quelle: Anthropic-Changelog 21.12.2026. [Wofür nutzen wir es?]'},
  {id:'dk2', tool:'Claude API', modell:'Claude Sonnet 5.6', speicher:'[eintragen] – laut Notebookcheck ZDR weiter möglich', training:'unklar', vertrag:'unklar', geprueft:'', notiz:'[Wofür nutzen wir es?]'},
  {id:'dk3', tool:'ChatGPT Business', modell:'', speicher:'[eintragen]', training:'unklar', vertrag:'unklar', geprueft:'', notiz:'[Wofür nutzen wir es?]'},
  {id:'dk4', tool:'Gemini', modell:'', speicher:'[eintragen]', training:'unklar', vertrag:'unklar', geprueft:'', notiz:'[Wofür nutzen wir es?]'},
];
const dkNorm = t => String(t || '').toLowerCase().replace(/[‐-–—]/g, '-').replace(/\s+/g, ' ').trim();
const dkHeute = () => new Date().toISOString().slice(0, 10);
const dkFaellig = r => !r.geprueft || (Date.now() - new Date(r.geprueft + 'T00:00:00').getTime()) > 365 * 864e5;

function dkTreffer(row, news) {
  const begriffe = [row.modell, row.modell ? '' : row.tool].map(dkNorm).filter(b => b.length >= 3);
  if (!begriffe.length) return [];
  const ab = row.geprueft || new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const gesehen = new Set();
  return news.filter(n => {
    if (!n.date || n.date < ab || gesehen.has(n.url)) return false;
    const text = dkNorm([n.title, n.summary, n.provider].join(' '));
    const ok = begriffe.some(b => new RegExp('(^|[^a-z0-9äöüß])' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9äöüß])').test(text));
    if (ok) gesehen.add(n.url);
    return ok;
  }).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);
}

function dkExport(rows) {
  const zeile = r => `| ${r.tool || '–'} | ${r.modell || '–'} | ${r.speicher || '–'} | ${r.training} | ${r.vertrag} | ${r.geprueft || 'nie'} | ${r.notiz || ''} |`;
  return `KI-Datenkarte (Stand ${new Date().toLocaleDateString('de-DE')})\n\n| Werkzeug | Modell | Speicherdauer | Training mit unseren Daten | Vertrag | Zuletzt geprüft | Notiz |\n|---|---|---|---|---|---|---|\n${rows.map(zeile).join('\n')}\n\nAngaben aus eigener Prüfung der Anbieter-Unterlagen, keine Rechtsberatung.`;
}

function buildDatenkarte(root) {
  let rows = store.get(DK_KEY, null);
  if (!Array.isArray(rows)) { rows = dkStart(); store.set(DK_KEY, rows); }
  let news = [];
  const box = el('div', null, 'box lab-dk');
  const head = el('div', null, 'lab-dk-head');
  head.append(el('span', 'NEU', 'badge'), el('h3', 'KI-Datenkarte: Welches Tool speichert was wie lange?'));
  const hint = el('p', 'Eine Zeile je Werkzeug und Modell. Nennt eine neue Radar-Meldung ein eingetragenes Modell, wird die Zeile gelb. Ist die letzte Prüfung älter als ein Jahr, steht „Prüfung fällig“ dran. Alles bleibt auf diesem Gerät.', 'lab-hint');
  const list = el('div', null, 'lab-dk-list');
  const add = el('button', '+ Zeile hinzufügen', 'lab-btn'); add.type = 'button';
  const exp = copyBlock('Export für den Datenschutzbeauftragten', '');
  box.append(head, hint, list, add, exp.box);
  root.append(box);

  const save = () => { store.set(DK_KEY, rows); exp.pre.textContent = dkExport(rows); };
  add.addEventListener('click', () => { rows.push({id:'dk' + Date.now().toString(36), tool:'', modell:'', speicher:'', training:'unklar', vertrag:'unklar', geprueft:'', notiz:''}); save(); render(); list.lastElementChild?.querySelector('input')?.focus(); });

  function feld(label, row, key, ph) {
    const w = el('label', null, 'lab-dk-field'); w.append(el('span', label));
    const i = el('input'); i.type = key === 'geprueft' ? 'date' : 'text'; i.value = row[key] || ''; if (ph) i.placeholder = ph;
    i.addEventListener('change', () => { row[key] = i.value.trim(); save(); if (key !== 'notiz' && key !== 'speicher') render(); });
    w.append(i); return w;
  }
  function wahl(label, row, key, opts) {
    const w = el('label', null, 'lab-dk-field'); w.append(el('span', label));
    const sel = el('select'); for (const o of opts) { const op = el('option', o); op.value = o; op.selected = row[key] === o; sel.append(op); }
    sel.addEventListener('change', () => { row[key] = sel.value; save(); render(); });
    w.append(sel); return w;
  }
  function render() {
    const offen = new Set([...list.querySelectorAll('.lab-dk-row')].map((c, i) => c.querySelector('details')?.open ? c.dataset.id : null).filter(Boolean));
    list.replaceChildren(...rows.map(row => {
      const treffer = dkTreffer(row, news);
      const card = el('article', null, 'lab-dk-row' + (treffer.length ? ' gelb' : ''));
      card.dataset.id = row.id;
      const top = el('div', null, 'lab-dk-top');
      top.append(el('b', [row.tool, row.modell].filter(Boolean).join(' · ') || 'Neue Zeile'));
      if (treffer.length) top.append(el('i', 'Neue Meldung', 'ds-tone w'));
      if (dkFaellig(row)) top.append(el('i', 'Prüfung fällig', 'ds-tone b'));
      else top.append(el('i', 'geprüft', 'ds-tone g'));
      const grid = el('div', null, 'lab-dk-grid');
      grid.append(feld('Werkzeug', row, 'tool', 'z. B. Claude API'), feld('Modell', row, 'modell', 'z. B. Claude Opus 5.6'),
        feld('Speicherdauer', row, 'speicher', 'z. B. 30 Tage'), wahl('Training mit unseren Daten', row, 'training', dkTraining),
        wahl('Vertrag', row, 'vertrag', dkVertrag), feld('Zuletzt geprüft', row, 'geprueft'), feld('Notiz', row, 'notiz', 'Wofür, wer ist zuständig?'));
      const kurz = el('p', `Speicher: ${row.speicher || '–'} · Training: ${row.training} · Vertrag: ${row.vertrag} · geprüft: ${row.geprueft ? row.geprueft.split('-').reverse().join('.') : 'nie'}`, 'lab-dk-kurz');
      const det = el('details', null, 'lab-dk-edit'); det.open = offen.has(row.id) || (!row.tool && !row.modell);
      det.append(el('summary', 'Bearbeiten'), grid);
      card.append(top, kurz, det);
      if (treffer.length) {
        const ul = el('ul', null, 'lab-dk-news');
        for (const n of treffer) { const li = el('li'); const a = el('a', `${n.date?.split('-').reverse().join('.')} · ${n.title} ↗`); a.href = n.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); ul.append(li); }
        card.append(ul);
      }
      const acts = el('div', null, 'lab-dk-acts');
      const ok = el('button', 'Heute geprüft', 'lab-btn'); ok.type = 'button';
      ok.addEventListener('click', () => { row.geprueft = dkHeute(); save(); render(); });
      const del = el('button', 'Löschen', 'lab-btn ghost'); del.type = 'button';
      del.addEventListener('click', () => { if (confirm('Zeile „' + ([row.tool, row.modell].filter(Boolean).join(' · ') || 'Neue Zeile') + '“ löschen?')) { rows = rows.filter(r => r !== row); save(); render(); } });
      acts.append(ok, del); card.append(acts);
      return card;
    }));
    exp.pre.textContent = dkExport(rows);
  }
  render();
  (async () => {
    const sammeln = [];
    try { const m = await import('./radar-data.js'); for (const r of m.releases || []) sammeln.push({date:r.date, title:r.title, summary:r.summary, provider:r.provider, url:r.url}); } catch {}
    try { const res = await fetch('radar-live.json', {cache:'no-cache'}); if (res.ok) { const d = await res.json(); for (const i of d.items || []) sammeln.push({date:i.date, title:i.title, summary:i.summary || '', provider:i.provider, url:i.url}); } } catch {}
    if (sammeln.length) { news = sammeln; render(); }
  })();
}

window.kompassLabs = {state, gauge:() => gauge(state.pcScore), ampel, shield};
buildProduktcheck();
buildSicherheit();
buildDatenschutz();
})();
