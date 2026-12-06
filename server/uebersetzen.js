// Übersetzt fremdsprachige Skill-Texte (GitHub-Beschreibungen, Diskussionen, Änderungen) ins Deutsche.
// Reihenfolge: feste Übersetzungen (uebersetzungen.json) → Übersetzungen vom letzten Abruf →
// Claude (wenn ANTHROPIC_API_KEY gesetzt ist) → freier Übersetzungsdienst MyMemory. Ohne Netz bleibt das Original.
import {readFile} from 'node:fs/promises';

const DEUTSCH = /[äöüß]|\b(und|der|die|das|nicht|für|mit|ist|wie|eine?|auf|zum|zur)\b/i;
export const istDeutsch = text => DEUTSCH.test(text) && !/\b(the|and|with|for|your|that)\b/i.test(text);
const quelle = text => /[一-鿿]/.test(text) ? 'zh-CN' : /[぀-ヿ]/.test(text) ? 'ja' : /[가-힯]/.test(text) ? 'ko' : /[Ѐ-ӿ]/.test(text) ? 'ru' : 'en';
// Fachbegriffe vereinheitlichen, die Übersetzungsdienste gern eindeutschen
export const glaetten = text => String(text)
  .replace(/Claude[- ]Fähigkeiten/g, 'Claude-Skills').replace(/Claude[- ]Fähigkeit/g, 'Claude-Skill')
  .replace(/Agentenfähigkeiten/g, 'Agent-Skills').replace(/Agentenfähigkeit/g, 'Agent-Skill')
  .replace(/\bFähigkeiten\b/g, 'Skills').replace(/\bFähigkeit\b/g, 'Skill')
  .replace(/Claude[- ]Code[- ]Skill/g, 'Claude-Code-Skill')
  .replace(/\b(Eine|eine) ((?:[\wäöüß-]+e )?)Claude-Skill\b/g, (_, e, adj) => (e === 'Eine' ? 'Ein ' : 'ein ') + (adj ? adj.replace(/e $/, 'er ') : '') + 'Claude-Skill')
  .replace(/\bIhre(n|m|r|s)?\b/g, (_, x) => 'deine' + (x || '')).replace(/\bIhr\b/g, 'dein')
  .replace(/\s+/g, ' ').trim();

async function mitClaude(texte) {
  if (!process.env.ANTHROPIC_API_KEY || !texte.length) return {};
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method:'POST', signal:AbortSignal.timeout(60000),
      headers:{'content-type':'application/json', 'x-api-key':process.env.ANTHROPIC_API_KEY, 'anthropic-version':'2023-06-01'},
      body:JSON.stringify({model:'claude-haiku-5-5', max_tokens:8000, messages:[{role:'user', content:
        'Übersetze jeden Text ins Deutsche: natürlich, knapp, für Menschen aus Handel und Vertrieb verständlich. Fachbegriffe wie Skill, Agent, Claude Code, Plugin, Prompt bleiben englisch. Produkt- und Eigennamen nicht übersetzen. „Show HN:“ wird zu „Vorgestellt:“. Antworte nur mit einem JSON-Array der Übersetzungen in derselben Reihenfolge.\n\n' + JSON.stringify(texte)}]}),
    });
    if (!res.ok) return {};
    const data = await res.json();
    const raw = data.content?.map(c => c.text || '').join('') || '';
    const arr = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));
    return Object.fromEntries(texte.map((t, i) => [t, typeof arr[i] === 'string' && arr[i].trim() ? glaetten(arr[i]) : null]).filter(([, v]) => v));
  } catch { return {}; }
}
async function mitMyMemory(text) {
  try {
    let q = text.length > 480 ? text.slice(0, 480).replace(/\s+\S*$/, '') : text;
    q = q.replace(/\bagent skills\b/gi, 'Agent-Skills').replace(/\bskills\b/gi, 'Skills').replace(/\bskill\b/gi, 'Skill');
    const res = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=' + quelle(text) + '|de', {signal:AbortSignal.timeout(10000)});
    if (!res.ok) return null;
    const data = await res.json();
    const out = data?.responseData?.translatedText;
    if (!out || data.quotaFinished || /MYMEMORY WARNING|QUERY LENGTH/i.test(out)) return null;
    return glaetten(out.replace(/^Show HN:\s*/i, 'Vorgestellt: '));
  } catch { return null; }
}

export async function googleUebersetzen(text) {
  try {
    const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=de&dt=t&q=' + encodeURIComponent(text.slice(0, 1500)), {signal:AbortSignal.timeout(10000)});
    if (!res.ok) return null;
    const data = await res.json();
    const t = (data?.[0] || []).map(x => x?.[0] || '').join('').trim();
    return t ? glaetten(t) : null;
  } catch { return null; }
}

export async function uebersetze(texte, vorher = {}) {
  let fest = {};
  try { fest = JSON.parse(await readFile(new URL('./uebersetzungen.json', import.meta.url), 'utf8')); } catch {}
  const ergebnis = {};
  const offen = [];
  for (const t of [...new Set(texte.filter(Boolean))]) {
    if (fest[t]) ergebnis[t] = fest[t];
    else if (vorher[t]) ergebnis[t] = vorher[t];
    else if (!istDeutsch(t)) offen.push(t);
  }
  Object.assign(ergebnis, await mitClaude(offen));
  for (const t of offen.filter(t => !ergebnis[t]).slice(0, 120)) {
    const d = await googleUebersetzen(t) || await mitMyMemory(t);
    if (d) ergebnis[t] = d;
  }
  return ergebnis;
}

// Feed-Titel der letzten Tage auf Deutsch (für das Daily). Vorige Übersetzungen kommen von der veröffentlichten Seite.
export async function deutscheTitel(feed, scope) {
  let vorher = {};
  try { const res = await fetch('https://iamflovo.github.io/kikompass/radar-' + scope + '.json', {signal:AbortSignal.timeout(8000)}); if (res.ok) vorher = (await res.json()).de || {}; } catch {}
  const grenze = Date.now() - 4 * 864e5;
  const neu = (feed.items || []).filter(i => i.title && new Date(i.date) >= grenze && i.language !== 'de' && !istDeutsch(i.title));
  const de = await uebersetze(neu.map(i => i.title), vorher);
  for (const i of neu) if (de[i.title]) i.title_de = de[i.title];
  feed.de = Object.fromEntries(Object.entries(de).filter(([k]) => neu.some(i => i.title === k)));
  return feed;
}
