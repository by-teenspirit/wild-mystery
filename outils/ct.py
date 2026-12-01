#!/usr/bin/env python3
"""Fabrique `data/ct.json` : les CT, ce qu'elles enseignent et leur prix.

POURQUOI CE FICHIER EXISTE
───────────────────────────
« Y'a des attaques aussi qu'on doit pouvoir trouver en fouillant au sol
et donner à son pokémon s'il est apte ou non. […] Faut pouvoir aussi
acheter les CT dans la boutique. Pour le prix de chaque truc, PokeAPI. »
— 1er décembre.

QUELLE GÉNÉRATION, ET POURQUOI CELLE-LÀ
────────────────────────────────────────
`machines.csv` liste les CT de CHAQUE version du jeu, et elles ne se
ressemblent pas : la même CT 01 enseigne cinq capacités différentes
selon l'édition. Il fallait en choisir une, et c'est **Épée/Bouclier**
(`version_group_id = 20`) :

  · CENT CT, un compte rond et lisible ;
  · TOUTES ONT UN PRIX dans `items.csv`. Écarlate/Violet en a 229, mais
    seules 100 sont tarifées — les autres se fabriquent, et un prix
    inventé aurait été un prix inventé ;
  · la liste est récente, donc les capacités sont celles que les
    joueurs connaissent.

LE PRIX VIENT DE `items.csv`, SANS RETOUCHE. C'est la consigne, et elle
est bonne : un barème maison se discute à chaque ajout, un barème de
PokéAPI ne se discute pas. L'étendue est large — de 1 000 à 100 000 —
et c'est au jeu de décider ce qu'il en fait, pas à cet outil.

LES CAPACITÉS DE STATUT SONT LÀ, ET C'EST NOUVEAU
──────────────────────────────────────────────────
`data/capacites.json` ne porte que les 374 capacités OFFENSIVES : « le
combat de Rhode résout des dégâts, et un bouton qui n'agit pas est un
défaut ». Sur les 100 CT d'Épée/Bouclier, 29 enseignent une capacité de
statut — et les écarter aurait fait une liste à trous dont personne ne
comprendrait la numérotation.

Elles sortent donc toutes, avec leur catégorie. `estOffensive` dit
lesquelles le combat sait résoudre aujourd'hui : c'est au jeu de décider
s'il vend les autres, et ce fichier ne tranche pas à sa place.

PAS DE SPRITE D'OBJET ICI
──────────────────────────
Dans les jeux, une CT est un disque de la couleur de son type — il n'y
a pas cent dessins, il y en a dix-huit. Le forum sait déjà peindre un
type (les pastilles de `13-composants.css`), donc le disque se dessine
chez nous, et on ne va pas rechercher cent images officielles pour
dix-huit couleurs qu'on a déjà.

    python3 outils/ct.py            écrit data/ct.json
    python3 outils/ct.py --verifier ne l'écrit pas, rend 1 s'il diffère
"""

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from capacites import TYPES  # noqa: E402
from evolutions import R, lire, noms_fr  # noqa: E402

#  ÉPÉE/BOUCLIER. Voir l'en-tête : cent CT, toutes tarifées.
VERSION = 20

#  Les noms français des catégories, comme `data/capacites.json` les
#  écrit déjà — on ne va pas avoir deux vocabulaires pour la même chose.
CATEGORIES = {"physical": "physique", "special": "speciale", "status": "statut"}

#  « Ce qu'elle fait » vient du TEXTE DE JEU FRANÇAIS, pas d'une phrase
#  écrite ici. `move_flavor_text` en porte un par édition ; on prend
#  celui d'Épée/Bouclier, l'édition dont sortent les cent CT, et les
#  éditions suivantes ne servent que de filet. Les cent l'ont.
EDITIONS_DU_TEXTE = (20, 19, 25, 24, 23, 30)
FRANCAIS = "5"


def textes_francais():
    """move_id -> {édition: la phrase du jeu}, français seulement."""
    par_capacite: dict[int, dict[int, str]] = {}
    for ligne in lire("move_flavor_text"):
        if ligne["language_id"] != FRANCAIS:
            continue
        #  LES RETOURS À LA LIGNE SONT CEUX DE LA BOÎTE DE DIALOGUE du
        #  jeu, pas de la phrase : ils tombent au milieu des mots dans
        #  une page web.
        phrase = " ".join(ligne["flavor_text"].split())
        par_capacite.setdefault(int(ligne["move_id"]), {})[
            int(ligne["version_group_id"])
        ] = phrase
    return par_capacite


def construire():
    items = {int(i["id"]): i for i in lire("items")}
    moves = {int(m["id"]): m for m in lire("moves")}
    classes = {int(c["id"]): c["identifier"] for c in lire("move_damage_classes")}
    types = {int(t["id"]): TYPES.get(t["identifier"], t["identifier"]) for t in lire("types")}
    noms_de_capacite = noms_fr("move_names", "move_id")
    phrases = textes_francais()

    sortie = []
    sans_nom = []
    sans_texte = []
    for ligne in lire("machines"):
        if int(ligne["version_group_id"]) != VERSION:
            continue
        objet = items.get(int(ligne["item_id"]))
        if objet is None or not objet["identifier"].startswith("tm"):
            continue
        numero = objet["identifier"][2:]
        if not numero.isdigit():
            continue
        capacite = moves.get(int(ligne["move_id"]))
        if capacite is None:
            continue
        nom = noms_de_capacite.get(str(capacite["id"]))
        if nom is None:
            #  ON LE DIT PLUTÔT QUE DE L'OUBLIER : une CT sans nom
            #  français est une donnée manquante, pas une CT à écarter
            #  en silence.
            sans_nom.append(int(capacite["id"]))
            continue
        categorie = CATEGORIES[classes[int(capacite["damage_class_id"])]]
        editions = phrases.get(int(capacite["id"]), {})
        effet = next((editions[e] for e in EDITIONS_DU_TEXTE if e in editions), None)
        if effet is None:
            sans_texte.append(int(capacite["id"]))
            continue
        sortie.append({
            "numero": int(numero),
            "capaciteId": int(capacite["id"]),
            "nom": nom,
            #  LE TYPE DANS LA CLÉ DU PROJET, pas celle de PokéAPI :
            #  la base et le CSS disent « tenebres » et « feu », pas
            #  « dark » et « fire ». `TYPES` vient d'`outils/capacites.py`
            #  — deux tables de traduction finiraient par diverger.
            "type": types[int(capacite["type_id"])],
            "categorie": categorie,
            "effet": effet,
            #  `null` ET PAS `0` POUR UNE CAPACITÉ DE STATUT : zéro de
            #  puissance se lit comme « frappe pour rien », et une
            #  capacité de statut ne frappe pas du tout.
            "puissance": int(capacite["power"]) if capacite["power"] else None,
            "precision": int(capacite["accuracy"]) if capacite["accuracy"] else None,
            "pp": int(capacite["pp"]) if capacite["pp"] else None,
            "prix": int(objet["cost"]),
            #  CE QUE LE COMBAT SAIT RÉSOUDRE AUJOURD'HUI. Voir
            #  l'en-tête : le fichier ne décide pas de ce qu'on vend.
            "estOffensive": categorie != "statut",
        })

    sortie.sort(key=lambda c: c["numero"])
    if sans_nom:
        raise SystemExit(f"capacités sans nom français : {sans_nom}")
    if sans_texte:
        raise SystemExit(f"capacités sans texte français : {sans_texte}")

    offensives = sum(1 for c in sortie if c["estOffensive"])
    return {
        "lisezMoi": (
            "Les CT d'Épée/Bouclier : leur numéro, la capacité qu'elles "
            "enseignent, ce qu'elles font et leur prix. DÉRIVÉ des tables de PokéAPI par "
            "outils/ct.py — le prix vient de items.csv sans retouche. "
            "Les capacités de STATUT y sont, contrairement à "
            "data/capacites.json : une liste de CT à trous serait "
            "illisible. « estOffensive » dit lesquelles le combat sait "
            "résoudre. NE PAS MODIFIER À LA MAIN."
        ),
        "source": "https://github.com/PokeAPI/pokeapi — data/v2/csv, version_group 20",
        "compte": len(sortie),
        "offensives": offensives,
        "statut": len(sortie) - offensives,
        "prixMin": min(c["prix"] for c in sortie),
        "prixMax": max(c["prix"] for c in sortie),
        "ct": sortie,
    }


def main() -> None:
    attendu = construire()
    f = R / "data/ct.json"
    texte = json.dumps(attendu, ensure_ascii=False, indent=2) + "\n"
    if "--verifier" in sys.argv:
        if not f.exists() or f.read_text() != texte:
            print("data/ct.json n'est pas à jour : python3 outils/ct.py")
            raise SystemExit(1)
        print(f"   CT : {attendu['compte']} machines, d'accord avec PokéAPI")
        return
    f.write_text(texte)
    print(
        f"   CT : {attendu['compte']} écrites dans data/ct.json "
        f"({attendu['offensives']} offensives, {attendu['statut']} de statut, "
        f"de {attendu['prixMin']} à {attendu['prixMax']} ₽)"
    )


if __name__ == "__main__":
    main()
