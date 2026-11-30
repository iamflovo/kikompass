// Tests für den Artikelstamm-Check (läuft ohne Browser in einer kleinen Sandbox)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const src = await readFile(new URL('../app/artikel.js', import.meta.url), 'utf8');
const sandbox = {window:{}, document:{getElementById:() => null, dispatchEvent() {}}, localStorage:{getItem:() => null, setItem() {}}, CustomEvent:class {}};
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const K = sandbox.window.kompassArtikel;
const run = csv => K.analyse(K.parseCSV(csv));

test('EAN-Prüfziffer', () => {
  assert.equal(K.gtinValid('4006381333931'), true);
  assert.equal(K.gtinValid('4006381333932'), false);
  assert.equal(K.gtinValid('96385074'), true);
  assert.equal(K.gtinValid('abc'), false);
});

test('Preise in deutschen und englischen Schreibweisen', () => {
  assert.equal(K.parsePrice('3.499,00 €'), 3499);
  assert.equal(K.parsePrice('2.299'), 2299);
  assert.equal(K.parsePrice('89,90'), 89.9);
  assert.equal(K.parsePrice('1,299.50'), 1299.5);
  assert.equal(K.parsePrice('EUR 1299'), 1299);
  assert.equal(K.parsePrice(''), null);
});

test('Komma-CSV mit Anführungszeichen und Zeilenumbruch im Feld', () => {
  const r = run('SKU,Title,Brand,GTIN,Price,Stock\n"A-1","Rad ""Pro"", 28 Zoll",X,4006381333931,"1,299.00",3\nA-2,"Zeile\nzwei",X,,0,1');
  assert.equal(r.n, 2);
  assert.equal(r.items[0].v.titel, 'Rad "Pro", 28 Zoll');
  assert.equal(r.items[0].preis, 1299);
  assert.ok(r.items[1].fails.includes('gtin'));
  assert.ok(r.items[1].fails.includes('preis'));
});

test('Spalten werden nicht falsch zugeordnet', () => {
  const r = run('Hersteller-Artikelnummer;Bezeichnung;VK\n123;Helm;49');
  assert.equal(r.map.marke, undefined, 'Herstellernummer ist keine Marke');
  assert.equal(r.map.titel, 1);
});

test('Dubletten, Bestand 0 bei „auf Lager“ und E-Bike-Pflichtangaben', () => {
  const r = run('ArtNr;Bezeichnung;EAN;VK;Bestand;Verfügbarkeit;Warengruppe\nA;E-Bike Trekking X;4006381333931;2999;0;auf Lager;E-Bike\nA;E-Bike Trekking Y;4006381333931;2999;2;auf Lager;E-Bike');
  const [a, b] = r.items;
  assert.ok(a.ebike);
  assert.ok(a.fails.includes('dupId') && b.fails.includes('dupGtin'));
  assert.ok(a.fails.includes('stockOk'));
  assert.ok(!b.fails.includes('stockOk'));
  assert.ok(a.fails.includes('akku'));
  assert.equal(a.ready, false);
});

test('Zubehör wird nicht als Rad gewertet', () => {
  const r = run('ArtNr;Bezeichnung;Warengruppe;Gewicht\nH1;Fahrradhelm City;Zubehör;320 g\nS1;Fahrradschloss;Schlösser;1 kg');
  assert.equal(r.items[0].bike, false);
  assert.equal(r.items[1].bike, false);
});

test('Leerer oder kopfloser Export', () => {
  assert.equal(run('').n, 0);
  assert.equal(run('ArtNr;Bezeichnung').n, 0);
});

test('Exportvorlage wird vollständig erkannt', () => {
  const head = src.match(/const EXPORT_HEAD = '([^']+)'/)[1];
  const r = run(head + '\n' + head.split(';').map(() => 'x').join(';'));
  assert.equal(r.missingCols.length, 0, r.missingCols.join(", "));
});
