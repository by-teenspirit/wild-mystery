#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/apercus-sprites.py
#
#  Les aperçus du panneau de confort : le même Évoli dans chaque style,
#  RECADRÉ, animation comprise.
#
#      python3 outils/apercus-sprites.py
#
#  POURQUOI DES COPIES ET PAS LES IMAGES DE POKEAPI. Mesuré le 22
#  décembre sur la capture du panneau : les dix Évoli n'avaient pas la
#  même taille. Rouge/Bleu pose un sprite de 40 px sur une toile de 96,
#  Platine sur 80, Écarlate/Violet sur 256 — dans une case de 48, ils
#  tombaient à un tiers de la taille des autres, et l'aperçu disait
#  « ce style est petit » alors qu'il ne l'est pas.
#
#  ON RECADRE TOUTES LES IMAGES D'UNE ANIMATION SUR LA MÊME BOÎTE — la
#  réunion des boîtes de chaque image —, sinon le Pokémon sauterait
#  d'une image à l'autre.
#
#  Écarlate/Violet est en plus RÉDUIT à 96 px : 256 px pour une case de
#  48, c'est quinze kilos pour rien.
#
#  Besoin du réseau. On le relance quand on ajoute un style.
# ════════════════════════════════════════════════════════════════════
import io
import json
import os
import urllib.request

from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESPECE = "133"  # Évoli : voir ESPECE_DE_L_APERCU dans style-des-sprites.ts
SORTIE = os.path.join(RACINE, "assets", "apercus")
COTE_MAX = 96


def images(octets):
    im = Image.open(io.BytesIO(octets))
    trames, durees = [], []
    for i in range(getattr(im, "n_frames", 1)):
        im.seek(i)
        trames.append(im.convert("RGBA"))
        durees.append(im.info.get("duration", 100))
    return trames, durees


def recadrer(trames):
    boites = [t.getbbox() for t in trames if t.getbbox()]
    g = min(b[0] for b in boites); h = min(b[1] for b in boites)
    d = max(b[2] for b in boites); b_ = max(b[3] for b in boites)
    sortie = [t.crop((g, h, d, b_)) for t in trames]
    if max(sortie[0].size) > COTE_MAX:
        r = COTE_MAX / max(sortie[0].size)
        sortie = [t.resize((round(t.width * r), round(t.height * r)), Image.LANCZOS) for t in sortie]
    return sortie


def ecrire(trames, durees, chemin):
    if len(trames) == 1:
        trames[0].save(chemin, optimize=True)
    elif chemin.endswith(".gif"):
        trames[0].save(chemin, save_all=True, append_images=trames[1:], duration=durees,
                       loop=0, disposal=2, optimize=False)
    else:
        trames[0].save(chemin, save_all=True, append_images=trames[1:], duration=durees,
                       loop=0, disposal=1, blend=0)
    return os.path.getsize(chemin)


def main():
    carte = json.load(open(os.path.join(RACINE, "data", "sprites-couverture.json"), encoding="utf-8"))
    os.makedirs(SORTIE, exist_ok=True)
    for style, donnees in sorted(carte["styles"].items()):
        if style == "forum-chromatique":
            continue
        entree = donnees["especes"][ESPECE]
        for genre in ("anime", "fige"):
            chemin = entree["source"] if genre == "anime" else entree["fige"]
            if chemin.startswith("assets/"):
                octets = open(os.path.join(RACINE, chemin), "rb").read()
            else:
                octets = urllib.request.urlopen(f"{carte['base']}/{chemin}", timeout=30).read()
            trames, durees = images(octets)
            if genre == "fige":
                trames, durees = trames[:1], durees[:1]
            ext = ".gif" if chemin.endswith(".gif") and len(trames) > 1 else ".png"
            nom = f"{style}-{genre}{ext}"
            poids = ecrire(recadrer(trames), durees, os.path.join(SORTIE, nom))
            print(f"   {nom:22} {len(trames):3} image(s) · {poids // 1024 or 1} Ko")


if __name__ == "__main__":
    main()
