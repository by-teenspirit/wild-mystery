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

Et la mesure est LA PUISSANCE, pas la catégorie. Deux CT rangées en
« physique » n'en ont aucune — Baston, dont la puissance dépend du
nombre de pokémon de l'équipe, et Dégommage, dont elle dépend de
l'objet tenu. Rhode ne modélise ni l'un ni l'autre.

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
        #  `null` ET PAS `0` : zéro de puissance se lit comme « frappe
        #  pour rien », et une capacité sans puissance ne frappe pas du
        #  tout — soit elle ne fait pas de dégâts, soit sa puissance se
        #  calcule à partir d'une chose que Rhode n'a pas.
        puissance = int(capacite["power"]) if capacite["power"] else None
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
            "puissance": puissance,
            "precision": int(capacite["accuracy"]) if capacite["accuracy"] else None,
            "pp": int(capacite["pp"]) if capacite["pp"] else None,
            "prix": int(objet["cost"]),
            #  CE QUE LE COMBAT SAIT RÉSOUDRE AUJOURD'HUI, et la
            #  mesure n'est PAS la catégorie : c'est la puissance.
            #
            #  Baston (CT37) et Dégommage (CT59) sont rangées en
            #  « physique » et n'ont pourtant aucune puissance chez
            #  PokéAPI, parce qu'elle dépend d'une chose que Rhode ne
            #  modélise pas — le nombre de pokémon de l'équipe pour
            #  l'une, l'objet tenu pour l'autre. Les compter comme
            #  offensives aurait mis en rayon deux attaques qui
            #  frappent pour zéro.
            "estOffensive": puissance is not None and puissance > 0,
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
        "sansPuissance": len(sortie) - offensives,
        "prixMin": min(c["prix"] for c in sortie),
        "prixMax": max(c["prix"] for c in sortie),
        "ct": sortie,
    }


#  ── QUI PEUT APPRENDRE QUOI ─────────────────────────────────────────
#
#  « Donner à son pokémon s'il est apte ou non » — l'aptitude est donc
#  une donnée, pas une permission qu'on accorde au clic.
#
#  ON LA PREND DANS TOUTES LES ÉDITIONS, et pas seulement dans
#  Épée/Bouclier d'où sortent les cent CT. Épée/Bouclier ne connaît que
#  606 des 955 espèces de Rhode : s'en tenir à cette édition dirait à
#  trois cent cinquante joueurs « ton pokémon n'apprend aucune CT »,
#  pour une raison qui ne tient qu'au Pokédex d'un jeu de 2019.
#
#  La question posée est donc : CETTE ESPÈCE A-T-ELLE DÉJÀ APPRIS CETTE
#  CAPACITÉ PAR MACHINE, dans un jeu, un jour. 947 espèces sur 955
#  répondent oui au moins une fois, avec une vingtaine de CT chacune en
#  médiane. Les huit qui n'en apprennent aucune sont celles qui n'en
#  apprennent vraiment aucune — Métamorph, Zarbi, Queulorior, les
#  cocons —, et c'est une règle de jeu, pas un trou de données.
PAR_MACHINE = "4"

#  Les identifiants des objets-CT. 992000 + le numéro.
#
#  ── POURQUOI 992 ET PLUS 991 : UNE COLLISION, MESURÉE ───────────────
#
#  991000 écrasait LES FOSSILES. `outils/fossiles.py` pose les onze
#  fossiles entiers en 991001…991011 et leurs morceaux en 991101…991111 ;
#  les cent CT en 991000…991099 recouvraient donc les onze premiers.
#  Vu en base le 3 décembre, après avoir semé : l'objet 991008 ne
#  s'appelait plus « Fossile Plaque » mais « CT08 — Ultralaser ».
#
#  CE QUE ÇA CASSAIT, et c'est pire qu'un nom faux : une fouille qui
#  trouve un fossile entier donnait une CT, et `data/fossiles.json`
#  pointait sur des objets qui n'étaient plus les siens.
#
#  Le commentaire d'avant disait pourtant la règle — « la plage 990xxx
#  est celle du catalogue, et les deux ne doivent jamais se croiser ».
#  Il regardait le catalogue et oubliait les fossiles, qui sont dans un
#  troisième fichier. Les trois plages sont donc écrites ici, ensemble,
#  pour que la prochaine se pose en les lisant :
#
#      990 001 … 990 999   le catalogue      (data/objets.json)
#      991 001 … 991 011   les fossiles      (data/fossiles.json)
#      991 101 … 991 111   leurs morceaux    (idem)
#      992 000 … 992 099   les CT            (ici)
OBJET_BASE = 992000


def aptitudes(cartes):
    """espèce -> les numéros de CT qu'elle sait apprendre, triés."""
    fiches = json.loads((R / "data/especes-fiches.json").read_text())["fiches"]
    nos = {int(k) for k in fiches}
    numero_de = {c["capaciteId"]: c["numero"] for c in cartes}

    par_espece: dict[int, set[int]] = {}
    for ligne in lire("pokemon_moves"):
        if ligne["pokemon_move_method_id"] != PAR_MACHINE:
            continue
        espece = int(ligne["pokemon_id"])
        if espece not in nos:
            continue
        numero = numero_de.get(int(ligne["move_id"]))
        if numero is not None:
            par_espece.setdefault(espece, set()).add(numero)
    return {str(e): sorted(par_espece[e]) for e in sorted(par_espece)}


def sql(cartes, apprend):
    """Le seed : les capacités, les objets, le lien, et l'aptitude."""
    def texte(s):
        return "'" + s.replace("'", "''") + "'"

    capacites = ",\n".join(
        f"  ({c['capaciteId']}, {texte(c['nom'])}, {texte(c['type'])}, "
        f"{c['puissance'] or 0}, {c['pp'] or 0}, {c['precision'] or 100}, "
        f"{texte(c['categorie'])})"
        for c in cartes
    )
    def nom_dobjet(c):
        #  « CT17 — Abri » et pas « Abri » seul : dans un sac, dans un
        #  message de boutique et dans une ligne de registre, c'est le
        #  NUMÉRO que les joueurs se disent entre eux.
        return texte(f"CT{c['numero']:02d} — {c['nom']}")

    objets = ",\n".join(
        f"  ({OBJET_BASE + c['numero']}, 'tm{c['numero']:02d}', {nom_dobjet(c)}, "
        f"'ct', {c['prix']}, true)"
        for c in cartes
    )
    liens = ",\n".join(
        f"  ({OBJET_BASE + c['numero']}, {c['numero']}, {c['capaciteId']})" for c in cartes
    )
    couples = [(e, n) for e, ns in apprend.items() for n in ns]
    aptitude = ",\n".join(f"  ({e}, {n})" for e, n in couples)

    return f"""--  DÉRIVÉ DE data/ct.json ET data/ct-par-espece.json — NE PAS
--  MODIFIER À LA MAIN. Régénérer avec : python3 outils/ct.py
--
--  Quatre tables, dans l'ordre où elles se tiennent : les capacités
--  que les CT enseignent, les cent objets, le lien objet → capacité,
--  puis qui peut apprendre quoi.
--
--  `on conflict do update` partout : ce fichier se rejoue à chaque
--  déploiement et ne doit rien vider — un sac qui contient une CT
--  pointe sur ces lignes.
--
--  `overriding system value` : `objet.id` est
--  `generated always as identity`. Même raison que le catalogue, et
--  la séquence n'est pas déplacée (migration 0010).

insert into capacite (id, nom, type, puissance, pp, "precision", categorie)
values
{capacites}
on conflict (id) do update set
  nom = excluded.nom, type = excluded.type, puissance = excluded.puissance,
  pp = excluded.pp, "precision" = excluded."precision",
  categorie = excluded.categorie;

insert into objet (id, slug, nom, famille, prix, en_vente)
overriding system value values
{objets}
on conflict (id) do update set
  slug = excluded.slug, nom = excluded.nom, famille = excluded.famille,
  prix = excluded.prix, en_vente = excluded.en_vente;

insert into ct (objet_id, numero, capacite_id)
values
{liens}
on conflict (objet_id) do update set
  numero = excluded.numero, capacite_id = excluded.capacite_id;

--  L'APTITUDE SE REMPLACE EN ENTIER. Une ligne retirée en amont doit
--  disparaître ici : garder une aptitude périmée laisserait une CT
--  apprenable par une espèce qui ne l'apprend plus.
delete from ct_espece;
insert into ct_espece (espece_id, numero)
values
{aptitude}
on conflict do nothing;
"""


def main() -> None:
    attendu = construire()
    apprend = aptitudes(attendu["ct"])
    par_espece = {
        "lisezMoi": (
            "Les numéros de CT que chaque espèce sait apprendre. DÉRIVÉ des "
            "tables de PokéAPI par outils/ct.py : « apprise par machine dans "
            "au moins une édition ». Les espèces absentes n'en apprennent "
            "aucune — c'est une règle de jeu, pas un trou. NE PAS MODIFIER À "
            "LA MAIN."
        ),
        "_cle": "L'identifiant d'espèce de data/especes-fiches.json.",
        "especes": len(apprend),
        "apprend": apprend,
    }

    fichiers = {
        R / "data/ct.json": json.dumps(attendu, ensure_ascii=False, indent=2) + "\n",
        R / "data/ct-par-espece.json": json.dumps(par_espece, ensure_ascii=False, indent=1)
        + "\n",
        R / "supabase/seeds/ct.sql": sql(attendu["ct"], apprend),
    }

    if "--verifier" in sys.argv:
        faux = [f.name for f, t in fichiers.items() if not f.exists() or f.read_text() != t]
        if faux:
            print(f"pas à jour ({', '.join(faux)}) : python3 outils/ct.py")
            raise SystemExit(1)
        print(f"   CT : {attendu['compte']} machines, d'accord avec PokéAPI")
        return

    for f, t in fichiers.items():
        f.write_text(t)
    couples = sum(len(v) for v in apprend.values())
    print(
        f"   CT : {attendu['compte']} écrites dans data/ct.json "
        f"({attendu['offensives']} offensives, {attendu['sansPuissance']} sans puissance, "
        f"de {attendu['prixMin']} à {attendu['prixMax']} ₽)"
    )
    print(f"   CT : {len(apprend)} espèces aptes, {couples} couples espèce/CT")


if __name__ == "__main__":
    main()
