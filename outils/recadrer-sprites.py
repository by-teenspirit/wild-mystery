#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/recadrer-sprites.py
#
#  Retire le vide transparent autour de chaque sprite figé.
#
#      python3 outils/recadrer-sprites.py           recadre et met à jour
#      python3 outils/recadrer-sprites.py --verifier   échoue s'il en reste
#
#  « ultra soleil recadré » — Callista, 22 décembre, entre cinq rendus.
#
#  POURQUOI. Un gif Ultra-Soleil est posé sur un canevas bien plus grand
#  que le Pokémon : Ptéra fait 189 × 145 px pour un dessin de 131 × 99.
#  Dans une case de 56 px, c'est le canevas qu'on fait tenir, et le
#  Pokémon finit minuscule au milieu de son vide. Recadré, il prend sa
#  vraie place — et `module-sprites-nets.ts` peut lui choisir une
#  échelle nette sans compter le vide.
#
#  SANS RÉSEAU : il travaille sur les fichiers déjà figés. `sprites.py`
#  recadre aussi au moment de figer, pour que les prochains arrivent
#  déjà propres ; ce script-ci rattrape ceux qui existent.
#
#  LE POIDS DANS LA CARTE. `data/sprites-couverture.json` garde le poids
#  de chaque image figée (pour le total qu'affiche `sprites.py`). On le
#  remet à jour ligne à ligne, sans réécrire le fichier : sa mise en
#  forme reste celle d'avant, et le diff ne montre que les poids.
# ════════════════════════════════════════════════════════════════════

import glob
import os
import re
import sys

from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARTE = os.path.join(RACINE, "data", "sprites-couverture.json")


def boite(chemin):
    """La boîte du dessin (pixels non transparents), ou None si vide."""
    with Image.open(chemin) as im:
        return im.size, im.convert("RGBA").getbbox()


def recadrer(chemin):
    """Recadre en place. Rend le nouveau poids, ou None si rien à faire."""
    taille, bb = boite(chemin)
    if bb is None or bb == (0, 0, taille[0], taille[1]):
        return None
    with Image.open(chemin) as im:
        net = im.convert("RGBA").crop(bb)
    net.save(chemin, "PNG", optimize=True)
    return os.path.getsize(chemin)


def main():
    verifier = "--verifier" in sys.argv
    fichiers = sorted(glob.glob(os.path.join(RACINE, "assets", "sprites-figes", "*", "*.png")))
    a_faire = []
    for f in fichiers:
        taille, bb = boite(f)
        if bb is not None and bb != (0, 0, taille[0], taille[1]):
            a_faire.append(f)

    if verifier:
        if a_faire:
            print(f"::error::{len(a_faire)} sprite(s) figé(s) gardent du vide autour — lance outils/recadrer-sprites.py")
            for f in a_faire[:10]:
                print("   " + os.path.relpath(f, RACINE))
            sys.exit(1)
        print(f"   {len(fichiers)} sprites figés, tous recadrés au plus près")
        return

    poids = {}
    for f in a_faire:
        nouveau = recadrer(f)
        if nouveau is not None:
            poids[os.path.relpath(f, RACINE)] = nouveau

    texte = open(CARTE, encoding="utf-8").read()
    avant = texte

    def remplacer(m):
        chemin = m.group(2)
        return m.group(1) + str(poids[chemin]) if chemin in poids else m.group(0)

    texte = re.sub(
        r'("fige": "(assets/sprites-figes/[^"]+)",\s*"poids_fige": )\d+',
        lambda m: (m.group(1) + str(poids[m.group(2)])) if m.group(2) in poids else m.group(0),
        texte,
    )
    if texte != avant:
        open(CARTE, "w", encoding="utf-8").write(texte)
    print(f"{len(poids)} sprite(s) recadré(s) sur {len(fichiers)}")


if __name__ == "__main__":
    main()
