#!/usr/bin/env python3
"""Règle 61 · La relève branche tous les ports de ce qu'elle construit.

── CE QUI S'EST PASSÉ, TROIS FOIS ──────────────────────────────────

Un cas d'usage de `src/application/` reçoit ses ports par son
constructeur. Les derniers sont facultatifs (`… | null = null`) pour que
les essais puissent n'en donner qu'une partie. La relève, elle, doit
tous les donner : un port oublié reste nul, et le geste qu'il porte est
sauté EN SILENCE, à chaque passage.

  · 6 décembre : les pensions. « aucune ligne du dépôt n'appelait
    confier_un_pokemon » ;
  · 17 décembre : le lecteur des dépôts à plusieurs ;
  · 22 décembre : les éclosions. La lecture des `[[WM-OEUF:…]]` était
    écrite et testée, et le Maître du Jeu ne passait pas.

── LA RÈGLE ────────────────────────────────────────────────────────

Pour chaque `new Classe(…)` de `supabase/functions/releve/index.ts` dont
la classe vit dans `src/application/`, chaque paramètre de constructeur
sans valeur par défaut, ou dont la valeur par défaut est `null`, doit
recevoir un argument. Un réglage (`combien = 10`) peut être omis.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
RELEVE = RACINE / "supabase" / "functions" / "releve" / "index.ts"


def sans_commentaires(texte: str) -> str:
    texte = re.sub(r"/\*.*?\*/", "", texte, flags=re.S)
    return re.sub(r"//[^\n]*", "", texte)


def contenu_entre_parentheses(texte: str, ouvrante: int) -> str:
    profondeur = 0
    for i in range(ouvrante, len(texte)):
        c = texte[i]
        if c in "([{":
            profondeur += 1
        elif c in ")]}":
            profondeur -= 1
            if profondeur == 0:
                return texte[ouvrante + 1:i]
    return texte[ouvrante + 1:]


def morceaux(contenu: str) -> list[str]:
    """Les éléments séparés par des virgules au premier niveau."""
    contenu = contenu.replace("=>", "  ")
    profondeur, courant, sortie = 0, "", []
    for c in contenu:
        if c in "([{<":
            profondeur += 1
        elif c in ")]}>":
            profondeur -= 1
        if c == "," and profondeur == 0:
            sortie.append(courant)
            courant = ""
        else:
            courant += c
    sortie.append(courant)
    return [m.strip() for m in sortie if m.strip()]


def ports_obligatoires(parametres: list[str]) -> int:
    """Combien de paramètres, depuis le début, la relève doit donner :
    jusqu'au dernier qui n'a pas de défaut ou dont le défaut est `null`."""
    dernier = 0
    for i, p in enumerate(parametres, start=1):
        defaut = p.split("=", 1)[1].strip() if "=" in p else None
        if defaut is None or defaut == "null":
            dernier = i
    return dernier


def constructeurs(fichiers: dict[str, str]) -> dict[str, list[str]]:
    sortie: dict[str, list[str]] = {}
    for texte in fichiers.values():
        propre = sans_commentaires(texte)
        for m in re.finditer(r"export class (\w+)", propre):
            suivante = propre.find("export class", m.end())
            fin = suivante if suivante > 0 else len(propre)
            k = propre.find("constructor(", m.end(), fin)
            if k < 0:
                continue
            sortie[m.group(1)] = morceaux(
                contenu_entre_parentheses(propre, k + len("constructor"))
            )
    return sortie


def fautes(releve: str, classes: dict[str, list[str]]) -> list[str]:
    propre = sans_commentaires(releve)
    sortie = []
    for m in re.finditer(r"new (\w+)\(", propre):
        nom = m.group(1)
        if nom not in classes:
            continue
        donnes = len(morceaux(contenu_entre_parentheses(propre, m.end() - 1)))
        attendus = ports_obligatoires(classes[nom])
        if donnes < attendus:
            manquants = ", ".join(
                p.split(":")[0].replace("private readonly", "").strip()
                for p in classes[nom][donnes:attendus]
            )
            sortie.append(
                f"la relève construit {nom} avec {donnes} argument(s) sur {attendus} : "
                f"{manquants} reste(nt) nul(s), et ce qu'il(s) porte(nt) est sauté en silence"
            )
    return sortie


def main() -> int:
    fichiers = {
        str(f): f.read_text(encoding="utf-8")
        for f in (RACINE / "src" / "application").glob("*.ts")
        if not f.name.endswith(".test.ts")
    }
    trouvees = fautes(RELEVE.read_text(encoding="utf-8"), constructeurs(fichiers))
    for f in trouvees:
        print(f"::error::{f}")
    if not trouvees:
        print("   la relève donne à chaque cas d'usage tous ses ports")
    return 1 if trouvees else 0


if __name__ == "__main__":
    sys.exit(main())
