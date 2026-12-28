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
#  L'onglet des missions porte le texte de Callista (26 décembre) : « je
#  veux pas que le texte soit fait par IA ». Il s'y corrige à la main.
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

L = 1160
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

#  ── L'ÉTAGE SE CALCULE, IL NE S'ÉCRIT PLUS À LA MAIN ───────────────
#
#  « Ajoute davantage d'espace entre les 4 objectifs de troncs communs
#  et les objectifs de maison » — 30 novembre. Mesuré avant : la
#  feuille la plus basse finissait à 3 px du collier, et son rameau
#  passait dessus. Les deux se touchaient.
#
#  Les onze nombres de chaque étage étaient posés un par un, et c'est
#  pour ça qu'on en était là : corriger un écart demandait d'en
#  recalculer dix, et le dixième était toujours oublié. Ils découlent
#  maintenant de six écarts nommés. Changer l'air sous les feuilles,
#  c'est changer ÉCART_COLLIER, et tout le reste suit.
MARGE_HAUT = 20       # du seuil de l'étage à la feuille la plus haute
PAS = 84              # d'un rang au suivant, du même côté
DECAL = 18            # le côté gauche descend d'autant sur le droit
ECART_COLLIER = 30    # de la feuille la plus basse au collier
SOUS_COLLIER = 27     # du collier à son étiquette
PIED = 26             # de l'étiquette au bas de l'étage


def etage(p, porte, large):
    """Les onze nombres d'un étage, à partir de son seuil."""
    haut = porte + MARGE_HAUT + PL_HAUT
    #  Rang 0 est le plus BAS : c'est lui qui porte la plus longue
    #  branche, donc la silhouette la plus large, donc le pied.
    d = [haut + 2 * PAS, haut + PAS, haut]
    g = [y + DECAL for y in d]
    collier = g[0] + PL_BAS + ECART_COLLIER + 15
    return {
        "p": p, "porte": porte, "large": large, "g": g, "d": d,
        "collier": collier,
        "bas": collier + 15 + SOUS_COLLIER + PIED,
    }


#  LE PREMIER SEUIL EST À 120, pas plus haut : le `viewBox` commence à
#  80, et le halo de la pastille déborde de 27 px au-dessus d'elle.
ETAGES = [None, etage("3", 120, (8, 6))]
ETAGES[0] = etage("2", ETAGES[1]["bas"], (10, 8))
MOYEU = ETAGES[0]["bas"] + 40
H = MOYEU + 33 + 15


#  ── CE QUE DIT UNE MISSION, POUR TOUT LE MONDE ────────────────────
#
#  « Intitulé de mission écrit par le staff en fonction de votre
#  personnage — ce sera ça le nouveau texte. » — 30 novembre.
#
#  LA MÊME PHRASE PARTOUT, ET C'EST LE PROPOS. Une mission n'est pas
#  la même d'une personne à l'autre : afficher celles d'un autre
#  personnage dans une annexe que tout le monde lit ferait croire à
#  une liste à cocher. La case existe, son contenu se reçoit.
#
#  Les titres de mission de `data/arbre.json` ne sont donc PLUS LUS
#  par cette page. Ils restent pour `outils/arbre.py`, qui dessine la
#  maquette de travail et n'est pas lu par les joueuses.
MISSION = "Intitulé de mission écrit par le staff en fonction de votre personnage."

#  ── LES DEUX LIGNES DE LA LISTE, DEPUIS LE 27 DÉCEMBRE ────────────
#
#  « Corrige l'annexe 8 dans ce cas, car nous rédigerons les missions en
#  fonction du personnage face à nous. » La même phrase deux fois sous
#  chaque palier se lisait comme un texte à remplir. Les deux lignes
#  disent maintenant ce qu'est chaque mission, sans en donner
#  l'intitulé — il se reçoit. L'infobulle des perles garde MISSION.
MISSIONS_EN_LISTE = (
    "Mission 1 · écrite par le staff pour votre personnage, dans un sujet ouvert pour vous",
    "Mission 2 · la suivante, une fois la première terminée",
)


def bulle(ob, genre):
    """Ce que dit l'infobulle d'une perle.

    ELLE DIT CE QU'IL FAUT FAIRE, pas le nom de la case. Une perle est
    un rond de huit pixels : si son infobulle répète « Mission », elle
    n'apprend rien à personne."""
    if genre == "mission":
        return MISSION
    titre = ob["titre"].strip()
    quoi = {"commun": "Objectif commun", "maison": "Objectif de maison"}
    if titre == "":
        return "{} — à écrire".format(quoi.get(genre, "Objectif"))
    return "{} · {}".format(quoi.get(genre, "Objectif"), titre)


def perle(genre, clef, cx, cy, r, texte):
    """Une perle et sa bulle.

    ── POURQUOI PLUS DE `<title>` ─────────────────────────────────────

    « Au clic ici, c'est censé afficher une infobulle. » — 30 novembre.
    Le `<title>` SVG est l'infobulle du NAVIGATEUR : elle attend une
    seconde de survol, elle ne vient jamais au clic, et sur un
    téléphone elle n'existe pas du tout. Posée sur un rond de huit
    pixels, elle était donc invisible pour la moitié des gens.

    La bulle est maintenant dessinée. Elle apparaît au `:hover`, qui
    est aussi ce qu'un navigateur tactile déclenche à la première
    touche — donc au clic, et au doigt.

    ── LA LARGEUR EST ESTIMÉE, ET C'EST ASSUMÉ ────────────────────────

    SVG ne met pas un texte à la ligne et ne mesure rien avant le
    rendu. La boîte est donc taillée sur le nombre de caractères, à
    9 unités l'un — relevé dans un navigateur sur la police du dépôt à
    13 px, la taille passée de 10 à 13 le 30 novembre (« le texte des
    infobulles est trop petit »). Deux pixels d'erreur sur une bulle
    de trois cents n'ont aucune conséquence ; une bulle trop COURTE en
    aurait, d'où la marge de 14 px de chaque côté.

    LA TAILLE EST ÉCRITE DANS LA FEUILLE, la largeur ici : les deux
    doivent bouger ensemble. `outils/arbre.mjs` mesure le texte rendu
    et refuse une boîte trop courte, ce qui est la seule garde qui
    tienne contre cette séparation.

    ── ET ELLE RESTE DANS LE CADRE ────────────────────────────────────

    Une perle du bord gauche a sa bulle qui sortirait du `viewBox` :
    SVG ne coupe pas, il laisse dépasser, et la phrase part hors de
    l'image sans prévenir. Le centre est donc ramené dans les bords."""
    largeur = len(texte) * 9.0 + 38
    bx = min(max(cx, largeur / 2 + 8), L - largeur / 2 - 8)
    return (
        '<g class="wm-paliers__perle-bloc">'
        '<circle class="wm-paliers__perle" data-wm-genre="{genre}"'
        ' data-wm-maison="{clef}" cx="{cx:.0f}" cy="{cy:.0f}" r="{r}"/>'
        '<g class="wm-paliers__bulle" data-wm-maison="{clef}">'
        '<rect class="wm-paliers__bulle-fond" x="{rx:.1f}" y="{ry:.0f}"'
        ' width="{w:.1f}" height="34" rx="17"/>'
        '<text class="wm-paliers__bulle-texte" x="{bx:.1f}" y="{ty:.0f}">{t}</text>'
        "</g></g>"
    ).format(
        genre=genre, clef=clef, cx=cx, cy=cy, r=r,
        rx=bx - largeur / 2, ry=cy - r - 40, w=largeur,
        bx=bx, ty=cy - r - 23, t=E(texte),
    )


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
    #  Toutes les perles, gardées pour la fin : leurs bulles doivent
    #  se dessiner par-dessus tout le reste.
    perles = []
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
                genre = ob["genre"]
                #  LES PERLES SONT MISES DE CÔTÉ ET DESSINÉES EN
                #  DERNIER. SVG n'a pas de `z-index` : l'ordre du
                #  document EST l'ordre d'empilement. Posée ici, la
                #  bulle d'une maison passerait sous la feuille de la
                #  maison suivante, et on ne verrait qu'un bout de
                #  phrase dépasser.
                perles.append(perle(
                    genre, clef, xp + (k % 3 - 1) * 28,
                    py + (4 if k < 3 else 23), 7.5, bulle(ob, genre)))

    for e in ETAGES:
        yc = e["collier"]
        o.append(
            '<rect class="wm-paliers__collier" x="{:.0f}" y="{:.0f}" width="142"'
            ' height="30" rx="15"/>'.format(CX - 71, yc - 15)
        )
        for k, ob in enumerate(arbre["communs"][e["p"]]):
            perles.append(perle(
                "commun", "", CX - 48 + k * 32, yc, 8, bulle(ob, "commun")))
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

    o.append('<circle class="wm-paliers__moyeu" cx="{:.0f}" cy="{}" r="33"/>'
             .format(CX, MOYEU))
    o.append('<text class="wm-paliers__moyeu-texte" x="{:.0f}" y="{}">PALIER</text>'
             .format(CX, MOYEU - 7))
    o.append('<text class="wm-paliers__moyeu-chiffre" x="{:.0f}" y="{}">1</text>'
             .format(CX, MOYEU + 16))

    o.extend(perles)

    #  LE DESSIN EST DÉCORATIF : à 390 px une perle de huit pixels ne se
    #  lit pas, et un lecteur d'écran n'a rien à faire de cent cercles.
    #  Les listes portent le texte, et elles ne sont pas un repli — et
    #  c'est aussi pourquoi les perles ne prennent pas le focus : un
    #  élément focalisable dans un `aria-hidden` est un piège à
    #  tabulation qui ne dit rien une fois atteint.
    return ('<svg class="wm-paliers__dessin" viewBox="0 80 {} {}" aria-hidden="true">'
            "{}</svg>").format(L, H - 80, "".join(o))


# ── LES LISTES ──────────────────────────────────────────────────────


def ligne(ob, rang=0):
    """Un objectif dans la liste sous le dessin.

    UNE MISSION DIT TOUJOURS LA MÊME PHRASE (voir MISSION plus haut) :
    son intitulé dépend du personnage, il ne s'écrit pas dans une
    annexe. Un objectif commun ou de maison, lui, est le même pour
    tout le monde ; s'il n'est pas encore écrit, la ligne disparaît
    plutôt que d'afficher un trou — « enlève le reste à écrire »."""
    if ob["genre"] == "mission":
        return '<li class="wm-paliers__objectif">{}</li>'.format(
            E(MISSIONS_EN_LISTE[min(rang, len(MISSIONS_EN_LISTE) - 1)]))
    if ob["titre"].strip() == "":
        return ""
    return '<li class="wm-paliers__objectif">{}</li>'.format(E(ob["titre"]))


def liste(titre, objets, genre):
    lignes = "".join(ligne(o, i) for i, o in enumerate(objets))
    if lignes == "":
        return ""
    return (
        '<div class="wm-paliers__bloc" data-wm-genre="{}">'
        '<p class="wm-paliers__bloc-titre">{}</p>'
        '<ul class="wm-paliers__liste">{}</ul></div>'
    ).format(genre, E(titre), lignes)


def delais(d):
    """Quand la porte peut s'ouvrir (0185). Les nombres viennent de
    `data/arbre.json` : un essai de contrat les compare à la base."""
    return (
        '<div class="wm-encart"><span class="wm-encart__etiquette">Les délais</span>'
        '<p style="margin: 0 0 8px">Le palier 2 s\'ouvre au plus tôt <strong>{a} mois</strong> '
        "après votre validation, le palier 3 au plus tôt <strong>{b} mois</strong> après le "
        "palier 2. Les nombres du palier 3 comptent tout depuis votre arrivée.</p>"
        '<p style="margin: 0">Il faut remplir les 10 objectifs. Si vous écrivez lentement, '
        "<strong>{n} suffisent</strong> au bout de {c} mois au palier 1, et de {e} mois au "
        "palier 2.</p></div>"
    ).format(a=d["2"]["mois"], b=d["3"]["mois"], c=d["2"]["coupDePouce"],
             e=d["3"]["coupDePouce"], n=d["objectifsDuCoupDePouce"])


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
                             if o["genre"] == "mission"], "mission"),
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
        + delais(arbre["delais"]) + communs + maisons + "</div>"
    )


#  ── LES TROIS DANGERS, ET LEUR PHOTO ───────────────────────────────
#
#  Du fleuve paisible au volcan : la photo dit le niveau avant le texte.
#  Les pastilles sont celles de la carte de Rhode (`wm-danger`).
DANGERS = (
    ("faible", "paisible", "fleuve-paisible",
     "Il n'arrivera rien à vous ou votre pokémon. Il s'agira d'une mission simple "
     "à accomplir qui ne vous mettra pas en danger. Au pire, vous finirez en disant "
     "«\u00a0plus de peur que de mal\u00a0»."),
    ("moyen", "dangereuse", "montagnes-embrumees",
     "Votre personnage pourra être blessé légèrement. Cela pourra légèrement "
     "impacter ses prochains rps et ça vous fera quelque chose à raconter !"),
    ("fort", "interdite", "volcan-sombre",
     "Une mise en situation dangereuse pourra impliquer une blessure grave sur votre "
     "personnage. Veillez alors à faire les bons choix !"),
)


def carte_de_danger(nom, ton, photo, texte):
    return (
        '<div class="wm-encart" style="flex-basis: 200px; padding: 0; overflow: hidden">'
        '<div style="height: 110px; background: url(\'https://by-teenspirit.github.io/'
        'wild-mystery/assets/zones/{photo}.jpg\') center / cover"></div>'
        '<div style="padding: 14px 16px 16px">'
        '<p style="margin: 0 0 8px"><strong class="wm-danger wm-danger--{ton}"'
        ' style="font-size: 13px">Danger {nom}</strong></p>'
        '<p style="margin: 0">{texte}</p></div></div>'
    ).format(photo=photo, ton=ton, nom=nom, texte=E(texte, quote=False))


def onglet_des_missions(_arbre):
    """L'onglet des missions : le texte de Callista, 26 décembre.

    SON TEXTE, PAS LE NÔTRE : seules l'orthographe et les étiquettes
    sont d'ici. Une correction se fait dans cette fonction, puis se
    recolle.

    RIEN QUE DES BRIQUES D'ANNEXE DÉJÀ EN LIGNE, et quelques styles
    posés sur place : la page se colle à la main, et elle ne doit pas
    attendre qu'une feuille soit poussée pour s'afficher. PAS DE
    `wm-suivante__bouton` ICI : le script y réécrit l'annexe suivante.

    Ni maisons, ni paliers, ni liste des missions de la V1 (30
    novembre) : c'est l'onglet d'à côté, et une mission change d'une
    personne à l'autre."""
    return (
        '<div class="wm-paliers"><div class="wm-annexe__blocs">'
        '<div class="wm-annexe__carte">'
        '<h2 class="wm-annexe__carte-titre">À quoi sert une mission</h2>'
        '<div class="wm-paras">'
        "<p>Les missions vous permettent principalement de <strong>passer d'un palier à un "
        "autre</strong>. Ce sont des rps en solo, duo ou en groupe dont le contexte est "
        "défini par le Maître du Jeu et proposé en fonction de votre groupe.</p>"
        "<p>Adaptée au tempérament de votre joueur, la mission cherchera à le mettre face au "
        "mur pour se sortir d'une situation contraire à sa façon d'être afin de le pousser à "
        "évoluer. Tout au long de la mission, le Maître du Jeu interviendra.</p>"
        "</div></div>"
        '<div class="wm-encarts">'
        '<div class="wm-encart wm-encart--terre" style="flex: 1 1 190px">'
        '<span class="wm-encart__etiquette">Une à la fois</span>'
        '<p style="margin: 0">Vous ne pouvez effectuer <strong>qu\'une mission à la '
        "fois</strong>.</p></div>"
        '<div class="wm-encart" style="flex: 3 1 300px; background: '
        'var(--wm-fond-surface, #fffbf7)">'
        '<span class="wm-encart__etiquette">Vos choix comptent</span>'
        '<p style="margin: 0 0 10px">Nous construisons des missions où <strong>vos choix ont '
        "des conséquences</strong>. Ainsi, il est possible que deux personnes commencent une "
        "mission similaire (liée à leur histoire, à leur groupe) mais n'avancent pas du tout "
        "de la même façon dans la mission.</p>"
        '<p style="margin: 0">Il existe plusieurs fins alternatives. Faites donc les bons '
        "choix !</p></div></div>"
        '<div class="wm-annexe__carte">'
        '<h2 class="wm-annexe__carte-titre">Comment on en reçoit une</h2>'
        '<div class="wm-paras">'
        '<p>Il vous suffit de faire la demande dans le sujet <a href="/t995-demandes">'
        "«\u00a0Demandes\u00a0»</a>. Nous ouvrirons le sujet pour vous et nous vous enverrons le lien "
        "par message privé.</p>"
        "<p>Il est possible, dans le sujet, de demander un sujet <strong>solo, duo ou de "
        "groupe</strong>, et de proposer une situation si vous avez des idées précises. Nous "
        "ne garantissons pas de les suivre mais nous prendrons en compte vos propositions."
        "</p></div>"
        '<p style="margin: 18px 0 0"><a href="/t995-demandes" style="'
        "display: inline-flex; align-items: center; gap: 10px; min-height: 44px; "
        "box-sizing: border-box; padding: 0 20px; border-radius: 10px; font-weight: 700; "
        "background: var(--wm-encre, #2e2018); color: var(--wm-texte-inverse, #fffbf7); "
        'text-decoration: none">Demander une mission '
        '<span aria-hidden="true">→</span></a></p></div>'
        '<div class="wm-annexe__carte">'
        '<h2 class="wm-annexe__carte-titre">Le niveau de danger</h2>'
        '<div class="wm-paras">'
        "<p>Il est possible aussi de préciser le niveau de danger de la mission : faible, "
        "moyen ou fort. <strong>Attention cependant, des dégâts peuvent être infligés à votre "
        "joueur.</strong></p></div>"
        '<div class="wm-encarts" style="margin: 18px 0 0">'
        + "".join(carte_de_danger(*d) for d in DANGERS)
        + "</div></div></div></div>"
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
#  L'ADRESSE SE LIT, ELLE NE SE RECOPIE PAS. Elle était écrite en dur
#  ici, dans `outils/objets.py` et dans deux fichiers de données : le
#  8 décembre, le commit des objets a dû changer (la Fleur Sucrée
#  n'existait pas à l'ancien) et il a fallu le corriger à quatre
#  endroits. Un seul porte la vérité maintenant.
SPRITES = json.loads(
    (RACINE / "data" / "vignettes-objets.json").read_text(encoding="utf-8")
)["base"]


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
