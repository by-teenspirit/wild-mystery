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

L, H = 1160, 880
CX = L / 2
PL_L = 142
#  La feuille, répartie autour de `py` : 34 au-dessus, 40 en dessous.
#  Sa hauteur en DÉCOULE, pour que les trois ne puissent pas se
#  contredire le jour où l'une des deux bouge.
PL_HAUT, PL_BAS = 34, 40
PL_H = PL_HAUT + PL_BAS
#  Les branches basses vont plus loin que les hautes : c'est ce qui
#  donne la silhouette d'un arbre sans dessiner de feuillage.
PORTEE = (392, 344, 294)
ETAGES = [
    {"p": "2", "bas": 788, "porte": 452, "collier": 748, "large": (10, 8),
     "g": [690, 606, 522], "d": [672, 588, 504]},
    #  LE COLLIER DU HAUT EST REMONTÉ (28 novembre) : son étiquette
    #  est passée SOUS lui, et à 412 elle tombait en plein sur la
    #  pastille du palier 2. Mesuré : étiquette à 439, halo de la
    #  pastille de 425 à 479.
    {"p": "3", "bas": 452, "porte": 116, "collier": 384, "large": (8, 6),
     "g": [354, 270, 186], "d": [336, 252, 168]},
]


def bulle(ob, genre):
    """Ce que dit l'infobulle d'une perle.

    ELLE DIT CE QU'IL FAUT FAIRE, pas le nom de la case. Une perle est
    un rond de huit pixels : si son infobulle répète « Mission », elle
    n'apprend rien à personne. Et une mission pas encore écrite le dit
    plutôt que de s'annoncer vide — le dessin, lui, ne change pas de
    forme ce jour-là."""
    titre = ob["titre"].strip()
    if titre == "":
        return {
            "commun": "Objectif commun — à écrire",
            "maison": "Objectif de maison — à écrire",
        }.get(genre, "Mission — à écrire")
    quoi = {"commun": "Objectif commun", "maison": "Objectif de maison"}
    return "{} · {}".format(quoi.get(genre, "Mission"), titre)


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
            #  LA FEUILLE N'EST PAS CENTRÉE SUR `py`, ET C'EST EXPRÈS.
            #
            #  « Ici, il manque un padding bottom » — 28 novembre, sur
            #  la feuille de Malin. Mesuré : la seconde rangée de
            #  perles finissait à 2,5 px du bord bas, contre 23 px de
            #  vide au-dessus du nom. Les perles étaient posées
            #  CONTRE le bord.
            #
            #  Grandir la feuille n'était pas la solution : les étages
            #  sont espacés de 84 px et elle en fait déjà 74, donc dix
            #  de plus et deux feuilles voisines se touchent. On la
            #  DÉCALE : 34 px au-dessus de `py`, 40 en dessous. Même
            #  hauteur, mêmes écarts entre feuilles, et le vide passe
            #  de 2,5 px à 9,5 — à peu près celui du haut.
            o.append(
                '<rect class="wm-paliers__feuille" data-wm-maison="{}" x="{:.0f}"'
                ' y="{:.0f}" width="{}" height="{}" rx="18"/>'.format(
                    clef, xp - PL_L / 2, py - PL_HAUT, PL_L, PL_H)
            )
            o.append(
                '<text class="wm-paliers__maison" data-wm-maison="{}" x="{:.0f}"'
                ' y="{:.0f}">{}</text>'.format(clef, xp, py - 16, E(maison["nom"]))
            )
            for k, ob in enumerate(maison["paliers"][e["p"]]):
                #  UNE MISSION PAS ENCORE ÉCRITE SE DESSINE COMME UNE
                #  MISSION : elle le sera, et le dessin ne doit pas
                #  changer de forme ce jour-là.
                genre = "mission" if ob["genre"] in ("mission", "a-ecrire") else "maison"
                #  L'INFOBULLE EST SUR LA PERLE, pas sur la ligne de
                #  la liste : « l'infobulle doit être sur ces cercles »
                #  — 28 novembre. Un `<title>` dans la forme est ce que
                #  SVG prévoit pour ça ; le navigateur l'affiche au
                #  survol, sans une ligne de CSS, et il survit à
                #  n'importe quel habillage de Forumactif.
                o.append(
                    '<circle class="wm-paliers__perle" data-wm-genre="{}"'
                    ' data-wm-maison="{}" cx="{:.0f}" cy="{:.0f}" r="7.5">'
                    "<title>{}</title></circle>".format(
                        genre, clef, xp + (k % 3 - 1) * 28, py + (4 if k < 3 else 23),
                        E(bulle(ob, genre)))
                )

    for e in ETAGES:
        yc = e["collier"]
        o.append(
            '<rect class="wm-paliers__collier" x="{:.0f}" y="{:.0f}" width="142"'
            ' height="30" rx="15"/>'.format(CX - 71, yc - 15)
        )
        for k, ob in enumerate(arbre["communs"][e["p"]]):
            o.append(
                '<circle class="wm-paliers__perle" data-wm-genre="commun"'
                ' cx="{:.0f}" cy="{:.0f}" r="8"><title>{}</title></circle>'.format(
                    CX - 48 + k * 32, yc, E(bulle(ob, "commun")))
            )
        #  L'ÉTIQUETTE PASSE SOUS LE COLLIER, et elle se nomme en
        #  entier : « 4 communs : mets plutôt 4 objectifs de paliers
        #  communs, et écris ça en dessous » — 28 novembre. À droite,
        #  elle se lisait comme la légende d'autre chose ; dessous,
        #  elle appartient aux quatre perles qu'elle nomme.
        o.append(
            '<text class="wm-paliers__collier-texte" data-wm-palier="{}"'
            ' x="{:.0f}" y="{:.0f}">4 OBJECTIFS DE PALIERS COMMUNS'
            "</text>".format(e["p"], CX, yc + 27)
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

    o.append('<circle class="wm-paliers__moyeu" cx="{:.0f}" cy="820" r="33"/>'
             .format(CX))
    o.append('<text class="wm-paliers__moyeu-texte" x="{:.0f}" y="813">PALIER</text>'
             .format(CX))
    o.append('<text class="wm-paliers__moyeu-chiffre" x="{:.0f}" y="836">1</text>'
             .format(CX))

    #  LE DESSIN EST DÉCORATIF : à 390 px une perle de huit pixels ne se
    #  lit pas, et un lecteur d'écran n'a rien à faire de cent cercles.
    #  Les listes portent le texte, et elles ne sont pas un repli.
    return ('<svg class="wm-paliers__dessin" viewBox="0 80 {} {}" aria-hidden="true">'
            "{}</svg>").format(L, H - 80, "".join(o))


# ── LES LISTES ──────────────────────────────────────────────────────


def ligne(ob):
    """Un objectif. Vide si la mission n'est pas encore écrite : la page
    montre ce qui existe, pas le trou — « enlève le reste à écrire »."""
    if ob["titre"].strip() == "":
        return ""
    return '<li class="wm-paliers__objectif">{}</li>'.format(E(ob["titre"]))


def liste(titre, objets, genre):
    lignes = "".join(ligne(o) for o in objets)
    if lignes == "":
        return ""
    return (
        '<div class="wm-paliers__bloc" data-wm-genre="{}">'
        '<p class="wm-paliers__bloc-titre">{}</p>'
        '<ul class="wm-paliers__liste">{}</ul></div>'
    ).format(genre, E(titre), lignes)


def onglet_des_paliers(arbre):
    #  LES COMMUNS UNE SEULE FOIS PAR PALIER. Six fois le même texte,
    #  c'est six fois l'occasion de les corriger à cinq endroits sur
    #  six — et c'est aussi ce qui faisait dépasser la page.
    communs = "".join(
        '<section class="wm-paliers__etage-liste">'
        '<header class="wm-paliers__tete">'
        '<span class="wm-paliers__pastille">{p}</span>'
        '<h3 class="wm-paliers__titre">Pour passer au palier {p}</h3>'
        '<span class="wm-paliers__combien">{n} objectifs en tout</span>'
        "</header>{liste}</section>".format(
            p=p, n=arbre["parPalier"],
            liste=liste("LES QUATRE OBJECTIFS COMMUNS, LES MÊMES POUR TOUS",
                        list(arbre["communs"][p]), "commun"),
        )
        for p in ("2", "3")
    )
    maisons = "".join(
        '<section class="wm-paliers__branche" data-wm-maison="{clef}">'
        '<h3 class="wm-paliers__nom">{nom}</h3>'
        '<p class="wm-paliers__embleme">{emb}</p>{etages}</section>'.format(
            clef=m["clef"], nom=E(m["nom"]), emb=E(m["embleme"]),
            etages="".join(
                '<div class="wm-paliers__etage-maison">'
                '<p class="wm-paliers__etage-titre">Palier {p}</p>{q}{x}</div>'.format(
                    p=p,
                    q=liste("QUATRE OBJECTIFS",
                            [o for o in m["paliers"][p] if o["genre"] == "maison"],
                            "maison"),
                    x=liste("DEUX MISSIONS",
                            [o for o in m["paliers"][p]
                             if o["genre"] in ("mission", "a-ecrire")], "mission"),
                )
                for p in ("2", "3")
            ),
        )
        for m in arbre["branches"]
    )
    return (
        '<div class="wm-paliers">'
        + dessin(arbre)
        + '<p class="wm-paliers__legende">'
        '<span data-wm-genre="commun"><i></i>4 objectifs communs, sur le tronc</span>'
        '<span data-wm-genre="maison"><i></i>4 objectifs de ta maison</span>'
        '<span data-wm-genre="mission"><i></i>2 missions</span></p>'
        + communs + maisons + "</div>"
    )


def onglet_des_missions(arbre):
    """L'onglet des missions : SIX BLOCS VIDES, et c'est tout.

    « Pour chaque groupe, les missions on les écrira nous-mêmes et
    elles changeront pour chaque personne. Le fonctionnement est écrit
    ailleurs, garde simplement des blocs de base qu'on remplira. »
    — 28 novembre.

    DEUX CHOSES NE SONT DONC PAS ICI, et leur absence est le contenu :

    · le mode d'emploi des missions, qui vit déjà dans une autre
      annexe — le recopier ici en ferait deux textes à tenir d'accord,
      c'est-à-dire un texte qui dérive ;
    · les douze missions de la V1, qui n'ont plus cours : elles
      changent d'une personne à l'autre, donc une liste figée dans une
      annexe serait fausse pour presque tout le monde.

    Ce qui reste est le GABARIT : une section par maison, deux paliers
    chacune, et des cases à remplir. Elles sont marquées, pour qu'on
    voie d'un coup d'œil ce qui reste à écrire plutôt que de lire une
    page qui a l'air finie."""
    return (
        '<div class="wm-paliers">'
        "<!-- ═══════════════════════════════════════════════════════\n"
        "     VOS MISSIONS ICI. Une par ligne, dans le bloc du palier\n"
        "     et de la maison qui va bien. Les lignes vides se voient\n"
        "     sur la page : elles disent ce qui reste à écrire.\n"
        "     ═══════════════════════════════════════════════════════ -->"
        + "".join(
            '<section class="wm-paliers__branche" data-wm-maison="{clef}">'
            '<h3 class="wm-paliers__nom" data-wm-maison="{clef}">{nom}</h3>'
            "{blocs}</section>".format(
                clef=m["clef"], nom=E(m["nom"]),
                blocs="".join(
                    '<div class="wm-paliers__bloc" data-wm-genre="mission">'
                    '<p class="wm-paliers__bloc-titre">PALIER {p}</p>'
                    '<ul class="wm-paliers__liste">'
                    '<li class="wm-paliers__objectif" data-wm-vide></li>'
                    '<li class="wm-paliers__objectif" data-wm-vide></li>'
                    "</ul></div>".format(p=p)
                    for p in ("2", "3")
                ),
            )
            for m in arbre["branches"]
        )
        + "</div>"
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
