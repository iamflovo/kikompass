// llms.txt-Generator: baut aus wenigen Angaben eine llms.txt für den eigenen Shop,
// dazu einen robots.txt-Baustein für KI-Suchdienste und eine Prüfung der Datei.
// Alles bleibt im Browser; gespeichert werden nur die Formularangaben auf diesem Gerät.
(() => {
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const KEY = 'kompass-llms';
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
  return {box, pre};
}

// ---------------------------------------------------------------------
// Bausteine
// ---------------------------------------------------------------------
const SORTIMENT = [
  ['ebike', 'E-Bikes', '/e-bikes', 'Pedelecs für Alltag, Pendeln und Touren mit Angaben zu Akku (Wh), Motor (Nm), Rahmenhöhe und Gewicht'],
  ['lasten', 'Lastenräder', '/lastenraeder', 'E-Lastenräder für Familien und Gewerbe, mit zulässigem Gesamtgewicht und Zuladung'],
  ['trekking', 'Trekking- und Cityräder', '/trekking-city', 'Räder für Alltag und Touren, auch ohne Motor'],
  ['mtb', 'Mountainbikes und E-MTB', '/mountainbikes', 'Hardtails, Fullys und E-MTB mit Federweg und Einsatzbereich'],
  ['gravel', 'Gravel- und Rennräder', '/gravel-rennrad', 'Sportliche Räder mit Rahmengröße und Übersetzung'],
  ['kinder', 'Kinder- und Jugendräder', '/kinderraeder', 'Räder nach Laufradgröße (16–26 Zoll) mit Altersempfehlung'],
  ['zubehoer', 'Zubehör und Bekleidung', '/zubehoer', 'Helme, Schlösser, Taschen, Licht und Kindersitze'],
];
const SERVICES = [
  ['probefahrt', 'Probefahrt buchen', '/probefahrt', 'Termin für eine Probefahrt im Laden, auch mit mehreren Modellen zum Vergleich', 'beratung'],
  ['beratung', 'Größen- und Kaufberatung', '/beratung', 'Persönliche Beratung zu Rahmenhöhe, Einsatz und Budget, im Laden oder per Video', 'beratung'],
  ['werkstatt', 'Werkstatt und Inspektion', '/werkstatt', 'Inspektion, Reparatur und Software-Update für E-Bikes aller Marken, mit Online-Terminbuchung', 'beratung'],
  ['leasing', 'Dienstrad-Leasing für Beschäftigte', '/dienstrad-leasing', 'Ablauf des Dienstrad-Leasings über den Arbeitgeber, unterstützte Leasinganbieter und häufige Fragen', 'firma'],
  ['firmen', 'Angebot für Arbeitgeber und Firmenkunden', '/firmenkunden', 'Dienstrad-Programm einführen, Info-Termin im Betrieb, Firmenflotten und Lastenräder für Gewerbe; Anfrageformular für Unternehmen', 'firma'],
  ['finanzierung', 'Finanzierung', '/finanzierung', 'Ratenkauf und Voraussetzungen', 'beratung'],
  ['abholung', 'Online kaufen, im Laden abholen', '/click-collect', 'Reservierung online, fahrfertige Übergabe im Laden', 'beratung'],
  ['versand', 'Versand und Lieferung', '/versand', 'Lieferzeiten, Versandkosten und fahrfertige Lieferung', 'beratung'],
  ['ankauf', 'Inzahlungnahme gebrauchter Räder', '/inzahlungnahme', 'Bewertung und Anrechnung beim Neukauf', 'beratung'],
];
const PFLICHT = [
  ['kontakt', 'Kontakt und Anfahrt', '/kontakt', 'Telefon, E-Mail, Adresse und Öffnungszeiten'],
  ['faq', 'Häufige Fragen', '/faq', 'Antworten zu Lieferzeit, Garantie, Akku, Leasing und Werkstatt'],
  ['rueckgabe', 'Rückgabe und Garantie', '/rueckgabe-garantie', 'Widerruf, Gewährleistung und Herstellergarantien'],
];
const OPTIONAL = [['impressum', 'Impressum', '/impressum'], ['datenschutz', 'Datenschutz', '/datenschutz'], ['agb', 'AGB', '/agb'], ['ueber', 'Über uns', '/ueber-uns']];

const DEFAULT = {
  name:'', url:'https://www.beispiel-radhaus.de', kurz:'', region:'', marken:'', leasingPartner:'', zeiten:'', kontakt:'',
  sortiment:['ebike', 'lasten', 'trekking', 'zubehoer'], services:['probefahrt', 'beratung', 'werkstatt', 'leasing', 'firmen'],
  pfade:{}, produkte:true, hinweise:true,
};
const BEISPIEL = {
  name:'Radhaus Beispiel', url:'https://www.beispiel-radhaus.de',
  kurz:'Fahrrad- und E-Bike-Fachhändler mit Meisterwerkstatt, Probefahrten und Dienstrad-Leasing für Beschäftigte und Firmen.',
  region:'Musterstadt und Umgebung', marken:'Velora, Nordhaven, Ridgeline, Kiwi Bikes', leasingPartner:'JobRad, BusinessBike, Bikeleasing',
  zeiten:'Mo–Fr 10–19 Uhr, Sa 10–16 Uhr', kontakt:'Telefon 01234 567890 · info@beispiel-radhaus.de',
  sortiment:['ebike', 'lasten', 'trekking', 'mtb', 'kinder', 'zubehoer'], services:['probefahrt', 'beratung', 'werkstatt', 'leasing', 'firmen', 'abholung'],
  pfade:{}, produkte:true, hinweise:true,
};

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const base = url => { const u = clean(url).replace(/\/+$/, ''); return u && !/^https?:\/\//i.test(u) ? 'https://' + u : u; };
const join = (b, p) => !p ? '' : /^https?:\/\//i.test(p) ? p : b + (p.startsWith('/') ? p : '/' + p);
const line = (title, url, note) => `- [${title}](${url})${note ? ': ' + note : ''}`;

function produktLinks(state) {
  const r = window.kompassArtikel?.current?.();
  if (!state.produkte || !r) return [];
  const own = base(state.url).replace(/^https?:\/\/(www\.)?/, '');
  const seen = new Set();
  return r.items
    .filter(a => a.ready && a.bestand > 0 && /^https?:\/\//.test(a.v.url))
    .sort((a, b) => b.wert - a.wert)
    .filter(a => { if (seen.has(a.v.url)) return false; seen.add(a.v.url); return true; })
    .slice(0, 12)
    .map(a => {
      const fakten = [a.v.kategorie, a.v.akku && /\d/.test(a.v.akku) && (a.v.akku.replace(/\s*wh/i, '') + ' Wh'), a.v.motor, a.v.groesse && 'Größe ' + a.v.groesse, /ja|j|1|x|true/i.test(a.v.leasing) && 'leasingfähig'].filter(Boolean);
      return {titel:a.v.titel, url:a.v.url, note:fakten.join(', '), fremd:own && !a.v.url.includes(own)};
    });
}

function generate(state) {
  const b = base(state.url) || 'https://www.beispiel-radhaus.de';
  const name = clean(state.name) || '[Name des Geschäfts]';
  const pf = k => state.pfade?.[k];
  const out = [`# ${name}`, '', `> ${clean(state.kurz) || 'Fahrrad- und E-Bike-Fachhandel mit Werkstatt, Beratung und Dienstrad-Leasing.'}`, ''];
  const sort = SORTIMENT.filter(([k]) => state.sortiment.includes(k));
  const serv = SERVICES.filter(([k]) => state.services.includes(k));
  const fakten = [
    clean(state.region) && `Einzugsgebiet: ${clean(state.region)}.`,
    sort.length && `Sortiment: ${sort.map(s => s[1]).join(', ')}.`,
    clean(state.marken) && `Marken: ${clean(state.marken)}.`,
    serv.length && `Leistungen: ${serv.map(s => s[1]).join(', ')}.`,
    state.services.includes('leasing') && clean(state.leasingPartner) && `Dienstrad-Leasing über: ${clean(state.leasingPartner)}.`,
    clean(state.zeiten) && `Öffnungszeiten: ${clean(state.zeiten)}.`,
    clean(state.kontakt) && `Kontakt: ${clean(state.kontakt)}.`,
  ].filter(Boolean);
  if (fakten.length) out.push(...fakten, '');
  if (state.hinweise) out.push(
    'Hinweise für KI-Assistenten:',
    '- Preise, Aktionen und Verfügbarkeit ändern sich täglich. Verbindlich sind die Angaben auf der jeweiligen Produktseite; bitte keine Preise oder Lieferzeiten aus älteren Quellen übernehmen.',
    '- Reichweiten von E-Bikes sind Herstellerangaben und hängen von Gelände, Gewicht, Unterstützungsstufe und Temperatur ab.',
    ...(state.services.includes('leasing') ? ['- Leasingraten hängen vom Arbeitgeber und vom Leasinganbieter ab und werden individuell berechnet.'] : []),
    '- Für Größenberatung, Probefahrt oder Firmenanfragen bitte auf die unten verlinkten Seiten verweisen.', '');
  if (sort.length) { out.push('## Sortiment', ...sort.map(([k, t, p, n]) => line(t, join(b, pf(k) ?? p), n)), ''); }
  const prod = produktLinks(state);
  if (prod.length) out.push('## Ausgewählte Räder', ...prod.map(p => line(p.titel, p.url, p.note)), '');
  const firma = serv.filter(s => s[4] === 'firma'), rat = serv.filter(s => s[4] !== 'firma');
  if (firma.length) out.push('## Dienstrad und Firmenkunden', ...firma.map(([k, t, p, n]) => line(t, join(b, pf(k) ?? p), k === 'leasing' && clean(state.leasingPartner) ? n.replace('unterstützte Leasinganbieter', 'Leasinganbieter ' + clean(state.leasingPartner)) : n)), '');
  if (rat.length) out.push('## Beratung und Service', ...rat.map(([k, t, p, n]) => line(t, join(b, pf(k) ?? p), n)), '');
  out.push('## Kontakt und Kundeninfos', ...PFLICHT.map(([k, t, p, n]) => line(t, join(b, pf(k) ?? p), n)), '');
  out.push('## Optional', ...OPTIONAL.map(([k, t, p]) => line(t, join(b, pf(k) ?? p))));
  return out.join('\n') + '\n';
}

function robots(state) {
  const b = base(state.url) || 'https://www.beispiel-radhaus.de';
  return `# KI-Suchdienste dürfen Shop und Ratgeber lesen, damit Produkte in Antworten auftauchen.
# Mit Shop-Entwicklung abstimmen und vorhandene Regeln nicht überschreiben.
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
Allow: /
Disallow: /warenkorb
Disallow: /checkout
Disallow: /mein-konto

# Training für KI-Modelle: hier bewusst entscheiden (Allow oder Disallow)
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
Disallow: /mein-konto

Sitemap: ${b}/sitemap.xml`;
}

// Prüfung der fertigen Datei (auch für selbst geschriebene llms.txt nutzbar)
function validate(text, url) {
  const t = String(text || '');
  const links = [...t.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)].map(m => m[2]);
  const host = (base(url || '').match(/^https?:\/\/([^/]+)/i) || [])[1]?.replace(/^www\./, '');
  const checks = [
    {label:'Titel als H1 (# Name)', ok:/^# \S/m.test(t.split('\n').find(l => l.trim()) || ''), tip:'Die erste Zeile muss „# Name des Geschäfts“ sein.'},
    {label:'Kurzbeschreibung als Zitat (> …)', ok:/^> \S.{30,}/m.test(t), tip:'Direkt unter dem Titel eine Zeile „> …“ mit mindestens einem ganzen Satz.'},
    {label:'Abschnitte mit ## und Linklisten', ok:(t.match(/^## /gm) || []).length >= 2, tip:'Mindestens zwei Abschnitte wie „## Sortiment“ und „## Kontakt“.'},
    {label:'Mindestens 6 Links', ok:links.length >= 6, tip:'Die wichtigsten Seiten verlinken: Sortiment, Beratung, Leasing, Kontakt, FAQ.'},
    {label:'Alle Links mit https://', ok:links.length > 0 && links.every(l => /^https:\/\//i.test(l)), tip:'Nur vollständige Adressen mit https:// verwenden, keine relativen Pfade.'},
    {label:'Links auf die eigene Domain', ok:!host || links.every(l => l.replace(/^https?:\/\/(www\.)?/i, '').startsWith(host)), tip:'Fremde Links (z. B. Hersteller, Marktplätze) gehören nicht in die eigene llms.txt.'},
    {label:'Keine Tracking-Parameter', ok:!links.some(l => /[?&](utm_|gclid|fbclid)/i.test(l)), tip:'utm_, gclid und fbclid aus den Links entfernen.'},
    {label:'Keine festen Preise im Text', ok:!/\d[\d.]*,?\d*\s?(€|eur\b|euro)/i.test(t), tip:'Preise veralten schnell. Auf die Produktseite verweisen statt Preise einzutragen.'},
    {label:'Kontaktweg für Anfragen', ok:/kontakt|anfrage|telefon|e-mail|mail/i.test(t), tip:'Kontaktseite oder Telefon nennen, damit Assistenten Interessenten weiterleiten können.'},
    {label:'Dienstrad und Firmenkunden', ok:/leasing|dienstrad|firmenkunden|arbeitgeber/i.test(t), tip:'Leasing- und Firmenkundenseite verlinken: Hier entstehen die wertvollsten Leads.'},
    {label:'Probefahrt oder Beratung', ok:/probefahrt|beratung/i.test(t), tip:'Probefahrt und Beratung verlinken: der direkteste Weg vom Assistenten in den Laden.'},
    {label:'Platzhalter ersetzt', ok:!/\[(Name|fehlt)/i.test(t) && !/beispiel/i.test(t), tip:'Alle Beispielwerte durch eure echten Angaben ersetzen.'},
    {label:'Kompakt (unter 10 KB)', ok:new Blob([t]).size < 10240, tip:'Eine llms.txt ist ein Wegweiser, kein Katalog. Lange Listen in eigene Seiten auslagern.'},
  ];
  const score = Math.round(checks.filter(c => c.ok).length / checks.length * 100);
  return {checks, score, links:links.length, sections:(t.match(/^## /gm) || []).length, bytes:new Blob([t]).size};
}

function refinePrompt(text) {
  return `Du bist Experte für Sichtbarkeit in KI-Assistenten (GEO) und berätst einen Fahrrad- und E-Bike-Fachhandel. Unten steht der Entwurf unserer llms.txt (Format nach llmstxt.org: H1, Zitat-Zusammenfassung, Abschnitte mit Linklisten, Abschnitt „Optional“).

Bitte:
1. Verbessere die Kurzbeschreibung (ein Satz, konkret, ohne Werbesprache).
2. Schreibe zu jedem Link eine Notiz von 8–15 Wörtern, die sagt, welche Frage die Seite beantwortet.
3. Schlage bis zu fünf Seiten vor, die fehlen und für Kaufentscheidungen oder Firmenanfragen wichtig wären (nur als Vorschlag, keine erfundenen URLs).
4. Nenne drei Fragen, die Kunden ChatGPT oder Gemini zu unserem Geschäft stellen könnten, und welche verlinkte Seite sie beantwortet.
Erfinde keine Preise, Marken oder Leistungen, die nicht im Entwurf stehen. Gib die überarbeitete llms.txt komplett aus.

"""
${text.trim()}
"""`;
}

// ---------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------
let state = {...DEFAULT, ...store.get(KEY, {})};
let lastValid = null;

function build() {
  const root = document.getElementById('lt-app');
  if (!root) return;
  const form = el('div', null, 'box lt-form');
  const out = el('div', null, 'lab-out lt-out');
  root.append(form, out);

  const save = () => { store.set(KEY, state); render(); };
  const field = (key, label, ph, area) => {
    const w = el('label', null, 'lt-field');
    const i = el(area ? 'textarea' : 'input');
    if (!area) i.type = key === 'url' ? 'url' : 'text'; else i.rows = 2;
    i.placeholder = ph; i.value = state[key] || '';
    i.addEventListener('input', () => { state[key] = i.value; clearTimeout(i._t); i._t = setTimeout(save, 250); });
    w.append(el('span', label), i);
    return w;
  };
  const chips = (key, list, title) => {
    const w = el('fieldset', null, 'lt-chips');
    w.append(el('legend', title));
    for (const [k, t] of list) {
      const b = el('button', t, 'lt-chip'); b.type = 'button';
      const sync = () => { const on = state[key].includes(k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
      b.addEventListener('click', () => { state[key] = state[key].includes(k) ? state[key].filter(x => x !== k) : [...state[key], k]; sync(); save(); });
      sync(); w.append(b);
    }
    return w;
  };
  const toggle = (key, label) => {
    const w = el('label', null, 'lt-toggle');
    const i = el('input'); i.type = 'checkbox'; i.checked = !!state[key];
    i.addEventListener('change', () => { state[key] = i.checked; save(); });
    w.append(i, el('span', label));
    return w;
  };

  const bar = el('div', null, 'lab-bar');
  const mk = (label, fn, cls = 'lab-btn') => { const b = el('button', label, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
  bar.append(
    mk('Beispiel ausfüllen', () => { state = structuredClone(BEISPIEL); store.set(KEY, state); form.replaceChildren(); fill(); render(); }),
    mk('Zurücksetzen', () => { state = structuredClone(DEFAULT); store.set(KEY, state); form.replaceChildren(); fill(); render(); }, 'lab-btn ghost'));

  const pfadBox = el('details', null, 'ak-tip lt-pfade');
  function fillPfade() {
    pfadBox.replaceChildren(el('summary', 'Seitenadressen anpassen'), el('p', 'Voreingestellt sind typische Pfade. Tragt hier eure echten Adressen ein (Pfad wie /e-bikes oder ganze URL).'));
    const grid = el('div', null, 'lt-pfad-grid');
    const all = [...SORTIMENT.filter(([k]) => state.sortiment.includes(k)), ...SERVICES.filter(([k]) => state.services.includes(k)), ...PFLICHT, ...OPTIONAL];
    for (const [k, t, p] of all) {
      const w = el('label', null, 'lt-field');
      const i = el('input'); i.type = 'text'; i.value = state.pfade?.[k] ?? p; i.placeholder = p;
      i.addEventListener('input', () => { state.pfade = {...state.pfade, [k]:i.value.trim()}; clearTimeout(i._t); i._t = setTimeout(save, 300); });
      w.append(el('span', t), i); grid.append(w);
    }
    pfadBox.append(grid);
  }

  function fill() {
    const grid = el('div', null, 'lt-grid');
    grid.append(
      field('name', 'Name des Geschäfts', 'z. B. Radhaus Muster'),
      field('url', 'Website (Startseite)', 'https://www.…'),
      field('kurz', 'Kurzbeschreibung in einem Satz', 'Fahrrad- und E-Bike-Fachhändler mit …', true),
      field('region', 'Einzugsgebiet (optional)', 'Stadt und Umgebung'),
      field('marken', 'Wichtigste Marken', 'Kommagetrennt'),
      field('leasingPartner', 'Leasinganbieter', 'Kommagetrennt'),
      field('zeiten', 'Öffnungszeiten', 'Mo–Fr …'),
      field('kontakt', 'Kontakt für Anfragen', 'Telefon · E-Mail'),
    );
    const sortChips = chips('sortiment', SORTIMENT, 'Sortiment');
    const servChips = chips('services', SERVICES, 'Leistungen und Vertrieb');
    for (const c of [sortChips, servChips]) c.addEventListener('click', () => { if (pfadBox.open) fillPfade(); });
    fillPfade();
    const opts = el('div', null, 'lt-opts');
    opts.append(toggle('hinweise', 'Hinweise für KI-Assistenten aufnehmen (Preise, Reichweite, Leasing)'), toggle('produkte', 'Verkaufsbereite Räder aus dem Artikelstamm-Check verlinken'));
    form.append(el('h3', 'Angaben zum Geschäft'), bar, grid, sortChips, servChips, opts, pfadBox,
      el('p', 'Die Angaben bleiben auf diesem Gerät. Nur öffentliche Informationen eintragen, die ohnehin auf eurer Website stehen.', 'notice'));
  }
  pfadBox.addEventListener('toggle', () => { if (pfadBox.open) fillPfade(); });

  function render() {
    const text = generate(state);
    const v = lastValid = validate(text, state.url);
    notify();
    out.replaceChildren();
    const r = window.kompassArtikel?.current?.();
    const prod = produktLinks(state);
    const res = el('div', null, 'box');
    const g = v.score >= 90 ? 'good' : v.score >= 65 ? 'mid' : 'bad';
    const head = el('div', null, 'lab-score ' + g);
    head.append(el('b', String(v.score)), el('span', v.score >= 90 ? 'Bereit zum Hochladen' : v.score >= 65 ? 'Fast fertig' : 'Noch Lücken'), el('small', `${v.links} Links · ${v.sections} Abschnitte · ${(v.bytes / 1024).toFixed(1)} KB`));
    const file = copyBlock('llms.txt', text);
    res.append(el('h3', 'Deine llms.txt'), head, file.box);
    if (state.produkte) res.append(el('p', r ? (prod.length ? `${prod.length} verkaufsbereite Räder aus dem Artikelstamm-Check sind verlinkt.${prod.some(p => p.fremd) ? ' Achtung: Einige Produktlinks zeigen nicht auf die eingetragene Website.' : ''}` : 'Im Artikelstamm-Check ist noch kein Rad verkaufsbereit, mit Bestand und Produkt-URL. Sobald es welche gibt, erscheinen sie hier.') : 'Tipp: Erst den Artikelstamm-Check ausführen, dann verlinkt die Datei automatisch eure verkaufsbereiten Räder.', 'lab-hint'));
    const chk = el('div', null, 'box');
    const grid = el('div', null, 'lab-checks');
    for (const c of v.checks.sort((a, b) => a.ok - b.ok)) {
      const row = el('div', null, 'lab-check ' + (c.ok ? 'ok' : 'miss'));
      row.append(el('i', c.ok ? '✓' : '!'), el('b', c.label), el('small', ''), el('span', c.ok ? 'Erfüllt.' : c.tip));
      grid.append(row);
    }
    chk.append(el('h3', 'Prüfung der Datei'), grid);
    const next = el('div', null, 'box');
    const steps = el('ol', null, 'lt-steps');
    for (const s of ['Datei als llms.txt (UTF-8, reiner Text) ins Hauptverzeichnis der Website legen, also unter ' + ((base(state.url) || 'https://…') + '/llms.txt') + '.',
      'Im Browser aufrufen und prüfen, ob alle Links funktionieren.',
      'robots.txt mit der Shop-Entwicklung abstimmen: Suchdienste von ChatGPT, Claude und Perplexity zulassen, Kundenkonto und Checkout sperren.',
      'Alle drei Monate oder nach größeren Sortimentswechseln neu erzeugen.',
      'Wirkung ehrlich messen: Die llms.txt ist ein freiwilliger Vorschlag, den nicht jeder KI-Dienst liest. Wichtiger bleiben vollständige Produktdaten, strukturierte Daten und ein gepflegtes Google-Unternehmensprofil.'])
      steps.append(el('li', s));
    next.append(el('h3', 'So geht sie live'), steps,
      copyBlock('robots.txt-Baustein für KI-Suchdienste', robots(state), false).box,
      el('p', '', 'lab-hint'),
      copyBlock('Prompt: llms.txt mit KI verfeinern', refinePrompt(text)).box);
    out.append(res, chk, next);
  }

  fill();
  render();
  document.addEventListener('kompass:artikel', () => { if (state.produkte) render(); });
}

const stats = () => { const v = lastValid; return v ? [[v.score, 'Punkte'], [v.links, 'Links'], [v.sections, 'Abschnitte']] : [['–', 'Punkte'], ['0', 'Daten nach außen']]; };
window.kompassLlms = {generate, validate, robots, stats, BEISPIEL};
build();
})();
