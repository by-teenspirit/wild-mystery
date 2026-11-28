#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/annexe-progression.py — le corps de l'annexe 08
#
#  USAGE :  python3 outils/annexe-progression.py
#
#  Écrit le corps de `pages/annexe-guide-du-dresseur.html`, entre les
#  deux bornes que `outils/annexes.py` respecte. L'enveloppe — la tête,
#  le sommaire, le pied — reste à `annexes.py` ; ici on ne remplit que
#  ce qui se rédige.
#
#  ── TROIS ONGLETS DANS UNE SEULE PAGE ───────────────────────────────
#
#  « Un onglet pour les paliers, un onglet d'explication pour les
#  missions, un onglet concernant les médailles » — et c'est bien UNE
#  annexe, « Progresser dans Rhode », pas trois.
#
#  Les onglets sont en CSS pur : trois boutons radio, trois étiquettes,
#  trois panneaux. Pas une ligne de JavaScript pour montrer et cacher
#  trois blocs, et la page reste utilisable si le script du forum tombe.
#
#  ── DEUX COUPES, QUI SE TROUVENT ÊTRE LES BONNES ────────────────────
#
#  Les trois onglets réunis faisaient soixante-dix mille caractères.
#  La page tient de toute façon sous la limite, mais les deux coupes
#  valaient d'être faites pour elles-mêmes :
#
#  · **les quatre communs ne sont écrits qu'une fois par palier**, pas
#    une fois par maison. Six fois le même texte, c'est six fois
#    l'occasion de les corriger à cinq endroits sur six ;
#  · **le nom de la mesure ne figure pas.** `cloture 3`, `pokedex 20` :
#    c'est le vocabulaire de la base, utile dans le dépôt et dans le
#    panneau du staff, illisible pour une joueuse.
#
#  ── LE TEXTE N'EST PAS ÉCRIT ICI ────────────────────────────────────
#
#  Les objectifs viennent de `data/arbre.json`, les médailles de
#  `data/medailles.json` — relevées mot pour mot sur t1012. Ce fichier
#  ne compose aucune phrase de jeu : il met en page ce qui existe.
#
#  L'onglet des missions est donc À TROU. « Je veux pas que le texte
#  soit fait par IA » : il porte sa structure et les douze missions
#  héritées de la V1, et le paragraphe d'explication est un emplacement
#  marqué, pas une invention.
# ════════════════════════════════════════════════════════════════════

import html
import importlib.util
import json
import pathlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
ARBRE = RACINE / "data" / "arbre.json"
MEDAILLES = RACINE / "data" / "medailles.json"
PAGE = RACINE / "pages" / "annexe-guide-du-dresseur.html"
SLUG = "guide-du-dresseur"

#  LA BORNE DE FORUMACTIF POUR UNE PAGE HTML. Une page plus longue est
#  enregistrée tronquée, sans un mot : ce qui suit disparaît.
#  C'est le même nombre que celui qu'annonce `outils/annexes.py` à la
#  fin de son passage — un message de forum s'arrête bien plus tôt, à
#  65 535, mais une annexe n'est pas un message.
PLAFOND = 128000

E = html.escape


def annexes():
    """`outils/annexes.py`, pour son pied de page et ses bornes.

    IMPORTÉ PLUTÔT QUE RECOPIÉ : le pied porte l'annexe suivante et
    l'adresse du staff, et il change dès qu'on touche au sommaire. En
    avoir une seconde copie ici, c'est se promettre de l'oublier."""
    chemin = RACINE / "outils" / "annexes.py"
    spec = importlib.util.spec_from_file_location("annexes", chemin)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# ── LE DESSIN ───────────────────────────────────────────────────────
#
#  Un tronc CONTINU du palier 1 au palier 3, et les maisons en branches
#  latérales. La version à fourche se coupait à chaque étage, et c'est
#  là que la pastille du palier se faisait manger par le tronc.
#
#  Les six objectifs d'une maison tiennent dans UNE MÊME FEUILLE :
#  « les objectifs de groupes + les missions, je les vois au même
#  niveau, vu qu'on ne débloque pas un objectif pour passer à
#  l'autre » — 26 novembre. Des perles en file diraient le contraire.

L, H = 1160, 1100
CX = L / 2
PL_L, PL_H = 146, 92
#  Les branches basses vont plus loin que les hautes : c'est ce qui
#  donne la silhouette d'un arbre sans dessiner de feuillage.
PORTEE = (392, 344, 294)
#  LES DEUX ÉTAGES SE SONT ÉCARTÉS. À quatre-vingt-quatre pixels
#  d'écart pour des feuilles de quatre-vingt-douze, elles se
#  chevauchaient ; et l'étiquette du collier, passée sous les perles
#  comme demandé, tombait sur la pastille du palier d'en dessous. Les
#  deux se règlent en donnant de la place, pas en rapetissant.
ETAGES = [
    {"p": "2", "bas": 1008, "porte": 560, "collier": 938, "large": (14, 9),
     "g": [870, 755, 640], "d": [850, 735, 620]},
    {"p": "3", "bas": 560, "porte": 120, "collier": 490, "large": (9, 5),
     "g": [422, 307, 192], "d": [402, 287, 172]},
]


def tronc(y0, y1, w0, w1):
    """Un tronc qui s'affine en montant. Deux droites et deux courbes :
    une barre d'épaisseur constante fait un tuyau, pas un arbre."""
    return (
        '<path class="wm-paliers__tronc" d="M {:.0f} {:.0f} '
        "C {:.0f} {:.0f} {:.0f} {:.0f} {:.0f} {:.0f} L {:.0f} {:.0f} "
        'C {:.0f} {:.0f} {:.0f} {:.0f} {:.0f} {:.0f} Z"/>'
    ).format(
        CX - w0, y0, CX - w0, y0 - (y0 - y1) * 0.5,
        CX - w1, y1 + (y0 - y1) * 0.3, CX - w1, y1,
        CX + w1, y1, CX + w1, y1 + (y0 - y1) * 0.3,
        CX + w0, y0 - (y0 - y1) * 0.5, CX + w0, y0,
    )


def dessin(arbre):
    b = arbre["branches"]
    o = []
    #  LES BANDES D'ÉTAGE D'ABORD, sous tout le reste : en SVG l'ordre
    #  du document est l'ordre d'empilement.
    for e in ETAGES:
        o.append(
            '<rect class="wm-paliers__etage" data-wm-palier="{}" x="0" y="{:.0f}"'
            ' width="{}" height="{:.0f}"/>'.format(
                e["p"], e["porte"], L, e["bas"] - e["porte"])
        )
    for e in ETAGES:
        o.append(tronc(e["bas"], e["porte"], *e["large"]))

    for e in ETAGES:
        for i, maison in enumerate(b):
            cote, rang = (-1, i) if i < 3 else (1, i - 3)
            py = (e["g"] if cote < 0 else e["d"])[rang]
            reach = PORTEE[rang]
            xp = CX + cote * reach
            clef = maison["clef"]
            y0 = py + 40
            o.append(
                '<path class="wm-paliers__rameau" data-wm-maison="{}"'
                ' d="M {:.0f} {:.0f} C {:.0f} {:.0f} {:.0f} {:.0f} {:.0f} {:.0f}"/>'
                .format(clef, CX + cote * 7, y0, CX + cote * reach * 0.45, y0 + 2,
                        CX + cote * reach * 0.62, py, xp - cote * PL_L / 2, py)
            )
            #  DEUX RECTANGLES, ET PAS UN SEUL TEINTÉ. Le premier est
            #  OPAQUE : sans lui, la branche qu'on vient de tracer se
            #  voit au travers de la feuille, et on lit un trait qui
            #  passe sur un nom de maison. Le second porte la couleur,
            #  pâle, mais il la pose sur l'opaque — plus rien derrière.
            o.append(
                '<rect class="wm-paliers__fond" x="{:.0f}" y="{:.0f}"'
                ' width="{}" height="{}" rx="18"/>'.format(
                    xp - PL_L / 2, py - PL_H / 2, PL_L, PL_H)
            )
            o.append(
                '<rect class="wm-paliers__feuille" data-wm-maison="{}" x="{:.0f}"'
                ' y="{:.0f}" width="{}" height="{}" rx="18"/>'.format(
                    clef, xp - PL_L / 2, py - PL_H / 2, PL_L, PL_H)
            )
            o.append(
                '<text class="wm-paliers__maison" data-wm-maison="{}" x="{:.0f}"'
                ' y="{:.0f}">{}</text>'.format(clef, xp, py - 24, E(maison["nom"]))
            )
            for k, ob in enumerate(maison["paliers"][e["p"]]):
                #  UNE MISSION PAS ENCORE ÉCRITE SE DESSINE COMME UNE
                #  MISSION : elle le sera, et le dessin ne doit pas
                #  changer de forme ce jour-là.
                genre = "mission" if ob["genre"] in ("mission", "a-ecrire") else "maison"
                o.append(
                    '<circle class="wm-paliers__perle" data-wm-genre="{}"'
                    ' data-wm-maison="{}" cx="{:.0f}" cy="{:.0f}" r="7.5"/>'.format(
                        genre, clef, xp + (k % 3 - 1) * 28, py + (2 if k < 3 else 26))
                )

    for e in ETAGES:
        yc = e["collier"]
        o.append(
            '<rect class="wm-paliers__collier" x="{:.0f}" y="{:.0f}" width="142"'
            ' height="30" rx="15"/>'.format(CX - 71, yc - 15)
        )
        for k in range(len(arbre["communs"][e["p"]])):
            o.append(
                '<circle class="wm-paliers__perle" data-wm-genre="commun"'
                ' cx="{:.0f}" cy="{:.0f}" r="8"/>'.format(CX - 48 + k * 32, yc)
            )
        #  SOUS LE COLLIER, ET CENTRÉ. À droite, l'étiquette avait l'air
        #  de nommer le vide plutôt que les quatre perles.
        o.append(
            '<text class="wm-paliers__collier-texte" data-wm-palier="{}"'
            ' x="{:.0f}" y="{:.0f}">4 OBJECTIFS DE PALIERS COMMUNS</text>'.format(
                e["p"], CX, yc + 32)
        )

    for e in ETAGES:
        y = e["porte"]
        #  LE SEUIL EST COUPÉ sous la pastille : un trait qui lui passe
        #  derrière la fait flotter.
        o.append('<line class="wm-paliers__seuil" x1="0" y1="{y}" x2="{a:.0f}"'
                 ' y2="{y}"/>'.format(y=y, a=CX - 32))
        o.append('<line class="wm-paliers__seuil" x1="{a:.0f}" y1="{y}" x2="{L}"'
                 ' y2="{y}"/>'.format(y=y, a=CX + 210, L=L))
        #  LE HALO est ce qui empêche le tronc de manger la pastille.
        o.append('<circle class="wm-paliers__halo" cx="{:.0f}" cy="{}" r="27"/>'
                 .format(CX, y))
        o.append('<circle class="wm-paliers__porte" cx="{:.0f}" cy="{}" r="21"/>'
                 .format(CX, y))
        o.append('<text class="wm-paliers__porte-chiffre" x="{:.0f}" y="{}">{}'
                 "</text>".format(CX, y, e["p"]))
        o.append('<text class="wm-paliers__porte-texte" x="{:.0f}" y="{}">'
                 "PALIER {} · les zones s'ouvrent</text>".format(CX + 32, y, e["p"]))

    o.append('<circle class="wm-paliers__moyeu" cx="{:.0f}" cy="1040" r="33"/>'
             .format(CX))
    o.append('<text class="wm-paliers__moyeu-texte" x="{:.0f}" y="1033">PALIER</text>'
             .format(CX))
    o.append('<text class="wm-paliers__moyeu-chiffre" x="{:.0f}" y="1056">1</text>'
             .format(CX))

    #  LE DESSIN EST DÉCORATIF : à 390 px une perle de huit pixels ne se
    #  lit pas, et un lecteur d'écran n'a rien à faire de cent cercles.
    #  Les listes portent le texte, et elles ne sont pas un repli.
    return ('<svg class="wm-paliers__dessin" viewBox="0 84 {} {}" aria-hidden="true">'
            "{}</svg>").format(L, H - 84, "".join(o))


# ── LES LISTES ──────────────────────────────────────────────────────


#  Ce que l'infobulle dit, et pourquoi elle existe : « pour chaque
#  objectif, une infobulle et l'information de l'action ». Deux
#  phrases possibles, parce qu'il n'y a que deux façons de remplir un
#  objectif — la base le voit toute seule, ou quelqu'un le constate.
def comment(ob):
    if ob.get("mesure") is None:
        return "Le staff le note quand c'est fait."
    return "Compté tout seul, dès que c'est fait sur le forum."


def ligne(ob, genre):
    """Un objectif, avec son infobulle.

    `tabindex` ET `:hover` : une infobulle qui n'apparaît qu'au survol
    n'existe pas sur un téléphone. Au doigt, l'objectif prend le focus
    et l'infobulle s'ouvre."""
    if ob["titre"].strip() == "":
        return ""
    return (
        '<li class="wm-paliers__objectif" data-wm-genre="{genre}" tabindex="0">'
        '<span class="wm-paliers__quoi">{titre}</span>'
        '<span class="wm-paliers__bulle" role="note">{info}</span></li>'
    ).format(genre=genre, titre=E(ob["titre"]), info=E(comment(ob)))


def colonne_de_maison(maison, palier):
    """Les quatre objectifs d'une maison, pour un palier."""
    return (
        '<div class="wm-paliers__colonne" data-wm-maison="{clef}">'
        '<p class="wm-paliers__colonne-titre">{nom}</p>'
        '<ul class="wm-paliers__liste">{lignes}</ul></div>'
    ).format(
        clef=maison["clef"], nom=E(maison["nom"]),
        lignes="".join(
            ligne(o, "maison")
            for o in maison["paliers"][palier] if o["genre"] == "maison"
        ),
    )


def carte_de_palier(arbre, palier):
    """UN PALIER, UNE CARTE, ET LES TROIS COUCHES DEDANS.

    « Il faut bien faire comprendre qu'il faut faire ET les objectifs
    communs ET les objectifs de groupe. Pour le moment ce n'est pas
    clair. » — 28 novembre.

    Avant, les communs étaient dans une carte et les maisons dans une
    autre, plus bas : rien ne disait que les deux comptent pour le même
    palier. Ici les trois couches sont dans la même carte, séparées par
    un « + », et la carte se referme sur « = 10 »."""
    return (
        '<section class="wm-paliers__palier">'
        '<header class="wm-paliers__tete">'
        '<span class="wm-paliers__pastille">{p}</span>'
        '<h3 class="wm-paliers__titre">Pour passer au palier {p}</h3>'
        "</header>"
        '<div class="wm-paliers__couche" data-wm-genre="commun">'
        '<p class="wm-paliers__couche-titre">Les 4 objectifs de paliers communs'
        "<em>les mêmes pour les six maisons</em></p>"
        '<ul class="wm-paliers__liste">{communs}</ul></div>'
        '<p class="wm-paliers__et">et</p>'
        '<div class="wm-paliers__couche" data-wm-genre="maison">'
        '<p class="wm-paliers__couche-titre">Les 4 objectifs de ta maison'
        "<em>chaque maison a les siens</em></p>"
        '<div class="wm-paliers__colonnes">{maisons}</div></div>'
        '<p class="wm-paliers__et">et</p>'
        '<div class="wm-paliers__couche" data-wm-genre="mission">'
        '<p class="wm-paliers__couche-titre">2 missions'
        "<em>écrites pour toi par le staff, et pas les mêmes pour deux "
        "personnes</em></p></div>"
        '<p class="wm-paliers__somme">= {n} objectifs, et il les faut tous</p>'
        "</section>"
    ).format(
        p=palier, n=arbre["parPalier"],
        communs="".join(ligne(o, "commun") for o in arbre["communs"][palier]),
        maisons="".join(
            colonne_de_maison(m, palier) for m in arbre["branches"]
        ),
    )


def onglet_des_paliers(arbre):
    return (
        '<div class="wm-paliers">'
        '<p class="wm-paliers__chapo">Ton personnage commence au palier 1. '
        "Chaque palier ouvre de nouvelles zones de Rhode, et il se prend en "
        "entier : <b>dix objectifs, pas neuf</b>. Quatre sont les mêmes pour "
        "tout le monde, quatre dépendent de ta maison, et les deux derniers "
        "sont des missions que le staff écrit pour ton personnage.</p>"
        + dessin(arbre)
        + '<p class="wm-paliers__legende">'
        '<span data-wm-genre="commun"><i></i>4 objectifs communs, sur le tronc</span>'
        '<span data-wm-genre="maison"><i></i>4 objectifs de ta maison</span>'
        '<span data-wm-genre="mission"><i></i>2 missions</span></p>'
        + "".join(carte_de_palier(arbre, p) for p in ("2", "3"))
        + "</div>"
    )


def onglet_des_missions(arbre):
    """L'ONGLET N'EN LISTE AUCUNE, ET C'EST LE POINT.

    « Pour chaque groupe, les missions on les écrira nous-mêmes et
    elles changeront pour chaque personne. » — 28 novembre. Une liste
    figée ferait croire à un catalogue où chacun viendrait choisir, et
    la première personne à qui le staff en donne une autre aurait
    raison de le faire remarquer."""
    return (
        '<div class="wm-paliers wm-paliers--missions">'
        '<p class="wm-paliers__chapo">Une mission est un objectif écrit '
        "<b>pour ton personnage</b>. Deux par palier, et elles ne sont pas les "
        "mêmes d'une personne à l'autre : c'est le staff qui les écrit, à "
        "partir de ce que ton personnage est en train de vivre.</p>"
        "<!-- ═══════════════════════════════════════════════════════\n"
        "     TON TEXTE ICI. Ce qui est écrit au-dessus ne tient que sur\n"
        "     ce que tu as dit le 28 novembre : deux par palier, écrites\n"
        "     par le staff, différentes pour chacun. Le reste — qui les\n"
        "     donne, quand, comment on les rend, ce qui se passe si on\n"
        "     bloque — est à toi.\n"
        "     ═══════════════════════════════════════════════════════ -->"
        "</div>"
    )


#  ── LES SPRITES DES RÉCOMPENSES ─────────────────────────────────────
#
#  Les slugs de `data/objets.json` sont « l'anglais de PokeAPI » depuis
#  le premier jour, et c'est exactement ce qui rend ceci possible sans
#  rien héberger : la même source, et le même commit épinglé, que les
#  rendus de pokémon des quatorze annexes.
#
#  Deux slugs étaient des traductions à moi et n'allaient donc nulle
#  part : « Poing Chance » est le Lucky Punch et « Pierre Stase » est
#  l'Everstone. Corrigés dans le catalogue, ils ont leur image comme
#  les autres.
SPRITES = (
    "https://raw.githubusercontent.com/PokeAPI/sprites"
    "/bfb75391935310368065096fa08c51e8970bc43e/sprites/items"
)


def noms_des_objets():
    d = json.loads((RACINE / "data" / "objets.json").read_text(encoding="utf-8"))
    return {o["slug"]: o["nom"] for o in d["objets"] + d.get("horsBoutique", [])}


def recompense(med, noms):
    """Les pokédollars, puis les objets en images.

    UN BON N'A PAS DE SPRITE, et n'en aura pas : « 1 objet rare au
    choix » n'est pas un objet, c'est une promesse qu'on échange auprès
    du staff. Il s'affiche donc en toutes lettres, et c'est ce qui le
    distingue au premier coup d'œil d'une récompense qui tombe toute
    seule."""
    bouts = []
    if med["pokedollars"] > 0:
        #  `₽` POUR LE POKÉDOLLAR, et pas une image : c'est un caractère,
        #  il suit la taille du texte, il se copie-colle, et il ne
        #  demande rien au réseau. Le nombre est séparé du signe par une
        #  espace fine insécable — celle des milliers — pour que les
        #  deux ne se détachent jamais en fin de ligne.
        bouts.append(
            '<span class="wm-medailles__sous">{}\u202f<b>₽</b></span>'.format(
                "{:,}".format(med["pokedollars"]).replace(",", "\u202f"))
        )
    for o in med["objets"]:
        nom = noms.get(o["slug"], o["slug"])
        if o["slug"].startswith("bon-"):
            bouts.append('<span class="wm-medailles__bon">{}</span>'.format(E(nom)))
            continue
        bouts.append(
            '<span class="wm-medailles__objet">'
            '<img src="{}/{}.png" alt="{}" width="30" height="30" loading="lazy">'
            "{}</span>".format(
                SPRITES, o["slug"], E(nom),
                "" if o["quantite"] == 1
                else '<b class="wm-medailles__fois">{}</b>'.format(o["quantite"]))
        )
    return '<span class="wm-medailles__gain">{}</span>'.format("".join(bouts))


def palier_de_medaille(med, noms, rang=None):
    return (
        '<li class="wm-medailles__ligne">{rang}'
        '<span class="wm-medailles__nom">{nom}</span>'
        '<span class="wm-medailles__quoi">{quoi}</span>{gain}</li>'
    ).format(
        rang="" if rang is None
        else '<span class="wm-medailles__rang">{}</span>'.format(rang),
        nom=E(med["nom"]), quoi=E(med["condition"]), gain=recompense(med, noms),
    )


def onglet_des_medailles(med):
    """Les séries d'abord, les isolées ensuite, catégorie par catégorie.

    ── POURQUOI LES SÉRIES ──────────────────────────────────────────

    « J'aimerais bien montrer que ça ressemble à des niveaux, par
    exemple entre petit collectionneur et maître collectionneur. »
    Soixante-quatre lignes à plat cachaient que sept d'entre elles sont
    la même médaille, sept fois plus haut. Une série porte donc un
    rang, et les rangs se lisent d'un coup."""
    noms = noms_des_objets()
    series = {s["clef"]: s for s in med.get("series", [])}
    rayons = []
    for cat in med["categories"]:
        dedans = [m for m in med["medailles"] if m["categorie"] == cat["clef"]]
        blocs = []
        vues = set()
        for m in dedans:
            clef = m.get("serie")
            if clef is None or clef in vues:
                continue
            vues.add(clef)
            membres = sorted(
                (x for x in dedans if x.get("serie") == clef),
                key=lambda x: x["rangDansLaSerie"],
            )
            #  UNE FAMILLE N'A PAS DE RANG : les seize types sont
            #  parallèles, pas empilés. Leur coller un numéro dirait
            #  qu'il faut faire « Normal » avant « Combat ».
            echelle = series[clef]["forme"] == "echelle"
            blocs.append(
                '<div class="wm-medailles__serie" data-wm-forme="{forme}">'
                '<p class="wm-medailles__serie-titre">{nom} '
                '<span>{n} {quoi}</span></p>'
                '<ul class="wm-medailles__liste">{lignes}</ul></div>'.format(
                    forme=series[clef]["forme"], nom=E(series[clef]["nom"]),
                    n=len(membres),
                    #  UNE FAMILLE N'A PAS DE PALIERS : « 16 paliers »
                    #  pour les seize types promettrait un ordre.
                    quoi="paliers" if echelle else "médailles",
                    lignes="".join(
                        palier_de_medaille(
                            x, noms, x["rangDansLaSerie"] if echelle else None)
                        for x in membres
                    ),
                )
            )
        seules = [m for m in dedans if m.get("serie") is None]
        if seules:
            blocs.append(
                '<ul class="wm-medailles__liste">{}</ul>'.format(
                    "".join(palier_de_medaille(x, noms) for x in seules))
            )
        rayons.append(
            '<section class="wm-medailles__rayon">'
            '<header class="wm-medailles__tete">'
            '<h3 class="wm-medailles__titre">{nom}</h3>'
            '<span class="wm-medailles__combien">{n}</span></header>{note}'
            "{blocs}</section>".format(
                nom=E(cat["nom"]), n=len(dedans),
                note="" if cat["note"] == ""
                else '<p class="wm-medailles__note">{}</p>'.format(E(cat["note"])),
                blocs="".join(blocs),
            )
        )
    return '<div class="wm-medailles">' + "".join(rayons) + "</div>"


# ── LA PAGE ─────────────────────────────────────────────────────────

ONGLETS = (
    ("paliers", "Les paliers"),
    ("missions", "Les missions"),
    ("medailles", "Les médailles"),
)


def corps(arbre, med, pied):
    panneaux = {
        "paliers": onglet_des_paliers(arbre),
        "missions": onglet_des_missions(arbre),
        "medailles": onglet_des_medailles(med),
    }
    #  ── TROIS BOUTONS RADIO, ET PAS UNE LIGNE DE SCRIPT ──────────────
    #
    #  Les trois `input` viennent EN PREMIER parce que CSS ne sait
    #  regarder qu'en avant : `#x:checked ~ …` n'atteint que les frères
    #  qui suivent. Ils sont cachés par la feuille, et ce sont les
    #  étiquettes qu'on voit.
    boutons = "".join(
        '<input class="wm-progression__radio" type="radio" name="wm-progression"'
        ' id="wm-progression-{clef}"{coche}>'.format(
            clef=clef, coche=" checked" if i == 0 else "")
        for i, (clef, _) in enumerate(ONGLETS)
    )
    etiquettes = "".join(
        '<label class="wm-progression__onglet" for="wm-progression-{}">{}</label>'
        .format(clef, E(nom)) for clef, nom in ONGLETS
    )
    panneau = "".join(
        '<div class="wm-progression__panneau" data-wm-onglet="{}">{}</div>'.format(
            clef, panneaux[clef]) for clef, _ in ONGLETS
    )
    return """<!-- ▼▼▼ DÉBUT DU CORPS — c'est la seule partie qu'on rédige ▼▼▼ -->
<div class="wm-annexe" style="--annexe-fond: url('{fond}'); --annexe-rendu: url('{rendu}')">

  <nav class="wm-annexe__sommaire" data-wm-sommaire aria-label="Les annexes"></nav>

  <div class="wm-annexe__corps">
    <div class="wm-annexe__colonne">

      <p class="wm-annexe__surtitre">Annexe 08</p>
      <h1 class="wm-annexe__titre">Progresser dans <em>Rhode</em></h1>

      <div class="wm-annexe__blocs">

        <div class="wm-progression">{boutons}<div class="wm-progression__onglets">\
{etiquettes}</div>{panneau}</div>

{pied}
      </div>
    </div>
  </div>
</div>
<!-- ▲▲▲ FIN DU CORPS ▲▲▲ -->""".format(
        fond="{}/assets/zones/lande-broussailleuse.jpg".format(
            "https://by-teenspirit.github.io/wild-mystery"),
        rendu="https://raw.githubusercontent.com/PokeAPI/sprites/"
              "bfb75391935310368065096fa08c51e8970bc43e/sprites/pokemon/other/"
              "official-artwork/448.png",
        boutons=boutons, etiquettes=etiquettes, panneau=panneau, pied=pied,
    )


def main():
    mod = annexes()
    arbre = json.loads(ARBRE.read_text(encoding="utf-8"))
    med = json.loads(MEDAILLES.read_text(encoding="utf-8"))

    nouveau = corps(arbre, med, mod.pied_de_page(SLUG))
    page = PAGE.read_text(encoding="utf-8")
    if mod.entre_les_bornes(page) is None:
        raise SystemExit("{} n'a plus ses bornes de corps".format(PAGE.name))
    page = mod.remplacer_le_corps(page, nouveau)

    #  LA BORNE DE FORUMACTIF SE VÉRIFIE ICI, pas au collage : une page
    #  trop longue est enregistrée tronquée, sans un mot.
    if len(page) > PLAFOND:
        raise SystemExit(
            "{} ferait {} caractères, la limite est {}".format(
                PAGE.name, len(page), PLAFOND)
        )
    PAGE.write_text(page, encoding="utf-8")
    print("   {} — {} caractères sur {} ({} %)".format(
        PAGE.name, len(page), PLAFOND, round(100 * len(page) / PLAFOND)))


if __name__ == "__main__":
    main()
