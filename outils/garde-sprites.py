#!/usr/bin/env python3
"""Aucun sprite pixellisé ne doit être agrandi par `object-fit`.

Voir la règle 46 de `outils/garde-fou.sh` pour le pourquoi.
"""
import glob
import re
import sys

fautifs = []
#  PAS LA FEUILLE ASSEMBLÉE : elle est produite par `outils/css.sh`
#  à partir des feuilles numérotées. La gronder reviendrait à
#  signaler deux fois la même faute, et à demander de corriger un
#  fichier dont l'en-tête dit « NE PAS MODIFIER À LA MAIN ».
feuilles = [f for f in sorted(glob.glob("css/*.css")) if "wild-mystery" not in f]
for chemin in feuilles + sorted(glob.glob("panneau-admin/*.css")):
    texte = open(chemin, encoding="utf-8").read()
    #  LES COMMENTAIRES D'ABORD : plusieurs en-têtes de ce dépôt
    #  EXPLIQUENT la différence entre les deux, et un garde-fou qui
    #  gronderait sur sa propre explication serait à jeter.
    sans = re.sub(r"/\*.*?\*/", "", texte, flags=re.S)
    for bloc in re.findall(r"\{[^{}]*\}", sans):
        if "image-rendering: pixelated" in bloc and "object-fit: contain" in bloc:
            fautifs.append((chemin, " ".join(bloc.split())[:90]))

if fautifs:
    print("::error::un sprite pixellisé en `object-fit: contain` sera agrandi — mets `scale-down`")
    for chemin, bloc in fautifs:
        print(f"   {chemin} : {bloc}")
    sys.exit(1)

print("   aucun sprite en `contain`")
