// Aufbereitungen, die Claude im Chat (ohne API-Guthaben) schreibt, liegen im Ordner chat/ des Repos.
// Der Build mischt sie ein: Fehlende Einträge werden ergänzt, und ganze Übersichten (Briefing, Dossiers)
// gewinnen, wenn sie neuer sind als die automatisch erzeugten.
import {readFile} from 'node:fs/promises';
import {verlaufMit} from './uebersicht.js';

export async function chatDatei(name) {
  try { return JSON.parse(await readFile(new URL('../chat/' + name, import.meta.url), 'utf8')); } catch { return null; }
}
const zeit = x => new Date(x?.erstellt || 0).getTime();

// Kurz-Erklärungen: Chat-Einträge ergänzen fehlende oder solche ohne Meinungsvorschläge
export function mischeKurz(auto, chat) {
  const out = {...(auto || {})};
  for (const [url, e] of Object.entries(chat || {})) if (!out[url] || !out[url].meinungen?.length) out[url] = e;
  return out;
}
// Briefing: das neuere gewinnt; der Kompass-Verlauf läuft weiter
export function mischeDigest(auto, chat) {
  if (!chat?.kacheln?.length || zeit(chat) <= zeit(auto)) return auto;
  const d = {...chat};
  if (d.kompass) d.kompass = {...d.kompass, verlauf:verlaufMit(auto?.kompass?.verlauf, d.kompass, zeit(chat))};
  return d;
}
export const mischeNeuer = (auto, chat) => (chat && zeit(chat) > zeit(auto) ? chat : auto);
export function mischeErklaert(auto, chat) {
  if (!chat) return auto;
  return {...(auto || {}), news:{...(chat.news || {}), ...(auto?.news || {})}, modelle:{...(chat.modelle || {}), ...(auto?.modelle || {})}};
}
