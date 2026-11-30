// Holt Kennzahlen der wichtigsten Claude-Skill-Sammlungen von GitHub (Sterne, letzte Änderung, Skill-Liste).
// Läuft beim Bauen der Seite; ohne Netz entstehen leere Einträge, die App zeigt dann nur den Katalog.
import {uebersetze} from './uebersetzen.js';

export const skillRepos = [
  {id:'anthropic', repo:'anthropics/skills', path:'skills', label:'Anthropic · offizielle Skills'},
  {id:'sales', repo:'anthropics/knowledge-work-plugins', path:'sales/skills', label:'Anthropic · Vertrieb'},
  {id:'marketing', repo:'anthropics/knowledge-work-plugins', path:'marketing/skills', label:'Anthropic · Marketing'},
  {id:'smb', repo:'anthropics/knowledge-work-plugins', path:'small-business/skills', label:'Anthropic · Kleine Unternehmen'},
  {id:'data', repo:'anthropics/knowledge-work-plugins', path:'data/skills', label:'Anthropic · Daten'},
  {id:'support', repo:'anthropics/knowledge-work-plugins', path:'customer-support/skills', label:'Anthropic · Kundenservice'},
  {id:'plugins', repo:'anthropics/claude-plugins-official', path:'plugins', label:'Anthropic · Plugin-Verzeichnis'},
  {id:'superpowers', repo:'obra/superpowers', path:'skills', label:'Superpowers (Community)'},
  {id:'awesome', repo:'ComposioHQ/awesome-claude-skills', path:null, label:'Awesome Claude Skills (Liste)'},
];

async function gh(path) {
  const headers = {'accept':'application/vnd.github+json', 'user-agent':'kompass-build'};
  if (process.env.GITHUB_TOKEN) headers.authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const res = await fetch('https://api.github.com/' + path, {headers, signal:AbortSignal.timeout(12000)});
  if (!res.ok) throw new Error(res.status + ' ' + path);
  return res.json();
}

const BLOCK = /nsfw|porn|adult|hentai|nude|casino|gambl|jailbreak|crack|keygen|day-?trad|crypto|bypass/i;
const PREV_URL = 'https://iamflovo.github.io/kikompass/skills-live.json';
const tage = n => new Date(Date.now() - n * 864e5);
const repoInfo = r => ({repo:r.full_name, name:r.name, desc:String(r.description || '').slice(0, 220), stars:r.stargazers_count, created:r.created_at, pushed:r.pushed_at});
const passt = r => /skill/i.test(r.name + ' ' + (r.description || '')) && !BLOCK.test(r.full_name + ' ' + (r.description || '')) && !r.fork && !r.archived;

async function suche(q) {
  try { return (await gh('search/repositories?q=' + encodeURIComponent(q) + '&sort=stars&order=desc&per_page=40')).items.filter(passt).map(repoInfo); }
  catch { return []; }
}
async function hackerNews() {
  try {
    const seit = Math.floor(tage(90) / 1000);
    const res = await fetch('https://hn.algolia.com/api/v1/search?query=' + encodeURIComponent('claude skill') + '&tags=story&hitsPerPage=40&numericFilters=' + encodeURIComponent('created_at_i>' + seit), {headers:{'user-agent':'kompass-build'}, signal:AbortSignal.timeout(12000)});
    if (!res.ok) return [];
    const data = await res.json();
    return data.hits.filter(h => h.title && h.points >= 2 && !BLOCK.test(h.title))
      .sort((a, b) => b.points - a.points).slice(0, 15)
      .map(h => ({title:h.title.slice(0, 200), points:h.points, comments:h.num_comments || 0, date:h.created_at, url:'https://news.ycombinator.com/item?id=' + h.objectID}));
  } catch { return []; }
}
async function updates() {
  const out = [];
  for (const [repo, label] of [['anthropics/skills', 'Offizielle Skills'], ['anthropics/knowledge-work-plugins', 'Wissensarbeit-Plugins'], ['anthropics/claude-plugins-official', 'Plugin-Verzeichnis']]) {
    try {
      for (const c of (await gh('repos/' + repo + '/commits?per_page=6'))) {
        const msg = String(c.commit?.message || '').split('\n')[0].slice(0, 160);
        if (msg && !/^merge /i.test(msg)) out.push({repo, label, msg, date:c.commit?.committer?.date || c.commit?.author?.date, url:c.html_url});
      }
    } catch {}
  }
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 12);
}
async function vorher() {
  try { const res = await fetch(PREV_URL, {signal:AbortSignal.timeout(8000)}); return res.ok ? await res.json() : null; } catch { return null; }
}

export async function getSkillRepos(list = skillRepos) {
  const meta = new Map();
  const repos = [];
  for (const r of list) {
    try {
      if (!meta.has(r.repo)) meta.set(r.repo, gh('repos/' + r.repo));
      const m = await meta.get(r.repo);
      const skills = r.path ? (await gh('repos/' + r.repo + '/contents/' + r.path)).filter(x => x.type === 'dir').map(x => x.name).slice(0, 120) : [];
      repos.push({id:r.id, repo:r.repo, label:r.label, ok:true, stars:m.stargazers_count, pushed:m.pushed_at, skills});
    } catch (error) {
      repos.push({id:r.id, repo:r.repo, label:r.label, ok:false, skills:[]});
    }
  }
  // Wann wurde ein Skill zum ersten Mal gesehen? Der vorige Stand kommt von der veröffentlichten Seite.
  const prev = await vorher();
  const now = new Date().toISOString();
  const firstSeen = {...(prev?.firstSeen || {})};
  const basis = !prev?.firstSeen;
  for (const r of repos) for (const n of r.skills) { const k = r.id + '/' + n; if (!firstSeen[k]) firstSeen[k] = basis ? 'basis' : now; }
  const [beliebt, neu, hn, upd] = await Promise.all([
    suche('claude skills in:name,description,topics'),
    suche('claude skill created:>' + tage(60).toISOString().slice(0, 10)),
    hackerNews(),
    updates(),
  ]);
  const out = {checkedAt:now, repos, firstSeen, beliebt:beliebt.slice(0, 12), aufsteiger:neu.slice(0, 12), gespraech:hn, updates:upd};
  // Alle Beschreibungen auf Deutsch: Übersetzungen hängen als *_de an den Einträgen
  const de = await uebersetze([...out.beliebt.map(r => r.desc), ...out.aufsteiger.map(r => r.desc), ...hn.map(h => h.title), ...upd.map(u => u.msg)], prev?.de || {});
  for (const r of [...out.beliebt, ...out.aufsteiger]) if (de[r.desc]) r.desc_de = de[r.desc];
  for (const h of hn) if (de[h.title]) h.title_de = de[h.title];
  for (const u of upd) if (de[u.msg]) u.msg_de = de[u.msg];
  out.de = de;
  return out;
}
