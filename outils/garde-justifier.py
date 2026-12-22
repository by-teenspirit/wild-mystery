#!/usr/bin/env python3
"""Règle 60 : tout ce que nos feuilles justifient, « Ne plus justifier le
texte » le désjustifie.

« Ne plus justifier le texte » (feuille 12, section 2 quater) liste une à
une les classes que nos feuilles justifient. Une feuille qui se met à
justifier une classe absente de cette liste laisserait ce texte-là
justifié sous le réglage, sans que personne le voie. Ce script compare.
"""
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
CONFORT = RACINE / "css" / "12-confort.css"


def sans_commentaires(s: str) -> str:
    return re.sub(r"/\*.*?\*/", "", s, flags=re.S)


def selecteurs_justifies() -> list[tuple[str, str]]:
    trouves = []
    for f in sorted((RACINE / "css").glob("[0-9][0-9]-*.css")):
        if f.name == CONFORT.name:
            continue
        for m in re.finditer(r"([^{}]+)\{([^{}]*)\}", sans_commentaires(f.read_text())):
            if re.search(r"text-align\s*:\s*justify", m.group(2)):
                for sel in m.group(1).split(","):
                    sel = " ".join(sel.split())
                    sel = re.sub(r"^#modernbb\s+", "", sel)
                    trouves.append((f.name, sel))
    return trouves


def liste_du_reglage() -> set[str]:
    s = sans_commentaires(CONFORT.read_text())
    m = re.search(r"body\.wm-sans-justifier#modernbb :is\((.*?)\)\s*,", s, re.S)
    if m is None:
        return set()
    #  Couper aux virgules de premier niveau (les `[style*="justify"]`
    #  n'en contiennent pas, mais restons justes).
    morceaux, prof, cour = [], 0, ""
    for c in m.group(1):
        if c in "([":
            prof += 1
        elif c in ")]":
            prof -= 1
        if c == "," and prof == 0:
            morceaux.append(cour)
            cour = ""
        else:
            cour += c
    morceaux.append(cour)
    return {" ".join(x.split()) for x in morceaux}


def main() -> int:
    liste = liste_du_reglage()
    if not liste:
        print("   la règle « wm-sans-justifier » est introuvable dans la feuille 12")
        return 1
    manquants = [(f, s) for f, s in selecteurs_justifies() if s not in liste]
    if manquants:
        for f, s in manquants:
            print(f"   {f} justifie « {s} », que « Ne plus justifier » ne reprend pas")
        return 1
    print(f"   {len(selecteurs_justifies())} sélecteur(s) justifié(s), tous repris par « Ne plus justifier »")
    return 0


if __name__ == "__main__":
    sys.exit(main())
