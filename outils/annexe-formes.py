#!/usr/bin/env python3
"""Écrit, dans l'annexe 12, la partie « Les formes spéciales ».

« dans cette annexe, tu vas aussi présenter toutes les formes spéciales et
comment les obtenir. (les formes classiques mâles/femelles y'a pas
besoin) » — Callista, 29 décembre 2026.

LA LISTE SE DÉRIVE, ELLE NE S'ÉCRIT PAS. Elle vient de `data/formes.json`
(ce qui existe), de `data/pokedex-carnet.json` et `data/hors-nature.json`
(où on la trouve), et de `data/evolutions.json` (de quoi elle naît).
Écrite à la main, elle serait fausse à la première forme ajoutée.

Le reste du corps de l'annexe est rédigé par Callista : ce script n'écrit
qu'entre ses deux marqueurs.

    python3 outils/annexe-formes.py             réécrit la partie
    python3 outils/annexe-formes.py --verifier  rend 1 si elle a dérivé
"""
from __future__ import annotations

import html
import json
import pathlib
import sys

R = pathlib.Path(__file__).resolve().parent.parent
PAGE = R / "pages" / "annexe-elever-ses-pokemon.html"
DEBUT = "<!-- ▼ LES FORMES, ÉCRITES PAR outils/annexe-formes.py ▼ -->"
FIN = "<!-- ▲ FIN DES FORMES ▲ -->"


def lire(nom: str) -> dict:
    return json.loads((R / "data" / nom).read_text(encoding="utf-8"))


def e(s: str) -> str:
    return html.escape(s, quote=False)


def construire() -> str:
    formes = lire("formes.json")["especes"]
    dex = lire("pokedex-carnet.json")
    noms = lire("especes.json")["especes"]
    zones = {z["forumId"]: z["nom"] for z in dex["zones"]}
    ou = {x["id"]: x for x in dex["especes"]}
    hors = {x["id"]: x for x in lire("hors-nature.json")["especes"]}
    evo = lire("evolutions.json")["evolutions"]
    parents: dict[int, list[tuple[int, dict]]] = {}
    for de, ls in evo.items():
        for l in ls:
            parents.setdefault(l["vers"], []).append((int(de), l))

    def comment_par_evolution(f: dict) -> str | None:
        sauve = ou.pop(f["id"], None)
        try:
            dit = comment(0, f)
        finally:
            if sauve is not None:
                ou[f["id"]] = sauve
        return dit if dit.startswith("en ") else None

    def comment(base: int, f: dict) -> str:
        """Où l'on trouve une forme à part."""
        x = ou.get(f["id"], {})
        if x.get("zone") is not None:
            return f"dans la zone {zones.get(x['zone'], '?')}"
        h = hors.get(f["id"], {})
        if h.get("origine") == "breche":
            return "par une brèche interdimensionnelle"
        venues = parents.get(f["id"], [])
        if venues:
            de, l = venues[0]
            bout = noms.get(str(de), str(de))
            if f["id"] == 10257:
                return f"en faisant évoluer {bout} : une chance sur cent"
            if f["id"] == 10255:
                return f"en faisant évoluer {bout} : une chance sur cent"
            if l.get("nature"):
                return f"en faisant évoluer {bout} d'une nature « Grave »"
            if l.get("forme"):
                cape = next((y["nom"] for y in formes.get(str(de), {}).get("formes", [])
                             if y["forme"] == l["forme"]), l["forme"])
                return f"en faisant évoluer {bout} en {cape}"
            if l.get("par") == "echange":
                return f"en échangeant {bout}"
            if l.get("moment"):
                return f"en faisant évoluer {bout} la {l['moment']}" if l["moment"] == "nuit" \
                    else f"en faisant évoluer {bout} le jour"
            return f"en faisant évoluer {bout}"
        if f["id"] == 10257 or f["id"] == 10255:
            return "par évolution, une chance sur cent"
        return "on ne sait pas encore"

    zones_l, breches_l, evos_l, appar_l = [], [], [], []
    for base_s, fiche in sorted(formes.items(), key=lambda kv: (ou.get(int(kv[0]), {}).get("no", 0))):
        base = int(base_s)
        liste = fiche.get("formes", [])
        if len(liste) < 2:
            continue
        #  LE NOM DE L'ESPÈCE, pas celui de sa forme habituelle : Rhode
        #  appelle 741 « Plumeline Flamenco ». Le préfixe commun des noms
        #  de ses formes à part le rend (« Plumeline »).
        candidats = [noms.get(str(f["id"]), "") for f in liste if str(f["id"]) in noms]
        nom = noms.get(base_s, base_s)
        if len(candidats) > 1:
            mots = [c.split() for c in candidats]
            commun = []
            for groupe in zip(*mots):
                if len(set(groupe)) > 1:
                    break
                commun.append(groupe[0])
            if commun:
                nom = " ".join(commun)
        a_part = [f for f in liste if f["id"] != base]
        tirees = [f for f in liste if f["forme"]]
        for f in a_part:
            dit = comment(base, f)
            #  DANS UNE ZONE ET PAR ÉVOLUTION : les deux se disent.
            if dit.startswith("dans la zone") and f["id"] in parents:
                ou_bien = comment_par_evolution(f)
                if ou_bien:
                    dit = f"{dit}, ou {ou_bien}"
            forme = f["nom"][len(nom) + 1:] if f["nom"].startswith(nom + " ") else f["nom"]
            ligne = f'<li><b>{e(nom)}</b> {e(forme)} — {e(dit)}</li>'
            if dit.startswith("dans la zone"):
                zones_l.append(ligne)
            elif dit.startswith("par une brèche"):
                breches_l.append(ligne)
            else:
                evos_l.append(ligne)
        if tirees:
            mots = ", ".join(f["nom"] for f in tirees)
            #  CHARMILLY : 63 combinaisons, neuf laits et sept sucres. Les
            #  écrire toutes ferait un mur ; les deux listes disent tout.
            if len(tirees) > 30:
                laits, sucres = [], []
                for f in tirees:
                    mots_ = f["nom"].split()
                    sucre, lait = " ".join(mots_[-3:]), " ".join(mots_[:-3])
                    if lait not in laits:
                        laits.append(lait)
                    if sucre not in sucres:
                        sucres.append(sucre)
                mots = (f"{len(tirees)} combinaisons — {', '.join(laits)} ; "
                        f"avec {', '.join(sucres)}")
            if base in (585, 586):
                mots += " — selon la saison de Rhode à son arrivée"
            appar_l.append(f"<li><b>{e(nom)}</b> : {e(mots)}</li>")

    def carte(titre: str, dit: str, lignes: list[str]) -> list[str]:
        return [
            '        <div class="wm-annexe__carte">',
            f'          <h2 class="wm-annexe__carte-titre">{e(titre)}</h2>',
            '          <div class="wm-paras">',
            f"            <p>{e(dit)}</p>",
            "          </div>",
            '          <ul class="wm-tirets">',
            *[f"            {li}" for li in lignes],
            "          </ul>",
            "        </div>",
        ]

    corps = [
        DEBUT,
        '        <div class="wm-annexe__carte" id="les-formes-speciales">',
        '          <h2 class="wm-annexe__carte-titre wm-annexe__carte-titre--grand">Les formes spéciales</h2>',
        "        </div>",
        *carte("Dans les zones", "Elles se croisent comme les autres, plus rarement.", zones_l),
        *carte("Par une brèche", "Les formes d'autres régions.", breches_l),
        *carte("Par une évolution", "Elles naissent d'une évolution, et de rien d'autre.", evos_l),
        *carte(
            "Une apparence, tirée à l'arrivée",
            "Le Pokémon garde son espèce et ses chiffres ; l'apparence se découvre quand il "
            "arrive (capture, œuf, échange, don) et le suit quand il évolue.",
            appar_l,
        ),
        FIN,
    ]
    return "\n".join(corps)


def main() -> int:
    page = PAGE.read_text(encoding="utf-8")
    if DEBUT not in page or FIN not in page:
        print(f"{PAGE.name} : les marqueurs des formes manquent.", file=sys.stderr)
        return 1
    debut = page.index(DEBUT)
    fin = page.index(FIN, debut) + len(FIN)
    neuf = page[:debut] + construire() + page[fin:]
    if "--verifier" in sys.argv:
        if neuf != page:
            print(f"{PAGE.name} : les formes spéciales ont dérivé — relancer outils/annexe-formes.py")
            return 1
        print(f"{PAGE.name} : formes spéciales à jour.")
        return 0
    PAGE.write_text(neuf, encoding="utf-8")
    print(f"{PAGE.name} : formes spéciales écrites.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
