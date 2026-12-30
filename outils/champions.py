#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/champions.py — les deux messages de t1002 « Les Champions »
#
#  USAGE :  python3 outils/champions.py
#
#  ── POURQUOI CE GÉNÉRATEUR ──────────────────────────────────────────
#
#  Les deux messages étaient écrits à la main dans l'éditeur du forum.
#  Ça se voyait : entre chaque `<li>` traînait un `<br>` laissé par
#  l'éditeur, et sur l'Arène Acier l'état s'était collé au palier —
#  « PALIER 2POSTE VACANT » — faute d'un retour qui avait sauté. Ce
#  genre de faute ne se corrige pas, il se régénère.
#
#  ── CE QUE CHAQUE MESSAGE PORTE ─────────────────────────────────────
#
#  1. Les onze postes, avec leur ville, leur type, leur niveau et leur
#     palier, et ce qu'on demande à qui les prend.
#  2. Le lexique : pour chaque poste, un caractère à interpréter.
#
#  ── LA JOINTURE ─────────────────────────────────────────────────────
#
#  `data/champions.json` ne porte QUE ce qui lui est propre : les
#  textes, les images, l'état du poste, l'âge, les traits, les
#  affinités, les rivalités. Le nom de type, la ville, le niveau, le
#  palier et l'adresse du défi viennent de `data/arenes.json` par le
#  `slug`. Deux fichiers qui porteraient le niveau d'une arène
#  finiraient par ne plus être d'accord, et c'est le genre de
#  désaccord qu'un joueur découvre en perdant un combat.
#
#  ── LA HIÉRARCHIE DU LEXIQUE ────────────────────────────────────────
#
#  « Mets les champions sur 2 colonnes et améliore la hiérarchie des
#  informations » (10 novembre).
#
#  Les quatre champs étaient quatre phrases, avec leur étiquette EN
#  PROSE : « Tranche d'âge : Entre 20 et 30 ans. » L'étiquette et la
#  valeur avaient le même poids, la même couleur, la même ligne — donc
#  aucune hiérarchie, et il fallait lire pour trouver.
#
#  Ils se rangent maintenant en deux groupes, parce qu'ils ne sont pas
#  de même nature :
#
#    CE QU'IL EST       l'âge et les traits, en clé/valeur ;
#    CE QU'IL EST AUX   les affinités et les rivalités, dans les deux
#    AUTRES             cadres face à face de la fiche de défi.
#
#  Les deux cadres, c'est exprès : c'est la forme qu'on a déjà donnée
#  à « super efficace / peu efficace », et une paire oppose mieux
#  qu'une liste.
#
#  ── ET LE LEXIQUE DIT MAINTENANT DE QUELLE ARÈNE IL PARLE ───────────
#
#  Une même arène porte DEUX NOMS sur ce sujet : « Arène Eau » dans le
#  premier message, « Arène de Port-Amarée » dans le second. Les deux
#  sont de Callista et les deux restent — mais la fiche du lexique
#  porte désormais la pastille de type et le niveau, pour qu'on voie
#  sans compter que les deux désignent la même arène.
# ════════════════════════════════════════════════════════════════════

import json
import os
import pathlib
import sys
import unicodedata

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from annexes import en_titre  # noqa: E402

SORTIE = RACINE / "templates"


def e(t):
    """Échapper pour du texte ou un attribut à guillemets doubles."""
    return (str(t).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;"))


def pastille(cle):
    """Une pastille de type, nom écrit — la même que partout ailleurs."""
    return (f'<span class="wm-type wm-type--{e(cle)}" data-wm-type="{e(cle)}">'
            f"{e(en_titre(cle))}</span>")


def cadre(titre, texte):
    return ('    <div class="wm-annonce__bloc">'
            f'<p class="wm-annonce__bloc-titre">{e(titre)}</p>'
            f'<p class="wm-annonce__texte">{e(texte)}</p></div>')


def degraisser(lignes):
    """Une seule ligne, sans commentaire ni blanc — prêt à coller.

    L'éditeur de Forumactif supprime les retours à la ligne sans les
    remplacer par une espace ; un bloc déjà sur une ligne ne lui laisse
    donc rien à abîmer.
    """
    out, dedans = [], False
    for ligne in lignes:
        nu = ligne.strip()
        if dedans:
            if "-->" in nu:
                dedans = False
            continue
        if nu.startswith("<!--"):
            if "-->" not in nu:
                dedans = True
            continue
        if nu == "":
            continue
        out.append(nu)
    return "".join(out) + "\n"


def message_des_postes(d, arenes):
    out = []
    w = out.append
    w('<div class="wm-annonce wm-annonce--sable wm-annonce--sans-filet">')
    w(f'  <p class="wm-annonce__soustitre">Onze postes de champion</p>')
    w('  <h2 class="wm-annonce__titre">Interpréter un champion '
      "d'arène</h2>")
    w(f'  <p class="wm-annonce__texte">{e(d["intro"])}</p>')

    w('  <p class="wm-annonce__soustitre">Ce qu\'on demande</p>')
    w('  <div class="wm-annonce__blocs">')
    for c in d["conditions"]:
        w(cadre(c["titre"].rstrip("."), c["texte"]))
    w("  </div>")

    #  LES DEUX GROUPES VIENNENT DU GENRE DÉCLARÉ dans `arenes.json`, et
    #  les titres comptent eux-mêmes : « Sept arènes » et « Quatre
    #  colosseums » étaient écrits en toutes lettres dans le message, et
    #  deviendraient faux le jour où une douzième arrive.
    for genre, mot in (("arene", "arène"), ("colosseum", "colosseum")):
        lot = [a for a in arenes if a["genre"] == genre]
        w(f'  <p class="wm-annonce__soustitre">{EN_LETTRES[len(lot)]} '
          f"{mot}{'s' if len(lot) > 1 else ''}</p>")
        w('  <ul class="wm-postes">')
        for a in lot:
            ch = d["champions"].get(a["slug"], {})
            #  CHAQUE POSTE MÈNE À SON FORUM D'ARÈNE, et pas au sujet
            #  de défi : on lit cette liste pour savoir où le rôle se
            #  joue, pas pour aller le combattre. L'adresse vient de
            #  `arenes.json`, comme tout le reste de la ligne.
            #  `data-wm-role` : le bottin des rôles (0201) réécrit l'état
            #  du poste à l'affichage, sans recoller le sujet.
            w(f'    <li><a class="wm-poste" data-wm-role="champion:{e(a["slug"])}" '
              f'href="{e(a["forum"])}">'
              '<span class="wm-poste__vignette">'
              f'<img class="wm-poste__type" src="{e(TYPE_IMG.format(a["type"]))}" '
              'alt="" loading="lazy" width="28" height="28"></span>'
              '<span class="wm-poste__mots">'
              f'<b class="wm-poste__nom">{e(a["nom"])}</b>'
              f'<span class="wm-poste__ville">{e(a["ville"])} · niveau '
              f'{a["niveau"]} · palier {a["palier"]}</span></span>'
              '<span class="wm-poste__etat'
              f'{ {"reserve": " wm-poste__etat--reserve", "joue": " wm-poste__etat--pris"}.get(ch.get("statut"), "")}">poste '
              f'{POSTES.get(ch.get("statut"), "vacant")}</span>'
              '<span class="wm-poste__fleche" aria-hidden="true">→</span>'
              "</a></li>")
        w("  </ul>")

    w('  <div class="wm-encarts wm-encarts--detachee">')
    w('    <div class="wm-encart wm-encart--paisible">'
      f'<span class="wm-encart__etiquette">{e(d["encart"]["etiquette"])}</span>'
      f'<p>{e(d["encart"]["texte"])}</p></div>')
    w("  </div>")
    w("</div>")
    return out


EN_LETTRES = {
    1: "Une", 2: "Deux", 3: "Trois", 4: "Quatre", 5: "Cinq", 6: "Six",
    7: "Sept", 8: "Huit", 9: "Neuf", 10: "Dix", 11: "Onze", 12: "Douze",
}

TYPE_IMG = "https://by-teenspirit.github.io/wild-mystery/img/types/{}.png"

#  LA PHOTO DE CHAQUE ARÈNE, fournie par Callista le 7 décembre 2026.
#  Elle est nommée par le SLUG de l'arène (`acier`, pas `metal` ;
#  `electrik`, pas `electrique`) : deux vocabulaires pour une même
#  chose, et on cherche longtemps pourquoi une seule image manque.
ETATS = {"libre": "Libre", "joue": "Joué", "reserve": "Réservé"}
POSTES = {"joue": "pris", "reserve": "réservé"}
ARENE_IMG = "https://by-teenspirit.github.io/wild-mystery/img/arenes/{}.jpg"


def clef(nom):
    """Un nom de lieu réduit à ce qui ne varie pas.

    Les textes de Callista écrivent le même lieu de deux façons —
    « Port-Amarée » et « Port Amarée », « Station-Service » et
    « Station Service ». Les deux sont les siens et restent tels quels
    dans la fiche ; c'est seulement pour les RAPPROCHER qu'on les
    réduit ici : minuscules, sans accent, sans rien qui ne soit une
    lettre ou un chiffre.
    """
    nu = unicodedata.normalize("NFD", nom.lower())
    return "".join(c for c in nu
                   if unicodedata.category(c) != "Mn" and c.isalnum())


def relations(texte, par_clef, ou):
    """« Arène de Samaragd et Colosseum de Rhode. » → deux arènes.

    ON REFUSE PLUTÔT QUE DE DEVINER. Un nom qui ne tombe sur aucune
    arène arrête le générateur : laisser passer une relation muette
    donnerait une fiche à trois cadres au lieu de quatre, et personne
    ne verrait ce qui manque.
    """
    morceaux = [m.strip(" .") for m in texte.split(" et ") if m.strip(" .")]
    out, perdus = [], []
    for m in morceaux:
        a = par_clef.get(clef(m))
        if a is None:
            perdus.append(m)
        else:
            out.append((a, m))
    if perdus:
        raise SystemExit(
            f"{ou} : ces noms ne tombent sur aucune arène — "
            + ", ".join(f"« {x} »" for x in perdus)
        )
    return out


def message_du_lexique(d, arenes):
    #  LA TABLE DES NOMS vient du lexique lui-même : c'est lui qui
    #  nomme les arènes comme les textes de relations les nomment. Le
    #  premier message, lui, dit « Arène Eau » — un autre nom pour la
    #  même chose, et qui ne servirait à rien ici.
    par_clef = {}
    for a in arenes:
        ch = d["champions"].get(a["slug"])
        if ch is not None:
            par_clef[clef(ch["nomDuPoste"])] = a

    out = []
    w = out.append
    w('<div class="wm-annonce wm-annonce--sable wm-annonce--sans-filet">')
    w('  <p class="wm-annonce__soustitre">Onze caractères à interpréter</p>')
    w('  <h2 class="wm-annonce__titre">Lexique des champions</h2>')

    #  ── UN BOUTON PAR FICHE, 18 DÉCEMBRE 2026 ─────────────────────
    #
    #  « Il faudrait avoir un bouton en haut à gauche de chaque image :
    #  "illustration IA". Et du coup, enlever la façon dont c'est fait
    #  actuellement. Le bouton révèle l'autre image, c'est tout. »
    #
    #  Le bouton unique du 7 décembre est retiré. La mention reste en
    #  tête, hors de tout pliage : elle se lit avant la première fiche.
    #  Son texte est celui de Callista, mot pour mot.
    w('  <p class="wm-arenes__mention">Le bouton "illustration IA" sur '
      "chaque arène vous permet de visualiser les lieux afin que vous "
      "puissiez en faire des descriptions fidèles. Ce sont des images "
      "générées par IA, ce ne sont pas des illustrations du forum. Elles "
      "ont simplement pour but de vous montrer notre vision des lieux.</p>")

    w('  <ul class="wm-lexique">')
    for a in arenes:
        ch = d["champions"].get(a["slug"])
        if ch is None:
            continue
        w('    <li class="wm-lexique__fiche">')

        #  ── L'AFFICHE ────────────────────────────────────────────
        #
        #  « L'image fournie fonctionne mieux en vertical qu'en
        #  horizontal » (10 novembre). Elle était recadrée en 16/9 :
        #  d'une illustration debout, on ne voyait qu'une tranche du
        #  milieu. Elle est en portrait, et le nom se pose DESSUS, sur
        #  un dégradé — la forme de la fiche de contexte.
        w('      <div class="wm-lexique__affiche">')
        #  ── LE BOUTON, AVANT LES DEUX IMAGES ─────────────────────
        #
        #  `<details>` ET PAS UNE CASE À COCHER : c'est la forme qui
        #  survit à l'éditeur de Forumactif, et elle marche SANS
        #  JavaScript. Il est FRÈRE des images et les précède : c'est
        #  ce qui permet au CSS de les atteindre (`[open] ~`). Placé
        #  après elles, la bascule ne marcherait plus.
        w('        <details class="wm-lexique__bascule">')
        w('          <summary class="wm-lexique__ia">'
          '<span class="wm-lexique__ia-texte">illustration IA</span></summary>')
        w("        </details>")
        #  ── DEUX IMAGES, ET UNE SEULE SE VOIT À LA FOIS ─────────
        #
        #  LA PHOTO D'ABORD, parce que c'est elle qu'on voit en
        #  arrivant. L'image produite par IA ne se montre qu'une fois
        #  le bouton de SA fiche ouvert.
        #
        #  LES DEUX SONT DANS LE HTML, et c'est voulu : la bascule est
        #  une règle CSS (`[open] ~ .wm-lexique__image`), pas du JS.
        #  Un sujet de forum doit tenir sans lui, et celui-ci tient.
        #
        #  LES DEUX `alt` SONT VIDES : le titre posé par-dessus nomme
        #  déjà le lieu, et deux images qui montrent la même arène ne
        #  valent pas deux annonces au lecteur d'écran.
        w(f'        <img class="wm-lexique__photo" src="{e(ARENE_IMG.format(a["slug"]))}" '
          'alt="" loading="lazy">')
        w(f'        <img class="wm-lexique__image" src="{e(ch["image"])}" '
          'alt="" loading="lazy">')
        w('        <div class="wm-lexique__bandeau">')
        #  TROIS ÉTATS : libre, joué, réservé (18 décembre : « le
        #  champion ténèbres est réservé », puis le Colosseum Dragon).
        statut = ch["statut"] if ch["statut"] in ETATS else "libre"
        w('          <p class="wm-lexique__etat wm-lexique__etat--'
          f'{statut}">{ETATS[statut]}</p>')
        w(f'          <h3 class="wm-lexique__nom">{e(ch["nomDuPoste"])}</h3>')
        w('          <p class="wm-lexique__repere">' + pastille(a["type"])
          + f'<span class="wm-lexique__niveau">niveau {a["niveau"]} · '
          f'palier {a["palier"]}</span></p>')
        w("        </div>")
        w("      </div>")

        #  ── LE CORPS ─────────────────────────────────────────────
        w('      <div class="wm-lexique__corps">')
        w('        <p class="wm-lexique__cle">Tranche d\'âge</p>')
        w('        <p class="wm-lexique__jetons">'
          f'<span class="wm-lexique__jeton">{e(ch["age"].rstrip("."))}'
          "</span></p>")

        #  UN TRAIT PAR JETON. Les mots sont ceux de Callista, dans son
        #  ordre ; seule la virgule qui les séparait devient un blanc.
        #  Cinq adjectifs en file se lisaient comme une phrase ; en
        #  jetons, ils se comptent d'un coup d'œil.
        w('        <p class="wm-lexique__cle">Traits de caractère</p>')
        traits = [m.strip(" .") for m in ch["traits"].split(",") if m.strip(" .")]
        w('        <p class="wm-lexique__jetons">'
          + "".join(f'<span class="wm-lexique__jeton">{e(m)}</span>'
                    for m in traits) + "</p>")

        #  ── LES RELATIONS, EN PASTILLES ──────────────────────────
        #
        #  « J'aimerais que les informations soient plus visuelles. »
        #  Une affinité désigne une AUTRE arène, donc un autre type :
        #  la pastille le dit sans qu'on ait à savoir par cœur que
        #  Samaragd est l'arène Plante. Le nom reste écrit en entier —
        #  « Titanite » seul désignerait deux lieux, la Tour et le
        #  Colosseum.
        for cle_mot, champ, modif in (
            ("Affinités", "affinites", ""),
            ("Rivalités", "rivalites", " wm-lexique__relations--contre"),
        ):
            w(f'        <p class="wm-lexique__cle">{cle_mot}</p>')
            w(f'        <ul class="wm-lexique__relations{modif}">')
            for autre, mot in relations(ch[champ], par_clef,
                                        f'{ch["nomDuPoste"]} / {cle_mot}'):
                w('          <li class="wm-lexique__relation">'
                  + pastille(autre["type"])
                  + f'<span class="wm-lexique__lieu">{e(mot)}</span></li>')
            w("        </ul>")
        w("      </div>")
        w("    </li>")
    w("  </ul>")
    w("</div>")
    return out


def main():
    d = json.loads((RACINE / "data" / "champions.json").read_text("utf-8"))
    arenes = json.loads(
        (RACINE / "data" / "arenes.json").read_text("utf-8")
    )["arenes"]

    #  L'ORDRE DU PREMIER MESSAGE EST CELUI DU NIVEAU, pas celui du
    #  fichier : c'est l'ordre dans lequel un joueur les affronte, et
    #  c'est celui que Callista avait posé à la main.
    arenes = sorted(arenes, key=lambda a: a["niveau"])

    manquants = [a["slug"] for a in arenes if a["slug"] not in d["champions"]]
    if manquants:
        print(f"pas de fiche de lexique pour : {', '.join(manquants)}",
              file=sys.stderr)
        return 1
    inconnus = [s for s in d["champions"] if s not in {a["slug"] for a in arenes}]
    if inconnus:
        print(f"fiche de lexique sans arène : {', '.join(inconnus)}",
              file=sys.stderr)
        return 1

    for nom, lignes in (
        ("champions-1-postes", message_des_postes(d, arenes)),
        ("champions-2-lexique", message_du_lexique(d, arenes)),
    ):
        (SORTIE / f"{nom}.a-coller.html").write_text(
            "\n".join(lignes) + "\n", encoding="utf-8")
        mini = degraisser(lignes)
        (SORTIE / f"{nom}.min.html").write_text(mini, encoding="utf-8")
        print(f"   {nom} : {len(mini)} caractères")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
