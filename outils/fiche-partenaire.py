#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/fiche-partenaire.py — la fiche affichée chez les partenaires
#
#      python3 outils/fiche-partenaire.py              # écrit la page
#      python3 outils/fiche-partenaire.py --verifier   # refuse un écart
#
#  data/fiche-partenaire.json   les textes et les liens
#  data/groupes.json            les avantages des six groupes
#  data/annexes.json            les adresses des annexes
#               →  partenaire/index.html
#
#  La page est lisible sans JavaScript : `js/partenaire.js` n'ajoute que
#  la couture entre le jour et la nuit.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib
import sys

R = pathlib.Path(__file__).resolve().parent.parent
PAGE = R / "partenaire/index.html"


class Refus(Exception):
    """La donnée ne permet pas d'écrire une page juste."""


def e(texte):
    #  « 5 % » et « rare : » ne se coupent pas en fin de ligne.
    colle = str(texte).replace(" %", "\u00a0%").replace(" :", "\u00a0:")
    return html.escape(colle, quote=False)


def attribut(texte):
    return html.escape(str(texte), quote=True)


def lire(chemin):
    return json.loads((R / chemin).read_text(encoding="utf-8"))


def adresses_des_annexes(sommaire):
    return {
        entree["slug"]: entree["adresse"]
        for section in sommaire["sections"]
        for entree in section["entrees"]
        if entree["adresse"]
    }


def adresse(forum, lien, annexes):
    if "annexe" not in lien:
        return forum + lien["adresse"]
    if lien["annexe"] not in annexes:
        raise Refus(f"« {lien['annexe']} » n'est pas une annexe publiée")
    return forum + annexes[lien["annexe"]]


def image(chemin, existe=lambda c: (R / c).is_file()):
    if not existe(chemin):
        raise Refus(f"l'image {chemin} n'existe pas")
    return attribut("../" + chemin)


def en_gras(texte, morceaux):
    """Met en gras des morceaux du texte, et refuse ceux qui n'y sont plus."""
    rendu = e(texte)
    for morceau in morceaux:
        if e(morceau) not in rendu:
            raise Refus(f"« {morceau} » n'est plus dans « {texte} »")
        rendu = rendu.replace(e(morceau), f"<b>{e(morceau)}</b>", 1)
    return rendu


def bloc_liens(fiche, annexes):
    return "\n".join(
        f'<a class="fp-lien" target="_blank" rel="noopener" '
        f'href="{attribut(adresse(fiche["forum"], l, annexes))}">'
        f'<span class="fp-lien__photo"><img src="{image(l["image"])}" alt="" width="400" height="207"></span>'
        f'<span class="fp-lien__titre">{e(l["titre"])}</span></a>'
        for l in fiche["liens"]
    )


def bloc_infos(fiche):
    return "\n".join(
        f"<div><dt>{e(nom)}</dt><dd>{e(valeur)}</dd></div>" for nom, valeur in fiche["infos"]
    )


def bloc_groupes(fiche, groupes, annexes):
    lien = attribut(adresse(fiche["forum"], {"annexe": "groupes"}, annexes))
    voulus = fiche["groupes"]["liste"]
    if set(voulus) != {g["cle"] for g in groupes}:
        raise Refus("la fiche et data/groupes.json n'ont pas les mêmes groupes")
    return "\n".join(
        f'<a class="fp-groupe fp-groupe--{attribut(g["cle"])}" target="_blank" rel="noopener" href="{lien}">'
        f'<span class="fp-groupe__image"><img src="{image(voulus[g["cle"]]["image"])}" alt=""></span>'
        f'<span class="fp-groupe__mots"><span class="fp-groupe__tete"><span class="fp-groupe__nom">{e(g["nom"])}</span> '
        f'<span class="fp-groupe__traits">{e(voulus[g["cle"]]["traits"])}</span></span>'
        f'<span class="fp-groupe__avantage">{en_gras(g["avantage"], voulus[g["cle"]]["gras"])}</span></span></a>'
        for g in groupes
    )


def bloc_jeu(fiche):
    def vignette(point):
        if "etiquette" in point:
            return f'<span class="fp-jeu__niveau" aria-hidden="true">{e(point["etiquette"])}</span>'
        return f'<img src="{image(point["image"])}" alt="">'

    return "\n".join(
        f'<li><span class="fp-jeu__image">{vignette(p)}</span><span>{e(p["texte"])}</span></li>'
        for p in fiche["jeu"]["liste"]
    )


def page(fiche, groupes, sommaire):
    annexes = adresses_des_annexes(sommaire)
    contexte = "\n".join(f"<p>{e(p)}</p>" for p in fiche["contexte"])
    return f"""<!doctype html>
<!-- Page écrite par outils/fiche-partenaire.py : ne pas la modifier à la main. -->
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wild Mystery, forum RPG Pokémon</title>
<link rel="stylesheet" href="../panneau-admin/jetons.css">
<link rel="stylesheet" href="fiche.css">
<script defer src="../js/partenaire.js"></script>
</head>
<body>
<main class="fp">
<div class="fp__defile" tabindex="0" role="region" aria-label="Fiche de Wild Mystery">
<div class="fp-tete" data-fp-tete>
<img class="fp-tete__jour" src="{image("partenaire/img/jour.jpg")}" alt="Wild Mystery" width="1280" height="710">
<img class="fp-tete__nuit" data-fp-nuit src="{image("partenaire/img/nuit.jpg")}" alt="" width="1280" height="710">
<svg class="fp-tete__trait" aria-hidden="true"><path data-fp-trait></path></svg>
<button class="fp-moment fp-moment--nuit" type="button" data-fp-aller="100" hidden>La nuit</button>
<button class="fp-moment fp-moment--jour" type="button" data-fp-aller="0" hidden>Le jour</button>
<input class="fp-tirette" type="range" min="0" max="100" step="0.5" value="45.5" aria-label="Passer du jour à la nuit" data-fp-tirette hidden>
<span class="fp-poignee" aria-hidden="true" data-fp-poignee hidden><svg viewBox="0 0 22 14" width="22" height="14"><path d="M7 2 2 7l5 5M15 2l5 5-5 5"></path></svg></span>
</div>
<div class="fp__corps">
<section class="fp-contexte">
<h1>{e(fiche["accroche"])}</h1>
{contexte}
</section>
<nav class="fp-liens" aria-label="Liens du forum">
{bloc_liens(fiche, annexes)}
</nav>
<dl class="fp-infos">
{bloc_infos(fiche)}
</dl>
<section>
<h2>{e(fiche["groupes"]["titre"])}</h2>
<p>{e(fiche["groupes"]["texte"])}</p>
<div class="fp-groupes">
{bloc_groupes(fiche, groupes, annexes)}
</div>
</section>
<section>
<h2>{e(fiche["jeu"]["titre"])}</h2>
<ul class="fp-jeu">
{bloc_jeu(fiche)}
</ul>
</section>
<p class="fp-pied">Wild Mystery, forum créé avec <a target="_blank" rel="noopener" href="https://www.forumactif.com/">Forumactif</a></p>
</div>
</div>
</main>
</body>
</html>
"""


def attendue():
    return page(
        lire("data/fiche-partenaire.json"),
        lire("data/groupes.json")["groupes"],
        lire("data/annexes.json"),
    )


def main(arguments):
    try:
        voulu = attendue()
    except Refus as refus:
        print(f"   fiche partenaire : {refus}")
        return 1
    if "--verifier" in arguments:
        if not PAGE.is_file() or PAGE.read_text(encoding="utf-8") != voulu:
            print("   partenaire/index.html ne suit plus ses données : "
                  "relance « python3 outils/fiche-partenaire.py »")
            return 1
        print("   partenaire/index.html : à jour")
        return 0
    PAGE.write_text(voulu, encoding="utf-8")
    print(f"   {PAGE.relative_to(R)} écrit")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
