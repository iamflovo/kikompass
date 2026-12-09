// KIRA-Extras, damit man keine Seite mehr öffnen muss:
// 1. Kurz-Erklärung, Quellen-Ampel und Relevanz für JEDE Meldung (radar-kurz.json, je Meldung nur einmal)
// 2. Themen-Dossiers: laufende Geschichten mit Zeitstrahl, Stand und Ausblick (radar-dossiers.json, alle 3 Stunden)
// 3. Modell-Rangliste: welches Modell wofür am besten ist, mit Preis und Verfügbarkeit (radar-rangliste.json, wöchentlich, Websuche)
// 4. Ausblick: angekündigte Starts, Termine und Fristen (radar-ausblick.json, täglich, Websuche)
// 5. Freitags-Paket: fertige LinkedIn-Posts zur Woche (radar-wochenposts.json, einmal pro Woche ab Freitag)
// Alles nur mit ANTHROPIC_API_KEY; ohne Schlüssel bleibt der letzte veröffentlichte Stand erhalten.

const PAGES = 'https://iamflovo.github.io/kikompass/';
const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-5';

// Kürzen ohne mitten im Satz abzubrechen
export const text = (x, n) => {
  const s = String(x ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const teil = s.slice(0, n), ende = Math.max(teil.lastIndexOf('. '), teil.lastIndexOf('! '), teil.lastIndexOf('? '));
  return ende > n * 0.5 ? teil.slice(0, ende + 1) : teil.slice(0, teil.lastIndexOf(' ')) + ' …';
};
const sicher = url => { try { const u = new URL(String(url)); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; } };
const tag = jetzt => new Date(jetzt).toISOString().slice(0, 10);
const stunden = (iso, jetzt) => iso ? (jetzt - new Date(iso).getTime()) / 36e5 : Infinity;

export async function ladeVorher(datei, vorherDaten) {
  if (vorherDaten !== undefined) return vorherDaten;
  try { const res = await fetch(PAGES + datei, {signal:AbortSignal.timeout(8000)}); return res.ok ? await res.json() : null; } catch { return null; }
}

export function leseJSON(antwort, art = '{') {
  const zu = art === '[' ? ']' : '}';
  const von = antwort.indexOf(art), bis = antwort.lastIndexOf(zu);
  if (von < 0 || bis <= von) throw new Error('keine JSON-Antwort');
  const roh = antwort.slice(von, bis + 1);
  try { return JSON.parse(roh); } catch { return JSON.parse(roh.replace(/[\u0000-\u001f]+/g, ' ')); }
}

export async function claude(anweisung, {post = fetch, modell = HAIKU, suche = 0, max_tokens = 16000} = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  const nachricht = [{role:'user', content:anweisung}];
  const tools = suche ? [{type:'web_search_20250305', name:'web_search', max_uses:suche}] : undefined;
  let antwort = '';
  for (let runde = 0; runde < 5; runde++) {
    const res = await post('https://api.anthropic.com/v1/messages', {
      method:'POST', signal:AbortSignal.timeout(180000),
      headers:{'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2023-06-01'},
      body:JSON.stringify({model:modell, max_tokens, ...(tools ? {tools} : {}), messages:nachricht}),
    });
    if (!res.ok) { let grund = ''; try { grund = (await res.json())?.error?.message || ''; } catch {} throw new Error('API ' + res.status + (grund ? ': ' + grund.slice(0, 160) : '')); }
    const data = await res.json();
    antwort = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    if (data.stop_reason !== 'pause_turn') break;
    nachricht.push({role:'assistant', content:data.content});
  }
  return antwort;
}

const LESER = 'Der Leser ist E-Commerce- und Digital-Sales-Manager bei einem deutschen Fahrrad- und E-Bike-Händler (Onlineshop, Marketing, Social Media, Vertrieb, eigenes ERP, KI). Kein Entwickler.';

// ---------------------------------------------------------------------------------------------
// 1. Kurz-Erklärung für jede Meldung
// ---------------------------------------------------------------------------------------------
const QUELLEN = ['offiziell', 'presse', 'bericht'];
const BEREICHE = ['Shop', 'Marketing', 'Vertrieb', 'ERP', 'Allgemein'];
export function pruefeKurz(x) {
  if (!x || typeof x !== 'object') return null;
  const k = {was:text(x.was, 260), warum:text(x.warum, 260), fuerDich:text(x.fuerDich, 260),
    quelle:QUELLEN.includes(x.quelle) ? x.quelle : 'presse', relevanz:Math.max(1, Math.min(5, Math.round(Number(x.relevanz) || 1))),
    bereich:BEREICHE.includes(x.bereich) ? x.bereich : 'Allgemein',
    meinungen:(Array.isArray(x.meinungen) ? x.meinungen : []).map(m => text(m, 200)).filter(m => m.length > 15).slice(0, 3)};
  return k.was.length > 20 && k.fuerDich.length > 10 ? k : null;
}
export async function kurzErklaerungen(liste, {post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const vorher = await ladeVorher('radar-kurz.json', vorherDaten);
  const grenze = jetzt - 14 * 864e5;
  const ergebnis = Object.fromEntries(Object.entries(vorher || {}).filter(([, e]) => new Date(e?.am || 0).getTime() >= grenze));
  // Ältere Einträge ohne Meinungsvorschläge werden einmal neu geschrieben
  const fertig = e => e && Array.isArray(e.meinungen) && e.meinungen.length;
  if (!process.env.ANTHROPIC_API_KEY) return ergebnis;
  const offen = liste.filter(i => i.url && !fertig(ergebnis[i.url])).slice(0, 80);
  let ok = 0;
  for (let i = 0; i < offen.length; i += 20) {
    const teil = offen.slice(i, i + 20);
    const zeilen = teil.map((m, n) => `${n + 1}|${m.datum}|${m.anbieter}|${m.titel}|${m.text}|${m.url}`).join('\n');
    const anweisung = `${LESER}
Für jede Meldung unten (Format: Nr|Datum|Anbieter|Titel|Inhalt|Link) schreibe eine Kurz-Erklärung, damit er den Artikel nicht öffnen muss. Nur was in der Meldung steht, nichts erfinden.
Antworte NUR mit einem JSON-Array, ein Eintrag je Meldung:
[{"nr":1,"was":"1 Satz: Was ist passiert, konkret mit Anbieter, Zahl oder Preis","warum":"1 Satz: Warum ist das wichtig","fuerDich":"1 Satz: Was heißt das für Shop, Marketing, Vertrieb oder ERP eines Fahrradhändlers (ehrlich: ‚kaum Auswirkungen‘, wenn es nicht passt)","quelle":"offiziell (Hersteller/Behörde selbst) | presse (seriöse Medien) | bericht (Gerüchte, ‚laut Insidern‘, unbestätigt)","relevanz":1-5,"bereich":"Shop|Marketing|Vertrieb|ERP|Allgemein","meinungen":["3 mögliche Meinungen für einen LinkedIn-Post dazu, je 1 Satz in Ich-Form, klar unterschiedlich: 1. zustimmend, 2. abwägend/pragmatisch, 3. kritisch oder gegen den Strom"]}]
relevanz: 5 = sofort für seine Arbeit wichtig, 3 = gut zu wissen, 1 = nur für Fachleute. Einfaches Deutsch.

${zeilen}`;
    try {
      const arr = leseJSON(await claude(anweisung, {post}), '[');
      for (const x of Array.isArray(arr) ? arr : []) {
        const m = teil[Number(x?.nr) - 1], k = pruefeKurz(x);
        if (m && k) { ergebnis[m.url] = {...k, am:new Date(jetzt).toISOString()}; ok++; }
      }
    } catch (fehler) { console.log('Kurz-Erklärungen: Teil fehlgeschlagen (' + fehler.message + ')'); }
  }
  console.log('Kurz-Erklärungen: ' + ok + ' neu, ' + Object.keys(ergebnis).length + ' insgesamt');
  return ergebnis;
}

// ---------------------------------------------------------------------------------------------
// 2. Themen-Dossiers
// ---------------------------------------------------------------------------------------------
export function pruefeDossiers(roh, liste, alt = []) {
  const arr = Array.isArray(roh?.dossiers) ? roh.dossiers : [];
  const dossiers = arr.map(d => {
    const titel = text(d?.titel, 70);
    if (!titel) return null;
    const id = text(d?.id || titel, 50).toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '');
    const frueher = alt.find(a => a.id === id);
    const neu = (Array.isArray(d.nrs) ? d.nrs : []).map(n => liste[Number(n) - 1]).filter(Boolean)
      .map(m => ({datum:m.datum, titel:m.titel, anbieter:m.anbieter, url:m.url}));
    const zeit = [...neu, ...(frueher?.zeitstrahl || [])].filter((e, i, a) => e.url && a.findIndex(x => x.url === e.url) === i)
      .sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 12);
    if (zeit.length < 2) return null;
    return {id, titel, icon:text(d.icon, 4) || '🧵', stand:text(d.stand, 400), ausblick:text(d.ausblick, 300), zeitstrahl:zeit};
  }).filter(Boolean).slice(0, 6);
  return dossiers.length ? dossiers : null;
}
export async function themenDossiers(liste, {post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const vorher = await ladeVorher('radar-dossiers.json', vorherDaten);
  if (!process.env.ANTHROPIC_API_KEY || liste.length < 8 || stunden(vorher?.erstellt, jetzt) < 3) return vorher || null;
  const alt = vorher?.dossiers || [];
  const zeilen = liste.map((m, n) => `${n + 1}|${m.datum}|${m.anbieter}|${m.titel}|${m.text}`).join('\n');
  const anweisung = `${LESER} Heute ist ${tag(jetzt)}.
Bündle die Meldungen unten (Nr|Datum|Anbieter|Titel|Inhalt) zu 3 bis 6 laufenden GESCHICHTEN, die über mehrere Meldungen gehen (z. B. „Preiskampf bei kleinen Modellen“, „KI-Agenten im Handel“, „EU AI Act“). Jede Geschichte braucht mindestens 2 Meldungen. Einzelmeldungen ohne Zusammenhang weglassen.
${alt.length ? 'Bisherige Geschichten (gleiche id weiterverwenden, wenn es weitergeht): ' + alt.map(a => a.id + ' = ' + a.titel).join('; ') + '\n' : ''}Antworte NUR mit JSON:
{"dossiers":[{"id":"kurze-id","icon":"ein Emoji","titel":"Titel der Geschichte","nrs":[Nummern der Meldungen],"stand":"2–3 Sätze: Wo steht die Geschichte heute, was ist der Kern","ausblick":"1–2 Sätze: Wie geht es vermutlich weiter (als Einschätzung kennzeichnen)"}]}
Einfaches Deutsch, nichts erfinden.

${zeilen}`;
  try {
    const dossiers = pruefeDossiers(leseJSON(await claude(anweisung, {post})), liste, alt);
    if (dossiers) { console.log('Dossiers: ' + dossiers.length); return {erstellt:new Date(jetzt).toISOString(), dossiers}; }
  } catch (fehler) { console.log('Dossiers nicht erstellt: ' + fehler.message); }
  return vorher || null;
}

// ---------------------------------------------------------------------------------------------
// 3. Modell-Rangliste (wöchentlich, mit Websuche)
// ---------------------------------------------------------------------------------------------
const KATEGORIEN = [['text', 'Texte & Chat'], ['recherche', 'Recherche & Analyse'], ['bild', 'Bilder & Design'], ['code', 'Code & Automatisierung'], ['agenten', 'Agenten']];
export function pruefeRangliste(roh, alt) {
  const kats = KATEGORIEN.map(([id, titel]) => {
    const k = (Array.isArray(roh?.kategorien) ? roh.kategorien : []).find(x => x?.id === id);
    const vorher = alt?.kategorien?.find(x => x.id === id)?.plaetze || [];
    const plaetze = (Array.isArray(k?.plaetze) ? k.plaetze : []).map((p, i) => {
      const name = text(p?.name, 50);
      if (!name) return null;
      const vorRang = vorher.findIndex(v => v.name.toLowerCase() === name.toLowerCase());
      return {rang:i + 1, name, anbieter:text(p.anbieter, 40), warum:text(p.warum, 200), preis:text(p.preis, 120), de:text(p.de, 120), vorher:vorRang >= 0 ? vorRang + 1 : null};
    }).filter(Boolean).slice(0, 5);
    return plaetze.length >= 2 ? {id, titel, plaetze} : null;
  }).filter(Boolean);
  if (kats.length < 3) return null;
  const quellen = (Array.isArray(roh.quellen) ? roh.quellen : []).map(q => ({titel:text(q?.titel, 100), url:sicher(q?.url)})).filter(q => q.url).slice(0, 8);
  return {kategorien:kats, fazit:text(roh.fazit, 300), quellen};
}
export async function modellRangliste({post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const vorher = await ladeVorher('radar-rangliste.json', vorherDaten);
  if (!process.env.ANTHROPIC_API_KEY || stunden(vorher?.erstellt, jetzt) < 6 * 24) return vorher || null;
  const anweisung = `${LESER} Heute ist ${tag(jetzt)}.
Erstelle mit der Websuche eine aktuelle Rangliste der KI-Modelle und KI-Werkzeuge für seine Arbeit. Nutze aktuelle Bestenlisten (z. B. LMArena), offizielle Preisseiten und seriöse Tests. Kategorien: ${KATEGORIEN.map(k => k[0] + ' = ' + k[1]).join(', ')}.
Antworte NUR mit JSON:
{"kategorien":[{"id":"text","plaetze":[{"name":"Modell oder Werkzeug","anbieter":"Firma","warum":"1 Satz: warum dieser Platz, wofür besonders gut","preis":"Preis für Privat/Business in Euro pro Monat, falls belegt, sonst ‚Preis siehe Anbieter‘","de":"In Deutschland verfügbar? (ja / eingeschränkt / nein, mit kurzem Hinweis)"}]}],"fazit":"1–2 Sätze: Was nimmt man diese Woche wofür","quellen":[{"titel":"…","url":"…"}]}
Je Kategorie 3 bis 5 Plätze, Platz 1 zuerst. Nichts erfinden, Unsicheres kennzeichnen.`;
  try {
    const r = pruefeRangliste(leseJSON(await claude(anweisung, {post, modell:SONNET, suche:8})), vorher);
    if (r) { console.log('Rangliste: ' + r.kategorien.length + ' Kategorien'); return {erstellt:new Date(jetzt).toISOString(), ...r}; }
  } catch (fehler) { console.log('Rangliste nicht erstellt: ' + fehler.message); }
  return vorher || null;
}

// ---------------------------------------------------------------------------------------------
// 4. Ausblick: Termine und angekündigte Starts (täglich, mit Websuche)
// ---------------------------------------------------------------------------------------------
const ARTEN = ['Start', 'Frist', 'Event', 'Gerücht'];
export function pruefeAusblick(roh, jetzt = Date.now()) {
  const heute = tag(jetzt);
  const termine = (Array.isArray(roh?.termine) ? roh.termine : []).map(t => ({
    datum:/^\d{4}-\d{2}(-\d{2})?$/.test(String(t?.datum)) ? String(t.datum) : '', titel:text(t?.titel, 120), text:text(t?.text, 260),
    art:ARTEN.includes(t?.art) ? t.art : 'Event', url:sicher(t?.url)})).filter(t => t.datum && t.titel && t.datum.slice(0, 10) >= heute.slice(0, t.datum.length))
    .sort((a, b) => a.datum.localeCompare(b.datum)).slice(0, 12);
  return termine.length ? termine : null;
}
export async function ausblick({post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const vorher = await ladeVorher('radar-ausblick.json', vorherDaten);
  if (!process.env.ANTHROPIC_API_KEY || stunden(vorher?.erstellt, jetzt) < 20) {
    // Vergangene Termine trotzdem ausblenden
    return vorher?.termine ? {...vorher, termine:pruefeAusblick(vorher, jetzt) || []} : vorher || null;
  }
  const anweisung = `${LESER} Heute ist ${tag(jetzt)}.
Suche mit der Websuche nach KOMMENDEN Terminen der nächsten 90 Tage rund um KI: angekündigte Modell- und Produktstarts, Fristen (z. B. EU AI Act, Datenschutz), wichtige Konferenzen und Events, Preisänderungen. Auch Handel/E-Commerce und Social Media (Meta, Google, LinkedIn), wenn KI betroffen ist.
Antworte NUR mit JSON:
{"termine":[{"datum":"JJJJ-MM-TT (oder JJJJ-MM, wenn nur der Monat bekannt ist)","titel":"kurz","text":"1–2 Sätze: Was passiert und was heißt das für ihn","art":"Start|Frist|Event|Gerücht","url":"Quelle"}]}
6 bis 12 Termine, nur belegte; Unbestätigtes als „Gerücht“. Nichts erfinden.`;
  try {
    const termine = pruefeAusblick(leseJSON(await claude(anweisung, {post, modell:SONNET, suche:6})), jetzt);
    if (termine) { console.log('Ausblick: ' + termine.length + ' Termine'); return {erstellt:new Date(jetzt).toISOString(), termine}; }
  } catch (fehler) { console.log('Ausblick nicht erstellt: ' + fehler.message); }
  return vorher || null;
}

// ---------------------------------------------------------------------------------------------
// 5. Freitags-Paket: fertige LinkedIn-Posts zur Woche
// ---------------------------------------------------------------------------------------------
export function kalenderwoche(jetzt) {
  const d = new Date(Date.UTC(...tag(jetzt).split('-').map((x, i) => i === 1 ? x - 1 : +x)));
  const tagNr = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - tagNr);
  const jahr = d.getUTCFullYear();
  return jahr + '-W' + String(Math.ceil(((d - Date.UTC(jahr, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0');
}
export function pruefePosts(roh) {
  const posts = (Array.isArray(roh?.posts) ? roh.posts : []).map(p => ({titel:text(p?.titel, 100), text:String(p?.text || '').trim().slice(0, 1500),
    flovo:text(p?.flovo, 300), meinung:text(p?.meinung, 200), allgemein:p?.allgemein === true, format:['text', 'flovo', 'karussell'].includes(p?.format) ? p.format : 'flovo'})).filter(p => p.titel && p.text.length > 120).slice(0, 4);
  return posts.length ? posts : null;
}
export async function freitagsPaket(digest, {post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const vorher = await ladeVorher('radar-wochenposts.json', vorherDaten);
  const woche = kalenderwoche(jetzt), wochentag = new Date(jetzt).getUTCDay();
  const faellig = [5, 6, 0].includes(wochentag) && vorher?.woche !== woche;
  if (!process.env.ANTHROPIC_API_KEY || !faellig || !digest?.kacheln?.length) return vorher || null;
  const woche_text = [digest.satz, ...digest.kacheln.flatMap(k => k.punkte), ...(digest.heiss || []).map(h => h.titel + ' – ' + h.warum)].join('\n- ');
  const anweisung = `Du schreibst LinkedIn-Posts für Florian („Flovo“), E-Commerce- und Digital-Sales-Manager bei einem Fahrrad- und E-Bike-Händler. Er postet auf seinem persönlichen Profil über KI im Handel.
Sein Stil: kurz und knackig, locker, Ich-Form, ehrlich, ohne Floskeln („Gamechanger“, „spannende Reise“), ohne Lebensgeschichte und OHNE erfundene Erlebnisse, Zahlen oder Kunden. Wo ein eigenes Erlebnis passen würde, setze [Platzhalter in eckigen Klammern].
Das war die KI-Woche:
- ${woche_text}
Schreibe 3 fertige Posts zu den 3 stärksten Themen der Woche und zusätzlich 1 allgemeinen Post ohne News-Bezug (z. B. Arbeitsalltag, Learning der Woche, Teamarbeit zwischen Laden und Online, Weiterbildung), also 4 Posts. Jeder Post vertritt eine klare Meinung (Haltung), mal zustimmend, mal skeptisch, mal pragmatisch. Jeder Post: Hook in der ersten Zeile (max. 140 Zeichen), kurze Absätze, 500–900 Zeichen, Frage ans Netzwerk am Ende, 3–5 Hashtags, kein Link im Text.
Antworte NUR mit JSON:
{"posts":[{"titel":"Thema","allgemein":false,"meinung":"Die Haltung des Posts in 1 Satz","format":"flovo|text|karussell","text":"der fertige Post mit Zeilenumbrüchen als \\n","flovo":"Bildidee für seinen Avatar Flovo-Bot (2D): Pose, Ausdruck, Outfit, Headline max. 6 Wörter"}]}`;
  try {
    const posts = pruefePosts(leseJSON(await claude(anweisung, {post})));
    if (posts) { console.log('Freitags-Paket: ' + posts.length + ' Posts für ' + woche); return {erstellt:new Date(jetzt).toISOString(), woche, posts}; }
  } catch (fehler) { console.log('Freitags-Paket nicht erstellt: ' + fehler.message); }
  return vorher || null;
}
