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
  const feed = await webSuche({items:[], statuses:[]}, 'market', {post});
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal(feed.items.length, 1); assert.ok(feed.webChecked);
});
