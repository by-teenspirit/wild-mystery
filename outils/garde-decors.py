#!/usr/bin/env python3
"""Tout fichier de `data/` lu par le navigateur a un essai qui l'ouvre.

Voir la règle 47 de `outils/garde-fou.sh` pour le pourquoi.
"""
import glob
import re
import sys

#  CE QUE LE NAVIGATEUR LIT. `lire("x.json")` est la forme des points
#  d'entrée de `js/` ; un `fetch` direct de `data/` compte aussi, parce
#  que c'est la même dépendance par un autre chemin.
def sans_commentaires(texte):
    """Un `data/x.json` CITÉ DANS UN COMMENTAIRE n'est pas une lecture.

    Trois des cinq manques trouvés au premier passage venaient de
    commentaires qui nommaient un fichier lu ailleurs.
    """
    texte = re.sub(r"/\*.*?\*/", "", texte, flags=re.S)
    return re.sub(r"^\s*//.*$", "", texte, flags=re.M)


lus = set()
for chemin in sorted(glob.glob("js/*.ts")):
    texte = sans_commentaires(open(chemin, encoding="utf-8").read())
    lus.update(re.findall(r'lire\("([a-z0-9-]+\.json)"\)', texte))
    lus.update(re.findall(r'\$\{RACINE\}([a-z0-9-]+\.json)', texte))
    lus.update(re.findall(r'data/([a-z0-9-]+\.json)', texte))

#  CE QUE LES ESSAIS OUVRENT POUR DE VRAI. On cherche le chemin écrit
#  en toutes lettres : un essai qui lit `data/especes.json` ne peut pas
#  se tromper sur la forme du fichier, puisque c'est LE fichier.
ouverts = set()
for chemin in glob.glob("src/**/*.test.ts", recursive=True):
    texte = open(chemin, encoding="utf-8").read()
    ouverts.update(re.findall(r'data/([a-z0-9-]+\.json)', texte))

manquants = sorted(lus - ouverts)
if manquants:
    print("::error::un fichier de data/ est lu par le navigateur sans essai qui l'ouvre")
    for nom in manquants:
        print(f"   data/{nom} : écris un essai qui fait `Deno.readTextFile(\"data/{nom}\")`")
    print("   un décor écrit à la main a la forme qu'on croit, pas celle du fichier")
    sys.exit(1)

print(f"   {len(lus)} fichiers de data/ lus par le navigateur, tous ouverts par un essai")
