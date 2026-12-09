#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/listes.py — deux sujets d'index, tenus par les données
#
#      python3 outils/listes.py
#
#  PRODUIT :
#    templates/liste-des-zones-rp.a-coller.html       → t1032
#    templates/liste-des-pensions.a-coller.html       → t1031
#
#  ── POURQUOI UN OUTIL, ET PAS DEUX TEMPLATES ÉCRITS À LA MAIN ───────
#
#  « fais le sujet de la liste des pensions ici […] Je veux bien que tu
#  fasses la même chose ici : liste-des-zones-rp » — 7 décembre 2026.
#
#  Les dix-sept zones ont déjà un nom, un palier, une tranche de
#  niveaux, une description et un forum, dans `data/zones.json`. Ce
#  fichier sert DÉJÀ l'annexe de la région et les en-têtes de zone. Un
#  sujet écrit à la main en serait une dix-huitième copie, et c'est
#  celle qu'on oublierait de corriger le jour où une zone change de
#  palier.
#
#  ── CE QUI EST D'ELLE, ET CE QUI EST DE MOI ─────────────────────────
#
#  « par contre, je veux pas que le texte soit fait par IA pour ce
#  qu'on va faire » — 7 décembre.
#
#  TOUT LE TEXTE DE CONTENU EST LE SIEN : les noms de zones, les
#  descriptions, les tranches de niveaux, les noms de pensions. Ils
#  sortent de `data/zones.json` et de `data/forums.json`, mot pour mot,
#  sans reformulation.
#
#  CE QUI EST DE MOI est l'ossature, et rien d'autre : les intitulés de
#  colonnes (« Palier 1 »), et les deux chapôs, qui sont marqués dans
#  le fichier produit pour qu'elle les récrive sans les chercher.
#
#  ── LA LISTE DES PENSIONS N'A PAS SES DONNÉES ───────────────────────
#
#  La Pension d'Aulne existe (t1028). Les pensions de joueurs n'existent
#  pas encore : il n'y a ni table à lire, ni sujet à relever. Le sujet
#  est donc produit avec SA SECTION VIDE ANNONCÉE comme vide — pas de
#  fausse ligne d'exemple, qui se retrouverait publiée.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "templates"


def e(t):
    """Échappe, et c'est non négociable : ces textes sont ceux de
    Callista, et un `&` dans un nom de zone ne doit pas casser la page
    où on le colle."""
    return html.escape(str(t), quote=True)


def lire(nom):
    return json.loads((RACINE / "data" / nom).read_text("utf-8"))


def renvoi(adresse, quoi, mot):
    """LE COMPOSANT S'EMPLOIE ENTIER. `a.wm-renvoi` ne déclare aucune
    couleur de texte — ce sont `__quoi` et `__mot` qui la portent, et
    du texte nu dedans tombe à 1,81 de contraste en thème sombre."""
    return (
        f'<a class="wm-renvoi" href="{e(adresse)}">'
        f'<span class="wm-renvoi__quoi">{e(quoi)}</span>'
        f'<span class="wm-renvoi__mot">{e(mot)}</span>'
        '<span class="wm-renvoi__fleche" aria-hidden="true">→</span></a>'
    )


# ── LES ZONES — t1032 ───────────────────────────────────────────────


#  CE QUE `pliable` RENVOIE NE TIENT PAS DANS UN `p` : `details` est du
#  flux, et le parseur ferme tout `p` ouvert en le rencontrant. Ses
#  appelants posent donc un `div`.
def pliable(titre, corps, ouvrable=True):
    """Une description cachée, qu'on ouvre d'un clic.

    « avec description cachée ouvrable » revient SEPT FOIS dans sa
    demande du 8 décembre. C'est un `<details>`, comme l'accordéon de
    la FAQ : aucun JavaScript, donc ça marche dans un message cité,
    prévisualisé, ou le jour où les scripts du forum cassent.

    LE `<summary>` NE DIT PAS « DESCRIPTION » : il porte le nom du
    lieu. Dix-sept lignes « Description » les unes sous les autres ne
    disent rien de ce qu'on va ouvrir."""
    if not corps:
        return f'<span class="wm-lieu__nom">{e(titre)}</span>'
    return (f'<details class="wm-lieu__plie"><summary>{e(titre)}</summary>'
            f'<span class="wm-lieu__dit">{e(corps)}</span></details>')


def bulle(dit, quoi=""):
    """L'infobulle d'un lieu. Vide quand il n'y a rien à dire.

    PAS DE `title=` : Forumactif habille les `title` avec tooltipster,
    et la bulle sortirait dans la boîte blanche de ModernBB, hors de
    la charte. Celle-ci est un élément du message, stylé par nous.

    RIEN N'EST INVENTÉ. Un lieu sans description relevée sort sans
    bulle plutôt qu'avec une phrase écrite pour l'occasion."""
    if not dit:
        return ""
    tete = (f'<b class="wm-zonerp__bulle-quoi">{e(quoi)}</b>' if quoi else "")
    return f'<span class="wm-zonerp__bulle">{tete}{e(dit)}</span>'


def tag(nom, sorte, adresse="", dit="", quoi=""):
    """Un tag de la liste des zones : un sous-forum ou un lieu.

    « Affiche les forums en bouton tag. Et les lieux en petits tags
    simples. » — 8 décembre. Deux sortes, une seule fonction, parce
    que le seul écart est la classe : tout le reste — l'infobulle, le
    focus clavier, l'échappement — doit être identique.

    `tabindex` SEULEMENT S'IL Y A UNE BULLE, et seulement sur ce qui
    n'est pas déjà un lien. Au doigt comme au clavier, c'est le focus
    qui ouvre la bulle : sans lui, elle n'existe qu'à la souris."""
    corps = e(nom) + bulle(dit, quoi)
    c = f"wm-zonerp__tag wm-zonerp__tag--{sorte}"
    if adresse:
        return f'<a class="{c}" href="{e(adresse)}">{corps}</a>'
    return (f'<span class="{c}"' + (' tabindex="0"' if dit else "") +
            f">{corps}</span>")


def lien_ou_pas(adresse, texte):
    """Un lien quand il y en a un, du texte simple sinon.

    « Actuellement, la zone n'est pas accessible. (donc il n'y a pas
    de lien) » : une adresse vide ne doit pas produire un `<a>` mort,
    qui recharge la page et ne dit rien."""
    if not adresse:
        return f'<span class="wm-lieu__sans">{e(texte)}</span>'
    return f'<a class="wm-lieu__lien" href="{e(adresse)}">{e(texte)}</a>'


def entrer(adresse, quoi):
    """Le bouton d'entrée, le même partout.

    « améliore la hiérarchie » — 8 décembre. Les villes ont gagné un
    bouton ENTRER compact ; les dix-sept zones gardaient un lien
    « Aller — Forêt Marécageuse » qui répétait le nom écrit trois
    centimètres à gauche. Dix-sept fois. Deux formes pour la même
    action sur une seule page, et la plus bavarde pour la liste la
    plus longue.

    LE NOM RESTE, POUR QUI N'A QUE LA VOIX : « Entrer » tout seul,
    dix-sept fois de suite dans un lecteur d'écran, ne dit pas où.
    C'est `aria-label` qui le porte, pas le texte à l'écran."""
    if not adresse:
        return f'<span class="wm-lieu__sans">{e(quoi)}</span>'
    return (f'<a class="wm-zonerp__entrer" href="{e(adresse)}" '
            f'aria-label="Entrer — {e(quoi)}">Entrer</a>')


def zones():
    d = lire("zones.json")
    liste = d["zones"] if isinstance(d, dict) and "zones" in d else d
    lieux = lire("lieux-rp.json")
    #  LES ADRESSES SONT CELLES DU FORUM, relevées le 8 décembre, pas
    #  reconstruites à partir du nom : `/f100-fleuve-paisible` ne se
    #  devine pas depuis « Fleuve Paisible ».
    ou = lieux["zones"]
    statuts = lieux.get("statuts", {})

    out = []
    w = out.append

    # ── le chapô, son texte ─────────────────────────────────────────
    w('<div class="wm-annonce wm-annonce--centre wm-annonce--sable">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Où poster son RP</span>'
      "Liste des zones RP</h2>")
    #  SON TEXTE, mot pour mot.
    w('  <p class="wm-annonce__texte">Nous avons décidé de répertorier '
      "tous les lieux où vous pouvez RP sur le forum afin de vous "
      "aider à vous y retrouver.</p>")
    w('  <p class="wm-annonce__texte">Pour connaître les métiers par '
      f'lieux : direction le <a href="{e(lieux["repertoire"])}">répertoire '
      "des personnages</a>, barre latérale, onglets «&nbsp;métiers&nbsp;».</p>")
    w("</div>")

    # ── les villes ──────────────────────────────────────────────────
    #
    #  « Pour chaque ville, chaque sous-lieu, chaque sous-forum : une
    #  infobulle avec la description du lieu. » — 8 décembre.
    #
    #  CES DESCRIPTIONS SONT LES SIENNES, relevées le même jour SUR LE
    #  FORUM : celles des villes et des sous-forums sont les
    #  descriptions de forum, celles des lieux viennent des sujets
    #  t1004 à t1011. Rien n'est réécrit ici, et rien n'est inventé :
    #  un lieu sans description sort sans bulle.
    dits = lire("descriptions-lieux.json")
    zones_dites = dits["zones"]
    paliers_dits = dits["paliers"]
    villes_dites = dits["villes"]
    forums_dits = dits["forums"]
    lieux_dits = dits["lieux"]
    par_ville = {x["nom"]: x for x in lire("lieux.json")["villes"]}

    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Huit villes</span>'
      "Les Villes de Rhode</h2>")
    for v in lieux["villes"]:
        w('  <div class="wm-zonerp">')

        #  ── L'EN-TÊTE : LE NOM, ET LA PORTE À DROITE ────────────────
        #  Le nom portait le lien ; il porte maintenant la bulle, et le
        #  lien est un bouton à part. Un nom qui est à la fois le
        #  titre, le lien et le déclencheur de l'infobulle fait trois
        #  choses d'un seul clic, et on ne sait plus laquelle on
        #  déclenche.
        w('    <div class="wm-zonerp__tete">')
        w('      <div class="wm-zonerp__porte"'
          + (' tabindex="0"' if villes_dites.get(v["nom"]) else "") + ">")
        w(f'        <h3 class="wm-zonerp__nom">{e(v["nom"])}</h3>')
        w("        " + bulle(villes_dites.get(v["nom"], "")))
        w("      </div>")
        if v["adresse"]:
            w("      " + entrer(v["adresse"], v["nom"]))
        w("    </div>")

        #  ── LES SOUS-FORUMS, EN TAGS-BOUTONS ────────────────────────
        #  « Affiche les forums en bouton tag. » Ce sont des endroits
        #  où l'on POSTE : ils méritent la forme d'un bouton.
        if v["forums"]:
            w('    <p class="wm-zonerp__rang">'
              '<span class="wm-zonerp__quoi">Forums</span>')
            for f in v["forums"]:
                w("      " + tag(f["nom"], "forum", f["adresse"],
                                 forums_dits.get(f["adresse"], "")))
            w("    </p>")

        #  ── LES LIEUX, EN PETITS TAGS SIMPLES ───────────────────────
        #  « Et les lieux en petits tags simples. » Ils ne mènent nulle
        #  part : chacun pointait vers le MÊME sujet, huit fois de
        #  suite — « 1 seule fois est suffisant ». Le lien est donc
        #  descendu en pied de carte, une fois, et les lieux ne sont
        #  plus des liens du tout.
        sien = par_ville.get(v["nom"])
        if sien and sien.get("lieux"):
            dits_ici = {x["nom"]: x for x in lieux_dits.get(v["nom"], [])}
            w('    <p class="wm-zonerp__rang">'
              '<span class="wm-zonerp__quoi">Lieux</span>')
            for x in sien["lieux"]:
                d = dits_ici.get(x["nom"], {})
                w("      " + tag(x["nom"], "lieu", "",
                                 d.get("dit", ""), d.get("genre", "")))
            w("    </p>")
            if sien.get("sujet"):
                w(f'    <a class="wm-zonerp__sujet" href="{e(sien["sujet"])}">'
                  f'Les commerces et lieux de {e(v["nom"])}'
                  '<span class="wm-zonerp__fleche" aria-hidden="true">'
                  "&rarr;</span></a>")
        w("  </div>")
    w("</div>")

    # ── les zones sauvages, par palier ──────────────────────────────
    paliers = {}
    for z in liste:
        paliers.setdefault(z.get("palier"), []).append(z)

    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Dix-sept zones, trois paliers</span>'
      "Les Zones Sauvages</h2>")
    for palier in sorted(p for p in paliers if p is not None):
        w(f'  <h3 class="wm-annonce__bloc-titre">Palier {e(palier)}</h3>')
        #  LE PALIER A SA PROPRE DESCRIPTION SUR LE FORUM, et elle dit
        #  le niveau des pokémon en toutes lettres : c'est ce qui
        #  explique pourquoi une zone demande le Palier 2.
        dit_palier = paliers_dits.get(f"Zones Palier {palier}", "")
        if dit_palier:
            w('  <p class="wm-annonce__texte wm-annonce__texte--palier">'
              + e(dit_palier) + "</p>")
        for z in paliers[palier]:
            #  `--zone` SERRE LA LIGNE : le lien passe à droite du nom
            #  au lieu de prendre sa propre ligne. Dix-sept zones à
            #  quatre lignes faisaient une liste qu'on parcourt au
            #  lieu de la lire.
            w('  <div class="wm-lieu wm-lieu--zone">')
            #  `div` ET NON `p` : le parseur HTML ferme un `p` ouvert
            #  dès qu'il voit un `details`. Le titre sortait vide et le
            #  dépliant tombait tout seul dans la grille, sous le lien.
            #  LA DESCRIPTION DU FORUM, PAS CELLE DE LA CARTE.
            #  « Les Zones Sauvages : mettre les vraies descriptions
            #  des forums » — 9 décembre. Les cartes portaient les
            #  phrases courtes de `zones.json`, écrites pour la carte
            #  de Rhode : « Des racines dans l'eau noire et des
            #  passerelles qui tiennent mal. » Celle du forum est la
            #  sienne, et c'est celle que le joueur lit en arrivant.
            w('    <div class="wm-lieu__titre">'
              + pliable(z["nom"],
                        zones_dites.get(z["nom"], z.get("description", "")))
              + "</div>")
            bouts = []
            if z.get("niveau"):
                bouts.append(f'<span class="wm-lieu__fait">{e(z["niveau"])}</span>')
            #  LE STATUT N'EST PAS INVENTÉ. Tant qu'une zone n'en a
            #  pas dans `lieux-rp.json`, sa ligne n'existe pas —
            #  plutôt qu'un « Statut : ⟨…⟩ » répété dix-sept fois.
            if statuts.get(z["nom"]):
                bouts.append(
                    f'<span class="wm-lieu__fait">{e(statuts[z["nom"]])}</span>')
            if bouts:
                w('    <p class="wm-lieu__faits">' + " ".join(bouts) + "</p>")
            w("    " + entrer(ou.get(z["nom"], ""), z["nom"]))
            w("  </div>")
    w("</div>")

    # ── la Ligue ────────────────────────────────────────────────────
    lg = lieux["ligue"]
    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Le bout du chemin</span>'
      "La Ligue</h2>")
    #  LE MONT BATAILLE SE PRÉSENTE COMME UNE ZONE : même ligne, lien
    #  à droite. C'en est une, simplement la dernière.
    w('  <div class="wm-lieu wm-lieu--zone">')
    #  LE MONT BATAILLE N'EST PAS DANS `zones.json` : il n'a ni palier
    #  ni faune. Sa description vient du forum, comme celle des
    #  dix-sept autres — « Pareil pour la Ligue », 9 décembre.
    w('    <div class="wm-lieu__titre">'
      + pliable(lg["nom"], zones_dites.get(lg["nom"], ""))
      + "</div>")
    w("    " + entrer(lg["adresse"], lg["nom"]))
    w("  </div>")
    w("</div>")

    # ── les zones spéciales ─────────────────────────────────────────
    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Ailleurs, et autrement</span>'
      "Les Zones Spéciales</h2>")
    for s in lieux["speciales"]:
        w('  <div class="wm-lieu">')
        w(f'    <p class="wm-lieu__titre">{lien_ou_pas(s["adresse"], s["nom"])}</p>')
        w(f'    <p class="wm-lieu__dit">{e(s["dit"])}</p>')
        w("  </div>")
    w("</div>")
    return "\n".join(out)


# ── LES PENSIONS — t1031 ────────────────────────────────────────────

#  LES DIX-HUIT CLEFS DE TYPE, telles que `css/13-composants.css` les
#  nomme. Une clef absente d'ici donne une pastille sans couleur, et
#  c'est le genre de faute qu'on ne voit qu'une fois publiée — alors
#  on refuse de produire le sujet.
TYPES = (
    "acier", "combat", "dragon", "eau", "electrik", "fee", "feu", "glace",
    "insecte", "normal", "plante", "poison", "psy", "roche", "sol",
    "spectre", "tenebres", "vol",
)

EN_TITRE = {"electrik": "Électrik", "fee": "Fée", "tenebres": "Ténèbres",
            "feu": "Feu", "eau": "Eau", "vol": "Vol", "psy": "Psy",
            "sol": "Sol", "acier": "Acier", "glace": "Glace",
            "roche": "Roche", "plante": "Plante", "poison": "Poison",
            "combat": "Combat", "dragon": "Dragon", "normal": "Normal",
            "insecte": "Insecte", "spectre": "Spectre"}

TAGS = {"pension": "Pension", "elevage": "Élevage"}


def bloc_de_pension(p):
    """Le bloc d'UNE pension de joueur.

    LES SIX INFORMATIONS QU'ELLE A DEMANDÉES, dans cet ordre : le nom
    de la pension, qui la tient, le type travaillé, les tags, le lieu,
    et le lien.

    CE QUE CETTE FONCTION PRODUIT EST EXACTEMENT LE MODÈLE qu'on
    recopie à la main en tête du fichier. Deux chemins vers le même
    bloc finissent par produire deux blocs : celui-ci est la source,
    et le modèle en est une sortie, pas une copie écrite à part.
    """
    #  UN SEUL TYPE, et il doit exister. « les pensions des joueurs
    #  n'ont qu'un type » : une liste ici serait une règle du jeu
    #  contredite par les données.
    #
    #  SAUF LA PENSION COMMUNE, qui ne travaille aucun type : elle
    #  accueille tout le monde. Son entrée n'a pas de clé « type », et
    #  c'est la SEULE façon de ne pas en avoir — une pension de joueur
    #  qui en oublie le type tombe encore sur l'erreur ci-dessous.
    ty = p.get("type")
    if ty is not None and ty not in TYPES:
        raise SystemExit(
            f"pension « {p['nom']} » : type « {ty} » inconnu.\n"
            f"  Les dix-huit : {', '.join(TYPES)}")

    tags = [x for x in p.get("tags", []) if x in TAGS]
    if not tags:
        raise SystemExit(
            f"pension « {p['nom']} » : il faut au moins un tag "
            "(pension, elevage) — sans ça, l'entrée ne dit pas ce "
            "qu'on peut y faire.")

    #  ── L'EN-TÊTE : LE NOM À GAUCHE, LES MARQUES À DROITE ──────────
    #
    #  « Que le type et le tag s'affiche plutôt en haut à droite »
    #  — 8 décembre. Ils étaient sous le nom, dans une rangée à eux :
    #  on lisait le nom, puis qui la tient, puis seulement ce qu'on
    #  peut y faire. En haut à droite, les deux informations qui
    #  TRIENT sont lues d'un coup, carte après carte.
    out = ['    <div class="wm-pension">']
    out.append('      <div class="wm-pension__tete">')
    out.append('        <div class="wm-pension__qui">')
    out.append(f'          <p class="wm-pension__nom">{e(p["nom"])}</p>')
    out.append('          <p class="wm-pension__tenue">tenue par '
               f'<strong>{e(p["joueur"])}</strong></p>')
    out.append("        </div>")
    out.append('        <p class="wm-pension__marques">')
    if ty is not None:
        out.append(f'          <span class="wm-type wm-type--{e(ty)}" '
                   f'data-wm-type="{e(ty)}">{e(EN_TITRE[ty])}</span>')
    for x in tags:
        #  UN MODIFICATEUR PAR TAG : « Que les tags pension & élevage
        #  aient un fond d'une couleur différente. » Sans lui, les
        #  deux sortaient du même gris et ne se distinguaient que par
        #  le mot.
        out.append(f'          <span class="wm-pension__tag '
                   f'wm-pension__tag--{e(x)}">{e(TAGS[x])}</span>')
    out.append("        </p>")
    out.append("      </div>")
    #  LES CONDITIONS, SI ELLE EN A ÉCRIT. « Conditions de la
    #  pension » était une ligne du modèle qu'elle remplissait à la
    #  main, et la carte d'hier l'avait perdue en chemin : son texte
    #  sur t1031 ne pouvait plus y rentrer.
    #
    #  PAS D'ÉCHAPPEMENT ICI, ET C'EST VOULU : elle met des
    #  `<strong>` dans ses conditions, et les échapper les afficherait
    #  en clair. Le fichier de données est le sien, pas une saisie de
    #  joueur — c'est la même règle que pour les annexes.
    if p.get("conditions"):
        out.append('      <p class="wm-pension__conditions">'
                   f'{p["conditions"]}</p>')
    out.append('      <p class="wm-pension__lieu">'
               f'<span>Lieu&nbsp;:</span> {e(p["lieu"])}</p>')
    out.append("      " + renvoi(p["adresse"], "Y déposer", p["nom"]))
    out.append("    </div>")
    return "\n".join(out)


#  LE MODÈLE À RECOPIER, produit par la fonction ci-dessus pour qu'il
#  ne puisse pas s'en écarter. Les valeurs sont des trous à remplir.
MODELE = {
    "nom": "NOM DE LA PENSION",
    "joueur": "NOM DU JOUEUR",
    "type": "eau",
    "tags": ["pension", "elevage"],
    #  LA LIGNE QU'ELLE REMPLIT À LA MAIN. Elle y met des `<strong>` —
    #  voir `AULNE` — et le bloc les garde tels quels.
    "conditions": "CE QU'ELLE ACCEPTE, ET À QUELLES CONDITIONS",
    "lieu": "OÙ ELLE SE TROUVE",
    "adresse": "/tXXXX-adresse-du-sujet",
}

#  LA PENSION COMMUNE, écrite comme les autres pour qu'elle passe par
#  la même fonction et sorte la même carte. Pas de clé « type » : elle
#  n'en travaille aucun, et c'est le seul endroit où cette absence est
#  permise. Son tag « Pension » dit ce qu'on y fait — demandé le 8
#  décembre, parce qu'elle était la seule carte sans marque.
AULNE = {
    "nom": "Pension d'Aulne",
    "joueur": "le staff",
    "tags": ["pension"],
    "lieu": "Aulne",
    "adresse": "/t1028-pension-d-aulne",
    #  SON TEXTE, relevé sur t1031 le 9 décembre. Le bloc d'hier
    #  portait « ⟨à réécrire⟩ » à cette place : elle avait déjà écrit
    #  le vrai texte sur le forum, et recoller le bloc le lui aurait
    #  effacé. Les `<strong>` sont les siens.
    "conditions":
        "La Pension de Mr. Aulne est une pension commune, qui peut servir "
        "à tout le monde. On y dépose des pokémons de <strong>tous "
        "types</strong>. Elle permet de gagner <strong>1 niveau</strong> "
        "tous les <strong>10 jours.</strong> On peut y déposer "
        "<strong>2 pokémons</strong> à la fois.",
}


def pensions():
    out = []
    w = out.append
    w('<div class="wm-annonce wm-annonce--centre wm-annonce--sable">')
    #  SON CHAPÔ, relevé sur t1031 le 9 décembre : titre, texte,
    #  `<strong>` et les deux renvois sont les siens, au caractère
    #  près. Le bloc d'hier portait « ⟨à réécrire⟩ » ici et un titre
    #  de moi : recoller ce bloc aurait effacé ce qu'elle avait écrit.
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Où laisser son équipe</span>'
      "Les pensions &amp; élevages de Rhode</h2>")
    w('  <p class="wm-annonce__texte">Voici un petit sujet pour '
      "répertorier les pensions et les élevages de Rhode. <br><br>"
      "Pour rappel, la pension sert à <strong>y déposer</strong> des "
      "pokémons afin de leur faire gagner de <strong>l'expérience"
      "</strong>. <br><strong>L'élevage</strong> est davantage destiné "
      "aux <strong>reproductions</strong>. <br>Il est possible d'ouvrir "
      "une demande de pension et/ou d'élevage dans le sujet "
      "<strong>Demandes</strong>. Si besoin, vous avez le lien vers "
      "l'annexe des pensions pour mieux vous renseigner. Elle "
      "correspond à l'annexe <strong>Élever ses pokémons</strong>.</p>")
    w('  <p class="wm-annonce__action">'
      '<a class="wm-btn" href="/t995-demandes">Effectuer une demande '
      "de pension/d'élevage</a>"
      '<a class="wm-btn" href="/h12-elever-ses-pokemon">Annexe des '
      "pensions</a></p>")
    w("</div>")

    #  ── UNE SEULE GRILLE, AULNE EN PREMIER ─────────────────────────
    #
    #  « fais en sorte que les pensions s'affichent côte à côte, en
    #  card » — 8 décembre. Elles étaient en deux sections, et celle
    #  d'Aulne n'était même pas une carte : un bloc d'annonce, sans
    #  type ni tag, qu'on ne pouvait pas comparer aux autres.
    #
    #  SON ORDRE EST TENU, comme demandé le 7 : elle est la première
    #  carte de la grille, pas une section au-dessus.
    #
    #  ET ELLE PORTE UN TAG « Pension », demandé le 8 : sans lui, la
    #  seule carte sans marque était celle du staff, et on la lisait
    #  comme une carte incomplète.
    #  DEUX SECTIONS, PAS UNE SEULE GRILLE — 9 décembre : « il faut une
    #  distinction entre la pension d'Aulne et les autres, celle des
    #  joueurs ».
    #
    #  Le 7, la demande était l'inverse : qu'Aulne soit la première
    #  carte de la grille plutôt qu'une section à part. Ce qui a changé
    #  entre les deux, c'est que la carte a gagné ses conditions : une
    #  pension commune et une pension de joueur ne s'ouvrent pas aux
    #  mêmes règles, et côte à côte sans rien les séparer, on lit les
    #  conditions d'Aulne comme celles de tout le monde.
    des_joueurs = lire("pensions.json").get("pensions", [])
    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Tenue par le staff</span>'
      "La pension commune</h2>")
    w('  <div class="wm-pensions">')
    w(bloc_de_pension(AULNE))
    w("  </div>")
    w("</div>")

    w('<div class="wm-annonce">')
    w('  <h2 class="wm-annonce__titre">'
      '<span class="wm-annonce__soustitre">Tenues par les joueurs</span>'
      "Les autres pensions</h2>")
    if des_joueurs:
        w('  <div class="wm-pensions">')
        for p in des_joueurs:
            w(bloc_de_pension(p))
        w("  </div>")
    else:
        #  CE PASSAGE EST LE SIEN À ÉCRIRE, et il disparaîtra tout seul
        #  le jour où une pension de joueur existera.
        w('  <p class="wm-annonce__texte">⟨aucune pension de joueur '
          "n'existe encore. Quand il y en aura, chacune prendra un bloc "
          "ici : le nom, une phrase, et le lien vers son sujet.⟩</p>")
    w("</div>")
    return "\n".join(out)


# ── L'EN-TÊTE DE CHAQUE FICHIER ─────────────────────────────────────

EN_TETE = """<!-- ══════════════════════════════════════════════════════════════════
     {titre} — {sujet}
     Produit par `outils/listes.py`. NE PAS ÉDITER À LA MAIN :
     relancer `python3 outils/listes.py`.

     {source}

     ── À FAIRE AVANT DE COLLER ───────────────────────────────────

     Les passages entre ⟨chevrons⟩ sont de moi et attendent ton
     texte. Il y en a {combien}. Cherche « ⟨ » : il n'y en a nulle
     part ailleurs.
     ══════════════════════════════════════════════════════════════════ -->

"""


def ecrire(nom, titre, sujet, source, corps, modele=None):
    combien = corps.count("⟨")
    texte = EN_TETE.format(
        titre=titre, sujet=sujet, source=source, combien=combien)
    if modele is not None:
        texte += modele
    texte += corps + "\n"
    (SORTIE / f"{nom}.a-coller.html").write_text(texte, "utf-8")
    #  LA VERSION À COLLER EST SUR UNE SEULE LIGNE : l'éditeur de
    #  Forumactif change chaque retour du code en `<br>`.
    sur_une_ligne = " ".join(
        l.strip() for l in corps.splitlines() if l.strip()
    )
    (SORTIE / f"{nom}.a-coller.min.html").write_text(sur_une_ligne, "utf-8")
    print(f"  {nom:26} {len(sur_une_ligne):>6} caractères, "
          f"{combien} passage(s) à réécrire")


if __name__ == "__main__":
    print("listes :")
    ecrire(
        "liste-des-zones-rp", "LISTE DES ZONES RP", "t1032",
        "Les dix-sept zones, leurs paliers, leurs tranches de niveaux\n"
        "     et leurs descriptions viennent de `data/zones.json`, mot pour\n"
        "     mot. C'est le fichier qui sert déjà l'annexe de la région et\n"
        "     les en-têtes de zone : cette liste ne peut donc pas s'en\n"
        "     désaccorder.",
        zones())
    #  LE MODÈLE EST PRODUIT PAR LA MÊME FONCTION que les vraies
    #  entrées. Écrit à la main à côté, il aurait dérivé au premier
    #  changement de structure — et c'est exactement le bloc qu'on
    #  recopie en confiance, sans le relire.
    modele = """<!-- ── LE BLOC D'UNE PENSION DE JOUEUR ───────────────────────────────

     À COLLER DANS `<div class="wm-pensions">`, une fois par pension.
     Remplace les valeurs en majuscules.

       · LE TYPE : une classe `wm-type--xxx` et le même mot en
         `data-wm-type`. acier combat dragon eau electrik fee feu
         glace insecte normal poison plante psy roche sol spectre
         tenebres vol — un seul.
       · LES TAGS : garde « Pension », « Élevage », ou les deux.

{bloc}

     ─────────────────────────────────────────────────────────────── -->

""".format(bloc="\n".join(
        "     " + l.strip() for l in bloc_de_pension(MODELE).splitlines()))

    ecrire(
        "liste-des-pensions", "LISTE DES PENSIONS", "t1031",
        "La Pension d'Aulne est t1028. Les pensions de joueurs viennent\n"
        "     de `data/pensions.json`, vide pour l'instant : la section le\n"
        "     DIT plutôt que de montrer un exemple inventé, qui finirait\n"
        "     publié et que quelqu'un cliquerait.",
        pensions(), modele)
