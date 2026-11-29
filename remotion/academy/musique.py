"""Musique de la vidéo de présentation de l'Academy : originale, 112 BPM, do majeur.

Jouée avec les échantillons CC0 de la bibliothèque Lemo-Opuscar (vibraphone, marimba,
basse, caisse claire, charleston : VSCO 2 CE / VCSL, domaine public) — aucune
piste tierce, aucun droit à céder. Elle passe SOUS la voix : le niveau final se
règle dans la composition, le mixage global à -14 LUFS dans academy-presentation.mjs.

    python -I musique.py <duree_s> <sortie.wav>
"""
import sys
LIB = r"C:\Users\adego\lemo-opuscar"
sys.path.insert(0, LIB)
import numpy as np, soundfile as sf
from core.audio import sampler as S
from core.audio.sfx import SR

DUREE = float(sys.argv[1]) if len(sys.argv) > 1 else 72.0
SORTIE = sys.argv[2] if len(sys.argv) > 2 else "musique.wav"
BPM = 112.0
T = 60.0 / BPM  # un temps
PROG = [("C", ["C3", "E3", "G3"], "C2"), ("G", ["B2", "D3", "G3"], "G1"), ("Am", ["A2", "C3", "E3"], "A1"), ("F", ["A2", "C3", "F3"], "F1")]
ARP = {"C": ["C4", "E4", "G4", "C5"], "G": ["B3", "D4", "G4", "B4"], "Am": ["A3", "C4", "E4", "A4"], "F": ["A3", "C4", "F4", "A4"]}

ev = []
mesures = int(DUREE / (4 * T)) + 1
for m in range(mesures):
    t0 = m * 4 * T
    nom, accord, basse = PROG[m % 4]
    # progression d'intensité : intro douce (4 mesures), puis rythme complet
    plein = m >= 2
    ev.append((t0, "vibraphone", accord[0], 4 * T, 0.38, -0.15, 0.55))
    ev.append((t0, "vibraphone", accord[2], 4 * T, 0.32, 0.15, 0.45))
    ev.append((t0, "electric_bass", basse, 1.6 * T, 0.6, 0, 0.8))
    ev.append((t0 + 2 * T, "electric_bass", basse, 1.0 * T, 0.5, 0, 0.7))
    arp = ARP[nom]
    for i in range(8):
        n = arp[[0, 1, 2, 3, 2, 1, 2, 1][i]]
        ev.append((t0 + i * T / 2, "marimba", n, T * 0.9, 0.5 if plein else 0.34, 0.3 if i % 2 else -0.3, 0.7))
    if plein:
        for b in range(4):
            ev.append((t0 + b * T, "bass_drum", None, None, 0.55, 0, 0.7))
            ev.append((t0 + b * T + T / 2, "hihat", None, None, 0.35, 0.2, 0.35))
        ev.append((t0 + T, "claps", None, None, 0.45, 0, 0.45))
        ev.append((t0 + 3 * T, "claps", None, None, 0.45, 0, 0.45))
mix = S.render(ev, dur=DUREE + 2)
mix = S.room(mix, size=0.3, mix=0.14)
mix = mix[: int(DUREE * SR)]
# fondu de sortie sur 3 s
f = int(3 * SR)
mix[-f:] *= np.linspace(1, 0, f)[:, None]
sf.write(SORTIE, mix, SR)
print("musique", SORTIE, round(len(mix) / SR, 1), "s", "crête", round(float(np.abs(mix).max()), 2))
print(S.credits(["vibraphone", "marimba", "electric_bass", "bass_drum", "hihat", "claps"]))
