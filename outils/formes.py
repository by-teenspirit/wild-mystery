#!/usr/bin/env python3
"""Le catalogue des formes : chaque espèce du Pokédex de Rhode, ses formes et ses sexes.

POURQUOI CE FICHIER EXISTE
──────────────────────────
« pour chaque pokémon, y'a le pokedex classique et le pokedex où on a
toutes les formes donc pour chaque pokémon avec des formes différentes, au
clic, on affiche en onglet les différentes formes (mâles, femelles, formes
spéciales), si on a un Caninos mâle mais pas femelle, ne pas afficher le
Caninos femelle comme obtenu » — Callista, 29 décembre 2026. Et, pour les
formes qu'on n'avait pas encore : « Toutes ».

DEUX SORTES DE FORMES, ET ELLES NE VIVENT PAS AU MÊME ENDROIT
────────────────────────────────────────────────────────────
· UNE FORME QUI EST UNE ESPÈCE à part dans le jeu — Rattata d'Alola,
  Motisma Chaleur, Météno Noyau Rouge : elle a ses types, ses attaques,
  sa ligne dans les zones. Son identifiant est son `pokemon.id` (> 10000),
  comme depuis le 5 octobre, et `pokemon.espece_id` la porte.
· UNE FORME QUI N'EST QU'UNE APPARENCE — Zarbi B, Vivaldaim Été,
  Prismillon Motif Banquise, Charmilly : même espèce, mêmes chiffres.
  Elle se tire à l'arrivée du Pokémon et se garde dans `pokemon.forme`
  (migration 0200). C'est la table `forme_possible`, écrite par ce script
  entre les marqueurs de la migration.

LES SEXES NE SONT PAS DES FORMES. Mistigrix femelle a un identifiant à
part chez PokéAPI (10025), mais c'est une Mistigrix : le Pokédex la montre
dans sa case ♀, avec son image. Pareil pour les images « female/ » des
espèces qui changent selon le sexe (Pikachu, Hippopotas…).

LES IMAGES SONT VÉRIFIÉES, PAS DEVINÉES. Mothim Cape Sable n'a pas
d'image à lui au commit épinglé (`414-sandy.png` : 404) : la forme garde
alors l'image de l'espèce, plutôt qu'une requête ratée chez chaque joueur.

    python3 outils/formes.py              écrit data/formes.json et la migration
    python3 outils/formes.py --verifier   hors réseau, rend 1 s'il a dérivé
"""
from __future__ import annotations

import csv
import json
import pathlib
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

R = pathlib.Path(__file__).resolve().parent.parent
CSV = pathlib.Path("/tmp/pokeapi")
SORTIE = R / "data" / "formes.json"
COMMIT = "bfb75391935310368065096fa08c51e8970bc43e"
IMAGES = f"https://raw.githubusercontent.com/PokeAPI/sprites/{COMMIT}/sprites/pokemon"
MIGRATION_GLOB = "*_les_formes.sql"
DEBUT = "--  ▼▼▼ LIGNES ÉCRITES PAR outils/formes.py ▼▼▼"
FIN = "--  ▲▲▲ FIN DES LIGNES ÉCRITES ▲▲▲"

#  Ce qui n'est pas une forme qu'on possède : les états de combat
#  (`is_battle_only`), les Méga, les Gigamax, les Totem, les Pikachu à
#  casquette ou en costume, les partenaires de Let's Go.
EXCLUS = ("totem", "-cap", "cosplay", "rock-star", "belle", "pop-star", "phd",
          "libre", "starter", "gmax", "-mega")
#  Météno : la carapace « Météore » est la même pour les sept couleurs.
#  On garde la forme Météore de l'espèce, et les sept NOYAUX, qui sont ce
#  qui distingue un Météno d'un autre.
METEORES = {10130, 10131, 10132, 10133, 10134, 10135}
#  Les noms que PokéAPI ne donne pas en français.
NOMS = {
    "mothim-plant": "Cape Plante", "mothim-sandy": "Cape Sable", "mothim-trash": "Cape Déchet",
    "greninja-battle-bond": "Lien du Dresseur", "rockruff-own-tempo": "Tempo Perso",
}
#  Les poids du tirage, quand une forme n'est pas aussi courante qu'une
#  autre. Le reste vaut 10.
POIDS = {
    #  Les deux motifs de Prismillon qu'on n'obtenait que par un événement.
    "fancy": 1, "poke-ball": 1,
    #  Couafarel naît sauvage ; les coupes sont rares.
    "furfrou-natural": 90,
    #  Pichu Troizépi, l'événement de Platine.
    "pichu-spiky-eared": 1, "pichu": 99,
}
SAISONS = {"spring", "summer", "autumn", "winter"}


def lire(nom: str) -> list[dict]:
    with (CSV / nom).open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def existe(chemin: str) -> bool:
    req = urllib.request.Request(f"{IMAGES}/{chemin}.png", method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200
    except Exception:
        return False


def construire() -> tuple[dict, list[tuple]]:
    dex = json.loads((R / "data/pokedex-carnet.json").read_text(encoding="utf-8"))["especes"]
    noms_rhode = {e["id"]: e["nom"] for e in dex}
    pk = {int(r["id"]): r for r in lire("pokemon.csv")}
    espece_de = {i: int(r["species_id"]) for i, r in pk.items()}
    sp = {int(r["id"]): r for r in lire("pokemon_species.csv")}
    fr_form = {int(r["pokemon_form_id"]): r["form_name"]
               for r in lire("pokemon_form_names.csv") if r["local_language_id"] == "5"}
    especes = sorted({espece_de.get(e["id"], e["id"]) for e in dex})
    au_dex = set(especes)
    ids_du_dex = {e["id"] for e in dex}

    par_espece: dict[int, list[dict]] = {}
    femelle_id: dict[int, int] = {}
    femelle_forme: dict[int, str] = {}
    for f in lire("pokemon_forms.csv"):
        p = int(f["pokemon_id"])
        s = espece_de.get(p)
        if s not in au_dex or f["is_battle_only"] == "1" or f["is_mega"] == "1":
            continue
        ident, cle = f["identifier"], f["form_identifier"]
        if any(x in ident for x in EXCLUS) or p in METEORES:
            continue
        #  LES SEXES : une forme « female » est l'image de la femelle.
        if cle == "female":
            if p != s:
                femelle_id[s] = p
            else:
                femelle_forme[s] = f"{s}-female"
            continue
        if cle == "male":
            cle = ""
        separee = p != s
        par_espece.setdefault(s, []).append({
            "cle": cle,
            "nom": NOMS.get(ident) or fr_form.get(int(f["id"]), "") or "",
            "id": p,
            #  Une apparence se tire ; une espèce à part se croise.
            "forme": "" if separee or f["is_default"] == "1" and not cle else cle,
            "image": str(p) if separee or f["is_default"] == "1" else f"{s}-{cle}",
            "defaut": f["is_default"] == "1" and not separee,
            "ident": ident,
        })

    #  UNE APPARENCE SANS NOM FRANÇAIS prend celui de la même clé ailleurs :
    #  Lépidonille et Pérégrain n'ont pas de nom pour leurs vingt motifs,
    #  Prismillon si.
    nom_de_cle: dict[str, str] = {}
    for liste in par_espece.values():
        for x in liste:
            if x["cle"] and x["nom"]:
                nom_de_cle.setdefault(x["cle"], x["nom"])
    for liste in par_espece.values():
        for x in liste:
            if x["cle"] and not x["nom"]:
                x["nom"] = nom_de_cle.get(x["cle"], "")

    #  Les apparences par défaut qui portent un nom (Zarbi A, Cheniti Cape
    #  Plante) SONT une forme tirée : leur clé reste écrite.
    #  SAUF quand l'espèce a des formes à part : Lougaroc Diurne,
    #  Bargantua Motif Rouge, Météno Météore sont l'espèce elle-même, et
    #  leurs autres formes se croisent, elles ne se tirent pas.
    #  Floette, elle, a des couleurs ET une forme à part (Éternelle) :
    #  ses couleurs restent des apparences, Fleur Rouge comprise.
    for s, liste in par_espece.items():
        apparences = any(x["id"] == s and not x["defaut"] for x in liste)
        for x in liste:
            if x["defaut"]:
                x["forme"] = x["cle"] if apparences else ""

    #  ── LES IMAGES, VÉRIFIÉES ────────────────────────────────────────
    a_verifier = sorted({x["image"] for l in par_espece.values() for x in l if "-" in x["image"]}
                        | {f"female/{s}" for s in especes if sp[s]["has_gender_differences"] == "1"}
                        | set(femelle_forme.values()))
    with ThreadPoolExecutor(16) as ex:
        trouvees = dict(zip(a_verifier, ex.map(existe, a_verifier)))

    sortie_especes: dict[str, dict] = {}
    lignes_sql: list[tuple] = []
    for s in especes:
        taux = int(sp[s]["gender_rate"])
        sexes = "" if taux < 0 else "m" if taux == 0 else "f" if taux == 8 else "mf"
        fiche: dict = {"sexes": sexes}
        if s in femelle_id:
            fiche["femelle"] = str(femelle_id[s])
        elif trouvees.get(f"female/{s}"):
            fiche["femelle"] = f"female/{s}"
        elif trouvees.get(femelle_forme.get(s, "")):
            fiche["femelle"] = femelle_forme[s]
        liste = par_espece.get(s, [])
        #  Seules les formes que Rhode porte : une espèce à part qui n'est
        #  ni dans une zone, ni dans une brèche, ni par évolution n'existe
        #  pas ici (Darumacho de Galar en mode Transe est un état).
        liste = [x for x in liste if x["forme"] or x["id"] in ids_du_dex]
        if len(liste) > 1:
            formes = []
            for x in liste:
                image = x["image"] if "-" not in x["image"] or trouvees.get(x["image"]) else str(s)
                #  LE NOM DE LA FORME, PAS CELUI DE L'ESPÈCE : l'onglet est déjà
                #  dans la fiche de Tauros, « Race Combative » suffit à le dire.
                nom = (x["nom"] or ("Normale" if x["id"] == s else noms_rhode.get(x["id"]))
                       or "Normale").replace("’", "'")
                formes.append({"nom": nom, "id": x["id"], "forme": x["forme"], "image": image})
                #  LA FORME HABITUELLE SE TIRE AUSSI quand les autres sont des
                #  apparences (Pichu, et sa rare oreille Troizépi) : sinon le
                #  tirage ne connaîtrait que l'exception.
                tiree = x["forme"] or (
                    x["id"] == s and any(y["forme"] for y in liste if y is not x)
                )
                if tiree:
                    saison = x["forme"] if x["forme"] in SAISONS and s in (585, 586) else None
                    poids = POIDS.get(x["forme"], POIDS.get(x["ident"], 10))
                    lignes_sql.append((s, x["forme"], x["nom"] or "Normale", poids, saison))
            fiche["formes"] = formes
        sortie_especes[str(s)] = fiche
    return {
        "_": (
            "Les formes et les sexes de chaque espèce du Pokédex de Rhode. DÉRIVÉ des "
            "tables de PokéAPI par outils/formes.py, images vérifiées au commit épinglé. "
            "Ne pas modifier à la main. `formes` n'est écrit que pour une espèce qui en a "
            "plusieurs ; `forme` vide = une espèce à part (son `id`), sinon une apparence "
            "tirée à l'arrivée et gardée dans pokemon.forme ; `femelle` est l'image de la "
            "femelle quand elle diffère."
        ),
        "images": IMAGES,
        "especes": sortie_especes,
    }, lignes_sql


def texte(v) -> str:
    return "null" if v is None else "'" + str(v).replace("'", "''") + "'"


def bloc(lignes: list[tuple]) -> str:
    corps = ",\n".join(
        f"  ({s}, {texte(f)}, {texte(n)}, {p}, {texte(sa)})" for s, f, n, p, sa in lignes
    )
    return (
        f"{DEBUT}\n"
        "insert into forme_possible (espece_id, forme, nom, poids, saison)\nvalues\n"
        f"{corps}\n"
        "on conflict (espece_id, forme) do update\n"
        "  set nom = excluded.nom, poids = excluded.poids, saison = excluded.saison;\n"
        f"{FIN}"
    )


def main() -> int:
    migration = next((R / "supabase" / "migrations").glob(MIGRATION_GLOB))
    if "--verifier" in sys.argv:
        #  HORS RÉSEAU : on relit les apparences du fichier et on vérifie
        #  que la migration les porte toutes.
        d = json.loads(SORTIE.read_text(encoding="utf-8"))
        attendues = {(int(s), f["forme"]) for s, e in d["especes"].items()
                     for f in e.get("formes", []) if f["forme"]}
        actuel = migration.read_text(encoding="utf-8")
        corps = actuel[actuel.index(DEBUT):actuel.index(FIN, actuel.index(DEBUT))]
        manquent = [f"{s}/{f}" for s, f in sorted(attendues)
                    if f"({s}, {texte(f)}," not in corps]
        if manquent:
            print(f"{migration.name} ne porte pas {len(manquent)} forme(s) : {manquent[:5]}")
            return 1
        print(f"formes : {len(d['especes'])} espèces, {len(attendues)} apparences, "
              f"{migration.name} d'accord.")
        return 0
    donnees, lignes = construire()
    SORTIE.write_text(json.dumps(donnees, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    actuel = migration.read_text(encoding="utf-8")
    debut = actuel.index(DEBUT)
    fin = actuel.index(FIN, debut) + len(FIN)
    migration.write_text(actuel[:debut] + bloc(lignes) + actuel[fin:], encoding="utf-8")
    avec = sum(1 for e in donnees["especes"].values() if "formes" in e)
    print(f"data/formes.json : {len(donnees['especes'])} espèces, {avec} avec des formes, "
          f"{len(lignes)} apparences tirées ; {migration.name} réécrite.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
