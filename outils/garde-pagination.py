#!/usr/bin/env python3
r"""Règle 51 · Un motif d'adresse de sujet tolère `pNN`.

── POURQUOI CETTE RÈGLE EXISTE ─────────────────────────────────────

Deux fois, à un mois d'écart, le même défaut :

  19 novembre — six LECTURES demandaient `/t<id>-` et rien d'autre.
  Le jour où un sujet a dépassé vingt-cinq messages, elles se sont
  tues ensemble. Planche 103.

  17 décembre — une RECONNAISSANCE, `SUJET_ET_DERNIER`, exigeait un
  tiret juste après les chiffres. Le jour où t1036 est passé en page
  2, le lien de son dernier message est devenu `/t1036p25-…#15846`,
  la relève a lu 15841 au lieu de 15846, et le sujet a été sauté cinq
  heures durant. Pas une erreur : un sujet sauté ressemble à un sujet
  sans rien de neuf.

Les deux fois, la panne était MUETTE. C'est ce qui justifie une règle
plutôt qu'une relecture : une lecture qui rend une liste vide ne se
distingue pas, dans un journal, d'un forum sans activité.

── CE QU'ELLE INTERDIT ─────────────────────────────────────────────

Tout motif qui écrit `/t`, les chiffres de l'identifiant, puis
immédiatement le tiret du titre — sans avoir laissé passer `pNN` entre
les deux. Une classe de caractères à cette place (`/t(\d+)[^"]*`) est
permissive et ne pose pas de problème.

Forumactif sert `/t1036-fouille` ET `/t1036p0-fouille` pour la
première page, puis `/t1036p25-`, `/t1036p50-`, … La forme sans `pNN`
n'est donc jamais la seule, et le pas (25) est un réglage du panneau
d'administration : on ramasse ce que la page sème, on ne le calcule
pas.
"""

import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent

#  Les chiffres de l'identifiant, capturés `(\d+)` ou non `\d+`.
ID = r"(?:\(\\d\+\)|\\d\+)"
#  Le groupe qui laisse passer la page, capturant ou non.
PAGE = r"(?:\(\?:p\\d\+\)\?|\(p\\d\+\)\?)"
#  LE TIRET, ET LUI SEUL. Une classe de caractères posée juste après
#  l'identifiant — `\/t(\d+)[^"]*` — laisse déjà passer `p25` : c'est le
#  tiret exigé trop tôt qui ferme la porte, pas la classe. Avoir cru le
#  contraire donnait deux faux positifs dans `recherche.ts`, et une
#  règle qui crie à tort est une règle qu'on désactive.
SUITE = r"-"

FAUTIF = re.compile(rf"\\/t{ID}(?!{PAGE}){SUITE}")
#  `/t` sans barre échappée : `^/t\d+-` dans un motif ancré sur un
#  chemin s'écrit sans échapper la barre.
FAUTIF_NU = re.compile(rf"(?<![\w\\])/t{ID}(?!{PAGE}){SUITE}")


def fichiers():
    for dossier in ("src", "supabase/functions"):
        for f in sorted((RACINE / dossier).rglob("*.ts")):
            #  LES ESSAIS SONT EXCLUS, et c'est un choix : ils citent
            #  des adresses exactes pour mesurer qu'une forme précise
            #  passe ou ne passe pas. `/t7zz-x` doit pouvoir y être
            #  écrit sans que cette règle crie.
            if f.name.endswith((".test.ts", ".essai.ts")):
                continue
            yield f


def main() -> int:
    fautes = []
    for f in fichiers():
        texte = f.read_text(encoding="utf-8")
        for num, ligne in enumerate(texte.splitlines(), 1):
            nue = ligne.lstrip()
            #  Un commentaire peut citer la forme fautive pour
            #  l'expliquer — c'est même ce que font les quatre
            #  corrections du 17 décembre.
            if nue.startswith(("//", "*", "/*")):
                continue
            for motif in (FAUTIF, FAUTIF_NU):
                for trouve in motif.finditer(ligne):
                    fautes.append(
                        (f.relative_to(RACINE), num, trouve.group(0), ligne.strip())
                    )

    if not fautes:
        print("   pagination : tout motif de sujet laisse passer « pNN ».")
        return 0

    print(f"   pagination : {len(fautes)} motif(s) aveugle(s) à la page 2.")
    for chemin, num, bout, ligne in fautes:
        print(f"     · {chemin}:{num} — « {bout} »")
        print(f"       {ligne[:96]}")
    print("     Forumactif sert /t<id>p25-, /t<id>p50-, … dès 26 messages.")
    print("     Pose « (?:p\\\\d+)? » entre l'identifiant et le tiret. Planche 103.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
