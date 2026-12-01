#!/usr/bin/env python3
"""Pose dans `data/carte.json` les zones RELEVÉES À LA MAIN dans Figma.

POURQUOI CET OUTIL REMPLACE `carte-decoupage.py`
─────────────────────────────────────────────────
`carte-decoupage.py` calculait les dix-sept contours à partir des
COULEURS de la peinture. C'était la bonne méthode tant que personne
n'avait d'avis : les frontières tombaient sur la lisière de la forêt
et le pied du canyon, et elles se relançaient quand la peinture
changeait.

Callista a repassé les zones elle-même, dans Figma, le 1er décembre :
« voilà les zones reposés pour la map ». Un découpage calculé qui
écrase un tracé choisi n'est plus un outil, c'est un obstacle. La
source de vérité devient donc son tracé, recopié tel quel dans
`data/carte-zones-figma.json`, et cet outil n'en fait que deux choses.

CE QU'IL FAIT, ET RIEN DE PLUS
───────────────────────────────
1. IL CHANGE DE REPÈRE. La planche Figma fait 2344 × 2444 : c'est
   l'affiche (`planches/carte-de-rhode.svg`), donc la peinture posée
   à l'échelle 2 dans un cadre qui déborde de 86 à gauche et 104 en
   haut. Le forum, lui, travaille sur mille par mille. D'où
   `x/2 - 86`, `y/2 - 104`, et c'est la seule arithmétique du fichier.

2. IL ARRONDIT LES ANGLES. « Je te laisse rajouter des angles pour que
   ce soit plus joli, plus propre, moins anguleux. » Chaque sommet
   devient un congé : on s'arrête avant le coin, on passe par une
   quadratique dont le point de contrôle EST le coin, et on repart.
   Le tracé reste le sien — un congé ne déplace aucun sommet, il
   coupe le coin.

   UN CONGÉ NE S'APPLIQUE QU'ENTRE DEUX SEGMENTS DROITS. Les courbes
   qu'elle a déjà posées (l'ovale de l'oasis, celui du Manoir, la
   morsure de Steppes Arides autour de l'oasis) sont déjà douces :
   les retoucher les abîmerait.

CE QU'IL NE TOUCHE PAS
───────────────────────
Les ANCRES. « Tu avais bien posé les villes » — les vingt-six ancres
de `data/carte.json` restent telles quelles, et ce sont elles qui
servent à reconnaître quelle forme est quelle zone : une forme prend
le nom du lieu dont l'ancre tombe dedans. Si l'appariement échoue,
l'outil s'arrête plutôt que d'écrire une carte fausse.

Ni `mer`, ni `terre`, ni `iles`, ni `fond`, ni les descriptions.

    python3 outils/carte-zones.py            écrit data/carte.json
    python3 outils/carte-zones.py --verifier ne l'écrit pas, rend 1
    python3 outils/carte-zones.py --rendu    écrit aussi un aperçu SVG
"""

import json
import math
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
TRACE = R / "data/carte-zones-figma.json"
CARTE = R / "data/carte.json"
APERCU = R / "planches/carte-zones.svg"

#  Le cadre de l'affiche : échelle 2, et la peinture commence à
#  (86, 104) dans ce cadre. Voir `planches/carte-de-rhode.svg`.
ECHELLE = 2
MARGE_G, MARGE_H = 86, 104

#  LE RAYON DES CONGÉS, en unités de la grille de mille.
#
#  Quarante, c'est quatre centimètres sur une carte d'un mètre.
#  Vingt-cinq ont été essayés d'abord : l'œil voyait encore les
#  pointes. Quarante les efface et le tracé reste reconnaissable —
#  les deux rendus ont été comparés côte à côte avant de choisir.
#  Il est BORNÉ PAR LES CÔTÉS : un congé ne mange jamais plus du tiers
#  du segment le plus court, sinon deux coins proches se mangeraient
#  l'un l'autre et la zone se mettrait à fuir.
RAYON = 40.0
PART_DU_COTE = 1 / 3


def jetons(d):
    """Les commandes d'un chemin, dans l'ordre : (lettre, nombres)."""
    for m in re.finditer(r"([MLCZmlcz])([^MLCZmlcz]*)", d):
        yield m.group(1), [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", m.group(2))]


def en_grille(x, y, ox, oy):
    return ((ox + x) / ECHELLE - MARGE_G, (oy + y) / ECHELLE - MARGE_H)


def lire_le_chemin(d, ox, oy):
    """Le chemin en sommets de la grille, avec le type de chaque arête.

    Rend une liste de (point, droite_avant) : `droite_avant` dit si
    l'arête qui arrive sur ce point est un segment. Un congé ne se
    pose qu'entre deux arêtes droites.
    """
    sommets = []
    for lettre, n in jetons(d):
        if lettre in "Mm":
            sommets.append((en_grille(n[0], n[1], ox, oy), None))
        elif lettre in "Ll":
            sommets.append((en_grille(n[0], n[1], ox, oy), "droite"))
        elif lettre in "Cc":
            sommets.append((
                (en_grille(n[0], n[1], ox, oy),
                 en_grille(n[2], n[3], ox, oy),
                 en_grille(n[4], n[5], ox, oy)),
                "courbe",
            ))
    #  LE DERNIER POINT RECOPIE LE PREMIER chez Figma quand le chemin
    #  se ferme sur lui-même. Le garder ferait un congé de rayon zéro
    #  au point de départ, donc une pointe au milieu d'un tracé
    #  arrondi — exactement ce qu'on vient d'enlever.
    if len(sommets) > 1 and sommets[-1][1] == "droite":
        fin = sommets[-1][0]
        if math.dist(fin, sommets[0][0]) < 0.01:
            sommets.pop()
    return sommets


def points(sommets):
    """Le polygone approché, pour les tests d'appartenance."""
    sortie = []
    for p, genre in sommets:
        if genre == "courbe":
            sortie.append(p[2])
        else:
            sortie.append(p)
    return sortie


def dedans(pt, poly):
    x, y = pt
    n = len(poly)
    ok = False
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ok = not ok
        j = i
    return ok


def vers(a, b, longueur):
    """Le point à `longueur` de `a` en allant vers `b`."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy)
    if n == 0:
        return a
    return (a[0] + dx / n * longueur, a[1] + dy / n * longueur)


def nb(v):
    """Un nombre court : un chiffre après la virgule, et pas de « .0 »."""
    t = f"{v:.1f}"
    return t[:-2] if t.endswith(".0") else t


def arrondir(sommets):
    """Le chemin SVG, congés posés entre les segments droits."""
    n = len(sommets)
    if n < 3:
        return ""

    #  La position d'arrivée de chaque sommet, et son genre d'arête.
    pos = [s[0][2] if s[1] == "courbe" else s[0] for s in sommets]
    genre = [s[1] for s in sommets]
    #  L'arête qui ARRIVE sur le sommet i est `genre[i]` ; pour le
    #  premier, c'est celle qui vient du dernier, puisque le chemin se
    #  ferme.
    genre[0] = "droite" if genre[0] is None else genre[0]

    def congé(i):
        """(entrée, sortie) du congé au sommet i, ou None s'il n'y en a pas."""
        avant, apres = pos[(i - 1) % n], pos[(i + 1) % n]
        #  L'arête qui arrive sur i, et celle qui part de i.
        if genre[i] != "droite" or genre[(i + 1) % n] != "droite":
            return None
        r = min(RAYON,
                math.dist(pos[i], avant) * PART_DU_COTE,
                math.dist(pos[i], apres) * PART_DU_COTE)
        if r < 0.5:
            return None
        return vers(pos[i], avant, r), vers(pos[i], apres, r)

    conges = [congé(i) for i in range(n)]

    #  ON PART DE LA SORTIE DU CONGÉ DU SOMMET 0, ou du sommet lui-même
    #  s'il n'en a pas : le chemin doit se refermer exactement là où il
    #  commence, sinon un filet blanc apparaît sur la couture.
    depart = conges[0][1] if conges[0] is not None else pos[0]
    bouts = [f"M {nb(depart[0])} {nb(depart[1])}"]

    for k in range(1, n + 1):
        i = k % n
        s = sommets[i]
        if s[1] == "courbe":
            c1, c2, p3 = s[0]
            bouts.append(
                f"C {nb(c1[0])} {nb(c1[1])} {nb(c2[0])} {nb(c2[1])} "
                f"{nb(p3[0])} {nb(p3[1])}"
            )
            continue
        c = conges[i]
        if c is None:
            bouts.append(f"L {nb(pos[i][0])} {nb(pos[i][1])}")
            continue
        entree, sortie = c
        bouts.append(f"L {nb(entree[0])} {nb(entree[1])}")
        #  Le point de contrôle EST le coin : la courbe le frôle sans
        #  l'atteindre, et le tracé reste celui qu'elle a dessiné.
        bouts.append(f"Q {nb(pos[i][0])} {nb(pos[i][1])} {nb(sortie[0])} {nb(sortie[1])}")

    bouts.append("Z")
    return " ".join(bouts)


def a_l_envers(chemin):
    """Le même anneau, parcouru dans l'autre sens.

    SERT AU TROU DU MANOIR. Un anneau dans le même sens que le
    contour qui l'entoure se REMPLIT au lieu de percer : c'est la
    règle du nombre d'enroulements, et SVG l'applique par défaut.
    """
    coups = re.findall(r"[MLQC][^MLQCZ]*", chemin)
    pts = []
    for c in coups:
        n = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", c)]
        pts.append((c[0], [(n[i], n[i + 1]) for i in range(0, len(n), 2)]))
    #  On ne retourne que des chemins faits de L et de Q : les congés
    #  en produisent, et le trou du Manoir est un ovale en C qu'on
    #  n'inverse pas par ici.
    sommets = [p[-1] for _, p in pts]
    sommets.reverse()
    bouts = [f"M {nb(sommets[0][0])} {nb(sommets[0][1])}"]
    for p in sommets[1:]:
        bouts.append(f"L {nb(p[0])} {nb(p[1])}")
    bouts.append("Z")
    return " ".join(bouts)


def construire():
    trace = json.loads(TRACE.read_text(encoding="utf-8"))
    carte = json.loads(CARTE.read_text(encoding="utf-8"))

    formes = []
    for f in trace["formes"]:
        sommets = lire_le_chemin(f["d"], f["x"], f["y"])
        formes.append({
            "id": f["id"],
            "nom": f["nom"],
            "sommets": sommets,
            "poly": points(sommets),
            "trou": f.get("trou"),
        })

    #  ── À QUI APPARTIENT CHAQUE FORME ───────────────────────────────
    #
    #  À L'ÉTIQUETTE QU'ELLE CONTIENT, et pas à l'ancre de
    #  `data/carte.json`. Les ancres d'avant ont été posées pour le
    #  découpage calculé : plusieurs tombent maintenant dans la
    #  mauvaise zone, et deux n'en touchent plus aucune. C'est normal,
    #  le tracé a changé — mais ça en fait une mauvaise clé.
    #
    #  Les étiquettes, elles, sont posées PAR ELLE, une par zone, dans
    #  la zone. Dix-huit formes, dix-huit étiquettes, chacune dans une
    #  seule forme : vérifié, et le contrôle ci-dessous le refait à
    #  chaque passage.
    #
    #  LE TROU DU MANOIR EST L'EXCEPTION : son ovale est à l'intérieur
    #  du contour de la Forêt Marécageuse, donc l'étiquette du Manoir
    #  tombe dans les deux. La plus PETITE forme gagne — c'est la
    #  règle de toutes les cartes, et elle n'a qu'un cas ici.
    etiquettes = [
        (e["nom"], (e["cx"] / ECHELLE - MARGE_G,
                    (e["y"] + e["h"] / 2) / ECHELLE - MARGE_H))
        for e in trace["etiquettes"]
    ]
    connus = {l["nom"] for l in carte["lieux"]}
    inconnues = [n for n, _ in etiquettes if n not in connus]
    if inconnues:
        raise SystemExit(f"étiquettes sans lieu dans data/carte.json : {inconnues}")

    par_lieu = {}
    orphelines = []
    for f in formes:
        dedans_qui = [n for n, c in etiquettes if dedans(c, f["poly"])]
        if len(dedans_qui) > 1:
            dedans_qui = [
                n for n in dedans_qui
                if not any(
                    g is not f and aire(g["poly"]) < aire(f["poly"]) and
                    dedans(dict(etiquettes)[n], g["poly"])
                    for g in formes
                )
            ]
        if len(dedans_qui) != 1 or dedans_qui[0] in par_lieu:
            orphelines.append((f["nom"], dedans_qui))
            continue
        par_lieu[dedans_qui[0]] = f

    sans_forme = [n for n, _ in etiquettes if n not in par_lieu]
    if orphelines or sans_forme:
        raise SystemExit(
            f"formes non appariées : {orphelines} ; étiquettes sans forme : {sans_forme}"
        )

    return carte, par_lieu, dict(etiquettes)


def aire(poly):
    s = 0.0
    for i in range(len(poly)):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % len(poly)]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2


def poser(carte, par_lieu, etiquettes):
    """Écrit les `forme` et les ancres des zones, et rend ce qui a changé.

    L'ANCRE D'UNE ZONE SUIT SON ÉTIQUETTE. Elle sert à poser le nom sur
    la carte du forum : la laisser où elle était écrirait « Monts
    Enneigés » hors des Monts Enneigés, puisque le tracé a changé.

    LES NEUF VILLES NE BOUGENT PAS. « Tu avais bien posé les villes » —
    elles n'ont pas d'étiquette dans la planche, donc rien ne les
    touche ici.
    """
    #  LE TROU DU MANOIR DANS LA FORÊT. Elle a dessiné une soustraction
    #  dans Figma ; en SVG, c'est un second anneau pris à l'envers.
    trous = {"Forêt Marécageuse": "Manoir Barjok"}

    changes = []
    for lieu in carte["lieux"]:
        f = par_lieu.get(lieu["nom"])
        if f is None:
            continue
        chemin = arrondir(f["sommets"])
        creux = trous.get(lieu["nom"])
        if creux is not None and creux in par_lieu:
            chemin += " " + a_l_envers(arrondir(par_lieu[creux]["sommets"]))
        if lieu.get("forme") != chemin:
            changes.append(lieu["nom"])
        lieu["forme"] = chemin
        ancre = etiquettes[lieu["nom"]]
        lieu["ancre"] = {"x": round(ancre[0]), "y": round(ancre[1])}
        #  ON NE TOUCHE PAS AU `type`, ET C'EST UN CHOIX CORRIGÉ.
        #
        #  Mont Bataille a reçu un contour dans la planche, comme les
        #  dix-sept zones. Le passer en « zone » pour autant l'a fait
        #  entrer dans la légende et dans la liste sous « Palier ? » —
        #  le harnais de la carte l'a dit tout de suite, quatre fois.
        #  Et il avait raison : la Ligue N'EST PAS une zone sauvage,
        #  sa propre description le dit (« Pas une zone sauvage : on
        #  n'y fait pas de rencontre »). Elle garde donc son type
        #  `ligue` ; elle a maintenant une forme, ce qui lui donne une
        #  surface cliquable sans lui donner un palier qu'elle n'a
        #  pas.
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
    carte, par_lieu, etiquettes = construire()
    avant = json.dumps(carte, ensure_ascii=False, indent=1)
    changes = poser(carte, par_lieu, etiquettes)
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
    print(f"   carte : {len(par_lieu)} zones posées, {len(changes)} changée(s)")
    if avant == texte:
        print("   (rien n'a bougé)")


if __name__ == "__main__":
    main()
