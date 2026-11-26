#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/staff.py
#
#  `data/staff.json` est la SOURCE UNIQUE de l'équipe. Deux choses en
#  sont dérivées :
#
#    · l'annexe « Le staff », par `outils/annexe-staff.py` ;
#    · le seed de la table `staff`, qui dit à la base QUI A LE DROIT
#      de décerner une médaille et de valider un personnage.
#
#  LES DEUX DOIVENT NOMMER LES MÊMES PERSONNES. Une administratrice
#  retirée de l'annexe mais laissée en base garderait ses droits, et
#  personne ne le verrait — c'est exactement le genre de reste qui
#  traîne des années.
#
#  ── LE NUMÉRO DE COMPTE EST LA CLEF, PAS LE PSEUDO ──────────────────
#
#  Un pseudo se change ; `/u4` ne change pas. `data/staff.json` porte
#  le compte sous la forme « /u4 », parce que c'est ce qui a été relevé
#  sur la liste des membres. On en extrait le nombre.
#
#  Usage :
#      python3 outils/staff.py --sql       > supabase/seeds/staff.sql
#      python3 outils/staff.py --verifier  (garde-fou)
# ════════════════════════════════════════════════════════════════════

import json
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
SOURCE = RACINE / "data" / "staff.json"
SEED = RACINE / "supabase" / "seeds" / "staff.sql"


class EquipeIncoherente(Exception):
    """Levée plutôt que d'écrire un fichier dérivé qu'on sait faux."""


def charger() -> list[dict]:
    donnees = json.loads(SOURCE.read_text(encoding="utf-8"))
    equipe = []
    vus: set[int] = set()
    for membre in donnees["staff"]:
        compte = membre.get("personnage", {}).get("compte", "")
        trouve = re.fullmatch(r"/u(\d+)", compte.strip())
        if trouve is None:
            raise EquipeIncoherente(
                f"{membre.get('pseudo', '?')} : compte « {compte} » illisible "
                "— attendu « /u4 »"
            )
        numero = int(trouve.group(1))
        if numero in vus:
            raise EquipeIncoherente(f"le compte /u{numero} apparaît deux fois")
        vus.add(numero)
        if not str(membre.get("pseudo", "")).strip():
            raise EquipeIncoherente(f"/u{numero} : pseudo vide")
        equipe.append({"numero": numero, "pseudo": membre["pseudo"]})
    if not equipe:
        raise EquipeIncoherente(
            "équipe vide — personne ne pourrait plus rien valider"
        )
    return equipe


def guillemets(texte: str) -> str:
    return "'" + texte.replace("'", "''") + "'"


def en_sql(equipe: list[dict]) -> str:
    lignes = [
        "--  DÉRIVÉ DE data/staff.json — NE PAS MODIFIER À LA MAIN.",
        "--  Régénérer avec : python3 outils/staff.py --sql > supabase/seeds/staff.sql",
        "--",
        "--  CE FICHIER DONNE DES DROITS. Une ligne ici, et la personne",
        "--  peut décerner une médaille et valider un personnage. Il se",
        "--  relit donc comme une liste d'accès, pas comme une page de",
        "--  présentation — même si les deux viennent du même fichier.",
        "--",
        "--  `delete` AVANT `insert`, et c'est la différence avec les",
        "--  autres seeds : retirer quelqu'un de data/staff.json doit lui",
        "--  retirer ses droits. Un `on conflict do update` seul laisserait",
        "--  en base une administratrice partie il y a six mois.",
        "",
        "delete from staff where forum_user_id not in ({});".format(
            ", ".join(str(m["numero"]) for m in equipe)
        ),
        "",
        "insert into staff (forum_user_id, pseudo) values",
    ]
    lignes.append(
        ",\n".join(
            "  ({}, {})".format(m["numero"], guillemets(m["pseudo"]))
            for m in equipe
        )
    )
    lignes.append("on conflict (forum_user_id) do update set")
    lignes.append("  pseudo = excluded.pseudo;")
    return "\n".join(lignes) + "\n"


def main() -> int:
    try:
        equipe = charger()
    except EquipeIncoherente as e:
        print(f"data/staff.json : {e}", file=sys.stderr)
        return 1

    if "--sql" in sys.argv:
        print(en_sql(equipe), end="")
    elif "--verifier" in sys.argv:
        if not SEED.exists():
            print(
                f"{SEED} manque — lance "
                f"« python3 outils/staff.py --sql > {SEED} »",
                file=sys.stderr,
            )
            return 1
        if SEED.read_text(encoding="utf-8") != en_sql(equipe):
            print(
                "supabase/seeds/staff.sql ne correspond pas à data/staff.json "
                "— régénère-le",
                file=sys.stderr,
            )
            return 1
        print(
            "   staff : {} administratrice(s), seed à jour ({})".format(
                len(equipe), ", ".join("/u%d" % m["numero"] for m in equipe)
            )
        )
    else:
        print("voir l'en-tête du fichier", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
