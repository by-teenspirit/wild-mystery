#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/fossiles.py
#
#  `data/fossiles.json` est la SOURCE UNIQUE des fossiles. Trois choses
#  en sont dérivées, et aucune ne se tient à jour toute seule :
#
#    · les 22 lignes de `objet` — onze fossiles et leurs onze morceaux ;
#    · `fossile_espece`, que `rendre_fossile` relit pour savoir quelle
#      espèce ressusciter ;
#    · `fossile_morceau`, que le déclencheur d'assemblage relit pour
#      savoir combien de morceaux font quel fossile ;
#    · `fossile_paire`, depuis le 7 décembre : les quatre fossiles de
#      Galar ne rendent rien seuls, et c'est la PAIRE qui dit l'espèce.
#
#  POURQUOI UN SEED ET PAS LA MIGRATION. Une migration se joue une
#  fois ; ce fichier se rejoue à chaque déploiement. C'est exactement ce
#  qui s'est passé le 7 décembre : Callista a tranché la règle des quatre
#  fossiles de Galar, on a ajouté quatre lignes au JSON et quatre paires,
#  on a régénéré — et la seule migration qu'il a fallu écrire est celle
#  qui CRÉE la table `fossile_paire`, pas celle qui la remplit.
#
#  Même raison d'être que `outils/objets.py` et le garde-fou n° 11.
#
#  Usage :
#      python3 outils/fossiles.py --sql       > supabase/seeds/fossiles.sql
#      python3 outils/fossiles.py --verifier  (garde-fou)
# ════════════════════════════════════════════════════════════════════

import json
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
TABLE = RACINE / "data" / "fossiles.json"
CATALOGUE = RACINE / "data" / "objets.json"
MIGRATIONS = RACINE / "supabase" / "migrations"
SEED = RACINE / "supabase" / "seeds" / "fossiles.sql"
FAUNE = RACINE / "data" / "especes.json"

#  La famille de la table `objet`. `0010` la décrit : « se trouvent, ne
#  se vendent pas ».
FAMILLE = "fossile"


class TableIncoherente(Exception):
    """Levée plutôt que d'écrire un fichier dérivé qu'on sait faux."""


#  LA LECTURE DE LA CONTRAINTE N'EST PAS RECOPIÉE, ELLE EST IMPORTÉE.
#  `objets.py` sait déjà lire la dernière « famille in (…) » des
#  migrations, et cette lecture a déjà coûté une soirée le 5 octobre.
#  En refaire une deuxième version ici, c'est se donner deux chances de
#  diverger de la base.
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from objets import familles_du_schema  # noqa: E402


def identifiants_du_catalogue() -> set[int]:
    """Les identifiants que la boutique occupe déjà.

    DEUX SOURCES ÉCRIVENT DANS `objet` : le catalogue et ce fichier. Un
    identifiant partagé, c'est une Poké Ball qui devient un fossile au
    prochain déploiement — et un sac qui change de contenu sans que
    personne ait rien demandé. On refuse donc de générer le seed si les
    plages se touchent.
    """
    donnees = json.loads(CATALOGUE.read_text(encoding="utf-8"))
    return {o["id"] for o in donnees["objets"]}


def especes_de_la_faune() -> dict[int, str]:
    """La faune du forum, pour vérifier que l'espèce ressuscitée existe.

    Un fossile qui rend une espèce absente de `espece` lèverait une
    violation de clé étrangère au déploiement — APRÈS avoir inséré les
    objets, donc à moitié. On le dit ici, avant d'écrire quoi que ce
    soit.

    `data/especes.json` est un index `{ "1": "Bulbizarre", … }` : les
    clés sont des chaînes, c'est du JSON.
    """
    if not FAUNE.exists():
        return {}
    index = json.loads(FAUNE.read_text(encoding="utf-8")).get("especes", {})
    return {int(k): v for k, v in index.items() if str(k).lstrip("-").isdigit()}


def charger() -> dict:
    donnees = json.loads(TABLE.read_text(encoding="utf-8"))
    fossiles = donnees["fossiles"]

    du_schema = familles_du_schema()
    if FAMILLE not in du_schema:
        raise TableIncoherente(
            f"la base refuse la famille « {FAMILLE} » — elle accepte "
            + ", ".join(sorted(du_schema))
        )

    pris = identifiants_du_catalogue()
    faune = especes_de_la_faune()

    vus_id: dict[int, str] = {}
    vus_slug: dict[str, int] = {}
    vus_clef: set[str] = set()
    vus_espece: dict[int, str] = {}
    moities: dict[str, str] = {}
    for f in fossiles:
        nom = f["objet"]
        if f["clef"] in vus_clef:
            raise TableIncoherente(f"clef « {f['clef']} » en double")
        vus_clef.add(f["clef"])
        #  Les deux identifiants d'une même ligne, et ceux de toutes les
        #  autres, et ceux du catalogue.
        for champ in ("id", "morceauId"):
            i = f[champ]
            if not isinstance(i, int) or i <= 0:
                raise TableIncoherente(f"{nom} : {champ} absurde ({i})")
            if i in vus_id:
                raise TableIncoherente(f"id {i} en double ({vus_id[i]} et {nom})")
            if i in pris:
                raise TableIncoherente(
                    f"{nom} : l'id {i} est déjà celui d'un objet du catalogue "
                    "(data/objets.json) — les plages ne doivent pas se croiser"
                )
            vus_id[i] = nom
        if f["slug"] in vus_slug:
            raise TableIncoherente(f"slug « {f['slug']} » en double")
        vus_slug[f["slug"]] = f["id"]
        #  UNE ESPÈCE NULLE EST UNE MOITIÉ, pas un oubli. Depuis le
        #  7 décembre, quatre fossiles ne rendent rien tout seuls : ils
        #  se combinent. Ils portent donc `especeId: null` ET une
        #  `moitie`, et l'un sans l'autre est une faute.
        if f["especeId"] is None:
            if f.get("moitie") not in ("haut", "bas"):
                raise TableIncoherente(
                    f"{nom} : sans espèce, il lui faut une moitié « haut » ou « bas »"
                )
            moities[f["clef"]] = f["moitie"]
            continue
        if f.get("moitie") is not None:
            raise TableIncoherente(
                f"{nom} : il rend {f['espece']} tout seul, il n'a pas de moitié"
            )
        #  UNE ESPÈCE, UN FOSSILE : c'est la règle du 7 octobre. Deux
        #  fossiles pour une espèce rendraient le tirage ambigu, et le
        #  Pokédex mentirait sur comment on l'a obtenue.
        if f["especeId"] in vus_espece:
            raise TableIncoherente(
                f"l'espèce {f['espece']} est rendue par deux fossiles "
                f"({vus_espece[f['especeId']]} et {nom})"
            )
        vus_espece[f["especeId"]] = nom
        if faune and f["especeId"] not in faune:
            raise TableIncoherente(
                f"{nom} : l'espèce {f['especeId']} ({f['espece']}) n'est pas dans la faune"
            )

    #  ── LES PAIRES, POSÉES LE 7 DÉCEMBRE ─────────────────────────
    #
    #  « Certains fonctionnent à 2 pour faire arriver un pokémon
    #  différent », et les quatre combinaisons données une à une.
    #
    #  UN HAUT ET UN BAS, JAMAIS DEUX DU MÊME CÔTÉ : c'est la règle des
    #  jeux, et c'est elle qui explique qu'il y ait quatre combinaisons
    #  et non six. Une paire haut+haut passerait ici sans rien dire si
    #  on ne la refusait pas — et le joueur découvrirait à l'écran que
    #  son Oiseau et son Poisson ne donnent rien.
    vues: set[tuple[str, str]] = set()
    for paire in donnees.get("paires", []):
        haut, bas = paire["haut"], paire["bas"]
        for cote, clef in (("haut", haut), ("bas", bas)):
            if clef not in moities:
                raise TableIncoherente(
                    f"paire {haut}+{bas} : « {clef} » n'est pas un fossile à moitié"
                )
            if moities[clef] != cote:
                raise TableIncoherente(
                    f"paire {haut}+{bas} : « {clef} » est une moitié "
                    f"« {moities[clef]} », pas « {cote} »"
                )
        if (haut, bas) in vues:
            raise TableIncoherente(f"la paire {haut}+{bas} est écrite deux fois")
        vues.add((haut, bas))
        if paire["especeId"] in vus_espece:
            raise TableIncoherente(
                f"l'espèce {paire['espece']} est rendue deux fois "
                f"({vus_espece[paire['especeId']]} et la paire {haut}+{bas})"
            )
        vus_espece[paire["especeId"]] = f"la paire {haut}+{bas}"
        if faune and paire["especeId"] not in faune:
            raise TableIncoherente(
                f"paire {haut}+{bas} : l'espèce {paire['especeId']} "
                f"({paire['espece']}) n'est pas dans la faune"
            )
    #  UNE MOITIÉ SANS PAIRE EST UN FOSSILE QU'ON NE PEUT PAS RÉVEILLER.
    #  La planche l'afficherait, le joueur le chercherait, et il ne
    #  servirait à rien.
    appariees = {c for p in donnees.get("paires", []) for c in (p["haut"], p["bas"])}
    orphelines = sorted(set(moities) - appariees)
    if orphelines:
        raise TableIncoherente(
            "ces moitiés n'entrent dans aucune paire : " + ", ".join(orphelines)
        )

    par = donnees["morceauxParFossile"]
    if not isinstance(par, int) or par < 2:
        raise TableIncoherente(
            f"morceauxParFossile vaut {par} : en dessous de deux, il n'y a pas de morceaux"
        )
    return donnees


def guillemets(texte: str) -> str:
    return "'" + texte.replace("'", "''") + "'"


def en_sql(donnees: dict) -> str:
    fossiles = donnees["fossiles"]
    par = donnees["morceauxParFossile"]
    lignes = [
        "--  DÉRIVÉ DE data/fossiles.json — NE PAS MODIFIER À LA MAIN.",
        "--  Régénérer avec : python3 outils/fossiles.py --sql > supabase/seeds/fossiles.sql",
        "--",
        "--  Trois tables d'un seul fichier : les objets, l'espèce que",
        "--  chaque fossile rend, et le nombre de morceaux qui en font un.",
        "--",
        "--  `overriding system value` : `objet.id` est",
        "--  `generated always as identity`. Même raison que le seed du",
        "--  catalogue — ces identifiants sont écrits dans des lignes de",
        "--  registre et dans des sacs, c'est la base qui s'adapte.",
        "--",
        "--  Les fossiles ne se vendent pas : `prix` est nul et",
        "--  `en_vente` faux. La boutique les ignore donc d'elle-même,",
        "--  sans qu'on ait à lui apprendre ce qu'est un fossile.",
        "",
        "insert into objet (id, slug, nom, famille, prix, en_vente)",
        "overriding system value values",
    ]
    corps = []
    for f in fossiles:
        corps.append(
            "  ({}, {}, {}, {}, null, false)".format(
                f["id"], guillemets(f["slug"]), guillemets(f["objet"]), guillemets(FAMILLE)
            )
        )
    for f in fossiles:
        corps.append(
            "  ({}, {}, {}, {}, null, false)".format(
                f["morceauId"],
                guillemets("morceau-" + f["slug"]),
                #  « Morceau de » + le nom tel quel, majuscules comprises :
                #  ce sont des noms propres d'objets dans les jeux, et
                #  « morceau de nautile » se lirait comme un coquillage
                #  ramassé sur la plage.
                guillemets("Morceau de " + f["objet"]),
                guillemets(FAMILLE),
            )
        )
    lignes.append(",\n".join(corps))
    lignes += [
        "on conflict (id) do update set",
        "  slug = excluded.slug,",
        "  nom = excluded.nom,",
        "  famille = excluded.famille,",
        "  prix = excluded.prix,",
        "  en_vente = excluded.en_vente;",
        "",
        "--  UNE ESPÈCE, UN FOSSILE (règle du 7 octobre). La table reste",
        "--  (objet, espèce) et non (objet, espèce, probabilité) : le jour",
        "--  où un fossile rendra deux espèces, c'est ici que la",
        "--  probabilité s'ajoutera, et `rendre_fossile` avec.",
        "insert into fossile_espece (objet_id, espece_id) values",
    ]
    #  LA VIRGULE AVANT LE COMMENTAIRE, jamais après : `-- …,` met la
    #  virgule DANS le commentaire, et le SQL ne compile plus. Mesuré en
    #  l'écrivant dans le mauvais sens.
    #  LES MOITIÉS NE SONT PAS ICI. Un Fossile Oiseau ne rend rien seul :
    #  l'inscrire dans `fossile_espece` avec une espèce quelconque
    #  ferait du bruit dans la table que `rendre_fossile` interroge en
    #  premier, et le joueur réveillerait la moitié d'un Galvagon.
    seuls = [f for f in fossiles if f["especeId"] is not None]
    valeurs = ["  ({}, {})".format(f["id"], f["especeId"]) for f in seuls]
    lignes.append(
        "\n".join(
            v + ("," if i + 1 < len(valeurs) else "")
            + "  -- {} → {}".format(seuls[i]["objet"], seuls[i]["espece"])
            for i, v in enumerate(valeurs)
        )
    )
    lignes += [
        "on conflict (objet_id, espece_id) do nothing;",
        "",
        "--  CE QU'UN MORCEAU DEVIENT, et combien il en faut. Le",
        "--  déclencheur de la migration 0016 ne lit que ça : changer le",
        "--  nombre ici le change partout.",
        "insert into fossile_morceau (morceau_id, fossile_id, morceaux_requis) values",
    ]
    lignes.append(
        ",\n".join(
            "  ({}, {}, {})".format(f["morceauId"], f["id"], par) for f in fossiles
        )
    )
    lignes += [
        "on conflict (morceau_id) do update set",
        "  fossile_id = excluded.fossile_id,",
        "  morceaux_requis = excluded.morceaux_requis;",
    ]

    #  ── CE QUE DEUX FOSSILES DONNENT ──────────────────────────────
    paires = donnees.get("paires", [])
    if paires:
        par_clef = {f["clef"]: f for f in fossiles}
        lignes += [
            "",
            "--  LES QUATRE PAIRES DE GALAR (7 décembre 2026). Chacune",
            "--  consomme DEUX fossiles entiers, un haut et un bas, et",
            "--  rend une espèce qu'aucun des deux ne rend seul.",
            "--",
            "--  L'ORDRE DES COLONNES EST UNE CONTRAINTE, pas une",
            "--  convention : `haut_id` est toujours l'Oiseau ou le",
            "--  Poisson. `rendre_fossile` range donc ses deux objets",
            "--  avant de chercher, sinon la moitié des réveils ne",
            "--  trouveraient rien selon l'ordre où le joueur a cliqué.",
            "insert into fossile_paire (haut_id, bas_id, espece_id) values",
        ]
        v = [
            "  ({}, {}, {})".format(
                par_clef[p["haut"]]["id"], par_clef[p["bas"]]["id"], p["especeId"]
            )
            for p in paires
        ]
        lignes.append(
            "\n".join(
                x + ("," if i + 1 < len(v) else "")
                + "  -- {} + {} → {}".format(
                    par_clef[paires[i]["haut"]]["objet"],
                    par_clef[paires[i]["bas"]]["objet"],
                    paires[i]["espece"],
                )
                for i, x in enumerate(v)
            )
        )
        lignes.append("on conflict (haut_id, bas_id) do update set")
        lignes.append("  espece_id = excluded.espece_id;")

    return "\n".join(lignes) + "\n"


def main() -> int:
    try:
        donnees = charger()
    except TableIncoherente as e:
        print(f"data/fossiles.json : {e}", file=sys.stderr)
        return 1

    if "--sql" in sys.argv:
        print(en_sql(donnees), end="")
    elif "--verifier" in sys.argv:
        if not SEED.exists():
            print(
                f"{SEED} manque — lance « python3 outils/fossiles.py --sql > {SEED} »",
                file=sys.stderr,
            )
            return 1
        if SEED.read_text(encoding="utf-8") != en_sql(donnees):
            print(
                "supabase/seeds/fossiles.sql ne correspond pas à data/fossiles.json — "
                "régénère-le",
                file=sys.stderr,
            )
            return 1
        n = len(donnees["fossiles"])
        seuls = sum(1 for f in donnees["fossiles"] if f["especeId"] is not None)
        paires = len(donnees.get("paires", []))
        print(
            f"   fossiles : {n} fossiles et {n} morceaux, {seuls} qui rendent "
            f"seuls et {n - seuls} moitiés en {paires} paires, seed à jour"
        )
    else:
        print("voir l'en-tête du fichier", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
