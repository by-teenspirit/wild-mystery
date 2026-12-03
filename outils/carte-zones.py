#!/usr/bin/env python3
"""Pose dans `data/carte.json` les zones RELEVÉES À LA MAIN dans Figma.

POURQUOI CET OUTIL REMPLACE `carte-decoupage.py`
─────────────────────────────────────────────────
`carte-decoupage.py` calculait les dix-sept contours à partir des
COULEURS de la peinture. C'était la bonne méthode tant que personne
n'avait d'avis : les frontières tombaient sur la lisière de la forêt
et le pied du canyon, et elles se relançaient quand la peinture
changeait.

Callista a repassé les zones elle-même, dans Figma. Un découpage
calculé qui écrase un tracé choisi n'est plus un outil, c'est un
obstacle. La source de vérité est donc son tracé, recopié tel quel
dans `data/carte-zones-figma.json`.

LA FAUTE DU 1er DÉCEMBRE, ET CE QUI LA CORRIGE
───────────────────────────────────────────────
« Les tracés ont été décalés par rapport à ce que je t'ai donné, y'a
rien qui est correct. » C'était vrai, et la faute était ici : la
transformation était écrite en dur — `x/2 - 86`, `y/2 - 104` —
d'après une planche supposée au double de la carte. Elle ne l'est pas.

CE QU'ON MESURE MAINTENANT, AU LIEU DE LE SUPPOSER :

  · la planche fait 2344 × 2444, et elle n'est PAS carrée ;
  · la peinture, elle, est carrée (2080 × 2080) ;
  · elle est posée en COUVERTURE (`scaleMode: FILL`) : agrandie pour
    remplir la planche, centrée, et ce qui dépasse est COUPÉ.

L'échelle est donc commandée par la hauteur — 2444 / 2080 — et
cinquante pixels de planche sont coupés à gauche comme à droite. Un
point de la planche se ramène à la grille de mille par :

    x = (x_planche + 50) × 1000 / 2444
    y =  y_planche      × 1000 / 2444

Rien de tout cela n'est écrit en dur plus bas : les quatre nombres
viennent de `cadre` et `image` dans le relevé, et le jour où elle
recadre sa planche, le calcul suit tout seul.

CE QU'IL NE FAIT PLUS : ARRONDIR LES ANGLES
────────────────────────────────────────────
Le premier relevé était fait de segments droits, d'où les congés
(« je te laisse rajouter des angles pour que ce soit plus joli »).
Celui-ci est tracé à la courbe : les contours arrivent en béziers,
déjà doux. Les retoucher serait les abîmer, et surtout ce ne serait
plus son tracé. L'outil ne fait donc QUE changer de repère.

CE QU'IL NE TOUCHE PAS
───────────────────────
Les ANCRES DES NEUF VILLES. « Tu avais bien posé les villes » — elles
n'ont pas d'étiquette dans la planche, donc rien ne les touche ici.
Les ancres des ZONES, elles, suivent leur étiquette : le nom doit
s'écrire là où elle l'a écrit.

Ni `mer`, ni `terre`, ni `iles`, ni `fond`, ni les descriptions, ni
les paliers, ni les types.

    python3 outils/carte-zones.py            écrit data/carte.json
    python3 outils/carte-zones.py --verifier ne l'écrit pas, rend 1
    python3 outils/carte-zones.py --rendu    écrit aussi un aperçu SVG
"""

import json
import pathlib
import sys
import unicodedata

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from chemin_svg import points_du_chemin  # noqa: E402

R = pathlib.Path(__file__).resolve().parent.parent
TRACE = R / "data/carte-zones-figma.json"
CARTE = R / "data/carte.json"
APERCU = R / "planches/carte-zones.svg"

#  LE TROU DU MANOIR, ET CELUI DE L'OASIS. Elle dessine ces deux-là
#  PAR-DESSUS une zone plus grande — l'ovale du Manoir dans la Forêt
#  Marécageuse, celui de l'Oasis dans les Steppes Arides. Un ovale
#  posé dessus suffit à l'œil, mais pas au clic : sans trou, le
#  survol de l'ovale allume aussi la zone qui est dessous, et les
#  deux panneaux se disputent.
#
#  LA RÈGLE EST CALCULÉE, PAS ÉCRITE : une forme entièrement contenue
#  dans une autre y creuse un trou. Le jour où elle en déplace une, le
#  trou suit — et le jour où elle en ajoute une, il n'y a rien à
#  écrire ici.


#  LES ÉTIQUETTES QUI NE S'ÉCRIVENT PAS COMME LE FORUM. Le nom du
#  forum est l'autorité — c'est lui que lisent le Pokédex, les annexes
#  et la relève —, et une étiquette tapée à la main dans Figma a le
#  droit d'être écrite autrement. Les accents sont rattrapés tout
#  seuls ; ce qui ne l'est pas s'écrit ici, à une ligne par cas, pour
#  que personne n'aille renommer un forum pour faire passer un outil.
AUTREMENT_DIT = {
    #  Figma : « Oasis Perdu » · le forum 101 : « Oasis Perdue ».
    "oasis perdu": "oasis perdue",
}


def sans_accent(s):
    """Pour apparier « Forêt Marecageuse » à « Forêt Marécageuse ».

    L'étiquette est tapée dans Figma, le nom vit dans `carte.json` :
    un accent oublié d'un côté ne doit pas faire échouer l'appariement
    — et surtout pas en silence.
    """
    plat = unicodedata.normalize("NFD", s)
    nu = "".join(c for c in plat if unicodedata.category(c) != "Mn").casefold()
    return AUTREMENT_DIT.get(nu, nu)


def repere(trace):
    """Rend la fonction qui va de la planche à la grille de mille.

    C'est la seule arithmétique du fichier, et elle est lue, pas
    supposée : voir l'en-tête.
    """
    cw, ch = trace["cadre"]["w"], trace["cadre"]["h"]
    iw, ih = trace["image"]["largeur"], trace["image"]["hauteur"]
    grille = 1000.0
    if trace["image"]["remplissage"] != "couverture":
        raise SystemExit(
            "remplissage inconnu : " + trace["image"]["remplissage"]
        )
    #  COUVERTURE : l'image est agrandie du plus grand des deux
    #  rapports, puis centrée. Ce qui dépasse est coupé, moitié d'un
    #  côté, moitié de l'autre.
    s = max(cw / iw, ch / ih)
    coupe_x = (iw - cw / s) / 2
    coupe_y = (ih - ch / s) / 2

    def vers_la_grille(x, y):
        return ((x / s + coupe_x) * grille / iw,
                (y / s + coupe_y) * grille / ih)

    return vers_la_grille


def nb(v):
    """Un nombre court : trois décimales, et pas de `.0` inutile."""
    t = f"{v:.3f}".rstrip("0").rstrip(".")
    return "0" if t in ("", "-0") else t


def chemin_change_de_repere(d, ox, oy, vers):
    """Recopie un chemin dans l'autre repère, courbes comprises.

    LES POINTS DE CONTRÔLE SE TRANSFORMENT COMME LES AUTRES, et c'est
    tout l'intérêt de le faire ici plutôt que d'aplatir : le tracé
    rendu est au point près celui de Figma, pas une approximation en
    petits segments.
    """
    jetons = d.replace(",", " ").split()
    sortie, i = [], 0
    while i < len(jetons):
        c = jetons[i]
        if c in ("M", "L"):
            combien = 1
        elif c == "C":
            combien = 3
        elif c == "Z":
            sortie.append("Z")
            i += 1
            continue
        else:
            raise SystemExit(f"commande de chemin non gérée : {c!r}")
        sortie.append(c)
        for k in range(combien):
            x = float(jetons[i + 1 + k * 2]) + ox
            y = float(jetons[i + 2 + k * 2]) + oy
            gx, gy = vers(x, y)
            sortie.append(nb(gx))
            sortie.append(nb(gy))
        i += 1 + combien * 2
    return " ".join(sortie)


#  LE QUART DE CERCLE EN BÉZIER. Quatre courbes de ce rapport dessinent
#  une ellipse à moins d'un demi-millième près : c'est la constante que
#  tous les logiciels de dessin emploient, Figma compris.
KAPPA = 0.5522847498307936


def ellipse_en_chemin(x, y, w, h, vers):
    """Une ellipse de Figma, en chemin.

    POURQUOI PAS LA COMMANDE `A` : elle serait plus courte, mais aucun
    des deux outils qui relisent `forme` ne la gère — ni
    `chemin_svg.py` ici, ni le harnais de la carte. Quatre béziers
    disent la même chose avec les commandes que tout le monde parle.
    """
    rx, ry = w / 2, h / 2
    cx, cy = x + rx, y + ry
    kx, ky = rx * KAPPA, ry * KAPPA
    #  Départ à droite, puis dans le sens des aiguilles.
    pts = [
        ((cx + rx, cy), (cx + rx, cy + ky), (cx + kx, cy + ry), (cx, cy + ry)),
        (None, (cx - kx, cy + ry), (cx - rx, cy + ky), (cx - rx, cy)),
        (None, (cx - rx, cy - ky), (cx - kx, cy - ry), (cx, cy - ry)),
        (None, (cx + kx, cy - ry), (cx + rx, cy - ky), (cx + rx, cy)),
    ]
    out = []
    for depart, c1, c2, fin in pts:
        if depart is not None:
            gx, gy = vers(*depart)
            out.append(f"M {nb(gx)} {nb(gy)}")
        morceaux = []
        for p in (c1, c2, fin):
            gx, gy = vers(*p)
            morceaux.append(f"{nb(gx)} {nb(gy)}")
        out.append("C " + " ".join(morceaux))
    out.append("Z")
    return " ".join(out)


def a_l_envers(chemin):
    """Le même anneau, parcouru dans l'autre sens.

    UN TROU EN SVG EST UN ANNEAU PRIS À L'ENVERS : avec la règle de
    remplissage par défaut, deux anneaux de même sens s'additionnent et
    le trou ne se creuse pas. On garde cette règle plutôt que de passer
    tout le monde en `evenodd`, parce que les deux outils qui relisent
    `forme` — l'affiche et le harnais — comptent dessus.
    """
    jetons = chemin.replace(",", " ").split()
    #  On relit en sommets : chaque étape porte son point d'arrivée et,
    #  pour une courbe, ses deux points de contrôle.
    etapes, i, depart = [], 0, None
    while i < len(jetons):
        c = jetons[i]
        if c in ("M", "L"):
            p = (float(jetons[i + 1]), float(jetons[i + 2]))
            if c == "M":
                depart = p
            else:
                etapes.append(("L", None, None, p))
            i += 3
        elif c == "C":
            c1 = (float(jetons[i + 1]), float(jetons[i + 2]))
            c2 = (float(jetons[i + 3]), float(jetons[i + 4]))
            p = (float(jetons[i + 5]), float(jetons[i + 6]))
            etapes.append(("C", c1, c2, p))
            i += 7
        elif c == "Z":
            i += 1
        else:
            raise SystemExit(f"commande de chemin non gérée : {c!r}")
    if depart is None or not etapes:
        return chemin

    #  Le dernier point d'arrivée devient le départ, et chaque étape
    #  rend la main au point qui la précédait.
    sommets = [depart] + [e[3] for e in etapes]
    #  Un anneau fermé finit où il commence : on évite de répéter le
    #  point.
    if sommets[-1] == sommets[0]:
        sommets.pop()
        etapes = etapes[:-1] + [etapes[-1]]
    out = [f"M {nb(sommets[-1][0])} {nb(sommets[-1][1])}"]
    for k in range(len(etapes) - 1, -1, -1):
        sorte, c1, c2, _ = etapes[k]
        arrivee = sommets[k]
        if sorte == "L":
            out.append(f"L {nb(arrivee[0])} {nb(arrivee[1])}")
        else:
            out.append(
                f"C {nb(c2[0])} {nb(c2[1])} {nb(c1[0])} {nb(c1[1])} "
                f"{nb(arrivee[0])} {nb(arrivee[1])}"
            )
    out.append("Z")
    return " ".join(out)


def aire(poly):
    s = 0.0
    for i in range(len(poly)):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % len(poly)]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2


def dedans(pt, poly):
    """Point dans polygone, par le compte des croisements."""
    x, y = pt
    oui = False
    for i in range(len(poly)):
        x1, y1 = poly[i]
        x2, y2 = poly[(i - 1) % len(poly)]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            oui = not oui
    return oui


def construire():
    trace = json.loads(TRACE.read_text(encoding="utf-8"))
    carte = json.loads(CARTE.read_text(encoding="utf-8"))
    vers = repere(trace)

    formes = []
    for f in trace["formes"]:
        if "ellipse" in f:
            d = ellipse_en_chemin(
                f["x"], f["y"], f["ellipse"]["w"], f["ellipse"]["h"], vers
            )
        else:
            d = chemin_change_de_repere(f["d"], f["x"], f["y"], vers)
        poly = points_du_chemin(d)
        formes.append({
            "id": f["id"], "nom": f["nom"], "d": d,
            "poly": poly, "aire": aire(poly),
        })

    #  ── À QUI APPARTIENT CHAQUE FORME ───────────────────────────────
    #
    #  À L'ÉTIQUETTE QU'ELLE CONTIENT. Les étiquettes sont posées PAR
    #  ELLE, une par zone, dans la zone : dix-huit formes, dix-huit
    #  étiquettes. L'ancre de `carte.json` ne peut pas servir de clé —
    #  elle vient du tracé précédent, qui a changé.
    #
    #  QUAND UNE ÉTIQUETTE TOMBE DANS DEUX FORMES — l'ovale du Manoir
    #  est dans la Forêt, celui de l'Oasis dans les Steppes —, LA PLUS
    #  PETITE GAGNE. C'est la règle de toutes les cartes.
    etiquettes = {}
    for e in trace["etiquettes"]:
        cx, cy = vers(e["x"] + e["w"] / 2, e["y"] + e["h"] / 2)
        etiquettes[e["nom"]] = (cx, cy)

    par_nom = {sans_accent(l["nom"]): l["nom"] for l in carte["lieux"]}
    inconnues = [n for n in etiquettes if sans_accent(n) not in par_nom]
    if inconnues:
        raise SystemExit(f"étiquettes sans lieu dans data/carte.json : {inconnues}")

    par_lieu, orphelines = {}, []
    for f in formes:
        candidates = [n for n, c in etiquettes.items() if dedans(c, f["poly"])]
        if len(candidates) > 1:
            #  La plus petite forme qui contient l'étiquette la prend.
            candidates = [
                n for n in candidates
                if not any(
                    g is not f and g["aire"] < f["aire"]
                    and dedans(etiquettes[n], g["poly"])
                    for g in formes
                )
            ]
        if len(candidates) != 1:
            orphelines.append((f["nom"], candidates))
            continue
        lieu = par_nom[sans_accent(candidates[0])]
        if lieu in par_lieu:
            orphelines.append((f["nom"], candidates))
            continue
        par_lieu[lieu] = f

    sans_forme = [
        par_nom[sans_accent(n)] for n in etiquettes
        if par_nom[sans_accent(n)] not in par_lieu
    ]
    if orphelines or sans_forme:
        raise SystemExit(
            f"formes non appariées : {orphelines} ; "
            f"étiquettes sans forme : {sans_forme}"
        )

    #  ── LES TROUS, CALCULÉS ─────────────────────────────────────────
    #
    #  Une forme entièrement contenue dans une autre y creuse un trou.
    #  On prend le plus petit contenant : si trois formes s'emboîtent,
    #  le trou va dans celle qui la serre.
    trous = {}
    for nom, f in par_lieu.items():
        contenants = [
            (g_nom, g) for g_nom, g in par_lieu.items()
            if g is not f and g["aire"] > f["aire"]
            and all(dedans(p, g["poly"]) for p in f["poly"][::4])
        ]
        if contenants:
            contenants.sort(key=lambda c: c[1]["aire"])
            trous.setdefault(contenants[0][0], []).append(nom)

    return carte, par_lieu, etiquettes, par_nom, trous


def poser(carte, par_lieu, etiquettes, par_nom, trous):
    """Écrit les `forme` et les ancres des zones, et rend ce qui a changé.

    L'ANCRE D'UNE ZONE SUIT SON ÉTIQUETTE : elle sert à poser le nom
    sur la carte du forum, et la laisser où elle était écrirait
    « Monts Enneigés » hors des Monts Enneigés.

    ON NE TOUCHE PAS AU `type` : Mont Bataille a un contour comme les
    dix-sept zones, mais la Ligue n'est pas une zone sauvage — sa
    propre description le dit. Elle garde son type `ligue`, et sa forme
    lui donne une surface cliquable sans lui donner un palier.
    """
    vers_etiquette = {par_nom[sans_accent(n)]: c for n, c in etiquettes.items()}
    changes = []
    for lieu in carte["lieux"]:
        f = par_lieu.get(lieu["nom"])
        if f is None:
            continue
        chemin = f["d"]
        for creux in trous.get(lieu["nom"], []):
            chemin += " " + a_l_envers(par_lieu[creux]["d"])
        if lieu.get("forme") != chemin:
            changes.append(lieu["nom"])
        lieu["forme"] = chemin
        cx, cy = vers_etiquette[lieu["nom"]]
        lieu["ancre"] = {"x": round(cx), "y": round(cy)}
    return changes


def apercu(carte):
    """Un SVG de contrôle : les contours seuls, sur la peinture."""
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" '
        'width="1000" height="1000">',
        '<image href="peinte/fond-forum.jpg" x="0" y="0" width="1000" height="1000"/>',
    ]
    for lieu in carte["lieux"]:
        if not lieu.get("forme"):
            continue
        out.append(
            f'<path d="{lieu["forme"]}" fill="#fdf6e8" fill-opacity="0.18" '
            f'stroke="#b4543a" stroke-width="2.5" stroke-linejoin="round"/>'
        )
    for lieu in carte["lieux"]:
        a = lieu["ancre"]
        out.append(
            f'<circle cx="{a["x"]}" cy="{a["y"]}" r="4" fill="#b4543a"/>'
            f'<text x="{a["x"]}" y="{a["y"] - 8}" font-family="sans-serif" '
            f'font-size="13" text-anchor="middle" fill="#fdf6e8" '
            f'paint-order="stroke" stroke="#33261d" stroke-width="3">'
            f'{lieu["nom"]}</text>'
        )
    out.append("</svg>")
    return "\n".join(out) + "\n"


def main():
    carte, par_lieu, etiquettes, par_nom, trous = construire()
    avant = json.dumps(carte, ensure_ascii=False, indent=1)
    changes = poser(carte, par_lieu, etiquettes, par_nom, trous)
    texte = json.dumps(carte, ensure_ascii=False, indent=1) + "\n"

    if "--verifier" in sys.argv:
        if CARTE.read_text(encoding="utf-8") != texte:
            print("data/carte.json n'est pas à jour : python3 outils/carte-zones.py")
            raise SystemExit(1)
        print(f"   carte : {len(par_lieu)} zones, d'accord avec le tracé de Figma")
        return

    CARTE.write_text(texte, encoding="utf-8")
    if "--rendu" in sys.argv:
        APERCU.write_text(apercu(carte), encoding="utf-8")
        print(f"   aperçu : {APERCU}")
    for ou, creux in sorted(trous.items()):
        print(f"   trou : {', '.join(creux)} dans {ou}")
    print(f"   carte : {len(par_lieu)} zones posées, {len(changes)} changée(s)")
    if avant == texte:
        print("   (rien n'a bougé)")


if __name__ == "__main__":
    main()
