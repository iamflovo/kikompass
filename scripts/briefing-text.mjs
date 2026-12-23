// Schreibt den Vorlesetext des Briefings (dist/site/briefing.txt) für die Sprachdatei.
// Gleicher Inhalt wie „▶︎ Anhören“ in der App: Kompass, Satz, Themen, Heiß gerade, Termine, Fazit.
import {readFile, writeFile} from 'node:fs/promises';
const site = new URL('../dist/site/', import.meta.url);
const lies = async n => { try { return JSON.parse(await readFile(new URL(n, site), 'utf8')); } catch { return null; } };
const d = await lies('radar-digest.json'), a = await lies('radar-ausblick.json');
if (!d?.kacheln?.length) { console.log('Kein Briefing, keine Sprachdatei'); process.exit(0); }
const NAMEN = {Agenten:'Agenten', Modelle:'Modelle und Chips', Regeln:'Regeln, Recht und Sicherheit', Business:'Business und Handel'};
const datum = x => new Intl.DateTimeFormat('de-DE', {weekday:'long', day:'numeric', month:'long', timeZone:'Europe/Berlin'}).format(new Date(x));
// Absätze durch Leerzeilen: dort macht die Stimme eine längere Pause. Überleitungen statt Ein-Wort-Sätze, das klingt gesprochen.
const absaetze = [];
const absatz = (...saetze) => { const s = saetze.map(x => String(x || '').trim()).filter(Boolean); if (s.length) absaetze.push(s); };
const punkt = s => /[.!?]$/.test(s) ? s : s + '.';
const thema = k => k.thema.replace(/\s*&\s*/g, ' und ').trim();
absatz('Hallo Flovo, hier ist dein KI-Briefing vom ' + datum(d.erstellt) + '.');
if (d.kompass) {
  const fuehrt = Object.keys(NAMEN).sort((x, y) => (d.kompass[y] || 0) - (d.kompass[x] || 0))[0];
  absatz('Der Kompass zeigt diese Woche auf ' + NAMEN[fuehrt] + '.', d.kompass.satz);
}
absatz(d.satz);
const UEBER = ['Los geht es mit dem Thema %.', 'Weiter geht es mit dem Thema %.', 'Das nächste Thema heißt %.', 'Dann zum Thema %.', 'Auch wichtig ist das Thema %.', 'Und noch kurz zum Thema %.'];
d.kacheln.forEach((k, i) => absatz(UEBER[Math.min(i, UEBER.length - 1)].replace('%', thema(k)), ...k.punkte.map(punkt)));
if (d.heiss?.length) {
  absatz('Und das ist gerade besonders heiß.');
  const ZAHL = ['Erstens', 'Zweitens', 'Drittens', 'Viertens'];
  d.heiss.slice(0, 4).forEach((h, i) => absatz(ZAHL[i] + ': ' + punkt(h.titel), h.warum && punkt(h.warum)));
}
const heute = new Date().toISOString().slice(0, 10);
const termine = (a?.termine || []).filter(x => x.datum >= heute.slice(0, x.datum.length)).slice(0, 2);
if (termine.length) absatz('Und was kommt als Nächstes?', ...termine.map(x => (x.datum.length === 7
  ? 'Im ' + new Intl.DateTimeFormat('de-DE', {month:'long'}).format(new Date(x.datum + '-01'))
  : 'Am ' + new Intl.DateTimeFormat('de-DE', {day:'numeric', month:'long'}).format(new Date(x.datum))) + ': ' + punkt(x.titel.replace(/:\s+/g, ', '))));
if (d.fazit) absatz('Was heißt das alles für dich?', d.fazit);
absatz('Das war dein Briefing. Bis morgen!');
// Links raus; Zahlen und Kürzel schreibt scripts/sprechtext.py für die natürliche Stimme aus
const sprech = absaetze.map(s => s.map(x => x.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim()).join('\n')).join('\n\n');
await writeFile(new URL('briefing.txt', site), sprech);
await writeFile(new URL('radar-briefing.json', site), JSON.stringify({erstellt:d.erstellt, saetze:absaetze.flat().length}));
console.log('Vorlesetext: ' + sprech.length + ' Zeichen');
