import {editorialDate, releases, sources, marketNews, marketSources, germanSource, praxisFor, allPraxisAreas, nutzbarDE, nutzbarLabels, PROBEN_MAX, probeMoeglich, offeneProben, probeDazu, probeFertig} from './radar-data.js';
window.KIRA_RELEASES = releases;

const select = id => document.getElementById(id);
const element = (tag,text,cls) => {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (cls) result.className = cls;
  return result;
};
const formatDate = date => new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin'}).format(new Date(date));
const safeUrl = value => {
  try { const url = new URL(value); return url.protocol==='https:' ? url.href : null; }
  catch { return null; }
};
const keyOf = item => [item.provider,item.date,item.title].join('|');
let saved = new Map();
try { saved = new Map(JSON.parse(localStorage.getItem('ki-radar-saved') || '[]')); } catch {}
const liveFeeds = {live:null,market:null};
let view = 'brief';

function link(text,href) {
  const a = element('a',text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function sourceActions(url, originalUrl = url, knownGerman = false) {
  const actions = element('div',null,'radar-source-actions');
  if (!safeUrl(originalUrl)) return actions;
  const german = knownGerman ? {kind:'original'} : germanSource(url);
  if (german?.kind === 'original') {
    const a = link('Artikel lesen (deutsch) ↗',originalUrl); a.dataset.orig = '1';
    actions.append(a);
    return actions;
  }
  // Deutsch zuerst, das Original nur als kleiner Zusatz
  if (german) {
    const translated = link(german.kind === 'edition' ? 'Deutsche Fassung lesen ↗' : 'Artikel auf Deutsch ↗',german.url);
    translated.dataset.orig = '1';
    if (german.kind === 'machine') {
      translated.title = 'Automatisch übersetzt über Google Übersetzer';
      translated.setAttribute('aria-label','Artikel auf Deutsch · automatisch übersetzt über Google');
    }
    actions.append(translated);
  }
  const original = link(german ? 'Original (englisch)' : 'Quelle öffnen ↗',originalUrl);
  original.dataset.orig = '1';
  if (german) original.className = 'radar-orig-link';
  actions.append(original);
  return actions;
}

document.querySelectorAll('#radar [data-radar-panel="grok"] a, #radar [data-radar-panel="sales"] a').forEach(anchor=>{
  const actions = sourceActions(anchor.href);
  const original = actions.querySelector('a');
  if (original) original.textContent = anchor.textContent;
  anchor.replaceWith(actions);
});

async function copyText(text, button) {
  const done = label => { const old = button.dataset.label || button.textContent; button.dataset.label = old; button.textContent = label; setTimeout(()=>{ button.textContent = old; },1600); };
  try { await navigator.clipboard.writeText(text); done('Kopiert ✓'); }
  catch {
    const area = element('textarea');
    area.value = text; area.setAttribute('readonly',''); area.style.position = 'fixed'; area.style.opacity = '0';
    document.body.append(area); area.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    area.remove();
    done(ok ? 'Kopiert ✓' : 'Bitte markieren und kopieren');
  }
}

// Für jede Meldung: Einordnung, Ablauf in drei Schritten und ein fertiger Prompt.
function praxisBlock(item) {
  const area = praxisFor(item);
  const box = element('details',null,'radar-check praxis');
  const summary = element('summary');
  summary.append(element('span','Für den Betrieb','praxis-label'),element('span','Ablauf & Prompt','praxis-area'));
  box.append(summary);
  if (item.impact) box.append(element('p',item.impact,'radar-impact'));
  const steps = element('ol',null,'praxis-steps');
  for (const step of area.steps) steps.append(element('li',step));
  box.append(element('h4','Ablauf','praxis-head'),steps,element('h4','Prompt zum Kopieren','praxis-head'));
  const prompt = element('pre',area.prompt,'praxis-prompt');
  const copy = element('button','Prompt kopieren','button praxis-copy');
  copy.type = 'button';
  copy.addEventListener('click',()=>copyText(area.prompt,copy));
  box.append(prompt,copy);
  return box;
}

function newsCard(item) {
  const node = element('article',null,'card');
  const meta = element('div',null,'radar-meta');
  meta.append(element('span',item.provider,'badge'),element('span',formatDate(item.date),'radar-date'));
  if (item.type) meta.append(element('span',item.type,'badge'));
  const area = praxisFor(item);
  node.classList.add('tone-'+area.tone);
  meta.append(element('span',area.label,'area-chip'));
  if (window.kompassNeu?.has('news',keyOf(item))) { node.classList.add('is-new'); meta.prepend(element('span','Neu','badge new-badge')); }
  const de = nutzbarDE(item);
  if (de) { const m = element('span',nutzbarLabels[de],'badge de-badge de-'+de); m.title = {ja:'In Deutschland nutzbar',teils:'In Deutschland nur teilweise nutzbar (z. B. nur in bestimmten Tarifen)',nein:'In Deutschland noch nicht nutzbar',offen:'Ob und wann es in Deutschland kommt, ist offen'}[de]; meta.append(m); }
  const kz = kurzFuer(item.url,item.date);
  if (kz) meta.append(ampel(kz.quelle));
  if (item.url) { node.dataset.url = item.url; if (gelesen.has(item.url)) node.classList.add('gelesen'); }
  node.append(meta,element('h3',item.title_de || item.title));
  if (kz) node.append(sterne(kz.relevanz,kz.bereich));
  if (item.title_de && item.title_de !== item.title && !/^Google News/.test(item.source || '')) node.append(element('small','Original: '+item.title,'mo-orig'));
  if (item.status) node.append(element('p',item.status,'radar-date'));
  const text = item.summary_de || item.summary;
  if (kz) node.append(kurzBlock(kz,item));
  else if (text) node.append(element('p',text,'radar-summary'));
  else if (item.language !== 'de') node.append(element('p','Zu dieser Meldung liefert die Quelle nur die Überschrift. Tipp auf „Artikel auf Deutsch“ für den ganzen Text.','radar-date'));
  if (!kz && item.summary_quelle === 'uebersetzt') node.append(element('small','Automatisch übersetzter Anriss der Quelle','mo-orig'));
  node.append(praxisBlock(item));
  if (item.source) node.append(element('p',item.source,'radar-date'));
  const footer = element('div',null,'card-actions');
  if (erklaerungFuer(item.url)) {
    const erkl = element('button','📖 Richtig erklärt','button erkl-btn'); erkl.type = 'button';
    erkl.addEventListener('click',()=>openHot({provider:item.provider || item.source || '', date:item.date, type:item.type, title:item.title_de || item.title, summary:item.summary_de || item.summary || '', impact:item.impact, url:item.url, language:item.language}));
    footer.append(erkl);
  }
  if (safeUrl(item.url)) footer.append(sourceActions(item.url,item.originalUrl,item.language==='de'));
  const key = keyOf(item);
  const button = element('button',saved.has(key) ? 'Gemerkt ✓' : 'Merken','button');
  button.type = 'button';
  button.setAttribute('aria-pressed',String(saved.has(key)));
  button.addEventListener('click',()=>{
    if (saved.has(key)) saved.delete(key); else saved.set(key,item);
    try { localStorage.setItem('ki-radar-saved',JSON.stringify([...saved])); } catch {}
    if (view==='saved') { renderProviderOptions(); render(); }
    else {
      button.textContent = saved.has(key) ? 'Gemerkt ✓' : 'Merken';
      button.setAttribute('aria-pressed',String(saved.has(key)));
    }
  });
  footer.append(button);
  const post = element('button','✍️ LinkedIn-Post','button rb-post');
  post.type = 'button';
  post.title = 'Aus dieser Meldung einen LinkedIn-Post bauen';
  post.addEventListener('click',()=>window.kiraPostAus?.(item));
  footer.append(post);
  node.append(footer);
  return node;
}

const feedPanels = {
  live:{button:'radar-refresh',status:'radar-live-status',list:'radar-source-list',sources},
  market:{button:'radar-market-refresh',status:'radar-market-status',list:'radar-market-sources',sources:marketSources}
};

function renderCards(id,items,empty) {
  select(id).replaceChildren(...(items.length ? items.map(newsCard) : [element('p',empty,'notice')]));
}

// Frische Meldungen seit dem redaktionellen Stand: kommen automatisch aus den Live-Feeds und der täglichen Internet-Suche
function frischeMeldungen() {
  const alle = [...(liveFeeds.live?.items||[]),...(liveFeeds.market?.items||[])].filter(i=>i.date > editorialDate && (i.summary_de || i.summary));
  const bekannt = new Set([...releases,...marketNews].map(i=>String(i.title).toLowerCase().slice(0,40)));
  const gesehen = new Set();
  return alle.filter(i=>{
    const k = String(i.title_de || i.title).toLowerCase().replace(/\s[-–]\s[^-–]{2,60}$/,'').slice(0,40);
    if (bekannt.has(k) || gesehen.has(k) || gesehen.has(i.url)) return false;
    gesehen.add(k); gesehen.add(i.url); return true;
  }).sort((a,b)=>String(b.date).localeCompare(String(a.date)) || (b.web?1:0)-(a.web?1:0));
}
function renderAktuell(match, type) {
  let box = document.getElementById('radar-aktuell');
  if (!box) {
    box = element('section',null,'radar-aktuell'); box.id = 'radar-aktuell';
    select('radar-news').before(box);
  }
  const items = type ? [] : sortiere(frischeMeldungen().filter(match));
  if (!items.length) {
    box.replaceChildren(...(liveFeeds.live || liveFeeds.market ? [] : [element('p','Neueste Meldungen werden geladen …','notice')]));
    return;
  }
  const mehr = items.length > 12;
  const grid = element('div',null,'grid');
  grid.append(...items.slice(0,12).map(newsCard));
  const details = element('details',null,'aktuell-details');
  details.open = !box.querySelector('details') || box.querySelector('details').open;
  details.append(element('summary','🆕 '+items.length+' neue Einzelmeldungen seit '+formatDate(editorialDate)+' lesen'),element('p','Automatisch aus Live-Quellen und der täglichen Internet-Suche, jeweils mit deutscher Kurzfassung.','notice'),grid);
  if (mehr) details.append(element('p','+ '+(items.length-12)+' weitere unter „Live-Quellen“ und „KI-Markt & News“.','notice'));
  box.replaceChildren(details);
}
document.addEventListener('kompass:feeds',()=>{ aktualisiereStand(); if (view==='brief' || view==='alle') render(); });

// „Das Wichtigste auf einen Blick“: von Claude geschriebenes Briefing aller Meldungen als wischbares Story-Deck
let uebersicht = null;
const vorZeit = iso => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso)) / 6e4));
  if (min < 2) return 'gerade eben';
  if (min < 60) return 'vor ' + min + ' Min.';
  if (min < 48 * 60) return 'vor ' + Math.round(min / 60) + ' Std.';
  return 'vor ' + Math.round(min / 1440) + ' Tagen';
};
function aktualisiereStand() {
  const zeiten = [liveFeeds.live?.checkedAt, liveFeeds.market?.checkedAt, uebersicht?.erstellt].filter(Boolean).map(z => new Date(z).getTime());
  const sub = document.getElementById('radar-sub');
  if (!sub || !zeiten.length) return;
  const neuest = new Date(Math.max(...zeiten)).toISOString();
  const alt = (Date.now() - new Date(neuest)) / 36e5 > 30;
  sub.replaceChildren(element('span',null,'stand-punkt' + (alt ? ' alt' : '')),document.createTextNode(' Aktualisiert ' + vorZeit(neuest) + (alt ? '. GitHub verzögert die nächste Prüfung gerade.' : ' · wird täglich geprüft')));
}
function renderUebersicht() {
  let box = document.getElementById('radar-uebersicht');
  if (!box) { box = element('section',null,'radar-uebersicht'); box.id = 'radar-uebersicht'; select('radar-hot').querySelector('.pulse').after(box); }
  box.hidden = !uebersicht;
  if (!uebersicht || box.dataset.sig === uebersicht.erstellt) { aktualisiereStand(); return; }
  box.dataset.sig = uebersicht.erstellt;
  const worte = [uebersicht.satz,uebersicht.fazit,...uebersicht.kacheln.flatMap(k=>k.punkte)].join(' ').split(/\s+/).length;
  const head = element('div',null,'uv-head');
  const hoeren = element('button','▶︎ Anhören','uv-play'); hoeren.type = 'button'; hoeren.id = 'uv-play';
  hoeren.addEventListener('click',()=>briefingVorlesen(hoeren));
  const stimmeBtn = element('button','⚙︎ Stimme','uv-play uv-stimme'); stimmeBtn.type = 'button'; stimmeBtn.addEventListener('click',()=>stimmeDialog(hoeren));
  head.append(element('span','⚡ Dein Briefing','uv-kicker'),hoeren,stimmeBtn,element('span','⏱ '+Math.max(1,Math.round(worte/190))+' Min. · '+uebersicht.anzahl+' Meldungen · '+vorZeit(uebersicht.erstellt),'uv-pill'));
  const parts = [head];
  if (uebersicht.satz) parts.push(element('p',uebersicht.satz,'uv-satz'));
  const deck = element('div',null,'uv-deck'), dots = element('div',null,'uv-dots');
  uebersicht.kacheln.forEach((k,index)=>{
    const tile = element('article',null,'uv-kachel uv-t'+(index%6));
    const top = element('div',null,'uv-top');
    top.append(element('span',k.icon,'uv-icon'),element('h4',k.thema),element('span',String(index+1)+'/'+(uebersicht.kacheln.length + (uebersicht.fazit?1:0)),'uv-num'));
    const ul = element('ul'); for (const p of k.punkte) ul.append(element('li',p));
    tile.append(top,ul); deck.append(tile); dots.append(element('i'));
  });
  if (uebersicht.fazit) {
    const tile = element('article',null,'uv-kachel uv-fazit-card');
    const top = element('div',null,'uv-top');
    top.append(element('span','💡','uv-icon'),element('h4','Für dich'),element('span',(uebersicht.kacheln.length+1)+'/'+(uebersicht.kacheln.length+1),'uv-num'));
    tile.append(top,element('p',uebersicht.fazit)); deck.append(tile); dots.append(element('i'));
  }
  const sync = () => {
    const cards = [...deck.children]; const mitte = deck.scrollLeft + deck.clientWidth / 2;
    let aktiv = 0, best = Infinity;
    cards.forEach((c,i)=>{ const d = Math.abs(c.offsetLeft - deck.offsetLeft + c.offsetWidth / 2 - mitte); if (d < best) { best = d; aktiv = i; } });
    [...dots.children].forEach((d,i)=>d.classList.toggle('on',i===aktiv));
  };
  deck.addEventListener('scroll',()=>requestAnimationFrame(sync),{passive:true});
  parts.push(deck,dots);
  box.replaceChildren(...parts); sync();
  aktualisiereStand();
}
fetch('radar-digest.json',{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():null).then(d=>{
  if (d?.kacheln?.length) { uebersicht = d; window.KIRA_DIGEST = d; renderUebersicht(); verteileNeues(); document.dispatchEvent(new CustomEvent('kompass:digest')); if (view==='brief') renderHome(); if (d.heiss?.length) renderHotDeck(d.heiss.map(x=>({provider:x.anbieter,date:x.datum,type:x.typ,title:x.titel,summary:x.text,impact:x.warum,url:x.url,hot:true}))); }
}).catch(()=>{});

// ===== „Richtig erklärt“: Hintergrund, Bedeutung und Begriffe zu wichtigen Meldungen und neuen Modellen =====
let erklaert = {news:{}, modelle:{}};
const modellSchluessel = name => String(name ?? '').replace(/\s+/g,' ').trim().slice(0,60).toLowerCase().replace(/[^a-z0-9äöüß.]+/g,'-');
const erklaerungFuer = url => url ? erklaert.news?.[url] : null;
fetch('radar-erklaert.json',{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():null).then(d=>{
  if (!d?.news) return;
  erklaert = d; window.KIRA_ERKLAERT = d;
  verteileNeues();
  if (view==='alle') render();
  if (view==='brief') renderKompassAuswahl();
}).catch(()=>{});
function erklBlock(titel, inhalt) {
  const s = element('section',null,'erkl-block');
  s.append(element('h4',titel));
  if (Array.isArray(inhalt)) { const ul = element('ul'); for (const x of inhalt) ul.append(element('li',x)); s.append(ul); }
  else s.append(element('p',inhalt));
  return s;
}
function erklQuellen(qs) {
  if (!qs?.length) return null;
  const s = element('section',null,'erkl-block erkl-quellen');
  s.append(element('h4','Quellen'));
  for (const q of qs) { const a = link((q.titel || new URL(q.url).hostname) + ' ↗', q.url); s.append(a); }
  return s;
}
function erklaerungNews(e) {
  const box = element('div',null,'erkl');
  box.append(element('span','📖 Richtig erklärt','erkl-tag'),element('p',e.kurz,'erkl-kurz'));
  box.append(erklBlock('Worum es geht',e.worum));
  if (e.hintergrund) box.append(erklBlock('Hintergrund',e.hintergrund));
  box.append(erklBlock('Warum das wichtig ist',e.wichtig));
  if (e.fuerDich?.length) box.append(erklBlock('Was heißt das für dich?',e.fuerDich));
  if (e.begriffe?.length) {
    const s = element('section',null,'erkl-block');
    s.append(element('h4','Begriffe kurz erklärt'));
    const dl = element('dl',null,'erkl-begriffe');
    for (const b of e.begriffe) dl.append(element('dt',b.begriff),element('dd',b.erklaerung));
    s.append(dl); box.append(s);
  }
  if (e.offen) box.append(erklBlock('Noch offen',e.offen));
  const q = erklQuellen(e.quellen); if (q) box.append(q);
  return box;
}
function erklaerungModell(e) {
  const box = element('div',null,'erkl');
  box.append(element('span','📖 Steckbrief','erkl-tag'),element('p',e.kurz,'erkl-kurz'),erklBlock('Was ist das?',e.was));
  if (e.staerken?.length) box.append(erklBlock('Stärken',e.staerken));
  if (e.grenzen?.length) box.append(erklBlock('Grenzen',e.grenzen));
  if (e.wofuer?.length) box.append(erklBlock('Wofür du es nutzen kannst',e.wofuer));
  if (e.zugang) box.append(erklBlock('Zugang & Preis',e.zugang));
  if (e.vergleich) box.append(erklBlock('Im Vergleich',e.vergleich));
  const q = erklQuellen(e.quellen); if (q) box.append(q);
  return box;
}
// Ohne fertige Erklärung: ein Prompt, mit dem Claude die Meldung genauso gründlich erklärt
function erklaerPrompt(item) {
  return `Erkläre mir diese KI-Meldung richtig, auf Deutsch und in einfachen Worten. Ich bin E-Commerce- und Digital-Sales-Manager bei einem Fahrrad- und E-Bike-Händler (Onlineshop, Marketing, Social Media, ERP) und kein Entwickler.

Meldung: ${item.title_de || item.title}${item.provider ? ' (' + item.provider + (item.date ? ', ' + item.date : '') + ')' : ''}
${item.summary_de || item.summary ? 'Kurzfassung: ' + (item.summary_de || item.summary) + '\n' : ''}${item.url ? 'Quelle: ' + item.url + '\n' : ''}
Recherchiere im Netz nach und gliedere so:
1. In einem Satz: Was ist passiert?
2. Worum es genau geht (Zahlen, Preise, Termine)
3. Hintergrund: Wie kam es dazu, wer steckt dahinter?
4. Warum ist das wichtig?
5. Was heißt das konkret für meinen Onlineshop, Marketing oder Vertrieb?
6. Fachbegriffe kurz erklärt
7. Was ist noch unklar?
Nenne deine Quellen und kennzeichne Unbelegtes.`;
}
function openSteckbrief(name, e) {
  const dialog = select('hot-dialog'), body = select('hot-dialog-body');
  const head = element('div',null,'begriff-dialog-head');
  const t = element('div');
  t.append(element('span',(e.anbieter || 'Neues Modell') + ' · Steckbrief','hot-dialog-meta'),element('h3',name));
  const close = element('button','✕','begriff-close'); close.type = 'button'; close.setAttribute('aria-label','Schließen');
  close.addEventListener('click',()=>dialog.close());
  head.append(t,close);
  body.replaceChildren(head,erklaerungModell(e));
  body.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
}

function render() {
  const query = select('radar-search').value.toLowerCase().trim();
  const provider = select('radar-provider').value;
  const type = select(view==='market' ? 'radar-market-type' : 'radar-type').value;
  const match = item => (!provider || item.provider===provider)
    && [item.title,item.title_de,item.summary,item.summary_de,kurzFuer(item.url,item.date)?.was,item.impact,item.provider,item.source].filter(Boolean).join(' ').toLowerCase().includes(query);
  const refined = items => items.filter(item=>match(item)&&(!type || item.type===type));
  if (view==='market') {
    renderCards('radar-market-news',refined(marketNews),'Keine passenden Meldungen im Marktbriefing.');
    const items = liveFeeds.market?.items || [];
    renderCards('radar-market-live',type ? [] : items.filter(match),
      type ? 'Der Themenfilter gilt für das redaktionelle Marktbriefing.' : liveFeeds.market ? 'Keine passenden Live-Meldungen. Die Pressequellen findest du unten.' : '');
  }
  if (view==='live') renderCards('radar-live-news',(liveFeeds.live?.items||[]).filter(match),liveFeeds.live ? 'Keine passenden Live-Meldungen. Die Quellen findest du unten.' : '');
  if (view==='alle') renderAktuell(match, type);
  if (view==='brief') renderHome();
  if (view==='alle') renderCards('radar-news',sortiere(refined([...releases].sort((a,b)=>b.date.localeCompare(a.date)))),'Keine passenden Meldungen.');
  if (view==='rang') renderRangliste();
  if (view==='alle') beobachteGelesen();
  if (view==='saved') renderCards('radar-saved',[...saved.values()].filter(match),'Keine passenden Meldungen in deiner Merkliste.');
  if (view==='betrieb') renderBetrieb(match);
  if (view==='woche') renderWoche();
  if (view==='modelle') renderModelle();
  renderHero();
}

// ===== Startseite: Briefing, Heiß gerade, Kompass, Neu in KIRA =====
let pulseSig = '';
function renderHome() {
  renderUebersicht();
  const sig = [liveFeeds.live?.checkedAt, liveFeeds.market?.checkedAt, uebersicht?.erstellt].join('|');
  if (sig !== pulseSig) { pulseSig = sig; renderPulse(); }
  storyKnopf();
  renderNeu();
  renderProben();
  renderDossiers();
  renderAusblick();
  const n = frischeMeldungen().length + releases.length;
  const offen = ungelesen();
  select('home-alle-zahl').textContent = 'Alle ' + n + ' News ansehen' + (offen ? ' · ' + offen + ' ungelesen' : '');
  beobachteGelesen();
}
// ===== Die Woche in 60 Sekunden: Story aus dem Briefing (Kompass, Wichtigstes, Heiß gerade, Fazit, Post-Idee) =====
const STORY_KEY = 'kira-story-gesehen', STORY_MS = 7500;
let story = null;
function storyFolien() {
  const u = uebersicht;
  if (!u) return [];
  const folien = [];
  const wann = d => { const n = tageSeit(d); return n <= 0 ? 'heute' : n === 1 ? 'gestern' : 'vor ' + n + ' Tagen'; };
  if (kompassStand) {
    const {weights, total, leader} = kompassStand, basis = kompassBasis();
    const f = element('div',null,'st-inhalt');
    const h = element('h2','Die Nadel zeigt auf '); h.append(element('em',leader.label));
    f.append(element('span','🧭 Dein Kompass','st-kicker'),h);
    if (u.kompass?.satz) f.append(element('p',u.kompass.satz,'st-lead'));
    const bars = element('div',null,'st-bars');
    for (const axis of axes) {
      const share = Math.round(weights[axis.key] / total * 100);
      const row = element('div',null,'st-bar' + (axis===leader ? ' lead' : ''));
      const track = element('span',null,'st-track'), fill = element('i'); fill.style.setProperty('--w', share + '%'); track.append(fill);
      const wert = element('b',share + ' %');
      if (basis) { const d = Math.round(share - basis.anteile[axis.key]); if (Math.abs(d) >= 2) wert.append(element('small',(d > 0 ? ' ▲' : ' ▼') + Math.abs(d), d > 0 ? 'k-up' : 'k-down')); }
      row.append(element('span',axis.short || axis.label),track,wert); bars.append(row);
    }
    f.append(bars);
    const achse = u.kompass?.achsen?.[ACHS_NAME[leader.key]];
    if (achse) f.append(element('p',achse,'st-klein'));
    folien.push({ton:'kompass', el:f});
  }
  if (u.satz || u.kacheln?.length) {
    const f = element('div',null,'st-inhalt');
    f.append(element('span','⚡ Das Wichtigste','st-kicker'));
    if (u.satz) f.append(element('h2',u.satz,'st-satz'));
    const ul = element('ul',null,'st-liste');
    for (const k of (u.kacheln || []).slice(0,3)) { const li = element('li'); li.append(element('span',k.icon,'st-icon')); const t = element('div'); t.append(element('b',k.thema),element('span',k.punkte[0])); li.append(t); ul.append(li); }
    f.append(ul);
    folien.push({ton:'satz', el:f});
  }
  const heiss = (u.heiss || []).slice(0,4);
  heiss.forEach((x,i)=>{
    const f = element('div',null,'st-inhalt');
    f.append(element('span','🔥 Heiß gerade · ' + (i+1) + ' von ' + heiss.length,'st-kicker'));
    f.append(element('span',[x.anbieter, wann(x.datum), x.typ].filter(Boolean).join(' · '),'st-meta'),element('h2',x.titel));
    const w = element('div',null,'st-warum'); w.append(element('b','Was heißt das für dich?'),element('p',x.warum)); f.append(w);
    const mehr = element('button','Ganze Meldung →','st-btn ghost'); mehr.type = 'button';
    mehr.addEventListener('click',()=>{ storySchliessen(); openHot({provider:x.anbieter,date:x.datum,type:x.typ,title:x.titel,summary:x.text,impact:x.warum,url:x.url,hot:true}); });
    f.append(mehr);
    folien.push({ton:'heiss t' + (i % 4), el:f, url:x.url});
  });
  if (u.fazit) {
    const f = element('div',null,'st-inhalt');
    f.append(element('span','💡 Für dich diese Woche','st-kicker'),element('h2',u.fazit,'st-satz'));
    folien.push({ton:'fazit', el:f});
  }
  const idee = u.neu?.linkedin?.[0];
  const f = element('div',null,'st-inhalt');
  if (idee) {
    f.append(element('span','✍️ Dein Post dazu','st-kicker'),element('h2','„' + idee.hook.replace(/[„“"]/g,'') + '“','st-hook'));
    if (idee.winkel) f.append(element('span',idee.winkel,'st-chip'));
  } else f.append(element('span','✅ Fertig','st-kicker'),element('h2','Du bist auf dem neuesten Stand.','st-satz'));
  const aktionen = element('div',null,'st-aktionen');
  if (idee) {
    const bau = element('button','📝 Post bauen','st-btn'); bau.type = 'button';
    bau.addEventListener('click',()=>{ storySchliessen(); window.kiraLinkedIn?.setMode?.('bauen',false); if (window.kompassPrompts?.thema) window.kompassPrompts.thema(idee.titel); else location.hash = '#vertrieb'; });
    aktionen.append(bau);
  }
  const nochmal = element('button','↺ Nochmal','st-btn ghost'); nochmal.type = 'button'; nochmal.addEventListener('click',()=>storyZeige(0));
  const fertig = element('button','Fertig','st-btn ghost'); fertig.type = 'button'; fertig.addEventListener('click',storySchliessen);
  aktionen.append(nochmal,fertig); f.append(aktionen);
  folien.push({ton:'post', el:f, ende:true});
  return folien;
}
function storyZeige(i) {
  if (!story) return;
  const n = story.folien.length;
  if (i < 0) i = 0;
  if (i >= n) { storySchliessen(); return; }
  story.i = i;
  const folie = story.folien[i];
  story.buehne.className = 'st-buehne st-' + folie.ton;
  story.buehne.replaceChildren(folie.el);
  story.buehne.setAttribute('aria-label','Karte ' + (i+1) + ' von ' + n);
  [...story.balken.children].forEach((b,j)=>{ b.className = j < i ? 'fertig' : j === i ? (folie.ende ? 'fertig' : 'on') : ''; });
  story.balken.classList.remove('pause');
  if (folie.url) markiereGelesen(folie.url);
}
function storySchliessen() { if (story?.dialog.open) story.dialog.close(); }
function storyOeffnen() {
  if (!uebersicht) return;
  let dialog = select('story-dialog');
  if (!dialog) {
    dialog = element('dialog',null,'st-dialog'); dialog.id = 'story-dialog'; dialog.setAttribute('aria-label','Die Woche in 60 Sekunden');
    const rahmen = element('div',null,'st-rahmen');
    const balken = element('div',null,'st-fortschritt'); balken.style.setProperty('--dauer', STORY_MS + 'ms');
    const kopf = element('div',null,'st-kopf');
    const zu = element('button','✕','st-zu'); zu.type = 'button'; zu.setAttribute('aria-label','Schließen'); zu.addEventListener('click',storySchliessen);
    kopf.append(element('span','KIRA · Die Woche in 60 Sekunden','st-titel'),zu);
    const buehne = element('div',null,'st-buehne'); buehne.setAttribute('aria-live','polite');
    rahmen.append(balken,kopf,buehne); dialog.append(rahmen); document.body.append(dialog);
    story = {dialog, balken, buehne, folien:[], i:0};
    // Weiter, wenn der Balken voll ist (CSS-Animation, kein Timer)
    balken.addEventListener('animationend',()=>storyZeige(story.i + 1));
    let druck = null;
    buehne.addEventListener('pointerdown',e=>{ if (e.target.closest('button,a')) return; druck = {x:e.clientX, y:e.clientY, t:Date.now()}; balken.classList.add('pause'); });
    buehne.addEventListener('pointercancel',()=>{ druck = null; balken.classList.remove('pause'); });
    buehne.addEventListener('pointerup',e=>{
      if (!druck) return;
      const dx = e.clientX - druck.x, dy = e.clientY - druck.y, lang = Date.now() - druck.t > 350;
      druck = null; balken.classList.remove('pause');
      if (dy > 90 && Math.abs(dy) > Math.abs(dx)) { storySchliessen(); return; }
      if (Math.abs(dx) > 50) { storyZeige(story.i + (dx < 0 ? 1 : -1)); return; }
      if (lang) return; // Gedrückt halten = anhalten zum Lesen
      const r = buehne.getBoundingClientRect();
      storyZeige(story.i + (e.clientX - r.left < r.width * .3 ? -1 : 1));
    });
    dialog.addEventListener('keydown',e=>{ if (e.key === 'ArrowRight') storyZeige(story.i + 1); else if (e.key === 'ArrowLeft') storyZeige(story.i - 1); });
    dialog.addEventListener('close',()=>{ story.buehne.replaceChildren(); document.documentElement.classList.remove('st-offen'); });
  }
  story.folien = storyFolien();
  story.balken.replaceChildren(...story.folien.map(()=>{ const b = element('span'); b.append(element('i')); return b; }));
  document.documentElement.classList.add('st-offen');
  dialog.showModal();
  storyZeige(0);
  try { localStorage.setItem(STORY_KEY, uebersicht.erstellt); } catch {}
  select('st-start')?.classList.remove('frisch');
}
function storyKnopf() {
  let b = select('st-start');
  if (!b) {
    b = element('button',null,'st-start'); b.id = 'st-start'; b.type = 'button';
    b.append(element('span','▶','st-start-play'),element('span','Die Woche in 60 Sekunden'));
    b.addEventListener('click',storyOeffnen);
    select('pulse-meta').after(b);
  }
  b.hidden = !uebersicht;
  if (!uebersicht) return;
  let gesehen = '';
  try { gesehen = localStorage.getItem(STORY_KEY) || ''; } catch {}
  b.classList.toggle('frisch', gesehen !== uebersicht.erstellt);
}

const geheZuTab = tab => { document.querySelector(`.tabs [data-tab="${tab}"]`)?.click(); window.scrollTo({top:0,behavior:'smooth'}); };
function neueSkills() {
  const live = window.kompassSkills?.live?.();
  if (!live?.firstSeen) return [];
  const out = [];
  for (const r of live.repos || []) for (const n of r.skills || []) {
    const f = live.firstSeen[r.id + '/' + n];
    if (f && f !== 'basis' && alterTage(f) <= 7) out.push(n);
  }
  return out;
}
function renderNeu() {
  const box = select('radar-neu');
  const neu = uebersicht?.neu || {};
  const karten = [];
  if (neu.linkedin?.length) karten.push(['✍️','LinkedIn-Ideen aus den News',neu.linkedin.map(l=>l.titel),'li',()=>{ geheZuTab('vertrieb'); setTimeout(()=>{ window.kiraLinkedIn?.setMode('ideen',true); document.getElementById('li-news-ideen')?.scrollIntoView({behavior:'smooth',block:'start'}); },120); }]);
  if (neu.modelle?.length) karten.push(['🤖','Neue Modelle & KIs',neu.modelle.map(m=>m.name+(m.anbieter ? ' · '+m.anbieter : '')),'mo',()=>{ setView('modelle'); select('radar').scrollIntoView({behavior:'smooth'}); }]);
  if (neu.begriffe?.length) karten.push(['📘','Neue Begriffe',neu.begriffe.map(b=>b.begriff),'be',()=>geheZuTab('begriffe')]);
  const paket = extra.posts;
  if (paket?.posts?.length && alterTage(paket.erstellt) <= 7) karten.unshift(['📦','Freitags-Paket: fertige Posts',paket.posts.map(p=>p.titel),'pk',()=>{ geheZuTab('vertrieb'); setTimeout(()=>{ window.kiraLinkedIn?.setMode('ideen',true); document.getElementById('li-paket')?.scrollIntoView({behavior:'smooth',block:'start'}); },120); }]);
  const skills = neueSkills();
  if (skills.length) karten.push(['🧩','Neue Claude-Skills',skills.map(s=>'/'+s),'sk',()=>geheZuTab('skills')]);
  box.hidden = !karten.length;
  if (!karten.length) return;
  const grid = element('div',null,'neu-grid');
  for (const [icon,titel,liste,ton,go] of karten) {
    const b = element('button',null,'neu-karte neu-'+ton); b.type = 'button';
    const top = element('span',null,'neu-top');
    top.append(element('span',icon,'neu-icon'),element('b',titel),element('span',String(liste.length),'neu-zahl'));
    const ul = element('ul');
    for (const x of liste.slice(0,3)) ul.append(element('li',x));
    b.append(top,ul,element('span',liste.length > 3 ? '+ '+(liste.length-3)+' weitere · öffnen →' : 'Öffnen →','neu-go'));
    b.addEventListener('click',go);
    grid.append(b);
  }
  const head = element('div',null,'home-h');
  head.append(element('h3','✨ Neu in KIRA'),element('span','automatisch aus den News','home-hint'));
  box.replaceChildren(head,grid);
}
// Neues aus dem Briefing in die passenden Tabs verteilen: Begriffe, Modelle, LinkedIn (prompts.js hört auf kompass:digest)
function verteileNeues() {
  const neu = uebersicht?.neu;
  if (!neu) return;
  const begriffe = () => window.kompassBegriffe?.ergaenze?.(neu.begriffe || []);
  if (window.kompassBegriffe) begriffe(); else window.addEventListener('load',begriffe,{once:true});
  const panel = document.querySelector('[data-radar-panel="modelle"]');
  let mbox = document.getElementById('modelle-neu');
  if (!neu.modelle?.length) { mbox?.remove(); return; }
  if (!mbox) { mbox = element('section',null,'modelle-neu'); mbox.id = 'modelle-neu'; panel.prepend(mbox); }
  const head = element('div',null,'home-h');
  head.append(element('h3','🤖 Neu erschienen'),element('span','aus den News der letzten 7 Tage','home-hint'));
  const grid = element('div',null,'mn-grid');
  for (const m of neu.modelle) {
    const c = element('article',null,'mn-karte');
    const t = element('div',null,'mn-top');
    t.append(element('b',m.name),element('span',m.anbieter || '','mn-anb'));
    c.append(t,element('p',m.wofuer));
    const sb = erklaert.modelle?.[modellSchluessel(m.name)];
    if (sb) { const b = element('button','📖 Steckbrief: '+(sb.kurz ? 'was es kann' : 'öffnen'),'button erkl-btn'); b.type = 'button'; b.addEventListener('click',()=>openSteckbrief(m.name,{...sb, anbieter:m.anbieter || sb.anbieter})); c.append(b); }
    if (m.quelle?.url) { const a = sourceActions(m.quelle.url); a.classList.add('mn-quelle'); c.append(a); }
    grid.append(c);
  }
  mbox.replaceChildren(head,grid);
}
document.querySelectorAll('[data-go-view]').forEach(b=>b.addEventListener('click',()=>{
  document.querySelector(`.tabs [data-radar-view="${b.dataset.goView}"]`)?.click();
  select('radar').scrollIntoView({behavior:'smooth',block:'start'});
}));
document.addEventListener('kompass:skills',()=>{ if (view==='brief') renderNeu(); });

// ===== Extras: jede Meldung erklärt, Dossiers, Rangliste, Ausblick, Freitags-Paket, Gelesen =====
const extra = {kurz:{}, dossiers:null, rangliste:null, ausblick:null, posts:null};
window.KIRA_EXTRA = extra;
// Mehrere Meldungen können denselben Link haben (Preisupdate, Versionshinweise). Erklärt werden nur Meldungen
// der letzten 7 Tage, eine deutlich ältere mit gleichem Link bekommt deshalb nicht die fremde Erklärung.
const kurzFuer = (url, datum) => {
  const k = url ? extra.kurz[url] : null;
  return k && datum && k.am && new Date(k.am) - new Date(datum) > 8 * 864e5 ? null : k;
};
const ladeJSON = name => fetch(name,{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():null).catch(()=>null);
Promise.all(['radar-kurz.json','radar-dossiers.json','radar-rangliste.json','radar-ausblick.json','radar-wochenposts.json'].map(ladeJSON)).then(([k,d,r,a,p])=>{
  if (k && typeof k === 'object') extra.kurz = k;
  if (d?.dossiers?.length) extra.dossiers = d;
  if (r?.kategorien?.length) extra.rangliste = r;
  if (a?.termine?.length) extra.ausblick = a;
  if (p?.posts?.length) extra.posts = p;
  document.dispatchEvent(new CustomEvent('kompass:extras'));
  if (['brief','alle','rang'].includes(view)) render();
});
const AMPEL = {offiziell:['🟢','Offizielle Quelle'], presse:['🔵','Presse'], bericht:['🟠','Laut Berichten']};
function ampel(q) { const [i,t] = AMPEL[q] || AMPEL.presse; return element('span',i+' '+t,'ampel ampel-'+(q||'presse')); }
function sterne(n,bereich) { const s = element('span',null,'sterne'); s.title = 'Wichtigkeit für dich: '+n+' von 5'; s.append(element('b','★'.repeat(n)+'☆'.repeat(5-n)),document.createTextNode(' für dich'+(bereich && bereich!=='Allgemein' ? ' · '+bereich : ''))); return s; }
function kurzBlock(k,item) {
  const box = element('div',null,'kurz');
  for (const [label,wert] of [['Was',k.was],['Warum',k.warum],['Für dich',k.fuerDich]]) if (wert) { const p = element('p'); p.append(element('b',label),document.createTextNode(' '+wert)); box.append(p); }
  if (item?.url && probeMoeglich(k)) box.append(probeKnopf(k,item));
  return box;
}
// ===== Diese Woche ausprobieren: „Für dich“-Tipps als kleine Checkliste (nur auf diesem Gerät gespeichert) =====
const PROBEN_KEY = 'kira-proben';
const leseProben = () => { try { const l = JSON.parse(localStorage.getItem(PROBEN_KEY) || '[]'); return Array.isArray(l) ? l.filter(p=>p?.url && p.tipp) : []; } catch { return []; } };
let proben = leseProben(), probeFrage = null;
function setzeProben(neu) {
  proben = neu;
  try { localStorage.setItem(PROBEN_KEY,JSON.stringify(proben)); } catch {}
  document.querySelectorAll('.probe-knopf').forEach(zeichneProbeKnopf);
  renderProben();
  document.dispatchEvent(new CustomEvent('kompass:proben'));
}
function zeichneProbeKnopf(b) {
  const offen = offeneProben(proben), drauf = offen.some(p=>p.url===b.dataset.probe);
  b.classList.toggle('on',drauf);
  b.setAttribute('aria-pressed',String(drauf));
  b.textContent = drauf ? '✓ Auf deiner Wochenliste' : offen.length >= PROBEN_MAX ? '🎯 Liste voll: erst etwas abhaken' : '🎯 Diese Woche ausprobieren';
}
function probeKnopf(k,item) {
  const b = element('button',null,'button probe-knopf'); b.type = 'button'; b.dataset.probe = item.url;
  zeichneProbeKnopf(b);
  b.addEventListener('click',()=>{
    const offen = offeneProben(proben);
    if (offen.some(p=>p.url===item.url)) return setzeProben(proben.filter(p=>p.url!==item.url || p.erledigt));
    if (offen.length >= PROBEN_MAX) return zeigeProben();
    setzeProben(probeDazu(proben,{url:item.url, titel:item.title_de || item.title, tipp:k.fuerDich}));
  });
  return b;
}
function zeigeProben() {
  if (select('hot-dialog').open) select('hot-dialog').close();
  if (view !== 'brief') setView('brief');
  select('radar-proben').scrollIntoView({behavior:'smooth',block:'start'});
}
function probeVorschlag() {
  const bekannt = new Set(proben.map(p=>p.url));
  for (const h of uebersicht?.heiss || []) { const k = kurzFuer(h.url,h.datum); if (k && probeMoeglich(k) && !bekannt.has(h.url)) return {k, item:{url:h.url, title:h.titel}}; }
  return null;
}
function renderProben() {
  const box = select('radar-proben');
  // Nicht neu zeichnen, während Florian gerade sein Ergebnis tippt
  if (box.contains(document.activeElement) && document.activeElement.tagName==='TEXTAREA') return;
  const offen = offeneProben(proben), fertig = proben.filter(p=>p.erledigt), tipp = offen.length ? null : probeVorschlag();
  box.hidden = !offen.length && !fertig.length && !tipp;
  if (box.hidden) return box.replaceChildren();
  const head = element('div',null,'home-h');
  head.append(element('h3','🎯 Diese Woche ausprobieren'),element('span',offen.length ? offen.length+' von '+PROBEN_MAX : 'max. '+PROBEN_MAX,'home-hint'));
  const liste = element('div',null,'probe-liste');
  for (const p of offen) liste.append(probeKarte(p));
  if (tipp) {
    const c = element('article',null,'probe-karte probe-tipp');
    c.append(element('small','Vorschlag aus dem Briefing'),element('b',tipp.item.title),element('p',tipp.k.fuerDich),probeKnopf(tipp.k,tipp.item));
    liste.append(c);
  }
  const teile = [head,liste];
  if (fertig.length) {
    const d = element('details',null,'probe-fertig'); d.open = box.querySelector('.probe-fertig')?.open || false;
    d.append(element('summary','✅ Ausprobiert ('+fertig.length+')'));
    for (const p of fertig.slice(0,10)) {
      const c = element('article',null,'probe-karte fertig');
      c.append(element('small',formatDate(p.erledigt)),element('b',p.titel));
      if (p.ergebnis) c.append(element('p','„'+p.ergebnis+'“'));
      const a = element('div',null,'probe-aktionen');
      if (p.ergebnis) { const post = element('button','✍️ Post daraus bauen','button'); post.type = 'button'; post.addEventListener('click',()=>window.kompassPrompts?.probe?.(p)); a.append(post); }
      a.append(probeWeg(p)); c.append(a); d.append(c);
    }
    teile.push(d);
  }
  box.replaceChildren(...teile);
}
function probeWeg(p) {
  const b = element('button','Entfernen','button probe-weg'); b.type = 'button'; b.setAttribute('aria-label','„'+p.titel+'“ entfernen');
  b.addEventListener('click',()=>{ if (probeFrage?.url===p.url) probeFrage = null; setzeProben(proben.filter(x=>x!==p)); });
  return b;
}
function probeKarte(p) {
  const c = element('article',null,'probe-karte');
  const tage = tageSeit(p.seit);
  c.append(element('small',tage <= 0 ? 'seit heute' : tage === 1 ? 'seit gestern' : 'seit '+tage+' Tagen'),element('b',p.titel),element('p',p.tipp));
  const a = element('div',null,'probe-aktionen');
  if (probeFrage?.url === p.url) {
    const label = element('label','Was kam raus?','probe-frage');
    const t = element('textarea'); t.rows = 3; t.maxLength = 600; t.value = probeFrage.text; t.placeholder = 'Ein, zwei ehrliche Sätze reichen. Das wird später dein echtes Erlebnis im Post.';
    t.addEventListener('input',()=>{ if (probeFrage) probeFrage.text = t.value; });
    label.append(t);
    const ok = element('button','Speichern','button erkl-btn'); ok.type = 'button';
    ok.addEventListener('click',()=>{ const text = t.value; probeFrage = null; setzeProben(probeFertig(proben,p.url,text)); const d = select('radar-proben').querySelector('.probe-fertig'); if (d && text.trim()) d.open = true; });
    const zurueck = element('button','Abbrechen','button'); zurueck.type = 'button';
    zurueck.addEventListener('click',()=>{ probeFrage = null; renderProben(); });
    a.append(ok,zurueck); c.append(label,a);
  } else {
    const fertig = element('button','✓ Ausprobiert','button erkl-btn'); fertig.type = 'button';
    fertig.addEventListener('click',()=>{ probeFrage = {url:p.url, text:''}; renderProben(); select('radar-proben').querySelector('textarea')?.focus(); });
    a.append(fertig);
    if (safeUrl(p.url)) { const l = element('a','Quelle ↗','button'); l.href = safeUrl(p.url); l.target = '_blank'; l.rel = 'noopener noreferrer'; a.append(l); }
    a.append(probeWeg(p)); c.append(a);
  }
  return c;
}
window.addEventListener('storage',e=>{ if (e.key===PROBEN_KEY) { proben = leseProben(); document.querySelectorAll('.probe-knopf').forEach(zeichneProbeKnopf); renderProben(); document.dispatchEvent(new CustomEvent('kompass:proben')); } });
// Sortieren in „Alle News“: Neueste, Wichtigste, nur Wichtige, nur Ungelesene, nur in Deutschland nutzbar
function sortiere(items) {
  const art = select('radar-sort')?.value || 'neu';
  const rel = i => kurzFuer(i.url,i.date)?.relevanz || 0;
  if (art==='wichtig') return [...items].sort((a,b)=>rel(b)-rel(a) || String(b.date).localeCompare(String(a.date)));
  if (art==='top') return items.filter(i=>rel(i) >= 4);
  if (art==='ungelesen') return items.filter(i=>i.url && !gelesen.has(i.url));
  if (art==='de') return items.filter(i=>!['nein','offen'].includes(nutzbarDE(i)));
  return items;
}

// Gelesen: geöffnete oder länger angesehene Meldungen werden blasser
const GELESEN_KEY = 'kira-gelesen';
const gelesen = new Set((()=>{ try { return JSON.parse(localStorage.getItem(GELESEN_KEY)||'[]'); } catch { return []; } })());
let gelesenTimer = null;
function markiereGelesen(url) {
  if (!url || gelesen.has(url)) return;
  gelesen.add(url);
  document.querySelectorAll('.card[data-url]').forEach(c=>{ if (c.dataset.url===url) c.classList.add('gelesen'); });
  clearTimeout(gelesenTimer);
  gelesenTimer = setTimeout(()=>{ try { localStorage.setItem(GELESEN_KEY,JSON.stringify([...gelesen].slice(-1500))); } catch {} },400);
}
const ungelesen = () => frischeMeldungen().filter(i=>i.url && alterTage(i.date) <= 3 && !gelesen.has(i.url)).length;
let sichtBeobachter = null;
const sichtTimer = new Map();
function beobachteGelesen() {
  if (!('IntersectionObserver' in window)) return;
  sichtBeobachter ??= new IntersectionObserver(eintraege=>{
    for (const e of eintraege) {
      const url = e.target.dataset.url;
      if (e.isIntersecting) { if (!sichtTimer.has(e.target)) sichtTimer.set(e.target,setTimeout(()=>{ markiereGelesen(url); sichtBeobachter.unobserve(e.target); sichtTimer.delete(e.target); },2500)); }
      else { clearTimeout(sichtTimer.get(e.target)); sichtTimer.delete(e.target); }
    }
  },{threshold:.7});
  document.querySelectorAll('#radar .card[data-url]:not(.gelesen)').forEach(c=>sichtBeobachter.observe(c));
}

// Briefing zum Anhören (Sprachausgabe des Geräts, kostenlos)
let vorlesen = false;
function briefingText() {
  const d = uebersicht; if (!d) return [];
  const t = ['Dein KI-Briefing vom '+new Intl.DateTimeFormat('de-DE',{weekday:'long',day:'numeric',month:'long'}).format(new Date())+'.'];
  const k = kompassStand; if (k) t.push('Der Kompass zeigt diese Woche auf '+k.leader.label+'. '+(d.kompass?.satz || ''));
  if (d.satz) t.push(d.satz);
  for (const kachel of d.kacheln) { t.push(kachel.thema.replace(/&/g,' und ')+'.'); t.push(...kachel.punkte); }
  if (d.heiss?.length) { t.push('Heiß gerade:'); t.push(...d.heiss.slice(0,4).map(h=>h.titel+'. '+(h.warum||''))); }
  const termine = extra.ausblick?.termine?.slice(0,2); if (termine?.length) { t.push('Was als Nächstes kommt:'); t.push(...termine.map(x=>formatDatum(x.datum)+': '+x.titel+'.')); }
  if (d.fazit) t.push('Für dich: '+d.fazit);
  return t.map(s=>String(s).replace(/https?:\/\/\S+/g,'').trim()).filter(Boolean);
}
// Satz für Satz statt alles auf einmal, und kein cancel() direkt vor dem Start: Handy-Browser verschlucken das sonst lautlos.
// Erst die fertige Sprachdatei (radar-briefing.mp3, beim Build mit einer Open-Source-Stimme erzeugt):
// spielt auf jedem Handy zuverlässig, auch im Stummmodus und mit gesperrtem Bildschirm.
// Nur wenn es keine passende Datei gibt, liest die Sprachausgabe des Geräts vor.
let briefingAudio = null, audioInfo = null;
fetch('radar-briefing.json',{cache:'no-store',signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():null).then(d=>{ audioInfo = d; }).catch(()=>{});
function briefingAbspielen(knopf) {
  const passt = audioInfo?.erstellt && uebersicht?.erstellt && audioInfo.erstellt === uebersicht.erstellt;
  if (!passt) return false;
  let hinweis = document.getElementById('uv-ton');
  if (!hinweis) { hinweis = element('p',null,'uv-ton'); hinweis.id = 'uv-ton'; hinweis.setAttribute('role','status'); knopf.parentElement.after(hinweis); }
  const zeige = t => { hinweis.textContent = t; hinweis.hidden = !t; };
  if (!briefingAudio) {
    briefingAudio = new Audio('radar-briefing.mp3?v=' + encodeURIComponent(audioInfo.datei || audioInfo.erstellt));
    briefingAudio.preload = 'auto';
    const zeit = s => Math.floor(s/60) + ':' + String(Math.floor(s%60)).padStart(2,'0');
    briefingAudio.addEventListener('timeupdate',()=>{ if (!briefingAudio.paused && isFinite(briefingAudio.duration)) zeige('🔊 ' + zeit(briefingAudio.currentTime) + ' / ' + zeit(briefingAudio.duration) + (audioInfo?.stimme === 'schnell' ? ' · Vorab-Stimme, die natürliche folgt in etwa einer halben Stunde' : '')); });
    briefingAudio.addEventListener('ended',()=>{ knopf.textContent = '▶︎ Anhören'; zeige(''); briefingAudio.currentTime = 0; });
    briefingAudio.addEventListener('error',()=>{ knopf.textContent = '▶︎ Anhören'; audioInfo = null; briefingAudio = null; zeige('Die Sprachdatei lädt nicht – ich nehme die Stimme deines Geräts.'); briefingVorlesen(knopf); });
  }
  if (!briefingAudio.paused) { briefingAudio.pause(); knopf.textContent = '▶︎ Weiter'; return true; }
  knopf.textContent = '⏸ Pause'; zeige('Lädt …');
  briefingAudio.defaultPlaybackRate = briefingAudio.playbackRate = sprechTempo();
  briefingAudio.play().catch(()=>{ knopf.textContent = '▶︎ Anhören'; zeige('Abspielen blockiert – bitte noch einmal tippen.'); });
  if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({title:'KI-Briefing', artist:'KIRA'}); } catch {}
  return true;
}
// ===== Stimme wählen: Sprachdatei von KIRA oder die Stimme des iPhones (z. B. „Anna (Premium)“) =====
const STIMME_KEY = 'kira-stimme', TEMPO_KEY = 'kira-tempo';
const TEMPI = [[0.9,'Ruhiger'],[1,'Normal'],[1.15,'Flotter'],[1.3,'Schnell']];
const sprechTempo = () => { try { const t = Number(localStorage.getItem(TEMPO_KEY)); return TEMPI.some(([x])=>x===t) ? t : 1; } catch { return 1; } };
const stimmeWahl = () => { try { return JSON.parse(localStorage.getItem(STIMME_KEY) || '{}'); } catch { return {}; } };
const speichereStimme = w => { try { localStorage.setItem(STIMME_KEY, JSON.stringify(w)); } catch {} };
const deutscheStimmen = () => (window.speechSynthesis?.getVoices() || []).filter(v => /^de/i.test(v.lang));
const stimmGuete = v => (/premium/i.test(v.name) ? 4 : /enhanced|erweitert|verbessert|neural/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0);
function gewaehlteStimme() {
  const w = stimmeWahl(), alle = deutscheStimmen();
  return alle.find(v => v.voiceURI === w.uri) || alle.sort((a, b) => stimmGuete(b) - stimmGuete(a))[0] || null;
}
// iPhone: Ohne diesen Kniff schweigt die Sprachausgabe, wenn der Stummschalter an ist
let stilleTon = null;
function audioFreischalten() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  try {
    stilleTon ??= Object.assign(new Audio('stille.mp3'), {loop:true, volume:0.01});
    stilleTon.setAttribute('playsinline', '');
    stilleTon.play().catch(() => {});
  } catch {}
}
function audioFreigeben() { try { stilleTon?.pause(); } catch {} }
// Alle Sätze sofort beim Antippen in die Warteschlange legen: iPhones erlauben das Vorlesen nur direkt nach dem Tippen.
let sprechLauf = 0, warteschlange = [], iphoneStumm = false;
// Siri-Stimmen gibt Apple für Webseiten nicht frei. Umweg: Kurzbefehl „KIRA vorlesen“ mit der Aktion „Text sprechen“.
function perSiri() {
  const text = briefingText().join('\n');
  if (!text) return;
  location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent('KIRA vorlesen') + '&input=text&text=' + encodeURIComponent(text);
}
function briefingVorlesen(knopf, nurIphone = false) {
  if (!nurIphone && !vorlesen && stimmeWahl().modus === 'siri') { perSiri(); return; }
  if (!nurIphone && !vorlesen && (stimmeWahl().modus !== 'iphone' || iphoneStumm) && briefingAbspielen(knopf)) return;
  const synth = window.speechSynthesis;
  let hinweis = document.getElementById('uv-ton');
  if (!hinweis) { hinweis = element('p',null,'uv-ton'); hinweis.id = 'uv-ton'; hinweis.setAttribute('role','status'); knopf.parentElement.after(hinweis); }
  const zeige = t => { hinweis.textContent = t; hinweis.hidden = !t; };
  const ende = (t = '') => { sprechLauf++; vorlesen = false; warteschlange = []; knopf.textContent = '▶︎ Anhören'; zeige(t); audioFreigeben(); };
  if (!synth) { zeige('Dein Browser hat keine Sprachausgabe.'); return; }
  if (vorlesen) { synth.cancel(); ende(); return; }
  if (briefingAudio && !briefingAudio.paused) briefingAudio.pause();
  const saetze = briefingText(); if (!saetze.length) return;
  const lauf = ++sprechLauf;
  vorlesen = true; knopf.textContent = '■ Stopp';
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (synth.speaking || synth.pending) synth.cancel();
  const stimme = gewaehlteStimme();
  let gestartet = false;
  warteschlange = saetze.map((s, i) => {
    const u = new SpeechSynthesisUtterance(s);
    u.lang = stimme?.lang || 'de-DE'; if (stimme) u.voice = stimme; u.rate = sprechTempo();
    u.onstart = () => { if (lauf !== sprechLauf) return; gestartet = true; zeige('🔊 ' + (stimme ? stimme.name : 'Gerätestimme') + ' · Satz ' + (i + 1) + ' von ' + saetze.length); };
    if (i === saetze.length - 1) u.onend = () => { if (lauf === sprechLauf) ende(); };
    u.onerror = e => { if (lauf === sprechLauf && !['interrupted', 'canceled'].includes(e.error)) ende('Vorlesen abgebrochen (' + (e.error || 'Fehler') + ').'); };
    return u;
  });
  for (const u of warteschlange) synth.speak(u);
  if (synth.paused) synth.resume();
  zeige('Vorlesen startet …');
  // Nur Hinweis, nicht abbrechen: Premium-Stimmen brauchen beim ersten Mal ein paar Sekunden
  setTimeout(() => { if (lauf === sprechLauf && !gestartet) { iphoneStumm = true; synth.cancel(); ende(alsApp()
    ? 'Die iPhone-Stimme bleibt in der Homebildschirm-App stumm (iOS-Fehler). Ich spiele stattdessen die KIRA-Sprachdatei ab – oder wähle unter „⚙︎ Stimme“ die Siri-Stimme über Kurzbefehle.'
    : 'Die Stimme bleibt stumm. Ich spiele stattdessen die KIRA-Sprachdatei ab.'); briefingAbspielen(knopf); } }, 5000);
}
// Probe mit Rückmeldung: zeigt, ob die Stimme startet, einen Fehler meldet oder stumm bleibt
const alsApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function stimmProbe(v, status) {
  const synth = window.speechSynthesis;
  const zeige = (t, ton = '') => { status.hidden = false; status.className = 'stimm-status ' + ton; status.textContent = t; };
  let fertig = false;
  const wasWar = [];
  const u = new SpeechSynthesisUtterance('Hallo Flovo, so klinge ich in deinem KI-Briefing.');
  u.voice = v; u.lang = v.lang;
  u.onstart = () => { wasWar.push('start'); zeige('🔊 ' + v.name + ' spricht …', 'ok'); };
  u.onend = () => { fertig = true; wasWar.push('ende'); zeige(wasWar.includes('start') ? '✓ ' + v.name + ' hat gesprochen. Kein Ton gehört? Lautstärke und Stummschalter prüfen.' : '⚠️ ' + v.name + ' meldet „fertig“, ohne zu sprechen.', wasWar.includes('start') ? 'ok' : 'warn'); };
  u.onerror = e => { fertig = true; wasWar.push('fehler:' + e.error); zeige('⚠️ Fehler beim Vorlesen: ' + (e.error || 'unbekannt') + '.', 'warn'); };
  // Kein cancel() direkt vor speak(): iPhones verschlucken die Ansage sonst
  if (synth.speaking || synth.pending) synth.cancel();
  synth.speak(u);
  zeige('Starte ' + v.name + ' …');
  setTimeout(() => {
    if (fertig || wasWar.includes('start')) return;
    zeige('⚠️ ' + v.name + ' bleibt stumm, ohne Fehlermeldung. ' + (alsApp()
      ? 'Das ist ein bekannter Fehler von iOS: In Web-Apps vom Homebildschirm liest Safari oft gar nicht vor. Nimm die KIRA-Sprachdatei oder die Siri-Stimme über Kurzbefehle – oder öffne KIRA einmal in Safari und probiere dort.'
      : 'Prüfe Lautstärke und Stummschalter. Hilft das nicht, nimm die KIRA-Sprachdatei oder die Siri-Stimme über Kurzbefehle.') +
      ' (Diagnose: ' + [alsApp() ? 'Homebildschirm-App' : 'Browser', 'Stimmen ' + deutscheStimmen().length, 'speaking ' + synth.speaking, 'pending ' + synth.pending].join(', ') + ')', 'warn');
  }, 4000);
}
// Auswahl-Dialog für die Stimme
function stimmeDialog(knopf) {
  const synth = window.speechSynthesis;
  const w = stimmeWahl();
  const teile = [dialogKopf('Briefing anhören','⚙︎ Stimme wählen')];
  const info = element('p','„KIRA-Sprachdatei“ ist die natürliche Stimme und spielt am zuverlässigsten. Das Tempo gilt für sie und für die iPhone-Stimmen.','begriff-lead');
  teile.push(info);
  const liste = element('div',null,'stimm-liste');
  const zeichne = () => {
    const aktiv = stimmeWahl();
    liste.replaceChildren();
    const opt = (titel, text, gewaehlt, waehlen, probe) => {
      const z = element('div',null,'stimm-opt' + (gewaehlt ? ' on' : ''));
      const b = element('button',null,'stimm-wahl'); b.type = 'button'; b.setAttribute('aria-pressed', String(gewaehlt));
      b.append(element('b',(gewaehlt ? '✓ ' : '') + titel), element('small',text));
      b.addEventListener('click',()=>{ waehlen(); zeichne(); });
      z.append(b);
      if (probe) { const p = element('button','▶︎ Probe','lab-btn ghost'); p.type = 'button'; p.addEventListener('click',probe); z.append(p); }
      liste.append(z);
    };
    opt('KIRA-Sprachdatei', 'Fertige Aufnahme, spielt auch im Stummmodus', !aktiv.modus || aktiv.modus === 'datei', ()=>speichereStimme({modus:'datei'}));
    opt('Siri-Stimme (über Kurzbefehle)', 'z. B. Siri Stimme 1 – braucht einmal den Kurzbefehl „KIRA vorlesen“ (Anleitung unten)', aktiv.modus === 'siri', ()=>speichereStimme({modus:'siri'}), ()=>perSiri());
    const stimmen = deutscheStimmen().sort((a, b) => stimmGuete(b) - stimmGuete(a) || a.name.localeCompare(b.name));
    for (const v of stimmen) opt(v.name, (stimmGuete(v) >= 3 ? '⭐ hohe Qualität · ' : '') + v.lang + (v.localService ? ' · auf dem Gerät' : ' · online'),
      aktiv.modus === 'iphone' && aktiv.uri === v.voiceURI, ()=>speichereStimme({modus:'iphone', uri:v.voiceURI}),
      ()=>stimmProbe(v, status));
    if (!stimmen.length) liste.append(element('p','Dein Gerät meldet gerade keine deutschen Stimmen. Öffne KIRA einmal neu oder lade eine Stimme herunter (siehe unten).','erkl-hinweis'));
  };
  const status = element('p','','stimm-status'); status.setAttribute('role','status'); status.hidden = true;
  zeichne();
  synth?.addEventListener?.('voiceschanged', zeichne, {once:true});
  const tempo = element('div',null,'chip-row stimm-tempo');
  const zeichneTempo = () => tempo.replaceChildren(element('b','Tempo'),...TEMPI.map(([x,name])=>{
    const c = element('button',name,'chip' + (sprechTempo()===x ? ' on' : '')); c.type = 'button'; c.setAttribute('aria-pressed',String(sprechTempo()===x));
    c.addEventListener('click',()=>{ try { localStorage.setItem(TEMPO_KEY,String(x)); } catch {} if (briefingAudio) briefingAudio.playbackRate = x; zeichneTempo(); });
    return c;
  }));
  zeichneTempo();
  teile.push(tempo, status, liste);
  const tipp = element('details',null,'stimm-tipp');
  tipp.append(element('summary','So holst du dir die beste iPhone-Stimme'));
  const ol = element('ol');
  for (const s of ['Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Deutsch.', 'Eine Stimme mit „Premium“ oder „Erweitert“ laden, z. B. Anna oder Helena (ca. 100–400 MB, im WLAN).', 'KIRA ganz schließen und neu öffnen, dann hier die Stimme auswählen und „Probe“ tippen.', 'Kein Ton? Lautstärke hochdrehen; mit Kopfhörern testen.']) ol.append(element('li',s));
  tipp.append(ol);
  teile.push(tipp);
  const siri = element('details',null,'stimm-tipp');
  siri.append(element('summary','Siri-Stimme einrichten (einmalig, 1 Minute)'));
  const ol2 = element('ol');
  for (const s of ['App „Kurzbefehle“ öffnen → „+“ → Aktion „Text sprechen“ hinzufügen.', 'In der Aktion bei „Text“ die Variable „Kurzbefehleingabe“ wählen.', 'Auf den Pfeil der Aktion tippen → Sprache Deutsch → Stimme „Siri Stimme 1“ (Tempo nach Geschmack).', 'Oben den Namen exakt „KIRA vorlesen“ geben und fertig.', 'Zurück in KIRA: hier „Siri-Stimme“ wählen. „▶︎ Anhören“ öffnet dann kurz Kurzbefehle und liest das Briefing mit Siri vor.']) ol2.append(element('li',s));
  siri.append(ol2);
  teile.push(siri);
  zeigeDialog(...teile);
}
const formatDatum = d => d.length===7 ? new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(new Date(d+'-01')) : formatDate(d);

// Themen-Dossiers: laufende Geschichten mit Zeitstrahl
function renderDossiers() {
  const box = select('radar-dossiers');
  const ds = extra.dossiers?.dossiers || [];
  box.hidden = !ds.length; if (!ds.length) return;
  const head = element('div',null,'home-h');
  head.append(element('h3','🧵 Die großen Geschichten'),element('span','Zusammenhänge statt Einzelmeldungen','home-hint'));
  const deck = element('div',null,'ds-deck');
  for (const d of ds) {
    const b = element('button',null,'ds-karte'); b.type = 'button';
    const top = element('span',null,'ds-top'); top.append(element('span',d.icon,'ds-icon'),element('b',d.titel));
    b.append(top,element('p',d.stand,'ds-stand'),element('span',d.zeitstrahl.length+' Meldungen · zuletzt '+formatDate(d.zeitstrahl[0].datum)+' · öffnen →','ds-meta'));
    b.addEventListener('click',()=>openDossier(d));
    deck.append(b);
  }
  box.replaceChildren(head,deck);
}
function dialogKopf(meta,titel) {
  const dialog = select('hot-dialog');
  const head = element('div',null,'begriff-dialog-head');
  const t = element('div'); t.append(element('span',meta,'hot-dialog-meta'),element('h3',titel));
  const close = element('button','✕','begriff-close'); close.type = 'button'; close.setAttribute('aria-label','Schließen');
  close.addEventListener('click',()=>dialog.close());
  head.append(t,close);
  return head;
}
function zeigeDialog(...teile) {
  const dialog = select('hot-dialog'), body = select('hot-dialog-body');
  body.replaceChildren(...teile); body.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
}
function meldungZuUrl(url, fallback = {}) {
  const alle = [...releases,...marketNews,...(liveFeeds.live?.items||[]),...(liveFeeds.market?.items||[])];
  const i = alle.find(x=>x.url===url);
  return {provider:i?.provider || fallback.anbieter || '', date:i?.date || fallback.datum, type:i?.type, title:i?.title_de || i?.title || fallback.titel, summary:i?.summary_de || i?.summary || '', impact:i?.impact, url, language:i?.language};
}
function openDossier(d) {
  const teile = [dialogKopf('Geschichte · '+d.zeitstrahl.length+' Meldungen',d.icon+' '+d.titel)];
  const box = element('div',null,'erkl');
  box.append(element('span','🧵 Stand heute','erkl-tag'),element('p',d.stand,'erkl-kurz'));
  if (d.ausblick) box.append(erklBlock('Wie es weitergeht (Einschätzung)',d.ausblick));
  teile.push(box);
  const zeit = element('ol',null,'ds-zeit');
  for (const e of d.zeitstrahl) {
    const li = element('li'); const b = element('button',null,'ds-punkt'); b.type = 'button';
    const kz = kurzFuer(e.url,e.datum);
    b.append(element('span',formatDate(e.datum)+' · '+(e.anbieter||''),'kd-meta'),element('b',e.titel));
    if (kz) b.append(element('small',kz.was));
    b.addEventListener('click',()=>openHot(meldungZuUrl(e.url,e)));
    li.append(b); zeit.append(li);
  }
  teile.push(element('span','Zeitstrahl','kd-sub'),zeit);
  zeigeDialog(...teile);
}

// Ausblick im Kompass: was als Nächstes kommt
function renderAusblick() {
  const box = select('kompass-ausblick');
  // Höchstens 2 Gerüchte, damit belegte Termine nicht untergehen
  let geruechte = 0;
  const termine = (extra.ausblick?.termine || []).filter(t=>t.datum.slice(0,10) >= heuteIso().slice(0,t.datum.length))
    .filter(t=>t.art!=='Gerücht' || ++geruechte <= 2).slice(0,5);
  box.hidden = !termine.length; if (!termine.length) return;
  const ul = element('div',null,'ab-liste');
  for (const t of termine) {
    const z = element('div',null,'ab-zeile ab-'+t.art.toLowerCase());
    const datum = element('span',null,'ab-datum');
    if (t.datum.length===7) datum.append(element('b',new Intl.DateTimeFormat('de-DE',{month:'short'}).format(new Date(t.datum+'-01'))));
    else { const d = new Date(t.datum); datum.append(element('b',String(d.getDate())),element('small',new Intl.DateTimeFormat('de-DE',{month:'short'}).format(d))); }
    const txt = element('div'); txt.append(element('span',t.art,'ab-art'),element('b',t.titel));
    if (t.text) txt.append(element('p',t.text));
    if (t.url) { const a = link('Quelle ↗',t.url); a.className = 'ab-q'; txt.append(a); }
    z.append(datum,txt); ul.append(z);
  }
  box.replaceChildren(element('span','🔭 Was als Nächstes kommt','kd-sub'),ul);
}

// Modell-Rangliste
let rangKat = '';
function renderRangliste() {
  const box = select('radar-rang');
  const r = extra.rangliste;
  if (!r) { box.replaceChildren(element('p','Die Rangliste wird einmal pro Woche mit aktuellen Bestenlisten und Preisen erstellt. Sie erscheint hier nach dem nächsten Lauf.','notice')); return; }
  if (!r.kategorien.some(k=>k.id===rangKat)) rangKat = r.kategorien[0].id;
  const head = element('div',null,'rang-head');
  head.append(element('span','🏆 KI-Rangliste · Stand '+formatDate(r.erstellt),'erkl-tag'),element('h3','Welche KI wofür am besten ist'));
  if (r.fazit) head.append(element('p',r.fazit,'rang-fazit'));
  const chips = element('div',null,'chip-row rang-chips');
  for (const k of r.kategorien) { const c = element('button',k.titel,'chip'+(k.id===rangKat ? ' on' : '')); c.type = 'button'; c.setAttribute('aria-pressed',String(k.id===rangKat)); c.addEventListener('click',()=>{ rangKat = k.id; renderRangliste(); }); chips.append(c); }
  const kat = r.kategorien.find(k=>k.id===rangKat);
  const liste = element('ol',null,'rang-liste');
  for (const [i,platz] of kat.plaetze.entries()) {
    const p = {...platz, rang:Number(platz.rang) || i + 1};
    const li = element('li',null,'rang-platz'+(p.rang===1 ? ' erster' : ''));
    const bew = p.vorher==null ? element('span','neu','rang-bew neu') : p.vorher > p.rang ? element('span','▲'+(p.vorher-p.rang),'rang-bew k-up') : p.vorher < p.rang ? element('span','▼'+(p.rang-p.vorher),'rang-bew k-down') : element('span','–','rang-bew');
    const kopf = element('div',null,'rang-kopf'); kopf.append(element('span',String(p.rang),'rang-nr'),element('b',p.name),element('span',p.anbieter,'mn-anb'),bew);
    li.append(kopf);
    if (p.warum) li.append(element('p',p.warum));
    const fakten = element('div',null,'rang-fakten');
    if (p.preis) fakten.append(element('span','💶 '+p.preis));
    if (p.de) fakten.append(element('span','🇩🇪 '+p.de));
    li.append(fakten);
    const sb = erklaert.modelle?.[modellSchluessel(p.name)];
    if (sb) { const b = element('button','📖 Steckbrief','button erkl-btn'); b.type = 'button'; b.addEventListener('click',()=>openSteckbrief(p.name,{...sb, anbieter:p.anbieter})); li.append(b); }
    liste.append(li);
  }
  const teile = [head,chips,liste];
  const q = erklQuellen(r.quellen); if (q) teile.push(q);
  box.replaceChildren(...teile);
}
document.addEventListener('kompass:extras',()=>{ if (view==='brief') renderNeu(); });

// ===== Wochenrückblick: Was ändert sich diese Woche für mich? =====
function renderWoche() {
  const root = select('radar-woche');
  if (!root || root.dataset.built===editorialDate) return;
  root.dataset.built = editorialDate;
  const items = [...releases,...marketNews].filter(item=>{ const d = daysAgo(item.date); return d>=0 && d<=6; });
  const byArea = new Map();
  for (const item of items) { const area = praxisFor(item); if (!byArea.has(area.key)) byArea.set(area.key,{area,items:[]}); byArea.get(area.key).items.push(item); }
  const rank = (a,b)=>(!!b.hot - !!a.hot) || b.date.localeCompare(a.date);
  const groups = allPraxisAreas.map(area=>byArea.get(area.key)).filter(Boolean).map(g=>({...g,items:g.items.sort(rank)}))
    .sort((a,b)=>b.items.filter(i=>i.hot).length - a.items.filter(i=>i.hot).length || b.items.length - a.items.length);
  const from = new Date(new Date(editorialDate) - 6*864e5);
  const span = `${formatDate(from)} – ${formatDate(editorialDate)}`;
  const head = element('div',null,'woche-head');
  const intro = element('div');
  intro.append(element('span','Wochenrückblick · '+span,'woche-kicker'), element('h3','Was ändert sich diese Woche für dich?'),
    element('p','Alle Meldungen der letzten sieben Tage, sortiert nach deinen Arbeitsfeldern. Oben die drei Aufgaben mit dem größten Hebel.'));
  const stats = element('div',null,'woche-stats');
  for (const [v,l] of [[items.length,'Meldungen'],[items.filter(i=>i.hot).length,'besonders wichtig'],[groups.length,'Arbeitsfelder']]) {
    const s = element('div',null,'woche-stat'); s.append(element('b',String(v)), element('span',l)); stats.append(s);
  }
  head.append(intro, stats);
  const todo = element('div',null,'woche-todo');
  todo.append(element('h4','Deine drei Aufgaben für diese Woche'));
  const ol = element('ol');
  const tasks = groups.filter(g=>g.area.key!=='alltag').slice(0,3).map(g=>({area:g.area, item:g.items[0]}));
  for (const t of tasks) {
    const li = element('li',null,'tone-'+t.area.tone);
    li.append(element('b',t.area.label), element('span',t.area.steps[0]+'.'), element('small','Anlass: '+t.item.title));
    ol.append(li);
  }
  todo.append(ol);
  const grid = element('div',null,'woche-grid');
  for (const g of groups) {
    const card = element('article',null,'woche-card tone-'+g.area.tone);
    const h = element('div',null,'woche-card-head');
    h.append(element('h4',g.area.label), element('span',`${g.items.length} ${g.items.length===1?'Meldung':'Meldungen'}`));
    const list = element('ul');
    for (const item of g.items.slice(0,4)) {
      const li = element('li');
      const url = safeUrl(item.url);
      const title = url ? link(item.title,url) : element('span',item.title);
      if (item.hot) li.classList.add('hot');
      const meta = element('small',`${item.provider} · ${formatDate(item.date)}`);
      const text = (item.impact || item.summary || '').split(/(?<=[.!?])\s/)[0];
      li.append(title, meta, element('p',text));
      list.append(li);
    }
    card.append(h,list);
    if (g.items.length>4) card.append(element('p',`+ ${g.items.length-4} weitere im Briefing und Marktbriefing`,'woche-more'));
    grid.append(card);
  }
  const share = element('div',null,'woche-share');
  const text = [`KI-Wochenrückblick ${span}`,'',`Aufgaben:`,...tasks.map((t,i)=>`${i+1}. ${t.area.label}: ${t.area.steps[0]} (Anlass: ${t.item.title})`),'',
    ...groups.flatMap(g=>[`${g.area.label}:`,...g.items.slice(0,3).map(i=>`- ${i.title}`),''])].join('\n');
  const pre = element('pre',text);
  pre.hidden = true;
  const btn = element('button','Wochenbriefing für den Team-Chat kopieren','woche-copy'); btn.type='button';
  btn.addEventListener('click',async()=>{
    const label = btn.textContent;
    try { await navigator.clipboard.writeText(text); btn.textContent='Kopiert ✓'; }
    catch { pre.hidden=false; const r=document.createRange(); r.selectNodeContents(pre); const sel=getSelection(); sel.removeAllRanges(); sel.addRange(r); btn.textContent='Markiert – jetzt kopieren'; }
    setTimeout(()=>{btn.textContent=label;},2200);
  });
  share.append(btn, pre);
  root.replaceChildren(head, todo, grid, share);
}

let betriebArea = '';
function betriebItems() {
  const seen = new Set();
  return [...releases,...marketNews,...(liveFeeds.live?.items||[]),...(liveFeeds.market?.items||[])]
    .filter(item=>{ const key = (item.url||item.title).split('?')[0]; if (seen.has(key)) return false; seen.add(key); return daysAgo(item.date) <= 21 && daysAgo(item.date) >= -1; })
    .sort((a,b)=>b.date.localeCompare(a.date));
}
function renderBetrieb(match) {
  const items = betriebItems().filter(match);
  const counts = {};
  for (const item of items) { const key = praxisFor(item).key; counts[key] = (counts[key]||0) + 1; }
  const bar = select('betrieb-areas');
  const chip = (key,label,count,tone) => {
    const button = element('button',null,'chip area-filter'+(tone ? ' tone-'+tone : '')+(betriebArea===key ? ' on' : ''));
    button.type = 'button';
    button.append(element('span',label),element('b',String(count)));
    button.addEventListener('click',()=>{ betriebArea = betriebArea===key ? '' : key; render(); });
    return button;
  };
  bar.replaceChildren(chip('', 'Alle', items.length), ...allPraxisAreas.filter(area=>counts[area.key]).map(area=>chip(area.key,area.label,counts[area.key],area.tone)));
  renderCards('radar-betrieb',items.filter(item=>!betriebArea || praxisFor(item).key===betriebArea).slice(0,60),'Keine passenden Meldungen.');
}

// ===== Modelle: News und Updates pro KI-Modell =====
const MODELLE = [
  {id:'claude', name:'Claude', firma:'Anthropic', zeichen:'✳️', provider:['Anthropic'], re:/\bclaude\b|anthropic/i},
  {id:'chatgpt', name:'ChatGPT', firma:'OpenAI', zeichen:'🟢', provider:['OpenAI'], re:/chatgpt|openai|\bgpt-?\d|\bsora\b|\bcodex\b/i},
  {id:'gemini', name:'Gemini', firma:'Google', zeichen:'🔷', provider:['Google','Google DeepMind'], re:/gemini|deepmind|notebooklm|\bgemma\b|google ai\b/i},
  {id:'grok', name:'Grok', firma:'xAI', zeichen:'✖️', provider:['xAI'], re:/\bgrok\b|\bxai\b|x\.ai\b/i},
  {id:'copilot', name:'Copilot', firma:'Microsoft & GitHub', zeichen:'🪟', provider:['Microsoft','GitHub'], re:/copilot/i, nurEigen:{GitHub:/copilot|\bai\b|agent|\bmodel|token/i}},
  {id:'meta', name:'Meta AI & Llama', firma:'Meta', zeichen:'♾️', provider:['Meta'], re:/\bllama\b|meta ai\b|\bmeta\b(?!-?daten)/i},
  {id:'mistral', name:'Mistral', firma:'Mistral AI', zeichen:'🌬️', provider:['Mistral'], re:/mistral|le chat\b/i},
  {id:'deepseek', name:'DeepSeek', firma:'DeepSeek', zeichen:'🐋', provider:['DeepSeek'], re:/deepseek/i},
  {id:'china', name:'Qwen, Kimi & Co.', firma:'Alibaba, Moonshot, Z.ai', zeichen:'🀄', provider:['Alibaba','Tencent','Z.ai','Z.ai und Moonshot','Meituan'], re:/\bqwen|alibaba|\bkimi\b|moonshot|\bz\.ai\b|\bglm-?\d|minimax|hunyuan|\btencent\b|stepfun/i},
  {id:'amazon', name:'Amazon Nova & Alexa+', firma:'Amazon', zeichen:'📦', provider:['Amazon','AWS'], re:/amazon nova|\bnova (pro|premier|lite|micro|act|sonic)\b|\balexa\+|amazon\b.{0,40}\b(ki-modell|modell|ergo|nova|trainium|bedrock)|\bergo\b.{0,30}\bamazon|\bbedrock\b/i},
  {id:'perplexity', name:'Perplexity', firma:'Perplexity AI', zeichen:'🔎', provider:['Perplexity'], re:/perplexity/i},
  {id:'apple', name:'Apple Intelligence', firma:'Apple', zeichen:'🍏', provider:['Apple'], re:/apple intelligence|\bsiri\b|apple\b.{0,40}\b(ki|ai|modell|foundation|intelligence)\b/i},
  {id:'offen', name:'Offene Modelle', firma:'Hugging Face & Co.', zeichen:'🤗', provider:['Hugging Face','Nous Research','Liquid AI'], re:/hugging ?face|open[- ]weights?|open-source-modell|\bgguf\b/i},
];
const MODELL_KEY = 'kira-modell';
let modellWahl = (()=>{ try { const v = localStorage.getItem(MODELL_KEY); return MODELLE.some(m=>m.id===v) ? v : 'claude'; } catch { return 'claude'; } })();
let modellMehr = false;
const heuteIso = () => new Date().toLocaleDateString('sv',{timeZone:'Europe/Berlin'});
const tageSeit = date => Math.round((new Date(heuteIso()) - new Date(String(date).slice(0,10))) / 864e5);
const wannText = date => { const n = tageSeit(date); return n <= 0 ? 'Heute' : n === 1 ? 'Gestern' : formatDate(date); };
const releaseSet = new Set(releases);
function istOffiziell(item, m) {
  if (!m.provider.includes(item.provider)) return false;
  if (releaseSet.has(item)) return true;
  return sources.some(source=>source.label===item.source && source.feed && !/^Google News/.test(source.label));
}
function modellItems(id, tage = 30) {
  const m = MODELLE.find(x=>x.id===id);
  if (!m) return [];
  const seen = new Set();
  return [...releases,...marketNews,...(liveFeeds.live?.items||[]),...(liveFeeds.market?.items||[])]
    .filter(item=>{
      const n = tageSeit(item.date);
      if (n > tage || n < -1) return false;
      // Eigene Quellen des Anbieters zählen immer. Presse (Google News, Pressefeeds) nur, wenn das Modell im Titel steht;
      // bei redaktionellen Meldungen zählt auch die Zusammenfassung.
      const redaktion = releaseSet.has(item) || marketNews.includes(item);
      const eigen = m.provider.includes(item.provider) && !/^Google News/.test(item.source || '') && (m.nurEigen?.[item.provider]?.test(item.title) ?? true);
      const text = [item.title,item.title_de,redaktion ? item.summary : ''].filter(Boolean).join(' ');
      if (!eigen && !m.re.test(text)) return false;
      const key = (item.url && !/release-notes|changelog/.test(item.url) ? item.url.split('?')[0] : '') || (item.provider+'|'+item.title).toLowerCase();
      // Dieselbe Meldung aus mehreren Quellen (z. B. Google News und Fachmedium) nur einmal zeigen.
      const tkey = anzeigeTitel(item).titel.toLowerCase().replace(/[^a-z0-9äöüß]+/g,' ').trim().slice(0,70);
      if (seen.has(key) || seen.has(tkey)) return false;
      seen.add(key); seen.add(tkey); return true;
    })
    .map(item=>({item, art:istOffiziell(item,m) ? 'update' : 'news'}))
    .sort((a,b)=>String(b.item.date).localeCompare(String(a.item.date)));
}
// Google-News-Titel enden auf „ - Medium“: Medium als Quelle zeigen, Titel kürzen. Reine Versionsnummern bekommen einen Namen.
function anzeigeTitel(item) {
  let titel = item.title_de || item.title, medium = '';
  const teile = titel.split(/\s[-–]\s/);
  const gn = /^Google News/.test(item.source || '') && teile.length > 1 && teile.at(-1).length <= 60;
  if (gn) { medium = teile.pop(); titel = teile.join(' – '); }
  if (/^v?\d+(\.\d+)+\b/.test(titel)) titel = 'Neue Version: '+(item.source || item.provider).replace(/ ?(Changelog|Versionshinweise|Release Notes?)/i,'')+' '+titel;
  return {titel, medium, gn};
}
function modellZeile(x) {
  const {item, art} = x;
  const li = element('li',null,'mo-zeile'+(tageSeit(item.date) <= 0 ? ' heute' : ''));
  const meta = element('div',null,'mo-meta');
  meta.append(element('span',wannText(item.date),'mo-wann'),element('span',art==='update' ? 'Update' : 'News','mo-art '+art));
  const {titel, medium, gn} = anzeigeTitel(item);
  meta.append(element('span',medium || item.source || item.provider,'mo-quelle'));
  li.append(meta);
  if (safeUrl(item.url)) { const a = link(titel,item.url); a.className = 'mo-titel'; li.append(a); }
  else li.append(element('b',titel,'mo-titel'));
  if (item.title_de && item.title_de !== item.title && !gn) li.append(element('small','Original: '+item.title,'mo-orig'));
  if (item.summary_de || item.summary) li.append(element('p',item.summary_de || item.summary,'mo-text'));
  if (safeUrl(item.url) && item.language !== 'de') li.append(sourceActions(item.url,item.url,false));
  return li;
}
function modellPrompt(m, liste) {
  const zeilen = liste.slice(0,25).map((x,i)=>(i+1)+'. ['+(x.art==='update' ? 'Update' : 'News')+', '+formatDate(x.item.date)+'] '+(x.item.title_de || x.item.title)+(x.item.source ? ' ('+x.item.source+(safeUrl(x.item.url) ? ', '+x.item.url : '')+')' : ''));
  return 'Was ist neu bei '+m.name+' ('+m.firma+')? Hier die Meldungen der letzten Tage:\n\n'+zeilen.join('\n')+
    '\n\nBitte auf Deutsch:\n1. Was hat sich konkret geändert (Modelle, Funktionen, Preise, Limits, Verfügbarkeit in Europa)? Trenne offizielle Updates von Presseberichten.\n2. Was davon ist für Vertrieb, E-Commerce und den Fahrradhandel relevant – und was eher Hype?\n3. Eine Sache, die ich heute direkt ausprobieren kann, mit Schritt-für-Schritt-Anleitung.\n4. Worauf muss ich achten (Datenschutz, Kosten, Risiken)?\nErfinde nichts dazu; wenn eine Meldung unklar ist, sag es.';
}
function renderModelle() {
  const root = select('radar-modelle');
  if (!root) return;
  const chips = element('div',null,'mo-chips');
  chips.setAttribute('role','group'); chips.setAttribute('aria-label','KI-Modell wählen');
  for (const m of MODELLE) {
    const liste = modellItems(m.id,7);
    const heute = liste.filter(x=>tageSeit(x.item.date) <= 0).length;
    const b = element('button',null,'mo-chip'+(m.id===modellWahl ? ' on' : '')+(heute ? ' frisch' : ''));
    b.type = 'button'; b.setAttribute('aria-pressed',String(m.id===modellWahl));
    b.title = heute ? heute+' neu heute' : liste.length+' Meldungen in 7 Tagen';
    b.append(element('span',m.zeichen,'mo-ico'),element('span',m.name),element('b',String(liste.length)));
    b.addEventListener('click',()=>{ waehleModell(m.id); });
    chips.append(b);
  }
  const m = MODELLE.find(x=>x.id===modellWahl);
  const liste = modellItems(m.id);
  const updates = liste.filter(x=>x.art==='update'), news = liste.filter(x=>x.art==='news');
  const heute = liste.filter(x=>tageSeit(x.item.date) <= 0);
  const head = element('div',null,'box mo-head');
  const titel = element('div',null,'mo-head-t');
  titel.append(element('span',m.zeichen,'mo-gross'));
  const t2 = element('div');
  t2.append(element('small',m.firma,'mo-firma'),element('h3','Was ist neu bei '+m.name+'?'));
  const stand = [liveFeeds.live?.checkedAt, liveFeeds.market?.checkedAt].filter(Boolean).sort().pop();
  t2.append(element('p',(heute.length ? heute.length+' neu heute · ' : 'Heute noch nichts Neues · ')+liste.filter(x=>tageSeit(x.item.date) <= 7).length+' in 7 Tagen · '+updates.length+' Updates, '+news.length+' News in 30 Tagen'+(stand ? ' · Abruf '+new Date(stand).toLocaleString('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr' : ''),'sub'));
  titel.append(t2);
  const aktionen = element('div',null,'mo-aktionen');
  const kop = element('button','Zusammenfassen-Prompt kopieren','button');
  kop.type = 'button'; kop.disabled = !liste.length;
  kop.addEventListener('click',()=>copyText(modellPrompt(m,liste),kop));
  aktionen.append(kop);
  const offiziell = sources.filter(source=>m.provider.includes(source.provider) && !/^Google News/.test(source.label));
  if (offiziell.length) {
    const quellen = element('div',null,'mo-offiziell');
    quellen.append(element('span','Offizielle Quellen:'));
    for (const source of offiziell) quellen.append(link(source.label+' ↗',source.url));
    aktionen.append(quellen);
  }
  head.append(titel,aktionen);
  const teile = [chips,head];
  if (!liveFeeds.live || !liveFeeds.market) teile.push(element('p','Die Live-Feeds werden geladen …','notice'));
  const spalte = (h, sub, items, leer) => {
    const box = element('div',null,'mo-spalte');
    box.append(element('h4',h+' ('+items.length+')'),element('p',sub,'mo-sub'));
    if (!items.length) { box.append(element('p',leer,'notice')); return box; }
    const ul = element('ul',null,'mo-liste');
    ul.append(...items.slice(0,modellMehr ? 60 : 10).map(modellZeile));
    box.append(ul);
    return box;
  };
  const cols = element('div',null,'mo-cols');
  cols.append(
    spalte('⚡ Updates & Releases','Direkt vom Anbieter: Changelogs, Versionshinweise, Produktnews.',updates,'Keine offiziellen Updates in den letzten 30 Tagen.'),
    spalte('📰 News & Berichte','Presse und Branchenmedien über '+m.name+'.',news,'Keine Presseberichte in den letzten 30 Tagen.'));
  teile.push(cols);
  if (!modellMehr && (updates.length > 10 || news.length > 10)) {
    const mehr = element('button','Alle Meldungen der letzten 30 Tage anzeigen','button mo-mehr'); mehr.type = 'button';
    mehr.addEventListener('click',()=>{ modellMehr = true; renderModelle(); });
    teile.push(mehr);
  }
  root.replaceChildren(...teile);
}
function waehleModell(id) {
  if (!MODELLE.some(m=>m.id===id)) return;
  modellWahl = id; modellMehr = false;
  try { localStorage.setItem(MODELL_KEY,id); } catch {}
  if (view==='modelle') renderModelle();
  document.dispatchEvent(new CustomEvent('kompass:modell',{detail:{id}}));
}

async function refresh(scope,force) {
  const panel = feedPanels[scope];
  const status = select(panel.status);
  const button = select(panel.button);
  button.disabled = true;
  status.textContent = 'Quellen werden abgefragt …';
  try {
    // Lokal liefert der Server live, auf GitHub Pages ist es der zuletzt von der Action erzeugte Stand.
    const query = force ? '?refresh=1&t='+Date.now() : '';
    const response = await fetch('radar-'+scope+'.json'+query,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if (!response.ok) throw new Error('Feed nicht verfügbar');
    const data = await response.json();
    liveFeeds[scope] = data;
    window.KIRA_LIVE = [...(liveFeeds.live?.items||[]),...(liveFeeds.market?.items||[])];
    document.dispatchEvent(new CustomEvent('kompass:feeds',{detail:{scope}}));
    const ok = data.statuses.filter(source=>source.ok).length;
    status.textContent = 'Letzter Abruf: '+new Date(data.checkedAt).toLocaleString('de-DE',{timeZone:'Europe/Berlin'})+' Uhr · '+ok+' von '+data.statuses.length+' Feeds erreichbar.';
  } catch {
    status.textContent = 'Live-Abruf momentan nicht verfügbar. Das Briefing und die Quellenlinks bleiben zugänglich.';
  } finally {
    button.disabled = false;
    renderSources(scope);
    render();
  }
}

function renderSources(scope) {
  const panel = feedPanels[scope];
  select(panel.list).replaceChildren(...panel.sources.map(source=>{
    const item = element('li');
    const state = liveFeeds[scope]?.statuses.find(status=>status.id===source.id);
    item.append(element('strong',source.label),document.createTextNode(source.feed
      ? ' · '+(state ? state.ok ? 'abgerufen' : 'Abruf fehlgeschlagen' : 'noch nicht abgerufen')
      : ' · Direktlink'),sourceActions(source.url,source.url,source.language==='de'));
    return item;
  }));
}

function renderProviderOptions() {
  const dropdown = select('radar-provider');
  const previous = dropdown.value;
  const dataset = view==='market' ? [...marketNews,...marketSources] :
    view==='saved' ? [...saved.values()] : [...releases,...sources];
  const names = [...new Set(dataset.map(item=>item.provider))].sort();
  dropdown.replaceChildren(element('option',view==='market' ? 'Alle Quellen' : 'Alle Anbieter'));
  dropdown.firstElementChild.value = '';
  for (const name of names) {
    const option = element('option',name);
    option.value = name;
    dropdown.append(option);
  }
  dropdown.value = names.includes(previous) ? previous : '';
}

// Aktiven Reiter in einer wischbaren Zeile ganz sichtbar halten, mit etwas Luft zum Rand.
function keepVisible(tab) {
  const row = tab.parentElement;
  if (!row || row.scrollWidth <= row.clientWidth) return;
  const box = row.getBoundingClientRect(), item = tab.getBoundingClientRect();
  if (item.left < box.left + 16) row.scrollLeft -= box.left + 16 - item.left;
  else if (item.right > box.right - 28) row.scrollLeft += item.right - box.right + 28;
}

function setView(next) {
  view = next;
  select('radar-controls').hidden = !['alle','live','saved','market','betrieb'].includes(view);
  select('radar-type').hidden = view!=='alle';
  select('radar-sort').hidden = view!=='alle';
  select('radar-hot').hidden = view!=='brief';
  select('radar-market-type').hidden = view!=='market';
  renderProviderOptions();
  document.querySelectorAll('[data-radar-view]').forEach(button=>{
    const active = button.dataset.radarView===view;
    button.classList.toggle('on',active);
    button.setAttribute('aria-pressed',String(active));
    if (active) keepVisible(button);
  });
  document.querySelectorAll('[data-radar-panel]').forEach(panel=>{panel.hidden=panel.dataset.radarPanel!==view;});
  render();
  const panel = feedPanels[view];
  if (view==='brief' || view==='alle') for (const scope of ['live','market']) if (!liveFeeds[scope] && !select(feedPanels[scope].button).disabled) void refresh(scope,false);
  if (panel && !liveFeeds[view] && !select(panel.button).disabled) void refresh(view,false);
  if (view==='betrieb' || view==='modelle') for (const scope of ['live','market']) if (!liveFeeds[scope] && !select(feedPanels[scope].button).disabled) void refresh(scope,false);
}

select('radar-editorial-date').textContent = 'Oben die neuesten Meldungen aus Live-Quellen und Internet-Suche, darunter die redaktionell eingeordneten (Stand '+formatDate(editorialDate)+') mit Ablauf und fertigem Prompt für den Betrieb.';
select('radar-market-date').textContent = 'Marktbriefing · Stand '+formatDate(editorialDate);
for (const [scope,panel] of Object.entries(feedPanels)) {
  select(panel.button).addEventListener('click',()=>void refresh(scope,true));
  renderSources(scope);
}
for (const id of ['radar-search','radar-provider','radar-type','radar-market-type','radar-sort']) select(id).addEventListener('input',render);
document.querySelectorAll('[data-radar-view]').forEach(button=>button.addEventListener('click',()=>{
  const next = button.dataset.radarView;
  const ziel = next==='market' ? '#markt' : next==='modelle' ? '#modelle' : '';
  if (ziel && location.hash!==ziel) history.pushState(null,'',ziel);
  else if (!ziel && ['#markt','#modelle'].includes(location.hash)) history.replaceState(null,'','#radar');
  setView(next);
}));

const navigation = document.querySelector('.tabs');
const subpages = [...navigation.querySelectorAll('[data-tab]')];
const primary = [...navigation.querySelectorAll('[data-nav-target]')];
const sections = [...document.querySelectorAll('main > .section')];

function showPage(page, scroll = false) {
  const subpage = subpages.find(tab=>tab.dataset.tab===page);
  const group = subpage?.closest('[data-nav-section]').dataset.navSection || 'radar';
  for (const button of primary) {
    const active = button.dataset.navTarget===group;
    button.classList.toggle('active',active);
    if (active) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  }
  for (const section of navigation.querySelectorAll('[data-nav-section]')) {
    section.hidden = section.dataset.navSection!==group;
  }
  for (const tab of subpages) {
    const active = tab.dataset.tab===page;
    tab.classList.toggle('active',active);
    if (active) {
      tab.setAttribute('aria-current','page');
      // In der wischbaren Unternavigation den aktiven Reiter sichtbar halten.
      keepVisible(tab);
    }
    else tab.removeAttribute('aria-current');
  }
  for (const section of sections) section.classList.toggle('active',section.id===page);
  document.body.dataset.zone = group;
  document.dispatchEvent(new CustomEvent('kompass:page',{detail:{page, group}}));
  if (scroll && window.scrollY > document.querySelector('.kompass-header').offsetHeight) {
    window.scrollTo({top:document.querySelector('.kompass-header').offsetHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }
}

function navigate(page) {
  const hash = '#'+page;
  if (location.hash!==hash) history.pushState(null,'',hash);
  showPage(page,true);
  if (page==='radar') setView('brief');
}

function restorePage() {
  const alias = {models:'kiguide', wahlhilfe:'kiguide', start:'kiguide', grok:'kiguide'};
  if (alias[location.hash.slice(1)]) history.replaceState(null,'','#'+alias[location.hash.slice(1)]);
  const page = location.hash.slice(1);
  if (page==='markt' || page==='modelle') {
    showPage('radar');
    setView(page==='markt' ? 'market' : 'modelle');
    return;
  }
  if (subpages.some(tab=>tab.dataset.tab===page)) showPage(page);
  else { showPage('radar'); setView('brief'); }
}

navigation.addEventListener('click',event=>{
  const button = event.target.closest('[data-nav-target],[data-tab]');
  if (button) navigate(button.dataset.navTarget || button.dataset.tab);
});
window.addEventListener('popstate',restorePage);
window.addEventListener('hashchange',restorePage);
document.querySelector('[data-market-shortcut]').addEventListener('click',event=>{
  event.preventDefault();
  if (location.hash!=='#markt') history.pushState(null,'','#markt');
  showPage('radar',true);
  setView('market');
});

// ===== Kompass: Trend der Woche und heißeste Meldungen =====
const axes = [
  {key:'agent', label:'Agenten', angle:0, types:['Agent']},
  {key:'model', label:'Modelle', angle:90, types:['Modell','Chips & Infrastruktur']},
  {key:'rules', label:'Sicherheit & Regeln', short:'Regeln', angle:180, types:['Forschung','Politik & Regulierung']},
  {key:'biz', label:'Produkte & Business', short:'Business', angle:270, types:['Vertrieb','Produkt','Unternehmen & Markt']},
];
const axisOf = item => axes.find(axis=>axis.types.includes(item.type)) || axes[3];
const daysAgo = date => Math.round((new Date(editorialDate) - new Date(date)) / 864e5);
const alterTage = date => Math.max(0, Math.round((Date.now() - new Date(date)) / 864e5));
const svgNode = (tag, attrs) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  return node;
};

// Thema einer Meldung: redaktionelle Art oder (bei Live-Meldungen ohne Art) anhand des Titels
const AXIS_RX = [
  ['agent',/agent|agentic|operator|computer use|codex|claude code|copilot studio|workflow|automati/i],
  ['rules',/gesetz|regul|verordnung|eu[- ]|ai act|datenschutz|privacy|sicherheit|security|lücke|klage|lawsuit|gericht|urheber|copyright|verbot|forschung|research|studie|paper/i],
  ['model',/modell|model|gpt|gemini|claude|llama|qwen|deepseek|mistral|grok|weights|benchmark|chip|gpu|nvidia|rechenzentr|token/i],
];
function axisFor(item) {
  if (item.type) return axisOf(item);
  const t = [item.title_de,item.title,item.summary_de].filter(Boolean).join(' ');
  const hit = AXIS_RX.find(([,rx])=>rx.test(t));
  return axes.find(a=>a.key===(hit ? hit[0] : 'biz'));
}
function kompassDaten() {
  const frisch = [...(liveFeeds.live?.items||[]),...(liveFeeds.market?.items||[])].filter(i=>alterTage(i.date) <= 7);
  const heissUrls = new Set((uebersicht?.heiss||[]).map(x=>x.url));
  if (frisch.length >= 8) return {live:true, items:frisch.map(i=>({...i, hot:heissUrls.has(i.url), alter:alterTage(i.date)}))};
  return {live:false, items:[...releases,...marketNews].filter(i=>daysAgo(i.date) >= 0 && daysAgo(i.date) <= 7).map(i=>({...i, alter:daysAgo(i.date)}))};
}
function renderPulse() {
  const {live, items:recent} = kompassDaten();
  const weights = Object.fromEntries(axes.map(axis=>[axis.key,0]));
  for (const item of recent) weights[axisFor(item).key] += (item.hot ? 2 : 1) * (1 - Math.min(item.alter,9) / 10);
  // Hat Claude die Woche eingeordnet, zählt dessen Gewichtung (die Punkte bleiben die echten Meldungen).
  const k = uebersicht?.kompass;
  if (k) { weights.agent = k.Agenten; weights.model = k.Modelle; weights.rules = k.Regeln; weights.biz = k.Business; }
  let x = 0, y = 0;
  for (const axis of axes) { const rad = axis.angle * Math.PI / 180; x += Math.sin(rad) * weights[axis.key]; y += Math.cos(rad) * weights[axis.key]; }
  const angle = (Math.atan2(x, y) * 180 / Math.PI + 360) % 360;
  const leader = axes.reduce((best,axis)=>weights[axis.key] > weights[best.key] ? axis : best, axes[0]);
  const total = Object.values(weights).reduce((a,b)=>a+b,0) || 1;

  const dial = select('pulse-dial');
  dial.replaceChildren();
  for (let i = 0; i < 72; i++) {
    const major = i % 18 === 0, mid = i % 6 === 0;
    const rad = i * 5 * Math.PI / 180, r1 = major ? 80 : mid ? 84 : 87, r2 = 91;
    dial.append(svgNode('line',{x1:100+Math.sin(rad)*r1, y1:100-Math.cos(rad)*r1, x2:100+Math.sin(rad)*r2, y2:100-Math.cos(rad)*r2, class: major ? 'tick major' : mid ? 'tick mid' : 'tick'}));
  }
  for (const r of [30,52,74]) dial.append(svgNode('circle',{cx:100, cy:100, r, class:'ring'}));
  // Jede Meldung als Punkt: Richtung = Thema, Abstand zur Mitte = Alter.
  recent.slice(0,90).forEach((item,index)=>{
    const axis = axisFor(item);
    const spread = ((index * 37) % 50) - 25;
    const rad = (axis.angle + spread) * Math.PI / 180;
    const r = 22 + Math.min(item.alter,7) * 7.5;
    const dot = svgNode('circle',{cx:100+Math.sin(rad)*r, cy:100-Math.cos(rad)*r, r: item.hot ? 3.2 : 2, class: item.hot ? 'blip hot' : 'blip'});
    dot.style.animationDelay = (index * .13 % 2.4) + 's';
    dial.append(dot);
  });
  // Beschriftung zuletzt, damit die Punkte sie nicht verdecken.
  for (const axis of axes) {
    const rad = axis.angle * Math.PI / 180;
    const label = svgNode('text',{x:100+Math.sin(rad)*68, y:100-Math.cos(rad)*68+3, class: axis===leader ? 'axis lead' : 'axis'});
    label.textContent = axis.short || axis.label;
    dial.append(label);
  }

  const needle = select('pulse-needle');
  requestAnimationFrame(()=>requestAnimationFrame(()=>{ needle.style.transform = `rotate(${angle}deg)`; }));
  select('pulse-stand').textContent = live ? 'Dein KI-Kompass · live, letzte 7 Tage' : 'Dein KI-Kompass · Stand ' + formatDate(editorialDate);
  const heading = select('pulse-heading');
  heading.textContent = 'Die Nadel zeigt diese Woche auf ';
  heading.append(element('em',leader.label));
  const hot = recent.filter(item=>item.hot).length;
  select('pulse-meta').textContent = (k?.satz ? k.satz + ' ' : '') + `${recent.length} Meldungen in 7 Tagen${hot ? ', ' + hot + ' davon heiß' : ''}. Je näher ein Punkt an der Mitte, desto frischer.`;
  kompassStand = {weights, total, leader, recent, live};
  if (!kompassGewaehlt) kompassWahl = leader.key;
  renderKompassAuswahl();
}
// Auswahl im Kompass: Balken antippen → Einordnung von Claude, Veränderung, Verlauf und die wichtigsten Meldungen dieser Richtung
let kompassStand = null, kompassWahl = '', kompassGewaehlt = false;
const ACHS_NAME = {agent:'Agenten', model:'Modelle', rules:'Regeln', biz:'Business'};
function kompassBasis() {
  const v = uebersicht?.kompass?.verlauf || [];
  const heute = heuteIso();
  const alt = v.filter(e=>e.tag < heute);
  if (alt.length) {
    const ziel = alt.find(e=>tageSeit(e.tag) <= 7) || alt[0];
    const sum = Object.values(ACHS_NAME).reduce((s,n)=>s+(Number(ziel[n])||0),0) || 1;
    return {seit:ziel.tag, anteile:Object.fromEntries(Object.entries(ACHS_NAME).map(([k,n])=>[k,(Number(ziel[n])||0)/sum*100]))};
  }
  // Ohne Verlauf: die Woche davor aus den Feeds (8 bis 14 Tage alt)
  const vorher = [...(liveFeeds.live?.items||[]),...(liveFeeds.market?.items||[])].filter(i=>{ const t = alterTage(i.date); return t >= 8 && t <= 14; });
  if (vorher.length < 6) return null;
  const w = {agent:0,model:0,rules:0,biz:0};
  for (const i of vorher) w[axisFor(i).key]++;
  return {seit:'vorwoche', anteile:Object.fromEntries(Object.entries(w).map(([k,n])=>[k,n/vorher.length*100]))};
}
function sparkline(werte) {
  const svg = svgNode('svg',{viewBox:'0 0 60 18', class:'k-spark', 'aria-hidden':'true'});
  const max = Math.max(...werte, 1), min = Math.min(...werte, 0);
  const pts = werte.map((w,i)=>`${(i/(werte.length-1))*58+1},${17-((w-min)/((max-min)||1))*15}`).join(' ');
  svg.append(svgNode('polyline',{points:pts}));
  return svg;
}
function renderKompassAuswahl() {
  if (!kompassStand) return;
  const {weights, total, leader, recent} = kompassStand;
  const basis = kompassBasis();
  const verlauf = (uebersicht?.kompass?.verlauf || []);
  const bars = select('pulse-bars');
  bars.replaceChildren();
  for (const axis of axes) {
    const share = Math.round(weights[axis.key] / total * 100);
    const row = element('button',null,'pulse-bar' + (axis===leader ? ' lead' : '') + (axis.key===kompassWahl ? ' sel' : ''));
    row.type = 'button'; row.setAttribute('role','tab'); row.setAttribute('aria-selected',String(axis.key===kompassWahl));
    const track = element('span',null,'pulse-track');
    const fill = element('i');
    fill.style.setProperty('--w', share + '%');
    track.append(fill);
    const wert = element('b',share + ' %');
    if (basis) {
      const d = Math.round(share - basis.anteile[axis.key]);
      if (Math.abs(d) >= 2) wert.append(element('small',(d > 0 ? '▲' : '▼') + Math.abs(d), d > 0 ? 'k-up' : 'k-down'));
    }
    row.append(element('span',axis.short || axis.label,'pulse-bar-label'),track,wert);
    row.addEventListener('click',()=>{ kompassWahl = axis.key; kompassGewaehlt = true; renderKompassAuswahl(); });
    bars.append(row);
  }
  select('pulse-dial').querySelectorAll('text.axis').forEach((t,i)=>t.classList.toggle('sel',axes[i].key===kompassWahl));
  // Detail der gewählten Richtung
  const axis = axes.find(a=>a.key===kompassWahl);
  const box = select('kompass-detail');
  const name = ACHS_NAME[axis.key];
  const head = element('div',null,'kd-head');
  head.append(element('span',axis.label,'kd-name'),element('span',Math.round(weights[axis.key]/total*100)+' % der Woche','kd-share'));
  if (basis) {
    const d = Math.round(weights[axis.key]/total*100 - basis.anteile[axis.key]);
    head.append(element('span',(d > 0 ? '▲ +' : d < 0 ? '▼ ' : '± ')+d+' Punkte '+(basis.seit==='vorwoche' ? 'zur Vorwoche' : 'seit '+formatDate(basis.seit)),'kd-delta '+(d > 0 ? 'k-up' : d < 0 ? 'k-down' : '')));
  }
  const parts = [head];
  const text = uebersicht?.kompass?.achsen?.[name];
  if (text) parts.push(element('p',text,'kd-text'));
  if (verlauf.length >= 3) {
    const sp = element('div',null,'kd-verlauf');
    sp.append(element('small','Verlauf '+verlauf.length+' Tage'),sparkline(verlauf.map(e=>Number(e[name])||0)));
    parts.push(sp);
  }
  const heissUrls = new Set((uebersicht?.heiss||[]).map(x=>x.url));
  const titelGesehen = new Set();
  const liste = recent.filter(i=>{ const t = String(i.title_de || i.title).toLowerCase().slice(0,50); if (titelGesehen.has(t) || axisFor(i).key!==axis.key) return false; titelGesehen.add(t); return true; })
    .sort((a,b)=>(heissUrls.has(b.url)?1:0)-(heissUrls.has(a.url)?1:0) || a.alter-b.alter).slice(0,4);
  if (liste.length) {
    const ul = element('div',null,'kd-liste');
    for (const i of liste) {
      const b = element('button',null,'kd-item'); b.type = 'button';
      const heiss = (uebersicht?.heiss||[]).find(x=>x.url===i.url);
      b.append(element('span',(heissUrls.has(i.url) ? '🔥 ' : '')+(erklaerungFuer(i.url) ? '📖 ' : '')+(i.provider || i.source || '')+' · '+(i.alter===0 ? 'heute' : i.alter===1 ? 'gestern' : 'vor '+i.alter+' Tagen'),'kd-meta'),element('b',i.title_de || i.title));
      b.addEventListener('click',()=>openHot({provider:i.provider || i.source || '', date:i.date, type:heiss?.typ || i.type, title:i.title_de || i.title, summary:i.summary_de || i.summary || '', impact:heiss?.warum || i.impact, url:i.url, language:i.language}));
      ul.append(b);
    }
    parts.push(element('span','Die wichtigsten Meldungen dazu','kd-sub'),ul);
  } else parts.push(element('p','Diese Woche keine einzelne Meldung in dieser Richtung.','kd-text'));
  box.replaceChildren(...parts);
}

const typeTone = {Agent:'violet', Modell:'indigo', Vertrieb:'green', Produkt:'amber', Forschung:'teal', 'Politik & Regulierung':'slate', 'Unternehmen & Markt':'rose', 'Chips & Infrastruktur':'orange'};

let hotListener = false;
function renderHotDeck(frisch) {
  const items = frisch || [...releases,...marketNews].filter(item=>item.hot).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10);
  const deck = select('hotdeck'), dots = select('hot-dots');
  deck.replaceChildren(); dots.replaceChildren(); deck.scrollLeft = 0;
  items.forEach((item,index)=>{
    const card = element('button',null,'hot-card tone-' + (typeTone[item.type] || 'rose'));
    card.type = 'button';
    card.setAttribute('role','listitem');
    const top = element('div',null,'hot-top');
    top.append(element('span',String(index+1).padStart(2,'0'),'hot-num'));
    if (alterTage(item.date) <= 1) top.append(element('span','Neu','hot-new'));
    top.append(element('span',item.type,'hot-type'));
    const flames = element('span',null,'hot-heat');
    const heat = Math.max(1, 3 - Math.floor(alterTage(item.date) / 2));
    flames.setAttribute('aria-label',`Hitze ${heat} von 3`);
    for (let i = 0; i < 3; i++) flames.append(element('i',null,i < heat ? 'on' : ''));
    const body = element('div',null,'hot-body');
    body.append(element('span',item.provider + ' · ' + formatDate(item.date),'hot-meta'),element('h4',item.title),element('p',item.impact || item.summary));
    const foot = element('div',null,'hot-foot');
    foot.append(flames,element('span','Details','hot-more'));
    card.append(top,body,foot);
    card.addEventListener('click',()=>openHot(item));
    deck.append(card);
    dots.append(element('i'));
  });
  const update = () => {
    const cards = [...deck.children];
    const center = deck.scrollLeft + deck.clientWidth / 2;
    let active = 0, best = Infinity;
    cards.forEach((card,index)=>{ const d = Math.abs(card.offsetLeft - deck.offsetLeft + card.offsetWidth / 2 - center); if (d < best) { best = d; active = index; } });
    [...dots.children].forEach((dot,index)=>dot.classList.toggle('on',index===active));
    select('hot-hint').textContent = `${active+1} / ${cards.length}`;
  };
  if (!hotListener) { hotListener = true; deck.addEventListener('scroll',()=>requestAnimationFrame(()=>updateHot?.()),{passive:true}); }
  updateHot = update;
  update();
}
let updateHot = null;

// Der Dialog muss außerhalb von #radar-hot liegen, sonst bleibt er in anderen Tabs unsichtbar
document.body.append(select('hot-dialog'));
function openHot(item) {
  const dialog = select('hot-dialog'), body = select('hot-dialog-body');
  body.replaceChildren();
  const head = element('div',null,'begriff-dialog-head');
  const titleBox = element('div');
  titleBox.append(element('span',item.provider + ' · ' + formatDate(item.date) + (item.type ? ' · ' + item.type : ''),'hot-dialog-meta'),element('h3',item.title));
  if (item.status) titleBox.append(element('p',item.status,'begriff-alias'));
  const close = element('button','✕','begriff-close');
  close.type = 'button';
  close.setAttribute('aria-label','Schließen');
  close.addEventListener('click',()=>dialog.close());
  head.append(titleBox,close);
  if (item.url) markiereGelesen(item.url);
  const kz = kurzFuer(item.url,item.date);
  if (kz) { titleBox.append(ampel(kz.quelle)); }
  body.append(head,element('p',item.summary,'begriff-lead'));
  if (kz && !erklaerungFuer(item.url)) body.append(kurzBlock(kz,item));
  else if (kz && probeMoeglich(kz)) body.append(probeKnopf(kz,item));
  if (item.impact) {
    const block = element('section',null,'hot-impact');
    block.append(element('h4','Was heißt das für dich?'),element('p',item.impact));
    body.append(block);
  }
  const e = erklaerungFuer(item.url);
  if (e) body.append(erklaerungNews(e));
  else {
    const b = element('button','📖 Genauer erklären lassen (Prompt für Claude kopieren)','button erkl-btn'); b.type = 'button';
    b.addEventListener('click',async()=>{ try { await navigator.clipboard.writeText(erklaerPrompt(item)); b.textContent = 'Kopiert ✓ – jetzt in Claude einfügen'; } catch { b.textContent = 'Kopieren nicht möglich'; } });
    body.append(element('p','Für diese Meldung gibt es noch keine ausführliche Erklärung. Die wichtigsten Meldungen erklärt KIRA automatisch.','erkl-hinweis'),b);
  }
  const actions = sourceActions(item.url, item.url, item.language==='de');
  actions.classList.add('hot-actions');
  body.append(actions);
  body.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
}

renderPulse();
renderHotDeck();

// ===== Eigene Bühne für jeden Radar-Tab =====
const toneOf = {betrieb:'amber', modelle:'violet', market:'cyan', live:'green', sales:'emerald', grok:'ice', saved:'gold'};
function heroStat(value,label) {
  const box = element('div',null,'hero-stat');
  box.append(element('b',String(value)),element('span',label));
  return box;
}
function feedState(scope) {
  const data = liveFeeds[scope];
  return data ? `${data.statuses.filter(item=>item.ok).length}/${data.statuses.length}` : '…';
}
function renderHero() {
  const hero = select('radar-hero');
  if (!toneOf[view]) { hero.hidden = true; return; }
  hero.hidden = false;
  hero.className = 'view-hero tone-' + toneOf[view];
  const live = liveFeeds.live?.items || [], press = liveFeeds.market?.items || [];
  const config = {
    betrieb:{kicker:'Praxis-Feed', title:'Für den Betrieb', text:'Alle Meldungen der letzten drei Wochen nach Arbeitsbereich – jede mit Ablauf und fertigem Prompt für Vertrieb, Shop, Werkstatt und ERP.',
      stats:[[betriebItems().length,'Meldungen'],[new Set(betriebItems().map(item=>praxisFor(item).key)).size,'Bereiche'],[[...releases,...marketNews].filter(item=>item.hot).length,'heiß']]},
    market:{kicker:'Marktticker', title:'KI-Markt & News', text:'Was Presse und Branche bewegt: von heise und t3n bis The Verge, dazu Handel, Marketing und Fahrradbranche.',
      stats:[[marketNews.length,'eingeordnet'],[press.length || '…','aus der Presse'],[feedState('market'),'Quellen online']], ticker:(press.length ? press : marketNews).slice(0,14)},
    modelle:{kicker:'Pro Modell', title:'Modelle & Updates', text:'Wähle Claude, ChatGPT, Gemini oder ein anderes Modell – dann siehst du nur dessen offizielle Updates und die Presse dazu, das Neueste oben.',
      stats:[[MODELLE.length,'Modelle'],[[...live,...press].filter(item=>tageSeit(item.date)<=0).length || '–','neu heute'],[feedState('live'),'Herstellerfeeds']]},
    live:{kicker:'Direkt von den Herstellern', title:'Live-Quellen', text:'Changelogs und Blogs von OpenAI, Anthropic, Google, GitHub, Hugging Face und mehr – ungefiltert und im Original.',
      stats:[[live.length || '…','Meldungen'],[feedState('live'),'Feeds online'],[live.filter(item=>daysAgo(item.date)<=1).length,'seit gestern']], lights:liveFeeds.live?.statuses},
    sales:{kicker:'Vertrieb', title:'KI im Vertrieb', text:'Was Vertriebsteams heute schon mit KI machen – und was du davon im Fahrradhandel direkt testen kannst.',
      stats:[[[...releases,...marketNews].filter(item=>praxisFor(item).key==='vertrieb').length,'Vertriebsmeldungen'],[3,'Testfelder']]},
    grok:{kicker:'Einordnung', title:'Grok verstehen', text:'Modell, Chat, Agent, Entwicklung: was hinter den Namen von xAI steckt und wofür du was nimmst.', stats:[[4,'Bausteine']]},
    saved:{kicker:'Deine Sammlung', title:'Merkliste', text:'Gemerkte Meldungen bleiben auf diesem Gerät – samt Ablauf und Prompt.', stats:[[saved.size,'gemerkt']]},
  }[view];
  const copy = element('div',null,'hero-copy');
  copy.append(element('span',config.kicker,'hero-kicker'),element('h3',config.title),element('p',config.text));
  const stats = element('div',null,'hero-stats');
  for (const [value,label] of config.stats) stats.append(heroStat(value,label));
  hero.replaceChildren(element('div',null,'hero-glow'),copy,stats);
  if (config.lights) {
    const lights = element('div',null,'hero-lights');
    for (const state of config.lights) {
      const dot = element('i',null,state.ok ? 'ok' : 'off');
      dot.title = (sources.find(source=>source.id===state.id)?.label || state.id) + (state.ok ? ' · erreichbar' : ' · nicht erreichbar');
      lights.append(dot);
    }
    hero.append(lights);
  }
  if (config.ticker?.length) {
    const ticker = element('div',null,'hero-ticker');
    const track = element('div',null,'hero-track');
    for (const round of [0,1]) for (const item of config.ticker) {
      const entry = element('span',null,'hero-tick');
      if (round) entry.setAttribute('aria-hidden','true');
      entry.append(element('b',item.provider),document.createTextNode(item.title.replace(/\s+-\s+[^-]+$/,'')));
      track.append(entry);
    }
    ticker.append(track);
    hero.append(ticker);
  }
}

{
  const feeds = [...sources,...marketSources].filter(source=>source.feed).length;
  const today = new Intl.DateTimeFormat('de-DE',{weekday:'long', day:'numeric', month:'long', timeZone:'Europe/Berlin'}).format(new Date());
  select('radar-today').textContent = today;
  select('radar-sub').textContent = `Täglich aus ${feeds} Quellen – eingeordnet, mit Ablauf und Prompt für den Betrieb.`;
}
restorePage();

// Detail-Blätter am Handy nach unten wischen, um sie zu schließen.
let sheetDrag = null;
document.addEventListener('touchstart',event=>{
  const dialog = event.target.closest('dialog.begriff-dialog[open]');
  if (!dialog || !matchMedia('(max-width: 780px)').matches) return;
  const body = dialog.querySelector('.begriff-dialog-body');
  if (dialog.scrollTop > 0 || (body && body.scrollTop > 0)) return;
  sheetDrag = {dialog, start:event.touches[0].clientY, dy:0};
},{passive:true});
document.addEventListener('touchmove',event=>{
  if (!sheetDrag) return;
  sheetDrag.dy = Math.max(0, event.touches[0].clientY - sheetDrag.start);
  sheetDrag.dialog.style.transform = sheetDrag.dy ? `translateY(${sheetDrag.dy}px)` : '';
},{passive:true});
document.addEventListener('touchend',()=>{
  if (!sheetDrag) return;
  const {dialog, dy} = sheetDrag;
  sheetDrag = null;
  dialog.style.transform = '';
  if (dy > 110) dialog.close();
});

// Schnittstelle für Suche, Werkzeugkasten und „Neu seit deinem letzten Besuch“ (plus.js)
window.kompassRadar = {
  editorialDate, keyOf, areas:allPraxisAreas,
  items:[...releases,...marketNews],
  // Redaktionelle und Live-Meldungen der letzten drei Wochen, neueste zuerst (für das LinkedIn-Studio)
  fresh:()=>betriebItems(),
  loadFeeds() { for (const scope of ['live','market']) if (!liveFeeds[scope] && !select(feedPanels[scope].button).disabled) void refresh(scope,false); },
  render,
  modelle:MODELLE.map(({id,name,firma,zeichen})=>({id,name,firma,zeichen})),
  modellItems,
  anzeigeTitel,
  get modell() { return modellWahl; },
  waehleModell,
  zeigeModell(id) {
    if (id) waehleModell(id);
    if (location.hash!=='#modelle') history.pushState(null,'','#modelle');
    showPage('radar',true);
    setView('modelle');
  },
  focus(item) {
    const market = marketNews.includes(item);
    const hash = market ? '#markt' : '#radar';
    if (location.hash!==hash) history.pushState(null,'',hash);
    showPage('radar',true);
    for (const id of ['radar-provider','radar-type','radar-market-type']) select(id).value = '';
    select('radar-search').value = item.title;
    setView(market ? 'market' : 'alle');
    requestAnimationFrame(()=>select('radar-controls').scrollIntoView({block:'start',behavior:'smooth'}));
  },
};
document.dispatchEvent(new CustomEvent('kompass:radar'));

if ('serviceWorker' in navigator) {
  window.addEventListener('load',()=>{ navigator.serviceWorker.register('sw.js').catch(()=>{}); });
}
