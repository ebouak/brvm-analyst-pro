"""Cartes de vœux animées WESTBOURSE (Noël 2026, Nouvel An 2027).

Produit deux GIF « point par point » (600×240 affichés, rendus en 1200×480
pour les écrans haute densité) destinés à un e-mail. Le GIF est le seul
format animé que tous les clients e-mail affichent ; Outlook (bureau) n'en
montre que la PREMIÈRE image : elle est donc une scène complète.

    python -P genere.py   → noel.gif, nouvel-an.gif à côté du script ;
                            les copier dans frontend/public/voeux/ pour les publier.
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

ICI = Path(__file__).resolve().parent
W, H = 1200, 480          # taille de rendu (affichée à 600×240)
SS = 2                    # sur-échantillonnage pour lisser les points
NB_IMAGES = 72
DUREE_MS = 70

FOND = (247, 243, 234)
ENCRE = (43, 47, 51)
PALE = (218, 211, 196)
NEIGE = (190, 182, 166)
ROUGE = (217, 74, 61)
VERT = (47, 158, 91)
HAUSSE = (51, 196, 122)
CYAN = (31, 168, 210)
OR = (233, 169, 58)
CORPS = (199, 120, 62)
BRUN = (90, 52, 32)
CORNE = (241, 227, 194)
BLANC = (255, 255, 255)
ROSE = (232, 160, 150)


def point(d: ImageDraw.ImageDraw, x: float, y: float, r: float, c) -> None:
    d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=c)


def carre(d: ImageDraw.ImageDraw, x: float, y: float, t: float, c) -> None:
    d.rectangle([x * SS, y * SS, (x + t) * SS - 1, (y + t) * SS - 1], fill=c)


# ── Icônes en pointillés : '#' contour, '+' intérieur (coloré quand allumé),
#    'o' accent toujours coloré (flamme, étoile).
ICONES_NOEL = {
    'boule': (ROUGE, """
.....###.....
.....#.#.....
....#####....
...#+++++#...
..#+++++++#..
.#+++++++++#.
.#+++++++++#.
.#+++++++++#.
.#+++++++++#.
.#+++++++++#.
..#+++++++#..
...#+++++#...
....#####....
"""),
    'cadeau': (CYAN, """
...##...##...
..#..#.#..#..
...##.#.##...
#############
#+++++#+++++#
#############
.#++++#++++#.
.#++++#++++#.
.#++++#++++#.
.#++++#++++#.
.#++++#++++#.
.###########.
"""),
    'bougie': (HAUSSE, """
......o......
.....ooo.....
.....ooo.....
......o......
......#......
....#####....
....#+++#....
....#+++#....
....#+++#....
....#+++#....
....#+++#....
....#####....
......#......
......#......
"""),
    'sapin': (VERT, """
......o......
......#......
.....#+#.....
....#+++#....
...#+++++#...
....#+++#....
...#+++++#...
..#+++++++#..
...#+++++#...
..#+++++++#..
.#+++++++++#.
#############
.....#+#.....
.....###.....
"""),
    'etoile': (OR, """
......#......
.....#+#.....
.....#+#.....
#####+++#####
.#+++++++++#.
..#+++++++#..
...#+++++#...
...#+++++#...
..#+++#+++#..
..#++#.#++#..
.#+#.....#+#.
.##.......##.
"""),
    'cloche': (OR, """
......#......
.....###.....
....#+++#....
...#+++++#...
...#+++++#...
...#+++++#...
..#+++++++#..
..#+++++++#..
.#+++++++++#.
#############
.....#o#.....
......#......
"""),
    'chaussette': (ROUGE, """
..#########..
..#+++++++#..
..#########..
...#+++++#...
...#+++++#...
...#+++++#...
...#+++++#...
...#+++++#...
..#++++++#...
.#++++++#....
#+++++++#....
#++++++#.....
.######......
"""),
}

ICONES_AN = {
    'flute': (OR, """
.#.......#...
..#.....#....
#########....
#+++++++#....
#+++++++#....
.#+++++#.....
..#+++#......
...#+#.......
....#........
....#........
....#........
..#####......
"""),
    'horloge': (CYAN, """
....#####....
..##.....##..
.#....#....#.
.#....#....#.
#.....#.....#
#.....#.....#
#.....####..#
#...........#
#...........#
.#.........#.
.#.........#.
..##.....##..
....#####....
"""),
    'calendrier': (ROUGE, """
...#.....#...
#############
#+++++++++++#
#############
#...........#
#.....#.....#
#....##.....#
#.....#.....#
#.....#.....#
#.....#.....#
#....###....#
#...........#
#############
"""),
    'courbe': (HAUSSE, """
..........ooo
...........oo
..........o.o
.........o...
....o...o....
...o.o.o.....
..o...o......
.o...........
o............
.............
#############
#..#..#..#..#
"""),
    'fusee': (CYAN, """
......#......
.....#+#.....
....#+++#....
....#+++#....
....#+o+#....
....#+++#....
....#+++#....
...##+++##...
..#.#+++#.#..
..#.#####.#..
.....o.o.....
......o......
"""),
    'etoile': (OR, ICONES_NOEL['etoile'][1]),
    'cadeau': (CYAN, ICONES_NOEL['cadeau'][1]),
}

PAS_ICONE = 10            # écart entre deux points d'icône


def dessine_icone(d, motif: str, couleur, x0: float, y0: float, allumee: bool) -> None:
    lignes = [l for l in motif.strip('\n').split('\n')]
    for j, ligne in enumerate(lignes):
        for i, ch in enumerate(ligne):
            x, y = x0 + i * PAS_ICONE, y0 + j * PAS_ICONE
            if ch == '#':
                point(d, x, y, 2.8, ENCRE)
            elif ch == '+' and allumee:
                point(d, x, y, 3.2, couleur)
            elif ch == 'o':
                point(d, x, y, 3.2, OR if couleur != OR else ROUGE)


def rangee_icones(d, icones: dict, t: int, y0: float) -> None:
    """Toutes allumées au repos ; une vague les éteint puis les rallume une à une."""
    n = len(icones)
    largeur = 13 * PAS_ICONE
    ecart = (W - 2 * 40 - n * largeur) / (n - 1)
    for k, (couleur, motif) in enumerate(icones.values()):
        x0 = 40 + k * (largeur + ecart) + 5
        # fenêtre d'extinction : 6 images, décalée par icône
        debut = 10 + k * 6
        eteinte = debut <= t < debut + 6
        # léger rebond de l'icône qui se rallume
        dy = -6 if t == debut + 6 else (-3 if t == debut + 7 else 0)
        dessine_icone(d, motif, couleur, x0, y0 + dy, not eteinte)


# ── Le taureau (marché haussier), en pixels carrés comme la mascotte du modèle.
LEGENDE = {'B': CORPS, 'D': BRUN, 'H': CORNE, 'R': ROUGE, 'W': BLANC, 'S': CYAN,
           'N': ROSE, 'G': OR, 'C': CYAN}

TAUREAU_TETE_BONNET = """
...................WW.
................RRRR..
..............RRRRRR..
...........H.WWWWWWW.H
...........HHBBBBBBBHH
.............BDBBBDB..
.............BBBBBBB..
.............BNNNNNB..
"""

TAUREAU_TETE_CHAPEAU = """
................W.....
...............GCG....
..............CGCGC...
...........H.GCGCGCG.H
...........HHBBBBBBBHH
.............BDBBBDB..
.............BBBBBBB..
.............BNNNNNB..
"""

TAUREAU_CORPS = """
.BBBBBBBBBBBSSSSSSS...
DBBBBBBBBBBBBSSBBB....
DBBBBBBBBBBBBBBBBB....
.BBBBBBBBBBBBBBBBB....
..BBBBBBBBBBBBBBB.....
"""

PATTES = [
    """
..BB.BB......BB.BB....
..BB.BB......BB.BB....
..DD.DD......DD.DD....
""",
    """
...BB.BB....BB.BB.....
..BB...BB..BB...BB....
..DD...DD..DD...DD....
""",
]

PIX = 9                   # taille d'un pixel du taureau


def dessine_taureau(d, x0: float, y_sol: float, pas: int, tete: str) -> None:
    motif = (tete.strip('\n') + '\n' + TAUREAU_CORPS.strip('\n') + '\n'
             + PATTES[pas % 2].strip('\n')).split('\n')
    haut = len(motif) * PIX
    for j, ligne in enumerate(motif):
        for i, ch in enumerate(ligne):
            c = LEGENDE.get(ch)
            if c:
                carre(d, x0 + i * PIX, y_sol - haut + j * PIX, PIX, c)


def toile():
    img = Image.new('RGB', (W * SS, H * SS), FOND)
    return img, ImageDraw.Draw(img)


def finir(img):
    return img.resize((W, H), Image.LANCZOS)


# ── NOËL ────────────────────────────────────────────────────────────────────
def horizon(d, y_sol: float) -> None:
    """Chandeliers pâles en pointillés : une ville… ou un graphique qui monte."""
    rnd = random.Random(7)
    x, niveau = 30, 70
    while x < W - 20:
        niveau = max(40, min(200, niveau + rnd.randint(-22, 34)))
        corps = rnd.randint(4, 9)
        for k in range(corps):
            for dx in (0, 10):
                point(d, x + dx, y_sol - 12 - k * 10 - (niveau - 40) * 0.6, 2.4, PALE)
        haut_meche = y_sol - 12 - corps * 10 - (niveau - 40) * 0.6
        for k in range(2):
            point(d, x + 5, haut_meche - k * 10, 2.0, PALE)
        x += 46
    for xx in range(10, W - 5, 12):
        point(d, xx, y_sol + 6, 2.0, PALE)


FLOCONS = [(random.Random(i).uniform(0, W), random.Random(i * 3 + 1).uniform(0, 300),
            random.Random(i * 5 + 2).choice((2.2, 2.8, 3.4)),
            random.Random(i * 7 + 3).uniform(0, 2 * math.pi)) for i in range(90)]


def neige(d, t: int, y_max: float) -> None:
    for x, y, r, phase in FLOCONS:
        # une boucle entière = un nombre entier de tours : raccord parfait
        yy = (y + t * (y_max / NB_IMAGES) * (1 if r < 3 else 2)) % y_max
        xx = x + 8 * math.sin(phase + 2 * math.pi * t / NB_IMAGES)
        point(d, xx, yy, r, NEIGE)


def image_noel(t: int):
    img, d = toile()
    y_sol = 292
    horizon(d, y_sol)
    neige(d, t, y_sol)
    # Le taureau part du centre, sort à droite, rentre à gauche, revient au centre.
    largeur_taureau = 22 * PIX
    course = W + largeur_taureau
    x = (W / 2 - largeur_taureau / 2 + t * course / NB_IMAGES) % course - largeur_taureau
    dessine_taureau(d, x, y_sol, t // 3, TAUREAU_TETE_BONNET)
    rangee_icones(d, ICONES_NOEL, t, 330)
    return finir(img)


# ── NOUVEL AN ───────────────────────────────────────────────────────────────
CHIFFRES = {
    '2': ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    '0': ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    '7': ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
}
PAS_CHIFFRE = 15


def dessine_annee(d, t: int, x0: float, y0: float) -> None:
    # une bande de lumière dorée traverse l'affichage, comme un tableau de cotation
    bande = (t % 36) / 36 * (4 * 6 + 8) - 4
    for k, ch in enumerate('2027'):
        for j, ligne in enumerate(CHIFFRES[ch]):
            for i, bit in enumerate(ligne):
                col = k * 6 + i
                x, y = x0 + col * PAS_CHIFFRE, y0 + j * PAS_CHIFFRE
                if bit == '1':
                    proche = abs(col - bande) < 1.6
                    point(d, x, y, 5.6, OR if proche else ENCRE)
                else:
                    point(d, x, y, 2.0, PALE)


FEUX = [  # (x, y, image de départ, couleur)
    (200, 100, -11, CYAN), (1000, 80, -7, OR), (300, 215, 14, ROUGE),
    (170, 170, 30, HAUSSE), (1080, 70, 40, CYAN), (240, 70, 54, OR),
]


def feu(d, t: int, x: float, y: float, t0: int, c) -> None:
    age = (t - t0) % NB_IMAGES
    if age < 5:                                   # la fusée monte
        point(d, x, y + 60 - age * 12, 3.0, c)
        return
    age -= 5
    if age > 16:
        return
    rayon = 10 + age * 5.5
    chute = age * age * 0.25
    pale = age > 10
    for k in range(14):
        a = 2 * math.pi * k / 14
        for frac, r in ((1.0, 3.6), (0.6, 2.8)):
            px = x + math.cos(a) * rayon * frac
            py = y + math.sin(a) * rayon * frac + chute
            point(d, px, py, r * (0.7 if pale else 1), PALE if (pale and frac < 1) else c)


COURBE = [0, 9, 4, 15, 11, 22, 17, 30, 24, 38, 33, 46, 41, 55, 50, 63, 58, 72]


def dessine_courbe(d, t: int, x0: float, y0: float, x1: float):
    pts = []
    n = len(COURBE) - 1
    for k in range(n):
        for s in range(6):
            u = s / 6
            v = COURBE[k] * (1 - u) + COURBE[k + 1] * u
            pts.append((x0 + (k + u) * (x1 - x0) / n, y0 - v))
    pts.append((x1, y0 - COURBE[-1]))
    for x, y in pts:
        point(d, x, y, 2.6, CYAN)
    # un point vif parcourt la courbe : le cours en direct
    i = (int(t / NB_IMAGES * len(pts)) + len(pts) - 1) % len(pts)  # au bout dès l'image 0
    for decal, r in ((0, 6.0), (-3, 4.0), (-6, 3.0)):
        x, y = pts[max(0, i + decal)]
        point(d, x, y, r, HAUSSE)
    return pts[-1]


def image_an(t: int):
    img, d = toile()
    for x, y, t0, c in FEUX:
        feu(d, t, x, y, t0, c)
    largeur = (4 * 6 - 1) * PAS_CHIFFRE
    dessine_annee(d, t, W / 2 - largeur / 2, 40)
    fin = dessine_courbe(d, t, 330, 290, 820)
    # le taureau au chapeau de fête, au bout de la courbe, sautille
    saut = [0, 6, 14, 18, 14, 6, 0, 0, 0][t % 9]
    dessine_taureau(d, fin[0] + 40, 290 - saut, 0 if saut else t // 3, TAUREAU_TETE_CHAPEAU)
    rangee_icones(d, ICONES_AN, t, 330)
    return finir(img)


# ── Export ──────────────────────────────────────────────────────────────────
def exporte(nom: str, fabrique) -> None:
    images = [fabrique(t) for t in range(NB_IMAGES)]
    # palette commune : une planche de quelques images suffit à tout couvrir
    planche = Image.new('RGB', (W, H * 4))
    for k, t in enumerate((0, 18, 36, 54)):
        planche.paste(images[t], (0, H * k))
    palette = planche.quantize(colors=96, method=Image.Quantize.MEDIANCUT)
    gif = [im.quantize(palette=palette, dither=Image.Dither.NONE) for im in images]
    chemin = ICI / nom
    gif[0].save(chemin, save_all=True, append_images=gif[1:], duration=DUREE_MS,
                loop=0, optimize=True, disposal=1)
    images[0].save(ICI / nom.replace('.gif', '-premiere.png'))
    print(f'{nom} : {chemin.stat().st_size / 1024:.0f} Ko, {NB_IMAGES} images')


if __name__ == '__main__':
    exporte('noel.gif', image_noel)
    exporte('nouvel-an.gif', image_an)
