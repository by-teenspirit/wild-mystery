#!/usr/bin/env python3
"""Règle 59 · Un lien survolé ou cliqué change de couleur, il ne se souligne pas.

« Quand on clique sur un lien, change seulement la couleur mais enlève
le soulignement » — 22 décembre 2026. Trente-trois règles soulignaient
au survol, au focus ou au clic, réparties dans seize feuilles : chacune
avait été écrite seule, aucune ne voyait les autres.

La règle refuse toute déclaration `text-decoration: underline` dans un
bloc dont le sélecteur porte `:hover`, `:focus`, `:focus-visible` ou
`:active`.

Le réglage de confort « liens soulignés » (`body.wm-liens-soulignes`)
et `prefers-contrast: more` soulignent AU REPOS, pour qui ne distingue
pas une couleur : ils ne sont pas visés, puisque leurs sélecteurs ne
portent pas d'état.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
_BLOC = re.compile(r"([^{}]*)\{([^{}]*)\}")
_ETAT = re.compile(r":(hover|focus-visible|focus|active)\b")
_SOULIGNE = re.compile(r"text-decoration(?:-line)?\s*:\s*[^;]*\bunderline\b")
_COMMENTAIRE = re.compile(r"/\*.*?\*/", re.S)


def fautes(nom: str, texte: str) -> list[str]:
    """Les sélecteurs de `texte` qui soulignent un état."""
    sans_commentaires = _COMMENTAIRE.sub("", texte)
    trouvees = []
    for bloc in _BLOC.finditer(sans_commentaires):
        selecteur = " ".join(bloc.group(1).split())
        if _ETAT.search(selecteur) and _SOULIGNE.search(bloc.group(2)):
            trouvees.append(f"{nom} : {selecteur[:120]}")
    return trouvees


def feuilles() -> list[Path]:
    return [
        f for f in sorted((RACINE / "css").glob("[0-9]*.css"))
        if f.name != "wild-mystery.css"
    ]


def main() -> int:
    toutes = [
        faute for f in feuilles()
        for faute in fautes(f.name, f.read_text(encoding="utf-8"))
    ]
    if toutes:
        print("::error::un lien se souligne au survol, au focus ou au clic")
        for faute in toutes:
            print(f"   {faute}")
        print("   change sa couleur à la place, et écris « text-decoration: none »")
        return 1
    print(f"   {len(feuilles())} feuilles, aucun lien souligné au survol ni au clic")
    return 0


if __name__ == "__main__":
    sys.exit(main())
