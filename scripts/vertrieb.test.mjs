// Tests für LinkedIn-Studio und llms.txt-Generator (ohne Browser)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

async function load(file, extra = {}) {
  const sandbox = {...extra, window:{}, document:{getElementById:() => null, dispatchEvent() {}, addEventListener() {}}, localStorage:{getItem:() => null, setItem() {}}, CustomEvent:class {}, Blob:globalThis.Blob};
  vm.createContext(sandbox);
  vm.runInContext(await readFile(new URL('../app/' + file, import.meta.url), 'utf8'), sandbox);
  return sandbox.window;
}
const {kompassLinkedIn:L} = await load('linkedin.js');
const {kompassLlms:T} = await load('llms.js');
const opt = (extra = {}) => ({format:'text', laenge:'mittel', hookStil:'auto', werte:{}, erlebnis:'', meinung:'', winkel:null, ...extra});
const fuelle = t => Object.fromEntries(t.fragen.map(([k]) => [k, 'Ein konkreter Fakt']));

test('Jedes Thema ist vollständig, in Ich-Form und hat gültige Säule und Winkel', () => {
  const saeulen = new Set(L.SAEULEN.map(s => s[0]));
  const ids = new Set();
  for (const t of [...L.THEMEN, ...L.ANLAESSE]) {
    assert.ok(saeulen.has(t.s), t.id + ': Säule');
    assert.ok(!ids.has(t.id), 'doppelte id ' + t.id); ids.add(t.id);
    for (const w of [t.w, ...t.alt]) assert.ok(L.WINKEL[w], `${t.id}: Winkel ${w}`);
    for (const k of ['titel', 'idee', 'hook', 'frage']) assert.ok(t[k], `${t.id}: ${k}`);
    assert.ok(t.hook.length <= 140, `${t.id}: Hook zu lang (${t.hook.length})`);
    assert.ok(t.frage.endsWith('?'), `${t.id}: Schlussfrage`);
    assert.ok(t.fragen.length && t.punkte.length && t.tags.length >= 3, t.id);
    const keys = new Set(t.fragen.map(f => f[0]));
    for (const p of t.punkte) for (const m of p.match(/\{(\w+)\}/g) || []) assert.ok(keys.has(m.slice(1, -1)), `${t.id}: ${m} ohne Frage`);
  }
  assert.ok(L.THEMEN.length >= 60, 'mindestens 60 Themen');
  for (let m = 1; m <= 12; m++) assert.ok(L.ANLAESSE.filter(a => a.m === m).length >= 2, 'Anlässe im Monat ' + m);
});

test('Sofort-Entwürfe bestehen den Post-Check, wenn alle Fragen beantwortet sind', () => {
  for (const t of [...L.THEMEN, ...L.ANLAESSE]) for (const winkel of [t.w, ...t.alt]) {
    const post = L.entwurf(t, opt({werte:fuelle(t), winkel}));
    const fails = L.pruefen(post).filter(c => !c.ok).map(c => c.label);
    assert.equal(fails.length, 0, `${t.id}/${winkel}: ${fails.join(', ')}`);
  }
});

test('Ohne Antworten entsteht trotzdem ein Entwurf ohne Platzhalter, lang mit Platzhaltern', () => {
  const t = L.THEMEN[0];
  assert.doesNotMatch(L.entwurf(t, opt()), /\[/);
  assert.match(L.entwurf(t, opt({laenge:'lang'})), /\[/);
});

test('Themen aus Radar-Meldungen sind vollständig und bestehen den Check', () => {
  const lang = {title:'Ein sehr langer Titel einer Meldung über KI-Agenten im Handel, der deutlich mehr als hundert Zeichen hat und gekürzt werden muss', summary:'Erster Satz der Meldung. Zweiter Satz.', url:'https://example.org/a', date:'2026-11-30', type:'Vertrieb', provider:'Beispiel'};
  const t = L.themaAusMeldung(lang);
  assert.ok(t.hook.length <= 140, 'Hook ' + t.hook.length);
  assert.equal(t.meldung.url, lang.url);
  const fails = L.pruefen(L.entwurf(t, opt({werte:fuelle(t)}))).filter(c => !c.ok).map(c => c.label);
  assert.equal(fails.length, 0, fails.join(', '));
  assert.match(L.promptFuer(t, opt()), /Quelle für den ersten Kommentar: https:\/\/example\.org\/a/);
});

test('Prompt nutzt Profil, Stil und Format', () => {
  const t = L.THEMEN[0];
  const profil = {...L.PROFIL_DEFAULT, rolle:'Testrolle im Handel', beispiele:'Mein Beispielpost mit kurzen Sätzen.', tabu:'Hebel'};
  const p = L.promptFuer(t, opt({format:'bild'}), profil, 'direkt');
  for (const s of ['Testrolle im Handel', 'Ich-Form', 'Mein Beispielpost', 'Hebel', '---EXTRA---', 'Bild-Prompt']) assert.ok(p.includes(s), s);
  assert.doesNotMatch(L.promptFuer(t, opt(), profil, 'direkt'), /---EXTRA---/);
  assert.match(L.promptFuer(t, opt({format:'umfrage'}), profil, 'chat'), /Umfrage/);
  assert.match(L.ideenPrompt(profil), /JSON-Array/);
});

test('Zusatztexte je Format: ohne Bild keiner', () => {
  const t = L.THEMEN[0];
  assert.equal(L.bildTeil(t, opt()), '');
  assert.match(L.bildTeil(t, opt({format:'bild'})), /Alt-Text/);
  assert.match(L.bildTeil(t, opt({format:'karussell'})), /Folie 1/);
  assert.match(L.bildTeil(t, opt({format:'umfrage'})), /Umfrage-Frage/);
});

test('Post-Check erkennt Floskeln, fehlende Ich-Form und eigene Tabu-Wörter', () => {
  const post = 'In der heutigen Zeit ist alles ein Gamechanger.\n\nDas Team hat viel erreicht.\n\n#a #b #c';
  const miss = new Set(L.pruefen(post, {...L.PROFIL_DEFAULT, tabu:'erreicht'}).filter(c => !c.ok).map(c => c.label));
  for (const l of ['Hook ohne Floskel', 'Keine Floskeln', 'Persönliche Ich-Perspektive', 'Endet mit Frage oder Einladung']) assert.ok(miss.has(l), l);
  assert.equal(L.profilStaerke(L.PROFIL_DEFAULT) < 60, true);
});

test('llms.txt aus dem Beispiel ist gültig bis auf die Beispielwerte', () => {
  const text = T.generate(T.BEISPIEL);
  assert.match(text, /^# Radhaus Beispiel\n\n> /);
  const v = T.validate(text, T.BEISPIEL.url);
  const fails = v.checks.filter(c => !c.ok).map(c => c.label);
  assert.equal(fails.length, 1, fails.join(', '));
  assert.ok(v.links >= 10);
});

test('llms.txt-Prüfung erkennt typische Fehler', () => {
  const v = T.validate('Titel ohne Raute\n- [Shop](/shop?utm_source=x)', 'https://www.beispiel.de');
  const miss = new Set(v.checks.filter(c => !c.ok).map(c => c.label));
  for (const l of ['Titel als H1 (# Name)', 'Alle Links mit https://', 'Keine Tracking-Parameter']) assert.ok(miss.has(l), l);
});

// ---------- Claude-Skills ----------
test('Skill-Katalog: eindeutige Namen, vollständige Einträge, Aufruf passt zum Namen', async () => {
  const K = (await load('skills.js')).kompassSkills;
  assert.ok(K.SKILLS.length >= 40);
  const ids = new Set();
  for (const s of K.SKILLS) {
    assert.ok(!ids.has(s.id), 'doppelt: ' + s.id); ids.add(s.id);
    assert.match(s.id, /^[a-z0-9-]+$/);
    assert.ok(K.QUELLEN[s.q], 'Quelle fehlt: ' + s.id);
    for (const f of ['titel', 'was', 'nutzen']) assert.ok(s[f].length > 10, f + ' fehlt: ' + s.id);
    assert.ok(s.beispiel.startsWith('/' + s.id), 'Aufruf passt nicht: ' + s.id);
    assert.ok(s.pop >= 1 && s.pop <= 5);
  }
  assert.equal(K.auswahl('top', '').length, 12);
  assert.ok(K.auswahl('alle', 'excel').some(s => s.id === 'xlsx'));
  assert.ok(K.auswahl('fuer', '').every(s => s.fuer));
});

test('Skill-Baukasten erzeugt gültige SKILL.md', async () => {
  const K = (await load('skills.js')).kompassSkills;
  for (const v of K.VORLAGEN) {
    const r = K.skillMd(v, 'Mein Skill!', 'Immer auf Probefahrt hinweisen');
    assert.equal(r.name, 'mein-skill');
    assert.match(r.md, /^---\nname: mein-skill\ndescription: .{40,}\n---\n\n# /);
    assert.match(r.md, /Probefahrt/);
    assert.doesNotMatch(r.md, /undefined|\[object/);
  }
});

// ---------- LinkedIn-Prompts ----------
test('LinkedIn-Prompts: Muster „Erstelle mir … zum Thema …“, viele Themen, alle Bausteine', async () => {
  const w = await load('linkedin.js');
  const sandbox = {window:w, document:{getElementById:() => null, dispatchEvent() {}, addEventListener() {}, querySelector:() => null}, localStorage:{getItem:() => null, setItem() {}}, CustomEvent:class {}, location:{hash:''}, addEventListener() {}, matchMedia:() => ({matches:false})};
  vm.createContext(sandbox);
  vm.runInContext(await readFile(new URL('../app/prompts.js', import.meta.url), 'utf8'), sandbox);
  const P = w.kompassPrompts;
  const themen = P.bibliothek();
  assert.ok(themen.length >= 200, 'nur ' + themen.length + ' Themen');
  assert.equal(new Set(themen.map(t => t.id)).size, themen.length, 'doppelte Themen');
  const t = {id:'x', kats:['news'], xy:'KI-Agenten kaufen jetzt ein', kontext:'Kurzinfo.', quelle:{name:'Quelle', datum:'2026-11-30', url:'https://example.org/a'}};
  assert.equal(P.promptText(t, {kurzprompt:true}), 'Erstelle mir einen LinkedIn-Post zum Thema: KI-Agenten kaufen jetzt ein');
  const voll = P.promptText(t, {}, {rolle:'Vertrieb', ton:'nahbar', anrede:'du'});
  assert.match(voll, /^Erstelle mir einen LinkedIn-Post zum Thema: KI-Agenten/);
  assert.match(voll, /Ich-Form/);
  assert.match(voll, /ersten Kommentar mit der Quelle/);
  // Jede Kombination aus Format und Aufbau ergibt einen sauberen Prompt
  for (const f of Object.keys(P.FORMATE)) for (const a of Object.keys(P.FORMELN)) {
    const x = P.promptText(t, {format:f, formel:a, varianten:true, interview:true, erlebnis:'Kunde fragte', meinung:'Wichtig'}, {});
    assert.match(x, /zum Thema: KI-Agenten/);
    assert.doesNotMatch(x, /undefined|\[object/);
  }
  for (const r of Object.values(P.REZEPTE)) for (const [k, v] of Object.entries(r.o)) assert.ok(k in P.OPT_DEFAULT, 'unbekannter Baustein ' + k);
  const k = P.kette(t, {}, {});
  assert.equal(k.length, 5);
  assert.match(P.wochenplan([t, t], {}, {}), /^Erstelle mir einen LinkedIn-Wochenplan mit 2 Posts/);
});

test('LinkedIn-Empfehlungen: vollständig, gültige Bausteine, Abwechslung', async () => {
  const w = await load('linkedin.js');
  const sandbox = {window:w, document:{getElementById:() => null, dispatchEvent() {}, addEventListener() {}, querySelector:() => null}, localStorage:{getItem:() => null, setItem() {}}, CustomEvent:class {}, location:{hash:''}, addEventListener() {}, matchMedia:() => ({matches:false})};
  vm.createContext(sandbox);
  vm.runInContext(await readFile(new URL('../app/prompts.js', import.meta.url), 'utf8'), sandbox);
  const P = w.kompassPrompts;
  const ids = new Set();
  for (const e of P.EMPFEHLUNGEN) {
    assert.ok(!ids.has(e.id), 'doppelt ' + e.id); ids.add(e.id);
    assert.ok(e.xy && e.warum.length > 40 && e.kontext.length > 60, 'unvollständig ' + e.id);
    assert.ok(P.KATS.some(([k]) => k === e.kat), 'Kategorie ' + e.kat);
    assert.ok(e.o.format in P.FORMATE && e.o.formel in P.FORMELN && e.o.ziel in P.ZIELE && e.o.hook in P.HOOKS && e.o.cta in P.CTAS, 'Bausteine ' + e.id);
    assert.ok(e.monate.every(m => m >= 1 && m <= 12));
  }
  const r = P.empfehlungen(P.alleThemen());
  assert.ok(r.length >= 6, 'zu wenige Empfehlungen');
  const proKat = {};
  for (const x of r) { const k = x.t.empf?.kat || 'news'; proKat[k] = (proKat[k] || 0) + 1; assert.ok(x.gruende.length); }
  assert.ok(Object.values(proKat).every(n => n <= 3));
  assert.match(P.promptText(r[0].t, r[0].o, {}), /zum Thema: /);
});

test('LinkedIn: Schwerpunkte, Daily und kritischer Modus', async () => {
  const w = await load('linkedin.js');
  const sandbox = {window:w, document:{getElementById:() => null, dispatchEvent() {}, addEventListener() {}, querySelector:() => null}, localStorage:{getItem:() => null, setItem() {}}, CustomEvent:class {}, location:{hash:''}, addEventListener() {}, matchMedia:() => ({matches:false})};
  vm.createContext(sandbox);
  vm.runInContext(await readFile(new URL('../app/prompts.js', import.meta.url), 'utf8'), sandbox);
  const P = w.kompassPrompts;
  // Eigenes Ergebnis füllt nur den ersten Platzhalter, $-Zeichen bleiben erhalten
  assert.equal(P.setzeErgebnis('A [Platzhalter: x] B [Platzhalter]', ' $& 5 $ '), 'A $& 5 $ B [Platzhalter]');
  // KI + Vertrieb zusammen zählt mehr als nur KI
  const beide = P.passung('KI-Agent übernimmt Kundenberatung im Vertrieb'), nurKi = P.passung('Neues KI-Modell vorgestellt');
  assert.ok(beide.score > nurKi.score);
  assert.ok(beide.ids.includes('ki') && beide.ids.includes('vertrieb'));
  assert.equal(P.passung('Neues KI-Modell vorgestellt', ['vertrieb']).ids.length, 0);
  // Daily aus News und Updates
  const heute = new Date().toISOString().slice(0, 10);
  const themen = [
    {id:'a', art:'news', datum:heute, xy:'KI-Assistent im Vertrieb: Händler testen Agenten', kontext:'', kats:['news']},
    {id:'b', art:'news', datum:heute, xy:'Wetter morgen', kontext:'', kats:['news']},
    {id:'c', art:'news', datum:heute, update:true, xy:'Neues Claude-Update', kontext:'', kats:['news']},
  ];
  const d = P.daily(themen);
  assert.deepEqual(d.news.map(x => x.t.id), ['a']);
  assert.deepEqual(d.updates.map(x => x.t.id), ['c']);
  assert.match(P.dailyPrompt(d, {rolle:'Vertrieb'}), /wichtigsten[\s\S]*LinkedIn-Post/);
  // Kritisch hinterfragen: eigene Aufbauten, Rezepte und Fairness-Regeln
  for (const f of ['kritisch', 'heikel', 'advocatus']) assert.ok(P.FORMELN[f]);
  assert.ok(P.REZEPTE.kritisch && P.REZEPTE.heikel);
  const t = {xy:'OpenAI verklagt Apple', kontext:'', heikel:true};
  const x = P.promptText(t, P.REZEPTE.kritisch.o, {});
  assert.match(x, /Kritisch hinterfragen ist ausdrücklich erwünscht/);
  assert.match(x, /Kritik an der Sache, nie an Personen/);
  assert.doesNotMatch(P.promptText({xy:'Mein Morgen-Prompt', kontext:''}, {}, {}), /ausdrücklich erwünscht/);
  assert.match(P.kette(t, {}, {})[0][1], /kritisch hinterfragen/);
});

test('Bilder-Check liest Listen, Tabellen und XML-Feeds', async () => {
  const {kompassBildcheck:B} = await load('bildcheck.js', {URL});
  const gleich = (text, soll) => assert.deepEqual(JSON.parse(JSON.stringify(B.lies(text).bilder)), soll);
  gleich('A1; https://shop.de/a.jpg\nA2\thttps://shop.de/b.png', [{nr:'A1', url:'https://shop.de/a.jpg'}, {nr:'A2', url:'https://shop.de/b.png'}]);
  gleich('id,link,image_link,title\n7,https://shop.de/rad,"https://shop.de/c_w,600.jpg","Rad, blau"', [{nr:'7', url:'https://shop.de/c_w,600.jpg'}]);
  gleich('A3;https://shop.de/rad-3;https://shop.de/d.webp?v=2', [{nr:'A3', url:'https://shop.de/d.webp?v=2'}]);
  gleich('<item><g:id>9</g:id><g:image_link><![CDATA[https://shop.de/e.jpg?a=1&b=2]]></g:image_link></item>', [{nr:'9', url:'https://shop.de/e.jpg?a=1&b=2'}]);
  const ohne = B.lies('id;image_link\n5;\n6;javascript:alert(1)');
  assert.equal(ohne.bilder.length, 0); assert.equal(ohne.fehlt.length, 2);
});

test('Bilder-Check bewertet nach den Google-Grenzen und exportiert sicher', async () => {
  const {kompassBildcheck:B} = await load('bildcheck.js', {URL});
  assert.deepEqual([[499, 900], [900, 499], [500, 500], [1499, 2000], [1500, 1500], [9000, 9000], [0, 0]].map(([b, h]) => B.bewerte(b, h).stufe), ['rot', 'rot', 'gelb', 'gelb', 'gruen', 'rot', 'fehler']);
  assert.match(B.alsCsv([{nr:'=1+1', stufe:'rot', b:1, h:1, text:'x', url:'https://a.de'}]), /"'=1\+1";"Ersetzen"/);
});
