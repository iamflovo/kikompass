// Tests für LinkedIn-Studio und llms.txt-Generator (ohne Browser)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

async function load(file) {
  const sandbox = {window:{}, document:{getElementById:() => null, dispatchEvent() {}, addEventListener() {}}, localStorage:{getItem:() => null, setItem() {}}, CustomEvent:class {}, Blob:globalThis.Blob};
  vm.createContext(sandbox);
  vm.runInContext(await readFile(new URL('../app/' + file, import.meta.url), 'utf8'), sandbox);
  return sandbox.window;
}
const {kompassLinkedIn:L} = await load('linkedin.js');
const {kompassLlms:T} = await load('llms.js');
const opt = (extra = {}) => ({format:'text', laenge:'mittel', ton:'sachlich', anrede:'sie', absender:'firma', emojis:false, cta:'info', zg:'arbeitgeber', regionTag:'', notizen:'', werte:{}, ...extra});

test('Jedes Thema ist vollständig und hat eine gültige Kategorie', () => {
  const kats = new Set(L.KATEGORIEN.map(k => k[0]));
  const ids = new Set();
  for (const t of L.THEMEN) {
    assert.ok(kats.has(t.kat), t.id);
    assert.ok(!ids.has(t.id), 'doppelte id ' + t.id); ids.add(t.id);
    for (const k of ['titel', 'idee', 'hook', 'bild', 'cta', 'ziel', 'zg']) assert.ok(t[k], `${t.id}: ${k}`);
    assert.ok(t.felder.length && t.punkte.length && t.tags.length >= 3, t.id);
  }
});

test('Entwürfe bestehen den Post-Check, wenn alle Felder gefüllt sind', () => {
  for (const t of L.THEMEN) {
    const werte = Object.fromEntries(t.felder.map(([k]) => [k, 'Ein konkreter Fakt']));
    const o = opt({cta:t.cta, werte});
    const post = L.entwurf(t, o);
    const fails = L.pruefen(post, o).filter(c => !c.ok).map(c => c.label);
    assert.equal(fails.length, 0, `${t.id}: ${fails.join(', ')}`);
  }
});

test('Mit Bild und Karussell entstehen Zusatztexte, ohne Bild nicht', () => {
  const t = L.THEMEN[0];
  assert.equal(L.bildTeil(t, opt({format:'text'})), '');
  assert.match(L.bildTeil(t, opt({format:'bild'})), /Alt-Text/);
  assert.match(L.bildTeil(t, opt({format:'karussell'})), /Folie 1/);
  assert.match(L.promptFuer(t, opt({format:'bild'})), /Bild-Prompt/);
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
