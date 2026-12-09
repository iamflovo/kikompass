// Prüft die im Chat geschriebenen Dateien in chat/ mit denselben Regeln wie die automatische Aufbereitung.
// Aufruf: node scripts/chat-pruefen.mjs  → Fehler werden gelistet, Exit-Code 1 bei Problemen.
import {readFile} from 'node:fs/promises';
import {pruefeKurz, pruefeRangliste, pruefeAusblick, pruefePosts} from '../server/extras.js';
import {pruefeNews, pruefeModell} from '../server/erklaeren.js';
const lies = async n => { try { return JSON.parse(await readFile(new URL('../chat/' + n, import.meta.url), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return undefined; throw new Error(n + ': kein gültiges JSON (' + e.message + ')'); } };
const fehler = [];
const kurz = await lies('kurz.json');
for (const [url, k] of Object.entries(kurz || {})) if (!pruefeKurz(k) || !k.am) fehler.push('kurz.json: ungültig ' + url);
const e = await lies('erklaert.json');
for (const [url, n] of Object.entries(e?.news || {})) if (!pruefeNews(n) || !n.erstellt) fehler.push('erklaert.json news: ungültig ' + url);
for (const [s, m] of Object.entries(e?.modelle || {})) if (!pruefeModell(m) || !m.erstellt) fehler.push('erklaert.json modelle: ungültig ' + s);
const d = await lies('digest.json');
if (d !== undefined) {
  if (!d.erstellt || !d.kacheln?.length || !d.satz) fehler.push('digest.json: erstellt, satz und kacheln nötig');
  for (const k of d.kacheln || []) if (!k.icon || !k.thema || !k.punkte?.length) fehler.push('digest.json: Kachel unvollständig');
  if (d.kompass && ['Agenten', 'Modelle', 'Regeln', 'Business'].some(a => typeof d.kompass[a] !== 'number')) fehler.push('digest.json: kompass braucht Zahlen für Agenten, Modelle, Regeln, Business');
  for (const h of d.heiss || []) if (!h.url || !h.titel) fehler.push('digest.json: heiss braucht titel und url');
}
const ds = await lies('dossiers.json');
if (ds !== undefined && (!ds.erstellt || !ds.dossiers?.every(x => x.id && x.titel && x.stand && x.zeitstrahl?.length >= 2))) fehler.push('dossiers.json: erstellt und Dossiers mit id, titel, stand, zeitstrahl (≥2) nötig');
const r = await lies('rangliste.json');
if (r !== undefined && (!r.erstellt || !pruefeRangliste(r))) fehler.push('rangliste.json: ungültig');
const a = await lies('ausblick.json');
if (a !== undefined && (!a.erstellt || !pruefeAusblick(a))) fehler.push('ausblick.json: ungültig oder keine künftigen Termine');
const p = await lies('wochenposts.json');
if (p !== undefined && (!p.erstellt || !p.woche || !pruefePosts(p))) fehler.push('wochenposts.json: ungültig');
console.log(fehler.length ? fehler.join('\n') : 'chat/ ist gültig');
process.exit(fehler.length ? 1 : 0);
