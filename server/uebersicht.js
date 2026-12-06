// „Das Wichtigste auf einen Blick“: Claude fasst alle Meldungen der letzten 7 Tage (redaktionell, Live-Feeds,
// Internet-Suche) zu wenigen Themenkacheln zusammen, damit man nicht jede Meldung lesen muss.
// Wird höchstens alle 5 Stunden neu geschrieben (Kosten), sonst bleibt die letzte Fassung. Ohne Schlüssel: keine Übersicht.
import {releases, marketNews} from '../app/radar-data.js';

const MODELL = 'claude-haiku-5-5';
const ABSTAND_STUNDEN = 5, TAGE = 7, MAX_MELDUNGEN = 80;
const text = (x, n) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export function sammle(live, market, jetzt = Date.now()) {
  const grenze = jetzt - TAGE * 864e5;
  const gesehen = new Set();
  return [...releases, ...marketNews, ...(live?.items || []), ...(market?.items || [])]
    .map(i => ({datum:String(i.date), anbieter:text(i.provider, 40), titel:text(i.title_de || i.title, 140).replace(/\s[-–]\s[^-–]{2,50}$/, ''),
      text:text(i.summary_de || i.summary || '', 260), update:/Changelog|Versionshinweise|Release|Updates/i.test(i.source || '') || i.type === 'Modell'}))
    .filter(i => i.titel && i.text && new Date(i.datum) >= grenze)
    .filter(i => { const k = i.titel.toLowerCase().slice(0, 45); if (gesehen.has(k)) return false; gesehen.add(k); return true; })
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .slice(0, MAX_MELDUNGEN);
}

export function pruefe(roh, anzahl, jetzt = Date.now()) {
  if (!roh || typeof roh !== 'object' || !Array.isArray(roh.kacheln)) return null;
  const kacheln = roh.kacheln.slice(0, 6).map(k => ({
    icon:text(k?.icon, 4) || '•', thema:text(k?.thema, 40),
    punkte:(Array.isArray(k?.punkte) ? k.punkte : []).map(p => text(p, 230)).filter(p => p.length > 15).slice(0, 4),
  })).filter(k => k.thema && k.punkte.length);
  if (kacheln.length < 2) return null;
  return {erstellt:new Date(jetzt).toISOString(), tage:TAGE, anzahl, satz:text(roh.satz, 260), kacheln, fazit:text(roh.fazit, 300)};
}

export async function wochenUebersicht(live, market, {post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  let vorher = vorherDaten;
  if (vorher === undefined) {
    try { const res = await fetch('https://iamflovo.github.io/kikompass/radar-digest.json', {signal:AbortSignal.timeout(8000)}); vorher = res.ok ? await res.json() : null; } catch { vorher = null; }
  }
  if (vorher?.erstellt && jetzt - new Date(vorher.erstellt).getTime() < ABSTAND_STUNDEN * 36e5) return vorher;
  const liste = sammle(live, market, jetzt);
  if (liste.length < 5) return vorher || null;
  const zeilen = liste.map((i, n) => `${n + 1}|${i.datum}|${i.anbieter}|${i.update ? '[Update] ' : ''}${i.titel}|${i.text}`).join('\n');
  const anweisung = `Du schreibst die Startseite eines deutschen KI-Radars für jemanden, der NICHT alle Meldungen lesen will, aber danach alles Wichtige wissen muss. Heute ist ${new Date(jetzt).toISOString().slice(0, 10)}.
Unten stehen ${liste.length} Meldungen der letzten ${TAGE} Tage (Format: Nr|Datum|Anbieter|Titel|Inhalt). Fasse ALLE zu einer Übersicht zusammen: Wer mehrere Meldungen zum selben Thema hat, bekommt EINEN Punkt. Kleinkram (Versionssprünge, Fehlerbehebungen) wird zu einem Sammelpunkt.
Antworte NUR mit JSON:
{"satz":"1 Satz: Das Wichtigste der Woche","kacheln":[{"icon":"ein Emoji","thema":"kurzes Thema, z. B. Modelle & Updates","punkte":["je 1 klarer Satz mit Anbieter, Zahl, Datum oder Preis, wenn genannt"]}],"fazit":"1–2 Sätze: Was heißt das für einen Online-Shop und Fahrradhändler, und was sollte er diese Woche tun?"}
Regeln: 4 bis 6 Kacheln, je 2 bis 4 Punkte, jeder Punkt höchstens 200 Zeichen. Sortiere die Kacheln nach Wichtigkeit (z. B. Modelle & Updates, Produkte & Preise, Handel & Marketing, Recht & Sicherheit, Agenten & Werkzeuge, Branche). Sachlich, konkret, Deutsch, nichts erfinden, nur was in den Meldungen steht. Unsicheres („laut Berichten“, „offenbar“) so kennzeichnen.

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
      const ergebnis = pruefe(JSON.parse(raw.slice(von, bis + 1)), liste.length, jetzt);
      if (ergebnis) { console.log('Übersicht: ' + ergebnis.kacheln.length + ' Kacheln aus ' + liste.length + ' Meldungen (' + modell + ')'); return ergebnis; }
      throw new Error('Antwort unbrauchbar (' + modell + ')');
    } catch (fehler) { console.log('Übersicht nicht erstellt: ' + fehler.message); }
  }
  return vorher || null;
}
