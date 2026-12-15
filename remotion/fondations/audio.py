"""Bande-son d'une leçon Fondations : musique jouée par des instruments échantillonnés réels (lemo-opuscar),
bruitages earshot (enregistrements du domaine public) et voix, posés sur la MÊME timeline que l'image.

Musique : 120 bpm, une mesure = 2 s, tonalité de fa majeur et grille du jingle des vidéos gratuites
(fa, do, ré mineur, si bémol), pour que l'intro, le corps et l'outro s'enchaînent sans couture. Une leçon
« mineur » tourne la même grille vers ré mineur (ré m, si b, fa, do) et résout sur fa à la fin.
La voix mène : musique −16 dB sous elle. Un seul temps fort par leçon (`impact`) : la musique se tait
0,4 s avant lui et repart sur le coup.

Lancer : <LIB>/.venv/Scripts/python.exe -P remotion/fondations/audio.py fond-l8
→ remotion/public/fondations/<id>/mix.wav (−16 LUFS, crête < −1,5 dBFS)"""
import sys, os, json, wave, subprocess, tempfile, re
import numpy as np, soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d

sys.stdout.reconfigure(encoding='utf-8')

LIB = os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar')
sys.path.insert(0, LIB)
sys.path.insert(0, os.path.join(LIB, 'core', 'audio'))
from core.audio import sampler as S
from sfx import SR, limit

ICI = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(os.path.dirname(ICI), 'public', 'fondations')
LECON = sys.argv[1] if len(sys.argv) > 1 else None
if not LECON or not re.fullmatch(r'fond-l\d+', LECON):
    sys.exit('Usage : python -P remotion/fondations/audio.py fond-l8')
TL = json.load(open(os.path.join(PUB, LECON, 'timeline.json'), encoding='utf-8'))
SONS = os.path.join(PUB, '_sons')
DUR = TL['duree']
N = int(np.ceil(DUR * SR))
S.seed(8)


def lire(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64).reshape(-1, 2)


def poser(dest, x, t0, g=1.0):
    s = int(round(t0 * SR))
    if s < 0: x, s = x[-s:], 0
    n = min(len(x), len(dest) - s)
    if n > 0: dest[s:s + n] += g * x[:n]


# ---------------------------------------------------------------- voix
vo = np.zeros((N, 2)); act = np.zeros(N)
for sc in TL['scenes']:
    x = lire(os.path.join(os.path.dirname(ICI), 'public', sc['voix']['src']))
    poser(vo, x, sc['voix']['debut'])
for sc in TL['scenes']:
    for w in sc['mots']:
        act[int(w['a'] * SR):min(N, int(w['b'] * SR))] = 1
parle = act > 0
vo *= 10 ** (-20.5 / 20) / max(1e-9, np.sqrt(np.mean(vo[parle] ** 2)))

# ---------------------------------------------------------------- musique
BAR, BEAT = 2.0, .5
NB = int(np.ceil(DUR / BAR))
MINEUR = TL.get('tonalite') == 'mineur'
CYCLE = ['Dm', 'Bb', 'F', 'C'] if MINEUR else ['F', 'C', 'Dm', 'Bb']
CH = [CYCLE[b % 4] for b in range(NB)]
CH[-3:] = ['Bb', 'C', 'F']                          # cadence : on finit sur fa, la tonique du jingle
PAD = {'F': ['F3', 'A3', 'C4'], 'C': ['E3', 'G3', 'C4'], 'Dm': ['F3', 'A3', 'D4'], 'Bb': ['F3', 'Bb3', 'D4']}
BASSE = {'F': 'F2', 'C': 'C2', 'Dm': 'D2', 'Bb': 'Bb1'}
debuts = [sc['debut'] for sc in TL['scenes']]
impacts = [c['t'] + c.get('duree', 0) for c in TL['cues'] if c.get('impact')]
silences = [(t - .42, t) for t in impacts]          # la musique se tait avant le temps fort
ev = []


def E(t, inst, p, d, v, pan=0., **kw):
    if t >= DUR - .05: return
    if any(a <= t < b for a, b in silences): return
    ev.append(dict(t=t, inst=inst, pitch=p, dur=d, vel=v, pan=pan, **kw))


def part_parlee(a, b):
    i, j = int(a * SR), min(N, int(b * SR))
    return float(parle[i:j].mean()) if j > i else 0.


for b, ch in enumerate(CH):
    t0 = b * BAR
    if t0 >= DUR: break
    fin = b >= NB - 3
    for i, p in enumerate(PAD[ch]):
        E(t0, 'violas' if i else 'cellos', p, BAR + .1, .16, [-.6, 0, .6][i], attack=.45, release=.6)
    tons = sorted(S.midi(p) + 12 for p in PAD[ch])
    if fin:
        for i, p in enumerate(PAD[ch]): E(t0 + i * .04, 'vibraphone', S.name(S.midi(p) + 12), 1.8, .2, -.2 + .2 * i)
        continue
    sous_voix = part_parlee(t0, t0 + BAR) > .35
    for k in range(8):                              # figure de marimba : discrète sous la voix, plus franche ailleurs
        if k in (0, 3, 4, 6):
            v = (.26 if sous_voix else .44) * (1.1 if k == 0 else 1)
            E(t0 + k * BEAT / 2, 'marimba', S.name(tons[(k * 2) % 3] + (12 if k == 6 else 0)), .3, v, .12 if k % 2 else -.12)
    rt = BASSE[ch]
    E(t0, 'contrabass_pizz', rt, .45, .62); E(t0 + 2 * BEAT, 'contrabass_pizz', rt, .4, .5)
for t in debuts[1:]:                                # chaque nouvelle scène : un accent de vibraphone sur la tonique
    E(t, 'vibraphone', 'F5' if not MINEUR else 'D5', 1.2, .22, .2)
for t in impacts:                                   # le temps fort : la musique repart sur le coup
    E(t, 'sus_cymbal', 'hit', None, .12)
    E(t, 'contrabass_pizz', 'D2' if MINEUR else 'F2', .6, .8)
fin_dern = (NB - 1) * BAR
E(fin_dern, 'contrabass', 'F2', DUR - fin_dern, .3, 0, attack=.2, release=.5)
def salle(x, size=.34, mix=.2, predelay=.015, damp=.5, seed_=3):
    """Même réverbération que sampler.room (même réponse, même graine), mais par convolution en blocs
    (oaconvolve) : la convolution FFT d'un seul tenant sur 8 M d'échantillons manquait de mémoire."""
    from scipy.signal import butter, oaconvolve, sosfilt
    x = np.asarray(x, np.float32); st = x if x.ndim == 2 else np.stack([x, x], 1)
    rt = .4 + 3.0 * size; n = int(rt * SR); t = np.arange(n) / SR
    r = np.random.default_rng(seed_); out = np.zeros_like(st)
    for c in range(2):
        w = r.standard_normal(n)
        lp_ = sosfilt(butter(1, 9000 * (1 - .75 * damp) + 1500, 'low', fs=SR, output='sos'), w)
        k = np.clip(t / rt, 0, 1) ** .6
        ir = (w * (1 - k) + lp_ * k * 1.4) * np.exp(-6.9 * t / rt)
        ir[:int(.004 * SR)] *= np.linspace(0, 1, int(.004 * SR))
        ir = np.concatenate([np.zeros(int(predelay * SR)), ir]); ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
        out[:, c] = oaconvolve(st[:, c], ir.astype(np.float32))[:len(st)] * .5
    return (st * (1 - mix) + out * mix * 2.2).astype(np.float32)


mus = S.render(ev, dur=DUR)
mus = salle(mus, size=.34, mix=.2)
mus = mus[:N] if len(mus) >= N else np.vstack([mus, np.zeros((N - len(mus), 2))])
for a, b in silences:                               # coupe nette (les queues des notes comprises)
    i, j = int(a * SR), int(b * SR)
    mus[i:j] *= np.linspace(1, 0, j - i)[:, None] ** 6
fondu = int(1.2 * SR); mus[-fondu:] *= np.linspace(1, 0, fondu)[:, None] ** 2
mus *= .5 / max(1e-9, np.abs(mus).max())

# ---------------------------------------------------------------- bruitages
TAKES = {}
for f in sorted(os.listdir(SONS)):
    m = re.fullmatch(r'(.+)_(\d+)\.wav', f)
    if m: TAKES.setdefault(m.group(1), []).append(os.path.join(SONS, f))
CACHE, TOUR = {}, {}


def prise(nom):
    k = TOUR.get(nom, 0); TOUR[nom] = k + 1
    p = TAKES[nom][k % len(TAKES[nom])]
    if p not in CACHE:
        x, sr = sf.read(p, always_2d=True)
        if sr != SR: raise SystemExit(f'{p} : {sr} Hz, attendu {SR}')
        x = x if x.shape[1] == 2 else np.repeat(x, 2, 1)
        env = uniform_filter1d(np.abs(x).mean(1), size=int(.004 * SR))
        CACHE[p] = (x, float(np.argmax(env)) / SR)
    return CACHE[p]


fx = np.zeros((N, 2))
# Réglés à l'écoute earshot (timeline --cues) : la glisse et la chute se perdaient sous la voix (+3,6 et +8 dB).
GAIN = {'mot': -4, 'pose': -1, 'pose_leger': -3, 'rature': -5, 'transition': -6, 'impact': 2, 'chute': 0,
        'tampon': 0, 'carte': -3, 'pieces': -9, 'bulle': -4, 'glisse': 2}


def jouer(nom, t, g=0., sur='attaque'):
    x, pic = prise(nom)
    t0 = t - pic if sur == 'pic' else t
    poser(fx, x, t0, 10 ** ((GAIN.get(nom, -6) + g) / 20))


for c in TL['cues']:
    t, s = c['t'], c['son']
    if s == 'compteur':                            # une rangée de tics qui ralentit comme le compteur, puis le coup
        d = c['duree']; n = 16
        for k in range(1, n):
            u = k / n                               # progression affichée : 1 − (1 − p)^5  →  p = 1 − (1 − u)^(1/5)
            jouer('mot', t + d * (1 - (1 - u) ** .2), -9 + 4 * u)
        if c.get('impact'): jouer('impact', t + d - .02)
        else: jouer('pose', t + d - .02)
    elif s == 'rature': jouer('rature', t + .28, sur='pic')
    elif s == 'transition': jouer('transition', t, sur='pic')
    elif s == 'glisse':
        jouer('glisse', t + .3, sur='pic')
        if c.get('duree'): jouer('pose_leger', t + c['duree'] - .02, -2)
    elif s == 'pieces': jouer('pieces', t + .15)
    elif s == 'chute':
        for k in range(5): jouer('chute', t + .22 + k * .11 + .02 * (k % 2), -2 * k)
        jouer('pose', t + .85, 2)
    elif s == 'fin': pass
    else:
        jouer(s, t)
        if c.get('duree') and s in ('pose', 'pose_leger'): jouer('mot', t + c['duree'] - .02, -6)

# ---------------------------------------------------------------- mixage
a = uniform_filter1d(maximum_filter1d(act, size=int(.5 * SR)), size=int(.3 * SR))
duck = 1 - a * (1 - 10 ** (-16 / 20))
mid, side = (mus[:, 0] + mus[:, 1]) / 2, (mus[:, 0] - mus[:, 1]) / 2; side *= 1.6
mus = np.stack([mid + side, mid - side], 1)
for k in range(2): fx[:, k] = limit(fx[:, k], .35)
mix = mus * duck[:, None] * 1.5 + fx * (1 - .35 * a)[:, None] * .9 + vo
fade = int(.08 * SR); mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
for k in range(2): mix[:, k] = limit(mix[:, k], .8)


def lufs(x):
    fd, nom = tempfile.mkstemp(suffix='.wav'); os.close(fd)
    try:
        with wave.open(nom, 'wb') as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        err = subprocess.run(['ffmpeg', '-nostats', '-i', nom, '-af', 'ebur128', '-f', 'null', '-'],
                             capture_output=True, text=True).stderr
    finally:
        os.remove(nom)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', err)[-1])


for _ in range(2):
    mix *= 10 ** ((-16.0 - lufs(mix)) / 20)
    for k in range(2): mix[:, k] = limit(limit(mix[:, k], .7, .004), .72, .0015)
sortie = os.path.join(PUB, LECON, 'mix.wav')
with wave.open(sortie, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
print(f'{LECON} : {DUR:.1f} s, {len(TL["cues"])} bruitages, {len(ev)} notes, '
      f'{round(lufs(mix), 1)} LUFS, crête {float(np.abs(mix).max()):.3f} → {sortie}')
print(S.credits(sorted({e["inst"] for e in ev})))
