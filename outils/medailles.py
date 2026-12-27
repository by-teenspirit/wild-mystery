#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/medailles.py
#
#  `data/medailles.json` est la SOURCE UNIQUE des cent dix
#  médailles. Deux choses en sont dérivées :
#
#    · le seed SQL de la table `medaille`, que `decerner()` relit pour
#      savoir ce qu'elle verse — c'est lui qui fait foi au moment de
#      créditer ;
#    · l'annexe du forum, que les joueurs lisent.
#
#  LES DEUX DOIVENT DIRE LA MÊME RÉCOMPENSE. Sinon l'annexe promet
#  200 pokédollars et la base en verse 150, et c'est une soirée perdue
#  à chercher qui a menti. Même raison d'être que `outils/objets.py`.
#
#  ── CE QUE LE VÉRIFICATEUR ATTRAPE VRAIMENT ─────────────────────────
#
#  Le piège qui coûte cher n'est pas un chiffre faux, c'est un OBJET
#  QUI N'EXISTE PAS. `decerner()` lève `OBJET_INCONNU` et annule tout :
#  la médaille ne tombe pas, et ça se découvre en production, sur le
#  dos d'un joueur. Ici, ça se découvre avant le commit.
#
#  Usage :
#      python3 outils/medailles.py --sql       > supabase/seeds/medailles.sql
#      python3 outils/medailles.py --verifier  (garde-fou)
# ════════════════════════════════════════════════════════════════════

import json
import pathlib
import sys
from collections import Counter

RACINE = pathlib.Path(__file__).resolve().parent.parent
MEDAILLES = RACINE / "data" / "medailles.json"
OBJETS = RACINE / "data" / "objets.json"
SEED = RACINE / "supabase" / "seeds" / "medailles.sql"

#  Les six catégories, et ce que chacune compte. Un
#  compte qui bouge ici veut dire qu'une médaille a bougé : on demande
#  à Callista avant de changer ce nombre.
ATTENDU = {"capture": 41, "progression": 28, "rp": 12, "forum": 10, "entraide": 15, "speciale": 4}


class CatalogueIncoherent(Exception):
    """Levée plutôt que d'écrire un fichier dérivé qu'on sait faux."""


def slugs_des_objets() -> set[str]:
    d = json.loads(OBJETS.read_text(encoding="utf-8"))
    return {o["slug"] for o in d["objets"]} | {
        o["slug"] for o in d.get("horsBoutique", [])
    }


def charger() -> list[dict]:
    donnees = json.loads(MEDAILLES.read_text(encoding="utf-8"))
    medailles = donnees["medailles"]
    categories = {c["clef"] for c in donnees["categories"]}
    connus = slugs_des_objets()

    compte = Counter(m["categorie"] for m in medailles)
    if compte != Counter(ATTENDU):
        raise CatalogueIncoherent(
            "le compte par catégorie ne colle plus à t1012 : "
            f"{dict(sorted(compte.items()))} au lieu de {ATTENDU}"
        )

    #  LES SÉRIES : chaque médaille en nomme au plus une, et le rang va
    #  avec. Une médaille rangée dans une série qui n'existe pas ne
    #  s'afficherait nulle part — ni dans sa série, ni seule.
    series = {s["clef"]: s["combien"] for s in donnees.get("series", [])}
    comptes: dict[str, set[int]] = {c: set() for c in series}
    for m in medailles:
        clef = m.get("serie")
        if clef is None:
            if m.get("rangDansLaSerie") is not None:
                raise CatalogueIncoherent(f"{m['nom']} : un rang sans série")
            continue
        if clef not in series:
            raise CatalogueIncoherent(f"{m['nom']} : série « {clef} » inconnue")
        rang = m.get("rangDansLaSerie")
        if not isinstance(rang, int) or rang < 1:
            raise CatalogueIncoherent(f"{m['nom']} : rang absurde dans « {clef} »")
        if rang in comptes[clef]:
            raise CatalogueIncoherent(f"série « {clef} » : deux fois le rang {rang}")
        comptes[clef].add(rang)
    for clef, combien in series.items():
        if comptes[clef] != set(range(1, combien + 1)):
            raise CatalogueIncoherent(
                f"série « {clef} » : les rangs ne vont pas de 1 à {combien}"
            )

    vus: set[str] = set()
    for m in medailles:
        if m["slug"] in vus:
            raise CatalogueIncoherent(f"slug « {m['slug']} » en double")
        vus.add(m["slug"])
        if m["categorie"] not in categories:
            raise CatalogueIncoherent(
                f"{m['nom']} : catégorie « {m['categorie']} » non déclarée"
            )
        #  Le fichier dit `condition`, la table dit `exigence` :
        #  « condition » est un mot réservé de PL/pgSQL (0072).
        if not m["condition"].strip():
            raise CatalogueIncoherent(f"{m['nom']} : condition vide")
        if not isinstance(m["pokedollars"], int) or not (
            0 <= m["pokedollars"] <= 10_000_000
        ):
            raise CatalogueIncoherent(
                f"{m['nom']} : pokédollars hors bornes ({m['pokedollars']})"
            )
        #  LA MESURE ET LE SEUIL VONT ENSEMBLE. Une mesure sans seuil
        #  ne se compare à rien, et un seuil sans mesure ne compte rien
        #  — dans les deux cas la relève passerait sans rien décerner,
        #  en silence.
        if (m["mesure"] is None) != (m["seuil"] is None):
            raise CatalogueIncoherent(
                f"{m['nom']} : mesure et seuil doivent être posés ensemble"
            )
        for o in m["objets"]:
            if o["slug"] not in connus:
                raise CatalogueIncoherent(
                    f"{m['nom']} : objet « {o['slug']} » absent de data/objets.json "
                    "— decerner() lèverait OBJET_INCONNU et annulerait tout"
                )
            if not isinstance(o["quantite"], int) or o["quantite"] < 1:
                raise CatalogueIncoherent(
                    f"{m['nom']} : quantité absurde pour « {o['slug']} »"
                )
    return medailles


def guillemets(texte: str) -> str:
    return "'" + texte.replace("'", "''") + "'"


def en_sql(medailles: list[dict]) -> str:
    lignes = [
        "--  DÉRIVÉ DE data/medailles.json — NE PAS MODIFIER À LA MAIN.",
        "--  Régénérer avec :",
        "--    python3 outils/medailles.py --sql > supabase/seeds/medailles.sql",
        "--",
        "--  `on conflict do update` et pas `insert` seul : ce fichier se",
        "--  rejoue à chaque déploiement, et un texte corrigé doit",
        "--  s'appliquer sans vider la table — `medaille_obtenue`",
        "--  référence ces lignes.",
        "--",
        "--  `rang` est l'ordre du sujet t1012. C'est lui qui ordonne",
        "--  l'annexe et le carnet : deux écrans qui listeraient les",
        "--  médailles dans deux ordres différents se liraient comme deux",
        "--  jeux.",
        "",
        "insert into medaille"
        " (slug, nom, categorie, exigence, recompense, pokedollars, objets,"
        " mesure, seuil, rang)",
        "values",
    ]
    corps = [
        "  ({}, {}, {}, {}, {}, {}, {}::jsonb, {}, {}, {})".format(
            guillemets(m["slug"]),
            guillemets(m["nom"]),
            guillemets(m["categorie"]),
            guillemets(m["condition"]),
            guillemets(m["recompense"]),
            m["pokedollars"],
            guillemets(json.dumps(m["objets"], ensure_ascii=False)),
            "null" if m["mesure"] is None else guillemets(m["mesure"]),
            "null" if m["seuil"] is None else m["seuil"],
            rang,
        )
        for rang, m in enumerate(medailles, start=1)
    ]
    lignes.append(",\n".join(corps))
    lignes.append("on conflict (slug) do update set")
    lignes.append("  nom = excluded.nom,")
    lignes.append("  categorie = excluded.categorie,")
    lignes.append("  exigence = excluded.exigence,")
    lignes.append("  recompense = excluded.recompense,")
    lignes.append("  pokedollars = excluded.pokedollars,")
    lignes.append("  objets = excluded.objets,")
    lignes.append("  mesure = excluded.mesure,")
    lignes.append("  seuil = excluded.seuil,")
    lignes.append("  rang = excluded.rang;")
    return "\n".join(lignes) + "\n"


def main() -> int:
    try:
        medailles = charger()
    except CatalogueIncoherent as e:
        print(f"data/medailles.json : {e}", file=sys.stderr)
        return 1

    if "--sql" in sys.argv:
        print(en_sql(medailles), end="")
    elif "--verifier" in sys.argv:
        if not SEED.exists():
            print(
                f"{SEED} manque — lance "
                f"« python3 outils/medailles.py --sql > {SEED} »",
                file=sys.stderr,
            )
            return 1
        if SEED.read_text(encoding="utf-8") != en_sql(medailles):
            print(
                "supabase/seeds/medailles.sql ne correspond pas à "
                "data/medailles.json — régénère-le",
                file=sys.stderr,
            )
            return 1
        auto = sum(1 for m in medailles if m["mesure"])
        print(
            f"   médailles : {len(medailles)}, dont {auto} que la relève "
            f"sait compter et {len(medailles) - auto} au staff"
        )
    else:
        print("voir l'en-tête du fichier", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
