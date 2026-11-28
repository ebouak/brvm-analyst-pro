"""Extraits authentiques du communiqué « Groupe Sonatel : Résultats financiers 2025 ».

Télécharge le PDF officiel, vérifie son empreinte (un document modifié arrête tout :
recouper les chiffres avant de continuer), recadre les zones et écrit des WebP.
Lancer depuis la racine du dépôt : python -P scripts/academy/extraits_sonatel_2025.py
Dépendances : PyMuPDF, Pillow.
"""
import hashlib
import io
import pathlib
import sys
import urllib.request

import fitz
from PIL import Image

URL = "https://sonatel.sn/wp-content/uploads/2026/03/BRVM-FY-2025-FR-VF.pdf"
SHA256 = "7adcc2719664c8a1c2294e991fb568b1f23b9fffe0ca7afdb98496cf863306ca"
SORTIE = pathlib.Path(__file__).resolve().parents[2] / "frontend" / "public" / "academy" / "documents" / "sonatel-2025"
ECHELLE = 3
# nom -> (page du PDF, zone en points : x0, y0, x1, y1). Repris dans lib/academy/cas/documents.ts.
EXTRAITS = {
    "compte-de-resultat": (20, (98, 16, 677, 338)),
}


def main() -> None:
    requete = urllib.request.Request(URL, headers={"User-Agent": "WestBourse-Academy/1.0"})
    donnees = urllib.request.urlopen(requete, timeout=60).read()
    empreinte = hashlib.sha256(donnees).hexdigest()
    if empreinte != SHA256:
        sys.exit(f"Empreinte inattendue {empreinte} : le document a changé.")
    doc = fitz.open(stream=donnees, filetype="pdf")
    SORTIE.mkdir(parents=True, exist_ok=True)
    for nom, (page, zone) in EXTRAITS.items():
        pix = doc[page - 1].get_pixmap(matrix=fitz.Matrix(ECHELLE, ECHELLE), clip=fitz.Rect(*zone))
        image = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        image.save(SORTIE / f"{nom}.webp", "WEBP", quality=80, method=6)
        print(nom, image.size)


if __name__ == "__main__":
    main()
