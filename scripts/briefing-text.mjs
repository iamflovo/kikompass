// Schreibt den Vorlesetext des Briefings (dist/site/briefing.txt) für die Sprachdatei.
// Gleicher Inhalt wie „▶︎ Anhören“ in der App: Kompass, Satz, Themen, Heiß gerade, Termine, Fazit.
import {readFile, writeFile} from 'node:fs/promises';
const site = new URL('../dist/site/', import.meta.url);
const lies = async n => { try { return JSON.parse(await readFile(new URL(n, site), 'utf8')); } catch { return null; } };
const d = await lies('radar-digest.json'), a = await lies('radar-ausblick.json');
if (!d?.kacheln?.length) { console.log('Kein Briefing, keine Sprachdatei'); process.exit(0); }
const NAMEN = {Agenten:'Agenten', Modelle:'Modelle und Chips', Regeln:'Regeln, Recht und Sicherheit', Business:'Business und Handel'};
const datum = x => new Intl.DateTimeFormat('de-DE', {weekday:'long', day:'numeric', month:'long', timeZone:'Europe/Berlin'}).format(new Date(x));
const t = ['Dein KI-Briefing vom ' + datum(d.erstellt) + '.'];
if (d.kompass) { const fuehrt = Object.keys(NAMEN).sort((x, y) => (d.kompass[y] || 0) - (d.kompass[x] || 0))[0]; t.push('Der Kompass zeigt diese Woche auf ' + NAMEN[fuehrt] + '. ' + (d.kompass.satz || '')); }
if (d.satz) t.push(d.satz);
for (const k of d.kacheln) { t.push(k.thema.replace(/&/g, ' und ') + '.'); t.push(...k.punkte); }
if (d.heiss?.length) { t.push('Heiß gerade.'); t.push(...d.heiss.slice(0, 4).map(h => h.titel + '. ' + (h.warum || ''))); }
const heute = new Date().toISOString().slice(0, 10);
const termine = (a?.termine || []).filter(x => x.datum >= heute.slice(0, x.datum.length)).slice(0, 2);
if (termine.length) { t.push('Was als Nächstes kommt.'); for (const x of termine) t.push((x.datum.length === 7 ? new Intl.DateTimeFormat('de-DE', {month:'long'}).format(new Date(x.datum + '-01')) : new Intl.DateTimeFormat('de-DE', {day:'numeric', month:'long'}).format(new Date(x.datum))) + ': ' + x.titel + '.'); }
if (d.fazit) t.push('Für dich: ' + d.fazit);
t.push('Das war dein Briefing. Bis morgen!');
// Für die Stimme: Links raus, Abkürzungen aussprechbar machen
const sprech = t.map(s => String(s).replace(/https?:\/\/\S+/g, '').replace(/\bKI\b/g, 'Ka I').replace(/\bz\. ?B\./g, 'zum Beispiel').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
await writeFile(new URL('briefing.txt', site), sprech);
await writeFile(new URL('radar-briefing.json', site), JSON.stringify({erstellt:d.erstellt, saetze:t.length}));
console.log('Vorlesetext: ' + sprech.length + ' Zeichen');
