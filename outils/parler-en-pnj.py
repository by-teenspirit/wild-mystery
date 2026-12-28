#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/parler-en-pnj.py — le sujet staff « Parler en PNJ »
#
#      python3 outils/parler-en-pnj.py            écrit le gabarit
#      python3 outils/parler-en-pnj.py --verifier  dit s'il a pris du retard
#
#  ÉCRIT : templates/parler-en-pnj.a-coller.html
#  (puis `python3 outils/minifier-le-code.py` en fait la ligne à coller)
#
#  LES CLÉS SONT LUES, PAS RECOPIÉES : celles de `data/pnj.json`, un
#  gardien par lieu de `data/arenes.json`, les quatre du Conseil 4
#  d'après `data/equipes-de-champions.json`, et les photos de bandeau
#  d'après `assets/zones/`. Ce sont les mêmes règles que
#  `lesPnj()` dans src/navigateur/pnj.ts — un PNJ ajouté au fichier
#  apparaît ici au prochain passage.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "templates" / "parler-en-pnj.a-coller.html"


def e(t):
    return html.escape(str(t), quote=True)


def montre(code):
    """Le code tel qu'on le lit : ni balise HTML, ni BBCode interprété."""
    return e(code).replace("[", "&#91;").replace("]", "&#93;")


def lire(nom):
    return json.loads((RACINE / "data" / nom).read_text("utf-8"))


def nom_du_gardien(lieu):
    return f"Le gardien du {lieu}" if re.match(r"(?i)colosseum\b", lieu) else f"Le gardien de l’{lieu}"


NOMS_DE_TYPE = {"psy": "Psy", "combat": "Combat", "poison": "Poison", "glace": "Glace"}


def les_cles():
    pnj = [(p["cle"], p["nom"], p.get("lieu", "")) for p in lire("pnj.json")["pnj"]]
    gardiens = [
        (f"gardien-{a['slug']}", nom_du_gardien(a["nom"]), a.get("ville", ""))
        for a in lire("arenes.json")["arenes"]
    ]
    conseil = [
        (f"conseil-{c['type']}", f"Le Conseil 4 · {NOMS_DE_TYPE.get(c['type'], c['type'])}", "Mont Bataille")
        for c in lire("equipes-de-champions.json")["equipes"]["ligue"]["conseil4"]
    ]
    return pnj, gardiens, conseil


def photos():
    return sorted(p.stem for p in (RACINE / "assets" / "zones").glob("*.jpg"))


def bloc_de_code(titre, code, quoi):
    return (
        '    <li class="wm-annonce__bloc">\n'
        f'      <p class="wm-annonce__bloc-titre">{e(titre)}</p>\n'
        f'      <p class="wm-annonce__texte">{e(quoi)}</p>\n'
        f'      <p class="wm-annonce__copie"><code>{montre(code)}</code></p>\n'
        "    </li>\n"
    )


def points(cles):
    lignes = "".join(
        f'    <li class="wm-annonce__point"><strong>{e(c)}</strong> · {e(n)}'
        + (f" <em>({e(l)})</em>" if l else "")
        + "</li>\n"
        for c, n, l in cles
    )
    return f'  <ul class="wm-annonce__points">\n{lignes}  </ul>\n'


def construire():
    pnj, gardiens, conseil = les_cles()
    zones = photos()
    o = []
    o.append("""<!-- ══════════════════════════════════════════════════════════════════
     PARLER EN PNJ — le sujet du staff. ÉCRIT PAR outils/parler-en-pnj.py :
     ne pas modifier à la main, relancer l'outil.

     Demandé le 28 décembre 2026 : « Nous, de base, on va venir poster
     avec le Maître du Jeu. J'adore l'idée que le profil devienne le
     PNJ mais comment on gère ça nous ? » Ce sujet est la réponse.

     COMMENT LE COLLER : prendre `parler-en-pnj.a-coller.min.html`, UNE
     SEULE LIGNE, dans le message en mode HTML.
     ══════════════════════════════════════════════════════════════════ -->

<div class="wm-annonce wm-annonce--sable wm-annonce--sans-filet">

  <p class="wm-annonce__soustitre">Côté staff</p>
  <h2 class="wm-annonce__titre">Parler en PNJ</h2>
  <p class="wm-annonce__texte">On poste avec le compte du <strong>Maître du Jeu</strong>, en mode HTML, et on entoure son message d'un des codes ci-dessous. À l'affichage, la colonne de profil devient celle du PNJ et le message prend ses couleurs : le Maître du Jeu ne se voit plus, c'est le PNJ qui parle.</p>
  <p class="wm-annonce__texte">Seuls le Maître du Jeu et Arceus peuvent le faire. Si un joueur recopie le même code, il ne se passe rien : son texte s'affiche normalement.</p>

  <p class="wm-annonce__soustitre">Les quatre codes</p>
  <ul class="wm-annonce__blocs">
""")
    o.append(bloc_de_code(
        "1 · Le PNJ qui parle",
        '<div data-wm-pnj="syrus">Votre texte.</div>',
        "Toujours en premier : c'est lui qui change le profil. Ce que le PNJ dit s'affiche dans une bulle à son nom, comme dans les jeux. Remplacez « syrus » par la clé du PNJ, dans la liste plus bas.",
    ))
    o.append(bloc_de_code(
        "2 · L'annonce officielle",
        '<div data-wm-pnj="michael"><div data-wm-annonce data-wm-titre="Le titre" data-wm-image="phenacit">Le texte d\'intro.<div data-wm-parole>Ce que dit le PNJ.</div></div></div>',
        "Un bandeau avec une photo, le texte d'intro, puis les paroles du PNJ dans sa bulle, et sa signature. Sans data-wm-parole, l'annonce garde le sceau du PNJ. La photo est le nom d'une zone, dans la liste plus bas.",
    ))
    o.append(bloc_de_code(
        "3 · Un Pokémon Obscur apparaît",
        '<div data-wm-pnj="boss"><div data-wm-obscur="359" data-wm-niveau="32" data-wm-etoiles="4" data-wm-lieu="Île Ténèbra">Votre texte.</div></div>',
        "data-wm-obscur : le numéro du Pokédex national (359, Absol). data-wm-etoiles : sa conscience, de 0 à 5 étoiles pleines. Le niveau et le lieu sont facultatifs.",
    ))
    o.append(bloc_de_code(
        "4 · Une mission",
        '<div data-wm-pnj="syrus"><div data-wm-mission="014" data-wm-pour="Le personnage" data-wm-ou="Le lieu" data-wm-avant="La date" data-wm-gain="Ce que ça rapporte">Votre texte.</div></div>',
        "Le Prof. Syrus donne les missions ; le Boss (« boss ») donne celles de la Team Ombre. Une ligne laissée vide ne s'affiche pas.",
    ))
    o.append("  </ul>\n\n")
    o.append('  <p class="wm-annonce__soustitre">Les PNJ</p>\n')
    o.append(points(pnj))
    o.append('  <p class="wm-annonce__soustitre">Les gardiens d\'arène et de colosseum</p>\n')
    o.append('  <p class="wm-annonce__texte">Quand le champion n\'est pas joué, son gardien prend le défi. Il montre le premier Pokémon de l\'équipe de l\'arène et cache les autres.</p>\n')
    o.append(points(gardiens))
    o.append('  <p class="wm-annonce__soustitre">Le Conseil 4</p>\n')
    o.append(points(conseil))
    o.append('  <p class="wm-annonce__soustitre">Les photos de bandeau</p>\n')
    o.append(f'  <p class="wm-annonce__texte">{" · ".join(e(z) for z in zones)}</p>\n')
    o.append('  <p class="wm-annonce__soustitre">Ce que ça ne fait pas</p>\n')
    o.append('  <p class="wm-annonce__texte">L\'apparition et la mission sont des affichages : elles ne créent ni rencontre ni mission dans le jeu. Une mission de palier se note toujours dans le panneau du staff.</p>\n')
    o.append("\n</div>\n")
    return "".join(o)


def principal():
    neuf = construire()
    if "--verifier" in sys.argv:
        ancien = SORTIE.read_text("utf-8") if SORTIE.exists() else ""
        if ancien != neuf:
            print("parler-en-pnj : le gabarit a pris du retard — relance l'outil.")
            return 1
        print("parler-en-pnj : à jour.")
        return 0
    SORTIE.write_text(neuf, "utf-8")
    print(f"parler-en-pnj : {SORTIE.relative_to(RACINE)} écrit.")
    return 0


if __name__ == "__main__":
    sys.exit(principal())
