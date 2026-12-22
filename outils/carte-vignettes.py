#!/usr/bin/env python3
"""Donne une vignette aux lieux de la carte qui n'en ont pas.

« Chaque territoire doit posséder une image de fond » — 18 décembre.
Les dix-sept zones et l'Île Ténèbra en avaient une. Les sept autres
villes et le Mont Bataille, non.

LA VIGNETTE EST UN MORCEAU DE LA CARTE PEINTE, recadré autour de
l'ancre du lieu : le port pour Port-Amarée, l'oasis pour Phenacit. Rien
à dessiner, et la tuile ressemble à ce qu'on voit sur la carte.

On part de `planches/peinte/fondue.png` (2800 × 2800), pas du JPEG du
forum (1400) : la vignette fait 1280 × 300, et un recadrage du petit
fichier serait agrandi trois fois.

Un lieu qui a DÉJÀ une image n'est pas touché. Le jour où Callista
fournit la sienne, elle remplace le fichier, et l'outil la laisse.

    python3 outils/carte-vignettes.py             écrit les vignettes et data/carte.json
    python3 outils/carte-vignettes.py --verifier  vérifie, sans rien écrire
"""

from __future__ import annotations

import json
import sys
import unicodedata
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
CARTE = RACINE / "data" / "carte.json"
PEINTURE = RACINE / "planches" / "peinte" / "fondue.png"
IMAGES = RACINE / "assets" / "zones"
ADRESSE = "https://by-teenspirit.github.io/wild-mystery/assets/zones/"

LARGEUR, HAUTEUR = 1280, 300
#: La largeur recadrée, en unités de la grille de mille. 300 unités
#: montrent le lieu et ce qui l'entoure, sans prendre le voisin.
CADRE = 300


def nom_de_fichier(nom: str) -> str:
    sans = unicodedata.normalize("NFD", nom)
    sans = "".join(c for c in sans if unicodedata.category(c) != "Mn").lower()
    return "-".join("".join(c if c.isalnum() else " " for c in sans).split()) + ".jpg"


def sans_image(carte: dict) -> list[dict]:
    return [l for l in carte["lieux"] if not l.get("image")]


def recadrer(lieu: dict, peinture, echelle: float):
    largeur = CADRE * echelle
    hauteur = largeur * HAUTEUR / LARGEUR
    cx, cy = lieu["ancre"]["x"] * echelle, lieu["ancre"]["y"] * echelle
    x = min(max(cx - largeur / 2, 0), peinture.width - largeur)
    y = min(max(cy - hauteur / 2, 0), peinture.height - hauteur)
    return peinture.crop((round(x), round(y), round(x + largeur), round(y + hauteur)))


def main() -> None:
    carte = json.loads(CARTE.read_text(encoding="utf-8"))
    cibles = sans_image(carte)

    if "--verifier" in sys.argv:
        defauts = [f"f{l['forumId']} {l['nom']} : pas d'image" for l in sans_image(carte)]
        for l in carte["lieux"]:
            fichier = l.get("image", "").rsplit("/", 1)[-1]
            if fichier and not (IMAGES / fichier).is_file():
                defauts.append(f"f{l['forumId']} {l['nom']} : {fichier} absent de assets/zones/")
        for d in defauts:
            print(f"   {d}")
        if defauts:
            raise SystemExit(1)
        print(f"   vignettes : {len(carte['lieux'])} lieux, tous avec leur image")
        return

    from PIL import Image

    peinture = Image.open(PEINTURE).convert("RGB")
    echelle = peinture.width / carte["repere"]["largeur"]
    for lieu in cibles:
        fichier = nom_de_fichier(lieu["nom"])
        recadrer(lieu, peinture, echelle).resize(
            (LARGEUR, HAUTEUR), Image.LANCZOS
        ).save(IMAGES / fichier, quality=82, progressive=True)
        lieu["image"] = ADRESSE + fichier
        print(f"   {lieu['nom']} → assets/zones/{fichier}")
    CARTE.write_text(json.dumps(carte, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
