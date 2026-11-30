// Artikelstamm-Check: prüft einen Export aus dem ERP auf Lücken, Fehler und Verkaufschancen.
// Alles läuft im Browser. Die Daten verlassen das Gerät nicht und werden nicht gespeichert,
// nur eine kleine Zusammenfassung (Score, Anzahl) für die Kennzahlen im Seitenkopf.
(() => {
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const notify = () => document.dispatchEvent(new CustomEvent('kompass:labs'));
const eur = n => n == null || isNaN(n) ? '–' : n.toLocaleString('de-DE', {style:'currency', currency:'EUR', maximumFractionDigits:n >= 1000 ? 0 : 2});
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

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
function copyBlock(title, text, open = true, star = true) {
  const box = el('div', null, 'lab-copy' + (star ? '' : ' no-star'));
  const head = el('div', null, 'lab-copy-head');
  const pre = el('pre', text);
  const btn = el('button', 'Kopieren', 'lab-btn'); btn.type = 'button';
  btn.addEventListener('click', () => void copy(pre.textContent, btn, pre));
  head.append(el('b', title), btn);
  box.append(head, pre);
  if (!open) pre.hidden = true;
  return {box, pre};
}

// ---------------------------------------------------------------------
// Spalten erkennen
// ---------------------------------------------------------------------
const normKey = s => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
const FIELDS = [
  ['id',            'Artikelnummer',     ['artikelnummer','artnr','artikelnr','sku','id','itemid','nummer','artikelid','mpn']],
  ['titel',         'Titel',             ['titel','title','bezeichnung','artikelbezeichnung','name','produktname','kurztext','artikelname']],
  ['marke',         'Marke',             ['marke','brand','hersteller','manufacturer','fabrikat']],
  ['gtin',          'EAN / GTIN',        ['ean','gtin','ean13','barcode','gtin13','eancode']],
  ['preis',         'Preis',             ['preis','vk','vkpreis','verkaufspreis','price','bruttopreis','vkbrutto','preisbrutto']],
  ['uvp',           'UVP',               ['uvp','listenpreis','streichpreis','msrp','rrp','herstellerpreis']],
  ['bestand',       'Bestand',           ['bestand','lagerbestand','menge','stock','qty','lager','anzahl']],
  ['verfuegbarkeit','Verfügbarkeit',     ['verfuegbarkeit','availability','lieferstatus','status','lieferbarkeit']],
  ['lieferzeit',    'Lieferzeit',        ['lieferzeit','leadtime','lieferdauer']],
  ['kategorie',     'Kategorie',         ['kategorie','warengruppe','category','gruppe','produktkategorie','produkttyp','typ']],
  ['beschreibung',  'Beschreibung',      ['beschreibung','description','langtext','produktbeschreibung','text','langbeschreibung']],
  ['bild',          'Bild',              ['bild','bildurl','image','imagelink','imageurl','foto','bildlink','bild1']],
  ['url',           'Produkt-URL',       ['url','link','produkturl','shopurl','produktlink','deeplink']],
  ['groesse',       'Größe / Rahmenhöhe',['groesse','rahmenhoehe','rahmengroesse','size','gr','rh']],
  ['farbe',         'Farbe',             ['farbe','color','colour']],
  ['akku',          'Akku (Wh)',         ['akku','akkuwh','wh','batterie','akkukapazitaet','akkuleistung']],
  ['motor',         'Motor',             ['motor','antrieb','motorhersteller']],
  ['gewicht',       'Gewicht',           ['gewicht','weight','gewichtkg','fahrzeuggewicht']],
  ['zgg',           'Zul. Gesamtgewicht',['zgg','zulgesamtgewicht','zulaessigesgesamtgewicht','maxgewicht','systemgewicht','maxsystemgewicht']],
  ['leasing',       'Leasingfähig',      ['leasing','leasingfaehig','dienstrad','jobrad','dienstradleasing']],
  ['modelljahr',    'Modelljahr',        ['modelljahr','jahr','year','saison']],
];
const LABEL = Object.fromEntries(FIELDS.map(([k, l]) => [k, l]));

function mapColumns(header) {
  const map = {}, used = new Set();
  const keys = header.map(normKey);
  for (const pass of ['exact', 'prefix']) {
    for (const [field, , syn] of FIELDS) {
      if (map[field] != null) continue;
      const idx = keys.findIndex((k, i) => !used.has(i) && k && (pass === 'exact' ? syn.includes(k) : syn.some(s => s.length > 2 && (k.startsWith(s) && k.length - s.length <= 6 || s.startsWith(k) && k.length > 3))));
      if (idx >= 0) { map[field] = idx; used.add(idx); }
    }
  }
  return map;
}

// ---------------------------------------------------------------------
// CSV lesen (Semikolon, Komma, Tab oder |, mit Anführungszeichen)
// ---------------------------------------------------------------------
function parseCSV(text) {
  text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) return {header:[], rows:[], sep:';'};
  const first = text.split('\n')[0];
  const sep = [';', '\t', ',', '|'].map(s => [s, first.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell); rows.push(row);
  const header = rows.shift().map(h => h.trim());
  return {header, rows:rows.filter(r => r.some(c => c.trim())), sep};
}

// ---------------------------------------------------------------------
// Werte deuten
// ---------------------------------------------------------------------
function parsePrice(v) {
  if (v == null) return null;
  let s = String(v).replace(/[€\s]|eur(o)?/gi, '').replace(/[^\d.,-]/g, '');
  if (!s) return null;
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (lc >= 0) s = /,\d{3}$/.test(s) && !/,\d{3},/.test(s) && s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
const parseInt0 = v => { const n = parseInt(String(v ?? '').replace(/[^\d-]/g, ''), 10); return isNaN(n) ? null : n; };
function gtinValid(code) {
  const d = String(code).replace(/\s/g, '');
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(d)) return false;
  const nums = [...d].map(Number), check = nums.pop();
  const sum = nums.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - sum % 10) % 10 === check;
}
const yes = v => /^(ja|j|yes|y|1|true|x|wahr|leasingfähig|leasingfaehig)$/i.test(String(v ?? '').trim());
const filled = v => v != null && String(v).trim() !== '' && !/^(-|n\/a|na|null|tbd|\?|0000)$/i.test(String(v).trim());
const ACCESSORY = /helm|schloss|tasche|schlauch|reifen|mantel|zubeh|licht|lampe|pumpe|korb|trinkflasche|handschuh|sattel|pedal|kette|ersatzteil|werkzeug|ständer|staender|klingel|spiegel|gutschein|service|inspektion|pflege|öl|oel|kindersitz|anhänger|anhaenger|ladeger/i;
const BIKE = /e-?bike|pedelec|fahrrad|trekking|city|urban|mtb|mountainbike|gravel|rennrad|lastenrad|cargo|kinderrad|jugendrad|crossrad|faltrad|klapprad|rad\b|bike\b|hardtail|fully/i;
const EBIKE = /e-?bike|pedelec|elektro|e-mtb|s-pedelec|\be-(trekking|city|cargo|lastenrad|gravel|mtb|urban)/i;
const FLUFF = /!!|\b(top|super|hammer|mega|sale|angebot|aktion|gratis|kostenlos|bestpreis|knaller|schnäppchen|schnaeppchen)\b/i;

// ---------------------------------------------------------------------
// Prüfregeln
// ---------------------------------------------------------------------
// w = Gewicht im Score; when = gilt nur für passende Artikel; sev = kritisch (k) oder Hinweis (h)
const RULES = [
  {key:'id',      label:'Artikelnummer fehlt',              w:8,  sev:'k', test:a => filled(a.v.id)},
  {key:'dupId',   label:'Artikelnummer doppelt',            w:6,  sev:'k', test:a => !a.dupId},
  {key:'titel',   label:'Titel fehlt',                      w:10, sev:'k', test:a => filled(a.v.titel)},
  {key:'titelQ',  label:'Titel zu kurz, zu lang oder Werbesprache', w:4, sev:'h', when:a => filled(a.v.titel), test:a => { const t = a.v.titel.trim(); return t.length >= 20 && t.length <= 150 && !FLUFF.test(t) && t !== t.toUpperCase(); }},
  {key:'dupTitel',label:'Titel mehrfach vergeben',          w:3,  sev:'h', when:a => filled(a.v.titel), test:a => !a.dupTitel},
  {key:'marke',   label:'Marke fehlt',                      w:6,  sev:'k', test:a => filled(a.v.marke)},
  {key:'gtin',    label:'EAN fehlt',                        w:8,  sev:'k', test:a => filled(a.v.gtin)},
  {key:'gtinOk',  label:'EAN ungültig (Prüfziffer)',        w:6,  sev:'k', when:a => filled(a.v.gtin), test:a => gtinValid(a.v.gtin)},
  {key:'dupGtin', label:'EAN doppelt vergeben',             w:6,  sev:'k', when:a => filled(a.v.gtin), test:a => !a.dupGtin},
  {key:'preis',   label:'Preis fehlt oder 0',               w:10, sev:'k', test:a => a.preis > 0},
  {key:'uvp',     label:'Preis über UVP',                   w:3,  sev:'h', when:a => a.preis > 0 && a.uvp > 0, test:a => a.preis <= a.uvp},
  {key:'bestand', label:'Bestand oder Verfügbarkeit fehlt', w:8,  sev:'k', test:a => a.bestand != null || filled(a.v.verfuegbarkeit)},
  {key:'stockOk', label:'„Auf Lager“, aber Bestand 0',      w:4,  sev:'k', when:a => a.bestand != null && filled(a.v.verfuegbarkeit), test:a => !(a.bestand <= 0 && /auf lager|sofort|lieferbar|in stock|vorr/i.test(a.v.verfuegbarkeit) && !/nicht/i.test(a.v.verfuegbarkeit))},
  {key:'bild',    label:'Bild fehlt',                       w:8,  sev:'k', test:a => filled(a.v.bild)},
  {key:'url',     label:'Produkt-URL fehlt',                w:5,  sev:'h', test:a => filled(a.v.url)},
  {key:'kategorie',label:'Kategorie fehlt',                 w:5,  sev:'h', test:a => filled(a.v.kategorie)},
  {key:'text',    label:'Beschreibung fehlt oder unter 60 Zeichen', w:6, sev:'k', test:a => (a.v.beschreibung || '').trim().length >= 60},
  {key:'textLang',label:'Beschreibung unter 300 Zeichen',   w:4,  sev:'h', when:a => (a.v.beschreibung || '').trim().length >= 60, test:a => a.v.beschreibung.trim().length >= 300},
  {key:'groesse', label:'Rad ohne Größe / Rahmenhöhe',      w:5,  sev:'k', when:a => a.bike, test:a => filled(a.v.groesse)},
  {key:'akku',    label:'E-Bike ohne Akku in Wh',           w:6,  sev:'k', when:a => a.ebike, test:a => /\d{3,4}/.test(a.v.akku || '') || /\d{3,4}\s?wh/i.test(a.v.beschreibung || '')},
  {key:'motor',   label:'E-Bike ohne Motorangabe',          w:4,  sev:'h', when:a => a.ebike, test:a => filled(a.v.motor) || /\d{2,3}\s?nm|bosch|shimano ep|yamaha|brose|bafang|fazua|\btq\b/i.test(a.v.beschreibung || '')},
  {key:'zgg',     label:'Rad ohne zul. Gesamtgewicht',      w:3,  sev:'h', when:a => a.bike, test:a => filled(a.v.zgg) || /zul[äa]ssiges gesamtgewicht|\bzgg\b/i.test(a.v.beschreibung || '')},
  {key:'gewicht', label:'Gewicht fehlt',                    w:3,  sev:'h', when:a => a.bike, test:a => filled(a.v.gewicht)},
  {key:'einheit', label:'Gewicht ohne einheitliche Einheit',w:2,  sev:'h', when:a => a.bike && filled(a.v.gewicht), test:a => a.unitOk},
  {key:'leasing', label:'Rad ab 750 € ohne Leasing-Kennzeichen', w:3, sev:'h', when:a => a.bike && a.preis >= 750, test:a => yes(a.v.leasing)},
];
const RULE = Object.fromEntries(RULES.map(r => [r.key, r]));

// Vertriebskanäle und was sie mindestens brauchen
const CHANNELS = [
  {key:'google', label:'Google Shopping', kurz:'Google', need:['id','titel','marke','gtin','gtinOk','preis','bestand','stockOk','bild','url','text'], hint:'Pflichtfelder für Merchant Center: ID, Titel, Beschreibung, Link, Bild, Preis, Verfügbarkeit, Marke und gültige EAN.'},
  {key:'agent',  label:'KI-Einkaufsagenten', kurz:'Agenten', need:['id','titel','marke','gtinOk','preis','bestand','stockOk','bild','url','text','textLang','groesse','akku','motor','zgg'], hint:'ChatGPT, Gemini und Co. vergleichen harte Fakten: zusätzlich ausführlicher Text, Größe, Akku, Motor und Gesamtgewicht.'},
  {key:'markt',  label:'Marktplätze', kurz:'Marktpl.', need:['id','dupId','titel','marke','gtin','gtinOk','dupGtin','preis','bestand','bild','kategorie'], hint:'Marktplätze ordnen über die EAN zu: Dubletten und falsche Prüfziffern führen zu Sperren oder falschen Angeboten.'},
  {key:'leasing',label:'Dienstrad & Firmenkunden', kurz:'Dienstrad', only:a => a.bike && a.preis >= 750, need:['preis','bestand','url','leasing','groesse'], hint:'Räder ab 750 € mit Leasing-Kennzeichen, Größe, Bestand und Link sind die Basis für Firmenkunden-Angebote und Leasing-Leads.'},
];

function analyse(parsed) {
  const map = mapColumns(parsed.header);
  const items = parsed.rows.map((r, i) => {
    const v = {};
    for (const [f] of FIELDS) v[f] = map[f] != null ? (r[map[f]] ?? '').trim() : '';
    const text = `${v.kategorie} ${v.titel}`;
    const bike = !ACCESSORY.test(v.kategorie || '') && (BIKE.test(text) || filled(v.akku) || filled(v.groesse) && /\d{2}\s?(cm|zoll|")/i.test(v.groesse)) && !(ACCESSORY.test(v.titel) && !BIKE.test(v.kategorie));
    const ebike = bike && (EBIKE.test(text) || /\d{3,4}/.test(v.akku || ''));
    return {row:i + 2, v, preis:parsePrice(v.preis), uvp:parsePrice(v.uvp), bestand:parseInt0(v.bestand), bike, ebike};
  });
  // Dubletten
  const count = key => { const m = new Map(); for (const a of items) { const k = key(a); if (k) m.set(k, (m.get(k) || 0) + 1); } return m; };
  const ids = count(a => filled(a.v.id) && a.v.id.toLowerCase()), gt = count(a => filled(a.v.gtin) && a.v.gtin.replace(/\s/g, '')), ti = count(a => filled(a.v.titel) && normKey(a.v.titel));
  const units = new Set(items.filter(a => a.bike && filled(a.v.gewicht)).map(a => /\d\s?g\b|gramm/i.test(a.v.gewicht) ? 'g' : /kg/i.test(a.v.gewicht) ? 'kg' : 'ohne'));
  const mainUnit = units.has('kg') ? 'kg' : [...units][0];
  for (const a of items) {
    a.dupId = filled(a.v.id) && ids.get(a.v.id.toLowerCase()) > 1;
    a.dupGtin = filled(a.v.gtin) && gt.get(a.v.gtin.replace(/\s/g, '')) > 1;
    a.dupTitel = filled(a.v.titel) && ti.get(normKey(a.v.titel)) > 1;
    const u = !filled(a.v.gewicht) ? mainUnit : /\d\s?g\b|gramm/i.test(a.v.gewicht) ? 'g' : /kg/i.test(a.v.gewicht) ? 'kg' : 'ohne';
    a.unitOk = u === mainUnit && u !== 'ohne';
    let got = 0, total = 0;
    a.fails = [];
    a.pass = {};
    for (const r of RULES) {
      if (r.when && !r.when(a)) { a.pass[r.key] = true; continue; }
      const ok = r.test(a);
      // Kritische Lücken zählen dreifach: ein Artikel ohne EAN oder Bild ist nicht „fast fertig“
      total += ok || r.sev !== 'k' ? r.w : r.w * 3;
      a.pass[r.key] = ok;
      if (ok) got += r.w; else a.fails.push(r.key);
    }
    a.score = total ? Math.round(got / total * 100) : 0;
    a.ready = a.score >= 85 && !a.fails.some(k => RULE[k].sev === 'k');
    a.wert = (a.preis || 0) * Math.max(0, a.bestand || 0);
    a.hebel = a.wert * (100 - a.score) / 100 + (a.preis || 0) * (100 - a.score) / 400;
    a.channels = {};
    for (const c of CHANNELS) a.channels[c.key] = c.only && !c.only(a) ? null : c.need.every(k => a.pass[k]);
  }
  const n = items.length;
  // Gesamtwert: Mittel aus Ø-Artikelscore und Anteil wirklich verkaufsbereiter Artikel
  const avg = n ? Math.round(items.reduce((s, a) => s + a.score, 0) / n) : null;
  const readyPct = pct(items.filter(a => a.ready).length, n);
  const score = n ? Math.round((avg + readyPct) / 2) : null;
  const channels = CHANNELS.map(c => { const rel = items.filter(a => a.channels[c.key] != null); const ok = rel.filter(a => a.channels[c.key]).length; return {...c, ok, total:rel.length, pct:pct(ok, rel.length)}; });
  const ruleStats = RULES.map(r => ({...r, fails:items.filter(a => a.fails.includes(r.key))})).filter(r => r.fails.length).sort((a, b) => (a.sev === b.sev ? 0 : a.sev === 'k' ? -1 : 1) || b.fails.length - a.fails.length);
  const missingCols = FIELDS.filter(([f]) => map[f] == null).map(([f]) => f);
  return {map, items, n, score, avg, readyPct, channels, ruleStats, missingCols, header:parsed.header, sep:parsed.sep};
}
const grade = s => s == null ? {cls:'none', word:'Noch keine Daten'} : s >= 85 ? {cls:'good', word:'Verkaufsbereit'} : s >= 60 ? {cls:'mid', word:'Lückenhaft'} : {cls:'bad', word:'Bremst den Verkauf'};

// ---------------------------------------------------------------------
// Fiktiver Beispiel-Artikelstamm (alle Namen und EANs erfunden, EAN-Präfix 20 = nur intern)
// ---------------------------------------------------------------------
function ean(base) { const d = ('20' + base).padEnd(12, '0').slice(0, 12); const nums = [...d].map(Number); const sum = nums.slice().reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0); return d + (10 - sum % 10) % 10; }
function sampleCSV() {
  const long = (rad, extra) => `${rad} für Alltag und Touren. ${extra} Inklusive fahrfertiger Montage, Probefahrt und erster Inspektion nach 300 km. Rahmengarantie 5 Jahre, Akkugarantie 2 Jahre. Größenberatung im Laden oder per Video-Call. Auch per Dienstrad-Leasing erhältlich.`;
  const rows = [
    ['ArtNr','Bezeichnung','Marke','EAN','VK','UVP','Bestand','Verfügbarkeit','Warengruppe','Beschreibung','Bild','URL','Rahmenhöhe','Akku','Motor','Gewicht','zGG','Leasingfähig','Modelljahr'],
    ['VE-T7-M','Velora Trekking E7 625 Wh, Diamant, Größe M','Velora',ean('1000001'),'3.499,00','3.799,00','6','auf Lager','E-Bike Trekking',long('Trekking-E-Bike mit Bosch Performance Line (75 Nm).','Akku 625 Wh, entnehmbar, Reichweite laut Hersteller bis 140 km im Eco-Modus.'),'https://beispiel.shop/img/ve-t7-m.jpg','https://beispiel.shop/velora-t7','50 cm','625','Bosch Performance Line 75 Nm','25,4 kg','150 kg','ja','2026'],
    ['VE-T7-L','Velora Trekking E7 625 Wh, Diamant, Größe L','Velora',ean('1000002'),'3.499,00','3.799,00','4','auf Lager','E-Bike Trekking',long('Trekking-E-Bike mit Bosch Performance Line (75 Nm).','Akku 625 Wh, entnehmbar.'),'https://beispiel.shop/img/ve-t7-l.jpg','https://beispiel.shop/velora-t7','54 cm','625','Bosch Performance Line 75 Nm','25,8 kg','150 kg','ja','2026'],
    ['VE-C3','VELORA CITY E3 – TOP ANGEBOT!!','Velora',ean('1000003'),'2.299','2.199','9','auf Lager','E-Bike City','Super Stadtrad mit starkem Motor.','https://beispiel.shop/img/ve-c3.jpg','https://beispiel.shop/velora-c3','','','','24500 g','','','2025'],
    ['NO-CG2','Nordhaven Cargo Two Lastenrad 750 Wh','Nordhaven','','5.899,00','5.899,00','4','auf Lager','E-Lastenrad','Lastenrad für zwei Kinder oder Einkäufe, mit Regenverdeck und Sitzbank.','','https://beispiel.shop/nordhaven-cargo-two','Einheitsgröße','750','Shimano EP801','42 kg','','','2026'],
    ['NO-CG1','Nordhaven Cargo One Lastenrad 545 Wh','Nordhaven',ean('2000002'),'4.490,00','4.690,00','0','auf Lager','E-Lastenrad',long('Kompaktes E-Lastenrad mit Bosch Cargo Line (85 Nm).','Akku 545 Wh. Zulässiges Gesamtgewicht 200 kg.'),'https://beispiel.shop/img/no-cg1.jpg','https://beispiel.shop/nordhaven-cargo-one','Einheitsgröße','545','Bosch Cargo Line 85 Nm','38,5 kg','200 kg','ja','2026'],
    ['RL-HT9-S','Ridgeline HT9 Hardtail-MTB 29", Größe S','Ridgeline',ean('3000001'),'1.299,00','1.399,00','3','auf Lager','Mountainbike',long('Hardtail-Mountainbike mit 12-fach-Schaltung und hydraulischen Scheibenbremsen.','Federgabel mit 120 mm Federweg.'),'https://beispiel.shop/img/rl-ht9.jpg','https://beispiel.shop/ridgeline-ht9','41 cm','','','13,9 kg','130 kg','ja','2026'],
    ['RL-HT9-M','Ridgeline HT9 Hardtail-MTB 29", Größe M','Ridgeline',ean('3000001'),'1.299,00','1.399,00','5','auf Lager','Mountainbike',long('Hardtail-Mountainbike mit 12-fach-Schaltung.','Federgabel mit 120 mm Federweg.'),'https://beispiel.shop/img/rl-ht9.jpg','https://beispiel.shop/ridgeline-ht9','45 cm','','','14,1 kg','130 kg','','2026'],
    ['RL-EM5','Ridgeline E-MTB Trail 5 720 Wh','Ridgeline',ean('3000003'),'4.999,00','5.299,00','2','auf Lager','E-MTB','E-Fully für Trails mit 150 mm Federweg und Yamaha PW-X3.','https://beispiel.shop/img/rl-em5.jpg','https://beispiel.shop/ridgeline-trail-5','M','720','Yamaha PW-X3 85 Nm','24,9 kg','140 kg','ja','2026'],
    ['KF-20','Kiwi Kinderrad 20 Zoll, Mint','Kiwi Bikes',ean('4000001'),'399,00','429,00','7','auf Lager','Kinderrad',long('Leichtes Kinderrad für 6 bis 9 Jahre mit 7-Gang-Schaltung.','Rahmen aus Aluminium.'),'https://beispiel.shop/img/kf-20.jpg','https://beispiel.shop/kiwi-20','20 Zoll','','','9,8 kg','60 kg','','2026'],
    ['KF-24','Kiwi Jugendrad 24 Zoll, Petrol','Kiwi Bikes','2012345678901','449,00','479,00','5','auf Lager','Jugendrad','Jugendrad mit 8-Gang-Schaltung für 8 bis 12 Jahre.','https://beispiel.shop/img/kf-24.jpg','https://beispiel.shop/kiwi-24','24 Zoll','','','11,2 kg','80 kg','','2026'],
    ['GR-A1','Strada Gravel A1, Größe 54','Strada',ean('5000001'),'1.899,00','1.899,00','1','auf Lager','Gravelbike',long('Gravelbike aus Aluminium mit 2x11-Schaltung und Reifenfreiheit bis 45 mm.','Montagepunkte für Gepäckträger.'),'https://beispiel.shop/img/gr-a1.jpg','','54 cm','','','9,9 kg','120 kg','ja','2025'],
    ['UR-E2','Urbano E-City Comfort Tiefeinsteiger 500 Wh','Urbano',ean('6000001'),'2.799,00','2.999,00','11','auf Lager','E-Bike City',long('Komfortables E-Citybike mit tiefem Einstieg, Nabenschaltung und Mittelmotor (65 Nm).','Akku 500 Wh, integriert.'),'https://beispiel.shop/img/ur-e2.jpg','https://beispiel.shop/urbano-e2','46 cm','500 Wh','Mittelmotor 65 Nm','26,1 kg','140 kg','','2025'],
    ['UR-E2B','Urbano E-City Comfort Tiefeinsteiger 500 Wh','Urbano',ean('6000002'),'2.799,00','2.999,00','2','auf Lager','E-Bike City','E-Citybike mit tiefem Einstieg und 500-Wh-Akku.','https://beispiel.shop/img/ur-e2.jpg','https://beispiel.shop/urbano-e2','50 cm','500','Mittelmotor 65 Nm','26,3 kg','140 kg','ja','2025'],
    ['HE-U1','Helm Urban Pro mit Rücklicht, M','Lumio',ean('7000001'),'89,90','99,90','24','auf Lager','Zubehör Helme',long('Stadthelm mit integriertem LED-Rücklicht und Magnetverschluss.','Größe M für 55–59 cm Kopfumfang.'),'https://beispiel.shop/img/he-u1.jpg','https://beispiel.shop/helm-urban-pro','M','','','320 g','',' ','2026'],
    ['SC-F9','Faltschloss Fold 900, Sicherheitsstufe 9','Lumio',ean('7000002'),'79,90','','31','auf Lager','Zubehör Schlösser','Faltschloss mit Halter.','','https://beispiel.shop/faltschloss-fold-900','','','','1,1 kg','','',''],
    ['AK-625','Ersatzakku 625 Wh für Velora','Velora',ean('1000099'),'849,00','899,00','0','nicht lieferbar','Ersatzteile Akkus','Ersatzakku 625 Wh, kompatibel mit Velora E7 ab Modelljahr 2024.','https://beispiel.shop/img/ak-625.jpg','https://beispiel.shop/akku-625','','625','','3,6 kg','','',''],
    ['TA-20','Gepäckträgertasche 20 l, wasserdicht','Packwell',ean('8000001'),'69,90','74,90','18','','Zubehör Taschen','Wasserdichte Gepäckträgertasche mit Klicksystem und Reflexstreifen, 20 Liter.','https://beispiel.shop/img/ta-20.jpg','https://beispiel.shop/tasche-20','','','','950 g','','',''],
    ['GS-INS','Inspektion E-Bike inkl. Software-Update','',' ','149,00','','','','Service','Inspektion mit Sicherheitscheck, Software-Update und Probefahrt.','','https://beispiel.shop/inspektion','','','','','','',''],
    ['NO-CG3','Nordhaven Cargo Three Lastenrad 2x545 Wh','Nordhaven',ean('2000003'),'6.990,00','6.990,00','3','in 4 Wochen','E-Lastenrad',long('Langes E-Lastenrad für bis zu drei Kinder mit zwei Akkus (2x 545 Wh) und Bosch Cargo Line.','Zulässiges Gesamtgewicht 250 kg.'),'https://beispiel.shop/img/no-cg3.jpg','https://beispiel.shop/nordhaven-cargo-three','Einheitsgröße','1090','Bosch Cargo Line 85 Nm','47 kg','250 kg','','2026'],
    ['VE-T5-M','Velora Trekking E5 500 Wh, Trapez, Größe M','Velora',ean('1000011'),'2.999,00','3.199,00','8','auf Lager','E-Bike Trekking','','https://beispiel.shop/img/ve-t5.jpg','https://beispiel.shop/velora-t5','50 cm','500','Bosch Active Line Plus','','','ja','2026'],
  ];
  return rows.map(r => r.map(c => /[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(';')).join('\n');
}

// ---------------------------------------------------------------------
// Prompts und Exporte
// ---------------------------------------------------------------------
const art = a => [a.v.titel || '[ohne Titel]', a.v.marke && `Marke: ${a.v.marke}`, a.preis && `Preis: ${eur(a.preis)}`, a.uvp && `UVP: ${eur(a.uvp)}`, a.bestand != null && `Bestand: ${a.bestand}`,
  a.v.groesse && `Größe: ${a.v.groesse}`, a.v.akku && `Akku: ${a.v.akku}`, a.v.motor && `Motor: ${a.v.motor}`, a.v.gewicht && `Gewicht: ${a.v.gewicht}`, a.v.zgg && `zGG: ${a.v.zgg}`,
  a.v.kategorie && `Kategorie: ${a.v.kategorie}`, a.v.beschreibung && `Bisheriger Text: ${a.v.beschreibung.slice(0, 600)}`].filter(Boolean).join('\n');

function fixPrompt(a) {
  return `Du bist Produktdaten-Spezialist für einen Fahrrad- und E-Bike-Fachhändler. Mache diesen Artikel verkaufsfertig für Onlineshop, Google Shopping und KI-Einkaufsassistenten.

Regeln:
- Erfinde keine technischen Daten, EAN, Preise oder Lieferzeiten. Was fehlt, markierst du mit [fehlt – aus Herstellerdaten].
- Titel nach Muster: Marke + Modell + Typ + wichtigstes Merkmal (Akku/Größe/Farbe), 60–120 Zeichen, ohne Werbesprache.
- Beschreibung 400–700 Zeichen: Für wen, wofür, drei Fakten mit Einheit, Service und Leasing-Hinweis.
- Danach eine Feldliste im Format Feld: Wert (title, description, brand, gtin, price, availability, size, color, battery_wh, motor, weight_kg, max_weight_kg, leasing).
- Zum Schluss 3 Fragen, die Kunden einem KI-Assistenten zu diesem Rad stellen würden, mit Antwort in einem Satz.

Gefundene Probleme:
${a.fails.map(k => '- ' + RULE[k].label).join('\n') || '- keine'}

Artikeldaten:
"""
${art(a)}
"""`;
}

function supplierPrompt(r) {
  const byBrand = {};
  for (const a of r.items) for (const k of a.fails) if (['gtin','gtinOk','bild','text','textLang','akku','motor','zgg','gewicht','groesse'].includes(k)) {
    const b = a.v.marke || 'Marke unbekannt';
    (byBrand[b] ||= new Map()).set(a.v.id || a.v.titel, [...((byBrand[b].get(a.v.id || a.v.titel)) || []), RULE[k].label]);
  }
  const lines = Object.entries(byBrand).map(([b, m]) => `${b}:\n` + [...m].slice(0, 12).map(([id, f]) => `  - ${id}: ${f.join(', ')}`).join('\n')).join('\n');
  return `Schreibe für jeden Hersteller unten eine kurze, freundliche E-Mail im Namen unseres Fahrradfachhandels mit der Bitte um fehlende Produktdaten. Pro Mail: Betreff, Anrede ohne Namen, Liste der Artikel mit den fehlenden Angaben, Bitte um Lieferung als CSV oder Datenblatt (gern im BMEcat- oder Herstellerportal-Format) bis in zwei Wochen, Dank. Sachlich, maximal 120 Wörter je Mail.

Fehlende Angaben je Hersteller:
${lines || '(keine Lücken bei Herstellerdaten gefunden)'}`;
}

function leasingPrompt(list) {
  const top = list.slice(0, 12).map(a => `- ${a.v.titel} · ${eur(a.preis)} · ${a.bestand} auf Lager${a.v.groesse ? ' · ' + a.v.groesse : ''}`).join('\n');
  return `Du bist Vertriebsprofi für Dienstrad-Leasing in einem Fahrrad- und E-Bike-Fachhandel. Ziel: Firmenkunden in der Region gewinnen (Leads), die ihren Mitarbeitenden Dienstrad-Leasing anbieten oder ausbauen wollen.

Sofort verfügbare, leasingfähige Räder aus unserem Bestand:
${top}

Erstelle:
1. Eine kurze Kaltakquise-Mail an Personal- oder Geschäftsleitung (max. 120 Wörter, ein klarer nächster Schritt: Infotermin oder Probefahrt-Tag im Betrieb).
2. Einen LinkedIn-Beitrag für unsere Firmenseite mit drei Rädern aus der Liste und Nutzen für Arbeitgeber.
3. Den Aufbau einer Landingpage „Dienstrad für Ihr Team“: Überschrift, 3 Vorteile, Formularfelder (nur was wir wirklich brauchen), Vertrauenselemente.
4. Drei Qualifizierungsfragen, mit denen wir eingehende Firmenanfragen nach Größe und Dringlichkeit einordnen.
Keine erfundenen Rabatte oder Leasingraten, keine echten Firmennamen.`;
}

function magnetPrompt(r) {
  const cats = {};
  for (const a of r.items.filter(a => a.bike)) { const k = a.v.kategorie || 'Rad'; cats[k] = (cats[k] || 0) + Math.max(0, a.bestand || 0); }
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} (${n} auf Lager)`).join(', ');
  return `Du bist Marketing- und Vertriebsberater für einen Fahrrad- und E-Bike-Fachhandel. Unsere bestandsstärksten Radkategorien: ${top || '[Kategorien eintragen]'}.

Entwickle drei Lead-Magnete, mit denen Interessenten freiwillig ihre Kontaktdaten hinterlassen (mit Einwilligung, DSGVO-konform), z. B. Größenrechner, Kaufberater-Quiz, Checkliste „Lastenrad für Familien“, Probefahrt-Termin.
Pro Idee: Titel, Zielgruppe, welche 3–4 Fragen gestellt werden, welche Daten wir abfragen (so wenig wie möglich), welches Angebot am Ende steht und wie wir innerhalb von 15 Minuten nachfassen (Speed to Lead).
Zum Schluss: welche Felder unseres Artikelstamms der Magnet braucht (z. B. Rahmenhöhe, Körpergröße, zulässiges Gesamtgewicht), damit Empfehlungen stimmen.`;
}

function bundlePrompt(r) {
  const bikes = r.items.filter(a => a.bike && a.bestand > 0).sort((a, b) => b.wert - a.wert).slice(0, 5).map(a => `- ${a.v.titel} (${eur(a.preis)})`).join('\n');
  const acc = r.items.filter(a => !a.bike && a.bestand > 0).slice(0, 15).map(a => `- ${a.v.titel} (${eur(a.preis)}, ${a.bestand} Stück)`).join('\n');
  return `Du bist Verkaufsberater in einem Fahrradfachhandel. Stelle für die Räder unten passende Zubehör-Pakete zusammen (Cross-Selling), nur aus dem vorhandenen Zubehör.

Räder:
${bikes || '- [keine Räder mit Bestand]'}

Zubehör auf Lager:
${acc || '- [kein Zubehör im Export]'}

Pro Rad: ein Paket „Sicher starten“ (Pflicht-Zubehör) und ein Paket „Alltag komplett“, jeweils mit Begründung in einem Satz, Gesamtpreis ohne Rabatt und einem Satz für das Verkaufsgespräch. Weise auf fehlendes Zubehör hin, das wir für diese Räder ins Sortiment nehmen sollten.`;
}

const EXPORT_HEAD = 'ArtNr;Bezeichnung;Marke;EAN;VK;UVP;Bestand;Verfügbarkeit;Lieferzeit;Warengruppe;Beschreibung;Bild;URL;Rahmenhöhe;Farbe;Akku;Motor;Gewicht;zGG;Leasingfähig;Modelljahr';
function exportPrompt() {
  return `Ich entwickle das eigene ERP eines Fahrrad- und E-Bike-Händlers. Plane einen nächtlichen Artikelexport als CSV (Semikolon, UTF-8, Kopfzeile) mit genau diesen Spalten:
${EXPORT_HEAD}

Gib mir:
1. Pro Spalte: Datenquelle im ERP (Tabelle/Feld als Platzhalter), Format mit Beispiel (fiktiv), Pflicht ja/nein.
2. Regeln: Preise mit Komma und zwei Nachkommastellen, Gewicht immer in kg, Akku nur als Zahl in Wh, Leasingfähig als ja/nein, Bestand als Summe aller Filialen ohne reservierte Stück.
3. Prüfungen vor dem Export: EAN-Prüfziffer, doppelte Artikelnummern und EAN, Preis über UVP, „auf Lager“ bei Bestand 0.
4. Wie wir denselben Export für Google Merchant Center und KI-Einkaufsagenten weiterverwenden.
Nur Platzhalter, keine echten Systemnamen oder Zugangsdaten.`;
}
const CSV = v => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? '');
function problemCSV(r) {
  const head = ['Zeile','Artikelnummer','Titel','Preis','Bestand','Lagerwert','Score','Probleme'];
  return [head.join(';'), ...[...r.items].sort((a, b) => b.hebel - a.hebel).filter(a => a.fails.length).map(a =>
    [a.row, a.v.id, a.v.titel, a.preis ?? '', a.bestand ?? '', Math.round(a.wert), a.score, a.fails.map(k => RULE[k].label).join(' | ')].map(CSV).join(';'))].join('\n');
}
function feedTSV(r) {
  const avail = a => a.bestand > 0 ? 'in_stock' : /wochen|bestell|vorbest|tage/i.test(a.v.verfuegbarkeit) ? 'backorder' : 'out_of_stock';
  const head = ['id','title','description','link','image_link','availability','price','brand','gtin','condition','product_type','size'];
  const ok = r.items.filter(a => a.channels.google);
  const rows = ok.map(a => [a.v.id, a.v.titel, a.v.beschreibung.replace(/\s+/g, ' ').slice(0, 5000), a.v.url, a.v.bild, avail(a), a.preis.toFixed(2) + ' EUR', a.v.marke, a.v.gtin, 'new', a.v.kategorie, a.v.groesse].map(c => String(c ?? '').replace(/\t/g, ' ')).join('\t'));
  return [head.join('\t'), ...rows].join('\n') + (ok.length < r.n ? `\n\n# ${r.n - ok.length} Artikel fehlen im Feed, weil Pflichtfelder fehlen (siehe Problemliste).` : '');
}

// ---------------------------------------------------------------------
// Instrument für den Seitenkopf: vier Akkus, einer je Vertriebskanal
// ---------------------------------------------------------------------
let lastResult = null;
const summary = () => store.get('kompass-artikel', null);
function akku() {
  const s = summary();
  const wrap = el('div', null, 'zi ak-inst');
  const chans = s?.channels || CHANNELS.map(c => ({key:c.key, kurz:c.kurz, pct:null}));
  const box = svg('svg', {viewBox:'0 0 240 150', role:'img', 'aria-label':s ? 'Ladestand je Vertriebskanal: ' + chans.map(c => `${c.kurz} ${c.pct} Prozent`).join(', ') : 'Ladestand je Vertriebskanal: noch keine Daten geprüft'});
  chans.forEach((c, i) => {
    const x = 14 + i * 57, h = 92, y = 18;
    const lvl = c.pct == null ? 0 : c.pct;
    const cls = c.pct == null ? 'none' : lvl >= 80 ? 'good' : lvl >= 50 ? 'mid' : 'bad';
    box.append(svg('rect', {x:x + 12, y:y - 7, width:16, height:7, rx:2, class:'ak-pol'}));
    box.append(svg('rect', {x, y, width:40, height:h, rx:7, class:'ak-shell'}));
    const fh = Math.max(lvl ? 4 : 0, (h - 8) * lvl / 100);
    box.append(svg('rect', {x:x + 4, y:y + h - 4 - fh, width:32, height:fh, rx:4, class:'ak-fill ' + cls, style:`--d:${i * .12}s`}));
    const t = svg('text', {x:x + 20, y:y + h / 2 + 5, 'text-anchor':'middle', class:'ak-val'}); t.textContent = c.pct == null ? '–' : c.pct + '%';
    const l = svg('text', {x:x + 20, y:y + h + 22, 'text-anchor':'middle', class:'ak-lbl'}); l.textContent = c.kurz;
    box.append(t, l);
  });
  const g = grade(s?.score ?? null);
  const cap = el('div', null, 'lab-gauge-cap ' + g.cls);
  cap.append(el('b', s ? `${s.score} Punkte · ${g.word}` : 'Ladestand je Kanal'), el('span', s ? `${s.n} Artikel geprüft am ${new Date(s.at).toLocaleDateString('de-DE')}` : 'Export einfügen oder Beispiel laden'));
  wrap.append(box, cap);
  return wrap;
}

// ---------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------
function build() {
  const root = document.getElementById('ak-app');
  if (!root) return;
  const mk = (label, fn, cls = 'lab-btn') => { const b = el('button', label, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };

  const input = el('textarea'); input.rows = 8; input.spellcheck = false;
  input.placeholder = 'Export aus dem ERP hier einfügen (CSV mit Kopfzeile, Trennzeichen ; , oder Tab) …\nArtNr;Bezeichnung;Marke;EAN;VK;Bestand;…';
  input.setAttribute('aria-label', 'Artikelstamm als CSV');
  const file = el('input'); file.type = 'file'; file.accept = '.csv,.tsv,.txt,text/csv,text/plain'; file.hidden = true;
  file.addEventListener('change', () => {
    const f = file.files?.[0]; if (!f) return;
    const rd = new FileReader();
    // Viele ERP-Exporte sind Windows-1252: bei Ersatzzeichen noch einmal so lesen
    rd.onload = () => {
      const t = String(rd.result || '');
      if (!/\uFFFD/.test(t)) { input.value = t; run(); return; }
      const r2 = new FileReader();
      r2.onload = () => { input.value = String(r2.result || ''); run(); };
      r2.readAsText(f, 'windows-1252');
    };
    rd.readAsText(f, 'utf-8');
    file.value = '';
  });
  const bar = el('div', null, 'lab-bar');
  bar.append(mk('Beispiel-Artikelstamm laden', () => { input.value = sampleCSV(); run(); }), mk('CSV-Datei öffnen', () => file.click()), mk('Leeren', () => { input.value = ''; run(); input.focus(); }, 'lab-btn ghost'), file);
  const note = el('p', 'Die Daten bleiben auf deinem Gerät und werden nicht gespeichert. Nur Artikeldaten einfügen, keine Kunden- oder Lieferantenpreise, die nicht nach außen dürfen. Das Beispiel ist komplett erfunden.', 'notice');
  const tip = el('details', null, 'ak-tip');
  tip.append(el('summary', 'Welche Spalten werden erkannt?'), el('p', FIELDS.map(([, l, s]) => `${l} (z. B. ${s.slice(0, 3).join(', ')})`).join(' · ')));
  const vorlage = el('details', null, 'ak-tip');
  vorlage.append(el('summary', 'Exportvorlage fürs eigene ERP'),
    el('p', 'Wenn euer ERP diese Spalten in dieser Reihenfolge exportiert (Semikolon, UTF-8), erkennt der Check alles ohne Nacharbeit. Die Vorlage taugt auch als Ticket für die Entwicklung.'),
    copyBlock('Kopfzeile für den Export', EXPORT_HEAD, true, false).box,
    copyBlock('Prompt: Export im ERP einrichten', exportPrompt(), false).box);
  const inBox = el('div', null, 'box lab-input');
  inBox.append(el('h3', 'Artikelstamm einfügen'), input, bar, note, tip, vorlage);
  const out = el('div', null, 'lab-out ak-out');
  root.append(inBox, out);

  let timer, filter = 'all', query = '', current = null, openRow = null;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 350); });

  function run() {
    const parsed = parseCSV(input.value);
    out.replaceChildren();
    if (!parsed.rows.length) {
      current = lastResult = null;
      document.dispatchEvent(new CustomEvent('kompass:artikel'));
      if (summary()) { store.set('kompass-artikel', null); notify(); }
      out.append(el('p', 'Sobald ein Export drinsteht, siehst du hier: wie verkaufsbereit jeder Kanal ist, welche Artikel zuerst gepflegt werden sollten und wo Vertriebschancen liegen.', 'lab-empty'));
      return;
    }
    const r = current = lastResult = analyse(parsed);
    document.dispatchEvent(new CustomEvent('kompass:artikel'));
    filter = 'all'; query = ''; openRow = null;
    store.set('kompass-artikel', {score:r.score, n:r.n, ready:r.items.filter(a => a.ready).length, channels:r.channels.map(c => ({key:c.key, kurz:c.kurz, pct:c.total ? c.pct : null})), at:Date.now()});
    notify();
    out.append(overview(r), hebelBox(r), chancen(r), rulesBox(r), tableBox(r), exportBox(r));
  }

  function overview(r) {
    const box = el('div', null, 'box');
    const g = grade(r.score);
    const head = el('div', null, 'lab-score ' + g.cls);
    const bad = r.items.filter(a => a.fails.some(k => RULE[k].sev === 'k'));
    const wertLuecke = bad.reduce((s, a) => s + a.wert, 0), wert = r.items.reduce((s, a) => s + a.wert, 0);
    head.append(el('b', String(r.score)), el('span', g.word), el('small', `Gesamtwert aus Ø ${r.avg} Punkten je Artikel und ${r.readyPct} % verkaufsbereiten Artikeln · ${r.n} Artikel · ${r.items.filter(a => a.ready).length} verkaufsbereit · ${bad.length} mit kritischen Lücken · ${eur(wertLuecke)} von ${eur(wert)} Lagerwert betroffen`));
    const ch = el('div', null, 'ak-channels');
    for (const c of r.channels) {
      const cls = !c.total ? 'none' : c.pct >= 80 ? 'good' : c.pct >= 50 ? 'mid' : 'bad';
      const card = el('div', null, 'ak-ch ' + cls);
      const top = el('div', null, 'ak-ch-top'); top.append(el('b', c.label), el('span', c.total ? c.pct + ' %' : '–'));
      const prog = el('div', null, 'lab-progress ' + cls); const fill = el('i'); fill.style.width = (c.total ? c.pct : 0) + '%'; prog.append(fill);
      card.append(top, prog, el('small', c.total ? `${c.ok} von ${c.total} Artikeln bereit. ${c.hint}` : 'Keine passenden Artikel im Export.'));
      ch.append(card);
    }
    box.append(el('h3', 'Verkaufsbereitschaft je Kanal'), head, ch);
    if (r.missingCols.length) {
      const imp = r.missingCols.filter(f => ['gtin','bild','url','beschreibung','marke','bestand','preis','leasing','groesse','akku'].includes(f));
      if (imp.length) box.append(el('p', `Diese Spalten fehlen im Export: ${imp.map(f => LABEL[f]).join(', ')}. Wenn sie im ERP gepflegt sind, mit exportieren – sonst zählen sie als Lücke.`, 'lab-warn'));
    }
    const found = el('div', null, 'ak-map');
    for (const [f, idx] of Object.entries(r.map)) found.append(el('span', `${LABEL[f]} ← ${r.header[idx]}`));
    const det = el('details', null, 'ak-tip'); det.append(el('summary', `${Object.keys(r.map).length} Spalten erkannt`), found);
    box.append(det);
    return box;
  }

  function hebelBox(r) {
    const box = el('div', null, 'box');
    const list = [...r.items].filter(a => a.fails.length).sort((a, b) => b.hebel - a.hebel).slice(0, 8);
    box.append(el('h3', 'Zuerst pflegen: größter Umsatzhebel'), el('p', 'Sortiert nach Lagerwert mal Datenlücke: Hier bremsen fehlende Angaben den meisten Umsatz.', 'lab-hint'));
    if (!list.length) { box.append(el('p', 'Keine Lücken gefunden – stark.', 'lab-empty')); return box; }
    const ol = el('ol', null, 'ak-hebel');
    for (const a of list) {
      const li = el('li');
      const btn = el('button', null, 'ak-hebel-btn'); btn.type = 'button';
      btn.append(el('b', a.v.titel || a.v.id || `Zeile ${a.row}`), el('span', `${eur(a.preis)} · ${a.bestand ?? '?'} Stk. · Score ${a.score}`), el('small', a.fails.slice(0, 3).map(k => RULE[k].label).join(' · ') + (a.fails.length > 3 ? ` · +${a.fails.length - 3}` : '')));
      btn.addEventListener('click', () => { openRow = a.row; filter = 'all'; query = ''; renderTable(); document.getElementById('ak-table')?.scrollIntoView({behavior:'smooth', block:'start'}); });
      li.append(btn); ol.append(li);
    }
    box.append(ol);
    return box;
  }

  function chancen(r) {
    const box = el('div', null, 'box');
    box.append(el('h3', 'Vertriebschancen aus dem Bestand'), el('p', 'Aus Bestand und Datenlage abgeleitet. Die Prompts enthalten nur Artikeldaten, keine Kundendaten.', 'lab-hint'));
    const grid = el('div', null, 'ak-grid');
    const leas = r.items.filter(a => a.bike && a.preis >= 750 && a.bestand > 0 && yes(a.v.leasing)).sort((a, b) => b.wert - a.wert);
    const leasMiss = r.items.filter(a => a.bike && a.preis >= 750 && !yes(a.v.leasing));
    const slow = r.items.filter(a => a.bestand >= 5 && a.preis >= 500).sort((a, b) => b.wert - a.wert);
    const acc = r.items.filter(a => !a.bike && a.bestand > 0);
    const card = (kicker, titel, text, prompt, tone, name) => {
      const c = el('div', null, 'ak-card ' + tone);
      c.append(el('span', kicker, 'ak-kicker'), el('b', titel), el('p', text));
      const cb = copyBlock('Prompt: ' + name, prompt, false);
      const more = el('button', 'Prompt anzeigen', 'lab-btn ghost'); more.type = 'button';
      more.addEventListener('click', () => { cb.pre.hidden = !cb.pre.hidden; more.textContent = cb.pre.hidden ? 'Prompt anzeigen' : 'Prompt ausblenden'; });
      c.append(cb.box, more);
      return c;
    };
    grid.append(
      card('Leads · Firmenkunden', `${leas.length} leasingfähige Räder sofort verfügbar`, leas.length ? `Lagerwert ${eur(leas.reduce((s, a) => s + a.wert, 0))}. Basis für Kaltakquise, LinkedIn und eine Dienstrad-Landingpage.${leasMiss.length ? ` Bei ${leasMiss.length} weiteren Rädern ab 750 € fehlt das Leasing-Kennzeichen.` : ''}` : `Kein Rad ab 750 € ist als leasingfähig markiert${leasMiss.length ? ` (${leasMiss.length} Kandidaten)` : ''}. Spalte „Leasingfähig“ pflegen, dann entsteht hier die Firmenkunden-Liste.`, leasingPrompt(leas.length ? leas : leasMiss), 'green', 'Dienstrad-Leads bei Firmenkunden'),
      card('Leads · Privatkunden', 'Lead-Magnet aus den stärksten Kategorien', 'Größenrechner, Kaufberater oder Checkliste: Interessenten geben freiwillig Kontakt und Bedarf an, ihr fasst in 15 Minuten nach.', magnetPrompt(r), 'violet', 'Lead-Magnete aus dem Sortiment'),
      card('Umsatz · Cross-Selling', `${acc.length} Zubehörartikel für Pakete`, 'Zubehör-Pakete zu den wertvollsten Rädern: steigert den Warenkorb, gerade wenn KI-Agenten größere Bestellungen auslösen.', bundlePrompt(r), 'cyan', 'Zubehör-Pakete zum Rad'),
      card('Abverkauf · hoher Bestand', `${slow.length} Artikel mit 5+ Stück ab 500 €`, slow.length ? `Gebundener Lagerwert ${eur(slow.reduce((s, a) => s + a.wert, 0))}. Erst die Daten dieser Artikel auf 85+ Punkte bringen, dann gezielt bewerben.` : 'Kein auffällig hoher Bestand bei teuren Artikeln.', `Du bist Vertriebs- und Marketingberater für einen Fahrradhandel. Diese Artikel binden viel Lagerwert:\n${slow.slice(0, 10).map(a => `- ${a.v.titel} · ${eur(a.preis)} · ${a.bestand} Stück · Datenscore ${a.score}`).join('\n') || '- [keine]'}\n\nSchlage für jeden Artikel eine Maßnahme vor (Produktdaten verbessern, Probefahrt-Aktion, Firmenkunden-Angebot, Paket mit Zubehör, Social-Post), sortiert nach erwarteter Wirkung. Keine Rabatte erfinden; wo ein Preisnachlass sinnvoll wäre, nur „Preis prüfen“ schreiben.`, 'amber', 'Abverkauf bei hohem Bestand'),
    );
    box.append(grid);
    return box;
  }

  function rulesBox(r) {
    const box = el('div', null, 'box');
    box.append(el('h3', 'Gefundene Probleme'), el('p', 'Antippen filtert die Artikelliste. Rot = kritisch für Feed und Verkauf, Gelb = kostet Sichtbarkeit.', 'lab-hint'));
    if (!r.ruleStats.length) { box.append(el('p', 'Keine Probleme gefunden.', 'lab-empty')); return box; }
    const grid = el('div', null, 'lab-checks');
    for (const rs of r.ruleStats) {
      const row = el('button', null, 'lab-check ak-rule miss ' + (rs.sev === 'k' ? 'crit' : 'warn')); row.type = 'button';
      row.append(el('i', rs.sev === 'k' ? '!' : '·'), el('b', rs.label), el('small', String(rs.fails.length)), el('span', rs.fails.slice(0, 3).map(a => a.v.id || a.v.titel || 'Zeile ' + a.row).join(', ') + (rs.fails.length > 3 ? ' …' : '')));
      row.addEventListener('click', () => { filter = rs.key; query = ''; openRow = null; renderTable(); document.getElementById('ak-table')?.scrollIntoView({behavior:'smooth', block:'start'}); });
      grid.append(row);
    }
    box.append(grid);
    return box;
  }

  let tableHost;
  function tableBox() {
    const box = el('div', null, 'box'); box.id = 'ak-table';
    tableHost = el('div');
    box.append(el('h3', 'Alle Artikel'), tableHost);
    renderTable();
    return box;
  }
  function renderTable() {
    const r = current; if (!r || !tableHost) return;
    tableHost.replaceChildren();
    const tools = el('div', null, 'ak-tools');
    const search = el('input'); search.type = 'search'; search.placeholder = 'Artikel suchen …'; search.value = query; search.setAttribute('aria-label', 'Artikel suchen');
    const sel = el('select'); sel.setAttribute('aria-label', 'Filter');
    for (const [v, l] of [['all', 'Alle Artikel'], ['crit', 'Mit kritischen Lücken'], ['ready', 'Verkaufsbereit'], ...r.ruleStats.map(x => [x.key, x.label + ` (${x.fails.length})`])]) { const o = el('option', l); o.value = v; if (v === filter) o.selected = true; sel.append(o); }
    search.addEventListener('input', () => { query = search.value; draw(); });
    sel.addEventListener('change', () => { filter = sel.value; openRow = null; draw(); });
    tools.append(search, sel);
    const list = el('div', null, 'ak-list');
    tableHost.append(tools, list);
    function draw() {
      list.replaceChildren();
      const q = query.trim().toLowerCase();
      let items = r.items.filter(a => filter === 'all' ? true : filter === 'crit' ? a.fails.some(k => RULE[k].sev === 'k') : filter === 'ready' ? a.ready : a.fails.includes(filter));
      if (q) items = items.filter(a => `${a.v.id} ${a.v.titel} ${a.v.marke} ${a.v.kategorie}`.toLowerCase().includes(q));
      items = items.sort((a, b) => (b.row === openRow) - (a.row === openRow) || a.score - b.score || b.wert - a.wert);
      list.append(el('small', `${items.length} Artikel`, 'ak-count'));
      for (const a of items.slice(0, 80)) list.append(rowEl(a));
      if (items.length > 80) list.append(el('p', `… und ${items.length - 80} weitere. Suche oder Filter nutzen.`, 'lab-hint'));
    }
    draw();
  }
  function rowEl(a) {
    const g = grade(a.score);
    const d = el('details', null, 'ak-row ' + g.cls);
    if (a.row === openRow) d.open = true;
    const s = el('summary');
    const sc = el('b', String(a.score), 'ak-sc');
    const main = el('span', null, 'ak-main');
    main.append(el('strong', a.v.titel || '[ohne Titel]'), el('small', [a.v.id, a.v.marke, eur(a.preis), a.bestand != null ? a.bestand + ' Stk.' : null].filter(Boolean).join(' · ')));
    const chips = el('span', null, 'ak-chips');
    for (const c of CHANNELS) if (a.channels[c.key] != null) chips.append(el('i', c.kurz, a.channels[c.key] ? 'ok' : 'no'));
    s.append(sc, main, chips);
    d.append(s);
    d.addEventListener('toggle', () => {
      if (!d.open || d.dataset.built) return;
      d.dataset.built = '1';
      const body = el('div', null, 'ak-body');
      const ul = el('ul', null, 'ak-fails');
      for (const k of a.fails) ul.append(el('li', RULE[k].label, RULE[k].sev === 'k' ? 'crit' : 'warn'));
      if (!a.fails.length) ul.append(el('li', 'Alles gepflegt.', 'ok'));
      body.append(ul, el('small', `Zeile ${a.row} im Export${a.bike ? (a.ebike ? ' · als E-Bike erkannt' : ' · als Fahrrad erkannt') : ''}`, 'ak-count'));
      if (a.fails.length) body.append(copyBlock('Prompt: Artikel verkaufsfertig machen', fixPrompt(a)).box);
      d.append(body);
    });
    return d;
  }

  function exportBox(r) {
    const box = el('div', null, 'box');
    box.append(el('h3', 'Ergebnisse weitergeben'), el('p', 'Zum Einfügen in Excel, ins Ticket für die ERP-Entwicklung oder als Entwurf für den Feed. Erst prüfen, dann live stellen.', 'lab-hint'));
    const grid = el('div', null, 'ak-export');
    grid.append(
      copyBlock('Problemliste (CSV, nach Umsatzhebel sortiert)', problemCSV(r), false, false).box,
      copyBlock(`Google-Shopping-Feed, Entwurf (${r.items.filter(a => a.channels.google).length} Artikel, TSV)`, feedTSV(r), false, false).box,
      copyBlock('Prompt: fehlende Daten bei Herstellern anfragen', supplierPrompt(r), false).box,
    );
    for (const b of grid.querySelectorAll('.lab-copy')) {
      const pre = b.querySelector('pre');
      const t = el('button', 'Anzeigen', 'lab-btn ghost'); t.type = 'button';
      t.addEventListener('click', () => { pre.hidden = !pre.hidden; t.textContent = pre.hidden ? 'Anzeigen' : 'Ausblenden'; });
      b.querySelector('.lab-copy-head').insertBefore(t, b.querySelector('.lab-copy-head .lab-btn'));
    }
    box.append(grid);
    return box;
  }

  run();
}

const stats = () => { const s = summary(); return s ? [[s.score, 'Punkte'], [s.n, 'Artikel'], [s.ready + '/' + s.n, 'verkaufsbereit']] : [['–', 'Punkte'], ['4', 'Kanäle'], ['0', 'Daten nach außen']]; };
window.kompassArtikel = {akku, stats, analyse, parseCSV, gtinValid, parsePrice, current:() => lastResult};
build();
})();
