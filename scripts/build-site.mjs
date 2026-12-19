// Erzeugt die statische Version für GitHub Pages unter dist/site/.
// Die Live-Feeds werden hier einmal abgefragt und als radar-live.json / radar-market.json abgelegt.
// Mit --no-feeds entstehen leere Platzhalter (z. B. offline oder für schnelle Tests).
import {mkdir,readFile,writeFile,copyFile,rm} from 'node:fs/promises';
import {sources, marketSources} from '../app/radar-data.js';
import {getFeeds} from '../server/feeds.js';
import {getSkillRepos} from '../server/skills.js';
import {deutscheZusammenfassungen} from '../server/zusammenfassen.js';
import {webSuche} from '../server/websuche.js';
import {wochenUebersicht, sammle} from '../server/uebersicht.js';
import {kurzErklaerungen, themenDossiers, modellRangliste, ausblick, freitagsPaket} from '../server/extras.js';
import {erklaere} from '../server/erklaeren.js';
import {chatDatei, mischeKurz, mischeDigest, mischeNeuer, mischeErklaert} from '../server/chat.js';

const out = new URL('../dist/site/',import.meta.url);
const app = new URL('../app/',import.meta.url);
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});

for (const name of ['index.html','radar.js','radar-data.js','begriffe.js','zones.js','labs.js','plus.js','artikel.js','llms.js','bildcheck.js','linkedin.js','skills.js','prompts.js','bot.js','flovo-bot.png','radar.css','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','stille.mp3']) {
  await copyFile(new URL(name,app),new URL(name,out));
}
const version = new Date().toISOString().replace(/\D/g,'').slice(0,14);
const worker = await readFile(new URL('sw.js',app),'utf8');
await writeFile(new URL('sw.js',out),worker.replaceAll('__VERSION__',version));
await writeFile(new URL('.nojekyll',out),'');

const skipFeeds = process.argv.includes('--no-feeds');
const empty = list => ({checkedAt:new Date().toISOString(), statuses:list.filter(s=>s.feed).map(({id})=>({id,ok:false})), items:[]});
const feeds = {};
for (const [scope,list] of [['live',sources],['market',marketSources]]) {
  const data = skipFeeds ? empty(list) : await getFeeds(list);
  if (!skipFeeds) { await deutscheZusammenfassungen(data, scope); await webSuche(data, scope); }
  feeds[scope] = data;
  await writeFile(new URL('radar-'+scope+'.json',out),JSON.stringify(data));
  console.log('radar-'+scope+'.json: '+data.items.length+' Meldungen, '+data.statuses.filter(s=>s.ok).length+'/'+data.statuses.length+' Feeds erreichbar');
}
const uebersicht = skipFeeds ? null : mischeDigest(await wochenUebersicht(feeds.live, feeds.market), await chatDatei('digest.json'));
await writeFile(new URL('radar-digest.json',out),JSON.stringify(uebersicht || {}));
if (!skipFeeds) await writeFile(new URL('radar-erklaert.json',out),JSON.stringify(mischeErklaert(await erklaere(uebersicht), await chatDatei('erklaert.json'))));
if (!skipFeeds) {
  // Extras: jede Meldung kurz erklärt, Dossiers, Rangliste, Ausblick, Freitags-Paket (jeweils mit eigenem Takt)
  const liste = sammle(feeds.live, feeds.market);
  const extras = {
    'radar-kurz.json':async () => mischeKurz(await kurzErklaerungen(liste), await chatDatei('kurz.json')),
    'radar-dossiers.json':async () => mischeNeuer(await themenDossiers(liste), await chatDatei('dossiers.json')),
    'radar-rangliste.json':async () => mischeNeuer(await modellRangliste(), await chatDatei('rangliste.json')),
    'radar-ausblick.json':async () => mischeNeuer(await ausblick(), await chatDatei('ausblick.json')),
    'radar-wochenposts.json':async () => mischeNeuer(await freitagsPaket(uebersicht), await chatDatei('wochenposts.json')),
  };
  for (const [datei, fn] of Object.entries(extras)) {
    let daten = null;
    try { daten = await fn(); } catch (fehler) { console.log(datei + ': ' + fehler.message); }
    await writeFile(new URL(datei,out),JSON.stringify(daten || {}));
  }
}
const skills = skipFeeds ? {checkedAt:new Date().toISOString(), repos:[]} : await getSkillRepos();
await writeFile(new URL('skills-live.json',out),JSON.stringify(skills));
console.log('skills-live.json: '+skills.repos.filter(r=>r.ok).length+'/'+skills.repos.length+' Sammlungen erreichbar');
console.log('Statische Seite liegt in dist/site/');
