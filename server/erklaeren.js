// „Richtig erklärt“: Für die wichtigsten Meldungen (Heiß gerade) und neu erschienene Modelle/KIs schreibt Claude
// mit Websuche eine echte Erklärung: worum es geht, Hintergrund, warum es wichtig ist, was es für Florians Arbeit heißt,
// Fachbegriffe und Quellen. Jede Meldung und jedes Modell wird nur EINMAL erklärt (Kosten), danach wiederverwendet.
// Ergebnis: radar-erklaert.json {erstellt, news:{url:{…}}, modelle:{schluessel:{…}}}. Ohne Schlüssel: nichts Neues.

const MODELL = 'claude-sonnet-5-5';
const MAX_NEU = 8, BEHALTEN_TAGE = 21;
// Kürzen ohne mitten im Satz abzubrechen: am letzten Satzende, sonst am letzten Wort mit „…“
const text = (x, n) => {
  const s = String(x ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const teil = s.slice(0, n), ende = Math.max(teil.lastIndexOf('. '), teil.lastIndexOf('! '), teil.lastIndexOf('? '));
  return ende > n * 0.5 ? teil.slice(0, ende + 1) : teil.slice(0, teil.lastIndexOf(' ')) + ' …';
};
const liste = (x, max, n) => (Array.isArray(x) ? x : []).map(y => text(y, n)).filter(y => y.length > 8).slice(0, max);
const quellen = x => (Array.isArray(x) ? x : []).map(q => ({titel:text(q?.titel, 120), url:String(q?.url || '')}))
  .filter(q => { try { const u = new URL(q.url); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } }).slice(0, 4);
export const modellSchluessel = name => text(name, 60).toLowerCase().replace(/[^a-z0-9äöüß.]+/g, '-');

export function pruefeNews(roh) {
  if (!roh || typeof roh !== 'object') return null;
  const e = {kurz:text(roh.kurz, 320), worum:text(roh.worum, 600), hintergrund:text(roh.hintergrund, 600), wichtig:text(roh.wichtig, 450),
    fuerDich:liste(roh.fuerDich, 3, 220), offen:text(roh.offen, 300), quellen:quellen(roh.quellen),
    begriffe:(Array.isArray(roh.begriffe) ? roh.begriffe : []).map(b => ({begriff:text(b?.begriff, 40), erklaerung:text(b?.erklaerung, 220)})).filter(b => b.begriff && b.erklaerung.length > 10).slice(0, 3)};
  return e.kurz && e.worum.length > 40 && e.wichtig ? e : null;
}
export function pruefeModell(roh) {
  if (!roh || typeof roh !== 'object') return null;
  const e = {kurz:text(roh.kurz, 320), was:text(roh.was, 600), staerken:liste(roh.staerken, 4, 180), grenzen:liste(roh.grenzen, 3, 180),
    wofuer:liste(roh.wofuer, 3, 200), zugang:text(roh.zugang, 300), vergleich:text(roh.vergleich, 400), quellen:quellen(roh.quellen)};
  return e.kurz && e.was.length > 40 && e.staerken.length ? e : null;
}

const LESER = 'Der Leser ist E-Commerce- und Digital-Sales-Manager bei einem deutschen Fahrrad- und E-Bike-Händler (Onlineshop, Marketing, Social Media, eigenes ERP, KI). Er ist kein Entwickler und will die Sache wirklich verstehen, ohne den Artikel zu lesen.';
const REGELN = 'Einfaches, klares Deutsch, kurze Sätze, Fachbegriffe kurz erklären. Recherchiere mit der Websuche nach, vor allem in Primärquellen. Nichts erfinden: Was nicht belegt ist, als „laut Berichten“ kennzeichnen oder weglassen. Antworte NUR mit JSON.';

function anweisungNews(m, heute) {
  return `Heute ist ${heute}. ${LESER}
Erkläre diese KI-Meldung richtig:
Titel: ${m.titel}
Anbieter/Quelle: ${m.anbieter} (${m.datum})
Kurzfassung: ${m.text}
Link: ${m.url}
${REGELN}
{"kurz":"1 Satz: Was ist passiert, in einfachen Worten","worum":"2–3 Sätze: Was genau ist neu, mit Zahlen, Preisen, Terminen","hintergrund":"2–3 Sätze: Wie kam es dazu, was gab es vorher, wer sind die Beteiligten","wichtig":"2 Sätze: Warum ist das für die KI-Welt wichtig","fuerDich":["2–3 konkrete Punkte: Was heißt das für Onlineshop, Marketing, Vertrieb oder ERP eines Fahrradhändlers"],"begriffe":[{"begriff":"Fachbegriff aus der Meldung","erklaerung":"1 einfacher Satz"}],"offen":"Was ist noch unklar oder umstritten (leer, wenn nichts)","quellen":[{"titel":"Titel","url":"genaue URL aus der Suche"}]}`;
}
function anweisungModell(m, heute) {
  return `Heute ist ${heute}. ${LESER}
Erstelle einen Steckbrief zu diesem neuen KI-Modell bzw. KI-Werkzeug:
Name: ${m.name}${m.anbieter ? ' (' + m.anbieter + ')' : ''}
Bekannt aus den News: ${m.wofuer}${m.quelle?.url ? '\nMeldung: ' + m.quelle.titel + ' – ' + m.quelle.url : ''}
${REGELN}
{"kurz":"1 Satz: Was ist das","was":"2–3 Sätze: Was kann es, für wen ist es gedacht, was ist anders als vorher","staerken":["2–4 Stärken"],"grenzen":["1–3 Schwächen oder Einschränkungen"],"wofuer":["2–3 konkrete Einsätze im Onlineshop, Marketing oder Vertrieb eines Fahrradhändlers"],"zugang":"Wo und wie man es nutzt (App, API, Abo) und Preis, falls belegt; sonst „Preis nicht bekannt“","vergleich":"1–2 Sätze: Einordnung gegenüber bekannten Modellen wie ChatGPT, Claude oder Gemini","quellen":[{"titel":"Titel","url":"genaue URL aus der Suche"}]}`;
}

async function frage(anweisung, key, post) {
  const nachricht = [{role:'user', content:anweisung}];
  const tools = [{type:'web_search_20250305', name:'web_search', max_uses:3}];
  let antwort = '';
  for (let runde = 0; runde < 4; runde++) {
    const res = await post('https://api.anthropic.com/v1/messages', {
      method:'POST', signal:AbortSignal.timeout(150000),
      headers:{'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2023-06-01'},
      body:JSON.stringify({model:MODELL, max_tokens:8000, tools, messages:nachricht}),
    });
    if (!res.ok) { let grund = ''; try { grund = (await res.json())?.error?.message || ''; } catch {} throw new Error('API ' + res.status + (grund ? ': ' + grund.slice(0, 160) : '')); }
    const data = await res.json();
    antwort = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    if (data.stop_reason !== 'pause_turn') break;
    nachricht.push({role:'assistant', content:data.content});
  }
  const von = antwort.indexOf('{'), bis = antwort.lastIndexOf('}');
  if (von < 0 || bis <= von) throw new Error('keine JSON-Antwort');
  const roh = antwort.slice(von, bis + 1);
  // Zeilenumbrüche mitten in Texten machen JSON ungültig: dann Steuerzeichen durch Leerzeichen ersetzen
  try { return JSON.parse(roh); } catch { return JSON.parse(roh.replace(/[\u0000-\u001f]+/g, ' ')); }
}

export async function erklaere(digest, {post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  let vorher = vorherDaten;
  if (vorher === undefined) {
    try { const res = await fetch('https://iamflovo.github.io/kikompass/radar-erklaert.json', {signal:AbortSignal.timeout(8000)}); vorher = res.ok ? await res.json() : null; } catch { vorher = null; }
  }
  const grenze = jetzt - BEHALTEN_TAGE * 864e5;
  // Alte Fassungen, deren Kurzsatz mitten im Satz abgeschnitten war, werden neu geschrieben
  const behalte = obj => Object.fromEntries(Object.entries(obj || {}).filter(([, e]) => new Date(e?.erstellt || 0).getTime() >= grenze && /[.!?…“"]$/.test(String(e?.kurz || '').trim())));
  const ergebnis = {erstellt:new Date(jetzt).toISOString(), news:behalte(vorher?.news), modelle:behalte(vorher?.modelle)};
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || !digest) return ergebnis;
  const heute = new Date(jetzt).toISOString().slice(0, 10);
  const auftraege = [];
  // Modelle zuerst (wenige, aber oft gefragt), dann die heißesten Meldungen
  for (const m of digest.neu?.modelle || []) { const s = modellSchluessel(m?.name); if (s && !ergebnis.modelle[s]) auftraege.push({art:'modell', schluessel:s, m}); }
  for (const m of digest.heiss || []) if (m?.url && !ergebnis.news[m.url]) auftraege.push({art:'news', schluessel:m.url, m});
  const jetztDran = auftraege.slice(0, MAX_NEU);
  let ok = 0;
  // Höchstens drei gleichzeitig, damit die API nicht bremst
  for (let i = 0; i < jetztDran.length; i += 3) {
    const runde = await Promise.allSettled(jetztDran.slice(i, i + 3).map(a => frage(a.art === 'news' ? anweisungNews(a.m, heute) : anweisungModell(a.m, heute), key, post)));
    runde.forEach((r, n) => {
      const a = jetztDran[i + n];
      const e = r.status === 'fulfilled' ? (a.art === 'news' ? pruefeNews(r.value) : pruefeModell(r.value)) : null;
      if (!e) { console.log('Erklärung fehlgeschlagen: ' + (a.m.titel || a.m.name) + (r.status === 'rejected' ? ' (' + r.reason?.message + ')' : '')); return; }
      ok++;
      if (a.art === 'news') ergebnis.news[a.schluessel] = {...e, titel:a.m.titel, erstellt:ergebnis.erstellt};
      else ergebnis.modelle[a.schluessel] = {...e, name:text(a.m.name, 60), anbieter:text(a.m.anbieter, 40), erstellt:ergebnis.erstellt};
    });
  }
  console.log('Erklärungen: ' + ok + ' neu, ' + Object.keys(ergebnis.news).length + ' Meldungen und ' + Object.keys(ergebnis.modelle).length + ' Modelle insgesamt' + (auftraege.length > MAX_NEU ? ' (' + (auftraege.length - MAX_NEU) + ' folgen beim nächsten Lauf)' : ''));
  return ergebnis;
}
