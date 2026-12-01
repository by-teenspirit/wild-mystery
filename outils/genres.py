#!/usr/bin/env python3
"""Fabrique `data/genres.json` : le taux de genre de chaque espèce.

POURQUOI CE FICHIER EXISTE
───────────────────────────
« Dans l'infobulle générale des pokémons, notamment quand tu affiches une
rencontre : il faut afficher aussi le talent du pokémon, son sexe » —
1er décembre.

Le talent était dérivable : `data/talents.json` existe depuis le
23 novembre. Le sexe ne l'était pas. Relevé ce jour-là dans le dépôt :
`pokemon.sexe` existe en base depuis la 0001 (`m` / `f` / `inconnu`), et
RIEN NE L'ÉCRIT JAMAIS — la capture lit `charge->>'sexe'`, et aucune
fonction ne pose cette clé. Tous les Pokémon capturés ont donc un sexe
nul, et l'infobulle n'avait rien à montrer.

Tirer un sexe à pile ou face aurait été faux pour un bon nombre
d'espèces, et visiblement faux : Métamorph et Magnéti n'en ont pas,
Nidoran♀ est toujours femelle, Rondoudou l'est trois fois sur quatre.
Il fallait la donnée.

CE QUE DIT `gender_rate`
────────────────────────
Même source que les talents et les évolutions : les tables de PokéAPI.
`pokemon_species.csv` porte `gender_rate`, et il se lit EN HUITIÈMES DE
CHANCE D'ÊTRE FEMELLE :

    -1  pas de sexe        (Métamorph, Magnéti, les légendaires…)
     0  toujours mâle      (Tauros, Nidoran♂…)
     1  une chance sur 8   (Bulbizarre et le gros des espèces : 1/8 F)
     2  deux chances sur 8 (Rondoudou, Évoli : 1/4 F)
     4  moitié-moitié      (Pikachu, Absol…)
     6  six chances sur 8  (Chétiflor : 3/4 F)
     7  sept chances sur 8 (Hélionceau, Némélios)
     8  toujours femelle   (Nidoran♀, Lippoutou…)

Les huit valeurs de 0 à 8 sont toutes possibles, et c'est la table qui
l'a dit : la première version de ce fichier n'admettait que les six
taux auxquels on s'attendait, et elle s'est arrêtée net sur Hélionceau
et Némélios (667 et 668), à 7. Le garde a servi tout de suite — mais
c'était MOI qui avais tort, pas la donnée.

ON GARDE LE CHIFFRE BRUT, PAS UNE PROBABILITÉ CALCULÉE. Un `0.125` dans
le fichier serait un arrondi de plus à chaque relecture, et surtout il
effacerait la différence entre « pas de sexe » et « jamais femelle » —
qui sont deux choses, et que `-1` et `0` disent sans ambiguïté.

LE TIRAGE N'EST PAS ICI. Ce fichier est une donnée d'espèce ; le sexe
d'un Pokémon donné est une colonne sur `pokemon`, et c'est la rencontre
qui le tire. Même partage que les talents, et pour la même raison.

LES FORMES RÉGIONALES PASSENT PAR LEUR ESPÈCE. `gender_rate` est sur
`pokemon_species`, pas sur `pokemon` : Raichu d'Alola (10100) a le taux
de Raichu (26), parce qu'une forme régionale ne change pas le sexe. On
remonte donc de l'identifiant de forme à son espèce, ce que
`outils/talents.py` ne faisait pas — lui cherchait une table indexée par
forme.

    python3 outils/genres.py            écrit data/genres.json
    python3 outils/genres.py --verifier ne l'écrit pas, rend 1 s'il diffère
"""

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from evolutions import R, lire  # noqa: E402

#  Les valeurs que PokéAPI emploie, et rien d'autre : -1, puis les huit
#  huitièmes. Un chiffre hors de cette liste est le signe que la table a
#  changé de forme, et on arrête plutôt que d'écrire une donnée qu'on
#  n'a pas comprise. Le garde a déjà servi, pour corriger ma liste et
#  pas la table : voir Hélionceau plus haut.
TAUX_CONNUS = {-1, 0, 1, 2, 3, 4, 5, 6, 7, 8}


def construire():
    especes_wm = json.loads((R / "data/especes.json").read_text())["especes"]
    connues = {int(k) for k in especes_wm}

    #  DE LA FORME À SON ESPÈCE. Pour une espèce ordinaire c'est
    #  elle-même ; pour une forme régionale (Callista utilise l'id de
    #  `pokemon.csv`, Raichu d'Alola = 10100) il faut remonter.
    espece_de = {}
    for l in lire("pokemon"):
        espece_de[int(l["id"])] = int(l["species_id"])

    taux = {int(l["id"]): int(l["gender_rate"]) for l in lire("pokemon_species")}

    sortie = {}
    sans = []
    inattendus = {}
    for espece in sorted(connues):
        souche = espece if espece <= 10000 else espece_de.get(espece, espece)
        t = taux.get(souche)
        if t is None:
            #  ON LE DIT PLUTÔT QUE DE L'OUBLIER, comme les talents : une
            #  espèce sans taux est soit une donnée manquante, soit une
            #  forme que PokéAPI ne décrit pas. Un fichier qui la tairait
            #  serait un fichier dans lequel on ne peut pas voir le trou.
            sans.append(espece)
            continue
        if t not in TAUX_CONNUS:
            inattendus[espece] = t
            continue
        sortie[espece] = t

    if inattendus:
        raise SystemExit(
            "taux de genre inconnus dans pokemon_species.csv : "
            f"{inattendus} — la table a changé de forme, ne pas écrire à l'aveugle"
        )

    return {
        "lisezMoi": (
            "Le taux de genre de chaque espèce, EN HUITIÈMES DE CHANCE "
            "D'ÊTRE FEMELLE. -1 = pas de sexe, 0 = toujours mâle, 4 = "
            "moitié-moitié, 8 = toujours femelle. DÉRIVÉ des tables de "
            "PokéAPI par outils/genres.py. Le chiffre est brut et pas une "
            "probabilité : -1 et 0 sont deux choses, et un arrondi les "
            "confondrait. NE PAS MODIFIER À LA MAIN."
        ),
        "source": "https://github.com/PokeAPI/pokeapi — data/v2/csv",
        "compte": len(sortie),
        "especesSansTaux": sans,
        "genres": {str(k): v for k, v in sortie.items()},
    }


def main() -> None:
    attendu = construire()
    f = R / "data/genres.json"
    texte = json.dumps(attendu, ensure_ascii=False, indent=2) + "\n"
    if "--verifier" in sys.argv:
        if not f.exists() or f.read_text() != texte:
            print("data/genres.json n'est pas à jour : python3 outils/genres.py")
            raise SystemExit(1)
        print(f"   genres : {attendu['compte']} espèces, d'accord avec PokéAPI")
        return
    f.write_text(texte)
    print(f"   genres : {attendu['compte']} espèces écrites dans data/genres.json")
    if attendu["especesSansTaux"]:
        print(f"   sans taux : {attendu['especesSansTaux']}")


if __name__ == "__main__":
    main()
