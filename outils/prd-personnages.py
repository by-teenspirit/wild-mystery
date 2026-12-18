#!/usr/bin/env python3
"""La mise à jour PRD : personnages jouables, champions, pré-liens et
réservation des faceclaims, en un seul message pour Pub RPG Design.

LE THÈME EST CELUI DE L'ANNEXE DES POKÉMON OBSCURS (`prd-annexe-obscurs.html`),
au caractère près : « on va partir sur ce thème » (18 décembre). Les
attributs `style` ci-dessous en sont copiés, pas réinventés.

LES TEXTES NE SONT PAS ÉCRITS ICI : `data/personnages.json`,
`data/champions.json`, `data/arenes.json`, `data/pre-liens.json`. Seuls les
titres de section et les étiquettes sont posés par ce fichier.

Les champions portent la photographie de leur arène. Aucune image d'IA
(PRD les refuse), aucune photo de personne réelle : les faceclaims
restent des noms.

LE BOTTIN SE REMPLIT À LA MAIN (choix du 18 décembre) :
`templates/prd-bottin-mode-d-emploi.txt` donne la lettre et la ligne à copier.

    python3 outils/prd-personnages.py
"""

import html
import json
import os
import sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = os.path.join(RACINE, "templates", "prd-personnages.html")
MODE_D_EMPLOI = os.path.join(RACINE, "templates", "prd-bottin-mode-d-emploi.txt")
LIMITE = 65535

POKEMON = (
    "https://raw.githubusercontent.com/PokeAPI/sprites/"
    "bfb75391935310368065096fa08c51e8970bc43e/sprites/pokemon/other/"
    "official-artwork/197.png"
)

# ── LES STYLES DU THÈME, RECOPIÉS ───────────────────────────────────
FOND = ("box-sizing:border-box;background:#f3e1d2;border-radius:16px;padding:18px 18px 26px;"
        "color:#4e3b30;font-family:'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;"
        "font-size:11px;line-height:1.6;width:550px;max-width:100%;margin:0 auto;"
        "position:relative;overflow:hidden")
FILIGRANE = ("position:absolute;right:-34px;bottom:-26px;width:300px;max-width:60%;"
             "height:auto;opacity:0.14;pointer-events:none")
BANNIERE = ("box-sizing:border-box;position:relative;height:170px;max-width:100%;"
            "border-radius:12px;overflow:hidden;background-image:url("
            "https://i.postimg.cc/TwkyQ6Tn/wild-mystery-header.png);background-size:cover;"
            "background-position:center;background-color:#d9c3b1;margin:0 0 16px")
CHAPO = ("margin:0 0 16px;color:#4e3b30;font-size:11px;line-height:1.7;"
         "text-align:justify;padding:0 4px")
CADRE = ("box-sizing:border-box;background:#fffbf7;border-radius:12px;padding:20px 22px;"
         "margin:0 0 16px;max-width:100%")
H2 = ("margin:0 0 12px;padding:0;border:0;background:none;color:#1f5470;"
      "font-family:Georgia, 'Times New Roman', Times, serif;font-size:17px;font-weight:600;"
      "line-height:1.2;text-transform:none;letter-spacing:normal")
P1 = "margin:0;color:#4e3b30;font-size:11px;line-height:1.7;text-align:justify"
PN = "margin:11px 0 0;color:#4e3b30;font-size:11px;line-height:1.7;text-align:justify"
RANGEE = "display:flex;flex-wrap:wrap;gap:14px;margin:0 0 16px"
CARTE = ("box-sizing:border-box;flex:1 1 170px;min-width:0;background:{};"
         "border-radius:12px;padding:16px 18px;color:#fffbf7")
NOM = "margin:0 0 2px;color:#fffbf7;font-size:13px;font-weight:700;line-height:1.3"
SOUS = "margin:0 0 10px;color:#fffbf7;font-size:10px;line-height:1.5;opacity:0.85"
PIED = "margin:16px 0 0;color:#6e5749;font-size:10px;text-align:center"


# Les deux couleurs de carte du thème, et l'accent terre de la charte.
VERT, VIOLET, TERRE = "#3c6b47", "#4a3a63", "#8b4725"

# Les champions prennent l'encre de leur type (jetons du forum) : assez
# sombre pour porter le texte crème à plus de 4,5.
TYPES = {
    "acier": ("Acier", "#5a6a74"), "dragon": ("Dragon", "#55628c"),
    "eau": ("Eau", "#38699a"), "electrik": ("Électrik", "#7c6a1a"),
    "fee": ("Fée", "#885b7d"), "feu": ("Feu", "#9a5128"),
    "plante": ("Plante", "#427233"), "roche": ("Roche", "#72663e"),
    "spectre": ("Spectre", "#6f5999"), "tenebres": ("Ténèbres", "#686169"),
    "vol": ("Vol", "#506a8e"),
}

A_ECRIRE = "À toi d'écrire"

# LA PHOTO D'UNE ARÈNE, en tête de sa carte : elle déborde le rembourrage
# de la carte (16 px 18 px) pour toucher ses bords, et garde le haut de
# l'image, où se trouve le lieu. Ce sont les photographies du forum, jamais
# les illustrations d'IA.
PHOTO = "https://by-teenspirit.github.io/wild-mystery/img/arenes/{}.jpg"
STYLE_PHOTO = ("display:block;width:calc(100% + 36px);max-width:none;height:110px;"
               "object-fit:cover;object-position:top center;margin:-16px -18px 12px;"
               "border:0;border-radius:12px 12px 0 0")


def e(t: str) -> str:
    return html.escape(t, quote=False)


def b(balise: str, style: str, contenu: str = "") -> str:
    return f'<{balise} style="{style}">{contenu}</{balise}>'


def lire(nom: str):
    with open(os.path.join(RACINE, "data", nom), encoding="utf-8") as f:
        return json.load(f)


def paragraphes(textes: list[str]) -> list[str]:
    return [b("p", P1 if i == 0 else PN, e(t)) for i, t in enumerate(textes)]


def carte(couleur: str, entete: str, nom: str, sous: str, corps: list[str],
          photo: str = "") -> str:
    tete = [f'<img src="{photo}" alt="" style="{STYLE_PHOTO}">'] if photo else []
    sous_titre = [b("p", SOUS, e(sous))] if sous else []
    return b("div", CARTE.format(couleur), " ".join([
        *tete, entete, b("p", NOM, e(nom)), *sous_titre, *corps,
    ]))


# ── LA HIÉRARCHIE DANS UNE CARTE ───────────────────────────────────
#
# « tout se lit au même niveau dans les cards » (18 décembre). Quatre
# niveaux, du plus fort au plus discret : les TAGS en tête (type, état,
# rôle), le NOM, les RUBRIQUES en petites capitales à demi-teinte, et
# leurs VALEURS. Le caractère devient une rangée de tags, un par mot.
#
# COURTS EXPRÈS : un tag se répète une centaine de fois et le message
# est plafonné à 65 535 caractères. La couleur vient de la carte.
TAG = ("display:inline-block;margin:0 4px 4px 0;padding:0 7px;border-radius:9px;"
       "background:#fff3;font-size:10px")
TAG_FORT = ("display:inline-block;margin:0 4px 8px 0;padding:0 7px;border-radius:9px;"
            "background:#fffbf7;color:{};font-size:10px;font-weight:700;"
            "text-transform:uppercase")
TAG_CREUX = ("display:inline-block;margin:0 4px 8px 0;padding:0 6px;border-radius:9px;"
             "border:1px solid #fff9;font-size:10px;font-weight:700;text-transform:uppercase")
RUBRIQUE = "margin:9px 0 2px;font-size:10px;font-weight:700;text-transform:uppercase;opacity:.7"
VALEUR = "margin:0"
RECIT = "margin:9px 0 0;font-size:10px"


def tags_de_tete(forts: list[tuple[str, str]], creux: list[str]) -> str:
    return b("p", "margin:0", "".join(
        [b("span", TAG_FORT.format(c), e(t)) for t, c in forts]
        + [b("span", TAG_CREUX, e(t)) for t in creux]))


def tags(mots: list[str]) -> str:
    return b("p", "margin:0", "".join(b("span", TAG, e(m)) for m in mots))


def rubrique(titre: str, contenu: str) -> list[str]:
    return [b("p", RUBRIQUE, e(titre)), contenu]


def mots(texte: str) -> list[str]:
    morceaux = [m.strip() for m in texte.rstrip(".").split(",")]
    return [m[:1].upper() + m[1:] for m in morceaux if m]


def rangee(cartes: list[str]) -> str:
    return b("div", RANGEE, " ".join(cartes))


# ── LES PLIAGES ────────────────────────────────────────────────────
#
# `<details>` ET PAS DE SCRIPT : la balise survit à l'éditeur de
# Forumactif, et PRD en est un. LA FLÈCHE EST CELLE DU NAVIGATEUR (le
# marqueur d'un `summary` en `display:list-item`) : un style en ligne ne
# peut pas viser `[open]`, et c'est la seule flèche qui change toute seule
# entre ouvert et fermé.
#
# L'HÔTE PEUT HABILLER `details` ET `summary` : bord, fond, marges sont
# donc tous posés ici, comme le thème le fait pour `h2`.
PLI = "margin:0 0 16px;padding:0;border:0;background:none"
SOMMAIRE = ("box-sizing:border-box;display:list-item;list-style-position:inside;"
            "cursor:pointer;background:#fffbf7;border:0;border-radius:12px;"
            "padding:16px 22px;margin:0;color:#1f5470")
SOMMAIRE_INTRIGUE = ("box-sizing:border-box;display:list-item;list-style-position:inside;"
                     "cursor:pointer;background:#fcf4ec;border:0;border-radius:12px;"
                     "padding:12px 22px;margin:0;color:#8b4725")
H2_EN_LIGNE = H2.replace("margin:0 0 12px", "margin:0").replace(
    "line-height:1.2", "line-height:1.2;display:inline")
H3_EN_LIGNE = ("margin:0;padding:0;border:0;background:none;color:#8b4725;"
               "font-family:Georgia, 'Times New Roman', Times, serif;font-size:13px;"
               "font-weight:600;line-height:1.3;text-transform:none;letter-spacing:normal;"
               "display:inline")
COMPTE = ("display:block;margin:4px 0 0;color:#6e5749;font-family:'Segoe UI', Roboto, "
          "'Helvetica Neue', Arial, sans-serif;font-size:10px;font-weight:400;"
          "letter-spacing:0.08em;text-transform:uppercase;line-height:1.5")
DEDANS = "margin:14px 0 0"


def pli(titre: str, compte: str, contenu: list[str], ouvert: bool = False,
        intrigue: bool = False) -> str:
    entete = (b("h3", H3_EN_LIGNE, e(titre)) if intrigue else b("h2", H2_EN_LIGNE, e(titre)))
    sommaire = b("summary", SOMMAIRE_INTRIGUE if intrigue else SOMMAIRE,
                 entete + b("span", COMPTE, e(compte)))
    attribut = " open" if ouvert else ""
    return (f'<details{attribut} style="{PLI}">{sommaire} '
            + b("div", DEDANS, " ".join(contenu)) + "</details>")


def bloc(contenu: list[str]) -> str:
    return b("div", CADRE, " ".join(contenu))


def pluriel(n: int, mots: str) -> str:
    return f"{n} " + (mots if n == 1 else " ".join(m + "s" for m in mots.split()))


# ── LES SECTIONS ───────────────────────────────────────────────────

def personnages() -> list[str]:
    c = lire("personnages.json")["celebrites"]
    cartes = []
    for f in c["fiches"]:
        if f["statut"] != "jouable":
            continue
        corps = [*rubrique("Caractère", tags(mots(", ".join(f["traits"])))),
                 b("p", RECIT, e(f["texte"]))]
        if f.get("fc"):
            corps += rubrique("Avatar suggéré", b("p", VALEUR, e(f["fc"])))
        entete = tags_de_tete([(f["role"], VIOLET)], [])
        cartes.append(carte(VIOLET, entete, f["nom"], f["origine"], corps))
    return [pli("Les Personnages du jeu", pluriel(len(cartes), "personnage jouable"),
                [bloc(paragraphes(c["intro"])), rangee(cartes)])]


def champions() -> list[str]:
    d = lire("champions.json")
    regles = [b("p", P1, e(d["intro"]))]
    for c in d["conditions"]:
        regles.append(b("p", PN, f"<strong>{e(c['titre'])}</strong> {e(c['texte'])}"))
    arenes = sorted(lire("arenes.json")["arenes"], key=lambda a: a["niveau"])
    cartes, vacants = [], 0
    for a in arenes:
        ch = d["champions"].get(a["slug"])
        if ch is None:
            continue
        nom_type, couleur = TYPES[a["type"]]
        corps = [
            *rubrique("Tranche d'âge", b("p", VALEUR, e(ch["age"].rstrip(".")))),
            *rubrique("Caractère", tags(mots(ch["traits"]))),
            *rubrique("Affinités", b("p", VALEUR, e(ch["affinites"].rstrip(".")))),
            *rubrique("Rivalités", b("p", VALEUR, e(ch["rivalites"].rstrip(".")))),
        ]
        pris = ch["statut"] == "joue"
        vacants += 0 if pris else 1
        entete = tags_de_tete([(nom_type, couleur)], ["Poste pris" if pris else "Poste vacant"])
        cartes.append(carte(couleur, entete, ch["nomDuPoste"],
                            f'{a["ville"]} · niveau {a["niveau"]} · palier {a["palier"]}',
                            corps, PHOTO.format(a["slug"])))
    genres = [a["genre"] for a in arenes]
    compte = (f'{pluriel(genres.count("arene"), "arène")} · '
              f'{pluriel(genres.count("colosseum"), "colosseum")} · '
              f'{pluriel(vacants, "poste vacant")}')
    return [pli("Les Champions d'Arène", compte, [bloc(regles), rangee(cartes)])]


def pre_liens() -> list[str]:
    d = lire("pre-liens.json")
    dedans = [bloc(paragraphes(d["intro"][1:]))]
    total = 0
    for i, intrigue in enumerate(d["intrigues"]):
        couleur = TERRE if i % 2 == 0 else VERT
        total += len(intrigue["roles"])
        cartes = [
            carte(couleur,
                  tags_de_tete([], [m.strip() for m in qui.split(" - ")]),
                  nom, "", [b("p", RECIT, e(texte))])
            for nom, qui, texte in intrigue["roles"]
        ]
        dedans.append(pli(intrigue["titre"], pluriel(len(cartes), "pré-lien"),
                          [bloc(paragraphes(intrigue["histoire"])), rangee(cartes)],
                          intrigue=True))
    compte = f'{pluriel(len(d["intrigues"]), "intrigue")} · {pluriel(total, "pré-lien")}'
    return [pli("Les pré-liens", compte, dedans)]


LETTRE = ("margin:16px 0 6px;color:#1f5470;font-family:Georgia, 'Times New Roman', Times, "
          "serif;font-size:17px;font-weight:600;line-height:1.2")
RESERVATION = ("display:flex;justify-content:space-between;gap:10px;padding:0 0 4px;"
               "font-size:11px;line-height:1.6")


def lettre(l: str) -> str:
    return b("p", LETTRE, l)


def reservation(faceclaim: str, pseudo: str, personnage: str) -> str:
    return b("div", RESERVATION,
             f"<span><strong>{e(faceclaim)}</strong> — {e(pseudo)}</span>"
             f"<span>{e(personnage)}</span>")


def faceclaims() -> list[str]:
    #  OUVERTE AU CHARGEMENT : c'est l'appel du message.
    return [pli("Réservation des faceclaims", "Le bottin, de A à Z", [bloc([
        b("p", P1, A_ECRIRE),
        lettre("A"),
        reservation("Nom du faceclaim", "pseudo PRD", "personnage visé"),
    ])], ouvert=True)]


MODE = f"""LE BOTTIN DES FACECLAIMS — À REMPLIR À LA MAIN

Dans le message, cherche « Réservation des faceclaims ». Sous ton texte,
une lettre puis ses réservations, de A à Z. Chaque faceclaim se range à la
lettre de son premier mot, tel qu'il est écrit.

1. UNE LETTRE — à coller juste avant la première réservation qui commence
   par elle (remplace A) :

{lettre("A")}

2. UNE RÉSERVATION — à coller sous sa lettre (remplace les trois textes) :

{reservation("Nom du faceclaim", "pseudo PRD", "personnage visé")}

La lettre A et sa ligne d'exemple montrent la forme : remplace-les par ta
première vraie réservation.
"""


def construire() -> str:
    intro = lire("pre-liens.json")["intro"][0]
    return b("div", FOND, " ".join([
        f'<img src="{POKEMON}" alt="" style="{FILIGRANE}">',
        b("div", "position:relative", " ".join([
            b("div", BANNIERE, " "),
            b("p", CHAPO, e(intro)),
            *personnages(),
            *champions(),
            *pre_liens(),
            *faceclaims(),
            b("p", PIED, "Wild Mystery — forum RPG Pokémon"),
        ])),
    ]))


def main() -> int:
    page = construire()
    if len(page) > LIMITE:
        print(f"trop long : {len(page)} caractères pour {LIMITE}", file=sys.stderr)
        return 1
    with open(SORTIE, "w", encoding="utf-8") as f:
        f.write(page + "\n")
    with open(MODE_D_EMPLOI, "w", encoding="utf-8") as f:
        f.write(MODE)
    print(f"   prd-personnages : {len(page)} caractères, {LIMITE - len(page)} de marge")
    return 0


if __name__ == "__main__":
    sys.exit(main())
