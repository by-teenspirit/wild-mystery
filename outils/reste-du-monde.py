#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/reste-du-monde.py — le sujet « Voyager hors de Rhode » (f71)
#
#      python3 outils/reste-du-monde.py             écrit le gabarit
#      python3 outils/reste-du-monde.py --verifier  dit s'il a pris du retard
#
#  LIT : data/reste-du-monde.json
#  ÉCRIT : templates/reste-du-monde.a-coller.html
#  (puis `python3 outils/minifier-le-code.py` en fait la ligne à coller)
#
#  « Préparer un post pour que le Maître du Jeu poste simplement dans
#  "Le reste du Monde" plutôt que de faire plein de catégories, avec une
#  ou deux images de chaque et une belle mise en page. » — Callista,
#  28 décembre 2026.
# ════════════════════════════════════════════════════════════════════
import html
import json
import pathlib
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "templates" / "reste-du-monde.a-coller.html"


def e(t):
    #  L'espace insécable avant : ; ? et ! — sinon le signe passe seul à
    #  la ligne sur un téléphone.
    #  EN ENTITÉ : `minifier-le-code.py` ramène tout blanc à une espace.
    t = html.escape(t, quote=True)
    for signe in ":?!":
        t = t.replace(f" {signe}", f"&nbsp;{signe}")
    return t


def photo(r):
    cadrage = r.get("cadrage", "entropy")
    return (
        f"https://images.unsplash.com/{r['photo']}"
        f"?auto=format&fit=crop&crop={cadrage}&w=760&h=300&q=70"
    )


def pokemon(r, base):
    return f"{base}/other/official-artwork/{r['pokemon']}.png"


def carte(r, base):
    #  L'IMAGE DU JEU se pose à côté de la photo dès que `jeu` porte une
    #  adresse. Sans elle, la photo prend toute la largeur.
    jeu = r.get("jeu", "")
    duo = " wm-monde__images--duo" if jeu else ""
    vue = (
        f'\n        <img class="wm-monde__photo" src="{e(jeu)}" alt="{e(r["nom"])} dans le jeu" loading="lazy">'
        if jeu
        else ""
    )
    return f"""    <div class="wm-monde__region">
      <div class="wm-monde__images{duo}">
        <img class="wm-monde__photo" src="{e(photo(r))}" alt="" loading="lazy">{vue}
        <img class="wm-monde__pokemon" src="{e(pokemon(r, base))}" alt="{e(r['pokemonNom'])}" loading="lazy">
      </div>
      <h3 class="wm-monde__nom">{e(r['nom'])}</h3>
      <p class="wm-monde__texte">{e(r['texte'])}</p>
    </div>"""


def section(soustitre, titre, regions, base):
    cartes = "\n".join(carte(r, base) for r in regions)
    return f"""<div class="wm-annonce">
  <h2 class="wm-annonce__titre"><span class="wm-annonce__soustitre">{soustitre}</span>{titre}</h2>
  <div class="wm-monde">
{cartes}
  </div>
</div>"""


def construire():
    d = json.loads((RACINE / "data" / "reste-du-monde.json").read_text("utf-8"))
    base = json.loads(
        (RACINE / "data" / "sprites-couverture.json").read_text("utf-8")
    )["base"]
    toutes = d["grandes"] + d["autres"]
    credits = ", ".join(
        f'<a href="https://unsplash.com/@{e(r["par"])}">{e(r["par"])}</a>' for r in toutes
    )
    return f"""<!-- ══════════════════════════════════════════════════════════════════
     LE RESTE DU MONDE — un sujet du Maître du Jeu dans /f71.
     ÉCRIT PAR outils/reste-du-monde.py : NE PAS ÉDITER À LA MAIN.
     Les textes se corrigent dans data/reste-du-monde.json.

     COMMENT LE COLLER : prendre `reste-du-monde.a-coller.min.html`, UNE
     SEULE LIGNE, en mode HTML.
     ══════════════════════════════════════════════════════════════════ -->

<div class="wm-annonce wm-annonce--centre wm-annonce--sable">
  <h2 class="wm-annonce__titre"><span class="wm-annonce__soustitre">Le reste du monde</span>Voyager hors de Rhode</h2>
  <p class="wm-annonce__texte">Des vacances au soleil, un rendez-vous professionnel, une visite à la famille ou l’envie de changer d’air&nbsp;: rien ne vous oblige à rester à Rhode. Voici les régions où vos personnages peuvent se rendre.</p>
  <p class="wm-annonce__texte">Pour y jouer, ouvrez votre sujet ici et mettez le nom de la région entre crochets au début du titre, par exemple <span class="wm-annonce__touche">[Johto]</span>. Vous pouvez y lancer un combat entre dresseurs, mais on n’y capture pas de pokémon.</p>
</div>
{section("Onze destinations", "Les grandes régions", d["grandes"], base)}
{section("Hors des sentiers battus", "Les régions moins connues", d["autres"], base)}
<p class="wm-monde__credits">Photos&nbsp;: Unsplash, par {credits}.</p>
"""


def principal():
    neuf = construire()
    if "--verifier" in sys.argv:
        if not SORTIE.exists() or SORTIE.read_text("utf-8") != neuf:
            print("reste-du-monde : le gabarit a pris du retard — relance l'outil.")
            return 1
        print("reste-du-monde : à jour.")
        return 0
    SORTIE.write_text(neuf, "utf-8")
    print(f"reste-du-monde : {SORTIE.relative_to(RACINE)} écrit.")
    return 0


if __name__ == "__main__":
    sys.exit(principal())
