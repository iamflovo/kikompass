# Natürliche Briefing-Stimme mit Chatterbox Multilingual (Open Source, MIT-Lizenz), läuft kostenlos auf GitHub.
# Vorlage für den Klang: stimme/vorlage.wav, echte Aufnahme von Thorsten Müller (Thorsten-Voice, CC0).
#   teil:    python3 scripts/stimme-natur.py teil <briefing.txt> <ordner> <nr> <anzahl>   spricht jedes <anzahl>-te Stück ab <nr>
#   fuegen:  python3 scripts/stimme-natur.py fuegen <ordner> <ausgabe.mp3>                 setzt alles mit Pausen zusammen
# Jedes Stück wird per Spracherkennung gegengehört; verhaspelt sich die Stimme, wird es neu gesprochen.
import difflib, glob, json, os, re, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sprechtext import sprechbar, stuecke

WERTE = {'exaggeration':float(os.environ.get('AUSDRUCK', 0.5)), 'cfg_weight':float(os.environ.get('CFG', 0.3)), 'temperature':float(os.environ.get('TEMPERATUR', 0.6))}
VORLAGE = os.environ.get('VORLAGE', 'stimme/vorlage.wav')
MIN_TREFFER, VERSUCHE = 0.9, 3

def nackt(s): return re.sub(r'[^a-zäöüß]', '', sprechbar(s).lower())
def treffer(soll, ist): return difflib.SequenceMatcher(None, nackt(soll), nackt(ist), autojunk=False).ratio()

def beschneide(x, sr):
    """Stille am Anfang und Ende weg, gleiche Lautstärke, weiche Ränder"""
    laut = np.where(np.abs(x) > 0.012)[0]
    if len(laut): x = x[max(0, laut[0] - int(.04 * sr)):laut[-1] + int(.09 * sr)]
    x = x * (0.075 / (np.sqrt(np.mean(x ** 2)) + 1e-6))
    n = int(.012 * sr); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x

def teil(datei, ordner, nr, anzahl):
    import soundfile as sf, torch, librosa
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from faster_whisper import WhisperModel
    os.makedirs(ordner, exist_ok=True)
    m = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
    if VORLAGE and os.path.exists(VORLAGE): m.prepare_conditionals(VORLAGE, exaggeration=WERTE['exaggeration'])
    ohr = WhisperModel('small', device='cpu', compute_type='int8')
    alle = stuecke(open(datei, encoding='utf8').read())
    for i, (text, pause) in enumerate(alle):
        if i % anzahl != nr: continue
        t, best = time.time(), None
        for v in range(VERSUCHE):
            torch.manual_seed(1000 + 97 * i + v)
            x = beschneide(m.generate(text, language_id='de', **WERTE).squeeze(0).numpy().astype('float32'), m.sr)
            gehoert = ' '.join(s.text for s in ohr.transcribe(librosa.resample(x, orig_sr=m.sr, target_sr=16000), language='de', beam_size=3)[0]).strip()
            tempo = len(text) / (len(x) / m.sr)
            wert = treffer(text, gehoert) - (0.15 if not 10 <= tempo <= 18.5 else 0)
            print(f'[{i}] Versuch {v + 1}: Treffer {wert:.2f}, {tempo:.1f} Zeichen/s, {time.time() - t:.0f} s | {gehoert}', flush=True)
            if best is None or wert > best[0]: best = (wert, x, gehoert, tempo)
            if wert >= MIN_TREFFER: break
        sf.write(f'{ordner}/{i:03d}.wav', best[1], m.sr, subtype='PCM_16')
        json.dump({'nr':i, 'text':text, 'pause':pause, 'treffer':round(float(best[0]), 3), 'tempo':round(best[3], 1), 'gehoert':best[2]}, open(f'{ordner}/{i:03d}.json', 'w'), ensure_ascii=False)

def fuegen(ordner, ziel):
    import soundfile as sf, lameenc
    infos = [json.load(open(f)) for f in sorted(glob.glob(ordner + '/**/*.json', recursive=True), key=os.path.basename)]
    wege = {os.path.basename(f)[:3]:f for f in glob.glob(ordner + '/**/*.wav', recursive=True)}
    assert infos and [x['nr'] for x in infos] == list(range(len(infos))), 'Es fehlen Stücke: ' + str([x['nr'] for x in infos])
    schnitt = float(np.mean([x['treffer'] for x in infos]))
    if schnitt < 0.8: sys.exit(f'Zu undeutlich ({schnitt:.2f}), Aufnahme wird nicht veröffentlicht')
    teile, sr = [], None
    for x in infos:
        d, sr = sf.read(wege[f"{x['nr']:03d}"], dtype='float32')
        teile += [d, np.zeros(int(sr * x['pause']), 'float32')]
    y = np.concatenate(teile); y = np.tanh(y * 1.5) / np.tanh(1.5)                    # sanfter Limiter
    y = y / np.abs(y).max() * 0.92
    e = lameenc.Encoder(); e.set_bit_rate(80); e.set_in_sample_rate(sr); e.set_channels(1); e.set_quality(2)
    open(ziel, 'wb').write(e.encode((y * 32767).astype('int16').tobytes()) + e.flush())
    print(f"Fertig: {len(y) / sr:.0f} s, {len(infos)} Stücke, Treffer im Schnitt {np.mean([x['treffer'] for x in infos]):.2f}, schwach: {[(x['nr'], x['treffer']) for x in infos if x['treffer'] < MIN_TREFFER]}")

if __name__ == '__main__':
    if sys.argv[1] == 'teil': teil(sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]))
    else: fuegen(sys.argv[2], sys.argv[3])
