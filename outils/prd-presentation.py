#!/usr/bin/env python3
"""Le premier message du sujet PRD : la présentation de Wild Mystery.

LES TEXTES SONT CEUX DE CALLISTA, au caractère près (`data/prd-presentation.json`).
Ce fichier ne pose que la mise en page, les intitulés de la section des
réservations, et les étiquettes d'état.

LA PALETTE EST LA SIENNE (son message du 22 décembre) : #F2E4D8, #FFFBF7,
#EADACD, #A8582F, #2E6E8E, #4F7A52, #2E2018, #4E3B30, #A08B7C.

Les règles du projet tiennent ici aussi : pas de tableau, que du flexbox ;
pas de bordure à gauche ; style en ligne seulement, aucun script, aucune
classe ; pas d'image d'IA ni de photo de personne réelle.

LES RÉSERVATIONS :
  - avatars : `data/reservations-avatars.json`, triés ici de A à Z, une
    lettre devant chaque groupe ;
  - postes : les champions au statut `reserve` (`data/champions.json`) et
    les places réservées du Groupe Ombre (`data/groupe-ombre.json`).

    python3 outils/prd-presentation.py
"""

import html
import json
import os
import sys
import unicodedata

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = os.path.join(RACINE, "templates", "prd-presentation.html")
LIMITE = 65535

FOND = "#F2E4D8"
CARTE = "#FFFBF7"
FILET = "#EADACD"
TERRE = "#A8582F"
BLEU = "#2E6E8E"
VERT = "#4F7A52"
ENCRE = "#2E2018"
CORPS = "#4E3B30"
DOUX = "#7A6253"
CREME = "#F8EAE1"
NUIT = "#3A2A22"
OR = "#F3C969"

TITRE = "Georgia,'Times New Roman',serif"
TEXTE = "'Segoe UI',Helvetica,Arial,sans-serif"
BANNIERE = "https://i.postimg.cc/TwkyQ6Tn/wild-mystery-header.png"

TYPES = {
    "acier": "Acier", "dragon": "Dragon", "eau": "Eau", "electrik": "Électrik",
    "fee": "Fée", "feu": "Feu", "plante": "Plante", "roche": "Roche",
    "spectre": "Spectre", "tenebres": "Ténèbres", "vol": "Vol",
}
RANGS = {"Admins": "Admin", "Lieutenants": "Lieutenant",
         "Scientifiques": "Scientifique", "Sbires": "Sbire"}


def e(t: str) -> str:
    return html.escape(t, quote=False)


def b(balise: str, style: str, contenu: str = "", attributs: str = "") -> str:
    return f'<{balise}{attributs} style="{style}">{contenu}</{balise}>'


def lire(nom: str):
    with open(os.path.join(RACINE, "data", nom), encoding="utf-8") as f:
        return json.load(f)


# ── LES BRIQUES ────────────────────────────────────────────────────

SURTITRE = (f"margin:0 0 6px;font-size:10px;letter-spacing:.18em;text-transform:uppercase;"
            f"color:{TERRE};font-weight:700")
GRAND = f"margin:0 0 18px;font-family:{TITRE};font-size:19px;line-height:1.3;color:{ENCRE};font-weight:600"
BLOC = (f"box-sizing:border-box;background:{CARTE};border:1px solid {FILET};border-radius:14px;"
        "padding:24px 26px;margin:0 0 18px")
PARA = "margin:0 0 12px"
DERNIER = "margin:0"
RANGEE = "display:flex;flex-wrap:wrap;gap:10px"


def entete(surtitre: str, grand: str = "") -> list[str]:
    out = [b("p", SURTITRE if grand else SURTITRE.replace("margin:0 0 6px", "margin:0 0 16px"),
             e(surtitre))]
    if grand:
        out.append(b("p", GRAND, e(grand)))
    return out


def bloc(contenu: list[str], style: str = BLOC) -> str:
    return b("div", style, "".join(contenu))


def paragraphes(textes: list[str]) -> list[str]:
    return [b("p", DERNIER if i == len(textes) - 1 else PARA, e(t)) for i, t in enumerate(textes)]


def pastille(mot: str, fond: str, encre: str) -> str:
    return b("span", f"display:inline-block;padding:2px 9px;border-radius:9px;background:{fond};"
                     f"color:{encre};font-size:10px;font-weight:700;letter-spacing:.06em;"
                     "text-transform:uppercase;line-height:1.6;white-space:nowrap", e(mot))


# ── LES SECTIONS ───────────────────────────────────────────────────

def banniere(d) -> str:
    natures = len(lire("groupes.json")["groupes"])
    chiffres = [("17", "zones sauvages"), ("933", "entrées au Pokédex"), (str(natures), "natures")]
    return b("div", f"background-color:{NUIT};background-image:url('{BANNIERE}');"
                    "background-size:cover;background-position:center", b(
        "div", "background:linear-gradient(to bottom,rgba(46,32,24,.15),rgba(46,32,24,.82));"
               "padding:120px 30px 26px", "".join([
            b("p", f"margin:0 0 8px;font-size:10px;letter-spacing:.2em;text-transform:uppercase;"
                   f"color:{FOND};font-weight:700", e(d["surtitre"])),
            b("h1", f"margin:0 0 18px;padding:0;border:0;background:none;font-family:{TITRE};"
                    "font-size:44px;line-height:1.05;font-weight:600;color:#FFFBF7;"
                    "letter-spacing:normal;text-transform:none", e(d["titre"])),
            b("div", "display:flex;flex-wrap:wrap;gap:8px", "".join(
                b("span", "display:inline-flex;align-items:baseline;gap:6px;padding:5px 12px;"
                          "border-radius:20px;background:rgba(255,251,247,.14);"
                          "border:1px solid rgba(255,251,247,.3);color:#FFFBF7;font-size:11.5px",
                  b("strong", f"font-family:{TITRE};font-size:16px;font-weight:600", n) + e(mot))
                for n, mot in chiffres)),
        ])))


def intro(d) -> str:
    return "".join(
        b("p", ("margin:0 0 12px" if i < len(d["intro"]) - 1 else "margin:0 0 24px")
              + ";font-size:13.5px;line-height:1.8", e(t))
        for i, t in enumerate(d["intro"]))


def contexte(d) -> str:
    return bloc([*entete("Le contexte"), *paragraphes(d["contexte"])])


def apports(d) -> str:
    tuiles = []
    etats = d["apports"].get("etats", {})
    for i, point in enumerate(d["apports"]["points"], 1):
        #  UNE PASTILLE D'ÉTAT quand le point n'est pas encore en ligne
        #  (22 décembre : « À venir », « Œufs en cours »). La phrase,
        #  elle, ne change pas.
        etat = etats.get(str(i))
        texte = b("p", "margin:0;font-size:12.5px;line-height:1.65", e(point))
        if etat:
            texte = b("div", "", pastille(etat, OR, ENCRE) + texte.replace(
                "margin:0;", "margin:6px 0 0;", 1))
        tuiles.append(b("div", f"box-sizing:border-box;flex:1 1 300px;display:flex;gap:12px;"
                               f"align-items:flex-start;background:{CREME};border-radius:10px;"
                               "padding:12px 14px", "".join([
            b("span", f"flex:0 0 26px;height:26px;border-radius:50%;background:{TERRE};"
                      "color:#FFFBF7;font-size:11.5px;font-weight:700;line-height:26px;"
                      "text-align:center", f"{i:02d}"),
            texte,
        ])))
    return bloc([*entete("Ce qu'on apporte", d["apports"]["sous_titre"]),
                 b("div", RANGEE, "".join(tuiles))])


def natures(d) -> str:
    #  LES SIX NATURES DU FORUM, plus les clans du message d'origine
    #  (vérification du 22 décembre). Nom, emblème et avantage viennent de
    #  `data/groupes.json`, tels que le forum les affiche.
    tuiles = [b("div", f"box-sizing:border-box;flex:1 1 200px;background:{CREME};"
                       "border-radius:10px;padding:14px 16px", "".join([
        b("p", "margin:0 0 2px;display:flex;justify-content:space-between;align-items:baseline;"
               "gap:8px", b("span", f"font-family:{TITRE};font-size:16px;font-weight:600;"
                                    f"color:{ENCRE}", e(n["nom"]))
                          + b("span", f"color:{DOUX};font-size:11.5px", e(n["embleme"]))),
        b("p", "margin:6px 0 0;font-size:12.5px;line-height:1.6", e(n["avantage"])),
    ])) for n in lire("groupes.json")["groupes"]]
    return bloc([*entete("Les six natures", d["clans"]["sous_titre"]),
                 b("div", RANGEE, "".join(tuiles))])


def couleur(pourcent: int) -> str:
    return VERT if pourcent == 100 else BLEU if pourcent >= 60 else TERRE


def avancement(d) -> str:
    lignes = []
    for i, (titre, p) in enumerate(d["avancement"]):
        c = couleur(p)
        dernier = i == len(d["avancement"]) - 1
        lignes.append(b("div", "margin:0" if dernier else "margin:0 0 16px", "".join([
            b("div", "display:flex;justify-content:space-between;align-items:baseline;gap:12px;"
                     "margin:0 0 7px;font-size:12.5px;line-height:1.4", "".join([
                b("span", f"color:{ENCRE};font-weight:600", e(titre)),
                b("span", f"color:{c};font-weight:700;white-space:nowrap", f"{p}&nbsp;%"),
            ])),
            b("div", f"height:6px;background:{CREME};border-radius:3px;overflow:hidden",
              b("div", f"width:{p}%;height:6px;background:{c};border-radius:3px")),
        ])))
    return bloc([*entete("Où on en est"), *lignes])


def annexes(d) -> str:
    lignes = []
    liste = d["annexes"]["liste"]
    for i, a in enumerate(liste):
        if a["lien"]:
            #  EN VERT (27 décembre) : « les liens vers la page 2, tu peux les
            #  faire d'une autre couleur ? » — le bleu est celui des barres en
            #  cours et des prévenus ; le vert dit « c'est sorti ».
            #  LE STYLE EST SUR UN SPAN DANS LE LIEN (27 décembre) : PRD
            #  impose sa couleur de lien (marron) aux balises <a> ; un span
            #  garde la sienne.
            etat = b("a", "text-decoration:none;background:none;border:0",
                     b("span", f"display:inline-block;padding:3px 12px;border-radius:14px;"
                               f"background:{VERT};color:#FFFBF7;font-size:11.5px;font-weight:700",
                       e(a["etat"]) + " →"), f' href="{e(a["lien"])}"')
        else:
            etat = pastille(a["etat"], CARTE, DOUX)
        filet = "" if i == len(liste) - 1 else f";border-bottom:1px solid {FILET}"
        lignes.append(b("div", "display:flex;justify-content:space-between;align-items:center;"
                               f"gap:12px;padding:10px 0{filet}", "".join([
            b("span", f"color:{ENCRE};font-weight:600;font-size:12.5px", e(a["titre"])), etat,
        ])))
    return bloc([*entete("Les annexes à venir"),
                 b("p", "margin:0 0 10px", e(d["annexes"]["texte"])), *lignes],
                BLOC.replace(f"background:{CARTE};border:1px solid {FILET}",
                             f"background:{CREME};border:1px solid {FILET}"))


# ── LES RÉSERVATIONS ───────────────────────────────────────────────

def cle_de_tri(nom: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", nom.casefold())
                   if unicodedata.category(c) != "Mn")


def bottin(reservations: list[dict]) -> list[str]:
    if not reservations:
        return [b("p", f"margin:0;color:{DOUX};font-size:12.5px;font-style:italic",
                  "Aucun avatar réservé pour l'instant.")]
    out, lettre = [], None
    for r in sorted(reservations, key=lambda r: cle_de_tri(r["faceclaim"])):
        l = cle_de_tri(r["faceclaim"])[:1].upper()
        if l != lettre:
            lettre = l
            out.append(b("p", f"margin:{'0' if not out else '14px'} 0 6px;padding:0 0 4px;"
                              f"border-bottom:1px solid {FILET};font-family:{TITRE};"
                              f"font-size:19px;font-weight:600;color:{TERRE};line-height:1.1",
                         lettre))
        out.append(b("div", "display:flex;justify-content:space-between;gap:10px;padding:3px 0;"
                            "font-size:12.5px;line-height:1.5", "".join([
            b("span", "", f"<strong style=\"color:{ENCRE}\">{e(r['faceclaim'])}</strong> "
                          f"— {e(r['pseudo'])}"),
            b("span", f"color:{BLEU};font-style:italic;text-align:right", e(r.get("personnage", ""))),
        ])))
    return out


def par(pseudo: str | None) -> str:
    #  QUI A RÉSERVÉ, quand on le sait : « Eau · Ekko ».
    return f" · {pseudo}" if pseudo else ""


def postes_reserves() -> list[tuple[str, str]]:
    ch = lire("champions.json")["champions"]
    arenes = sorted(lire("arenes.json")["arenes"], key=lambda a: a["niveau"])
    out = [(ch[a["slug"]]["nomDuPoste"], TYPES[a["type"]] + par(ch[a["slug"]].get("reservePar")))
           for a in arenes if ch.get(a["slug"], {}).get("statut") == "reserve"]
    for pl in lire("groupe-ombre.json")["places"]:
        if pl["statut"] == "reserve":
            rang = RANGS[pl["rang"]]
            out.append((rang if pl["poste"] == rang else f'{rang} {pl["poste"]}',
                        "Groupe Ombre" + par(pl.get("par"))))
    return out


def reservations() -> str:
    avatars = lire("reservations-avatars.json")["reservations"]
    postes = postes_reserves()
    colonne = "box-sizing:border-box;flex:1 1 300px;min-width:0"
    lignes_postes = [b("div", "display:flex;justify-content:space-between;align-items:center;"
                              f"gap:10px;padding:9px 12px;margin:0 0 8px;background:{CREME};"
                              "border-radius:10px", "".join([
        b("span", "", b("strong", f"display:block;color:{ENCRE};font-size:12.5px", e(nom))
                      + b("span", f"color:{DOUX};font-size:11.5px", e(detail))),
        pastille("Réservé", OR, ENCRE),
    ])) for nom, detail in postes]
    sous = f"margin:0 0 12px;font-family:{TITRE};font-size:16px;font-weight:600;color:{ENCRE}"
    return bloc([
        *entete("Les réservations", "Avatars et postes déjà retenus"),
        b("div", "display:flex;flex-wrap:wrap;gap:22px", "".join([
            b("div", colonne, b("p", sous, "Avatars") + "".join(bottin(avatars))),
            b("div", colonne, b("p", sous, "Postes") + "".join(lignes_postes)),
        ])),
    ])


def recherches(d) -> str:
    gras, reste = d["recherches"]
    return bloc([*entete("Mes recherches"),
                 b("p", DERNIER, f"<strong style=\"color:{ENCRE}\">{e(gras)}</strong> {e(reste)}")])


def prevenus(d) -> str:
    puces = "".join(b("span", "display:inline-block;padding:4px 12px;border-radius:14px;"
                              "background:rgba(255,251,247,.16);font-size:12.5px;font-weight:600",
                      e(n)) for n in d["prevenus"]["liste"])
    return b("div", f"box-sizing:border-box;background:{BLEU};border-radius:14px;padding:24px 26px;"
                    "margin:0 0 22px;color:#FFFBF7", "".join([
        b("p", "margin:0 0 6px;font-size:10px;letter-spacing:.18em;text-transform:uppercase;"
               "font-weight:700;opacity:.85", "Les prévenus"),
        b("p", "margin:0 0 16px", e(d["prevenus"]["texte"])),
        b("div", "display:flex;flex-wrap:wrap;gap:8px", puces),
    ]))


def discord(d) -> str:
    """Le lien du Discord (27 décembre). Avec une image dans le JSON,
    l'image est le lien ; sans, une carte cliquable aux couleurs du sujet."""
    x = d["discord"]
    lien = f' href="{e(x["lien"])}" target="_blank" rel="noopener"'
    if x.get("image"):
        return b("a", "display:block;margin:0 0 22px;text-decoration:none",
                 f'<img src="{e(x["image"])}" alt="{e(x["titre"])}" style="display:block;'
                 'max-width:100%;height:auto;margin:0 auto;border-radius:14px">', lien)
    #  Même raison que les liens « page 2 » : le fond et les couleurs sont
    #  portés par un span dans le lien, que la couleur de lien de PRD ne
    #  touche pas.
    return b("a", "display:block;margin:0 0 22px;text-decoration:none;background:none;border:0",
             b("span", f"box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;"
                       f"flex-wrap:wrap;gap:12px;background:{NUIT};border-radius:14px;padding:20px 26px;"
                       "color:#FFFBF7", "".join([
        b("span", "", "".join([
            b("span", "display:block;font-size:10px;letter-spacing:.18em;text-transform:uppercase;"
                      "font-weight:700;color:#FFFBF7;opacity:.8", e(x["titre"])),
            b("span", f"display:block;font-family:{TITRE};font-size:19px;font-weight:600;"
                      "line-height:1.3;color:#FFFBF7", "discord.gg/" + e(x["lien"].rsplit("/", 1)[-1])),
        ])),
        b("span", f"display:inline-block;padding:6px 16px;border-radius:16px;background:{OR};"
                  f"color:{ENCRE};font-size:12px;font-weight:700", e(x["appel"]) + " →"),
    ])), lien)


def credits(d) -> str:
    c = d["credits"]
    fort = f"color:{DOUX}"
    return b("p", f"margin:0;font-size:11.5px;line-height:1.7;color:{DOUX};text-align:center",
             f"Fiche et design : <strong style=\"{fort}\">{e(c['design'])}</strong>&nbsp;· projet : "
             f"<strong style=\"{fort}\">{e(c['projet'][0])}</strong> et "
             f"<strong style=\"{fort}\">{e(c['projet'][1])}</strong>")


def construire() -> str:
    d = lire("prd-presentation.json")
    return b("div", f"max-width:760px;margin:0 auto;background:{FOND};border-radius:16px;"
                    f"overflow:hidden;font-family:{TEXTE};font-size:13px;line-height:1.75;"
                    f"color:{CORPS}", "".join([
        banniere(d),
        b("div", "padding:28px 30px 32px", "".join([
            intro(d), contexte(d), apports(d), natures(d), avancement(d), annexes(d),
            reservations(), recherches(d), prevenus(d), discord(d), credits(d),
        ])),
    ]))


def main() -> int:
    page = construire()
    if len(page) > LIMITE:
        print(f"trop long : {len(page)} caractères pour {LIMITE}", file=sys.stderr)
        return 1
    with open(SORTIE, "w", encoding="utf-8") as f:
        f.write(page + "\n")
    print(f"   prd-presentation : {len(page)} caractères")
    return 0


if __name__ == "__main__":
    sys.exit(main())
