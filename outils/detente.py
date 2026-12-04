#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/detente.py — les seize sujets des forums de détente
#
#      python3 outils/detente.py
#
#  Écrit `templates/detente/<id>-<slug>.a-coller.min.html`, un fichier
#  par sujet, prêt à coller en mode source dans son premier message.
#
#  ── POURQUOI UN GÉNÉRATEUR POUR SEIZE PETITS MESSAGES ───────────────
#
#  « Mets en page tout ces sujets » — 4 décembre, f11, f40 et f41.
#  Seize messages de deux à six phrases, tous bâtis pareil : un titre,
#  une étiquette, le texte, parfois une liste ou une image.
#
#  Écrits à la main, ce sont seize occasions de recopier une phrase de
#  travers. Et le jour où le composant d'annonce change de nom de
#  classe, ce sont seize fichiers à reprendre un par un. Le texte vit
#  dans `data/detente.json`, la forme vit ici, et les deux se
#  régénèrent d'un coup.
#
#  ── LE TEXTE EST CELUI DE CALLISTA ──────────────────────────────────
#
#  Relevé dans les seize sujets tels qu'ils sont. La seule chose qui
#  lui arrive est d'être RECOUPÉ EN PARAGRAPHES : le gabarit d'origine
#  séparait ses phrases par des `<br>`, et le relevé par `innerText`
#  les avale — « rien de plus simple ;Donne le nom » était deux
#  lignes. On les retrouve là où une majuscule suit une ponctuation
#  SANS ESPACE, ce qui ne peut être qu'un saut de ligne mangé.
#
#  ON NE DEVINE RIEN D'AUTRE. Une majuscule après un espace reste dans
#  la même phrase, et aucun mot n'est réécrit.
# ════════════════════════════════════════════════════════════════════

from __future__ import annotations

import html
import json
import re
from pathlib import Path

R = Path(__file__).resolve().parent.parent
SORTIE = R / "templates" / "detente"

#  LA MARQUE D'UN `<br>` MANGÉ : une ponctuation forte, puis une
#  majuscule, et rien entre les deux. Avec une espace, c'est une
#  phrase qui suit une phrase dans le même paragraphe — on n'y touche
#  pas.
#
#  LA PARENTHÈSE FERMANTE EN FAIT PARTIE, trouvée sur « Poster sa
#  galerie » : « (Aucun doublon ne sera cependant accepté…)Un sujet
#  pour un membre » était deux lignes, et la première règle les
#  laissait collées.
COUPURE = re.compile(r"(?<=[.!?;:…)])(?=[A-ZÀ-ÖØ-Þ])")


def paragraphes(brut: str) -> list[str]:
    return [p.strip() for p in COUPURE.split(brut) if p.strip() != ""]


def texte(brut: str) -> str:
    """Le texte, échappé pour du HTML — mais PAS les apostrophes.

    `html.escape` les transforme en `&#x27;` par défaut, ce qui est
    correct et illisible : Callista relit ces fichiers avant de les
    coller, et « rien de plus simple ;Donne le nom d&#x27;un pokemon »
    ne se relit pas. Les apostrophes n'ont rien à échapper dans un
    corps de texte — seuls `&`, `<` et `>` comptent ici.
    """
    return html.escape(brut, quote=False)


def en_html(sujet: dict, forum: dict) -> str:
    out = [
        '<div class="wm-annonce wm-annonce--centre wm-annonce--sable">',
        '<h2 class="wm-annonce__titre">'
        f'<span class="wm-annonce__soustitre">{texte(forum["etiquette"])}</span>'
        f'{texte(sujet["titre"])}</h2>',
    ]

    #  L'IMAGE AVANT LE TEXTE quand il y en a une : dans « L'humeur du
    #  moment », le GIF EST l'exemple de ce qu'on demande, et il se
    #  regarde avant qu'on lise la consigne.
    if "image" in sujet:
        out.append(
            f'<p class="wm-annonce__texte">'
            f'<img src="{html.escape(sujet["image"])}" alt=""></p>'
        )

    corps = paragraphes(sujet["texte"])
    #  LE SMILEY TERMINE SA PHRASE, là où il était.
    if "smiley" in sujet and corps:
        corps[-1] += f' <img src="{html.escape(sujet["smiley"])}" alt="">'
    for p in corps:
        #  `escape` PUIS la balise d'image : le smiley est déjà du
        #  HTML, et le texte, lui, ne doit jamais en être.
        if p.endswith(">") and "<img" in p:
            avant, image = p.rsplit(" <img", 1)
            out.append(
                f'<p class="wm-annonce__texte">{texte(avant)} <img{image}</p>'
            )
        else:
            out.append(f'<p class="wm-annonce__texte">{texte(p)}</p>')

    #  LA LISTE DE DÉPART, quand le jeu en a une. Dix noms suivis d'un
    #  nombre, servis en `<br>` : en liste, on voit les dix d'un coup
    #  et on retrouve le sien.
    if "liste" in sujet:
        out.append('<ul class="wm-annonce__points">')
        for ligne in sujet["liste"]:
            out.append(f'<li class="wm-annonce__point">{texte(ligne)}</li>')
        out.append("</ul>")

    out.append("</div>")
    return " ".join(out) + "\n"


def main() -> int:
    donnees = json.loads((R / "data" / "detente.json").read_text(encoding="utf-8"))
    forums = {f["id"]: f for f in donnees["forums"]}
    SORTIE.mkdir(parents=True, exist_ok=True)

    ecrits = 0
    for s in donnees["sujets"]:
        forum = forums.get(s["forum"])
        if forum is None:
            raise SystemExit(f"le sujet t{s['id']} pointe un forum inconnu : f{s['forum']}")
        chemin = SORTIE / f"{s['id']}-{s['slug']}.a-coller.min.html"
        chemin.write_text(en_html(s, forum), encoding="utf-8")
        ecrits += 1

    #  LE SOMMAIRE : seize fichiers dans un dossier ne disent pas lequel
    #  va où. Celui-ci le dit, et il se relit avant de coller.
    lignes = [
        "# Les seize sujets de détente, et où les coller",
        "",
        "Écrit par `python3 outils/detente.py`. Chaque fichier est le",
        "PREMIER MESSAGE de son sujet, à coller en mode source.",
        "",
    ]
    for f in donnees["forums"]:
        siens = [s for s in donnees["sujets"] if s["forum"] == f["id"]]
        lignes.append(f"## f{f['id']} · {f['nom']} — {len(siens)} sujets")
        lignes.append("")
        for s in siens:
            lignes.append(
                f"- `{s['id']}-{s['slug']}.a-coller.min.html` "
                f"→ [t{s['id']} {s['titre']}](https://mysteryinrhode.forumactif.com/"
                f"t{s['id']}-{s['slug']})"
            )
        lignes.append("")
    (SORTIE / "LISEZMOI.md").write_text("\n".join(lignes), encoding="utf-8")

    print(f"   détente : {ecrits} sujets écrits dans templates/detente/")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
