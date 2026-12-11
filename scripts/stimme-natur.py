# Natürliche Briefing-Stimme mit Chatterbox Multilingual (Open Source, MIT-Lizenz), läuft kostenlos auf GitHub.
# Aufruf: python3 scripts/stimme-natur.py <briefing.txt> <ausgabe.mp3> [referenz.wav]
import re, sys, time, wave
import torch, torchaudio as ta, lameenc
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
text = open(sys.argv[1], encoding='utf8').read().strip()
ziel, referenz = sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else None)
torch.set_num_threads(max(1, torch.get_num_threads()))
t = time.time()
m = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
saetze = [s.strip() for s in re.split(r'(?<=[.!?])\s+|\n+', text) if s.strip()]
teile = []
for i, s in enumerate(saetze, 1):
    w = m.generate(s, language_id='de', audio_prompt_path=referenz, exaggeration=0.45, cfg_weight=0.5)
    teile += [w, torch.zeros(1, int(m.sr * 0.32))]
    print(f'Satz {i}/{len(saetze)} nach {round(time.time() - t)} s', flush=True)
ta.save('/tmp/natur.wav', torch.cat(teile, dim=1).clamp(-1, 1), m.sr, encoding='PCM_S', bits_per_sample=16)
w = wave.open('/tmp/natur.wav'); e = lameenc.Encoder(); e.set_bit_rate(64); e.set_in_sample_rate(w.getframerate()); e.set_channels(1); e.set_quality(2)
open(ziel, 'wb').write(e.encode(w.readframes(w.getnframes())) + e.flush())
print('Fertig:', round(w.getnframes() / w.getframerate()), 's Audio in', round(time.time() - t), 's')
