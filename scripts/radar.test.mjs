import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseFeed,getFeeds} from '../server/feeds.js';

const source = {id:'test',label:'Test',provider:'Test',kind:'rss',feed:'https://example.com/feed',url:'https://example.com/updates'};
const rss = '<rss><channel><item><title>Model &amp; App</title><link>https://example.com/launch</link><pubDate>Sat, 14 Nov 2026 09:30:00 GMT</pubDate></item><item><title>Undated</title></item></channel></rss>';

test('RSS and Atom provide dated, safely linked release titles',()=>{
  assert.deepEqual(parseFeed(rss,source).map(({title,date})=>[title,date]),[['Model & App','2026-11-14']]);
  const atom = '<feed><entry><title>New model</title><link href="javascript:alert(1)"/><updated>2026-11-14T09:30:00Z</updated></entry></feed>';
  assert.equal(parseFeed(atom,source)[0].url,source.url);
});
test('Claude markdown supports the last dated section and strips markdown links',()=>{
  const doc = '## Updates\n### November 9, 2026\n* **New model** [docs](https://example.com)\n### November 5, 2026\n* Another model';
  assert.deepEqual(parseFeed(doc,{...source,kind:'claude'}).map(item=>item.title),['New model docs','Another model']);
  assert.equal(new Set(parseFeed(doc,{...source,kind:'claude'}).map(item=>item.url)).size,2);
});
test('one unavailable feed does not erase working feeds',async()=>{
  const result = await getFeeds([source,{...source,id:'unavailable',feed:'https://example.org/feed'}],async url=>
    url.includes('.org') ? new Response(null,{status:503}) : new Response(rss));
  assert.deepEqual(result.statuses,[{id:'test',ok:true},{id:'unavailable',ok:false}]);
  assert.equal(result.items.length,1);
});

test('general press feeds only include relevant entries',()=>{
  const feed = '<rss><channel><item><title>Neuer Laptop</title><pubDate>Sat, 14 Nov 2026 09:30:00 GMT</pubDate></item><item><title>Neue EU-Debatte</title><description>KI und Verbraucherschutz</description><pubDate>Sat, 14 Nov 2026 09:30:00 GMT</pubDate></item></channel></rss>';
  assert.deepEqual(parseFeed(feed,{...source,match:/\bKI\b/u,language:'de'}).map(({title,language})=>[title,language]),[['Neue EU-Debatte','de']]);
});

test('German editions, German originals and translated source links are distinguished',async()=>{
  const {germanSource} = await import('../app/radar-data.js');
  assert.equal(germanSource('https://support.claude.com/en/articles/12138966-release-notes').kind,'edition');
  assert.equal(germanSource('https://netzpolitik.org/test/').kind,'original');
  const original = 'https://x.ai/changelog/bot?q=1&sort=new';
  const translation = germanSource(original);
  assert.equal(translation.kind,'machine');
  assert.equal(new URL(translation.url).searchParams.get('u'),original);
  assert.equal(new URL(translation.url).searchParams.get('tl'),'de');
  assert.equal(germanSource('javascript:alert(1)'),null);
});

test('ISO-8859-1 feeds keep their umlauts',async()=>{
  const xml = '<?xml version="1.0" encoding="ISO-8859-1"?><rss><channel><item><title>Künstliche Intelligenz für Händler</title><pubDate>Sat, 14 Nov 2026 09:30:00 GMT</pubDate></item></channel></rss>';
  const latin1 = Uint8Array.from(xml,c=>c.charCodeAt(0));
  const result = await getFeeds([source],async()=>new Response(latin1,{headers:{'content-type':'application/rss+xml; charset=ISO-8859-1'}}));
  assert.equal(result.items[0].title,'Künstliche Intelligenz für Händler');
  const {decodeFeed} = await import('../server/feeds.js');
  assert.equal(decodeFeed(latin1,''),xml);
});

test('Feed-Anrisstexte werden für die deutsche Kurzfassung mitgenommen', async () => {
  const {parseFeed} = await import('../server/feeds.js');
  const [item] = parseFeed('<rss><item><title>New model launch</title><link>https://example.com/a</link><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Today we launch a faster model with a lower price for all developers.&lt;/p&gt;</description></item></rss>', {label:'Beispiel', provider:'Beispiel', url:'https://example.com'});
  assert.equal(item.text, 'Today we launch a faster model with a lower price for all developers.');
  const [gn] = parseFeed('<rss><item><title>Etwas - Medium</title><link>https://news.google.com/x</link><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate><description>Etwas Medium und noch mehr Text der lang genug ist für den Test hier</description></item></rss>', {label:'Google News · Test', provider:'Google', url:'https://news.google.com'});
  assert.equal(gn.text, undefined);
});

test('Websuche-Treffer werden geprüft und als deutsche Meldung übernommen', async () => {
  const {alsMeldung, webSuche} = await import('../server/websuche.js');
  assert.equal(alsMeldung({titel:'X', text:'zu kurz', url:'https://a.de/x'}), null);
  assert.equal(alsMeldung({titel:'Titel', text:'Ein ausreichend langer deutscher Text über eine neue Funktion.', url:'http://a.de/x'}), null);
  const m = alsMeldung({titel:'Neues Modell', text:'Ein ausreichend langer deutscher Text über eine neue Funktion.', url:'https://www.heise.de/x', datum:'2026-12-05', anbieter:'heise'});
  assert.equal(m.web, true); assert.equal(m.source, 'Websuche · heise.de'); assert.equal(m.summary_quelle, 'ki');
  process.env.ANTHROPIC_API_KEY = 'test';
  const antwort = JSON.stringify([{titel:'Neues Modell', text:'Ein ausreichend langer deutscher Text über eine neue Funktion.', url:'https://www.heise.de/x', datum:new Date().toISOString().slice(0,10), anbieter:'heise'}]);
  const post = async () => ({ok:true, json:async () => ({stop_reason:'end_turn', content:[{type:'text', text:antwort}]})});
  const feed = await webSuche({items:[], statuses:[]}, 'market', {post, vorherDaten:{}});
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal(feed.items.length, 1); assert.ok(feed.webChecked);
});

test('Wochenübersicht: Meldungen sammeln, Antwort prüfen, nur ohne frische Fassung neu schreiben', async () => {
  const {sammle, pruefe, wochenUebersicht, verlaufMit} = await import('../server/uebersicht.js');
  const jetzt = Date.parse('2026-12-07T10:00:00Z');
  const live = {items:[
    {title:'Neu A', title_de:'Neu A – Medium', summary_de:'Ein Text über A.', date:'2026-12-06', provider:'X', source:'Quelle'},
    {title:'Zu alt', summary_de:'Alt.', date:'2026-11-01', provider:'X', source:'Quelle'},
    {title:'Ohne Text', date:'2026-12-06', provider:'X', source:'Quelle'},
  ]};
  const liste = sammle(live, {items:[]}, jetzt);
  assert.ok(liste.some(i => i.titel === 'Neu A'));
  assert.ok(!liste.some(i => i.titel === 'Zu alt' || i.titel === 'Ohne Text'));
  assert.equal(pruefe({kacheln:[{thema:'Nur eine', punkte:['Ein ausreichend langer Punkt zum Test.']}]}, 9, jetzt), null);
  const gut = {satz:'Satz', fazit:'Fazit', kacheln:[1,2].map(n => ({icon:'⚡', thema:'Thema ' + n, punkte:['Ein ausreichend langer Punkt Nummer ' + n + '.']}))};
  assert.equal(pruefe(gut, 9, jetzt).kacheln.length, 2);
  const mitHeiss = pruefe({...gut, heiss:[{nr:1, typ:'Modell', warum:'Wichtig für den Shop.'},{nr:1, typ:'Modell', warum:'Doppelt'},{nr:99, warum:'Gibt es nicht'}]}, 9, jetzt, liste.map(i => ({...i, url:'https://example.com/a'})));
  assert.equal(mitHeiss.heiss.length, 1); assert.equal(mitHeiss.heiss[0].titel, liste[0].titel);
  const mitNeu = pruefe({...gut, kompass:{Agenten:40, Modelle:30, Regeln:10, Business:20, satz:'Agenten vorn.'}, neu:{begriffe:[{begriff:'MCP', erklaerung:'Ein offener Standard, mit dem KI-Agenten Werkzeuge nutzen.'},{begriff:'', erklaerung:'leer'}], modelle:[{nr:1, name:'Modell A', anbieter:'X', wofuer:'Schreibt schnell gute Texte.'}], linkedin:[{nr:1, titel:'Idee', hook:'Ich habe A getestet.'}]}}, 9, jetzt, liste.map(i => ({...i, url:'https://example.com/a'})));
  assert.equal(mitNeu.kompass.Agenten, 40); 
  const v = verlaufMit([{tag:'2026-12-06', Agenten:10, Modelle:40, Regeln:20, Business:30}, {tag:'2026-12-07', Agenten:1, Modelle:1, Regeln:1, Business:1}], mitNeu.kompass, jetzt);
  assert.equal(v.length, 2); assert.equal(v[1].Agenten, 40); assert.equal(mitNeu.neu.begriffe.length, 1); assert.equal(mitNeu.neu.modelle[0].quelle.url, 'https://example.com/a'); assert.equal(mitNeu.neu.linkedin.length, 1);
  process.env.ANTHROPIC_API_KEY = 'test';
  let aufrufe = 0;
  const post = async () => { aufrufe++; return {ok:true, json:async () => ({content:[{type:'text', text:JSON.stringify(gut)}]})}; };
  const frisch = await wochenUebersicht(live, {items:[]}, {post, jetzt, vorherDaten:{erstellt:new Date(jetzt - 3600e3).toISOString(), kacheln:[]}});
  assert.equal(aufrufe, 0); assert.equal(frisch.kacheln.length, 0);
  const alt = await wochenUebersicht(live, {items:[]}, {post, jetzt, vorherDaten:{erstellt:new Date(jetzt - 9 * 3600e3).toISOString(), kacheln:[]}});
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal(aufrufe, 1); assert.equal(alt.kacheln.length, 2); // veraltete Fassung wird neu geschrieben
});

test('Erklärungen: nur neue Meldungen und Modelle erklären, alte wiederverwenden, Antworten prüfen', async () => {
  const {erklaere, pruefeNews, pruefeModell, modellSchluessel} = await import('../server/erklaeren.js');
  assert.equal(pruefeNews({kurz:'x'}), null);
  assert.equal(pruefeModell({kurz:'Ein Modell.', was:'Kurz.'}), null);
  const jetzt = Date.parse('2026-12-07T10:00:00Z');
  const news = {kurz:'OpenAI senkt Preise.', worum:'OpenAI bringt ein kleines Modell, das halb so viel kostet wie das bisherige.', hintergrund:'Vorher gab es nur große Modelle.', wichtig:'Günstigere Chatbots.', fuerDich:['Shop-Chat günstiger testen.'], begriffe:[{begriff:'Token', erklaerung:'Ein Wortstück, nach dem abgerechnet wird.'}], quellen:[{titel:'OpenAI', url:'https://openai.com/x'}, {titel:'böse', url:'javascript:alert(1)'}]};
  const modell = {kurz:'Ein schnelles Modell.', was:'Ein kleines, schnelles Sprachmodell für Chatbots und Texte im Alltag.', staerken:['Schnell und günstig'], grenzen:['Weniger gründlich'], wofuer:['Produkttexte vorschreiben'], zugang:'API', vergleich:'Kleiner als GPT-6.', quellen:[]};
  assert.equal(pruefeNews(news).quellen.length, 1);
  process.env.ANTHROPIC_API_KEY = 'test';
  let aufrufe = 0;
  const post = async (url, opt) => { aufrufe++; const body = JSON.parse(opt.body); const istModell = body.messages[0].content.includes('Steckbrief'); return {ok:true, json:async () => ({stop_reason:'end_turn', content:[{type:'text', text:JSON.stringify(istModell ? modell : news)}]})}; };
  const digest = {heiss:[{titel:'A', url:'https://a.de/1', anbieter:'X', datum:'2026-12-07', text:'t'}, {titel:'B', url:'https://a.de/2', anbieter:'X', datum:'2026-12-07', text:'t'}], neu:{modelle:[{name:'GPT-6 mini', anbieter:'OpenAI', wofuer:'Chat'}]}};
  const vorherDaten = {news:{'https://a.de/1':{...news, erstellt:'2026-12-06T10:00:00Z'}, 'https://alt.de':{...news, erstellt:'2026-10-01T10:00:00Z'}}, modelle:{}};
  const e = await erklaere(digest, {post, jetzt, vorherDaten});
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal(aufrufe, 2); // nur B und das Modell
  assert.ok(e.news['https://a.de/2'] && e.news['https://a.de/1'] && !e.news['https://alt.de']);
  assert.equal(e.modelle[modellSchluessel('GPT-6 mini')].name, 'GPT-6 mini');
});

test('Extras: Kurz-Erklärung, Dossiers, Rangliste, Ausblick und Freitags-Paket prüfen und zwischenspeichern', async () => {
  const x = await import('../server/extras.js');
  const jetzt = Date.parse('2026-12-11T10:00:00Z'); // Freitag
  const liste = Array.from({length:9}, (_, i) => ({url:'https://n.de/' + i, datum:'2026-12-0' + (i % 9 + 1), anbieter:'X', titel:'Meldung ' + i, text:'Inhalt ' + i}));
  assert.equal(x.pruefeKurz({was:'zu kurz', fuerDich:'x'}), null);
  assert.equal(x.pruefeKurz({was:'OpenAI senkt die Preise für kleine Modelle deutlich.', warum:'Billiger.', fuerDich:'Shop-Chat wird günstiger.', relevanz:9, quelle:'quatsch'}).relevanz, 5);
  assert.equal(x.leseJSON('vorher {"a":"x\ny"} nachher').a, 'x y');
  process.env.ANTHROPIC_API_KEY = 'test';
  const antworten = [];
  const post = async (url, opt) => { const p = JSON.parse(opt.body).messages[0].content; antworten.push(p.slice(0, 40));
    const text = p.includes('Kurz-Erklärung') ? JSON.stringify(liste.slice(0, 9).map((m, i) => ({nr:i + 1, was:'Etwas ist passiert bei Meldung ' + i + '.', warum:'Darum.', fuerDich:'Für den Shop wichtig.', relevanz:3, quelle:'presse', bereich:'Shop', meinungen:['Ich finde das sinnvoll für Händler.', 'Erst testen, dann urteilen.', 'Ich bin skeptisch, was die Kosten angeht.']})))
      : p.includes('GESCHICHTEN') ? JSON.stringify({dossiers:[{id:'preise', titel:'Preiskampf', nrs:[1, 2, 3], stand:'Stand.', ausblick:'Weiter.'}, {titel:'Einzel', nrs:[4]}]})
      : p.includes('Rangliste') ? JSON.stringify({kategorien:['text', 'recherche', 'bild'].map(id => ({id, plaetze:[{name:'A'}, {name:'B'}]})), quellen:[{url:'https://lmarena.ai'}]})
      : p.includes('KOMMENDEN') ? JSON.stringify({termine:[{datum:'2026-12-20', titel:'Start X', art:'Start'}, {datum:'2026-11-01', titel:'Vorbei'}]})
      : JSON.stringify({posts:[{titel:'Post', text:'Hook\n\n' + 'Text '.repeat(40), flovo:'Flovo grinst'}]});
    return {ok:true, json:async () => ({stop_reason:'end_turn', content:[{type:'text', text}]})}; };
  const kurz = await x.kurzErklaerungen(liste, {post, jetzt, vorherDaten:{'https://n.de/0':{was:'alt', meinungen:['Eine alte Meinung zum Thema.'], am:'2026-12-10T00:00:00Z'}}});
  assert.equal(Object.keys(kurz).length, 9); assert.equal(kurz['https://n.de/0'].was, 'alt'); assert.equal(kurz['https://n.de/1'].meinungen.length, 3);
  const d = await x.themenDossiers(liste, {post, jetzt, vorherDaten:null});
  assert.equal(d.dossiers.length, 1); assert.equal(d.dossiers[0].zeitstrahl.length, 3);
  const r = await x.modellRangliste({post, jetzt, vorherDaten:{erstellt:'2026-12-01T00:00:00Z', kategorien:[{id:'text', plaetze:[{name:'B'}, {name:'A'}]}]}});
  assert.equal(r.kategorien[0].plaetze[0].vorher, 2);
  const ohneNeu = await x.modellRangliste({post, jetzt, vorherDaten:{erstellt:'2026-12-10T00:00:00Z', kategorien:[]}});
  assert.equal(ohneNeu.erstellt, '2026-12-10T00:00:00Z');
  const a = await x.ausblick({post, jetzt, vorherDaten:null});
  assert.equal(a.termine.length, 1);
  const f = await x.freitagsPaket({kacheln:[{punkte:['P']}], satz:'S'}, {post, jetzt, vorherDaten:null});
  assert.equal(f.posts.length, 1); assert.equal(f.woche, x.kalenderwoche(jetzt));
  const nochmal = await x.freitagsPaket({kacheln:[{punkte:['P']}]}, {post, jetzt, vorherDaten:f});
  assert.equal(nochmal, f);
  delete process.env.ANTHROPIC_API_KEY;
});

test('Marke „bei uns nutzbar?“ liest Feld de und Status',async()=>{
  const {nutzbarDE} = await import('../app/radar-data.js');
  assert.equal(nutzbarDE({type:'Agent',status:'Allgemein verfügbar · nicht im EWR'}),'nein');
  assert.equal(nutzbarDE({type:'Agent',status:'macOS · Pro außerhalb EWR · Business Premium weltweit'}),'teils');
  assert.equal(nutzbarDE({type:'Modell',status:'Weltweit · Gemini-App, Suche, API'}),'ja');
  assert.equal(nutzbarDE({type:'Produkt',status:'Laut Digital Trends ab 395 $ · Deutschland offen'}),'offen');
  assert.equal(nutzbarDE({type:'Produkt',status:'ChatGPT ab Plus'}),null);
  assert.equal(nutzbarDE({type:'Politik & Regulierung',status:'nicht im EWR'}),null);
  assert.equal(nutzbarDE({type:'Produkt',de:'ja',status:'nur USA'}),'ja');
});
test('Diese Woche ausprobieren: höchstens drei offen, abhaken mit Ergebnis',async()=>{
  const {PROBEN_MAX,probeMoeglich,offeneProben,probeDazu,probeFertig} = await import('../app/radar-data.js');
  assert.equal(probeMoeglich({fuerDich:'Mit fünf Artikeln testen.',relevanz:4}),true);
  assert.equal(probeMoeglich({fuerDich:'Kein Handlungsbedarf.',relevanz:4}),false);
  assert.equal(probeMoeglich(null),false);
  let l = [];
  for (const n of [1,2,3,4]) l = probeDazu(l,{url:'https://example.com/'+n,titel:'T'+n,tipp:'Tipp'});
  assert.equal(offeneProben(l).length,PROBEN_MAX);
  assert.equal(probeDazu(l.slice(0,1),l[0]).length,1);
  l = probeFertig(l,'https://example.com/1','  Ging schnell. ');
  assert.equal(offeneProben(l).length,2);
  assert.equal(l.find(p=>p.erledigt).ergebnis,'Ging schnell.');
  assert.equal(offeneProben(probeDazu(l,{url:'https://example.com/4',titel:'T4',tipp:'Tipp'})).length,3);
});
