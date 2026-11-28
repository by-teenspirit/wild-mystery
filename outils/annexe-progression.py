#!/usr/bin/env python3
# ════════════════════════════════════════════════════════════════════
#  outils/annexe-progression.py — les trois pages de la progression
#
#  USAGE :  python3 outils/annexe-progression.py
#
#  Écrit trois messages à coller, un par onglet d'annexe :
#
#      templates/paliers.a-coller.html
#      templates/missions.a-coller.html
#      templates/medailles.a-coller.html
#
#  ── POURQUOI TROIS FICHIERS ET PAS UN ───────────────────────────────
#
#  Parce que ce sont trois onglets — « un onglet pour les paliers, un
#  onglet d'explication pour les missions, un onglet concernant les
#  médailles », 26 novembre — et parce qu'un message Forumactif est
#  borné à 65 535 caractères. Le dessin de l'arbre, cent vingt
#  objectifs et soixante-quatre médailles dans le même message, c'est
#  la limite qu'on va chercher sans raison.
#
#  ── LE TEXTE N'EST PAS ÉCRIT ICI ────────────────────────────────────
#
#  Les objectifs viennent de `data/arbre.json`, les médailles de
#  `data/medailles.json` — relevées mot pour mot sur t1012. Ce fichier
#  ne compose aucune phrase de jeu : il met en page ce qui existe.
#
#  L'onglet des missions est donc une page À TROU. Callista a dit « je
#  veux pas que le texte soit fait par IA » : la page porte sa
#  structure et ses douze missions héritées de la V1, et le paragraphe
#  d'explication est un emplacement marqué, pas une invention.
#
#  ── PAS DE STYLE EN LIGNE ───────────────────────────────────────────
#
#  Les couleurs des six maisons existent en jetons
#  (`--wm-groupe-<clef>-texte`). Le gabarit pose donc
#  `data-wm-maison="hardi"` et la feuille 33 fait le reste. Un
#  `style="color:#21658c"` recopié douze fois serait la même couleur
#  écrite à treize endroits.
# ════════════════════════════════════════════════════════════════════

import html
import json
import pathlib

RACINE = pathlib.Path(__file__).resolve().parent.parent
ARBRE = RACINE / "data" / "arbre.json"
MEDAILLES = RACINE / "data" / "medailles.json"
SORTIE = RACINE / "templates"

E = html.escape

# ── LE DESSIN ───────────────────────────────────────────────────────
#
#  Un tronc CONTINU du palier 1 au palier 3, et les maisons en
#  branches latérales. La version à fourche se coupait à chaque étage,
#  et c'est là que la pastille du palier se faisait manger par le
#  tronc.
#
#  Les quatre communs sont un COLLIER EN TRAVERS du tronc, et les six
#  objectifs d'une maison tiennent dans une même feuille : « les
#  objectifs de groupes + les missions, je les vois au même niveau, vu
#  qu'on ne débloque pas un objectif pour passer à l'autre » —
#  26 novembre. Des perles en file diraient le contraire.

L, H = 1160, 880
CX = L / 2
PL_L, PL_H = 142, 74
#  Les branches basses vont plus loin que les hautes : c'est ce qui
#  donne la silhouette d'un arbre sans qu'on ait à dessiner un
#  feuillage.
PORTEE = (392, 344, 294)
ETAGES = [
    {"p": "2", "bas": 788, "porte": 452, "collier": 748, "large": (10, 8),
     "g": [690, 606, 522], "d": [672, 588, 504]},
    {"p": "3", "bas": 452, "porte": 116, "collier": 412, "large": (8, 6),
     "g": [354, 270, 186], "d": [336, 252, 168]},
]


def tronc(y0: float, y1: float, w0: float, w1: float) -> str:
    """Un tronc qui s'affine en montant. Deux droites et deux courbes :
    une barre d'épaisseur constante fait un tuyau, pas un arbre."""
    return (
        '<path class="wm-paliers__tronc" d="M {:.1f} {:.1f} '
        "C {:.1f} {:.1f} {:.1f} {:.1f} {:.1f} {:.1f} L {:.1f} {:.1f} "
        'C {:.1f} {:.1f} {:.1f} {:.1f} {:.1f} {:.1f} Z"/>'
    ).format(
        CX - w0, y0, CX - w0, y0 - (y0 - y1) * 0.5,
        CX - w1, y1 + (y0 - y1) * 0.3, CX - w1, y1,
        CX + w1, y1, CX + w1, y1 + (y0 - y1) * 0.3,
        CX + w0, y0 - (y0 - y1) * 0.5, CX + w0, y0,
    )


def dessin(arbre: dict) -> str:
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
            bord = xp - cote * PL_L / 2
            clef = maison["clef"]
            y0 = py + 40
            o.append(
                '<path class="wm-paliers__rameau" data-wm-maison="{}"'
                ' d="M {:.0f} {:.0f} C {:.0f} {:.0f} {:.0f} {:.0f} {:.0f} {:.0f}"/>'
                .format(clef, CX + cote * 7, y0, CX + cote * reach * 0.45, y0 + 2,
                        CX + cote * reach * 0.62, py, bord, py)
            )
            o.append(
                '<rect class="wm-paliers__feuille" data-wm-maison="{}" x="{:.0f}"'
                ' y="{:.0f}" width="{}" height="{}" rx="18"/>'.format(
                    clef, xp - PL_L / 2, py - PL_H / 2, PL_L, PL_H)
            )
            o.append(
                '<text class="wm-paliers__maison" data-wm-maison="{}" x="{:.0f}"'
                ' y="{:.0f}">{}</text>'.format(clef, xp, py - 16, E(maison["nom"]))
            )
            for k, ob in enumerate(maison["paliers"][e["p"]]):
                dx = (k % 3 - 1) * 28
                dy = 7 if k < 3 else 29
                #  UNE MISSION PAS ENCORE ÉCRITE SE DESSINE COMME UNE
                #  MISSION : elle le sera, et le dessin ne doit pas
                #  changer de forme ce jour-là.
                genre = "mission" if ob["genre"] in ("mission", "a-ecrire") else "maison"
                o.append(
                    '<circle class="wm-paliers__perle" data-wm-genre="{}"'
                    ' data-wm-maison="{}" cx="{:.0f}" cy="{:.0f}" r="7.5"/>'.format(
                        genre, clef, xp + dx, py + dy)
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
        o.append(
            '<text class="wm-paliers__collier-texte" x="{:.0f}" y="{:.0f}">'
            "LES 4 COMMUNS</text>".format(CX + 86, yc)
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
        o.append('<circle class="wm-paliers__halo" cx="{:.0f}" cy="{:.0f}"'
                 ' r="27"/>'.format(CX, y))
        o.append('<circle class="wm-paliers__porte" cx="{:.0f}" cy="{:.0f}"'
                 ' r="21"/>'.format(CX, y))
        o.append('<text class="wm-paliers__porte-chiffre" x="{:.0f}" y="{:.0f}">{}'
                 "</text>".format(CX, y, e["p"]))
        o.append('<text class="wm-paliers__porte-texte" x="{:.0f}" y="{:.0f}">'
                 "PALIER {} · les zones s'ouvrent</text>".format(CX + 32, y, e["p"]))

    o.append('<ellipse class="wm-paliers__sol" cx="{:.0f}" cy="806" rx="140"'
             ' ry="12"/>'.format(CX))
    o.append('<circle class="wm-paliers__moyeu" cx="{:.0f}" cy="820" r="33"/>'.format(CX))
    o.append('<text class="wm-paliers__moyeu-texte" x="{:.0f}" y="813">PALIER'
             "</text>".format(CX))
    o.append('<text class="wm-paliers__moyeu-chiffre" x="{:.0f}" y="836">1'
             "</text>".format(CX))

    #  LE DESSIN EST DÉCORATIF : à 390 px une perle de huit pixels ne se
    #  lit pas, et un lecteur d'écran n'a rien à faire de cent cercles.
    #  Les listes en dessous portent le texte, et elles ne sont pas un
    #  repli de secours.
    return (
        '<svg class="wm-paliers__dessin" viewBox="0 80 {} {}" aria-hidden="true">'
        "{}</svg>".format(L, H - 80, "".join(o))
    )


# ── LES LISTES ──────────────────────────────────────────────────────


def mesure(ob: dict) -> str:
    if ob.get("mesure") is None:
        return ""
    return '<span class="wm-paliers__mesure">{} {}</span>'.format(
        E(ob["mesure"]), ob.get("seuil", "")
    )


def ligne(ob: dict, maison: str | None = None) -> str:
    """Un objectif. Vide si la mission n'est pas encore écrite : la page
    montre ce qui existe, pas le trou — « enlève le reste à écrire »,
    26 novembre."""
    if ob["titre"].strip() == "":
        return ""
    genre = "mission" if ob["genre"] in ("mission", "a-ecrire") else ob["genre"]
    attr = "" if maison is None else ' data-wm-maison="{}"'.format(maison)
    return (
        '<li class="wm-paliers__objectif" data-wm-genre="{}"{}>'
        '<i class="wm-paliers__puce"></i>'
        '<span class="wm-paliers__quoi">{}</span>{}</li>'
    ).format(genre, attr, E(ob["titre"]), mesure(ob))


def bloc(titre: str, note: str, objets: list, maison: str | None,
         creux: bool = False) -> str:
    lignes = "".join(ligne(o, maison) for o in objets)
    if lignes == "":
        return ""
    return (
        '<div class="wm-paliers__bloc{}">'
        '<p class="wm-paliers__bloc-titre"{}>{} <em>{}</em></p>'
        '<ul class="wm-paliers__liste">{}</ul></div>'
    ).format(
        " wm-paliers__bloc--tronc" if creux else "",
        "" if maison is None else ' data-wm-maison="{}"'.format(maison),
        E(titre), E(note), lignes,
    )


def etage(arbre: dict, maison: dict, palier: str) -> str:
    objs = maison["paliers"][palier]
    return (
        '<section class="wm-paliers__etage-liste">'
        '<header class="wm-paliers__tete">'
        '<span class="wm-paliers__pastille" data-wm-maison="{clef}">{p}</span>'
        '<h4 class="wm-paliers__titre">Palier {p}</h4>'
        '<span class="wm-paliers__combien">{n} objectifs</span>'
        "</header>{tronc}{quetes}{missions}</section>"
    ).format(
        clef=maison["clef"], p=palier, n=arbre["parPalier"],
        tronc=bloc("LES OBJECTIFS COMMUNS", "— les mêmes pour les six maisons",
                   list(arbre["communs"][palier]), None, creux=True),
        quetes=bloc("LES OBJECTIFS DE TA MAISON",
                    "— {} · {}".format(maison["nom"], maison["embleme"]),
                    [o for o in objs if o["genre"] == "maison"], maison["clef"]),
        missions=bloc("TES MISSIONS", "— deux par palier",
                      [o for o in objs if o["genre"] in ("mission", "a-ecrire")],
                      maison["clef"]),
    )


def page_des_paliers(arbre: dict) -> str:
    maisons = "".join(
        '<section class="wm-paliers__branche" data-wm-maison="{clef}">'
        '<h3 class="wm-paliers__nom">{nom}</h3>'
        '<p class="wm-paliers__embleme">{emb}</p>{e2}{e3}</section>'.format(
            clef=m["clef"], nom=E(m["nom"]), emb=E(m["embleme"]),
            e2=etage(arbre, m, "2"), e3=etage(arbre, m, "3"),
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
        + maisons
        + "</div>"
    )


def page_des_missions(arbre: dict) -> str:
    #  ── PAGE À TROU, ET C'EST VOULU ──────────────────────────────────
    #  « Je veux pas que le texte soit fait par IA pour ce qu'on va
    #  faire. » L'explication est un emplacement marqué ; les douze
    #  missions ci-dessous sont celles de la V1, mot pour mot.
    par_maison = "".join(
        '<section class="wm-paliers__branche" data-wm-maison="{clef}">'
        '<h3 class="wm-paliers__nom">{nom}</h3>{listes}</section>'.format(
            clef=m["clef"], nom=E(m["nom"]),
            listes="".join(
                bloc("PALIER {}".format(p), "",
                     [o for o in m["paliers"][p]
                      if o["genre"] in ("mission", "a-ecrire")],
                     m["clef"])
                for p in ("2", "3")
            ),
        )
        for m in arbre["branches"]
    )
    return (
        '<div class="wm-paliers wm-paliers--missions">'
        "<!-- ═══════════════════════════════════════════════════════\n"
        "     TON TEXTE ICI : ce que sont les missions, qui les donne,\n"
        "     comment on les rend, ce qu'elles rapportent.\n"
        "     Laissé vide exprès — ce paragraphe n'est pas à moi.\n"
        "     ═══════════════════════════════════════════════════════ -->"
        '<p class="wm-paliers__chapo"></p>'
        + par_maison
        + "</div>"
    )


def page_des_medailles(med: dict) -> str:
    rayons = []
    for cat in med["categories"]:
        dedans = [m for m in med["medailles"] if m["categorie"] == cat["clef"]]
        lignes = "".join(
            '<li class="wm-medailles__ligne">'
            '<span class="wm-medailles__nom">{nom}</span>'
            '<span class="wm-medailles__quoi">{quoi}</span>'
            '<span class="wm-medailles__gain">{gain}</span></li>'.format(
                nom=E(m["nom"]), quoi=E(m["condition"]), gain=E(m["recompense"]))
            for m in dedans
        )
        rayons.append(
            '<section class="wm-medailles__rayon" data-wm-categorie="{clef}">'
            '<header class="wm-medailles__tete">'
            '<h3 class="wm-medailles__titre">{nom}</h3>'
            '<span class="wm-medailles__combien">{n}</span></header>'
            "{note}"
            '<ul class="wm-medailles__liste">{lignes}</ul></section>'.format(
                clef=cat["clef"], nom=E(cat["nom"]), n=len(dedans),
                note="" if cat["note"] == ""
                else '<p class="wm-medailles__note">{}</p>'.format(E(cat["note"])),
                lignes=lignes,
            )
        )
    return '<div class="wm-medailles">' + "".join(rayons) + "</div>"


def main() -> None:
    arbre = json.loads(ARBRE.read_text(encoding="utf-8"))
    med = json.loads(MEDAILLES.read_text(encoding="utf-8"))

    pages = {
        "paliers": page_des_paliers(arbre),
        "missions": page_des_missions(arbre),
        "medailles": page_des_medailles(med),
    }
    for nom, corps in pages.items():
        chemin = SORTIE / "{}.a-coller.html".format(nom)
        chemin.write_text(corps + "\n", encoding="utf-8")
        #  LA BORNE DE FORUMACTIF EST À 65 535 CARACTÈRES PAR MESSAGE.
        #  La dire ici évite de la découvrir au collage, quand la fin
        #  de la page disparaît sans un mot.
        print("{:<10} {:>6} caractères{}".format(
            nom, len(corps), "  ⚠ TROP LONG" if len(corps) > 65535 else ""))


if __name__ == "__main__":
    main()
