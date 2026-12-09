// Tägliche Internet-Suche mit Claude (Anthropic-Websuche). Ergänzt die festen Feeds um alles,
// was dort nicht auftaucht: neue Modelle, Produkte, Preise, Regeln, Handel & Marketing.
// Läuft höchstens alle 20 Stunden (Kosten!), sonst werden die Treffer vom letzten Lauf übernommen.
// Ohne ANTHROPIC_API_KEY passiert nichts. Treffer landen als Meldungen mit deutschem Titel und Zusammenfassung im Marktticker.

const MODELL = 'claude-sonnet-5-5';
const ABSTAND_STUNDEN = 20;
const THEMEN = [
  'Neue KI-Modelle und Updates von OpenAI, Anthropic, Google, Meta, Mistral, xAI, DeepSeek in den letzten Tagen',
  'KI-Produkte und Funktionen für Unternehmen: Microsoft Copilot, ChatGPT Business, Gemini, Claude – neue Funktionen und Preise',
  'KI im Online-Handel, E-Commerce, Marketing, Social Media und LinkedIn: Neuerungen und Studien',
  'KI-Regulierung, Datenschutz und Sicherheit in Europa und Deutschland: AI Act, DSGVO, Vorfälle',
  'KI-Agenten und Automatisierung für kleine und mittlere Unternehmen: neue Werkzeuge',
  'Fahrradhandel, E-Bike-Branche und Dienstrad-Leasing: aktuelle Nachrichten mit Bezug zu Digitalisierung oder KI',
];

const heute = () => new Date().toISOString().slice(0, 10);
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

async function frage(thema, key, post = fetch) {
  const anweisung = `Heute ist ${heute()}. Suche im Internet nach den wichtigsten NEUEN Meldungen der letzten 7 Tage zu diesem Thema: ${thema}.
Bevorzuge Primärquellen (Hersteller, Behörden) und seriöse Medien; deutsche Quellen sind willkommen. Keine Werbung, keine Forenbeiträge, keine Wiederholungen.
Antworte NUR mit einem JSON-Array mit höchstens 6 Einträgen, neueste zuerst:
[{"titel":"deutscher Titel, knapp","text":"2–3 Sätze auf Deutsch: was ist neu, für wen, Zahlen/Preise/Termine falls genannt. Nur was in den Quellen steht.","url":"genaue Artikel-URL aus den Suchergebnissen","datum":"JJJJ-MM-TT","anbieter":"Firma oder Medium"}]
Duze den Leser nicht, schreibe sachlich. Erfinde nichts. Gibt es nichts Neues, antworte mit [].`;
  const nachricht = [{role:'user', content:anweisung}];
  const tools = [{type:'web_search_20250305', name:'web_search', max_uses:4}];
  let text = '';
  for (let runde = 0; runde < 4; runde++) {
    const res = await post('https://api.anthropic.com/v1/messages', {
      method:'POST', signal:AbortSignal.timeout(120000),
      headers:{'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2023-06-01'},
      body:JSON.stringify({model:MODELL, max_tokens:4000, tools, messages:nachricht}),
    });
    if (!res.ok) { let grund = ''; try { grund = (await res.json())?.error?.message || ''; } catch {} throw new Error('API ' + res.status + (grund ? ': ' + grund.slice(0, 160) : '')); }
    const data = await res.json();
    text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    if (data.stop_reason !== 'pause_turn') break;
    nachricht.push({role:'assistant', content:data.content});
  }
  const roh = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);
  const liste = JSON.parse(roh);
  return Array.isArray(liste) ? liste : [];
}

export function alsMeldung(x) {
  if (!x || typeof x !== 'object') return null;
  let url; try { url = new URL(String(x.url)); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const titel = String(x.titel || '').trim(), text = String(x.text || '').trim();
  if (!titel || text.length < 30) return null;
  const datum = /^\d{4}-\d{2}-\d{2}$/.test(String(x.datum)) ? String(x.datum) : heute();
  if (new Date(datum) > new Date(Date.now() + 864e5)) return null;
  const anbieter = String(x.anbieter || host(url.href)).slice(0, 60);
  return {title:titel.slice(0, 220), title_de:titel.slice(0, 220), summary_de:text.slice(0, 700), summary_quelle:'ki', url:url.href, date:datum,
    provider:anbieter, source:'Websuche · ' + host(url.href), web:true};
}

export async function webSuche(feed, scope, {post = fetch, jetzt = Date.now(), vorherDaten} = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || scope !== 'market') return feed;
  let vorher = vorherDaten || {};
  if (!vorherDaten) try {
    const res = await fetch('https://iamflovo.github.io/kikompass/radar-' + scope + '.json', {signal:AbortSignal.timeout(8000)});
    if (res.ok) vorher = await res.json();
  } catch {}
  const alt = (vorher.items || []).filter(i => i.web);
  const zuletzt = vorher.webChecked ? new Date(vorher.webChecked).getTime() : 0;
  let neu = [];
  if (jetzt - zuletzt < ABSTAND_STUNDEN * 36e5 && alt.length) {
    neu = alt; feed.webChecked = vorher.webChecked;
  } else {
    const antworten = await Promise.allSettled(THEMEN.map(t => frage(t, key, post)));
    const treffer = antworten.filter(a => a.status === 'fulfilled').flatMap(a => a.value).map(alsMeldung).filter(Boolean);
    // Treffer der letzten 10 Tage behalten, damit nichts nach einem Tag verschwindet
    const grenze = jetzt - 10 * 864e5;
    neu = [...treffer, ...alt].filter(i => new Date(i.date) >= grenze);
    feed.webChecked = antworten.some(a => a.status === 'fulfilled') ? new Date(jetzt).toISOString() : vorher.webChecked;
    console.log('Websuche: ' + treffer.length + ' neue Treffer aus ' + antworten.filter(a => a.status === 'fulfilled').length + '/' + THEMEN.length + ' Themen');
  }
  const gesehen = new Set((feed.items || []).map(i => i.url));
  const titel = new Set((feed.items || []).map(i => String(i.title_de || i.title).toLowerCase().slice(0, 50)));
  for (const i of neu) {
    if (gesehen.has(i.url) || titel.has(String(i.title).toLowerCase().slice(0, 50))) continue;
    gesehen.add(i.url); feed.items.push(i);
  }
  feed.items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return feed;
}
