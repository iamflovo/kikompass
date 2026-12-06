// Macht aus jeder Live-Meldung eine deutsche Kurzfassung: deutscher Titel (title_de) und
// 2–3 Sätze Zusammenfassung (summary_de), damit man den Link nicht öffnen muss.
// Reihenfolge: Ergebnis vom letzten Abruf (veröffentlichte Seite) → Claude (wenn ANTHROPIC_API_KEY gesetzt ist)
// → freie Übersetzung des Anrisstexts (Google Übersetzer, dann MyMemory). Ohne Netz bleibt das Original.
import {istDeutsch, glaetten, uebersetze, googleUebersetzen} from './uebersetzen.js';

const TAGE = 10, MAX = 140;
const saetze = (text, n) => (String(text).replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+(\s|$)/g) || [String(text)]).slice(0, n).join('').trim();
const kurz = (text, max = 420) => { const t = saetze(text, 3); return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, '') + ' …' : t; };

// Beschreibung direkt von der Artikelseite (og:description), wenn der Feed keinen Text liefert
async function seitenText(url) {
  try {
    if (/news\.google\.com|github\.com\/[^/]+\/[^/]+\/releases/.test(url)) return '';
    const res = await fetch(url, {signal:AbortSignal.timeout(6000), redirect:'follow', headers:{'user-agent':'Mozilla/5.0 (KIRA Radar)'}});
    if (!res.ok || !/html/.test(res.headers.get('content-type') || '')) return '';
    const html = (await res.text()).slice(0, 300000);
    const meta = name => html.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + name + '["\'][^>]*content=["\']([^"\']{40,})', 'i'))?.[1]
      || html.match(new RegExp('<meta[^>]+content=["\']([^"\']{40,})["\'][^>]*(?:property|name)=["\']' + name + '["\']', 'i'))?.[1];
    return (meta('og:description') || meta('description') || meta('twitter:description') || '')
      .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  } catch { return ''; }
}

async function mitClaude(liste) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || !liste.length) return {};
  const out = {};
  for (let i = 0; i < liste.length; i += 20) {
    const teil = liste.slice(i, i + 20);
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method:'POST', signal:AbortSignal.timeout(90000),
        headers:{'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2023-06-01'},
        body:JSON.stringify({model:'claude-haiku-5-5', max_tokens:8000, messages:[{role:'user', content:
          'Du schreibst für ein deutsches KI-News-Radar. Für jede Meldung: \n' +
          '1. "titel": deutscher Titel, natürlich und knapp. Produkt- und Eigennamen bleiben, Fachbegriffe wie Agent, Prompt, API bleiben englisch.\n' +
          '2. "text": 2–3 kurze deutsche Sätze, die so viel wie möglich vom Inhalt wiedergeben: Was ist neu, für wen, was ändert sich (Zahlen, Preise, Termine, wenn genannt). Nur was im Material steht, nichts dazuerfinden. Gibt es nur den Titel, erkläre in einem Satz, worum es laut Überschrift geht, und beginne mit „Laut Überschrift“.\n' +
          'Duze den Leser, keine Werbesprache. Antworte nur mit einem JSON-Array [{"titel":"…","text":"…"}] in derselben Reihenfolge.\n\n' +
          JSON.stringify(teil.map(x => ({quelle:x.source, titel:x.title, material:x.text || ''})))}]}),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const raw = data.content?.map(c => c.text || '').join('') || '';
      const arr = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));
      teil.forEach((x, k) => { const r = arr[k]; if (r?.text) out[x.url + '|' + x.title] = {titel:glaetten(r.titel || ''), text:glaetten(r.text)}; });
    } catch {}
  }
  return out;
}

export async function deutscheZusammenfassungen(feed, scope) {
  let vorher = {};
  try {
    const res = await fetch('https://iamflovo.github.io/kikompass/radar-' + scope + '.json', {signal:AbortSignal.timeout(8000)});
    if (res.ok) for (const i of (await res.json()).items || []) if (i.summary_de || i.title_de) vorher[i.url + '|' + i.title] = {titel:i.title_de, text:i.summary_de, quelle:i.summary_quelle};
  } catch {}
  const grenze = Date.now() - TAGE * 864e5;
  const liste = (feed.items || []).filter(i => i.title && new Date(i.date) >= grenze).slice(0, MAX);
  const schluessel = i => i.url + '|' + i.title;

  // 1. Bekanntes übernehmen (Claude-Texte werden nicht durch schwächere ersetzt)
  const offen = [];
  for (const i of liste) {
    const v = vorher[schluessel(i)];
    if (v?.text && (v.quelle === 'ki' || !process.env.ANTHROPIC_API_KEY)) { if (v.titel) i.title_de = v.titel; i.summary_de = v.text; i.summary_quelle = v.quelle; }
    else offen.push(i);
  }
  // 2. Fehlenden Text von der Artikelseite holen (parallel, begrenzt)
  const ohneText = offen.filter(i => !i.text).slice(0, 70);
  for (let k = 0; k < ohneText.length; k += 8) {
    await Promise.all(ohneText.slice(k, k + 8).map(async i => { const t = await seitenText(i.url); if (t) i.text = t.slice(0, 900); }));
  }
  // 3. Claude fasst zusammen
  const ki = await mitClaude(offen);
  const rest = [];
  for (const i of offen) {
    const r = ki[schluessel(i)];
    if (r) { if (r.titel && r.titel !== i.title) i.title_de = r.titel; i.summary_de = r.text; i.summary_quelle = 'ki'; }
    else rest.push(i);
  }
  // 4. Ohne Claude: Anrisstext übersetzen bzw. deutschen Anriss kürzen
  const titel = await uebersetze(rest.filter(i => i.language !== 'de' && !istDeutsch(i.title)).map(i => i.title));
  for (const i of rest) {
    if (titel[i.title]) i.title_de = titel[i.title];
    if (!i.text) continue;
    if (i.language === 'de' || istDeutsch(i.text)) { i.summary_de = kurz(i.text); i.summary_quelle = 'feed'; continue; }
    const d = await googleUebersetzen(kurz(i.text, 700));
    if (d) { i.summary_de = kurz(d); i.summary_quelle = 'uebersetzt'; }
  }
  for (const i of feed.items || []) delete i.text;
  feed.de = Object.fromEntries(liste.filter(i => i.title_de).map(i => [i.title, i.title_de]));
  return feed;
}
