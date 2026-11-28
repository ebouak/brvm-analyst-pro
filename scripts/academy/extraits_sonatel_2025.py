"""Extraits authentiques du communiqué « Groupe Sonatel : Résultats financiers 2025 ».

Télécharge le PDF officiel, vérifie son empreinte, recadre les zones, écrit des WebP,
puis calcule la position de chaque annotation DANS LE PDF et vérifie que le chiffre
imprimé sur la ligne annotée est exactement celui de notre source vérifiée
(frontend/lib/academy/contenus/niveau2/sources/sonatel-2025.json).
Le moindre écart arrête tout : rien n'est écrit.

Sortie : frontend/public/academy/documents/sonatel-2025/*.webp
         frontend/lib/academy/cas/sonatel-2025.extraits.json (généré, ne pas éditer)

Lancer depuis la racine du dépôt : python -P scripts/academy/extraits_sonatel_2025.py
Dépendances : PyMuPDF, Pillow.

Choix délibérés :
- aucune signature ni nom d'associé (page des commissaires coupée avant) ;
- la ligne « Dividendes versés aux actionnaires minoritaires » n'est pas annotée : son
  libellé ne dit pas ce que son montant additionne, on ne l'affirme pas.
"""
import hashlib
import io
import json
import pathlib
import re
import sys
import urllib.request

import fitz
from PIL import Image

URL = "https://sonatel.sn/wp-content/uploads/2026/03/BRVM-FY-2025-FR-VF.pdf"
SHA256 = "7adcc2719664c8a1c2294e991fb568b1f23b9fffe0ca7afdb98496cf863306ca"
RACINE = pathlib.Path(__file__).resolve().parents[2]
IMAGES = RACINE / "frontend" / "public" / "academy" / "documents" / "sonatel-2025"
MANIFESTE = RACINE / "frontend" / "lib" / "academy" / "cas" / "sonatel-2025.extraits.json"
DONNEES = RACINE / "frontend" / "lib" / "academy" / "contenus" / "niveau2" / "sources" / "sonatel-2025.json"
ECHELLE = 3
LARGEUR_VIGNETTE = 560

CR, ACTIF, PASSIF, FLUX, AFFECT = (
    "compte_de_resultat", "bilan_actif", "bilan_passif", "flux_de_tresorerie", "affectation_du_resultat_2025",
)
GROUPE = "Groupe, comptes consolidés"
MERE = "Sonatel SA, par action avant le fractionnement"


def ligne(id_, libelle, tableau, cle):
    """Annotation d'une ligne de tableau : zone = la ligne entière, chiffre = colonne 2025."""
    return {"id": id_, "libelle": libelle, "donnee": [tableau, cle], "unite": "M FCFA", "perimetre": GROUPE}


EXTRAITS = [
    {"id": "compte-de-resultat", "page": 20, "tableau": True, "vignette": True, "annotations": [
        ligne("cr-ca", "Chiffre d'affaires", CR, "Chiffre d’affaires"),
        ligne("cr-exploitation", "Résultat d'exploitation", CR, "Résultat d’exploitation"),
        ligne("cr-financier", "Résultat financier", CR, "Résultat financier"),
        ligne("cr-impot", "Impôt sur les sociétés", CR, "Impôt sur les sociétés"),
        ligne("cr-net", "Résultat net de l'ensemble consolidé", CR, "Résultat net de l’ensemble consolidé"),
        ligne("cr-groupe", "Résultat net attribuable aux propriétaires de la maison mère", CR,
              "Résultat net part du groupe (propriétaires de la maison mère)"),
        ligne("cr-minoritaires", "Résultat net attribuable aux participations ne donnant pas le contrôle", CR,
              "Résultat net des participations ne donnant pas le contrôle (minoritaires)"),
    ]},
    {"id": "bilan-actif", "page": 22, "tableau": True, "vignette": True, "annotations": [
        ligne("actif-non-courant", "Total de l'actif non courant", ACTIF, "Total de l’actif non courant"),
        ligne("disponibilites", "Disponibilités et quasi-disponibilités", ACTIF, "Disponibilités et quasi-disponibilités"),
        ligne("actif-total", "Total de l'actif", ACTIF, "Total de l’actif"),
    ]},
    {"id": "bilan-passif", "page": 23, "tableau": True, "annotations": [
        ligne("cp-groupe", "Capitaux propres attribuables aux propriétaires de la société mère", PASSIF,
              "Capitaux propres part du groupe"),
        ligne("cp-minoritaires", "Capitaux propres attribuables aux participations ne donnant pas le contrôle", PASSIF,
              "Capitaux propres des minoritaires"),
        ligne("cp-total", "Total capitaux propres", PASSIF, "Total capitaux propres"),
        ligne("dettes-fin-nc", "Passifs financiers non courants", PASSIF, "Passifs financiers non courants"),
        ligne("dettes-fin-c", "Passifs financiers courants", PASSIF, "Passifs financiers courants"),
        ligne("passif-total", "Total du passif et des capitaux propres", PASSIF, "Total du passif et des capitaux propres"),
    ]},
    {"id": "flux-activite", "page": 24, "tableau": True, "vignette": True, "annotations": [
        ligne("flux-resultat", "Résultat net", CR, "Résultat net de l’ensemble consolidé"),
        ligne("flux-exploitation", "Trésorerie générée par les activités d'exploitation (a)", FLUX,
              "Trésorerie générée par les activités d’exploitation"),
        ligne("flux-acquisitions", "Acquisitions d'immobilisations corporelles et incorporelles", FLUX,
              "Acquisitions d’immobilisations corporelles et incorporelles"),
        ligne("flux-investissement", "Trésorerie générée par les activités d'investissement (b)", FLUX,
              "Trésorerie générée par les activités d’investissement"),
    ]},
    {"id": "flux-financement", "page": 25, "tableau": True, "annotations": [
        ligne("flux-financement", "Trésorerie générée par les activités de financement (c)", FLUX,
              "Trésorerie générée par les activités de financement"),
        ligne("flux-change", "Incidence de la variation des taux de change sur la trésorerie", FLUX,
              "Incidence des taux de change sur la trésorerie"),
        ligne("flux-variation", "Variation nette de trésorerie", FLUX, "Variation nette de trésorerie"),
        ligne("flux-ouverture", "Disponibilités et quasi-disponibilités à l'ouverture", FLUX, "Disponibilités à l’ouverture"),
        ligne("flux-cloture", "Disponibilités et quasi-disponibilités à la clôture", FLUX, "Disponibilités à la clôture"),
    ]},
    {"id": "affectation", "page": 27, "zone": (30, 105, 628, 284), "annotations": [
        {"id": "div-brut", "phrase": "fixer à 1.933 FCFA le dividende brut", "donnee": [AFFECT, "dividende_brut_par_action_avant_fractionnement"],
         "unite": "FCFA par action", "perimetre": MERE},
        {"id": "div-retenue", "phrase": "retenue à la source de 10%", "donnee": [AFFECT, "retenue_irvm_pct"],
         "unite": "%", "perimetre": "Retenue au titre de l’IRVM"},
        {"id": "div-net", "phrase": "de 1.740 FCFA sera mis en paiement", "donnee": [AFFECT, "dividende_net_par_action_avant_fractionnement"],
         "unite": "FCFA par action", "perimetre": MERE},
        {"id": "div-reliquat", "phrase": "53.318.839.013", "donnee": [AFFECT, "reliquat_reporte_en_reserves_libres_fcfa"],
         "unite": "FCFA", "perimetre": "Sonatel SA"},
    ]},
    # Page de titre de l'attestation (société, intitulé, période) : vignette de la carte
    # « commissaires » et premier onglet de la visionneuse. Aucun nom de personne.
    {"id": "attestation-titre", "page": 28, "zone": (100, 300, 495, 525), "vignette": True, "annotations": [
        {"id": "att-titre", "phrase": "Attestation sur la sincérité des informations financières consolidées"},
    ]},
    {"id": "attestation-perimetre", "page": 29, "zone": (50, 412, 548, 522), "annotations": [
        {"id": "att-controle", "phrase": "nous avons procédé au contrôle des informations financières"},
        {"id": "att-notes", "phrase": "notes annexes aux états financiers consolidés"},
    ]},
    {"id": "attestation-chiffres", "page": 29, "zone": (50, 532, 548, 668), "annotations": [
        {"id": "att-cp", "pleineLargeur": True, "phrase": "Capitaux propres : 1.399.263", "donnee": [PASSIF, "Total capitaux propres"],
         "unite": "M FCFA", "perimetre": GROUPE},
        {"id": "att-actif", "pleineLargeur": True, "phrase": "Total actif : 3.270.175", "donnee": [ACTIF, "Total de l’actif"],
         "unite": "M FCFA", "perimetre": GROUPE},
        {"id": "att-ca", "pleineLargeur": True, "phrase": "Chiffre d’affaires : 1.923.122", "donnee": [CR, "Chiffre d’affaires"],
         "unite": "M FCFA", "perimetre": GROUPE},
    ]},
    {"id": "attestation-conclusion", "page": 30, "zone": (50, 70, 548, 145), "annotations": [
        {"id": "att-conclusion", "phrase": "nous n’avons pas relevé d’anomalie significative"},
    ]},
]

NOMBRE = re.compile(r"^\(?[\d]{1,3}\)?$")


def arreter(msg):
    sys.exit(f"ARRÊT : {msg}")


def normaliser(t):
    return re.sub(r"\s+", " ", t.replace("’", "'")).strip().lower()


def valeur_source(donnees, tableau, cle):
    bloc = donnees.get(tableau)
    if bloc is None or cle not in bloc:
        arreter(f"donnée absente de la source : {tableau} / {cle}")
    v = bloc[cle]
    return v[0] if isinstance(v, list) else v


def lignes_tableau(page):
    """Mots regroupés par ligne ; le titre vertical et le pied de page (tous deux à x < 60) sont exclus."""
    lignes = {}
    for x0, y0, x1, y1, mot, *_ in page.get_text("words"):
        if x0 < 60:
            continue
        lignes.setdefault(round((y0 + y1) / 2 / 2.5), []).append((x0, y0, x1, y1, mot))
    return [sorted(m) for _, m in sorted(lignes.items())]


def separateur_colonnes(lignes):
    for mots in lignes:
        textes = [m[4] for m in mots]
        if "2025" in textes and "2024" in textes:
            a = next(m for m in mots if m[4] == "2025")
            b = next(m for m in mots if m[4] == "2024")
            return (a[2] + b[0]) / 2
    arreter("en-tête 2025 / 2024 introuvable")


def lire_nombre(mots):
    brut = "".join(m[4] for m in mots)
    if brut in ("", "-"):
        return 0
    negatif = brut.startswith("(")
    n = int(brut.strip("()"))
    return -n if negatif else n


def zone_pct(rect, clip, pleine_largeur):
    x0, x1 = (clip.x0, clip.x1) if pleine_largeur else (rect.x0 - 2, rect.x1 + 2)
    y0, y1 = rect.y0 - 1.5, rect.y1 + 1.5
    pct = lambda v, a, l: round(min(100, max(0, (v - a) / l * 100)), 2)
    return {
        "x": pct(x0, clip.x0, clip.width), "y": pct(y0, clip.y0, clip.height),
        "largeur": round(pct(x1, clip.x0, clip.width) - pct(x0, clip.x0, clip.width), 2),
        "hauteur": round(pct(y1, clip.y0, clip.height) - pct(y0, clip.y0, clip.height), 2),
    }


def format_point(v):
    return f"{v:,}".replace(",", ".")


def annoter_tableau(page, clip, a, donnees):
    lignes = lignes_tableau(page)
    sep = separateur_colonnes(lignes)
    cible = normaliser(a["libelle"])
    for mots in lignes:
        chiffres = [m for m in mots if NOMBRE.match(m[4]) or m[4] == "-"]
        libelle = [m for m in mots if m not in chiffres]
        if normaliser(" ".join(m[4] for m in libelle)) != cible:
            continue
        lu = lire_nombre([m for m in chiffres if m[2] <= sep])
        attendu = valeur_source(donnees, *a["donnee"])
        if lu != attendu:
            arreter(f"{a['id']} : le PDF imprime {lu}, la source dit {attendu}")
        rect = fitz.Rect(min(m[0] for m in mots), min(m[1] for m in mots), max(m[2] for m in mots), max(m[3] for m in mots))
        return {"id": a["id"], **zone_pct(rect, clip, True), "donnee": a["donnee"], "valeurPdf": lu,
                "unite": a["unite"], "perimetre": a["perimetre"]}
    arreter(f"{a['id']} : ligne « {a['libelle']} » introuvable page {page.number + 1}")


def annoter_phrase(page, clip, a, donnees):
    rects = [r for r in page.search_for(a["phrase"]) if clip.intersects(r)]
    if not rects:
        arreter(f"{a['id']} : phrase « {a['phrase']} » introuvable page {page.number + 1}")
    rect = rects[0]
    sortie = {"id": a["id"], **zone_pct(rect, clip, a.get("pleineLargeur", False))}
    if "donnee" in a:
        attendu = valeur_source(donnees, *a["donnee"])
        forme = f"{attendu}%" if a["unite"] == "%" else format_point(attendu)
        if forme not in a["phrase"]:
            arreter(f"{a['id']} : la phrase du PDF ne contient pas {forme} (source)")
        sortie.update({"donnee": a["donnee"], "valeurPdf": attendu, "unite": a["unite"], "perimetre": a["perimetre"]})
    return sortie


def zone_auto(page):
    mots = [m for m in page.get_text("words") if m[0] >= 60]
    return fitz.Rect(min(m[0] for m in mots) - 6, min(m[1] for m in mots) - 6,
                     max(m[2] for m in mots) + 6, max(m[3] for m in mots) + 6)


def main() -> None:
    requete = urllib.request.Request(URL, headers={"User-Agent": "WestBourse-Academy/1.0"})
    octets = urllib.request.urlopen(requete, timeout=60).read()
    empreinte = hashlib.sha256(octets).hexdigest()
    if empreinte != SHA256:
        arreter(f"empreinte inattendue {empreinte} : le document a changé, recouper les chiffres.")
    donnees = json.loads(DONNEES.read_text(encoding="utf-8"))
    doc = fitz.open(stream=octets, filetype="pdf")

    sortie = {"source": {"url": URL, "sha256": SHA256, "pages": doc.page_count}, "extraits": {}}
    images = {}
    for e in EXTRAITS:
        page = doc[e["page"] - 1]
        clip = zone_auto(page) if e.get("tableau") else fitz.Rect(*e["zone"])
        annoter = annoter_tableau if e.get("tableau") else annoter_phrase
        annotations = [annoter(page, clip, a, donnees) for a in e["annotations"]]
        pix = page.get_pixmap(matrix=fitz.Matrix(ECHELLE, ECHELLE), clip=clip)
        image = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        images[e["id"]] = image
        sortie["extraits"][e["id"]] = {
            "pagePdf": e["page"], "zonePdf": [round(v, 1) for v in clip],
            "fichier": f"/academy/documents/sonatel-2025/{e['id']}.webp",
            "largeur": image.width, "hauteur": image.height,
            "vignette": f"/academy/documents/sonatel-2025/{e['id']}-vignette.webp" if e.get("vignette") else None,
            "annotations": annotations,
        }

    # Tout est vérifié : on écrit.
    IMAGES.mkdir(parents=True, exist_ok=True)
    for id_, image in images.items():
        image.save(IMAGES / f"{id_}.webp", "WEBP", quality=78, method=6)
        if sortie["extraits"][id_]["vignette"]:
            haut = image.crop((0, 0, image.width, min(image.height, int(image.width * 0.62))))
            haut.thumbnail((LARGEUR_VIGNETTE, LARGEUR_VIGNETTE))
            haut.save(IMAGES / f"{id_}-vignette.webp", "WEBP", quality=72, method=6)
        print(id_, image.size, len(sortie["extraits"][id_]["annotations"]), "annotation(s)")
    MANIFESTE.write_text(json.dumps(sortie, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("manifeste :", MANIFESTE.relative_to(RACINE))


if __name__ == "__main__":
    main()
