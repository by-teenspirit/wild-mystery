#!/usr/bin/env python3
"""Recopie `data/evolutions.json` dans la migration qui le met en base.

POURQUOI UNE COPIE EN BASE (0189, puis 0193, 0198 et 0200)
──────────────────────────────────
« on doit pouvoir gérer les évolutions seul dans le carnet de bord » —
27 décembre 2026. Le carnet appelle la base avec la session du joueur ;
c'est donc la BASE qui doit dire si cette évolution est permise, sinon
n'importe qui ferait évoluer n'importe quoi en tapant l'appel à la main.
La base n'a pas `data/` : on lui en donne la table.

LE FICHIER RESTE LA VÉRITÉ. Cet outil écrit les lignes entre les deux
marqueurs de la migration, et `src/contrat/evolutions.supabase.test.ts`
compare la table et le fichier : un fichier refait sans relancer l'outil
rougit le CI.

Usage :  python3 outils/evolutions-sql.py            (réécrit la migration)
         python3 outils/evolutions-sql.py --verifier (rend 1 si elle est en retard)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
FICHIER = RACINE / "data" / "evolutions.json"
MIGRATION = next((RACINE / "supabase" / "migrations").glob("*_les_formes.sql"))
DEBUT = "--  ▼▼▼ LIGNES ÉCRITES PAR outils/evolutions-sql.py ▼▼▼"
FIN = "--  ▲▲▲ FIN DES LIGNES ÉCRITES ▲▲▲"


def texte(v: str | None) -> str:
    return "null" if v is None else "'" + v.replace("'", "''") + "'"


def nombre(v: int | None) -> str:
    return "null" if v is None else str(int(v))


def lignes() -> list[str]:
    d = json.loads(FICHIER.read_text(encoding="utf-8"))
    sortie = []
    for de, liste in sorted(d["evolutions"].items(), key=lambda kv: int(kv[0])):
        for e in liste:
            sortie.append(
                f"  ({int(de)}, {int(e['vers'])}, {texte(e['par'])}, {nombre(e.get('niveau'))}, "
                f"{nombre(e.get('objetId'))}, {texte(e.get('attaque'))}, "
                f"{texte(e.get('attaqueDeType'))}, {texte(e.get('moment'))}, "
                f"{texte(e.get('sexe'))}, {nombre(e.get('avecEspece'))}, {texte(e.get('avecType'))}, "
                f"{texte(e.get('forme'))}, {texte(e.get('nature'))})"
            )
    return sortie


def bloc() -> str:
    corps = ",\n".join(lignes())
    return (
        f"{DEBUT}\n"
        "insert into evolution_possible\n"
        "  (de_espece, vers_espece, par, niveau, objet_id, attaque, attaque_de_type, moment,\n"
        "   sexe, avec_espece, avec_type, forme, nature)\n"
        f"values\n{corps}\n"
        "on conflict do nothing;\n"
        f"{FIN}"
    )


def main() -> int:
    actuel = MIGRATION.read_text(encoding="utf-8")
    debut = actuel.index(DEBUT)
    fin = actuel.index(FIN, debut) + len(FIN)
    neuf = actuel[:debut] + bloc() + actuel[fin:]
    if "--verifier" in sys.argv:
        if neuf != actuel:
            print(f"{MIGRATION.name} est en retard sur data/evolutions.json : relance l'outil.")
            return 1
        print(f"{MIGRATION.name} suit data/evolutions.json ({len(lignes())} chemins).")
        return 0
    MIGRATION.write_text(neuf, encoding="utf-8")
    print(f"{MIGRATION.name} : {len(lignes())} chemins écrits.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
