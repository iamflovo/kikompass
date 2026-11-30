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
// Post-Arten: bestimmen den ersten Satz und die Regeln
// ---------------------------------------------------------------------
const ARTEN = {
  post:{label:'Post', satz:'Erstelle mir einen LinkedIn-Post zum Thema:', regeln:['900–1.500 Zeichen, kurze Absätze mit 1–3 Sätzen.', 'Gib mir danach zwei alternative erste Zeilen zur Auswahl.']},
  kurz:{label:'Kurz', satz:'Erstelle mir einen kurzen LinkedIn-Post (höchstens 600 Zeichen) zum Thema:', regeln:['Höchstens 600 Zeichen, ein Gedanke, auf den Punkt.']},
  story:{label:'Story', satz:'Erstelle mir einen LinkedIn-Post als persönliche Geschichte zum Thema:', regeln:['Aufbau: Situation, Wendepunkt, Erkenntnis, Frage.', 'Wo mein echtes Erlebnis fehlt, setze [Platzhalter] statt etwas zu erfinden.']},
  meinung:{label:'Meinung', satz:'Erstelle mir einen meinungsstarken LinkedIn-Post mit klarer These zum Thema:', regeln:['Starte mit einer klaren, gern unbequemen These.', 'Begründe sie mit 2–3 Argumenten und nenne fair ein Gegenargument.']},
  liste:{label:'Liste', satz:'Erstelle mir einen LinkedIn-Post als Liste mit 5 Punkten zum Thema:', regeln:['5 nummerierte Punkte, je höchstens 2 Zeilen.', 'Ein Satz Einleitung, ein Satz Fazit.']},
  karussell:{label:'Karussell', satz:'Erstelle mir ein LinkedIn-Karussell mit 8 Folien zum Thema:', regeln:['Je Folie: Überschrift (max. 6 Wörter) und höchstens 25 Wörter Text.', 'Folie 1 ist der Aufhänger, Folie 8 die Frage an die Leser.', 'Dazu einen kurzen Begleittext für den Post (max. 600 Zeichen).']},
  umfrage:{label:'Umfrage', satz:'Erstelle mir eine LinkedIn-Umfrage mit Begleittext zum Thema:', regeln:['Eine Frage (max. 140 Zeichen) und 4 Antwortmöglichkeiten (je max. 30 Zeichen).', 'Begleittext max. 500 Zeichen mit meiner eigenen Tendenz.']},
  hooks:{label:'10 Hooks', satz:'Erstelle mir 10 starke Einstiegszeilen für einen LinkedIn-Post zum Thema:', regeln:['Jede Zeile max. 140 Zeichen, unterschiedliche Stile: Zahl, Frage, These, Geständnis, Vorher/Nachher.', 'Markiere deine zwei Favoriten.']},
  kommentar:{label:'Kommentare', satz:'Erstelle mir 3 kluge Kommentare, mit denen ich unter Beiträgen anderer sichtbar werde, zum Thema:', regeln:['Je 2–4 Sätze, mit eigenem Gedanken oder Erfahrung statt Lob.', 'Keine Eigenwerbung.']},
};

// ---------------------------------------------------------------------
// Kategorien und Themenwelt
// ---------------------------------------------------------------------
const KATS = [
  ['heute', 'Heute & neu'], ['news', 'KI-News'], ['vertrieb', 'Vertrieb & Handel'], ['claude', 'Claude & Skills'], ['tools', 'Agenten & Tools'],
  ['regeln', 'Regeln & Recht'], ['praxis', 'KI in der Praxis'], ['ecom', 'E-Commerce'], ['erp', 'ERP & Prozesse'], ['rad', 'Fahrrad & E-Bike'],
  ['karriere', 'Karriere & Team'], ['meinung', 'Meinung & Thesen'], ['anlass', 'Anlässe'], ['serie', 'Serien'], ['merk', 'Gemerkt'], ['alle', 'Alle'],
];
const KAT_LABEL = Object.fromEntries(KATS);
const WELT = {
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
// Themen sammeln
// ---------------------------------------------------------------------
function profil() {
  const def = window.kompassLinkedIn?.PROFIL_DEFAULT || {};
  return {...def, ...store.get('kompass-linkedin-profil', {})};
}
function newsThemen() {
  const list = window.kompassRadar?.fresh?.() || [];
  return list.filter(i => i && i.title).map(i => ({
    id:'n' + hashId(i.url || i.title), kats:newsKats(i), xy:String(i.title).replace(/\.$/, ''), kontext:i.summary ? kuerzen(i.summary, 400) : '',
    quelle:{name:i.provider || i.source || '', datum:i.date || '', url:/^https:\/\//.test(i.url || '') ? i.url : ''}, datum:i.date, hot:!!i.hot, art:'news',
  }));
}
function skillThemen() {
  const S = window.kompassSkills;
  if (!S) return [];
  const out = rangTop(S).map(s => ({id:'s-' + s.id, kats:['claude'], xy:'Der Claude-Skill /' + s.id + ' (' + s.titel + ') im Praxistest', kontext:s.was + ' Nutzen: ' + s.nutzen, art:'skill'}));
  const live = S.live?.();
  if (live) {
    for (const r of live.repos || []) for (const n of r.skills || []) {
      const f = live.firstSeen?.[r.id + '/' + n];
      if (f && f !== 'basis' && tageAlt(f) <= 30) out.push({id:'sn-' + hashId(r.id + n), kats:['claude', 'heute'], xy:'Neu bei Claude: der Skill /' + n + ' und was er im Arbeitsalltag bringt', kontext:'Neu in der Sammlung „' + r.label + '“.', quelle:{name:'GitHub · ' + r.repo, datum:f, url:'https://github.com/' + r.repo}, datum:f, art:'news'});
    }
    for (const h of (live.gespraech || []).slice(0, 8)) out.push({id:'hn-' + hashId(h.url), kats:['claude'], xy:h.title, kontext:'Diskussion auf Hacker News (' + h.points + ' Punkte, ' + h.comments + ' Kommentare). Quelle ist englisch, schreib bitte auf Deutsch.', quelle:{name:'Hacker News', datum:h.date, url:h.url}, datum:h.date, art:'news'});
  }
  return out;
}
const rangTop = S => S.auswahl ? S.auswahl('top', '') : [];
function bibliothek() {
  const L = window.kompassLinkedIn;
  const out = [];
  for (const t of L?.THEMEN || []) out.push({id:'t-' + t.id, kats:[SAEULE_KAT[t.s] || 'praxis'], xy:t.titel, kontext:t.idee, art:'thema'});
  for (const [kat, list] of Object.entries(WELT)) for (const xy of list) out.push({id:'w-' + hashId(xy), kats:[kat], xy, kontext:'', art:'thema'});
  for (const a of L?.anlaesseFuer?.() || []) out.push({id:'a-' + a.id, kats:['anlass'], xy:a.titel, kontext:a.idee, art:'anlass'});
  for (const [name, teile] of SERIEN) teile.forEach((t, i) => out.push({id:'se-' + hashId(name + i), kats:['serie'], xy:'Serie „' + name + '“, Teil ' + (i + 1) + '/' + teile.length + ': ' + t, kontext:i ? 'Teil einer fortlaufenden Serie, knüpfe kurz an den vorigen Teil an.' : 'Auftakt einer Serie: kündige an, was die Leser in den nächsten Wochen erwartet.', art:'serie'}));
  return out;
}
function alleThemen() {
  const seen = new Set();
  const out = [];
  for (const t of [...newsThemen(), ...skillThemen(), ...bibliothek()]) {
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
function promptText(t, artId = 'post', mitStil = true, p = profil()) {
  const art = ARTEN[artId] || ARTEN.post;
  const zeilen = [art.satz + ' ' + t.xy];
  if (!mitStil) return zeilen[0];
  zeilen.push('');
  if (t.kontext) zeilen.push('Worum es geht: ' + t.kontext);
  if (t.quelle?.name) zeilen.push('Quelle: ' + [t.quelle.name, fmtDate(t.quelle.datum), t.quelle.url].filter(Boolean).join(', ') + '. Die Quelle kommt in den ersten Kommentar, nicht in den Post.');
  if (t.kontext || t.quelle?.name) zeilen.push('');
  zeilen.push('So soll es sein:');
  zeilen.push('- Für mein persönliches LinkedIn-Profil, in Ich-Form. Ich arbeite in ' + (p.rolle || 'Vertrieb und E-Commerce') + '.');
  if (p.ueber) zeilen.push('- Über mich: ' + kuerzen(p.ueber, 300));
  if (p.haltung) zeilen.push('- Meine Haltung: ' + kuerzen(p.haltung, 200));
  zeilen.push('- Zielgruppe: ' + (p.zielgruppe || 'Menschen aus Handel, Vertrieb und Mittelstand') + '.');
  zeilen.push('- Ton: ' + (p.ton || 'nahbar') + ', Leser ' + (p.anrede === 'sie' ? 'siezen' : 'duzen') + ', Emojis: ' + (p.emojis || 'wenig') + '.');
  if (!['hooks', 'kommentar', 'umfrage'].includes(artId)) {
    zeilen.push('- Erste Zeile höchstens 140 Zeichen, sie muss neugierig machen. Keine Floskeln wie „Gamechanger“ oder „In der heutigen Zeit“.');
    zeilen.push('- Am Ende eine echte Frage an die Leser und 3–5 passende Hashtags. Kein Link im Text.');
  }
  for (const r of art.regeln) zeilen.push('- ' + r);
  const phrasen = String(p.phrasen || '').trim(), tabu = String(p.tabu || '').trim();
  if (phrasen) zeilen.push('- Typische Formulierungen von mir: ' + kuerzen(phrasen, 200));
  if (tabu) zeilen.push('- Diese Wörter nie verwenden: ' + kuerzen(tabu, 200));
  zeilen.push('- Erfinde keine Zahlen, Kunden oder Erlebnisse. Wo mein eigenes Beispiel fehlt, setze [Platzhalter].');
  if (p.beispiele && String(p.beispiele).trim()) zeilen.push('', 'So klinge ich (Beispiel-Posts von mir):', kuerzen(String(p.beispiele).trim(), 1500));
  return zeilen.join('\n');
}

// ---------------------------------------------------------------------
// Oberfläche
// ---------------------------------------------------------------------
let api = null;
function build() {
  const root = document.getElementById('lp-app');
  if (!root) return;
  const st = {kat:'heute', art:'post', mitStil:true, merk:[], used:{}, ...store.get(KEY, {})};
  if (!KAT_LABEL[st.kat]) st.kat = 'heute';
  if (!ARTEN[st.art]) st.art = 'post';
  const save = () => store.set(KEY, {kat:st.kat, art:st.art, mitStil:st.mitStil, merk:st.merk.slice(-300), used:st.used});
  let suche = '', limit = 24, ai = null, themen = [];

  const tod = el('div', null, 'lp-today');
  const ctrl = el('div', null, 'box lp-ctrl');
  const feedBox = el('div', null, 'lp-feed');
  const more = el('button', 'Mehr Prompts laden', 'lab-btn lp-more'); more.type = 'button';
  root.append(tod, ctrl, feedBox, more);

  // Steuerung
  const find = el('div', null, 'lp-find');
  const input = el('input'); input.type = 'search'; input.placeholder = 'Eigenes Thema eintippen oder suchen …'; input.setAttribute('aria-label', 'Eigenes Thema oder Suche');
  const zufall = el('button', '🎲 Überrasch mich', 'lab-btn ghost'); zufall.type = 'button';
  find.append(input, zufall);
  const artRow = el('div', null, 'lp-arten'); artRow.setAttribute('role', 'group'); artRow.setAttribute('aria-label', 'Art des Beitrags');
  const optRow = el('div', null, 'lp-opt');
  const stilLbl = el('label', null, 'lp-switch');
  const stilCb = el('input'); stilCb.type = 'checkbox'; stilCb.checked = st.mitStil;
  stilLbl.append(stilCb, el('span', 'Passend zu mir (Stil, Rolle, Regeln anhängen)'));
  const profBtn = el('button', 'Profil bearbeiten', 'lp-link'); profBtn.type = 'button';
  optRow.append(stilLbl, profBtn);
  const katRow = el('div', null, 'sk-tabs lp-kats');
  ctrl.append(find, artRow, optRow, katRow);

  stilCb.addEventListener('change', () => { st.mitStil = stilCb.checked; save(); renderFeed(); renderToday(); });
  profBtn.addEventListener('click', () => {
    const d = document.getElementById('li-profi'); if (d) d.open = true;
    setTimeout(() => { const p = document.querySelector('#li-app .li-prof'); p?.querySelector('details')?.setAttribute('open', ''); p?.scrollIntoView({behavior:'smooth', block:'start'}); }, 50);
  });
  input.addEventListener('input', () => { suche = input.value.trim(); limit = 24; renderFeed(); renderKats(); });
  zufall.addEventListener('click', () => {
    const pool = themen.filter(t => !st.used[t.id]);
    const t = (pool.length ? pool : themen)[Math.floor(Math.random() * (pool.length || themen.length))];
    if (t) { suche = ''; input.value = ''; showSingle(t); }
  });
  more.addEventListener('click', () => { limit += 24; renderFeed(); });

  function renderArten() {
    artRow.replaceChildren(...Object.entries(ARTEN).map(([id, a]) => {
      const b = el('button', a.label, 'lp-art' + (st.art === id ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(st.art === id));
      b.addEventListener('click', () => { st.art = id; save(); renderArten(); renderFeed(); renderToday(); });
      return b;
    }));
  }
  const imKat = (t, k) => k === 'alle' ? true : k === 'merk' ? st.merk.includes(t.id) : t.kats.includes(k);
  function renderKats() {
    katRow.replaceChildren(...KATS.map(([id, label]) => {
      const n = themen.filter(t => imKat(t, id)).length;
      if (!n && !['heute', 'merk'].includes(id)) return null;
      const b = el('button', null, 'sk-tab' + (st.kat === id && !suche ? ' on' : '')); b.type = 'button';
      b.append(el('span', label), el('b', String(n)));
      b.addEventListener('click', () => { st.kat = id; suche = ''; input.value = ''; limit = 24; save(); renderKats(); renderFeed(); });
      return b;
    }).filter(Boolean));
  }
  function sortiert(list) {
    return [...list].sort((a, b) => (b.datum ? 1 : 0) - (a.datum ? 1 : 0) || String(b.datum || '').localeCompare(String(a.datum || '')) || (b.hot === true) - (a.hot === true));
  }
  function auswahl() {
    if (suche) {
      const q = suche.toLowerCase();
      const treffer = themen.filter(t => (t.xy + ' ' + t.kontext).toLowerCase().includes(q));
      return [{id:'c-' + hashId(suche), kats:['eigen'], xy:suche, kontext:'', art:'eigen'}, ...sortiert(treffer)];
    }
    return sortiert(themen.filter(t => imKat(t, st.kat)));
  }

  async function kopieren(text, btn) {
    const label = btn.textContent;
    try { await navigator.clipboard.writeText(text); btn.textContent = 'Kopiert ✓'; return true; }
    catch { btn.textContent = 'Kopieren nicht möglich – Text markieren'; return false; }
    finally { setTimeout(() => { btn.textContent = label; }, 2000); }
  }
  function markUsed(t, card) { st.used[t.id] = new Date().toISOString().slice(0, 10); save(); card.classList.add('used'); }

  function card(t, gross = false) {
    const c = el('article', null, 'lp-card' + (gross ? ' big' : '') + (st.used[t.id] ? ' used' : ''));
    const meta = el('div', null, 'lp-meta');
    const k = t.art === 'eigen' ? 'Dein Thema' : KAT_LABEL[t.kats.find(x => x !== 'heute' && x !== 'news') || t.kats[0]] || '';
    meta.append(el('span', k, 'lp-kat'));
    if (t.datum && tageAlt(t.datum) <= 2) meta.append(el('span', 'Neu', 'lp-badge neu'));
    if (t.hot) meta.append(el('span', 'Heiß', 'lp-badge hot'));
    if (t.quelle?.name) meta.append(el('small', t.quelle.name + (t.quelle.datum ? ' · ' + fmtDate(t.quelle.datum) : '')));
    if (st.used[t.id]) meta.append(el('small', '✓ verwendet ' + fmtDate(st.used[t.id]), 'lp-used'));
    const merk = el('button', st.merk.includes(t.id) ? '★' : '☆', 'lp-merk'); merk.type = 'button'; merk.setAttribute('aria-label', 'Merken');
    merk.addEventListener('click', () => { st.merk = st.merk.includes(t.id) ? st.merk.filter(x => x !== t.id) : [...st.merk, t.id]; save(); merk.textContent = st.merk.includes(t.id) ? '★' : '☆'; renderKats(); });
    meta.append(merk);
    const art = ARTEN[st.art];
    const q = el('p', null, 'lp-prompt');
    q.append(el('span', art.satz + ' ', 'lp-satz'), el('b', t.xy));
    c.append(meta, q);
    if (t.kontext && gross) c.append(el('p', kuerzen(t.kontext, 260), 'lp-kontext'));
    const voll = el('pre', null, 'lp-voll'); voll.hidden = true;
    const out = el('div', null, 'lp-out'); out.hidden = true;
    const btns = el('div', null, 'lp-btns');
    const kop = el('button', 'Prompt kopieren', 'lab-btn'); kop.type = 'button';
    kop.addEventListener('click', async () => { if (await kopieren(promptText(t, st.art, st.mitStil), kop)) markUsed(t, c); else { voll.textContent = promptText(t, st.art, st.mitStil); voll.hidden = false; } });
    btns.append(kop);
    if (ai) {
      const go = el('button', '✨ Jetzt schreiben', 'lab-btn lp-ai'); go.type = 'button';
      go.addEventListener('click', () => schreiben(t, out, go, c));
      btns.append(go);
    } else {
      for (const [name, url] of [['Claude', 'https://claude.ai/new'], ['ChatGPT', 'https://chatgpt.com/']]) {
        const a = el('a', 'Kopieren & ' + name + ' ↗', 'lab-btn ghost'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
        a.addEventListener('click', () => { navigator.clipboard?.writeText(promptText(t, st.art, st.mitStil)).then(() => markUsed(t, c)).catch(() => {}); });
        btns.append(a);
      }
    }
    const zeig = el('button', 'Ganzen Prompt zeigen', 'lp-link'); zeig.type = 'button';
    zeig.addEventListener('click', () => { voll.hidden = !voll.hidden; voll.textContent = promptText(t, st.art, st.mitStil); zeig.textContent = voll.hidden ? 'Ganzen Prompt zeigen' : 'Prompt ausblenden'; });
    btns.append(zeig);
    c.append(btns, voll, out);
    return c;
  }

  async function schreiben(t, out, btn, c) {
    out.hidden = false;
    const pre = el('div', 'Claude schreibt …', 'lp-text');
    const row = el('div', null, 'lp-btns');
    out.replaceChildren(pre, row);
    btn.disabled = true;
    try {
      const prompt = promptText(t, st.art, true) + '\n\nAntworte nur mit dem fertigen Text, ohne Vorbemerkung.';
      const r = await ai(prompt, {cache:false, onText:({text}) => { pre.textContent = text; }});
      pre.textContent = r.text;
      markUsed(t, c);
      const k = el('button', 'Text kopieren', 'lab-btn'); k.type = 'button'; k.addEventListener('click', () => kopieren(pre.textContent, k));
      const n = el('button', 'Neue Variante', 'lab-btn ghost'); n.type = 'button'; n.addEventListener('click', () => schreiben(t, out, btn, c));
      row.append(k, n);
    } catch (e) {
      pre.textContent = e?.code === 'rate_limited' ? 'Gerade zu viele Anfragen. Bitte gleich nochmal versuchen.' : e?.code === 'not_granted' ? 'Claude darf hier nicht schreiben. Prompt kopieren und im Chat einfügen.' : 'Das hat nicht geklappt. Prompt kopieren und im Chat einfügen.';
    } finally { btn.disabled = false; }
  }

  function showSingle(t) {
    feedBox.replaceChildren(card(t, true));
    more.hidden = true;
    feedBox.scrollIntoView({behavior:'smooth', block:'start'});
  }
  function renderFeed() {
    const list = auswahl();
    feedBox.replaceChildren(...list.slice(0, limit).map((t, i) => card(t, suche && i === 0)));
    if (!list.length) feedBox.append(el('p', st.kat === 'merk' ? 'Noch nichts gemerkt. Tippe auf ☆ bei einem Prompt.' : st.kat === 'heute' ? 'Heute noch keine neuen Meldungen. Schau in „KI-News“ oder „Alle“.' : 'Keine Prompts gefunden.', 'lab-hint'));
    more.hidden = list.length <= limit;
  }
  function tagesThema() {
    const frisch = themen.filter(t => t.art === 'news' && t.datum && tageAlt(t.datum) <= 2 && !st.used[t.id]);
    const heiss = frisch.find(t => t.hot) || frisch[0];
    if (heiss) return heiss;
    const ever = themen.filter(t => t.art === 'thema');
    return ever[Math.floor(Date.now() / 864e5) % (ever.length || 1)];
  }
  function renderToday() {
    const t = tagesThema();
    tod.replaceChildren();
    if (!t) return;
    tod.append(el('span', 'Prompt des Tages', 'lp-today-tag'), card(t, true));
  }
  function refresh() { themen = alleThemen(); renderKats(); renderFeed(); renderToday(); document.dispatchEvent(new CustomEvent('kompass:labs')); }

  renderArten(); refresh();
  document.addEventListener('kompass:radar', refresh);
  document.addEventListener('kompass:feeds', refresh);
  document.addEventListener('kompass:skills', refresh);
  document.addEventListener('kompass:page', e => { if (e.detail?.page === 'vertrieb') { window.kompassRadar?.loadFeeds?.(); refresh(); } });
  if (location.hash === '#vertrieb') setTimeout(() => window.kompassRadar?.loadFeeds?.(), 800);
  window.addEventListener('storage', e => { if (e.key === 'kompass-linkedin-profil') renderFeed(); });
  if (window.claude?.use) Promise.resolve(window.claude.use('sample')).then(fn => { if (typeof fn === 'function') { ai = fn; renderFeed(); renderToday(); } }).catch(() => {});

  api = {
    thema(xy) {
      document.querySelector('.tabs [data-tab="vertrieb"]')?.click();
      setTimeout(() => { input.value = xy; suche = xy; limit = 24; renderKats(); renderFeed(); feedBox.scrollIntoView({behavior:'smooth', block:'start'}); }, 80);
    },
    count:() => themen.length,
  };
}

const stats = () => { const st = store.get(KEY, {}); const t = alleThemen(); return [[t.length, 'Prompts'], [t.filter(x => x.kats.includes('heute')).length, 'heute neu'], [Object.keys(st.used || {}).length, 'verwendet']]; };
window.kompassPrompts = {ARTEN, KATS, WELT, SERIEN, promptText, alleThemen, bibliothek, stats, thema:xy => api?.thema(xy)};
build();
})();
