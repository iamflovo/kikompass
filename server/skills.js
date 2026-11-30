// Holt Kennzahlen der wichtigsten Claude-Skill-Sammlungen von GitHub (Sterne, letzte Änderung, Skill-Liste).
// Läuft beim Bauen der Seite; ohne Netz entstehen leere Einträge, die App zeigt dann nur den Katalog.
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
  return {checkedAt:new Date().toISOString(), repos};
}
