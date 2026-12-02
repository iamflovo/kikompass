// Flovo-Bot: kleiner Avatar neben dem Logo. Ein Klick zeigt, was heute neu ist –
// News und Anbieter-Updates nach deinen Schwerpunkten und die letzten Neuerungen in KIRA.
(() => {
'use strict';
const SEEN = 'kira-bot-gesehen';
const KIRA_NEU = [
  ['2026-12-02', '🤖', 'Flovo-Bot', 'Neu im Kopfbereich: News, Updates und KIRA-Neuheiten auf einen Blick.'],
  ['2026-12-01', '☀️', 'Daily im LinkedIn-Studio', 'Was heute neu ist, sortiert nach deinen Schwerpunkten – mit Post-Prompt.', 'vertrieb'],
  ['2026-12-01', '🧐', 'Kritisch hinterfragen', 'Bei heiklen Meldungen schlägt KIRA einen fairen, kritischen Blickwinkel vor.', 'vertrieb'],
  ['2026-12-01', '💡', 'Empfehlungen für dich', 'Post-Ideen passend zu Profil, Saison und aktuellen Meldungen.', 'vertrieb'],
  ['2026-11-30', '✳️', 'Claude-Skills', 'Die wichtigsten Skills erklärt, mit Trends aus den Sammlungen.', 'skills'],
];
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

function init() {
  const brand = document.querySelector('.kompass-header .kira-brand');
  if (!brand || document.querySelector('.flovo-bot')) return;
  const btn = el('button', null, 'flovo-bot'); btn.type = 'button';
  btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'flovo-bot-panel');
  const img = el('img'); img.src = 'flovo-bot.png'; img.alt = ''; img.width = 38; img.height = 38; img.decoding = 'async';
  const badge = el('span', '', 'flovo-bot-badge'); badge.hidden = true;
  btn.append(img, el('span', 'Neu heute', 'flovo-bot-lbl'), badge);
  brand.after(btn);

  const panel = el('section', null, 'flovo-bot-panel'); panel.id = 'flovo-bot-panel';
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Flovo-Bot: Neu heute'); panel.hidden = true;
  document.body.append(panel);

  let eintraege = [];
  const gesehen = () => new Set(store.get(SEEN, []));
  function daten() {
    const P = window.kompassPrompts;
    let d = {news:[], updates:[]};
    try {
      const fokus = store.get('kompass-prompts', {}).fokus;
      if (P) d = P.daily(P.alleThemen(), Array.isArray(fokus) && fokus.length ? fokus : P.FOKUS_DEFAULT);
    } catch {}
    return {news:d.news.slice(0, 4), updates:d.updates.slice(0, 4)};
  }
  const wann = iso => { const n = Math.round((new Date(new Date().toLocaleDateString('sv')) - new Date(String(iso).slice(0, 10))) / 864e5); return !Number.isFinite(n) ? '' : n <= 0 ? 'Heute' : n === 1 ? 'Gestern' : 'vor ' + n + ' Tagen'; };

  function badgeSetzen() {
    const d = daten();
    eintraege = [...d.news, ...d.updates].map(x => x.t.id).concat(KIRA_NEU.map(k => 'kira-' + k[0] + k[2]));
    const s = gesehen();
    const neu = eintraege.filter(id => !s.has(id)).length;
    badge.hidden = !neu; badge.textContent = neu > 9 ? '9+' : String(neu);
    btn.setAttribute('aria-label', 'Flovo-Bot: Neu heute' + (neu ? ' – ' + neu + ' ungelesen' : ''));
    btn.classList.toggle('hat-neues', !!neu);
    if (!panel.hidden) render(d);
  }

  function liste(titel, items, leer) {
    const sec = el('div', null, 'fb-sec');
    sec.append(el('h4', titel));
    if (!items.length) { sec.append(el('p', leer, 'fb-leer')); return sec; }
    const ul = el('ul'); const s = gesehen();
    for (const x of items) {
      const t = x.t;
      const li = el('li', null, s.has(t.id) ? '' : 'neu');
      const meta = el('small', [wann(t.datum), t.quelle?.name].filter(Boolean).join(' · '));
      if (t.heikel) meta.append(el('em', ' ⚠️ heikel'));
      const titelEl = t.quelle?.url ? Object.assign(el('a', t.xy), {href:t.quelle.url, target:'_blank', rel:'noopener'}) : el('span', t.xy);
      li.append(meta, titelEl);
      ul.append(li);
    }
    sec.append(ul);
    return sec;
  }

  function render(d = daten()) {
    panel.replaceChildren();
    const head = el('div', null, 'fb-head');
    const av = el('img'); av.src = 'flovo-bot.png'; av.alt = ''; av.width = 44; av.height = 44;
    const txt = el('div');
    txt.append(el('b', 'Moin! Das ist neu für dich'), el('small', new Date().toLocaleDateString('de-DE', {weekday:'long', day:'numeric', month:'long'}) + ' · nach deinen Schwerpunkten'));
    const zu = el('button', '✕', 'fb-zu'); zu.type = 'button'; zu.setAttribute('aria-label', 'Schließen');
    zu.addEventListener('click', () => schliessen(true));
    head.append(av, txt, zu);
    const body = el('div', null, 'fb-body');
    body.append(
      liste('📰 News', d.news, 'Heute noch keine passenden Meldungen – schau später wieder rein.'),
      liste('⚡ Updates der KI-Anbieter', d.updates, 'Keine neuen Anbieter-Updates in den letzten drei Tagen.'));
    const kira = el('div', null, 'fb-sec fb-kira');
    kira.append(el('h4', '✨ Neu in KIRA'));
    const ul = el('ul'); const s = gesehen();
    for (const [datum, icon, titel, text, ziel] of KIRA_NEU) {
      const li = el('li', null, s.has('kira-' + datum + titel) ? '' : 'neu');
      li.append(el('small', wann(datum)));
      const b = el(ziel ? 'a' : 'span', icon + ' ' + titel, 'fb-kira-t');
      if (ziel) { b.href = '#' + ziel; b.dataset.go = ziel; b.addEventListener('click', () => schliessen(false)); }
      li.append(b, el('p', text));
      ul.append(li);
    }
    kira.append(ul);
    body.append(kira);
    const fuss = el('div', null, 'fb-fuss');
    const daily = el('a', 'Daily öffnen und Post daraus machen →', 'fb-cta'); daily.href = '#vertrieb'; daily.dataset.go = 'vertrieb';
    daily.addEventListener('click', () => schliessen(false));
    const markt = el('a', 'Alle News ↗', 'fb-link'); markt.href = '#markt';
    markt.addEventListener('click', e => { e.preventDefault(); schliessen(false); document.querySelector('.hero [data-market-shortcut]')?.click(); });
    fuss.append(daily, markt);
    panel.append(head, body, fuss);
  }

  function oeffnen() {
    render(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect();
    panel.style.setProperty('--fb-top', Math.round(r.bottom + 10) + 'px');
    panel.style.setProperty('--fb-left', Math.round(r.left) + 'px');
    panel.querySelector('.fb-zu').focus({preventScroll:true});
    // Beim Öffnen gilt alles als gesehen; die Markierung bleibt bis zum Schließen sichtbar.
    store.set(SEEN, [...new Set([...store.get(SEEN, []), ...eintraege])].slice(-400));
    badge.hidden = true; btn.classList.remove('hat-neues');
  }
  function schliessen(fokus) {
    if (panel.hidden) return;
    panel.hidden = true; btn.setAttribute('aria-expanded', 'false');
    if (fokus) btn.focus({preventScroll:true});
    badgeSetzen();
  }
  btn.addEventListener('click', () => panel.hidden ? oeffnen() : schliessen(true));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') schliessen(true); });
  document.addEventListener('click', e => { if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) schliessen(false); });
  window.addEventListener('resize', () => schliessen(false));
  document.addEventListener('kompass:radar', badgeSetzen);
  document.addEventListener('kompass:feeds', badgeSetzen);
  badgeSetzen();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
