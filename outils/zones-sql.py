#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/zones-sql.py
#
#  `data/zones.json` est la SOURCE UNIQUE des dix-sept zones sauvages.
#  Ce script en dérive `supabase/seeds/zones.sql`, qui remplit la table
#  `zone`.
#
#  ── POURQUOI CE FICHIER N'EXISTAIT PAS, ET CE QUE ÇA A COÛTÉ ────────
#
#  La table `zone` n'était semée par rien. Ni par une migration, ni par
#  un seed : `semer.sh` couvre les objets, les espèces, les fossiles,
#  les capacités et les CT, et personne n'avait remarqué le trou.
#
#  Elle est pourtant pointée par deux clés étrangères — `registre.
#  zone_id` et `fouille.zone_id`. Une table vide ne se voit donc qu'au
#  moment où un joueur fouille, et le 11 décembre elle s'est vue ainsi :
#
#      message 15803 : fouille inscrite au registre mais pas mise en
#      file, donc rien ne sera posté
#      Key (zone_id)=(32) is not present in table "zone"
#
#  Le relais lisait le bon message, dans le bon forum, reconnaissait la
#  bonne action, et butait sur une table que personne n'avait remplie.
#
#  ── CE QUI SE DÉRIVE, ET CE QUI SE DEVINE ───────────────────────────
#
#  `id`, `nom` et `palier` sont dans le JSON tels quels. `ordre` est la
#  place dans le fichier, qui est l'ordre d'affichage de la carte.
#
#  `niveau_min` et `niveau_max` se lisent dans la phrase que le JSON
#  porte pour les joueurs — « Niveaux 1 à 20 », « Niveaux 35 et plus ».
#  C'EST DÉLIBÉRÉ : deux champs de plus dans le JSON pourraient diverger
#  de la phrase affichée, et un joueur à qui l'annexe promet 1 à 20
#  pendant que la base en pense autre chose n'a aucun moyen de le
#  savoir. Une phrase illisible arrête ce script au lieu de produire un
#  seed faux.
#
#  Usage :
#      python3 outils/zones-sql.py            — écrit le seed
#      python3 outils/zones-sql.py --verifier — vérifie qu'il est à jour
# ════════════════════════════════════════════════════════════════════

import json
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
SOURCE = R / "data" / "zones.json"
SORTIE = R / "supabase" / "seeds" / "zones.sql"

#  LE PLAFOND DES NIVEAUX. « 35 et plus » n'a pas de fin dans la phrase,
#  et la colonne ne peut pas être vide. 100 est le plafond de la série.
PLAFOND = 100

INTERVALLE = re.compile(r"Niveaux?\s+(\d+)\s+à\s+(\d+)", re.I)
DEPUIS = re.compile(r"Niveaux?\s+(\d+)\s+et\s+plus", re.I)


def niveaux(phrase: str, nom: str) -> tuple[int, int]:
    """Les deux bornes, lues dans la phrase destinée aux joueurs."""
    m = INTERVALLE.search(phrase)
    if m:
        return int(m.group(1)), int(m.group(2))
    m = DEPUIS.search(phrase)
    if m:
        return int(m.group(1)), PLAFOND
    raise SystemExit(
        f"zones-sql.py : « {phrase} » (zone {nom}) ne dit pas ses niveaux.\n"
        f"   Deux formes sont lues : « Niveaux 1 à 20 » et « Niveaux 35 et plus ».\n"
        f"   Plutôt que de deviner, ce script s'arrête : un seed faux donnerait\n"
        f"   des rencontres hors niveau que personne ne pourrait expliquer."
    )


def apostrophe(texte: str) -> str:
    return texte.replace("'", "''")


def engendrer() -> str:
    zones = json.loads(SOURCE.read_text(encoding="utf-8"))["zones"]
    lignes = []
    for ordre, z in enumerate(zones, start=1):
        bas, haut = niveaux(z["niveau"], z["nom"])
        lignes.append(
            f"  ({z['forumId']}, '{apostrophe(z['nom'])}', {z['palier']}, "
            f"{bas}, {haut}, {ordre})"
        )

    return (
        "--  ════════════════════════════════════════════════════════════\n"
        "--   supabase/seeds/zones.sql\n"
        "--\n"
        "--   DÉRIVÉ de data/zones.json par outils/zones-sql.py.\n"
        "--   Ne pas modifier à la main : la prochaine exécution l'écrase.\n"
        "--\n"
        "--   `registre.zone_id` et `fouille.zone_id` pointent ici. Une\n"
        "--   table vide rend toute fouille impossible, et l'erreur ne se\n"
        "--   voit qu'au moment où un joueur en lance une.\n"
        "--\n"
        "--   Se rejoue : `on conflict` met à jour plutôt que de refuser,\n"
        "--   pour qu'un changement de nom ou de niveaux arrive en base\n"
        "--   sans qu'on ait à effacer la table — ce que les clés\n"
        "--   étrangères interdiraient de toute façon.\n"
        "--  ════════════════════════════════════════════════════════════\n"
        "\n"
        "insert into zone (id, nom, palier, niveau_min, niveau_max, ordre) values\n"
        + ",\n".join(lignes)
        + "\n"
        "on conflict (id) do update set\n"
        "  nom        = excluded.nom,\n"
        "  palier     = excluded.palier,\n"
        "  niveau_min = excluded.niveau_min,\n"
        "  niveau_max = excluded.niveau_max,\n"
        "  ordre      = excluded.ordre;\n"
    )


def main() -> int:
    voulu = engendrer()
    if "--verifier" in sys.argv:
        if not SORTIE.exists():
            print("zones-sql.py : supabase/seeds/zones.sql manque.")
            return 1
        if SORTIE.read_text(encoding="utf-8") != voulu:
            print(
                "zones-sql.py : supabase/seeds/zones.sql ne correspond plus à\n"
                "   data/zones.json — relance « python3 outils/zones-sql.py »."
            )
            return 1
        combien = voulu.count("\n  (")
        print(f"   {combien} zones, et le seed correspond au JSON")
        return 0

    SORTIE.write_text(voulu, encoding="utf-8")
    combien = voulu.count("\n  (")
    print(f"   supabase/seeds/zones.sql — {combien} zones")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
