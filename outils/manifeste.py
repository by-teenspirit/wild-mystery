#!/usr/bin/env python3
"""Écrit la liste des fichiers de code du dépôt.

── POURQUOI UNE LISTE, ALORS QUE LE DÉPÔT EST DÉJÀ LA LISTE ──────────

`outils/comparer-socle.sh` compare l'arbre local à `socle-v2`. Il part
des fichiers QU'IL A SOUS LA MAIN, donc il voit deux choses sur trois :
ce qu'on a changé, et ce qu'on n'a jamais livré.

Il ne voit pas la troisième : CE QUI EXISTE EN LIGNE ET PAS CHEZ NOUS.

Le 22 décembre, ça a coûté trois tours. L'autre conversation avait
ajouté `src/navigateur/carte-reglages.ts` ; ma copie ne l'avait pas, la
comparaison n'a rien dit, et c'est le type-check qui a fini par parler
— « Cannot find module ». C'est le trou des sept fichiers du
17 décembre, pris par l'autre face : là on livrait du vide, ici on
travaille sur un arbre amputé.

Lister l'arbre distant demanderait l'API de GitHub, que le conteneur
n'atteint pas (403). Donc la branche porte sa propre liste, et la
comparaison la télécharge comme n'importe quel fichier.

── CE QUI LA TIENT À JOUR ────────────────────────────────────────────

Le garde-fou, à chaque passage. Une liste qui dort serait pire que pas
de liste : elle dirait « rien ne manque » en se taisant sur le neuf.

  python3 outils/manifeste.py            # vérifie, ne touche à rien
  python3 outils/manifeste.py --ecrire   # régénère

── CE QU'ELLE CONTIENT ───────────────────────────────────────────────

Les mêmes extensions que l'empreinte de parité et que la comparaison,
pour que les trois mesures parlent du même ensemble. Les fichiers
DÉRIVÉS en sont exclus : ils se reconstruisent, et les suivre ferait
mentir la liste à chaque build.
"""

import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
LISTE = RACINE / "data" / "fichiers-du-code.txt"

DOSSIERS = ("src", "js", "css", "outils", "supabase")
EXTENSIONS = (".ts", ".js", ".css", ".py", ".sh", ".mjs", ".sql")

#  LES DÉRIVÉS : reconstruits par `outils/css.sh` et `deno task
#  construire`. Ils existent dans le dépôt, mais les lister ferait
#  dépendre la liste de l'ordre des commandes.
DERIVES = {
    "js/wild-mystery.js",
    "js/annexes.js",
    "js/carnet.js",
    "js/carte.js",
    "js/partenaire.js",
    "js/harnais-sommaire.js",
    "css/wild-mystery.css",
}


def fichiers() -> list[str]:
    trouves = []
    for dossier in DOSSIERS:
        base = RACINE / dossier
        if not base.is_dir():
            continue
        for chemin in base.rglob("*"):
            if not chemin.is_file() or chemin.suffix not in EXTENSIONS:
                continue
            relatif = chemin.relative_to(RACINE).as_posix()
            if relatif in DERIVES:
                continue
            trouves.append(relatif)
    return sorted(trouves)


def main() -> int:
    attendu = "\n".join(fichiers()) + "\n"

    if "--ecrire" in sys.argv:
        LISTE.parent.mkdir(parents=True, exist_ok=True)
        LISTE.write_text(attendu, encoding="utf-8")
        print(f"   liste du code : {len(attendu.splitlines())} fichiers, écrite")
        return 0

    if not LISTE.exists():
        print(f"{LISTE.relative_to(RACINE)} n'existe pas : "
              "python3 outils/manifeste.py --ecrire", file=sys.stderr)
        return 1

    actuel = LISTE.read_text(encoding="utf-8")
    if actuel == attendu:
        print(f"   liste du code : {len(attendu.splitlines())} fichiers, à jour")
        return 0

    #  ON DIT LESQUELS, PAS SEULEMENT « ÇA NE CORRESPOND PAS ». Un
    #  garde-fou qui ne nomme pas ce qu'il a trouvé oblige à le
    #  rechercher à la main, et c'est là qu'on se trompe.
    ancien = set(actuel.splitlines())
    neuf = set(attendu.splitlines())
    for f in sorted(neuf - ancien):
        print(f"   + {f}")
    for f in sorted(ancien - neuf):
        print(f"   - {f}")
    print("data/fichiers-du-code.txt n'est pas à jour : "
          "python3 outils/manifeste.py --ecrire", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
