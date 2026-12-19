// Bilder-Check für den Produktfeed: misst die Größe von Produktbildern direkt im Browser
// und sortiert nach den Google-Vorgaben (Pflicht ab 31.1.2027: 500 × 500 Pixel, empfohlen: 1.500 × 1.500).
// Es wird nichts gespeichert und nichts hochgeladen: Der Browser lädt nur die eingefügten Bild-Adressen.
(() => {
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
const MIN = 500, GUT = 1500, MAX_PIXEL = 64e6, MAX_BILDER = 500, GLEICHZEITIG = 6, WARTEN = 15000;
const FRIST = '2027-01-31';
const stand = {geprueft:0, rot:0, gruen:0};

// ---------- Einlesen ----------
const URL_RE = /https?:\/\/[^\s"'<>|;]+/gi;
const istBild = u => /\.(jpe?g|png|webp|gif|bmp|tiff?|avif)([?#]|$)/i.test(u);
const entschluessle = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();

// Eine CSV-Zeile mit Anführungszeichen zerlegen
function felder(zeile, t) {
  const out = []; let f = '', q = false;
  for (let i = 0; i < zeile.length; i++) {
    const c = zeile[i];
    if (q) { if (c === '"') { if (zeile[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && !f) q = true;
    else if (c === t) { out.push(f.trim()); f = ''; }
    else f += c;
  }
  out.push(f.trim());
  return out;
}

// Liest XML-Feeds, Tabellen (Tab, Semikolon, Komma) und einfache Listen. Ergebnis: [{nr, url}]
function lies(text) {
  const roh = String(text || '').replace(/^\uFEFF/, '');
  const paare = [];
  if (/<(g:)?image_link[\s>]/i.test(roh)) {
    for (const [, inhalt] of roh.matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi)) {
      const feld = n => entschluessle(inhalt.match(new RegExp(`<(?:g:)?${n}[^>]*>([\\s\\S]*?)</(?:g:)?${n}>`, 'i'))?.[1] || '');
      paare.push({nr:feld('id'), url:feld('image_link')});
    }
  } else {
    const zeilen = roh.split(/\r?\n/).filter(z => z.trim());
    const kopf = zeilen[0] || '';
    const t = ['\t', ';', ','].find(x => kopf.includes(x));
    const namen = t && !/https?:\/\//i.test(kopf) ? felder(kopf, t).map(x => x.toLowerCase()) : null;
    const iBild = namen ? namen.findIndex(n => /image|bild|foto/.test(n) && !/additional|zusatz|weitere/.test(n)) : -1;
    const iNr = namen ? namen.findIndex(n => /^(g:)?id$|^sku$|artikel.?(nr|nummer)|^nr\.?$|^art\.?-?nr/.test(n)) : -1;
    zeilen.forEach((z, i) => {
      if (namen && i === 0) return;
      if (iBild >= 0) {
        const f = felder(z, t);
        paare.push({nr:iNr >= 0 ? f[iNr] || '' : f[0] === f[iBild] ? '' : f[0], url:f[iBild] || ''});
        return;
      }
      // Ohne Kopfzeile: Adressen suchen, bei mehreren die mit Bild-Endung bevorzugen
      const tab = ['\t', ';'].find(x => z.includes(x));
      const alle = (tab ? felder(z, tab).join(' ') : z).match(URL_RE) || [];
      const urls = alle.flatMap(u => u.split(/,(?=https?:\/\/)/)).map(u => u.replace(/[,.]+$/, ''));
      if (!urls.length) return;
      const url = urls.find(istBild) || urls[urls.length - 1];
      const davor = z.slice(0, z.search(/https?:\/\//i));
      paare.push({nr:davor.split(tab || /[,|]/)[0].replace(/["']/g, '').trim(), url});
    });
  }
  const ergebnis = [], fehlt = [];
  paare.forEach((p, i) => {
    let url = ''; try { const u = new URL(p.url); if (/^https?:$/.test(u.protocol)) url = u.href; } catch {}
    const nr = String(p.nr || '').slice(0, 80) || 'Bild ' + (i + 1);
    if (url) ergebnis.push({nr, url}); else fehlt.push({nr, url:''});
  });
  return {bilder:ergebnis, fehlt};
}

// ---------- Bewerten ----------
function bewerte(b, h) {
  if (!b || !h) return {stufe:'fehler', text:'nicht ladbar, bitte Link prüfen'};
  if (b * h > MAX_PIXEL) return {stufe:'rot', text:'zu groß, höchstens 64 Megapixel'};
  if (b < MIN || h < MIN) return {stufe:'rot', text:'unter 500 × 500, vor dem 31.1.2027 ersetzen'};
  if (b < GUT || h < GUT) return {stufe:'gelb', text:'erlaubt, besser wären 1.500 × 1.500'};
  return {stufe:'gruen', text:'passt'};
}
const REIHE = {rot:0, fehler:1, gelb:2, gruen:3};
const NAME = {rot:'Ersetzen', fehler:'Nicht ladbar', gelb:'Später verbessern', gruen:'Gut'};
const KLASSE = {rot:'bad', fehler:'bad', gelb:'mid', gruen:'good'};

// Excel soll Artikelnummern nie als Formel ausführen
const zelle = x => { let s = String(x ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const alsCsv = liste => '\uFEFF' + [['Artikel', 'Status', 'Breite', 'Höhe', 'Was tun', 'Bild-Link'], ...liste.map(x => [x.nr, NAME[x.stufe], x.b || '', x.h || '', x.text, x.url])].map(z => z.map(zelle).join(';')).join('\r\n');

// ---------- Messen ----------
function miss(url) {
  return new Promise(fertig => {
    const bild = new Image();
    const ende = (b, h) => { clearTimeout(uhr); bild.onload = bild.onerror = null; bild.src = ''; fertig({b, h}); };
    const uhr = setTimeout(() => ende(0, 0), WARTEN);
    bild.referrerPolicy = 'no-referrer';
    bild.onload = () => ende(bild.naturalWidth, bild.naturalHeight);
    bild.onerror = () => ende(0, 0);
    bild.src = url;
  });
}

// ---------- Oberfläche ----------
function build() {
  const root = document.getElementById('bc-app');
  if (!root) return;
  const form = el('div', null, 'box');
  const out = el('div', null, 'lab-out');
  const eingabe = el('textarea'); eingabe.id = 'bc-text'; eingabe.rows = 8; eingabe.spellcheck = false;
  eingabe.setAttribute('aria-label', 'Artikelnummern und Bild-Links');
  eingabe.placeholder = 'Artikelnummer; Bild-Link\nFR-1001; https://www.euer-shop.de/bilder/fr-1001.jpg';
  const knopf = (text, cls, fn) => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const datei = el('input'); datei.type = 'file'; datei.accept = '.csv,.tsv,.txt,.xml'; datei.hidden = true;
  const meldung = el('p', null, 'lab-hint'); meldung.setAttribute('role', 'status');
  const start = knopf('Bilder prüfen', 'lab-btn', () => laufend ? halte() : void pruefe());
  const bar = el('div', null, 'lab-bar');
  bar.append(start, knopf('Datei öffnen', 'lab-btn ghost', () => datei.click()), knopf('Leeren', 'lab-btn ghost', () => { halte(); eingabe.value = ''; meldung.textContent = ''; out.replaceChildren(leer()); }), datei);
  datei.addEventListener('change', async () => { const f = datei.files[0]; if (f) { eingabe.value = await f.text(); meldung.textContent = f.name + ' geladen. Jetzt „Bilder prüfen“ antippen.'; } datei.value = ''; });
  form.append(el('h3', 'Feed einfügen'), eingabe, bar, meldung,
    el('p', 'Geht mit CSV, Google-Feed (XML) oder einer einfachen Liste. Die Liste bleibt auf diesem Gerät und wird nicht gespeichert, dein Browser ruft nur die Bilder ab.', 'notice'));
  const leer = () => el('p', 'Noch nichts geprüft. Bilder unter 500 × 500 Pixel lehnt Google laut Händlerbund ab dem 31. Januar 2027 ab.', 'lab-empty');
  out.append(leer());
  root.append(form, out);

  let laufend = null;
  function halte() { if (laufend) laufend.stop = true; laufend = null; start.textContent = 'Bilder prüfen'; }

  async function pruefe() {
    const {bilder, fehlt} = lies(eingabe.value);
    if (!bilder.length && !fehlt.length) { meldung.textContent = 'Ich finde keine Bild-Links. Sie müssen mit https:// beginnen.'; return; }
    const lauf = laufend = {stop:false};
    start.textContent = 'Stopp';
    const auswahl = bilder.slice(0, MAX_BILDER);
    const ergebnisse = fehlt.map(x => ({...x, b:0, h:0, stufe:'fehler', text:'kein gültiger Bild-Link'}));
    const gemessen = new Map();
    let n = 0, i = 0;
    const arbeiter = async () => {
      while (!lauf.stop && i < auswahl.length) {
        const x = auswahl[i++];
        if (!gemessen.has(x.url)) gemessen.set(x.url, miss(x.url));
        const {b, h} = await gemessen.get(x.url);
        if (lauf.stop) return;
        ergebnisse.push({...x, b, h, ...bewerte(b, h)});
        meldung.textContent = `${++n} von ${auswahl.length} Bildern geprüft …`;
      }
    };
    await Promise.all(Array.from({length:GLEICHZEITIG}, arbeiter));
    const abgebrochen = lauf.stop;
    if (laufend === lauf) halte();
    if (abgebrochen && !eingabe.value) return;
    meldung.textContent = abgebrochen ? `Gestoppt nach ${n} Bildern.` : bilder.length > MAX_BILDER ? `Die ersten ${MAX_BILDER} von ${bilder.length} Bildern sind geprüft. Den Rest bitte in einem zweiten Durchgang einfügen.` : `Fertig, ${ergebnisse.length} Einträge geprüft.`;
    if (ergebnisse.length) zeige(ergebnisse);
  }

  function zeige(liste) {
    liste.sort((a, b) => REIHE[a.stufe] - REIHE[b.stufe] || (a.b * a.h) - (b.b * b.h));
    const zahl = s => liste.filter(x => x.stufe === s).length;
    Object.assign(stand, {geprueft:liste.length, rot:zahl('rot'), gruen:zahl('gruen')});
    document.dispatchEvent(new CustomEvent('kompass:labs'));
    const box = el('div', null, 'box');
    const tage = Math.ceil((new Date(FRIST + 'T00:00:00') - Date.now()) / 864e5);
    const kopf = el('div', null, 'lab-score ' + (zahl('rot') ? 'bad' : zahl('fehler') || zahl('gelb') ? 'mid' : 'good'));
    kopf.append(el('b', String(zahl('rot'))), el('span', zahl('rot') === 1 ? 'Bild ersetzen' : 'Bilder ersetzen'),
      el('small', tage > 0 ? `Noch ${tage} ${tage === 1 ? 'Tag' : 'Tage'} bis zur Google-Frist am 31. Januar 2027.` : 'Die Google-Frist vom 31. Januar 2027 ist erreicht.'));
    const filter = el('div', null, 'lab-toggle'), reihen = el('div', null, 'ak-list');
    const male = wahl => {
      for (const b of filter.children) { const an = b.dataset.s === wahl; b.classList.toggle('on', an); b.setAttribute('aria-pressed', an); }
      const sicht = liste.filter(x => wahl === 'alle' || x.stufe === wahl);
      reihen.replaceChildren(...sicht.slice(0, 200).map(zeile));
      if (sicht.length > 200) reihen.append(el('p', `Weitere ${sicht.length - 200} stehen in der CSV-Datei.`, 'lab-hint'));
    };
    for (const [s, name] of [['alle', 'Alle'], ...Object.entries(NAME)]) {
      const anzahl = s === 'alle' ? liste.length : zahl(s);
      if (!anzahl) continue;
      const b = knopf(`${name} ${anzahl}`, 'chip', () => male(s)); b.dataset.s = s; filter.append(b);
    }
    const export_ = el('div', null, 'lab-bar');
    const todo = liste.filter(x => x.stufe === 'rot' || x.stufe === 'fehler');
    export_.append(knopf('Als CSV speichern', 'lab-btn', () => {
      const a = el('a'); a.href = URL.createObjectURL(new Blob([alsCsv(liste)], {type:'text/csv;charset=utf-8'})); a.download = 'Bilder-Check.csv';
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }));
    if (todo.length) {
      const k = knopf('Aufgabenliste kopieren', 'lab-btn ghost', async () => {
        try { await navigator.clipboard.writeText(todo.map(x => `- ${x.nr}: ${x.b ? `${x.b} × ${x.h} Pixel, ` : ''}${x.text}`).join('\n')); k.textContent = 'Kopiert ✓'; }
        catch { k.textContent = 'Kopieren nicht möglich'; }
        setTimeout(() => { k.textContent = 'Aufgabenliste kopieren'; }, 2200);
      });
      export_.append(k);
    }
    box.append(kopf, filter, export_, reihen);
    out.replaceChildren(box);
    male(zahl('rot') ? 'rot' : 'alle');
  }
  function zeile(x) {
    const r = el('div', null, 'ak-row bc-row ' + KLASSE[x.stufe]);
    const m = el('div', null, 'ak-main');
    m.append(el('strong', x.nr), el('small', x.text));
    r.append(el('span', x.b ? `${x.b} × ${x.h}` : '–', 'bc-mass'), m);
    if (x.url) { const a = el('a', 'Bild ↗', 'bc-link'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', 'Bild zu ' + x.nr + ' öffnen'); r.append(a); }
    return r;
  }
}

window.kompassBildcheck = {lies, bewerte, alsCsv, stats:() => [[stand.geprueft || '–', 'geprüft'], [stand.geprueft ? stand.rot : '–', 'ersetzen'], [stand.geprueft ? stand.gruen : '–', 'gut']]};
build();
})();
