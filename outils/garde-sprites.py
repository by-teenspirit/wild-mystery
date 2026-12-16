#!/usr/bin/env python3
"""Deux règles sur les sprites, et la seconde a mis deux jours à venir.

46   · aucun sprite pixellisé n'est agrandi par `object-fit: contain`
46bis· aucun sprite n'est pixellisé pendant qu'il est redimensionné

Voir les règles 46 de `outils/garde-fou.sh` pour le pourquoi.
"""
import glob
import re
import sys

#  PAS LA FEUILLE ASSEMBLÉE : elle est produite par `outils/css.sh` à
#  partir des feuilles numérotées. La gronder reviendrait à signaler
#  deux fois la même faute, et à demander de corriger un fichier dont
#  l'en-tête dit « NE PAS MODIFIER À LA MAIN ».
feuilles = [f for f in sorted(glob.glob("css/*.css")) if "wild-mystery" not in f]

#  ── CE QUI A LE DROIT DE PIXELLISER ─────────────────────────────────
#
#  Une image affichée À SA TAILLE NATURELLE, sans `object-fit` pour la
#  redimensionner. Les médailles sont le seul cas : leur image fait
#  30 px dans une case de 30 px, et `pixelated` n'y est qu'une
#  protection contre une largeur qu'un thème du forum imposerait.
#
#  La liste est en dur, et courte exprès : chaque entrée est une
#  décision, pas une exception technique.
TOLERES = {"wm-medailles__objet"}

agrandis, redimensionnes = [], []
for chemin in feuilles + sorted(glob.glob("panneau-admin/*.css")):
    texte = open(chemin, encoding="utf-8").read()
    #  LES COMMENTAIRES D'ABORD : plusieurs en-têtes de ce dépôt
    #  EXPLIQUENT la différence entre ces règles, et un garde-fou qui
    #  gronderait sur sa propre explication serait à jeter.
    sans = re.sub(r"/\*.*?\*/", "", texte, flags=re.S)
    for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", sans):
        selecteur, bloc = " ".join(m.group(1).split()), m.group(2)
        if "image-rendering: pixelated" not in bloc:
            continue
        court = " ".join(bloc.split())[:80]
        #  ── 46 · L'AGRANDISSEMENT ───────────────────────────────────
        if "object-fit: contain" in bloc:
            agrandis.append((chemin, selecteur[:60], court))
            continue
        #  ── 46 bis · LA RÉDUCTION ───────────────────────────────────
        #
        #  `pixelated` ne sert qu'à garder les pixels francs quand on
        #  AGRANDIT. Dès qu'un `object-fit` est posé, l'image peut être
        #  réduite — et sur une réduction, le plus proche voisin jette
        #  une ligne de pixels sur deux.
        if "object-fit:" in bloc and not any(t in selecteur for t in TOLERES):
            redimensionnes.append((chemin, selecteur[:60], court))

if agrandis:
    print("::error::un sprite pixellisé en `object-fit: contain` sera agrandi — mets `scale-down`")
    for chemin, selecteur, bloc in agrandis:
        print(f"   {chemin} : {selecteur} — {bloc}")

if redimensionnes:
    print(
        "::error::`image-rendering: pixelated` sur une image redimensionnée — "
        "il ne sert qu'à l'agrandissement, et sur une réduction il hache"
    )
    for chemin, selecteur, bloc in redimensionnes:
        print(f"   {chemin} : {selecteur} — {bloc}")
    print("   (« l'équipe de Jake est pixellisée aussi », 16 décembre)")

if agrandis or redimensionnes:
    sys.exit(1)

print("   aucun sprite agrandi, aucun pixellisé pendant qu'il est redimensionné")
