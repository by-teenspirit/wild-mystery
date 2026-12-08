#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/descriptions-objets.py — ce que fait chaque objet, en français
#
#      python3 outils/descriptions-objets.py          vérifie
#      python3 outils/descriptions-objets.py --ecrire relève et écrit
#
#  Écrit `data/descriptions-objets.json`.
#
#  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
#
#  « Normalement, il faudrait aussi afficher la description. »
#  — 8 décembre 2026, sur la boutique.
#
#  Le catalogue ne portait que le nom, la famille et le prix. Une
#  boutique qui montre « Filet Ball — 1000 ₽ » sans dire ce que fait un
#  Filet Ball demande au joueur d'aller chercher ailleurs.
#
#  ── D'OÙ VIENT LE TEXTE, ET POURQUOI PAS D'AILLEURS ─────────────────
#
#  Des MÊMES TABLES que les effets des CT : `data/ct.json` les tient de
#  `PokeAPI/pokeapi`, `data/v2/csv`, depuis le 4 décembre. On prend ici
#  `item_flavor_text.csv`, en FRANÇAIS (`language_id` 5), à la version
#  la plus récente de chaque objet.
#
#  CE N'EST DONC PAS DU TEXTE ÉCRIT POUR L'OCCASION. Callista l'a dit
#  et redit : le texte du forum est le sien. Une description inventée
#  par une machine entre deux descriptions officielles se verrait.
#
#  ── CE QUI N'EN A PAS, ET C'EST NORMAL ──────────────────────────────
#
#  Les CINQ BONS — « Bon pour une CT », « Bon pour un objet rare »… —
#  sont des inventions du forum : PokéAPI ne les connaît pas. Ils sont
#  tous HORS BOUTIQUE, donc aucun ne s'affiche ici. Le jour où l'un
#  d'eux se vendra, c'est Callista qui écrira sa ligne.
#
#  ── LE FICHIER EST COMMITÉ ──────────────────────────────────────────
#
#  Comme `data/ct.json`. Le CSV d'amont pèse seize méga-octets et le CI
#  n'a pas à le retélécharger pour afficher trente-quatre phrases.
# ════════════════════════════════════════════════════════════════════

from __future__ import annotations

import csv
import io
import json
import pathlib
import sys
import urllib.request

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "data" / "descriptions-objets.json"

CSV = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"

#  LE FRANÇAIS. `language_id` 5 dans `languages.csv` — 9 est l'anglais,
#  1 le japonais. Relevé le 8 décembre 2026.
FRANCAIS = "5"


def catalogue() -> tuple[dict[str, str], set[str]]:
    """Le slug de chaque objet, et ceux qui sont en vente."""
    d = json.loads((RACINE / "data" / "objets.json").read_text(encoding="utf-8"))
    noms = {o["slug"]: o["nom"] for o in d["objets"] + d.get("horsBoutique", [])}
    vendus = {o["slug"] for o in d["objets"] if o.get("enVente")}
    return noms, vendus


def _telecharger(nom: str) -> str:
    with urllib.request.urlopen(f"{CSV}/{nom}", timeout=120) as r:
        return r.read().decode("utf-8")


def relever() -> dict[str, str]:
    """Une phrase par slug, la plus récente que PokéAPI donne en français."""
    noms, _ = catalogue()

    ids: dict[str, int] = {}
    for r in csv.DictReader(io.StringIO(_telecharger("items.csv"))):
        if r["identifier"] in noms:
            ids[r["identifier"]] = int(r["id"])

    voulus = {i: s for s, i in ids.items()}
    #  LA PLUS RÉCENTE : `version_group_id` croît avec les générations,
    #  et les formulations changent. Prendre la première venue
    #  mélangerait du texte de 2004 et du texte de 2022 dans la même
    #  liste.
    meilleure: dict[int, tuple[int, str]] = {}
    for r in csv.DictReader(io.StringIO(_telecharger("item_flavor_text.csv"))):
        if r["language_id"] != FRANCAIS:
            continue
        i = int(r["item_id"])
        if i not in voulus:
            continue
        v = int(r["version_group_id"])
        if i not in meilleure or v > meilleure[i][0]:
            meilleure[i] = (v, r["flavor_text"])

    #  LES RETOURS À LA LIGNE DU JEU N'ONT RIEN À FAIRE ICI : ils
    #  découpaient le texte pour une boîte de dialogue de Game Boy.
    return {
        voulus[i]: " ".join(texte.split())
        for i, (_, texte) in sorted(meilleure.items())
    }


def ecrire() -> int:
    noms, vendus = catalogue()
    textes = relever()
    sans = sorted(vendus - set(textes))
    if sans:
        print("en vente et sans description : " + ", ".join(noms[s] for s in sans),
              file=sys.stderr)
        return 1
    SORTIE.write_text(
        json.dumps(
            {
                "lisezMoi":
                    "Ce que fait chaque objet, en français. DÉRIVÉ de "
                    "PokéAPI (data/v2/csv, item_flavor_text, language_id 5) "
                    "par outils/descriptions-objets.py, à la version la plus "
                    "récente de chaque objet. Les cinq bons du forum n'y "
                    "sont pas : PokéAPI ne les connaît pas, et ils sont hors "
                    "boutique. NE PAS MODIFIER À LA MAIN.",
                "source": CSV,
                "descriptions": textes,
            },
            ensure_ascii=False,
            indent=1,
        ) + "\n",
        encoding="utf-8",
    )
    longueurs = sorted(len(t) for t in textes.values())
    print(f"   descriptions : {len(textes)} objets, "
          f"{longueurs[0]} à {longueurs[-1]} caractères")
    return 0


def verifier() -> int:
    """Chaque objet en vente a sa phrase, sans aller sur le réseau."""
    noms, vendus = catalogue()
    if not SORTIE.exists():
        print(f"{SORTIE.name} manque — lance « python3 "
              "outils/descriptions-objets.py --ecrire »", file=sys.stderr)
        return 1
    d = json.loads(SORTIE.read_text(encoding="utf-8"))["descriptions"]
    sans = sorted(vendus - set(d))
    if sans:
        print("en vente et sans description : " + ", ".join(noms[s] for s in sans),
              file=sys.stderr)
        return 1
    #  UNE DESCRIPTION POUR UN OBJET QUI N'EXISTE PLUS est du poids mort
    #  qui finit par mentir : on la signale aussi.
    orphelines = sorted(set(d) - set(noms))
    if orphelines:
        print("description sans objet : " + ", ".join(orphelines), file=sys.stderr)
        return 1
    print(f"   descriptions : {len(d)} objets, tous ceux en vente en ont une")
    return 0


if __name__ == "__main__":
    sys.exit(ecrire() if "--ecrire" in sys.argv else verifier())
