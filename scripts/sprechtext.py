# Macht aus Briefing-Text sprechbaren deutschen Text: Zahlen, Daten, Versionen und Kürzel werden ausgeschrieben.
# Die Stimme (Chatterbox) kann das nicht selbst und stolpert sonst über „5.6“, „21.12.“ oder „GPT“.
# Test: python3 scripts/sprechtext.py --test
import re, sys
from num2words import num2words

MONATE = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember']
MON = '|'.join(MONATE)
BUCHSTABE = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'A Be Ce De E Ef Ge Ha I Jott Ka El Em En O Pe Ku Er Es Te U Vau We Ix Ypsilon Zett'.split()))
ALS_WORT = {'NASA','IKEA','DAX','SAP','ASUS','UND','FLUX','CUDA','ID','NEU','JA','OK'}   # nicht buchstabieren
VIER = {'DSGVO','HTML','ZDNET','GPTS','CDU','CSU','BMWK','USB'}                            # längere, die doch buchstabiert werden
FEST = [(r'\bz\. ?B\.', 'zum Beispiel'), (r'\bd\. ?h\.', 'das heißt'), (r'\bu\. ?a\.', 'unter anderem'), (r'\bca\.', 'circa'),
        (r'\bMrd\.?', 'Milliarden'), (r'\bMio\.?', 'Millionen'), (r'\binkl\.', 'inklusive'), (r'\bbzw\.', 'beziehungsweise'), (r'\bNr\.', 'Nummer'),
        (r'\bvs\.?\b', 'gegen'), (r'\bChatGPT\b', 'Tschätt-Ge-Pe-Te'), (r'\bOpenAI', 'Open-Äi-Ai'), (r'\biOS\b', 'ei-O-Es'), (r'\bmacOS\b', 'Mac-O-Es'), (r'\bt3n\b', 'Te-drei-En'), (r'\bn8n\b', 'En-acht-En'), (r'\bE-Mail', 'Ihmehl')]
wort = lambda n: num2words(n, lang='de')
ordn = lambda n, endung: num2words(n, lang='de', to='ordinal').rstrip('e') + endung
PREP = r'(?:am|ab|vom|bis|bis zum|zum|seit|seit dem|dem|den|im|nach dem|vor dem|und|des)'

def kuerzel(m):
    w, zahl = m.group(1), m.group(2) or ''
    if w in ALS_WORT or (len(w) > 3 and w not in VIER): return m.group(0)
    return '-'.join(BUCHSTABE[c] for c in w) + (' ' + wort(int(zahl)) if zahl else '')

def sprechbar(s):
    s = re.sub(r'https?://\S+', '', s).replace('\u00a0', ' ').replace('Ka I', 'KI')
    for a, b in FEST: s = re.sub(a, b, s)
    s = re.sub(r'(?<=[A-Za-z])-(?=\d)', ' ', s)
    s = re.sub(r'\s*€', ' Euro', s)
    s = s.replace('&', ' und ').replace('→', ', ').replace('…', '.').replace('/', ' ')
    s = re.sub(r'[„“”"»«*_#()\[\]]', '', s)
    # Datum: „21.12.“, „31.12.2026“, „23. Dezember“ (mit Präposition „-ten“, sonst „-ter“)
    def datum(m):
        vor, tag, mon, jahr = m.group(1) or '', int(m.group(2)), m.group(3), m.group(4)
        if mon.isdigit() and not vor and not jahr: return m.group(0)                                          # „Sonnet 5.6.“ ist eine Version, kein Juni
        klein = vor.strip().lower()
        if klein in ('ab', 'seit'): vor += 'dem '
        elif klein == 'bis': vor += 'zum '
        name = MONATE[int(mon) - 1] if mon.isdigit() else mon
        return vor + ordn(tag, 'en' if vor.strip() else 'er') + ' ' + name + (' ' + wort(int(jahr)) if jahr else '')
    s = re.sub(r'\b((?:' + PREP + r')\s+)?(\d{1,2})\.\s?(1[0-2]|0?[1-9])\.(20\d\d)?(?!\d)', datum, s, flags=re.I)
    s = re.sub(r'\b((?:' + PREP + r')\s+)?(\d{1,2})\.\s(' + MON + r')(?:\s(20\d\d))?\b', datum, s, flags=re.I)
    s = re.sub(r'(\d)\s*[×x]\s*(\d)', r'\1 mal \2', s)
    s = re.sub(r'(\d)\s*[–-]\s*(\d)', r'\1 bis \2', s)
    s = re.sub(r'\b(\d{1,2}):(\d\d)( Uhr)?', lambda m: wort(int(m.group(1))) + ' Uhr' + (' ' + wort(int(m.group(2))) if int(m.group(2)) else ''), s)
    s = re.sub(r'(\d)\s*%', r'\1 Prozent', s); s = re.sub(r'(\d)\s*\$|\$\s*(\d[\d.,]*)', lambda m: (m.group(1) or m.group(2)) + ' Dollar', s)
    s = re.sub(r'\b\d{1,3}(?:\.\d{3})+\b', lambda m: wort(int(m.group(0).replace('.', ''))), s)            # 61.435
    s = re.sub(r'\b(\d+),(\d+)\b', lambda m: wort(int(m.group(1))) + ' Komma ' + ' '.join(wort(int(c)) for c in m.group(2)), s)   # 1,5
    s = re.sub(r'(\d+)\.(\d{1,2})(?:\.(\d+))?(?=\D|$)', lambda m: ' Punkt '.join(wort(int(x)) for x in m.groups() if x), s)      # 5.6
    s = re.sub(r'\b([A-Z]{2,5})(\d+)?(?=s?\b)', kuerzel, s)
    s = re.sub(r'(?<=[A-Za-z])(\d+)', lambda m: ' ' + wort(int(m.group(1))), s)                              # V9, Muse2
    s = re.sub(r'\b(\d+)\.(?=\s)', lambda m: ordn(int(m.group(1)), 'en'), s) if re.search(r'\d+\.\s[a-zäöü]', s) else s
    s = re.sub(r'\d+', lambda m: wort(int(m.group(0))), s)
    s = re.sub(r'\s*[–—]\s*', ', ', s)
    s = re.sub(r':\s+(?=[A-ZÄÖÜ][^.!?]{30,})', '. ', s)     # nach Doppelpunkt neu ansetzen, sonst verschluckt die Stimme den nächsten Namen
    s = re.sub(r'\s+([,.!?:])', r'\1', s); s = re.sub(r'([,.!?:]){2,}', r'\1', s)
    return re.sub(r'\s+', ' ', s).strip()

def stuecke(text, laenge=230):
    """Absätze (Leerzeile) → Sprechstücke aus ganzen Sätzen; längere Stücke klingen flüssiger als Einzelsätze."""
    out = []
    for absatz in re.split(r'\n\s*\n', text.strip()):
        saetze = [x for z in absatz.split('\n') for x in re.split(r'(?<=[.!?])\s+(?=[A-ZÄÖÜ])', sprechbar(z)) if x]
        akt = ''
        teile = []
        for s in saetze:
            if akt and len(akt) + len(s) > laenge: teile.append(akt); akt = s
            else: akt = (akt + ' ' + s).strip()
        if akt: teile.append(akt)
        out += [(t, 0.75 if i == len(teile) - 1 else 0.3) for i, t in enumerate(teile)]
    return out

if __name__ == '__main__':
    if '--test' in sys.argv:
        for a, b in [('am 21.12. Claude Opus 5.6', 'am einundzwanzigsten Dezember Claude Opus fünf Punkt sechs'), ('61.435 Mal', 'einundsechzigtausendvierhundertfünfunddreißig Mal'),
                     ('unter 500 × 500 Pixeln', 'unter fünfhundert mal fünfhundert Pixeln'), ('Ab 31. Januar 2027 gilt', 'Ab dem einunddreißigsten Januar zweitausendsiebenundzwanzig gilt'),
                     ('GPT-5.6 kostet 1,5 Mrd. €', 'Ge-Pe-Te fünf Punkt sechs kostet eins Komma fünf Milliarden Euro'), ('Opus 5.6 und Sonnet 5.6. Dein', 'Opus fünf Punkt sechs und Sonnet fünf Punkt sechs. Dein'), ('EIM1 pausiert', 'E-I-Em eins pausiert'), ('ChatGPT von OpenAI', 'Tschätt-Ge-Pe-Te von Open-Äi-Ai'), ('EU und AMD', 'E-U und A-Em-De'), ('Midjourney V9', 'Midjourney V neun')]:
            r = sprechbar(a)
            assert r == b, f'{r!r} statt {b!r}'
        print('Aussprache-Test ok')
    else:
        for t, p in stuecke(open(sys.argv[1], encoding='utf8').read()): print(f'[{p}] {t}\n')
