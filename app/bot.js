// Flovo-Bot: kleiner Avatar neben dem Logo. Ein Klick zeigt, was heute neu ist –
// News und Anbieter-Updates nach deinen Schwerpunkten und die letzten Neuerungen in KIRA.
(() => {
'use strict';
const SEEN = 'kira-bot-gesehen';
const KIRA_NEU = [
  ['2026-12-18', '🎯', 'Diese Woche ausprobieren', 'Tipp unter einer Meldung auf die Wochenliste setzen, testen, Ergebnis notieren. Daraus wird dein echtes Erlebnis im LinkedIn-Post.', 'radar'],
  ['2026-12-09', '▶️', 'Die Woche in 60 Sekunden', 'Im Kompass: Story zum Durchtippen mit Kompass, dem Wichtigsten, Heiß gerade, Fazit und fertigem Post-Hook. Gedrückt halten zum Lesen.', 'radar'],
  ['2026-12-04', '🍏', 'Apple-Kalender', 'Geplante LinkedIn-Posts landen über die KIRA-Mac-App in iCloud: vier Kalender, eine Farbe je Status, auf allen Apple-Geräten.', 'vertrieb'],
  ['2026-12-04', '📅', 'LinkedIn-Kalender', 'Posts planen, verschieben, mit Claude einen 4-Wochen-Plan machen und Erinnerungen in den iPhone-Kalender schicken.', 'vertrieb'],
  ['2026-12-04', '💬', 'Flovo-Bot beantwortet Fragen', 'Unten rechts: Er kennt alles in KIRA, merkt fehlende Themen vor und zeigt dir hier, was neu ist.'],
  ['2026-12-04', '🧭', 'KI-Guide', 'Alle KIs und Modelle erklärt: Finder, Steckbriefe, Duell, Quiz und 25 Fragen.', 'kiguide'],
  ['2026-12-04', '✍️', 'LinkedIn in Schritten', 'Ideen finden, Post bauen, prüfen, im Kalender planen – plus Profil & Stimme. Jede News hat jetzt einen Post-Knopf.', 'vertrieb'],
  ['2026-12-04', '🧠', 'Wochen-Quiz', 'Im Wochenrückblick: 5 Fragen zu den News der Woche.'],
  ['2026-12-03', '📦', 'Amazon als Modell', 'Amazon Nova, Alexa+ und das offene Modell Ergo jetzt eigene Auswahl in „Modelle & Updates“; doppelte Meldungen werden zusammengefasst.', 'modelle'],
  ['2026-12-02', '🧭', 'Modelle & Updates', 'Claude, ChatGPT, Gemini & Co. einzeln: offizielle Updates und Presse pro Modell.', 'modelle'],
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
  (document.getElementById('fb-neuview') || document.body).append(panel);

  let eintraege = [];
  const gesehen = () => new Set(store.get(SEEN, []));
  let modell = store.get('kira-bot-modell', '');
  const R = () => window.kompassRadar;
  const modellInfo = () => R()?.modelle?.find(m => m.id === modell);
  function daten() {
    const P = window.kompassPrompts;
    let d = {news:[], updates:[]};
    if (modell && modellInfo()) {
      const t = x => { const a = R().anzeigeTitel(x.item); return {t:{id:'m-' + R().keyOf(x.item), xy:a.titel, datum:x.item.date,
        quelle:{name:a.medium || x.item.source || x.item.provider, url:/^https:\/\//.test(x.item.url || '') ? x.item.url : ''}}}; };
      const liste = R().modellItems(modell, 7);
      return {news:liste.filter(x => x.art === 'news').slice(0, 5).map(t), updates:liste.filter(x => x.art === 'update').slice(0, 5).map(t)};
    }
    try {
      const fokus = store.get('kompass-prompts', {}).fokus;
      if (P) d = P.daily(P.alleThemen(), Array.isArray(fokus) && fokus.length ? fokus : P.FOKUS_DEFAULT);
    } catch {}
    return {news:d.news.slice(0, 4), updates:d.updates.slice(0, 4)};
  }
  const wann = iso => { const n = Math.round((new Date(new Date().toLocaleDateString('sv')) - new Date(String(iso).slice(0, 10))) / 864e5); return !Number.isFinite(n) ? '' : n <= 0 ? 'Heute' : n === 1 ? 'Gestern' : 'vor ' + n + ' Tagen'; };

  function badgeSetzen() {
    const d = daten();
    const basis = modell ? (() => { const m = modell; modell = ''; const x = daten(); modell = m; return x; })() : d;
    eintraege = [...basis.news, ...basis.updates].map(x => x.t.id).concat(KIRA_NEU.map(k => 'kira-' + k[0] + k[2]));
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
    const mi = modellInfo();
    txt.append(el('b', mi ? 'Neu bei ' + mi.name : 'Moin! Das ist neu für dich'), el('small', new Date().toLocaleDateString('de-DE', {weekday:'long', day:'numeric', month:'long'}) + (mi ? ' · ' + mi.firma + ', letzte 7 Tage' : ' · nach deinen Schwerpunkten')));
    const zu = el('button', '✕', 'fb-zu'); zu.type = 'button'; zu.setAttribute('aria-label', 'Schließen');
    zu.addEventListener('click', () => schliessen(true));
    head.append(av, txt, zu);
    const wahl = el('div', null, 'fb-modelle'); wahl.setAttribute('role', 'group'); wahl.setAttribute('aria-label', 'Modell wählen');
    for (const m of [{id:'', name:'Alle', zeichen:'✨'}, ...(R()?.modelle || [])]) {
      const b = el('button', m.zeichen + ' ' + m.name, m.id === modell ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-pressed', String(m.id === modell));
      b.addEventListener('click', () => { modell = m.id; store.set('kira-bot-modell', modell); render(); wahl.scrollLeft = 0; panel.querySelector('.fb-modelle .on')?.scrollIntoView({inline:'nearest', block:'nearest'}); });
      wahl.append(b);
    }
    const body = el('div', null, 'fb-body');
    body.append(
      liste(mi ? '⚡ Updates von ' + mi.firma : '⚡ Updates der KI-Anbieter', d.updates, mi ? 'Keine offiziellen Updates in den letzten 7 Tagen.' : 'Keine neuen Anbieter-Updates in den letzten drei Tagen.'),
      liste(mi ? '📰 News zu ' + mi.name : '📰 News', d.news, mi ? 'Keine Presseberichte in den letzten 7 Tagen.' : 'Heute noch keine passenden Meldungen – schau später wieder rein.'));
    const alle = el('a', mi ? 'Alles zu ' + mi.name + ' (30 Tage) →' : 'Alle Modelle im Überblick →', 'fb-alle'); alle.href = '#modelle';
    alle.addEventListener('click', e => { e.preventDefault(); schliessen(false); R()?.zeigeModell(modell || undefined); });
    body.append(alle);
    const kira = el('div', null, 'fb-sec fb-kira');
    kira.append(el('h4', '✨ Neu in KIRA'));
    const ul = el('ul'); const s = gesehen();
    for (const [datum, icon, titel, text, ziel] of KIRA_NEU) {
      const li = el('li', null, s.has('kira-' + datum + titel) ? '' : 'neu');
      li.append(el('small', wann(datum)));
      const b = el(ziel ? 'a' : 'span', icon + ' ' + titel, 'fb-kira-t');
      if (ziel === 'modelle') { b.href = '#modelle'; b.addEventListener('click', e => { e.preventDefault(); schliessen(false); R()?.zeigeModell(); }); }
      else if (ziel) { b.href = '#' + ziel; b.dataset.go = ziel; b.addEventListener('click', () => schliessen(false)); }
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
    panel.append(head, wahl, body, fuss);
  }

  function oeffnen() {
    R()?.loadFeeds?.();
    render(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect();
    panel.style.setProperty('--fb-top', Math.round(r.bottom + 10) + 'px');
    panel.style.setProperty('--fb-left', Math.round(r.left) + 'px');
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
  btn.addEventListener('click', () => window.flovoBotOpen ? window.flovoBotOpen('', 'neu') : (panel.hidden ? oeffnen() : schliessen(true)));
  window.kiraNeu = {open: oeffnen, close: () => schliessen(false)};
  document.addEventListener('keydown', e => { if (e.key === 'Escape') schliessen(true); });
  document.addEventListener('click', e => { if (!panel.hidden && e.target.isConnected && !panel.contains(e.target) && !btn.contains(e.target) && !e.target.closest('#fb-panel')) schliessen(false); });
  document.addEventListener('kompass:radar', badgeSetzen);
  document.addEventListener('kompass:feeds', badgeSetzen);
  badgeSetzen();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
