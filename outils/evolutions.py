#!/usr/bin/env python3
"""Fabrique `data/evolutions.json` : qui évolue vers qui, et à quelle
condition.

POURQUOI UNE SOURCE EXTÉRIEURE, ET LAQUELLE
────────────────────────────────────────────
Les deux colonnes `espece.evolue_vers` et `espece.niveau_evolution`
existent depuis la première migration et n'ont JAMAIS été remplies :
`outils/especes-sql.py` le dit lui-même, elles « restent » vides. Rien
dans le dépôt ne sait qui évolue vers qui, parce que les tables de faune
ne portent que des identifiants et des noms.

Il n'y avait donc pas de donnée à dériver : il fallait l'aller chercher.
Elle vient des tables de PokéAPI, servies depuis GitHub — le seul hôte
que le conteneur sache joindre en dehors des registres de paquets. Ce
sont les mêmes chiffres que Poképédia, auquel l'annexe V1 renvoie déjà
les joueurs.

LES IDENTIFIANTS DE CALLISTA SONT CEUX DE POKÉAPI, et c'est ce qui rend
la jointure possible : 1 à 1025 sont les numéros du Pokédex national, et
les formes régionales portent l'identifiant de `pokemon.csv` (Raichu
d'Alola = 10100). On ne traduit rien.

CE QUE L'ANNEXE CHANGE PAR RAPPORT AUX JEUX
────────────────────────────────────────────
L'annexe « Faire évoluer son pokémon » ne suit pas les jeux partout, et
ces écarts sont appliqués ICI plutôt que dans le code qui lira le
fichier — un écart appliqué à la lecture serait un écart à réappliquer
dans chaque lecteur :

· **L'ÉCHANGE DEVIENT LE NIVEAU 40.** « Le système d'échange de Wild
  Mystery ne nous permet pas de suivre les jeux sur ce terrain. Aussi,
  il vous suffira d'emmener votre pokémon au lvl 40. » Et quand
  l'échange demandait un objet tenu, « seul l'objet est nécessaire » —
  donc l'objet, et pas le niveau 40.
· **LE BONHEUR EST UNE JAUGE DE CINQ ÉTOILES**, pas les 220 points des
  jeux : une étoile par RP clôturé avec le Pokémon en équipe, cinq en
  tout, puis un niveau de plus. Le seuil chiffré de PokéAPI ne sert donc
  qu'à RECONNAÎTRE une évolution par bonheur ; il n'est pas recopié.
· **PLUSIEURS ÉVOLUTIONS POSSIBLES = LE CHOIX DU JOUEUR.** « Si le
  pokémon a plusieurs formes d'évolution possible selon certaines
  statistiques, elles sont laissées à votre choix sur WM (Chenipotte :
  Blindalys ou Armulys, Débugant : Kiclee, Tygnon ou Kapoera). » On rend
  donc une LISTE par espèce, et les conditions de départage des jeux
  — les statistiques, la beauté, l'affection — tombent.
· **CHAQUE FORME RÉGIONALE ÉVOLUE DANS SA LIGNÉE** (28 décembre 2026).
  Avant, un Caninos ordinaire donnait l'Arcanin de Hisui, et le Caninos
  de Hisui ne donnait rien. Une forme évolue maintenant vers la forme de
  sa région, et un Miaouss ordinaire ne donne plus Berserkatt : c'est
  celui de Galar.
· **ET LE CHOIX RESTE QUAND L'ESPÈCE DE DÉPART N'A PAS DE FORME.**
  « Pikachu : vous pouvez choisir de le faire évoluer en Raichu ou Raichu
  d'Alola avec une pierre foudre. » Il n'y a pas de Pikachu d'Alola,
  donc Raichu d'Alola reste une cible de plus, à la même condition.
· **SAUF POUR HISUI.** « Si on a un Feurisson, il reste Feurisson, il
  faut un Caninos de Hisui pour un Arcanin d'Hisui » (28 décembre). Une
  forme de Hisui ne vient que d'une forme de Hisui : Feurisson ne donne
  que Typhlosion.
· **LA MÉTÉO, NON.** « La météo, on fait pas » — 23 novembre. Une
  évolution qui demandait la pluie ou un lieu tombe donc en `special` :
  elle existe, elle est nommée, et c'est le staff qui tranche.
· **LE JOUR ET LA NUIT, SI.** Ils se calculent avec une horloge, sans
  rien demander à personne, et Mentali et Noctali en dépendent.

ET LES DIX EXCEPTIONS DE L'ANNEXE PASSENT EN DERNIER, parce qu'elles
sont écrites pour remplacer ce que les jeux disent.

CE QUI N'EST PAS AUTOMATISABLE RESTE VISIBLE
─────────────────────────────────────────────
Une évolution qu'on ne sait pas vérifier n'est pas effacée : elle sort
avec `par: "special"` et la raison en clair. Un fichier qui tairait
Carapuce-de-l'espace serait un fichier dans lequel on ne peut pas voir
ce qui manque. Le code refusera ces demandes en disant quoi, et le staff
les appliquera à la main.

    python3 outils/evolutions.py            écrit data/evolutions.json
    python3 outils/evolutions.py --verifier ne l'écrit pas, rend 1 s'il diffère
"""

import csv
import json
import pathlib
import sys
import urllib.request

R = pathlib.Path(__file__).resolve().parent.parent
BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
CACHE = pathlib.Path("/tmp/pokeapi")

#  Le français est la langue 5 chez PokéAPI. On ne lit que celle-là :
#  tous les noms de ce dépôt sont français, et un objet nommé en anglais
#  dans un fichier de données finirait par s'afficher à un joueur.
FR = "5"

TABLES = [
    "pokemon_evolution",
    "pokemon_species",
    "evolution_triggers",
    "item_names",
    "move_names",
    "type_names",
    "ability_names",
    "pokemon_abilities",
    "pokemon",
    "pokemon_forms",
]

REGIONS = ("alola", "galar", "hisui", "paldea")


def lire(nom):
    """La table, depuis le cache si elle y est, sinon depuis GitHub."""
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / (nom + ".csv")
    if not f.exists():
        with urllib.request.urlopen(f"{BASE}/{nom}.csv", timeout=60) as r:
            f.write_bytes(r.read())
    with f.open(encoding="utf-8") as h:
        return list(csv.DictReader(h))


def noms_fr(table, clef):
    return {
        l[clef]: l["name"] for l in lire(table) if l.get("local_language_id") == FR
    }


#  ── LES ÉCARTS DE L'ANNEXE, ÉCRITS UNE FOIS ────────────────────────
#
#  Elles passent APRÈS tout le reste et REMPLACENT ce que les jeux
#  disent. Chacune est recopiée de l'annexe, sans rien y ajouter.
EXCEPTIONS = {
    #  « Sépiatop : Évolution au niveau 30. »
    686: [(687, "niveau", {"niveau": 30})],
    #  « Tarinor : Évolution au niveau 40. »
    622: [(623, "niveau", {"niveau": 40})],
    #  « Tutafeh de Galar : Évolution au niveau 34. » Il donne Tutétékri,
    #  et son numéro est 10179 : la ligne visait 10188 et Tutankafer,
    #  donc personne.
    10179: [(867, "niveau", {"niveau": 34})],
    #  « Permets juste l'évolution des formes d'Hisui » — 28 décembre.
    #  Deux d'entre elles n'avaient aucune voie ici : la Griffe Rasoir
    #  n'est pas au catalogue, et la pluie n'existe pas. Farfuret de Hisui
    #  prend le niveau 40, celui que l'annexe donne quand les jeux ne se
    #  suivent pas ; Colimucus garde le niveau 50 des jeux.
    10235: [(903, "niveau", {"niveau": 40})],
    10241: [(10242, "niveau", {"niveau": 50})],
    #  « Colimucus, on abandonne la pluie. Seulement à un certain
    #  niveau » — 29 décembre. Le niveau 50 des jeux, comme sa forme de
    #  Hisui.
    705: [(706, "niveau", {"niveau": 50})],
    #  « Barpau : Évolution au niveau 40 avec l'objet Bel'Écaille. »
    366: [(367, "objet", {"objet": "Bel'Écaille", "niveau": 40})],
    #  « Escargaume et Carabing : Évolution au niveau 25. »
    616: [(617, "niveau", {"niveau": 25})],
    588: [(589, "niveau", {"niveau": 25})],
    #  « Magnéton : Évolution avec une Pierre Foudre. »
    82: [(462, "objet", {"objet": "Pierre Foudre"})],
    #  « Chrysapile : Évolution avec une Pierre Foudre »
    602: [(603, "objet", {"objet": "Pierre Foudre"})],
    #  « Crabominable : Évolution avec une Pierre Glace »  (Crabagarre →)
    739: [(740, "objet", {"objet": "Pierre Glace"})],
    #  « Crémy : Évolution avec une Fleur Sucrée »
    868: [(869, "objet", {"objet": "Fleur Sucrée"})],
    #  ── LA NOTE DU 29 DÉCEMBRE, « Les évolutions spéciales » ─────────
    #
    #  Recopiée ligne à ligne de l'annexe de Callista. Elle REMPLACE ce
    #  que les jeux disent pour ces espèces.
    #  « Scalproie → Scalpereur : faire tenir un Emblème de Général à
    #    votre Scalproie et le monter au niveau 25. »
    625: [(983, "niveau", {"niveau": 25, "objet": "Emblème du Général"})],
    #  « Pohmotte, Virovent, Léboulérou : ce pokémon évoluera par
    #    bonheur. »
    922: [(923, "bonheur", {})],
    946: [(947, "bonheur", {})],
    953: [(954, "bonheur", {})],
    #  « Compagnol → Famignol : atteindre le niveau 25. » La famille de
    #  Trois (une chance sur cent) est tirée par la base, pas ici.
    924: [(925, "niveau", {"niveau": 25})],
    #  « Dofin → Superdofin : atteindre le niveau 38. »
    963: [(964, "niveau", {"niveau": 38})],
    #  « Mordudor → Gromago : atteindre le niveau 50. » Ses deux formes.
    999: [(1000, "niveau", {"niveau": 50})],
    10263: [(1000, "niveau", {"niveau": 50})],
    #  « Canarticho de Galar → Palarticho : atteindre le niveau 40. »
    10166: [(865, "niveau", {"niveau": 40})],
    #  « Bargantua → Paragruel : avoir la forme Motif Blanc et atteindre
    #    le niveau 30. » Les deux autres motifs n'évoluent pas.
    550: [],
    10247: [(902, "niveau", {"niveau": 30})],
    #  « Axoloto de Paldea → Terraiste : atteindre le niveau 20. »
    #  L'Axoloto ordinaire ne donne plus que Maraiste.
    194: [(195, "niveau", {"niveau": 20})],
    10253: [(980, "niveau", {"niveau": 20})],
    #  « Dépendant de la nature : Toxizap → Salarsen ». La nature du
    #  Pokémon choisit la forme : Aigüe ou Grave. Sans nature connue,
    #  les deux restent ouvertes.
    848: [
        (849, "niveau", {"niveau": 30, "nature": "aigue"}),
        (10184, "niveau", {"niveau": 30, "nature": "grave"}),
    ],
    #  ── LES FORMES SUIVENT LEUR FORME (29 décembre) ─────────────────
    #
    #  La cape de Cheniti décide de celle de Cheniselle ; la taille de
    #  Pitrouille, de celle de Banshitrouye. Sans ces lignes, la boucle
    #  des formes plus haut les laissait au choix du joueur.
    412: [
        (413, "niveau", {"niveau": 20, "sexe": "f", "forme": "plant"}),
        (10004, "niveau", {"niveau": 20, "sexe": "f", "forme": "sandy"}),
        (10005, "niveau", {"niveau": 20, "sexe": "f", "forme": "trash"}),
        (414, "niveau", {"niveau": 20, "sexe": "m"}),
    ],
    710: [(711, "echange", {})],
    10027: [(10030, "echange", {})],
    10028: [(10031, "echange", {})],
    10029: [(10032, "echange", {})],
    #  Rocabot : Diurne le jour, Nocturne la nuit, comme dans les jeux.
    #  Crépusculaire ne vient que du Rocabot Tempo Perso. La boucle des
    #  formes rendait les trois ouvertes à toute heure.
    744: [
        (745, "niveau", {"niveau": 25, "moment": "jour"}),
        (10126, "niveau", {"niveau": 25, "moment": "nuit"}),
    ],
    10151: [(10152, "niveau", {"niveau": 25})],
    #  Ces formes-là ne naissent d'aucune évolution : la boucle des
    #  formes les proposait au choix (Ursaking Lune Vermeille par le Bloc
    #  de Tourbe, Floette Éternelle, Amphinobi Lien du Dresseur), et ce
    #  n'est vrai dans aucun jeu.
    217: [(901, "objet", {"objet": "Bloc de Tourbe"})],
    669: [(670, "niveau", {"niveau": 19})],
    657: [(658, "niveau", {"niveau": 36})],
    206: [(982, "attaque", {"attaque": "Hyperceuse"})],
    #  BARPAU NE DEMANDE QUE LA BEL'ÉCAILLE. PokéAPI porte une seconde
    #  ligne avec l'objet 537 (« météorite ») pour la version 23 : c'est
    #  un numéro d'objet décalé dans leur table, pas une évolution.
    349: [(350, "echange", {"objet": "Bel'Écaille"})],
    #  « Évoli : Évolution avec une Pierre Plante pour Phyllali et une
    #    Pierre Glace pour Givrali. »  Les six autres voies d'Évoli
    #    restent celles des jeux ; seules ces deux-là sont réécrites, et
    #    c'est pour ça qu'elles s'ajoutent au lieu de remplacer.
}
#  Celles d'Évoli s'AJOUTENT : l'annexe ne parle que de deux de ses huit
#  formes, et effacer les six autres serait lui faire dire ce qu'elle ne
#  dit pas.
AJOUTS = {
    133: [
        (470, "objet", {"objet": "Pierre Plante"}),
        (471, "objet", {"objet": "Pierre Glace"}),
    ],
}

#  Le niveau de remplacement d'un échange, et c'est l'annexe qui le fixe.
NIVEAU_ECHANGE = 40


def construire():
    especes_wm = json.loads((R / "data/especes.json").read_text())["especes"]
    connues = {int(k) for k in especes_wm}
    nom_de = {int(k): v for k, v in especes_wm.items()}

    catalogue = json.loads((R / "data/objets.json").read_text())["objets"]

    #  ── L'APOSTROPHE COURBE A FAILLI COÛTER TROIS OBJETS ──────────────
    #
    #  PokéAPI écrit « Bel’Écaille » avec l'apostrophe typographique ;
    #  le catalogue écrit « Bel'Écaille » avec la droite. La jointure
    #  ratait, et l'objet sortait « absent du catalogue » alors qu'il y
    #  est — ce qui aurait fait refuser une évolution que le jeu
    #  autorise, sans que rien ne le dise.
    #
    #  Deux fichiers écrits par deux mains ne s'accorderont jamais sur
    #  ce caractère-là. On compare donc sur une forme normalisée, et on
    #  garde le nom DU CATALOGUE à l'affichage : c'est celui que le
    #  joueur voit dans son sac.
    def plat(nom):
        return nom.replace("’", "'").replace("‘", "'").strip().casefold()

    objet_id = {plat(o["nom"]): o["id"] for o in catalogue}
    objet_nom = {plat(o["nom"]): o["nom"] for o in catalogue}

    especes = lire("pokemon_species")
    vient_de = {
        int(l["id"]): int(l["evolves_from_species_id"])
        for l in especes
        if l["evolves_from_species_id"]
    }
    declencheur = {l["id"]: l["identifier"] for l in lire("evolution_triggers")}
    objets = noms_fr("item_names", "item_id")
    attaques = noms_fr("move_names", "move_id")
    types = noms_fr("type_names", "type_id")
    talents = noms_fr("ability_names", "ability_id")

    #  ── LES FORMES RÉGIONALES QUE CALLISTA A ──────────────────────────
    #
    #  `pokemon.csv` donne, pour chaque forme, l'espèce dont elle relève.
    #  On ne garde que celles qui sont dans `especes.json` : une forme
    #  qu'aucune zone ne porte et qui n'est pas dans `hors-nature.json`
    #  n'existe pas sur ce forum.
    formes = {}
    region_de = {}
    base_de = {}
    for l in lire("pokemon"):
        i = int(l["id"])
        if i > 10000 and i in connues:
            formes.setdefault(int(l["species_id"]), []).append(i)
            region = next((r for r in REGIONS if f"-{r}" in l["identifier"]), None)
            if region is not None:
                region_de[i] = region
                base_de[i] = int(l["species_id"])
    #  (espèce de base, région) → la forme.
    forme_en = {(base_de[i], r): i for i, r in region_de.items()}
    pokemon_de_la_forme = {l["id"]: int(l["pokemon_id"]) for l in lire("pokemon_forms")}

    sortie = {}
    vus = set()

    def poser(source, cible, par, extra=None):
        if source not in connues or cible not in connues:
            return
        ligne = {"vers": cible, "nom": nom_de[cible], "par": par}
        ligne.update(extra or {})
        clef = (source, cible, par, json.dumps(ligne, sort_keys=True))
        if clef in vus:
            return
        vus.add(clef)
        sortie.setdefault(source, []).append(ligne)

    for l in lire("pokemon_evolution"):
        cible = int(l["evolved_species_id"])
        source = vient_de.get(cible)
        if source is None:
            continue
        #  LA FORME QU'IL FAUT ÊTRE, et celle qu'on devient, quand la
        #  source les dit. Une forme que ce forum n'a pas (l'Axoloto de
        #  Paldea) laisse l'espèce de base évoluer, comme avant.
        faut = pokemon_de_la_forme.get(l["required_pokemon_form_id"])
        devient = pokemon_de_la_forme.get(l["evolved_pokemon_form_id"])
        if faut in region_de:
            source = faut
        if devient in region_de:
            cible = devient
        quoi = declencheur[l["evolution_trigger_id"]]
        niveau = int(l["minimum_level"]) if l["minimum_level"] else None
        tenu = int(l["held_item_id"]) if l["held_item_id"] else None
        objet = int(l["trigger_item_id"]) if l["trigger_item_id"] else None
        moment = l["time_of_day"] or None
        attaque = int(l["known_move_id"]) if l["known_move_id"] else None
        type_attaque = (
            int(l["known_move_type_id"]) if l["known_move_type_id"] else None
        )
        bonheur = bool(l["minimum_happiness"])

        #  CE QU'ON NE SAIT PAS VÉRIFIER, dans l'ordre où on le
        #  rencontre. La météo est en tête parce que Callista l'a
        #  refusée explicitement ; le reste demande des faits que la base
        #  n'a pas — un lieu, un sexe, une nature, un Pokémon dans
        #  l'équipe.
        empeche = None
        #  ── CE QUI SE VÉRIFIE DEPUIS LE 29 DÉCEMBRE ───────────────────
        #
        #  « Celles qui dépendent du sexe, automatise. Pareil pour la
        #  nature. Debugant : oui, choix du joueur. Babimanta et
        #  Pandespiègle, il faut juste que la personne ait dans ses boîtes
        #  l'autre Pokémon. » Les Pokémon ont un sexe depuis la 0127 ; la
        #  nature ne change que la FORME de Salarsen, que Rhode ne porte
        #  pas, donc elle tombe ; les statistiques de Debugant aussi (les
        #  trois voies restent, au choix) ; le compagnon se cherche dans
        #  TOUT ce que le joueur possède, équipe et boîtes.
        conditions = {}
        if l["gender_id"]:
            conditions["sexe"] = "f" if l["gender_id"] == "1" else "m"
        if l["party_species_id"]:
            conditions["avecEspece"] = int(l["party_species_id"])
        if l["party_type_id"]:
            conditions["avecType"] = types.get(l["party_type_id"], "?")
        if l["needs_overworld_rain"] == "1":
            empeche = "il faut qu'il pleuve, et la météo n'existe pas ici"
        elif l["location_id"]:
            empeche = "il faut être à un endroit précis, que Rhode ne porte pas"
        elif l["minimum_beauty"] or l["minimum_affection"]:
            empeche = "il faut une beauté ou une affection qu'on ne tient pas"
        elif l["turn_upside_down"] == "1":
            empeche = "il faut retourner la console"
        elif l["needs_multiplayer"] == "1" or l["near_special_rock"] == "1":
            empeche = "il faut un autre joueur ou un rocher particulier"
        elif quoi not in ("level-up", "trade", "use-item"):
            empeche = f"la façon d'évoluer ({quoi}) n'a pas d'équivalent ici"

        if empeche is not None:
            poser(source, cible, "special", {"pourquoi": empeche})
            continue

        #  ── UN VRAI ÉCHANGE, DEPUIS LE 27 DÉCEMBRE ────────────────────
        #
        #  L'ancienne annexe remplaçait l'échange par le niveau 40, ou par
        #  l'objet seul. Le marché des dresseurs existe maintenant (0140),
        #  et Callista : « oui, vrai échange ». Le Pokémon évolue en
        #  changeant de dresseur au marché ; l'objet tenu des jeux est
        #  pris dans le sac de celui qui l'envoie (0189).
        #
        #  L'ÉCHANGE CONTRE UNE ESPÈCE PRÉCISE (Carabing contre
        #  Escargaume) garde le niveau 40 : le marché ne sait pas dire
        #  contre quoi un Pokémon est parti.
        if quoi == "trade":
            if l.get("trade_species_id"):
                poser(source, cible, "niveau", {"niveau": NIVEAU_ECHANGE})
            elif tenu is not None:
                poser(source, cible, "echange", {"objet": objets.get(str(tenu), "?"), **conditions})
            else:
                poser(source, cible, "echange", conditions)
            continue

        if quoi == "use-item":
            poser(source, cible, "objet", {"objet": objets.get(str(objet), "?"), **conditions})
            continue

        #  ── MONTÉE DE NIVEAU, ET SES TROIS VARIANTES ─────────────────
        extra = dict(conditions)
        if moment is not None:
            extra["moment"] = "jour" if moment == "day" else "nuit"
        if attaque is not None:
            extra["attaque"] = attaques.get(str(attaque), "?")
        if type_attaque is not None:
            extra["attaqueDeType"] = types.get(str(type_attaque), "?")
        if bonheur:
            #  LE SEUIL DES JEUX NE PASSE PAS : c'est cinq étoiles, puis
            #  un niveau de plus.
            poser(source, cible, "bonheur", extra)
            continue
        if niveau is not None:
            poser(source, cible, "niveau", {"niveau": niveau, **extra})
            continue
        if "avecEspece" in extra or "avecType" in extra:
            #  BABIMANTA : aucun niveau, il suffit d'avoir l'autre.
            poser(source, cible, "niveau", extra)
            continue
        if extra.get("attaque") or extra.get("attaqueDeType"):
            #  « Si votre pokémon connaît l'attaque Roulade, il lui
            #  suffira de gagner un niveau pour évoluer. » Un niveau de
            #  plus, sans seuil.
            poser(source, cible, "attaque", extra)
            continue
        poser(source, cible, "special", {"pourquoi": "la condition des jeux ne se lit pas ici"})

    #  ── LES FORMES, À LA MÊME CONDITION QUE L'ESPÈCE DE BASE ──────────
    #
    #  Une forme régionale part de la forme de SA région quand elle
    #  existe, et de l'espèce de base sinon (« nous vous laissons choisir
    #  l'évolution qu'il vous plaît »). Les autres formes — Lougaroc —
    #  restent au choix. On le fait après la boucle pour ne pas dupliquer
    #  pendant qu'on itère.
    for source, lignes in list(sortie.items()):
        if source in region_de:
            continue
        for ligne in list(lignes):
            for forme in formes.get(ligne["vers"], []):
                depart = forme_en.get((source, region_de.get(forme)), source)
                poser(depart, forme, ligne["par"], {
                    k: v for k, v in ligne.items() if k not in ("vers", "nom")
                })

    #  ── UNE FORME DE HISUI NE VIENT QUE D'UNE FORME DE HISUI ──────────
    for source, lignes in sortie.items():
        if region_de.get(source) != "hisui":
            sortie[source] = [x for x in lignes if region_de.get(x["vers"]) != "hisui"]

    #  ── ET LES EXCEPTIONS DE L'ANNEXE, EN DERNIER ─────────────────────
    for source, lignes in EXCEPTIONS.items():
        if source in connues:
            sortie[source] = []
            vus_ici = {k for k in vus if k[0] == source}
            vus.difference_update(vus_ici)
        for cible, par, extra in lignes:
            poser(source, cible, par, extra)
    for source, lignes in AJOUTS.items():
        for cible, par, extra in lignes:
            poser(source, cible, par, extra)

    #  ── L'OBJET EST-IL AU CATALOGUE ? ─────────────────────────────────
    #
    #  `objetId: null` DIT « IL FAUT CET OBJET ET IL N'EXISTE PAS
    #  ENCORE ». On ne l'invente pas : ajouter un objet, c'est lui fixer
    #  un prix, et « on touche pas aux prix du catalogue ». Le code
    #  refusera la demande en nommant l'objet manquant, et Callista
    #  décidera.
    for lignes in sortie.values():
        for ligne in lignes:
            #  UN NIVEAU PEUT DEMANDER UN OBJET TENU (Scalproie, 29 décembre).
            if "objet" in ligne:
                clef = plat(ligne["objet"])
                ligne["objetId"] = objet_id.get(clef)
                #  LE NOM DU CATALOGUE L'EMPORTE quand il y est : c'est
                #  celui qui est écrit dans le sac du joueur.
                ligne["objet"] = objet_nom.get(clef, ligne["objet"])

    #  ── UNE VOIE QUI MARCHE EFFACE LA VOIE « SPECIAL » VERS LA MÊME
    #     CIBLE ──────────────────────────────────────────────────────────
    #
    #  TROUVÉ EN RELISANT LA SORTIE, et c'est le genre de doublon qui
    #  ment : Nymphali sortait DEUX fois depuis Évoli — une fois en
    #  `bonheur` avec une attaque de type Fée, qui est exactement ce que
    #  l'annexe décrit, et une fois en `special` parce que les jeux y
    #  ajoutent l'affection. Pareil pour Phyllali et Givrali, que
    #  l'annexe fait évoluer à la pierre et que les jeux font évoluer
    #  près d'un rocher.
    #
    #  Garder les deux aurait affiché au joueur « tu peux » et « le
    #  staff décide » pour la même évolution, dans la même liste. Dès
    #  qu'une voie est vérifiable, la voie à la main n'a plus de raison
    #  d'être.
    for source, lignes in sortie.items():
        vraies = {l["vers"] for l in lignes if l["par"] != "special"}
        sortie[source] = [
            l for l in lignes if l["par"] != "special" or l["vers"] not in vraies
        ]

    for lignes in sortie.values():
        lignes.sort(key=lambda l: (l["par"], l["vers"]))

    manquants = sorted({
        l["objet"] for ls in sortie.values() for l in ls
        if "objet" in l and l["objetId"] is None
    })
    speciales = sum(
        1 for ls in sortie.values() for l in ls if l["par"] == "special"
    )

    return {
        "lisezMoi": (
            "Qui évolue vers qui, et à quelle condition. DÉRIVÉ des tables de "
            "PokéAPI par outils/evolutions.py, avec les écarts de l'annexe "
            "« Faire évoluer son pokémon » appliqués ici — l'échange se fait au "
            "marché des dresseurs (contre une espèce précise : niveau 40), le bonheur réduit à cinq étoiles, chaque "
            "forme régionale dans sa lignée, au choix quand l'espèce de départ n'a pas de forme, sauf pour Hisui. NE PAS MODIFIER À LA MAIN."
        ),
        "source": "https://github.com/PokeAPI/pokeapi — data/v2/csv",
        "comment": "python3 outils/evolutions.py",
        "par": {
            "niveau": "un niveau à atteindre",
            "bonheur": "cinq étoiles de bonheur, puis un niveau de plus",
            "objet": "un objet à utiliser ; objetId est null s'il n'est pas au catalogue",
            "attaque": "connaître une attaque, puis un niveau de plus",
            "echange": "changer de dresseur au marché ; s'il porte un objet, celui qui l'envoie le donne",
            "special": "pas automatisable — « pourquoi » le dit, et le staff tranche",
        },
        "objetsAbsentsDuCatalogue": manquants,
        "compte": {
            "especes": len(sortie),
            "chemins": sum(len(v) for v in sortie.values()),
            "speciales": speciales,
            "objetsManquants": len(manquants),
        },
        #  POUR LES ŒUFS : Berserkatt vient du Miaouss de Galar, mais l'œuf
        #  d'une zone sauvage ne fait pas naître une forme régionale.
        "especeDeLaForme": {str(k): base_de[k] for k in sorted(base_de)},
        #  LES AUTRES FORMES QU'AUCUNE ÉVOLUTION NE DONNE (29 décembre) :
        #  Météno Noyau Rouge, Amphinobi Lien du Dresseur, Ursaking Lune
        #  Vermeille… Un œuf de ces formes remonte par leur ESPÈCE — sans
        #  ça, la remontée s'arrêtait sur elles et sortait un Amphinobi
        #  niveau 1. Les régionales n'y sont pas : elles ont leur règle.
        "formesSansParent": {
            str(f): esp
            for esp, fs in sorted(formes.items())
            for f in sorted(fs)
            if f not in base_de and f not in {l["vers"] for ls in sortie.values() for l in ls}
        },
        "evolutions": {str(k): v for k, v in sorted(sortie.items())},
    }


def main():
    fichier = R / "data/evolutions.json"
    texte = json.dumps(construire(), ensure_ascii=False, indent=1) + "\n"
    if "--verifier" in sys.argv:
        if not fichier.exists() or fichier.read_text() != texte:
            print("data/evolutions.json ne correspond plus à la source", file=sys.stderr)
            return 1
        print("data/evolutions.json : à jour.")
        return 0
    fichier.write_text(texte)
    compte = json.loads(texte)["compte"]
    print(f"data/evolutions.json écrit — {compte}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
