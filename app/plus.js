// Kompass Plus: globale Suche, Werkzeugkasten (gemerkte Prompts), „Neu seit deinem letzten Besuch“
// und der KI-Fahrplan (Reifegrad je Arbeitsfeld). Alles bleibt im Browser, nichts verlässt das Gerät.
(() => {
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const session = {
  get(key) { try { const v = sessionStorage.getItem(key); return v == null ? null : JSON.parse(v); } catch { return null; } },
  set(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {} },
};
const go = page => document.querySelector(`.tabs [data-tab="${page}"]`)?.click();
const notify = () => document.dispatchEvent(new CustomEvent('kompass:labs'));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const fmtDate = iso => { try { return new Date(iso).toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit', year:'numeric'}); } catch { return iso; } };
const radar = () => window.kompassRadar || {items:[]};
const begriffList = () => window.kompassBegriffe?.list || [];
const toolList = () => typeof tools !== 'undefined' ? tools : [];
const modelList = () => typeof modelData !== 'undefined' ? modelData : [];

async function copy(text, button, source) {
  const label = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = 'Kopiert ✓'; }
  catch {
    if (source) { const r = document.createRange(); r.selectNodeContents(source); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    button.textContent = 'Markiert – jetzt kopieren';
  }
  button.classList.add('done');
  setTimeout(() => { button.textContent = label; button.classList.remove('done'); }, 2200);
}

// =====================================================================
// 1) Neu seit deinem letzten Besuch
// =====================================================================
// Beim ersten Besuch ist nichts „neu“. Danach gilt als neu, was beim letzten Besuch noch nicht da war.
// Die Liste bleibt für die laufende Sitzung stehen, damit ein Neuladen die Markierungen nicht löscht.
const SEEN = 'kompass-gesehen', SESS = 'kompass-neu';
const known = store.get(SEEN, null);
let fresh = session.get(SESS);
const knownSets = known ? {news:new Set(known.news || []), begriffe:new Set(known.begriffe || [])} : null;
const neu = {
  has(kind, key) {
    if (fresh) return (fresh[kind] || []).includes(key);
    return !!knownSets && !knownSets[kind].has(key);
  },
  since() { return fresh?.since || known?.at || null; },
  list() {
    const items = radar().items.filter(i => neu.has('news', radar().keyOf?.(i)));
    const terms = begriffList().filter(b => neu.has('begriffe', b.name));
    return {items, terms};
  },
  count() { const {items, terms} = neu.list(); return items.length + terms.length; },
  clear() {
    fresh = {news:[], begriffe:[], since:fresh?.since || known?.at || null};
    session.set(SESS, fresh);
    radar().render?.();
    window.kompassBegriffe?.render?.();
    updateBadges();
  },
};
function settleSeen() {
  const keyOf = radar().keyOf;
  if (!keyOf || !begriffList().length) return;
  const news = radar().items.map(keyOf), terms = begriffList().map(b => b.name);
  if (!fresh) {
    fresh = knownSets
      ? {news:news.filter(k => !knownSets.news.has(k)), begriffe:terms.filter(n => !knownSets.begriffe.has(n)), since:known.at}
      : {news:[], begriffe:[], since:null};
    session.set(SESS, fresh);
  }
  store.set(SEEN, {at:new Date().toISOString(), news, begriffe:terms});
  updateBadges();
}
window.kompassNeu = neu;

// =====================================================================
// 2) Werkzeugkasten: gemerkte und eigene Prompts
// =====================================================================
const KASTEN = 'kompass-kasten';
let kasten = store.get(KASTEN, []);
if (!Array.isArray(kasten)) kasten = [];
const saveKasten = () => { store.set(KASTEN, kasten); updateBadges(); renderKasten(); notify(); };
const kastenHas = text => kasten.some(p => p.id === hash(text));
function kastenToggle(entry) {
  const id = hash(entry.text);
  if (kasten.some(p => p.id === id)) kasten = kasten.filter(p => p.id !== id);
  else kasten.unshift({id, titel:entry.titel, quelle:entry.quelle, text:entry.text, at:new Date().toISOString()});
  saveKasten();
  return kasten.some(p => p.id === id);
}

// Bibliothek aus allen festen Prompts der App
function library() {
  const out = [];
  for (const b of begriffList()) for (const p of b.prompts) out.push({titel:b.name + (p.titel && p.titel !== 'Grundprompt' ? ' · ' + p.titel : ''), quelle:'Begriff · ' + b.bereich, gruppe:'Begriffe', text:p.text});
  for (const t of toolList()) if (t[5]) out.push({titel:t[0] + ' · Beispielauftrag', quelle:'Werkzeug · ' + t[2], gruppe:'Werkzeuge', text:t[5]});
  for (const a of radar().areas || []) if (typeof a.prompt === 'function') out.push({titel:a.label + ' · Neuigkeit einordnen', quelle:'Radar · ' + a.label, gruppe:'Radar', text:a.prompt('[Meldung einfügen]')});
  return out;
}

function starButton(getEntry) {
  const b = el('button', null, 'ks-star');
  b.type = 'button';
  // Nur ändern, wenn sich etwas ändert: sonst löst jedes Neuzeichnen den Beobachter unten aus (Endlosschleife, App ruckelt)
  const paint = on => {
    const text = on ? '★ Im Werkzeugkasten' : '☆ In den Werkzeugkasten';
    if (b.textContent !== text) b.textContent = text;
    if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('on', on);
  };
  b.addEventListener('click', () => { const e = getEntry(); if (e?.text) paint(kastenToggle(e)); });
  b.repaint = () => { const e = getEntry(); paint(!!e?.text && kastenHas(e.text)); };
  b.repaint();
  return b;
}

// Sterne neben vorhandenen Kopier-Knöpfen (Begriffe, Werkzeuge, Radar, Labore)
const starTargets = [
  {sel:'.begriff-dialog .begriff-copy:not([data-copy-tool])', entry:btn => {
    const d = btn.closest('.begriff-dialog');
    const name = d.querySelector('.begriff-dialog-head h3')?.textContent || 'Begriff';
    const tab = d.querySelector('.begriff-prompt-tabs [aria-selected="true"]')?.textContent;
    return {titel:name + (tab && tab !== 'Grundprompt' ? ' · ' + tab : ''), quelle:'Begriff', text:d.querySelector('.begriff-prompt')?.textContent};
  }},
  {sel:'[data-copy-tool]', entry:btn => {
    const d = btn.closest('dialog');
    return {titel:(d?.querySelector('h3')?.textContent || 'Werkzeug') + ' · Beispielauftrag', quelle:'Werkzeug', text:d?.querySelector('#tool-prompt')?.textContent};
  }},
  {sel:'.praxis-copy', entry:btn => {
    const card = btn.closest('.card');
    return {titel:card?.querySelector('h3')?.textContent || 'Radar-Meldung', quelle:'Radar', text:btn.parentElement.querySelector('.praxis-prompt')?.textContent};
  }},
  {sel:'.lab-copy:not(.no-star) .lab-copy-head .lab-btn:not(.ghost)', entry:btn => {
    const box = btn.closest('.lab-copy'), sec = btn.closest('.section');
    return {titel:box.querySelector('.lab-copy-head b')?.textContent || 'Labor', quelle:sec?.querySelector('.zone-tag, .kicker')?.textContent || 'Labor', text:box.querySelector('pre')?.textContent};
  }},
];
let starQueued = false;
function placeStars() {
  starQueued = false;
  for (const t of starTargets) for (const btn of document.querySelectorAll(t.sel)) {
    if (btn.closest('#kasten')) continue;
    const next = btn.nextElementSibling;
    if (next?.classList.contains('ks-star')) { next.repaint(); continue; }
    btn.after(starButton(() => t.entry(btn)));
  }
}
new MutationObserver(() => { if (!starQueued) { starQueued = true; setTimeout(placeStars, 60); } })
  .observe(document.body, {childList:true, subtree:true, characterData:false});
// Tab-Wechsel im Begriff-Dialog ändert den Prompt: Stern neu bewerten
document.addEventListener('click', e => { if (e.target.closest('.begriff-prompt-tabs, .lab')) setTimeout(() => document.querySelectorAll('.ks-star').forEach(s => s.repaint?.()), 0); });

let renderKasten = () => {};
function buildKasten() {
  const root = document.getElementById('kasten-app');
  if (!root) return;
  let filter = 'Alle', query = '', showLib = false;

  // --- Meine Sammlung
  const mine = el('div', null, 'box ks-mine');
  const mineHead = el('div', null, 'ks-head');
  const mineTitle = el('h3');
  const copyAll = el('button', 'Alle als Text kopieren', 'lab-btn'); copyAll.type = 'button';
  const allPre = el('pre'); allPre.hidden = true;
  mineHead.append(mineTitle, copyAll);
  const mineList = el('div', null, 'ks-list');
  mine.append(mineHead, mineList, allPre);
  copyAll.addEventListener('click', () => {
    allPre.textContent = kasten.map((p, i) => `${i + 1}. ${p.titel} (${p.quelle})\n${p.text}`).join('\n\n---\n\n');
    void copy(allPre.textContent, copyAll, null);
  });

  // --- Eigener Prompt
  const own = el('details', null, 'box ks-own');
  const ownSum = el('summary', 'Eigenen Prompt hinzufügen');
  const ownTitle = el('input'); ownTitle.placeholder = 'Titel, z. B. „Wochenplan Werkstatt“'; ownTitle.setAttribute('aria-label', 'Titel des Prompts');
  const ownText = el('textarea'); ownText.placeholder = 'Prompt-Text. Platzhalter in [eckigen Klammern]. Keine echten Kundendaten.'; ownText.setAttribute('aria-label', 'Prompt-Text');
  const ownBtn = el('button', 'Speichern', 'lab-btn'); ownBtn.type = 'button';
  const ownBar = el('div', null, 'lab-bar'); ownBar.append(ownBtn);
  own.append(ownSum, ownTitle, ownText, ownBar);
  ownBtn.addEventListener('click', () => {
    const text = ownText.value.trim();
    if (!text) { ownText.focus(); return; }
    if (!kastenHas(text)) { kasten.unshift({id:hash(text), titel:ownTitle.value.trim() || 'Eigener Prompt', quelle:'Eigener Prompt', text, at:new Date().toISOString()}); saveKasten(); }
    ownTitle.value = ''; ownText.value = ''; own.open = false;
  });

  // --- Bibliothek
  const lib = el('div', null, 'box ks-lib');
  const libHead = el('div', null, 'ks-head');
  const libTitle = el('h3', 'Prompt-Bibliothek');
  const libToggle = el('button', 'Bibliothek öffnen', 'lab-btn ghost'); libToggle.type = 'button';
  libHead.append(libTitle, libToggle);
  const libBody = el('div', null, 'ks-lib-body'); libBody.hidden = true;
  const search = el('input'); search.type = 'search'; search.placeholder = 'Prompts durchsuchen, z. B. Leasing, Werkstatt, ERP'; search.setAttribute('aria-label', 'Prompts durchsuchen');
  const chips = el('div', null, 'ks-chips');
  const count = el('p', null, 'lab-hint');
  const libList = el('div', null, 'ks-list');
  libBody.append(search, chips, count, libList);
  lib.append(libHead, el('p', 'Alle Prompts aus Begriffen, Werkzeugen und Radar an einem Ort. Mit dem Stern landen sie oben in deiner Sammlung.', 'lab-hint'), libBody);
  libToggle.addEventListener('click', () => { showLib = !showLib; libBody.hidden = !showLib; libToggle.textContent = showLib ? 'Bibliothek schließen' : 'Bibliothek öffnen'; if (showLib) renderLib(); });
  search.addEventListener('input', () => { query = search.value; renderLib(); });

  root.append(mine, own, lib);

  function row(p, removable) {
    const item = el('article', null, 'ks-item');
    const head = el('div', null, 'ks-item-head');
    head.append(el('b', p.titel), el('span', p.quelle, 'ks-src'));
    const text = el('pre', p.text, 'ks-text');
    const bar = el('div', null, 'ks-item-bar');
    const c = el('button', 'Kopieren', 'lab-btn'); c.type = 'button';
    c.addEventListener('click', () => void copy(p.text, c, text));
    bar.append(c);
    if (removable) {
      const r = el('button', 'Entfernen', 'lab-btn ghost'); r.type = 'button';
      r.addEventListener('click', () => { kasten = kasten.filter(x => x.id !== p.id); saveKasten(); });
      bar.append(r);
    } else bar.append(starButton(() => p));
    item.append(head, text, bar);
    return item;
  }
  function renderLib() {
    if (!showLib) return;
    const all = library();
    const groups = ['Alle', ...new Set(all.map(p => p.gruppe))];
    chips.replaceChildren(...groups.map(g => {
      const b = el('button', `${g} · ${g === 'Alle' ? all.length : all.filter(p => p.gruppe === g).length}`, 'chip' + (g === filter ? ' on' : ''));
      b.type = 'button'; b.setAttribute('aria-pressed', String(g === filter));
      b.addEventListener('click', () => { filter = g; renderLib(); });
      return b;
    }));
    const terms = norm(query).split(/\s+/).filter(Boolean);
    const hits = all.filter(p => (filter === 'Alle' || p.gruppe === filter) && terms.every(t => norm(p.titel + ' ' + p.quelle + ' ' + p.text).includes(t)));
    count.textContent = `${hits.length} von ${all.length} Prompts`;
    libList.replaceChildren(...(hits.length ? hits.slice(0, 60).map(p => row(p, false)) : [el('p', 'Kein Prompt gefunden.', 'lab-empty')]));
    if (hits.length > 60) libList.append(el('p', `Die ersten 60 von ${hits.length} – grenze die Suche weiter ein.`, 'lab-hint'));
  }
  renderKasten = () => {
    mineTitle.textContent = kasten.length ? `Deine Sammlung · ${kasten.length}` : 'Deine Sammlung';
    copyAll.hidden = !kasten.length;
    mineList.replaceChildren(...(kasten.length ? kasten.map(p => row(p, true))
      : [el('p', 'Noch leer. Tippe bei einem Prompt auf ☆ – in Begriffen, Werkzeugen, Radar-Meldungen, Laboren oder unten in der Bibliothek.', 'lab-empty')]));
    renderLib();
  };
  renderKasten();
}

// =====================================================================
// 3) Globale Suche
// =====================================================================
const dialog = el('dialog', null, 'ks-search');
dialog.setAttribute('aria-label', 'Im ganzen Kompass suchen');
const sBox = el('div', null, 'ks-search-box');
const sInput = el('input'); sInput.type = 'search'; sInput.placeholder = 'Alles durchsuchen: News, Begriffe, Werkzeuge, Prompts …'; sInput.setAttribute('aria-label', 'Suchbegriff');
sInput.setAttribute('enterkeyhint', 'search'); sInput.autocomplete = 'off';
const sClose = el('button', '✕', 'ks-search-close'); sClose.type = 'button'; sClose.setAttribute('aria-label', 'Suche schließen');
const sTop = el('div', null, 'ks-search-top'); sTop.append(sInput, sClose);
const sResults = el('div', null, 'ks-results'); sResults.setAttribute('role', 'listbox');
const sFoot = el('p', 'Enter öffnet · ↑↓ wählen · Esc schließt', 'ks-search-foot');
sBox.append(sTop, sResults, sFoot);
dialog.append(sBox);
document.body.append(dialog);
sClose.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

let index = null;
function buildIndex() {
  const out = [];
  for (const tab of document.querySelectorAll('.tabs [data-tab], .tabs [data-radar-view]')) {
    const label = tab.textContent.trim();
    const group = tab.closest('[data-nav-section]')?.dataset.navSection;
    const area = {radar:'Radar', tools:'Werkzeuge', vertrieb:'Vertrieb', bereiche:'Betrieb', start:'Wissen'}[group] || '';
    const sub = document.getElementById(tab.dataset.tab || '')?.querySelector('.sub')?.textContent || '';
    out.push({kind:'Seite', title:label, meta:area, text:sub, open:() => { if (tab.dataset.radarView) { go('radar'); setTimeout(() => tab.click(), 0); } else tab.click(); }});
  }
  for (const i of radar().items) out.push({kind:'News', title:i.title, meta:`${i.provider} · ${fmtDate(i.date)}`, text:[i.summary, i.impact, i.type].join(' '), date:i.date, isNew:neu.has('news', radar().keyOf?.(i)), open:() => radar().focus?.(i)});
  for (const b of begriffList()) {
    out.push({kind:'Begriff', title:b.name, meta:b.bereich, text:[b.alias, b.erklaerung].join(' '), isNew:neu.has('begriffe', b.name), open:() => { go('begriffe'); setTimeout(() => window.kompassBegriffe.open(b), 60); }});
  }
  for (const t of toolList()) out.push({kind:'Werkzeug', title:t[0], meta:t[2], text:[t[1], t[3], t[4]].filter(x => typeof x === 'string').join(' '), open:() => { go('tools'); setTimeout(() => window.openTool?.(t[0]), 60); }});
  for (const k of window.kompassSkills?.SKILLS || []) out.push({kind:'Skill', title:'/' + k.id + ' · ' + k.titel, meta:'Claude-Skills', text:[k.was, k.nutzen].join(' '), open:() => { go('skills'); setTimeout(() => { const c = document.querySelector('#sk-app .sk-card[data-skill="' + k.id + '"]') || (document.querySelector('#sk-app .sk-tab:last-child')?.click(), document.querySelector('#sk-app .sk-card[data-skill="' + k.id + '"]')); if (c) { c.open = true; c.scrollIntoView({block:'center'}); } }, 80); }});
  for (const m of modelList()) out.push({kind:'Modell', title:m[0], meta:'Modelle', text:m.slice(1).filter(x => typeof x === 'string').join(' '), open:() => go('models')});
  for (const p of library()) out.push({kind:'Prompt', title:p.titel, meta:p.quelle, text:p.text, prompt:p});
  for (const p of kasten) out.push({kind:'Prompt', title:p.titel, meta:'Werkzeugkasten', text:p.text, prompt:p});
  for (const o of out) { o.nt = norm(o.title); o.nx = norm(o.meta + ' ' + o.text); }
  return out;
}
const kindRank = {Seite:0, Skill:1, Begriff:1, Werkzeug:2, News:3, Modell:4, Prompt:5};
function search(q) {
  const terms = norm(q).split(/\s+/).filter(t => t.length > 1 || /\d/.test(t));
  if (!terms.length) return [];
  const scored = [];
  for (const o of index) {
    let s = 0, ok = true;
    for (const t of terms) {
      if (o.nt.startsWith(t)) s += 12;
      else if (o.nt.includes(t)) s += 8;
      else if (o.nx.includes(t)) s += 2;
      else { ok = false; break; }
    }
    if (!ok) continue;
    if (o.nt === norm(q)) s += 20;
    if (o.kind === 'News' && o.date) s += Math.max(0, 3 - Math.floor((Date.parse(radar().editorialDate) - Date.parse(o.date)) / 864e5 / 3));
    scored.push([s, o]);
  }
  return scored.sort((a, b) => b[0] - a[0] || kindRank[a[1].kind] - kindRank[b[1].kind]).map(x => x[1]);
}

let active = -1, shown = [];
function resultRow(o) {
  const b = el('button', null, 'ks-hit');
  b.type = 'button'; b.setAttribute('role', 'option');
  const top = el('span', null, 'ks-hit-top');
  top.append(el('span', o.kind, 'ks-kind k-' + norm(o.kind)));
  if (o.isNew) top.append(el('span', 'Neu', 'ks-new'));
  top.append(el('span', o.meta, 'ks-hit-meta'));
  b.append(top, el('b', o.title));
  if (o.text && o.kind !== 'Seite') b.append(el('span', o.text.replace(/\s+/g, ' ').slice(0, 150) + (o.text.length > 150 ? ' …' : ''), 'ks-hit-text'));
  else if (o.text) b.append(el('span', o.text.slice(0, 150), 'ks-hit-text'));
  if (o.prompt) {
    b.append(el('span', 'Antippen kopiert den Prompt', 'ks-hit-hint'));
  }
  b.addEventListener('click', () => choose(o, b));
  return b;
}
function choose(o, node) {
  if (o.prompt) {
    const hint = node.querySelector('.ks-hit-hint');
    navigator.clipboard?.writeText(o.prompt.text).then(() => { if (hint) hint.textContent = 'Kopiert ✓ – Stern merkt ihn dir im Werkzeugkasten'; }, () => { if (hint) hint.textContent = 'Kopieren nicht erlaubt – öffne den Werkzeugkasten'; });
    if (!node.querySelector('.ks-star')) node.append(starButton(() => o.prompt));
    return;
  }
  dialog.close();
  o.open?.();
}
function group(title, list, extra) {
  const g = el('section', null, 'ks-group');
  const h = el('div', null, 'ks-group-head'); h.append(el('h4', title));
  if (extra) h.append(extra);
  g.append(h, ...list.map(resultRow));
  return g;
}
function renderResults() {
  const q = sInput.value.trim();
  active = -1;
  if (!q) {
    const {items, terms} = neu.list();
    const parts = [];
    if (items.length || terms.length) {
      const clear = el('button', 'Als gelesen markieren', 'lab-btn ghost'); clear.type = 'button';
      clear.addEventListener('click', () => { neu.clear(); index = buildIndex(); renderResults(); });
      const since = neu.since();
      const list = [
        ...terms.map(b => index.find(o => o.kind === 'Begriff' && o.title === b.name)),
        ...items.slice().sort((a, b) => b.date.localeCompare(a.date)).map(i => index.find(o => o.kind === 'News' && o.title === i.title)),
      ].filter(Boolean);
      shown = list;
      parts.push(group(`Neu seit deinem letzten Besuch${since ? ' am ' + fmtDate(since) : ''} · ${list.length}`, list, clear));
    } else {
      const pages = ['Wochenrückblick', 'Werkzeugkasten', 'KI-Fahrplan', 'Produktseiten-Check', 'Sicherheits-Ampel', 'Begriffe'].map(t => index.find(o => o.kind === 'Seite' && o.title === t)).filter(Boolean);
      shown = pages;
      parts.push(group('Direkt zu', pages));
      parts.push(el('p', 'Nichts Neues seit deinem letzten Besuch. Neue Meldungen und Begriffe erscheinen hier und tragen in Radar und Begriffen das Zeichen „Neu“.', 'lab-hint'));
    }
    sResults.replaceChildren(...parts);
    return;
  }
  const hits = search(q);
  shown = [];
  if (!hits.length) { sResults.replaceChildren(el('p', `Nichts zu „${q}“ gefunden. Versuche ein anderes Stichwort, z. B. Leasing, Akku, ERP oder Datenschutz.`, 'lab-empty')); return; }
  const order = ['Seite', 'Begriff', 'Werkzeug', 'News', 'Modell', 'Prompt'];
  const label = {Seite:'Seiten', Begriff:'Begriffe', Werkzeug:'Werkzeuge', News:'News', Modell:'Modelle', Prompt:'Prompts'};
  const groups = order.map(k => [k, hits.filter(h => h.kind === k).slice(0, k === 'News' || k === 'Prompt' ? 6 : 5)]).filter(([, l]) => l.length);
  // Gruppen nach bester Trefferposition sortieren
  groups.sort((a, b) => hits.indexOf(a[1][0]) - hits.indexOf(b[1][0]));
  for (const [, l] of groups) shown.push(...l);
  sResults.replaceChildren(el('p', `${hits.length} Treffer`, 'ks-count'), ...groups.map(([k, l]) => group(label[k] + (hits.filter(h => h.kind === k).length > l.length ? ` · ${hits.filter(h => h.kind === k).length}` : ''), l)));
}
function move(step) {
  const nodes = [...sResults.querySelectorAll('.ks-hit')];
  if (!nodes.length) return;
  active = (active + step + nodes.length) % nodes.length;
  nodes.forEach((n, i) => n.classList.toggle('on', i === active));
  nodes[active].scrollIntoView({block:'nearest'});
}
sInput.addEventListener('input', renderResults);
sInput.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
  else if (e.key === 'Enter') {
    const nodes = [...sResults.querySelectorAll('.ks-hit')];
    const node = nodes[Math.max(0, active)];
    if (node && shown[nodes.indexOf(node)]) { e.preventDefault(); choose(shown[nodes.indexOf(node)], node); }
  }
});
function openSearch(q = '') {
  index = buildIndex();
  sInput.value = q;
  renderResults();
  if (!dialog.open) dialog.showModal();
  sInput.focus();
}
document.addEventListener('keydown', e => {
  const typing = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !dialog.open)) { e.preventDefault(); openSearch(); }
});

// Suchknopf in der Hauptnavigation (auf dem Handy in der Leiste unten)
const primary = document.querySelector('.nav-primary');
const sButton = el('button', null, 'nav-group nav-search');
sButton.type = 'button';
sButton.setAttribute('aria-label', 'Im ganzen Kompass suchen');
const ico = svg('svg', {class:'nav-ico', viewBox:'0 0 24 24', 'aria-hidden':'true'});
ico.append(svg('circle', {cx:'10.5', cy:'10.5', r:'6.5'}), svg('path', {d:'M15.5 15.5L20 20'}));
const sBadge = el('span', null, 'ks-badge'); sBadge.hidden = true;
sButton.append(ico, el('span', 'Suche'), sBadge);
sButton.addEventListener('click', () => openSearch());
primary?.append(sButton);

// Hinweis im Radar-Kopf
const radarHead = document.querySelector('#radar .radar-head > div');
const neuPill = el('button', null, 'ks-neu-pill'); neuPill.type = 'button'; neuPill.hidden = true;
neuPill.addEventListener('click', () => openSearch());
radarHead?.append(neuPill);

function updateBadges() {
  const n = neu.count();
  sBadge.hidden = !n; sBadge.textContent = n > 99 ? '99+' : String(n);
  neuPill.hidden = !n;
  neuPill.textContent = n ? `${n} neu seit deinem letzten Besuch →` : '';
  const kTab = document.querySelector('.tabs [data-tab="kasten"]');
  if (kTab) kTab.dataset.count = kasten.length || '';
}

// =====================================================================
// 4) KI-Fahrplan: Reifegrad je Arbeitsfeld und nächste Schritte
// =====================================================================
const FELDER = [
  {key:'shop', name:'Shop & Sichtbarkeit', kurz:'Shop', page:'produktcheck', pageLabel:'Produktseiten-Check',
    fragen:[
      ['Wie vollständig sind eure Produktdaten für KI-Assistenten (Größe, Akku, Motor, Preis, Lieferzeit)?', ['Lückenhaft', 'Bei Top-Produkten', 'Bei den meisten', 'Vollständig + strukturierte Daten']],
      ['Prüft ihr, wie euer Shop in ChatGPT, Gemini & Co. erscheint?', ['Nie', 'Einmal probiert', 'Ab und zu', 'Monatlich mit festen Fragen']]],
    schritte:['Drei Top-Seller im Produktseiten-Check prüfen und die größten Lücken schließen.', 'Die 20 wichtigsten Produktseiten auf 80+ Punkte bringen und strukturierte Daten mit der Shop-Entwicklung einplanen.', 'Feste Testfragen („Welches E-Bike für 1,85 m und 60 km Pendelweg?“) monatlich in drei Assistenten stellen und Ergebnisse festhalten.', 'Neue Produkte nur mit vollständigen Angaben anlegen und den Check als festen Schritt im Ablauf verankern.']},
  {key:'erp', name:'ERP & Daten', kurz:'ERP', page:'artikel', pageLabel:'Artikelstamm-Check',
    fragen:[
      ['Wie sauber ist euer Artikelstamm (Dubletten, Einheiten, Pflichtfelder)?', ['Viele Lücken', 'Teilweise gepflegt', 'Weitgehend einheitlich', 'Feste Regeln + Prüfungen']],
      ['Wie kommen KI-Werkzeuge an eure Daten?', ['Gar nicht', 'Per Export oder Kopieren', 'Über Automationen (Make, n8n)', 'Über Schnittstelle mit Rechten (API, MCP)']]],
    schritte:['Einen Export des Artikelstamms im Artikelstamm-Check auf Dubletten, EAN-Fehler und Lücken prüfen.', 'Pflichtfelder und Einheiten festlegen und einen ersten lesenden Export für KI-Auswertungen einrichten.', 'Eine lesende Schnittstelle (API oder MCP) für Artikel und Bestand planen – mit Benutzerrechten und Protokoll.', 'Datenqualität als Kennzahl im Dashboard führen und Schreibrechte für Agenten nur mit Freigabe vergeben.']},
  {key:'vertrieb', name:'Vertrieb & Dienstrad', kurz:'Vertrieb', page:'vertrieb', pageLabel:'LinkedIn-Prompts',
    fragen:[
      ['Nutzt ihr KI für Angebote, Nachfassen und Leasing-Anfragen?', ['Nein', 'Einzelne Personen', 'Mehrere, mit Vorlagen', 'Fester Ablauf mit Freigabe']],
      ['Werden Anfragen (Formular, Mail) vorsortiert?', ['Nein', 'Von Hand mit KI-Hilfe', 'Teilweise automatisch', 'Automatisch, ein Mensch prüft']]],
    schritte:['Mit einer fiktiven Firmenanfrage testen: Zusammenfassung, fehlende Infos und Antwortentwurf per KI.', 'Drei Vorlagen fürs Team festlegen: Nachfassen nach Probefahrt, Leasing-Erklärung, Angebotsbegleittext.', 'Anfragen aus dem Formular automatisch zusammenfassen und vorsortieren lassen – Versand bleibt beim Menschen.', 'Ablauf mit Kennzahlen (Antwortzeit, Abschlussquote) messen und Vorlagen quartalsweise verbessern.']},
  {key:'service', name:'Service & Werkstatt', kurz:'Werkstatt', page:'roboter', pageLabel:'Shop-Roboter',
    fragen:[
      ['Wie beantwortet ihr Fragen zu Terminen, Status und Abholung?', ['Alles von Hand', 'KI-Entwürfe einzeln', 'Vorlagen + KI im Team', 'Assistent für Standardfragen, Mensch prüft']],
      ['Wie gut ist Werkstattwissen (Anleitungen, Fehlercodes) auffindbar?', ['Verstreut', 'In Ordnern', 'Strukturiert abgelegt', 'Durchsuchbare Wissensbasis']]],
    schritte:['Die zehn häufigsten Kundenfragen an die Werkstatt sammeln und mit KI Antwortvorlagen entwerfen.', 'Anleitungen und Fehlercodes in einem Ordner mit Stand-Datum bündeln, damit eine KI darin suchen kann.', 'Einen Assistenten mit Testdaten für Standardfragen (Öffnungszeiten, Status, Inspektion) erproben.', 'Wissensbasis regelmäßig pflegen und Antworten des Assistenten stichprobenartig prüfen.']},
  {key:'marketing', name:'Marketing & Content', kurz:'Marketing', page:'ideen', pageLabel:'Meine Ideen',
    fragen:[
      ['Wie oft nutzt ihr KI für Texte, Bilder und Social Media?', ['Nie', 'Ab und zu', 'Regelmäßig', 'Mit Redaktionsplan']],
      ['Ist euer Markenstil (Ton, Begriffe, No-Gos) festgehalten?', ['Nein', 'Grob im Kopf', 'Als Stilguide', 'Als Stilguide-Prompt hinterlegt']]],
    schritte:['Für den nächsten Anlass (Saisonstart, Aktion) drei Varianten mit KI erstellen und intern bewerten.', 'Ton, Lieblingsbegriffe und No-Gos auf einer Seite festhalten und als Prompt-Baustein speichern.', 'Einen Redaktionsplan für vier Wochen mit KI vorbereiten und Texte vor Veröffentlichung gegenlesen.', 'Ergebnisse je Kanal messen und den Stilguide-Prompt im Werkzeugkasten aktuell halten.']},
  {key:'team', name:'Team & Wissen', kurz:'Team', page:'kasten', pageLabel:'Werkzeugkasten',
    fragen:[
      ['Wie viele im Team nutzen KI regelmäßig?', ['Kaum jemand', 'Einzelne', 'Etwa die Hälfte', 'Fast alle']],
      ['Gibt es gemeinsame Prompts und Schulung?', ['Nein', 'Einzelne teilen', 'Gemeinsame Sammlung', 'Sammlung + regelmäßige Schulung']]],
    schritte:['Je Abteilung einen Einstiegsprompt auswählen und im Werkzeugkasten sammeln.', 'Eine 30-Minuten-Runde einführen: Jeder zeigt einen Prompt, der Zeit spart.', 'Die Sammlung im Team teilen und neue Begriffe aus dem Kompass monatlich durchgehen.', 'Feste Ansprechperson für KI benennen und Schulungen fürs ganze Jahr planen.']},
  {key:'sicher', name:'Sicherheit & Datenschutz', kurz:'Sicherheit', page:'sicherheit', pageLabel:'Sicherheits-Ampel',
    fragen:[
      ['Gibt es Regeln, welche Daten in KI-Werkzeuge dürfen?', ['Keine', 'Mündlich', 'Schriftlich', 'Schriftlich + Business-Tarife mit AVV']],
      ['Sind Zugänge geschützt (2FA, Tokens, Rechte verbundener Konten)?', ['Nein', 'Teilweise', 'Meistens', 'Vollständig und regelmäßig geprüft']]],
    schritte:['Die Sicherheits-Ampel durchgehen und die roten Punkte zuerst erledigen.', 'Eine schriftliche Teamregel erstellen: welche Daten erlaubt sind, wie anonymisiert wird, wen man fragt.', 'Für genutzte Werkzeuge Business-Tarife mit AVV prüfen (siehe Datenschutz-Vergleich) und Zugänge jährlich kontrollieren.', 'Notfallkarte aushängen und Regeln bei jedem neuen Werkzeug kurz prüfen.']},
];
const STUFEN = ['Entdecken', 'Ausprobieren', 'Einsetzen', 'Verankern'];
const FAHR = 'kompass-fahrplan';
let answers = store.get(FAHR, {});
if (!answers || typeof answers !== 'object') answers = {};
const fieldScore = f => { const v = f.fragen.map((_, i) => answers[f.key + i]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const answeredCount = () => FELDER.reduce((n, f) => n + f.fragen.filter((_, i) => answers[f.key + i] != null).length, 0);
const totalQ = FELDER.reduce((n, f) => n + f.fragen.length, 0);
function overall() {
  const s = FELDER.map(fieldScore).filter(x => x != null);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
}
function plan() {
  const rated = FELDER.map(f => ({f, s:fieldScore(f)})).filter(x => x.s != null);
  // Schwächste Felder zuerst; Sicherheit unter Stufe 2 immer sofort
  rated.sort((a, b) => a.s - b.s || (a.f.key === 'sicher' ? -1 : b.f.key === 'sicher' ? 1 : 0));
  const pin = rated.findIndex(x => x.f.key === 'sicher' && x.s < 2);
  if (pin > 1) rated.unshift(...rated.splice(pin, 1));
  const step = x => ({f:x.f, s:x.s, stufe:Math.min(3, Math.floor(x.s)), text:x.f.schritte[Math.min(3, Math.floor(x.s))]});
  return {jetzt:rated.slice(0, 2).map(step), quartal:rated.slice(2, 4).map(step), spaeter:rated.slice(4).map(step)};
}

function spider(size = 260) {
  const box = svg('svg', {viewBox:`0 0 ${size} ${size}`, class:'ks-spider', role:'img', 'aria-label':'Reifegrad je Arbeitsfeld'});
  const c = size / 2, R = size / 2 - 34, n = FELDER.length;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [c + Math.cos(a) * r, c + Math.sin(a) * r]; };
  for (let ring = 1; ring <= 3; ring++) box.append(svg('polygon', {points:FELDER.map((_, i) => pt(i, R * ring / 3).join(',')).join(' '), class:'ks-ring'}));
  FELDER.forEach((f, i) => {
    const [x, y] = pt(i, R);
    box.append(svg('line', {x1:c, y1:c, x2:x, y2:y, class:'ks-axis'}));
    const [lx, ly] = pt(i, R + 18);
    const t = svg('text', {x:lx, y:ly + 4, 'text-anchor':Math.abs(lx - c) < 8 ? 'middle' : lx < c ? 'end' : 'start', class:'ks-label'});
    t.textContent = f.kurz; box.append(t);
  });
  const vals = FELDER.map(fieldScore);
  if (vals.some(v => v != null)) {
    box.append(svg('polygon', {points:vals.map((v, i) => pt(i, R * Math.max(0.06, (v || 0) / 3)).join(',')).join(' '), class:'ks-area'}));
    vals.forEach((v, i) => { if (v != null) { const [x, y] = pt(i, R * Math.max(0.06, v / 3)); box.append(svg('circle', {cx:x, cy:y, r:4, class:'ks-dot'})); } });
  }
  return box;
}
function spiderInst() {
  const wrap = el('div', null, 'zi ks-zi');
  wrap.append(spider(240));
  const o = overall();
  wrap.append(el('p', o == null ? 'Beantworte die Fragen – das Netz zeigt, wo ihr steht.' : `Stufe ${Math.min(4, Math.floor(o) + 1)} von 4 · ${STUFEN[Math.min(3, Math.floor(o))]}`, 'ks-zi-cap'));
  return wrap;
}

function buildFahrplan() {
  const root = document.getElementById('fahrplan-app');
  if (!root) return;
  const quiz = el('div', null, 'ks-quiz');
  const side = el('div', null, 'box ks-side');
  const result = el('div', null, 'ks-result');
  const layout = el('div', null, 'ks-fp'); layout.append(quiz, side);
  root.append(layout, result);

  function signals(f) {
    const st = window.kompassLabs?.state || {};
    if (f.key === 'sicher' && st.saTotal) return `Deine Sicherheits-Ampel: ${st.saDone}/${st.saTotal} erledigt.`;
    if (f.key === 'shop' && st.pcScore != null) return `Dein letzter Produktseiten-Check: ${st.pcScore}/100 Punkte.`;
    if (f.key === 'team' && kasten.length) return `Im Werkzeugkasten: ${kasten.length} Prompt${kasten.length === 1 ? '' : 's'}.`;
    return '';
  }
  function renderQuiz() {
    quiz.replaceChildren(...FELDER.map((f, fi) => {
      const card = el('section', null, 'box ks-field');
      const head = el('div', null, 'ks-field-head');
      const s = fieldScore(f);
      head.append(el('span', String(fi + 1), 'ks-num'), el('h3', f.name), el('b', s == null ? '–' : `Stufe ${Math.min(4, Math.floor(s) + 1)}`, 'ks-field-lvl'));
      card.append(head);
      f.fragen.forEach(([q, opts], qi) => {
        const id = f.key + qi;
        const fs = el('fieldset', null, 'ks-q');
        fs.append(el('legend', q));
        const row = el('div', null, 'ks-opts');
        opts.forEach((label, v) => {
          const b = el('button', label, 'ks-opt' + (answers[id] === v ? ' on' : ''));
          b.type = 'button'; b.setAttribute('aria-pressed', String(answers[id] === v));
          b.style.setProperty('--lvl', v);
          b.addEventListener('click', () => { if (answers[id] === v) delete answers[id]; else answers[id] = v; store.set(FAHR, answers); renderAll(); });
          row.append(b);
        });
        fs.append(row);
        card.append(fs);
      });
      const sig = signals(f);
      if (sig) card.append(el('p', sig, 'ks-signal'));
      return card;
    }));
  }
  function renderSide() {
    const o = overall(), n = answeredCount();
    const cap = el('div', null, 'ks-side-cap');
    cap.append(el('small', 'Euer KI-Reifegrad'), el('b', o == null ? '–' : `Stufe ${Math.min(4, Math.floor(o) + 1)} · ${STUFEN[Math.min(3, Math.floor(o))]}`), el('span', `${n} von ${totalQ} Fragen beantwortet`));
    const bar = el('div', null, 'ks-progress'); const fill = el('i'); fill.style.width = (n / totalQ * 100) + '%'; bar.append(fill);
    const legend = el('ol', null, 'ks-stufen');
    STUFEN.forEach((s, i) => { const li = el('li', `${i + 1} ${s}`); if (o != null && Math.min(3, Math.floor(o)) === i) li.className = 'on'; legend.append(li); });
    const reset = el('button', 'Antworten zurücksetzen', 'lab-btn ghost'); reset.type = 'button'; reset.hidden = !n;
    reset.addEventListener('click', () => { answers = {}; store.set(FAHR, answers); renderAll(); });
    side.replaceChildren(spider(), cap, bar, legend, reset);
  }
  function renderResult() {
    if (answeredCount() < 4) { result.replaceChildren(el('p', 'Beantworte mindestens vier Fragen – dann entsteht hier euer Fahrplan: was jetzt, im nächsten Quartal und später dran ist.', 'lab-empty')); return; }
    const p = plan();
    const cols = el('div', null, 'ks-plan');
    const col = (title, sub, list) => {
      const c = el('section', null, 'box ks-plan-col');
      c.append(el('h3', title), el('p', sub, 'lab-hint'));
      if (!list.length) c.append(el('p', 'Noch kein Feld bewertet.', 'ks-plan-empty'));
      for (const s of list) {
        const it = el('article', null, 'ks-step');
        it.append(el('span', `${s.f.name} · Stufe ${s.stufe + 1}`, 'ks-step-tag'), el('p', s.text));
        const b = el('button', `Zu ${s.f.pageLabel} →`, 'ks-link'); b.type = 'button';
        b.addEventListener('click', () => go(s.f.page));
        it.append(b);
        c.append(it);
      }
      return c;
    };
    cols.append(col('Jetzt', 'Die nächsten 30 Tage', p.jetzt), col('Nächstes Quartal', 'Danach angehen', p.quartal), col('Später', 'Stärken halten und ausbauen', p.spaeter));
    const unrated = FELDER.filter(f => fieldScore(f) == null);
    const lines = [...p.jetzt.map(s => ['Jetzt', s]), ...p.quartal.map(s => ['Nächstes Quartal', s]), ...p.spaeter.map(s => ['Später', s])];
    const txt = `KI-Fahrplan (Stand ${fmtDate(new Date().toISOString())})\nGesamt: ${(() => { const o = overall(); return `Stufe ${Math.min(4, Math.floor(o) + 1)} von 4 (${STUFEN[Math.min(3, Math.floor(o))]})`; })()}\n\n` +
      FELDER.map(f => { const s = fieldScore(f); return `- ${f.name}: ${s == null ? 'nicht bewertet' : 'Stufe ' + (Math.min(3, Math.floor(s)) + 1)}`; }).join('\n') +
      `\n\nNächste Schritte:\n` + lines.map(([w, s]) => `- [${w}] ${s.f.name}: ${s.text}`).join('\n');
    const prompt = `Du bist KI-Berater für einen Fahrrad- und E-Bike-Fachhandel mit Werkstatt, Onlineshop und eigenem ERP.\nHier ist unsere Selbsteinschätzung und ein erster Fahrplan:\n\n${txt}\n\n` +
      `1. Prüfe, ob die Reihenfolge sinnvoll ist, und begründe Änderungen kurz.\n2. Mache aus jedem „Jetzt“-Schritt einen Plan mit 3–5 Aufgaben, Zeitbedarf und Verantwortlicher Rolle (keine Namen).\n3. Nenne für jedes Feld eine Kennzahl, an der wir Fortschritt messen.\n4. Weise auf Risiken hin (Datenschutz, Kosten, Abhängigkeit von Anbietern).\nArbeite nur mit diesen Angaben und erfinde keine Zahlen über unseren Betrieb.`;
    const blocks = el('div', null, 'ks-blocks');
    const mk = (title, text) => {
      const box = el('div', null, 'lab-copy'); const head = el('div', null, 'lab-copy-head'); const pre = el('pre', text);
      const btn = el('button', 'Kopieren', 'lab-btn'); btn.type = 'button'; btn.addEventListener('click', () => void copy(pre.textContent, btn, pre));
      head.append(el('b', title), btn); box.append(head, pre); return box;
    };
    blocks.append(mk('Fahrplan für den Team-Chat', txt), mk('Prompt: Fahrplan mit KI verfeinern', prompt));
    const parts = [el('h3', 'Euer Fahrplan', 'ks-plan-title'), cols];
    if (unrated.length) parts.push(el('p', `Noch nicht bewertet: ${unrated.map(f => f.name).join(', ')}.`, 'lab-hint'));
    parts.push(blocks);
    result.replaceChildren(...parts);
  }
  function renderAll() { renderQuiz(); renderSide(); renderResult(); notify(); }
  renderAll();
  document.addEventListener('kompass:page', e => { if (e.detail.page === 'fahrplan') { renderQuiz(); renderResult(); } });
}

window.kompassPlus = {
  spider:spiderInst,
  stats:{
    kasten:() => [[kasten.length, 'gemerkt'], [library().length, 'in der Bibliothek'], [kasten.filter(p => p.quelle === 'Eigener Prompt').length, 'eigene']],
    fahrplan:() => { const o = overall(); return [[`${answeredCount()}/${totalQ}`, 'beantwortet'], [o == null ? '–' : String(Math.min(4, Math.floor(o) + 1)), 'Stufe von 4'], [FELDER.length, 'Arbeitsfelder']]; },
  },
  openSearch, placeStars,
};

buildKasten();
buildFahrplan();
updateBadges();
// Radar (Modul) und Begriffe sind erst nach dem Laden vollständig da
const ready = () => { settleSeen(); renderKasten(); };
if (window.kompassRadar?.keyOf && begriffList().length) ready();
else document.addEventListener('kompass:radar', ready, {once:true});
})();
