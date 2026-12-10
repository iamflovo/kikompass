# Stimmproben fürs Briefing: erzeugt denselben Text mit verschiedenen kostenlosen Open-Source-Stimmen.
# Aufruf im Workflow „Stimmproben“; Ergebnis in app/stimmproben/ (MP3 + zeiten.json).
import json, os, sys, time, wave, subprocess
import lameenc
OUT = 'app/stimmproben'
os.makedirs(OUT, exist_ok=True)
TEXT = open(sys.argv[1], encoding='utf8').read().strip()
zeiten = {}

def mp3(wav_pfad, name):
    w = wave.open(wav_pfad); e = lameenc.Encoder(); e.set_bit_rate(64); e.set_in_sample_rate(w.getframerate()); e.set_channels(w.getnchannels()); e.set_quality(2)
    open(f'{OUT}/{name}.mp3', 'wb').write(e.encode(w.readframes(w.getnframes())) + e.flush())
    return w.getnframes() / w.getframerate()

def piper(name, stimme):
    t = time.time()
    subprocess.run(['python3', '-m', 'piper', '-m', stimme, '-f', f'/tmp/{name}.wav', '--sentence-silence', '0.35'], input=TEXT.encode(), check=True)
    dauer = mp3(f'/tmp/{name}.wav', name); zeiten[name] = {'sekunden_audio': round(dauer), 'sekunden_rechnen': round(time.time() - t)}

def chatterbox(name, referenz=None):
    import torch, torchaudio as ta
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    t = time.time()
    m = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
    import re
    saetze = [s.strip() for s in re.split(r'(?<=[.!?])\s+|\n+', TEXT) if s.strip()]
    teile = []
    for s in saetze:
        w = m.generate(s, language_id='de', audio_prompt_path=referenz, exaggeration=0.45, cfg_weight=0.5)
        teile += [w, torch.zeros(1, int(m.sr * 0.3))]
    print(name, 'gerechnet in', round(time.time() - t), 's', flush=True)
    ta.save(f'/tmp/{name}.wav', torch.cat(teile, dim=1).clamp(-1, 1), m.sr, encoding='PCM_S', bits_per_sample=16)
    dauer = mp3(f'/tmp/{name}.wav', name); zeiten[name] = {'sekunden_audio': round(dauer), 'sekunden_rechnen': round(time.time() - t)}

ALT = os.path.exists(f'{OUT}/a-piper-thorsten.mp3')
if ALT: subprocess.run(['python3','-m','piper','-m','/tmp/stimme/stimme.onnx','-f','/tmp/a-piper-thorsten.wav'], input=TEXT.encode(), check=True)
for name, fn in [] if False else [('a-piper-thorsten', lambda: piper('a-piper-thorsten', '/tmp/stimme/stimme.onnx')),
                 ('b-chatterbox', lambda: chatterbox('b-chatterbox')),
                 ('c-chatterbox-thorsten', lambda: chatterbox('c-chatterbox-thorsten', '/tmp/a-piper-thorsten.wav'))]:
    try:
        fn(); print(name, zeiten[name], flush=True)
    except Exception as e:
        print(name, 'FEHLER', repr(e)[:400], flush=True); zeiten[name] = {'fehler': repr(e)[:300]}
json.dump(zeiten, open(f'{OUT}/zeiten.json', 'w'), indent=1)
