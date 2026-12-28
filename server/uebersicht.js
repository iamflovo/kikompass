// „Das Wichtigste auf einen Blick“: Claude fasst alle Meldungen der letzten 7 Tage (redaktionell, Live-Feeds,
// Internet-Suche) zu wenigen Themenkacheln zusammen, damit man nicht jede Meldung lesen muss.
// Liefert außerdem „Heiß gerade“, den Trend-Kompass sowie neue Begriffe, Modelle und LinkedIn-Ideen.
// Wird höchstens alle 3 Stunden neu geschrieben (Kosten), sonst bleibt die letzte Fassung. Ohne Schlüssel: keine Übersicht.
import {releases, marketNews} from '../app/radar-data.js';
import {text as satzweise} from './extras.js';

const MODELL = 'claude-haiku-5-5';
const ABSTAND_STUNDEN = 3, TAGE = 7, MAX_MELDUNGEN = 80;
const text = (x, n) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export function sammle(live, market, jetzt = Date.now()) {
  const grenze = jetzt - TAGE * 864e5;
  const gesehen = new Set();
  return [...releases, ...marketNews, ...(live?.items || []), ...(market?.items || [])]
    .map(i => ({url:String(i.url || ''), datum:String(i.date), anbieter:text(i.provider, 40), titel:text(i.title_de || i.title, 140).replace(/\s[-–]\s[^-–]{2,50}$/, ''),
      text:satzweise(i.summary_de || i.summary || '', 420), update:/Changelog|Versionshinweise|Release|Updates/i.test(i.source || '') || i.type === 'Modell'}))
    .filter(i => i.titel && i.text && new Date(i.datum) >= grenze && new Date(i.datum) <= jetzt)
    .filter(i => { const k = i.titel.toLowerCase().slice(0, 45); if (gesehen.has(k)) return false; gesehen.add(k); return true; })
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .slice(0, MAX_MELDUNGEN);
}

const TYPEN = {Modell:'Modell', Agent:'Agent', Produkt:'Produkt', Regeln:'Politik & Regulierung', Business:'Unternehmen & Markt', Handel:'Vertrieb'};
export function pruefe(roh, anzahl, jetzt = Date.now(), liste = []) {
  if (!roh || typeof roh !== 'object' || !Array.isArray(roh.kacheln)) return null;
  const kacheln = roh.kacheln.slice(0, 6).map(k => ({
    icon:text(k?.icon, 4) || '•', thema:text(k?.thema, 40),
    punkte:(Array.isArray(k?.punkte) ? k.punkte : []).map(p => satzweise(p, 230)).filter(p => p.length > 15).slice(0, 3),
  })).filter(k => k.thema && k.punkte.length);
  if (kacheln.length < 2) return null;
  const benutzt = new Set();
  const heiss = (Array.isArray(roh.heiss) ? roh.heiss : []).map(x => {
    const m = liste[Number(x?.nr) - 1];
    if (!m || benutzt.has(m.url) || !/^https:\/\//.test(m.url) || !x.warum) return null;
    benutzt.add(m.url);
    return {titel:m.titel, anbieter:m.anbieter, datum:m.datum, url:m.url, text:m.text, warum:satzweise(x.warum, 240), typ:TYPEN[x.typ] || 'Unternehmen & Markt'};
  }).filter(Boolean).slice(0, 8);
  const meldung = nr => { const m = liste[Number(nr) - 1]; return m && /^https:\/\//.test(m.url) ? {titel:m.titel, anbieter:m.anbieter, datum:m.datum, url:m.url, text:m.text} : null; };
  const feld = (arr, max, fn) => (Array.isArray(arr) ? arr : []).map(x => { try { return fn(x || {}); } catch { return null; } }).filter(Boolean).slice(0, max);
  const neu = roh.neu && typeof roh.neu === 'object' ? roh.neu : {};
  const begriffe = feld(neu.begriffe, 4, x => { const b = {begriff:text(x.begriff, 40), erklaerung:text(x.erklaerung, 260), beispiel:text(x.beispiel, 220)}; return b.begriff && b.erklaerung.length > 20 ? b : null; });
  const modelle = feld(neu.modelle, 5, x => { const m = {name:text(x.name, 40), anbieter:text(x.anbieter, 30), wofuer:text(x.wofuer, 220), quelle:meldung(x.nr)}; return m.name && m.wofuer.length > 15 ? m : null; });
  const linkedin = feld(neu.linkedin, 3, x => { const l = {titel:text(x.titel, 120), hook:text(x.hook, 150), winkel:text(x.winkel, 40), quelle:meldung(x.nr), meinungen:(Array.isArray(x.meinungen) ? x.meinungen : []).map(m => text(m, 200)).filter(m => m.length > 15).slice(0, 3)}; return l.titel && l.hook ? l : null; });
  let kompass = null;
  const k = roh.kompass && typeof roh.kompass === 'object' ? roh.kompass : null;
  if (k) {
    const werte = Object.fromEntries(['Agenten', 'Modelle', 'Regeln', 'Business'].map(a => [a, Math.max(0, Math.min(100, Number(k[a]) || 0))]));
    const achsen = Object.fromEntries(Object.keys(werte).map(a => [a, text(k.achsen?.[a], 200)]).filter(([, t]) => t.length > 10));
    if (Object.values(werte).some(v => v > 0)) kompass = {...werte, satz:text(k.satz, 220), achsen};
  }
  return {erstellt:new Date(jetzt).toISOString(), tage:TAGE, anzahl, satz:text(roh.satz, 260), kacheln, fazit:satzweise(roh.fazit, 300), heiss, kompass, neu:{begriffe, modelle, linkedin}};
}

// Verlauf des Kompasses: ein Eintrag pro Tag (der letzte des Tages zählt), höchstens 30 Tage.
export function verlaufMit(alt, k, jetzt = Date.now()) {
  const tag = new Date(jetzt).toISOString().slice(0, 10);
  const liste = (Array.isArray(alt) ? alt : []).filter(e => e && e.tag && e.tag !== tag);
  liste.push({tag, Agenten:k.Agenten, Modelle:k.Modelle, Regeln:k.Regeln, Business:k.Business});
  return liste.sort((a, b) => a.tag.localeCompare(b.tag)).slice(-30);
}

export async function wochenUebersicht(live, market, {post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  let vorher = vorherDaten;
  if (vorher === undefined) {
    try { const res = await fetch('https://iamflovo.github.io/kikompass/radar-digest.json', {signal:AbortSignal.timeout(8000)}); vorher = res.ok ? await res.json() : null; } catch { vorher = null; }
  }
  // Ohne Schlüssel schreibt Claude das Briefing im Chat (chat/digest.json); bis dahin bleibt das letzte stehen
  if (!key) return vorher?.kacheln?.length ? vorher : null;
  if (vorher?.erstellt && (vorher.kompass?.verlauf || vorherDaten) && jetzt - new Date(vorher.erstellt).getTime() < ABSTAND_STUNDEN * 36e5) return vorher;
  const liste = sammle(live, market, jetzt);
  if (liste.length < 5) return vorher || null;
  const zeilen = liste.map((i, n) => `${n + 1}|${i.datum}|${i.anbieter}|${i.update ? '[Update] ' : ''}${i.titel}|${i.text}`).join('\n');
  const anweisung = `Du schreibst die Startseite eines deutschen KI-Radars für jemanden, der NICHT alle Meldungen lesen will, aber danach alles Wichtige wissen muss. Heute ist ${new Date(jetzt).toISOString().slice(0, 10)}.
Unten stehen ${liste.length} Meldungen der letzten ${TAGE} Tage (Format: Nr|Datum|Anbieter|Titel|Inhalt). Fasse ALLE zu einer Übersicht zusammen: Wer mehrere Meldungen zum selben Thema hat, bekommt EINEN Punkt. Kleinkram (Versionssprünge, Fehlerbehebungen) wird zu einem Sammelpunkt.
Antworte NUR mit JSON:
{"satz":"1 Satz: Das Wichtigste der Woche","kacheln":[{"icon":"ein Emoji","thema":"kurzes Thema, z. B. Modelle & Updates","punkte":["je 1 klarer Satz mit Anbieter, Zahl, Datum oder Preis, wenn genannt"]}],"fazit":"1–2 Sätze: Was heißt das für einen Online-Shop und Fahrradhändler, und was sollte er diese Woche tun?","heiss":[{"nr":Nummer aus der Liste,"typ":"Modell|Agent|Produkt|Regeln|Business|Handel","warum":"1 Satz: Warum das wichtig ist und was es bedeutet"}],"kompass":{"Agenten":0-100,"Modelle":0-100,"Regeln":0-100,"Business":0-100,"satz":"1 Satz: Wohin sich KI diese Woche bewegt","achsen":{"Agenten":"1 Satz: Was bei Agenten gerade passiert, mit Anbieter","Modelle":"1 Satz zu Modellen und Chips","Regeln":"1 Satz zu Recht, Sicherheit, Forschung","Business":"1 Satz zu Produkten, Handel, Markt"}},"neu":{"begriffe":[{"begriff":"Fachbegriff aus den Meldungen","erklaerung":"2 einfache Sätze, was er bedeutet","beispiel":"1 Satz: Beispiel aus dem Fahrradhandel oder Onlineshop"}],"modelle":[{"nr":Nummer,"name":"Name des neuen Modells oder KI-Werkzeugs","anbieter":"Firma","wofuer":"1 Satz: Was kann es und wofür ist es gut"}],"linkedin":[{"nr":Nummer,"titel":"Post-Idee als Thema","hook":"erste Zeile, höchstens 140 Zeichen, Ich-Form","winkel":"z. B. News einordnen, These, Frage ans Netzwerk, Kritisch hinterfragen","meinungen":["3 mögliche Meinungen in Ich-Form, je 1 Satz, klar unterschiedlich: zustimmend, pragmatisch, kritisch"]}]}}
Regeln: "heiss" sind die 6 bis 8 wichtigsten und frischesten Einzelmeldungen (Nummer aus der Liste, jede nur einmal, möglichst Primärquellen). "kompass" verteilt das Gewicht der Woche auf Agenten, Modelle (inkl. Chips), Regeln (Recht, Sicherheit, Forschung) und Business (Produkte, Handel, Markt); Summe 100. "neu.begriffe": 2 bis 4 Fachbegriffe, die in den Meldungen neu oder wichtig sind und die ein Praktiker nachschlagen würde (keine Allerweltsbegriffe wie KI oder Chatbot). "neu.modelle": 2 bis 5 neu erschienene oder neu vorgestellte Modelle und KI-Werkzeuge. "neu.linkedin": 3 Post-Ideen für einen E-Commerce- und Digital-Sales-Manager eines Fahrradhändlers, der auf LinkedIn über KI im Handel schreibt. Der Hook ist Meinung, Frage oder Beobachtung zur Meldung: KEINE erfundenen Erlebnisse, Tests, Kunden oder Zahlen („Ich habe getestet …“ ist verboten). 4 bis 6 Kacheln, je 2 bis 3 Punkte, jeder Punkt höchstens 180 Zeichen. Sortiere die Kacheln nach Wichtigkeit (z. B. Modelle & Updates, Produkte & Preise, Handel & Marketing, Recht & Sicherheit, Agenten & Werkzeuge, Branche). Sachlich, konkret, Deutsch, nichts erfinden, nur was in den Meldungen steht. Unsicheres („laut Berichten“, „offenbar“) so kennzeichnen.

Meldungen:
${zeilen}`;
  for (const modell of [MODELL, 'claude-sonnet-5-5']) {
    try {
      const res = await post('https://api.anthropic.com/v1/messages', {
        method:'POST', signal:AbortSignal.timeout(120000),
        headers:{'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2023-06-01'},
        body:JSON.stringify({model:modell, max_tokens:16000, messages:[{role:'user', content:anweisung}]}),
      });
      if (!res.ok) throw new Error('API ' + res.status + ' ' + (await res.text().catch(() => '')).slice(0, 200));
      const data = await res.json();
      const raw = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
      const von = raw.indexOf('{'), bis = raw.lastIndexOf('}');
      if (von < 0 || bis <= von) throw new Error('keine JSON-Antwort (' + modell + ', ' + data.stop_reason + '): ' + raw.slice(0, 160).replace(/\n/g, ' '));
      const ergebnis = pruefe(JSON.parse(raw.slice(von, bis + 1)), liste.length, jetzt, liste);
      if (ergebnis?.kompass) ergebnis.kompass.verlauf = verlaufMit(vorher?.kompass?.verlauf, ergebnis.kompass, jetzt);
      if (ergebnis) { console.log('Übersicht: ' + ergebnis.kacheln.length + ' Kacheln aus ' + liste.length + ' Meldungen (' + modell + ')'); return ergebnis; }
      throw new Error('Antwort unbrauchbar (' + modell + ')');
    } catch (fehler) { console.log('Übersicht nicht erstellt: ' + fehler.message); }
  }
  return vorher || null;
}
