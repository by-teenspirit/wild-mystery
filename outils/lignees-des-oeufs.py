#!/usr/bin/env python3
"""Toute espèce qu'un œuf peut sortir remonte bien à un stade 1.

── CE QUE CETTE RÈGLE GARDE ──────────────────────────────────────────

« le pokémon qui sort est Nv. 1 et correspond à un pokémon de la zone
dans laquelle il a été trouvé. Si ce pokémon est trouvé dans les zones
sauvages de palier 2 ou 3, on fera éclore son stade 1 d'évolution et pas
sa dernière évolution. » — 18 décembre 2026.

`remonterAuStade1` suit `data/evolutions.json` de proche en proche. Si
une lignée y manque un maillon, la remontée S'ARRÊTE AU MILIEU et l'œuf
fait naître un Pokémon de stade 2 ou 3 au niveau 1. Rien ne crie : la
fonction rend une espèce valide, la base l'enregistre, et c'est le joueur
qui découvre un Léviator niveau 1 dans sa boîte.

── CE QU'ON A TROUVÉ EN LE MESURANT, LE 22 DÉCEMBRE ──────────────────

Sur les 955 espèces du Pokédex de Rhode, UNE SEULE ne remonte pas à un
stade 1 : Rosabyss (368), qui évolue de Coquiperl par ÉCHANGE. Les
évolutions par échange ne sont pas dans la donnée — le forum n'a rien
tranché là-dessus, et `outils/butin.py` le dit déjà des quatre objets
tenus qui les déclenchent.

ELLE EST DANS L'OCÉAN MYSTÉRIEUX, à 5,7 % de jour comme de nuit. J'ai
d'abord écrit qu'elle n'était dans aucune zone : c'était faux, et c'est
ce script-là qui me l'avait fait croire, parce qu'il lisait les mauvaises
clés et ne mesurait rien. Un contrôle vide qui se déclare content est
pire que pas de contrôle — d'où le refus en dessous de cent espèces.

Coquiperl a DEUX branches, Serpang et Rosabyss ; `data/evolutions.json`
n'en porte qu'une.

TRANCHÉ LE 22 DÉCEMBRE : « rosabyss hors des oeufs ». `especeQuiSort`
l'ÉCARTE du tirage, et sa part revient aux autres espèces de la zone.
L'œuf éclôt normalement ; il ne fera simplement jamais naître de
Rosabyss. Refuser l'éclosion aurait bloqué un œuf sur dix-sept dans
cette zone, pour une espèce que le jeu ne tient pas à faire naître.

Cette règle reste donc un COMPTEUR, pas une barrière : elle dit combien
d'espèces sont écartées, et crie si ce nombre change sans qu'on l'ait
décidé.

    python3 outils/lignees-des-oeufs.py
"""

import glob
import json
import pathlib
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent


def main() -> int:
    fiches = json.loads(
        (RACINE / "data" / "especes-fiches.json").read_text(encoding="utf-8")
    )["fiches"]
    fichier = json.loads(
        (RACINE / "data" / "evolutions.json").read_text(encoding="utf-8")
    )
    evolutions = fichier["evolutions"]
    bases = fichier["especeDeLaForme"]

    #  La table inversée, comme l'adaptateur la construit.
    parents: dict[int, int] = {}
    for depuis, liste in evolutions.items():
        for une in liste:
            vers = int(une["vers"])
            #  Un œuf ne donne pas de forme régionale : même règle que
            #  l'adaptateur.
            de = int(depuis)
            if str(vers) not in bases:
                de = bases.get(str(de), de)
            parents.setdefault(vers, de)
    #  Une forme qu'aucune évolution ne donne remonte par son espèce
    #  (29 décembre), comme dans `src/adaptateurs/faune/fichiers.ts`.
    for forme, espece in fichier.get("formesSansParent", {}).items():
        if int(forme) != espece:
            parents.setdefault(int(forme), espece)

    #  Les espèces qu'un œuf peut sortir : celles des tables de zone, et
    #  elles seules. Une espèce du Pokédex absente des zones ne sort
    #  d'aucun œuf sauvage.
    des_zones: set[int] = set()
    for fichier in sorted(glob.glob(str(RACINE / "data" / "faune" / "*.json"))):
        brut = json.loads(pathlib.Path(fichier).read_text(encoding="utf-8"))
        #  La clé est `conditions`, et chaque entrée dit `espece`, pas
        #  `especeId`. Ma première version cherchait `tables` et
        #  `especeId` : elle rendait ZÉRO espèce et passait quand même.
        #  Un contrôle qui ne mesure rien et se déclare content est pire
        #  que pas de contrôle — d'où le refus ci-dessous.
        for entrees in (brut.get("conditions") or {}).values():
            if not isinstance(entrees, list):
                continue
            for e in entrees:
                if isinstance(e, dict) and isinstance(e.get("espece"), int):
                    des_zones.add(e["espece"])

    def remonter(espece: int) -> int:
        """La même borne de dix pas que `remonterAuStade1`."""
        ici = espece
        vus = {ici}
        for _ in range(10):
            avant = parents.get(ici)
            if avant is None or avant in vus:
                break
            vus.add(avant)
            ici = avant
        return ici

    #  ── UN CONTRÔLE QUI NE MESURE RIEN EST UN CONTRÔLE QUI MENT ─────
    #
    #  La première version de ce script lisait les mauvaises clés et
    #  rendait « les 0 espèces des zones remontent à un stade 1 ». Vert,
    #  et parfaitement vide. Le garde-fou dirait « rien à signaler »
    #  jusqu'au jour où un joueur trouve un Léviator niveau 1.
    #
    #  Les dix-sept zones portent chacune des dizaines d'espèces : moins
    #  de cent au total, c'est que la lecture est cassée.
    if len(des_zones) < 100:
        print(
            f"REFUS : seulement {len(des_zones)} espèces lues dans data/faune/ — "
            "la lecture des tables est cassée, pas les lignées",
            file=sys.stderr,
        )
        return 1

    #  ── LE TROU CONNU, NOMMÉ ─────────────────────────────────────────
    #
    #  Rendre le garde-fou rouge pour un trou qu'on vient de documenter
    #  bloquerait le CI sans rien apprendre à personne. On le TOLÈRE PAR
    #  SON NOM, comme la dette de la règle 22 : la règle crie si un
    #  autre apparaît, ET si celui-ci disparaît — une tolérance qui
    #  survit à ce qu'elle tolérait finit par couvrir autre chose.
    TOLERES = {
        368: "Rosabyss — écartée du tirage des œufs le 22 décembre, "
        "Coquiperl a deux branches et la donnée n'en porte qu'une"
    }

    fautes: list[str] = []
    for espece in sorted(des_zones):
        arrivee = remonter(espece)
        fiche = fiches.get(str(arrivee))
        if fiche is None:
            fautes.append(f"{espece} → {arrivee}, qui n'est pas au Pokédex")
            continue
        if fiche.get("stade") != 1:
            fautes.append(f"{espece} → {arrivee}, de stade {fiche.get('stade')}")

    #  Les espèces du Pokédex hors zones qui ne remontent pas : on les
    #  COMPTE sans en faire une faute, parce qu'aucun œuf ne les sort.
    #  Les taire ferait croire qu'il n'y en a pas.
    hors_zones = sum(
        1
        for espece, fiche in fiches.items()
        if int(espece) not in des_zones
        and fiches.get(str(remonter(int(espece))), {}).get("stade") not in (1, None)
    )

    #  Les fautes portent l'espèce de départ en tête : on les relie aux
    #  tolérances par ce numéro-là.
    restantes = [f for f in fautes if int(f.split()[0]) not in TOLERES]
    guéries = sorted(
        e for e in TOLERES if e in des_zones and all(not f.startswith(f"{e} ") for f in fautes)
    )
    absentes = sorted(e for e in TOLERES if e not in des_zones)

    if restantes:
        for f in restantes[:10]:
            print(f"   {f}")
        print(
            f"des espèces de zone n'arrivent pas au stade 1 : {len(restantes)}",
            file=sys.stderr,
        )
        return 1

    if guéries or absentes:
        for e in guéries:
            print(f"   {e} remonte maintenant — à retirer de TOLERES")
        for e in absentes:
            print(f"   {e} n'est plus dans aucune zone — à retirer de TOLERES")
        print(
            "la liste des trous tolérés est en retard sur la donnée",
            file=sys.stderr,
        )
        return 1

    tolerees = sorted(TOLERES)
    print(
        f"   lignées : les {len(des_zones)} espèces des zones remontent à un stade 1"
        + (
            f", sauf {len(tolerees)} écartée(s) du tirage : "
            + " · ".join(f"{e} ({TOLERES[e]})" for e in tolerees)
            if tolerees
            else ""
        )
    )
    if hors_zones:
        print(
            f"   {hors_zones} espèce(s) hors zones ne remontent pas non plus ;"
            " aucun œuf ne les sort"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
