#!/usr/bin/env python3
"""Tire `data/vignettes-objets.json` de `data/sprites-couverture.json`.

    python3 outils/vignettes-objets.py            # écrit le fichier
    python3 outils/vignettes-objets.py --verifier # dit s'il est à jour

── POURQUOI UN SECOND FICHIER, PLUS PETIT ────────────────────────────

« Dans les deux bilans, je voudrais afficher les sprites des pokémons,
de ce que j'ai trouvé au sol, de ce que j'ai dans mon sac, de ce que
j'ai consommé. » — 3 décembre.

L'adresse d'une vignette d'objet est déjà connue : `outils/sprites.py`
la relève et la range dans `data/sprites-couverture.json`, avec le
commit épinglé du dépôt PokeAPI et la liste des slugs qui existent.

SEULEMENT CE FICHIER-LÀ PÈSE 615 Ko — 955 espèces, trois styles. Deux
endroits en ont besoin et aucun des deux ne peut le charger :

  · la relève, qui tourne toutes les cinq minutes et va chercher ses
    données par le réseau. Son module de sprites dit déjà pourquoi :
    « charger une carte de couverture de 955 entrées pour en lire deux
    coûterait un aller-retour par passage » ;

  · la page d'un sujet, qui n'en charge aucune aujourd'hui — elle
    fabrique l'adresse d'un sprite d'espèce à la main, parce que le
    chemin est régulier.

Pour les objets, le chemin n'est PAS régulier : il porte un commit, et
toutes les images n'existent pas. Il faut donc la carte — mais pas
toute.

CE FICHIER EST DÉRIVÉ, JAMAIS ÉCRIT À LA MAIN. Le garde-fou vérifie
qu'il dit la même chose que sa source : deux listes de slugs qui
divergent, ce serait une vignette qui marche en bilan et pas dans le
récapitulatif, ou l'inverse.
"""

import json
import pathlib
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
SOURCE = RACINE / "data" / "sprites-couverture.json"
CATALOGUE = RACINE / "data" / "objets.json"
CT = RACINE / "data" / "ct.json"
SORTIE = RACINE / "data" / "vignettes-objets.json"

#  La même table que `TYPE_EN_ANGLAIS` de `src/navigateur/ct-du-sac.ts`.
TYPE_EN_ANGLAIS = {
    "normal": "normal", "combat": "fighting", "vol": "flying", "poison": "poison",
    "sol": "ground", "roche": "rock", "insecte": "bug", "spectre": "ghost",
    "acier": "steel", "feu": "fire", "eau": "water", "plante": "grass",
    "electrik": "electric", "psy": "psychic", "glace": "ice", "dragon": "dragon",
    "tenebres": "dark", "fee": "fairy",
}

LISEZ_MOI = (
    "DÉRIVÉ de data/sprites-couverture.json par outils/vignettes-objets.py. "
    "Ne pas écrire à la main. Il existe parce que la couverture pèse 615 Ko "
    "et que deux lecteurs — la relève et la page d'un sujet — n'ont besoin "
    "que de ces trois lignes."
)


def tirer() -> dict:
    couverture = json.loads(SOURCE.read_text(encoding="utf-8"))
    objets = couverture.get("objets") or {}
    base = couverture.get("baseObjets")
    if not base or not objets.get("slugs"):
        raise SystemExit(
            "data/sprites-couverture.json ne porte pas « baseObjets » et "
            "« objets.slugs » — relance outils/sprites.py."
        )
    slugs = sorted(objets["slugs"])

    #  ── ET LA TABLE PAR IDENTIFIANT, POUR LA RELÈVE ──────────────────
    #
    #  Les deux lecteurs ne connaissent pas la même clé. Le navigateur
    #  reçoit les slugs dans `mon_sujet` (0100) ; la relève, elle,
    #  compose le bilan depuis le REGISTRE, qui compte par identifiant
    #  d'objet. Lui faire traduire id → slug voudrait dire une lecture
    #  de plus en base, par objet, à chaque bilan.
    #
    #  SEULS CEUX QUI ONT UNE IMAGE y entrent : la table dit « voici
    #  l'adresse », pas « voici l'objet ». Un identifiant absent se lit
    #  comme « pas de vignette », ce qui est exactement le cas.
    catalogue = json.loads(CATALOGUE.read_text(encoding="utf-8"))
    connus = set(slugs)
    par_id = {
        str(o["id"]): o["slug"]
        for o in catalogue["objets"]
        if o.get("slug") in connus
    }
    #  LES CT (26 décembre) : une fouille en donne, et son message veut
    #  leur image. PokéAPI n'a pas cent disques, il en a un par type.
    par_id.update({
        str(992000 + c["numero"]): f"tm-{TYPE_EN_ANGLAIS[c['type']]}"
        for c in json.loads(CT.read_text(encoding="utf-8"))["ct"]
        if f"tm-{TYPE_EN_ANGLAIS[c['type']]}" in connus
    })

    return {
        "lisezMoi": LISEZ_MOI,
        "base": base,
        "commit": couverture.get("commit"),
        #  TRIÉS, pour qu'une relève de `sprites.py` qui rend le même
        #  ensemble dans un autre ordre ne fasse pas un faux écart.
        "slugs": slugs,
        #  CEUX QUI N'EN ONT PAS, nommés. Un lecteur qui les connaît
        #  n'essaie pas de les charger, et ne fait donc pas une requête
        #  ratée par vignette absente, chez chaque visiteur.
        "manquants": sorted(objets.get("manquants") or []),
        "parIdentifiant": dict(sorted(par_id.items(), key=lambda kv: int(kv[0]))),
    }


def main() -> None:
    attendu = tirer()
    texte = json.dumps(attendu, ensure_ascii=False, indent=2) + "\n"
    if "--verifier" in sys.argv:
        if not SORTIE.exists():
            print("  ⚠ data/vignettes-objets.json manque")
            raise SystemExit(1)
        if SORTIE.read_text(encoding="utf-8") != texte:
            print(
                "  ⚠ data/vignettes-objets.json ne correspond plus à "
                "sprites-couverture.json — relance "
                "« python3 outils/vignettes-objets.py »"
            )
            raise SystemExit(1)
        print(f"  vignettes d'objets : à jour ({len(attendu['slugs'])} slugs)")
        return
    SORTIE.write_text(texte, encoding="utf-8")
    print(
        f"  data/vignettes-objets.json — {len(attendu['slugs'])} slug(s), "
        f"{len(attendu['manquants'])} sans image"
    )


if __name__ == "__main__":
    main()
