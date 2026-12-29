#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/sprites.py
#
#  Deux choses, et une seule raison.
#
#  LA RAISON. Le style du forum est Ultra-Soleil / Ultra-Lune, et ce sont
#  des gifs animés. Décidé le 2 octobre : animés en zone, figés au Pokédex.
#  Or on ne met pas un gif en pause — ni en CSS, ni en HTML. Il faut une
#  image fixe, et la seule qui raccorde exactement avec le sprite animé,
#  c'est sa PREMIÈRE IMAGE.
#
#  Mesuré le même jour : une page de Pokédex à 150 vignettes pèse 578 Ko
#  en images figées contre 14 Mo en gifs animés. C'est vingt-cinq fois
#  moins, et ça décide tout seul.
#
#  CE QU'IL PRODUIT
#    assets/sprites-figes/<style>/<id>.png   la première image, découpée
#    data/sprites-couverture.json            qui a quoi, dans quel style
#
#  POURQUOI UNE CARTE PLUTÔT QU'UN onerror. Aucun jeu de sprites ne couvre
#  les 444 espèces de Rhode : Ultra-Soleil en a 370, Noir/Blanc animé 393,
#  la génération III 201. Un repli côté navigateur coûterait une requête
#  ratée par image manquante et un clignotement à l'affichage, chez chaque
#  visiteur, à chaque page. Calculé une fois, il ne rate jamais — et c'est
#  ce qui permet d'écrire « 370 d'origine, 74 complétés » dans l'interface
#  sans l'estimer.
#
#  CE SCRIPT A BESOIN DU RÉSEAU, donc il ne tourne pas à chaque livraison.
#  On le relance quand on remonte le commit épinglé, et c'est tout.
#
#      python3 outils/sprites.py             les deux styles animés
#      python3 outils/sprites.py --style forum
# ════════════════════════════════════════════════════════════════════

import argparse
import concurrent.futures as cf
import glob
import http.client
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request

try:
    from PIL import Image
except ImportError:
    sys.exit("Il manque Pillow :  pip install Pillow")

#  Épinglé, jamais `@master`. La leçon est déjà payée sur ADWAD et elle
#  vaut autant pour un dépôt qu'on ne contrôle pas : jsDelivr sert une
#  branche avec sept jours de cache navigateur. Relevé le 2 octobre 2026.
COMMIT = "bfb75391935310368065096fa08c51e8970bc43e"
DEPOT = f"https://raw.githubusercontent.com/PokeAPI/sprites/{COMMIT}/sprites"
BASE = f"{DEPOT}/pokemon"

#  ── LES OBJETS ONT LEUR PROPRE COMMIT, DEPUIS LE 8 DÉCEMBRE ─────────
#
#  « le sprite de la Fleur Sucrée ne s'affiche plus ». Il ne s'affichait
#  pas : `sweet-apple.png` n'existe pas au commit ci-dessus, PokeAPI
#  l'ayant ajouté après. Les trente-trois autres répondaient.
#
#  DEUX COMMITS PLUTÔT QU'UN SEUL AVANCÉ : avancer celui des pokémon
#  voudrait dire revérifier neuf cent cinquante-cinq images pour
#  corriger une seule. Les trente-quatre objets, eux, ont été vérifiés
#  en 200 au commit ci-dessous le 8 décembre 2026.
COMMIT_OBJETS = "d7b009d97244ac1454f6ef44ed808ad5b9f8edab"

#  LES OBJETS SONT DANS UN AUTRE DOSSIER DU MÊME DÉPÔT, et leurs images
#  sont DÉJÀ des png fixes : rien à figer, rien à recopier chez nous. On
#  ne garde que la carte de ce qui existe — exactement pour la même
#  raison que pour les espèces : un repli `onerror` côté navigateur
#  coûterait une requête ratée et un clignotement à chaque vignette
#  absente, chez chaque visiteur, à chaque page.
BASE_OBJETS = (
    f"https://raw.githubusercontent.com/PokeAPI/sprites/{COMMIT_OBJETS}/sprites/items"
)

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _carte_existante():
    """La carte du passage précédent, pour pouvoir reprendre sans refaire."""
    chemin = os.path.join(RACINE, "data", "sprites-couverture.json")
    try:
        with open(chemin, encoding="utf-8") as f:
            return {
                style: contenu.get("especes", {})
                for style, contenu in json.load(f).get("styles", {}).items()
            }
    except (OSError, ValueError):
        return {}


DEJA_CONNUES = _carte_existante()

#  L'ordre compte : on prend le premier qui existe. Les noms de dossiers
#  sont relevés dans le dépôt, pas devinés — c'est `firered-leafgreen` et
#  `ultra-sun-ultra-moon`, et les sprites d'Ultra-Soleil sont des .gif.
STYLES = {
    "forum": {
        "titre": "Ultra-Soleil / Ultra-Lune",
        "anime": True,
        "sources": [
            ("versions/generation-vii/ultra-sun-ultra-moon", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    #  ── LE MÊME STYLE, EN CHROMATIQUE ─────────────────────────────
    #
    #  « Ce serait bien qu'il se tire à chaque rencontre aussi »
    #  — 23 novembre. Un chromatique qu'on ne voit pas n'est pas un
    #  chromatique : il lui faut son sprite, sinon la seule différence
    #  est une ligne de texte.
    #
    #  MÊMES SOURCES, MÊME ORDRE, avec `/shiny` au bout : PokéAPI range
    #  les variantes dans un sous-dossier de chaque version. Vérifié le
    #  23 novembre sur les trois chemins — ils répondent tous.
    #
    #  SEUL LE STYLE DU FORUM EN A UN. Les deux autres servent le
    #  Pokédex et la carte, où l'on montre l'espèce et pas l'individu ;
    #  un chromatique n'y a rien à faire, et ce serait deux mille
    #  images de plus pour personne.
    "forum-chromatique": {
        "titre": "Ultra-Soleil / Ultra-Lune, chromatique",
        "anime": True,
        "sources": [
            ("versions/generation-vii/ultra-sun-ultra-moon/shiny", "gif"),
            ("other/showdown/shiny", "gif"),
        ],
    },
    "retro": {
        "titre": "Rétro animé",
        "anime": True,
        "sources": [
            ("versions/generation-v/black-white/animated", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    "gba-ds": {
        "titre": "Époque GBA/DS",
        "anime": False,
        "sources": [
            ("versions/generation-iii/emerald", "png"),
            ("versions/generation-iii/firered-leafgreen", "png"),
            ("versions/generation-iii/ruby-sapphire", "png"),
            ("versions/generation-iv/platinum", "png"),
            ("versions/generation-iv/heartgold-soulsilver", "png"),
            ("versions/generation-iv/diamond-pearl", "png"),
            ("versions/generation-v/black-white/animated", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    #  ── UNE GÉNÉRATION PAR STYLE (22 décembre) ─────────────────────
    #
    #  « tu pourrais ajouter plus de générations dans le panneau ? »,
    #  puis « mets tout dans le panneau ». Les dossiers sont relevés
    #  dans l'arbre du dépôt au commit épinglé, pas devinés.
    #
    #  LE REPLI RESTE DANS LE MÊME GENRE DE DESSIN AUSSI LONGTEMPS QUE
    #  POSSIBLE. Rouge/Bleu n'a que 151 Pokémon : le 152ᵉ ne passe pas
    #  en 3D, il prend le pixel art de la génération suivante, puis de
    #  la suivante — la 3D de Showdown n'arrive qu'en dernier, pour les
    #  Pokémon qu'aucun pixel art n'a jamais dessinés.
    #
    #  LA 8ᵉ GÉNÉRATION MANQUE : le dépôt n'a d'Épée/Bouclier que des
    #  icônes de 68 px, pas des sprites.
    "gen1": {
        "titre": "Rouge / Bleu",
        "anime": False,
        "sources": [
            ("versions/generation-i/red-blue/transparent", "png"),
            ("versions/generation-ii/crystal/transparent", "png"),
            ("versions/generation-iii/emerald", "png"),
            ("versions/generation-iv/platinum", "png"),
            ("versions/generation-v/black-white/animated", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    "gen2": {
        "titre": "Cristal",
        "anime": True,
        "sources": [
            ("versions/generation-ii/crystal/animated", "gif"),
            ("versions/generation-iii/emerald/animated", "png"),
            ("versions/generation-iv/platinum/animated", "png"),
            ("versions/generation-v/black-white/animated", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    #  ÉMERAUDE EXISTE DEUX FOIS : `gba-ds`, fixe, choisi par des joueurs
    #  depuis octobre, et celui-ci, animé. « garde les deux pour
    #  émeraude ».
    "gen3": {
        "titre": "Émeraude animé",
        "anime": True,
        "sources": [
            ("versions/generation-iii/emerald/animated", "png"),
            ("versions/generation-iv/platinum/animated", "png"),
            ("versions/generation-v/black-white/animated", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    "gen4": {
        "titre": "Platine",
        "anime": True,
        "sources": [
            ("versions/generation-iv/platinum/animated", "png"),
            ("versions/generation-iv/heartgold-soulsilver/animated", "png"),
            ("versions/generation-v/black-white/animated", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    "gen6": {
        "titre": "X / Y",
        "anime": False,
        "sources": [
            ("versions/generation-vi/x-y", "png"),
            ("versions/generation-vi/omegaruby-alphasapphire", "png"),
            ("versions/generation-vii/ultra-sun-ultra-moon", "gif"),
            ("other/showdown", "gif"),
        ],
    },
    #  `other/home` AURAIT ÉTÉ LE REPLI NATUREL, et il pèse cent kilos
    #  par image (512 px) : une grille de Pokédex en ferait quinze
    #  mégas. Showdown, figé, pèse trois kilos.
    "gen9": {
        "titre": "Écarlate / Violet",
        "anime": False,
        "sources": [
            ("versions/generation-ix/scarlet-violet", "png"),
            ("other/showdown", "gif"),
        ],
    },
    "showdown": {
        "titre": "Showdown",
        "anime": True,
        "sources": [
            ("other/showdown", "gif"),
        ],
    },
}


def especes_de_rhode():
    """Les espèces du Pokédex de Rhode : les tables de faune ET celles
    qu'aucune zone ne porte.

    LE TROU, MESURÉ LE 6 NOVEMBRE 2026. Cette fonction ne lisait que les
    dix-sept tables de faune — « c'est la seule liste qui fasse foi ». Et
    c'était vrai pour les RENCONTRES, pas pour le Pokédex : les onze
    lignées fossiles et les cinquante formes régionales n'entrent dans
    aucune zone, et n'avaient donc aucun sprite figé ni aucune ligne dans
    la carte de couverture.

    Conséquence visible le jour même : six des soixante-six pokémon des
    équipes de champion rendaient une boîte vide — Rexillius, Aéroptéryx,
    Charkos, Dragmara, Armaldo et Feunard d'Alola. Toutes hors-nature.
    L'onglet des brèches et l'annexe des fossiles avaient le même trou.

    C'est EXACTEMENT la panne que `outils/hors-nature.py` a refermée dans
    le Pokédex, et elle était là aussi : une liste dérivée des tables de
    faune ne dit pas ce que le Pokédex contient, elle dit ce qui se
    promène. Deux outils avaient fait la même déduction ; un seul avait
    été corrigé."""
    vues = set()

    hors = os.path.join(RACINE, "data", "hors-nature.json")
    try:
        with open(hors, encoding="utf-8") as f:
            for e in json.load(f)["especes"]:
                vues.add(e["id"])
    except (OSError, ValueError, KeyError):
        #  ON NE S'ARRÊTE PAS, mais on le dit. Le fichier peut ne pas
        #  encore exister sur une vieille copie du dépôt ; une carte de
        #  couverture amputée de 71 espèces reste meilleure qu'aucune
        #  carte — à condition que personne ne croie qu'elle est
        #  complète.
        print(f"   ⚠ {os.path.relpath(hors, RACINE)} illisible — "
              "les espèces hors-nature n'auront pas de sprite")

    def parcourir(objet):
        if isinstance(objet, dict):
            for cle, valeur in objet.items():
                if cle == "espece" and isinstance(valeur, int):
                    vues.add(valeur)
                parcourir(valeur)
        elif isinstance(objet, list):
            for valeur in objet:
                parcourir(valeur)

    fichiers = sorted(glob.glob(os.path.join(RACINE, "data", "faune", "*.json")))
    if not fichiers:
        sys.exit("Aucun fichier dans data/faune/ — lancé depuis le bon dépôt ?")
    for chemin in fichiers:
        with open(chemin, encoding="utf-8") as f:
            parcourir(json.load(f))
    return sorted(vues)


def objets_du_catalogue():
    """Les objets du catalogue, avec leur slug PokeAPI.

    `data/objets.json` porte déjà le bon : « poke-ball », « great-ball ».

    LES FOSSILES N'EN SONT PAS, ET C'EST VOULU DEPUIS LE 7 DÉCEMBRE.
    Ils y sont entrés une heure ce jour-là, pour que la planche de t99
    cesse de montrer quinze cadres vides — puis ils en sont ressortis,
    parce que les images de la planche ne viennent plus de PokéAPI du
    tout : ce sont celles de Callista, dans `img/fossiles/`, et les
    quatre fossiles de Galar n'existent de toute façon pas au commit
    épinglé.

    CE QUI RESTE À FAIRE, et qui n'est pas ici : le SAC du carnet
    affiche encore ses objets par cette carte, donc un fossile y est
    sans vignette. Il faudra le brancher sur `img/fossiles/` comme la
    planche — avec la refonte du sac, qui est demandée par ailleurs.

    ── LES CENT CT N'ONT PAS CENT IMAGES ──────────────────────────────

    Elles en ont DIX-HUIT : chez PokéAPI, le disque d'une CT porte la
    couleur de son type, et s'appelle `tm-normal`, `tm-feu`… Mesuré le
    3 décembre : `tm95.png` rend 404, `tm-flying.png` rend 200. C'est
    aussi ce que font les jeux, où l'on reconnaît une CT à sa couleur
    avant d'avoir lu son numéro.

    LES TYPES SONT EN ANGLAIS DANS LE NOM DU FICHIER, et `ct.json` les
    porte en français : la table de correspondance est dans
    `src/navigateur/ct-du-sac.ts`, qui compose le slug côté navigateur.
    Ici on ne fait que relever ce qui existe."""
    chemin = os.path.join(RACINE, "data", "objets.json")
    with open(chemin, encoding="utf-8") as f:
        contenu = json.load(f)
    liste = contenu["objets"] if isinstance(contenu, dict) else contenu
    slugs = {
        o["slug"] for o in liste if isinstance(o.get("slug"), str) and o["slug"] != ""
    }
    slugs |= {f"tm-{t}" for t in TYPES_EN_ANGLAIS}
    return sorted(slugs)


#  Les dix-huit types, du nom que PokéAPI leur donne. L'ordre est celui
#  du Pokédex, et il ne sert qu'à rendre la liste lisible.
TYPES_EN_ANGLAIS = (
    "normal", "fighting", "flying", "poison", "ground", "rock", "bug", "ghost",
    "steel", "fire", "water", "grass", "electric", "psychic", "ice", "dragon",
    "dark", "fairy",
)


def traiter_objet(slug):
    """Vrai si l'image de cet objet existe chez PokeAPI."""
    return slug, telecharger(f"{BASE_OBJETS}/{slug}.png") is not None


def telecharger(url, essais=4):
    """Rend les octets, ou None si l'image n'existe pas.

    Un 404 est un résultat ATTENDU — c'est précisément ce qu'on cherche à
    cartographier — donc il ne lève pas et ne se réessaie pas.

    Le reste se réessaie. Près de neuf cents requêtes d'affilée, et il
    suffit d'une connexion coupée au six centième pour perdre tout le
    passage. C'est arrivé au premier essai du 2 octobre."""
    attente = 1.0
    for essai in range(essais):
        try:
            with urllib.request.urlopen(url, timeout=40) as reponse:
                return reponse.read()
        except urllib.error.HTTPError as erreur:
            if erreur.code == 404:
                return None
            if erreur.code < 500 or essai == essais - 1:
                raise
        except (urllib.error.URLError, http.client.HTTPException, OSError):
            if essai == essais - 1:
                raise
        time.sleep(attente)
        attente *= 2
    return None


def resoudre(espece, style):
    """La première source qui a cette espèce, avec ses octets."""
    for dossier, extension in STYLES[style]["sources"]:
        chemin = f"{dossier}/{espece}.{extension}"
        octets = telecharger(f"{BASE}/{chemin}")
        if octets is not None:
            return chemin, extension, octets
    #  LE DERNIER RECOURS, L'IMAGE PAR DÉFAUT DE POKÉAPI (29 décembre) :
    #  Famignol Famille de Trois n'est dans aucun dossier de version ni
    #  chez Showdown. Une image d'un autre style vaut mieux qu'une case
    #  vide dans tous les styles sauf un.
    chemin = f"{espece}.png"
    octets = telecharger(f"{BASE}/{chemin}")
    if octets is not None:
        return chemin, "png", octets
    return None, None, None


def figer(octets, destination):
    """La première image du gif, en png. `seek(0)` est explicite : Pillow
    ouvre déjà sur la première, mais l'écrire dit que c'est un choix."""
    image = Image.open(io.BytesIO(octets))
    image.seek(0)
    image = image.convert("RGBA")
    #  RECADRÉE AU PLUS PRÈS (22 décembre) : le canevas d'un gif est
    #  souvent bien plus grand que le Pokémon. Voir
    #  `outils/recadrer-sprites.py`, qui rattrape les fichiers existants.
    boite = image.getbbox()
    if boite is not None:
        image = image.crop(boite)
    #  ÉCARLATE/VIOLET DESSINE EN 256 px. Une case de forum en fait 56 :
    #  au-delà de 128, on ne garde que du poids.
    if max(image.size) > 128:
        r = 128 / max(image.size)
        image = image.resize((round(image.width * r), round(image.height * r)), Image.LANCZOS)
    image.save(destination, "PNG", optimize=True)
    return os.path.getsize(destination)


def traiter(espece, style, reprendre=True):
    #  Reprise : un passage interrompu ne doit pas tout recommencer. Si
    #  l'image figée est déjà là ET que la carte sait d'où elle vient, on
    #  passe. Supprimer assets/sprites-figes/<style>/ force un passage neuf.
    deja = os.path.join(RACINE, "assets", "sprites-figes", style, f"{espece}.png")
    if reprendre and os.path.exists(deja):
        connue = DEJA_CONNUES.get(style, {}).get(str(espece))
        if connue:
            return espece, dict(connue)

    chemin, extension, octets = resoudre(espece, style)
    if octets is None:
        return espece, {"manquant": True}

    fiche = {"source": chemin}
    #  UN PNG PEUT ÊTRE ANIMÉ : Émeraude, Platine et Heartgold rangent
    #  leurs animations en APNG, dans un dossier `animated`. Il se fige
    #  comme un gif — sinon une grille de Pokédex se mettrait à bouger.
    #  ET UN PNG FIXE SE COPIE AUSSI, RECADRÉ (22 décembre) : Rouge/Bleu
    #  pose un Pokémon de 40 px sur une toile de 96, Écarlate/Violet sur
    #  256. Servi tel quel, il tombait au quart de sa case. Seuls les
    #  styles fixes sont concernés : les animés ont déjà leur figé.
    #  L'image par défaut (le dernier recours, sans dossier) se copie
    #  aussi : les pages qui lisent `sprites-figes/<style>/<id>.png` en
    #  direct la trouveraient sinon en 404.
    if (extension == "gif" or "/animated" in chemin or not STYLES[style]["anime"]
            or "/" not in chemin):
        dossier = os.path.join(RACINE, "assets", "sprites-figes", style)
        os.makedirs(dossier, exist_ok=True)
        poids = figer(octets, os.path.join(dossier, f"{espece}.png"))
        fiche["fige"] = f"assets/sprites-figes/{style}/{espece}.png"
        fiche["poids_fige"] = poids
    else:
        #  Déjà fixe : rien à figer, le Pokédex sert la même image.
        fiche["fige"] = chemin
    return espece, fiche


def main():
    arguments = argparse.ArgumentParser(description=__doc__)
    arguments.add_argument("--style", choices=list(STYLES), action="append")
    arguments.add_argument(
        "--objets-seulement",
        action="store_true",
        help="ne refait que la carte des objets — trente-quatre requêtes",
    )
    options = arguments.parse_args()
    styles = [] if options.objets_seulement else (options.style or ["forum", "retro"])

    especes = especes_de_rhode()
    print(f"{len(especes)} espèces dans les tables de faune de Rhode\n")

    carte = {
        "commit": COMMIT,
        "commitObjets": COMMIT_OBJETS,
        "base": BASE,
        "baseObjets": BASE_OBJETS,
        "styles": {},
    }
    #  Relancer un seul style ne doit pas effacer la carte des autres.
    try:
        with open(os.path.join(RACINE, "data", "sprites-couverture.json"), encoding="utf-8") as f:
            ancienne = json.load(f)
        if ancienne.get("commit") == COMMIT:
            carte["styles"] = ancienne.get("styles", {})
    except (OSError, ValueError):
        pass

    for style in styles:
        print(f"── {STYLES[style]['titre']} ─────────────────────────")
        with cf.ThreadPoolExecutor(16) as groupe:
            resultats = dict(groupe.map(lambda e: traiter(e, style), especes))

        manquants = [e for e, f in resultats.items() if f.get("manquant")]
        figes = [f for f in resultats.values() if "poids_fige" in f]
        origine = sum(
            1
            for f in resultats.values()
            if not f.get("manquant") and f["source"].startswith(STYLES[style]["sources"][0][0])
        )

        carte["styles"][style] = {
            "titre": STYLES[style]["titre"],
            "anime": STYLES[style]["anime"],
            "especes": {str(e): f for e, f in resultats.items() if not f.get("manquant")},
            "manquants": manquants,
        }

        print(f"   d'origine        {origine}/{len(especes)}")
        print(f"   complétés        {len(especes) - origine - len(manquants)}")
        print(f"   introuvables     {len(manquants)}")
        if figes:
            total = sum(f["poids_fige"] for f in figes)
            print(f"   figés            {len(figes)} png · {total // 1024} Ko")
        print()

    # ── les objets ──────────────────────────────────────────────────
    print("── Les objets du catalogue ──────────────────────────")
    slugs = objets_du_catalogue()
    with cf.ThreadPoolExecutor(8) as groupe:
        trouves = dict(groupe.map(traiter_objet, slugs))
    absents = sorted(s for s, ok in trouves.items() if not ok)
    carte["objets"] = {
        "titre": "Objets du catalogue",
        "slugs": sorted(s for s, ok in trouves.items() if ok),
        "manquants": absents,
    }
    print(f"   trouvés          {len(slugs) - len(absents)}/{len(slugs)}")
    if absents:
        print(f"   introuvables     {absents}")
    print()

    destination = os.path.join(RACINE, "data", "sprites-couverture.json")
    with open(destination, "w", encoding="utf-8") as f:
        json.dump(carte, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    print(f"carte écrite : {os.path.relpath(destination, RACINE)}")


if __name__ == "__main__":
    main()
