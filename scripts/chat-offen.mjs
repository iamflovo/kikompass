// Für die tägliche KIRA-Aufgabe im Chat: zeigt, was aufbereitet werden muss.
// Aufruf: node scripts/chat-offen.mjs <ordner mit radar-*.json aus dem Zweig „daten“>
// Ausgabe (JSON): meldungen (Liste wie fürs Briefing, Nr = Position), ohneKurz (Nr ohne Kurz-Erklärung/Meinungen),
// heissOhneErklaerung, modelleOhneSteckbrief, alter des Briefings und weiterer Dateien.
import {readFile} from 'node:fs/promises';
import {sammle} from '../server/uebersicht.js';
import {modellSchluessel} from '../server/erklaeren.js';
const ordner = process.argv[2] || '/tmp/daten';
const lies = async n => { try { return JSON.parse(await readFile(ordner + '/' + n, 'utf8')); } catch { return null; } };
const chat = async n => { try { return JSON.parse(await readFile(new URL('../chat/' + n, import.meta.url), 'utf8')); } catch { return null; } };
const [live, market, kurz, digest, erkl, dossiers, rang, ausblick, posts] = await Promise.all(['radar-live.json', 'radar-market.json', 'radar-kurz.json', 'radar-digest.json', 'radar-erklaert.json', 'radar-dossiers.json', 'radar-rangliste.json', 'radar-ausblick.json', 'radar-wochenposts.json'].map(lies));
const ck = await chat('kurz.json') || {}, ce = await chat('erklaert.json') || {};
const liste = sammle(live, market);
const hatKurz = url => (kurz?.[url]?.meinungen?.length) || ck[url];
const stunden = x => x?.erstellt ? Math.round((Date.now() - new Date(x.erstellt)) / 36e5) : null;
console.log(JSON.stringify({
  meldungen:liste.map((m, i) => ({nr:i + 1, ...m})),
  ohneKurz:liste.map((m, i) => hatKurz(m.url) ? null : i + 1).filter(Boolean),
  heissOhneErklaerung:(digest?.heiss || []).filter(h => !erkl?.news?.[h.url] && !ce.news?.[h.url]),
  modelleOhneSteckbrief:(digest?.neu?.modelle || []).filter(m => !erkl?.modelle?.[modellSchluessel(m.name)] && !ce.modelle?.[modellSchluessel(m.name)]),
  alterStunden:{briefing:stunden(digest), dossiers:stunden(dossiers), rangliste:stunden(rang), ausblick:stunden(ausblick), wochenposts:stunden(posts)},
  kompassVerlauf:digest?.kompass?.verlauf || [],
}, null, 1));
