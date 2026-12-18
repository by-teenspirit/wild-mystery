#!/usr/bin/env python3
r"""Règle 52 · Une famille de marqueurs est déclarée partout.

── POURQUOI CETTE RÈGLE EXISTE ─────────────────────────────────────

Un marqueur `[[WM-XXX:…]]` est écrit par un bouton et relu par la
relève. Entre les deux, il doit être connu de DEUX autres endroits,
qui n'ont rien à voir avec celui qui l'écrit :

  · `src/adaptateurs/navigateur/marqueurs.ts` — sans quoi il
    s'affiche EN CLAIR sous le message du joueur ;
  · `src/navigateur/attente-de-releve.ts` — sans quoi le compte à
    rebours ne s'allume pas, et le joueur ne sait pas qu'on l'a
    entendu.

LES DEUX OUBLIS SONT MUETS. Un marqueur en clair ressemble à une
faute de frappe du joueur ; un compteur absent ressemble à un
compteur qui n'a pas encore démarré. Aucun des deux ne lève.

── CE QUI S'EST PASSÉ ──────────────────────────────────────────────

`WM-PANIER`, 11 décembre : oublié dans le masquage, affiché en clair
dès que le catalogue tardait.

`WM-PENSION`, 17 et 18 décembre : oublié dans les DEUX. Le marqueur
sortait sous le message, et « il manque le compte à rebours dans ce
sujet quand je poste ».

Deux fois le même défaut à une semaine d'écart, sur deux familles
différentes : c'est une règle, pas une relecture.

── CE QU'ELLE NE COUVRE PAS ────────────────────────────────────────

`[[WM:…]]`, le marqueur que la relève pose au bas de SES messages.
Il n'attend rien — c'est une trace laissée après coup — et le compte
à rebours doit justement ne pas s'allumer dessus.
"""

import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent

MASQUAGE = RACINE / "src/adaptateurs/navigateur/marqueurs.ts"
ATTENTE = RACINE / "src/navigateur/attente-de-releve.ts"

#  `[[WM-XXX:` dans une chaîne ou un gabarit : c'est ainsi qu'un
#  marqueur s'écrit. On ramasse le nom de famille.
ECRIT = re.compile(r"\[\[(WM-[A-Z]+):")
#  Et dans les deux fichiers de déclaration, la forme échappée d'une
#  expression régulière : `\[\[WM-XXX:`.
DECLARE = re.compile(r"\\\[\\\[(WM-[A-Z]+):")


def familles_ecrites() -> dict[str, set[str]]:
    """Les familles écrites quelque part dans `src/`, et où."""
    vues: dict[str, set[str]] = {}
    for f in sorted((RACINE / "src").rglob("*.ts")):
        if f.name.endswith(".test.ts"):
            continue
        #  Les deux fichiers de déclaration citent toutes les familles
        #  pour les reconnaître : les lire comme des écrivains ferait
        #  que chacun se déclare lui-même.
        if f in (MASQUAGE, ATTENTE):
            continue
        texte = f.read_text(encoding="utf-8")
        for ligne in texte.splitlines():
            nue = ligne.lstrip()
            #  Un commentaire qui cite une famille ne l'écrit pas.
            if nue.startswith(("//", "*", "/*")):
                continue
            for nom in ECRIT.findall(ligne):
                vues.setdefault(nom, set()).add(str(f.relative_to(RACINE)))
    return vues


def familles_declarees(fichier: Path) -> set[str]:
    return set(DECLARE.findall(fichier.read_text(encoding="utf-8")))


def main() -> int:
    ecrites = familles_ecrites()
    #  `WM` tout court est la trace de la relève : elle n'attend rien.
    ecrites.pop("WM", None)

    masquees = familles_declarees(MASQUAGE)
    attendues = familles_declarees(ATTENTE)

    fautes = []
    for nom in sorted(ecrites):
        manque = []
        if nom not in masquees:
            manque.append("le masquage (marqueurs.ts) — il sortira EN CLAIR")
        if nom not in attendues:
            manque.append("le compte à rebours (attente-de-releve.ts)")
        if manque:
            fautes.append((nom, sorted(ecrites[nom]), manque))

    if not fautes:
        print(
            f"   marqueurs : {len(ecrites)} famille(s) écrite(s), "
            "toutes masquées et toutes attendues."
        )
        return 0

    print(f"   marqueurs : {len(fautes)} famille(s) déclarée(s) à moitié.")
    for nom, ou, manque in fautes:
        print(f"     · [[{nom}:…]] écrit dans {', '.join(ou)}")
        for m in manque:
            print(f"       manque dans {m}")
    print("     Les deux oublis sont MUETS : rien ne lève, le joueur voit")
    print("     un marqueur en clair ou un compteur qui ne démarre jamais.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
